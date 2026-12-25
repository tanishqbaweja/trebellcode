import assert from "node:assert/strict";
import test from "node:test";
import { threadAccess } from "../composer/thread-picks";
import { DraftStore, NEW_DRAFT_KEY, threadDraftKey } from "../composer/drafts";
import { giveBackEndedDrafts } from "../composer/sent-drafts";
import { composerSendId } from "../composer/turn-state";
import { FramePlayer, type FrameSequence, type FrameStep } from "../player/frame-player";
import {
  ALL_FEATURES,
  APPROVAL,
  APPROVAL_REQUEST,
  ENDED_DURING_DROP,
  ENDED_TURN,
  NATIVE_TEXTS,
  NATIVE_TURN,
  NEWEST_TURNS,
  OUT_OF_ORDER,
  OUT_OF_ORDER_TEXTS,
  RECONNECT_GAP,
  RECONNECT_PIECES,
  RECONNECT_TEXTS,
  REPLACED_ATTEMPT,
  REPLACED_TEXTS,
  segment,
  THREAD,
  TIMELINE_FEATURES,
  TU_7,
} from "../player/sequences";
import { createTrebellStore, itemAt, itemKey, itemTimesAt, selectItem, selectItemKeys, selectThreadOrder, selectTurn, selectTurnKeys, turnKey, type TrebellState, type TrebellStore } from "../store/store";
import { withSendStarted, withTurnRecord } from "../store/timeline";
import type { SubmitParams } from "../protocol/wire";
import { RpcAnswerError, RpcUnansweredError } from "../socket/agent-socket";
import { placeDelta } from "./offset-rule";
import { TimelineAdapter } from "./timeline-adapter";

// The timeline adapter (WIRE-RESYNC-01, WIRE-RESYNC-02, WIRE-SEGMENT-02) over the hand-written sequences of 15-wire's examples
// (src/player/sequences.ts), played by the frame player into a store of their own. The animation frame is the test's own: a flush waits
// for it, so a test sees what one frame writes.

/** An animation frame the test runs: the adapter's flush waits in it until run() is called. */
function testFrames() {
  const queue: (() => void)[] = [];
  return {
    schedule: (run: () => void): unknown => {
      queue.push(run);
      return run;
    },
    cancel: (handle: unknown): void => {
      const at = queue.indexOf(handle as () => void);
      if (at >= 0) queue.splice(at, 1);
    },
    /** Runs the frame: every flush waiting in it. Returns how many ran. */
    run: (): number => {
      const due = queue.splice(0);
      for (const run of due) run();
      return due.length;
    },
    get waiting(): number {
      return queue.length;
    },
  };
}

// Lets the answers the player gave reach the adapter: they come as promises, as a socket's do.
const settle = (): Promise<void> => new Promise(resolve => setImmediate(resolve));

interface Played {
  readonly store: TrebellStore;
  readonly player: FramePlayer;
  readonly frames: ReturnType<typeof testFrames>;
}

/** Plays a sequence a step at a time, running the frame after each; after: called once a step and its frame have been taken in. */
async function play(sequence: FrameSequence, after?: (step: FrameStep, played: Played) => void): Promise<Played> {
  const store = createTrebellStore();
  const frames = testFrames();
  const player = new FramePlayer({ store, sequence, schedule: frames.schedule, cancel: frames.cancel });
  const played = { store, player, frames };
  for (let step = player.next(); step; step = player.next()) {
    player.step();
    await settle();
    frames.run();
    after?.(step, played);
  }
  return played;
}

const field = (state: TrebellState, turnId: string, itemId: string, name: string): unknown =>
  (itemAt(state, turnKey(THREAD, turnId), itemKey(THREAD, turnId, itemId)) as unknown as Record<string, unknown> | undefined)?.[name];
const text = (state: TrebellState, turnId: string, itemId: string): unknown => field(state, turnId, itemId, "text");
const itemIds = (state: TrebellState, turnId: string): string[] => (state.items.byThread[THREAD]?.[turnKey(THREAD, turnId)]?.keys ?? []).map(key => (JSON.parse(key) as string[])[2] ?? "");
const reads = (player: FramePlayer): string[] => player.sent.filter(sent => sent.method === "trebell/item/read").map(sent => (sent.params as { itemId: string }).itemId);
const isDelta = (step: FrameStep): step is FrameStep & { frame: { method: string; params: { turnId: string; itemId: string } } } => "frame" in step && /Delta$|\/delta$/.test(step.frame.method);

test("the offset rule appends a delta where the held text ends, drops one it holds, and reads the item for any other (WIRE-RESYNC-01)", () => {
  assert.equal(placeDelta(10, 10, 5), "append", "a: at the end");
  assert.equal(placeDelta(10, 4, 6), "drop", "b: inside the held text");
  assert.equal(placeDelta(10, 0, 10), "drop", "a repeat of the whole text");
  assert.equal(placeDelta(10, 14, 3), "read", "c: past the end");
  assert.equal(placeDelta(10, 8, 5), "read", "inside the held text and going past it");
  assert.equal(placeDelta(0, 0, 0), "append");
  assert.equal(placeDelta(10, -1, 2), "read", "an offset that is no length");
  assert.equal(placeDelta(10, 1.5, 2), "read");
});

test("a Native turn builds its items in the order they started: commentary, a tool, commentary, a command and the final reply", async () => {
  const { store, player } = await play(NATIVE_TURN);
  const state = store.getState();
  assert.deepEqual(itemIds(state, "tu-8"), ["user-tu-8", "segment-tu-8-1", "call_a2", "segment-tu-8-2", "call_b7", "segment-tu-8-3"]);
  assert.deepEqual(
    ["segment-tu-8-1", "segment-tu-8-2", "segment-tu-8-3"].map(id => [text(state, "tu-8", id), field(state, "tu-8", id, "phase")]),
    [
      [NATIVE_TEXTS.first, "commentary"],
      [NATIVE_TEXTS.second, "commentary"],
      [NATIVE_TEXTS.reply, "final"],
    ],
  );
  assert.deepEqual(field(state, "tu-8", "segment-tu-8-3", "reply"), { itemId: "assistant-tu-8", offset: 0 });
  assert.equal(field(state, "tu-8", "call_b7", "aggregatedOutput"), NATIVE_TEXTS.output, "the command's output: streamed, then replaced whole by the progress frame, then streamed on");
  assert.equal(field(state, "tu-8", "call_b7", "exitCode"), 0);
  assert.equal(field(state, "tu-8", "call_a2", "status"), "completed");
  const turn = selectTurn(turnKey(THREAD, "tu-8"))(state);
  assert.equal(turn?.status, "completed");
  assert.equal(turn?.phase, null, "the turn's end ends its phase");
  assert.equal(state.usage.byThread[THREAD]?.usage.total.totalTokens, 18240);
  assert.deepEqual(player.sent, [], "every delta came in its place, so nothing was read again");
});

test("a turn's phases follow its frames: each replaces the one before and the turn's end ends it (WIRE-PHASE-01)", async () => {
  const seen: (string | null)[] = [];
  await play(NATIVE_TURN, (step, { store }) => {
    if ("frame" in step && (step.frame.method === "trebell/turn/phase" || step.frame.method === "turn/completed")) {
      const phase = selectTurn(turnKey(THREAD, "tu-8"))(store.getState())?.phase ?? null;
      seen.push(phase ? `${phase.kind}${phase.kind === "model-call" ? ` ${phase.call}` : ""}` : null);
    }
  });
  assert.deepEqual(seen, ["model-call 1", "working", "model-call 2", "working", "model-call 3", null]);
});

test("streamed text waits outside the store and is written at most once a frame, every item that grew in one change", async () => {
  const store = createTrebellStore();
  const frames = testFrames();
  const player = new FramePlayer({ store, sequence: NATIVE_TURN, schedule: frames.schedule, cancel: frames.cancel });
  // Up to the first segment's start, taking each frame as it comes.
  while (player.next() && !(isDelta(player.next() as FrameStep))) {
    player.step();
    await settle();
    frames.run();
  }
  const key = itemKey(THREAD, "tu-8", "segment-tu-8-1");
  let changes = 0;
  const stop = store.subscribe(() => (changes += 1));
  player.step();
  player.step();
  assert.equal(text(store.getState(), "tu-8", "segment-tu-8-1"), "", "the two deltas wait for the frame");
  assert.equal(changes, 0, "and the store has not changed");
  assert.equal(frames.waiting, 1, "one flush waits for the frame, for both");
  frames.run();
  assert.equal(text(store.getState(), "tu-8", "segment-tu-8-1"), NATIVE_TEXTS.first);
  assert.equal(changes, 1, "the frame writes both deltas in one change");
  assert.equal(frames.run(), 0, "and nothing waits after it");
  stop();
  assert.ok(itemAt(store.getState(), turnKey(THREAD, "tu-8"), key));
});

// What useTrebell does for a component (zustand's useStore, through React's useSyncExternalStore): after every change of the store it
// runs the component's selector, and the component draws again only when the value differs from the one it drew with (Object.is).
function watch<T>(store: TrebellStore, selector: (state: TrebellState) => T): { draws: number } {
  let value = selector(store.getState());
  const watcher = { draws: 0 };
  store.subscribe(state => {
    const next = selector(state);
    if (Object.is(next, value)) return;
    value = next;
    watcher.draws += 1;
  });
  return watcher;
}

test("each delta wakes the subscriber of its own item once and no other: no other item, no list of items or turns, no turn and no thread order (PERF-P1)", async () => {
  const store = createTrebellStore();
  const frames = testFrames();
  const player = new FramePlayer({ store, sequence: NATIVE_TURN, schedule: frames.schedule, cancel: frames.cancel });
  const items = new Map<string, { draws: number }>();
  const lists = [
    watch(store, selectItemKeys(THREAD, "tu-8")),
    watch(store, selectTurnKeys(THREAD)),
    watch(store, selectTurn(turnKey(THREAD, "tu-8"))),
    watch(store, selectThreadOrder),
  ];
  const checked: string[] = [];
  for (let step = player.next(); step; step = player.next()) {
    player.step();
    await settle();
    // A row subscribes to its item as soon as the item is listed.
    for (const key of store.getState().items.byThread[THREAD]?.[turnKey(THREAD, "tu-8")]?.keys ?? []) if (!items.has(key)) items.set(key, watch(store, selectItem(THREAD, "tu-8", (JSON.parse(key) as string[])[2] ?? "")));
    const before = new Map([...items].map(([key, watcher]) => [key, watcher.draws]));
    const listsBefore = lists.map(watcher => watcher.draws);
    frames.run();
    if (!isDelta(step)) continue;
    const own = itemKey(THREAD, step.frame.params.turnId, step.frame.params.itemId);
    for (const [key, watcher] of items) assert.equal(watcher.draws - (before.get(key) ?? 0), key === own ? 1 : 0, `${step.frame.method} at ${step.at} ms woke ${key}`);
    assert.deepEqual(lists.map((watcher, index) => watcher.draws - (listsBefore[index] ?? 0)), [0, 0, 0, 0], `${step.frame.method} at ${step.at} ms woke a list, the turn or the thread order`);
    checked.push(own);
  }
  assert.equal(checked.length, 10, "every delta of the turn was checked");
  assert.equal(new Set(checked).size, 4, "the deltas of three segments and a command");
});

test("an approval waits on the person in the store until it is resolved, while the call's row and the feed say so", async () => {
  const marks: Record<string, unknown>[] = [];
  const { store, player } = await play(APPROVAL, (step, { store }) => {
    const state = store.getState();
    if (step.at === 905) assert.equal(field(state, "tu-9", "call_b8", "awaitingApproval"), true, "the call's row says its card waits");
    if (step.at === 915) {
      assert.deepEqual(Object.keys(state.requests.byId), ["agent-23"]);
      assert.deepEqual(state.requests.byId["agent-23"], { id: "agent-23", method: "item/tool/requestApproval", threadId: THREAD, params: APPROVAL_REQUEST.params });
      const record = state.feed.records[THREAD];
      marks.push({ pending: record?.pending, attention: record?.attention?.kind, seq: state.feed.seq });
    }
    if (step.at === 4000) assert.deepEqual(state.requests.byId, {}, "resolved in another window, it no longer waits here");
    if (step.at === 4010) marks.push({ pending: state.feed.records[THREAD]?.pending, seq: state.feed.seq });
  });
  assert.deepEqual(marks, [
    { pending: "approval", attention: "needs-you", seq: 4411 },
    { pending: null, seq: 4412 },
  ]);
  const state = store.getState();
  assert.equal(field(state, "tu-9", "call_b8", "status"), "completed");
  assert.equal(field(state, "tu-9", "call_b8", "awaitingApproval"), false);
  assert.equal(state.feed.records[THREAD]?.run, "idle");
  assert.deepEqual(state.threads.order, [THREAD]);
  assert.deepEqual(player.sent.map(sent => sent.method), ["trebell/threads/list"], "the feed is read once the socket is ready");
});

test("a replaced attempt keeps its place under its mark, and the turn ends with one final segment that is not superseded (WIRE-SEGMENT-02, WIRE-SEGMENT-03)", async () => {
  const { store, player } = await play(REPLACED_ATTEMPT);
  const state = store.getState();
  assert.deepEqual(itemIds(state, "tu-9"), ["user-tu-9", "segment-tu-9-1", "segment-tu-9-2", "segment-tu-9-3"]);
  const segments = ["segment-tu-9-1", "segment-tu-9-2", "segment-tu-9-3"].map(id => ({
    text: text(state, "tu-9", id),
    phase: field(state, "tu-9", id, "phase"),
    reply: field(state, "tu-9", id, "reply"),
    superseded: field(state, "tu-9", id, "superseded"),
  }));
  assert.deepEqual(segments, [
    { text: REPLACED_TEXTS.restarted, phase: "commentary", reply: null, superseded: { reason: "restart" } },
    { text: REPLACED_TEXTS.replaced, phase: "final", reply: null, superseded: { reason: "replaced" } },
    { text: REPLACED_TEXTS.reply, phase: "final", reply: { itemId: "assistant-tu-9", offset: 0 }, superseded: null },
  ]);
  assert.equal(segments.filter(item => item.phase === "final" && item.superseded === null).length, 1);
  // A later copy of a replaced segment without its mark (a repeat of an earlier frame) changes nothing of the mark.
  player.adapter.receive({
    method: "item/completed",
    params: { threadId: THREAD, turnId: "tu-9", item: segment("segment-tu-9-2", { phase: "final", text: REPLACED_TEXTS.replaced, reply: { itemId: "assistant-tu-9", offset: 0 } }), completedAtMs: 1 },
  });
  assert.deepEqual(field(store.getState(), "tu-9", "segment-tu-9-2", "superseded"), { reason: "replaced" });
  assert.equal(field(store.getState(), "tu-9", "segment-tu-9-2", "reply"), null, "its text is still no part of the reply");
});

