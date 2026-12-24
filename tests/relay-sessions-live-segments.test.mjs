// The GUI's rollout, not a test's choice of harnesses, decides which sessions send stretches.
// The scripted servers speak their own protocols. The relay selects and drives the real sessions.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as agentRelay from "../src/agent-relay.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { startFakeOpenCode1 } from "./fixtures/fake-opencode1-server.mjs";
import { startFakeOpenCode2 } from "./fixtures/fake-opencode2-server.mjs";
import { museRelay } from "./fixtures/muse/relay-harness.mjs";
import { acpRelay, onCleanup } from "./fixtures/scripted-acp.mjs";
import { inTimelineForm } from "./fixtures/timeline-form.mjs";
import { EVERY_FEATURE, TIMELINE_ALONE, catchUp, openWindow } from "./fixtures/timeline-window.mjs";

const TEXT="item/agentMessage/delta",THOUGHT="item/reasoning/textDelta",OUTPUT="item/commandExecution/outputDelta";
const ofTurn=(frames,id)=>frames.filter(({params})=>params?.turnId===id||params?.turn?.id===id);
const ids=items=>items.map(item=>item.id);
const input=text=>[{type:"text",text}];

async function workspace(t){
  const root=await mkdtemp(join(tmpdir(),"trebell-session-stream-"));
  onCleanup(t,()=>rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:100}));
  return root;
}

// Use acpRelay for its socket, store and cleanup only. Supplying the profile manager instead of
// an ACP script leaves the relay's local SDK selection (including the OpenCode version) intact.
async function watch(t,root,{runtimeManager,...options},settings){
  let relay;
  onCleanup(t,()=>relay?.threadStore.close());
  relay=await acpRelay(t,runtimeManager.activeRuntime(),{root},{runtimeManager,...options,harnessTextSegments:agentRelay.GUI_RELAY_TEXT_SEGMENTS});
  const classic=[];
  relay.ws.on("message",raw=>{const frame=JSON.parse(String(raw));if(frame.method)classic.push(frame)});
  const open=async hello=>{const window=await openWindow(relay.url,hello);onCleanup(t,()=>window.close());return window};
  const next=await open(EVERY_FEATURE),timeline=await open(TIMELINE_ALONE);
  for(const feature of ["segments","streamIdentity","timeline"])assert.ok(next.hello.features.includes(feature),feature);
  const {thread}=await relay.rpc("thread/start",{cwd:root,...settings});
  return {...relay,threadId:thread.id,classic,next,timeline,open};
}

