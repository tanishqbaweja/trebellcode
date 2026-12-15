// Trebell Native's reasoning where its provider gives it (docs/ui-spec/15-wire.md WIRE-STREAM-02 c, WIRE-SHAPE-01, WIRE-COEXIST-05;
// 03-conversation CONV-REASON-01). Anthropic's thinking streams, through the real provider manager and Anthropic adapter, to a Native
// call's stream observer as reasoning events, before the call's text, while the request and the reply stay the ones sent without an
// observer; OpenAI's reasoning text is never passed on (it stays off in version 1). On the real relay, with a scripted provider, a
// window whose hello switches segments on gets each run of a call's thinking as a reasoning item of the turn, its start, its deltas
// with their offsets and its end, before the call's text, stored in its place and read back there, also when steering cuts the thought
// off or the thought comes after the call's text; a classic window and a window that takes the timeline alone, watching the same turn,
// get none of it, in frames or in reads.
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
import { nativeStreamOptions } from "../src/native-reply-streaming.mjs";
import { ProviderManager } from "../src/provider-manager.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { classicAnswer, classicFrame, isNativeReasoning, lastNativeReasoningNumber, nativeReasoningId, segmentsAnswer, turnWithinBound, turnWithoutTextSegments } from "../src/text-segments.mjs";
import { HELLO_FEATURES, PROTOCOL_VERSION, frameIssues } from "../src/ui-protocol/index.mjs";
import { anthropicManager, sse, usage, withRoot } from "./fixtures/anthropic-recorded-turns.mjs";

const THOUGHT=["First, the offsets.\n","Then the **tests**."],ANSWER="The offsets count from the start of the line.";
const REQUEST={model:"claude-opus-5-5",messages:[{role:"system",content:"You are Trebell Native."},{role:"user",content:"How does the parser count offsets?"}],tools:[]};
// A reply of Anthropic's own API that thinks and then answers, streamed as the API streams it: the thinking block's deltas, its
// signature, then the text block.
const thinkingStream=()=>sse([
  {type:"message_start",message:{id:"msg_thinks",type:"message",role:"assistant",model:"claude-opus-5-5",content:[],usage}},
  {type:"content_block_start",index:0,content_block:{type:"thinking",thinking:"",signature:""}},
  ...THOUGHT.map(thinking=>({type:"content_block_delta",index:0,delta:{type:"thinking_delta",thinking}})),
  {type:"content_block_delta",index:0,delta:{type:"signature_delta",signature:"EqQBCkYIBxgCKkBRecorded"}},
  {type:"content_block_stop",index:0},
  {type:"content_block_start",index:1,content_block:{type:"text",text:""}},
  {type:"content_block_delta",index:1,delta:{type:"text_delta",text:ANSWER}},
  {type:"content_block_stop",index:1},
  {type:"message_delta",delta:{stop_reason:"end_turn"},usage:{output_tokens:40,output_tokens_details:{thinking_tokens:24}}},
  {type:"message_stop"},
]);
const replyOf=result=>({text:result.text,toolCalls:result.toolCalls,usage:result.usage,finishReason:result.finishReason,kept:result.anthropicContent});

test("Anthropic's thinking reaches a Native call's stream observer as reasoning events before the call's text, and the request and the reply are the ones sent without an observer",()=>withRoot(async root=>{
  const {manager,bodies}=anthropicManager(root,[thinkingStream(),thinkingStream()]),events=[];
  const observed=await manager.turn("anthropic",REQUEST,nativeStreamOptions("anthropic",event=>events.push(event)));
  const plain=await manager.turn("anthropic",REQUEST,nativeStreamOptions("anthropic",null));
  assert.deepEqual(events,[...THOUGHT.map(delta=>({type:"reasoning",delta})),{type:"text",delta:ANSWER}]);
  assert.deepEqual(bodies[0],bodies[1],"the request is the same with an observer as without one");
  assert.equal(observed.text,ANSWER);
  assert.deepEqual(replyOf(observed),replyOf(plain),"and so is the reply, its kept thinking included");
}));

