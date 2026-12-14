import type { FrameSequence, FrameStep } from "./frame-player";
import { answer, completed, frame, modelCall, ms, newestTurns, npmTest, phase, readSource, segment, started, status, textDeltas, thread, THREAD, TIMELINE_FEATURES, TU_7, turn, turnStarted } from "./sequences";

// The conversation's sequences (03-conversation), written by hand in the shapes of 15-wire for thread th-41: what the gallery's
// conversation page plays into a store of its own and draws in the virtual list, and what its e2e (ui-next/e2e/conversation.spec.js)
// and the unit tests check the rows against. Each is the thread as a window that shows it gets it (live), and the same thread opened
// again after a reload (reopen): its record and its newest turns as the server stores them, which leave out what only the window that
// sent saw (a send's notices). The window opens a thread as the conversation does: its resume, then its newest turns.

export interface ConversationSequence {
  /** The thread as a window that shows it gets it. */
  readonly live: FrameSequence;
  /** The same thread opened again after a reload: its record and its stored turns. */
  readonly reopen: FrameSequence;
  /** The items whose rows break while they draw, as a test build's would (CONV-ROWS-01 e). */
  readonly breaks?: readonly string[];
}

const SECONDS = (at: number): number => Math.floor(ms(at) / 1000);

const message = (turnId: string, clientId: string | null, text: string, files: readonly unknown[] = []) => ({
  type: "userMessage",
  id: `user-${turnId}`,
  clientId,
  content: [{ type: "text", text }, ...files],
});
const steered = (id: string, text: string) => ({ type: "userMessage", id, clientId: null, content: [{ type: "text", text }] });
const commentary = (id: string, text: string) => segment(id, { phase: "commentary", text });
const reply = (turnId: string, id: string, text: string) => segment(id, { phase: "final", text, reply: { itemId: `assistant-${turnId}`, offset: 0 } });
const agentMessage = (id: string, text: string) => ({ type: "agentMessage", id, text, phase: null });

/** A turn as the server stores it once it ended, as a page of turns gives it. */
const storedTurn = (id: string, at: number, items: readonly unknown[], fields: Readonly<Record<string, unknown>> = {}) => ({
  ...turn(id, at, items, { status: "completed", completedAt: SECONDS(at + 4000), durationMs: 4000, ...fields }),
  itemsView: "full",
});
/** A turn's end as its turn/completed gives it, with its stored items. */
const ended = (at: number, id: string, startedAt: number, items: readonly unknown[], turnStatus: "completed" | "failed" | "cancelled", error: string | null = null): FrameStep =>
  frame(at, "turn/completed", {
    threadId: THREAD,
    turn: turn(id, startedAt, items, { status: turnStatus, completedAt: SECONDS(at), durationMs: at - startedAt, error: error === null ? null : { message: error } }),
  });

/** The thread's record as its resume gives it, with no running turn. */
const resumed = (at: number, fields: Readonly<Record<string, unknown>> = {}): FrameStep =>
  answer(at, { method: "thread/resume", params: { threadId: THREAD }, result: { thread: { ...thread("idle"), ...fields }, turnsBackwardsCursor: null, itemsBackwardsCursor: null } });

/** The socket ready, the thread shown, and its resume and newest turns (newest first) answered: a thread opened. */
const opened = (turns: readonly unknown[], threadFields: Readonly<Record<string, unknown>> = {}): FrameStep[] => [
  { at: 0, connection: "ready", features: TIMELINE_FEATURES },
  { at: 1, show: THREAD },
  resumed(2, threadFields),
  newestTurns(3, turns),
];

/** The steps of one send (WIRE-SUBMIT-02), to the window that sent it. */
const sendStep =
  (submissionId: string) =>
  (at: number, step: string, state: "running" | "done" | "failed" | "skipped", fields: Readonly<Record<string, unknown>> = {}): FrameStep =>
    frame(at, "trebell/submission/phase", { submissionId, step, state, atMs: ms(at), threadId: THREAD, ...fields });

