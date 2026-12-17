import assert from "node:assert/strict";
import test from "node:test";
import { TimelineAdapter, type ServerMessage } from "../adapter/timeline-adapter";
import type { TimelineItem } from "../protocol/wire";
import { CACHE_THREADS, createTrebellStore, emptyTimeline, itemKey, turnKey, type CacheState, type TimelineSlices, type TrebellStore } from "./store";
import { cacheAfterOpen, cacheAfterTouch, withItems, withoutThreads, withSendStarted, withSubmissionPhase, withSync, withTurnRecord, withUsage } from "./timeline";

// The cache of recent timelines (CONV-HISTORY-02, PERF-P4): the store keeps the timelines of the threads opened last, at most
// CACHE_THREADS of them, and drops a thread's timeline whole once it leaves; what it keeps is bounded by those threads, not by how often
// they open. The adapter opens a thread in the cache as it shows it, as the person opens it or as it is read ahead, and keeps the frames
// of a thread it does not hold only while the cache has room.

const apply = (state: TimelineSlices, change: Partial<TimelineSlices>): TimelineSlices => ({ ...state, ...change });
const ids = (count: number, from = 1): string[] => Array.from({ length: count }, (_, index) => `th-${String(from + index)}`);
const EMPTY: CacheState = { opened: [], touched: [] };

/** The cache after opening these threads in turn, with the thread shown (pinned) given for each, and every thread each open dropped. */
function openAll(threads: readonly string[], pinned: (threadId: string) => string | null = threadId => threadId): { cache: CacheState; evicted: string[] } {
  let cache = EMPTY;
  const evicted: string[] = [];
  for (const threadId of threads) {
    const next = cacheAfterOpen(cache, threadId, pinned(threadId));
    cache = next.cache;
    evicted.push(...next.evicted);
  }
  return { cache, evicted };
}

test("PERF-P4: the cache keeps the 10 threads opened last, and opening an eleventh drops the one opened longest ago", () => {
  assert.equal(CACHE_THREADS, 10);
  const ten = openAll(ids(10));
  assert.deepEqual(ten.cache.opened, ids(10));
  assert.deepEqual(ten.evicted, [], "ten threads fit");
  const eleven = openAll(ids(11));
  assert.deepEqual(eleven.cache.opened, ids(10, 2), "the first is dropped, the others kept in the order they opened");
  assert.deepEqual(eleven.evicted, ["th-1"]);
});

test("PERF-P4: opening a thread the cache holds makes it the one opened last and drops nothing; opening it again as the last changes nothing", () => {
  const { cache } = openAll(ids(10));
  const again = cacheAfterOpen(cache, "th-1", "th-1");
  assert.deepEqual(again.cache.opened, [...ids(9, 2), "th-1"]);
  assert.deepEqual(again.evicted, []);
  const same = cacheAfterOpen(again.cache, "th-1", "th-1");
  assert.equal(same.cache, again.cache, "the cache keeps its object");
  // Now th-2 is the one opened longest ago: an eleventh thread drops it, not th-1.
  assert.deepEqual(cacheAfterOpen(again.cache, "th-11", "th-11").evicted, ["th-2"]);
});

test("PERF-P4: what the cache keeps is bounded by its threads, not by how often they open: 30 opens over 12 threads keep 10", () => {
  const threads = Array.from({ length: 30 }, (_, index) => `th-${String((index % 12) + 1)}`);
  const { cache, evicted } = openAll(threads);
  assert.equal(cache.opened.length, CACHE_THREADS);
  assert.deepEqual(cache.opened, threads.slice(-10), "the ten opened last, the one opened longest ago first");
  assert.equal(evicted.length, 30 - CACHE_THREADS - 0, "every open past the tenth that brought a thread the cache did not hold dropped one");
});

test("PERF-P4: the thread shown is never dropped, even when ten threads read ahead after it were opened since", () => {
  // th-1 shows; th-2 to th-12 are read ahead one after another while it shows.
  const { cache, evicted } = openAll(["th-1", ...ids(11, 2)], () => "th-1");
  assert.ok(cache.opened.includes("th-1"), "the thread shown stays");
  assert.equal(cache.opened.length, CACHE_THREADS);
  assert.deepEqual(evicted, ["th-2", "th-3"], "the oldest read ahead go in its place");
});

