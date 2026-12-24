// A timeline window following a running Trebell Native turn and catching up with it (docs/ui-spec/15-wire.md WIRE-RESUME-01,
// WIRE-RESYNC-01, WIRE-RESYNC-02, WIRE-READ-01, WIRE-STREAM-01, WIRE-HELLO-01), on the real relay with a scripted provider: a window
// whose socket drops mid-turn connects again, resumes the thread and gets the running turn's items so far, its open run of thought and
// its open segment with their text so far, and then every later character once, in order, by the offset rule alone; trebell/item/read
// gives one item as it stands; a classic window's resume keeps trebellLiveReply; a window that takes streamIdentity gets Native's reply
// delta with its item's id and offset; and a Trebell that stops mid-turn keeps the segment it had open, in its place.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { attachAgentRelay } from "../src/agent-relay.mjs";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { ContextEngine } from "../src/context-engine.mjs";
import { NATIVE_REPLY_STREAM, nativeMessagesFromThread } from "../src/native-agent-session.mjs";
import { classicAnswer } from "../src/text-segments.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { PROTOCOL_VERSION, frameIssues } from "../src/ui-protocol/index.mjs";
import { EVERY_FEATURE, TIMELINE_ALONE, afterRead, catchUp, openWindow, refused, textOf } from "./fixtures/timeline-window.mjs";

// The relay with Trebell Native on Anthropic through a scripted provider: each provider call takes the next step, which gets the request
// and the call's stream hook, as the provider manager's stream sink calls it. A classic window and one whose hello takes the timeline
// alone are open from the start; options go to the relay.
async function relayOn(t,{fixtureEnv={},...options}={}){
  const root=await mkdtemp(join(tmpdir(),"trebell-live-turn-")),repo=join(root,"repo");await mkdir(repo,{recursive:true});
  await writeFile(join(repo,"parser.mjs"),"export const offset=0;\n","utf8");
  const env={...process.env,...fixtureEnv,TREBELL_HOME:join(root,"home")},state=new TrebellStateStore(env);
  state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",modelProvider:"anthropic",activeEnvironmentId:null});
  const runtimeManager=new AgentRuntimeManager({state,env}),threadStore=new AgentThreadStore(env),script=[],windows=[];
  const nativeProviderTurn=async request=>{const step=script.shift();if(!step)throw new Error("unexpected provider call");const hook=request[NATIVE_REPLY_STREAM];return step(request,typeof hook==="function"?hook:()=>{})};
  const server=createServer((_request,response)=>{response.writeHead(404);response.end()});
  const relay=attachAgentRelay(server,{runtimeManager,threadStore,terminals:{},state,contextEngine:new ContextEngine(),nativeProviderTurn,version:"live-turn-test",...options});
  await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
  const url=`ws://127.0.0.1:${server.address().port}/api/agent/ws`;
  const open=async hello=>{const window=await openWindow(url,hello);windows.push(window);return window};
  const classic=await open(),timeline=await open(TIMELINE_ALONE);
  t.after(async()=>{for(const window of windows)window.close();await relay.close().catch(()=>{});await new Promise(resolve=>server.close(()=>resolve()));threadStore.close?.();state.close?.();await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100})});
  async function start(prompt,steps,permissionProfile="auto"){
    const settings={model:"claude-opus-5-5",modelProvider:"anthropic",permissionProfile};
    script.push(...steps);
    const {thread}=await classic.request("thread/start",{...settings,cwd:repo,projectless:false,dynamicTools:[]});
    const {turn}=await classic.request("turn/start",{...settings,threadId:thread.id,input:[{type:"text",text:prompt}]});
    return {threadId:thread.id,turnId:turn.id};
  }
  return {env,repo,threadStore,classic,timeline,open,start};
}

const reply=(text,toolCalls=[])=>({id:"msg-"+text.length+"-"+toolCalls.length,provider:"anthropic",model:"claude-opus-5-5",text,toolCalls,finishReason:toolCalls.length?"tool_calls":"stop",usage:{inputTokens:120,outputTokens:40,totalTokens:160}});
const readCall=(id,path)=>({id,namespace:"trebell_workspace",name:"read_file",arguments:JSON.stringify({path})});
const startOf=(window,id)=>window.frames().find(frame=>frame.method==="item/started"&&frame.params.item.id===id).params.startedAtMs;
// A call that waits until it is aborted (a Stop, or the relay closing).
const untilAborted=request=>new Promise((_resolve,reject)=>request.signal.addEventListener("abort",()=>reject(Object.assign(new Error("aborted"),{name:"AbortError"})),{once:true}));
// A point in a scripted call that the test opens: the call says it got there (reached) and waits there until the test lets it go (go),
// or until the call is aborted, so a test that fails before it opens the gate still lets the relay close.
function gate(){
  let reach,go;const reached=new Promise(resolve=>{reach=resolve}),going=new Promise(resolve=>{go=resolve});
  return {reached,go,at:request=>{reach();return Promise.race([going,untilAborted(request)])}};
}