// A Native turn sent from this window (CONV-MSG-01, CONV-TEXT-01, CONV-NOTICE-01): the thread holds tu-7; the send's checkpoint fails
// with its notice and its context reads 14 files; the turn's message names a file sent with it and a picture; the model writes two
// commentary segments around a read, runs the tests, while which the person steers a message in, and ends with its final reply.
export const LIVE_TEXTS = {
  message: "Fix the offsets",
  first: "I'll read the parser first.",
  second: "The offsets are counted from the start of the file, not the line.",
  steered: "Also run the tests",
  reply: "The offsets now count from the start of the line, and the tests cover it.",
  checkpoint: "Could not save a checkpoint, so this turn's file changes cannot be put back.",
} as const;
export const LOG_FILE = { type: "mention", name: "log.txt", path: "H:/trebell-home/attachments/1765350400123-4f2a9c1e-log.txt" } as const;
export const PICTURE = { type: "localImage", path: "H:/trebell-home/attachments/1765350400456-9b8c7d6e-screenshot.png" } as const;
const CONTEXT_ITEM = { type: "context", id: "context-pk-8", status: "completed", title: "Trebell context · 14 files · ~3200 tokens", files: 14, tokens: 3200 };
const LIVE_MESSAGE = message("tu-8", "c-20", LIVE_TEXTS.message, [LOG_FILE, PICTURE]);
const STEERED = steered("steer-4e1a", LIVE_TEXTS.steered);
const LIVE_TURN_ITEMS: readonly unknown[] = [
  LIVE_MESSAGE,
  CONTEXT_ITEM,
  commentary("segment-tu-8-1", LIVE_TEXTS.first),
  readSource("call_a2", "completed"),
  commentary("segment-tu-8-2", LIVE_TEXTS.second),
  npmTest({ status: "completed", aggregatedOutput: "ok 14 tests\n", exitCode: 0, durationMs: 1290 }),
  STEERED,
  reply("tu-8", "segment-tu-8-3", LIVE_TEXTS.reply),
];
const send = sendStep("sub-2b07");
const LIVE_TURN: ConversationSequence = {
  live: [
    ...opened([TU_7]),
    send(100, "checkpoint", "running"),
    send(101, "context", "running"),
    send(400, "checkpoint", "failed", { detail: { notice: LIVE_TEXTS.checkpoint } }),
    send(700, "context", "done", { detail: { files: 14 } }),
    send(705, "turn", "running"),
    turnStarted(710, "tu-8", [LIVE_MESSAGE]),
    send(715, "turn", "done", { turnId: "tu-8" }),
    completed(720, "tu-8", CONTEXT_ITEM),
    status(722, "active"),
    modelCall(730, "tu-8", 1),
    started(1200, "tu-8", segment("segment-tu-8-1")),
    ...textDeltas(1210, "tu-8", "segment-tu-8-1", ["I'll read the parser", " first."]),
    completed(1300, "tu-8", commentary("segment-tu-8-1", LIVE_TEXTS.first)),
    phase(1305, "tu-8", { kind: "working" }),
    started(1310, "tu-8", readSource("call_a2", "inProgress")),
    completed(1450, "tu-8", readSource("call_a2", "completed")),
    modelCall(1460, "tu-8", 2),
    started(2000, "tu-8", segment("segment-tu-8-2")),
    ...textDeltas(2010, "tu-8", "segment-tu-8-2", ["The offsets are counted from", " the start of the file,", " not the line."]),
    completed(2200, "tu-8", commentary("segment-tu-8-2", LIVE_TEXTS.second)),
    phase(2205, "tu-8", { kind: "working" }),
    started(2210, "tu-8", npmTest({})),
    completed(2300, "tu-8", STEERED),
    completed(3500, "tu-8", npmTest({ status: "completed", aggregatedOutput: "ok 14 tests\n", exitCode: 0, durationMs: 1290 })),
    modelCall(3510, "tu-8", 3),
    started(4000, "tu-8", segment("segment-tu-8-3")),
    ...textDeltas(4010, "tu-8", "segment-tu-8-3", ["The offsets now count from the start of the line,", " and the tests cover it."]),
    completed(4100, "tu-8", reply("tu-8", "segment-tu-8-3", LIVE_TEXTS.reply)),
    ended(4200, "tu-8", 710, LIVE_TURN_ITEMS, "completed"),
    status(4210, "idle"),
  ],
  reopen: opened([storedTurn("tu-8", 710, LIVE_TURN_ITEMS, { durationMs: 3490 }), TU_7]),
};

