import assert from "node:assert/strict";
import test from "node:test";
import type { CompactionRecord } from "./records";
import { emptyTimeline, turnKey, type TimelineSlices } from "./store";
import { storedCompactionId, withCompacted, withCompactionEnd, withCompactionReadBack, withCompactionStarted, withSendCompaction, withSendStopped } from "./timeline";

// The compactions the window sees happen (CONV-COMPACT-01), as the store keeps them: one record each, under the key it started with,
// changed in place by its later events, placed after the thread's last turn when it started.

const THREAD = "th-41";
type Change = Partial<TimelineSlices>;
const apply = (state: TimelineSlices, ...changes: ((state: TimelineSlices) => Change)[]): TimelineSlices =>
  changes.reduce((working, change) => ({ ...working, ...change(working) }), state);
const records = (state: TimelineSlices): readonly CompactionRecord[] => state.compactions.byThread[THREAD] ?? [];
const brief = (state: TimelineSlices): string[] => records(state).map(record => `${record.key} ${record.state} after ${String(record.afterTurnId)}${record.id ? ` id ${record.id}` : ""}${record.reason ? `: ${record.reason}` : ""}`);

/** A store holding the thread's turns, in order. */
function withTurns(...turnIds: string[]): TimelineSlices {
  const state = emptyTimeline();
  const keys = turnIds.map(turnId => turnKey(THREAD, turnId));
  const byKey = Object.fromEntries(turnIds.map(turnId => [turnKey(THREAD, turnId), { id: turnId, threadId: THREAD, status: "completed" as const, startedAt: null, startedAtMs: null, completedAt: null, durationMs: null, error: null, model: null, modelLabel: null, permissionProfile: null, phase: null }]));
  return { ...state, turns: { byKey, byThread: { [THREAD]: keys } } };
}

test("the person's Compact runs after the thread's last turn, and thread/compacted ends it in place under its id; its answer after that changes nothing", () => {
  let state = apply(withTurns("tu-1", "tu-2"), s => withCompactionStarted(s, THREAD, "compact-1"));
  assert.deepEqual(brief(state), ["compact-1 running after tu-2"]);
  state = apply(state, s => withCompacted(s, THREAD, "native-compact-7a1"));
  assert.deepEqual(brief(state), ["compact-1 done after tu-2 id native-compact-7a1"]);
  const held = state.compactions;
  state = apply(state, s => withCompactionEnd(s, THREAD, "compact-1", { state: "done", id: "native-compact-7a1" }));
  assert.equal(state.compactions, held, "the same end again keeps the slice's object");
  assert.deepEqual(apply(state, s => withCompactionStarted(s, THREAD, "compact-1")).compactions, held, "a key held is not started twice");
});

test("a compaction another window ran is added done after the last turn, and each of another harness's, which name no id, has a key of its own", () => {
  let state = apply(withTurns("tu-1"), s => withCompacted(s, THREAD, "native-compact-1"));
  state = apply(state, s => withCompacted(s, THREAD, null));
  // A send's compaction that is taken away again must not let the next unnamed one take a key held.
  state = apply(state, s => withSendCompaction(s, "sub-1", THREAD, { state: "running" }), s => withSendCompaction(s, "sub-1", THREAD, { state: "skipped" }));
  state = apply(state, s => withCompacted(s, THREAD, null));
  assert.deepEqual(brief(state), ["compaction-native-compact-1 done after tu-1 id native-compact-1", "compacted-1 done after tu-1", "compacted-2 done after tu-1"]);
});

