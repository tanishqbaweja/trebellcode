// A thread whose harness has no way back in its conversation, no compaction, or can no longer send it, goes on in a fresh session that is
// handed what the thread holds (CONV-COMPACT-01, WIRE-ACP-01).
import test from "node:test";
import assert from "node:assert/strict";
import { AcpAgentSession } from "../src/acp-agent-session.mjs";
import { requestThreadCompaction } from "../ui/src/turn-support.js";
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

test("CONV-COMPACT-01: a message sent while the harness still ends the session a compaction leaves goes to the fresh one, with the conversation",{timeout:90_000},async t=>{
  const {window,world,ask,threadId,handed}=await threadOf(t,"cursor",["Name a colour."]),close=AcpAgentSession.prototype.close;
  t.mock.method(AcpAgentSession.prototype,"close",async function(...args){await new Promise(resolve=>{setTimeout(resolve,1500)});return close.apply(this,args)});
  const compacted=window.request("thread/compact/start",{threadId:threadId()}),next=await ask("Name a tree.");assert.deepEqual(await compacted,{ok:true});
  assert.match(next.items.find(item=>item.type==="sessionHandoff")?.title??"",/^This conversation was compacted, so it continues in a new Cursor session/);assert.equal((await handed()).length,1);
  assert.equal((await world.stand.fx.log()).filter(entry=>entry.method==="session/new").length,2,"nothing goes to the conversation it leaves");
});

test("CONV-COMPACT-01: a send behind a nearly full context starts no fresh session by itself where Antigravity has no compaction of its own",{timeout:90_000},async t=>{
  const {world,window,ask,threadId,handed}=await threadOf(t,"antigravity",["Name a colour."],{settings:{autoCompactContext:true}});
  world.store.update(threadId(),{tokenUsage:{last:{inputTokens:900},modelContextWindow:1000}});assert.equal((await ask("Name a tree.")).status,"completed");
  assert.deepEqual(window.frames.filter(frame=>frame.method==="trebell/submission/phase"&&frame.params.step==="compaction").map(frame=>frame.params.state),["running","skipped"]);
  assert.deepEqual(await handed(),[]);assert.equal((await world.stand.fx.log()).filter(entry=>entry.method==="session/new").length,1);assert.equal(window.frames.some(frame=>frame.method==="thread/compacted"),false);
});

test("CONV-COMPACT-01, LEDGER-CONV-170: Google's Antigravity program compacts with its own command, in the session it has",{timeout:90_000},async t=>{
  const list={update:{sessionUpdate:"available_commands_update",availableCommands:[{name:"compact",description:"Shorten the conversation"}]}};
  const {world,window,threadId,handed}=await threadOf(t,"antigravity",["Name a colour."],{acp:{initialize:AGY_PROGRAM},prompts:[{steps:[list,say("Blue.")]},{steps:[say("Compacted.")]}]});
  const {turn}=await window.request("thread/compact/start",{threadId:threadId()});assert.equal((await world.ended(window,turn.id)).status,"completed");
  assert.deepEqual((await world.stand.fx.log()).filter(entry=>entry.method==="session/prompt").at(-1).params.prompt,[{type:"text",text:"/compact"}]);assert.equal((await handed()).length,0);
  assert.equal(world.store.get(threadId()).turns.at(-1).items.some(item=>item.type==="contextCompaction"&&item.status==="completed"),true);
});