// The scripted turn: a call that thinks, writes a line and asks for a read, then a call that answers at length, in two halves: the first
// half alone is long enough for a classic window's draft to show it (160 characters with a paragraph break), and the second counts an
// emoji and Chinese text in UTF-16 code units (WIRE-STREAM-01).
const THOUGHT=["First, the offsets: ","where does a column start? ","From the last line break."];
const COMMENTARY="I'll read the parser first.";
const BEFORE=["The offsets now count from the start of the line, so a column is the number of characters since ","the last line break, and a tab counts as one.\n\n","The parser's tests cover the change: "];
const AFTER=["14 of 14 pass 🎉, ","with 行 and 列 in the fixtures."];
const ANSWER=[...BEFORE,...AFTER].join("");

// WIRE-RESYNC-02 a, WIRE-RESUME-01 a and b, WIRE-READ-01 a and c, WIRE-RESYNC-01: the check that closes S1-8.
test("a window whose socket drops mid-turn resumes the thread and gets the running turn's items so far, then every later character once and in order, while a classic window's resume keeps trebellLiveReply",{timeout:60_000},async t=>{
  const relay=await relayOn(t),thinking=gate(),answering=gate();
  assert.ok(BEFORE.join("").length>=160&&/\n\s*\n/.test(BEFORE.join("")),"the first half shows as a classic window's draft");
  const first=await relay.open(EVERY_FEATURE);
  const {threadId,turnId}=await relay.start("How does the parser count offsets?",[
    async(request,hook)=>{
      hook({type:"reasoning",delta:THOUGHT[0]});hook({type:"reasoning",delta:THOUGHT[1]});
      await thinking.at(request);
      hook({type:"reasoning",delta:THOUGHT[2]});hook({type:"text",delta:COMMENTARY});hook({type:"tool_call"});
      return reply(COMMENTARY,[readCall("call_parser","parser.mjs")]);
    },
    async(request,hook)=>{
      for(const delta of BEFORE)hook({type:"text",delta});
      await answering.at(request);
      for(const delta of AFTER)hook({type:"text",delta});
      return reply(ANSWER);
    },
  ]);
  const reasoning=`reasoning-${turnId}-1`,commentary=`segment-${turnId}-1`,answer=`segment-${turnId}-2`;
  const resumeOf=window=>window.send("thread/resume",{threadId,excludeTurns:true});
  const answered=async resume=>{const result=await resume.answer;assert.deepEqual(frameIssues({id:resume.id,result},{from:"server",method:"thread/resume"}),[],JSON.stringify(result));return result};

  // The first drop: the call is thinking, its run of thought open.
  await thinking.reached;await first.waitFor(frame=>frame.method==="item/started"&&frame.params.item?.id===reasoning);
  first.close();
  const second=await relay.open(EVERY_FEATURE),secondResume=resumeOf(second),atThought=await answered(secondResume);
  assert.equal(atThought.trebellLiveReply,undefined,"a window that reads segments has its text in the running turn");
  assert.deepEqual(atThought.thread.turns,[]);
  assert.deepEqual([atThought.liveTurn.id,atThought.liveTurn.status],[turnId,"inProgress"]);
  assert.deepEqual([atThought.liveTurn.phase?.kind,atThought.liveTurn.phase?.call],["model-call",1],"the turn's phase as it stands");
  assert.deepEqual(atThought.liveTurn.items.map(item=>item.id),[`user-${turnId}`,reasoning]);
  const openThought=atThought.liveTurn.items[1];
  assert.deepEqual({...openThought,content:null},{type:"reasoning",id:reasoning,summary:[],content:null,startedAtMs:startOf(first,reasoning)});
  assert.ok(openThought.content.length===1&&openThought.content[0].length>0&&(THOUGHT[0]+THOUGHT[1]).startsWith(openThought.content[0]),"the open run's text so far: "+JSON.stringify(openThought.content));
  // The open run as it stands, read alone (WIRE-READ-01).
  const readingThought=second.send("trebell/item/read",{threadId,turnId,itemId:reasoning}),thoughtRead=await readingThought.answer;
  assert.deepEqual([thoughtRead.open,thoughtRead.turnStatus,thoughtRead.item.type],[true,"inProgress","reasoning"]);
  assert.ok((THOUGHT[0]+THOUGHT[1]).startsWith(thoughtRead.item.content[0]));
  thinking.go();

  // The second drop: the answer streams, its segment open, after the run of thought, a commentary segment and a read.
  await answering.reached;await second.waitFor(frame=>frame.method==="item/started"&&frame.params.item?.id===answer);
  second.close();
  const third=await relay.open(EVERY_FEATURE),thirdResume=resumeOf(third),atAnswer=await answered(thirdResume);
  assert.equal(atAnswer.trebellLiveReply,undefined);
  assert.deepEqual([atAnswer.liveTurn.phase?.kind,atAnswer.liveTurn.phase?.call],["model-call",2]);
  assert.deepEqual(atAnswer.liveTurn.items.map(item=>item.id),[`user-${turnId}`,reasoning,commentary,"call_parser",answer]);
  const [,thought,said,read,open]=atAnswer.liveTurn.items;
  assert.deepEqual(thought,{type:"reasoning",id:reasoning,summary:[],content:[THOUGHT.join("")]});
  assert.equal(afterRead(second,readingThought.id,reasoning),thought.content[0],"the open thought's read and the deltas after it give its completed text");
  assert.deepEqual(said,{type:"textSegment",id:commentary,phase:"commentary",text:COMMENTARY,reply:null,superseded:null});
  assert.deepEqual([read.type,read.status],["dynamicToolCall","completed"]);
  assert.deepEqual({...open,text:null},{type:"textSegment",id:answer,phase:null,text:null,reply:null,superseded:null,startedAtMs:startOf(second,answer)},"the open segment has no phase yet");
  assert.ok(open.text.length>0&&BEFORE.join("").startsWith(open.text),"the open segment's text so far: "+JSON.stringify(open.text));
  // One item as it stands, open or stored, and the items the server does not have (WIRE-READ-01 a and c).
  const answerRead=third.send("trebell/item/read",{threadId,turnId,itemId:answer}),readNow=await answerRead.answer;
  assert.deepEqual(frameIssues({id:answerRead.id,result:readNow},{from:"server",method:"trebell/item/read"}),[]);
  assert.deepEqual([readNow.open,readNow.turnStatus,readNow.item.phase],[true,"inProgress",null]);
  assert.ok(BEFORE.join("").startsWith(readNow.item.text));
  const stored=await third.request("trebell/item/read",{threadId,turnId,itemId:"call_parser"});
  assert.deepEqual([stored.open,stored.turnStatus,stored.item.status],[false,"inProgress","completed"]);
  assert.deepEqual(await third.request("trebell/item/read",{threadId,turnId,itemId:commentary}),{item:said,open:false,turnStatus:"inProgress"});
  const missing=await refused(third.request("trebell/item/read",{threadId,turnId,itemId:`segment-${turnId}-9`}),-32602,"no-item");
  assert.equal(missing.message,`This turn has no item segment-${turnId}-9.`);
  assert.deepEqual(frameIssues({id:1,error:{code:missing.code,message:missing.message,data:missing.data}},{from:"server",method:"trebell/item/read"}),[]);
  await refused(third.request("trebell/item/read",{threadId,turnId:"tu-none",itemId:answer}),-32602,"no-item");
  await refused(third.request("trebell/item/read",{threadId:"th-none",turnId,itemId:answer}),-32602,"no-item");
  // A window whose hello did not switch itemRead on, and a classic window, have no such method (WIRE-HELLO-01).
  await refused(relay.timeline.request("trebell/item/read",{threadId,turnId,itemId:answer}),-32601);
  await refused(relay.classic.request("trebell/item/read",{threadId,turnId,itemId:answer}),-32601);
  // A classic window's resume keeps the classic draft's reply so far and has no running turn; a window that takes the timeline without
  // segments has both, its running turn in its own view: no segment and no reasoning item, and the reply so far as an open reply item
  // (WIRE-RESUME-01 b).
  const classicResume=await relay.classic.request("thread/resume",{threadId,excludeTurns:true});
  assert.equal(classicResume.liveTurn,undefined);
  assert.equal(classicResume.trebellLiveReply?.turnId,turnId);
  assert.ok(classicResume.trebellLiveReply.text.length>=160&&BEFORE.join("").startsWith(classicResume.trebellLiveReply.text));
  const timelineResume=relay.timeline.send("thread/resume",{threadId,excludeTurns:true}),timelineAtAnswer=await answered(timelineResume);
  assert.deepEqual(timelineAtAnswer.liveTurn.items.map(item=>item.id),[`user-${turnId}`,"call_parser",`assistant-${turnId}`]);
  assert.equal(timelineAtAnswer.liveTurn.phase,undefined,"no phase for a window whose hello did not switch phases on");
  assert.deepEqual(timelineAtAnswer.liveTurn.items[2],{type:"agentMessage",id:`assistant-${turnId}`,text:timelineAtAnswer.trebellLiveReply.text,phase:null,memoryCitation:null,delivery:null,questions:null});
  answering.go();

  await Promise.all([third,relay.timeline].map(window=>window.waitFor(frame=>frame.method==="turn/completed")));
  // Each window that resumed built every item's text from the answer and the frames after it, every character once and in order: no
  // delta needed a read, and each completed item's text is the one the window had built.
  for(const [window,resume,items] of [[second,secondResume,[reasoning,commentary]],[third,thirdResume,[answer]]]){
    const {outcomes,completions}=catchUp(window,resume.id,turnId);
    assert.deepEqual(outcomes.filter(({outcome})=>outcome!=="append"&&outcome!=="drop"),[],"no delta needs a read");
    assert.ok(outcomes.some(({outcome})=>outcome==="append"),"later text came as deltas");
    for(const id of items){
      const ends=completions.filter(completion=>completion.id===id);assert.ok(ends.length>0,id+" completes");
      for(const end of ends)assert.equal(end.held,end.text,id+": the text the window built is the item's own");
    }
  }
  const {order,held}=catchUp(third,thirdResume.id,turnId),turn=(await third.request("thread/read",{threadId})).thread.turns.at(-1);
  assert.deepEqual(order,turn.items.map(item=>item.id),"the window holds the turn's items in the order a read gives them");
  for(const item of turn.items)if(textOf(item)!==null)assert.equal(held.get(item.id),textOf(item),item.id);
  assert.equal(held.get(answer),ANSWER);
  // The read's answer and the deltas after it give the segment's whole text.
  assert.equal(afterRead(third,answerRead.id,answer),ANSWER);
  // The window that takes the timeline alone built the reply the same way, from its open reply item and the draft's deltas.
  const timeline=catchUp(relay.timeline,timelineResume.id,turnId);
  assert.deepEqual(timeline.outcomes.filter(({outcome})=>outcome!=="append"&&outcome!=="drop"),[]);
  assert.deepEqual(timeline.completions.filter(completion=>completion.id===`assistant-${turnId}`).map(completion=>completion.held),[ANSWER]);
  // Once the turn ended, the item is stored and complete, and a resume has no running turn and no reply so far.
  const ended=await third.request("trebell/item/read",{threadId,turnId,itemId:answer});
  assert.deepEqual([ended.open,ended.turnStatus,ended.item.phase,ended.item.text],[false,"completed","final",ANSWER]);
  const idle=await third.request("thread/resume",{threadId,excludeTurns:true});
  assert.deepEqual([idle.liveTurn,idle.trebellLiveReply],[undefined,undefined]);
});

