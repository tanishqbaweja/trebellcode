// A thread whose harness has no way back in its conversation, no compaction, or can no longer send it, goes on in a fresh session that is
// handed what the thread holds (CONV-COMPACT-01, WIRE-ACP-01).
import test from "node:test";
import assert from "node:assert/strict";
import { AGY_PROGRAM, harnessWorld } from "./fixtures/harness-world.mjs";

const say=text=>({update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text}}});
const words=turn=>turn.items.find(item=>item.type==="userMessage")?.content[0].text??null;
async function threadOf(t,kind,texts,script={}){
  const world=await harnessWorld(t,kind,script),window=await world.open();let threadId=null;const turns=[];
  const ask=async(text,id=text)=>{
    const sent=await world.send(window,world.draft(id,threadId?{threadId}:world.project,{text}));assert.equal(sent.error,undefined,JSON.stringify(sent.error));
    threadId=sent.threadId;const turn=await world.ended(window,sent.turnId);turns.push(turn);return turn;
  };
  for(const text of texts)await ask(text);
  return {world,window,ask,turns,threadId:()=>threadId,handed:async()=>(await world.sent()).filter(text=>text.includes("handed over because"))};
}

for(const kind of ["cursor","muse"])test(`LEDGER-CONV-169: a ${kind} thread goes back to an earlier message, and its next turn starts a fresh session that is handed only what the thread kept`,{timeout:90_000},async t=>{
  const {world,window,ask,turns,threadId,handed}=await threadOf(t,kind,["Name a colour.","Name an animal."]);
  const {thread}=await window.request("thread/revert",{threadId:threadId(),beforeTurnId:turns[1].id});assert.deepEqual(thread.turns.map(words),["Name a colour."]);
  const next=await ask("Name a tree.");assert.equal(next.status,"completed");assert.deepEqual(world.store.get(threadId()).turns.map(words),["Name a colour.","Name a tree."]);
  const [prompt,...more]=await handed();assert.equal(more.length,0,"it is handed over once");assert.match(prompt,/went back to an earlier message/);assert.match(prompt,/Name a colour\./);assert.doesNotMatch(prompt,/Name an animal\./);
  assert.match(next.items.find(item=>item.type==="sessionHandoff").title,/^This thread went back to an earlier message, so it continues in a new .+ session with the earlier messages handed over\.$/);
});

for(const [kind,script] of [["cursor",{}],["antigravity",{}]])test(`CONV-COMPACT-01, LEDGER-CONV-170: a ${kind} thread compacts by going on in a fresh session that is handed the conversation, with one divider and every turn kept`,{timeout:90_000},async t=>{
  const {world,window,ask,threadId,handed}=await threadOf(t,kind,["Name a colour."],script);
  assert.deepEqual(await window.request("thread/compact/start",{threadId:threadId()}),{ok:true});assert.equal((await handed()).length,0,"nothing goes before the next message");
  assert.equal(window.frames.filter(frame=>frame.method==="thread/compacted").length,1);
  const next=await ask("Name a tree.");assert.match((await handed())[0],/this thread was compacted and continues in a new .+ session[\s\S]*Name a colour\./);
  assert.deepEqual(world.store.get(threadId()).turns.map(words),["Name a colour.","Name a tree."]);assert.match(next.items.find(item=>item.type==="sessionHandoff").title,/^This conversation was compacted, so it continues in a new .+ session/);
});

test("CONV-COMPACT-01, LEDGER-CONV-170: Google's Antigravity program compacts with its own command, in the session it has",{timeout:90_000},async t=>{
  const list={update:{sessionUpdate:"available_commands_update",availableCommands:[{name:"compact",description:"Shorten the conversation"}]}};
  const {world,window,threadId,handed}=await threadOf(t,"antigravity",["Name a colour."],{acp:{initialize:AGY_PROGRAM},prompts:[{steps:[list,say("Blue.")]},{steps:[say("Compacted.")]}]});
  const {turn}=await window.request("thread/compact/start",{threadId:threadId()});assert.equal((await world.ended(window,turn.id)).status,"completed");
  assert.deepEqual((await world.stand.fx.log()).filter(entry=>entry.method==="session/prompt").at(-1).params.prompt,[{type:"text",text:"/compact"}]);assert.equal((await handed()).length,0);
  assert.equal(world.store.get(threadId()).turns.at(-1).items.some(item=>item.type==="contextCompaction"&&item.status==="completed"),true);
});
