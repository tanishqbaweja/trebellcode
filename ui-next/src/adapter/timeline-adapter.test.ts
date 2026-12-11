import assert from "node:assert/strict";
import test from "node:test";
import { FramePlayer, type FrameSequence, type FrameStep } from "../player/frame-player";
import {
  APPROVAL,
  APPROVAL_REQUEST,
  NATIVE_TEXTS,
  NATIVE_TURN,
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
} from "../player/sequences";
import { createTrebellStore, itemKey, selectItem, selectItemKeys, selectThreadOrder, selectTurn, selectTurnKeys, turnKey, type TrebellState, type TrebellStore } from "../store/store";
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
  (state.items.byKey[itemKey(THREAD, turnId, itemId)] as unknown as Record<string, unknown> | undefined)?.[name];
const text = (state: TrebellState, turnId: string, itemId: string): unknown => field(state, turnId, itemId, "text");
const itemIds = (state: TrebellState, turnId: string): string[] => (state.items.byTurn[turnKey(THREAD, turnId)] ?? []).map(key => (JSON.parse(key) as string[])[2] ?? "");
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
  assert.ok(store.getState().items.byKey[key]);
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
    for (const key of store.getState().items.byTurn[turnKey(THREAD, "tu-8")] ?? []) if (!items.has(key)) items.set(key, watch(store, selectItem(key)));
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
  assert.deepEqual(state.items.byTurn[turnKey("th-77", "tu-2")], undefined);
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
