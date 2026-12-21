// The relay's retry watch, on Claude Code driven through its scripted SDK (and on Muse Code's stand-in for a request no turn owns):
// Claude Code's api_retry is the turn's retry row, and a turn that shows a retry and then hears nothing of its harness's work for the
// watch's limit is stopped and fails with the retry's reason.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket } from "ws";
import { attachAgentRelay, retryStallMessage } from "../src/agent-relay.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { eventually, museRelay } from "./fixtures/muse/relay-harness.mjs";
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
  ws.send(JSON.stringify({method:"initialized"}));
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
  // The window's answer to a request the relay asked of it (an approval card).
  const answer=(id,result)=>ws.send(JSON.stringify({id,result}));
  return {rpc,seen,until,threadStore,threadId:thread.id,answer};
}
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const approvalCard=seen=>seen.find(message=>message.id!=null&&message.method==="item/tool/requestApproval");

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

// The watch stayed on for the rest of a turn once a retry started it, and Claude Code's work only started its clock again: a turn that got
// past its retry and then waited on the person's approval card past the limit was stopped and failed as stalled. The first work after
// the retry ends the watch.
test("a turn that goes on after a retry and then waits on the person's approval past the watch's limit is not stopped",{timeout:60_000},async t=>{
  const {rpc,seen,until,threadId,answer}=await claudeRelay(t,async({message,emit,options,signal})=>{
    emit(RETRY);
    await sleep(150);
    emit({type:"assistant",uuid:"a1",parent_tool_use_id:null,message:{id:"m1",role:"assistant",content:[{type:"text",text:"The request went through. Running the tests next."}]}});
    emit({type:"assistant",uuid:"a2",parent_tool_use_id:null,message:{id:"m2",role:"assistant",content:[{type:"tool_use",id:"toolu_1",name:"Bash",input:{command:"npm test"}}]}});
    const decision=await options.canUseTool("Bash",{command:"npm test"},{signal,toolUseID:"toolu_1"});
    emit({type:"user",uuid:"u1",parent_tool_use_id:null,message:{role:"user",content:[{type:"tool_result",tool_use_id:"toolu_1",content:"ok"}]}});
    emit(claudeResult(message));
    return decision;
  },{retryStallMs:700,stopConfirmMs:600});
  await rpc("turn/start",{threadId,input:[{type:"text",text:"Run the tests"}]});
  const card=await until(()=>approvalCard(seen));
  // The person is away from the card for three times the watch's limit, its own wait for the retry included.
  await sleep(3*1100);
  assert.equal(seen.find(message=>message.method==="turn/completed"),undefined,"the turn waiting on the person is not stopped");
  answer(card.id,{decision:"accept"});
  const ended=(await until(()=>seen.find(message=>message.method==="turn/completed"))).params.turn;
  assert.deepEqual([ended.status,ended.error],["completed",null],"and it ends as its harness ends it");
});

// A retry that comes while the turn already waits on the person (a subagent's request, say, retried while an approval card is open)
// does not count that wait: the clock stands still while the card waits, and starts again once it is answered, so a harness that then
// sends nothing more for the limit is still stopped.
test("the watch's clock stands still while the turn waits on the person, and starts again once the wait ends",{timeout:60_000},async t=>{
  let cardShown=null;const shown=new Promise(resolve=>{cardShown=resolve});
  const {rpc,seen,until,threadId,answer}=await claudeRelay(t,async({emit,options,signal})=>{
    const asked=options.canUseTool("Bash",{command:"npm test"},{signal,toolUseID:"toolu_1"});
    await shown;emit(RETRY);
    await asked;
    return new Promise(resolve=>signal.addEventListener("abort",resolve,{once:true}));
  },{retryStallMs:700,stopConfirmMs:600});
  await rpc("turn/start",{threadId,input:[{type:"text",text:"Run the tests"}]});
  const card=await until(()=>approvalCard(seen));cardShown();
  await until(()=>seen.find(message=>message.method==="error"&&message.params.willRetry===true));
  await sleep(3*1100);
  assert.equal(seen.find(message=>message.method==="turn/completed"),undefined,"not while the card waits");
  const answeredAt=Date.now();answer(card.id,{decision:"accept"});
  const ended=(await until(()=>seen.find(message=>message.method==="turn/completed"))).params.turn;
  assert.ok(Date.now()-answeredAt>=1100,"the limit past the retry's own wait counts from the answer");
  assert.deepEqual([ended.status,ended.error?.message],["failed",retryStallMessage("Claude Code",NOTICE,700)]);
});