// Both stretches have known boundaries. The last one arrives in two pieces, so a repeated
// answer, an offset into the merged reply or a delta sent after completion all change the trace.
async function checkTurn({threadId,threadStore,rpc,next,timeline,classic},turnId,{call,output,before,after,whole,plain,thought=null}){
  const ended=frame=>frame.method==="turn/completed"&&frame.params.turn.id===turnId;
  const [end]=await Promise.all([next.waitFor(ended),timeline.waitFor(ended)]);
  assert.equal(end.params.turn.status,"completed",end.params.turn.error?.message);
  const read=async request=>(await request("thread/read",{threadId})).thread.turns.find(turn=>turn.id===turnId);
  const [shown,old,page]=await Promise.all([read(next.request),read(rpc),read(timeline.request)]);
  const stored=threadStore.get(threadId).turns.find(turn=>turn.id===turnId);
  const frames=ofTurn(next.frames(),turnId),ordinary=ofTurn(classic,turnId);
  const first=`segment-${turnId}-1`,last=`segment-${turnId}-2`,reply=`assistant-${turnId}`;
  const reason=frames.find(frame=>frame.method===THOUGHT)?.params.itemId;
  if(thought)assert.match(reason,/^reasoning-/);
  const order=[`user-${turnId}`,...(thought?[reason]:[]),first,call,last];
  assert.deepEqual(ids(stored.items),[...order,reply]);
  assert.equal(stored.items.at(-1).text,whole);
  assert.deepEqual(shown.items,inTimelineForm(stored.items.slice(0,-1)));
  assert.deepEqual(end.params.turn.items,shown.items);
  const stretches=shown.items.filter(item=>item.type==="textSegment");
  assert.deepEqual(stretches,[
    {type:"textSegment",id:first,phase:"commentary",text:before,reply:{itemId:reply,offset:0},superseded:null},
    {type:"textSegment",id:last,phase:"final",text:after.join(""),reply:{itemId:reply,offset:whole.length-after.join("").length},superseded:null},
  ]);
  for(const item of stretches)assert.equal(whole.slice(item.reply.offset,item.reply.offset+item.text.length),item.text);
  const items=frames.filter(frame=>frame.method.startsWith("item/")||frame.method==="turn/started"||ended(frame));
  for(const frame of items){
    assert.equal(frame.params.threadId,threadId);
    assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame));
  }
  assert.deepEqual(items.map(({method,params})=>[method,params.item?.id??params.itemId??params.turn?.id]),[
    ["turn/started",turnId],
    ...(thought?[["item/started",reason],[THOUGHT,reason],[THOUGHT,reason],["item/completed",reason]]:[]),
    ["item/started",first],[TEXT,first],["item/completed",first],
    ["item/started",call],...(thought?[["item/tool/progress",call]]:[]),[OUTPUT,call],["item/completed",call],
    ["item/started",last],[TEXT,last],[TEXT,last],["item/completed",last],["turn/completed",turnId],
  ]);
  const segmentItems=method=>items.filter(frame=>frame.method===method&&frame.params.item.type==="textSegment").map(frame=>frame.params.item);
  assert.deepEqual(segmentItems("item/started"),stretches.map(({type,id})=>({type,id,text:"",phase:null,reply:null,superseded:null})));
  assert.deepEqual(segmentItems("item/completed"),stretches);
  const deltas=(list,method)=>list.filter(frame=>frame.method===method).map(frame=>frame.params);
  assert.deepEqual(deltas(frames,TEXT),[
    {threadId,turnId,itemId:first,offset:0,delta:before},
    {threadId,turnId,itemId:last,offset:0,delta:after[0]},
    {threadId,turnId,itemId:last,offset:after[0].length,delta:after[1]},
  ]);
  assert.deepEqual(deltas(frames,OUTPUT),[{threadId,turnId,itemId:call,offset:0,delta:output}]);
  assert.deepEqual(deltas(ordinary,OUTPUT),[{threadId,turnId,itemId:call,delta:output}]);
  const command=shown.items.find(item=>item.id===call);
  assert.deepEqual([command.type,command.status,command.aggregatedOutput],["commandExecution","completed",output]);
  if(thought){
    const parts=thought.map(delta=>({threadId,turnId,itemId:reason,contentIndex:0,delta}));
    assert.deepEqual(deltas(ordinary,THOUGHT),parts);
    assert.deepEqual(deltas(frames,THOUGHT),[{...parts[0],offset:0},{...parts[1],offset:thought[0].length}]);
    assert.deepEqual(shown.items[1].content,[thought.join("")]);
  }
  assert.deepEqual(ofTurn(timeline.frames(),turnId),ordinary);
  assert.doesNotMatch(JSON.stringify(ordinary),/textSegment|segment-/);
  assert.deepEqual(deltas(ordinary,TEXT),plain.map(delta=>({threadId,turnId,delta})));
  assert.deepEqual(ordinary.filter(frame=>frame.method==="item/completed"&&frame.params.item.type==="agentMessage").map(frame=>frame.params.item.id),[reply]);
  assert.deepEqual(old.items,stored.items.filter(item=>item.type!=="textSegment"));
  assert.deepEqual(page.items,old.items);
  assert.deepEqual(ordinary.find(ended).params.turn.items,old.items);
}

