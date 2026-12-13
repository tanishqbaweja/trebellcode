// What Trebell Native sends the model for the next message of a thread it reopens is built from the thread as stored: the system and
// developer text, the brief of its compaction and the history the session rebuilds from the turns after it (src/agent-relay.mjs, the
// Native session's initialMessages; nativeMessagesFromThread). The model's text stored as segments (textSegment items,
// src/text-segments.mjs) must change none of it: the reply each turn stored is the history's assistant text, as before segments. This
// opens the same stored Native thread (tests/fixtures/stored-thread-fixtures.mjs) with and without segments on the real relay, resumes
// it, sends one message through the real ProviderManager over a scripted OpenAI socket (a fake key, no network), and compares what the
// session held and what went to the model, request by request and byte by byte on the wire.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket } from "ws";
import { attachAgentRelay } from "../src/agent-relay.mjs";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { ContextEngine } from "../src/context-engine.mjs";
import { NativeAgentSession } from "../src/native-agent-session.mjs";
import { nativeProviderTurn } from "../src/native-provider-turn.mjs";
import { OpenAiResponsesWebSocket } from "../src/openai-responses-websocket.mjs";
import { ProviderManager } from "../src/provider-manager.mjs";
import { RepositoryKnowledgeService } from "../src/repository-knowledge-service.mjs";
import { isTextSegment } from "../src/text-segments.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { messageItem, reasoningItem, reply, scriptedTransport, usage } from "./fixtures/native-benchmark-path-harness.mjs";
import { NATIVE_SEGMENT_COUNT, nativeFixtureThread, nativeFixtureThreadWithSegments, seedThreads } from "./fixtures/stored-thread-fixtures.mjs";

const MODEL="gpt-6-luna";
const QUESTION="What does range(0,0) return now?";
const ANSWER=["range(0,0) returns [0] now: the end is inclusive, so a range that starts where it ends holds that one value."];
// The answer, then spare answers, so a side that asked the model more often shows as a difference instead of a script error.
const SCRIPT=()=>({replies:[1,2,3,4].map(n=>reply("ws","resp_r"+n,[reasoningItem(0,"rs_r"+n),messageItem(1,"msg_r"+n,"final_answer",ANSWER)],usage(1900,40,0,12)))});
const SAFE_ENV=()=>{const env={};for(const key of ["PATH","Path","PATHEXT","SystemRoot","SYSTEMROOT","ComSpec","COMSPEC","WINDIR","TEMP","TMP","HOME","USERPROFILE"])if(process.env[key])env[key]=process.env[key];return env};
// Text that only the fixture's segments hold: the commentary, and the text that was replaced (a restart, a steer, a rejected answer).
const SEGMENT_ONLY=["then the tests","so I will make the end inclusive","Done: the fix is in.","Running the suite under","with npm test.","Writing the test with tap","with node:test instead."];

const roots=[];
after(()=>Promise.all(roots.map(root=>rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250}))));

// The project the fixture thread worked in, a git repository, as the one-config parity test makes its own.
async function fixtureRepo(){
  const root=await mkdtemp(join(tmpdir(),"trebell-resumed-request-")),repo=join(root,"repo");roots.push(root);
  await mkdir(join(repo,"src"),{recursive:true});
  await writeFile(join(repo,"src","range.mjs"),"export function range(start,end){\n  const out=[];\n  for(let i=start;i<=end;i++)out.push(i);\n  return out;\n}\n","utf8");
  await writeFile(join(repo,"package.json"),JSON.stringify({name:"range-fixture",type:"module",scripts:{test:"node --test"}},null,2)+"\n","utf8");
  const git=args=>execFileSync("git",args,{cwd:repo,windowsHide:true,stdio:"ignore",env:{...SAFE_ENV(),GIT_AUTHOR_NAME:"fixture",GIT_AUTHOR_EMAIL:"fixture@example.invalid",GIT_COMMITTER_NAME:"fixture",GIT_COMMITTER_EMAIL:"fixture@example.invalid"}});
  git(["init","-q"]);git(["add","-A"]);git(["commit","-qm","fixture"]);
  return {root,repo};
}