// A call of the turn's that had not ended stood the clock still for as long as it stayed open, with no limit: a retry shown while the
// turn's subagent ran (OpenCode shows a subagent's retry on its parent's turn, whose call to the subagent stays open) and then silence
// was never stopped. Only the person's waits stand the clock still; work on the call after the retry ends the watch, as any work does.
test("a turn that shows a retry while its subagent's call is open and then hears nothing is still stopped after the watch's limit",{timeout:60_000},async t=>{
  const {rpc,seen,until,threadStore,threadId}=await claudeRelay(t,({emit,signal})=>{
    // The turn hands work to a subagent, whose Task call stays open while it runs, a retry shows, and then nothing more comes.
    emit({type:"assistant",uuid:"a1",parent_tool_use_id:null,message:{id:"m1",role:"assistant",content:[{type:"tool_use",id:"toolu_task",name:"Task",input:{description:"Survey the parser",prompt:"Read the parser",subagent_type:"general-purpose"}}]}});
    emit(RETRY);
    return new Promise(resolve=>signal.addEventListener("abort",resolve,{once:true}));
  },{retryStallMs:700,stopConfirmMs:600});
  const started=Date.now();
  const {turn}=await rpc("turn/start",{threadId,input:[{type:"text",text:"Survey the parser with a subagent"}]});
  const call=await until(()=>seen.find(message=>message.method==="item/started"&&message.params.item?.id==="toolu_task"));
  assert.equal(call.params.item.status,"inProgress","the subagent's call is open");
  await until(()=>seen.find(message=>message.method==="error"&&message.params.willRetry===true));
  const ended=(await until(()=>seen.find(message=>message.method==="turn/completed"))).params.turn;
  assert.ok(Date.now()-started>=1100,"not before the limit past the retry's own wait");
  const why=retryStallMessage("Claude Code",NOTICE,700);
  assert.deepEqual([ended.id,ended.status,ended.error?.message],[turn.id,"failed",why]);
  assert.deepEqual([threadStore.get(threadId).turns.at(-1).status,threadStore.get(threadId).turns.at(-1).error?.message],["failed",why]);
});

// A Muse Code workflow child's approval belongs to no turn (runless: Stop leaves it waiting, and it outlives the turn), yet it stood the
// clock still as the turn's own wait would: a turn that showed a retry while such a card waited, and then heard nothing, was never
// stopped. Only the waits of the turn's own stand the clock still.
test("a workflow child's approval card, which no turn owns, does not stand the watch's clock still",{timeout:120_000},async()=>{
  const holds=await mkdtemp(join(tmpdir(),"trebell-retry-watch-holds-")),childAsks=join(holds,"child-asks");
  // The turn's retry is never followed by its reply (the hold's file never comes), and the child asks once its file is there.
  const relay=await museRelay("trebell-retry-watch-muse-",{environment:{MUSE_FAKE_RETRY_HOLD:join(holds,"never"),MUSE_FAKE_CHILD_ASK_HOLD:childAsks},relayOptions:{retryStallMs:1500,stopConfirmMs:600}});
  try{
    const {thread}=await relay.rpc("thread/start",{cwd:relay.root,model:"muse-wonder-1.0"});
    await relay.rpc("turn/start",{threadId:thread.id,input:[{type:"text",text:"Please retry"}]});
    await eventually(()=>relay.notifications.some(item=>item.method==="error"&&item.params.threadId===thread.id&&item.params.willRetry===true),"the retry row");
    const retriedAt=Date.now();await writeFile(childAsks,"1");
    await eventually(()=>relay.requests.some(request=>request.method==="item/tool/requestApproval"),"the child's card");
    const card=relay.requests.find(request=>request.method==="item/tool/requestApproval");
    assert.equal(card.params.reason,"Asked by a Muse Code workflow agent.","a workflow child asks");
    await relay.completed(thread.id,1);
    assert.ok(Date.now()-retriedAt>=1400,"not before the watch's limit");
    const row=relay.notifications.find(item=>item.method==="error"&&item.params.threadId===thread.id&&item.params.willRetry===true);
    const ended=relay.threadStore.get(thread.id).turns.at(-1);
    assert.deepEqual([ended.status,ended.error?.message],["failed",retryStallMessage("Muse Code",row.params.message,1500)],"the turn is stopped though the child's card waits");
    assert.equal(relay.notifications.some(item=>item.method==="serverRequest/resolved"&&item.params.requestId===card.id),false,"and the card still waits for the person");
  }finally{await relay.close();await rm(holds,{recursive:true,force:true,maxRetries:5,retryDelay:100})}
});
