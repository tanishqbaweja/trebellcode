import assert from "node:assert/strict";
import test from "node:test";
import { CONVERSATION_SEQUENCES, ROW_SAMPLE, type ConversationSequenceName } from "../player/conversation-sequences";
import { FramePlayer, type FrameSequence } from "../player/frame-player";
import { NEWEST_TURNS, segment, THREAD, TIMELINE_FEATURES } from "../player/sequences";
import { createTrebellStore, itemKey, type TrebellStore } from "../store/store";
import { rowKey, threadRowsSelector, type ConversationRow } from "./rows";

// The conversation's rows (rows.ts) from the conversation's sequences (src/player/conversation-sequences.ts), played by the frame player
// into a store of their own, as the gallery's conversation page plays them: what rows a thread reads as, in which order, under which
// keys, and that a row keeps its object while nothing in it changes.

const settle = (): Promise<void> => new Promise(resolve => setImmediate(resolve));

/** Plays a sequence to its end, a step at a time, each step's answers and frame taken in before the next; after: called after each. */
async function play(sequence: FrameSequence, after?: (store: TrebellStore) => void): Promise<TrebellStore> {
  const store = createTrebellStore();
  const frames: (() => void)[] = [];
  const player = new FramePlayer({ store, sequence, newestTurnsOnOpen: true, schedule: run => frames.push(run), cancel: () => {} });
  while (player.step()) {
    await settle();
    for (const run of frames.splice(0)) run();
    after?.(store);
  }
  assert.equal(player.unanswered, 0, "every request the window sent was answered");
  return store;
}
const live = (name: ConversationSequenceName) => play(CONVERSATION_SEQUENCES[name].live);
const reopened = (name: ConversationSequenceName) => play(CONVERSATION_SEQUENCES[name].reopen);

/** A row in short: its kind and what names it (the item it draws, a send's step, a turn's end or a compaction's state). */
function brief(row: ConversationRow): string {
  switch (row.kind) {
    case "message":
      return `${row.steered ? "steered" : "message"} ${JSON.parse(row.itemKey)[2] as string}`;
    case "text":
      return `text ${JSON.parse(row.itemKey)[2] as string}${row.restartCut ? " (cut)" : ""}`;
    case "notice":
      return `notice ${JSON.parse(row.itemKey)[2] as string}`;
    case "sendNotice":
      return `warning ${row.step} ${row.turnId}`;
    case "end":
      return `${row.state} ${row.turnId}`;
    case "compaction":
      return `compaction ${row.state}`;
    case "unknown":
      return `unknown ${row.itemKind}`;
  }
}
const rowsOf = (store: TrebellStore): readonly ConversationRow[] => threadRowsSelector(THREAD)(store.getState());

const LIVE_ROWS = [
  "message user-tu-7",
  "text segment-tu-7-1",
  "text segment-tu-7-2",
  "message user-tu-8",
  "warning checkpoint tu-8",
  "notice context-pk-8",
  "text segment-tu-8-1",
  "text segment-tu-8-2",
  "steered steer-4e1a",
  "text segment-tu-8-3",
];

test("CONV-ROWS-01 a: a Native turn reads in the order its items started: its message, its send's warning, its context, commentary, commentary, a message steered in and its final reply", async () => {
  const store = await live("liveTurn");
  assert.deepEqual(rowsOf(store).map(brief), LIVE_ROWS);
});

test("CONV-ROWS-01 b: the same turn read back after a reload is the same items in the same order, without the send's warning, which only the window that sent saw (CONV-NOTICE-01)", async () => {
  const store = await reopened("liveTurn");
  assert.deepEqual(rowsOf(store).map(brief), LIVE_ROWS.filter(row => !row.startsWith("warning")));
});