// Every NativeAgentSession that starts a message here is recorded with the messages it holds then.
const prompted=[];
const realPrompt=NativeAgentSession.prototype.prompt;
NativeAgentSession.prototype.prompt=function(prompt,options={}){prompted.push({prompt,options,messages:[...this.messages]});return realPrompt.call(this,prompt,options)};

function rpcClient(ws){
  let id=0;const pending=new Map(),notifications=[],waiters=[];
  ws.on("message",raw=>{
    const message=JSON.parse(String(raw));
    if(message.id!=null&&pending.has(message.id)){const target=pending.get(message.id);pending.delete(message.id);message.error?target.reject(new Error(message.error.message)):target.resolve(message.result);return}
    if(message.method){notifications.push(message);for(let index=waiters.length-1;index>=0;index--){const waiter=waiters[index];if(waiter.predicate(message)){waiters.splice(index,1);clearTimeout(waiter.timer);waiter.resolve(message)}}}
  });
  return {
    request(method,params={}){return new Promise((resolve,reject)=>{const requestId=++id;pending.set(requestId,{resolve,reject});ws.send(JSON.stringify({id:requestId,method,params}))})},
    waitFor(predicate,timeoutMs=60_000){const found=notifications.find(predicate);if(found)return Promise.resolve(found);return new Promise((resolve,reject)=>{const waiter={predicate,resolve,reject,timer:setTimeout(()=>{const index=waiters.indexOf(waiter);if(index>=0)waiters.splice(index,1);reject(new Error("Timed out waiting for a relay notification"))},timeoutMs)};waiters.push(waiter)})},
  };
}

// The app's relay on a home that holds only the stored thread: the window opens the thread (thread/resume, which starts its Native
// session from the stored history) and sends one message, as the classic window does. Each side runs in the same home folder, emptied
// first, so no path differs between them.
async function resumeAndSend({repo,home,thread}){
  await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250});await mkdir(home,{recursive:true});
  const env={...SAFE_ENV(),TREBELL_HOME:home};
  seedThreads(env,[thread]);
  const state=new TrebellStateStore(env);state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",modelProvider:"openai",activeEnvironmentId:null});
  const record={requestOrder:[],wsConnections:[],wsPayloads:[],fetches:[],turns:[]},scripted=scriptedTransport(SCRIPT(),record);
  const manager=new ProviderManager({env:{OPENAI_API_KEY:"resumed-request-fixture-key"},fetchFn:scripted.fetchFn,openAiResponsesWebSocketFactory:options=>new OpenAiResponsesWebSocket({...options,WebSocketClass:scripted.RecordingSocket})});
  const turnOf=manager.turn.bind(manager);manager.turn=(provider,request,options={})=>{record.turns.push({provider,request,options});return turnOf(provider,request,options)};
  const runtimeManager=new AgentRuntimeManager({state,env}),threadStore=new AgentThreadStore(env);
  const server=createServer((_req,res)=>{res.writeHead(404);res.end()});
  const relay=attachAgentRelay(server,{runtimeManager,threadStore,terminals:{},state,contextEngine:new ContextEngine(),repositoryKnowledge:new RepositoryKnowledgeService({state}),nativeProviderTurn:request=>nativeProviderTurn(manager,request,{provider:request.provider||"openai"}),nativeModelContextWindow:()=>null,version:"test"});
  await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
  const ws=new WebSocket(`ws://127.0.0.1:${server.address().port}/api/agent/ws`);await new Promise((resolve,reject)=>{ws.once("open",resolve);ws.once("error",reject)});
  const rpc=rpcClient(ws),before=prompted.length;
  try{
    const stored=threadStore.get(thread.id);
    await rpc.request("thread/resume",{threadId:thread.id});
    const {turn}=await rpc.request("turn/start",{threadId:thread.id,model:MODEL,modelProvider:"openai",cwd:repo,input:[{type:"text",text:QUESTION,textElements:[]}]});
    await rpc.waitFor(message=>message.method==="turn/completed"&&message.params?.turn?.id===turn.id);
    const ended=(await rpc.request("thread/read",{threadId:thread.id})).thread.turns.at(-1);assert.equal(ended?.id,turn.id,"the message's turn is the newest");
    return {stored,turnId:turn.id,turnStatus:ended?.status,prompted:prompted.slice(before),record,remaining:scripted.remaining()};
  }finally{
    try{ws.close()}catch{}await relay.close();await new Promise(resolve=>server.close(()=>resolve()));threadStore.close?.();state.close?.();
  }
}

