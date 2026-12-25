import assert from "node:assert/strict";
import test from "node:test";
import { timelineItems } from "../../../src/timeline-items.mjs";
import { withoutSteps } from "../../../src/turn-steps.mjs";
import { CONVERSATION_SEQUENCES, ROW_SAMPLE, type ConversationSequenceName } from "../player/conversation-sequences";
import { FramePlayer, type FrameSequence } from "../player/frame-player";
import { answer, NEWEST_TURNS, newestTurns, segment, thread, THREAD, TIMELINE_FEATURES, TU_7 } from "../player/sequences";
import type { TimelineTurn } from "../protocol/wire";
import type { TurnRecord } from "../store/records";
import { createTrebellStore, itemKey, type TrebellStore } from "../store/store";
import { withItems, withPlan, withSendUnanswered, withTurnOrder, withTurnRecord } from "../store/timeline";
import { rowKey, threadRowsSelector, turnLineKey, type ConversationRow } from "./rows";

// The conversation's rows (rows.ts) from the conversation's sequences (src/player/conversation-sequences.ts), played by the frame player
// into a store of their own, as the gallery's conversation page plays them: what rows a thread reads as, in which order, under which
// keys, what its folds keep in view, and that a row keeps its object while nothing in it changes.

const settle = (): Promise<void> => new Promise(resolve => setImmediate(resolve));

/**
 * Plays a sequence to its end, a step at a time, each step's answers and frame taken in before the next; after: called after each.
 * unanswered: how many of the window's requests the sequence leaves waiting for an answer at its end, none unless it says.
 */
async function play(sequence: FrameSequence, after?: (store: TrebellStore, index: number) => void, { unanswered = 0 }: { unanswered?: number } = {}): Promise<TrebellStore> {
  const store = createTrebellStore();
  const frames: (() => void)[] = [];
  const player = new FramePlayer({ store, sequence, newestTurnsOnOpen: true, schedule: run => frames.push(run), cancel: () => {} });
  let index = 0;
  while (player.step()) {
    await settle();
    for (const run of frames.splice(0)) run();
    after?.(store, index);
    index += 1;
  }
  assert.equal(player.unanswered, unanswered, unanswered === 0 ? "every request the window sent was answered" : "the requests left waiting");
  return store;
}
const live = (name: ConversationSequenceName) => play(CONVERSATION_SEQUENCES[name].live);
const reopened = (name: ConversationSequenceName) => play(CONVERSATION_SEQUENCES[name].reopen);
/** A sequence's steps up to a time of it. */
const upTo = (name: ConversationSequenceName, at: number): FrameSequence => CONVERSATION_SEQUENCES[name].live.filter(step => step.at <= at);

/** A row in short: its kind and what names it (the item it draws, a send's step, a turn's end or line, or a compaction's state). */
function brief(row: ConversationRow): string {
  const id = (key: string): string => JSON.parse(key)[2] as string;
  switch (row.kind) {
    case "message":
      return row.itemKey === null ? `sending ${String(row.sendId)}` : `${row.steered ? "steered" : "message"} ${id(row.itemKey)}`;
    case "turnLine":
      return `line ${row.turnId ?? `of ${String(row.sendId)}`}${row.open ? "" : " folded"}`;
    case "text":
      return `text ${id(row.itemKey)}${row.restartCut ? " (cut)" : ""}`;
    case "reasoning":
      return `reasoning ${id(row.itemKey)}`;
    case "step":
      return `step ${row.itemId}`;
    case "group":
      return `group ${String(row.steps)}${row.failed ? ` (${String(row.failed)} failed)` : ""}${row.open ? " open" : ""}`;
    case "stepsRemoved":
      return `${String(row.count)} steps removed ${row.turnId}`;
    case "plan":
      return `plan ${row.turnId}`;
    case "retry":
      return `retry ${row.retryId}`;
    case "choice":
      return `choice ${[row.model, row.effort].filter(Boolean).join(", ")}`;
    case "hostNote":
      return `host note ${row.message}`;
    case "notice":
      return `notice ${id(row.itemKey)}`;
    case "sendNotice":
      return `warning ${row.step} ${row.turnId ?? "of its send"}`;
    case "request":
      return `request ${row.card.id} ${row.card.state}`;
    case "end":
      return `${row.state} ${row.turnId}`;
    case "live":
      return `live ${row.turnId}`;
    case "changes":
      return `changes ${row.turnId}`;
    case "compaction":
      return `compaction ${row.state}`;
    case "unknown":
      return `unknown ${row.itemKind}`;
  }
}
const rowsOf = (store: TrebellStore): readonly ConversationRow[] => threadRowsSelector(THREAD)(store.getState());
const briefs = (store: TrebellStore): string[] => rowsOf(store).map(brief);
/** The person's press on the lines of these turns, which opens or folds their work. */
function press(store: TrebellStore, ...turnIds: string[]): void {
  for (const turnId of turnIds) {
    const line = rowsOf(store).find(row => row.kind === "turnLine" && row.turnId === turnId);
    assert.ok(line?.kind === "turnLine", `the turn ${turnId} has its line`);
    store.getState().choose(THREAD, line.key, !line.open);
  }
}

const TU_7_FOLDED = ["message user-tu-7", "line tu-7 folded", "text segment-tu-7-2"];
const LIVE_RUNNING = [
  ...TU_7_FOLDED,
  "message user-tu-8",
  "line tu-8",
  "warning checkpoint tu-8",
  "notice context-pk-8",
  "text segment-tu-8-1",
  "step call_a2",
  "text segment-tu-8-2",
  "step call_b7",
  "steered steer-4e1a",
  "text segment-tu-8-3",
  "live tu-8",
];
const LIVE_FOLDED = [...TU_7_FOLDED, "message user-tu-8", "line tu-8 folded", "warning checkpoint tu-8", "notice context-pk-8", "steered steer-4e1a", "text segment-tu-8-3"];

