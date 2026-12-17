// The thread feed on the real relay (docs/ui-spec/15-wire.md WIRE-FEED-01 to WIRE-FEED-04), with Trebell Native's provider scripted call by
// call: a window whose hello switched threadFeed on reads the feed's pages and gets each thread's record again whenever it changes: as a
// turn starts and ends, as an approval waits on the person and is answered, as a Stop is taken, as the thread is renamed, moved between
// sections, archived, brought back, rewound and deleted, and as the person sees it; never for streamed text. Threads of a harness that is
// not the active one are in it with their status, Codex's as the GUI server saw them on the Codex socket. Classic windows, and windows
// that take the timeline alone, get none of it. The feed's records themselves are tests/thread-feed.test.mjs's.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { attachAgentRelay } from "../src/agent-relay.mjs";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { createCodexFeedStatus } from "../src/codex-feed-status.mjs";
import { ContextEngine } from "../src/context-engine.mjs";
import { NATIVE_REPLY_STREAM } from "../src/native-agent-session.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { nextHello, openWindow } from "./fixtures/next-window.mjs";

// Activity an hour before the test runs, in whole seconds as the store keeps it.
const BASE_S=Math.floor(Date.now()/1000)-3600;
const SETTINGS={model:"gpt-5.6",modelProvider:"openai"};
function gate(){let open;const opened=new Promise(resolve=>{open=resolve});return {opened,open}}
const reply=(text,toolCalls=[])=>({id:"feed-reply-"+text.length+"-"+toolCalls.length,provider:"openai",model:"gpt-5.6",text,toolCalls,finishReason:toolCalls.length?"tool_calls":"stop",usage:{}});
// Native's own tool that writes a file in the thread's folder, which Supervised asks the person about.
const writeFileCall=(id,path,content)=>({id,namespace:"trebell_workspace",name:"write_file",arguments:JSON.stringify({path,content})});
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(check,what,ms=20_000){const end=Date.now()+ms;for(;;){const value=check();if(value)return value;if(Date.now()>end)throw new Error("Still waiting for "+what);await new Promise(resolve=>setTimeout(resolve,10))}}
// The thread's record in a changed frame, if the frame holds one.
const recordIn=(frame,threadId)=>frame.method==="trebell/threads/changed"?frame.params.threads.find(record=>record.id===threadId):undefined;
const feedFrames=window=>window.frames.filter(frame=>frame.method==="trebell/threads/changed");
// The first changed frame after the one with seq whose record of the thread matches, now or once it comes.
const recordAfter=(window,seq,threadId,match)=>window.waitFor(frame=>frame.method==="trebell/threads/changed"&&frame.params.seq>seq&&Boolean(recordIn(frame,threadId))&&match(recordIn(frame,threadId)));
const contract=window=>{for(const frame of window.frames)assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame))};