test("OpenAI's reasoning text stays off: the reasoning summary a Responses stream carries reaches no observer, which gets the answer's text alone",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-native-reasoning-openai-")),events=[];
  const reasoning={id:"rs_1",type:"reasoning",summary:[{type:"summary_text",text:THOUGHT[0]}]};
  const answer={id:"msg_1",type:"message",role:"assistant",status:"completed",content:[{type:"output_text",text:ANSWER,annotations:[]}]};
  const stream=[
    {type:"response.created",response:{id:"resp_1",object:"response",status:"in_progress"}},
    {type:"response.output_item.added",output_index:0,item:{...reasoning,summary:[]}},
    {type:"response.reasoning_summary_part.added",output_index:0,item_id:"rs_1",summary_index:0,part:{type:"summary_text",text:""}},
    {type:"response.reasoning_summary_text.delta",output_index:0,item_id:"rs_1",summary_index:0,delta:THOUGHT[0]},
    {type:"response.output_item.done",output_index:0,item:reasoning},
    {type:"response.output_item.added",output_index:1,item:{...answer,status:"in_progress",content:[]}},
    {type:"response.output_text.delta",output_index:1,item_id:"msg_1",content_index:0,delta:ANSWER},
    {type:"response.output_item.done",output_index:1,item:answer},
    {type:"response.completed",response:{id:"resp_1",object:"response",status:"completed",output:[reasoning,answer],usage:{input_tokens:30,output_tokens:50,total_tokens:80}}},
  ];
  const fetchFn=async()=>new Response(stream.map(event=>`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join(""),{status:200,headers:{"content-type":"text/event-stream"}});
  const manager=new ProviderManager({env:{OPENAI_API_KEY:"sk-reasoning-fixture",TREBELL_HOME:home,TREBELL_OPENAI_RESPONSES_WEBSOCKET:"0"},fetchFn});
  try{
    const result=await manager.turn("openai",{...REQUEST,model:"gpt-5.6"},{streamResponses:true,...nativeStreamOptions("openai",event=>events.push(event))});
    assert.equal(result.text,ANSWER);
  }finally{manager.close();await rm(home,{recursive:true,force:true,maxRetries:8,retryDelay:100})}
  assert.deepEqual(events,[{type:"text",delta:ANSWER}]);
});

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
  await request("initialize",{clientInfo:{name:hello?"trebell-code-next":"trebell-code",title:"Trebell Code",version:"reasoning-test"},capabilities:{experimentalApi:true}});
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

// The relay with Trebell Native on Anthropic through a scripted provider: each provider call takes the next step, which gets the
// request and the call's stream hook, as the provider manager's stream sink would call it. A classic window, a window of the new UI
// (every feature of version 1) and one whose hello takes the timeline alone are open before the turn.
async function relayOn(t){
  const root=await mkdtemp(join(tmpdir(),"trebell-reasoning-relay-")),repo=join(root,"repo");await mkdir(repo,{recursive:true});
  await writeFile(join(repo,"parser.mjs"),"export const offset=0;\n","utf8");await writeFile(join(repo,"parser.test.mjs"),"import { offset } from './parser.mjs';\n","utf8");
  const env={...process.env,TREBELL_HOME:join(root,"home")},state=new TrebellStateStore(env);
  state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",modelProvider:"anthropic",activeEnvironmentId:null});
  const runtimeManager=new AgentRuntimeManager({state,env}),threadStore=new AgentThreadStore(env),script=[];
  const nativeProviderTurn=async request=>{const step=script.shift();if(!step)throw new Error("unexpected provider call");const hook=request[NATIVE_REPLY_STREAM];return step(request,typeof hook==="function"?hook:()=>{})};
  const server=createServer((_request,response)=>{response.writeHead(404);response.end()});
  const relay=attachAgentRelay(server,{runtimeManager,threadStore,terminals:{},state,contextEngine:new ContextEngine(),nativeProviderTurn,version:"reasoning-test"});
  await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
  const url=`ws://127.0.0.1:${server.address().port}/api/agent/ws`;
  const classic=await openWindow(url),next=await openWindow(url,{protocol:PROTOCOL_VERSION,accepts:[...HELLO_FEATURES],answers:[]});
  const timeline=await openWindow(url,{protocol:PROTOCOL_VERSION,accepts:["timeline"],answers:[]});
  t.after(async()=>{classic.close();next.close();timeline.close();await relay.close().catch(()=>{});await new Promise(resolve=>server.close(()=>resolve()));threadStore.close?.();state.close?.();await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100})});
  assert.ok(next.hello.features.includes("segments"),"the new UI's window reads segments");
  assert.deepEqual(timeline.hello.features,["timeline"]);
  const settings={model:"claude-opus-5-5",modelProvider:"anthropic",permissionProfile:"auto"};
  async function start(prompt,steps){
    script.push(...steps);
    const {thread}=await classic.request("thread/start",{...settings,cwd:repo,projectless:false,dynamicTools:[]});
    const ended=Promise.all([classic,next,timeline].map(window=>window.waitFor(frame=>frame.method==="turn/completed")));
    const {turn}=await classic.request("turn/start",{...settings,threadId:thread.id,input:[{type:"text",text:prompt}]});
    return {threadId:thread.id,turnId:turn.id,ended};
  }
  return {classic,next,timeline,start};
}

