// Codex refuses a goal's objective of more than 4,000 characters, counted as it counts them. Trebell cut a longer one to 4,000 UTF-16
// units without a word (while the goal's first turn carried it whole), and could cut one Codex holds when it was made of characters
// that take two units. Now a longer objective is refused before anything reaches Codex, saying both numbers, and only Trebell's own
// record of something longer (a delegated task's goal) is cut, by characters. The server runs in mock mode with a fake Codex
// app-server (fixtures/codex-gui-fake.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { codexGoalObjectiveTooLong, codexGoalRecord } from "../src/codex-goal.mjs";
import { normalizeGoal } from "../src/goal-state.mjs";
import { startCodexGui } from "./fixtures/codex-gui-fake.mjs";

const ROCKETS=n=>"\u{1F680}".repeat(n);

test("an objective over 4,000 characters, as Codex counts them, is refused with both numbers",()=>{
  assert.equal(codexGoalObjectiveTooLong("x".repeat(4000)),"");
  assert.equal(codexGoalObjectiveTooLong("  "+"x".repeat(4000)+"\n"),"","white space around it is not the objective");
  assert.equal(codexGoalObjectiveTooLong(ROCKETS(4000)),"","characters that take two UTF-16 units count once");
  assert.equal(codexGoalObjectiveTooLong("x".repeat(4001)),"This goal is 4,001 characters long, and Codex takes a goal of at most 4,000. Shorten it and set it again.");
  assert.equal(codexGoalObjectiveTooLong(ROCKETS(12_345)),"This goal is 12,345 characters long, and Codex takes a goal of at most 4,000. Shorten it and set it again.");
});

test("a goal Codex holds is never cut in Trebell's record, and a longer record of Trebell's own is cut by characters",()=>{
  const held=codexGoalRecord({objective:ROCKETS(4000),status:"active",createdAt:1,updatedAt:2},{threadId:"t"});
  assert.equal(held.objective,ROCKETS(4000),"4,000 characters that are 8,000 units stay whole");
  const task="a".repeat(3999)+ROCKETS(10);
  const record=normalizeGoal({threadId:"child",patch:{objective:task}});
  assert.equal(record.objective,"a".repeat(3999)+ROCKETS(1),"cut at 4,000 characters, never inside one");
});

test("a Codex goal set with a longer objective is refused before any goal request reaches Codex",async()=>{
  const fixture=await startCodexGui("trebell-goal-length-"),{upstream}=fixture,threadId="long-goal-thread";
  try{
    await fixture.thread(threadId);
    const window=await fixture.window();await window.request("initialize",{clientInfo:{name:"goal-length"}});
    await assert.rejects(window.request("thread/goal/set",{threadId,objective:"x".repeat(4001),status:"active"}),{message:"This goal is 4,001 characters long, and Codex takes a goal of at most 4,000. Shorten it and set it again.",code:-32602});
    assert.deepEqual(upstream.requests.map(item=>item.method).filter(method=>method.startsWith("thread/goal/")),[],"Codex was not asked anything");
    // One that fits goes to Codex whole.
    const goal=(await window.request("thread/goal/set",{threadId,objective:ROCKETS(4000),status:"active"})).goal;
    assert.equal(upstream.calls("thread/goal/set")[0].params.objective,ROCKETS(4000));
    assert.equal(goal.objective,ROCKETS(4000));
  }finally{await fixture.close()}
});
