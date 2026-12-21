import assert from "node:assert/strict";
import test from "node:test";
import { CONVERSATION_SEQUENCES } from "../player/conversation-sequences";
import { FramePlayer, type FrameSequence } from "../player/frame-player";
import { NEWEST_TURNS, THREAD, TIMELINE_FEATURES, TU_7 } from "../player/sequences";
import { rowKey, threadRowsSelector, type ConversationRow } from "../conversation/rows";
import type { CompactionRecord } from "../store/records";
import { createTrebellStore, turnKey, type TrebellStore } from "../store/store";

// What the timeline adapter does for the conversation (U1-6): a window that draws the conversation reads a thread's newest turns as it
// opens it (WIRE-RESUME-01, WIRE-HISTORY-01), and the compactions it sees happen are kept, one record each (CONV-COMPACT-01): the
// person's Compact (thread/compact/start), a send's compaction step (WIRE-SUBMIT-02) and the server's thread/compacted.

const settle = (): Promise<void> => new Promise(resolve => setImmediate(resolve));

interface Played {
  readonly store: TrebellStore;
  readonly player: FramePlayer;
}

/** Plays a sequence to its end, each step's answers taken in before the next. */
async function play(sequence: FrameSequence, { newestTurnsOnOpen = true }: { newestTurnsOnOpen?: boolean } = {}): Promise<Played> {
  const store = createTrebellStore();
  const player = new FramePlayer({ store, sequence, newestTurnsOnOpen, schedule: run => (run(), null), cancel: () => {} });
  while (player.step()) await settle();
  return { store, player };
}
const compactions = (store: TrebellStore): string[] =>
  (store.getState().compactions.byThread[THREAD] ?? []).map((record: CompactionRecord) => `${record.key} ${record.state}${record.id ? ` ${record.id}` : ""}${record.reason ? `: ${record.reason}` : ""}`);
const methods = (player: FramePlayer): string[] => player.sent.map(request => request.method);
const idle = { id: THREAD, runtime: "native", status: { type: "idle" } };

const OPEN: FrameSequence = [
  { at: 0, connection: "ready", features: TIMELINE_FEATURES },
  { at: 1, show: THREAD },
  { at: 2, answer: { method: "thread/resume", params: { threadId: THREAD }, result: { thread: idle } } },
  { at: 3, answer: { method: "thread/turns/list", params: NEWEST_TURNS, result: { data: [TU_7], nextCursor: null } } },
];

test("a window that draws the conversation reads a thread's newest turns as it first opens it, and the thread's stored turns come in, current", async () => {
  const { store, player } = await play(OPEN);
  assert.deepEqual(methods(player), ["thread/resume", "thread/turns/list"]);
  assert.deepEqual(player.sent[1]?.params, NEWEST_TURNS);
  const state = store.getState();
  assert.deepEqual(state.turns.byThread[THREAD], [turnKey(THREAD, "tu-7")]);
  assert.equal(state.turns.byKey[turnKey(THREAD, "tu-7")]?.status, "completed");
  assert.equal(state.items.byThread[THREAD]?.[turnKey(THREAD, "tu-7")]?.keys.length, TU_7.items.length);
  assert.equal(state.sync.byThread[THREAD], "current");
});

test("a window that does not draw the conversation still reads only the resume when it first opens a thread it holds no turn of", async () => {
  const { player } = await play(OPEN.slice(0, 3), { newestTurnsOnOpen: false });
  assert.deepEqual(methods(player), ["thread/resume"]);
});

test("CONV-COMPACT-01 a: the person's Compact sends thread/compact/start, runs until thread/compacted names its compaction, and its answer after that changes nothing", async () => {
  const { store, player } = await play(CONVERSATION_SEQUENCES.compactions.live);
  assert.deepEqual(
    player.sent.filter(request => request.method === "thread/compact/start").map(request => request.params),
    [{ threadId: THREAD }, { threadId: THREAD }],
    "one request for each Compact",
  );
  assert.deepEqual(compactions(store), [
    "compact-1 done native-compact-7a1",
    "send-sub-3c1 done native-compact-8b2",
    "compact-2 failed: OpenAI refused the request (HTTP 400): The conversation is too long to summarize in one request.",
  ]);
});