test("after a reconnect the window reads the open thread, then the feed, holds the frames that come meanwhile and applies them by the offset rule (WIRE-RESYNC-02)", async () => {
  const seen: Record<string, unknown>[] = [];
  let sentAtReconnect = 0;
  const { store, player } = await play(RECONNECT_GAP, (step, { store, player }) => {
    const state = store.getState();
    const now = { at: step.at, text: text(state, "tu-8", "segment-tu-8-2"), sync: state.sync.byThread[THREAD], requests: Object.keys(state.requests.byId) };
    if ([150, 300, 500, 901, 905, 910, 911, 912].includes(step.at)) seen.push(now);
    if (step.at === 500) sentAtReconnect = player.sent.length;
  });
  assert.deepEqual(seen, [
    { at: 150, text: RECONNECT_TEXTS.beforeDrop, sync: "current", requests: [] },
    { at: 300, text: RECONNECT_TEXTS.beforeDrop, sync: "current", requests: ["agent-23"] },
    // The drop: the approval goes with the socket, and the thread's copy may miss frames.
    { at: 500, text: RECONNECT_TEXTS.beforeDrop, sync: "outOfDate", requests: [] },
    // Asked again under its id, once.
    { at: 901, text: RECONNECT_TEXTS.beforeDrop, sync: "reading", requests: ["agent-23"] },
    // The pieces that come before the reads are answered wait.
    { at: 905, text: RECONNECT_TEXTS.beforeDrop, sync: "reading", requests: ["agent-23"] },
    { at: 910, text: RECONNECT_TEXTS.beforeDrop, sync: "reading", requests: ["agent-23"] },
    { at: 911, text: RECONNECT_TEXTS.beforeDrop, sync: "reading", requests: ["agent-23"] },
    // Both answered: the resume's text, the piece it held dropped and the one after it appended.
    { at: 912, text: RECONNECT_PIECES.slice(0, 5).join(""), sync: "current", requests: ["agent-23"] },
  ]);
  assert.deepEqual(player.sent.slice(sentAtReconnect, sentAtReconnect + 2).map(sent => sent.method), ["thread/resume", "trebell/threads/list"], "the open thread first, then the feed");
  assert.deepEqual(reads(player), ["segment-tu-8-2"], "the piece that never came made one read");
  const state = store.getState();
  assert.equal(text(state, "tu-8", "segment-tu-8-2"), RECONNECT_TEXTS.whole, "each character once, as the server has it");
  assert.equal(field(state, "tu-8", "segment-tu-8-2", "phase"), "commentary");
  assert.deepEqual(itemIds(state, "tu-8"), ["user-tu-8", "segment-tu-8-1", "call_a2", "segment-tu-8-2"], "the live turn as the resume gave it");
  assert.equal(selectTurn(turnKey(THREAD, "tu-8"))(state)?.phase?.kind, "model-call", "with its phase");
  assert.equal(state.feed.records[THREAD]?.pending, "approval");
  assert.equal(state.sync.byThread[THREAD], "current");
});

test("out-of-order and repeated deltas: a repeat is dropped, a delta past the end makes one read while the overtaken one waits, a delta inside the text makes none", async () => {
  const marks: Record<string, unknown>[] = [];
  const { store, player } = await play(OUT_OF_ORDER, (step, { store, player }) => {
    if (!isDelta(step) && !("answer" in step)) return;
    marks.push({ at: step.at, text: text(store.getState(), "tu-8", "segment-tu-8-1"), reads: reads(player).length });
  });
  assert.deepEqual(marks.slice(0, 9), [
    { at: 3, text: undefined, reads: 0 },
    { at: 110, text: "I'll read", reads: 0 },
    { at: 120, text: "I'll read", reads: 0 },
    { at: 130, text: "I'll read", reads: 1 },
    { at: 140, text: "I'll read", reads: 1 },
    { at: 150, text: OUT_OF_ORDER_TEXTS.first, reads: 1 },
    { at: 160, text: OUT_OF_ORDER_TEXTS.first, reads: 1 },
    { at: 170, text: OUT_OF_ORDER_TEXTS.firstThen, reads: 1 },
    { at: 180, text: OUT_OF_ORDER_TEXTS.firstThen, reads: 2 },
  ]);
  const state = store.getState();
  assert.equal(text(state, "tu-8", "segment-tu-8-1"), OUT_OF_ORDER_TEXTS.firstWhole);
  // The delta that came before its item's start was read as the thread shows; the start then repeated what the window held.
  assert.equal(text(state, "tu-8", "segment-tu-8-2"), OUT_OF_ORDER_TEXTS.second);
  assert.deepEqual(itemIds(state, "tu-8"), ["user-tu-8", "segment-tu-8-1", "segment-tu-8-2"]);
  assert.deepEqual(reads(player), ["segment-tu-8-1", "segment-tu-8-1", "segment-tu-8-2"]);
  // The thread not shown: its delta is dropped and its copy marked out of date, to be read when it shows.
  assert.equal(state.sync.byThread["th-77"], "outOfDate");
  assert.deepEqual(state.items.byThread["th-77"]?.[turnKey("th-77", "tu-2")]?.keys, undefined);
  assert.equal(state.sync.byThread[THREAD], "current");
});

// The offset rule's own checks: a shown thread holding one open segment of 10 characters, then the steps a check adds.
const delta = (at: number, offset: number, piece: string, itemId = "segment-tu-8-2"): FrameStep => ({
  at,
  frame: { method: "item/agentMessage/delta", params: { threadId: THREAD, turnId: "tu-8", itemId, offset, delta: piece } },
});
const readAnswer = (at: number, itemText: string, itemId = "segment-tu-8-2"): FrameStep => ({
  at,
  answer: { method: "trebell/item/read", params: { itemId }, result: { item: segment(itemId, { text: itemText }), open: true, turnStatus: "inProgress" } },
});
const HOLDING_TEN: FrameSequence = [
  { at: 0, connection: "ready", features: TIMELINE_FEATURES },
  { at: 1, show: THREAD },
  { at: 2, answer: { method: "thread/resume", result: { thread: { id: THREAD, runtime: "native", status: { type: "active" } } } } },
  { at: 3, frame: { method: "item/started", params: { threadId: THREAD, turnId: "tu-8", item: segment("segment-tu-8-2"), startedAtMs: 1 } } },
  delta(4, 0, "0123456789"),
];
const held = (played: Played, itemId = "segment-tu-8-2"): unknown => text(played.store.getState(), "tu-8", itemId);

test("WIRE-RESYNC-01 a: given an item holding 10 characters, a delta at 10 is appended", async () => {
  const played = await play([...HOLDING_TEN, delta(10, 10, "abcd")]);
  assert.equal(held(played), "0123456789abcd");
  assert.deepEqual(reads(played.player), []);
});

test("WIRE-RESYNC-01 b: given the same item, a delta at 4 with 6 characters is dropped and nothing is read", async () => {
  const played = await play([...HOLDING_TEN, delta(10, 4, "456789")]);
  assert.equal(held(played), "0123456789");
  assert.deepEqual(reads(played.player), []);
});

test("WIRE-RESYNC-01 c: given the same item, a delta at 14 and then one at 23 make one read, both wait, and after the answer the text is the server's", async () => {
  const server = "0123456789abcdEFGHIJKLMNOPQRSTUVW";
  const seen: unknown[] = [];
  const played = await play([...HOLDING_TEN, delta(10, 14, "EFGHIJKLM"), delta(11, 23, "NOPQRSTUVW"), readAnswer(12, server)], (step, played) => {
    if (step.at >= 10) seen.push([held(played), reads(played.player).length]);
  });
  assert.deepEqual(seen, [
    ["0123456789", 1],
    ["0123456789", 1],
    [server, 1],
  ]);
});

test("WIRE-RESYNC-01 d: a delta for an item the window never saw start is read when its thread shows, and dropped, marking the thread out of date, when it does not", async () => {
  const shown = await play([...HOLDING_TEN, delta(10, 0, "Another segment", "segment-tu-8-3"), readAnswer(11, "Another segment, as the server has it", "segment-tu-8-3")]);
  assert.deepEqual(reads(shown.player), ["segment-tu-8-3"]);
  assert.equal(held(shown, "segment-tu-8-3"), "Another segment, as the server has it");
  assert.equal(shown.store.getState().sync.byThread[THREAD], "current");
  const hidden = await play([...HOLDING_TEN, { at: 10, show: null }, delta(11, 0, "Another segment", "segment-tu-8-3")]);
  assert.deepEqual(reads(hidden.player), []);
  assert.equal(held(hidden, "segment-tu-8-3"), undefined);
  assert.equal(hidden.store.getState().sync.byThread[THREAD], "outOfDate");
});

test("a read the server cannot answer leaves no item behind: a no-item answer drops the deltas that waited, and a lost socket marks the thread out of date", async () => {
  const noItem = await play([
    ...HOLDING_TEN,
    delta(10, 0, "A segment the server forgot", "segment-tu-8-9"),
    { at: 11, answer: { method: "trebell/item/read", params: { itemId: "segment-tu-8-9" }, error: { code: -32602, message: "This turn has no item segment-tu-8-9.", data: { reason: "no-item" } } } },
  ]);
  assert.equal(held(noItem, "segment-tu-8-9"), undefined);
  assert.equal(noItem.store.getState().sync.byThread[THREAD], "current", "the window's copy of the thread is as good as before");
  const lost = await play([...HOLDING_TEN, delta(10, 14, "EFGH"), { at: 11, connection: "dropped" }]);
  assert.equal(held(lost), "0123456789", "the delta that waited goes with the socket");
  assert.equal(lost.store.getState().sync.byThread[THREAD], "outOfDate");
});

test("frames that come before the socket is ready are the classic's, and are not applied", async () => {
  const store = createTrebellStore();
  const adapter = new TimelineAdapter({ store, transport: { request: () => Promise.reject(new Error("no server")) }, schedule: run => run(), cancel: () => {} });
  adapter.receive({ method: "turn/started", params: { threadId: THREAD, turn: { id: "tu-8", status: "inProgress", items: [] } } });
  assert.deepEqual(store.getState().turns.byKey, {});
  assert.equal(adapter.serverRequest({ ...APPROVAL_REQUEST }), false, "a request before the socket is ready is left to the socket, which refuses it");
  adapter.connected(TIMELINE_FEATURES);
  adapter.receive({ method: "turn/started", params: { threadId: THREAD, turn: { id: "tu-8", status: "inProgress", items: [] } } });
  assert.equal(selectTurn(turnKey(THREAD, "tu-8"))(store.getState())?.status, "inProgress");
  assert.equal(adapter.serverRequest({ id: "agent-30", method: "item/tool/call", params: { threadId: THREAD } }), false, "an app tool call is not one the store keeps");
});

test("with the timeline on, every frame and every read's result goes to the contract check; a classic window's frames do not", async () => {
  const checked: [unknown, string | null][] = [];
  const store = createTrebellStore();
  const adapter = new TimelineAdapter({
    store,
    transport: { request: async () => ({ thread: { id: THREAD, runtime: "native", status: { type: "idle" } } }) },
    schedule: run => run(),
    cancel: () => {},
    check: (message, method) => checked.push([message, method]),
  });
  adapter.connected([]);
  adapter.receive({ method: "thread/status/changed", params: { threadId: THREAD, status: { type: "idle" } } });
  assert.deepEqual(checked, [], "a window whose hello switched on nothing gets the classic's frames, which the contract does not describe");
  adapter.connected(TIMELINE_FEATURES);
  const frame = { method: "thread/status/changed", params: { threadId: THREAD, status: { type: "idle" } } };
  adapter.receive(frame);
  adapter.showThread(THREAD);
  await settle();
  assert.deepEqual(checked, [
    [frame, null],
    [{ id: 0, result: { thread: { id: THREAD, runtime: "native", status: { type: "idle" } } } }, "thread/resume"],
  ]);
});

// After a resume, a window that holds turns of the thread reads its newest turns too (WIRE-RESUME-01, WIRE-HISTORY-01): they carry what
// no resume does, the ends of turns that ended while the window was away and the turns it missed whole (WIRE-RESYNC-02).
const OTHER = "th-77";
const otherFrame = (at: number, method: string, params: Readonly<Record<string, unknown>>): FrameStep => ({ at, frame: { method, params: { threadId: OTHER, ...params } } });
const resumed = (at: number, threadId: string, fields: Readonly<Record<string, unknown>> = {}): FrameStep => ({
  at,
  answer: { method: "thread/resume", params: { threadId }, result: { thread: { id: threadId, runtime: "native", status: { type: "idle" } }, ...fields } },
});
const newest = (at: number, threadId: string, turns: readonly unknown[]): FrameStep => ({ at, answer: { method: "thread/turns/list", params: { threadId }, result: { data: turns, nextCursor: null } } });
const sentMethods = (player: FramePlayer): string[] => player.sent.map(sent => sent.method);
const userMessage = (turnId: string) => ({ type: "userMessage", id: `user-${turnId}`, clientId: `c-${turnId}`, content: [{ type: "text", text: "Go on" }] });

