// S2-2: run each ACP session through the GUI's relay selection, not a test-only list of enabled harnesses.
// A missing selection exercises the bare relay's classic stream rather than failing at import time.
import test from "node:test";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import * as agentRelay from "../src/agent-relay.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { acpRelay, onCleanup, scriptedAcp, select } from "./fixtures/scripted-acp.mjs";
import { DELTAS, EVERY_FEATURE, TIMELINE_ALONE, catchUp, openWindow } from "./fixtures/timeline-window.mjs";

const harnesses=[
  {
    name:"Cursor",kind:"cursor",agentCapabilities:{loadSession:true},
    sessionNew:{sessionId:"cursor-session",configOptions:[select("mode","mode","agent",["agent","plan","ask"]),select("model","model","default",[["default","Auto"]])]},
    output:stdout=>({stdout,stderr:""}),
  },
  {
    name:"Grok Build",kind:"grok",agentCapabilities:{loadSession:true,sessionCapabilities:{resume:{}}},
    sessionNew:{sessionId:"grok-session"},output:text=>({output:[...Buffer.from(text)]}),
  },
  {
    name:"OpenCode over ACP",kind:"opencode",agentCapabilities:{loadSession:true},
    sessionNew:{sessionId:"ses_remote",configOptions:[select("model","model","opencode/big-pickle",["opencode/big-pickle"]),select("mode","mode","build",["build","plan"])]},
    output:text=>text,
  },
  {
    name:"Antigravity",kind:"antigravity",agentCapabilities:{sessionCapabilities:{resume:{}}},
    sessionNew:{sessionId:"agy-session",configOptions:[select("mode","mode","default",["default","auto_edit","yolo"])]},
    output:combinedOutput=>({combinedOutput}),
  },
];

// The name takes two UTF-16 units. The stored reply loses the outer blanks, but the stretches keep them.
const file="\u{20bb7}.js",thought=`Look for ${file}`,intro=`  Checking for ${file}.`,line=file+"\n",more="index.js\n";
const prefix=`I found ${file}`,suffix=" and index.js.  ",soFar=intro+"\n\n"+prefix,whole=(soFar+suffix).trim();
const chunk=(sessionUpdate,text)=>({update:{sessionUpdate,content:{type:"text",text}}});
const call="list-files",textDelta="item/agentMessage/delta",thoughtDelta="item/reasoning/textDelta",outputDelta="item/commandExecution/outputDelta";
const events=window=>window.frames().filter(({method})=>method.startsWith("item/")||method==="turn/started"||method==="turn/completed");
const ids=items=>items.map(item=>item.id);