test("a send's compaction step: running starts it, done ends it, failed ends it with the step's notice, and skipped takes away one that started", () => {
  let state = apply(withTurns("tu-1"), s => withSendCompaction(s, "sub-1", THREAD, { state: "running" }));
  assert.deepEqual(brief(state), ["send-sub-1 running after tu-1"]);
  state = apply(state, s => withSendCompaction(s, "sub-1", THREAD, { state: "done" }));
  assert.deepEqual(brief(state), ["send-sub-1 done after tu-1"]);
  state = apply(state, s => withSendCompaction(s, "sub-2", THREAD, { state: "running" }), s => withSendCompaction(s, "sub-2", THREAD, { state: "failed", detail: { notice: "OpenAI refused the request." } }));
  assert.deepEqual(brief(state).at(-1), "send-sub-2 failed after tu-1: OpenAI refused the request.");
  state = apply(state, s => withSendCompaction(s, "sub-3", THREAD, { state: "running" }), s => withSendCompaction(s, "sub-3", THREAD, { state: "skipped" }));
  assert.equal(records(state).length, 2, "a skipped compaction ran nothing and leaves no divider");
  // A step that comes with no thread names nowhere to put its divider.
  assert.deepEqual(withSendCompaction(state, "sub-4", null, { state: "running" }), {});
});

test("thread/compacted ends the send's running compaction, and the step's done after it keeps it done under the server's id", () => {
  let state = apply(withTurns("tu-1", "tu-2"), s => withSendCompaction(s, "sub-1", THREAD, { state: "running" }), s => withCompacted(s, THREAD, "native-compact-8b2"));
  state = apply(state, s => withSendCompaction(s, "sub-1", THREAD, { state: "done" }));
  assert.deepEqual(brief(state), ["send-sub-1 done after tu-2 id native-compact-8b2"]);
});

test("a send that ends before its turn stops the compaction it ran, which never reads compacted; one that ended already stays as it ended", () => {
  let state = apply(withTurns("tu-1"), s => withSendCompaction(s, "sub-1", THREAD, { state: "running" }), s => withSendStopped(s, "sub-1", THREAD));
  assert.deepEqual(brief(state), ["send-sub-1 stopped after tu-1"]);
  state = apply(state, s => withSendCompaction(s, "sub-2", THREAD, { state: "running" }), s => withSendCompaction(s, "sub-2", THREAD, { state: "done" }), s => withSendStopped(s, "sub-2", THREAD));
  assert.deepEqual(brief(state).at(-1), "send-sub-2 done after tu-1");
});

test("a failed compaction's later end changes the same record, and a record the store does not hold is not made by an end", () => {
  let state = apply(withTurns("tu-1"), s => withCompactionStarted(s, THREAD, "compact-1"), s => withCompactionEnd(s, THREAD, "compact-1", { state: "failed", reason: "Refused." }));
  assert.deepEqual(brief(state), ["compact-1 failed after tu-1: Refused."]);
  state = apply(state, s => withCompactionEnd(s, THREAD, "compact-1", { state: "done", id: "native-compact-2" }));
  assert.deepEqual(brief(state), ["compact-1 done after tu-1 id native-compact-2"]);
  assert.deepEqual(withCompactionEnd(state, THREAD, "compact-9", { state: "done" }), {});
});

test("a thread read that names a latest compaction the window did not know ends the one it saw start, which ended while its answer was lost", () => {
  const meta = (id: string | null) => ({ providerMeta: id === null ? {} : { nativeCompaction: { id, throughTurnId: "tu-1", retainedTurnIds: [] } } });
  assert.equal(storedCompactionId(meta("native-compact-3")), "native-compact-3");
  assert.equal(storedCompactionId(meta(null)), null);
  assert.equal(storedCompactionId(null), null);
  let state = apply(withTurns("tu-1"), s => withCompactionStarted(s, THREAD, "compact-1"));
  assert.deepEqual(withCompactionReadBack(state, THREAD, "native-compact-2", "native-compact-2"), {}, "the same latest compaction says nothing new");
  assert.deepEqual(withCompactionReadBack(state, THREAD, "native-compact-2", null), {});
  state = apply(state, s => withCompactionReadBack(s, THREAD, "native-compact-2", "native-compact-3"));
  assert.deepEqual(brief(state), ["compact-1 done after tu-1 id native-compact-3"]);
  assert.deepEqual(withCompactionReadBack(state, THREAD, "native-compact-2", "native-compact-3"), {}, "an id the window holds is known");
});