// What a side held and sent, as plain data: functions by name, abort signals left out, and the new turn's id, which each side makes
// for itself, as <turn>.
function sent(side){
  const plain=value=>{const text=JSON.stringify(value,(key,child)=>key==="signal"?undefined:typeof child==="function"?"[function "+(child.name||"anonymous")+"]":child);return text===undefined?null:JSON.parse(text.split(side.turnId).join("<turn>"))};
  assert.equal(side.prompted.length,1,"one message started");
  return {
    // What the resumed session held as the message was sent: the system and developer text, the compaction's brief and the history.
    held:plain(side.prompted[0].messages),
    requests:side.record.turns.map(turn=>plain({provider:turn.provider,request:turn.request,options:{...turn.options,onStream:undefined}})),
    wire:{requestOrder:side.record.requestOrder,connections:plain(side.record.wsConnections),payloads:side.record.wsPayloads.map(payload=>payload.split(side.turnId).join("<turn>"))},
    remaining:side.remaining,
  };
}

test("a stored Native thread with the model's text stored as segments sends the model exactly the request on resume that it sends without them",async()=>{
  // The thread was worked the day before, so the message sent now is its newest turn.
  const {root,repo}=await fixtureRepo(),home=join(root,"home"),startS=Math.floor(Date.now()/1000)-86_400;
  const without=await resumeAndSend({repo,home,thread:nativeFixtureThread({cwd:repo,startS})});
  const withSegments=await resumeAndSend({repo,home,thread:nativeFixtureThreadWithSegments({cwd:repo,startS})});
  assert.equal(without.stored.turns.flatMap(turn=>turn.items).filter(isTextSegment).length,0);
  assert.equal(withSegments.stored.turns.flatMap(turn=>turn.items).filter(isTextSegment).length,NATIVE_SEGMENT_COUNT,"the resumed thread holds its segments");
  assert.equal(without.turnStatus,"completed");assert.equal(withSegments.turnStatus,"completed");
  const one=sent(without),other=sent(withSegments);
  assert.deepEqual(other.held,one.held,"the session rebuilt the same history");
  assert.deepEqual(other.requests,one.requests,"the same provider requests");
  assert.deepEqual(other.wire.payloads,one.wire.payloads,"the same bytes on the wire");
  assert.equal(JSON.stringify(other),JSON.stringify(one),"everything the same, byte for byte");
  // What the request holds: the brief in place of the compacted turn, each stored reply as the model's text, the person's messages, and
  // none of the text that only segments hold.
  assert.equal(one.wire.payloads.length,1,"one request for the one answer");
  const payload=one.wire.payloads[0];
  for(const text of ["Trebell Native continuation brief from compacted earlier history.","The loop in src/range.mjs now includes end","The suite was running when Trebell restarted.","All 14 tests pass on the fixed range.","Use node:test for it.",QUESTION])assert.ok(payload.includes(text),"the request holds: "+text);
  for(const text of SEGMENT_ONLY)assert.ok(!payload.includes(text),"the request leaves out: "+text);
  assert.ok(!payload.includes("range is defined in src/range.mjs"),"the compacted turn goes as its brief");
  assert.deepEqual(one.held.slice(0,3).map(message=>message.role),["system","developer","developer"]);
  assert.equal(one.held[2].trebellCompaction,true);
});