// WIRE-STREAM-01 and WIRE-HELLO-01 c: Native's reply delta that no draft showed goes to a window whose hello switched streamIdentity on
// (and not segments) with its item's id and its offset; a window that takes the timeline alone and a classic window get it as before,
// and a window that reads segments gets the text as its segment.
test("a window that takes streamIdentity gets Native's reply delta with its item's id and offset, other windows get it as before",{timeout:60_000},async t=>{
  const relay=await relayOn(t),identity=await relay.open({protocol:PROTOCOL_VERSION,accepts:["timeline","streamIdentity"],answers:[]}),segments=await relay.open(EVERY_FEATURE);
  assert.deepEqual(identity.hello.features,["timeline","streamIdentity"]);
  const short="The offsets count from zero.";
  const {turnId,threadId}=await relay.start("How does the parser count offsets?",[async(request,hook)=>{hook({type:"text",delta:short});return reply(short)}]);
  await Promise.all([relay.classic,relay.timeline,identity,segments].map(window=>window.waitFor(frame=>frame.method==="turn/completed")));
  const replyDeltas=window=>window.frames().filter(frame=>frame.method==="item/agentMessage/delta"&&frame.params.turnId===turnId).map(frame=>frame.params);
  assert.deepEqual(replyDeltas(relay.classic),[{threadId,turnId,delta:short}]);
  assert.deepEqual(replyDeltas(relay.timeline),[{threadId,turnId,delta:short}],"no offset a window that takes the timeline alone did not get before");
  assert.deepEqual(replyDeltas(identity),[{threadId,turnId,itemId:`assistant-${turnId}`,offset:0,delta:short}]);
  for(const frame of identity.frames().filter(frame=>frame.method==="item/agentMessage/delta"))assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame));
  assert.deepEqual(replyDeltas(segments).map(params=>params.itemId),[`segment-${turnId}-1`]);
});