test("a checkpoint link warning on the successful turn follows the context warning in the sending window", async () => {
  const context = "Could not build the repository context, so this turn goes without it.";
  const link = "Could not link the checkpoint to this turn. File restore may be unavailable after reloading.";
  const sequence = upTo("liveTurn", 715).map(entry => {
    if (!("frame" in entry) || entry.frame.method !== "trebell/submission/phase") return entry;
    const params = entry.frame.params as { step: string; state: string };
    if (params.state === "running") return entry;
    const state = params.step === "context" ? "failed" : "done";
    const detail = params.step === "checkpoint" ? undefined : { notice: params.step === "context" ? context : link };
    return { ...entry, frame: { ...entry.frame, params: { ...params, state, detail } } };
  });
  const store = await play(sequence);
  const warnings = rowsOf(store).filter(row => row.kind === "sendNotice");
  assert.deepEqual(warnings.map(row => [row.turnId, row.step, row.notice]), [["tu-8", "context", context], ["tu-8", "checkpoint", link]]);
  assert.equal(store.getState().submissions.byId["sub-2b07"]?.state, "done");
});

test("CONV-ROWS-01 a: a running Native turn reads its message, its working line, its send's warning, its context, commentary, the read step, commentary, the command step, a steered message, the final reply and the live tool line, in that order", async () => {
  // The reply has completed; the turn's end comes next.
  const store = await play(upTo("liveTurn", 4100));
  assert.deepEqual(briefs(store), LIVE_RUNNING);
});

test("CONV-ROWS-01 b, CONV-FOLD-01: the same turn folds as it ends, and read back after a reload it is the same items in the same order, the live tool line gone and the working line now the fold line, without the send's warning", async () => {
  assert.deepEqual(briefs(await live("liveTurn")), LIVE_FOLDED);
  const back = await reopened("liveTurn");
  assert.deepEqual(briefs(back), LIVE_FOLDED.filter(row => !row.startsWith("warning")));
  // Opened, the turn read back is its items in the order they ran live.
  press(back, "tu-8");
  assert.deepEqual(
    briefs(back).slice(TU_7_FOLDED.length),
    LIVE_RUNNING.slice(TU_7_FOLDED.length).filter(row => !row.startsWith("warning") && !row.startsWith("live")),
  );
});

test("CONV-ROWS-01 g: every row keeps one key: an item's is its thread, turn and id, a message sent from a window its client id's, and the turn's line its message's client id's, live and read back alike", async () => {
  const keys = (store: TrebellStore) => new Map(rowsOf(store).map(row => [brief(row).replace(" folded", ""), row.key]));
  const running = keys(await play(upTo("liveTurn", 4100)));
  const liveKeys = keys(await live("liveTurn"));
  const backKeys = keys(await reopened("liveTurn"));
  assert.equal(liveKeys.get("message user-tu-8"), rowKey("message", THREAD, "c-20"));
  assert.equal(liveKeys.get("text segment-tu-8-3"), rowKey("item", THREAD, "tu-8", "segment-tu-8-3"));
  assert.equal(liveKeys.get("line tu-8"), turnLineKey(THREAD, "tu-8", "c-20"));
  assert.equal(running.get("line tu-8"), liveKeys.get("line tu-8"), "the working line becomes the fold line under its key");
  // A message steered in has no client id: its key is its item's.
  assert.equal(liveKeys.get("steered steer-4e1a"), rowKey("item", THREAD, "tu-8", "steer-4e1a"));
  for (const [row, key] of backKeys) assert.equal(liveKeys.get(row), key, `${row} keeps its key after a reload`);
  const all = rowsOf(await play(upTo("liveTurn", 4100))).map(row => row.key);
  assert.equal(new Set(all).size, all.length, "no two rows share a key");
  // A turn a classic window sent, or one imported, has no client id: its line's key is built from the turn's id.
  const imported = rowsOf(await live("storedTurns")).find(row => row.kind === "turnLine" && row.turnId === "import-a1");
  assert.equal(imported?.key, turnLineKey(THREAD, "import-a1", null));
  assert.equal(imported?.key, rowKey("turn", THREAD, "turn", "import-a1"));
});

test("CONV-ROWS-01 g, CONV-MSG-01 a (the conversation's part): a send of this window shows its message and its working line from the press, before its turn exists, its step's warning under them, and its turn's message, line and warning take their places under the same keys", async () => {
  const sequence = CONVERSATION_SEQUENCES.liveTurn.live;
  const seen: (readonly ConversationRow[])[] = [];
  await play(sequence, store => seen.push(rowsOf(store)));
  const at = (time: number): readonly ConversationRow[] => (seen[sequence.findLastIndex(step => step.at <= time)] ?? []).slice(TU_7_FOLDED.length);
  assert.deepEqual(at(50).map(brief), ["sending c-20", "line of c-20"], "the press shows the message and its working line");
  assert.deepEqual(at(400).map(brief), ["sending c-20", "line of c-20", "warning checkpoint of its send"], "the failed checkpoint's warning shows under the line");
  assert.deepEqual(at(710).map(brief), ["message user-tu-8", "line tu-8", "warning checkpoint tu-8"], "the turn's start takes the send's place, before its submission names the turn");
  assert.deepEqual(at(710).map(row => row.key), at(400).map(row => row.key), "under the same keys");
  assert.deepEqual(at(50)[0]?.key, rowKey("message", THREAD, "c-20"));
  assert.deepEqual(at(50)[1]?.key, turnLineKey(THREAD, "tu-8", "c-20"));
});