// A thread opened with turns of every kind of text (CONV-TEXT-01, CONV-ROWS-01, CONV-NOTICE-01): two turns imported from another app's
// history, whose replies are one text each; a turn stored before segments; a reply holding raw HTML; a turn a restart of Trebell cut
// off, then finished; a turn holding an item of a kind this window does not know; and a turn that moved to a new session.
export const STORED_TEXTS = {
  imported: "They count from the start of the file.",
  lines: "one\ntwo\nthree",
  html: "Use <b>bold</b> for the offsets.",
  cut: "The offsets are",
  afterCut: "The offsets now count from the start of the line.",
  handoff: "Trebell Native no longer had this conversation, so it continues in a new session with the earlier messages handed over.",
} as const;
const imported = (id: string, at: number, ask: string, said: string) =>
  storedTurn(id, at, [message(id, null, ask), agentMessage(`assistant-${id}`, said)], { durationMs: 0, model: null, permissionProfile: null });
const STORED_TURNS: readonly unknown[] = [
  storedTurn("tu-10", 9000, [
    message("tu-10", "c-10", "Go on with the columns"),
    { type: "sessionHandoff", id: "session-handoff-tu-10", status: "completed", harness: "Trebell Native", title: STORED_TEXTS.handoff },
    reply("tu-10", "segment-tu-10-1", "The columns now count from 1."),
  ]),
  storedTurn("tu-9", 8000, [
    message("tu-9", "c-9", "Check the new step"),
    { type: "futureKind", id: "future-1", status: "completed", note: "An item of a kind a later server adds" },
    reply("tu-9", "segment-tu-9-1", "The new step is checked."),
  ]),
  storedTurn("tu-8", 7000, [
    message("tu-8", "c-8", "Fix the offsets"),
    agentMessage("assistant-tu-8-restart1", STORED_TEXTS.cut),
    reply("tu-8", "segment-tu-8-1", STORED_TEXTS.afterCut),
  ]),
  storedTurn("tu-6", 6000, [message("tu-6", "c-6", "How should the error look?"), reply("tu-6", "segment-tu-6-1", STORED_TEXTS.html)]),
  storedTurn("tu-5", 5000, [message("tu-5", "c-5", "List the three steps"), agentMessage("assistant-tu-5", STORED_TEXTS.lines)]),
  imported("import-a2", 4000, "And the columns?", "From 1, so the first character is column 1."),
  imported("import-a1", 3000, "How are the offsets counted?", STORED_TEXTS.imported),
];
const STORED: ConversationSequence = { live: opened(STORED_TURNS), reopen: opened(STORED_TURNS) };

