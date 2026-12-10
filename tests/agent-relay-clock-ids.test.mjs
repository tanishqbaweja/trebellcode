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

// A Claude Code thread on the relay, its SDK scripted, with the relay's options given (now, newId) or left out.
async function claudeRelay(t,options={}){
  const root=await mkdtemp(join(tmpdir(),"trebell-relay-clock-")),claudeHome=join(root,"claude-config");await mkdir(claudeHome,{recursive:true});
  const threadStore=new AgentThreadStore({...process.env,TREBELL_HOME:join(root,"home")});
  const meta=new Map(),state={settings:()=>({activeEnvironmentId:null}),threadMeta:id=>meta.get(id)||{},updateThreadMeta:(id,patch)=>{const next={...(meta.get(id)||{}),...patch};meta.set(id,next);return next},recordUsage:()=>{}};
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
  return {thread,rpc,runTurn};
}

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

test("without a clock or an id source the relay stamps the real time and makes random UUIDs, as before",{timeout:60000},async t=>{
  const run=await claudeRelay(t),before=Date.now();
  const {stamped,reasoning,stored}=await run.runTurn();const after=Date.now();
  assert.equal(stamped.length,5);
  for(const message of stamped){const at=message.params.startedAtMs??message.params.completedAtMs;assert.ok(at>=before&&at<=after,`${message.method} at ${at}, not between ${before} and ${after}`)}
  assert.match(reasoning.id.replace(/^reasoning-/,""),UUID);assert.equal(stored.id,reasoning.id);
  const {attachment}=await run.rpc("thread/attachment/add",{threadId:run.thread.id,attachmentType:"pullRequest",identityKey:"github:trebell/1",payload:{number:1}});
  assert.match(attachment.id,UUID);assert.ok(attachment.createdAt>=Math.floor(before/1000)&&attachment.createdAt<=Math.ceil(Date.now()/1000));
});