// The relay with Native active and its provider scripted: each call takes the next step of script, (request, stream) => the call's
// answer, stream giving the reply's text a piece at a time. codexThreads: what the server saw of Codex's threads.
async function relayOn(t,{codexThreads=null,options={}}={}){
  const root=await mkdtemp(join(tmpdir(),"trebell-feed-relay-")),repo=join(root,"repo");await mkdir(repo,{recursive:true});
  const env={...process.env,TREBELL_HOME:join(root,"home")},state=new TrebellStateStore(env);
  state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",modelProvider:"openai",activeEnvironmentId:null});
  const runtimeManager=new AgentRuntimeManager({state,env}),threadStore=new AgentThreadStore(env),script=[];
  const nativeProviderTurn=async request=>{const step=script.shift();if(!step)throw new Error("The test scripted no more provider calls.");const stream=request[NATIVE_REPLY_STREAM];return step(request,typeof stream==="function"?stream:()=>{})};
  const server=createServer((_request,response)=>{response.writeHead(404);response.end()});
  const relay=attachAgentRelay(server,{runtimeManager,threadStore,terminals:{},state,contextEngine:new ContextEngine(),nativeProviderTurn,version:"feed-test",codexThreads,...options});
  await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
  const url=`ws://127.0.0.1:${server.address().port}/api/agent/ws`,windows=[];
  const release=[];
  t.after(async()=>{for(const step of release)step();for(const window of windows)await window.close();await relay.close().catch(()=>{});await new Promise(resolve=>server.close(()=>resolve()));threadStore.close?.();state.close?.();await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100})});
  const open=async(hello=nextHello())=>{const window=await openWindow(url,hello);windows.push(window);return window};
  // Starts a Native thread and its turn from window, with permissionProfile, once the script has the turn's provider calls.
  async function start(window,prompt,steps,{permissionProfile="auto"}={}){
    script.push(...steps);
    const {thread}=await window.request("thread/start",{...SETTINGS,permissionProfile,cwd:repo,projectless:false,dynamicTools:[]});
    const {turn}=await window.request("turn/start",{...SETTINGS,permissionProfile,threadId:thread.id,input:[{type:"text",text:prompt}]});
    return {threadId:thread.id,turnId:turn.id};
  }
  return {root,repo,state,threadStore,open,start,release};
}
// A Native thread stored as the relay stores one, last active an hour ago.
function storedThread(threadStore,{runtime="native",cwd,name}){
  const thread=threadStore.create({runtime,cwd,name,providerMeta:{runtimeInstanceId:`${runtime}-default`,environmentId:null}});
  return threadStore.update(thread.id,{runtimeInstanceId:`${runtime}-default`,updatedAt:BASE_S},{touch:false});
}

test("WIRE-HELLO-01, WIRE-FEED-01, WIRE-FEED-02 c: the agent socket switches the thread feed on for a window that accepts it, which reads the feed and gets a renamed thread's record; a classic window and one that takes the timeline alone have neither method and get no changed frame",{timeout:60_000},async t=>{
  const relay=await relayOn(t),thread=storedThread(relay.threadStore,{cwd:relay.repo,name:"Fix the parser's offsets"});
  const next=await relay.open(),classic=await relay.open(null),timeline=await relay.open({...nextHello(),accepts:["timeline"]});
  assert.ok(next.hello.features.includes("threadFeed"),JSON.stringify(next.hello));
  assert.deepEqual(timeline.hello.features,["timeline"]);
  const answer=await next.request("trebell/threads/list",{limit:200});
  assert.deepEqual(frameIssues({id:1,result:answer},{from:"server",method:"trebell/threads/list"}),[]);
  assert.deepEqual(answer.threads.map(record=>[record.id,record.harness,record.title,record.activityAtMs]),[[thread.id,"native","Fix the parser's offsets",BASE_S*1000]]);
  for(const window of [classic,timeline])for(const [method,params] of [["trebell/threads/list",{}],["trebell/thread/seen",{threadId:thread.id}]])
    await assert.rejects(window.request(method,params),error=>error.code===-32601,method);
  // A rename from the classic window: every window gets thread/name/updated as before, the feed's window its record too.
  await classic.request("thread/name/set",{threadId:thread.id,name:"Fix the offsets"});
  const renamed=await next.waitFor(frame=>recordIn(frame,thread.id)?.title==="Fix the offsets");
  assert.ok(recordIn(renamed,thread.id).activityAtMs>BASE_S*1000,"a rename moves the thread's activity");
  await timeline.waitFor(frame=>frame.method==="thread/name/updated");await classic.waitFor(frame=>frame.method==="thread/name/updated");
  for(const window of [classic,timeline])assert.deepEqual(window.frames.filter(frame=>String(frame.method).startsWith("trebell/")),[]);
  contract(next);
});