test("CONV-MSG-01 d (the conversation's part): a send that fails before its turn exists, or whose params the server refuses, takes its message and its working line away", async () => {
  const pressed = CONVERSATION_SEQUENCES.liveTurn.live.filter(step => step.at <= 50);
  const failed = await play([
    ...pressed,
    { at: 60, answer: { method: "trebell/turn/submit", params: { clientMessageId: "c-20" }, result: { submissionId: "sub-2b07" } } },
    {
      at: 100,
      frame: {
        method: "trebell/submission/failed",
        params: {
          submissionId: "sub-2b07",
          threadId: THREAD,
          reason: "refused",
          error: { code: "files-missing", message: "log.txt is no longer there.", files: ["log.txt"] },
          draft: { text: "Fix the offsets", attachments: [], contextChips: [] },
        },
      },
    },
  ]);
  assert.deepEqual(briefs(failed), TU_7_FOLDED);
  const refused = await play([...pressed, { at: 60, answer: { method: "trebell/turn/submit", params: { clientMessageId: "c-20" }, error: { code: -32602, message: "The send's params could not be read." } } }]);
  assert.deepEqual(briefs(refused), TU_7_FOLDED);
});

test("CONV-MSG-01 (DECISIONS, U1-9 repair question): a turn whose message carries no client id takes the keys of the send of this window whose submission names it, so its message and its line keep the send's keys from the press to the turn's end, and no two rows ever share a key", async () => {
  // The live turn as a server that stores no client id on the message sends it: the turn's own frames name no client id.
  const sequence = JSON.parse(JSON.stringify(CONVERSATION_SEQUENCES.liveTurn.live).replaceAll('"clientId":"c-20"', '"clientId":null')) as FrameSequence;
  assert.ok(!JSON.stringify(sequence).includes('"clientId":"c-20"'), "no frame names the client id");
  const seen: (readonly ConversationRow[])[] = [];
  await play(sequence, store => seen.push(rowsOf(store)));
  const at = (time: number): readonly ConversationRow[] => (seen[sequence.findLastIndex(step => step.at <= time)] ?? []).slice(TU_7_FOLDED.length);
  const keysOf = (rows: readonly ConversationRow[]): string[] => rows.slice(0, 2).map(row => row.key);
  const pressed = keysOf(at(400));
  assert.deepEqual(at(400).slice(0, 2).map(brief), ["sending c-20", "line of c-20"]);
  // The submission names the turn at 715: from then on the turn's message and line are drawn under the send's keys.
  assert.deepEqual(at(720).map(brief).slice(0, 2), ["message user-tu-8", "line tu-8"]);
  assert.deepEqual(keysOf(at(720)), pressed, "the turn's message and line take the send's keys");
  assert.deepEqual(keysOf(at(4300)), pressed, "the fold line keeps the key at the turn's end");
  assert.deepEqual(pressed, [rowKey("message", THREAD, "c-20"), turnLineKey(THREAD, "tu-8", "c-20")]);
  sequence.forEach((step, index) => {
    if (step.at < 715) return;
    const keys = (seen[index] ?? []).map(row => row.key);
    assert.equal(new Set(keys).size, keys.length, `no two rows share a key at ${String(step.at)}`);
  });
});

test("WIRE-SUBMIT-01, CONV-MSG-01: a send whose submit was never answered, sent again too, takes its message and its working line away, as the window waits for it no longer", async () => {
  const pressed = CONVERSATION_SEQUENCES.liveTurn.live.filter(step => step.at <= 50);
  const store = await play(pressed.filter(step => !("answer" in step && step.answer.method === "trebell/turn/submit")), undefined, { unanswered: 1 });
  assert.deepEqual(briefs(store).slice(TU_7_FOLDED.length), ["sending c-20", "line of c-20"], "the message waits while its submit is on its way");
  store.setState(withSendUnanswered(store.getState(), "c-20"));
  assert.deepEqual(briefs(store), TU_7_FOLDED);
});

test("WIRE-RESYNC-02, WIRE-SUBMIT-05 (DECISIONS, U1-9 repair question): a send whose submission the reconnect reads back as unknown takes its message and its working line away", async () => {
  const pressed = CONVERSATION_SEQUENCES.liveTurn.live.filter(step => step.at <= 60);
  const seen: string[][] = [];
  await play(
    [
      ...pressed,
      { at: 70, connection: "dropped" },
      { at: 80, connection: "ready", features: [...TIMELINE_FEATURES, "submit"] },
      answer(81, { method: "thread/resume", params: { threadId: THREAD }, result: { thread: thread("idle"), turnsBackwardsCursor: null, itemsBackwardsCursor: null } }),
      newestTurns(82, [TU_7]),
      answer(83, { method: "trebell/submission/read", params: { submissionId: "sub-2b07" }, error: { code: -32602, message: "This server has no submission sub-2b07.", data: { reason: "no-submission" } } }),
    ],
    (store, index) => {
      if (index >= pressed.length - 1) seen.push(briefs(store).slice(TU_7_FOLDED.length));
    },
  );
  assert.deepEqual(seen[0], ["sending c-20", "line of c-20"], "the answered send waits for its turn");
  assert.deepEqual(seen.at(-2), ["sending c-20", "line of c-20"], "and through the drop, until the read answers");
  assert.deepEqual(seen.at(-1), [], "the submission the server no longer has leaves the rows");
});