// WIRE-SEGMENT-01's rule that the open segment lives in the turn's live record: a Trebell that stopped mid-turn (a crash) kept only the
// segments that had closed. The live record keeps the open segment and what ended after it, and the next start puts them in the turn
// in their places, the segment closed as commentary as a turn's end closes it; classic windows read the turn as before.
test("a crash mid-turn leaves the open segment and the thought that ended after it in the turn, in order, and classic windows read the turn as before",{timeout:60_000},async t=>{
  const relay=await relayOn(t,{liveReplySaveMs:50}),streaming=gate(),segments=await relay.open(EVERY_FEATURE),said="I'll check the parser's offsets.",asked="Which file holds them?";
  const {threadId,turnId}=await relay.start("Fix the parser's offsets.",[
    async(request,hook)=>{hook({type:"text",delta:said});hook({type:"reasoning",delta:asked});hook({type:"tool_call"});streaming.at(request).catch(()=>{});return untilAborted(request)},
  ]);
  await streaming.reached;await segments.waitFor(frame=>frame.method==="item/completed"&&frame.params.item?.id===`reasoning-${turnId}-1`);
  const open={type:"textSegment",id:`segment-${turnId}-1`,phase:null,text:said,reply:null,superseded:null},thought={type:"reasoning",id:`reasoning-${turnId}-1`,summary:[],content:[asked]};
  let record=null;for(let tries=0;tries<200&&!record?.items;tries++){record=relay.threadStore.liveTurn(threadId);if(!record?.items)await new Promise(resolve=>setTimeout(resolve,25))}
  assert.deepEqual(record,{turnId,delivered:true,reply:"",items:[{...open,startedAtMs:startOf(segments,open.id)},thought]},"the live record holds the open segment and the thought waiting for it");
  // What a crash leaves: the stored thread, read as the next start reads it.
  const crashed=new AgentThreadStore(relay.env);
  try{
    crashed.reconcileRestart({continueAfterRestart:false});
    const thread=crashed.get(threadId),turn=thread.turns.find(entry=>entry.id===turnId);
    assert.equal(turn.status,"failed");
    assert.deepEqual(turn.items.map(item=>item.id),[`user-${turnId}`,open.id,thought.id]);
    assert.deepEqual(turn.items[1],{...open,phase:"commentary"},"the open segment stays, closed as commentary");
    assert.deepEqual(turn.items[2],thought);
    assert.deepEqual(classicAnswer("thread/read",{thread}).thread.turns.find(entry=>entry.id===turnId).items.map(item=>item.id),[`user-${turnId}`],"a classic window reads the turn as before");
    assert.equal(crashed.liveTurn(threadId),null,"the live record is taken in");
  }finally{crashed.close()}
});

