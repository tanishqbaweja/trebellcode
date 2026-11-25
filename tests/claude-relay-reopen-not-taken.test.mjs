// The relay's Claude Code sessions: one that starts on a thread with earlier messages (after a restart) reads the files they carried
// and their extracted text in Supervised as a new message's, and a message steered in that Claude Code never took before Stop is
// marked not sent on its turn, kept after a reload, and the window is told (review of tour CL-A1-3 and CL-A1-F-1).
import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket } from "ws";
import { attachAgentRelay } from "../src/agent-relay.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { claudeResult, scriptedClaudeSdk } from "./fixtures/scripted-claude-sdk.mjs";

const CLAUDE={id:"claude-default",kind:"claude",displayName:"Claude Code",enabled:true};
const runtimeManager={
  instances:()=>[{...CLAUDE}],activeInstance:()=>({...CLAUDE}),activeRuntime:()=>"claude",compatibleInstanceIds:()=>[CLAUDE.id],
  probe:async()=>({id:CLAUDE.id,name:"Claude Code",available:true,authenticated:true,version:"fixture"}),
  runtimeCwd:cwd=>cwd,processSpawner:()=>null,remoteIo:()=>null,childEnv:()=>({...process.env}),executable:()=>"claude",
};
const settings={activeEnvironmentId:null,mcpServers:[]};
const state={settings:()=>settings,threadMeta:()=>({}),updateThreadMeta:(_id,patch)=>patch};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function until(check){for(let round=0;round<2000&&!check();round++)await tick();assert.ok(check(),"the relay got there")}

// relayOptions: the relay's own (stopConfirmMs, retryStallMs).
async function startRelay({threadStore,sdk,env,relayOptions={}}){
  const server=createServer((_req,res)=>{res.writeHead(404);res.end()});
  const relay=attachAgentRelay(server,{runtimeManager:{...runtimeManager,env},threadStore,state,journal:{record:()=>{},list:()=>[]},terminals:{},version:"test",claudeSdk:sdk,env,...relayOptions});
  await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
  const ws=new WebSocket(`ws://127.0.0.1:${server.address().port}/api/agent/ws`);await new Promise((resolve,reject)=>{ws.once("open",resolve);ws.once("error",reject)});
  let id=0;const seen=[],requests=[];
  ws.on("message",raw=>{const message=JSON.parse(String(raw));if(message.method&&message.id!=null)requests.push(message);else if(message.method)seen.push(message)});
  const rpc=(method,params={})=>new Promise((resolve,reject)=>{
    const requestId=++id,onMessage=raw=>{const message=JSON.parse(String(raw));if(message.id!==requestId||message.method)return;ws.off("message",onMessage);message.error?reject(new Error(message.error.message)):resolve(message.result)};
    ws.on("message",onMessage);ws.send(JSON.stringify({id:requestId,method,params}));
  });
  return {rpc,seen,requests,close:async()=>{try{ws.close()}catch{}await relay.close();await new Promise(resolve=>server.close(()=>resolve()))}};
}

test("after a restart, a Claude Code thread reads its earlier document's extracted text in Supervised without a card",async t=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-claude-relay-reopen-")),relays=[];
  t.after(async()=>{for(const relay of relays.reverse())await relay.close().catch(()=>{});await rm(root,{recursive:true,force:true,maxRetries:5,retryDelay:100})});
  const home=join(root,"home"),project=join(root,"project"),env={...process.env,TREBELL_HOME:home};
  await mkdir(join(home,"attachments"),{recursive:true});await mkdir(project,{recursive:true});
  const report=join(home,"attachments","1730000000000-0a1b2c3d-harbor-report.docx"),text=`${report}.txt`;
  await writeFile(report,"PK");await writeFile(text,"ORCA-7731");
  // The thread as a restart finds it: an earlier turn whose message carried the document.
  const store=new AgentThreadStore(env);
  const thread=store.create({runtime:"claude",cwd:project,providerSessionId:null,model:"claude-test",providerMeta:{runtimeInstanceId:CLAUDE.id,permissionProfile:"supervised"}});
  store.update(thread.id,{runtimeInstanceId:CLAUDE.id});
  const earlier=store.addTurn(thread.id,{inputText:"Read the report",inputFiles:[{type:"mention",name:"harbor-report.docx",path:report}]});
  store.finishTurn(thread.id,earlier.id,{status:"completed"});
  const decisions=[];
  const {sdk}=scriptedClaudeSdk({turn:async({message,options,emit,signal})=>{
    decisions.push(await options.canUseTool("Read",{file_path:text,offset:200},{toolUseID:"read-1",signal}));
    emit(claudeResult(message));
  }});
  const relay=await startRelay({threadStore:store,sdk,env});relays.push(relay);
  await relay.rpc("turn/start",{threadId:thread.id,input:[{type:"text",text:"Read the rest of it"}]});
  await until(()=>relay.seen.some(message=>message.method==="turn/completed"));
  assert.equal(decisions[0]?.behavior,"allow","the text Trebell extracted from the thread's document is the thread's to read");
  assert.deepEqual(relay.requests.map(request=>request.method),[],"no card asked for it");
});