test("CONV-LIVE-01 g, CONV-FOLD-01 g: the person's press on the working line while the send's checkpoint runs folds the turn's work: once the turn starts its steps and commentary come folded, its warning, notices, steered message and answer stay with the live tool line, and the turn stays folded at its end", async () => {
  const sequence = CONVERSATION_SEQUENCES.liveTurn.live;
  const seen: string[][] = [];
  await play(sequence, (store, index) => {
    if (sequence[index]?.at === 100) {
      const line = rowsOf(store).find(row => row.kind === "turnLine" && row.sendId === "c-20");
      assert.ok(line);
      store.getState().choose(THREAD, line.key, false);
    }
    seen.push(briefs(store));
  });
  const at = (time: number): string[] => (seen[sequence.findLastIndex(step => step.at <= time)] ?? []).slice(TU_7_FOLDED.length);
  assert.deepEqual(at(100), ["sending c-20", "line of c-20 folded"]);
  assert.deepEqual(at(4100), ["message user-tu-8", "line tu-8 folded", "warning checkpoint tu-8", "notice context-pk-8", "steered steer-4e1a", "text segment-tu-8-3", "live tu-8"]);
  assert.deepEqual(seen.at(-1), LIVE_FOLDED);
});

test("CONV-ROWS-01 c: the same item id in two turns is two rows, each in its own turn, under keys that name the turn", async () => {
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

test("CONV-ROWS-01: an item listed twice in its turn is one row where it first stood, read as it was listed last, one with no id has no row, and a turn of messages alone has no steps", async () => {
  const step = (id: string, status: string) => ({ type: "commandExecution", id, command: `check ${id}`, status });
  const message = (id: string) => ({ type: "userMessage", id, clientId: null, content: [{ type: "text", text: "Go on" }] });
  const store = await play([
    { at: 0, connection: "ready", features: TIMELINE_FEATURES },
    { at: 1, show: THREAD },
    answer(2, { method: "thread/resume", params: { threadId: THREAD }, result: { thread: thread("idle"), turnsBackwardsCursor: null, itemsBackwardsCursor: null } }),
    newestTurns(3, [
      { id: "tu-2", status: "completed", itemsView: "full", items: [message("user-tu-2"), segment("reply-tu-2", { phase: "final", text: "Nothing to run." })] },
      { id: "tu-1", status: "cancelled", itemsView: "full", items: [message("user-tu-1"), step("one", "inProgress"), step("", "completed"), step("two", "completed"), step("one", "failed")] },
    ]),
  ]);
  press(store, "tu-1");
  const group = rowsOf(store).find(row => row.kind === "group");
  assert.ok(group);
  store.getState().choose(THREAD, group.key, true);
  assert.deepEqual(briefs(store), ["message user-tu-1", "line tu-1", "group 2 (1 failed) open", "step one", "step two", "message user-tu-2", "line tu-2 folded", "text reply-tu-2"]);
  assert.deepEqual(rowsOf(store).filter(row => row.kind === "turnLine").map(row => [row.turnId, row.steps, row.failed]), [["tu-1", 2, 1], ["tu-2", 0, 0]]);
});

test("a streamed delta changes no row: the list and every row keep their objects, and a row comes only as its item starts", async () => {
  const select = threadRowsSelector(THREAD);
  const seen: (readonly ConversationRow[])[] = [];
  const deltas: boolean[] = [];
  for (const name of ["liveTurn", "toolTurn"] as const) {
    seen.length = 0;
    deltas.length = 0;
    const sequence = CONVERSATION_SEQUENCES[name].live;
    await play(sequence, (store, index) => {
      const step = sequence[index];
      seen.push(select(store.getState()));
      deltas.push(step !== undefined && "frame" in step && /delta$/i.test(step.frame.method));
    });
    assert.ok(deltas.filter(Boolean).length >= 3, `${name} streams text, and output in toolTurn`);
    for (let at = 1; at < seen.length; at += 1) if (deltas[at]) assert.equal(seen[at], seen[at - 1], `${name}: the delta at step ${String(at)} kept the list`);
    // The rows that stay as they were keep their objects as rows come after them; a row that changed what it says is a new object.
    const first = seen.find(rows => rows.some(row => row.kind === "text"));
    const last = seen.at(-1);
    assert.ok(first && last);
    let kept = 0;
    for (const row of first) {
      const later: ConversationRow | undefined = last.find(other => other.key === row.key);
      if (!later || JSON.stringify(later) !== JSON.stringify(row)) continue;
      assert.equal(later, row, `${name}: ${row.key} kept its object`);
      kept += 1;
    }
    assert.ok(kept > 0, `${name}: rows stayed as they were`);
  }
});

test("CONV-ROWS-01 d: an item of a kind the window does not know is one row naming its kind, and the rows after it draw", async () => {
  const store = await live("storedTurns");
  // Stored turns open folded; the unknown item folds with the turn's other work.
  assert.ok(!briefs(store).includes("unknown futureKind"));
  press(store, "tu-9");
  const rows = briefs(store);
  const at = rows.indexOf("unknown futureKind");
  assert.ok(at > 0, "the unknown item has its row");
  assert.equal(rows[at + 1], "text segment-tu-9-1", "the row after it draws");
});

test("CONV-ROWS-01 f: a stopped turn's command that ends after the next turn's turn/started shows in the stopped turn, and the next turn shows none of it", async () => {
  const store = await live("stopped");
  press(store, "tu-2");
  // Opened once it has folded, the stopped turn's steps are grouped: the group opened shows each.
  const group = rowsOf(store).find(row => row.kind === "group" && row.turnId === "tu-2");
  assert.ok(group);
  store.getState().choose(THREAD, group.key, true);
  const rows = briefs(store);
  const stopped = rows.indexOf("line tu-2");
  const next = rows.indexOf("message user-tu-3");
  const step = rows.indexOf("step call_d4");
  assert.ok(stopped >= 0 && next > stopped, "both turns show");
  assert.ok(step > stopped && step < next, "the command shows in its own turn");
  assert.equal(rows.filter(row => row === "step call_d4").length, 1);
  assert.equal(store.getState().items.byThread[THREAD]?.[JSON.stringify([THREAD, "tu-3"])]?.keys.includes(itemKey(THREAD, "tu-3", "call_d4")) ?? false, false);
});

test("CONV-TEXT-01 f: a reply a restart cut off is a text row marked cut, and the turn's answer is the final segment after it; folded, only the answer of the two stays", async () => {
  const store = await live("storedTurns");
  assert.ok(briefs(store).includes("text segment-tu-8-1"));
  assert.ok(!briefs(store).includes("text assistant-tu-8-restart1 (cut)"), "the cut reply folds as commentary does");
  press(store, "tu-8");
  const rows = briefs(store);
  const cut = rows.indexOf("text assistant-tu-8-restart1 (cut)");
  assert.ok(cut > 0);
  assert.equal(rows[cut + 1], "text segment-tu-8-1");
  assert.ok(!rows.some(row => row.startsWith("noReply")), "every turn of the thread has its answer: imported, stored before segments, or after a restart");
});

test("CONV-ERROR-01: a failed turn ends with its error row, one that completed without an answer with its end row, and a stopped one with neither, live and read back", async () => {
  const expected = [
    "message user-tu-20",
    "line tu-20 folded",
    "failed tu-20",
    "message user-tu-21",
    "line tu-21 folded",
    "failed tu-21",
    "message user-tu-22",
    "line tu-22 folded",
    "noReply tu-22",
    "message user-tu-23",
    "line tu-23 folded",
    "failed tu-23",
    // The stopped turn is the thread's newest: it stays open (CONV-FOLD-01).
    "message user-tu-24",
    "line tu-24",
    "text segment-tu-24-1",
    "steered steer-5b2c",
  ];
  const liveStore = await live("turnEnds");
  assert.deepEqual(briefs(liveStore), expected);
  assert.match(String(liveStore.getState().turns.byKey[JSON.stringify([THREAD, "tu-23"])]?.error?.message), /cannot be reached/, "the turn's last end is its error");
  assert.deepEqual(briefs(await reopened("turnEnds")), expected);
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
  assert.deepEqual(rows[3], ["message user-tu-22", "line tu-22 folded"], "read without all its items, the turn has no end row");
  assert.deepEqual(rows.at(-1), ["message user-tu-22", "line tu-22 folded", "noReply tu-22"], "read whole, it ends finished without a reply");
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
  const store = await play(sequence, (played, index) => {
    if (index === 4 || index === 5) states.push(select(played.getState()).filter(row => row.kind === "compaction").map(row => `${row.key} ${(row as { state: string }).state}`).join(", "));
  });
  const compactKey = rowKey("compaction", THREAD, "compact-1");
  assert.deepEqual(states, [`${compactKey} running`, `${compactKey} done`], "the Compact's divider runs, then reads done under the same key");
  const rows = rowsOf(store);
  assert.deepEqual(rows.map(brief), [
    "message user-tu-1",
    "line tu-1 folded",
    "text segment-tu-1-1",
    "message user-tu-2",
    "line tu-2 folded",
    "text segment-tu-2-1",
    "compaction done",
    "compaction done",
    "message user-tu-3",
    "line tu-3 folded",
    "text segment-tu-3-1",
    "compaction failed",
  ]);
  const failed = rows.at(-1);
  assert.ok(failed?.kind === "compaction");
  assert.match(String(failed.reason), /too long to summarize/);
  assert.equal(rows[7]?.key, rowKey("compaction", THREAD, "send-sub-3c1"), "the send's compaction is under its submission's key");
});

test("CONV-COMPACT-01: read back, a thread shows only its latest compaction, after the last turn it kept", async () => {
  assert.deepEqual(briefs(await reopened("compactions")), [
    "message user-tu-1",
    "line tu-1 folded",
    "text segment-tu-1-1",
    "message user-tu-2",
    "line tu-2 folded",
    "text segment-tu-2-1",
    "compaction done",
    "message user-tu-3",
    "line tu-3 folded",
    "text segment-tu-3-1",
  ]);
});

test("CONV-COMPACT-01 d: a thread of five turns compacted through its third, keeping its fourth and fifth, opened again shows its divider after the fifth", async () => {
  const rows = briefs(await live("reopenedCompaction"));
  assert.equal(rows.at(-1), "compaction done");
  assert.equal(rows.at(-2), "text segment-tu-5-1");
  assert.equal(rows.filter(row => row.startsWith("compaction")).length, 1);
});

test("CONV-STEP-01: a running turn's tool steps each have their row as their item starts, in order between its texts, and its live tool line is its last row", async () => {
  const seen: string[][] = [];
  const sequence = CONVERSATION_SEQUENCES.toolTurn.live;
  await play(sequence, store => seen.push(briefs(store)));
  const at = (time: number): string[] => seen[sequence.findLastIndex(step => step.at <= time)] ?? [];
  assert.deepEqual(at(110), ["message user-tu-1", "line tu-1", "live tu-1"], "the live tool line shows from the turn's first phase");
  assert.deepEqual(at(2220), ["message user-tu-1", "line tu-1", "text segment-tu-1-1", "step call_s1", "live tu-1"], "a step's row comes as its item starts");
  assert.deepEqual(at(5900), [
    "message user-tu-1",
    "line tu-1",
    "text segment-tu-1-1",
    "step call_s1",
    "step call_r1",
    "step call_l1",
    "text segment-tu-1-2",
    "step call_t1",
    "step call_w1",
    "step call_t2",
    "text segment-tu-1-3",
    "live tu-1",
  ]);
  // CONV-LIVE-02 g: at the turn's end the live tool line is gone, and the turn folds.
  assert.deepEqual(seen.at(-1), ["message user-tu-1", "line tu-1 folded", "step call_t2", "text segment-tu-1-3"], "folded, the turn keeps its failed lint and its answer in view");
});

test("CONV-LIVE-02 b: the live tool line is one row under the turn's key from the turn's first phase to its end, always the turn's last row", async () => {
  const keys = new Set<string>();
  let shown = 0;
  const sequence = CONVERSATION_SEQUENCES.toolTurn.live;
  await play(sequence, (store, index) => {
    const rows = rowsOf(store);
    const liveRow = rows.find(row => row.kind === "live");
    const step = sequence[index];
    if (!liveRow) return;
    shown += 1;
    keys.add(liveRow.key);
    assert.equal(rows.at(-1), liveRow, `the live tool line is the last row at ${String(step?.at)}`);
  });
  assert.deepEqual([...keys], [rowKey("live", THREAD, "tu-1")]);
  assert.ok(shown > 30, "it showed through the turn");
});

test("CONV-FOLD-01 d, CONV-FOLD-02 a, b and e: stored turns open folded, each keeping in view its messages, its notices, its failed steps, its answer and how it ended", async () => {
  for (const store of [await live("folds"), await reopened("folds")]) {
    assert.deepEqual(briefs(store), [
      // 184,310 ms and 9 steps, the failed npm test in view.
      "message user-tu-1",
      "line tu-1 folded",
      "step call_t1",
      "text segment-tu-1-3",
      // Its context and its answer; commentary, three steps and a thought fold.
      "message user-tu-2",
      "line tu-2 folded",
      "notice context-pk-2",
      "text segment-tu-2-2",
      "message user-tu-3",
      "line tu-3 folded",
      "text segment-tu-3-1",
      // Four steps whose third, a command, failed: it shows between the rows that stayed around it.
      "message user-tu-4",
      "line tu-4 folded",
      "step call_c4",
      "text segment-tu-4-1",
      // A failed turn of two steps and no reply: its error line.
      "message user-tu-5",
      "line tu-5 folded",
      "failed tu-5",
      "message user-import-f1",
      "line import-f1 folded",
      "text assistant-import-f1",
      "message user-tu-7",
      "line tu-7 folded",
      "step call_x7",
      "text segment-tu-7-5",
    ]);
  }
});

test("CONV-FOLD-01 a, CONV-GROUP-01 a and b: pressing a fold line opens the turn's work in order, runs of steps grouped with their failed steps under a closed group, and pressing again folds it", async () => {
  const store = await live("folds");
  press(store, "tu-1");
  const opened = briefs(store);
  const from = opened.indexOf("line tu-1");
  assert.deepEqual(opened.slice(from, opened.indexOf("message user-tu-2")), [
    "line tu-1",
    "text segment-tu-1-1",
    "group 4 (1 failed)",
    "step call_t1",
    "text segment-tu-1-2",
    "group 5",
    "text segment-tu-1-3",
  ]);
  const group = rowsOf(store).find(row => row.kind === "group" && row.turnId === "tu-1");
  assert.ok(group?.kind === "group");
  assert.deepEqual([group.steps, group.command, group.edit, group.write, group.search, group.read, group.other, group.failed], [4, 1, 0, 0, 1, 2, 0, 1], "4 steps: 1 command, 1 search, 2 reads, 1 failed");
  // A group opened shows its steps, one line each.
  store.getState().choose(THREAD, group.key, true);
  const steps = briefs(store);
  assert.deepEqual(steps.slice(steps.indexOf("group 4 (1 failed) open") + 1, steps.indexOf("text segment-tu-1-2")), ["step call_r1", "step call_r2", "step call_s1", "step call_t1"]);
  press(store, "tu-1");
  assert.deepEqual(briefs(store).slice(from, from + 3), ["line tu-1 folded", "step call_t1", "text segment-tu-1-3"]);
  // Two reads, a search and a command that went through: one group line, no failed step under it.
  press(store, "tu-3");
  const third = briefs(store);
  assert.deepEqual(third.slice(third.indexOf("line tu-3"), third.indexOf("message user-tu-4")), ["line tu-3", "group 4", "text segment-tu-3-1"]);
});

test("CONV-GROUP-01 c: while a turn runs its steps are never grouped, and a single step between two texts is never a group", async () => {
  const running = briefs(await play(upTo("toolTurn", 5900)));
  assert.ok(!running.some(row => row.startsWith("group")));
  const store = await live("folds");
  press(store, "tu-7");
  const rows = briefs(store);
  assert.deepEqual(rows.slice(rows.indexOf("line tu-7")), [
    "line tu-7",
    "text segment-tu-7-1",
    "step call_e7",
    "text segment-tu-7-2",
    "step call_s7",
    "text segment-tu-7-3",
    "step call_e8",
    "text segment-tu-7-4",
    "step call_x7",
    "text segment-tu-7-5",
  ]);
});

test("CONV-FOLD-01 b: a stopped turn that is the thread's newest stays open, also read back, and folds once the person sends the thread's next message, before its turn starts", async () => {
  const sequence = CONVERSATION_SEQUENCES.stopped.live;
  const seen: string[][] = [];
  await play(sequence, store => seen.push(briefs(store)));
  const at = (time: number): string[] => seen[sequence.findLastIndex(step => step.at <= time)] ?? [];
  const stoppedRows = ["message user-tu-2", "line tu-2", "step call_d1", "step call_d2", "step call_d3", "step call_d4"];
  assert.deepEqual(at(54_000).slice(-stoppedRows.length), stoppedRows, "stopped, the newest turn stays open, its steps on their own lines");
  assert.ok(at(60_000).includes("line tu-2 folded"), "the send folds it before its turn starts");
  assert.ok(!at(60_000).includes("message user-tu-3"));
  assert.ok(seen.at(-1)?.includes("line tu-2 folded"), "and it stays folded");
  const back = briefs(await reopened("stopped"));
  assert.deepEqual(back.slice(-stoppedRows.length), stoppedRows, "read back, the stopped turn, the thread's newest, is open");
});

test("CONV-FOLD-01 g and h: a turn the person folded while it ran stays folded when it ends, one folded and opened again stays open, and a finished turn the person opened stays open through the next turn", async () => {
  const sequence = CONVERSATION_SEQUENCES.toolTurn.live;
  const foldedEnd = await play(sequence, (store, index) => {
    if (sequence[index]?.at === 2210) press(store, "tu-1");
  });
  assert.ok(briefs(foldedEnd).includes("line tu-1 folded"));
  const reopenedEnd = await play(sequence, (store, index) => {
    if (sequence[index]?.at === 2210) press(store, "tu-1");
    if (sequence[index]?.at === 3060) press(store, "tu-1");
  });
  assert.ok(briefs(reopenedEnd).includes("line tu-1"), "folded and opened again, it stays open");
  // A folded running turn keeps its live tool line in view, and its new steps come folded.
  const midway = await play(upTo("toolTurn", 3070), (store, index) => {
    if (sequence[index]?.at === 2210) press(store, "tu-1");
  });
  assert.deepEqual(briefs(midway), ["message user-tu-1", "line tu-1 folded", "live tu-1"]);
  const stoppedSequence = CONVERSATION_SEQUENCES.stopped.live;
  const opened = await play(stoppedSequence, (store, index) => {
    if (stoppedSequence[index]?.at === 1300) press(store, "tu-1");
  });
  assert.ok(briefs(opened).includes("line tu-1"), "the finished turn the person opened is still open after the next turns");
});

test("CONV-REASON-01 d: a thought with no words has no row, and one whose words come later shows from its first word", async () => {
  const sequence = CONVERSATION_SEQUENCES.reasoning.live;
  const seen: string[][] = [];
  await play(sequence, store => seen.push(briefs(store)));
  const at = (time: number): string[] => seen[sequence.findLastIndex(step => step.at <= time)] ?? [];
  assert.ok(!at(500).some(row => row.startsWith("reasoning")), "started with no words: no row");
  assert.ok(at(510).includes("reasoning reasoning-tu-1-a"), "its first word gives it its row");
  assert.ok(!seen.some(rows => rows.includes("reasoning reasoning-tu-1-b")), "the thought with no words never has one");
});

test("the gallery's page of rows holds one row of every kind, each state of a compaction among them", async () => {
  const store = await play(ROW_SAMPLE);
  // The page draws every turn opened, as a person who opened each fold sees it.
  for (const row of rowsOf(store)) if (row.kind === "turnLine" && !row.open) store.getState().choose(THREAD, row.key, true);
  const rows = rowsOf(store);
  const kinds = new Set(rows.map(row => (row.kind === "compaction" ? `compaction ${row.state}` : row.kind === "end" ? `end ${row.state}` : row.kind)));
  assert.deepEqual(
    [...kinds].sort(),
    [
      "compaction done",
      "compaction failed",
      "compaction running",
      "compaction stopped",
      "end failed",
      "end noReply",
      "group",
      "live",
      "message",
      "notice",
      "reasoning",
      "sendNotice",
      "step",
      "text",
      "turnLine",
      "unknown",
    ],
  );
  assert.ok(rows.some(row => row.kind === "message" && row.steered));
  assert.ok(rows.some(row => row.kind === "text" && row.restartCut));
  assert.ok(rows.some(row => row.kind === "notice" && row.itemKey === itemKey(THREAD, "tu-3", "session-handoff-tu-3")));
});

test("CONV-PLAN-01: a turn's plan stands where its first one came, keeps its place and its key as it is revised, folds with the turn's work and shows no row once it is empty", async () => {
  const store = await play(upTo("liveTurn", 4100));
  const steps = [{ text: "Read the parser", status: "inProgress" as const }];
  const give = (afterItemId: string | null, updatedAtMs: number, next: { text: string; status: "inProgress" | "completed" }[] = steps): void =>
    store.setState(withPlan(store.getState(), THREAD, "tu-8", { id: null, steps: next, afterItemId, startedAtMs: 1, updatedAtMs }));
  const with_ = (after: string): string[] => LIVE_RUNNING.flatMap(row => (row === after ? [row, "plan tu-8"] : [row]));
  give("segment-tu-8-1", 1);
  assert.deepEqual(briefs(store), with_("text segment-tu-8-1"));
  const select = threadRowsSelector(THREAD);
  const rows = select(store.getState());
  give("segment-tu-8-1", 2, [{ text: "Read the parser", status: "completed" }]);
  assert.equal(select(store.getState()), rows, "a tick changes no row, so only the plan's own draws again");
  give("user-tu-8", 3);
  assert.deepEqual(briefs(store), LIVE_RUNNING.flatMap(entry => (entry === "notice context-pk-8" ? ["plan tu-8", entry] : [entry])), "before anything else of the turn's work");
  give("steer-4e1a", 4);
  assert.deepEqual(briefs(store), with_("steered steer-4e1a"));
  give("gone", 5);
  assert.equal(briefs(store).filter(entry => entry.startsWith("plan")).length, 1, "after an item the window does not hold it still shows once");
  give("segment-tu-8-3", 6);
  assert.deepEqual(briefs(store), with_("text segment-tu-8-3"));
  press(store, "tu-8");
  assert.equal(briefs(store).some(entry => entry.startsWith("plan")), false);
  press(store, "tu-8");
  give("segment-tu-8-3", 7, []);
  assert.deepEqual(briefs(store), LIVE_RUNNING);
});

test("CONV-CHANGES-01: an ended turn that changed files has one row for it, its last, folded or not and also when it was stopped, and a running one has none", async () => {
  const store = await live("liveTurn");
  const select = threadRowsSelector(THREAD);
  const turns = () => Object.entries(store.getState().turns.byKey).filter(([, turn]) => turn.threadId === THREAD);
  const change = (key: string, patch: object) => store.setState(state => ({ turns: { ...state.turns, byKey: { ...state.turns.byKey, [key]: { ...state.turns.byKey[key], ...patch } as TurnRecord } } }));
  const [key, turn] = turns().find(([, entry]) => entry.status === "completed") ?? [];
  assert.ok(key && turn);
  const rowsOf = () => select(store.getState()).filter(row => "turnId" in row && row.turnId === turn.id);
  assert.equal(rowsOf().some(row => row.kind === "changes"), false);
  const changes = { files: [{ path: "a.js", kind: "update", added: 1, removed: 0, items: ["x"] }], added: 1, removed: 0 };
  for (const status of ["completed", "failed", "cancelled"] as const) {
    change(key, { status, changes });
    assert.deepEqual(rowsOf().at(-1), { kind: "changes", key: rowKey("changes", THREAD, turn.id), turnKey: key, turnId: turn.id }, status);
    assert.equal(rowsOf().filter(row => row.kind === "changes").length, 1);
  }
  change(key, { status: "inProgress" });
  assert.equal(rowsOf().some(row => row.kind === "changes"), false, "a turn that runs may change more");
});

test("CONV-FOLD-01, SETTINGS-STORAGE-01: a turn whose steps were deleted keeps its line with the count it had and says so first in its opened work, also in a window that still holds the steps", () => {
  const store = createTrebellStore();
  const step = (type: string, id: string, more: object = {}) => ({ type, id, status: "completed", ...more });
  const items = [
    { type: "userMessage", id: "user-1", content: [{ type: "text", text: "Fix it" }] },
    { type: "context", id: "context-1", title: "Trebell context", files: 2, tokens: 10 },
    { type: "reasoning", id: "reasoning-1", summary: ["Hm"], content: [] },
    step("commandExecution", "command", { command: "npm test" }), step("fileChange", "edit", { changes: [] }), step("mcpToolCall", "mcp", { server: "files", tool: "read" }),
    step("dynamicToolCall", "call", { namespace: "agent", tool: "read_file", arguments: {} }), step("webSearch", "search", { query: "parser" }), step("imageView", "view", { path: "a.png" }), step("imageGeneration", "image"),
    // What stands beside the steps: a question with its answer, a notice of the harness's, and a to-do list from before lists were plans.
    step("dynamicToolCall", "question", { namespace: "agent", tool: "ask", arguments: {}, asked: { questions: [{ id: "q", question: "Which one?", options: [], said: ["The first"] }] } }),
    step("dynamicToolCall", "harness-notice:1", { namespace: "agent", tool: "Slow today", arguments: {} }), step("fileChange", "list", { rawInput: { todos: [{ content: "Read", status: "completed" }] } }),
    { type: "agentMessage", id: "answer-1", text: "Fixed." },
  ];
  const turn = { id: "tu-1", status: "completed", startedAt: 1, startedAtMs: 1_000, completedAt: 185, durationMs: 184_310, error: null, model: null, permissionProfile: null, items };
  const read = (next: typeof turn): void => {
    const { items: its, ...record } = next;
    store.setState(withTurnRecord(store.getState(), THREAD, record as unknown as TimelineTurn, { ended: true, whole: true }));
    store.setState(withTurnOrder(store.getState(), THREAD, [next.id]));
    store.setState(withItems(store.getState(), THREAD, next.id, timelineItems(its) as TimelineTurn["items"], "insert"));
  };
  const steps = (): number | undefined => rowsOf(store).flatMap(row => (row.kind === "turnLine" ? [row.steps] : []))[0];
  read(turn);
  assert.equal(steps(), 7);
  read(withoutSteps(turn, 1_766_550_000_000) as typeof turn);
  const folded = briefs(store);
  assert.deepEqual([steps(), folded[1], folded.some(row => row.includes("removed"))], [7, "line tu-1 folded", false]);
  press(store, "tu-1");
  assert.deepEqual(briefs(store), ["message user-1", "line tu-1", "7 steps removed tu-1", "notice context-1", "request question kept", "notice harness-notice:1", "text answer-1"]);
});
