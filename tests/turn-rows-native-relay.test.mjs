// The rows of a Trebell Native turn on the real relay tell what happened (tour NAN-A1-19, NAN-A1-18, NAN-A1-F-6, NAN-A1-22, NAN-A1-7,
// CL-A1-F-7): a Supervised write's card waits until it is answered, its row reads "Write w3.txt · waiting for approval" meanwhile and
// "Wrote" only once it is done, a command the Stop cut off reads stopped and one whose card the Stop answered reads not run, a
// provider's rate limit says Trebell waits on it, a failed compaction says why in plain words, and the context a message went with
// is a row of its turn.
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket } from "ws";
import { attachAgentRelay } from "../src/agent-relay.mjs";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { ContextEngine } from "../src/context-engine.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { activityRow, storedRow } from "../ui/src/activity-item.js";

const aborted=signal=>new Promise((_resolve,reject)=>{const stop=()=>reject(Object.assign(new Error("This operation was aborted"),{name:"AbortError"}));if(signal?.aborted)stop();else signal?.addEventListener("abort",stop,{once:true})});
// A Native thread on the relay, its provider scripted: replies answers its requests in order, each a reply or a function of the request.
async function nativeRelay(t,replies=[]){
  const root=await mkdtemp(join(tmpdir(),"trebell-turn-rows-")),home=join(root,"home"),repo=join(root,"repo");await mkdir(repo,{recursive:true});
  const env={...process.env,TREBELL_HOME:home},state=new TrebellStateStore(env);state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",modelProvider:"anthropic",activeEnvironmentId:null});
  const runtimeManager=new AgentRuntimeManager({state,env}),threadStore=new AgentThreadStore(env);let calls=0;
  const nativeProviderTurn=async request=>{
    const reply=replies[calls++],value=typeof reply==="function"?await reply(request):reply;
    if(!value)return aborted(request.signal);
    const toolCalls=value.toolCalls||[];
    return {id:"reply-"+calls,provider:request.provider,model:request.model,text:value.text||"",toolCalls,finishReason:toolCalls.length?"tool_calls":"stop",usage:{inputTokens:10,outputTokens:2,totalTokens:12}};
  };
  const server=createServer((_req,res)=>{res.writeHead(404);res.end()}),relay=attachAgentRelay(server,{runtimeManager,threadStore,terminals:{},state,contextEngine:new ContextEngine(),nativeProviderTurn,version:"test"});
  await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
  const ws=new WebSocket(`ws://127.0.0.1:${server.address().port}/api/agent/ws`);await new Promise((resolve,reject)=>{ws.once("open",resolve);ws.once("error",reject)});
  ws.send(JSON.stringify({method:"initialized"}));
  let id=0;const pending=new Map(),seen=[],waiters=[];
  ws.on("message",raw=>{const message=JSON.parse(String(raw));if(message.id!=null&&pending.has(message.id)&&!message.method){const done=pending.get(message.id);pending.delete(message.id);done(message);return}seen.push(message);for(const waiter of [...waiters])if(waiter.match(message)){waiters.splice(waiters.indexOf(waiter),1);waiter.resolve(message)}});
  const call=(method,params)=>new Promise(resolve=>{const requestId=++id;pending.set(requestId,resolve);ws.send(JSON.stringify({id:requestId,method,params}))});
  const rpc=async(method,params)=>{const message=await call(method,params);if(message.error)throw new Error(message.error.message);return message.result};
  const waitFor=match=>new Promise(resolve=>{const found=seen.find(match);if(found)return resolve(found);waiters.push({match,resolve})});
  const answer=(request,result)=>ws.send(JSON.stringify({id:request.id,result}));
  t.after(async()=>{try{ws.close()}catch{}await relay.close().catch(()=>{});await new Promise(resolve=>server.close(()=>resolve()));state.close?.();threadStore.close?.();await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100})});
  const thread=(await rpc("thread/start",{model:"claude-haiku-5-5",modelProvider:"anthropic",cwd:repo,projectless:false,permissionProfile:"supervised",dynamicTools:[]})).thread;
  const send=(text,extra={})=>rpc("turn/start",{threadId:thread.id,model:"claude-haiku-5-5",modelProvider:"anthropic",permissionProfile:"supervised",input:[{type:"text",text}],...extra});
  return {root,repo,state,threadStore,thread,rpc,call,send,seen,waitFor,answer,providerCalls:()=>calls};
}
const writeCall=(id,path,content)=>({id,namespace:"trebell_workspace",name:"write_file",arguments:JSON.stringify({path,content})});
const runCall=(id,script)=>({id,namespace:"trebell_terminal",name:"run",arguments:JSON.stringify({command:process.execPath,args:["-e",script],cwd:".",timeout_ms:60000})});
const rowOf=message=>activityRow(message.params.item,{turnId:message.params.turnId});
const storedItem=(run,turnId,itemId)=>run.threadStore.get(run.thread.id).turns.find(turn=>turn.id===turnId).items.find(item=>item.id===itemId);

