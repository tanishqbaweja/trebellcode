// Trebell Native's model-call text as textSegment items on the real relay (docs/ui-spec/15-wire.md WIRE-SEGMENT-01 to WIRE-SEGMENT-03,
// WIRE-SHAPE-01, WIRE-COEXIST-05), with a scripted provider: a window whose hello switches segments on gets each eligible call's text as
// a segment of its own, its start, deltas and end, stored as it closes and read back in its place, with superseded marks for text that
// was replaced; a classic window, watching the same turns, gets no segment at all. The session's side of each rule is
// tests/native-text-segments.test.mjs; the recorded turn of the relay goldens is tests/relay-goldens.test.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket } from "ws";
import { attachAgentRelay } from "../src/agent-relay.mjs";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { ContextEngine } from "../src/context-engine.mjs";
import { NATIVE_REPLY_STREAM } from "../src/native-agent-session.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { HELLO_FEATURES, PROTOCOL_VERSION, frameIssues } from "../src/ui-protocol/index.mjs";

// A window on the relay: every notification it gets, in order, and its own requests' answers.
async function openWindow(url,hello){
  const ws=new WebSocket(url);await new Promise((resolve,reject)=>{ws.once("open",resolve);ws.once("error",reject)});
  const frames=[],answers=new Map(),waiters=[];let nextId=0;
  ws.on("message",raw=>{
    const message=JSON.parse(String(raw));
    if(message.id!=null&&!message.method&&answers.has(message.id)){const answer=answers.get(message.id);answers.delete(message.id);message.error?answer.reject(new Error(message.error.message)):answer.resolve(message.result);return}
    if(!message.method)return;
    frames.push(message);for(const waiter of [...waiters])if(waiter.match(message)){waiters.splice(waiters.indexOf(waiter),1);clearTimeout(waiter.timer);waiter.resolve(message)}
  });
  const request=(method,params)=>new Promise((resolve,reject)=>{const id=++nextId;answers.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))});
  await request("initialize",{clientInfo:{name:hello?"trebell-code-next":"trebell-code",title:"Trebell Code",version:"segments-test"},capabilities:{experimentalApi:true}});
  const helloAnswer=hello?await request("trebell/hello",hello):null;
  ws.send(JSON.stringify({method:"initialized",params:{}}));
  return {
    frames,request,hello:helloAnswer,close(){try{ws.close()}catch{}},
    waitFor(match,timeoutMs=20_000){
      const found=frames.find(match);if(found)return Promise.resolve(found);
      return new Promise((resolve,reject)=>{const waiter={match,resolve,timer:setTimeout(()=>{waiters.splice(waiters.indexOf(waiter),1);reject(new Error("No such frame came: "+frames.map(frame=>frame.method).join(", ")))},timeoutMs)};waiters.push(waiter)});
    },
  };
}