const reply=(text,toolCalls=[])=>({id:"msg-"+text.length+"-"+toolCalls.length,provider:"anthropic",model:"claude-opus-5-5",text,toolCalls,finishReason:toolCalls.length?"tool_calls":"stop",usage:{inputTokens:120,outputTokens:40,totalTokens:160}});
const readCall=(id,path)=>({id,namespace:"trebell_workspace",name:"read_file",arguments:JSON.stringify({path})});
const reasoningFrame=(frame,id)=>(frame.method==="item/reasoning/textDelta"&&frame.params.itemId===id)||((frame.method==="item/started"||frame.method==="item/completed")&&frame.params.item?.id===id);

// WIRE-STREAM-02 c, CONV-REASON-01 a's data, WIRE-SHAPE-01 b, WIRE-COEXIST-05.
test("a window that reads segments gets each run of a Native call's thinking as a reasoning item, streamed with offsets before the call's text and read back in its place, while a classic window and a timeline window get none of it",{timeout:60_000},async t=>{
  const relay=await relayOn(t),commentary="I'll read the parser and then its test.",checked="The parser counts from zero.";
  const {threadId,turnId,ended}=await relay.start("How does the parser count offsets?",[
    // A call that thinks, writes, then asks for a tool: its run of thought ends at its text.
    async(request,hook)=>{for(const delta of THOUGHT)hook({type:"reasoning",delta});hook({type:"text",delta:commentary});hook({type:"tool_call"});return reply(commentary,[readCall("call_parser","parser.mjs")])},
    // One that thinks and asks for a tool with no text: its run of thought ends at the tool call.
    async(request,hook)=>{hook({type:"reasoning",delta:checked});hook({type:"tool_call"});return reply("",[readCall("call_tests","parser.test.mjs")])},
    // And one that answers without thinking.
    async(request,hook)=>{hook({type:"text",delta:ANSWER});return reply(ANSWER)},
  ]);
  await ended;
  const frames=relay.next.frames,first=`reasoning-${turnId}-1`,second=`reasoning-${turnId}-2`;
  for(const frame of frames)assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame));
  const at=match=>frames.findIndex(match),started=id=>at(frame=>frame.method==="item/started"&&frame.params.item?.id===id),completed=id=>at(frame=>frame.method==="item/completed"&&frame.params.item?.id===id);
  for(const [id,text] of [[first,THOUGHT.join("")],[second,checked]]){
    const own=frames.filter(frame=>reasoningFrame(frame,id));
    assert.deepEqual(own[0].params.item,{type:"reasoning",id,summary:[],content:[""]},"it starts with no text");
    const deltas=own.filter(frame=>frame.method==="item/reasoning/textDelta").map(frame=>frame.params);let length=0;
    for(const delta of deltas){assert.deepEqual({contentIndex:delta.contentIndex,offset:delta.offset,threadId:delta.threadId,turnId:delta.turnId},{contentIndex:0,offset:length,threadId,turnId});length+=delta.delta.length}
    assert.equal(deltas.map(delta=>delta.delta).join(""),text,"its deltas join to its text");
    assert.deepEqual(own.at(-1),{method:"item/completed",params:{threadId,turnId,item:{type:"reasoning",id,summary:[],content:[text]},completedAtMs:own.at(-1).params.completedAtMs}});
  }
  assert.ok(completed(first)<started(`segment-${turnId}-1`),"the first call's thought ends before its text starts");
  assert.ok(started(second)>completed("call_parser")&&completed(second)<started("call_tests"),"the second call's thought comes after the first tool and ends at its own tool call");
  // The read gives the turn's items as its frames built them (WIRE-SHAPE-01 b).
  const read=async window=>(await window.request("thread/read",{threadId,includeTurns:true})).thread.turns[0].items.map(item=>item.id);
  assert.deepEqual(await read(relay.next),[`user-${turnId}`,first,`segment-${turnId}-1`,"call_parser",second,"call_tests",`segment-${turnId}-2`]);
  // A classic window and a window that takes the timeline alone get the turn as before: no reasoning, in frames or in reads.
  for(const window of [relay.classic,relay.timeline]){
    assert.doesNotMatch(JSON.stringify(window.frames),new RegExp(`reasoning-${turnId}`));
    assert.deepEqual(window.frames.filter(frame=>frame.method==="item/reasoning/textDelta"),[]);
    assert.deepEqual(await read(window),[`user-${turnId}`,"call_parser","call_tests",`assistant-${turnId}`]);
    const items=(await window.request("thread/items/list",{threadId,turnId})).data.map(entry=>entry.item.id);
    assert.deepEqual(items.filter(id=>id.startsWith("reasoning-")),[]);
  }
});