test("CONV-ROWS-01: every row keeps one key: an item's is its thread, turn and id, a message sent from a window its client id's, live and read back alike", async () => {
  const keys = (store: TrebellStore) => new Map(rowsOf(store).map(row => [brief(row), row.key]));
  const liveKeys = keys(await live("liveTurn"));
  const backKeys = keys(await reopened("liveTurn"));
  assert.equal(liveKeys.get("message user-tu-8"), rowKey("message", THREAD, "c-20"));
  assert.equal(liveKeys.get("text segment-tu-8-3"), rowKey("item", THREAD, "tu-8", "segment-tu-8-3"));
  // A message steered in has no client id: its key is its item's.
  assert.equal(liveKeys.get("steered steer-4e1a"), rowKey("item", THREAD, "tu-8", "steer-4e1a"));
  for (const [row, key] of backKeys) assert.equal(liveKeys.get(row), key, `${row} keeps its key after a reload`);
  const store = await live("liveTurn");
  const all = rowsOf(store).map(row => row.key);
  assert.equal(new Set(all).size, all.length, "no two rows share a key");
});

test("CONV-ROWS-01: the same item id in two turns is two rows, each in its own turn, under keys that name the turn", async () => {
  const turn = (id: string) => ({
    id,
    status: "completed",
    items: [{ type: "userMessage", id: `user-${id}`, clientId: null, content: [{ type: "text", text: "Go on" }] }, segment("call_1", { phase: "final", text: `The answer of ${id}.` })],
  });
  const store = await play([
    { at: 0, connection: "ready", features: TIMELINE_FEATURES },
    { at: 1, show: THREAD },
    { at: 2, answer: { method: "thread/resume", params: { threadId: THREAD }, result: { thread: { id: THREAD, runtime: "native", status: { type: "idle" } } } } },
    { at: 3, answer: { method: "thread/turns/list", params: NEWEST_TURNS, result: { data: [turn("tu-2"), turn("tu-1")], nextCursor: null } } },
  ]);
  const texts = rowsOf(store).filter(row => row.kind === "text");
  assert.deepEqual(texts.map(row => row.key), [rowKey("item", THREAD, "tu-1", "call_1"), rowKey("item", THREAD, "tu-2", "call_1")]);
  assert.deepEqual(texts.map(row => (row.kind === "text" ? row.turnId : null)), ["tu-1", "tu-2"]);
});

test("a streamed delta changes no row: the list and every row keep their objects, and a row comes only as its item starts", async () => {
  const select = threadRowsSelector(THREAD);
  const seen: (readonly ConversationRow[])[] = [];
  const deltas: boolean[] = [];
  const sequence = CONVERSATION_SEQUENCES.liveTurn.live;
  let index = 0;
  await play(sequence, store => {
    const step = sequence[index];
    index += 1;
    seen.push(select(store.getState()));
    deltas.push(step !== undefined && "frame" in step && step.frame.method === "item/agentMessage/delta");
  });
  for (let at = 1; at < seen.length; at += 1) if (deltas[at]) assert.equal(seen[at], seen[at - 1], `the delta at step ${String(at)} kept the list`);
  // The rows that stay keep their objects as rows come after them.
  const first = seen.find(rows => rows.some(row => row.kind === "text"));
  const last = seen.at(-1);
  assert.ok(first && last);
  for (const row of first) if (last.some(other => other.key === row.key)) assert.equal(last.find(other => other.key === row.key), row, `${row.key} kept its object`);
});

test("CONV-ROWS-01 d: an item of a kind the window does not know is one row naming its kind, and the rows after it draw; known kinds this part does not draw have no row", async () => {
  const store = await live("storedTurns");
  const rows = rowsOf(store).map(brief);
  const at = rows.indexOf("unknown futureKind");
  assert.ok(at > 0, "the unknown item has its row");
  assert.equal(rows[at + 1], "text segment-tu-9-1", "the row after it draws");
  // The turns' tool steps are drawn by a later part of the conversation; none has a row here.
  const sample = rowsOf(await live("liveTurn")).map(brief);
  assert.ok(!sample.some(row => row.includes("call_")));
});

test("CONV-TEXT-01 f: a reply a restart cut off is a text row marked cut, and the turn's answer is the final segment after it", async () => {
  const store = await live("storedTurns");
  const rows = rowsOf(store).map(brief);
  const cut = rows.indexOf("text assistant-tu-8-restart1 (cut)");
  assert.ok(cut > 0);
  assert.equal(rows[cut + 1], "text segment-tu-8-1");
  assert.ok(!rows.some(row => row.startsWith("noReply")), "every turn of the thread has its answer: imported, stored before segments, or after a restart");
});