// The relay with Trebell Native on a scripted provider: each provider call takes the next step, which gets the request and the call's
// stream hook. A classic window and a window of the new UI (every feature of version 1) are open before the turn.
async function relayOn(t,{provider="openai",model="gpt-5.6"}={}){
  const root=await mkdtemp(join(tmpdir(),"trebell-segments-relay-")),repo=join(root,"repo");await mkdir(repo,{recursive:true});
  await writeFile(join(repo,"parser.mjs"),"export const offset=0;\n","utf8");await writeFile(join(repo,"parser.test.mjs"),"import { offset } from './parser.mjs';\n","utf8");
  const env={...process.env,TREBELL_HOME:join(root,"home")},state=new TrebellStateStore(env);
  state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",modelProvider:provider,activeEnvironmentId:null});
  const runtimeManager=new AgentRuntimeManager({state,env}),threadStore=new AgentThreadStore(env),script=[];
  const nativeProviderTurn=async request=>{const step=script.shift();if(!step)throw new Error("unexpected provider call");const hook=request[NATIVE_REPLY_STREAM];return step(request,typeof hook==="function"?hook:()=>{})};
  const server=createServer((_request,response)=>{response.writeHead(404);response.end()});
  const relay=attachAgentRelay(server,{runtimeManager,threadStore,terminals:{},state,contextEngine:new ContextEngine(),nativeProviderTurn,version:"segments-test"});
  await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
  const url=`ws://127.0.0.1:${server.address().port}/api/agent/ws`;
  const classic=await openWindow(url),next=await openWindow(url,{protocol:PROTOCOL_VERSION,accepts:[...HELLO_FEATURES],answers:[]});
  t.after(async()=>{classic.close();next.close();await relay.close().catch(()=>{});await new Promise(resolve=>server.close(()=>resolve()));threadStore.close?.();state.close?.();await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100})});
  assert.deepEqual(next.hello.features,["timeline","streamIdentity","segments","phases","submit","threadFeed","itemRead","toolAccess","harnesses","jobs","connections","usage"]);
  const settings={model,modelProvider:provider,permissionProfile:"auto"};
  // Starts a thread and its turn from the classic window; ended resolves once both windows have the turn's end.
  async function start(prompt,steps){
    script.push(...steps);
    const {thread}=await classic.request("thread/start",{...settings,cwd:repo,projectless:false,dynamicTools:[]});
    const ended=Promise.all([classic,next].map(window=>window.waitFor(frame=>frame.method==="turn/completed")));
    const {turn}=await classic.request("turn/start",{...settings,threadId:thread.id,input:[{type:"text",text:prompt}]});
    return {threadId:thread.id,turnId:turn.id,ended};
  }
  return {classic,next,threadStore,start};
}

const reply=(text,toolCalls=[],extra={})=>({id:"resp-"+text.length+"-"+toolCalls.length,provider:"openai",model:"gpt-5.6",text,toolCalls,finishReason:toolCalls.length?"tool_calls":"stop",usage:{inputTokens:120,outputTokens:40,totalTokens:160},...extra});
const readCall=(id,path)=>({id,namespace:"trebell_workspace",name:"read_file",arguments:JSON.stringify({path})});
// A call that waits until it is aborted (a Stop or steering), after telling the test it has streamed.
const streamedThenAborted=(request,streamed)=>new Promise((_resolve,reject)=>{streamed();request.signal.addEventListener("abort",()=>reject(Object.assign(new Error("aborted"),{name:"AbortError"})),{once:true})});

const isSegment=item=>item?.type==="textSegment";
const segmentFrame=frame=>((frame.method==="item/started"||frame.method==="item/completed")&&isSegment(frame.params?.item))||(frame.method==="item/agentMessage/delta"&&String(frame.params?.itemId||"").startsWith("segment-"));
// The segments a window's frames give, in the order they started: each one's text as its deltas join it and its last item/completed.
function segmentsOf(frames,turnId){
  const order=[],byId=new Map();
  for(const frame of frames.filter(segmentFrame)){
    assert.equal(frame.params.turnId,turnId);
    const id=frame.params.item?.id??frame.params.itemId;
    if(frame.method==="item/started"){assert.equal(byId.has(id),false,"a segment starts once");byId.set(id,{deltas:"",ends:[]});order.push(id);continue}
    const segment=byId.get(id);assert.ok(segment,"every frame of a segment comes after its start");
    if(frame.method==="item/agentMessage/delta"){assert.equal(segment.ends.length,0,"no delta after its segment's end");assert.equal(frame.params.offset,segment.deltas.length);segment.deltas+=frame.params.delta}
    else segment.ends.push(frame.params.item);
  }
  return order.map(id=>{const {deltas,ends}=byId.get(id);assert.equal(ends[0].text,deltas,"the completed text is its deltas joined");return {...ends.at(-1),ends:ends.length}});
}
// The items a window's frames built for the turn, by id in the order they first came: the turn's own at its start, then each item's.
function framedItems(frames,turnId){
  const ids=[];
  for(const frame of frames){
    if(frame.method==="turn/started"&&frame.params.turn.id===turnId)ids.push(...frame.params.turn.items.map(item=>item.id));
    else if((frame.method==="item/started"||frame.method==="item/completed")&&frame.params.turnId===turnId&&!ids.includes(frame.params.item.id))ids.push(frame.params.item.id);
  }
  return ids;
}
const readTurn=async(window,threadId)=>(await window.request("thread/read",{threadId})).thread.turns.at(-1);