test("PERF-P4: a thread only touched by its frames takes a free place, and an open drops it before any thread the window opened", () => {
  let cache = openAll(ids(8)).cache;
  const touched = cacheAfterTouch(cache, "th-x");
  assert.ok(touched);
  cache = touched;
  assert.deepEqual(cache.touched, ["th-x"]);
  assert.equal(cacheAfterTouch(cache, "th-x"), cache, "a thread held stays as it is");
  const full = cacheAfterTouch(cache, "th-y");
  assert.ok(full);
  assert.equal(cacheAfterTouch(full, "th-z"), null, "a full cache takes no thread in for its frames");
  const opened = cacheAfterOpen(full, "th-9", "th-9");
  assert.deepEqual(opened.evicted, ["th-x"], "the touched thread goes first");
  assert.deepEqual(opened.cache.opened, ids(9));
  // A touched thread the window then opens becomes an opened one.
  const promoted = cacheAfterOpen(full, "th-y", "th-y");
  assert.deepEqual(promoted.cache.touched, ["th-x"]);
  assert.equal(promoted.cache.opened.at(-1), "th-y");
});

const segment = (id: string, text: string): TimelineItem => ({ type: "textSegment", id, phase: "final", text, reply: null, superseded: null }) as TimelineItem;

test("PERF-P4: a thread that leaves the cache leaves the store whole, and every other thread's timeline keeps its objects; a send still on its way stays", () => {
  let state = emptyTimeline();
  for (const threadId of ["th-1", "th-2"]) {
    state = apply(state, withTurnRecord(state, threadId, { id: "tu-1", status: "completed", items: [] }, { ended: true, whole: true }));
    state = apply(state, withItems(state, threadId, "tu-1", [segment("s1", `The reply of ${threadId}.`)], "insert"));
    state = apply(state, withSync(state, threadId, "current"));
    state = apply(state, withUsage(state, threadId, "tu-1", { total: { totalTokens: 1, inputTokens: 1, cachedInputTokens: 0, cacheWriteInputTokens: 0, outputTokens: 0, reasoningOutputTokens: 0 }, last: { totalTokens: 1, inputTokens: 1, cachedInputTokens: 0, cacheWriteInputTokens: 0, outputTokens: 0, reasoningOutputTokens: 0 }, modelContextWindow: 1, cost: null }));
  }
  state = apply(state, { history: { byThread: { "th-1": { cursor: "turn:tu-0", state: "idle", reason: null } } } });
  const send = (clientMessageId: string) => ({ clientMessageId, threadId: "th-1", draft: { text: "Go on", attachments: [], contextChips: [] }, harness: "native", model: null, modelLabel: null, permissionMode: "supervised", followUp: null, submissionId: null, refused: false, reason: null, unanswered: false });
  state = apply(state, withSendStarted(state, { ...send("c-done"), submissionId: "sub-done" }));
  state = apply(state, withSendStarted(state, send("c-waiting")));
  state = apply(state, withSubmissionPhase(state, { submissionId: "sub-done", step: "turn", state: "done", threadId: "th-1", turnId: "tu-1", atMs: 1 }));
  const before = state;
  const after = apply(state, withoutThreads(state, ["th-1"]));
  assert.equal(after.turns.byThread["th-1"], undefined);
  assert.equal(after.turns.byKey[turnKey("th-1", "tu-1")], undefined);
  assert.equal(after.items.byThread["th-1"], undefined);
  assert.equal(after.sync.byThread["th-1"], undefined);
  assert.equal(after.usage.byThread["th-1"], undefined);
  assert.equal(after.history.byThread["th-1"], undefined);
  assert.equal(after.submissions.byId["sub-done"], undefined, "a submission that ended goes with its thread");
  assert.equal(after.sends.byClientId["c-done"], undefined, "and its send");
  assert.ok(after.sends.byClientId["c-waiting"], "a send still on its way stays");
  assert.equal(after.items.byThread["th-2"], before.items.byThread["th-2"], "th-2's items keep their object");
  assert.equal(after.turns.byKey[turnKey("th-2", "tu-1")], before.turns.byKey[turnKey("th-2", "tu-1")]);
  assert.deepEqual(withoutThreads(after, ["th-1"]), {}, "a thread the store no longer holds changes nothing");
});

// A transport for the adapter that answers the reads of threads made from their ids (3 turns each, or 45 for th-long) and keeps every
// request it got: the server of these tests.
interface Scripted {
  readonly sent: { method: string; params: Record<string, unknown> }[];
  request(method: string, params: unknown): Promise<unknown>;
  failNext: string | null;
  forget: boolean;
  /** While set, a page of earlier turns waits in held until the test answers it. */
  holdPages: boolean;
  readonly held: (() => void)[];
}