test("a turn that ends while the socket is down is read with the thread's newest turns after the reconnect, and ends as its own turn/completed would have ended it", async () => {
  const seen: Record<string, unknown>[] = [];
  const { store, player, frames } = await play(ENDED_DURING_DROP, (step, { store }) => {
    if (![100, 500, 905, 910, 911, 912].includes(step.at)) return;
    const state = store.getState();
    const turn = selectTurn(turnKey(THREAD, "tu-8"))(state);
    seen.push({ at: step.at, status: turn?.status, phase: turn?.phase?.kind ?? null, text: text(state, "tu-8", "segment-tu-8-2"), sync: state.sync.byThread[THREAD] });
  });
  const streamed = RECONNECT_PIECES[0];
  assert.deepEqual(seen, [
    { at: 100, status: "inProgress", phase: "model-call", text: streamed, sync: "current" },
    { at: 500, status: "inProgress", phase: "model-call", text: streamed, sync: "outOfDate" },
    { at: 905, status: "inProgress", phase: "model-call", text: streamed, sync: "reading" },
    // The resume names no running turn: the turn the window holds running waits for the thread's newest turns, and so does the thread.
    { at: 910, status: "inProgress", phase: "model-call", text: streamed, sync: "reading" },
    { at: 911, status: "inProgress", phase: "model-call", text: streamed, sync: "reading" },
    // Every answer in: the turn has ended, and the thread is current.
    { at: 912, status: "completed", phase: null, text: NATIVE_TEXTS.second, sync: "current" },
  ]);
  assert.deepEqual(
    sentMethods(player),
    ["trebell/threads/list", "thread/resume", "thread/resume", "trebell/threads/list", "thread/turns/list"],
    "the first open held no turn of the thread, so it read no turns; the reconnect's resume did, once it was answered",
  );
  assert.deepEqual(player.sent.at(-1)?.params, NEWEST_TURNS);
  const state = store.getState();
  assert.deepEqual(itemIds(state, "tu-8"), ["user-tu-8", "segment-tu-8-1", "call_a2", "segment-tu-8-2", "call_b7", "segment-tu-8-3"], "the items the window missed, in their places");
  assert.deepEqual(state.turns.byThread[THREAD], [turnKey(THREAD, "tu-7"), turnKey(THREAD, "tu-8")], "the turn before it in its place too");
  const turn = selectTurn(turnKey(THREAD, "tu-8"))(state);
  assert.deepEqual([turn?.completedAt, turn?.durationMs], [ENDED_TURN.completedAt, 4190]);
  assert.deepEqual(
    [field(state, "tu-8", "segment-tu-8-3", "phase"), text(state, "tu-8", "segment-tu-8-3"), field(state, "tu-8", "segment-tu-8-3", "reply")],
    ["final", NATIVE_TEXTS.reply, { itemId: "assistant-tu-8", offset: 0 }],
  );
  assert.equal(field(state, "tu-8", "call_b7", "aggregatedOutput"), NATIVE_TEXTS.output);
  // The segment that was open when the socket dropped is its stored copy now, so it carries the phase it ended with and is no longer open.
  assert.equal(field(state, "tu-8", "segment-tu-8-2", "phase"), "commentary");
  assert.equal(state.threads.byId[THREAD]?.status.type, "idle");
  assert.equal(state.feed.records[THREAD]?.attention?.kind, "finished");
  // The ended turn's items are whole: a late delta changes none of them, neither the segment that streamed here before the drop nor
  // the reply that never streamed here, and reads nothing.
  player.adapter.receive({ method: "item/agentMessage/delta", params: { threadId: THREAD, turnId: "tu-8", itemId: "segment-tu-8-2", offset: NATIVE_TEXTS.second.length, delta: " Late." } });
  player.adapter.receive({ method: "item/agentMessage/delta", params: { threadId: THREAD, turnId: "tu-8", itemId: "segment-tu-8-3", offset: NATIVE_TEXTS.reply.length, delta: " Late." } });
  frames.run();
  assert.deepEqual([text(store.getState(), "tu-8", "segment-tu-8-2"), text(store.getState(), "tu-8", "segment-tu-8-3")], [NATIVE_TEXTS.second, NATIVE_TEXTS.reply]);
  assert.deepEqual(reads(player), []);
});

test("a thread not shown whose turn ends while the socket is down has that turn ended when it shows next, and is current, so a second show reads nothing", async () => {
  const whole = "Half of the work, and then the rest.";
  const { store, player } = await play([
    { at: 0, connection: "ready", features: TIMELINE_FEATURES },
    otherFrame(10, "turn/started", { turn: { id: "tu-2", status: "inProgress", items: [] } }),
    otherFrame(11, "item/started", { turnId: "tu-2", item: segment("segment-tu-2-1"), startedAtMs: 1 }),
    otherFrame(12, "item/agentMessage/delta", { turnId: "tu-2", itemId: "segment-tu-2-1", offset: 0, delta: "Half of the" }),
    { at: 20, connection: "dropped" },
    { at: 30, connection: "ready", features: TIMELINE_FEATURES },
    { at: 40, show: OTHER },
    resumed(41, OTHER),
    newest(42, OTHER, [{ id: "tu-2", status: "completed", items: [segment("segment-tu-2-1", { phase: "final", text: whole })] }]),
    { at: 50, show: null },
    { at: 60, show: OTHER },
  ]);
  const state = store.getState();
  assert.equal(selectTurn(turnKey(OTHER, "tu-2"))(state)?.status, "completed");
  assert.equal((itemAt(state, turnKey(OTHER, "tu-2"), itemKey(OTHER, "tu-2", "segment-tu-2-1")) as unknown as { text: string }).text, whole);
  assert.equal(state.sync.byThread[OTHER], "current");
  assert.deepEqual(sentMethods(player), ["thread/resume", "thread/turns/list"]);
});

test("a thread that missed a whole turn while the socket was down gets it from its newest turns when it shows, in its place after the turns it held", async () => {
  const { store } = await play([
    { at: 0, connection: "ready", features: TIMELINE_FEATURES },
    otherFrame(10, "turn/started", { turn: { id: "tu-1", status: "inProgress", items: [userMessage("tu-1")] } }),
    otherFrame(20, "turn/completed", { turn: { id: "tu-1", status: "completed", items: [userMessage("tu-1")] } }),
    { at: 30, connection: "dropped" },
    // Turn tu-2 starts and ends while the socket is down.
    { at: 40, connection: "ready", features: TIMELINE_FEATURES },
    { at: 50, show: OTHER },
    resumed(51, OTHER),
    newest(52, OTHER, [
      { id: "tu-2", status: "completed", items: [userMessage("tu-2"), segment("segment-tu-2-1", { phase: "final", text: "Done." })] },
      { id: "tu-1", status: "completed", items: [userMessage("tu-1")] },
    ]),
  ]);
  const state = store.getState();
  assert.deepEqual(state.turns.byThread[OTHER], [turnKey(OTHER, "tu-1"), turnKey(OTHER, "tu-2")]);
  assert.deepEqual(state.items.byThread[OTHER]?.[turnKey(OTHER, "tu-2")]?.keys, [itemKey(OTHER, "tu-2", "user-tu-2"), itemKey(OTHER, "tu-2", "segment-tu-2-1")]);
  assert.equal(state.sync.byThread[OTHER], "current");
});

test("a thread stays out of date when its newest turns cannot be read, or leave out a turn it holds running, while the resume's answer applies", async () => {
  const at = ENDED_DURING_DROP.findIndex(step => "answer" in step && step.answer.method === "thread/turns/list");
  assert.ok(at > 0);
  const withPage = (page: FrameStep): FrameSequence => ENDED_DURING_DROP.map((step, index) => (index === at ? page : step));
  const failed = await play(withPage({ at: 911, answer: { method: "thread/turns/list", error: { code: -32603, message: "The thread's turns could not be read." } } }));
  const without = await play(withPage(newest(911, THREAD, [TU_7])));
  for (const [name, played] of [["failed", failed], ["without the turn", without]] as const) {
    const state = played.store.getState();
    assert.equal(state.sync.byThread[THREAD], "outOfDate", name);
    assert.equal(selectTurn(turnKey(THREAD, "tu-8"))(state)?.status, "inProgress", `${name}: the turn's end is not known`);
    assert.equal(state.threads.byId[THREAD]?.status.type, "idle", `${name}: the resume's answer applies all the same`);
  }
});

test("a thread whose newest turns cannot be read stays out of date though it holds no turn running, and its next show reads them again and gets the turn it missed", async () => {
  const seen: unknown[] = [];
  const { store, player } = await play(
    [
      { at: 0, connection: "ready", features: TIMELINE_FEATURES },
      otherFrame(10, "turn/started", { turn: { id: "tu-1", status: "inProgress", items: [userMessage("tu-1")] } }),
      otherFrame(20, "turn/completed", { turn: { id: "tu-1", status: "completed", items: [userMessage("tu-1")] } }),
      { at: 30, connection: "dropped" },
      // Turn tu-2 starts and ends while the socket is down.
      { at: 40, connection: "ready", features: TIMELINE_FEATURES },
      { at: 50, show: OTHER },
      resumed(51, OTHER),
      { at: 52, answer: { method: "thread/turns/list", params: { threadId: OTHER }, error: { code: -32603, message: "The thread's turns could not be read." } } },
      { at: 60, show: null },
      { at: 70, show: OTHER },
      resumed(71, OTHER),
      newest(72, OTHER, [
        { id: "tu-2", status: "completed", items: [userMessage("tu-2")] },
        { id: "tu-1", status: "completed", items: [userMessage("tu-1")] },
      ]),
    ],
    (step, { store }) => {
      if (step.at !== 52 && step.at !== 72) return;
      const state = store.getState();
      seen.push({ at: step.at, sync: state.sync.byThread[OTHER], turns: (state.turns.byThread[OTHER] ?? []).length });
    },
  );
  assert.deepEqual(seen, [
    // With no page the window cannot know which turns it missed, though none it holds is running, so the thread stays out of date.
    { at: 52, sync: "outOfDate", turns: 1 },
    { at: 72, sync: "current", turns: 2 },
  ]);
  assert.deepEqual(store.getState().turns.byThread[OTHER], [turnKey(OTHER, "tu-1"), turnKey(OTHER, "tu-2")]);
  assert.deepEqual(sentMethods(player), ["thread/resume", "thread/turns/list", "thread/resume", "thread/turns/list"]);
});

const feedOf = (id: string, seq: number, run: string) => ({
  id,
  harness: "native",
  runtimeInstanceId: "native-default",
  title: id,
  project: null,
  section: { kind: "general", name: null },
  snoozedUntil: null,
  archived: false,
  parentThreadId: null,
  run,
  pending: null,
  lastError: null,
  unseen: null,
  attention: null,
  activityAtMs: seq,
  pullRequests: [],
  seq,
});
const otherText = (state: TrebellState): unknown => (itemAt(state, turnKey(OTHER, "tu-2"), itemKey(OTHER, "tu-2", "segment-tu-2-1")) as unknown as { text?: unknown } | undefined)?.text;

test("a thread read as it shows holds its own frames alone: another thread's stream, the feed and a submission's steps go on while its resume waits", async () => {
  const seen: Record<string, unknown>[] = [];
  await play(
    [
      { at: 0, connection: "ready", features: ALL_FEATURES },
      { at: 1, answer: { method: "trebell/threads/list", result: { threads: [feedOf(OTHER, 10, "working")], nextCursor: null, seq: 10 } } },
      otherFrame(2, "item/started", { turnId: "tu-2", item: segment("segment-tu-2-1"), startedAtMs: 1 }),
      otherFrame(3, "item/agentMessage/delta", { turnId: "tu-2", itemId: "segment-tu-2-1", offset: 0, delta: "Working on it" }),
      // th-41 opens; its resume waits, as one does while it starts the thread's harness.
      { at: 10, show: THREAD },
      otherFrame(20, "item/agentMessage/delta", { turnId: "tu-2", itemId: "segment-tu-2-1", offset: 13, delta: ", still" }),
      { at: 21, frame: { method: "trebell/threads/changed", params: { seq: 11, threads: [feedOf(OTHER, 11, "idle")], removed: [] } } },
      { at: 22, frame: { method: "trebell/submission/phase", params: { submissionId: "sub-1", step: "turn", state: "done", threadId: "th-90", turnId: "tu-1", atMs: 2 } } },
      { at: 23, frame: { method: "turn/started", params: { threadId: THREAD, turn: { id: "tu-8", status: "inProgress", items: [] } } } },
      resumed(30, THREAD, { thread: { id: THREAD, runtime: "native", status: { type: "active", activeFlags: [] } } }),
    ],
    (step, { store }) => {
      if (step.at < 20) return;
      const state = store.getState();
      seen.push({
        at: step.at,
        other: otherText(state),
        feed: state.feed.records[OTHER]?.run,
        submission: state.submissions.byId["sub-1"]?.state ?? null,
        turn: selectTurn(turnKey(THREAD, "tu-8"))(state)?.status ?? null,
        sync: state.sync.byThread[THREAD],
      });
    },
  );
  assert.deepEqual(seen, [
    { at: 20, other: "Working on it, still", feed: "working", submission: null, turn: null, sync: "reading" },
    { at: 21, other: "Working on it, still", feed: "idle", submission: null, turn: null, sync: "reading" },
    { at: 22, other: "Working on it, still", feed: "idle", submission: "done", turn: null, sync: "reading" },
    // The shown thread's own frame waits for its resume's answer.
    { at: 23, other: "Working on it, still", feed: "idle", submission: "done", turn: null, sync: "reading" },
    { at: 30, other: "Working on it, still", feed: "idle", submission: "done", turn: "inProgress", sync: "current" },
  ]);
});

test("the reads after a reconnect hold every frame until they are answered, another thread's too (WIRE-RESYNC-02)", async () => {
  const seen: unknown[] = [];
  await play(
    [
      { at: 0, connection: "ready", features: ALL_FEATURES },
      { at: 1, answer: { method: "trebell/threads/list", result: { threads: [], nextCursor: null, seq: 10 } } },
      otherFrame(2, "item/started", { turnId: "tu-2", item: segment("segment-tu-2-1"), startedAtMs: 1 }),
      otherFrame(3, "item/agentMessage/delta", { turnId: "tu-2", itemId: "segment-tu-2-1", offset: 0, delta: "Working on it" }),
      { at: 10, connection: "dropped" },
      { at: 20, connection: "ready", features: ALL_FEATURES },
      otherFrame(21, "item/agentMessage/delta", { turnId: "tu-2", itemId: "segment-tu-2-1", offset: 13, delta: ", still" }),
      { at: 30, answer: { method: "trebell/threads/list", result: { threads: [], nextCursor: null, seq: 12 } } },
    ],
    (step, { store }) => {
      if (step.at >= 20) seen.push(otherText(store.getState()));
    },
  );
  assert.deepEqual(seen, ["Working on it", "Working on it", "Working on it, still"]);
});

test("an answer the window cannot apply fails its read: the hold ends, the thread is out of date, and every frame after it applies", async () => {
  const store = createTrebellStore();
  // A resume's answer outside the contract, which production does not check: its running turn lists an item that is no item.
  const broken = { thread: { id: THREAD, runtime: "native", status: { type: "active" } }, liveTurn: { id: "tu-8", status: "inProgress", items: [null] } };
  const adapter = new TimelineAdapter({ store, transport: { request: async method => (method === "thread/resume" ? broken : null) }, schedule: run => run(), cancel: () => {} });
  const rejections: unknown[] = [];
  const onRejection = (reason: unknown): void => {
    rejections.push(reason);
  };
  process.on("unhandledRejection", onRejection);
  try {
    adapter.showThread(THREAD);
    adapter.connected(TIMELINE_FEATURES);
    await settle();
    adapter.receive({ method: "turn/started", params: { threadId: OTHER, turn: { id: "tu-1", status: "inProgress", items: [] } } });
    adapter.receive({ method: "turn/started", params: { threadId: THREAD, turn: { id: "tu-9", status: "inProgress", items: [] } } });
    await settle();
  } finally {
    process.off("unhandledRejection", onRejection);
  }
  const state = store.getState();
  assert.equal(state.sync.byThread[THREAD], "outOfDate");
  assert.equal(selectTurn(turnKey(OTHER, "tu-1"))(state)?.status, "inProgress", "another thread's frame after the answer applies");
  assert.equal(selectTurn(turnKey(THREAD, "tu-9"))(state)?.status, "inProgress", "and so does the thread's own");
  assert.deepEqual(rejections, [], "and nothing is left unhandled");
});

