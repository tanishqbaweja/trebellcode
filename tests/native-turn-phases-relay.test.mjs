// Trebell Native's turn phases, its usage after each model call and the stopping state on the real relay (docs/ui-spec/15-wire.md
// WIRE-PHASE-01, WIRE-PHASE-02, WIRE-USAGE-01), with a scripted provider. A window whose hello switches phases on gets what the turn is
// doing as trebell/turn/phase frames: a model call as Native's loop asks for it (its native.model.requested), a wait to send it again
// (native.model.retrying) and the call going again, the turn's tools once a call answers with tool calls, and a Stop the server takes
// and leaves unanswered. It gets Native's waits only as phases, and the turn's usage after each model call. A classic window and a window
// that takes the timeline alone, watching the same turns, get today's frames: no trebell/ frame, the error frames with willRetry, the
// wait row after the provider's silence, the Stop's unanswered row and usage only at the turn's end. Version 1 sends no progress note
// (trebell/turn/progress): model calls and their waits are phases. Native's reasoning is tests/native-reasoning.test.mjs.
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

const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));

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
  await request("initialize",{clientInfo:{name:hello?"trebell-code-next":"trebell-code",title:"Trebell Code",version:"phases-test"},capabilities:{experimentalApi:true}});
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
// stream hook. Three windows are open before the turn: a classic window, a window of the new UI (every feature of version 1) and one
// whose hello takes the timeline alone. options: the relay's own (its waits). beforeClose: what the test lets go before the relay closes
// (a provider call it holds, which the relay's close waits for).
async function relayOn(t,{provider="openai",model="gpt-5.6",options={},beforeClose=null}={}){
  const root=await mkdtemp(join(tmpdir(),"trebell-phases-relay-")),repo=join(root,"repo");await mkdir(repo,{recursive:true});
  await writeFile(join(repo,"parser.mjs"),"export const offset=0;\n","utf8");await writeFile(join(repo,"parser.test.mjs"),"import { offset } from './parser.mjs';\n","utf8");
  const env={...process.env,TREBELL_HOME:join(root,"home")},state=new TrebellStateStore(env);
  state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",modelProvider:provider,activeEnvironmentId:null});
  const runtimeManager=new AgentRuntimeManager({state,env}),threadStore=new AgentThreadStore(env),script=[];
  const nativeProviderTurn=async request=>{const step=script.shift();if(!step)throw new Error("unexpected provider call");const hook=request[NATIVE_REPLY_STREAM];return step(request,typeof hook==="function"?hook:()=>{})};
  const server=createServer((_request,response)=>{response.writeHead(404);response.end()});
  const relay=attachAgentRelay(server,{runtimeManager,threadStore,terminals:{},state,contextEngine:new ContextEngine(),nativeProviderTurn,version:"phases-test",...options});
  await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
  const url=`ws://127.0.0.1:${server.address().port}/api/agent/ws`;
  const classic=await openWindow(url),next=await openWindow(url,{protocol:PROTOCOL_VERSION,accepts:[...HELLO_FEATURES],answers:[]});
  const timeline=await openWindow(url,{protocol:PROTOCOL_VERSION,accepts:["timeline"],answers:[]});
  t.after(async()=>{beforeClose?.();classic.close();next.close();timeline.close();await relay.close().catch(()=>{});await new Promise(resolve=>server.close(()=>resolve()));threadStore.close?.();state.close?.();await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100})});
  assert.deepEqual(next.hello.features,["timeline","streamIdentity","segments","phases","submit","threadFeed","itemRead","toolAccess","harnesses","jobs","connections","usage"]);
  assert.deepEqual(timeline.hello.features,["timeline"]);
  const settings={model,modelProvider:provider,permissionProfile:"auto"};
  // Starts a thread and its turn from the classic window; ended resolves once every window has the turn's end.
  async function start(prompt,steps){
    script.push(...steps);
    const {thread}=await classic.request("thread/start",{...settings,cwd:repo,projectless:false,dynamicTools:[]});
    const ended=Promise.all([classic,next,timeline].map(window=>window.waitFor(frame=>frame.method==="turn/completed")));
    const {turn}=await classic.request("turn/start",{...settings,threadId:thread.id,input:[{type:"text",text:prompt}]});
    return {threadId:thread.id,turnId:turn.id,ended};
  }
  return {classic,next,timeline,threadStore,start};
}