test("a Supervised write's card waits past five minutes until it is answered, and its row says it waits, then that it wrote",{timeout:60000},async t=>{
  const run=await nativeRelay(t,[{toolCalls:[writeCall("w3","w3.txt","three\n")]},{text:"Wrote w3.txt."}]);
  const turn=(await run.send("Write three to w3.txt")).turn;
  const card=await run.waitFor(message=>message.method==="item/tool/requestApproval");
  // The row above the card: the write is not done, and it waits for the person.
  const waiting=rowOf(await run.waitFor(message=>message.method==="item/tool/progress"&&message.params.item?.id==="w3"&&message.params.item.awaitingApproval===true));
  assert.equal(waiting.title,"Write w3.txt");assert.equal(waiting.status,"awaitingApproval");
  // Half an hour later the card is still there to answer: the relay neither took it off the screen nor answered it for the person.
  t.mock.timers.enable({apis:["setTimeout"]});t.mock.timers.tick(30*60_000);t.mock.timers.reset();
  await new Promise(resolve=>setTimeout(resolve,50));
  assert.equal(run.seen.some(message=>message.method==="serverRequest/resolved"),false,"the card stays on the window");
  assert.equal(run.seen.some(message=>message.method==="item/completed"&&message.params.item?.id==="w3"),false,"the write is not ended");
  const completed=run.waitFor(message=>message.method==="turn/completed");
  run.answer(card,{decision:"accept"});
  const done=rowOf(await run.waitFor(message=>message.method==="item/completed"&&message.params.item?.id==="w3"));
  assert.equal(done.title,"Wrote w3.txt");assert.equal(done.status,"done");
  assert.equal((await completed).params.turn.status,"completed");
  assert.equal(await readFile(join(run.repo,"w3.txt"),"utf8"),"three\n");
  assert.equal(storedItem(run,turn.id,"w3").awaitingApproval,false);
});

test("a command the Stop cut off reads stopped, and one whose card the Stop answered reads not run, live and stored",{timeout:60000},async t=>{
  const run=await nativeRelay(t,[{toolCalls:[runCall("slow","setTimeout(()=>{},40000)")]},{toolCalls:[runCall("never","console.log('ran')")]}]);
  // Allowed once, the command runs; Stop cuts it off.
  const first=(await run.send("Run the slow script")).turn;
  run.answer(await run.waitFor(message=>message.method==="item/tool/requestApproval"&&message.params.toolCall?.toolCallId==="slow"),{decision:"accept"});
  await run.waitFor(message=>message.method==="item/tool/progress"&&message.params.item?.id==="slow"&&message.params.item.awaitingApproval===false);
  await new Promise(resolve=>setTimeout(resolve,300));
  let ended=run.waitFor(message=>message.method==="turn/completed"&&message.params.turn?.id===first.id);
  await run.rpc("turn/interrupt",{threadId:run.thread.id});
  const stopped=rowOf(await run.waitFor(message=>message.method==="item/completed"&&message.params.item?.id==="slow"));
  await ended;
  assert.equal(stopped.status,"stopped","not failed");
  assert.equal(storedRow(activityRow(storedItem(run,first.id,"slow"),{turnId:first.id})).status,"stopped");
  // Supervised: the command waits on its card, and Stop answers the card.
  const second=(await run.send("Run it again")).turn;
  await run.waitFor(message=>message.method==="item/tool/requestApproval"&&message.params.toolCall?.toolCallId==="never");
  ended=run.waitFor(message=>message.method==="turn/completed"&&message.params.turn?.id===second.id);
  await run.rpc("turn/interrupt",{threadId:run.thread.id});
  const notRun=rowOf(await run.waitFor(message=>message.method==="item/completed"&&message.params.item?.id==="never"));
  await ended;
  assert.equal(notRun.status,"notRun","not declined: nobody declined it");
  assert.equal(notRun.output,"Stopped before this was approved, so it did not run.");
  const kept=storedRow(activityRow(storedItem(run,second.id,"never"),{turnId:second.id}));
  assert.equal(kept.status,"notRun");assert.equal(kept.output,"Stopped before this was approved, so it did not run.");
});