// How turns end without an answer (CONV-ERROR-01): a turn its provider refused, after commentary; one that failed before any item of
// its own; one that completed with commentary alone; one the server ran again after a restart, which failed twice with different
// errors; and one the person stopped right after steering a message in (CONV-MSG-01 e), which needs no line of its own.
export const END_TEXTS = {
  refused: "OpenAI refused the request (HTTP 400): Unsupported value: 'reasoning.effort' does not support 'minimal' with this model.",
  noKey: "OpenAI refused the API key (HTTP 401): Incorrect API key provided. Check the key in Settings, Agents & models.",
  firstRun: "Trebell restarted while this turn was running. Recovery is queued.",
  lastRun: "OpenAI cannot be reached right now (HTTP 503): Service Unavailable. Try again in a few minutes.",
  steered: "Also run the tests",
} as const;
const END_MESSAGES = {
  refused: message("tu-20", "c-30", "Fix the offsets"),
  noKey: message("tu-21", "c-31", "Try again"),
  noReply: message("tu-22", "c-32", "Do the tests cover the offsets?"),
  restarted: message("tu-23", "c-33", "Run the tests"),
  stopped: message("tu-24", "c-34", "Fix the columns"),
};
const END_ITEMS = {
  refused: [END_MESSAGES.refused, commentary("segment-tu-20-1", "I'll read the parser first.")],
  noKey: [END_MESSAGES.noKey],
  noReply: [END_MESSAGES.noReply, commentary("segment-tu-22-1", "The parser's tests already cover the offsets.")],
  restarted: [END_MESSAGES.restarted],
  stopped: [END_MESSAGES.stopped, commentary("segment-tu-24-1", "I'll start with the column count"), steered("steer-5b2c", END_TEXTS.steered)],
};
const TURN_ENDS: ConversationSequence = {
  live: [
    ...opened([]),
    turnStarted(100, "tu-20", [END_MESSAGES.refused]),
    started(200, "tu-20", segment("segment-tu-20-1")),
    completed(300, "tu-20", commentary("segment-tu-20-1", "I'll read the parser first.")),
    ended(400, "tu-20", 100, END_ITEMS.refused, "failed", END_TEXTS.refused),
    turnStarted(500, "tu-21", [END_MESSAGES.noKey]),
    ended(600, "tu-21", 500, END_ITEMS.noKey, "failed", END_TEXTS.noKey),
    turnStarted(700, "tu-22", [END_MESSAGES.noReply]),
    started(800, "tu-22", segment("segment-tu-22-1")),
    completed(850, "tu-22", commentary("segment-tu-22-1", "The parser's tests already cover the offsets.")),
    ended(900, "tu-22", 700, END_ITEMS.noReply, "completed"),
    turnStarted(1000, "tu-23", [END_MESSAGES.restarted]),
    ended(1100, "tu-23", 1000, END_ITEMS.restarted, "failed", END_TEXTS.firstRun),
    ended(1500, "tu-23", 1000, END_ITEMS.restarted, "failed", END_TEXTS.lastRun),
    turnStarted(1600, "tu-24", [END_MESSAGES.stopped]),
    started(1700, "tu-24", segment("segment-tu-24-1")),
    ...textDeltas(1710, "tu-24", "segment-tu-24-1", ["I'll start with", " the column count"]),
    completed(1800, "tu-24", steered("steer-5b2c", END_TEXTS.steered)),
    completed(1840, "tu-24", commentary("segment-tu-24-1", "I'll start with the column count")),
    ended(1850, "tu-24", 1600, END_ITEMS.stopped, "cancelled"),
  ],
  reopen: opened([
    storedTurn("tu-24", 1600, END_ITEMS.stopped, { status: "cancelled", durationMs: 250 }),
    storedTurn("tu-23", 1000, END_ITEMS.restarted, { status: "failed", durationMs: 500, error: { message: END_TEXTS.lastRun } }),
    storedTurn("tu-22", 700, END_ITEMS.noReply, { durationMs: 200 }),
    storedTurn("tu-21", 500, END_ITEMS.noKey, { status: "failed", durationMs: 100, error: { message: END_TEXTS.noKey } }),
    storedTurn("tu-20", 100, END_ITEMS.refused, { status: "failed", durationMs: 300, error: { message: END_TEXTS.refused } }),
  ]),
};

