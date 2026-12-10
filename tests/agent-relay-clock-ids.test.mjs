// The agent relay's clock and id source can be given (attachAgentRelay's now and newId options): every time it stamps on a frame or a
// stored item, and every id it makes for one, comes from them, so a test can run a turn on a clock and ids of its own (the relay's
// golden files, tests/relay-goldens.test.mjs). Without them the relay reads the real time and makes random UUIDs, as it always has.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket } from "ws";
import { attachAgentRelay } from "../src/agent-relay.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { claudeResult, scriptedClaudeSdk } from "./fixtures/scripted-claude-sdk.mjs";

const CLAUDE={id:"claude-default",kind:"claude",displayName:"Claude Code",enabled:true};
// Claude Code thinks, runs ls and answers, so the turn's frames carry a reasoning item, a command and the reply, each with its times.
const turn=({message,emit})=>{
  emit({type:"assistant",uuid:"a-1",parent_tool_use_id:null,message:{id:"m-1",model:"claude-test",content:[{type:"thinking",thinking:"The folder is small, so ls answers it."},{type:"tool_use",id:"toolu_ls",name:"Bash",input:{command:"ls",description:"List the folder"}}]}});
  emit({type:"user",uuid:"u-1",parent_tool_use_id:null,message:{role:"user",content:[{type:"tool_result",tool_use_id:"toolu_ls",content:"a.txt"}]}});
  emit({type:"assistant",uuid:"a-2",parent_tool_use_id:null,message:{id:"m-2",model:"claude-test",content:[{type:"text",text:"The folder holds a.txt."}]}});
  emit(claudeResult(message,{result:"The folder holds a.txt."}));
};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

