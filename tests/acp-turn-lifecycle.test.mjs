import test from "node:test";
import assert from "node:assert/strict";
import { AcpAgentSession } from "../src/acp-agent-session.mjs";
import { AGY_PROGRAM } from "./fixtures/harness-world.mjs";
import { acpRelay, acpSession, scriptedAcp, select } from "./fixtures/scripted-acp.mjs";

const chunk=text=>({update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text}}});
const cursorSetup={initialize:{protocolVersion:1,agentCapabilities:{loadSession:true}},sessionNew:{sessionId:"cursor-session",configOptions:[select("mode","mode","agent",["agent","plan","ask"]),select("model","model","default",[["default","Auto"]])]}};

// A Stop pressed while an ACP turn is still being set up (here Cursor taking its time to switch to its plan mode) found no prompt to
// mark: its session/cancel reached Cursor before the prompt, which Cursor dropped, and the prompt then went out and ran to its end.
// The prompt is marked while it is set up now: it ends stopped and never goes out.
test("a Stop while an ACP turn is still being set up ends the turn stopped, and its prompt never goes out",{timeout:60000},async t=>{
  const fx=await scriptedAcp(t,{...cursorSetup,delays:{"session/set_config_option":2000},prompts:[{steps:[chunk("The whole plan, written after the Stop.")],stopReason:"end_turn"}]});
  const {rpc,next,threadStore}=await acpRelay(t,"cursor",fx);
  const started=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"});
  const completed=next(message=>message.method==="turn/completed");
  const {turn}=await rpc("turn/start",{threadId:started.thread.id,input:[{type:"text",text:"Plan the parser rework"}],collaborationMode:{mode:"plan",settings:{}}});
  // The turn exists and its prompt waits on Cursor's switch to plan mode.
  assert.equal(turn.status,"inProgress");
  await rpc("turn/interrupt",{threadId:started.thread.id,turnId:turn.id});
  const ended=(await completed).params.turn;
  assert.equal(ended.status,"cancelled","the turn ends stopped");
  const stored=threadStore.get(started.thread.id).turns.find(entry=>entry.id===turn.id);
  assert.equal(stored.items.find(item=>item.type==="agentMessage"),undefined,"with no reply");
  // The mode switch the Stop overtook finishes; the prompt never follows it.
  await new Promise(resolve=>setTimeout(resolve,2500));
  const sent=(await fx.log()).map(entry=>entry.method).filter(Boolean);
  assert.ok(sent.includes("session/cancel"),"Cursor is told of the Stop: "+sent.join(", "));
  assert.equal(sent.includes("session/prompt"),false,"the prompt never goes out: "+sent.join(", "));
});

