// The relay's retry watch, on Claude Code driven through its scripted SDK: Claude Code's api_retry is the turn's retry row, and a turn
// that shows a retry and then hears nothing of its harness's work for the watch's limit is stopped and fails with the retry's reason.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket } from "ws";
import { attachAgentRelay, retryStallMessage } from "../src/agent-relay.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { claudeResult, scriptedClaudeSdk } from "./fixtures/scripted-claude-sdk.mjs";

const CLAUDE={id:"claude-default",kind:"claude",displayName:"Claude Code",enabled:true};
const runtimeManager={
  instances:()=>[{...CLAUDE}],activeInstance:()=>({...CLAUDE}),activeRuntime:()=>"claude",compatibleInstanceIds:()=>[CLAUDE.id],
  probe:async()=>({id:CLAUDE.id,name:"Claude Code",available:true,authenticated:true,version:"fixture"}),
  runtimeCwd:cwd=>cwd,processSpawner:()=>null,remoteIo:()=>null,childEnv:()=>({...process.env}),executable:()=>"claude",
};
const state={settings:()=>({activeEnvironmentId:null}),threadMeta:()=>({}),updateThreadMeta:(_id,patch)=>patch};
const RETRY={type:"system",subtype:"api_retry",attempt:1,max_retries:10,retry_delay_ms:400,error_status:529,error:"overloaded",uuid:"r1",session_id:"s"};
const NOTICE="The API is overloaded (HTTP 529). Claude Code sends the request again in 1 s, as retry 1 of 10.";

async function claudeRelay(t,turn,relayOptions){
  const root=await mkdtemp(join(tmpdir(),"trebell-retry-watch-")),threadStore=new AgentThreadStore({...process.env,TREBELL_HOME:join(root,"home")});
  const {sdk}=scriptedClaudeSdk({turn});
  const server=createServer((_req,res)=>{res.writeHead(404);res.end()});
  const relay=attachAgentRelay(server,{runtimeManager,threadStore,state,terminals:{},version:"test",claudeSdk:sdk,...relayOptions});
  await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
  const ws=new WebSocket(`ws://127.0.0.1:${server.address().port}/api/agent/ws`);await new Promise((resolve,reject)=>{ws.once("open",resolve);ws.once("error",reject)});
  t.after(async()=>{try{ws.close()}catch{}await relay.close();await new Promise(resolve=>server.close(()=>resolve()));await rm(root,{recursive:true,force:true,maxRetries:5,retryDelay:100})});
  const seen=[];ws.on("message",raw=>{const message=JSON.parse(String(raw));if(message.method)seen.push(message)});
  let id=0;
  const rpc=(method,params={})=>new Promise((resolve,reject)=>{
    const requestId=++id,onMessage=raw=>{const message=JSON.parse(String(raw));if(message.id!==requestId)return;ws.off("message",onMessage);message.error?reject(new Error(message.error.message)):resolve(message.result)};
    ws.on("message",onMessage);ws.send(JSON.stringify({id:requestId,method,params}));
  });
  const until=async(check,ms=20_000)=>{for(const end=Date.now()+ms;Date.now()<end;await new Promise(resolve=>setTimeout(resolve,20))){const found=check();if(found)return found}throw new Error("timed out")};
  const thread=threadStore.create({runtime:"claude",cwd:root,providerSessionId:"eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",model:"claude-test",providerMeta:{runtimeInstanceId:CLAUDE.id,permissionProfile:"full"}});
  threadStore.update(thread.id,{runtimeInstanceId:CLAUDE.id});
  return {rpc,seen,until,threadStore,threadId:thread.id};
}

// Claude Code sending a failed request again by itself showed nothing, and a turn whose harness announced a retry and then never went on
// read Retrying until Stop. Its row says what failed and when it goes again; the turn that then hears nothing for the limit is stopped and
// fails with the retry's reason, keeping what it wrote.
test("a turn that shows a retry and then hears nothing for the watch's limit is stopped and fails with the retry's reason",{timeout:60_000},async t=>{
  const {rpc,seen,until,threadStore,threadId}=await claudeRelay(t,({emit,signal})=>{
    emit({type:"assistant",uuid:"a1",parent_tool_use_id:null,message:{id:"m1",role:"assistant",content:[{type:"text",text:"Checking the schema."}]}});
    emit(RETRY);
    return new Promise(resolve=>signal.addEventListener("abort",resolve,{once:true}));
  },{retryStallMs:700,stopConfirmMs:600});
  const started=Date.now();
  const {turn}=await rpc("turn/start",{threadId,input:[{type:"text",text:"Migrate the schema"}]});
  const row=await until(()=>seen.find(message=>message.method==="error"&&message.params.willRetry===true));
  assert.deepEqual(row.params,{threadId,turnId:turn.id,willRetry:true,message:NOTICE},"the retry is the turn's retry row");
  const ended=(await until(()=>seen.find(message=>message.method==="turn/completed"))).params.turn;
  assert.ok(Date.now()-started>=1000,"not before the limit past the retry's own wait");
  const why=retryStallMessage("Claude Code",NOTICE,700);
  assert.equal(why,"Claude Code said it would send its request again and then sent nothing for 1 minute, so Trebell stopped the turn. Its last retry: "+NOTICE);
  assert.deepEqual([ended.status,ended.error?.message],["failed",why]);
  const stored=threadStore.get(threadId).turns.find(entry=>entry.id===turn.id);
  assert.deepEqual([stored.status,stored.error?.message],["failed",why]);
  assert.deepEqual(stored.items.filter(item=>item.type==="agentMessage").map(item=>item.text),["Checking the schema."],"with what it wrote");
  assert.ok(seen.some(message=>message.method==="error"&&!message.params.willRetry&&message.params.message===why),"the window is told why");
});

// A retry the harness goes on from is no stall: its work after the retry keeps the turn going past the limit.
test("a turn whose harness goes on working after a retry is not stopped by the retry watch",{timeout:60_000},async t=>{
  const {rpc,seen,until,threadId}=await claudeRelay(t,async({message,emit})=>{
    emit(RETRY);
    for(let step=0;step<10;step++){await new Promise(resolve=>setTimeout(resolve,200));emit({type:"assistant",uuid:"a"+step,parent_tool_use_id:null,message:{id:"m"+step,role:"assistant",content:[{type:"text",text:"Step "+step+"."}]}})}
    emit(claudeResult(message));
  },{retryStallMs:700});
  await rpc("turn/start",{threadId,input:[{type:"text",text:"Migrate the schema"}]});
  const ended=(await until(()=>seen.find(message=>message.method==="turn/completed"))).params.turn;
  assert.equal(ended.status,"completed","the turn ran past the limit, its harness at work");
});