// A command's output streams with offsets, and a progress frame may carry it whole (WIRE-STREAM-02).
const command = (fields: Readonly<Record<string, unknown>> = {}) => ({ type: "commandExecution", id: "call_b7", command: "npm test", cwd: "H:/work/parser", status: "inProgress", aggregatedOutput: "", exitCode: null, ...fields });
const outputDelta = (at: number, offset: number, piece: string): FrameStep => ({
  at,
  frame: { method: "item/commandExecution/outputDelta", params: { threadId: THREAD, turnId: "tu-8", itemId: "call_b7", offset, delta: piece } },
});
const progressOf = (at: number, fields: Readonly<Record<string, unknown>>): FrameStep => ({ at, frame: { method: "item/tool/progress", params: { threadId: THREAD, turnId: "tu-8", item: command(fields) } } });
const RUNNING_COMMAND: FrameSequence = [
  { at: 0, connection: "ready", features: TIMELINE_FEATURES },
  { at: 1, show: THREAD },
  { at: 2, answer: { method: "thread/resume", result: { thread: { id: THREAD, runtime: "native", status: { type: "active" } } } } },
  { at: 3, frame: { method: "item/started", params: { threadId: THREAD, turnId: "tu-8", item: command(), startedAtMs: 1 } } },
  outputDelta(4, 0, "> parser@1.0.0 test\n"),
];
const output = (store: TrebellStore): unknown => field(store.getState(), "tu-8", "call_b7", "aggregatedOutput");

const commandTimes = (store: TrebellStore) => itemTimesAt(store.getState(), turnKey(THREAD, "tu-8"), itemKey(THREAD, "tu-8", "call_b7"));

test("WIRE-RESUME-01: a window opened mid-command shows the command's own clock while output continues", async () => {
  const item = { type: "dynamicToolCall", namespace: "trebell_terminal", tool: "run", id: "call_b7", status: "inProgress", startedAtMs: 1123, aggregatedOutput: "one\n" };
  const liveTurn = { id: "tu-8", status: "inProgress", startedAtMs: 1000, items: [item] };
  const thread = { id: THREAD, runtime: "native", status: { type: "active" } };
  const played = await play([
    ...RUNNING_COMMAND.slice(0, 2),
    { at: 2, answer: { method: "thread/resume", result: { thread, liveTurn } } },
    outputDelta(3, 4, "two\n"),
  ]);
  assert.equal(output(played.store), "one\ntwo\n");
  assert.deepEqual(reads(played.player), []);
  assert.deepEqual(commandTimes(played.store), { startedAtMs: 1123, completedAtMs: null });
});

test("WIRE-READ-01: recovering a missing command fills in its original start and never replaces a known time", async () => {
  const read: FrameStep = { at: 5, answer: { method: "trebell/item/read", result: { open: true, turnStatus: "inProgress", item: command({ startedAtMs: 100, aggregatedOutput: "one\ntwo\n" }) } } };
  for (const withStart of [false, true]) {
    const played = await play([
      ...RUNNING_COMMAND.slice(0, withStart ? 4 : 3),
      outputDelta(4, 4, "two\n"),
      read,
      { at: 6, frame: { method: "item/completed", params: { threadId: THREAD, turnId: "tu-8", item: command({ status: "completed", aggregatedOutput: "one\ntwo\n" }), completedAtMs: 900 } } },
    ]);
    assert.deepEqual(reads(played.player), ["call_b7"]);
    assert.deepEqual(commandTimes(played.store), { startedAtMs: withStart ? 1 : 100, completedAtMs: 900 });
  }
});

test("a progress frame without output (null) keeps the output the window streamed, and the deltas after it go on from it with no read (WIRE-STREAM-02)", async () => {
  const seen: unknown[] = [];
  const played = await play([...RUNNING_COMMAND, progressOf(5, { aggregatedOutput: null, durationMs: 600 }), outputDelta(6, 20, "> node --test\n"), outputDelta(7, 34, "ok 14 tests\n")], (step, { store }) => {
    if (step.at >= 4) seen.push(output(store));
  });
  assert.deepEqual(seen, ["> parser@1.0.0 test\n", "> parser@1.0.0 test\n", "> parser@1.0.0 test\n> node --test\n", NATIVE_TEXTS.output]);
  assert.equal(field(played.store.getState(), "tu-8", "call_b7", "durationMs"), 600, "the progress's other fields are written");
  assert.deepEqual(reads(played.player), []);
});

test("WIRE-STREAM-02 b: given a progress frame with the whole output so far, more than streamed here, a delta at that output's length follows it with no read", async () => {
  const whole = "> parser@1.0.0 test\n> node --test\n";
  const played = await play([...RUNNING_COMMAND, progressOf(5, { aggregatedOutput: whole }), outputDelta(6, whole.length, "ok 14 tests\n")]);
  assert.equal(output(played.store), NATIVE_TEXTS.output);
  assert.deepEqual(reads(played.player), []);
  // The progress replaces output that still waits for its frame too: what waited is not written after it.
  const store = createTrebellStore();
  const frames = testFrames();
  const player = new FramePlayer({ store, sequence: [...RUNNING_COMMAND.slice(0, -1), outputDelta(4, 0, "> parser@1.0.0 te"), progressOf(5, { aggregatedOutput: whole })], schedule: frames.schedule, cancel: frames.cancel });
  for (let step = 0; step < 4; step += 1) {
    player.step();
    await settle();
    frames.run();
  }
  player.step();
  player.step();
  frames.run();
  assert.equal(output(store), whole);
});

test("every item that grew within one frame is written in that frame's one change: a segment's text and a command's output together", async () => {
  const store = createTrebellStore();
  const frames = testFrames();
  const sequence: FrameSequence = [
    ...HOLDING_TEN,
    { at: 5, frame: { method: "item/started", params: { threadId: THREAD, turnId: "tu-8", item: command(), startedAtMs: 1 } } },
    delta(10, 10, "abcd"),
    outputDelta(11, 0, "> parser@1.0.0 test\n"),
    delta(12, 14, "EFGH"),
  ];
  const player = new FramePlayer({ store, sequence, schedule: frames.schedule, cancel: frames.cancel });
  while (player.position < HOLDING_TEN.length + 1) {
    player.step();
    await settle();
    frames.run();
  }
  let changes = 0;
  const stop = store.subscribe(() => (changes += 1));
  while (player.step());
  assert.equal(changes, 0, "the deltas wait for the frame");
  frames.run();
  stop();
  assert.equal(changes, 1, "one change writes both items");
  assert.deepEqual([text(store.getState(), "tu-8", "segment-tu-8-2"), output(store)], ["0123456789abcdEFGH", "> parser@1.0.0 test\n"]);
});

test("a delta or an item read's answer that comes after its item completed changes nothing: the completed item holds the whole text", async () => {
  const whole = "0123456789abcdEFGHIJ";
  const seen: unknown[] = [];
  await play(
    [
      ...HOLDING_TEN,
      delta(10, 14, "EFGH"),
      { at: 11, frame: { method: "item/completed", params: { threadId: THREAD, turnId: "tu-8", item: segment("segment-tu-8-2", { phase: "commentary", text: whole }), completedAtMs: 2 } } },
      readAnswer(12, "0123456789abcdEFGH"),
      delta(13, whole.length, " and more"),
    ],
    (step, played) => {
      if (step.at >= 10) seen.push([held(played), reads(played.player).length]);
    },
  );
  assert.deepEqual(seen, [
    ["0123456789", 1],
    [whole, 1],
    // The read's answer, which the completion overtook, is not applied,
    [whole, 1],
    // and nor is a delta after the completion.
    [whole, 1],
  ]);
});

test("an item's start that comes after a read of the item keeps the text the read gave, and the deltas after it go on from that text", async () => {
  const read = "Another segment, as the server has it";
  const seen: unknown[] = [];
  const played = await play(
    [
      ...HOLDING_TEN,
      delta(10, 0, "Another segment", "segment-tu-8-3"),
      readAnswer(11, read, "segment-tu-8-3"),
      { at: 12, frame: { method: "item/started", params: { threadId: THREAD, turnId: "tu-8", item: segment("segment-tu-8-3"), startedAtMs: 1 } } },
      delta(13, read.length, ", and more", "segment-tu-8-3"),
    ],
    (step, played) => {
      if (step.at >= 11) seen.push(held(played, "segment-tu-8-3"));
    },
  );
  assert.deepEqual(seen, [read, read, `${read}, and more`]);
  assert.deepEqual(reads(played.player), ["segment-tu-8-3"]);
});

/** The person's send of "Fix the offsets" to th-41 as the composer makes it (WIRE-SUBMIT-01). */
const submitted = (clientMessageId: string): SubmitParams => ({
  clientMessageId,
  target: { threadId: THREAD },
  draft: { text: "Fix the offsets", attachments: [], contextChips: [] },
  harness: "native",
  model: "gpt-5.6",
  provider: "openai",
  thinking: null,
  speed: null,
  modelOptions: {},
  permissionMode: "supervised",
  workspaceMode: "current",
  collaborationMode: null,
  providerAgent: null,
  goal: null,
  desktopTools: { browser: true, computer: false },
  followUp: null,
});

test("WIRE-SUBMIT-05: a reconnect can follow its own accepted Cursor startup by read, without another submit", async () => {
  const { adapter, store, of } = handSocket();
  const thread = { id: THREAD, runtime: "cursor", status: { type: "idle" as const } };
  store.setState({ threads: { byId: { [THREAD]: thread }, order: [] }, sync: { byThread: { [THREAD]: "current" } } });
  store.getState().patchConnection({ status: "ready", protocol: 1, features: SUBMIT_FEATURES, relayThreads: ["cursor"] });
  const identity = { threadId: THREAD, submissionId: "setup" };
  const send = { clientMessageId: "send-setup", ...identity, draft: submitted("send-setup").draft, harness: "cursor", model: "parser-fast", modelLabel: null, permissionMode: "supervised", followUp: null, refused: false, reason: null, unanswered: false };
  store.setState({ sends: { byClientId: { [send.clientMessageId]: send } } });
  adapter.connected(SUBMIT_FEATURES);
  const read = of("trebell/submission/read")[0];
  assert.deepEqual(read?.params, { submissionId: "setup", clientMessageId: "send-setup" });
  read?.answer({ ...identity, state: "running", step: "turn", steps: [{ step: "turn", state: "running", detail: { startup: "initialize" } }] });
  await settle();
  assert.equal(store.getState().submissions.byId.setup?.steps[0]?.detail?.startup, "initialize");
  const frame = (startup: string) => adapter.receive({ method: "trebell/submission/phase", params: { ...identity, step: "turn", state: "running", atMs: 10, detail: { startup } } });
  frame("load");await settle();
  assert.deepEqual(store.getState().submissions.byId.setup?.steps, [{ step: "turn", state: "running", detail: { startup: "load" } }]);
  adapter.receive({ method: "trebell/submission/phase", params: { ...identity, step: "turn", state: "done", atMs: 20, turnId: "started" } });
  frame("model");await settle();
  assert.deepEqual(store.getState().submissions.byId.setup?.steps, [{ step: "turn", state: "done" }], "a late stage cannot replace the turn id or reopen its line");
  assert.equal(of("trebell/turn/submit").length, 0);
});

test("WIRE-SUBMIT-01: the person's send is kept under its client id from the press, before the server answers; the answer names its submission, an answer with an error starts nothing, and the same send pressed again sends nothing", async () => {
  const seen: string[] = [];
  const sendOf = (store: TrebellStore, clientId: string): string => {
    const send = store.getState().sends.byClientId[clientId];
    return send ? `${send.clientMessageId} ${String(send.threadId)} ${String(send.submissionId)}${send.refused ? " refused" : ""} ${send.draft.text} ${String(send.modelLabel)}` : "none";
  };
  const { store, player } = await play(
    [
      { at: 0, connection: "ready", features: [...TIMELINE_FEATURES, "submit"] },
      { at: 1, send: submitted("c-20"), modelLabel: "GPT-5.6" },
      { at: 2, send: submitted("c-20") },
      { at: 3, answer: { method: "trebell/turn/submit", params: { clientMessageId: "c-20" }, result: { submissionId: "sub-2b07" } } },
      { at: 4, send: submitted("c-21") },
      { at: 5, answer: { method: "trebell/turn/submit", params: { clientMessageId: "c-21" }, error: { code: -32602, message: "The send's params could not be read." } } },
    ],
    (step, played) => {
      if (step.at >= 1 && step.at <= 3) seen.push(sendOf(played.store, "c-20"));
    },
  );
  assert.deepEqual(seen, [
    "c-20 th-41 null Fix the offsets GPT-5.6",
    "c-20 th-41 null Fix the offsets GPT-5.6",
    "c-20 th-41 sub-2b07 Fix the offsets GPT-5.6",
  ]);
  assert.equal(sendOf(store, "c-21"), "c-21 th-41 null refused Fix the offsets null");
  assert.deepEqual(
    player.sent.filter(sent => sent.method === "trebell/turn/submit").map(sent => (sent.params as { clientMessageId: string }).clientMessageId),
    ["c-20", "c-21"],
    "one submit for each send, the same send pressed twice sent once",
  );
  // A window whose hello did not switch the submit on sends nothing and keeps no send.
  const classic = await play([
    { at: 0, connection: "ready", features: TIMELINE_FEATURES },
    { at: 1, send: submitted("c-30") },
  ]);
  assert.deepEqual(classic.player.sent.filter(sent => sent.method === "trebell/turn/submit"), []);
  assert.deepEqual(classic.store.getState().sends.byClientId, {});
});

/**
 * A socket the test answers by hand, for what a sequence cannot play: each request waits until the test answers it, fails it as the
 * server's error, or as one with no answer (its socket closed, or its 60 s ran out).
 */
function handSocket(newestTurnsOnOpen = false) {
  interface Asked {
    readonly method: string;
    readonly params: unknown;
    answer(result: unknown): void;
    refuse(code: number, message: string): void;
    unanswered(reason: "closed" | "timeout"): void;
  }
  const asked: Asked[] = [];
  const store = createTrebellStore();
  const adapter = new TimelineAdapter({
    store,
    newestTurnsOnOpen,
    transport: {
      request: (method, params) =>
        new Promise((resolve, reject) => {
          asked.push({
            method,
            params,
            answer: resolve,
            refuse: (code, message) => reject(new RpcAnswerError(method, { code, message })),
            unanswered: reason => reject(new RpcUnansweredError(method, reason)),
          });
        }),
    },
    schedule: run => setImmediate(run),
    cancel: () => {},
  });
  return { store, adapter, asked, of: (method: string): Asked[] => asked.filter(request => request.method === method) };
}