// Compactions (CONV-COMPACT-01): the person's Compact of a thread of two turns, which the server ends with thread/compacted and then
// answers; a send whose compaction step runs before its turn; and the person's Compact that the provider refuses. Read back, the thread
// keeps only its latest compaction.
export const COMPACTION_TEXTS = {
  refused: "OpenAI refused the request (HTTP 400): The conversation is too long to summarize in one request.",
} as const;
const two = (id: string, at: number, ask: string, said: string) => storedTurn(id, at, [message(id, `c-${id}`, ask), reply(id, `segment-${id}-1`, said)]);
const COMPACTED_TURNS = [two("tu-2", 1000, "Now the columns", "The columns now count from 1."), two("tu-1", 0, "Fix the offsets", "The offsets now count from the start of the line.")];
const compacted = (at: number, id: string) => frame(at, "thread/compacted", { threadId: THREAD, compaction: { id, throughTurnId: "tu-1", createdAt: SECONDS(at) } });
const compaction = (at: number, id: string) => ({ id, summary: "The parser's offsets and columns were fixed.", throughTurnId: "tu-1", retainedTurnIds: ["tu-2"], createdAt: SECONDS(at) });
const sendFirst = sendStep("sub-3c1");
const TU_3_MESSAGE = message("tu-3", "c-23", "Now add the tests");
const TU_3_ITEMS = [TU_3_MESSAGE, reply("tu-3", "segment-tu-3-1", "The tests for the offsets and the columns are added.")];
const COMPACTIONS: ConversationSequence = {
  live: [
    ...opened(COMPACTED_TURNS),
    { at: 100, compact: THREAD },
    compacted(400, "native-compact-7a1"),
    answer(401, { method: "thread/compact/start", params: { threadId: THREAD }, result: { ok: true, compaction: compaction(400, "native-compact-7a1") } }),
    sendFirst(1000, "compaction", "running"),
    compacted(1400, "native-compact-8b2"),
    sendFirst(1401, "compaction", "done"),
    sendFirst(1405, "turn", "running"),
    turnStarted(1410, "tu-3", [TU_3_MESSAGE]),
    sendFirst(1415, "turn", "done", { turnId: "tu-3" }),
    started(1600, "tu-3", segment("segment-tu-3-1")),
    completed(1700, "tu-3", TU_3_ITEMS[1]),
    ended(1800, "tu-3", 1410, TU_3_ITEMS, "completed"),
    { at: 2500, compact: THREAD },
    answer(2900, { method: "thread/compact/start", params: { threadId: THREAD }, error: { code: -32000, message: COMPACTION_TEXTS.refused } }),
  ],
  reopen: opened([storedTurn("tu-3", 1410, TU_3_ITEMS, { durationMs: 390 }), ...COMPACTED_TURNS], { providerMeta: { nativeCompaction: compaction(1400, "native-compact-8b2") } }),
};

// A thread of five turns compacted through its third, keeping its fourth and fifth, opened again (CONV-COMPACT-01 d).
const FIVE_TURNS = [5, 4, 3, 2, 1].map(index => two(`tu-${String(index)}`, index * 1000, `Step ${String(index)}`, `Step ${String(index)} is done.`));
const REOPENED_COMPACTION_THREAD = {
  providerMeta: { nativeCompaction: { id: "native-compact-5d1", summary: "Steps 1 to 3 are done.", throughTurnId: "tu-3", retainedTurnIds: ["tu-4", "tu-5"], createdAt: SECONDS(6000) } },
};
const REOPENED_COMPACTION: ConversationSequence = { live: opened(FIVE_TURNS, REOPENED_COMPACTION_THREAD), reopen: opened(FIVE_TURNS, REOPENED_COMPACTION_THREAD) };

// The shown thread's copy turns out of date while its turn runs (CONV-SYNC-03 c): a piece of the commentary goes missing, and the
// item's read answers with less than the piece the window holds needs, so the piece still does not fit and the adapter marks the thread
// out of date; the conversation reads the thread again at once, and its rows come from the server's copy.
export const OUT_OF_DATE_TEXTS = { held: "I'll read the parser", whole: "I'll read the parser first. Then the tests." } as const;
const liveTurn = (text: string) => ({
  ...turn("tu-8", 10, [message("tu-8", "c-20", "Add a test for the offsets"), segment("segment-tu-8-1", { text })]),
  phase: { kind: "model-call", model: "gpt-5.6", provider: "openai", call: 1, startedAtMs: ms(20) },
});
const resumedRunning = (at: number, text: string): FrameStep =>
  answer(at, { method: "thread/resume", params: { threadId: THREAD }, result: { thread: thread("active"), turnsBackwardsCursor: null, itemsBackwardsCursor: null, liveTurn: liveTurn(text) } });