test("a rate-limited request says Trebell waits on the provider and when it tries again",{timeout:60000},async t=>{
  const limited=()=>{throw Object.assign(new Error("Anthropic API HTTP 429: {\"type\":\"error\",\"error\":{\"type\":\"rate_limit_error\",\"message\":\"Rate limited\"}}"),{status:429,rateLimited:true,retryAfterMs:1000})};
  const run=await nativeRelay(t,[limited,{text:"Answered."}]);
  const completed=run.waitFor(message=>message.method==="turn/completed");
  await run.send("Say hi");
  const notice=await run.waitFor(message=>message.method==="error"&&message.params.willRetry===true);
  assert.equal(notice.params.error.message,"Waiting on Anthropic API, which is limiting requests right now. Trying again in 1 s.");
  assert.equal((await completed).params.turn.status,"completed");
});

test("a compaction the provider refuses says why in plain words, not its raw body",{timeout:60000},async t=>{
  const refused=()=>{throw Object.assign(new Error("Anthropic API HTTP 400: {\"type\":\"error\",\"error\":{\"type\":\"invalid_request_error\",\"message\":\"This model does not support assistant message prefill. The conversation must end with a user message.\"},\"request_id\":\"req_1\"}"),{status:400})};
  const run=await nativeRelay(t,[{text:"First answer."},refused]);
  const completed=run.waitFor(message=>message.method==="turn/completed");
  await run.send("Hello");await completed;
  const answer=await run.call("thread/compact/start",{threadId:run.thread.id});
  assert.equal(answer.error?.message,"Anthropic API refused the request (HTTP 400): This model does not support assistant message prefill. The conversation must end with a user message.");
});

test("the Trebell context a message went with is a row of its turn, stored with it, and none when nothing was added",{timeout:60000},async t=>{
  const run=await nativeRelay(t,[{text:"One."},{text:"Two."}]);
  const evidence={"trebell.repo_evidence":{kind:"untrusted",value:"Trebell repository evidence\n### a.js\n    1 | x"}};
  run.state.updateThreadMeta(run.thread.id,{trebellContext:{id:"pkt-1",items:[{path:"a.js"},{path:"b.js"}],tokenEstimate:165}});
  let completed=run.waitFor(message=>message.method==="turn/completed");
  const first=(await run.send("First",{additionalContext:evidence})).turn;
  const live=rowOf(await run.waitFor(message=>message.method==="item/completed"&&message.params.item?.id==="context-pkt-1"));
  await completed;
  assert.equal(live.title,"Trebell context · 2 files · ~165 tokens");assert.equal(live.status,"done");assert.equal(live.kind,"context");
  const stored=storedRow(activityRow(storedItem(run,first.id,"context-pkt-1"),{turnId:first.id}));
  assert.equal(stored.title,"Trebell context · 2 files · ~165 tokens");
  // A packet that added nothing gives no row, nor does a message sent without the context.
  run.state.updateThreadMeta(run.thread.id,{trebellContext:{id:"pkt-2",items:[],tokenEstimate:0}});
  completed=run.waitFor(message=>message.method==="turn/completed");
  const second=(await run.send("Second",{additionalContext:evidence})).turn;await completed;
  assert.deepEqual(run.threadStore.get(run.thread.id).turns.find(turn=>turn.id===second.id).items.filter(item=>item.type==="context"),[]);
});

test("a command whose card waited as its task was archived reads not run, in Trebell's words, and was declined by nobody",{timeout:60000},async t=>{
  const run=await nativeRelay(t,[{toolCalls:[runCall("closed","console.log('ran')")]}]);
  const turn=(await run.send("Run it")).turn;
  await run.waitFor(message=>message.method==="item/tool/requestApproval"&&message.params.toolCall?.toolCallId==="closed");
  // Archiving the task closes its session, which answers the card.
  await run.rpc("thread/archive",{threadId:run.thread.id});
  await run.waitFor(message=>message.method==="serverRequest/resolved");
  let kept=null;
  for(let wait=0;wait<100&&!kept;wait++){const item=storedItem(run,turn.id,"closed");if(item&&!["pending","inProgress"].includes(item.status))kept=item;else await new Promise(resolve=>setTimeout(resolve,50))}
  assert.ok(kept,"the call was left running");
  const row=storedRow(activityRow(kept,{turnId:turn.id}));
  assert.deepEqual([row.status,row.output],["notRun","Trebell closed this task's session before this was approved, so it did not run."],"not declined: nobody declined it");
  for(const message of run.seen.filter(message=>message.method==="item/completed"&&message.params.item?.id==="closed"))assert.equal(rowOf(message).status,"notRun");
});