const usageOf=(inputTokens,outputTokens,extra={})=>({inputTokens,outputTokens,totalTokens:inputTokens+outputTokens,...extra});
const reply=(text,toolCalls=[],extra={})=>({id:"resp-"+text.length+"-"+toolCalls.length,provider:"openai",model:"gpt-5.6",text,toolCalls,finishReason:toolCalls.length?"tool_calls":"stop",usage:usageOf(120,40),...extra});
const readCall=(id,path)=>({id,namespace:"trebell_workspace",name:"read_file",arguments:JSON.stringify({path})});
// A call that waits until it is aborted (a Stop), after telling the test it has streamed.
const streamedThenAborted=(request,streamed)=>new Promise((_resolve,reject)=>{streamed();request.signal.addEventListener("abort",()=>reject(Object.assign(new Error("aborted"),{name:"AbortError"})),{once:true})});

const phaseFrames=(window,turnId)=>window.frames.filter(frame=>frame.method==="trebell/turn/phase"&&frame.params.turnId===turnId);
const phasesOf=(window,turnId)=>phaseFrames(window,turnId).map(frame=>frame.params.phase);
const retryRows=window=>window.frames.filter(frame=>frame.method==="error"&&frame.params?.willRetry===true);
const usageFrames=(window,turnId)=>window.frames.filter(frame=>frame.method==="thread/tokenUsage/updated"&&frame.params.turnId===turnId);
const at=(window,frame)=>window.frames.indexOf(frame);

// What every turn here holds the windows to: the new UI's window gets frames the wire contract reads, and never a progress note; the
// classic window and the window that takes the timeline alone get no trebell/ frame (WIRE-HELLO-01 c, WIRE-COEXIST-05).
function assertWindows({classic,next,timeline}){
  for(const frame of next.frames)assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame));
  assert.deepEqual(next.frames.filter(frame=>frame.method==="trebell/turn/progress"),[],"version 1 sends no progress note");
  for(const window of [classic,timeline])assert.deepEqual(window.frames.filter(frame=>String(frame.method).startsWith("trebell/")),[]);
}

// WIRE-PHASE-01 a and c, WIRE-HELLO-01 c.
test("a Native turn's phases come from its loop: a model call before the call's text, working once the call answers with a tool call, then the next call counted, and windows without phases get none",{timeout:60_000},async t=>{
  const relay=await relayOn(t),final="The offsets now count from the start of the line.";
  const {turnId,ended}=await relay.start("Fix the offsets in the parser's errors",[
    async(request,hook)=>{await sleep(200);hook({type:"text",delta:"I'll read the parser first."});hook({type:"tool_call"});return reply("I'll read the parser first.",[readCall("call_parser","parser.mjs")])},
    async(request,hook)=>{hook({type:"text",delta:final});return reply(final)},
  ]);
  await ended;
  assertWindows(relay);
  const frames=phaseFrames(relay.next,turnId),phases=frames.map(frame=>frame.params.phase);
  assert.deepEqual(phases.map(phase=>phase.kind),["model-call","working","model-call"]);
  assert.deepEqual(phases.filter(phase=>phase.kind==="model-call").map(({model,provider,call})=>({model,provider,call})),[{model:"gpt-5.6",provider:"openai",call:1},{model:"gpt-5.6",provider:"openai",call:2}]);
  for(const [before,after] of [[phases[0],phases[1]],[phases[1],phases[2]]])assert.ok(before.startedAtMs<=after.startedAtMs,"each phase starts when it comes");
  const next=relay.next.frames,first=next.findIndex(frame=>frame.method==="item/started"&&frame.params.item?.type==="textSegment");
  assert.ok(at(relay.next,frames[0])<first,"the model call's phase comes before any of its text");
  const tool=next.findIndex(frame=>frame.method==="item/started"&&frame.params.item?.id==="call_parser"),toolDone=next.findIndex(frame=>frame.method==="item/completed"&&frame.params.item?.id==="call_parser");
  assert.ok(at(relay.next,frames[1])<tool,"working comes once the call answered, before its tool starts");
  assert.ok(at(relay.next,frames[2])>toolDone,"the next call comes after the tool");
  assert.ok(at(relay.next,frames[2])<next.findIndex(frame=>frame.method==="turn/completed"));
});