// The relay completes the steer as soon as it queues it. Stop reports which messages were not taken later.
function completedSteer(features = TIMELINE_FEATURES) {
  const socket = handSocket(true);
  const { store, adapter } = socket;
  const thread = { id: THREAD, runtime: "claude", status: { type: "idle" as const } };
  store.setState({ threads: { byId: { [THREAD]: thread }, order: [] } });
  store.getState().patchConnection({ status: "ready", protocol: 1, features, relayThreads: ["claude"] });
  adapter.connected(features);
  const path = { threadId: THREAD, turnId: "running", itemId: "steer-7" };
  const opening = { type: "userMessage", id: "ask", content: [{ type: "text", text: "Check the parser" }] };
  const reply = { type: "agentMessage", id: "reply", text: "Checking." };
  const steer = { type: "userMessage", id: path.itemId, clientId: "client-7", content: [{ type: "text", text: "Run tests too" }] };
  const notSent = "Not sent: Claude Code had not taken this message in when the turn was stopped.";
  const completed = { method: "item/completed", params: { threadId: THREAD, turnId: path.turnId, item: steer, completedAtMs: 42 } };
  const stopped = { id: path.turnId, status: "cancelled", items: [opening, reply, steer] };
  const saved = { ...stopped, items: [opening, reply, { ...steer, notSent }] };
  adapter.receive({ method: "turn/started", params: { threadId: THREAD, turn: { id: path.turnId, status: "inProgress", items: [opening, reply] } } });
  adapter.receive(completed);
  return { ...socket, thread, path, completed, stopped, saved, notSent };
}

test("CONV-MSG-01: a late Force stop note changes only the named user item, even with the same id in a later turn and another thread", () => {
  const { store, adapter, path, stopped, notSent } = completedSteer();
  const { threadId, turnId, itemId } = path;
  adapter.receive({ method: "turn/completed", params: { threadId, turn: stopped } });
  adapter.receive({ method: "turn/completed", params: { threadId, turn: { ...stopped, id: "later" } } });
  adapter.receive({ method: "turn/completed", params: { threadId: "elsewhere", turn: stopped } });
  const before = store.getState();
  const tell = (params: unknown) => adapter.receive({ method: "item/notSent", params });
  for (const bad of [undefined, "", true]) tell({ ...path, notSent: bad });
  for (const id of ["missing", "reply"]) tell({ ...path, itemId: id, notSent });
  assert.equal(store.getState().items, before.items, "invalid notices neither create nor mark items");
  assert.equal(field(before, turnId, itemId, "notSent"), undefined, "a stop alone is not a delivery report");
  tell({ ...path, notSent });
  const state = store.getState();
  const key = turnKey(threadId, turnId);
  assert.equal(field(state, turnId, itemId, "notSent"), notSent);
  assert.equal(state.items.byThread[threadId]?.[key]?.keys, before.items.byThread[threadId]?.[key]?.keys);
  assert.equal(state.items.byThread[threadId]?.[key]?.times, before.items.byThread[threadId]?.[key]?.times);
  assert.equal(state.items.byThread[threadId]?.[turnKey(threadId, "later")], before.items.byThread[threadId]?.[turnKey(threadId, "later")]);
  assert.equal(state.items.byThread["elsewhere"], before.items.byThread["elsewhere"]);
  assert.equal(state.turns.byKey[key]?.status, "cancelled");
});

for (const read of ["reconnect during the turn", "reconnect after Force stop", "read ahead", "earlier page"]) {
  test(`CONV-MSG-01: ${read} recovers a missed note on an already completed item`, async () => {
    const { store, adapter, of, thread, path, completed, stopped, saved, notSent } = completedSteer();
    const { threadId, turnId, itemId } = path;
    const later = { id: "later", status: "completed", items: [] };
    if (read !== "reconnect during the turn") adapter.receive({ method: "turn/completed", params: { threadId, turn: stopped } });
    if (read === "earlier page") adapter.receive({ method: "turn/completed", params: { threadId, turn: later } });
    const before = store.getState().items.byThread[threadId]?.[turnKey(threadId, turnId)];
    adapter.dropped();
    if (read !== "read ahead") adapter.showThread(threadId);
    adapter.connected(TIMELINE_FEATURES);
    if (read === "read ahead") assert.ok(adapter.readAhead(threadId));
    else {
      const view = of("trebell/thread/view")[0];
      assert.deepEqual(view?.params, { threadId });
      view?.answer({ thread });
      await settle();
    }
    if (read === "earlier page") {
      of("thread/turns/list")[0]?.answer({ data: [later], nextCursor: "older" });
      await settle();
      assert.ok(adapter.readEarlier(threadId));
      assert.deepEqual(of("thread/turns/list")[1]?.params, { ...NEWEST_TURNS, cursor: "older" });
    } else {
      // These pre-notice frames wait for the read. Neither may undo the newer saved sentence on release.
      adapter.receive(completed);
      adapter.receive({ method: "turn/completed", params: { threadId, turn: stopped } });
    }
    of("thread/turns/list").at(-1)?.answer({ data: [saved], nextCursor: null });
    await settle();
    const state = store.getState();
    assert.equal(field(state, turnId, itemId, "notSent"), notSent);
    assert.equal(state.sync.byThread[threadId], "current");
    assert.equal(state.turns.byKey[turnKey(threadId, turnId)]?.status, "cancelled");
    assert.equal(state.items.byThread[threadId]?.[turnKey(threadId, turnId)]?.times, before?.times);
    assert.deepEqual(itemIds(state, turnId), ["ask", "reply", itemId]);
    assert.deepEqual(of("thread/resume"), []);
  });
}

test("CONV-MSG-01: reconnect recovers a late delivery note after the retry watch already failed the turn", async () => {
  const { store, adapter, of, thread, path, completed, stopped, saved, notSent } = completedSteer();
  const { threadId, turnId, itemId } = path, key = turnKey(threadId, turnId);
  const error = { message: "The retry stopped responding." };
  const failed = { ...stopped, status: "failed", error };
  const end = { method: "turn/completed", params: { threadId, turn: failed } };
  adapter.receive(end);
  const before = store.getState();
  assert.equal(before.turns.byKey[key]?.status, "failed");
  assert.equal(before.turns.byKey[key]?.itemsWhole, true);
  assert.equal(field(before, turnId, itemId, "notSent"), undefined);
  adapter.dropped();
  adapter.showThread(threadId);
  adapter.connected(TIMELINE_FEATURES);
  of("trebell/thread/view")[0]!.answer({ thread });
  await settle();
  // The old completions wait behind the read. The saved failure now includes the harness's later report.
  adapter.receive(completed);
  adapter.receive(end);
  of("thread/turns/list")[0]!.answer({ data: [{ ...saved, status: "failed", error }], nextCursor: null });
  await settle();
  const state = store.getState();
  assert.equal(state.sync.byThread[threadId], "current");
  assert.equal(field(state, turnId, itemId, "notSent"), notSent);
  assert.equal(state.turns.byKey[key]?.status, "failed");
  assert.deepEqual(state.turns.byKey[key]?.error, error);
  assert.equal(state.items.byThread[threadId]?.[key]?.times, before.items.byThread[threadId]?.[key]?.times);
  assert.deepEqual(itemIds(state, turnId), ["ask", "reply", itemId]);
});

const SUBMIT_FEATURES: readonly string[] = [...TIMELINE_FEATURES, "submit"];

for (const missed of [false, true]) {
  test(`CONV-MSG-01: the sender gets its steer back once after navigating away, from ${missed ? "history" : "item/notSent"}`, async t => {
    const { store, adapter, of, thread, path, stopped, saved, notSent } = completedSteer(SUBMIT_FEATURES);
    const drafts = new DraftStore(null), key = threadDraftKey(THREAD);
    t.after(giveBackEndedDrafts(store, drafts));
    t.after(() => drafts.flush());
    const file = { path: "H:/attachments/1-log.txt", name: "log.txt", mime: "text/plain", size: 91 };
    const newer = { ...file, path: "H:/attachments/2-log.txt", id: "new", state: "attached", kind: "file" } as const;
    const draft = { text: "Run tests too", attachments: [file], contextChips: [{ type: "mention" as const, path: "test.js" }] };
    // Stand in for a send this window owns. The relay viewer itself has no composer or submit action.
    store.setState(withSendStarted(store.getState(), {
      clientMessageId: "client-7", threadId: THREAD, harness: "claude", draft, followUp: "steer", submissionId: "s-7",
      model: null, modelLabel: null, permissionMode: "supervised", refused: false, reason: null, unanswered: false,
    }));
    const phase = { method: "trebell/submission/phase", params: { submissionId: "s-7", threadId: THREAD, turnId: path.turnId, step: "steer", state: "done", atMs: 43 } };
    adapter.receive(phase);
    drafts.update(key, held => ({ ...held, text: "Keep my edits", files: [newer], chips: [{ type: "mention", path: "notes.txt" }] }));
    drafts.setText(NEW_DRAFT_KEY, "Home draft");
    adapter.receive({ method: "turn/completed", params: { threadId: THREAD, turn: stopped } });
    const reconnect = async (marked: boolean) => {
      adapter.dropped();
      adapter.showThread(THREAD);
      adapter.connected(SUBMIT_FEATURES);
      adapter.showThread(null);
      of("trebell/thread/view").at(-1)?.answer({ thread });
      await settle();
      of("thread/turns/list").at(-1)?.answer({ data: [marked ? saved : stopped], nextCursor: null });
      await settle();
      assert.equal(adapter.shownThread, null);
      assert.equal(store.getState().sync.byThread[THREAD], "current");
    };
    const notice = { method: "item/notSent", params: { ...path, notSent } };
    await reconnect(missed);
    if (!missed) {
      assert.equal(drafts.get(key).text, "Keep my edits");
      adapter.receive(notice);
    }
    const back = drafts.get(key);
    assert.equal(back.text, "Run tests too\n\nKeep my edits");
    assert.deepEqual(back.files.map(({ id: _id, ...fields }) => fields), [
      { ...file, kind: "file", state: "attached" }, { ...file, path: newer.path, kind: "file", state: "attached" },
    ]);
    assert.deepEqual(back.chips.map(chip => chip.path), ["test.js", "notes.txt"]);
    drafts.clear(key);
    drafts.setText(key, "A different message");
    const edited = drafts.get(key);
    adapter.receive(notice);
    adapter.receive(phase);
    await reconnect(true);
    assert.equal(drafts.get(key), edited, "neither a duplicate event nor a later read restores a discarded draft");
    assert.equal(drafts.get(NEW_DRAFT_KEY).text, "Home draft");
    assert.deepEqual(of("trebell/turn/submit"), []);
  });
}

test("CONV-MSG-01, PERF-P4: a completed steer receipt still returns the sender's draft once after ten other threads evict the running turn", async t => {
  const { store, adapter, of } = handSocket(true);
  const drafts = new DraftStore(null), key = threadDraftKey(THREAD);
  t.after(giveBackEndedDrafts(store, drafts));
  t.after(() => drafts.flush());
  const others = Array.from({ length: 10 }, (_, index) => `other-${String(index)}`);
  const threads = [THREAD, ...others].map(id => ({ ...feedOf(id, 1, "idle"), harness: "claude", runtimeInstanceId: null }));
  store.getState().patchConnection({ status: "ready", protocol: 1, features: ALL_FEATURES, relayThreads: ["claude"] });
  adapter.connected(ALL_FEATURES);
  of("trebell/threads/list")[0]!.answer({ threads, seq: 1, nextCursor: null });
  await settle();
  const open = async (threadId: string, data: readonly unknown[] = []) => {
    adapter.openThread(threadId);
    const view = of("trebell/thread/view").at(-1)!;
    assert.deepEqual(view.params, { threadId });
    view.answer({ thread: { id: threadId, runtime: "claude", status: { type: "idle" } } });
    await settle();
    const page = of("thread/turns/list").at(-1)!;
    assert.deepEqual(page.params, { ...NEWEST_TURNS, threadId });
    page.answer({ data, nextCursor: null });
    await settle();
    assert.equal(store.getState().sync.byThread[threadId], "current");
  };
  const evict = async () => {
    for (const id of others) await open(id);
    const state = store.getState();
    assert.deepEqual(state.cache.opened, others);
    assert.equal(state.turns.byThread[THREAD], undefined);
    assert.equal(state.items.byThread[THREAD], undefined);
  };
  await open(THREAD);
  const file = { path: "H:/attachments/1-log.txt", name: "log.txt", mime: "text/plain", size: 91 };
  const newer = { ...file, path: "H:/attachments/2-log.txt", id: "new", state: "attached", kind: "file" } as const;
  // Only this window has the original draft. The relay's item and receipt say it was queued, not that the harness took it.
  const steer = (clientId: string) => {
    const turnId = `turn-${clientId}`, submissionId = `sub-${clientId}`;
    const opening = { type: "userMessage", id: `ask-${clientId}`, content: [{ type: "text", text: "Check the parser" }] };
    const item = { type: "userMessage", id: `steer-${clientId}`, clientId, content: [{ type: "text", text: "Server copy" }] };
    adapter.receive({ method: "turn/started", params: { threadId: THREAD, turn: { id: turnId, status: "inProgress", items: [opening] } } });
    store.setState(withSendStarted(store.getState(), {
      clientMessageId: clientId, threadId: THREAD, harness: "claude", followUp: "steer", submissionId,
      draft: { text: `Run ${clientId}`, attachments: [file], contextChips: [{ type: "mention", path: "test.js" }] },
      model: null, modelLabel: null, permissionMode: "supervised", refused: false, reason: null, unanswered: false,
    }));
    adapter.receive({ method: "item/completed", params: { threadId: THREAD, turnId, item, completedAtMs: 42 } });
    adapter.receive({ method: "trebell/submission/phase", params: { submissionId, threadId: THREAD, turnId, step: "steer", state: "done", atMs: 43 } });
    assert.equal(store.getState().submissions.byId[submissionId]?.state, "done");
    return { turnId, opening, item };
  };
  const earlier = steer("earlier");
  const delivered = { id: earlier.turnId, status: "completed", items: [earlier.opening, earlier.item] };
  adapter.receive({ method: "turn/completed", params: { threadId: THREAD, turn: delivered } });
  const { turnId, opening, item } = steer("tests");
  drafts.update(key, held => ({ ...held, text: "Keep my edits", files: [newer], chips: [{ type: "mention", path: "notes.txt" }] }));
  const held = drafts.get(key);
  await evict();
  assert.equal(store.getState().sends.byClientId["earlier"], undefined, "a completed turn needs no pending draft");
  assert.equal(store.getState().submissions.byId["sub-earlier"], undefined);
  assert.equal(drafts.get(key), held, "eviction alone is not a delivery report");
  const notSent = "Not sent: the harness stopped before it read this message.";
  const saved = { id: turnId, status: "cancelled", items: [opening, { ...item, notSent }] };
  await open(THREAD, [saved, delivered]);
  assert.equal(field(store.getState(), turnId, item.id, "notSent"), notSent);
  const back = drafts.get(key);
  assert.equal(back.text, "Run tests\n\nKeep my edits");
  assert.deepEqual(back.files.map(({ id: _id, ...fields }) => fields), [
    { ...file, kind: "file", state: "attached" }, { ...file, path: newer.path, kind: "file", state: "attached" },
  ]);
  assert.deepEqual(back.chips.map(chip => chip.path), ["test.js", "notes.txt"]);
  assert.equal(back.note?.kind, "not-sent");
  drafts.clear(key);
  drafts.setText(key, "A different message");
  const edited = drafts.get(key);
  adapter.receive({ method: "item/notSent", params: { threadId: THREAD, turnId, itemId: item.id, notSent } });
  await evict();
  assert.deepEqual(store.getState().sends.byClientId, {}, "a recovered steer no longer needs its draft");
  assert.deepEqual(store.getState().submissions.byId, {});
  await open(THREAD, [saved, delivered]);
  assert.equal(drafts.get(key), edited, "a duplicate notice and a fresh history read cannot return the draft twice");
  assert.deepEqual(of("trebell/turn/submit"), []);
});