// An Antigravity prompt can stay open with nothing more coming, and its turn then ran until Trebell restarted. A prompt that hears
// nothing for its limit (15 minutes; here 1.5 s) fails with why, and the session ends, so the next turn starts Antigravity again. The
// clock stands still while a tool call the prompt started is open (a long command) and while an approval waits on the person.
const ANTIGRAVITY={initialize:{protocolVersion:1,agentCapabilities:{sessionCapabilities:{resume:{}}}},sessionNew:{sessionId:"agy-session",configOptions:[select("mode","mode","default",["default","auto_edit","yolo"])]}};
const SILENCE_MS=1500;
const ask=(toolCallId,title)=>({request:{method:"session/request_permission",params:{sessionId:"$sessionId",toolCall:{toolCallId,title,kind:"execute"},options:[{optionId:"allow",name:"Allow",kind:"allow_once"},{optionId:"reject",name:"Reject",kind:"reject_once"}]}}});
test("an Antigravity prompt that hears nothing for its limit fails and ends the session, with the clock still while a tool or an approval is open",{timeout:60000},async t=>{
  const fx=await scriptedAcp(t,{...ANTIGRAVITY,prompts:[{hang:true,steps:[
    chunk("Running the build."),
    {update:{sessionUpdate:"tool_call",toolCallId:"build",title:"npm run build",kind:"execute",status:"in_progress"}},
    {wait:SILENCE_MS*2},
    {update:{sessionUpdate:"tool_call_update",toolCallId:"build",status:"completed",rawOutput:"built"}},
    ask("deploy","npm run deploy"),
    chunk(" Built and deployed."),
    {update:{sessionUpdate:"agent_thought_chunk",content:{type:"text",text:"Now the docs."}}},
  ]}]});
  let approve;const approval=new Promise(resolve=>{approve=resolve});
  const {session,updates}=acpSession(t,fx,{runtime:"antigravity",promptSilenceMs:SILENCE_MS,onPermission:()=>approval});
  await session.start();
  const startedAt=Date.now(),prompt=session.prompt([{type:"text",text:"Build and deploy"}]).then(()=>null,error=>error);
  // The approval waits on the person for twice the limit, and the prompt still runs.
  await new Promise(resolve=>setTimeout(resolve,SILENCE_MS*2+SILENCE_MS*2));
  assert.equal(session.dead,false,"neither the open command nor the waiting approval counts as silence");
  approve("accept");
  const failure=await prompt,heldFor=Date.now()-startedAt;
  assert.ok(failure instanceof Error,"the silent prompt fails");
  assert.equal(failure.message,"Antigravity sent nothing for 2 seconds, so Trebell ended the turn. The next message starts Antigravity again.");
  assert.equal(failure.code,"ACP_PROMPT_SILENT");
  assert.ok(heldFor>=SILENCE_MS*5,`it failed only after the command, the approval and then the silence (${heldFor} ms)`);
  assert.equal(session.dead,true,"the session ends, so the next turn starts Antigravity again");
  assert.equal(session.client.closed,true,"and the silent process is stopped");
  const said=updates.filter(update=>update.sessionUpdate==="agent_message_chunk").map(update=>update.content.text).join("");
  assert.equal(said,"Running the build. Built and deployed.","what Antigravity wrote before it went silent arrived");
  await assert.rejects(session.prompt([{type:"text",text:"again"}]),error=>error.code==="ACP_PROMPT_SILENT","a later prompt on the ended session is refused with why");
});

test("WIRE-ACP-01: a reply Antigravity finished but never ended is a finished turn after a third of that limit, Google's own program, which waits for its helpers in silence, gets all of it, and the next message starts Antigravity again",{timeout:60000},async t=>{
  const heldFor=async initialize=>{
    const fx=await scriptedAcp(t,{...ANTIGRAVITY,initialize,prompts:[{hang:true,steps:[chunk("All done."),{update:{sessionUpdate:"usage_update",used:1200,size:1_048_576}}]}]});
    const {session}=acpSession(t,fx,{runtime:"antigravity",promptSilenceMs:SILENCE_MS});await session.start();
    const startedAt=Date.now(),result=await session.prompt([{type:"text",text:"Finish"}]);assert.equal(result.stopReason,"end_turn");assert.equal(session.dead,true);
    return Date.now()-startedAt;
  };
  const server=await heldFor(ANTIGRAVITY.initialize),program=await heldFor(AGY_PROGRAM);
  assert.ok(server>=SILENCE_MS/3&&server<SILENCE_MS,`the server's reply is over after a third (${server} ms)`);assert.ok(program>=SILENCE_MS,`the program's after all of it (${program} ms)`);
});

test("WIRE-ACP-01: the time the computer slept is no silence of Antigravity's",{timeout:60000},async t=>{
  const fx=await scriptedAcp(t,{...ANTIGRAVITY,prompts:[{steps:[{update:{sessionUpdate:"agent_thought_chunk",content:{type:"text",text:"Let me think."}}},{wait:SILENCE_MS*.6},chunk("Woken and done.")]}]});
  const {session}=acpSession(t,fx,{runtime:"antigravity",promptSilenceMs:SILENCE_MS});await session.start();
  const now=Date.now.bind(Date);let slept=0;t.mock.method(Date,"now",()=>now()+slept);
  const prompt=session.prompt([{type:"text",text:"Think"}]);await new Promise(resolve=>setTimeout(resolve,SILENCE_MS*.2));slept=8*3_600_000;
  assert.equal((await prompt).stopReason,"end_turn");assert.equal(session.dead,false);
});

test("only Antigravity's prompts have a silence limit unless one is given",()=>{
  assert.equal(new AcpAgentSession({runtime:"antigravity",command:"agy"}).promptSilenceMs,15*60_000);
  for(const runtime of ["cursor","grok","opencode"])assert.equal(new AcpAgentSession({runtime,command:runtime}).promptSilenceMs,null,runtime);
  assert.equal(new AcpAgentSession({runtime:"cursor",command:"cursor",promptSilenceMs:5000}).promptSilenceMs,5000);
});