// What every turn here holds the windows to: the new UI's window gets frames the wire contract reads and no draft, reset or reply frame;
// its frames build the turn's items in the order its read gives them (WIRE-SHAPE-01 b); and the classic window gets no segment.
async function assertWindows({classic,next,threadId,turnId}){
  for(const frame of next.frames)assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame));
  assert.deepEqual(next.frames.filter(frame=>frame.method==="item/agentMessage/reset"||(frame.method==="item/agentMessage/delta"&&!segmentFrame(frame))||(frame.method==="item/completed"&&frame.params.item?.type==="agentMessage")),[]);
  assert.doesNotMatch(JSON.stringify(classic.frames),/textSegment|segment-/);
  const turn=await readTurn(next,threadId),classicTurn=await readTurn(classic,threadId);
  assert.deepEqual(turn.items.map(item=>item.id),framedItems(next.frames,turnId),"the read gives the items the frames built, in order");
  assert.doesNotMatch(JSON.stringify(classicTurn),/textSegment/);
  return {turn,classicTurn,segments:segmentsOf(next.frames,turnId)};
}

test("text and a tool call, text and a tool call, then text alone give a window that reads segments commentary, commentary and final, stored and read in their places, and the classic window its reply",{timeout:60_000},async t=>{
  const relay=await relayOn(t),final="The offsets now count from the start of the line.";
  const {threadId,turnId,ended}=await relay.start("Fix the offsets in the parser's errors",[
    async(request,hook)=>{hook({type:"text",delta:"I'll read the parser first."});hook({type:"tool_call"});return reply("I'll read the parser first.",[readCall("call_parser","parser.mjs")])},
    async(request,hook)=>{hook({type:"text",delta:"Now its tests."});hook({type:"tool_call"});return reply("Now its tests.",[readCall("call_tests","parser.test.mjs")])},
    async(request,hook)=>{hook({type:"text",delta:"The offsets now count "});hook({type:"text",delta:"from the start of the line."});return reply(final)},
  ]);
  await ended;
  const {turn,classicTurn,segments}=await assertWindows({...relay,threadId,turnId});
  assert.deepEqual(segments,[
    {type:"textSegment",id:`segment-${turnId}-1`,phase:"commentary",text:"I'll read the parser first.",reply:null,superseded:null,ends:1},
    {type:"textSegment",id:`segment-${turnId}-2`,phase:"commentary",text:"Now its tests.",reply:null,superseded:null,ends:1},
    {type:"textSegment",id:`segment-${turnId}-3`,phase:"final",text:final,reply:{itemId:`assistant-${turnId}`,offset:0},superseded:null,ends:1},
  ]);
  assert.deepEqual(turn.items.map(item=>item.id),[`user-${turnId}`,`segment-${turnId}-1`,"call_parser",`segment-${turnId}-2`,"call_tests",`segment-${turnId}-3`]);
  assert.deepEqual(classicTurn.items.map(item=>item.id),[`user-${turnId}`,"call_parser","call_tests",`assistant-${turnId}`]);
  assert.equal(classicTurn.items.at(-1).text,final,"the reply is the final segment's text");
  // The turn's end gives the window that reads segments the same items, and a page of turns' summary its final segment as the answer.
  const end=relay.next.frames.find(frame=>frame.method==="turn/completed").params.turn;
  assert.deepEqual(end.items.map(item=>item.id),turn.items.map(item=>item.id));
  const summary=(await relay.next.request("thread/turns/list",{threadId,limit:5})).data[0];
  assert.deepEqual(summary.items.map(item=>item.id),[`user-${turnId}`,`segment-${turnId}-3`]);
  const page=(await relay.next.request("thread/items/list",{threadId,limit:3,sortDirection:"desc"})).data;
  assert.deepEqual(page.map(entry=>entry.item.id),[`segment-${turnId}-3`,"call_tests",`segment-${turnId}-2`]);
  // Stored as they closed: the thread store holds the segments with the reply after them.
  assert.deepEqual(relay.threadStore.get(threadId).turns[0].items.map(item=>item.id),[`user-${turnId}`,`segment-${turnId}-1`,"call_parser",`segment-${turnId}-2`,"call_tests",`segment-${turnId}-3`,`assistant-${turnId}`]);
});