test("a message steered in that Claude Code never took before Stop is marked not sent on its turn, and the window is told",async t=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-claude-relay-not-taken-")),relays=[];
  t.after(async()=>{for(const relay of relays.reverse())await relay.close().catch(()=>{});await rm(root,{recursive:true,force:true,maxRetries:5,retryDelay:100})});
  const env={...process.env,TREBELL_HOME:join(root,"home")};await mkdir(join(root,"project"),{recursive:true});
  const store=new AgentThreadStore(env);
  const thread=store.create({runtime:"claude",cwd:join(root,"project"),providerSessionId:null,model:"claude-test",providerMeta:{runtimeInstanceId:CLAUDE.id,permissionProfile:"supervised"}});
  store.update(thread.id,{runtimeInstanceId:CLAUDE.id});
  // The command runs until Stop; the steered message waits in Claude Code's queue behind it, as its interrupt's receipt says.
  const {sdk,calls}=scriptedClaudeSdk({
    control:{interrupt:call=>({still_queued:call.inputs.filter(input=>input.priority==="now").map(input=>input.uuid)})},
    turn:({message,signal})=>message.priority==="now"?undefined:new Promise(resolve=>signal.addEventListener("abort",resolve,{once:true})),
  });
  const relay=await startRelay({threadStore:store,sdk,env});relays.push(relay);
  await relay.rpc("turn/start",{threadId:thread.id,input:[{type:"text",text:"Run node slow.js"}]});
  await until(()=>calls[0]?.inputs.length===1);
  const steered=await relay.rpc("turn/steer",{threadId:thread.id,input:[{type:"text",text:"After that, say ONE-DONE."}]});
  assert.match(String(steered.itemId),/^steer-[0-9a-f-]{36}$/,"the window learns the id the message's item has");
  await until(()=>calls[0]?.inputs.length===2);
  assert.equal(`steer-${calls[0].inputs[1].uuid}`,steered.itemId,"Claude Code got the message under that id");
  await relay.rpc("turn/interrupt",{threadId:thread.id});
  await until(()=>relay.seen.some(message=>message.method==="turn/completed"));
  const told=relay.seen.find(message=>message.method==="item/notSent");
  assert.deepEqual(told?.params&&{itemId:told.params.itemId,notSent:told.params.notSent},{itemId:steered.itemId,notSent:"Not sent: Claude Code had not taken this message in when the turn was stopped."});
  assert.ok(relay.seen.indexOf(told)<relay.seen.findIndex(message=>message.method==="turn/completed"),"before the turn ends");
  // Kept: a reload reads it as not sent.
  const item=new AgentThreadStore(env).get(thread.id).turns.at(-1).items.find(entry=>entry.id===steered.itemId);
  assert.equal(item.notSent,"Not sent: Claude Code had not taken this message in when the turn was stopped.");
  assert.equal(item.content[0].text,"After that, say ONE-DONE.");
});

