// The person carries a stopped or failed turn on without a message (docs/ui-spec/15-wire.md WIRE-CONTINUE-01), through the relay with scripted
// harnesses. Codex's half is in tests/codex-threads.test.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { CARRY_ON_PROMPT } from "../src/restart-continuation.mjs";
import { acpRelay, scriptedAcp, select } from "./fixtures/scripted-acp.mjs";

const chunk=text=>({update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text}}});
const setup={initialize:{protocolVersion:1,agentCapabilities:{loadSession:true}},sessionNew:{sessionId:"cursor-session",configOptions:[select("mode","mode","agent",["agent","plan","ask"]),select("model","model","default",[["default","Auto"]])]}};
const settings={cwd:null,approvalPolicy:"on-request",sandbox:"workspace-write"};
const promptTexts=async fx=>(await fx.log()).filter(entry=>entry.method==="session/prompt").map(entry=>entry.params.prompt.filter(part=>part.type==="text").map(part=>part.text));
const ended=(next,turnId)=>next(message=>message.method==="turn/completed"&&message.params.turn.id===turnId,20_000);

test("WIRE-CONTINUE-01 a: a turn the person stopped goes on as the same turn, with no message added, what it had said kept apart from what it says now, and its harness told to go on",{timeout:60_000},async t=>{
  const fx=await scriptedAcp(t,{...setup,cancels:true,prompts:[{steps:[chunk("Read the lexer."),{waitForRelease:true}]},{steps:[chunk("The parser is planned.")]}]});
  const {rpc,next,threadStore}=await acpRelay(t,"cursor",fx,{harnessTextSegments:["cursor"]});
  const {thread}=await rpc("thread/start",{...settings,cwd:fx.root}),said=next(message=>message.method==="item/agentMessage/delta");
  const {turn}=await rpc("turn/start",{threadId:thread.id,input:[{type:"text",text:"Plan the parser rework"}]});await said;
  await assert.rejects(rpc("trebell/turn/continue",{threadId:thread.id,turnId:turn.id}),/stopped or failed/,"it runs");
  const stopped=ended(next,turn.id);await rpc("turn/interrupt",{threadId:thread.id,turnId:turn.id});assert.equal((await stopped).params.turn.status,"cancelled");
  await assert.rejects(rpc("trebell/turn/continue",{threadId:thread.id,turnId:"another"}),/last turn/);
  const again=next(message=>message.method==="turn/started"&&message.params.turn.id===turn.id),over=ended(next,turn.id);
  // Two presses start it once.
  const [first,second]=await Promise.allSettled([rpc("trebell/turn/continue",{threadId:thread.id,turnId:turn.id}),rpc("trebell/turn/continue",{threadId:thread.id,turnId:turn.id})]);
  assert.deepEqual([first.value,second.status],[{turn:{id:turn.id,status:"inProgress"}},"rejected"]);
  assert.equal((await again).params.turn.status,"inProgress");assert.equal((await over).params.turn.status,"completed");
  const stored=threadStore.get(thread.id);assert.deepEqual(stored.turns.map(entry=>[entry.id,entry.status,entry.error??null]),[[turn.id,"completed",null]]);
  assert.deepEqual(stored.turns[0].items.filter(item=>item.type==="userMessage").map(item=>item.content[0].text),["Plan the parser rework"]);
  assert.deepEqual(stored.turns[0].items.filter(item=>item.type==="agentMessage").map(item=>item.text),["Read the lexer.","The parser is planned."]);
  const segments=stored.turns[0].items.filter(item=>item.type==="textSegment");assert.deepEqual(segments.map(item=>[item.phase,item.text]),[["commentary","Read the lexer."],["final","The parser is planned."]]);assert.equal(new Set(segments.map(item=>item.id)).size,2);
  const sent=await promptTexts(fx);assert.equal(sent.length,2);assert.equal(sent[1].at(-1),CARRY_ON_PROMPT);assert.ok(!sent[1].includes("Plan the parser rework"));
  await assert.rejects(rpc("trebell/turn/continue",{threadId:thread.id,turnId:turn.id}),/stopped or failed/,"it is done");
});