// A call that waits until it is aborted (steering), after telling the test it has streamed.
const thinksUntilAborted=(request,streamed)=>new Promise((_resolve,reject)=>{streamed();request.signal.addEventListener("abort",()=>reject(Object.assign(new Error("aborted"),{name:"AbortError"})),{once:true})});
// The items a window's frames built for the turn, by id in the order they first came: the turn's own at its start, then each item's.
function framedItems(frames,turnId){
  const ids=[];
  for(const frame of frames){
    if(frame.method==="turn/started"&&frame.params.turn.id===turnId)ids.push(...frame.params.turn.items.map(item=>item.id));
    else if((frame.method==="item/started"||frame.method==="item/completed")&&frame.params.turnId===turnId&&!ids.includes(frame.params.item.id))ids.push(frame.params.item.id);
  }
  return ids;
}
const readItems=async(window,threadId)=>(await window.request("thread/read",{threadId,includeTurns:true})).thread.turns[0].items;

// WIRE-SHAPE-01 b: steering cuts off a call that is thinking, and its run of thought ends at once, so the relay stores it before the
// steered message and a read gives them in the order their frames started them, as for a segment steering cuts off
// (tests/native-text-segments-relay.test.mjs).
test("steering while a call thinks ends its run of thought at once, stored before the steered message so a read gives them in the order they started",{timeout:60_000},async t=>{
  const relay=await relayOn(t),thought="Tap or node:test? Tap, I think.";let streamed;const streaming=new Promise(resolve=>{streamed=resolve});
  const {threadId,turnId,ended}=await relay.start("Add a test for the offsets.",[
    async(request,hook)=>{hook({type:"reasoning",delta:thought});return thinksUntilAborted(request,streamed)},
    async(request,hook)=>{hook({type:"text",delta:"I wrote it with node:test."});return reply("I wrote it with node:test.")},
  ]);
  await streaming;
  const id=`reasoning-${turnId}-1`;
  await relay.next.waitFor(frame=>frame.method==="item/started"&&frame.params.item?.id===id);
  const steered=await relay.classic.request("turn/steer",{threadId,expectedTurnId:turnId,input:[{type:"text",text:"Use node:test instead."}]});
  assert.equal(steered.accepted,true);
  await ended;
  const frames=relay.next.frames,completed=match=>frames.findIndex(frame=>frame.method==="item/completed"&&match(frame.params.item));
  const steer=frames[completed(item=>String(item?.id).startsWith("steer-"))].params.item.id;
  assert.ok(completed(item=>item?.id===id)<completed(item=>item?.id===steer),"the thought ends before the steered message comes");
  assert.deepEqual(frames[completed(item=>item?.id===id)].params.item.content,[thought],"it stays as it streamed");
  const read=(await readItems(relay.next,threadId)).map(item=>item.id);
  assert.deepEqual(read,[`user-${turnId}`,id,steer,`segment-${turnId}-1`]);
  assert.deepEqual(read,framedItems(frames,turnId),"the read gives the items the frames built, in order");
});

// WIRE-SHAPE-01 b: adaptive thinking interleaves thought with a reply, so a call can write, think, then ask for a tool (a progress note
// streams as a thinking block right before the tool call it introduces). The run of thought ends at the tool call, but the call's
// segment, which started first, closes only as the call returns; in a text-only answer the thought ends before the answer's segment
// closes at the turn's end. Each thought is stored right after its segment, so a read gives the items in the order their frames
// started them.
test("a thought that starts after its call's text is stored after that text's segment, so a read keeps the order the frames started them in",{timeout:60_000},async t=>{
  const relay=await relayOn(t),note="The parser first.",aside="From zero, as the test says.";
  const {threadId,turnId,ended}=await relay.start("How does the parser count offsets?",[
    async(request,hook)=>{hook({type:"text",delta:"Let me look."});hook({type:"reasoning",delta:note});hook({type:"tool_call"});return reply("Let me look.",[readCall("call_parser","parser.mjs")])},
    async(request,hook)=>{hook({type:"text",delta:"The offsets"});hook({type:"reasoning",delta:aside});hook({type:"text",delta:" count from zero."});return reply("The offsets count from zero.")},
  ]);
  await ended;
  const frames=relay.next.frames;
  for(const frame of frames)assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame));
  const started=frames.filter(frame=>frame.method==="item/started"&&frame.params.turnId===turnId).map(frame=>frame.params.item.id);
  assert.deepEqual(started,[`segment-${turnId}-1`,`reasoning-${turnId}-1`,"call_parser",`segment-${turnId}-2`,`reasoning-${turnId}-2`]);
  const items=await readItems(relay.next,threadId);
  assert.deepEqual(items.map(item=>item.id),[`user-${turnId}`,...started]);
  assert.deepEqual(items.map(item=>item.id),framedItems(frames,turnId),"the read gives the items the frames built, in order");
  // The answer's segment holds the reply whole, and each thought is kept as it streamed.
  const byId=id=>items.find(item=>item.id===id);
  assert.deepEqual([byId(`segment-${turnId}-2`).phase,byId(`segment-${turnId}-2`).text],["final","The offsets count from zero."]);
  assert.deepEqual([byId(`reasoning-${turnId}-1`).content,byId(`reasoning-${turnId}-2`).content],[[note],[aside]]);
  // A classic window reads the turn as before.
  assert.deepEqual((await readItems(relay.classic,threadId)).map(item=>item.id),[`user-${turnId}`,"call_parser",`assistant-${turnId}`]);
});

