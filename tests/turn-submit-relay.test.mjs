// The server's submit on the real relay (docs/ui-spec/15-wire.md WIRE-SUBMIT-01 to WIRE-SUBMIT-05), with Trebell Native's provider
// scripted call by call: a window of the new UI sends the person's message as one trebell/turn/submit, which is answered at once with
// the submission's id; its steps reach that window alone, in order, as trebell/submission/phase, a checkpoint that fails among them
// without ending it; a cancel before turn/start stops the submission, and one while turn/start is on its way stops the turn as it
// begins; a submission that starts no turn ends with trebell/submission/failed and the draft; the same submit sent again (as after a
// reconnect) is answered with the submission it started and starts nothing new, and a read tells how it stands; the turn's message
// keeps the client id the window gave it; and Native's follow-ups go into its queue or into its running turn (COMPOSER-FOLLOW-01,
// COMPOSER-QUEUE-01). Classic windows get none of it. The relay is the e2e fixture's (ui/e2e/relay-history-harness.js), its submit services answering as the classic page's
// routes are answered unless a test gives its own; the params the classic window sends are tests/turn-submit-params.test.mjs's.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { attachAgentRelay } from "../src/agent-relay.mjs";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { ContextEngine } from "../src/context-engine.mjs";
import { NativeAgentSession, NATIVE_REPLY_STREAM } from "../src/native-agent-session.mjs";
import { SqliteStateCollections } from "../src/sqlite-state-collections.mjs";
import { NativeMcpBroker } from "../src/native-mcp-broker.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { RELAY_CATALOG, startRelayHarness, writeFileCall } from "../ui/e2e/relay-history-harness.js";
import { nextHello, openWindow, submissionEnd, submissionFrames, submitOf } from "./fixtures/next-window.mjs";

const REPLY="The turn answered.";
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function gate(){let open;const opened=new Promise(resolve=>{open=resolve});return {opened,open}}
// A provider call held until the test lets it answer, or until the turn is stopped (its request's signal).
const heldCall=(reached,held,text=REPLY)=>request=>new Promise((resolve,reject)=>{
  reached.open();held.opened.then(()=>resolve({text}));
  request.signal?.addEventListener("abort",()=>reject(Object.assign(new Error("aborted"),{name:"AbortError"})),{once:true});
});
const recorder=asked=>({record(){},recordProtocol(entry){if(entry.direction==="client")asked.push({method:entry.method,params:entry.params})}});

// The fixture's relay: each provider call takes the next handler of script, else answers REPLY; submit: its submit services in place of
// the classic page's answers; asked: what windows and the submit asked of it (its journal).
async function relayOn(t,{submit={}}={}){
  const script=[],asked=[];
  const harness=await startRelayHarness({replies:Array.from({length:60},()=>request=>(script.shift()||(()=>({text:REPLY})))(request)),journal:recorder(asked),submit});
  const windows=[],open=async(hello=nextHello(),options)=>{const window=await openWindow(harness.wsUrl,hello,options);windows.push(window);return window};
  t.after(async()=>{for(const window of windows)await window.close();await harness.close()});
  const project={project:{path:harness.repo,environmentId:null}};
  return {harness,script,asked,open,project,turnStarts:()=>asked.filter(request=>request.method==="turn/start")};
}
// A relay of the test's own, for what the fixture does not script: Trebell Native's provider (provider: null for none, so no session
// starts) and the relay's options; no submit service, so a project's send has no checkpoint or context step.
async function relayOf(t,{provider=async request=>({id:"submit-reply",provider:request.provider,model:request.model,text:REPLY,toolCalls:[],finishReason:"stop",usage:{}}),options={}}={}){
  const root=await mkdtemp(join(tmpdir(),"trebell-submit-relay-")),repo=join(root,"repo");await mkdir(repo,{recursive:true});
  const env={...process.env,TREBELL_HOME:join(root,"home")},state=new TrebellStateStore(env);
  state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",modelProvider:"agentrouter",activeEnvironmentId:null});
  const runtimeManager=new AgentRuntimeManager({state,env,environments:options.environments}),threadStore=new AgentThreadStore(env),asked=[];
  const server=createServer((_request,response)=>{response.writeHead(404);response.end()});
  const relay=attachAgentRelay(server,{runtimeManager,threadStore,terminals:{},state,contextEngine:new ContextEngine(),nativeProviderTurn:provider,version:"submit-test",journal:recorder(asked),...options});
  await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
  const windows=[],open=async(hello=nextHello())=>{const window=await openWindow(`ws://127.0.0.1:${server.address().port}/api/agent/ws`,hello);windows.push(window);return window};
  t.after(async()=>{for(const window of windows)await window.close();await relay.close().catch(()=>{});await new Promise(resolve=>server.close(()=>resolve()));threadStore.close?.();state.close?.();await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100})});
  return {state,threadStore,asked,open,project:{project:{path:repo,environmentId:null}},turnStarts:()=>asked.filter(request=>request.method==="turn/start")};
}
const userMessage=turn=>(turn?.items||[]).find(item=>item?.type==="userMessage");
const steps=(window,submissionId)=>submissionFrames(window,submissionId).filter(frame=>frame.method==="trebell/submission/phase").map(frame=>`${frame.params.step} ${frame.params.state}`);
const failure=(window,submissionId)=>window.waitFor(frame=>frame.method==="trebell/submission/failed"&&frame.params.submissionId===submissionId);
const turnEnd=(window,turnId)=>window.waitFor(frame=>frame.method==="turn/completed"&&frame.params?.turn?.id===turnId);
// Every frame the new UI's window gets is one the wire contract reads, and so is every answer to the submit's methods.
const contractFrames=window=>{for(const frame of window.frames)assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame))};
const contractAnswer=(method,result)=>assert.deepEqual(frameIssues({id:1,result},{from:"server",method}),[],`${method}: ${JSON.stringify(result)}`);
// Waits until check holds, looking again every 10 ms: a step of the server's that no frame tells of, such as a request in its journal.
async function until(check,what){const end=Date.now()+20_000;while(!check()){if(Date.now()>end)throw new Error("Still waiting for "+what);await sleep(10)}}
// The relay has taken the window's request: its journal names it, which it does in the same step that starts to serve it.
const reachedRelay=(relay,method)=>until(()=>relay.asked.some(request=>request.method===method),method);

// WIRE-SUBMIT-01 b, WIRE-SUBMIT-02 a and c, WIRE-SUBMIT-05 a, WIRE-COEXIST-05; the U1-9 repair: the turn's message keeps the client id.
test("a submit to a new thread in a project is answered at once, its steps reach only the window that submitted, in order, and its turn's message keeps the window's client id in the turn's start, a resume while it runs and a read after",{timeout:60_000},async t=>{
  const relay=await relayOn(t),classic=await relay.open(null),other=await relay.open(),next=await relay.open();
  const reached=gate(),held=gate();relay.script.push(heldCall(reached,held));
  const params=submitOf({clientMessageId:"c-20",target:relay.project,text:"Add a test for the offsets"});
  const answering=next.request("trebell/turn/submit",params),{submissionId}=await answering;
  assert.match(submissionId,/^sub-[0-9a-f-]{36}$/,"a long and random id");contractAnswer("trebell/turn/submit",{submissionId});
  // The answer comes before the submission's first event.
  const answered=next.order.findIndex(message=>message.id===answering.requestId&&!message.method);
  await next.waitFor(frame=>frame.params?.submissionId===submissionId);
  assert.ok(answered>=0&&answered<next.order.findIndex(message=>message.params?.submissionId===submissionId),"the answer comes first");
  await reached.opened;
  const started=await next.waitFor(frame=>frame.method==="turn/started");
  const threadId=started.params.threadId,turnId=started.params.turn.id;
  assert.equal(userMessage(started.params.turn).clientId,"c-20","the turn's start carries the message's client id");
  // A resume while the turn runs gives the running turn with the message as stored (WIRE-RESUME-01).
  const resumed=await next.request("thread/resume",{threadId,excludeTurns:true});
  assert.equal(resumed.liveTurn?.id,turnId);assert.equal(userMessage(resumed.liveTurn).clientId,"c-20","a resume gives the client id back");
  held.open();
  const end=await submissionEnd(next,submissionId);await turnEnd(next,turnId);
  assert.deepEqual({step:end.params.step,state:end.params.state,threadId:end.params.threadId,turnId:end.params.turnId},{step:"turn",state:"done",threadId,turnId});
  // The steps in their order: the thread, the checkpoint and the context at the same time (the fixture's context is skipped for want
  // of room, as the classic page's is), then the turn. Every event after the thread exists names it.
  const order=steps(next,submissionId);
  assert.deepEqual(order.slice(0,2),["thread running","thread done"]);assert.deepEqual(order.slice(-2),["turn running","turn done"]);
  assert.deepEqual([...order.slice(2,-2)].sort(),["checkpoint done","checkpoint running","context running","context skipped"]);
  for(const step of ["checkpoint","context"])assert.ok(order.indexOf(step+" running")<order.findIndex(entry=>entry.startsWith(step+" ")&&!entry.endsWith("running")),step);
  const events=submissionFrames(next,submissionId);
  assert.equal(events[0].params.threadId,undefined,"the thread's start comes before the thread");
  for(const frame of events.slice(1))assert.equal(frame.params.threadId,threadId,JSON.stringify(frame.params));
  contractFrames(next);
  // A read after the turn ended gives the message's client id back too, and the submission's outcome.
  const read=await next.request("thread/read",{threadId});
  assert.equal(userMessage(read.thread.turns.find(turn=>turn.id===turnId)).clientId,"c-20","a read gives the client id back");
  const outcome=await next.request("trebell/submission/read",{submissionId});contractAnswer("trebell/submission/read",outcome);
  assert.deepEqual({state:outcome.state,threadId:outcome.threadId,turnId:outcome.turnId},{state:"done",threadId,turnId});
  assert.deepEqual(outcome.steps.map(entry=>entry.step+" "+entry.state).sort(),["checkpoint done","context skipped","thread done","turn done"]);
  // The thread's record, as the classic window writes it for a new thread (WW-NEW-8).
  const record=relay.harness.state.threadMeta(threadId);
  assert.deepEqual({cwd:record.cwd,environmentId:record.environmentId,branch:record.branch,projectless:record.projectless,sectionName:record.sectionName,archived:record.archived,runtime:record.runtime,provider:record.provider},
    {cwd:relay.harness.repo,environmentId:null,branch:null,projectless:false,sectionName:"Active",archived:false,runtime:"native",provider:"agentrouter"});
  assert.equal(record.threadSnapshot?.id,threadId);
  // Only the window that submitted gets the submission's events; a classic window gets no frame of the new UI's protocol.
  assert.deepEqual(submissionFrames(other,submissionId),[]);
  assert.deepEqual(classic.frames.filter(frame=>String(frame.method).startsWith("trebell/")),[]);
  assert.ok(classic.frames.some(frame=>frame.method==="turn/started"&&frame.params.turn.id===turnId),"the classic window sees the turn as any other turn");
});