// A real local command behind the scripted provider. Each gate needs a file that only the window's test writes, so output
// buffered until the process exits cannot pass a live check. The builtin's normal timeout and the relay's close both stop it.
const OUTPUT="item/commandExecution/outputDelta",CALL="call_print";
async function printer(relay,body,options={}){
  await writeFile(join(relay.repo,"print.mjs"),`
    import {existsSync} from 'node:fs';
    import {setTimeout as wait} from 'node:timers/promises';
    async function gate(n){while(!existsSync('seen-'+n))await wait(10)}
    ${body}
  `);
  const run={id:CALL,namespace:"trebell_terminal",name:"run",arguments:JSON.stringify({command:process.execPath,args:["print.mjs"],...options})};
  return {run,go:n=>writeFile(join(relay.repo,"seen-"+n),"")};
}
async function command(t,body,options={},relayOptions={}){
  const relay=await relayOn(t,{liveReplySaveMs:50,...relayOptions}),next=await relay.open(EVERY_FEATURE),requests=[];
  const {run,go}=await printer(relay,body,options);
  const {threadId,turnId}=await relay.start("What does the printer say?",[
    async()=>reply("Checking the printer.",[run]),
    async request=>{requests.push(request);return reply("Checked the printer.")},
  ],"full");
  const output=offset=>next.waitFor(frame=>frame.method===OUTPUT&&frame.params.offset===offset,5000);
  return {...relay,next,go,output,requests,threadId,turnId,read:{threadId,turnId,itemId:CALL}};
}
const commandItem=turn=>turn.items.find(item=>item.id===CALL);
const commandFrames=window=>window.frames().filter(frame=>frame.params?.itemId===CALL||frame.params?.item?.id===CALL);
const ended=window=>window.waitFor(frame=>frame.method==="turn/completed");
async function recordedCommand(threadStore,threadId,text){
  for(let n=0;n<100;n++){
    const saved=threadStore.liveTurn(threadId)?.items?.find(item=>item.id===CALL);
    if(saved?.aggregatedOutput===text)return saved;
    await new Promise(resolve=>setTimeout(resolve,20));
  }
  assert.fail("the command's output did not reach the live record");
}

test("a stderr line cannot expose a split stdout field in any Native display or saved item",{timeout:60_000},async t=>{
  const fixture="saffronLampSampleOnly";
  const {next,classic,threadId,read,go,requests,threadStore}=await command(t,`
    process.stdout.write('password=');await gate(1);
    process.stderr.write('notice\\n');await gate(2);
    process.stdout.write('${fixture}\\n');await gate(3);
  `);
  const displayed=()=>commandFrames(next).filter(frame=>frame.method===OUTPUT||frame.method==="item/tool/progress");
  for(let i=1;i<=3;i++){
    await next.waitFor(()=>displayed().length>=i,5000);
    if(i<3)await go(i);
  }
  const resume=await next.request("thread/resume",{threadId,excludeTurns:true}),current=await next.request("trebell/item/read",read);
  const shown=current.item.aggregatedOutput,saved=await recordedCommand(threadStore,threadId,shown);
  assert.equal(commandItem(resume.liveTurn).aggregatedOutput,shown);
  await go(3);await Promise.all([ended(next),ended(classic)]);
  const stored=commandItem(threadStore.get(threadId).turns.at(-1));
  assert.equal(stored.aggregatedOutput,shown);
  assert.equal(requests.length,1);
  for(const value of [classic.messages,requests[0].messages,stored.rawOutput,displayed(),resume.liveTurn,current,saved,stored.aggregatedOutput]){
    assert.equal(JSON.stringify(value).includes(fixture),false);
  }
  assert.match(shown,/\[redacted\]\n$/);
});

