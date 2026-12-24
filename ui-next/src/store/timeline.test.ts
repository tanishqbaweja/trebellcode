import assert from "node:assert/strict";
import test from "node:test";
import type { ThreadFeedRecord, TimelineItem } from "../protocol/wire";
import { createTrebellStore, emptyTimeline, itemAt, itemKey, turnKey, type TimelineSlices } from "./store";
import { mergedOrder, withFeed, withItemFields, withItems, withSubmissionFailed, withSubmissionPhase, withTurnOrder, withTurnRecord } from "./timeline";

// The store's changes the timeline adapter makes (src/store/timeline.ts): each returns only the slices it changes, and a record or list
// that does not change keeps its object, so a selector of it sees no change.

const apply = (state: TimelineSlices, change: Partial<TimelineSlices>): TimelineSlices => ({ ...state, ...change });
const segment = (id: string, fields: Record<string, unknown> = {}): TimelineItem => ({ type: "textSegment", id, phase: null, text: "", reply: null, superseded: null, ...fields }) as TimelineItem;

test("the store starts with every timeline slice empty", () => {
  const state = createTrebellStore().getState();
  assert.deepEqual(
    { feed: state.feed, sync: state.sync, usage: state.usage, submissions: state.submissions, requests: state.requests },
    { feed: { records: {}, seq: null }, sync: { byThread: {} }, usage: { byThread: {} }, submissions: { byId: {} }, requests: { byId: {} } },
  );
});

test("a merged order adds each new key before the next key it came before, or last, and keeps the list's object when nothing is new", () => {
  const held = ["user", "s2"];
  assert.deepEqual(mergedOrder(held, ["s3"]), ["user", "s2", "s3"], "a started item goes last");
  assert.deepEqual(mergedOrder(held, ["user", "s1", "c1", "s2", "s3"]), ["user", "s1", "c1", "s2", "s3"], "a stored list's items go into their places");
  assert.deepEqual(mergedOrder(["s2", "c2"], ["s0", "s2"]), ["s0", "s2", "c2"]);
  assert.equal(mergedOrder(held, ["s2", "user"]), held, "nothing new: the same object");
});

test("an item's change replaces its own record only: the other items, the turn's list and the turns keep their objects", () => {
  let state = emptyTimeline();
  state = apply(state, withItems(state, "th-41", "tu-8", [segment("s1", { text: "One" }), segment("s2", { text: "Two" })], "insert"));
  const before = state;
  const tu8 = turnKey("th-41", "tu-8");
  const after = apply(state, withItemFields(state, [[tu8, itemKey("th-41", "tu-8", "s2"), { text: "Two and more" }]]));
  assert.equal(itemAt(after, tu8, itemKey("th-41", "tu-8", "s1")), itemAt(before, tu8, itemKey("th-41", "tu-8", "s1")));
  assert.notEqual(itemAt(after, tu8, itemKey("th-41", "tu-8", "s2")), itemAt(before, tu8, itemKey("th-41", "tu-8", "s2")));
  assert.equal(after.items.byThread["th-41"]?.[tu8]?.keys, before.items.byThread["th-41"]?.[tu8]?.keys);
  assert.equal(after.turns, before.turns);
  assert.deepEqual(withItemFields(state, [[tu8, itemKey("th-41", "tu-8", "nothing"), { text: "x" }]]), {}, "an item the store does not hold changes nothing");
  // An item inserted again as it is held changes nothing either.
  assert.deepEqual(withItems(after, "th-41", "tu-8", [segment("s1")], "insert"), {});
});

test("a flush of streamed text copies only the changed turn's map of items: the thread's other turns, the other threads and the turn's own list and times keep their objects (U1-5's review, finding 6)", () => {
  let state = emptyTimeline();
  for (const [threadId, turnId] of [["th-41", "tu-7"], ["th-41", "tu-8"], ["th-52", "tu-1"]] as const) {
    state = apply(state, withItems(state, threadId, turnId, [segment("s1", { text: "One" }), segment("s2", { text: "Two" })], "insert"));
  }
  const before = state;
  const tu8 = turnKey("th-41", "tu-8");
  const after = apply(state, withItemFields(state, [[tu8, itemKey("th-41", "tu-8", "s2"), { text: "Two and more" }]]));
  assert.notEqual(after.items.byThread["th-41"]?.[tu8]?.byKey, before.items.byThread["th-41"]?.[tu8]?.byKey, "the changed turn's map is new");
  assert.equal(after.items.byThread["th-41"]?.[turnKey("th-41", "tu-7")], before.items.byThread["th-41"]?.[turnKey("th-41", "tu-7")], "the thread's other turn keeps its object");
  assert.equal(after.items.byThread["th-52"], before.items.byThread["th-52"], "another thread keeps its object");
  assert.equal(after.items.byThread["th-41"]?.[tu8]?.keys, before.items.byThread["th-41"]?.[tu8]?.keys);
  assert.equal(after.items.byThread["th-41"]?.[tu8]?.times, before.items.byThread["th-41"]?.[tu8]?.times);
  assert.equal(Object.keys(after.items.byThread["th-41"]?.[tu8]?.byKey ?? {}).length, 2, "the copy holds the turn's two items, not the store's six");
});