const storedTurn = (threadId: string, index: number) => ({
  id: `tu-${String(index)}`,
  status: "completed",
  itemsView: "full",
  items: [
    { type: "userMessage", id: `user-tu-${String(index)}`, clientId: null, content: [{ type: "text", text: `Step ${String(index)}` }] },
    segment(`segment-tu-${String(index)}`, `Step ${String(index)} of ${threadId} is done.`),
  ],
});

function scripted(): Scripted {
  const server: Scripted = {
    sent: [],
    failNext: null,
    forget: false,
    holdPages: false,
    held: [],
    request(method, params) {
      const given = (params ?? {}) as Record<string, unknown>;
      server.sent.push({ method, params: given });
      const threadId = String(given["threadId"] ?? "");
      const count = threadId === "th-long" ? 45 : 3;
      if (method === "thread/resume") return Promise.resolve({ thread: { id: threadId, runtime: "native", name: threadId, status: { type: "idle" }, turns: [], historyMode: "paginated" }, turnsBackwardsCursor: null, itemsBackwardsCursor: null });
      if (method === "thread/turns/list") {
        const cursor = typeof given["cursor"] === "string" ? given["cursor"] : null;
        if (cursor !== null && server.failNext !== null) {
          const message = server.failNext;
          server.failNext = null;
          return Promise.reject(Object.assign(new Error(message), { code: -32603 }));
        }
        if (cursor !== null && server.forget) {
          server.forget = false;
          return Promise.reject(Object.assign(new Error("Thread turn cursor no longer exists"), { code: -32602 }));
        }
        const start = cursor === null ? count : Number(cursor.slice("turn:tu-".length));
        const data = Array.from({ length: Math.min(20, start) }, (_, index) => storedTurn(threadId, start - index));
        const next = start - 20;
        const answer = { data, nextCursor: next >= 1 ? `turn:tu-${String(next)}` : null, backwardsCursor: null };
        if (cursor !== null && server.holdPages) return new Promise(resolve => server.held.push(() => resolve(answer)));
        return Promise.resolve(answer);
      }
      return Promise.reject(Object.assign(new Error(`no ${method}`), { code: -32601 }));
    },
  };
  return server;
}

const settle = (): Promise<void> => new Promise(resolve => setImmediate(resolve));
const FEATURES = ["timeline", "streamIdentity", "segments", "phases", "itemRead"];

function adapterOf(store: TrebellStore = createTrebellStore()) {
  const server = scripted();
  const adapter = new TimelineAdapter({ store, transport: server, newestTurnsOnOpen: true, schedule: run => setImmediate(run), cancel: () => {} });
  adapter.connected(FEATURES);
  return { store, server, adapter };
}
const threadsHeld = (store: TrebellStore): string[] => Object.keys(store.getState().turns.byThread).sort();
const methods = (server: Scripted): string[] => server.sent.map(request => request.method);

test("PERF-P4: thirty opens of twelve threads leave the store holding the timelines of the ten opened last, and nothing of the others", async () => {
  const { store, adapter } = adapterOf();
  const order = Array.from({ length: 30 }, (_, index) => `th-${String((index % 12) + 1)}`);
  for (const threadId of order) {
    adapter.openThread(threadId);
    await settle();
  }
  const kept = [...new Set(order.slice().reverse())].slice(0, CACHE_THREADS).sort();
  assert.deepEqual(threadsHeld(store), kept);
  assert.deepEqual(Object.keys(store.getState().items.byThread).sort(), kept);
  assert.deepEqual(Object.keys(store.getState().sync.byThread).sort(), kept);
  assert.equal(Object.keys(store.getState().turns.byKey).length, CACHE_THREADS * 3, "three turns for each thread kept, none of the others");
});