// WIRE-SEGMENT-01 b, WIRE-SEGMENT-03 a and e: a turn whose one call answers with text has one segment, final, naming the reply at offset
// 0. The segment keeps the white space the answer ends with, which the stored reply, trimmed as the store keeps it, has not.
test("a turn whose only call answers with text has one final segment naming the reply, and keeps the white space the stored reply loses",{timeout:60_000},async t=>{
  const relay=await relayOn(t),answer="The offsets count from the start of the line.\n  ";
  const {threadId,turnId,ended}=await relay.start("How does the parser count offsets?",[
    async(request,hook)=>{hook({type:"text",delta:"The offsets count "});hook({type:"text",delta:"from the start of the line.\n  "});return reply(answer)},
  ]);
  await ended;
  const {turn,classicTurn,segments}=await assertWindows({...relay,threadId,turnId});
  assert.deepEqual(segments,[{type:"textSegment",id:`segment-${turnId}-1`,phase:"final",text:answer,reply:{itemId:`assistant-${turnId}`,offset:0},superseded:null,ends:1}]);
  assert.deepEqual(turn.items.map(item=>item.id),[`user-${turnId}`,`segment-${turnId}-1`],"no reply item in the read of a window that reads segments");
  const stored=classicTurn.items.at(-1);
  assert.deepEqual([stored.id,stored.text],[`assistant-${turnId}`,"The offsets count from the start of the line."]);
  assert.equal(turn.items[1].text.trim(),stored.text.trim());
});

test("a call that forces a tool makes no segment, and the text-only answer the loop did not take is marked rejected",{timeout:60_000},async t=>{
  const relay=await relayOn(t);
  const {threadId,turnId,ended}=await relay.start("Use trebell_workspace/read_file to read parser.mjs and say what it exports.",[
    async(request,hook)=>{hook({type:"text",delta:"It exports offset."});return reply("It exports offset.")},
    async(request,hook)=>{assert.equal(request.toolChoice?.name,"read_file");hook({type:"text",delta:"Reading it now."});return reply("Reading it now.",[readCall("call_forced","parser.mjs")])},
    async(request,hook)=>{hook({type:"text",delta:"parser.mjs exports one constant, offset."});return reply("parser.mjs exports one constant, offset.")},
  ]);
  await ended;
  const {turn,segments}=await assertWindows({...relay,threadId,turnId});
  assert.deepEqual(segments.map(({id,phase,superseded,reply:named})=>({id,phase,superseded,reply:named})),[
    {id:`segment-${turnId}-1`,phase:"final",superseded:{reason:"rejected"},reply:null},
    {id:`segment-${turnId}-2`,phase:"final",superseded:null,reply:{itemId:`assistant-${turnId}`,offset:0}},
  ]);
  assert.doesNotMatch(JSON.stringify(relay.next.frames),/Reading it now/);
  assert.deepEqual(turn.items.map(item=>item.id),[`user-${turnId}`,`segment-${turnId}-1`,"call_forced",`segment-${turnId}-2`]);
});

