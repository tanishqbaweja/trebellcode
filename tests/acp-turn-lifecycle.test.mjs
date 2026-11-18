import test from "node:test";
import assert from "node:assert/strict";
import { AcpAgentSession } from "../src/acp-agent-session.mjs";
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

test("only Antigravity's prompts have a silence limit unless one is given",()=>{
  assert.equal(new AcpAgentSession({runtime:"antigravity",command:"agy"}).promptSilenceMs,15*60_000);
  for(const runtime of ["cursor","grok","opencode"])assert.equal(new AcpAgentSession({runtime,command:runtime}).promptSilenceMs,null,runtime);
  assert.equal(new AcpAgentSession({runtime:"cursor",command:"cursor",promptSilenceMs:5000}).promptSilenceMs,5000);
});