const OUT_OF_DATE: ConversationSequence = {
  live: [
    { at: 0, connection: "ready", features: TIMELINE_FEATURES },
    { at: 1, show: THREAD },
    resumedRunning(2, "I'll read"),
    newestTurns(3, [{ ...liveTurn("I'll read"), itemsView: "full" }, TU_7]),
    frame(100, "item/agentMessage/delta", { threadId: THREAD, turnId: "tu-8", itemId: "segment-tu-8-1", offset: 9, delta: " the parser" }),
    frame(200, "item/agentMessage/delta", { threadId: THREAD, turnId: "tu-8", itemId: "segment-tu-8-1", offset: 27, delta: " Then the tests." }),
    answer(300, { method: "trebell/item/read", params: { itemId: "segment-tu-8-1" }, result: { item: segment("segment-tu-8-1", { text: OUT_OF_DATE_TEXTS.held }), open: true, turnStatus: "inProgress" } }),
    resumedRunning(400, OUT_OF_DATE_TEXTS.whole),
    newestTurns(401, [{ ...liveTurn(OUT_OF_DATE_TEXTS.whole), itemsView: "full" }, TU_7]),
    completed(500, "tu-8", commentary("segment-tu-8-1", OUT_OF_DATE_TEXTS.whole)),
  ],
  reopen: opened([storedTurn("tu-8", 10, [message("tu-8", "c-20", "Add a test for the offsets"), commentary("segment-tu-8-1", OUT_OF_DATE_TEXTS.whole)]), TU_7]),
};

// A row that breaks while it draws (CONV-ROWS-01 e): the first turn's commentary, in a test build that makes its row throw.
const BROKEN_TURNS = [
  storedTurn("tu-31", 1000, [message("tu-31", "c-31", "Now the columns"), reply("tu-31", "segment-tu-31-1", "The columns now count from 1.")]),
  storedTurn("tu-30", 0, [
    message("tu-30", "c-30", "Fix the offsets"),
    commentary("segment-tu-30-1", "I'll read the parser first."),
    reply("tu-30", "segment-tu-30-2", "The offsets now count from the start of the line."),
  ]),
];
const BROKEN_ROW: ConversationSequence = { live: opened(BROKEN_TURNS), reopen: opened(BROKEN_TURNS), breaks: ["segment-tu-30-1"] };

// Long replies and code blocks (PERF-P8): rows whose heights spread over a factor of ten within one kind, estimated by their kind and
// their length before the list measures them.
const SENTENCES = [
  "The parser counts each offset from the start of the line, so an error points at the column a person sees in the editor.",
  "Tabs count as one column, as the editor shows them, and a line that ends in a carriage return keeps its last column.",
  "The tests cover a file that starts with a byte order mark, a line of only spaces, and the last line of a file with no newline.",
  "Each error names its file, its line and its column, and the message under it quotes the line with a mark under the column.",
  "A file the parser cannot read at all fails with the reason the system gave, and no offset is worked out for it.",
];
const prose = (sentences: number, from = 0): string =>
  Array.from({ length: sentences }, (_, index) => SENTENCES[(from + index) % SENTENCES.length] ?? "").join(" ");
const codeLines = (count: number, width = 0): string =>
  Array.from({ length: count }, (_, index) => {
    const line = `  const offset${String(index)} = columnOf(line, start + ${String(index)}); // the column of mark ${String(index)}`;
    return width > line.length ? line + " ".repeat(2) + "x".repeat(width - line.length) : line;
  }).join("\n");
const fenced = (code: string): string => "```js\n" + code + "\n```";
export const LONG_REPLIES: readonly string[] = [
  "The offsets now count from the start of the line.",
  [prose(3), prose(4, 1), prose(3, 2)].join("\n\n"),
  [prose(1), fenced(codeLines(40)), prose(1, 3)].join("\n\n"),
  [prose(2, 4), fenced(codeLines(120))].join("\n\n"),
  prose(16),
  [prose(1, 2), fenced(codeLines(10, 220)), prose(2)].join("\n\n"),
  Array.from({ length: 12 }, (_, index) => `${String(index + 1)}. ${SENTENCES[index % SENTENCES.length] ?? ""}`).join("\n"),
  [prose(2), fenced(codeLines(15)), prose(3, 1), fenced(codeLines(8)), prose(1, 4)].join("\n\n"),
  prose(1, 1),
  [prose(5, 3), fenced(codeLines(25))].join("\n\n"),
];
const LONG_MESSAGES: readonly string[] = [
  "Fix the offsets",
  "Why do the offsets count from the start of the file?\nThe editor counts from the start of the line.",
  "Show me the function that works out the columns",
  prose(3),
  "Explain it all in one paragraph",
  "Show the long lines too",
  "List what the tests cover",
  "Both parts, with the code",
  "Thanks",
  [prose(2, 2), "And the tests for it, please keep them short.", prose(1)].join("\n"),
];
const LONG_TURNS = LONG_REPLIES.map((said, index) => {
  const id = `tu-${String(index + 1)}`;
  return storedTurn(id, index * 10_000, [message(id, `c-${String(index + 1)}`, LONG_MESSAGES[index] ?? "Go on"), reply(id, `segment-${id}-1`, said)]);
}).reverse();
const LONG: ConversationSequence = { live: opened(LONG_TURNS), reopen: opened(LONG_TURNS) };