test("CONV-ERROR-01: a failed turn ends with its error row, one that completed without an answer with its end row, and a stopped one with neither, live and read back", async () => {
  const expected = [
    "message user-tu-20",
    "text segment-tu-20-1",
    "failed tu-20",
    "message user-tu-21",
    "failed tu-21",
    "message user-tu-22",
    "text segment-tu-22-1",
    "noReply tu-22",
    "message user-tu-23",
    "failed tu-23",
    "message user-tu-24",
    "text segment-tu-24-1",
    "steered steer-5b2c",
  ];
  const liveStore = await live("turnEnds");
  assert.deepEqual(rowsOf(liveStore).map(brief), expected);
  assert.match(String(liveStore.getState().turns.byKey[JSON.stringify([THREAD, "tu-23"])]?.error?.message), /cannot be reached/, "the turn's last end is its error");
  assert.deepEqual(rowsOf(await reopened("turnEnds")).map(brief), expected);
});

test("CONV-ERROR-01 c: a turn whose end came with its items keeps its end row, the same object, while its thread's copy is read again or out of date", async () => {
  const store = await live("turnEnds");
  const select = threadRowsSelector(THREAD);
  const ends = select(store.getState()).filter(row => row.kind === "end");
  assert.deepEqual(ends.map(brief), ["failed tu-20", "failed tu-21", "noReply tu-22", "failed tu-23"]);
  for (const sync of ["reading", "outOfDate", "current"] as const) {
    store.setState({ sync: { byThread: { [THREAD]: sync } } });
    const rows = select(store.getState());
    for (const end of ends) assert.equal(rows.find(row => row.key === end.key), end, `${brief(end)} stays while the copy is ${sync}`);
  }
});

test("CONV-ERROR-01: a turn whose items the window does not all hold never reads as finished without a reply, until a read gives it whole", async () => {
  const message = { type: "userMessage", id: "user-tu-22", clientId: "c-32", content: [{ type: "text", text: "Do the tests cover the offsets?" }] };
  const commentary = segment("segment-tu-22-1", { phase: "commentary", text: "The parser's tests already cover the offsets." });
  const turn = (itemsView: string, items: readonly unknown[]) => ({ id: "tu-22", status: "completed", itemsView, items });
  const resume = (at: number): FrameSequence[number] => ({ at, answer: { method: "thread/resume", params: { threadId: THREAD }, result: { thread: { id: THREAD, runtime: "native", status: { type: "idle" } } } } });
  const page = (at: number, data: readonly unknown[]): FrameSequence[number] => ({ at, answer: { method: "thread/turns/list", params: NEWEST_TURNS, result: { data, nextCursor: null } } });
  const select = threadRowsSelector(THREAD);
  const rows: string[][] = [];
  await play(
    [
      { at: 0, connection: "ready", features: TIMELINE_FEATURES },
      { at: 1, show: THREAD },
      resume(2),
      // A lighter page gives the turn with its message alone, as a page that is not whole may.
      page(3, [turn("summary", [message])]),
      { at: 10, connection: "dropped" },
      { at: 11, connection: "ready", features: TIMELINE_FEATURES },
      resume(12),
      page(13, [turn("full", [message, commentary])]),
    ],
    store => rows.push(select(store.getState()).map(brief)),
  );
  assert.deepEqual(rows[3], ["message user-tu-22"], "read without all its items, the turn has no end row");
  assert.deepEqual(rows.at(-1), ["message user-tu-22", "text segment-tu-22-1", "noReply tu-22"], "read whole, it ends finished without a reply");
});