test("an item's first frame makes its turn known, after the thread's other turns", () => {
  let state = emptyTimeline();
  state = apply(state, withItems(state, "th-41", "tu-7", [segment("s1")], "insert"));
  state = apply(state, withItems(state, "th-41", "tu-8", [segment("s1")], "insert"));
  assert.deepEqual(state.turns.byThread["th-41"], [turnKey("th-41", "tu-7"), turnKey("th-41", "tu-8")]);
  assert.equal(state.turns.byKey[turnKey("th-41", "tu-8")]?.status, "inProgress");
  assert.notEqual(itemKey("th-41", "tu-7", "s1"), itemKey("th-41", "tu-8", "s1"), "the same item id in two turns names two items");
});

test("a page of a thread's newest turns puts each turn the store lacks in its place among those it holds, and the list keeps its object when none is new", () => {
  let state = emptyTimeline();
  state = apply(state, withTurnRecord(state, "th-41", { id: "tu-8", status: "inProgress", items: [] }));
  const order = withTurnOrder(state, "th-41", ["tu-6", "tu-7", "tu-8", "tu-9"]).turns?.byThread["th-41"];
  assert.deepEqual(order, ["tu-6", "tu-7", "tu-8", "tu-9"].map(id => turnKey("th-41", id)), "older turns before the one held, a newer one after it");
  assert.deepEqual(withTurnOrder(state, "th-41", ["tu-8"]), {}, "nothing new: no change");
  assert.deepEqual(withTurnOrder(state, "th-52", []), {}, "an empty page of a thread the store does not hold changes nothing");
});

test("a turn's items are whole only once its end comes with them all: a running turn, and an end without them, may lack items (CONV-ERROR-01)", () => {
  let state = emptyTimeline();
  const whole = (): boolean | undefined => state.turns.byKey[turnKey("th-41", "tu-8")]?.itemsWhole;
  state = apply(state, withItems(state, "th-41", "tu-8", [segment("s1")], "insert"));
  assert.equal(whole(), false, "a turn known from an item first runs");
  state = apply(state, withTurnRecord(state, "th-41", { id: "tu-8", status: "inProgress", items: [] }));
  assert.equal(whole(), false);
  state = apply(state, withTurnRecord(state, "th-41", { id: "tu-8", status: "completed", items: [] }, { ended: true }));
  assert.equal(whole(), false, "an end that did not give every item");
  state = apply(state, withTurnRecord(state, "th-41", { id: "tu-8", status: "completed", items: [] }, { ended: true, whole: true }));
  assert.equal(whole(), true);
  state = apply(state, withTurnRecord(state, "th-41", { id: "tu-8", status: "inProgress", items: [] }));
  assert.equal(whole(), false, "a turn run again after a restart runs again");
});

test("CONV-MSG-01: a turn's stored note repairs a completed steer and survives an older item completion", () => {
  const threadId = "th-41", turnId = "tu-9", key = turnKey(threadId, turnId);
  const first: TimelineItem = { type: "userMessage", id: "user-9", content: [{ type: "text", text: "Check the files" }] };
  const steer: TimelineItem = { type: "userMessage", id: "steer-9", clientId: "c-9", content: [{ type: "text", text: "Also check the docs" }] };
  const marked = { ...steer, notSent: "Not sent: the message was still waiting." };
  const empty = emptyTimeline();
  const held = apply(empty, withItems(empty, threadId, turnId, [first, steer], "replace"));
  const read = apply(held, withItems(held, threadId, turnId, [first, marked], "insert", { replaceHeld: () => false }));
  const replay = apply(read, withItems(read, threadId, turnId, [steer], "replace"));
  for (const state of [read, replay]) {
    assert.deepEqual(itemAt(state, key, itemKey(threadId, turnId, steer.id)), { ...marked, threadId, turnId });
    assert.equal(state.items.byThread[threadId]?.[key]?.keys, held.items.byThread[threadId]?.[key]?.keys);
    assert.equal(itemAt(state, key, itemKey(threadId, turnId, first.id)), itemAt(held, key, itemKey(threadId, turnId, first.id)));
  }
});