test("a configured value split after a field prefix stays out of every Native command display",{timeout:60_000},async t=>{
  const fixture="SunnyGardenMockOnly";
  const {env,next,classic,go,threadId,read,threadStore}=await command(t,`
    process.stdout.write('Bearer ${fixture.slice(0,5)}');await gate(1);
    process.stderr.write('${fixture.slice(5)}\\n');await gate(2);
  `,{},{fixtureEnv:{SAMPLE_SECRET:fixture}});
  const frames=()=>commandFrames(next).filter(frame=>frame.method===OUTPUT||frame.method==="item/tool/progress");
  await next.waitFor(()=>frames().length>=1,5000);await go(1);
  await next.waitFor(()=>frames().length>=2,5000);
  const mid=await next.request("trebell/item/read",read),resume=await next.request("thread/resume",{threadId,excludeTurns:true});
  const saved=await recordedCommand(threadStore,threadId,mid.item.aggregatedOutput);
  await go(2);const end=await ended(next);
  assert.equal(commandItem((await ended(classic)).params.turn).aggregatedOutput,undefined);
  const reopened=new AgentThreadStore(env);
  try{
    const stored=commandItem(reopened.get(threadId).turns.at(-1));
    for(const item of [mid.item,commandItem(resume.liveTurn),saved,commandItem(end.params.turn),stored])assert.equal(item.aggregatedOutput,"Bearer [redacted]\n");
    for(const {params} of frames())assert.doesNotMatch(params.delta??params.item.aggregatedOutput,/Sunny|GardenMockOnly/);
  }finally{reopened.close()}
});

test("a force-stopped prompt settling between two prints cannot rewind the next turn's output",{timeout:60_000},async t=>{
  const started=Promise.withResolvers(),old=Promise.withResolvers();
  t.after(()=>old.resolve());
  const relay=await relayOn(t,{stopConfirmMs:80}),next=await relay.open(EVERY_FEATURE);
  const {run,go}=await printer(relay,`process.stdout.write('one\\n');await gate(1);process.stdout.write('two\\n');await gate(2);`);
  const {threadId,turnId}=await relay.start("Wait for Stop.",[
    async()=>{started.resolve();await old.promise;throw Object.assign(new Error("stopped"),{name:"AbortError"})},
    ()=>reply("Printing.",[run]),()=>reply("Done."),
  ],"full");
  await started.promise;
  assert.equal((await next.request("turn/interrupt",{threadId,turnId})).unanswered,true);
  assert.equal((await next.request("turn/forceStop",{threadId,turnId})).ended,true);
  const {turn}=await next.request("turn/start",{threadId,model:"claude-opus-5-5",modelProvider:"anthropic",permissionProfile:"full",input:[{type:"text",text:"Run the printer."}]});
  const deltas=()=>commandFrames(next).filter(frame=>frame.method===OUTPUT&&frame.params.turnId===turn.id).map(({params})=>[params.offset,params.delta]);
  await next.waitFor(()=>deltas().length===1,5000);
  assert.deepEqual(deltas(),[[0,"one\n"]]);
  old.resolve();await new Promise(resolve=>setImmediate(resolve));await go(1);
  await next.waitFor(()=>deltas().length===2,5000);await go(2);
  const end=await next.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.id===turn.id);
  assert.deepEqual(deltas(),[[0,"one\n"],[4,"two\n"]]);
  assert.equal(commandItem(end.params.turn).aggregatedOutput,"one\ntwo\n");
});

