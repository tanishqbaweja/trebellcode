// Claude Code's rows on the real relay tell what happened (tour CL-A1-6, CL-A1-9, CL-A1-F-4): a command Stop cut off reads stopped and
// one whose card was still waiting reads not run (both read done: the relay left them running and the window settled them done); a
// Plan mode turn that ran Sonnet 5.5 with Haiku picked is filed under Sonnet 5.5; and what Claude Code says of its session is no activity
// that moves the thread up the sidebar.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket } from "ws";
import { attachAgentRelay } from "../src/agent-relay.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { activityRow, storedRow } from "../ui/src/activity-item.js";
import { claudeResult, scriptedClaudeSdk } from "./fixtures/scripted-claude-sdk.mjs";

const CLAUDE={id:"claude-default",kind:"claude",displayName:"Claude Code",enabled:true};
const runtimeManager={
  instances:()=>[{...CLAUDE}],activeInstance:()=>({...CLAUDE}),activeRuntime:()=>"claude",compatibleInstanceIds:()=>[CLAUDE.id],
  probe:async()=>({id:CLAUDE.id,name:"Claude Code",available:true,authenticated:true,version:"fixture"}),
  runtimeCwd:cwd=>cwd,processSpawner:()=>null,remoteIo:()=>null,childEnv:()=>({...process.env}),executable:()=>"claude",
};
const aborted=signal=>new Promise(resolve=>{if(signal.aborted)resolve();else signal.addEventListener("abort",resolve,{once:true})});
const slowCall=id=>({type:"assistant",uuid:"a-"+id,parent_tool_use_id:null,message:{id:"m-"+id,model:"claude-haiku-5-5",usage:{input_tokens:900,output_tokens:20},content:[{type:"tool_use",id,name:"Bash",input:{command:"node slow.js",description:"Run slow.js"}}]}});