test("a superseded segment keeps its mark when a later copy without it comes, and its reply stays null (WIRE-SEGMENT-02)", () => {
  let state = emptyTimeline();
  state = apply(state, withItems(state, "th-41", "tu-9", [segment("s2", { phase: "final", text: "The offsets count from the line's start.", superseded: { reason: "replaced" } })], "replace"));
  for (const mode of ["replace", "merge"] as const) {
    const next = apply(state, withItems(state, "th-41", "tu-9", [segment("s2", { phase: "final", text: "The offsets count from the line's start.", reply: { itemId: "assistant-tu-9", offset: 0 } })], mode));
    const item = itemAt(next, turnKey("th-41", "tu-9"), itemKey("th-41", "tu-9", "s2")) as unknown as Record<string, unknown>;
    assert.deepEqual(item["superseded"], { reason: "replaced" }, mode);
    assert.equal(item["reply"], null, mode);
  }
});

const record = (id: string, seq: number, activityAtMs: number, fields: Partial<ThreadFeedRecord> = {}): ThreadFeedRecord => ({
  id,
  harness: "native",
  runtimeInstanceId: "native-default",
  title: id,
  project: null,
  section: { kind: "general", name: null },
  snoozedUntil: null,
  archived: false,
  parentThreadId: null,
  run: "idle",
  pending: null,
  lastError: null,
  unseen: null,
  attention: null,
  activityAtMs,
  pullRequests: [],
  seq,
  ...fields,
});

test("the feed keeps each thread's record with the highest seq, takes out the removed ones, and orders by activity, then id descending (WIRE-FEED-01, WIRE-FEED-02)", () => {
  let state = emptyTimeline();
  state = apply(state, withFeed(state, [record("th-a", 10, 100), record("th-b", 11, 300), record("th-c", 12, 100)], [], 12, { replace: true }));
  assert.deepEqual(state.threads.order, ["th-b", "th-c", "th-a"]);
  assert.equal(state.feed.seq, 12);
  // An older record of th-b (a page read before the change) does not replace the newer one.
  state = apply(state, withFeed(state, [record("th-b", 9, 50, { run: "working" })], [], 9));
  assert.equal(state.feed.records["th-b"]?.run, "idle");
  assert.equal(state.feed.seq, 12, "the feed's position does not go back");
  // A pin or a seen mark changes a record but not the activity, so the order holds and keeps its object.
  const order = state.threads.order;
  state = apply(state, withFeed(state, [record("th-a", 13, 100, { section: { kind: "pinned", name: null } })], ["th-c"], 13));
  assert.deepEqual(state.threads.order, ["th-b", "th-a"]);
  assert.notEqual(state.threads.order, order, "th-c is gone");
  const kept = state.threads.order;
  state = apply(state, withFeed(state, [record("th-a", 14, 100, { unseen: null })], [], 14));
  assert.equal(state.threads.order, kept);
  // A full list stands for the feed: a record it leaves out goes.
  state = apply(state, withFeed(state, [record("th-a", 20, 100)], [], 20, { replace: true }));
  assert.deepEqual(Object.keys(state.feed.records), ["th-a"]);
});

test("a submission's steps end it when its turn, queue or steer step is done; a failure keeps its reason, error and draft (WIRE-SUBMIT-02, WIRE-SUBMIT-04)", () => {
  let state = emptyTimeline();
  for (const [step, phase] of [["thread", "running"], ["thread", "done"], ["checkpoint", "running"], ["turn", "running"]] as const) {
    state = apply(state, withSubmissionPhase(state, { submissionId: "sub-2b07", step, state: phase, atMs: 1, ...(step === "thread" && phase === "done" ? { threadId: "th-52" } : {}) }));
  }
  assert.equal(state.submissions.byId["sub-2b07"]?.state, "running");
  assert.deepEqual(state.submissions.byId["sub-2b07"]?.steps.map(item => `${item.step}:${item.state}`), ["thread:done", "checkpoint:running", "turn:running"]);
  state = apply(state, withSubmissionPhase(state, { submissionId: "sub-2b07", step: "turn", state: "done", threadId: "th-52", turnId: "tu-1", atMs: 2 }));
  assert.deepEqual({ state: state.submissions.byId["sub-2b07"]?.state, threadId: state.submissions.byId["sub-2b07"]?.threadId, turnId: state.submissions.byId["sub-2b07"]?.turnId }, { state: "done", threadId: "th-52", turnId: "tu-1" });
  const draft = { text: "Add a test", attachments: [], contextChips: [] };
  state = apply(state, withSubmissionFailed(state, { submissionId: "sub-1f9a", threadId: "th-41", reason: "refused", error: { code: "files-missing", message: "2 attached files are gone.", files: ["log.txt"] }, draft }));
  assert.deepEqual(state.submissions.byId["sub-1f9a"]?.failure, { reason: "refused", code: "files-missing", message: "2 attached files are gone.", files: ["log.txt"] });
  assert.deepEqual(state.submissions.byId["sub-1f9a"]?.draft, draft);
});