/** The conversation's sequences, by name, which the gallery's conversation page offers. */
export const CONVERSATION_SEQUENCES = {
  liveTurn: LIVE_TURN,
  storedTurns: STORED,
  turnEnds: TURN_ENDS,
  compactions: COMPACTIONS,
  reopenedCompaction: REOPENED_COMPACTION,
  outOfDate: OUT_OF_DATE,
  brokenRow: BROKEN_ROW,
  longReplies: LONG,
} as const satisfies Record<string, ConversationSequence>;
export type ConversationSequenceName = keyof typeof CONVERSATION_SEQUENCES;

// One of every row the conversation draws, for the gallery's page of rows, which draws them without the virtual list (and so on the
// server too, where the strings check draws it): its frames apply as they come, with no request to answer. The thread's turns: a sent
// message with its files and the send's warning, its context and a commentary, a steered message, the final reply; a reply a restart cut
// off; a handoff; an item of a kind the window does not know; a failed turn; a turn that finished without a reply; and between them a
// compaction of each state.
const rowsSend = sendStep("sub-9a1");
const failedSend = sendStep("sub-9a2");
const stoppedSend = sendStep("sub-9a3");
const ROWS_TU_1 = [LIVE_MESSAGE, CONTEXT_ITEM, commentary("segment-tu-1-1", LIVE_TEXTS.first), STEERED, reply("tu-1", "segment-tu-1-2", LIVE_TEXTS.reply)];
export const ROW_SAMPLE: FrameSequence = [
  { at: 0, connection: "ready", features: TIMELINE_FEATURES },
  compacted(1, "native-compact-1f0"),
  rowsSend(2, "checkpoint", "failed", { detail: { notice: LIVE_TEXTS.checkpoint } }),
  turnStarted(3, "tu-1", [LIVE_MESSAGE]),
  rowsSend(4, "turn", "done", { turnId: "tu-1" }),
  ended(5, "tu-1", 3, ROWS_TU_1, "completed"),
  failedSend(6, "compaction", "failed", { detail: { notice: COMPACTION_TEXTS.refused } }),
  turnStarted(7, "tu-2", [message("tu-2", "c-2", "Fix the offsets")]),
  ended(8, "tu-2", 7, [message("tu-2", "c-2", "Fix the offsets"), agentMessage("assistant-tu-2-restart1", STORED_TEXTS.cut), reply("tu-2", "segment-tu-2-1", STORED_TEXTS.afterCut)], "completed"),
  turnStarted(9, "tu-3", [message("tu-3", "c-3", "Go on")]),
  ended(10, "tu-3", 9, [message("tu-3", "c-3", "Go on"), { type: "sessionHandoff", id: "session-handoff-tu-3", title: STORED_TEXTS.handoff }, { type: "futureKind", id: "future-1" }], "failed", END_TEXTS.refused),
  stoppedSend(11, "compaction", "running"),
  frame(12, "trebell/submission/failed", {
    submissionId: "sub-9a3",
    threadId: THREAD,
    reason: "cancelled",
    error: { code: "cancelled", message: "The send was stopped." },
    draft: { text: "Now the columns", attachments: [], contextChips: [] },
  }),
  turnStarted(13, "tu-4", [message("tu-4", "c-4", "Do the tests cover it?")]),
  ended(14, "tu-4", 13, [message("tu-4", "c-4", "Do the tests cover it?"), commentary("segment-tu-4-1", "The parser's tests already cover the offsets.")], "completed"),
  sendStep("sub-9a4")(15, "compaction", "running"),
];