// The stored item (src/text-segments.mjs): named after its turn as a segment is, left out of every classic view (WIRE-COEXIST-05) while a
// harness's reasoning, which names no turn, stays as classic windows have always read it, and the first to go when the store bounds a
// turn's items.
test("Native's reasoning items are named after their turn and left out of every classic view, a harness's reasoning stays, and the store's bound drops them first",()=>{
  const turnId="tu-7",user={type:"userMessage",id:`user-${turnId}`,content:[{type:"text",text:"How?"}]},reply={type:"agentMessage",id:`assistant-${turnId}`,text:"Done."};
  const thought={type:"reasoning",id:nativeReasoningId(turnId,1),summary:[],content:[THOUGHT.join("")]},later={...thought,id:nativeReasoningId(turnId,2)};
  const harness={type:"reasoning",id:"reasoning-5f1c2d3e-0000-4000-8000-000000000001",summary:[],content:["A harness's thought."]};
  assert.equal(thought.id,"reasoning-tu-7-1");
  assert.deepEqual([isNativeReasoning(thought,turnId),isNativeReasoning(harness,turnId),isNativeReasoning(thought,"tu-8"),isNativeReasoning(user,turnId)],[true,false,false,false]);
  const turn={id:turnId,status:"completed",items:[user,thought,harness,reply]},thread={id:"th-1",runtime:"native",status:{type:"idle"},turns:[turn]};
  assert.deepEqual(turnWithoutTextSegments(turn).items,[user,harness,reply]);
  assert.deepEqual(classicAnswer("thread/read",{thread}).thread.turns[0].items,[user,harness,reply]);
  assert.deepEqual(classicAnswer("thread/turns/list",{data:[turn],nextCursor:null}).data[0].items,[user,harness,reply]);
  assert.deepEqual(classicAnswer("thread/items/list",{data:turn.items.map(item=>({turnId,item})),nextCursor:null}).data.map(entry=>entry.item.id),[user.id,harness.id,reply.id]);
  assert.equal(classicFrame("item/started",{threadId:"th-1",turnId,item:{...thought,content:[""]},startedAtMs:1}),null);
  assert.equal(classicFrame("item/completed",{threadId:"th-1",turnId,item:thought,completedAtMs:2}),null);
  assert.equal(classicFrame("item/reasoning/textDelta",{threadId:"th-1",turnId,itemId:thought.id,contentIndex:0,offset:0,delta:"First"}),null);
  assert.deepEqual(classicFrame("turn/completed",{threadId:"th-1",turn}).turn.items,[user,harness,reply]);
  const harnessDelta={threadId:"th-1",turnId,itemId:harness.id,delta:"A",contentIndex:0};
  assert.equal(classicFrame("item/reasoning/textDelta",harnessDelta),harnessDelta,"a harness's reasoning reaches classic windows as before");
  assert.deepEqual(segmentsAnswer("thread/read",{thread}).thread.turns[0].items,turn.items,"a window that reads segments reads it in its place");
  assert.equal(lastNativeReasoningNumber({id:turnId,items:[thought,{...thought,id:nativeReasoningId(turnId,4)},harness]}),4);
  const bounded={id:turnId,items:[user,thought,later,reply]};
  assert.deepEqual(turnWithinBound(bounded,3).items,[user,later,reply],"the oldest reasoning goes first");
  assert.deepEqual(turnWithinBound(bounded,2).items,[user,reply],"and never the turn's own items");
});