test("WIRE-ACP-01: a conversation that grew too big for Antigravity to send goes on in a fresh session with the same message, once",{timeout:90_000},async t=>{
  const big={code:-32603,message:"Request payload size exceeds the limit: 20971520 bytes."};
  const {world,ask,threadId,handed}=await threadOf(t,"antigravity",["Look at this film."],{prompts:[{steps:[say("A cat.")]},{error:big},{steps:[say("Ten seconds.")]},{error:big},{error:big}]});
  const went=await ask("How long is it?");assert.equal(went.status,"completed",JSON.stringify(went.error));assert.match(went.items.find(item=>item.type==="sessionHandoff").title,/^This conversation had grown too big for Antigravity to send, so it continues in a new session/);
  assert.match((await handed())[0],/it had grown too big for Antigravity to send[\s\S]*Look at this film\./);assert.equal((await world.stand.fx.log()).filter(entry=>entry.method==="session/new").length,2);
  const still=await ask("And in colour?");assert.equal(still.status,"failed","one whose own message is too big fails, and is not sent for ever");assert.match(still.error.message,/exceeds the limit/);assert.equal(world.store.get(threadId()).turns.length,3);
});

test("WIRE-ACP-01: after a connection of Antigravity's broke under a turn, the next message starts it again and goes on in the same conversation",{timeout:90_000},async t=>{
  const {world,turns,threadId,handed}=await threadOf(t,"antigravity",["Name a colour.","Name an animal.","Name a tree.","Name a fish."],{acp:{live:true},prompts:[{steps:[say("Blue.")]},{error:{code:-32603,message:"Internal error: read tcp 10.0.0.2:51612: connection reset by peer"}},{steps:[say("Oak.")]},{error:{code:-32603,message:"The model gave no answer."}}]});
  assert.deepEqual(turns.map(turn=>[turn.status,turn.error?.message??null]),[["completed",null],["failed","Internal error: read tcp 10.0.0.2:51612: connection reset by peer"],["completed",null],["failed","The model gave no answer."]]);
  const log=await world.stand.fx.log(),of=method=>log.filter(entry=>entry.method===method);assert.equal(of("initialize").length,2,"no other failure starts it again");assert.equal(of("session/new").length,1);
  assert.deepEqual([...of("session/load"),...of("session/resume")].map(entry=>entry.params.sessionId),["scripted-session"]);assert.deepEqual(await handed(),[]);assert.equal(world.store.get(threadId()).turns.length,4);
});

test("WIRE-LIMIT-01: a used-up allowance ends an Antigravity turn as a usage limit, with when it resets where the harness says so, and a classic window reads the words alone",{timeout:90_000},async t=>{
  const at="2026-12-25T06:30:00Z",{turns,world,window,threadId}=await threadOf(t,"antigravity",["One.","Two."],{prompts:[{error:{code:-32003,message:"The 5-hour limit is reached.",data:{resetsAt:at}}},{error:{code:-32603,message:"Individual quota reached. Resets in 2h."}}]});
  assert.deepEqual(turns.map(turn=>turn.error),[{message:"The 5-hour limit is reached.",usageLimit:true,limit:{windowMins:null,resetsAtMs:Date.parse(at),more:null}},{message:"Individual quota reached. Resets in 2h.",usageLimit:true}]);
  assert.equal(window.frames.filter(frame=>frame.method==="error").some(frame=>"limit" in frame.params),false);
  const classic=await world.relay.rpc("thread/resume",{threadId:threadId()});assert.deepEqual(classic.thread.turns.map(turn=>turn.error.limit),[undefined,undefined]);
});

test("CONV-COMPACT-01: a classic window waits for Antigravity's compaction as long as its model takes, as it does for Grok Build's",t=>{
  t.mock.timers.enable({apis:["setTimeout"]});const given=[];
  for(const agentRuntime of ["antigravity","grok","cursor"])requestThreadCompaction({agentRuntime,agentRuntimeLabel:agentRuntime,activeThreadRef:{current:null},compactionWaitersRef:{current:new Map()},rpcRef:{current:{request:()=>new Promise(()=>{})}},settleCompactionWaiter:(_id,error)=>given.push([agentRuntime,error.message])},"thread");
  t.mock.timers.tick(45_000);assert.deepEqual(given.map(([name])=>name),["cursor"]);t.mock.timers.tick(555_000);assert.deepEqual(given.map(([name])=>name),["cursor","antigravity","grok"]);assert.match(given[1][1],/after 10 minutes; antigravity may still be compacting/);
});