// A sample masked only across the tool boundary changes the paragraph break and the length
// of the first answer delta. The supplementary character counts as two units in both offsets.
const file="\u{20bb7}.js",thought=[`Check ${file}`," first."],intro=`Found ${file}. Example: Bearer`;
const sample="fixtureValueOnly1234567890",raw=`${sample} in ${file}`,visible=`[redacted] in ${file}`,tail=" is a sample.";
const call="call_list",command="ls";
async function one({part,messageID},release){
  part({id:"prt_why",type:"reasoning",text:thought[0]});
  part({id:"prt_why",type:"reasoning",text:thought.join("")});
  part({id:"prt_before",type:"text",text:intro});
  const tool={id:"prt_list",type:"tool",tool:"bash",callID:call};
  part({...tool,state:{status:"pending",input:{},raw:""}});
  part({...tool,state:{status:"running",input:{command},time:{start:1}}});
  part({...tool,state:{status:"completed",input:{command},output:file,title:command,metadata:{},time:{start:1,end:2}}});
  part({id:`prt_${messageID}`,type:"text",text:raw});
  await release;
  // The HTTP answer repeats the streamed part and supplies only the last few words as new text.
  return raw+tail;
}
async function two({sessionID,emit,reply},release){
  const send=(type,assistantMessageID,data)=>emit({type:`session.${type}`,data:{sessionID,assistantMessageID,...data}});
  for(const delta of thought)send("reasoning.delta","msg_before",{delta});
  send("text.started","msg_before",{ordinal:0});
  send("text.delta","msg_before",{ordinal:0,delta:intro});
  send("text.ended","msg_before",{ordinal:0,text:intro});
  reply(intro,"msg_before");
  send("tool.input.started","msg_before",{id:call,name:"bash"});
  send("tool.called","msg_before",{id:call,input:{command},executed:false});
  send("tool.success","msg_before",{id:call,content:[{type:"text",text:file}],executed:true});
  send("text.started","msg_after",{ordinal:0});
  send("text.delta","msg_after",{ordinal:0,delta:raw});
  await release;
  send("text.delta","msg_after",{ordinal:0,delta:tail});
  send("text.ended","msg_after",{ordinal:0,text:raw+tail});
  reply(raw+tail,"msg_after");
  emit({type:"session.execution.succeeded",data:{sessionID}});
}

for(const [version,serve,play] of [["1.18.32",startFakeOpenCode1,one],["2.0.24",startFakeOpenCode2,two]]){
  test(`OpenCode ${version} streams the GUI's two stretches and resumes the masked answer before the server finishes`,{timeout:60_000},async t=>{
    const root=await workspace(t),finish=Promise.withResolvers();
    const fake=await serve({onPrompt:prompt=>play(prompt,finish.promise)});
    onCleanup(t,()=>fake.close());
    const instance={id:"opencode-default",kind:"opencode",displayName:"OpenCode",enabled:true,serverUrl:fake.url};
    const runtimeManager={
      instances:()=>[{...instance}],activeInstance:()=>({...instance}),activeRuntime:()=>"opencode",compatibleInstanceIds:()=>[instance.id],
      probe:async()=>({id:instance.id,name:"OpenCode",available:true,authenticated:true,version}),
      runtimeCwd:cwd=>cwd,processSpawner:()=>null,remoteIo:()=>null,childEnv:()=>({}),executable:()=>process.execPath,
    };
    const relay=await watch(t,root,{runtimeManager},{approvalPolicy:"on-request",sandbox:"workspace-write"});
    const {threadId,rpc,next,timeline}=relay;
    const {turn:{id:turnId}}=await rpc("turn/start",{threadId,input:input("List the files and show the example.")});
    const itemId=`segment-${turnId}-2`;
    let resumed,resume;
    try{
      // The unsegmented relay also delivers this suffix. Fail on the actual frame, not a wait for a missing id.
      const piece=await next.waitFor(frame=>frame.method===TEXT&&frame.params.delta.endsWith(` in ${file}`));
      assert.deepEqual(piece.params,{threadId,turnId,itemId,offset:0,delta:visible});
      resumed=await relay.open(EVERY_FEATURE);
      resume=resumed.send("thread/resume",{threadId,excludeTurns:true});
      const {liveTurn,trebellLiveReply}=await resume.answer;
      assert.equal(trebellLiveReply,undefined);
      assert.equal(liveTurn.id,turnId);
      assert.deepEqual(liveTurn.items.map(item=>item.type),["userMessage","reasoning","textSegment","commandExecution","textSegment"]);
      const started=next.frames().find(frame=>frame.method==="item/started"&&frame.params.item.id===itemId);
      const open={type:"textSegment",id:itemId,text:visible,phase:null,reply:null,superseded:null,startedAtMs:started.params.startedAtMs};
      assert.deepEqual(liveTurn.items.at(-1),open);
      assert.deepEqual(await resumed.request("trebell/item/read",{threadId,turnId,itemId}),{item:open,open:true,turnStatus:"inProgress"});
      const plain=await timeline.request("thread/resume",{threadId,excludeTurns:true});
      assert.deepEqual(plain.liveTurn.items.map(item=>item.type),["userMessage","reasoning","commandExecution","agentMessage"]);
      assert.deepEqual(plain.trebellLiveReply,{turnId,text:intro+"\n\n"+raw});
      assert.equal(plain.liveTurn.items.at(-1).text,plain.trebellLiveReply.text);
    }finally{finish.resolve()}
    await checkTurn(relay,turnId,{call,output:file,before:intro,after:[visible,tail],whole:intro+" "+visible+tail,plain:[intro,"\n\n"+raw,tail],thought});
    await resumed.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.id===turnId);
    assert.equal(JSON.stringify([next.messages,resumed.messages]).includes(sample),false,"no earlier negotiated frame or read exposed the sample");
    const {outcomes,completions}=catchUp(resumed,resume.id,turnId);
    assert.deepEqual(outcomes,[{id:itemId,outcome:"append"}]);
    assert.deepEqual(completions,[{id:itemId,held:visible+tail,text:visible+tail}]);
  });
}