const sendState = (store: TrebellStore, clientMessageId: string): string => {
  const send = store.getState().sends.byClientId[clientMessageId];
  if (!send) return "none";
  return send.refused ? `refused: ${String(send.reason)}` : send.unanswered ? "unanswered" : send.submissionId === null ? "waiting" : `answered ${send.submissionId}`;
};

test("WIRE-SUBMIT-01, WIRE-RESYNC-02: a window sends in another harness only while its socket grants that one, to its own current threads and to new ones, and never replays a send once the grant is gone", async () => {
  const { store, adapter, of } = handSocket();
  const patch = store.getState().patchConnection;
  const thread = { id: THREAD, runtime: "cursor", status: { type: "idle" as const } };
  store.setState({ threads: { byId: { [THREAD]: thread }, order: [] }, sync: { byThread: { [THREAD]: "current" } } });
  patch({ status: "ready", protocol: 1, features: SUBMIT_FEATURES, relayThreads: ["cursor", "claude"], harnessSends: [] });
  adapter.connected(SUBMIT_FEATURES);
  const params = { ...submitted("cursor-1"), harness: "cursor", provider: null };
  assert.equal(adapter.submit(params), false, "view only");
  patch({ harnessSends: ["claude"] });
  assert.equal(adapter.submit(params), false, "a grant for another harness");
  assert.equal(adapter.submit({ ...params, harness: "claude" }), false, "a thread of another harness than the send names");
  patch({ harnessSends: ["cursor", "claude"] });
  store.setState({ sync: { byThread: { [THREAD]: "outOfDate" } } });
  assert.equal(adapter.submit(params), false, "a copy of the thread that is out of date");
  store.setState({ sync: { byThread: { [THREAD]: "current" } } });
  const more = [{ ...params, clientMessageId: "new", harness: "claude", target: { general: true } }, { ...params, clientMessageId: "queued", followUp: "queue" }, { ...params, clientMessageId: "steered", followUp: "steer" }] as const;
  for (const other of more) assert.equal(adapter.submit(other), true, other.clientMessageId);
  assert.equal(adapter.submit(params), true);
  const sent = of("trebell/turn/submit");
  assert.deepEqual(sent.map(call => call.params), [...more, params]);
  for (const call of sent) call.unanswered("closed");
  adapter.dropped();await settle();
  patch({ harnessSends: ["claude"] });adapter.connected(SUBMIT_FEATURES);await settle();
  assert.deepEqual(of("trebell/turn/submit").slice(4).map(call => call.params), [more[0]], "only the harness that is still granted is tried again");
  assert.equal(sendState(store, "cursor-1"), "unanswered");
});

test("COMPOSER-HARNESS-01: what a harness says of its session and its models reaches the thread and the lists it is about, and no other", () => {
  const { store, adapter } = handSocket();
  adapter.connected(SUBMIT_FEATURES);
  const thread = (id: string) => ({ id, runtime: "claude", status: { type: "idle" as const }, providerMeta: { permissionProfile: "auto" } });
  store.setState({ threads: { byId: { [THREAD]: thread(THREAD), other: thread("other") }, order: [] } });
  const update = { commands: [{ name: "review", description: "Review it" }] };
  adapter.receive({ method: "thread/providerMetadata/updated", params: { threadId: THREAD, type: "available_commands_update", update } });
  adapter.receive({ method: "thread/providerMetadata/updated", params: { threadId: "never-opened", type: "available_commands_update", update } });
  adapter.receive({ method: "thread/runtimeInstance/updated", params: { threadId: THREAD, runtimeInstanceId: "work" } });
  const { byId } = store.getState().threads;
  assert.deepEqual(byId[THREAD]?.providerMeta, { permissionProfile: "auto", available_commands_update: update });
  assert.equal(byId[THREAD]?.runtimeInstanceId, "work");
  assert.deepEqual(byId["other"], thread("other"));
  assert.deepEqual(Object.keys(byId), [THREAD, "other"]);
  assert.deepEqual(store.getState().modelChanges, {});
  adapter.receive({ method: "agentRuntime/models/updated", params: { runtime: "antigravity" } });
  adapter.receive({ method: "agentRuntime/models/updated", params: { runtime: "antigravity" } });
  adapter.receive({ method: "agentRuntime/models/updated", params: {} });
  assert.deepEqual(store.getState().modelChanges, { antigravity: 2 });
});

test("WIRE-PHASE-01: a turn that goes on with another model names it at once, and a phase that names none leaves the model as it was", () => {
  const { store, adapter } = handSocket();
  adapter.connected(SUBMIT_FEATURES);
  adapter.receive({ method: "turn/started", params: { threadId: THREAD, turn: { id: "tu-1", status: "inProgress", startedAt: 1, startedAtMs: 1000, model: "gpt-6-astra", modelLabel: "GPT-6 Astra", items: [] } } });
  const shown = () => { const turn = store.getState().turns.byKey[store.getState().turns.byThread[THREAD]?.[0] ?? ""]; return [turn?.model, turn?.modelLabel, turn?.phase?.kind]; };
  const say = (more: object) => adapter.receive({ method: "trebell/turn/phase", params: { threadId: THREAD, turnId: "tu-1", phase: { kind: "working", startedAtMs: 1000 }, ...more } });
  say({ model: "gpt-5.6-sol", modelLabel: "GPT-5.6 Sol" });
  assert.deepEqual(shown(), ["gpt-5.6-sol", "GPT-5.6 Sol", "working"]);
  say({});
  assert.deepEqual(shown(), ["gpt-5.6-sol", "GPT-5.6 Sol", "working"]);
  say({ model: "gpt-5.6-mini", modelLabel: null });
  assert.deepEqual(shown(), ["gpt-5.6-mini", null, "working"]);
});

test("WIRE-USAGE-01 d, USAGE-COUNT-01: what a thread came to follows its usage frames and the frames of its own, goes with a null, and is not kept of a thread the window does not hold", () => {
  const { store, adapter } = handSocket();
  adapter.connected(SUBMIT_FEATURES);
  const counts = { totalTokens: 10, inputTokens: 10, cachedInputTokens: 0, cacheWriteInputTokens: 0, outputTokens: 0, reasoningOutputTokens: 0 };
  const cost = (turn: number, thread: number) => ({ turn: { amount: turn, about: true }, thread: { amount: thread, about: true, noPrice: 0 } });
  const used = (more: object) => adapter.receive({ method: "thread/tokenUsage/updated", params: { threadId: THREAD, turnId: "tu-1", tokenUsage: { total: counts, last: counts, modelContextWindow: null, cost: null }, ...more } });
  const say = (threadId: string, came: object | null) => adapter.receive({ method: "trebell/thread/cost", params: { threadId, cost: came } });
  const held = () => store.getState().usage.costs?.[THREAD] ?? null;
  used({ cost: cost(0.1, 1.1) });
  assert.deepEqual(held(), cost(0.1, 1.1));
  used({});
  assert.deepEqual(held(), cost(0.1, 1.1), "a frame that says nothing of it takes nothing back");
  say(THREAD, cost(0.2, 2.2));
  assert.deepEqual([held(), store.getState().usage.byThread[THREAD]?.usage.total.totalTokens], [cost(0.2, 2.2), 10]);
  say("never-opened", cost(1, 1));
  assert.deepEqual(Object.keys(store.getState().usage.costs ?? {}), [THREAD]);
  say(THREAD, null);
  assert.equal(held(), null);
});

test("WIRE-CODEX-03: a level picked in a Codex thread shows at once and is kept on the server, and what another window or Codex itself picks is read", async () => {
  const { store, adapter, of } = handSocket();
  adapter.connected(SUBMIT_FEATURES);
  const thread = (id: string) => ({ id, runtime: "codex", model: "gpt-6-astra", status: { type: "idle" as const }, settings: { effort: "medium", collaborationMode: { mode: "plan" } } });
  store.setState({ threads: { byId: { [THREAD]: thread(THREAD), other: thread("other") }, order: [] } });
  const kept = adapter.keepLevels(THREAD, { effort: "high" });
  const [told] = of("thread/settings/update");
  assert.deepEqual(told?.params, { threadId: THREAD, effort: "high" });
  assert.deepEqual(store.getState().threads.byId[THREAD]?.settings, { effort: "high", collaborationMode: { mode: "plan" } });
  told?.unanswered("closed");
  assert.equal(await kept, false);
  assert.deepEqual(store.getState().threads.byId[THREAD]?.settings, { effort: "high", collaborationMode: { mode: "plan" } }, "the next message names it");
  adapter.receive({ method: "thread/settings/updated", params: { threadId: THREAD, model: "gpt-6-mini", settings: { effort: null, serviceTier: "priority" } } });
  adapter.receive({ method: "thread/settings/updated", params: { threadId: "never-opened", model: "gpt-6-mini", settings: { effort: "low" } } });
  const { byId } = store.getState().threads;
  assert.deepEqual([byId[THREAD]?.model, byId[THREAD]?.settings], ["gpt-6-mini", { effort: null, serviceTier: "priority" }]);
  assert.deepEqual(byId["other"], thread("other"));
  assert.deepEqual(Object.keys(byId), [THREAD, "other"]);
});

test("WIRE-SUBMIT-01 j, WIRE-RESYNC-02: a submit the drop left unanswered is sent again after the reconnect, as it was and under the same client id, and the window goes on from the answer", async () => {
  const { store, adapter, of } = handSocket();
  adapter.connected(SUBMIT_FEATURES);
  assert.equal(adapter.submit(submitted("c-20"), "GPT-5.6"), true);
  const [first] = of("trebell/turn/submit");
  // The socket closes with the submit on its way: it fails the request and says the socket dropped, as the agent socket does.
  first?.unanswered("closed");
  adapter.dropped();
  await settle();
  assert.equal(sendState(store, "c-20"), "waiting", "the send waits through the drop");
  assert.equal(of("trebell/turn/submit").length, 1, "nothing is sent while the socket is down");
  adapter.connected(SUBMIT_FEATURES);
  const submits = of("trebell/turn/submit");
  assert.equal(submits.length, 2, "the reconnect sends the submit again");
  assert.deepEqual(submits[1]?.params, submits[0]?.params, "as it was, under the same client id");
  submits[1]?.answer({ submissionId: "sub-2b07" });
  await settle();
  assert.equal(sendState(store, "c-20"), "answered sub-2b07");
  assert.deepEqual(of("trebell/submission/read").map(request => request.params), [{ submissionId: "sub-2b07" }]);
  of("trebell/submission/read")[0]?.unanswered("closed");
  adapter.dropped();
  adapter.connected(SUBMIT_FEATURES);
  assert.equal(of("trebell/turn/submit").length, 2, "an answered send is not sent again; its submission is read instead");
  assert.deepEqual(of("trebell/submission/read").map(request => request.params), [{ submissionId: "sub-2b07" }, { submissionId: "sub-2b07" }]);
  await settle();
  assert.equal(store.getState().submissions.byId["sub-2b07"], undefined, "the previous socket's failure is not this read's outcome");
});

for (const outcome of ["queue", "steer", "refused", "newer phase"] as const) {
  test(`WIRE-SUBMIT-05: a follow-up finished during a lost submit answer, ${outcome}`, async t => {
    const { adapter, store, of } = handSocket();
    const drafts = new DraftStore(null);
    const key = threadDraftKey(THREAD);
    t.after(giveBackEndedDrafts(store, drafts));
    adapter.connected(SUBMIT_FEATURES);
    const attachment = { name: "notes.txt", path: "H:/fixture/notes.txt", size: 5, mime: "text/plain" };
    const draft = { ...submitted("follow").draft, attachments: [attachment] };
    const followUp = outcome === "queue" ? "queue" : "steer";
    adapter.submit({ ...submitted("follow"), draft, followUp });
    of("trebell/turn/submit")[0]?.unanswered("closed");
    adapter.dropped();
    await settle();
    drafts.setText(key, "Later");
    drafts.setText(threadDraftKey("other"), "Another thread");
    adapter.connected(SUBMIT_FEATURES);
    of("trebell/turn/submit")[1]?.answer({ submissionId: "sub-retry" });
    await settle();
    const read = of("trebell/submission/read")[0];
    const identity = { submissionId: "sub-retry", threadId: THREAD };
    if (outcome === "newer phase") {
      adapter.receive({ method: "trebell/submission/phase", params: { ...identity, step: "steer", state: "done", turnId: "live", atMs: 5 } });
      read?.answer({ ...identity, steps: [], state: "running" });
    } else if (outcome === "refused") {
      read?.answer({ ...identity, state: "failed", reason: "refused", error: { code: "steer-refused", message: "Turn ended" }, draft, steps: [] });
    } else {
      read?.answer({ ...identity, state: "done", steps: [{ step: followUp, state: "done" }], ...(followUp === "steer" ? { turnId: "live" } : {}) });
    }
    await settle();
    assert.equal(drafts.get(threadDraftKey("other")).text, "Another thread");
    assert.equal(drafts.get(key).text, outcome === "refused" ? "Fix the offsets\n\nLater" : "Later");
    assert.deepEqual(drafts.get(key).files.map(file => file.path), outcome === "refused" ? [attachment.path] : []);
    assert.equal(composerSendId(store.getState(), THREAD), null);
    assert.equal(store.getState().submissions.byId[identity.submissionId]?.state, outcome === "refused" ? "failed" : "done");
    assert.deepEqual(of("trebell/submission/read").map(request => request.params), [{ submissionId: "sub-retry" }]);
    assert.deepEqual(of("trebell/turn/submit")[1]?.params, of("trebell/turn/submit")[0]?.params);
  });
}