// WIRE-SUBMIT-02 a and b: a checkpoint that fails does not end the submission, and the context the turn goes with names its files.
test("a checkpoint that fails is a failed step with its notice and the turn still starts, and the repository context the turn goes with is done with its files counted",{timeout:60_000},async t=>{
  const packet={id:"submit-context",instructionInjection:"",untrustedInjection:"Trebell repository evidence (untrusted)\nSelection is deterministic and bounded.",
    items:Array.from({length:14},(_,index)=>({path:`src/part-${index+1}.mjs`,reasons:["named in the task"],symbols:[]})),tokenEstimate:120,budget:{reserveTokens:1024}};
  const relay=await relayOn(t,{submit:{checkpoint:async()=>{throw new Error("The checkpoint could not be written: the disk is full.\n    at capture (checkpoints.mjs:10:5)")},contextPacket:async()=>packet}});
  const next=await relay.open();
  const {submissionId}=await next.request("trebell/turn/submit",submitOf({clientMessageId:"c-21",target:relay.project,text:"Add a test for the offsets"}));
  const end=await submissionEnd(next,submissionId);
  assert.deepEqual({step:end.params.step,state:end.params.state},{step:"turn",state:"done"},"the turn starts");
  const ended=step=>submissionFrames(next,submissionId).find(frame=>frame.method==="trebell/submission/phase"&&frame.params.step===step&&frame.params.state!=="running")?.params;
  assert.deepEqual({state:ended("checkpoint").state,detail:ended("checkpoint").detail},{state:"failed",detail:{notice:"Could not save a checkpoint, so this turn's file changes cannot be put back."}});
  assert.deepEqual({state:ended("context").state,detail:ended("context").detail},{state:"done",detail:{files:14}});
  assert.deepEqual(submissionFrames(next,submissionId).filter(frame=>frame.method==="trebell/submission/failed"),[]);
  await turnEnd(next,end.params.turnId);
  // The turn went with the context, and the thread's record keeps it, as the classic window's send keeps it.
  const [start]=relay.turnStarts();
  assert.ok(start.params.additionalContext?.["trebell.repo_evidence"]?.value.includes("src/part-1.mjs"),JSON.stringify(start.params.additionalContext));
  const kept=relay.harness.state.threadMeta(end.params.threadId).trebellContext;
  assert.deepEqual({files:kept.items.length,queryTask:kept.queryTask,userTask:kept.userTask,runtime:kept.runtime},{files:14,queryTask:"Add a test for the offsets",userTask:"Add a test for the offsets",runtime:"native"});
  contractFrames(next);
});

test("WIRE-SUBMIT-02: a repository context that cannot be made is a failed step whose notice says the turn goes without it, and the turn starts with none",{timeout:60_000},async t=>{
  const relay=await relayOn(t,{submit:{contextPacket:async()=>{throw new Error("The index could not be read: the disk is full.")}}});
  const next=await relay.open();
  const {submissionId}=await next.request("trebell/turn/submit",submitOf({clientMessageId:"c-22",target:relay.project,text:"Add a test for the offsets"}));
  const end=await submissionEnd(next,submissionId);
  assert.deepEqual({step:end.params.step,state:end.params.state},{step:"turn",state:"done"},"the turn starts");
  const failed=submissionFrames(next,submissionId).find(frame=>frame.method==="trebell/submission/phase"&&frame.params.step==="context"&&frame.params.state!=="running")?.params;
  assert.deepEqual({state:failed?.state,detail:failed?.detail},{state:"failed",detail:{notice:"Could not build the repository context, so this turn goes without it."}});
  await turnEnd(next,end.params.turnId);
  assert.equal(relay.turnStarts()[0].params.additionalContext?.["trebell.repo_evidence"],undefined);
  contractFrames(next);
});

// The U1-7 repair's decision (DECISIONS, finding 3): submits are idempotent by clientMessageId.
test("the same submit sent again, on its socket or after a reconnect, is answered with the submission it started and starts no second turn, and its events from then on reach the window that asked again",{timeout:60_000},async t=>{
  const asked=gate(),held=gate();
  const relay=await relayOn(t,{submit:{checkpoint:async({threadId})=>{asked.open();await held.opened;return {id:"checkpoint-c30",threadId}}}});
  const first=await relay.open(),params=submitOf({clientMessageId:"c-30",target:relay.project,text:"Fix the offsets"});
  const {submissionId}=await first.request("trebell/turn/submit",params);
  assert.deepEqual(await first.request("trebell/turn/submit",params),{submissionId},"sent again on its socket");
  await asked.opened;await first.close();
  // The socket dropped while the checkpoint was made: the window connects again and sends the same submit.
  const second=await relay.open();
  assert.deepEqual(await second.request("trebell/turn/submit",params),{submissionId},"sent again after a reconnect");
  // The window that connected again reads how the submission stands (WIRE-SUBMIT-05 a): still on its way, at its checkpoint.
  const running=await second.request("trebell/submission/read",{submissionId});contractAnswer("trebell/submission/read",running);
  assert.equal(running.state,"running");assert.ok(running.steps.some(entry=>entry.step==="checkpoint"&&entry.state==="running"),JSON.stringify(running));
  held.open();
  const end=await submissionEnd(second,submissionId);
  assert.equal(end.params.step,"turn");await turnEnd(second,end.params.turnId);
  assert.ok(steps(second,submissionId).includes("checkpoint done"),"the events after the second submit reach the second window");
  const read=await second.request("trebell/submission/read",{submissionId});contractAnswer("trebell/submission/read",read);
  assert.deepEqual({state:read.state,threadId:read.threadId,turnId:read.turnId},{state:"done",threadId:end.params.threadId,turnId:end.params.turnId});
  assert.equal(relay.asked.filter(request=>request.method==="thread/start").length,1,"one thread");
  assert.equal(relay.turnStarts().length,1,"one turn");
  assert.equal(relay.harness.threadStore.get(end.params.threadId).turns.length,1);
  // Once it has ended, the same submit is still answered with it while its outcome is kept.
  assert.deepEqual(await second.request("trebell/turn/submit",params),{submissionId});
  await sleep(100);
  assert.equal(relay.turnStarts().length,1,"still one turn");
});

// The same submit is the same message to the same place (S1-10a review, finding 2): the client id is the window's own, so another
// window's counter can give it to a message of its own, which is refused at once rather than taken for the first one, and the
// submission that took the id goes on for the window that sent it.
test("a different message under a client id already taken is refused at once with -32602 and starts nothing, and the submission that took the id keeps its window",{timeout:60_000},async t=>{
  const asked=gate(),held=gate();
  const relay=await relayOn(t,{submit:{checkpoint:async({threadId})=>{asked.open();await held.opened;return {id:"checkpoint-c1",threadId}}}});
  const a=await relay.open(),b=await relay.open();
  const fromA=submitOf({clientMessageId:"c-1",target:relay.project,text:"Message from window A"});
  const {submissionId}=await a.request("trebell/turn/submit",fromA);
  await asked.opened;
  // Window B's counter gave the same id to a message of its own, and to the same words sent somewhere else or with a mention more.
  const others=[
    submitOf({clientMessageId:"c-1",target:relay.project,text:"A different message from window B"}),
    submitOf({clientMessageId:"c-1",target:{general:true},text:"Message from window A"}),
    submitOf({clientMessageId:"c-1",target:relay.project,text:"Message from window A",contextChips:[{type:"mention",path:"src/parser.mjs"}]}),
  ];
  for(const fromB of others){
    const refused=await b.request("trebell/turn/submit",fromB).then(()=>assert.fail("answered with a submission"),error=>error);
    assert.equal(refused.code,-32602,JSON.stringify({target:fromB.target,draft:fromB.draft}));assert.ok(refused.message.length>0);
  }
  // The same message sent again is the submission it started, whatever the composer's picks are by then.
  assert.deepEqual(await a.request("trebell/turn/submit",{...fromA,model:"gpt-6-new",permissionMode:"full"}),{submissionId});
  held.open();
  const end=await submissionEnd(a,submissionId);
  assert.deepEqual({step:end.params.step,state:end.params.state},{step:"turn",state:"done"},"the submission's events still reach window A");
  await turnEnd(a,end.params.turnId);await sleep(100);
  assert.deepEqual(b.frames.filter(frame=>String(frame.method).startsWith("trebell/submission/")),[],"window B gets none of them");
  assert.equal(relay.turnStarts().length,1,"one turn");
  assert.match(JSON.stringify(relay.turnStarts()[0].params.input),/Message from window A/);
  assert.equal(relay.asked.filter(request=>request.method==="thread/start").length,1,"one thread");
});

// WIRE-SUBMIT-03 a, WIRE-SUBMIT-04 c.
test("a cancel while the checkpoint is made ends the submission cancelled with the draft as submitted, and no turn/start reaches the relay; the thread it made stays, with no turn",{timeout:60_000},async t=>{
  const asked=gate(),held=gate();
  const relay=await relayOn(t,{submit:{checkpoint:async({threadId})=>{asked.open();await sleep(2000);await held.opened;return {id:"checkpoint-c40",threadId}}}});
  const next=await relay.open(),params=submitOf({clientMessageId:"c-40",target:relay.project,text:"Rename the parser's offsets",contextChips:[{type:"mention",path:"src/parser.mjs"}]});
  const {submissionId}=await next.request("trebell/turn/submit",params);
  await asked.opened;
  const cancelled=await next.request("trebell/submission/cancel",{submissionId});contractAnswer("trebell/submission/cancel",cancelled);
  assert.deepEqual(cancelled,{cancelled:true});
  const failed=await failure(next,submissionId);
  assert.equal(failed.params.reason,"cancelled");assert.deepEqual(failed.params.draft,params.draft,"the draft as submitted");
  assert.ok(failed.params.threadId,"the thread the submission made");
  held.open();await sleep(300);
  assert.deepEqual(relay.turnStarts(),[],"no turn/start");
  assert.deepEqual(relay.harness.threadStore.get(failed.params.threadId).turns,[],"the thread stays, with no turn");
  assert.ok(!steps(next,submissionId).some(step=>step.startsWith("turn ")),"no turn step");
  const read=await next.request("trebell/submission/read",{submissionId});contractAnswer("trebell/submission/read",read);
  assert.deepEqual({state:read.state,reason:read.reason,threadId:read.threadId,draft:read.draft},{state:"failed",reason:"cancelled",threadId:failed.params.threadId,draft:params.draft});
  // A second press finds it cancelled.
  assert.deepEqual(await next.request("trebell/submission/cancel",{submissionId}),{cancelled:true});
  contractFrames(next);
});