// A check that holds within ms of real time (the relay's Stop and the retry watch wait on timers).
async function within(check,ms=20_000){for(const end=Date.now()+ms;Date.now()<end&&!check();)await new Promise(resolve=>setTimeout(resolve,20));assert.ok(check(),"the relay got there in time")}
const NOT_SENT="Not sent: Claude Code had not taken this message in when the turn was stopped.";
// A thread whose turn runs until it is stopped, and a message steered into it that Claude Code never takes.
async function steeredTurn(t,prefix,{control={},first=null,relayOptions={}}){
  const root=await mkdtemp(join(tmpdir(),prefix)),relays=[];
  t.after(async()=>{for(const relay of relays.reverse())await relay.close().catch(()=>{});await rm(root,{recursive:true,force:true,maxRetries:5,retryDelay:100})});
  const env={...process.env,TREBELL_HOME:join(root,"home")};await mkdir(join(root,"project"),{recursive:true});
  const store=new AgentThreadStore(env);
  const thread=store.create({runtime:"claude",cwd:join(root,"project"),providerSessionId:null,model:"claude-test",providerMeta:{runtimeInstanceId:CLAUDE.id,permissionProfile:"supervised"}});
  store.update(thread.id,{runtimeInstanceId:CLAUDE.id});
  const {sdk,calls}=scriptedClaudeSdk({control,turn:({message,emit,signal})=>{
    if(message.priority==="now")return undefined;
    first?.(emit);
    return new Promise(resolve=>signal.addEventListener("abort",resolve,{once:true}));
  }});
  const relay=await startRelay({threadStore:store,sdk,env,relayOptions});relays.push(relay);
  await relay.rpc("turn/start",{threadId:thread.id,input:[{type:"text",text:"Run node slow.js"}]});
  await within(()=>calls[0]?.inputs.length===1);
  const steered=await relay.rpc("turn/steer",{threadId:thread.id,input:[{type:"text",text:"After that, say ONE-DONE."}]});
  await within(()=>calls[0]?.inputs.length===2);
  const stored=()=>new AgentThreadStore(env).get(thread.id).turns.at(-1).items.find(entry=>entry.id===steered.itemId);
  return {relay,thread,steered,stored};
}

// Force stop is offered once a Stop has waited stopConfirmMs, which can be before Claude Code's own Stop (its interrupt, then the close
// of its process: up to about 20 s) has ended the turn. Force stop ended the turn at once, and the message steered in that Claude Code
// had not taken in was lost without a word, where a Stop marks it not sent. Force stop marks it so too.
test("a message steered in that Claude Code never took is marked not sent when Force stop ends the turn",async t=>{
  // Claude Code takes its time over the interrupt, past the Stop's wait.
  const {relay,thread,steered,stored}=await steeredTurn(t,"trebell-claude-force-not-taken-",{control:{interrupt:()=>new Promise(resolve=>setTimeout(resolve,3000))},relayOptions:{stopConfirmMs:300}});
  assert.deepEqual(await relay.rpc("turn/interrupt",{threadId:thread.id}),{ok:true,unanswered:true});
  assert.deepEqual(await relay.rpc("turn/forceStop",{threadId:thread.id}),{ok:true,ended:true});
  await within(()=>relay.seen.some(message=>message.method==="item/notSent"));
  const told=relay.seen.find(message=>message.method==="item/notSent");
  assert.deepEqual({itemId:told.params.itemId,notSent:told.params.notSent},{itemId:steered.itemId,notSent:NOT_SENT});
  assert.equal(stored().notSent,NOT_SENT,"kept with the turn");
});

// The retry watch stops a turn as Stop does, and fails it with the retry's reason: a message steered in meanwhile that Claude Code never
// took is marked not sent too, before the turn ends.
test("a message steered in that Claude Code never took is marked not sent when the retry watch stops the turn",async t=>{
  const {relay,steered,stored}=await steeredTurn(t,"trebell-claude-stall-not-taken-",{
    control:{interrupt:call=>({still_queued:call.inputs.filter(input=>input.priority==="now").map(input=>input.uuid)})},
    first:emit=>emit({type:"system",subtype:"api_retry",attempt:1,max_retries:10,retry_delay_ms:0,error_status:529,error:"overloaded",uuid:"r1",session_id:"s"}),
    relayOptions:{retryStallMs:600,stopConfirmMs:3000},
  });
  await within(()=>relay.seen.some(message=>message.method==="turn/completed"));
  assert.equal(relay.seen.find(message=>message.method==="turn/completed").params.turn.status,"failed","the watch stopped it");
  const told=relay.seen.find(message=>message.method==="item/notSent");
  assert.deepEqual(told&&{itemId:told.params.itemId,notSent:told.params.notSent},{itemId:steered.itemId,notSent:NOT_SENT});
  assert.ok(relay.seen.indexOf(told)<relay.seen.findIndex(message=>message.method==="turn/completed"),"before the turn ends");
  assert.equal(stored().notSent,NOT_SENT,"kept with the turn");
});