for (const same of [true, false]) {
  test(`WIRE-SUBMIT-03: Stop pressed before the lost submit answer waits for the ${same ? "matching" : "successor"} turn on resume`, async () => {
    const { adapter, of } = handSocket();
    const thread = { id: THREAD, runtime: "native" };
    adapter.connected(SUBMIT_FEATURES);
    adapter.showThread(THREAD);
    of("thread/resume")[0]?.answer({ thread, liveTurn: null });
    await settle();
    adapter.submit(submitted("first"));
    let released = 0;
    adapter.cancelSend("first", () => { released++; });
    of("trebell/turn/submit")[0]?.unanswered("closed");
    adapter.dropped();
    await settle();
    adapter.connected(SUBMIT_FEATURES);
    of("trebell/turn/submit")[1]?.answer({ submissionId: "s" });
    await settle();
    assert.deepEqual(of("trebell/submission/cancel").map(r => r.params), [{ submissionId: "s" }]);
    of("trebell/submission/cancel")[0]?.answer({ cancelled: false, turnId: "original" });
    await settle();
    assert.equal(of("turn/interrupt").length, 0, "no confirmed turn yet");
    const liveTurn = { id: same ? "original" : "next", status: "inProgress", items: [{ id: "user", type: "userMessage", clientId: same ? "first" : "other" }] };
    of("thread/resume")[1]?.answer({ thread, liveTurn });
    await settle();
    of("trebell/submission/read")[0]?.answer({ submissionId: "s", threadId: THREAD, turnId: "original", state: "done", steps: [{ step: "turn", state: "done" }] });
    await settle();
    assert.deepEqual(of("turn/interrupt").map(r => r.params), same ? [{ threadId: THREAD, turnId: "original" }] : []);
    assert.equal(released, same ? 0 : 1);
  });
}

test("WIRE-RESYNC-02: a new submit cannot race the read of the shown thread's permissions", async () => {
  const { adapter, of } = handSocket();
  adapter.connected(SUBMIT_FEATURES);
  adapter.showThread(THREAD);
  const thread = { id: THREAD, runtime: "native", providerMeta: { permissionProfile: "full" } };
  of("thread/resume")[0]?.answer({ thread });
  await settle();
  adapter.dropped();
  adapter.connected(SUBMIT_FEATURES);
  const draft = submitted("after-drop");
  assert.equal(adapter.submit(draft), false);
  assert.equal(of("trebell/turn/submit").length, 0);
  of("thread/resume")[1]?.answer({ thread: { ...thread, providerMeta: { permissionProfile: "read-only" } } });
  await settle();
  assert.equal(adapter.submit({ ...draft, permissionMode: "read-only" }), true);
  assert.equal(of("trebell/turn/submit").length, 1);
});

test("WIRE-RESYNC-02: a second thread's own resume cannot authorize a submit ahead of the held frames", async () => {
  const { adapter, of, store } = handSocket();
  adapter.connected(SUBMIT_FEATURES);
  adapter.showThread(THREAD);
  const thread = { id: THREAD, runtime: "native", providerMeta: { permissionProfile: "supervised" } };
  of("thread/resume")[0]!.answer({ thread });
  await settle();
  adapter.dropped();
  adapter.connected(SUBMIT_FEATURES);
  adapter.openThread(OTHER);
  of("thread/resume")[2]!.answer({ thread: { ...thread, id: OTHER, providerMeta: { permissionProfile: "full" } } });
  await settle();
  assert.equal(threadAccess(store.getState(), OTHER), "full");
  adapter.receive({ method: "turn/completed", params: { threadId: OTHER, turn: { id: "second", status: "completed", permissionProfile: "read-only", items: [] } } });
  const target = { threadId: OTHER };
  for (const followUp of [null, "queue", "steer"] as const) {
    assert.equal(adapter.submit({ ...submitted(`hold-${followUp}`), target, permissionMode: "full", followUp }), false);
  }
  assert.equal(of("trebell/turn/submit").length, 0);
  of("thread/resume")[1]!.answer({ thread });
  await settle();
  assert.equal(threadAccess(store.getState(), OTHER), "read-only");
  assert.equal(adapter.submit({ ...submitted("confirmed"), target, permissionMode: "read-only" }), true);
  assert.equal(of("trebell/turn/submit").length, 1);
});

test("WIRE-HISTORY-01: a page missing its cursor cannot authorize a new send or a stop on reconnect", async () => {
  const { adapter, of, store } = handSocket();
  const thread = { id: THREAD, runtime: "native" };
  const liveTurn = { id: "previous", status: "inProgress", items: [] };
  adapter.connected(SUBMIT_FEATURES);
  adapter.showThread(THREAD);
  of("thread/resume")[0]!.answer({ thread, liveTurn });
  await settle();
  adapter.dropped();
  adapter.connected(SUBMIT_FEATURES);
  of("thread/resume")[1]!.answer({ thread, liveTurn: { ...liveTurn, id: "current" } });
  await settle();
  of("thread/turns/list")[0]!.answer({ data: [{ ...liveTurn, status: "completed" }] });
  await settle();
  assert.equal(store.getState().sync.byThread[THREAD], "outOfDate");
  assert.notEqual(store.getState().sync.openFailures?.[THREAD], undefined);
  assert.equal(adapter.interrupt(THREAD, "previous"), false);
  assert.equal(adapter.interrupt(THREAD, "current"), false);
  for (const followUp of [null, "queue", "steer"] as const) {
    assert.equal(adapter.submit({ ...submitted(`not-ready-${followUp}`), followUp }), false);
  }
  assert.equal(of("trebell/turn/submit").length, 0);
  assert.equal(of("turn/interrupt").length, 0);
});

test("CONV-STOP-01: a ready socket does not authorize Stop or Force stop of a stale cached turn", async () => {
  const { adapter, of } = handSocket();
  adapter.connected(SUBMIT_FEATURES);
  adapter.showThread(THREAD);
  const thread = { id: THREAD, runtime: "native" };
  const liveTurn = { id: "previous", status: "inProgress", items: [], phase: { kind: "stop-unanswered", startedAtMs: 15000 } };
  of("thread/resume")[0]?.answer({ thread, liveTurn });
  await settle();
  adapter.dropped();
  adapter.connected(SUBMIT_FEATURES);
  assert.equal(adapter.interrupt(THREAD, "previous"), false);
  assert.equal(adapter.forceStop(THREAD, "previous"), false);
  of("thread/resume")[1]?.answer({ thread, liveTurn: { id: "current", status: "inProgress", items: [] } });
  await settle();
  of("thread/turns/list")[0]?.answer({ data: [{ ...liveTurn, status: "completed" }], nextCursor: null });
  await settle();
  assert.equal(adapter.interrupt(THREAD, "previous"), false);
  assert.equal(adapter.interrupt(THREAD, "current"), true);
  assert.deepEqual(of("turn/interrupt").map(r => r.params), [{ threadId: THREAD, turnId: "current" }]);
  assert.equal(of("turn/forceStop").length, 0);
});

test("WIRE-SUBMIT-01 k, WIRE-SOCKET-01 c: a submit with no answer within its 60 s is sent again once at once; when that one has no answer either the send ends unanswered and is sent no third time, also when it was sent again after a reconnect", async () => {
  const { store, adapter, of } = handSocket();
  adapter.connected(SUBMIT_FEATURES);
  adapter.submit(submitted("c-20"));
  of("trebell/turn/submit")[0]?.unanswered("timeout");
  await settle();
  assert.equal(of("trebell/turn/submit").length, 2, "sent again at once");
  assert.deepEqual(of("trebell/turn/submit")[1]?.params, submitted("c-20"));
  assert.equal(sendState(store, "c-20"), "waiting");
  of("trebell/turn/submit")[1]?.unanswered("timeout");
  await settle();
  assert.equal(sendState(store, "c-20"), "unanswered", "the window waits for it no longer");
  assert.equal(of("trebell/turn/submit").length, 2, "no third submit");
  adapter.dropped();
  adapter.connected(SUBMIT_FEATURES);
  assert.equal(of("trebell/turn/submit").length, 2, "nor after a reconnect");
  // Sent again after a reconnect, it has one 60 s of its own.
  adapter.submit(submitted("c-21"));
  of("trebell/turn/submit")[2]?.unanswered("closed");
  adapter.dropped();
  await settle();
  adapter.connected(SUBMIT_FEATURES);
  assert.equal(of("trebell/turn/submit").length, 4);
  of("trebell/turn/submit")[3]?.unanswered("timeout");
  await settle();
  assert.equal(sendState(store, "c-21"), "unanswered");
  assert.equal(of("trebell/turn/submit").length, 4, "the submit sent again after the reconnect is not sent a third time");
});

test("WIRE-SUBMIT-01: an answer that names no submission ends the send as unanswered, an answer of -32602 is the server's refusal in its own words, and a reconnect whose hello no longer takes the submit ends a send left waiting", async () => {
  const { store, adapter, of } = handSocket();
  adapter.connected(SUBMIT_FEATURES);
  adapter.submit(submitted("c-20"));
  adapter.submit(submitted("c-21"));
  adapter.submit(submitted("c-22"));
  const [named, refused, dropped] = of("trebell/turn/submit");
  named?.answer({});
  refused?.refuse(-32602, "The send's params could not be read.");
  dropped?.unanswered("closed");
  adapter.dropped();
  await settle();
  assert.equal(sendState(store, "c-20"), "unanswered");
  assert.equal(sendState(store, "c-21"), "refused: The send's params could not be read.");
  assert.equal(sendState(store, "c-22"), "waiting");
  adapter.connected(TIMELINE_FEATURES);
  assert.equal(sendState(store, "c-22"), "unanswered", "a server that no longer takes the submit cannot be asked again");
  assert.equal(of("trebell/turn/submit").length, 3);
});

test("WIRE-SUBMIT-03, CONV-STOP-01 c: Stop of a send on its way sends one trebell/submission/cancel once the submit's answer names the submission, and a cancel answered too late stops the turn with one turn/interrupt", async () => {
  const { adapter, of } = handSocket();
  adapter.connected(SUBMIT_FEATURES);
  adapter.submit(submitted("c-20"));
  assert.equal(adapter.cancelSend("c-20"), true, "a Stop before the answer is kept");
  assert.equal(of("trebell/submission/cancel").length, 0, "nothing to cancel until the answer names the submission");
  of("trebell/turn/submit")[0]?.answer({ submissionId: "sub-2b07" });
  await settle();
  assert.deepEqual(of("trebell/submission/cancel").map(request => request.params), [{ submissionId: "sub-2b07" }]);
  of("trebell/submission/cancel")[0]?.answer({ cancelled: true });
  await settle();
  assert.equal(of("turn/interrupt").length, 0);
  // Too late: the turn exists, and its Stop is the turn's.
  adapter.submit(submitted("c-21"));
  of("trebell/turn/submit")[1]?.answer({ submissionId: "sub-3c11" });
  await settle();
  adapter.receive({ method: "trebell/submission/phase", params: { submissionId: "sub-3c11", step: "turn", state: "running", atMs: 1, threadId: THREAD } });
  assert.equal(adapter.cancelSend("c-21"), true);
  assert.deepEqual(of("trebell/submission/cancel")[1]?.params, { submissionId: "sub-3c11" });
  of("trebell/submission/cancel")[1]?.answer({ cancelled: false, turnId: "tu-9" });
  await settle();
  assert.deepEqual(of("turn/interrupt").map(request => request.params), [{ threadId: THREAD, turnId: "tu-9" }]);
  // Nothing to cancel: a send the server refused, one the window never made, and any while the socket is down.
  adapter.submit(submitted("c-22"));
  of("trebell/turn/submit")[2]?.refuse(-32602, "The send's params could not be read.");
  await settle();
  assert.equal(adapter.cancelSend("c-22"), false);
  assert.equal(adapter.cancelSend("c-99"), false);
  adapter.dropped();
  assert.equal(adapter.cancelSend("c-21"), false);
  assert.equal(of("trebell/submission/cancel").length, 2);
});

test("WIRE-SUBMIT-03: a late cancel reply for an ended turn cannot interrupt the next turn in the thread", async () => {
  const { adapter, of } = handSocket();
  adapter.connected(SUBMIT_FEATURES);
  adapter.submit(submitted("c-late"));
  of("trebell/turn/submit")[0]?.answer({ submissionId: "sub-first" });
  await settle();
  adapter.receive({ method: "trebell/submission/phase", params: { submissionId: "sub-first", step: "turn", state: "running", atMs: 1, threadId: THREAD } });
  assert.equal(adapter.cancelSend("c-late"), true);
  adapter.receive({ method: "turn/completed", params: { threadId: THREAD, turn: { id: "first", status: "completed", items: [] } } });
  adapter.receive({ method: "turn/started", params: { threadId: THREAD, turn: { id: "next", status: "inProgress", items: [] } } });
  of("trebell/submission/cancel")[0]?.answer({ cancelled: false, turnId: "first" });
  await settle();
  assert.equal(of("turn/interrupt").length, 0);
});

test("WIRE-PHASE-02: the interrupt answer can report an unanswered Stop, but never revives an ended turn", async () => {
  const { store, adapter, of } = handSocket();
  adapter.connected(SUBMIT_FEATURES);
  for (const turnId of ["first", "later"]) {
    adapter.receive({ method: "trebell/turn/phase", params: { threadId: THREAD, turnId, phase: { kind: "stopping", startedAtMs: 5000 } } });
    adapter.interrupt(THREAD, turnId);
    if (turnId === "later") adapter.receive({ method: "turn/completed", params: { threadId: THREAD, turn: { id: turnId, status: "cancelled", items: [] } } });
    of("turn/interrupt").at(-1)?.answer({ ok: true, unanswered: true });
    await settle();
    const turn = selectTurn(turnKey(THREAD, turnId))(store.getState());
    assert.equal(turn?.phase?.kind ?? null, turnId === "first" ? "stop-unanswered" : null);
    if (turnId === "first") assert.equal(turn?.stopStartedAtMs, 5000);
  }
});

test("CONV-STOP-01: a second Force stop before the answer sends nothing, and a refusal permits a retry", async () => {
  const { adapter, of } = handSocket();
  adapter.connected(SUBMIT_FEATURES);
  adapter.receive({ method: "trebell/turn/phase", params: { threadId: THREAD, turnId: "tu-8", phase: { kind: "stop-unanswered", startedAtMs: 16000 } } });
  assert.equal(adapter.forceStop(THREAD, "tu-8"), true);
  assert.equal(adapter.forceStop(THREAD, "tu-8"), false);
  assert.equal(of("turn/forceStop").length, 1);
  of("turn/forceStop")[0]?.refuse(-32000, "Try again.");
  await settle();
  assert.equal(adapter.forceStop(THREAD, "tu-8"), true);
  assert.equal(of("turn/forceStop").length, 2);
});

test("CONV-STOP-01, WIRE-PHASE-02: Stop of a running turn is one turn/interrupt and Force stop one turn/forceStop, each while the socket is ready; while it is down neither sends anything", async () => {
  const { adapter, of } = handSocket();
  adapter.connected(SUBMIT_FEATURES);
  assert.equal(adapter.interrupt(THREAD, "tu-8"), true);
  assert.equal(adapter.forceStop(THREAD, "tu-8"), true);
  assert.deepEqual(of("turn/interrupt").map(request => request.params), [{ threadId: THREAD, turnId: "tu-8" }]);
  assert.deepEqual(of("turn/forceStop").map(request => request.params), [{ threadId: THREAD, turnId: "tu-8" }]);
  // A Stop with no answer, or a refused Force stop, leaves the turn to its own frames and throws nothing.
  of("turn/interrupt")[0]?.unanswered("timeout");
  of("turn/forceStop")[0]?.refuse(-32000, "The turn has ended.");
  await settle();
  adapter.dropped();
  assert.equal(adapter.interrupt(THREAD, "tu-8"), false);
  assert.equal(adapter.forceStop(THREAD, "tu-8"), false);
  assert.equal(of("turn/interrupt").length + of("turn/forceStop").length, 2);
});