// WIRE-PHASE-01 b and d, CONV-RETRY-01's data: a wait is a retry-wait phase with its reason, the try it is on and when the call goes
// again; once the call goes again, its model-call phase comes back. Windows without phases get today's error frame for the rate limit.
test("Native's waits are retry-wait phases, a server error's and a rate limit's of 4 s, each followed by the call sent again, and a window with phases gets no error frame with willRetry while the others get today's",{timeout:60_000},async t=>{
  const relay=await relayOn(t),answer="The offsets count from the start of the line.";
  const {turnId,ended}=await relay.start("How does the parser count offsets?",[
    async()=>{throw Object.assign(new Error("OpenAI HTTP 500: The server had an error while processing your request."),{status:500})},
    async()=>{throw Object.assign(new Error("OpenAI HTTP 429: Rate limit reached."),{status:429,retryable:true,rateLimited:true,retryAfterMs:4000})},
    async(request,hook)=>{hook({type:"text",delta:answer});return reply(answer)},
  ]);
  await ended;
  assertWindows(relay);
  const phases=phasesOf(relay.next,turnId);
  assert.deepEqual(phases.map(phase=>phase.kind),["model-call","retry-wait","model-call","retry-wait","model-call"]);
  const [call,server,again,limited,last]=phases;
  assert.deepEqual({...server,retryAtMs:server.retryAtMs-server.startedAtMs,startedAtMs:0},{kind:"retry-wait",reason:"server",attempt:1,maxAttempts:3,retryAtMs:250,startedAtMs:0});
  assert.deepEqual({...limited,retryAtMs:limited.retryAtMs-limited.startedAtMs,startedAtMs:0},{kind:"retry-wait",reason:"rate-limit",attempt:2,maxAttempts:4,retryAtMs:4000,startedAtMs:0},"its retryAtMs 4 s after its start");
  // The same call goes again after each wait: its phase names it again, from when it went.
  for(const [wait,sent] of [[server,again],[limited,last]]){
    assert.deepEqual({...sent,startedAtMs:0},{...call,startedAtMs:0});
    assert.ok(sent.startedAtMs>=wait.retryAtMs-5,"the call goes again once the wait is over");
  }
  assert.deepEqual(retryRows(relay.next),[],"no error frame with willRetry for a window with phases");
  for(const window of [relay.classic,relay.timeline]){
    assert.deepEqual(retryRows(window).map(frame=>frame.params.error?.message),["Waiting on OpenAI API, which is limiting requests right now. Trying again in 4 s."],"today's frame for the rate limit");
  }
});

// WIRE-PHASE-01 c: the wait row of a call its provider has not answered stays the classic window's.
test("the classic window's wait row comes when the provider has not answered, as today, and a window with phases gets the call's phase instead",{timeout:60_000},async t=>{
  const relay=await relayOn(t,{options:{nativeProviderWaitNoticeMs:150}}),answer="The offsets count from the start of the line.";
  const {turnId,ended}=await relay.start("How does the parser count offsets?",[
    async(request,hook)=>{await sleep(700);hook({type:"text",delta:answer});return reply(answer)},
  ]);
  await ended;
  assertWindows(relay);
  for(const window of [relay.classic,relay.timeline]){
    assert.deepEqual(retryRows(window).map(frame=>[frame.params.waiting,frame.params.error?.message]),[[true,"Still waiting for OpenAI API to answer."]]);
  }
  assert.deepEqual(retryRows(relay.next),[]);
  assert.deepEqual(phasesOf(relay.next,turnId).map(phase=>phase.kind),["model-call"]);
});