test("WIRE-FEED-02 a, b, PRIN-ATTENTION-01 e: a Native turn's record comes as the turn starts, as each approval waits with an event of its own and is answered, and as the turn ends; the reply's streamed text sends no record, and a classic window gets none of it",{timeout:60_000},async t=>{
  const relay=await relayOn(t),classic=await relay.open(null),next=await relay.open(nextHello(["item/tool/requestApproval"]));
  await next.request("trebell/threads/list",{});
  // Each provider call after an approval waits until the test has seen the record say that nothing waits: records sent within 100 ms of
  // each other come together, so without the wait the next approval could already wait when the answered one's record is sent.
  const afterFirst=gate(),afterSecond=gate(),pieces=Array.from({length:32},(_value,index)=>`piece ${index}. `);
  const {threadId,turnId}=await relay.start(next,"Write the notes",[
    async()=>reply("",[writeFileCall("call_a","notes.md","Offsets count from the line start.\n")]),
    async()=>{await afterFirst.opened;return reply("",[writeFileCall("call_b","more.md","And from the file start.\n")])},
    // 32 pieces over about a second.
    async(_request,stream)=>{await afterSecond.opened;for(const piece of pieces){stream({type:"text",delta:piece});await sleep(30)}return reply(pieces.join(""))},
  ],{permissionProfile:"supervised"});
  for(const [index,after] of [afterFirst,afterSecond].entries()){
    const asked=await until(()=>next.asked.filter(message=>message.method==="item/tool/requestApproval")[index],`approval ${index+1}`);
    const waiting=await next.waitFor(frame=>recordIn(frame,threadId)?.attention?.id===`${threadId}:${turnId}:approval:${index+1}`);
    assert.deepEqual((({run,pending,attention})=>({run,pending,attention:attention.kind}))(recordIn(waiting,threadId)),{run:"working",pending:"approval",attention:"needs-you"});
    next.reply(asked.id,{decision:"accept"});
    const answered=await recordAfter(next,waiting.params.seq,threadId,record=>record.pending===null);
    assert.equal(recordIn(answered,threadId).attention.id,`${threadId}:${turnId}:approval:${index+1}`,"the answered request stays the latest event");
    after.open();
  }
  // The reply streams once the record says nothing waits: no record comes while its text does.
  const streamedFrom=feedFrames(next).at(-1).params.seq;
  await next.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.id===turnId);
  const ended=await recordAfter(next,streamedFrom,threadId,record=>record.run==="idle");
  const text=next.frames.map((frame,index)=>frame.method==="item/agentMessage/delta"&&frame.params.turnId===turnId?index:-1).filter(index=>index>=0);
  assert.ok(text.length>=10,"the reply streamed: "+text.length+" deltas");
  assert.deepEqual(next.frames.slice(text[0],text.at(-1)+1).filter(frame=>frame.method==="trebell/threads/changed"),[],"no record while the text streams");
  // The turn ended while no window of the new UI had seen the thread: it is unseen, finished, and that is the latest event.
  const record=recordIn(ended,threadId);
  assert.deepEqual({run:record.run,pending:record.pending,unseen:record.unseen,lastError:record.lastError,attention:[record.attention.id,record.attention.kind]},
    {run:"idle",pending:null,unseen:"finished",lastError:null,attention:[`${threadId}:${turnId}:finished:1`,"finished"]});
  assert.deepEqual(feedFrames(next).map(frame=>frame.params.seq),feedFrames(next).map((_frame,index)=>index+1));
  assert.deepEqual(classic.frames.filter(frame=>String(frame.method).startsWith("trebell/")),[]);
  contract(next);
});

test("WIRE-FEED-03 c, f: a running Native turn's record reads working, stopping once a Stop is taken, and idle once the turn ends, and the stopped turn leaves no unseen mark",{timeout:60_000},async t=>{
  const relay=await relayOn(t,{options:{stopConfirmMs:60_000}}),next=await relay.open();
  await next.request("trebell/threads/list",{});
  // The provider call is held, its Stop not heard, until the test lets it end.
  const reached=gate(),held=gate();relay.release.push(held.open);
  const {threadId,turnId}=await relay.start(next,"Read the parser",[async()=>{reached.open();await held.opened;return reply("Read it.")}]);
  await reached.opened;
  const working=await next.waitFor(frame=>recordIn(frame,threadId)?.run==="working");
  const stopping=next.request("turn/interrupt",{threadId,turnId});
  const taken=await recordAfter(next,working.params.seq,threadId,record=>record.run==="stopping");
  held.open();await stopping;
  const ended=await recordAfter(next,taken.params.seq,threadId,record=>record.run==="idle");
  assert.deepEqual((({unseen,lastError,attention})=>({unseen,lastError,attention}))(recordIn(ended,threadId)),{unseen:null,lastError:null,attention:null});
  assert.equal(relay.threadStore.get(threadId).turns.at(-1).status,"cancelled");
  contract(next);
});

