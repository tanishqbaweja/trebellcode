import assert from "node:assert/strict";
import test from "node:test";
import { CONVERSATION_SEQUENCES, OUT_OF_DATE_TEXTS } from "../player/conversation-sequences";
import { FramePlayer, type FrameSequence } from "../player/frame-player";
import { NEWEST_TURNS, THREAD, TIMELINE_FEATURES, TU_7 } from "../player/sequences";
import { createTrebellStore, itemAt, itemKey, turnKey, type TrebellStore } from "../store/store";
import { followShownThread } from "./follow-shown-thread";
import { threadRowsSelector } from "./rows";

// The shown thread is read again as soon as its copy turns out of date (CONV-SYNC-03 c; DECISIONS, U1-5's build question): the
// adapter marks a thread out of date and leaves the read to whatever shows the thread, which calls showThread again.

const settle = (): Promise<void> => new Promise(resolve => setImmediate(resolve));
const resumes = (player: FramePlayer): number => player.sent.filter(request => request.method === "thread/resume").length;

function start(sequence: FrameSequence, { follow = true }: { follow?: boolean } = {}) {
  const store = createTrebellStore();
  const player = new FramePlayer({ store, sequence, newestTurnsOnOpen: true, schedule: run => (run(), null), cancel: () => {} });
  const stop = follow ? followShownThread(store, player.adapter) : () => {};
  return { store, player, stop };
}
const sync = (store: TrebellStore): string | null => store.getState().sync.byThread[THREAD] ?? null;

test("CONV-SYNC-03 c: the shown thread marked out of date while its turn runs is read again at once, and its rows come from the server's copy", async () => {
  const sequence = CONVERSATION_SEQUENCES.outOfDate.live;
  const { store, player, stop } = start(sequence);
  // Up to the failed read of the item, whose failure marks the thread out of date.
  while (player.next() && !("answer" in (player.next() ?? {}) && player.next()?.at === 300)) {
    player.step();
    await settle();
  }
  assert.equal(sync(store), "current");
  assert.equal(resumes(player), 1);
  player.step();
  // The read again is asked in the same turn of the event loop as the mark, with no timer or frame between them: within the frame the
  // mark was written in. Only the promises the failed read settles run here.
  for (let turn = 0; turn < 20; turn += 1) await Promise.resolve();
  assert.equal(resumes(player), 2, "the shown thread is read again");
  while (player.step()) await settle();
  assert.equal(sync(store), "current");
  const segment = itemAt(store.getState(), turnKey(THREAD, "tu-8"), itemKey(THREAD, "tu-8", "segment-tu-8-1")) as { text?: string } | undefined;
  assert.equal(segment?.text, OUT_OF_DATE_TEXTS.whole, "the row's text is the server's");
  assert.deepEqual(
    threadRowsSelector(THREAD)(store.getState()).map(row => row.kind),
    ["message", "turnLine", "text", "message", "turnLine", "text", "live"],
    "tu-7's message, fold line and reply, its commentary and step folded, then tu-8's message, working line, commentary and live tool line",
  );
  stop();
});

test("without the watcher the out of date copy stays out of date: nothing reads it again", async () => {
  const { store, player } = start(CONVERSATION_SEQUENCES.outOfDate.live, { follow: false });
  while (player.step()) await settle();
  assert.equal(resumes(player), 1);
  assert.equal(sync(store), "outOfDate");
});

test("a thread that is not shown is not read when its copy turns out of date, and a thread whose own read failed is not read in a loop", async () => {
  const sequence: FrameSequence = [
    { at: 0, connection: "ready", features: TIMELINE_FEATURES },
    { at: 1, show: THREAD },
    { at: 2, answer: { method: "thread/resume", params: { threadId: THREAD }, result: { thread: { id: THREAD, runtime: "native", status: { type: "idle" } } } } },
    // The newest turns cannot be read, so the read leaves the copy out of date.
    { at: 3, answer: { method: "thread/turns/list", params: NEWEST_TURNS, error: { code: -32000, message: "The thread's store could not be read." } } },
    // A delta for another thread's item the window never saw marks that thread out of date.
    { at: 4, frame: { method: "item/agentMessage/delta", params: { threadId: "th-77", turnId: "tu-2", itemId: "segment-tu-2-1", offset: 0, delta: "Another thread" } } },
  ];
  const { store, player, stop } = start(sequence);
  while (player.step()) await settle();
  await settle();
  assert.equal(sync(store), "outOfDate");
  assert.equal(store.getState().sync.byThread["th-77"], "outOfDate");
  assert.equal(resumes(player), 1, "read once, as it showed");
  assert.ok(!player.sent.some(request => (request.params as { threadId?: string }).threadId === "th-77"), "the thread not shown is not read");
  stop();
});

test("a drop marks the shown thread out of date with no read while the socket is down, and the reconnect reads it once", async () => {
  const sequence: FrameSequence = [
    { at: 0, connection: "ready", features: TIMELINE_FEATURES },
    { at: 1, show: THREAD },
    { at: 2, answer: { method: "thread/resume", params: { threadId: THREAD }, result: { thread: { id: THREAD, runtime: "native", status: { type: "idle" } } } } },
    { at: 3, answer: { method: "thread/turns/list", params: NEWEST_TURNS, result: { data: [TU_7], nextCursor: null } } },
    { at: 4, connection: "dropped" },
    { at: 5, connection: "ready", features: TIMELINE_FEATURES },
    { at: 6, answer: { method: "thread/resume", params: { threadId: THREAD }, result: { thread: { id: THREAD, runtime: "native", status: { type: "idle" } } } } },
    { at: 7, answer: { method: "thread/turns/list", params: NEWEST_TURNS, result: { data: [TU_7], nextCursor: null } } },
  ];
  const { store, player, stop } = start(sequence);
  const seen: number[] = [];
  while (player.step()) {
    await settle();
    seen.push(resumes(player));
  }
  assert.deepEqual(seen, [0, 1, 1, 1, 1, 2, 2, 2], "no read while down; the reconnect's own read once");
  assert.equal(sync(store), "current");
  stop();
});

test("once stopped, the watcher reads nothing", async () => {
  const { store, player, stop } = start(CONVERSATION_SEQUENCES.outOfDate.live);
  stop();
  while (player.step()) await settle();
  assert.equal(resumes(player), 1);
  assert.equal(sync(store), "outOfDate");
});