// WIRE-USAGE-01 a and b.
test("a window with phases gets the turn's usage after each of its three model calls, its totals growing, while the classic window gets it once as the turn ends",{timeout:60_000},async t=>{
  const relay=await relayOn(t),final="parser.mjs exports offset, and its test imports it.";
  const calls=[usageOf(1000,50,{cachedInputTokens:800,reasoningOutputTokens:10}),usageOf(1200,60,{cachedInputTokens:1000}),usageOf(1400,70,{cachedInputTokens:1200,cacheWriteInputTokens:30})];
  const {turnId,ended}=await relay.start("Read the parser and its test, then say what they share.",[
    async(request,hook)=>{hook({type:"text",delta:"The parser first."});hook({type:"tool_call"});return reply("The parser first.",[readCall("call_parser","parser.mjs")],{usage:calls[0]})},
    async(request,hook)=>{hook({type:"text",delta:"Now its test."});hook({type:"tool_call"});return reply("Now its test.",[readCall("call_tests","parser.test.mjs")],{usage:calls[1]})},
    async(request,hook)=>{hook({type:"text",delta:final});return reply(final,[],{usage:calls[2]})},
  ]);
  await ended;
  assertWindows(relay);
  const counts=usage=>({totalTokens:usage.totalTokens,inputTokens:usage.inputTokens,cachedInputTokens:usage.cachedInputTokens||0,cacheWriteInputTokens:usage.cacheWriteInputTokens||0,outputTokens:usage.outputTokens,reasoningOutputTokens:usage.reasoningOutputTokens||0});
  const sum=list=>list.reduce((total,usage)=>Object.fromEntries(Object.keys(total).map(key=>[key,total[key]+counts(usage)[key]])),counts(usageOf(0,0)));
  const frames=usageFrames(relay.next,turnId),[ending]=usageFrames(relay.classic,turnId);
  assert.equal(usageFrames(relay.classic,turnId).length,1,"the classic window gets usage once");
  assert.equal(usageFrames(relay.timeline,turnId).length,1,"and so does a window without phases");
  assert.equal(frames.length,4,"three during the turn, then the turn's end as every window gets it");
  const during=frames.slice(0,3).map(frame=>frame.params.tokenUsage);
  assert.deepEqual(during.map(usage=>usage.total),[sum(calls.slice(0,1)),sum(calls.slice(0,2)),sum(calls)]);
  assert.ok(during[0].total.totalTokens<during[1].total.totalTokens&&during[1].total.totalTokens<during[2].total.totalTokens,"the totals grow");
  // The meter reads last: the latest call's prompt, its input and output.
  assert.deepEqual(during.map(usage=>usage.last),calls.map(counts));
  for(const usage of during)assert.equal(usage.cost,null);
  // Each comes after its call answered and before the next call: during the turn, not at its end.
  const calledAt=phaseFrames(relay.next,turnId).filter(frame=>frame.params.phase.kind==="model-call").map(frame=>at(relay.next,frame));
  assert.equal(calledAt.length,3);
  assert.ok(at(relay.next,frames[0])>calledAt[0]&&at(relay.next,frames[0])<calledAt[1]);
  assert.ok(at(relay.next,frames[1])>calledAt[1]&&at(relay.next,frames[1])<calledAt[2]);
  assert.ok(at(relay.next,frames[2])>calledAt[2]&&at(relay.next,frames[2])<at(relay.next,frames[3]));
  // The turn's end is today's frame, the same for every window but for what the turn came to beside it, and the last call's frame already said it.
  const {cost,...end}=frames[3].params;assert.deepEqual(end,ending.params);assert.deepEqual(cost,frames[2].params.cost);
  assert.deepEqual(during[2],ending.params.tokenUsage);
});