test("WIRE-FEED-04 a, d, WIRE-FEED-03 e: a thread a classic window reads keeps its unseen mark; the new UI's seen mark takes it away, every window of the feed gets the record, and the meta records read as before; a thread the server does not have is refused",{timeout:60_000},async t=>{
  const relay=await relayOn(t),classic=await relay.open(null),next=await relay.open(),other=await relay.open();
  await next.request("trebell/threads/list",{});
  const {threadId}=await relay.start(classic,"Say hello",[async()=>reply("Hello.")]);
  const finished=await next.waitFor(frame=>recordIn(frame,threadId)?.unseen==="finished");
  await other.waitFor(frame=>recordIn(frame,threadId)?.unseen==="finished");
  // A classic window reads and resumes the thread: no view of the new UI's.
  await classic.request("thread/read",{threadId});await classic.request("thread/resume",{threadId,excludeTurns:false});
  assert.equal((await next.request("trebell/threads/list",{})).threads.find(record=>record.id===threadId).unseen,"finished");
  // What a classic window reads of the meta records (/api/state's catalog and /api/thread-meta?view=catalog), before the seen mark.
  const reads=()=>JSON.stringify({state:relay.state.snapshot({includeCollections:false,threadMetaView:"catalog",threadMetaLimit:250}),page:relay.state.threadMetaCatalogPage({limit:100}),meta:relay.state.threadMeta(threadId)});
  const before=reads();
  assert.deepEqual(await next.request("trebell/thread/seen",{threadId}),{ok:true});
  for(const window of [next,other])await recordAfter(window,finished.params.seq,threadId,record=>record.unseen===null);
  assert.equal(reads(),before);
  const refused=await next.request("trebell/thread/seen",{threadId:"th-99"}).then(()=>assert.fail("answered"),error=>error);
  assert.deepEqual({code:refused.code,message:refused.message,data:refused.data},{code:-32602,message:"This server has no thread th-99.",data:{reason:"no-thread"}});
  assert.deepEqual(frameIssues({id:62,error:{code:refused.code,message:refused.message,data:refused.data}},{from:"server",method:"trebell/thread/seen"}),[]);
  assert.deepEqual(classic.frames.filter(frame=>frame.method==="trebell/threads/changed"),[]);
  contract(next);
});

test("WIRE-FEED-01 a, SIDEBAR-LIST-01 g: with Trebell Native active, a Claude Code thread whose turn runs reads working, and a Codex thread reads what the server saw on the Codex socket, its approval and its turn's end coming in changed frames",{timeout:60_000},async t=>{
  const running=new Set(),waits=new Map(),codexThreads=createCodexFeedStatus({running:id=>running.has(id),waits:id=>waits.get(id)||[]});
  const relay=await relayOn(t,{codexThreads});
  // A Claude Code turn a classic window sent while Claude Code was the harness, still running.
  const claude=storedThread(relay.threadStore,{runtime:"claude",cwd:relay.repo,name:"Plan the migration"});
  relay.threadStore.addTurn(claude.id,{inputText:"Plan the migration"});
  // A Codex thread the classic window listed, which the catalog keeps.
  relay.state.updateThreadMeta("codex-port",{runtime:"codex",runtimeInstanceId:"codex-default",cwd:relay.repo,environmentId:null,threadSnapshot:{id:"codex-port",preview:"Port the tests",cwd:relay.repo,updatedAt:BASE_S,runtime:"codex"}});
  const next=await relay.open(),listed=Object.fromEntries((await next.request("trebell/threads/list",{})).threads.map(record=>[record.id,record]));
  assert.deepEqual([listed[claude.id].harness,listed[claude.id].run,listed[claude.id].title],["claude","working","Plan the migration"]);
  assert.deepEqual([listed["codex-port"].harness,listed["codex-port"].run,listed["codex-port"].title],["codex","idle","Port the tests"]);
  // Codex starts a turn and asks for an approval, as the GUI server sees them pass.
  running.add("codex-port");codexThreads.started("codex-port","turn-7");
  waits.set("codex-port",["item/fileChange/requestApproval"]);codexThreads.asked("codex-port","request-3","item/fileChange/requestApproval","turn-7");
  const asked=recordIn(await next.waitFor(frame=>recordIn(frame,"codex-port")?.pending==="approval"),"codex-port");
  assert.deepEqual([asked.run,asked.attention.id,asked.attention.kind],["working","codex-port:turn-7:approval:1","needs-you"]);
  // The turn ends.
  waits.delete("codex-port");running.delete("codex-port");codexThreads.changed("codex-port");codexThreads.ended("codex-port",{id:"turn-7",status:"completed"});
  const ended=recordIn(await next.waitFor(frame=>recordIn(frame,"codex-port")?.run==="idle"&&recordIn(frame,"codex-port")?.unseen==="finished"),"codex-port");
  assert.deepEqual([ended.pending,ended.attention.id],[null,"codex-port:turn-7:finished:1"]);
  contract(next);
});