async function claudeRelay(t,sdk,{records=[],journal=null}={}){
  const root=await mkdtemp(join(tmpdir(),"trebell-turn-rows-claude-"));
  const env={...process.env,TREBELL_HOME:join(root,"home")},threadStore=new AgentThreadStore(env);
  const state={settings:()=>({activeEnvironmentId:null}),threadMeta:()=>({}),updateThreadMeta:(_id,patch)=>patch,recordUsage:record=>records.push(record)};
  const server=createServer((_req,res)=>{res.writeHead(404);res.end()});
  const relay=attachAgentRelay(server,{runtimeManager,threadStore,state,terminals:{},version:"test",claudeSdk:sdk,journal});
  await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
  const ws=new WebSocket(`ws://127.0.0.1:${server.address().port}/api/agent/ws`);await new Promise((resolve,reject)=>{ws.once("open",resolve);ws.once("error",reject)});
  ws.send(JSON.stringify({method:"initialized"}));
  let id=0;const seen=[],waiters=[],pending=new Map();
  ws.on("message",raw=>{const message=JSON.parse(String(raw));if(message.id!=null&&!message.method&&pending.has(message.id)){const done=pending.get(message.id);pending.delete(message.id);message.error?done.reject(new Error(message.error.message)):done.resolve(message.result);return}seen.push(message);for(const waiter of [...waiters])if(waiter.match(message)){waiters.splice(waiters.indexOf(waiter),1);waiter.resolve(message)}});
  const rpc=(method,params={})=>new Promise((resolve,reject)=>{const requestId=++id;pending.set(requestId,{resolve,reject});ws.send(JSON.stringify({id:requestId,method,params}))});
  const waitFor=match=>new Promise((resolve,reject)=>{const found=seen.find(match);if(found)return resolve(found);const timer=setTimeout(()=>reject(new Error("timed out waiting for a relay notification; seen: "+seen.map(item=>item.method+(item.params?.item?" "+item.params.item.id+":"+item.params.item.status+(item.params.item.awaitingApproval!=null?":"+item.params.item.awaitingApproval:""):"")).join(", "))),20_000);waiters.push({match,resolve:value=>{clearTimeout(timer);resolve(value)}})});
  t.after(async()=>{try{ws.close()}catch{}await relay.close().catch(()=>{});await new Promise(resolve=>server.close(()=>resolve()));threadStore.close?.();await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100})});
  const thread=threadStore.create({runtime:"claude",cwd:root,providerSessionId:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",model:"haiku",providerMeta:{runtimeInstanceId:CLAUDE.id,permissionProfile:"supervised"}});
  threadStore.update(thread.id,{runtimeInstanceId:CLAUDE.id});
  return {threadStore,thread,rpc,waitFor,seen,answer:(request,result)=>ws.send(JSON.stringify({id:request.id,result}))};
}
const storedCall=(run,turnId,callId)=>run.threadStore.get(run.thread.id).turns.find(turn=>turn.id===turnId).items.find(item=>item.id===callId);

test("a Claude Code command Stop cut off reads stopped, and one whose card was still waiting reads not run, live and after a reload",{timeout:60000},async t=>{
  let calls=0;
  const {sdk}=scriptedClaudeSdk({turn:async({emit,signal,call})=>{
    // Claude Code streams the call before it asks to run it.
    const id="toolu_"+(++calls);emit(slowCall(id));await new Promise(resolve=>setTimeout(resolve,100));
    const decision=await call.options.canUseTool("Bash",{command:"node slow.js"},{toolUseID:id,signal,suggestions:[]});
    assert.ok(["allow","deny"].includes(decision.behavior));
    // Refused (the Stop answered its card), Claude Code reports the call rejected, in the words its transcript keeps (the tour's
    // toolu_01KrkTEQ); allowed, the command runs until the Stop, and Claude Code sends nothing more for it once the turn is interrupted.
    if(decision.behavior==="deny")emit({type:"user",uuid:"u-"+id,parent_tool_use_id:null,message:{role:"user",content:[{type:"tool_result",tool_use_id:id,is_error:true,content:"The user doesn't want to proceed with this tool use. The tool use was rejected (eg. if it was a file edit, the new_string was NOT written to the file). STOP what you are doing and wait for the user to tell you how to proceed."}]}});
    await aborted(signal);
  }});
  const run=await claudeRelay(t,sdk);
  // 1. Stop while its card waits: it never ran.
  const first=(await run.rpc("turn/start",{threadId:run.thread.id,input:[{type:"text",text:"Run node slow.js"}]})).turn;
  await run.waitFor(message=>message.method==="item/tool/requestApproval");
  const waiting=activityRow((await run.waitFor(message=>message.method==="item/tool/progress"&&message.params.item?.awaitingApproval===true)).params.item);
  assert.equal(waiting.status,"awaitingApproval","the row says it waits for approval, not that it runs");
  let ended=run.waitFor(message=>message.method==="turn/completed"&&message.params.turn?.id===first.id);
  await run.rpc("turn/interrupt",{threadId:run.thread.id});
  const notRun=activityRow((await run.waitFor(message=>message.method==="item/completed"&&message.params.item?.id==="toolu_1")).params.item);
  await ended;
  assert.deepEqual([notRun.title,notRun.status,notRun.output],["node slow.js","notRun","Stopped before this was approved, so it did not run."]);
  // Claude Code's own report of the rejected call, which comes after, reads the same: not run, neither failed nor declined.
  await new Promise(resolve=>setTimeout(resolve,300));
  const ends=run.seen.filter(message=>message.method==="item/completed"&&message.params.item?.id==="toolu_1").map(message=>activityRow(message.params.item).status);
  assert.ok(ends.length>=1);assert.deepEqual([...new Set(ends)],["notRun"],"every end of the call reads not run: "+ends.join(", "));
  // Its row says why in Trebell's words: Claude Code's own words for the refusal reach the window neither as the command's output nor live.
  for(const message of run.seen.filter(message=>message.method==="item/completed"&&message.params.item?.id==="toolu_1"))assert.equal(activityRow(message.params.item).output,"Stopped before this was approved, so it did not run.");
  assert.equal(run.seen.some(message=>message.method==="item/commandExecution/outputDelta"&&message.params.itemId==="toolu_1"),false,"no output streamed for a command that never ran");
  assert.equal(storedRow(activityRow(storedCall(run,first.id,"toolu_1"),{turnId:first.id})).status,"notRun");
  assert.equal(activityRow(storedCall(run,first.id,"toolu_1"),{turnId:first.id}).output,"Stopped before this was approved, so it did not run.");
  // 2. Allowed once, then Stop while it runs: it was cut off.
  const second=(await run.rpc("turn/start",{threadId:run.thread.id,input:[{type:"text",text:"Run it again"}]})).turn;
  const card=await run.waitFor(message=>message.method==="item/tool/requestApproval"&&message.params.toolCall?.toolCallId==="toolu_2");
  run.answer(card,{decision:"accept"});
  await run.waitFor(message=>message.method==="item/tool/progress"&&message.params.item?.id==="toolu_2"&&message.params.item.awaitingApproval===false);
  ended=run.waitFor(message=>message.method==="turn/completed"&&message.params.turn?.id===second.id);
  await run.rpc("turn/interrupt",{threadId:run.thread.id});
  const stopped=activityRow((await run.waitFor(message=>message.method==="item/completed"&&message.params.item?.id==="toolu_2")).params.item);
  await ended;
  assert.deepEqual([stopped.title,stopped.status],["node slow.js","stopped"]);
  assert.equal(storedRow(activityRow(storedCall(run,second.id,"toolu_2"),{turnId:second.id})).status,"stopped","not done after a reload");
});

test("a Plan mode turn that ran Sonnet 5.5 with Haiku picked is filed under Sonnet 5.5",{timeout:60000},async t=>{
  const records=[],usage=(sonnet,haiku)=>({"claude-sonnet-5-5":{inputTokens:sonnet,outputTokens:40,cacheReadInputTokens:0,cacheCreationInputTokens:0,costUSD:sonnet/10000},...(haiku?{"claude-haiku-5-5":{inputTokens:haiku,outputTokens:5,cacheReadInputTokens:0,cacheCreationInputTokens:0,costUSD:haiku/50000}}:{})});
  const {sdk}=scriptedClaudeSdk({turn:({message,index,emit})=>emit(claudeResult(message,{total_cost_usd:index===0?0.39:0.391,usage:{input_tokens:3900,output_tokens:40},modelUsage:index===0?usage(3900,0):usage(3900,700)}))});
  const run=await claudeRelay(t,sdk,{records});
  for(const text of ["Plan the change","Thanks"]){
    const ended=run.waitFor(message=>message.method==="turn/completed"&&message.params.turn?.status==="completed"&&!run.seen.filter(seen=>seen.method==="turn/completed").slice(0,-1).includes(message));
    await run.rpc("turn/start",{threadId:run.thread.id,input:[{type:"text",text}]});await ended;
    await new Promise(resolve=>setTimeout(resolve,50));
  }
  assert.deepEqual(records.map(record=>record.model),["claude-sonnet-5-5","claude-haiku-5-5"],"each turn under the model that ran it, not the alias haiku");
});

test("what Claude Code says of its session between turns leaves the thread's time and place",{timeout:60000},async t=>{
  let later=null;
  const {sdk}=scriptedClaudeSdk({turn:({message,emit})=>{emit(claudeResult(message));later=()=>emit({type:"system",subtype:"commands_changed",commands:[{name:"review",description:"Review changes"}]})}});
  const run=await claudeRelay(t,sdk);
  const ended=run.waitFor(message=>message.method==="turn/completed");
  await run.rpc("turn/start",{threadId:run.thread.id,input:[{type:"text",text:"Hello"}]});await ended;
  const before=run.threadStore.getMetadata(run.thread.id).updatedAt;
  await new Promise(resolve=>setTimeout(resolve,1100));
  later();
  await run.waitFor(message=>message.method==="thread/providerMetadata/updated"&&message.params.type==="session_info_update"&&message.params.update?.commands?.some?.(command=>command?.name==="review"));
  assert.equal(run.threadStore.getMetadata(run.thread.id).updatedAt,before,"no activity: the thread keeps its time and its place in the list");
  assert.ok(run.threadStore.get(run.thread.id).providerMeta.session_info_update,"what it said is still kept");
});

test("a Claude Code command whose card waited as its task was archived reads not run, in Trebell's words: nobody declined it, and it never ran",{timeout:60000},async t=>{
  const {sdk}=scriptedClaudeSdk({turn:async({emit,signal,call})=>{
    emit(slowCall("toolu_closed"));await new Promise(resolve=>setTimeout(resolve,100));
    const decision=await call.options.canUseTool("Bash",{command:"node slow.js"},{toolUseID:"toolu_closed",signal,suggestions:[]});
    // Refused, Claude Code reports the call rejected in its own words, as the tour saw.
    if(decision.behavior==="deny")emit({type:"user",uuid:"u-closed",parent_tool_use_id:null,message:{role:"user",content:[{type:"tool_result",tool_use_id:"toolu_closed",is_error:true,content:"The user doesn't want to proceed with this tool use. The tool use was rejected (eg. if it was a file edit, the new_string was NOT written to the file). STOP what you are doing and wait for the user to tell you how to proceed."}]}});
    await aborted(signal);
  }});
  const run=await claudeRelay(t,sdk);
  const turn=(await run.rpc("turn/start",{threadId:run.thread.id,input:[{type:"text",text:"Run node slow.js"}]})).turn;
  await run.waitFor(message=>message.method==="item/tool/requestApproval");
  // Archiving the task closes its session, which answers the card.
  await run.rpc("thread/archive",{threadId:run.thread.id});
  await run.waitFor(message=>message.method==="serverRequest/resolved");
  let kept=null;
  for(let wait=0;wait<100&&!kept;wait++){const item=storedCall(run,turn.id,"toolu_closed");if(item&&!["pending","inProgress"].includes(item.status))kept=item;else await new Promise(resolve=>setTimeout(resolve,50))}
  assert.ok(kept,"the call was left running");
  const row=activityRow(kept,{turnId:turn.id});
  assert.deepEqual([row.status,row.output],["notRun","Trebell closed this task's session before this was approved, so it did not run."],"neither declined nor stopped");
  assert.equal(storedRow(row).status,"notRun","the same after a reload");
  const ends=run.seen.filter(message=>message.method==="item/completed"&&message.params.item?.id==="toolu_closed").map(message=>activityRow(message.params.item).status);
  assert.deepEqual([...new Set(ends)],["notRun"],"every end the window was sent reads not run: "+ends.join(", "));
});

// Each line of a Claude Code Monitor wakes Claude for a turn of its own: the relay says such a turn only answered the progress of work
// still running (progressWake), so the window sends no "finished" alert for it; the person's own turn and the one that reports the
// work's end say nothing of the kind.
test("the end of a turn Claude started for a Monitor's line says it only answered progress, and the person's turn and the report do not",{timeout:60000},async t=>{
  let send=null;
  const {sdk}=scriptedClaudeSdk({turn:({message,emit})=>{send=emit;emit({type:"system",subtype:"background_tasks_changed",tasks:[{task_id:"monitor-1",task_type:"local_bash",description:"Watch the build log"}],uuid:"b-1",session_id:"s"});emit(claudeResult(message))}});
  const run=await claudeRelay(t,sdk);
  const completions=()=>run.seen.filter(message=>message.method==="turn/completed");
  await run.rpc("turn/start",{threadId:run.thread.id,input:[{type:"text",text:"Watch the build log"}]});
  await run.waitFor(message=>message.method==="turn/completed");
  const wake=async(text,before=[])=>{
    const count=completions().length;
    for(const frame of before)send(frame);
    send({type:"assistant",uuid:"a-"+count,parent_tool_use_id:null,message:{id:"m-"+count,content:[{type:"text",text}]}});
    send({type:"result",subtype:"success",is_error:false,result:text,total_cost_usd:0,usage:{input_tokens:1,output_tokens:1}});
    for(let round=0;round<400&&completions().length===count;round++)await new Promise(resolve=>setTimeout(resolve,10));
    return completions()[count];
  };
  const progress=await wake("The build is at 50%.");
  const report=await wake("The build finished.",[{type:"system",subtype:"background_tasks_changed",tasks:[],uuid:"b-2",session_id:"s"}]);
  assert.deepEqual(completions().map(message=>[message.params.turn.status,message.params.progressWake??null]),[["completed",null],["completed",true],["completed",null]]);
  assert.ok(progress&&report);
});

// A message sent into a running Claude Code turn (a steer) cuts off the calls still running, which Claude Code reports failed, with its
// own word that they did not run (tool_result_meta's non_execution_kind): such a call reads stopped, as Stop's do, while a call that
// failed on its own still reads failed.
test("a Claude Code call a steer cut off reads stopped, live and after a reload, and one that failed on its own still reads failed",{timeout:60000},async t=>{
  let first=null,steered=null;
  const call=(id,command)=>({type:"assistant",uuid:"a-"+id,parent_tool_use_id:null,message:{id:"m-"+id,content:[{type:"tool_use",id,name:"Bash",input:{command}}]}});
  const {sdk}=scriptedClaudeSdk({turn:({message,index,emit})=>{
    if(index===0){
      first=message;
      emit(call("toolu_lint","npm run lint"));
      emit({type:"user",uuid:"u-lint",parent_tool_use_id:null,message:{role:"user",content:[{type:"tool_result",tool_use_id:"toolu_lint",is_error:true,content:"Exit code 1\n2 lint errors"}]}});
      emit(call("toolu_tests","npm test"));
      return new Promise(resolve=>{steered=resolve});
    }
    // The steer: Claude Code cuts off the running test command and takes the message up.
    emit({type:"user",uuid:"u-tests",parent_tool_use_id:null,message:{role:"user",content:[{type:"tool_result",tool_use_id:"toolu_tests",is_error:true,content:"[Request interrupted by user for tool use]"}]},tool_result_meta:[{id:"toolu_tests",non_execution_kind:"interrupted"}]});
    emit({type:"result",subtype:"error_during_execution",is_error:true,terminal_reason:"aborted_tools",errors:[],user_message_uuid:first.uuid,total_cost_usd:0,usage:{input_tokens:3,output_tokens:1}});
    emit({type:"assistant",uuid:"a-reply",parent_tool_use_id:null,message:{id:"m-reply",content:[{type:"text",text:"Skipped the tests, as you asked."}]}});
    emit(claudeResult(message,{result:"Skipped the tests, as you asked."}));
    steered();
  }});
  const run=await claudeRelay(t,sdk);
  const turn=(await run.rpc("turn/start",{threadId:run.thread.id,input:[{type:"text",text:"Lint and test the change"}]})).turn;
  await run.waitFor(message=>message.method==="item/started"&&message.params.item?.id==="toolu_tests");
  const ended=run.waitFor(message=>message.method==="turn/completed"&&message.params.turn?.id===turn.id);
  await run.rpc("turn/steer",{threadId:run.thread.id,input:[{type:"text",text:"Skip the tests"}]});
  assert.equal((await ended).params.turn.status,"completed","the turn went on");
  const live=activityRow((await run.waitFor(message=>message.method==="item/completed"&&message.params.item?.id==="toolu_tests")).params.item);
  assert.equal(live.status,"stopped");
  assert.equal(storedRow(activityRow(storedCall(run,turn.id,"toolu_tests"),{turnId:turn.id})).status,"stopped","not failed after a reload");
  assert.equal(activityRow(storedCall(run,turn.id,"toolu_lint"),{turnId:turn.id}).status,"failed","a call that failed on its own");
});

// Claude Code takes back a card it no longer needs (its control_cancel_request: a hook of the person's allowed the call) and runs the
// call: nobody declined it, so a command that then fails on its own reads failed with its own output, as an allowed one does, not as
// not approved, and its permission record says the card was withdrawn, not that it was cancelled.
test("a Claude Code command whose card Claude Code withdrew, which then ran and failed, reads failed, live and after a reload, not declined",{timeout:60000},async t=>{
  const withdraw=new AbortController(),traces=[];let ranHook=null;const hookRan=new Promise(resolve=>{ranHook=resolve});
  const {sdk}=scriptedClaudeSdk({turn:async({message,emit,call})=>{
    emit(slowCall("toolu_hooked"));
    await call.options.canUseTool("Bash",{command:"node slow.js"},{toolUseID:"toolu_hooked",signal:withdraw.signal,suggestions:[]});
    // The hook allowed it: Claude Code runs the command, which fails on its own a while later.
    await hookRan;
    emit({type:"user",uuid:"u-hooked",parent_tool_use_id:null,message:{role:"user",content:[{type:"tool_result",tool_use_id:"toolu_hooked",is_error:true,content:"Error: slow.js timed out"}]}});
    emit(claudeResult(message,{result:"slow.js timed out."}));
  }});
  const run=await claudeRelay(t,sdk,{journal:{record:entry=>traces.push(entry)}});
  const turn=(await run.rpc("turn/start",{threadId:run.thread.id,input:[{type:"text",text:"Run node slow.js"}]})).turn;
  const card=await run.waitFor(message=>message.method==="item/tool/requestApproval");
  const ended=run.waitFor(message=>message.method==="turn/completed"&&message.params.turn?.id===turn.id);
  withdraw.abort();
  await run.waitFor(message=>message.method==="serverRequest/resolved"&&message.params.requestId===card.id);
  ranHook();
  assert.equal((await ended).params.turn.status,"completed");
  const ends=run.seen.filter(message=>message.method==="item/completed"&&message.params.item?.id==="toolu_hooked").map(message=>activityRow(message.params.item));
  assert.ok(ends.length>=1);
  for(const row of ends)assert.deepEqual([row.status,row.output],["failed","Error: slow.js timed out"],"live");
  const stored=activityRow(storedCall(run,turn.id,"toolu_hooked"),{turnId:turn.id});
  assert.deepEqual([storedRow(stored).status,stored.output],["failed","Error: slow.js timed out"],"after a reload");
  assert.deepEqual(traces.filter(entry=>entry.name==="permission.resolved").map(entry=>[entry.status,entry.data?.decision]),[["withdrawn","withdrawn"]]);
});