test("CONV-COMPACT-01: a Compact answered before its event ends by its answer, and a Compact whose request got no answer stays running until the thread's read says it ended", async () => {
  const sequence: FrameSequence = [
    ...OPEN,
    { at: 10, compact: THREAD },
    { at: 11, answer: { method: "thread/compact/start", params: { threadId: THREAD }, result: { ok: true, compaction: { id: "native-compact-1", throughTurnId: "tu-7" } } } },
    { at: 20, compact: THREAD },
    { at: 21, connection: "dropped" },
    { at: 30, connection: "ready", features: TIMELINE_FEATURES },
    {
      at: 31,
      answer: {
        method: "thread/resume",
        params: { threadId: THREAD },
        result: { thread: { ...idle, providerMeta: { nativeCompaction: { id: "native-compact-2", throughTurnId: "tu-7", retainedTurnIds: [] } } } },
      },
    },
    { at: 32, answer: { method: "thread/turns/list", params: NEWEST_TURNS, result: { data: [TU_7], nextCursor: null } } },
  ];
  const store = createTrebellStore();
  const player = new FramePlayer({ store, sequence, newestTurnsOnOpen: true, schedule: run => (run(), null), cancel: () => {} });
  const seen: string[][] = [];
  while (player.step()) {
    await settle();
    seen.push(compactions(store));
  }
  assert.deepEqual(seen[5], ["compact-1 done native-compact-1"], "the answer ends it, named by the server's id");
  assert.deepEqual(seen[7], ["compact-1 done native-compact-1", "compact-2 running"], "a request the drop took leaves it running");
  assert.deepEqual(seen.at(-1), ["compact-1 done native-compact-1", "compact-2 done native-compact-2"], "the read after the reconnect names the compaction that ended meanwhile");
});

const storedAs = (id: string, kept: { readonly throughTurnId: string; readonly retainedTurnIds: readonly string[] } = { throughTurnId: "tu-7", retainedTurnIds: [] }) => ({
  ...idle,
  providerMeta: { nativeCompaction: { id, ...kept } },
});

test("CONV-COMPACT-01, CONV-SYNC-02: a divider once drawn stays, the one the thread opened with too, through a drop and a read that names the newer compaction", async () => {
  const sequence: FrameSequence = [
    { at: 0, connection: "ready", features: TIMELINE_FEATURES },
    { at: 1, show: THREAD },
    { at: 2, answer: { method: "thread/resume", params: { threadId: THREAD }, result: { thread: storedAs("native-compact-old") } } },
    { at: 3, answer: { method: "thread/turns/list", params: NEWEST_TURNS, result: { data: [TU_7], nextCursor: null } } },
    { at: 10, compact: THREAD },
    { at: 11, frame: { method: "thread/compacted", params: { threadId: THREAD, compaction: { id: "native-compact-new", throughTurnId: "tu-7", createdAt: 1 } } } },
    { at: 12, answer: { method: "thread/compact/start", params: { threadId: THREAD }, result: { ok: true, compaction: { id: "native-compact-new", throughTurnId: "tu-7" } } } },
    { at: 20, connection: "dropped" },
    { at: 30, connection: "ready", features: TIMELINE_FEATURES },
    { at: 31, answer: { method: "thread/resume", params: { threadId: THREAD }, result: { thread: storedAs("native-compact-new") } } },
    { at: 32, answer: { method: "thread/turns/list", params: NEWEST_TURNS, result: { data: [TU_7], nextCursor: null } } },
  ];
  const store = createTrebellStore();
  const player = new FramePlayer({ store, sequence, newestTurnsOnOpen: true, schedule: run => (run(), null), cancel: () => {} });
  // One selector for the run, as a conversation keeps one: it keeps a row's object while the row does not change.
  const select = threadRowsSelector(THREAD);
  const seen: (readonly ConversationRow[])[] = [];
  while (player.step()) {
    await settle();
    seen.push(select(store.getState()).filter(row => row.kind === "compaction"));
  }
  const beforeDrop = seen[6] ?? [];
  assert.deepEqual(
    beforeDrop.map(row => `${row.key} ${row.kind === "compaction" ? row.state : ""}`),
    [`${rowKey("compaction", THREAD, "compaction-native-compact-old")} done`, `${rowKey("compaction", THREAD, "compact-1")} done`],
    "the thread's stored compaction, then the person's Compact",
  );
  for (const [at, rows] of seen.slice(7).entries()) {
    assert.equal(rows.length, beforeDrop.length, `both dividers stay at step ${String(at + 7)}`);
    rows.forEach((row, index) => assert.equal(row, beforeDrop[index], `${row.key} keeps its object at step ${String(at + 7)}`));
  }
  assert.equal(select(store.getState()).at(-1)?.key, rowKey("compaction", THREAD, "compact-1"), "after tu-7, in the order they happened");
});

test("CONV-COMPACT-01 (where it happened): a Compact made before the thread's turns are read sits after its last turn once the read gives them", async () => {
  const { store } = await play([
    { at: 0, connection: "ready", features: TIMELINE_FEATURES },
    { at: 1, show: THREAD },
    { at: 2, compact: THREAD },
    { at: 3, answer: { method: "thread/resume", params: { threadId: THREAD }, result: { thread: idle } } },
    { at: 4, answer: { method: "thread/turns/list", params: NEWEST_TURNS, result: { data: [TU_7], nextCursor: null } } },
  ]);
  assert.equal(store.getState().compactions.byThread[THREAD]?.[0]?.afterTurnId, "tu-7");
  const rows = threadRowsSelector(THREAD)(store.getState());
  assert.equal(rows.at(-1)?.key, rowKey("compaction", THREAD, "compact-1"), "its divider follows tu-7's rows");
  assert.equal(rows.filter(row => row.kind === "compaction").length, 1);
});

