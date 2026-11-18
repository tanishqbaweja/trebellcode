import test from "node:test";
import assert from "node:assert/strict";
import { acpRelay, scriptedAcp, select } from "./fixtures/scripted-acp.mjs";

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