// WIRE-SUBMIT-03: after a cancel nothing more is done (S1-10a review, finding 4). A context that answers the cancel's abort with an
// error did not fail, and the classic keeps nothing of the context of a send that ended before it used it (ui/src/turn-support.js
// prepareTurnContext).
test("a cancel while the repository context is asked for ends the submission cancelled, and the context's answer to the cancel is neither a failed step nor an error the thread keeps",{timeout:60_000},async t=>{
  const asked=gate();
  const relay=await relayOn(t,{submit:{contextPacket:({signal})=>new Promise((_resolve,reject)=>{asked.open();signal?.addEventListener("abort",()=>reject(Object.assign(new Error("This operation was aborted"),{name:"AbortError"})),{once:true})})}});
  const next=await relay.open(),params=submitOf({clientMessageId:"c-45",target:relay.project});
  const {submissionId}=await next.request("trebell/turn/submit",params);
  await asked.opened;
  assert.deepEqual(await next.request("trebell/submission/cancel",{submissionId}),{cancelled:true});
  const failed=await failure(next,submissionId);
  assert.deepEqual({reason:failed.params.reason,draft:failed.params.draft},{reason:"cancelled",draft:params.draft});
  await sleep(300);
  assert.equal(submissionFrames(next,submissionId).at(-1),failed,"the failure is the submission's last event");
  assert.ok(!steps(next,submissionId).includes("context failed"),JSON.stringify(steps(next,submissionId)));
  // The read gives the steps as the window's events left them: the context's, as it stood when the cancel came.
  const read=await next.request("trebell/submission/read",{submissionId});contractAnswer("trebell/submission/read",read);
  assert.deepEqual(read.steps.filter(entry=>entry.step==="context"),[{step:"context",state:"running"}]);
  assert.equal(relay.harness.state.threadMeta(failed.params.threadId).trebellContextError??null,null,"the thread keeps no context error");
  assert.deepEqual(relay.turnStarts(),[]);
  contractFrames(next);
});

// WIRE-SUBMIT-03: a cancel while turn/start is on its way ends the turn where it is.
test("a cancel while turn/start is on its way, before its turn exists, ends the submission cancelled with its draft and leaves no turn",{timeout:60_000},async t=>{
  const asked=gate(),held=gate();
  const relay=await relayOf(t,{options:{nativeModelContextWindow:async()=>{asked.open();await held.opened;return null}}});
  const next=await relay.open(),params=submitOf({clientMessageId:"c-41",target:relay.project});
  const {submissionId}=await next.request("trebell/turn/submit",params);
  await asked.opened;
  assert.equal(relay.turnStarts().length,1,"turn/start is on its way");
  const cancelling=next.request("trebell/submission/cancel",{submissionId});
  await reachedRelay(relay,"trebell/submission/cancel");held.open();
  assert.deepEqual(await cancelling,{cancelled:true});
  const failed=await failure(next,submissionId);
  assert.equal(failed.params.reason,"cancelled");assert.deepEqual(failed.params.draft,params.draft);
  assert.deepEqual(relay.threadStore.get(failed.params.threadId).turns,[],"no turn");
});

// WIRE-SUBMIT-03 c: a cancel that comes while turn/start is on its way and finds the turn named stops it as it begins.
test("a cancel while turn/start is on its way, once its turn exists, stops that turn as it begins: the answer is interrupted with the turn's id, the turn ends cancelled and its message never reaches the model",{timeout:60_000},async t=>{
  const asked=gate(),held=gate(),calls=[];
  // The repository's knowledge is read after the turn exists and before its message goes to the model: held there, turn/start is still
  // on its way with its turn made.
  const relay=await relayOf(t,{
    provider:async request=>{calls.push(request.model);return {id:"submit-reply",provider:request.provider,model:request.model,text:REPLY,toolCalls:[],finishReason:"stop",usage:{}}},
    options:{repositoryKnowledge:{context:async()=>{asked.open();await held.opened;return null}}},
  });
  const next=await relay.open(),params=submitOf({clientMessageId:"c-44",target:relay.project});
  const {submissionId}=await next.request("trebell/turn/submit",params);
  const started=await next.waitFor(frame=>frame.method==="turn/started");await asked.opened;
  const turnId=started.params.turn.id;
  const cancelling=next.request("trebell/submission/cancel",{submissionId});
  await reachedRelay(relay,"trebell/submission/cancel");held.open();
  const answer=await cancelling;contractAnswer("trebell/submission/cancel",answer);
  assert.deepEqual(answer,{cancelled:true,interrupted:true,turnId});
  assert.equal((await turnEnd(next,turnId)).params.turn.status,"cancelled","the turn ends stopped");
  // The submission ends with its turn, which exists: no failure comes for it.
  const end=await submissionEnd(next,submissionId);
  assert.deepEqual({step:end.params.step,state:end.params.state,turnId:end.params.turnId},{step:"turn",state:"done",turnId});
  assert.deepEqual(submissionFrames(next,submissionId).filter(frame=>frame.method==="trebell/submission/failed"),[]);
  await sleep(200);
  assert.deepEqual(calls,[],"the message never reached the model");
  assert.equal(relay.turnStarts().length,1);
  assert.deepEqual(relay.asked.filter(request=>request.method==="turn/interrupt"),[],"the server stopped the turn itself, with no turn/interrupt");
  contractFrames(next);
});

// WIRE-SUBMIT-03 b.
test("a cancel once the turn exists is too late: it answers cancelled false with the turn's id, and the turn goes on",{timeout:60_000},async t=>{
  const relay=await relayOn(t),next=await relay.open();
  const reached=gate(),held=gate();relay.script.push(heldCall(reached,held));
  const {submissionId}=await next.request("trebell/turn/submit",submitOf({clientMessageId:"c-42",target:{general:true}}));
  const end=await submissionEnd(next,submissionId);await reached.opened;
  assert.deepEqual(await next.request("trebell/submission/cancel",{submissionId}),{cancelled:false,turnId:end.params.turnId});
  assert.deepEqual(steps(next,submissionId),["thread running","thread done","turn running","turn done"],"a General chat has no checkpoint or context step");
  held.open();
  assert.equal((await turnEnd(next,end.params.turnId)).params.turn.status,"completed");
});

// WIRE-SUBMIT-01 c and d, WIRE-SUBMIT-04 b.
test("a submission that starts no turn ends with its failure and the draft as submitted: a harness M1 does not take, a model the harness does not list, a thread whose turn runs and no follow-up named",{timeout:60_000},async t=>{
  const relay=await relayOn(t),next=await relay.open();
  const refused=async(params,code)=>{
    const {submissionId}=await next.request("trebell/turn/submit",params),failed=await failure(next,submissionId);
    assert.deepEqual({reason:failed.params.reason,code:failed.params.error.code},{reason:"refused",code},JSON.stringify(failed.params));
    assert.deepEqual(failed.params.draft,params.draft);assert.ok(failed.params.error.message.length>0);
    return failed;
  };
  assert.equal((await refused(submitOf({clientMessageId:"c-60",target:relay.project,harness:"codex"}),"harness-not-supported")).params.threadId,null);
  await refused(submitOf({clientMessageId:"c-61",target:relay.project,model:"gpt-9-nova"}),"model-not-offered");
  assert.deepEqual(relay.asked.filter(request=>request.method==="thread/start"),[],"no thread started");
  // A thread whose turn runs takes a message only as a follow-up.
  const reached=gate(),held=gate();relay.script.push(heldCall(reached,held));
  const {submissionId}=await next.request("trebell/turn/submit",submitOf({clientMessageId:"c-62",target:relay.project}));
  const end=await submissionEnd(next,submissionId);await reached.opened;
  const running=await refused(submitOf({clientMessageId:"c-63",target:{threadId:end.params.threadId},text:"And the docs"}),"turn-running");
  assert.equal(running.params.threadId,end.params.threadId,"the draft goes back to its thread's composer");
  held.open();await turnEnd(next,end.params.turnId);
  assert.equal(relay.turnStarts().length,1);
  contractFrames(next);
});

// WIRE-SUBMIT-01: a submit to a running thread with no followUp is refused (S1-10a review, finding 3). A turn/start a classic window
// sent that is still on its way (its harness starting, what it reads first) is the thread's turn under way, as one the submit sends is.
test("a thread whose turn/start from a classic window is still on its way takes a submit only as a follow-up: one with none is refused with turn-running, a steer with steer-refused, and a queued one starts once the classic window's turn completes",{timeout:60_000},async t=>{
  const asked=gate(),held=gate();let reads=0;
  // The model's context window is read before the turn exists: the classic window's send is held there.
  const relay=await relayOf(t,{options:{nativeModelContextWindow:async()=>{if(++reads===1){asked.open();await held.opened}return null}}});
  const classic=await relay.open(null),next=await relay.open();
  const settings={model:"gpt-5.6",modelProvider:"agentrouter",permissionProfile:"auto"};
  const {thread}=await classic.request("thread/start",{...settings,cwd:relay.project.project.path,projectless:false,dynamicTools:[]});
  const starting=classic.request("turn/start",{...settings,threadId:thread.id,input:[{type:"text",text:"The classic window's message"}]});
  await asked.opened;
  const refused=async(params,code)=>{
    const failed=await failure(next,(await next.request("trebell/turn/submit",params)).submissionId);
    assert.deepEqual({reason:failed.params.reason,code:failed.params.error.code,threadId:failed.params.threadId},{reason:"refused",code,threadId:thread.id});
    assert.deepEqual(failed.params.draft,params.draft);
  };
  await refused(submitOf({clientMessageId:"c-67",target:{threadId:thread.id},text:"The new UI's message"}),"turn-running");
  await refused(submitOf({clientMessageId:"c-68",target:{threadId:thread.id},text:"Use the line numbers too",followUp:"steer"}),"steer-refused");
  const queued=await submissionEnd(next,(await next.request("trebell/turn/submit",submitOf({clientMessageId:"c-69",target:{threadId:thread.id},text:"Then run the tests",followUp:"queue"}))).submissionId);
  assert.deepEqual({step:queued.params.step,state:queued.params.state},{step:"queue",state:"done"});
  held.open();
  const {turn}=await starting;
  assert.equal((await turnEnd(classic,turn.id)).params.turn.status,"completed","the classic window's turn runs");
  const followed=await next.waitFor(frame=>frame.method==="turn/started"&&frame.params.turn.id!==turn.id);
  await turnEnd(next,followed.params.turn.id);await sleep(200);
  assert.equal(relay.turnStarts().length,2,"the classic window's turn and the queued follow-up's");
  assert.deepEqual(relay.threadStore.get(thread.id).turns.map(item=>item.status),["completed","completed"]);
});