// WIRE-PHASE-02 a.
test("a Stop the turn answers: a window with phases gets stopping as the server takes it, then the turn's end, cancelled, and no stop-unanswered",{timeout:60_000},async t=>{
  const relay=await relayOn(t);let streamed;const streaming=new Promise(resolve=>{streamed=resolve});
  const {threadId,turnId,ended}=await relay.start("Explain the offsets.",[async(request,hook)=>{hook({type:"text",delta:"The offsets are"});return streamedThenAborted(request,streamed)}]);
  await streaming;
  const before=Date.now(),answered=await relay.classic.request("turn/interrupt",{threadId,turnId});
  assert.deepEqual(answered,{ok:true});
  await ended;
  assertWindows(relay);
  const frames=phaseFrames(relay.next,turnId),phases=frames.map(frame=>frame.params.phase);
  assert.deepEqual(phases.map(phase=>phase.kind),["model-call","stopping"]);
  assert.ok(phases[1].startedAtMs>=before-5&&phases[1].startedAtMs<=Date.now(),"stopping starts when the server takes the Stop");
  const end=relay.next.frames.find(frame=>frame.method==="turn/completed");
  assert.equal(end.params.turn.status,"cancelled");
  assert.ok(at(relay.next,frames[1])<at(relay.next,end));
  for(const window of [relay.classic,relay.timeline,relay.next])assert.deepEqual(window.frames.filter(frame=>frame.params?.stopUnanswered),[]);
});

// WIRE-PHASE-02 b: the one phase a timer makes.
test("a Stop the turn leaves unanswered: stop-unanswered comes after the Stop's wait, the Stop answers unanswered, windows without phases get today's row, and Force stop ends the turn",{timeout:60_000},async t=>{
  // The call ignores the Stop: it answers only once the test lets it, after Force stop, and before the relay closes, whose close waits
  // for the turn's call to settle.
  let streamed,release;const streaming=new Promise(resolve=>{streamed=resolve});
  const relay=await relayOn(t,{options:{stopConfirmMs:300},beforeClose:()=>release?.()});
  const {threadId,turnId,ended}=await relay.start("Explain the offsets.",[async(request,hook)=>{hook({type:"text",delta:"The offsets are"});streamed();return new Promise(resolve=>{release=()=>resolve(reply("The offsets are counted."))})}]);
  await streaming;
  const answered=await relay.classic.request("turn/interrupt",{threadId,turnId});
  assert.deepEqual(answered,{ok:true,unanswered:true});
  // The other windows' frames come on sockets of their own, so each is waited for.
  await relay.next.waitFor(frame=>frame.method==="trebell/turn/phase"&&frame.params.phase.kind==="stop-unanswered");
  await relay.timeline.waitFor(frame=>frame.params?.stopUnanswered===true);
  const phases=phasesOf(relay.next,turnId);
  assert.deepEqual(phases.map(phase=>phase.kind),["model-call","stopping","stop-unanswered"]);
  assert.ok(phases[2].startedAtMs-phases[1].startedAtMs>=290,"stop-unanswered comes once the Stop's wait is over: "+(phases[2].startedAtMs-phases[1].startedAtMs)+" ms");
  for(const window of [relay.classic,relay.timeline]){
    const rows=window.frames.filter(frame=>frame.params?.stopUnanswered);
    assert.deepEqual(rows.map(frame=>[frame.method,frame.params.willRetry,frame.params.waiting]),[["error",true,true]],"today's row");
  }
  assert.deepEqual(await relay.classic.request("turn/forceStop",{threadId,turnId}),{ok:true,ended:true});
  await ended;
  assertWindows(relay);
  // Everything sent to the new UI's window before the turn's end has come by now.
  assert.deepEqual(relay.next.frames.filter(frame=>frame.params?.stopUnanswered),[],"the phase stands in for the row");
  assert.equal(relay.next.frames.find(frame=>frame.method==="turn/completed").params.turn.status,"cancelled");
  assert.deepEqual(phasesOf(relay.next,turnId).map(phase=>phase.kind),["model-call","stopping","stop-unanswered"],"the turn's end ends the phase");
});