test("Muse Code streams a joined workflow report around its command in the GUI's sending turn",{timeout:60_000},async t=>{
  const root=await workspace(t),start=join(root,"start-report"),release=join(root,"finish-command");
  // The Muse fixture supplies its isolated launcher, catalog and runtime manager but keeps its socket URL private.
  // Only the relay with the three watching windows starts a thread or sends a prompt.
  const muse=await museRelay("trebell-muse-stream-",{environment:{MUSE_FAKE_WORKFLOW_MS:"40",MUSE_FAKE_REPORT_HOLD:"1",MUSE_FAKE_REPORT_COMMAND:"1",MUSE_FAKE_REPORT_START_HOLD:start,MUSE_FAKE_REPORT_COMMAND_HOLD:release}});
  onCleanup(t,()=>muse.close());
  const reportCommand=frame=>frame.method==="item/started"&&frame.params.item?.id.endsWith("-report-check");
  const model="muse-wonder-1.0",ask="Check the report.";
  // As in muse-background.test.mjs, let the report join the message while it gathers context.
  // A report already running before the send would end in a different turn.
  const repositoryKnowledge={context:async({query})=>{
    if(query===ask){await writeFile(start,"",{flag:"wx"});await relay.next.waitFor(reportCommand)}
    return null;
  }};
  const relay=await watch(t,root,{runtimeManager:muse.manager,state:muse.state,repositoryKnowledge},{model});
  const {threadId,rpc,next}=relay;
  const launch=await rpc("turn/start",{threadId,input:input("Please run workflow alpha-beta")});
  await next.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.id===launch.turn.id);
  const {turn:{id:turnId}}=await rpc("turn/start",{threadId,model,reasoningEffort:"xhigh",input:input(ask)});
  const {params}=await next.waitFor(reportCommand),commandId=params.item.id;
  const before="The alpha and beta agents are done.",rest=" The rest of the report.",answer="\n\nMuse fixture reply on muse-wonder-1.0 at xhigh effort.";
  try{
    assert.equal(params.turnId,turnId);
    const {liveTurn,trebellLiveReply}=await next.request("thread/resume",{threadId,excludeTurns:true});
    assert.equal(trebellLiveReply,undefined);
    assert.deepEqual(ids(liveTurn.items),[`user-${turnId}`,`segment-${turnId}-1`,commandId]);
    assert.deepEqual([liveTurn.items[1].phase,liveTurn.items[1].text],["commentary",before]);
    const running=await next.request("trebell/item/read",{threadId,turnId,itemId:commandId});
    assert.deepEqual([running.open,running.turnStatus,running.item.command,running.item.startedAtMs],[true,"inProgress","npm test",params.startedAtMs]);
    assert.deepEqual(running.item,liveTurn.items.at(-1));
    const classic=await rpc("thread/resume",{threadId,excludeTurns:true});
    assert.equal(classic.liveTurn,undefined);
    assert.deepEqual(classic.trebellLiveReply,{turnId,text:before});
  }finally{await writeFile(release,"",{flag:"wx"})}
  await checkTurn(relay,turnId,{call:commandId,output:"All 12 tests passed.",before,after:[rest,answer],whole:before+"\n\n"+rest+answer,plain:[before,"\n\n"+rest,answer]});
});