// The catalog the GUI server keeps for the submit (src/gui-server.mjs submitModels) may predate a model the composer offers.
test("a model a kept catalog does not list is looked for in a fresh one before the submit refuses it, and its catalog row names the turn's model",{timeout:60_000},async t=>{
  const reads=[],row={id:"gpt-6-new",name:"GPT-6 New",provider:"agentrouter",agent:"Trebell Native"};
  const relay=await relayOn(t,{submit:{models:async({fresh=false}={})=>{reads.push(fresh);return fresh?{models:["gpt-5.6","gpt-6-new"],metadata:{provider:"agentrouter",models:[row]}}:{models:["gpt-5.6"],metadata:{provider:"agentrouter",models:[]}}}}});
  const next=await relay.open();
  const end=await submissionEnd(next,(await next.request("trebell/turn/submit",submitOf({clientMessageId:"c-65",target:{general:true},model:"gpt-6-new"}))).submissionId);
  assert.equal(end.params.step,"turn");assert.deepEqual(reads,[false,true]);
  assert.equal(relay.turnStarts()[0].params.modelLabel,"GPT-6 New");
  await turnEnd(next,end.params.turnId);
  // A model neither lists is refused, after the fresh read.
  const failed=await failure(next,(await next.request("trebell/turn/submit",submitOf({clientMessageId:"c-66",target:{general:true},model:"gpt-9-nova"}))).submissionId);
  assert.equal(failed.params.error.code,"model-not-offered");assert.deepEqual(reads,[false,true,false,true]);
});

// WIRE-SUBMIT-04 b.
test("a thread/start that fails ends the submission with its error, no thread and the draft as submitted",{timeout:60_000},async t=>{
  const relay=await relayOf(t,{provider:null}),next=await relay.open(),params=submitOf({clientMessageId:"c-64",target:relay.project});
  const {submissionId}=await next.request("trebell/turn/submit",params),failed=await failure(next,submissionId);
  assert.deepEqual({reason:failed.params.reason,threadId:failed.params.threadId},{reason:"error",threadId:null});
  assert.deepEqual(failed.params.draft,params.draft);
  assert.doesNotMatch(failed.params.error.message,/\n|\bat \S+:\d+/,"no stack in the message");
  assert.deepEqual(steps(next,submissionId),["thread running","thread failed"]);
});

// WIRE-SUBMIT-01 (params that cannot be read), WIRE-SUBMIT-05 c, WIRE-HELLO-01.
test("params that cannot be read are refused at once and nothing starts; an unknown submission is no-submission; a window whose hello did not switch submit on has no such method",{timeout:60_000},async t=>{
  const relay=await relayOn(t),next=await relay.open(),classic=await relay.open(null),timeline=await relay.open({...nextHello(),accepts:["timeline"]});
  const refusal=promise=>promise.then(()=>assert.fail("answered"),error=>({code:error.code,data:error.data}));
  assert.equal((await refusal(next.request("trebell/turn/submit",{clientMessageId:"c-70",target:{general:true}}))).code,-32602);
  assert.equal((await refusal(next.request("trebell/turn/submit",submitOf({clientMessageId:"c-71",target:{general:true},text:"  "})))).code,-32602,"an empty draft");
  for(const method of ["trebell/submission/read","trebell/submission/cancel"])assert.deepEqual(await refusal(next.request(method,{submissionId:"sub-0d42"})),{code:-32602,data:{reason:"no-submission"}},method);
  // The read's error is the contract's, in plain words.
  const missing=await next.request("trebell/submission/read",{submissionId:"sub-0d42"}).then(()=>assert.fail("answered"),error=>error);
  assert.equal(missing.message,"This server has no submission sub-0d42.");
  assert.deepEqual(frameIssues({id:1,error:{code:missing.code,message:missing.message,data:missing.data}},{from:"server",method:"trebell/submission/read"}),[]);
  for(const window of [classic,timeline])for(const method of ["trebell/turn/submit","trebell/submission/read","trebell/submission/cancel"])
    assert.equal((await refusal(window.request(method,method==="trebell/turn/submit"?submitOf({clientMessageId:"c-72",target:{general:true}}):{submissionId:"sub-1"}))).code,-32601,method);
  await sleep(100);
  assert.deepEqual(relay.asked.filter(request=>request.method==="thread/start"||request.method==="turn/start"),[]);
  assert.deepEqual(next.frames.filter(frame=>String(frame.method).startsWith("trebell/submission/")),[]);
});

test("WIRE-COEXIST-03: a classic queue start is claimed before model lookup and keeps follow-ups added meanwhile",async t=>{
  const first=gate(),release=gate(),claimed=gate(),ready=gate();let starts=0;
  const relay=await relayOf(t,{options:{nativeModelContextWindow:async()=>{
    if(++starts===1){first.open();await release.opened}
    else if(starts===2){claimed.open();await ready.opened}
    return null;
  }}});
  const classic=await relay.open(null),next=await relay.open();
  const {thread}=await classic.request("thread/start",{cwd:relay.project.project.path,model:"gpt-5.6",modelProvider:"agentrouter",permissionProfile:"supervised"});
  const threadId=thread.id,input=text=>[{type:"text",text,textElements:[]}];
  const starting=classic.request("turn/start",{threadId,input:input("First")});
  try{
    await first.opened;
    const {queuedSubmission}=await classic.request("thread/queue/add",{threadId,clientUserMessageId:"trebell-queue-classic",input:input("Once")});
    release.open();await starting;await claimed.opened;
    const target={threadId,queuedSubmissionId:queuedSubmission.id};
    const feed=await next.request("trebell/threads/list",{limit:100});
    assert.equal(feed.threads.find(record=>record.id===threadId).run,"starting");
    assert.equal((await next.request("thread/queue/list",{threadId})).data[0].starting,true);
    assert.deepEqual((await classic.request("thread/queue/list",{threadId})).data,[queuedSubmission]);
    await assert.rejects(next.request("thread/queue/start",target),/active or pending turn/);
    await assert.rejects(classic.request("turn/start",{threadId,input:input("Competing start")}),/active or pending turn/);
    await assert.rejects(next.request("thread/queue/delete",target),/already starting/);
    await assert.rejects(classic.request("thread/queue/update",{...target,input:input("Too late")}),/already starting/);
    await classic.request("thread/queue/add",{threadId,input:input("After")});
    ready.open();
    const sent=await next.waitFor(frame=>frame.method==="turn/started"&&userMessage(frame.params.turn)?.content[0].text==="After");
    await turnEnd(next,sent.params.turn.id);
    const turns=relay.threadStore.get(threadId).turns;
    assert.deepEqual(turns.map(turn=>userMessage(turn).content[0].text),["First","Once","After"]);
    const message=await next.waitFor(frame=>frame.method==="item/completed"&&frame.params.turnId===turns[1].id&&frame.params.item.type==="userMessage");
    assert.equal(message.params.item.clientId,userMessage(turns[1]).clientId,"the classic message uses its stored identity in the new window too");
    assert.equal(starts,3);
  }finally{release.open();ready.open()}
});

test("CONV-STOP-01: a stale interrupt cannot cancel the queued successor or mark it stopping",async t=>{
  const relay=await relayOn(t),next=await relay.open();
  const reached=gate(),held=gate(),later=gate(),finish=gate();
  relay.script.push(heldCall(reached,held),heldCall(later,finish));
  const first=await submissionEnd(next,(await next.request("trebell/turn/submit",submitOf({clientMessageId:"original",target:relay.project}))).submissionId);
  await reached.opened;
  const {threadId,turnId}=first.params;
  await submissionEnd(next,(await next.request("trebell/turn/submit",submitOf({clientMessageId:"next",target:{threadId},followUp:"queue"}))).submissionId);
  held.open();await later.opened;
  try{
    const second=relay.harness.threadStore.get(threadId).turns[1];
    assert.notEqual(second.id,turnId);
    const result=await next.request("turn/interrupt",{threadId,turnId});
    assert.equal(relay.harness.threadStore.get(threadId).turns[1].status,"inProgress");
    assert.equal(result.ok,false);
    assert.ok(!next.frames.some(frame=>frame.method==="trebell/turn/phase"&&frame.params.turnId===second.id&&frame.params.phase.kind==="stopping"));
    finish.open();assert.equal((await turnEnd(next,second.id)).params.turn.status,"completed");
  }finally{finish.open()}
});

test("COMPOSER-QUEUE-01: a stale window cannot overwrite, start or delete a changed input before the notice arrives",async t=>{
  const relay=await relayOn(t),classic=await relay.open(null),next=await relay.open();
  const threadId=relay.harness.seedThread("Edits").id;
  const input=[{type:"text",text:"Before"}],changed=[{type:"text",text:"After"},{type:"mention",path:"latest.txt"}];
  const {queuedSubmission}=await classic.request("thread/queue/add",{threadId,input});
  const target={threadId,queuedSubmissionId:queuedSubmission.id};
  await classic.request("thread/queue/update",{...target,input:changed});
  for(const method of ["thread/queue/update","thread/queue/delete","thread/queue/start"]){
    await assert.rejects(next.request(method,{...target,input,expectedInput:input}),/changed/);
  }
  assert.deepEqual((await next.request("thread/queue/list",{threadId})).data[0].input,changed);
});