test("CONV-COMPACT-01 (where it happened): a compaction another window ran on a thread this window held no turn of sits where the thread's read says, after the last turn it kept", async () => {
  const tu8 = { id: "tu-8", status: "completed", itemsView: "full", items: [{ type: "userMessage", id: "user-tu-8", clientId: null, content: [{ type: "text", text: "Go on" }] }] };
  const { store } = await play([
    { at: 0, connection: "ready", features: TIMELINE_FEATURES },
    { at: 1, frame: { method: "thread/compacted", params: { threadId: THREAD, compaction: { id: "native-compact-3c", throughTurnId: "tu-6", createdAt: 1 } } } },
    { at: 2, show: THREAD },
    { at: 3, answer: { method: "thread/resume", params: { threadId: THREAD }, result: { thread: storedAs("native-compact-3c", { throughTurnId: "tu-6", retainedTurnIds: ["tu-7"] }) } } },
    { at: 4, answer: { method: "thread/turns/list", params: NEWEST_TURNS, result: { data: [tu8, TU_7], nextCursor: null } } },
  ]);
  const rows = threadRowsSelector(THREAD)(store.getState());
  const at = rows.findIndex(row => row.kind === "compaction");
  assert.equal(rows.filter(row => row.kind === "compaction").length, 1, "one compaction, one divider");
  assert.equal(rows[at - 1]?.key, rowKey("item", THREAD, "tu-7", "segment-tu-7-2"), "after tu-7, the last turn it kept");
  const next = rows[at + 1];
  assert.ok(next?.kind === "message" && next.turnId === "tu-8", "and before tu-8's message");
});

test("a Compact while the socket is not ready sends nothing and keeps no record", () => {
  const store = createTrebellStore();
  const player = new FramePlayer({ store, sequence: [], schedule: run => (run(), null), cancel: () => {} });
  assert.equal(player.adapter.compact(THREAD), false);
  assert.deepEqual(player.sent, []);
  assert.deepEqual(compactions(store), []);
});

test("CONV-COMPACT-01 b: a send's compaction step runs before its turn starts, and reads done before the turn's message comes", async () => {
  const sequence = CONVERSATION_SEQUENCES.compactions.live;
  const store = createTrebellStore();
  const player = new FramePlayer({ store, sequence, newestTurnsOnOpen: true, schedule: run => (run(), null), cancel: () => {} });
  let atTurn: string[] | null = null;
  while (player.step()) {
    await settle();
    const tu3 = store.getState().turns.byKey[turnKey(THREAD, "tu-3")];
    if (tu3 && atTurn === null) atTurn = compactions(store);
  }
  assert.deepEqual(atTurn, ["compact-1 done native-compact-7a1", "send-sub-3c1 done native-compact-8b2"]);
  const send = store.getState().compactions.byThread[THREAD]?.[1];
  assert.equal(send?.afterTurnId, "tu-2", "it sits after the thread's last turn, so before the send's message");
});

test("a send that fails before its turn stops the compaction it was running", async () => {
  const sequence: FrameSequence = [
    ...OPEN,
    { at: 10, frame: { method: "trebell/submission/phase", params: { submissionId: "sub-5", step: "compaction", state: "running", atMs: 10, threadId: THREAD } } },
    {
      at: 20,
      frame: {
        method: "trebell/submission/failed",
        params: { submissionId: "sub-5", threadId: THREAD, reason: "cancelled", error: { code: "cancelled", message: "The send was stopped." }, draft: { text: "Go on", attachments: [], contextChips: [] } },
      },
    },
  ];
  const { store } = await play(sequence);
  assert.deepEqual(compactions(store), ["send-sub-5 stopped"]);
});

test("LAYOUT-LOADING-01: opening errors belong to their own thread and the next read clears just that reason", async () => {
  const fail = (id: string) => ({ method: "thread/resume", params: { threadId: id }, error: { code: -32603, message: `Not open: ${id}` } });
  const { store, player } = await play([
    ...OPEN.slice(0, 2),
    { at: 2, show: "second" },
    { at: 3, answer: fail("second") },
    { at: 4, answer: fail(THREAD) },
    { at: 5, show: "second" },
    { at: 6, show: "second" },
    { at: 7, answer: { method: "thread/resume", result: { thread: { ...idle, id: "second" } } } },
    { at: 8, answer: { method: "thread/turns/list", result: { data: [], nextCursor: null } } },
  ]);
  assert.deepEqual(store.getState().sync.openFailures, { [THREAD]: `Not open: ${THREAD}` });
  assert.equal(store.getState().sync.byThread["second"], "current");
  assert.deepEqual(methods(player), ["thread/resume", "thread/resume", "thread/resume", "thread/turns/list"]);
});
