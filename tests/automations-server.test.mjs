// What the server does with a thread by itself, through the real server (docs/ui-spec/15-wire.md WIRE-COEXIST-04): the threads of a stand-in Codex
// (fixtures/codex-world.mjs), with a window of the new UI open, and with a classic one.
import test from "node:test";
import assert from "node:assert/strict";
import { codexWorld, texts, until } from "./fixtures/codex-world.mjs";

const world=(t,...given)=>codexWorld(end=>t.after(end),...given),slow={timeout:90_000};
const record=async(window,threadId)=>(await window.request("trebell/threads/list",{})).threads.find(item=>item.id===threadId);
const newest=async(window,threadId)=>(await window.request("thread/turns/list",{threadId,limit:5,sortDirection:"desc",itemsView:"full"})).data;

test("WIRE-COEXIST-04, LEDGER-PERF-48: a snoozed thread wakes at its time with only the new UI open, whose list hears of it, and a classic window that is open does that itself",slow,async t=>{
  const w=await world(t,{}),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project)),{threadId}=sent;await w.ended(window,sent.turnId);
  const sleep=async ms=>{await window.request("thread/section/move",{threadId,sectionId:"Snoozed",beforeThreadId:null});await w.api("/api/thread-meta",{threadId,patch:{snoozedUntil:Date.now()+ms}});assert.equal((await record(window,threadId)).section.kind,"snoozed")};
  await sleep(400);const classic=await w.classic();await new Promise(resolve=>setTimeout(resolve,900));assert.equal((await record(window,threadId)).section.kind,"snoozed","it is the classic window's to wake");
  classic.ws.close();await until(async()=>(await record(window,threadId)).section.kind==="active","the thread to wake");assert.equal((await record(window,threadId)).snoozedUntil,null);
  assert.ok(window.frames.some(frame=>frame.method==="trebell/threads/changed"&&JSON.stringify(frame.params).includes(threadId)));
});

test("WIRE-COEXIST-04: a thread whose pull requests are all merged settles where Settings says so, once",slow,async t=>{
  const w=await world(t,{},{settings:{autoSettleMergedThreads:true}}),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project)),{threadId}=sent;await w.ended(window,sent.turnId);
  const pull=number=>({provider:"github",host:"github.com",repository:"acme/parser",number,url:`https://github.com/acme/parser/pull/${number}`,snapshot:{state:"MERGED",mergedAt:"2026-12-20T10:00:00Z",syncedAt:Date.now()}});
  await w.api("/api/thread-meta",{threadId,patch:{linkedPullRequests:[pull(7)]}});const other=await w.open();await until(async()=>(await record(other,threadId)).section.kind==="settled","the thread to settle");
  // The person takes it out again: it stays out for the state it settled for.
  await other.request("thread/section/move",{threadId,sectionId:null,beforeThreadId:null});const third=await w.open();await new Promise(resolve=>setTimeout(resolve,300));assert.equal((await record(third,threadId)).section.kind,"active");
});

test("WIRE-COEXIST-04, LEDGER-REC-9: a Codex turn that a restart cut off goes on once a window of the new UI is there, once, and one that may have acted is left to the person and says why",slow,async t=>{
  const w=await world(t,{scripts:{"Check parser.js":[{say:"Half of it.",phase:"commentary"},{wait:"never"}],"Run it":[{run:"npm publish",output:"Sending",hold:"never"}]},steps:[{say:"The other half."}]},{settings:{continueThreadsAfterRestart:true}}),window=await w.open();
  const sent=await w.send(window,w.draft("m-1",w.project)),{threadId}=sent;await window.waitFor(frame=>frame.method==="item/completed"&&frame.params.item.type==="textSegment");
  const risky=await w.send(window,w.draft("m-2",w.project,{text:"Run it",permissionMode:"edits"}));await window.waitFor(frame=>frame.method==="item/commandExecution/outputDelta");
  await w.restart();const again=await w.open();await until(async()=>(await newest(again,threadId)).length===2&&(await newest(again,threadId))[0].status==="completed","the turn to go on");
  assert.deepEqual((await newest(again,threadId)).map(turn=>texts(turn).map(([,words])=>words)),[["The other half."],["Half of it."]]);
  const carried=(await w.requests("turn/start")).filter(entry=>entry.params.turnTrigger==="trebell-restart-continuation");assert.deepEqual(carried.map(entry=>[entry.params.threadId,entry.params.input]),[[threadId,[]]]);
  const [left,...more]=await newest(again,risky.threadId);assert.deepEqual([left.status,more],["cancelled",[]]);assert.match(left.error.message,/restart/i);
  await w.open();await new Promise(resolve=>setTimeout(resolve,300));assert.equal((await w.requests("turn/start")).filter(entry=>entry.params.turnTrigger==="trebell-restart-continuation").length,1);
});