test("a call sent again marks what it streamed restart, and an answer the loop ends without is marked replaced, the loop's reply following as a final segment before the turn ends",{timeout:60_000},async t=>{
  const relay=await relayOn(t);
  const {threadId,turnId,ended}=await relay.start("How does the parser count offsets?",[
    async(request,hook)=>{hook({type:"text",delta:"The offsets are counted from"});hook({type:"restart"});hook({type:"text",delta:"The offsets count from the line's start."});return reply("The offsets count from the start of the line, and the tests cover it.")},
  ]);
  await ended;
  const {turn,classicTurn,segments}=await assertWindows({...relay,threadId,turnId});
  assert.deepEqual(segments.map(({id,phase,text,superseded,reply:named})=>({id,phase,text,superseded,reply:named})),[
    {id:`segment-${turnId}-1`,phase:"commentary",text:"The offsets are counted from",superseded:{reason:"restart"},reply:null},
    {id:`segment-${turnId}-2`,phase:"final",text:"The offsets count from the line's start.",superseded:{reason:"replaced"},reply:null},
    {id:`segment-${turnId}-3`,phase:"final",text:"The offsets count from the start of the line, and the tests cover it.",superseded:null,reply:{itemId:`assistant-${turnId}`,offset:0}},
  ]);
  // The loop's reply comes whole in one delta, before the turn's end.
  const frames=relay.next.frames,own=frames.filter(frame=>frame.params?.itemId===`segment-${turnId}-3`);
  assert.equal(own.length,1);assert.ok(frames.indexOf(own[0])<frames.findIndex(frame=>frame.method==="turn/completed"));
  assert.deepEqual(turn.items.map(item=>item.id),[`user-${turnId}`,`segment-${turnId}-1`,`segment-${turnId}-2`,`segment-${turnId}-3`]);
  assert.equal(classicTurn.items.at(-1).text,"The offsets count from the start of the line, and the tests cover it.");
});

test("CONV-MSG-01, WIRE-SHAPE-02: a message sent into a Trebell Native turn waits until the loop hands it to the model, in the new window's frames and reads alone",{timeout:60_000},async t=>{
  const relay=await relayOn(t),streaming=Promise.withResolvers(),held=Promise.withResolvers(),mine=item=>String(item?.id).startsWith("steer-");
  const {threadId,turnId,ended}=await relay.start("Write the tests.",[
    request=>new Promise((_resolve,reject)=>{streaming.resolve();request.signal.addEventListener("abort",()=>void held.promise.then(()=>reject(Object.assign(new Error("aborted"),{name:"AbortError"}))),{once:true})}),
    ()=>reply("Written with node:test."),
  ]);
  const said=window=>window.frames.flatMap(({method,params})=>method==="item/completed"&&mine(params.item)?[params.item.waits]:[]),read=async window=>(await window.request("thread/turns/list",{threadId,limit:1,itemsView:"full"})).data[0].items.filter(mine).map(item=>item.waits);
  await streaming.promise;await relay.classic.request("turn/steer",{threadId,expectedTurnId:turnId,input:[{type:"text",text:"Use node:test instead."}]});await relay.next.waitFor(({method,params})=>method==="item/completed"&&mine(params.item));
  assert.deepEqual([said(relay.next),said(relay.classic),await read(relay.next),await read(relay.classic)],[[true],[undefined],[true],[undefined]]);
  held.resolve();await ended;assert.deepEqual([said(relay.next),said(relay.classic),await read(relay.next)],[[true,undefined],[undefined],[undefined]]);
  assert.equal(relay.threadStore.get(threadId).turns.at(-1).items.find(mine).waits,undefined);for(const frame of relay.next.frames)assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame).slice(0,600));
});