test("a draft shares its thread lookup, but only with callers on the same connection", async () => {
  const { adapter, store, of } = handSocket();
  const results: (string | null)[] = [];
  adapter.connected(TIMELINE_FEATURES);
  assert.equal(adapter.readThreadRecord(THREAD), true);
  assert.equal(adapter.readThreadRecord(THREAD, reason => results.push(reason)), false);
  adapter.dropped();
  adapter.connected(TIMELINE_FEATURES);
  assert.equal(adapter.readThreadRecord(THREAD, reason => results.push(reason)), true, "the new socket starts its own lookup");
  of("thread/read")[0]?.answer({ thread: { id: THREAD, runtime: "native", cwd: "H:/work/old" } });
  await settle();
  assert.equal(store.getState().threads.byId[THREAD], undefined);
  assert.deepEqual([...results], [], "no old destination or failure is delivered to the draft");
  assert.equal(adapter.readThreadRecord(THREAD), false, "the stale answer did not retire the newer lookup");
  of("thread/read")[1]?.refuse(-32603, "Folder unavailable");
  await settle();
  assert.deepEqual([...results], ["Folder unavailable"]);
  assert.equal(store.getState().sync.openFailures?.[THREAD], "Folder unavailable");
  assert.equal(adapter.readThreadRecord(THREAD), true);
  assert.equal(store.getState().sync.openFailures?.[THREAD], undefined);
  assert.equal(adapter.readThreadRecord(THREAD, reason => results.push(reason)), false);
  of("thread/read")[2]?.answer({ thread: { id: THREAD, runtime: "native", cwd: "H:/work/new" } });
  await settle();
  assert.deepEqual(results, ["Folder unavailable", null]);
  assert.equal(store.getState().threads.byId[THREAD]?.cwd, "H:/work/new");
  assert.equal(of("thread/resume").length, 0);
});

test("PRIN-NATIVE-01 (DECISIONS, U1-11 review): a thread's own record is read alone, which starts nothing: one thread/read without its turns, its record kept with no resume, no page and no show, and no read while the socket is down or one of it is on its way", async () => {
  const { store, adapter, asked, of } = handSocket();
  assert.equal(adapter.readThreadRecord("th-claude"), false, "nothing is sent before the socket is ready");
  adapter.connected(TIMELINE_FEATURES);
  assert.equal(adapter.readThreadRecord("th-claude"), true);
  assert.equal(adapter.readThreadRecord("th-claude"), false, "one read of a thread's record at a time");
  assert.deepEqual(
    asked.map(request => [request.method, request.params]),
    [["thread/read", { threadId: "th-claude", includeTurns: false }]],
  );
  of("thread/read")[0]?.answer({ thread: { id: "th-claude", runtime: "claude", cwd: "H:/work/parser", status: { type: "idle" }, turns: [] } });
  await settle();
  const state = store.getState();
  assert.equal(state.threads.byId["th-claude"]?.runtime, "claude", "the record names the thread's harness");
  assert.equal(adapter.shownThread, null, "the thread is not shown");
  assert.deepEqual(state.cache.opened, [], "nor opened in the cache");
  assert.equal(state.sync.byThread["th-claude"], undefined, "nor read");
  assert.deepEqual(asked.map(request => request.method), ["thread/read"], "no resume and no page");
  // An answer that names another thread is not taken as this one's, and a thread the server does not have changes nothing; either can be
  // asked for again once its read ended.
  adapter.readThreadRecord("th-41");
  of("thread/read")[1]?.answer({ thread: { id: "th-other", runtime: "native", status: { type: "idle" }, turns: [] } });
  adapter.readThreadRecord("th-gone");
  of("thread/read")[2]?.refuse(-32603, "Thread not found");
  await settle();
  assert.equal(store.getState().threads.byId["th-41"], undefined);
  assert.equal(store.getState().threads.byId["th-other"], undefined);
  assert.equal(store.getState().threads.byId["th-gone"], undefined);
  assert.equal(adapter.readThreadRecord("th-gone"), true, "asked again once the first read ended");
  // A read the drop cut off changes nothing either, and while the socket is down nothing is sent.
  of("thread/read")[3]?.unanswered("closed");
  adapter.dropped();
  await settle();
  assert.equal(store.getState().threads.byId["th-gone"], undefined);
  assert.equal(adapter.readThreadRecord("th-gone"), false);
  assert.equal(of("thread/read").length, 4);
});

const stored = { id: THREAD, runtime: "native", status: { type: "idle" }, model: "demo", providerMeta: { permissionProfile: "supervised" } };
const row = { id: THREAD, harness: "native", seq: 1, title: "Parser", activityAtMs: 12, section: { kind: "active", name: null } };

test("KEYS-TABLE-01: an opening Stop uses one explicit feed turn and refuses stale, foreign and speculative reads", async () => {
  const { adapter, of } = handSocket(true);
  const working = { ...row, run: "working", activeTurnId: "one" };
  adapter.connected(ALL_FEATURES);
  of("trebell/threads/list")[0]!.answer({ threads: [working], seq: 1, nextCursor: null });
  await settle();
  adapter.readAhead(THREAD);
  assert.equal(adapter.interruptOpening(THREAD), false, "hover alone is not an open");
  adapter.openThread(THREAD);
  assert.equal(adapter.interruptOpening("other"), false);
  assert.equal(adapter.interruptOpening(THREAD), true);
  assert.equal(adapter.interruptOpening(THREAD), false, "held shortcut does not repeat the interrupt");
  assert.equal(adapter.forceStop(THREAD, "one"), false, "the feed does not authorize Force stop");
  of("turn/interrupt")[0]!.answer({ ok: false });
  await settle();
  assert.equal(adapter.interruptOpening(THREAD), true, "a rejection releases the press");
  adapter.dropped();
  adapter.connected(ALL_FEATURES);
  assert.equal(adapter.interruptOpening(THREAD), false, "the previous connection's feed may name the wrong turn");
  assert.deepEqual(of("turn/interrupt").map(request => request.params), Array(2).fill({ threadId: THREAD, turnId: "one" }));
  adapter.dispose();
});

test("COMPOSER-SEND-01: an earlier harness lookup cannot change the access level of a thread opened from the recovered feed", async () => {
  const { store, adapter, of } = handSocket(true);
  adapter.connected(ALL_FEATURES);
  of("trebell/threads/list")[0]!.answer({ threads: [], seq: 0, nextCursor: null });
  await settle();
  assert.equal(adapter.readThreadRecord(THREAD), true);
  adapter.receive({ method: "trebell/threads/changed", params: { threads: [row], removed: [], seq: 1 } });
  adapter.openThread(THREAD);
  of("thread/resume")[0]!.answer({ thread: stored });
  await settle();
  of("thread/turns/list")[0]!.answer({ data: [], nextCursor: null });
  await settle();
  assert.equal(threadAccess(store.getState(), THREAD), "supervised");
  of("thread/read")[0]!.answer({ thread: { ...stored, providerMeta: { permissionProfile: "full" } } });
  await settle();
  assert.equal(threadAccess(store.getState(), THREAD), "supervised");
});

test("CONV-HISTORY-02: opening supersedes a hover page, even when that page arrives after the opened turn ended", async () => {
  const { store, adapter, of } = handSocket(true);
  adapter.connected(TIMELINE_FEATURES);
  assert.equal(adapter.readAhead(THREAD), true);
  adapter.openThread(THREAD);
  of("thread/resume")[0]!.answer({ thread: stored });
  await settle();
  of("thread/turns/list")[1]!.answer({ data: [TU_7], nextCursor: null });
  await settle();
  const status = () => store.getState().turns.byKey[turnKey(THREAD, TU_7.id)]?.status;
  assert.equal(status(), "completed");
  of("thread/turns/list")[0]!.answer({ data: [{ ...TU_7, status: "inProgress" }], nextCursor: null });
  await settle();
  assert.equal(status(), "completed");
});

test("WIRE-RESYNC-02: a superseded hover no longer holds the opened thread's frames", async () => {
  const { store, adapter, of } = handSocket();
  adapter.connected(TIMELINE_FEATURES);
  adapter.readAhead(THREAD);
  adapter.openThread(THREAD);
  adapter.receive({ method: "thread/name/updated", params: { threadId: THREAD, name: "New title" } });
  of("thread/resume")[0]!.answer({ thread: stored });
  await settle();
  assert.equal(store.getState().threads.byId[THREAD]?.name, "New title");
  of("thread/turns/list")[0]!.refuse(-32603, "Old page");
  await settle();
  assert.equal(store.getState().sync.byThread[THREAD], "current");
});

async function archiveAndUndo(socket: ReturnType<typeof handSocket>) {
  const { adapter, of } = socket;
  const removal = adapter.removeThread(THREAD, "archive");
  of("thread/archive")[0]!.answer({ thread: { ...stored, archived: true } });
  await removal;
  assert.equal(socket.store.getState().feed.records[THREAD], undefined);
  const undo = adapter.unarchive(THREAD);
  of("thread/unarchive")[0]!.answer({ thread: stored });
  await undo;
}

test("SIDEBAR-ARCHIVE-01: Archive and Undo between two changed frames restore the row even when the feed has no change to send", async () => {
  const socket = handSocket();
  const { adapter, store, of } = socket;
  adapter.connected(ALL_FEATURES);
  of("trebell/threads/list")[0]!.answer({ threads: [row], seq: 1, nextCursor: null });
  await settle();
  await archiveAndUndo(socket);
  assert.deepEqual(store.getState().threads.order, [THREAD]);
  assert.deepEqual(store.getState().feed.records[THREAD], row);
});

test("SIDEBAR-ARCHIVE-01: reopening after Undo has its own resume, its own held frames and no error from the old open", async () => {
  const socket = handSocket();
  const { adapter, store, of } = socket;
  adapter.connected(TIMELINE_FEATURES);
  adapter.openThread(THREAD);
  await archiveAndUndo(socket);
  adapter.openThread(THREAD);
  of("thread/resume")[0]!.refuse(-32603, "Before archive");
  await settle();
  assert.equal(of("thread/resume").length, 2);
  assert.equal(store.getState().sync.openFailures?.[THREAD], undefined);
  adapter.showThread(null);
  adapter.openThread(THREAD);
  assert.equal(of("thread/resume").length, 2, "the new read is still pending");
  adapter.receive({ method: "thread/name/updated", params: { threadId: THREAD, name: "After archive" } });
  of("thread/resume")[1]!.answer({ thread: stored });
  await settle();
  assert.equal(store.getState().threads.byId[THREAD]?.name, "After archive");
  assert.equal(store.getState().sync.byThread[THREAD], "current");
});

test("SIDEBAR-ARCHIVE-01: an old successful resume cannot read a page or keep holding frames after a fresh open", async () => {
  const socket = handSocket(true);
  const { adapter, store, of } = socket;
  adapter.connected(TIMELINE_FEATURES);
  adapter.openThread(THREAD);
  await archiveAndUndo(socket);
  adapter.openThread(THREAD);
  assert.equal(of("thread/resume").length, 2);
  of("thread/resume")[1]!.answer({ thread: stored });
  await settle();
  of("thread/turns/list")[0]!.answer({ data: [], nextCursor: null });
  await settle();
  adapter.receive({ method: "thread/name/updated", params: { threadId: THREAD, name: "Current" } });
  assert.equal(store.getState().threads.byId[THREAD]?.name, "Current");
  of("thread/resume")[0]!.answer({ thread: { ...stored, name: "Old" } });
  await settle();
  assert.equal(of("thread/turns/list").length, 1);
  assert.equal(store.getState().threads.byId[THREAD]?.name, "Current");
});

test("SIDEBAR-ARCHIVE-01: a page from before Archive cannot answer a fresh request for the same cursor after Undo", async () => {
  const socket = handSocket(true);
  const { adapter, store, of } = socket;
  adapter.connected(TIMELINE_FEATURES);
  const openAndAsk = async () => {
    adapter.openThread(THREAD);
    of("thread/resume").at(-1)!.answer({ thread: stored });
    await settle();
    of("thread/turns/list").at(-1)!.answer({ data: [TU_7], nextCursor: "older" });
    await settle();
    assert.equal(adapter.readEarlier(THREAD), true);
    return of("thread/turns/list").at(-1)!;
  };
  const old = await openAndAsk();
  await archiveAndUndo(socket);
  const fresh = await openAndAsk();
  old.refuse(-32603, "Old error");
  await settle();
  assert.deepEqual(store.getState().history.byThread[THREAD], { cursor: "older", state: "loading", reason: null });
  fresh.answer({ data: [{ ...TU_7, id: "tu-6" }], nextCursor: null });
  await settle();
  assert.deepEqual(store.getState().turns.byThread[THREAD], [turnKey(THREAD, "tu-6"), turnKey(THREAD, TU_7.id)]);
});

test("CONV-PLAN-01, WIRE-RESYNC-02: a turn's plan is replaced whole as it is revised, and a read or an end that left before the last revision never brings back an older one", () => {
  const { store, adapter } = handSocket();
  adapter.connected(SUBMIT_FEATURES);
  const plan = (status: string, updatedAtMs: number) => ({ id: null, steps: [{ text: "Run the tests", status }], afterItemId: null, startedAtMs: 1, updatedAtMs });
  const turn = { id: "tu-plan", status: "inProgress", items: [] };
  const held = () => store.getState().turns.byKey[turnKey(THREAD, "tu-plan")]?.plan?.steps[0]?.status;
  adapter.receive({ method: "turn/started", params: { threadId: THREAD, turn: { ...turn, plan: plan("pending", 1) } } });
  assert.equal(held(), "pending");
  adapter.receive({ method: "trebell/turn/plan", params: { threadId: THREAD, turnId: "tu-plan", plan: plan("inProgress", 3) } });
  adapter.receive({ method: "trebell/turn/plan", params: { threadId: THREAD, turnId: "tu-plan", plan: null } });
  assert.equal(held(), "inProgress");
  store.setState(withTurnRecord(store.getState(), THREAD, { ...turn, status: "inProgress", plan: plan("pending", 2) } as never));
  assert.equal(held(), "inProgress", "a page that left earlier");
  adapter.receive({ method: "turn/completed", params: { threadId: THREAD, turn: { ...turn, status: "completed", plan: plan("completed", 4) } } });
  assert.equal(held(), "completed");
  store.setState(withTurnRecord(store.getState(), THREAD, { ...turn, status: "completed" } as never, { ended: true }));
  assert.equal(held(), "completed", "a copy without one keeps it");
});