test("WIRE-CONTINUE-01 d: a turn whose message the harness never took in sends that message again, with its file, each time it is carried on, and once taken in goes on with words alone",{timeout:60_000},async t=>{
  const refused={error:{code:-32603,message:"Rate limited"}},fx=await scriptedAcp(t,{...setup,cancels:true,prompts:[refused,refused,{steps:[chunk("Reading the notes."),{waitForRelease:"never"}]},{steps:[chunk("Done.")]}]}),notes=join(fx.root,"notes.md");await writeFile(notes,"offsets");
  const {rpc,next,threadStore}=await acpRelay(t,"cursor",fx,{harnessTextSegments:["cursor"]}),{thread}=await rpc("thread/start",{...settings,cwd:fx.root}),threadId=thread.id;let turnId=null;
  const starts=next(message=>message.method==="turn/started").then(message=>ended(next,turnId=message.params.turn.id)),kept=()=>threadStore.get(threadId).turns[0],asked=text=>text.some(part=>part.includes("Read my notes"));
  await rpc("turn/start",{threadId,input:[{type:"text",text:"Read my notes"},{type:"mention",name:"notes.md",path:notes}]});assert.equal((await starts).params.turn.status,"failed");assert.equal(kept().delivered,false,"kept with the turn, for a Continue after a restart too");
  const again=ended(next,turnId);await rpc("trebell/turn/continue",{threadId,turnId});assert.equal((await again).params.turn.status,"failed");
  const said=next(message=>message.method==="item/agentMessage/delta");await rpc("trebell/turn/continue",{threadId,turnId});await said;
  const stopped=ended(next,turnId);await rpc("turn/interrupt",{threadId,turnId});assert.equal((await stopped).params.turn.status,"cancelled");assert.equal("delivered" in kept(),false);
  const over=ended(next,turnId);await rpc("trebell/turn/continue",{threadId,turnId});assert.equal((await over).params.turn.status,"completed");
  const sent=await promptTexts(fx);assert.deepEqual(sent.map(asked),[true,true,true,false]);assert.deepEqual((await fx.log()).filter(entry=>entry.method==="session/prompt").map(entry=>JSON.stringify(entry.params.prompt).includes("notes.md")),[true,true,true,false]);assert.deepEqual(sent.map(text=>text.at(-1)===CARRY_ON_PROMPT),[false,false,false,true]);
  assert.equal(kept().items.filter(item=>item.type==="userMessage").length,1);
});

test("WIRE-CONTINUE-01 b: a turn that failed goes on, and one that fails again, or cannot start, says why and can be carried on once more",{timeout:60_000},async t=>{
  const fx=await scriptedAcp(t,{...setup,prompts:[{steps:[chunk("Half of it.")],error:{code:-32603,message:"The provider is busy"}},{error:{code:-32603,message:"Still busy"}},{steps:[chunk("Done.")]}]});
  const {rpc,next,threadStore}=await acpRelay(t,"cursor",fx,{harnessTextSegments:["cursor"]});
  const {thread}=await rpc("thread/start",{...settings,cwd:fx.root});let turnId=null;const starts=next(message=>message.method==="turn/started");
  const failed=starts.then(message=>ended(next,turnId=message.params.turn.id));await rpc("turn/start",{threadId:thread.id,input:[{type:"text",text:"Plan it"}]});assert.equal((await failed).params.turn.status,"failed");
  const second=ended(next,turnId);await rpc("trebell/turn/continue",{threadId:thread.id,turnId});const {turn}=(await second).params;assert.equal(turn.status,"failed");assert.match(turn.error.message,/Still busy/);
  const third=ended(next,turnId);await rpc("trebell/turn/continue",{threadId:thread.id,turnId});assert.equal((await third).params.turn.status,"completed");
  assert.deepEqual(threadStore.get(thread.id).turns[0].items.filter(item=>item.type==="agentMessage").map(item=>item.text),["Half of it.","Done."]);
});