// A Claude Code thread on the relay, its SDK scripted, with the relay's options given (now, newId) or left out. verification holds the
// thread's verification records, newest first, as the state store gives them.
async function claudeRelay(t,options={}){
  const root=await mkdtemp(join(tmpdir(),"trebell-relay-clock-")),claudeHome=join(root,"claude-config");await mkdir(claudeHome,{recursive:true});
  const threadStore=new AgentThreadStore({...process.env,TREBELL_HOME:join(root,"home")}),verification=[];
  const meta=new Map(),state={settings:()=>({activeEnvironmentId:null}),threadMeta:id=>meta.get(id)||{},updateThreadMeta:(id,patch)=>{const next={...(meta.get(id)||{}),...patch};meta.set(id,next);return next},recordUsage:()=>{},verificationRecords:()=>verification.slice()};
  const runtimeManager={
    instances:()=>[{...CLAUDE}],activeInstance:()=>({...CLAUDE}),activeRuntime:()=>"claude",compatibleInstanceIds:()=>[CLAUDE.id],
    probe:async()=>({id:CLAUDE.id,name:"Claude Code",available:true,authenticated:true,version:"fixture"}),
    runtimeCwd:cwd=>cwd,processSpawner:()=>null,remoteIo:()=>null,childEnv:()=>({...process.env,CLAUDE_CONFIG_DIR:claudeHome}),executable:()=>"claude",
  };
  const server=createServer((_req,res)=>{res.writeHead(404);res.end()});
  const relay=attachAgentRelay(server,{runtimeManager,threadStore,state,terminals:{},version:"test",claudeSdk:scriptedClaudeSdk({turn}).sdk,...options});
  await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
  const ws=new WebSocket(`ws://127.0.0.1:${server.address().port}/api/agent/ws`);await new Promise((resolve,reject)=>{ws.once("open",resolve);ws.once("error",reject)});
  let id=0;const seen=[],waiters=[],pending=new Map();
  ws.on("message",raw=>{const message=JSON.parse(String(raw));if(message.id!=null&&!message.method&&pending.has(message.id)){const done=pending.get(message.id);pending.delete(message.id);message.error?done.reject(new Error(message.error.message)):done.resolve(message.result);return}seen.push(message);for(const waiter of [...waiters])if(waiter.match(message)){waiters.splice(waiters.indexOf(waiter),1);waiter.resolve(message)}});
  const rpc=(method,params={})=>new Promise((resolve,reject)=>{const requestId=++id;pending.set(requestId,{resolve,reject});ws.send(JSON.stringify({id:requestId,method,params}))});
  const waitFor=match=>new Promise(resolve=>{const found=seen.find(match);if(found)return resolve(found);waiters.push({match,resolve})});
  t.after(async()=>{try{ws.close()}catch{}await relay.close().catch(()=>{});await new Promise(resolve=>server.close(()=>resolve()));threadStore.close?.();await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100})});
  const thread=threadStore.create({runtime:"claude",cwd:root,providerSessionId:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",model:"default",providerMeta:{runtimeInstanceId:CLAUDE.id,permissionProfile:"full"}});
  threadStore.update(thread.id,{runtimeInstanceId:CLAUDE.id});
  // The turn, its frames that carry a time (an item's start or end) and its reasoning item, live and as the thread stores it.
  const runTurn=async()=>{
    const completed=waitFor(message=>message.method==="turn/completed");
    await rpc("turn/start",{threadId:thread.id,input:[{type:"text",text:"What is in this folder?"}]});await completed;
    const stamped=seen.filter(message=>message.params&&("startedAtMs" in message.params||"completedAtMs" in message.params));
    const reasoning=seen.find(message=>message.method==="item/started"&&message.params.item?.type==="reasoning")?.params.item;
    const stored=(await rpc("thread/read",{threadId:thread.id})).thread.turns.at(-1).items.find(item=>item.type==="reasoning");
    return {stamped,reasoning,stored};
  };
  return {thread,rpc,runTurn,waitFor,state,verification};
}
const turnEnded=turnId=>message=>message.method==="turn/completed"&&message.params.turn?.id===turnId;

test("the relay stamps a turn's frames and stored items with the clock it is given and makes their ids with the id source it is given",{timeout:60000},async t=>{
  const stamp=Date.UTC(2031,4,6,7,8,9);let count=0;
  const run=await claudeRelay(t,{now:()=>stamp,newId:()=>"relay-id-"+(++count)});
  const {stamped,reasoning,stored}=await run.runTurn();
  // The reasoning's start and end, the command's, and the reply's end.
  assert.deepEqual(stamped.map(message=>[message.method,message.params.item?.type]),[["item/started","reasoning"],["item/completed","reasoning"],["item/started","commandExecution"],["item/completed","commandExecution"],["item/completed","agentMessage"]]);
  for(const message of stamped)assert.equal(message.params.startedAtMs??message.params.completedAtMs,stamp,message.method+" "+message.params.item?.type);
  assert.match(reasoning.id,/^reasoning-relay-id-\d+$/);assert.equal(stored.id,reasoning.id);
  // An attachment the thread keeps gets its id and its time from them too.
  const {attachment}=await run.rpc("thread/attachment/add",{threadId:run.thread.id,attachmentType:"pullRequest",identityKey:"github:trebell/1",payload:{number:1}});
  assert.match(attachment.id,/^relay-id-\d+$/);assert.equal(attachment.createdAt,Math.floor(stamp/1000));
});

test("a delegated task's id comes from the relay's id source, in the frame that tells of it and in what its child thread keeps",{timeout:60000},async t=>{
  const stamp=Date.UTC(2031,4,6,7,8,9);let count=0;
  const run=await claudeRelay(t,{now:()=>stamp,newId:()=>"relay-id-"+(++count)});
  const told=run.waitFor(message=>message.method==="thread/delegated");
  const delegated=await run.rpc("thread/delegate",{threadId:run.thread.id,task:"List the folder.",isolation:"inherit"});
  assert.match(delegated.delegationId,/^relay-id-\d+$/);
  assert.equal((await told).params.delegationId,delegated.delegationId);
  const kept=run.state.threadMeta(delegated.thread.id).delegation;
  assert.equal(kept.id,delegated.delegationId);assert.equal(kept.createdAt,stamp);
  // The child's turn ends before the relay closes.
  await run.waitFor(turnEnded(delegated.turn.id));
});

test("the chains a thread keeps of its verification turns, a check's and a repair's, are stamped with the relay's clock",{timeout:60000},async t=>{
  const stamp=Date.UTC(2031,4,6,7,8,9);let count=0;
  const run=await claudeRelay(t,{now:()=>stamp,newId:()=>"relay-id-"+(++count)});
  const plan={risk:"medium",steps:[{id:"tests",kind:"tests",scope:"affected",required:true,cost:"low",reason:"The changed code has tests of its own."}]};
  // A check that has not run yet gets a turn of its own, started as Trebell starts one by itself (auto).
  run.verification.splice(0,Infinity,{id:"check-1",threadId:run.thread.id,plan,evidence:[]});
  const checked=await run.rpc("thread/verification/continue",{threadId:run.thread.id,auto:true});
  await run.waitFor(turnEnded(checked.turn.id));
  let meta=run.state.threadMeta(run.thread.id);
  assert.equal(meta.verificationContinuationChain.updatedAt,stamp);assert.equal(meta.verificationAutomationChain.updatedAt,stamp);
  // The check failed, so its repair gets a turn of its own.
  run.verification.splice(0,Infinity,{id:"check-2",threadId:run.thread.id,plan,evidence:[{stepId:"tests",exitCode:1,status:"failed",reason:"A test failed."}]});
  const repaired=await run.rpc("thread/verification/repair",{threadId:run.thread.id,auto:true});
  await run.waitFor(turnEnded(repaired.turn.id));
  meta=run.state.threadMeta(run.thread.id);
  assert.equal(meta.verificationRepairChain.updatedAt,stamp);assert.equal(meta.verificationAutomationChain.lastAction,"repair");assert.equal(meta.verificationAutomationChain.updatedAt,stamp);
});

test("without a clock or an id source the relay stamps the real time and makes random UUIDs, as before",{timeout:60000},async t=>{
  const run=await claudeRelay(t),before=Date.now();
  const {stamped,reasoning,stored}=await run.runTurn();const after=Date.now();
  assert.equal(stamped.length,5);
  for(const message of stamped){const at=message.params.startedAtMs??message.params.completedAtMs;assert.ok(at>=before&&at<=after,`${message.method} at ${at}, not between ${before} and ${after}`)}
  assert.match(reasoning.id.replace(/^reasoning-/,""),UUID);assert.equal(stored.id,reasoning.id);
  const {attachment}=await run.rpc("thread/attachment/add",{threadId:run.thread.id,attachmentType:"pullRequest",identityKey:"github:trebell/1",payload:{number:1}});
  assert.match(attachment.id,UUID);assert.ok(attachment.createdAt>=Math.floor(before/1000)&&attachment.createdAt<=Math.ceil(Date.now()/1000));
});