for(const {name,kind,agentCapabilities,sessionNew,output} of harnesses){
  test(`${name} streams the GUI's reply stretches around a live command and keeps one classic reply`,{timeout:60_000},async t=>{
    const steps=[
      chunk("agent_thought_chunk",thought),chunk("agent_thought_chunk"," first."),chunk("agent_message_chunk",intro),
      {update:{sessionUpdate:"tool_call",toolCallId:call,kind:"execute",title:"ls",status:"in_progress",rawOutput:output(line)}},
      chunk("agent_message_chunk",prefix),{waitForRelease:true},
      {update:{sessionUpdate:"tool_call_update",toolCallId:call,status:"completed",rawOutput:output(line+more)}},
      chunk("agent_message_chunk",suffix),
    ];
    const fx=await scriptedAcp(t,{initialize:{protocolVersion:1,agentCapabilities},sessionNew,prompts:[{steps}]});
    // OpenCode uses ACP instead of the local server on a remote project. Run only the scripted Node fixture here.
    const instance={id:"opencode-default",kind:"opencode",displayName:"OpenCode",enabled:true};
    const profile=kind!=="opencode"?{}:{runtimeManager:{
      instances:()=>[instance],activeInstance:()=>instance,activeRuntime:()=>kind,compatibleInstanceIds:()=>[instance.id],
      probe:async()=>({id:instance.id,name:instance.displayName,available:true,authenticated:true,version:"fixture"}),
      runtimeCwd:cwd=>cwd,childEnv:()=>({...fx.env}),executable:()=>process.execPath,
      remoteIo:cwd=>({root:cwd,readBytes:async()=>Buffer.alloc(0),spawn:()=>{throw new Error("No remote terminals in this test.")}}),
      processSpawner:()=>options=>spawn(process.execPath,fx.args,{env:fx.env,stdio:options.stdio,windowsHide:true}),
    }};
    const {url,rpc,threadStore}=await acpRelay(t,kind,fx,{...profile,harnessTextSegments:agentRelay.GUI_RELAY_TEXT_SEGMENTS});
    const open=async hello=>{const window=await openWindow(url,hello);onCleanup(t,()=>window.close());return window};
    const next=await open(EVERY_FEATURE),classic=await open(),timeline=await open(TIMELINE_ALONE);
    const {thread}=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"});
    assert.equal(thread.runtime,kind);
    const threadId=thread.id,{turn:{id:turnId}}=await rpc("turn/start",{threadId,input:[{type:"text",text:"List the files"}]});
    const user=`user-${turnId}`,first=`segment-${turnId}-1`,second=`segment-${turnId}-2`,replyId=`assistant-${turnId}`;
    const commentary={type:"textSegment",id:first,phase:"commentary",text:intro,reply:{itemId:replyId,offset:0},superseded:null};
    const final={type:"textSegment",id:second,phase:"final",text:prefix+suffix,reply:{itemId:replyId,offset:whole.indexOf(prefix)},superseded:null};

    // Match the words in either stream so a disabled harness fails on its actual delta, not a timeout.
    const live=await next.waitFor(frame=>frame.method===textDelta&&frame.params.delta.endsWith(prefix));
    const reasoning=events(next).find(frame=>frame.method==="item/started"&&frame.params.item.type==="reasoning").params.item.id;
    const order=[user,reasoning,first,call,second],classicOrder=[user,reasoning,call,replyId];
    const late=await open(EVERY_FEATURE),params={threadId,excludeTurns:true},resume=late.send("thread/resume",params);
    try{
      const [view,old,plain]=await Promise.all([resume.answer,classic.request("thread/resume",params),timeline.request("thread/resume",params)]);
      assert.deepEqual(live.params,{threadId,turnId,itemId:second,offset:0,delta:prefix},`${name} must identify its live second stretch`);
      assert.equal(view.trebellLiveReply,undefined);
      assert.deepEqual([view.liveTurn.id,view.liveTurn.status,ids(view.liveTurn.items)],[turnId,"inProgress",order]);
      const [,,closed,running,openText]=view.liveTurn.items;
      assert.deepEqual(closed,commentary);
      assert.deepEqual([running.type,running.status,running.aggregatedOutput],["commandExecution","inProgress",line]);
      assert.deepEqual([openText.type,openText.phase,openText.text,openText.reply,openText.superseded],["textSegment",null,prefix,null,null]);
      for(const item of [running,openText]){
        const start=events(next).find(frame=>frame.method==="item/started"&&frame.params.item.id===item.id);
        assert.ok(Number.isFinite(start.params.startedAtMs));
        assert.equal(item.startedAtMs,start.params.startedAtMs);
        assert.deepEqual(await late.request("trebell/item/read",{threadId,turnId,itemId:item.id}),{item,open:true,turnStatus:"inProgress"});
      }
      assert.equal(old.liveTurn,undefined);
      assert.deepEqual(old.trebellLiveReply,{turnId,text:soFar});
      assert.deepEqual(plain.trebellLiveReply,old.trebellLiveReply);
      assert.deepEqual(ids(plain.liveTurn.items),classicOrder);
      assert.equal(plain.liveTurn.items.at(-1).text,soFar);
    }finally{
      await writeFile(fx.env.TREBELL_ACP_SCENARIO+".released","",{flag:"wx"});
    }
    await Promise.all([next,late,classic,timeline].map(window=>window.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.id===turnId)));
    const frames=events(next);
    for(const frame of frames){
      assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame));
      assert.equal(frame.params.threadId,threadId);
      assert.equal(frame.params.turnId??frame.params.turn.id,turnId);
    }
    assert.deepEqual(frames.map(({method,params:p})=>DELTAS.has(method)?[method,p.itemId,p.offset,p.delta]:[method,p.item?.id??p.turn?.id]),[
      ["turn/started",turnId],["item/started",reasoning],[thoughtDelta,reasoning,0,thought],[thoughtDelta,reasoning,thought.length," first."],["item/completed",reasoning],
      ["item/started",first],[textDelta,first,0,intro],["item/completed",first],
      ["item/started",call],[outputDelta,call,0,line],["item/started",second],[textDelta,second,0,prefix],
      [outputDelta,call,line.length,more],["item/completed",call],[textDelta,second,prefix.length,suffix],["item/completed",second],["turn/completed",turnId],
    ]);
    const stretches=method=>frames.filter(frame=>frame.method===method&&frame.params.item.type==="textSegment").map(frame=>frame.params.item);
    assert.deepEqual(stretches("item/started"),[first,second].map(id=>({type:"textSegment",id,phase:null,text:"",reply:null,superseded:null})));
    assert.deepEqual(stretches("item/completed"),[commentary,final]);
    assert.deepEqual(catchUp(late,resume.id,turnId).completions,[
      {id:call,held:line+more,text:line+more},{id:second,held:final.text,text:final.text},
    ]);

    const stored=threadStore.get(threadId).turns.at(-1),reply=stored.items.at(-1);
    assert.deepEqual([stored.status,ids(stored.items)],["completed",[...order,replyId]]);
    assert.deepEqual(stored.items.filter(item=>item.type==="textSegment"),[commentary,final]);
    assert.deepEqual([reply.type,reply.text],["agentMessage",whole]);
    const read=async window=>(await window.request("thread/read",{threadId})).thread.turns.at(-1).items;
    assert.deepEqual(frames.at(-1).params.turn.items,stored.items.slice(0,-1));
    assert.deepEqual(await read(next),stored.items.slice(0,-1));

    const ordinary=events(classic);
    assert.deepEqual(events(timeline),ordinary);
    assert.doesNotMatch(JSON.stringify(ordinary),/textSegment|segment-/);
    assert.deepEqual(ordinary.filter(frame=>DELTAS.has(frame.method)).map(frame=>frame.params),[
      {threadId,turnId,itemId:reasoning,contentIndex:0,delta:thought},{threadId,turnId,itemId:reasoning,contentIndex:0,delta:" first."},
      {threadId,turnId,delta:intro},{threadId,turnId,itemId:call,delta:line},{threadId,turnId,delta:"\n\n"+prefix},
      {threadId,turnId,itemId:call,delta:more},{threadId,turnId,delta:suffix},
    ]);
    assert.deepEqual(ordinary.filter(frame=>frame.method==="item/completed"&&frame.params.item.type==="agentMessage").map(frame=>frame.params.item),[reply]);
    const classicItems=ordinary.at(-1).params.turn.items;
    assert.deepEqual(ids(classicItems),classicOrder);
    assert.deepEqual(classicItems.at(-1),reply);
    for(const window of [classic,timeline])assert.deepEqual(await read(window),classicItems);
  });
}