// WIRE-STREAM-02 a, WIRE-READ-01 b and WIRE-RESUME-01. The two pipes contribute in the order read, not grouped by pipe.
test("four timed lines reach the window before Native can exit, and a second window resumes and reads halfway without repeats",{timeout:60_000},async t=>{
  const lines=["first\n","second \u{1d11e}\n","third\n","last\n"],whole=lines.join("");
  const {next,classic,timeline,open,output,go,requests,threadStore,threadId,turnId,read}=await command(t,`
    for(const [i,line] of ${JSON.stringify(lines)}.entries()){
      await wait(500);(i===2?process.stderr:process.stdout).write(line);await gate(i);
    }
  `);
  let resumed,resume,reading,held="";
  for(const [i,delta] of lines.entries()){
    const frame=await output(held.length);
    assert.deepEqual(frame.params,{...read,offset:held.length,delta});
    assert.deepEqual(frameIssues(frame,{from:"server"}),[]);
    assert.equal(requests.length,0,"the tool has not returned to the model");
    held+=delta;
    if(i===1){
      resumed=await open(EVERY_FEATURE);resume=resumed.send("thread/resume",{threadId,excludeTurns:true});
      const answer=await resume.answer,item=commandItem(answer.liveTurn);
      assert.deepEqual(frameIssues({id:resume.id,result:answer},{from:"server",method:"thread/resume"}),[]);
      assert.deepEqual(answer.liveTurn.items.map(item=>item.id),[`user-${turnId}`,`segment-${turnId}-1`,CALL]);
      assert.deepEqual([item.type,item.status,item.aggregatedOutput,item.startedAtMs],["dynamicToolCall","inProgress",held,startOf(next,CALL)]);
      reading=resumed.send("trebell/item/read",read);
      assert.deepEqual(await reading.answer,{item,open:true,turnStatus:"inProgress"});
      assert.equal(commandItem((await classic.request("thread/read",{threadId})).thread.turns.at(-1)).aggregatedOutput,undefined);
      const saved=await recordedCommand(threadStore,threadId,held);
      assert.deepEqual([saved.aggregatedOutput,saved.startedAtMs],[held,item.startedAtMs]);
    }
    await go(i);
  }
  await Promise.all([classic,timeline,next,resumed].map(ended));
  assert.deepEqual(commandFrames(next).map(frame=>frame.method),["item/started",OUTPUT,OUTPUT,OUTPUT,OUTPUT,"item/completed"]);
  const done=await resumed.request("trebell/item/read",read),completed=commandFrames(next).at(-1).params.item;
  assert.deepEqual(done,{item:completed,open:false,turnStatus:"completed"});
  assert.equal(completed.aggregatedOutput,whole);
  assert.equal(afterRead(resumed,reading.id,CALL),whole);
  const caught=catchUp(resumed,resume.id,turnId);
  assert.deepEqual(caught.completions.filter(entry=>entry.id===CALL),[{id:CALL,held:whole,text:whole}]);
  assert.deepEqual(caught.outcomes.filter(entry=>entry.id===CALL).map(entry=>entry.outcome),["append","append"]);
  const thread=threadStore.get(threadId),stored=commandItem(thread.turns.at(-1));
  assert.equal(stored.aggregatedOutput,whole);
  assert.equal(threadStore.liveTurn(threadId),null);
  // What the step says of itself goes only to a window that shows steps (WIRE-SHAPE-02).
  const {aggregatedOutput,main,...original}=completed;
  assert.equal(main,"node print.mjs");
  for(const window of [classic,timeline]){
    assert.deepEqual(commandFrames(window).map(frame=>frame.method),["item/started","item/completed"]);
    assert.deepEqual(commandFrames(window).at(-1).params.item,original);
    assert.equal(commandItem((await ended(window)).params.turn).aggregatedOutput,undefined);
    const {thread:plain}=await window.request("thread/read",{threadId});
    assert.deepEqual(commandItem(plain.turns.at(-1)),original);
    assert.deepEqual(nativeMessagesFromThread(thread),nativeMessagesFromThread(plain),"reopening sends no streamed output to the provider");
    for(const method of ["thread/items/list","thread/turns/list"]){
      const page=await window.request(method,{threadId,turnId,itemsView:"full"});
      assert.match(JSON.stringify(page),/call_print/);
      assert.doesNotMatch(JSON.stringify(page),/aggregatedOutput/);
    }
  }
  const {rawOutput}=original;
  assert.deepEqual([rawOutput.exitCode,rawOutput.stdout,rawOutput.stderr,rawOutput.truncated],[0,lines[0]+lines[1]+lines[3],lines[2],false]);
  assert.equal(requests.length,1);
  const results=requests[0].messages.filter(message=>message.role==="tool");
  assert.equal(results.length,1);
  assert.doesNotMatch(results[0].content,/aggregatedOutput|startedAtMs/);
  assert.ok(results[0].content.includes(JSON.stringify(rawOutput.stdout))&&results[0].content.includes(JSON.stringify(rawOutput.stderr)));
});

test("a whole progress output replaces its prefix, then a split UTF-8 character reaches the window once at the new offset",{timeout:60_000},async t=>{
  const {next,classic,go,output,read}=await command(t,`
    process.stdout.write('https://example.invalid/');await gate(0);
    process.stdout.write('pair#fixture\\n');await gate(1);
    const word=Buffer.from('行');process.stdout.write(Buffer.concat([Buffer.from('row '),word.subarray(0,1)]));await gate(2);
    process.stdout.write(word.subarray(1));await gate(3);
  `);
  assert.equal((await output(0)).params.delta,"https://example.invalid/");await go(0);
  const replacement="[pairing-url]\n";
  const progress=await next.waitFor(frame=>frame.method==="item/tool/progress"&&frame.params.item.aggregatedOutput===replacement);
  assert.deepEqual(frameIssues(progress,{from:"server"}),[]);
  const reading=next.send("trebell/item/read",read);
  assert.equal((await reading.answer).item.aggregatedOutput,replacement);await go(1);
  assert.equal((await output(replacement.length)).params.delta,"row ");await go(2);
  assert.equal((await output(replacement.length+4)).params.delta,"行");await go(3);
  await Promise.all([next,classic].map(ended));
  assert.equal(afterRead(next,reading.id,CALL),replacement+"row 行");
  assert.equal((await next.request("trebell/item/read",read)).item.aggregatedOutput,replacement+"row 行");
  assert.deepEqual(commandFrames(classic).map(frame=>frame.method),["item/started","item/completed"]);
});