test("steering marks the text it cut off steer, stored before the steered message so a read gives them in the order they started",{timeout:60_000},async t=>{
  const relay=await relayOn(t);let streamed;const streaming=new Promise(resolve=>{streamed=resolve});
  const {threadId,turnId,ended}=await relay.start("Add a test for the offsets.",[
    async(request,hook)=>{hook({type:"text",delta:"Writing the test with tap"});return streamedThenAborted(request,streamed)},
    async(request,hook)=>{hook({type:"text",delta:"I wrote it with node:test instead."});return reply("I wrote it with node:test instead.")},
  ]);
  await streaming;
  const steered=await relay.classic.request("turn/steer",{threadId,expectedTurnId:turnId,input:[{type:"text",text:"Use node:test instead."}]});
  assert.equal(steered.accepted,true);
  await ended;
  const {turn,segments}=await assertWindows({...relay,threadId,turnId});
  assert.deepEqual(segments.map(({id,phase,superseded})=>({id,phase,superseded})),[
    {id:`segment-${turnId}-1`,phase:"commentary",superseded:{reason:"steer"}},{id:`segment-${turnId}-2`,phase:"final",superseded:null},
  ]);
  const steer=turn.items.find(item=>String(item.id).startsWith("steer-"));
  assert.deepEqual(turn.items.map(item=>item.id),[`user-${turnId}`,`segment-${turnId}-1`,steer.id,`segment-${turnId}-2`]);
});

test("text a Stop cuts off stays as commentary, never final or superseded, and the stopped turn has no reply",{timeout:60_000},async t=>{
  const relay=await relayOn(t);let streamed;const streaming=new Promise(resolve=>{streamed=resolve});
  const {threadId,turnId,ended}=await relay.start("Explain the offsets.",[async(request,hook)=>{hook({type:"text",delta:"The offsets are"});return streamedThenAborted(request,streamed)}]);
  await streaming;await relay.classic.request("turn/interrupt",{threadId,turnId});
  await ended;
  const {turn,classicTurn,segments}=await assertWindows({...relay,threadId,turnId});
  assert.equal(turn.status,"cancelled");
  assert.deepEqual(segments,[{type:"textSegment",id:`segment-${turnId}-1`,phase:"commentary",text:"The offsets are",reply:null,superseded:null,ends:1}]);
  assert.deepEqual(classicTurn.items.map(item=>item.id),[`user-${turnId}`],"no reply is stored");
});

test("a segment closed already that the loop then drops gets a second item/completed with its mark: a refused response the Anthropic lane sends again",{timeout:60_000},async t=>{
  const relay=await relayOn(t,{provider:"anthropic",model:"claude-test"});
  const {threadId,turnId,ended}=await relay.start("Read the parser and explain the offsets.",[
    async(request,hook)=>{hook({type:"text",delta:"I'll read the parser."});hook({type:"tool_call"});return reply("I'll read the parser.",[readCall("call_refused","parser.mjs")],{finishReason:"refusal"})},
    async(request,hook)=>{hook({type:"text",delta:"The offsets count from 0."});return reply("The offsets count from 0.")},
  ]);
  await ended;
  const {turn,segments}=await assertWindows({...relay,threadId,turnId});
  assert.deepEqual(segments.map(({id,phase,superseded,reply:named,ends})=>({id,phase,superseded,reply:named,ends})),[
    {id:`segment-${turnId}-1`,phase:"commentary",superseded:{reason:"restart"},reply:null,ends:2},
    {id:`segment-${turnId}-2`,phase:"final",superseded:null,reply:{itemId:`assistant-${turnId}`,offset:0},ends:1},
  ]);
  const ends=relay.next.frames.filter(frame=>frame.method==="item/completed"&&frame.params.item.id===`segment-${turnId}-1`).map(frame=>frame.params.item.superseded);
  assert.deepEqual(ends,[null,{reason:"restart"}],"the first end, then the second with its mark");
  assert.deepEqual(turn.items.map(item=>item.id),[`user-${turnId}`,`segment-${turnId}-1`,`segment-${turnId}-2`],"the refused call's tool never ran");
  assert.deepEqual(turn.items[1].superseded,{reason:"restart"});
});