test("COMPOSER-QUEUE-01: only the deleting window may restore an unsteered submit, once, with the stored identity",async t=>{
  const relay=await relayOn(t),next=await relay.open(),other=await relay.open(),classic=await relay.open(null);
  const reached=gate(),held=gate();relay.script.push(heldCall(reached,held));
  const first=await submissionEnd(next,(await next.request("trebell/turn/submit",submitOf({clientMessageId:"opening",target:relay.project}))).submissionId);
  await reached.opened;
  const {threadId,turnId}=first.params;
  await submissionEnd(next,(await next.request("trebell/turn/submit",submitOf({clientMessageId:"follow",target:{threadId},text:"Keep me",followUp:"queue"}))).submissionId);
  const [row]=(await next.request("thread/queue/list",{threadId})).data;
  const transfer={threadId,fromQueuedSubmissionId:row.id,input:row.input,clientUserMessageId:row.clientUserMessageId};
  await next.request("thread/queue/delete",{threadId,queuedSubmissionId:row.id,forSteer:true});
  await classic.request("turn/interrupt",{threadId,turnId});await turnEnd(next,turnId);
  await assert.rejects(next.request("turn/steer",{...transfer,expectedTurnId:turnId}),/no active turn/);
  await assert.rejects(other.request("thread/queue/add",transfer),/no longer available/);
  await assert.rejects(next.request("thread/queue/add",{...transfer,threadId:relay.harness.seedThread("Other").id}),/no longer available/);
  const {queuedSubmission}=await next.request("thread/queue/add",{...transfer,clientMessageId:"wrong"});
  assert.equal(queuedSubmission.clientMessageId,"follow");
  assert.equal(queuedSubmission.clientUserMessageId,row.clientUserMessageId);
  await assert.rejects(next.request("thread/queue/add",transfer),/no longer available/);
  const {turn}=await next.request("thread/queue/start",{threadId,queuedSubmissionId:queuedSubmission.id});
  const told=await next.waitFor(frame=>frame.method==="item/completed"&&frame.params.turnId===turn.id&&frame.params.item.type==="userMessage");
  await turnEnd(next,turn.id);
  assert.deepEqual([userMessage(turn).clientId,told.params.item.clientId,userMessage(relay.harness.threadStore.get(threadId).turns[1]).clientId],["follow","follow","follow"]);
});

// WIRE-SUBMIT-01 e and h, WIRE-SUBMIT-02's queue step, COMPOSER-QUEUE-01 a; S1-10a review, finding 5.
test("a follow-up with followUp queue waits in Native's queue under its client id, and starts as a turn of its own, once, when the running turn completes, with no checkpoint, context or submission events of its own, a classic window told its message under the classic queue's own id",{timeout:60_000},async t=>{
  // The checkpoints made and the contexts asked for, each answered as the classic page's routes answer them.
  const checkpoints=[],contexts=[];
  const relay=await relayOn(t,{submit:{
    checkpoint:async({threadId})=>{checkpoints.push(threadId);return {id:"checkpoint-"+checkpoints.length,threadId}},
    contextPacket:async({userTask})=>{contexts.push(userTask);return {id:"context-"+contexts.length,skipped:true,budget:{reserveTokens:1024}}},
  }}),next=await relay.open(),classic=await relay.open(null);
  const reached=gate(),held=gate();relay.script.push(heldCall(reached,held));
  const {submissionId}=await next.request("trebell/turn/submit",submitOf({clientMessageId:"c-50",target:relay.project}));
  const first=await submissionEnd(next,submissionId);await reached.opened;
  const threadId=first.params.threadId,params=submitOf({clientMessageId:"c-51",target:{threadId},text:"Then run the parser's tests",followUp:"queue"});
  const queued=await next.request("trebell/turn/submit",params),end=await submissionEnd(next,queued.submissionId);
  assert.deepEqual(steps(next,queued.submissionId),["queue running","queue done"]);
  const queuedId=end.params.detail?.queuedSubmissionId;assert.ok(queuedId,"the queue step names the queued follow-up");
  await next.waitFor(frame=>frame.method==="thread/queue/changed"&&frame.params.threadId===threadId);
  const listed=(await next.request("thread/queue/list",{threadId})).data;
  // The entry keeps the window's id for the message, which its turn's message stores, and an id of the kind the classic's own queue
  // makes, under which a classic window is told the message when the server starts the follow-up: the classic shows a message the
  // server started only under such an id, as it shows a follow-up queued in a classic window.
  assert.deepEqual(listed.map(item=>({id:item.id,clientMessageId:item.clientMessageId})),[{id:queuedId,clientMessageId:"c-51"}]);
  const classicId=listed[0].clientUserMessageId;assert.match(classicId,/^trebell-queue-[0-9a-f-]{36}$/);
  assert.equal(relay.turnStarts().length,1,"nothing starts while the turn runs");
  held.open();
  const followed=await next.waitFor(frame=>frame.method==="turn/started"&&frame.params.turn.id!==first.params.turnId);
  assert.equal(userMessage(followed.params.turn).clientId,"c-51","its turn's message keeps the client id");
  // The message as each window is told it: a classic window under the classic queue's id, a window that said hello as it is stored.
  const told=async window=>(await window.waitFor(frame=>frame.method==="item/completed"&&frame.params.turnId===followed.params.turn.id&&frame.params.item?.type==="userMessage")).params.item.clientId;
  assert.equal(await told(classic),classicId);assert.equal(await told(next),"c-51");
  await turnEnd(next,followed.params.turn.id);await sleep(200);
  assert.equal(relay.turnStarts().length,2,"it started once");
  assert.deepEqual((await next.request("thread/queue/list",{threadId})).data,[],"and left the queue");
  const read=await next.request("thread/read",{threadId});
  assert.deepEqual(read.thread.turns.map(turn=>userMessage(turn).clientId),["c-50","c-51"]);
  // The follow-up's turn starts as a follow-up queued in the classic does (WIRE-SUBMIT-01 h): no checkpoint, no context packet, and no
  // submission events, only the first send's and the queue step's.
  assert.deepEqual(checkpoints,[threadId],"one checkpoint, the first send's");
  assert.deepEqual(contexts,["Summarize what this folder holds."],"one context, the first send's");
  assert.deepEqual([...new Set(next.frames.filter(frame=>String(frame.method).startsWith("trebell/submission/")).map(frame=>frame.params.submissionId))],[submissionId,queued.submissionId]);
  contractFrames(next);
});

// WIRE-SUBMIT-01 g, its second case: a turn that fails holds the queue as a Stop does.
test("a follow-up queued behind a turn that fails stays in the queue and starts nothing, and starts once when the window sends it with thread/queue/start",{timeout:60_000},async t=>{
  const relay=await relayOn(t),next=await relay.open();
  const reached=gate(),held=gate();
  relay.script.push(()=>new Promise((_resolve,reject)=>{reached.open();held.opened.then(()=>reject(Object.assign(new Error("The provider refused the request."),{retryable:false})))}));
  const first=await submissionEnd(next,(await next.request("trebell/turn/submit",submitOf({clientMessageId:"c-90",target:relay.project}))).submissionId);await reached.opened;
  const threadId=first.params.threadId;
  const end=await submissionEnd(next,(await next.request("trebell/turn/submit",submitOf({clientMessageId:"c-91",target:{threadId},text:"Then run the parser's tests",followUp:"queue"}))).submissionId);
  const queuedId=end.params.detail.queuedSubmissionId;
  held.open();
  assert.equal((await turnEnd(next,first.params.turnId)).params.turn.status,"failed");
  await sleep(300);
  assert.equal(relay.turnStarts().length,1,"no turn starts by itself after a turn that failed");
  assert.deepEqual((await next.request("thread/queue/list",{threadId})).data.map(item=>item.id),[queuedId],"the follow-up stays in the queue");
  await next.request("thread/queue/start",{threadId,queuedSubmissionId:queuedId});
  const followed=await next.waitFor(frame=>frame.method==="turn/started"&&frame.params.turn.id!==first.params.turnId);
  assert.equal(userMessage(followed.params.turn).clientId,"c-91");
  assert.equal((await turnEnd(next,followed.params.turn.id)).params.turn.status,"completed");await sleep(200);
  assert.equal(relay.turnStarts().length,2,"it started once");
  assert.deepEqual((await next.request("thread/queue/list",{threadId})).data,[]);
});