test("PERF-P4: once the cache is full, a frame of a thread it does not hold is not kept, and a late delta of a dropped thread's item writes nothing and reads nothing", async () => {
  const { store, server, adapter } = adapterOf();
  for (const threadId of ids(10)) {
    adapter.openThread(threadId);
    await settle();
  }
  const frame = (threadId: string, method: string, params: Record<string, unknown>): ServerMessage => ({ method, params: { threadId, ...params } });
  adapter.receive(frame("th-other", "turn/started", { turn: { id: "tu-1", status: "inProgress", items: [] } }));
  assert.equal(store.getState().turns.byThread["th-other"], undefined, "the frame of a thread the full cache does not hold is not kept");
  // th-1 goes as th-11 opens; a delta for its item then changes nothing.
  adapter.openThread("th-11");
  await settle();
  assert.equal(store.getState().turns.byThread["th-1"], undefined);
  server.sent.length = 0;
  adapter.receive(frame("th-1", "item/agentMessage/delta", { turnId: "tu-3", itemId: "segment-tu-3", offset: 100, delta: "late" }));
  await settle();
  assert.equal(store.getState().items.byThread["th-1"], undefined);
  assert.equal(store.getState().sync.byThread["th-1"], undefined, "no copy of it is marked");
  assert.deepEqual(methods(server), [], "and nothing is read for it");
});

test("CONV-HISTORY-02: a read ahead sends one page of the thread's newest turns and no resume, keeps them in the cache, and a second one sends nothing", async () => {
  const { store, server, adapter } = adapterOf();
  adapter.openThread("th-1");
  await settle();
  server.sent.length = 0;
  assert.equal(adapter.readAhead("th-2"), true);
  await settle();
  assert.deepEqual(server.sent, [{ method: "thread/turns/list", params: { threadId: "th-2", limit: 20, sortDirection: "desc", itemsView: "full" } }]);
  assert.deepEqual(store.getState().turns.byThread["th-2"], ["tu-1", "tu-2", "tu-3"].map(turnId => turnKey("th-2", turnId)));
  assert.equal(store.getState().sync.byThread["th-2"], "current");
  assert.deepEqual(store.getState().cache.opened, ["th-1", "th-2"]);
  assert.equal(adapter.readAhead("th-2"), false, "a thread the cache holds in step is not read again");
  assert.equal(adapter.shownThread, "th-1", "reading ahead shows nothing");
  // The open that follows sends what an open without it sends: its resume and its newest page.
  server.sent.length = 0;
  adapter.openThread("th-2");
  await settle();
  assert.deepEqual(methods(server), ["thread/resume", "thread/turns/list"]);
});

test("CONV-HISTORY-02: a click while the read ahead is still on its way still reads the thread's resume, and a second click reads nothing more", async () => {
  const { store, server, adapter } = adapterOf();
  adapter.openThread("th-1");
  await settle();
  server.sent.length = 0;
  adapter.readAhead("th-2");
  adapter.openThread("th-2");
  adapter.openThread("th-2");
  await settle();
  await settle();
  assert.deepEqual(methods(server), ["thread/turns/list", "thread/resume", "thread/turns/list"]);
  assert.equal(store.getState().sync.byThread["th-2"], "current");
  assert.equal(store.getState().threads.byId["th-2"]?.name, "th-2", "the resume's record came in");
});

test("CONV-HISTORY-02: a thread the cache holds in step still reads its resume as it opens, and the thread already shown reads nothing again", async () => {
  const { server, adapter } = adapterOf();
  adapter.openThread("th-1");
  await settle();
  adapter.openThread("th-2");
  await settle();
  server.sent.length = 0;
  adapter.openThread("th-1");
  await settle();
  assert.deepEqual(methods(server), ["thread/resume", "thread/turns/list"]);
  server.sent.length = 0;
  adapter.openThread("th-1");
  await settle();
  assert.deepEqual(methods(server), []);
});

test("CONV-HISTORY-01: earlier pages come one at a time from the cursor the newest page gave, their turns before those held, each once, until the thread's start", async () => {
  const { store, server, adapter } = adapterOf();
  adapter.openThread("th-long");
  await settle();
  const turnIds = (): string[] => (store.getState().turns.byThread["th-long"] ?? []).map(key => (JSON.parse(key) as string[])[1] ?? "");
  assert.deepEqual(turnIds(), Array.from({ length: 20 }, (_, index) => `tu-${String(26 + index)}`));
  assert.deepEqual(store.getState().history.byThread["th-long"], { cursor: "turn:tu-25", state: "idle", reason: null });
  assert.equal(adapter.readEarlier("th-long"), true);
  assert.equal(store.getState().history.byThread["th-long"]?.state, "loading");
  assert.equal(adapter.readEarlier("th-long"), false, "one page at a time");
  await settle();
  assert.deepEqual(turnIds(), Array.from({ length: 40 }, (_, index) => `tu-${String(6 + index)}`));
  assert.equal(store.getState().turns.byKey[turnKey("th-long", "tu-6")]?.itemsWhole, true, "a page's turns are whole");
  assert.ok(store.getState().items.byThread["th-long"]?.[turnKey("th-long", "tu-6")]?.byKey[itemKey("th-long", "tu-6", "segment-tu-6")]);
  adapter.readEarlier("th-long");
  await settle();
  assert.deepEqual(turnIds(), Array.from({ length: 45 }, (_, index) => `tu-${String(1 + index)}`));
  assert.deepEqual(store.getState().history.byThread["th-long"], { cursor: null, state: "idle", reason: null });
  assert.equal(adapter.readEarlier("th-long"), false, "nothing is left to read");
  assert.deepEqual(server.sent.filter(request => request.method === "thread/turns/list").map(request => request.params["cursor"] ?? null), [null, "turn:tu-25", "turn:tu-5"]);
});