// A Stop the harness never carries out (Cursor's and Antigravity's prompts have no time limit) left the window on Stopping for good:
// the relay answered it at once and the turn ran on. The Stop is answered once the turn has ended, or, when it has not within the
// limit, as unanswered, with the turn's row saying so; Force stop then ends the turn stopped, with its reply so far, and closes the
// session, so the next message starts the harness again.
test("a Stop the harness never carries out is answered as unanswered, and Force stop ends the turn and closes its session",{timeout:60000},async t=>{
  const fx=await scriptedAcp(t,{...cursorSetup,prompts:[{steps:[chunk("Half of the plan")],hang:true}]});
  const {rpc,next,threadStore}=await acpRelay(t,"cursor",fx,{stopConfirmMs:600});
  const started=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"}),threadId=started.thread.id;
  const said=next(message=>message.method==="item/agentMessage/delta");
  const {turn}=await rpc("turn/start",{threadId,input:[{type:"text",text:"Plan the parser rework"}]});
  await said;
  const notice=next(message=>message.method==="error"&&message.params.waiting===true);
  const asked=Date.now(),stopped=await rpc("turn/interrupt",{threadId,turnId:turn.id});
  assert.deepEqual(stopped,{ok:true,unanswered:true});
  assert.ok(Date.now()-asked>=500,"the Stop waited for the turn to end first");
  assert.deepEqual((await notice).params,{threadId,turnId:turn.id,willRetry:true,waiting:true,stopUnanswered:true,message:"Cursor has not stopped this turn 1 second after Stop. Force stop ends the turn and closes Cursor's session; your next message starts it again."});
  assert.equal(threadStore.get(threadId).turns.find(entry=>entry.id===turn.id).status,"inProgress","the turn still runs");
  const ended=next(message=>message.method==="turn/completed");
  assert.deepEqual(await rpc("turn/forceStop",{threadId,turnId:turn.id}),{ok:true,ended:true});
  assert.equal((await ended).params.turn.status,"cancelled");
  const stored=threadStore.get(threadId).turns.find(entry=>entry.id===turn.id);
  assert.equal(stored.status,"cancelled");
  assert.deepEqual(stored.items.filter(item=>item.type==="agentMessage").map(item=>item.text),["Half of the plan"],"with its reply so far");
  assert.deepEqual(await rpc("turn/forceStop",{threadId,turnId:turn.id}),{ok:true,ended:false},"a turn that has ended is left as it is");
  // The next message starts Cursor again.
  const before=(await fx.log()).filter(entry=>entry.method==="initialize").length;
  await rpc("turn/start",{threadId,input:[{type:"text",text:"Plan it again"}]});
  for(let wait=0;wait<200&&(await fx.log()).filter(entry=>entry.method==="session/prompt").length<2;wait++)await new Promise(resolve=>setTimeout(resolve,50));
  const log=await fx.log();
  assert.equal(log.filter(entry=>entry.method==="initialize").length,before+1,"a fresh Cursor process");
  assert.equal(log.filter(entry=>entry.method==="session/prompt").length,2);
});

// A Stop the harness carries out is answered once the turn has ended, not before.
test("a Stop the harness carries out is answered once the stopped turn has ended",{timeout:60000},async t=>{
  const fx=await scriptedAcp(t,{...cursorSetup,prompts:[{steps:[chunk("Working."),{wait:800}],stopReason:"cancelled"}]});
  const {rpc,next}=await acpRelay(t,"cursor",fx,{stopConfirmMs:10_000});
  const started=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"}),threadId=started.thread.id;
  const said=next(message=>message.method==="item/agentMessage/delta");
  const {turn}=await rpc("turn/start",{threadId,input:[{type:"text",text:"Plan the parser rework"}]});
  await said;
  let completedAt=0;const ended=next(message=>message.method==="turn/completed").then(message=>{completedAt=Date.now();return message});
  assert.deepEqual(await rpc("turn/interrupt",{threadId,turnId:turn.id}),{ok:true});
  const answeredAt=Date.now();
  assert.equal((await ended).params.turn.status,"cancelled");
  assert.ok(completedAt>0&&completedAt<=answeredAt,"the turn had ended when the Stop was answered");
});