test("Stop does not release unfinished URL user information as the last output",{timeout:60_000},async t=>{
  const {next,output,threadId,turnId,read,requests}=await command(t,`process.stdout.write('line\\nhttps://unit:noncredential');await gate(0);`);
  assert.ok((await output(0)).params.delta.startsWith("line\n"));
  await next.request("turn/interrupt",{threadId,turnId});
  assert.equal((await ended(next)).params.turn.status,"cancelled");
  const stopped=await next.request("trebell/item/read",read);
  assert.equal(requests.length,0);
  assert.doesNotMatch(stopped.item.aggregatedOutput,/noncredential/);
  for(const {params} of commandFrames(next))assert.doesNotMatch(params.delta??params.item?.aggregatedOutput??"",/noncredential/);
});

test("Stop keeps the Native command's bounded output in the stopped item without repeating it or sending it to classic",{timeout:60_000},async t=>{
  const {next,classic,output,threadId,turnId,read,requests}=await command(t,`process.stderr.write('a'.repeat(2048));await gate(0);`,{max_output_bytes:1024});
  const prefix="a".repeat(1024);
  assert.equal((await output(0)).params.delta,prefix);
  await next.request("turn/interrupt",{threadId,turnId});
  const end=await ended(next);await ended(classic);
  assert.equal(end.params.turn.status,"cancelled");
  assert.deepEqual(commandFrames(next).map(frame=>frame.method),["item/started",OUTPUT,"item/completed"]);
  const stopped=commandFrames(next).at(-1).params.item;
  assert.deepEqual([stopped.status,stopped.aggregatedOutput],["stopped",prefix]);
  assert.deepEqual(await next.request("trebell/item/read",read),{item:stopped,open:false,turnStatus:"cancelled"});
  assert.equal(commandItem((await next.request("thread/read",{threadId})).thread.turns.at(-1)).aggregatedOutput,prefix);
  assert.doesNotMatch(JSON.stringify(commandFrames(classic)),/aggregatedOutput|a{50}/);
  assert.equal(requests.length,0);
});

test("a restart during the tool write delay keeps the Native output already in the live record, on one stopped call",{timeout:60_000},async t=>{
  // Freeze the relay's clock so the first output waits for the trailing tool write. No request flushes it.
  const {env,threadId,threadStore,output}=await command(t,`process.stdout.write('partial');await gate(0);`,{},{now:()=>1_765_350_100_050});
  await output(0);
  const saved=await recordedCommand(threadStore,threadId,"partial");
  const crashed=new AgentThreadStore(env);
  try{
    assert.deepEqual(crashed.reconcileRestart({continueAfterRestart:true}),[],"a command cut off by a crash must not be repeated");
    const calls=crashed.get(threadId).turns.at(-1).items.filter(item=>item.id===CALL);
    assert.deepEqual(calls.map(item=>[item.status,item.aggregatedOutput,item.startedAtMs]),[["stopped",saved.aggregatedOutput,undefined]]);
    assert.equal(crashed.liveTurn(threadId),null);
  }finally{crashed.close()}
});

test("a virtualized answer keeps the display's bounded head and tail, not a new copy of the model's preview",{timeout:60_000},async t=>{
  // Get past the bound's 8192-character head before releasing the tail. Cutting a shorter prefix could be an append.
  const {next,classic,go,read,requests}=await command(t,`process.stdout.write('head\\n'+'y'.repeat(10000));await gate(0);process.stdout.write('x'.repeat(270000)+'tail\\n');await gate(1);`);
  await next.waitFor(frame=>frame.method===OUTPUT&&frame.params.offset+frame.params.delta.length===10005);
  await go(0);
  const progress=await next.waitFor(frame=>frame.method==="item/tool/progress"&&frame.params.item.aggregatedOutput?.endsWith("tail\n"));
  const shown=progress.params.item.aggregatedOutput;
  assert.equal(shown.length,256*1024);
  assert.ok(shown.startsWith("head\n")&&shown.includes("Trebell truncated"));
  assert.equal((await next.request("trebell/item/read",read)).item.aggregatedOutput,shown);
  await go(1);await Promise.all([next,classic].map(ended));
  const done=(await next.request("trebell/item/read",read)).item;
  assert.equal(done.aggregatedOutput,shown);
  assert.ok(done.rawOutput._trebell_output.handle);
  assert.equal(commandFrames(classic).at(-1).params.item.rawOutput._trebell_output.handle,done.rawOutput._trebell_output.handle);
  const result=requests[0].messages.find(message=>message.role==="tool");
  assert.ok(result.content.includes(done.rawOutput._trebell_output.handle));
  assert.doesNotMatch(result.content,/aggregatedOutput|x{50000}/);
});