test("CONV-HISTORY-01: a page that fails keeps the reason and the cursor for Retry, and a cursor the server no longer knows reads the thread again from its resume", async () => {
  const { store, server, adapter } = adapterOf();
  adapter.openThread("th-long");
  await settle();
  server.failNext = "The thread's turns could not be read.";
  adapter.readEarlier("th-long");
  await settle();
  assert.deepEqual(store.getState().history.byThread["th-long"], { cursor: "turn:tu-25", state: "failed", reason: "The thread's turns could not be read." });
  assert.equal(store.getState().turns.byThread["th-long"]?.length, 20, "the conversation stays as it was");
  adapter.readEarlier("th-long");
  await settle();
  assert.equal(store.getState().turns.byThread["th-long"]?.length, 40, "Retry loads the same page");
  server.forget = true;
  server.sent.length = 0;
  adapter.readEarlier("th-long");
  await settle();
  await settle();
  assert.deepEqual(methods(server), ["thread/turns/list", "thread/resume", "thread/turns/list"]);
  assert.deepEqual(store.getState().history.byThread["th-long"], { cursor: "turn:tu-25", state: "idle", reason: null }, "the newest page gives the cursor again");
  assert.equal(store.getState().turns.byThread["th-long"]?.length, 40, "the turns already loaded stay");
});

test("CONV-HISTORY-01: a page of earlier turns that answers after its thread left the cache and opened again is dropped, and the turns it would have skipped still load", async () => {
  const { store, server, adapter } = adapterOf();
  const turnIds = (): string[] => (store.getState().turns.byThread["th-long"] ?? []).map(key => (JSON.parse(key) as string[])[1] ?? "");
  const turnsFrom = (first: number): string[] => Array.from({ length: 46 - first }, (_, index) => `tu-${String(first + index)}`);
  adapter.openThread("th-long");
  await settle();
  adapter.readEarlier("th-long");
  await settle();
  assert.deepEqual(turnIds(), turnsFrom(6));
  // The page of the thread's first turns is asked for, and its answer is slow.
  server.holdPages = true;
  assert.equal(adapter.readEarlier("th-long"), true);
  await settle();
  // Ten other threads open meanwhile, so th-long leaves the cache; then the person opens it again, which reads its newest page.
  for (const threadId of ids(10)) {
    adapter.openThread(threadId);
    await settle();
  }
  assert.equal(store.getState().turns.byThread["th-long"], undefined, "th-long left the cache");
  server.holdPages = false;
  adapter.openThread("th-long");
  await settle();
  await settle();
  assert.deepEqual(turnIds(), turnsFrom(26));
  assert.deepEqual(store.getState().history.byThread["th-long"], { cursor: "turn:tu-25", state: "idle", reason: null });
  // The slow page answers now, for a history that no longer waits for it.
  assert.equal(server.held.length, 1);
  for (const answer of server.held.splice(0)) answer();
  await settle();
  await settle();
  assert.deepEqual(turnIds(), turnsFrom(26), "the late page adds nothing");
  assert.deepEqual(store.getState().history.byThread["th-long"], { cursor: "turn:tu-25", state: "idle", reason: null }, "the history goes on from the newest page");
  // So the turns between the newest page and the thread's start load as before, each once and in order.
  assert.equal(adapter.readEarlier("th-long"), true);
  await settle();
  assert.deepEqual(turnIds(), turnsFrom(6));
  assert.equal(adapter.readEarlier("th-long"), true);
  await settle();
  assert.deepEqual(turnIds(), turnsFrom(1));
  assert.deepEqual(store.getState().history.byThread["th-long"], { cursor: null, state: "idle", reason: null });
});