test("CONV-SYNC-02 c: through a drop and the reconnect's reads every row keeps its key, its place and its object, the turns' end rows with them", async () => {
  const { live: frames, reopen } = CONVERSATION_SEQUENCES.turnEnds;
  // The reconnect's reads, answered as the server stores the thread: its resume, then its newest turns.
  const reads = reopen.flatMap((step, index) => ("answer" in step ? [{ at: 2601 + index, answer: step.answer }] : []));
  const select = threadRowsSelector(THREAD);
  const seen: (readonly ConversationRow[])[] = [];
  const syncs: (string | null)[] = [];
  await play([...frames, { at: 2500, connection: "dropped" }, { at: 2600, connection: "ready", features: TIMELINE_FEATURES }, ...reads], store => {
    seen.push(select(store.getState()));
    syncs.push(store.getState().sync.byThread[THREAD] ?? null);
  });
  const before = seen[frames.length - 1];
  assert.ok(before?.some(row => row.kind === "end" && row.state === "noReply" && row.turnId === "tu-22"), "tu-22 ends finished without a reply before the drop");
  assert.deepEqual(syncs.slice(frames.length), ["outOfDate", "reading", "reading", "current"], "the copy is out of date at the drop, read again, then current");
  seen.slice(frames.length).forEach((rows, index) => assert.equal(rows, before, `the rows stay as they were at step ${String(frames.length + index)} (${String(syncs[frames.length + index])})`));
});

test("CONV-COMPACT-01 a to c: the person's Compact is one divider after the thread's last turn, running then done in place; a send's sits before its message; a refused one reads failed with the server's reason", async () => {
  const sequence = CONVERSATION_SEQUENCES.compactions.live;
  const select = threadRowsSelector(THREAD);
  const states: string[] = [];
  let index = 0;
  const store = await play(sequence, played => {
    index += 1;
    if (index === 5 || index === 6) states.push(select(played.getState()).filter(row => row.kind === "compaction").map(row => `${row.key} ${(row as { state: string }).state}`).join(", "));
  });
  const compactKey = rowKey("compaction", THREAD, "compact-1");
  assert.deepEqual(states, [`${compactKey} running`, `${compactKey} done`], "the Compact's divider runs, then reads done under the same key");
  const rows = rowsOf(store);
  assert.deepEqual(rows.map(brief), [
    "message user-tu-1",
    "text segment-tu-1-1",
    "message user-tu-2",
    "text segment-tu-2-1",
    "compaction done",
    "compaction done",
    "message user-tu-3",
    "text segment-tu-3-1",
    "compaction failed",
  ]);
  const failed = rows.at(-1);
  assert.ok(failed?.kind === "compaction");
  assert.match(String(failed.reason), /too long to summarize/);
  assert.equal(rows[5]?.key, rowKey("compaction", THREAD, "send-sub-3c1"), "the send's compaction is under its submission's key");
});

test("CONV-COMPACT-01: read back, a thread shows only its latest compaction, after the last turn it kept", async () => {
  assert.deepEqual(rowsOf(await reopened("compactions")).map(brief), [
    "message user-tu-1",
    "text segment-tu-1-1",
    "message user-tu-2",
    "text segment-tu-2-1",
    "compaction done",
    "message user-tu-3",
    "text segment-tu-3-1",
  ]);
});

test("CONV-COMPACT-01 d: a thread of five turns compacted through its third, keeping its fourth and fifth, opened again shows its divider after the fifth", async () => {
  const rows = rowsOf(await live("reopenedCompaction")).map(brief);
  assert.equal(rows.at(-1), "compaction done");
  assert.equal(rows.at(-2), "text segment-tu-5-1");
  assert.equal(rows.filter(row => row.startsWith("compaction")).length, 1);
});

test("the gallery's page of rows holds one row of every kind, each state of a compaction among them", async () => {
  const rows = rowsOf(await play(ROW_SAMPLE));
  const kinds = new Set(rows.map(row => (row.kind === "compaction" ? `compaction ${row.state}` : row.kind === "end" ? `end ${row.state}` : row.kind)));
  assert.deepEqual([...kinds].sort(), ["compaction done", "compaction failed", "compaction running", "compaction stopped", "end failed", "end noReply", "message", "notice", "sendNotice", "text", "unknown"]);
  assert.ok(rows.some(row => row.kind === "message" && row.steered));
  assert.ok(rows.some(row => row.kind === "text" && row.restartCut));
  assert.ok(rows.some(row => row.kind === "notice" && row.itemKey === itemKey(THREAD, "tu-3", "session-handoff-tu-3")));
});