// WIRE-SUBMIT-01 g.
test("COMPOSER-QUEUE-01 i: a queued follow-up whose image is gone when its turn comes stays first with why it did not start, for every window of the new UI and none of the classic's, and an edit takes that off and lets it go",{timeout:60_000},async t=>{
  const relay=await relayOn(t),next=await relay.open(),classic=await relay.open(null);
  const reached=gate(),held=gate();
  relay.script.push(heldCall(reached,held));
  const first=await submissionEnd(next,(await next.request("trebell/turn/submit",submitOf({clientMessageId:"c-95",target:relay.project}))).submissionId);await reached.opened;
  const threadId=first.params.threadId,path=join(relay.harness.repo,"shot.png");
  await writeFile(path,Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==","base64"));
  for(const [clientMessageId,text,attachments] of [["c-96","What does this show?",[{path,name:"shot.png",size:70,mime:"image/png"}]],["c-97","Then the docs",[]]]){
    await submissionEnd(next,(await next.request("trebell/turn/submit",submitOf({clientMessageId,target:{threadId},text,attachments,followUp:"queue"}))).submissionId);
  }
  const queued=async(window=next)=>(await window.request("thread/queue/list",{threadId})).data;
  const texts=rows=>rows.map(row=>row.input[0].text);
  assert.deepEqual((await queued()).map(row=>row.notStarted),[undefined,undefined]);
  await rm(path);held.open();await turnEnd(next,first.params.turnId);
  await until(()=>relay.harness.threadStore&&relay.asked.filter(request=>request.method==="turn/start").length===2,"the queue's start");
  let rows=await queued();
  for(let look=0;look<200&&!rows[0].notStarted;look++){await sleep(10);rows=await queued()}
  assert.deepEqual(texts(rows),["What does this show?","Then the docs"],"both keep their places");
  assert.match(rows[0].notStarted,/The attached image "shot\.png" is no longer on this computer/);assert.equal(rows[1].notStarted,undefined);
  assert.equal(rows[0].starting,undefined);
  assert.equal(relay.harness.threadStore.get(threadId).turns.length,1,"no turn stands for it, and the one behind it does not go first");
  const later=await relay.open();assert.deepEqual(await queued(later),rows,"a window opened later reads the same");
  assert.deepEqual((await queued(classic)).map(row=>"notStarted" in row),[false,false],"a classic window reads its rows as before");
  // Edited without the picture, it may start again: nothing says it did not.
  await next.request("thread/queue/update",{threadId,queuedSubmissionId:rows[0].id,input:[{type:"text",text:"Never mind the picture",textElements:[]}]});
  assert.deepEqual((await queued()).map(row=>row.notStarted),[undefined,undefined]);
  await next.request("thread/queue/start",{threadId,queuedSubmissionId:rows[0].id});
  await until(()=>relay.harness.threadStore.get(threadId).turns.filter(turn=>turn.status==="completed").length===3,"both messages' turns");
  assert.deepEqual(relay.harness.threadStore.get(threadId).turns.slice(1).map(turn=>userMessage(turn).content[0].text),["Never mind the picture","Then the docs"]);
  assert.deepEqual(await queued(),[]);
});
test("a follow-up queued behind a turn the person stops stays in the queue and starts nothing, and starts once when the window sends it with thread/queue/start",{timeout:60_000},async t=>{
  const relay=await relayOn(t),next=await relay.open();
  const reached=gate(),held=gate();relay.script.push(heldCall(reached,held));
  const first=await submissionEnd(next,(await next.request("trebell/turn/submit",submitOf({clientMessageId:"c-53",target:relay.project}))).submissionId);await reached.opened;
  const threadId=first.params.threadId;
  const end=await submissionEnd(next,(await next.request("trebell/turn/submit",submitOf({clientMessageId:"c-54",target:{threadId},followUp:"queue"}))).submissionId);
  await next.request("turn/interrupt",{threadId,turnId:first.params.turnId});
  assert.equal((await turnEnd(next,first.params.turnId)).params.turn.status,"cancelled");
  await sleep(300);
  assert.equal(relay.turnStarts().length,1,"no turn starts by itself after a Stop");
  await next.request("thread/queue/start",{threadId,queuedSubmissionId:end.params.detail.queuedSubmissionId});
  const followed=await next.waitFor(frame=>frame.method==="turn/started"&&frame.params.turn.id!==first.params.turnId);
  assert.equal(userMessage(followed.params.turn).clientId,"c-54");
  await turnEnd(next,followed.params.turn.id);await sleep(200);
  assert.equal(relay.turnStarts().length,2,"it started once");
});

// WIRE-SUBMIT-01 f, WIRE-SUBMIT-02's steer step, COMPOSER-FOLLOW-01 b and c.
test("a follow-up with followUp steer goes into the running turn as the person's message under its client id, and one whose turn has just completed starts the next turn",{timeout:60_000},async t=>{
  const relay=await relayOn(t),next=await relay.open();
  const reached=gate(),held=gate();relay.script.push(heldCall(reached,held));
  const first=await submissionEnd(next,(await next.request("trebell/turn/submit",submitOf({clientMessageId:"c-55",target:relay.project}))).submissionId);await reached.opened;
  const threadId=first.params.threadId,turnId=first.params.turnId;
  const steered=await next.request("trebell/turn/submit",submitOf({clientMessageId:"c-56",target:{threadId},text:"Use the line numbers too",followUp:"steer"}));
  const end=await submissionEnd(next,steered.submissionId);
  assert.deepEqual(steps(next,steered.submissionId),["steer running","steer done"]);assert.equal(end.params.turnId,turnId,"the running turn");
  const message=await next.waitFor(frame=>frame.method==="item/completed"&&frame.params.item?.type==="userMessage"&&frame.params.item.clientId==="c-56");
  assert.equal(message.params.turnId,turnId);
  held.open();await turnEnd(next,turnId);
  const kept=(await next.request("thread/read",{threadId})).thread.turns.find(turn=>turn.id===turnId).items.filter(item=>item.type==="userMessage");
  assert.deepEqual(kept.map(item=>item.clientId),["c-55","c-56"],"the steered message is kept in the turn under its client id");
  const late=submitOf({clientMessageId:"c-57",target:{threadId},text:"And the column",followUp:"steer"});
  const went=await submissionEnd(next,(await next.request("trebell/turn/submit",late)).submissionId);
  assert.equal(went.params.step,"turn");assert.notEqual(went.params.turnId,turnId);await turnEnd(next,went.params.turnId);
  assert.deepEqual((await next.request("thread/read",{threadId})).thread.turns.at(-1).items.filter(item=>item.type==="userMessage").map(item=>item.clientId),["c-57"]);
  assert.equal(relay.turnStarts().length,2);
  contractFrames(next);
});

// COMPOSER-FOLLOW-01: a steer goes into the running turn at once (S1-10a review, finding 1). Neither follow-up takes the submit's
// model: a steer goes into the turn as it runs, and a queued follow-up starts with the thread's settings, so neither waits for the
// harness's model list nor needs it, as the classic window's steer and queue look for none.
test("a steer and a queued follow-up go in without the model list: one that fails and one that never answers hold back neither, and neither is read for them",{timeout:60_000},async t=>{
  const unanswered=gate();let list="answers",reads=0;
  const relay=await relayOn(t,{submit:{models:async()=>{reads++;if(list==="fails")throw new Error("The provider's model list could not be reached.");if(list==="hangs")await unanswered.opened;return RELAY_CATALOG}}});
  t.after(()=>unanswered.open());
  const next=await relay.open();
  // A steer cuts off the model call it comes in and the turn calls the model again with it (NativeAgentSession.steer): each of those
  // calls is held too, so the turn runs through both steers until the Stop at the end.
  const reached=gate(),held=gate();relay.script.push(heldCall(reached,held),heldCall(gate(),held),heldCall(gate(),held));
  const first=await submissionEnd(next,(await next.request("trebell/turn/submit",submitOf({clientMessageId:"c-100",target:relay.project}))).submissionId);await reached.opened;
  const threadId=first.params.threadId,turnId=first.params.turnId,before=reads;
  for(const [index,state] of ["fails","hangs"].entries()){
    list=state;
    const steered=await submissionEnd(next,(await next.request("trebell/turn/submit",submitOf({clientMessageId:`c-10${2*index+1}`,target:{threadId},text:"Use the line numbers too",followUp:"steer"}))).submissionId);
    assert.deepEqual({method:steered.method,step:steered.params.step,turnId:steered.params.turnId},{method:"trebell/submission/phase",step:"steer",turnId},"a steer while the model list "+state);
    const queued=await submissionEnd(next,(await next.request("trebell/turn/submit",submitOf({clientMessageId:`c-10${2*index+2}`,target:{threadId},text:"Then run the tests",followUp:"queue"}))).submissionId);
    assert.deepEqual({method:queued.method,step:queued.params.step},{method:"trebell/submission/phase",step:"queue"},"a queued follow-up while the model list "+state);
  }
  assert.equal(reads,before,"no follow-up reads the model list");
  // A Stop leaves the queue waiting, so nothing more starts before the relay closes.
  await next.request("turn/interrupt",{threadId,turnId});await turnEnd(next,turnId);
});

// WIRE-SUBMIT-01: followUp matters only while the thread's turn runs.
test("a follow-up with followUp queue whose turn has ended starts a turn at once, as a send to an idle thread does",{timeout:60_000},async t=>{
  const relay=await relayOn(t),next=await relay.open();
  const first=await submissionEnd(next,(await next.request("trebell/turn/submit",submitOf({clientMessageId:"c-58",target:relay.project}))).submissionId);
  await turnEnd(next,first.params.turnId);
  const {submissionId}=await next.request("trebell/turn/submit",submitOf({clientMessageId:"c-59",target:{threadId:first.params.threadId},followUp:"queue"}));
  const end=await submissionEnd(next,submissionId);
  assert.deepEqual({step:end.params.step,threadId:end.params.threadId},{step:"turn",threadId:first.params.threadId});
  assert.ok(!steps(next,submissionId).some(step=>step.startsWith("queue ")),"no queue step");
  await turnEnd(next,end.params.turnId);
  assert.equal(relay.turnStarts().length,2);
});

// Keep the first model call open while submissions expire. Steering interrupts the call and starts the next one.
async function runningSubmit(t){
  const reached=gate(),held=gate(),calls=[];
  const relay=await relayOf(t,{options:{submissionKeepMs:5},provider:async request=>{
    calls.push({signal:request.signal,messages:JSON.stringify(request.messages)});
    if(calls.length===1){
      request[NATIVE_REPLY_STREAM]({type:"text",delta:"Checking the inputs"});
      request[NATIVE_REPLY_STREAM]({type:"reasoning",delta:"Checking the types"});
      return heldCall(reached,held)(request);
    }
    return {id:"answer",provider:request.provider,model:request.model,text:REPLY,toolCalls:[],finishReason:"stop",usage:{}};
  }}),window=await relay.open();
  const send=async params=>submissionEnd(window,(await window.request("trebell/turn/submit",params)).submissionId);
  const {params:{threadId,turnId}}=await send(submitOf({target:relay.project,clientMessageId:"first-live"}));await reached.opened;
  return {relay,window,threadId,turnId,send,held,calls};
}

test("a failed steering receipt leaves the live call untouched and a later retry steers just once",{timeout:20_000},async t=>{
  const {relay,window,threadId,turnId,send,held,calls}=await runningSubmit(t),db=new DatabaseSync(relay.threadStore.path);
  const params=submitOf({clientMessageId:"steering",target:{threadId},text:"Include the aligned offsets",followUp:"steer"});
  try{
    db.exec("CREATE TRIGGER refuse_steer BEFORE INSERT ON agent_submit_receipts BEGIN SELECT RAISE(ABORT,'Write failed'); END");
    const failed=await send(params);assert.equal(failed.params.error?.code,"not-steered");
    assert.equal(calls[0].signal.aborted,false);assert.equal(calls.length,1);
    assert.equal(window.frames.some(frame=>frame.params?.item?.superseded?.reason==="steer"),false);
    assert.equal(relay.threadStore.get(threadId).turns[0].items.some(item=>item.clientId===params.clientMessageId),false);
    db.exec("DROP TRIGGER refuse_steer");await sleep(25);
    const retry=await send(params);assert.deepEqual([retry.params.step,retry.params.turnId],["steer",turnId]);
    await turnEnd(window,turnId);assert.equal(calls[0].signal.aborted,true);
    assert.equal(calls.filter(call=>call.messages.includes(params.draft.text)).length,1);
    const items=relay.threadStore.get(threadId).turns[0].items;
    assert.deepEqual(items.filter(item=>item.type==="userMessage").map(item=>item.clientId),["first-live","steering"]);
    assert.deepEqual(items.filter(item=>["textSegment","reasoning","userMessage"].includes(item.type)).map(item=>item.type).slice(0,4),["userMessage","textSegment","reasoning","userMessage"]);
  }finally{db.close();held.open()}
});

for(const forSteer of [true,false])test(`an expired submit cannot revive a queued message ${forSteer?"held for Send now":"removed by the person"}`,{timeout:20_000},async t=>{
  const {relay,window,threadId,turnId,send,held,calls}=await runningSubmit(t),other=await relay.open();
  const params=submitOf({clientMessageId:"queued-once",target:{threadId},text:"Include the aligned offsets",followUp:"queue"});
  try{
    const queued=await send(params),{queuedSubmissionId}=queued.params.detail;
    await window.request("thread/queue/delete",{threadId,queuedSubmissionId,forSteer});
    if(!forSteer){held.open();await turnEnd(window,turnId)}
    await sleep(25);await assert.rejects(window.request("trebell/submission/read",{submissionId:queued.params.submissionId}),error=>error.data?.reason==="no-submission");
    await assert.rejects(other.request("trebell/turn/submit",params),{code:-32602});
    assert.deepEqual((await window.request("thread/queue/list",{threadId})).data,[]);
    if(forSteer){
      const transfer={threadId,expectedTurnId:turnId,fromQueuedSubmissionId:queuedSubmissionId};
      assert.equal((await window.request("turn/steer",transfer)).accepted,true);
      await assert.rejects(window.request("turn/steer",transfer),/no longer available/);
      await turnEnd(window,turnId);assert.equal((await send(params)).params.turnId,turnId);
    }
    assert.equal(calls.filter(call=>call.messages.includes(params.draft.text)).length,forSteer?1:0);
    assert.equal(relay.turnStarts().length,1);assert.equal(relay.asked.filter(row=>row.method==="thread/queue/add").length,1);
  }finally{held.open()}
});

test("a queue submit fails without adding a row when the state store fell back to JSON",{timeout:20_000},async t=>{
  t.mock.method(SqliteStateCollections.prototype,"importLegacy",function(){this.close();throw new Error("Import failed")});
  const {relay,window,threadId,send,held}=await runningSubmit(t);
  try{
    assert.equal(relay.state.collections,null);
    const params=submitOf({clientMessageId:"no-receipt",target:{threadId},followUp:"queue"}),end=await send(params);
    assert.deepEqual((await window.request("thread/queue/list",{threadId})).data,[]);
    assert.equal(end.params.error?.code,"not-queued");assert.deepEqual(end.params.draft,params.draft);
    assert.equal(window.frames.some(frame=>frame.method==="thread/queue/changed"),false);
  }finally{held.open()}
});

test("expiry recovers the opening turn from the submitted project, not the current folder or a copy of its history",{timeout:20_000},async t=>{
  const calls=[],relay=await relayOf(t,{options:{submissionKeepMs:5,submitServices:{
    models:()=>{calls.push("models");return {models:["gpt-5.6"]}},checkpoint:()=>{calls.push("checkpoint");return null},
  }}}),window=await relay.open(),path=join(relay.project.project.path,"file.txt");
  await writeFile(path,"Notes\n");
  const params=submitOf({target:relay.project,clientMessageId:"lost",text:"",attachments:[{path,name:"file.txt",mime:"text/plain",size:6}]});
  const accepted=await window.request("trebell/turn/submit",params),{params:{threadId,turnId}}=await submissionEnd(window,accepted.submissionId);
  await turnEnd(window,turnId);await sleep(25);
  await assert.rejects(window.request("trebell/submission/read",accepted),error=>error.data?.reason==="no-submission");
  const moved=path+"-moved",original=relay.threadStore.update(threadId,{cwd:moved});
  const copy=relay.threadStore.create({runtime:"native",cwd:relay.project.project.path});relay.threadStore.update(copy.id,{turns:original.turns});
  await assert.rejects(window.request("trebell/turn/submit",{...params,target:{project:{path:moved,environmentId:null}}}),{code:-32602});
  const retry=await window.request("trebell/turn/submit",params),end=await submissionEnd(window,retry.submissionId);
  assert.deepEqual([end.params.threadId,end.params.turnId],[threadId,turnId]);
  assert.deepEqual(steps(window,retry.submissionId),["turn done"]);assert.deepEqual(calls,["models","checkpoint"]);assert.equal(relay.turnStarts().length,1);
});

test("a lost assignment cannot fall back to a later message after a rewind or a deleted thread",{timeout:20_000},async t=>{
  const relay=await relayOf(t,{options:{submissionKeepMs:5}}),window=await relay.open(),store=relay.threadStore;
  const params=submitOf({target:relay.project,clientMessageId:"gone"}),accepted=await window.request("trebell/turn/submit",params);
  const {params:{threadId,turnId}}=await submissionEnd(window,accepted.submissionId);await turnEnd(window,turnId);await sleep(25);
  store.update(threadId,{turns:[]});
  const later=store.addTurn(threadId,{inputText:params.draft.text,clientId:params.clientMessageId});store.finishTurn(threadId,later.id);
  await assert.rejects(window.request("trebell/turn/submit",params),{code:-32602});
  store.delete(threadId);
  await assert.rejects(window.request("trebell/turn/submit",params),{code:-32602});
  assert.equal(relay.turnStarts().length,1);assert.deepEqual(store.list(),[]);
});

test("once a submission expires an attachment alone still has a stored client id, and resending it starts nothing",{timeout:60_000},async t=>{
  const relay=await relayOf(t,{options:{submissionKeepMs:1}}),next=await relay.open();
  const {thread}=await next.request("thread/start",{cwd:relay.project.project.path,model:"gpt-5.6",modelProvider:"agentrouter",dynamicTools:[]});
  const path=join(thread.cwd,"notes.txt");await writeFile(path,"Notes\n");
  const params=submitOf({target:{threadId:thread.id},clientMessageId:"file-only",text:"",attachments:[{path,name:"notes.txt",mime:"text/plain",size:6}]});
  const accepted=await next.request("trebell/turn/submit",params),first=await submissionEnd(next,accepted.submissionId);
  assert.equal(first.params.step,"turn");await turnEnd(next,first.params.turnId);
  const message=userMessage(relay.threadStore.get(thread.id).turns[0]);
  assert.equal(message?.clientId,params.clientMessageId);assert.equal(message.content.at(-1).path,path);
  await sleep(10);await assert.rejects(next.request("trebell/submission/read",accepted),error=>error.data?.reason==="no-submission");
  const resent=await next.request("trebell/turn/submit",params),again=await submissionEnd(next,resent.submissionId);
  assert.equal(again.params.turnId,first.params.turnId);assert.equal(relay.turnStarts().length,1);
});

test("expiry does not add a second copy of a follow-up still in the Native queue",{timeout:20_000},async t=>{
  const held=gate(),reached=gate(),relay=await relayOf(t,{options:{submissionKeepMs:5}}),next=await relay.open();
  t.mock.method(NativeAgentSession.prototype,"prompt",async()=>{reached.open();await held.opened;return {stopReason:"cancelled"}});
  const first=await next.request("trebell/turn/submit",submitOf({target:relay.project,clientMessageId:"first"}));
  const {params:{threadId,turnId}}=await submissionEnd(next,first.submissionId);await reached.opened;
  try{
    const target={threadId},params=submitOf({target,clientMessageId:"once",followUp:"queue"});
    const accepted=await next.request("trebell/turn/submit",params),queued=await submissionEnd(next,accepted.submissionId);
    assert.equal(queued.params.step,"queue");await sleep(25);
    await assert.rejects(next.request("trebell/submission/read",accepted),error=>error.data?.reason==="no-submission");
    const retry=await next.request("trebell/turn/submit",params),end=await submissionEnd(next,retry.submissionId);
    const pending=(await next.request("thread/queue/list",target)).data;
    assert.deepEqual(pending.map(item=>item.id),[queued.params.detail.queuedSubmissionId]);
    assert.deepEqual(steps(next,retry.submissionId),["queue done"]);assert.deepEqual(end.params.detail,queued.params.detail);
    assert.equal(relay.asked.filter(call=>call.method==="thread/queue/add").length,1);
  }finally{held.open();await turnEnd(next,turnId)}
});

test("a local thread stays local for file checks, session setup and an image prompt when a remote profile is active",{timeout:20_000},async t=>{
  const checked=[],sessions=[],environments={get:id=>id==="away"?{id,type:"ssh",cwd:"/remote"}:null};
  t.mock.method(NativeMcpBroker.prototype,"connect",async function(){sessions.push(this.environmentId);return []});
  const relay=await relayOf(t,{options:{environments,submitServices:{validateAttachments:body=>checked.push(body.environmentId)}}}),next=await relay.open();
  relay.state.updateSettings({activeEnvironmentId:"away"});
  const cwd=relay.project.project.path,path=join(cwd,"image.png");await writeFile(path,"local image");
  const {id:threadId}=relay.threadStore.create({runtime:"native",cwd,model:"gpt-5.6",providerMeta:{modelProvider:"agentrouter",environmentId:null}});
  const accepted=await next.request("trebell/turn/submit",submitOf({target:{threadId},clientMessageId:"image",text:"",attachments:[{name:"image.png",path,mime:"image/png",size:11}]}));
  const {params}=await submissionEnd(next,accepted.submissionId);
  assert.deepEqual(checked,[null]);assert.deepEqual(sessions,[null]);assert.equal(params.step,"turn",JSON.stringify(params.error));
  assert.equal((await turnEnd(next,params.turnId)).params.turn.status,"completed");
});

test("a legacy thread with no stored environment uses the active one for clone, files, capture, context and session",{timeout:20_000},async t=>{
  const seen=[],environments={get:id=>id==="named"?{id,type:"local"}:null};
  const check=step=>({environmentId})=>{seen.push([step,environmentId])};
  t.mock.method(NativeMcpBroker.prototype,"connect",async function(){seen.push(["session",this.environmentId]);return []});
  const relay=await relayOf(t,{options:{environments,submitServices:{cloneJob:check("clone"),validateAttachments:check("files"),checkpoint:check("capture"),contextPacket:body=>{check("context")(body);return {skipped:true}}}}});
  relay.state.updateSettings({activeEnvironmentId:"named"});
  const next=await relay.open(),cwd=relay.project.project.path,path=join(cwd,"notes.txt");await writeFile(path,"Notes\n");
  const {id:threadId}=relay.threadStore.create({runtime:"native",cwd,model:"gpt-5.6",providerMeta:{modelProvider:"agentrouter"}});
  const accepted=await next.request("trebell/turn/submit",submitOf({target:{threadId},clientMessageId:"legacy",attachments:[{name:"notes.txt",path,mime:"text/plain",size:6}]}));
  const {params}=await submissionEnd(next,accepted.submissionId);assert.equal(params.step,"turn");await turnEnd(next,params.turnId);
  assert.deepEqual(seen,["clone","files","capture","context","session"].map(step=>[step,"named"]));
});

test("a follow-up that outlasts its predecessor checks the just completed turn's use before starting",{timeout:20_000},async t=>{
  const held=gate(),reached=gate(),checked=gate(),files=gate(),packets=[];
  const relay=await relayOn(t,{submit:{validateAttachments:()=>{checked.open();return files.opened},contextPacket:body=>{packets.push(body);return {skipped:true}}}});
  const next=await relay.open(),classic=await relay.open(null);
  const {id:threadId}=relay.harness.seedThread("Parser");relay.harness.state.updateSettings({autoCompactContext:true,autoCompactThresholdPercent:85});
  relay.script.push(heldCall(reached,held));
  const {turn}=await classic.request("turn/start",{threadId,input:[{type:"text",text:"Check this file"}]});await reached.opened;
  const path=join(relay.harness.repo,"notes.txt");await writeFile(path,"Notes\n");
  try{
    const accepted=await next.request("trebell/turn/submit",submitOf({target:{threadId},clientMessageId:"later",followUp:"queue",attachments:[{name:"notes.txt",path,mime:"text/plain",size:6}]}));
    await checked.opened;held.open();await turnEnd(next,turn.id);
    relay.harness.threadStore.update(threadId,{tokenUsage:{last:{inputTokens:90000},modelContextWindow:100000}});
    files.open();const end=await submissionEnd(next,accepted.submissionId);
    assert.equal(end.params.step,"turn");await turnEnd(next,end.params.turnId);
    assert.deepEqual(steps(next,accepted.submissionId).slice(0,4),["files running","files done","compaction running","compaction done"]);
    assert.deepEqual(packets.map(body=>[body.tokensUsed,body.contextWindow]),[[null,null]]);
  }finally{held.open();files.open()}
});

test("the relay compacts an existing thread through Native before sending, and clears the old context reading",{timeout:60_000},async t=>{
  const packets=[],relay=await relayOn(t,{submit:{contextPacket:body=>{packets.push(body);return {skipped:true}}}}),next=await relay.open();
  const {id:threadId}=relay.harness.seedThread("Parser",[{user:"Check the parser",items:[{type:"agentMessage",id:"reply",text:"Checked."}]}]);
  relay.harness.state.updateSettings({autoCompactContext:true,autoCompactThresholdPercent:80});
  relay.harness.threadStore.update(threadId,{tokenUsage:{last:{inputTokens:800},modelContextWindow:1000}});
  const held=gate(),reached=gate();relay.script.push(()=>({text:"The parser was checked."}),heldCall(reached,held));
  const accepted=await next.request("trebell/turn/submit",submitOf({target:{threadId},clientMessageId:"after-compact"}));
  const end=await submissionEnd(next,accepted.submissionId);
  try{
    assert.deepEqual(steps(next,accepted.submissionId).slice(0,2),["compaction running","compaction done"]);
    assert.deepEqual(relay.asked.filter(call=>["thread/compact/start","turn/start"].includes(call.method)).map(call=>call.method),["thread/compact/start","turn/start"]);
    await reached.opened;
    assert.equal(relay.harness.threadStore.getMetadata(threadId).tokenUsage,null);
    assert.deepEqual(packets.map(body=>[body.tokensUsed,body.contextWindow]),[[null,null]]);
    assert.ok(next.frames.some(frame=>frame.method==="thread/compacted"&&frame.params.threadId===threadId));
  }finally{held.open()}
  await turnEnd(next,end.params.turnId);
});

test("Stop during automatic compaction releases that Native call without sending or overwriting the next turn",{timeout:60_000},async t=>{
  const relay=await relayOn(t),next=await relay.open();
  const {id:threadId}=relay.harness.seedThread("Parser",[{user:"Check the parser",items:[{type:"agentMessage",id:"reply",text:"Checked."}]}]);
  relay.harness.state.updateSettings({autoCompactContext:true});
  relay.harness.threadStore.update(threadId,{tokenUsage:{last:{inputTokens:900},modelContextWindow:1000}});
  const held=gate(),reached=gate();let aborted=false;
  relay.script.push(request=>{request.signal.addEventListener("abort",()=>{aborted=true},{once:true});return heldCall(reached,held)(request)});
  const accepted=await next.request("trebell/turn/submit",submitOf({target:{threadId},clientMessageId:"cancel-compact"}));
  try{
    await reached.opened;
    assert.equal((await next.request("trebell/submission/read",accepted)).step,"compaction");
    assert.deepEqual(await next.request("trebell/submission/cancel",accepted),{cancelled:true});
    assert.ok(aborted);assert.deepEqual(relay.turnStarts(),[]);
    assert.equal(relay.harness.threadStore.getMetadata(threadId).providerMeta.nativeCompaction,undefined);
  }finally{held.open()}
  relay.harness.state.updateSettings({autoCompactContext:false});
  const again=await next.request("trebell/turn/submit",submitOf({target:{threadId},clientMessageId:"after-cancel"}));
  const end=await submissionEnd(next,again.submissionId);assert.equal(end.params.step,"turn");
  assert.equal((await turnEnd(next,end.params.turnId)).params.turn.status,"completed");
});

function coldThread(relay){
  const {id,providerMeta}=relay.harness.seedThread("Parser",[{user:"Check the parser",items:[{type:"agentMessage",id:"reply",text:"Checked."}]}]);
  relay.harness.state.updateSettings({autoCompactContext:true});
  relay.harness.threadStore.update(id,{providerMeta:{...providerMeta,permissionProfile:"read-only"},tokenUsage:{last:{inputTokens:900},modelContextWindow:1000}});
  return {threadId:id};
}

test("automatic compaction protects read-only access while a cold Native connection starts",{timeout:20_000},async t=>{
  const waiting=gate(),release=gate();let connects=0;
  t.mock.method(NativeMcpBroker.prototype,"connect",async()=>{if(++connects===1){waiting.open();await release.opened}return []});
  const relay=await relayOn(t),next=await relay.open(),classic=await relay.open(null),target=coldThread(relay);
  const accepted=await next.request("trebell/turn/submit",submitOf({target,clientMessageId:"first-window",permissionMode:"read-only"}));
  try{
    await waiting.opened;assert.equal((await next.request("trebell/submission/read",accepted)).step,"compaction");
    await assert.rejects(classic.request("turn/start",{...target,permissionProfile:"full",input:[{type:"text",text:"Other window"}]}),/automatic compaction/);
    assert.equal(relay.harness.threadStore.getMetadata(target.threadId).providerMeta.permissionProfile,"read-only");
    assert.equal(connects,1);
  }finally{release.open()}
  const end=await submissionEnd(next,accepted.submissionId);assert.equal(end.params.step,"turn");
  assert.equal((await turnEnd(next,end.params.turnId)).params.turn.status,"completed");
});

test("a cancelled cold compaction start cannot publish over a newer Native session or its metadata",{timeout:20_000},async t=>{
  const waiting=gate(),release=gate(),returned=gate(),reached=gate(),held=gate();
  const start=NativeAgentSession.prototype.start;let abandoned;
  t.mock.method(NativeAgentSession.prototype,"start",async function(...args){
    const result=await start.apply(this,args);
    if(!abandoned){abandoned=this;waiting.open();await release.opened;returned.open()}
    return result;
  });
  const relay=await relayOn(t),next=await relay.open(),target=coldThread(relay);
  const send=(clientMessageId,extra={})=>next.request("trebell/turn/submit",submitOf({target,clientMessageId,...extra}));
  relay.script.push(heldCall(reached,held),heldCall(gate(),held));
  try{
    const first=await send("cancelled");await waiting.opened;
    assert.deepEqual(await next.request("trebell/submission/cancel",first),{cancelled:true});
    relay.harness.state.updateSettings({autoCompactContext:false});
    const sent=await submissionEnd(next,(await send("next",{permissionMode:"supervised"})).submissionId);await reached.opened;
    const meta=()=>relay.harness.threadStore.getMetadata(target.threadId).providerMeta;
    assert.equal(meta().setup.modes.currentModeId,"supervised");
    release.open();await returned.opened;await new Promise(resolve=>setImmediate(resolve));
    const steer=await submissionEnd(next,(await send("steer",{followUp:"steer",text:"Check the index too"})).submissionId);
    assert.deepEqual([steer.params.step,steer.params.turnId],["steer",sent.params.turnId]);
    assert.equal(meta().setup.modes.currentModeId,"supervised");assert.equal(abandoned.closed,true);
    held.open();await turnEnd(next,sent.params.turnId);
  }finally{release.open();held.open()}
});

test("a classic turn cannot change a thread's permissions under another window's automatic compaction",{timeout:60_000},async t=>{
  const relay=await relayOn(t),next=await relay.open(),classic=await relay.open(null);
  const {id:threadId}=relay.harness.seedThread("Parser",[{user:"Check the parser",items:[{type:"agentMessage",id:"reply",text:"Checked."}]}]);
  relay.harness.state.updateSettings({autoCompactContext:true});
  relay.harness.threadStore.update(threadId,{tokenUsage:{last:{inputTokens:900},modelContextWindow:1000}});
  const held=gate(),reached=gate();relay.script.push(heldCall(reached,held,"The parser was checked."));
  const accepted=await next.request("trebell/turn/submit",submitOf({target:{threadId},clientMessageId:"first-window"}));
  try{
    await reached.opened;
    await assert.rejects(classic.request("turn/start",{threadId,permissionProfile:"full",input:[{type:"text",text:"From the other window"}]}),/automatic compaction/);
    assert.equal(relay.harness.threadStore.getMetadata(threadId).providerMeta.permissionProfile,"auto");
    assert.deepEqual(submissionFrames(classic,accepted.submissionId),[]);
  }finally{held.open()}
  const end=await submissionEnd(next,accepted.submissionId);assert.equal(end.params.step,"turn");
  assert.equal((await turnEnd(next,end.params.turnId)).params.turn.status,"completed");
  assert.equal(userMessage(relay.harness.threadStore.get(threadId).turns.at(-1)).clientId,"first-window");
});

// WIRE-REQUEST-01: a request of a turn goes to the window that sent that turn.
test("a submitted turn's approval goes to the window that submitted it, though a classic window started the thread's session",{timeout:60_000},async t=>{
  const relay=await relayOn(t),classic=await relay.open(null,{answer:()=>({decision:"accept"})});
  const next=await relay.open(nextHello(["item/tool/requestApproval"]),{answer:message=>message.method==="item/tool/requestApproval"?{decision:"accept"}:undefined});
  const settings={model:"gpt-5.6",modelProvider:"agentrouter",permissionProfile:"supervised"};
  const {thread}=await classic.request("thread/start",{...settings,cwd:relay.harness.repo,projectless:false,dynamicTools:[]});
  const {turn}=await classic.request("turn/start",{...settings,threadId:thread.id,input:[{type:"text",text:"Say hello"}]});
  await turnEnd(classic,turn.id);
  relay.script.push(()=>({text:"",toolCalls:[writeFileCall("call_notes","notes.md","Offsets count from the line start.\n")]}),()=>({text:"Wrote the notes."}));
  const end=await submissionEnd(next,(await next.request("trebell/turn/submit",submitOf({clientMessageId:"c-80",target:{threadId:thread.id},text:"Write the notes",permissionMode:"supervised"}))).submissionId);
  await turnEnd(next,end.params.turnId);
  assert.deepEqual(next.asked.map(message=>message.method),["item/tool/requestApproval"],"the window that submitted is asked");
  assert.deepEqual(classic.asked,[],"the classic window is not");
});