test("WIRE-FEED-02, SIDEBAR-LIST-01 b: a rename sends the thread's record with its new title and later activity, a move to Pinned its section with its activity kept, an archive and a delete name it in removed, and a return from the archive brings it back",{timeout:60_000},async t=>{
  const relay=await relayOn(t),thread=storedThread(relay.threadStore,{cwd:relay.repo,name:"Fix offsets"}),next=await relay.open();
  await next.request("trebell/threads/list",{});
  await next.request("thread/name/set",{threadId:thread.id,name:"Fix the offsets"});
  const renamed=recordIn(await next.waitFor(frame=>recordIn(frame,thread.id)?.title==="Fix the offsets"),thread.id);
  assert.ok(renamed.activityAtMs>BASE_S*1000);
  await next.request("thread/section/move",{threadId:thread.id,sectionId:"Pinned"});
  const pinned=recordIn(await next.waitFor(frame=>recordIn(frame,thread.id)?.section.kind==="pinned"),thread.id);
  assert.equal(pinned.activityAtMs,renamed.activityAtMs,"a move between sections is no activity");
  await next.request("thread/archive",{threadId:thread.id});
  const archived=await next.waitFor(frame=>frame.method==="trebell/threads/changed"&&frame.params.removed.includes(thread.id));
  await next.request("thread/unarchive",{threadId:thread.id});
  const back=await next.waitFor(frame=>frame.params?.seq>archived.params.seq&&Boolean(recordIn(frame,thread.id)));
  assert.deepEqual([recordIn(back,thread.id).archived,recordIn(back,thread.id).section.kind],[false,"pinned"]);
  await next.request("thread/delete",{threadId:thread.id});
  await next.waitFor(frame=>frame.method==="trebell/threads/changed"&&frame.params.seq>back.params.seq&&frame.params.removed.includes(thread.id));
  assert.deepEqual((await next.request("trebell/threads/list",{})).threads,[]);
  contract(next);
});

test("WIRE-FEED-02, WIRE-FEED-03 b: a rewind that takes away a failed last turn sends the thread's record without its error, its unseen mark and its event",{timeout:60_000},async t=>{
  const relay=await relayOn(t),next=await relay.open();
  await next.request("trebell/threads/list",{});
  const {threadId,turnId}=await relay.start(next,"Read the parser",[async()=>{throw Object.assign(new Error("OpenAI API HTTP 400: The request was refused."),{status:400,retryable:false})}]);
  const failed=await next.waitFor(frame=>recordIn(frame,threadId)?.unseen==="failed");
  assert.deepEqual([recordIn(failed,threadId).attention?.id,typeof recordIn(failed,threadId).lastError?.message],[`${threadId}:${turnId}:failed:1`,"string"]);
  // The classic's rewind to before the failed turn, which leaves the thread no turn.
  await next.request("thread/revert",{threadId,beforeTurnId:turnId});
  const rewound=recordIn(await recordAfter(next,failed.params.seq,threadId,record=>record.lastError===null),threadId);
  assert.deepEqual({run:rewound.run,unseen:rewound.unseen,lastError:rewound.lastError,attention:rewound.attention},{run:"idle",unseen:null,lastError:null,attention:null});
  assert.deepEqual(relay.threadStore.get(threadId).turns,[]);
  contract(next);
});
