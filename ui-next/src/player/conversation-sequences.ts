import { markdownReply } from "../../../scripts/perf/lib/fake-openai.mjs";
import { stepChanges } from "../../../src/step-changes.mjs";
import type { SubmitDraft } from "../protocol/wire";
import type { FrameSequence, FrameStep } from "./frame-player";
import { answer, completed, frame, modelCall, ms, newestTurns, npmTest, outputDeltas, phase, progress, readSource, reasoningDeltas, segment, started, status, textDeltas, thread, THREAD, TIMELINE_FEATURES, TU_7, turn, turnStarted } from "./sequences";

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

/**
 * The socket ready, the thread shown, and its resume and newest turns (newest first) answered: a thread opened. The server's clock reads
 * the sequence's start as the socket is ready, as the hello's answer gives it, so a clock counts from the sequence's times. features: the
 * hello's, the timeline's by default; a window that sends takes the submit too.
 */
const opened = (turns: readonly unknown[], threadFields: Readonly<Record<string, unknown>> = {}, features: readonly string[] = TIMELINE_FEATURES): FrameStep[] => [
  { at: 0, connection: "ready", features, serverNowMs: ms(0) },
  { at: 1, show: THREAD },
  resumed(2, threadFields),
  newestTurns(3, turns),
];

/** The hello's features of a window that sends: the timeline's and the submit (WIRE-SUBMIT-01). */
const SEND_FEATURES: readonly string[] = Object.freeze([...TIMELINE_FEATURES, "submit"]);

/**
 * The person's send of a message to the thread (WIRE-SUBMIT-01), as the composer makes it with Trebell Native's GPT-5.6 at Supervised,
 * and the server's answer naming its submission.
 */
const sendPressed = (at: number, clientMessageId: string, submissionId: string, draft: { text: string; attachments?: SubmitDraft["attachments"] }, modelLabel?: string): FrameStep[] => [
  {
    at,
    send: {
      clientMessageId,
      target: { threadId: THREAD },
      draft: { text: draft.text, attachments: draft.attachments ?? [], contextChips: [] },
      harness: "native",
      model: "gpt-5.6",
      provider: "openai",
      thinking: "medium",
      speed: null,
      modelOptions: {},
      permissionMode: "supervised",
      workspaceMode: "current",
      collaborationMode: null,
      providerAgent: null,
      goal: null,
      desktopTools: { browser: true, computer: false },
      followUp: null,
    },
    ...(modelLabel ? { modelLabel } : {}),
  },
  answer(at + 10, { method: "trebell/turn/submit", params: { clientMessageId }, result: { submissionId } }),
];

/** The steps of one send (WIRE-SUBMIT-02), to the window that sent it. */
const sendStep =
  (submissionId: string) =>
  (at: number, step: string, state: "running" | "done" | "failed" | "skipped", fields: Readonly<Record<string, unknown>> = {}): FrameStep =>
    frame(at, "trebell/submission/phase", { submissionId, step, state, atMs: ms(at), threadId: THREAD, ...fields });

// A Native turn sent from this window (CONV-MSG-01, CONV-TEXT-01, CONV-NOTICE-01, CONV-LIVE-01): the thread holds tu-7; the person sends
// with a file and a picture attached, and the message and its working line show from the press; the send's checkpoint fails with its
// notice and its context reads 14 files; the turn's message names the file sent with it and the picture; the model writes two commentary
// segments around a read, runs the tests, while which the person steers a message in, and ends with its final reply.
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
const LIVE_ATTACHMENTS: SubmitDraft["attachments"] = [
  { path: LOG_FILE.path, name: "log.txt", mime: "text/plain", size: 40_960 },
  { path: PICTURE.path, name: "screenshot.png", mime: "image/png", size: 182_400 },
];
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
    ...opened([TU_7], {}, SEND_FEATURES),
    ...sendPressed(50, "c-20", "sub-2b07", { text: LIVE_TEXTS.message, attachments: LIVE_ATTACHMENTS }),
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

// The conversation's second part (U1-7): the working line and the fold line, tool steps and their groups, the reasoning line and the live
// tool line. Their turns carry the model's label as the classic sends it, so a line names "GPT-5.6".

/** A Native tool call as the relay stores it (dynamicToolCall), by its namespace and tool. */
const tool = (id: string, namespace: string, name: string, args: Readonly<Record<string, unknown>>, toolStatus: string, fields: Readonly<Record<string, unknown>> = {}) => ({
  type: "dynamicToolCall",
  id,
  namespace,
  tool: name,
  arguments: args,
  status: toolStatus,
  ...(toolStatus === "completed" ? { success: true } : {}),
  ...fields,
});
const reading = (id: string, path: string, toolStatus = "completed") => tool(id, "trebell_repo", "read_source", { path }, toolStatus);
const searching = (id: string, query: string, path: string | null, toolStatus = "completed", fields: Readonly<Record<string, unknown>> = {}) =>
  tool(id, "trebell_repo", "search_code", path === null ? { query } : { query, path }, toolStatus, fields);
const listing = (id: string, args: Readonly<Record<string, unknown>>, toolStatus = "completed") => tool(id, "trebell_workspace", "list", args, toolStatus);
/** Native's run of a command; once completed, its output gives its exit code. */
const running = (id: string, command: string, toolStatus = "inProgress", end: { exitCode: number; stdout: string; durationMs: number } | null = null, fields: Readonly<Record<string, unknown>> = {}) =>
  tool(id, "trebell_terminal", "run", { command, cwd: "H:/work/parser" }, toolStatus, end === null ? fields : { rawOutput: { success: true, ...end }, ...fields });
const writing = (id: string, path: string, toolStatus = "completed", fields: Readonly<Record<string, unknown>> = {}) => tool(id, "trebell_workspace", "write_file", { path, content: "The slug tests.\n" }, toolStatus, fields);
/** A Native write whose approval the person declined, as the relay stores it: failed, with its refusal (agentToolRefusal). */
const declined = (id: string, path: string) => writing(id, path, "failed", { success: false, rawOutput: { success: false, confirmationRequired: true }, refusal: { status: "declined", text: "Not run: it was not approved." } });
/** An exact edit of Native's as the server sends it: with the change it made (src/timeline-items.mjs, which reads files and so stays out of a page). */
const editing = (id: string, path: string, diff: string): Readonly<Record<string, unknown>> => {
  const call = tool(id, "trebell_workspace", "replace_text", { path, old_text: "column", new_text: "col" }, "completed", { rawOutput: { path: `H:/work/parser/${path}`, replacements: 1, diff } });
  return { ...call, changes: stepChanges(call) };
};
const labelled = (id: string, at: number, items: readonly unknown[], fields: Readonly<Record<string, unknown>> = {}) => turn(id, at, items, { modelLabel: "GPT-5.6", ...fields });
const labelledStart = (at: number, id: string, items: readonly unknown[], fields: Readonly<Record<string, unknown>> = {}): FrameStep => frame(at, "turn/started", { threadId: THREAD, turn: labelled(id, at, items, fields) });
/** A turn's end as its turn/completed gives it, with its stored items and the model's label. */
const labelledEnd = (at: number, id: string, startedAt: number, items: readonly unknown[], turnStatus: "completed" | "failed" | "cancelled", fields: Readonly<Record<string, unknown>> = {}): FrameStep =>
  frame(at, "turn/completed", { threadId: THREAD, turn: labelled(id, startedAt, items, { status: turnStatus, completedAt: SECONDS(at), durationMs: at - startedAt, ...fields }) });
const storedLabelled = (id: string, at: number, items: readonly unknown[], fields: Readonly<Record<string, unknown>> = {}) => ({ ...storedTurn(id, at, items, { modelLabel: "GPT-5.6", ...fields }) });

// A Native turn of tools (CONV-STEP-01, CONV-STEP-03, CONV-LIVE-01, CONV-LIVE-02, CONV-LIVE-03): a call that answers after 2 s with
// commentary, a search, a read and a listing given only a depth; a second call with commentary and npm test, which prints a line every
// 500 ms for 2 s, then a write and a lint that exits 1; a third call's final reply.
export const TOOL_TEXTS = {
  message: "Fix the slugs in the parser",
  first: "I'll look for the slug code first.",
  second: "Now the tests.",
  reply: "The slugs now keep their case, and the tests cover it.",
  output: ["ok 1 slugs\n", "ok 2 offsets\n", "ok 3 columns\n", "ok 4 tabs\n"],
} as const;
const TOOL_MESSAGE = message("tu-1", "c-41", TOOL_TEXTS.message);
const SEARCH_HITS = "src/parser.mjs\n  12: export function slugify(text) {\n  40:   return slugify(name);";
const toolStep = {
  search: (s: string) => searching("call_s1", "slugify", "src", s, s === "completed" ? { rawOutput: SEARCH_HITS } : {}),
  read: (s: string) => reading("call_r1", "src/parser.mjs", s),
  list: (s: string) => listing("call_l1", { depth: 2 }, s),
  test: (s: string) => running("call_t1", "npm test", s, s === "completed" ? { exitCode: 0, stdout: TOOL_TEXTS.output.join(""), durationMs: 2030 } : null),
  write: (s: string) => writing("call_w1", "w3.txt", s),
  lint: (s: string) => running("call_t2", "npm run lint", s, s === "completed" ? { exitCode: 1, stdout: "src/parser.mjs: 2 problems", durationMs: 640 } : null),
};
const TOOL_ITEMS: readonly unknown[] = [
  TOOL_MESSAGE,
  commentary("segment-tu-1-1", TOOL_TEXTS.first),
  toolStep.search("completed"),
  toolStep.read("completed"),
  toolStep.list("completed"),
  commentary("segment-tu-1-2", TOOL_TEXTS.second),
  toolStep.test("completed"),
  toolStep.write("completed"),
  toolStep.lint("completed"),
  reply("tu-1", "segment-tu-1-3", TOOL_TEXTS.reply),
];
const TOOL_TURN: ConversationSequence = {
  live: [
    ...opened([]),
    labelledStart(100, "tu-1", [TOOL_MESSAGE]),
    status(102, "active"),
    modelCall(110, "tu-1", 1),
    started(2110, "tu-1", segment("segment-tu-1-1")),
    ...textDeltas(2120, "tu-1", "segment-tu-1-1", ["I'll look for", " the slug code first."]),
    completed(2200, "tu-1", commentary("segment-tu-1-1", TOOL_TEXTS.first)),
    phase(2210, "tu-1", { kind: "working" }),
    started(2220, "tu-1", toolStep.search("inProgress")),
    completed(2300, "tu-1", toolStep.search("completed")),
    started(2310, "tu-1", toolStep.read("inProgress")),
    completed(2400, "tu-1", toolStep.read("completed")),
    started(2410, "tu-1", toolStep.list("inProgress")),
    completed(2450, "tu-1", toolStep.list("completed")),
    modelCall(2460, "tu-1", 2),
    started(3000, "tu-1", segment("segment-tu-1-2")),
    ...textDeltas(3010, "tu-1", "segment-tu-1-2", [TOOL_TEXTS.second]),
    completed(3050, "tu-1", commentary("segment-tu-1-2", TOOL_TEXTS.second)),
    phase(3060, "tu-1", { kind: "working" }),
    started(3070, "tu-1", toolStep.test("inProgress")),
    ...outputDeltas(3570, "tu-1", "call_t1", TOOL_TEXTS.output, { everyMs: 500 }),
    completed(5100, "tu-1", toolStep.test("completed")),
    started(5110, "tu-1", toolStep.write("inProgress")),
    completed(5200, "tu-1", toolStep.write("completed")),
    started(5210, "tu-1", toolStep.lint("inProgress")),
    completed(5300, "tu-1", toolStep.lint("completed")),
    modelCall(5310, "tu-1", 3),
    started(5800, "tu-1", segment("segment-tu-1-3")),
    ...textDeltas(5810, "tu-1", "segment-tu-1-3", ["The slugs now keep their case,", " and the tests cover it."]),
    completed(5900, "tu-1", reply("tu-1", "segment-tu-1-3", TOOL_TEXTS.reply)),
    labelledEnd(6000, "tu-1", 100, TOOL_ITEMS, "completed"),
    status(6010, "idle"),
  ],
  reopen: opened([storedLabelled("tu-1", 100, TOOL_ITEMS, { durationMs: 5900 })]),
};

// Three reads Native runs side by side (CONV-LIVE-02 d), the last to start reading src/parser.mjs, and a write that waits on its approval,
// is allowed and goes through, then a second write the person declines (CONV-STEP-01 b, CONV-STEP-03 b, CONV-LIVE-01 e, CONV-LIVE-02 e).
const PARALLEL_MESSAGE = message("tu-1", "c-51", "Read the parser's parts, then write the tests");
const APPROVAL_31 = { id: "agent-31", method: "item/tool/requestApproval", params: { threadId: THREAD, reason: "Write w3.txt", toolCall: { toolCallId: "call_w3", title: "Write w3.txt" } } } as const;
const APPROVAL_32 = { id: "agent-32", method: "item/tool/requestApproval", params: { threadId: THREAD, reason: "Write w4.txt", toolCall: { toolCallId: "call_w4", title: "Write w4.txt" } } } as const;
const PARALLEL_ITEMS: readonly unknown[] = [
  PARALLEL_MESSAGE,
  reading("call_p1", "src/lexer.mjs"),
  reading("call_p2", "src/tokens.mjs"),
  reading("call_p3", "src/parser.mjs"),
  writing("call_w3", "w3.txt"),
  declined("call_w4", "w4.txt"),
  reply("tu-1", "segment-tu-1-1", "The tests are written to w3.txt; w4.txt was not written."),
];
const PARALLEL: ConversationSequence = {
  live: [
    ...opened([]),
    labelledStart(100, "tu-1", [PARALLEL_MESSAGE]),
    modelCall(110, "tu-1", 1),
    phase(500, "tu-1", { kind: "working" }),
    started(510, "tu-1", reading("call_p1", "src/lexer.mjs", "inProgress")),
    started(511, "tu-1", reading("call_p2", "src/tokens.mjs", "inProgress")),
    started(512, "tu-1", reading("call_p3", "src/parser.mjs", "inProgress")),
    completed(600, "tu-1", reading("call_p1", "src/lexer.mjs")),
    completed(700, "tu-1", reading("call_p2", "src/tokens.mjs")),
    completed(800, "tu-1", reading("call_p3", "src/parser.mjs")),
    modelCall(810, "tu-1", 2),
    phase(1000, "tu-1", { kind: "working" }),
    started(1010, "tu-1", writing("call_w3", "w3.txt", "inProgress")),
    progress(1020, "tu-1", writing("call_w3", "w3.txt", "inProgress", { awaitingApproval: true })),
    { at: 1030, frame: APPROVAL_31 },
    frame(3000, "serverRequest/resolved", { requestId: "agent-31", threadId: THREAD }),
    progress(3005, "tu-1", writing("call_w3", "w3.txt", "inProgress", { awaitingApproval: false })),
    completed(3100, "tu-1", writing("call_w3", "w3.txt")),
    started(3110, "tu-1", writing("call_w4", "w4.txt", "inProgress")),
    progress(3120, "tu-1", writing("call_w4", "w4.txt", "inProgress", { awaitingApproval: true })),
    { at: 3130, frame: APPROVAL_32 },
    frame(4000, "serverRequest/resolved", { requestId: "agent-32", threadId: THREAD }),
    completed(4010, "tu-1", declined("call_w4", "w4.txt")),
    modelCall(4020, "tu-1", 3),
    started(4500, "tu-1", segment("segment-tu-1-1")),
    ...textDeltas(4510, "tu-1", "segment-tu-1-1", ["The tests are written to w3.txt; w4.txt was not written."]),
    completed(4600, "tu-1", reply("tu-1", "segment-tu-1-1", "The tests are written to w3.txt; w4.txt was not written.")),
    labelledEnd(5000, "tu-1", 100, PARALLEL_ITEMS, "completed"),
  ],
  reopen: opened([storedLabelled("tu-1", 100, PARALLEL_ITEMS, { durationMs: 4900 })]),
};

// A Native turn on Anthropic, which thinks before it writes (CONV-REASON-01 a, b and d): its thought streams line by line, then completes;
// a second thought with no words has no row; then the final reply.
export const REASONING_TEXTS = { thought: "First, the offsets.\nThen the **tests**.", reply: "The offsets count from the start of the line, and the tests cover it." } as const;
const REASONING_MESSAGE = message("tu-1", "c-61", "Check the offsets");
const CLAUDE = { model: "claude-opus-4-8", modelLabel: "Claude Opus 4.8" } as const;
const thought = (id: string, text: string) => ({ type: "reasoning", id, summary: [], content: text ? [text] : [] });
const REASONING_ITEMS: readonly unknown[] = [REASONING_MESSAGE, thought("reasoning-tu-1-a", REASONING_TEXTS.thought), thought("reasoning-tu-1-b", ""), reply("tu-1", "segment-tu-1-1", REASONING_TEXTS.reply)];
const REASONING: ConversationSequence = {
  live: [
    ...opened([]),
    frame(100, "turn/started", { threadId: THREAD, turn: turn("tu-1", 100, [REASONING_MESSAGE], CLAUDE) }),
    phase(110, "tu-1", { kind: "model-call", model: CLAUDE.model, provider: "anthropic", call: 1 }),
    started(500, "tu-1", thought("reasoning-tu-1-a", "")),
    ...reasoningDeltas(510, "tu-1", "reasoning-tu-1-a", ["First, the offsets.", "\nThen the **tests**."], { everyMs: 1000 }),
    completed(2000, "tu-1", thought("reasoning-tu-1-a", REASONING_TEXTS.thought)),
    started(2010, "tu-1", thought("reasoning-tu-1-b", "")),
    completed(2020, "tu-1", thought("reasoning-tu-1-b", "")),
    started(2100, "tu-1", segment("segment-tu-1-1")),
    ...textDeltas(2110, "tu-1", "segment-tu-1-1", [REASONING_TEXTS.reply]),
    completed(2200, "tu-1", reply("tu-1", "segment-tu-1-1", REASONING_TEXTS.reply)),
    frame(2500, "turn/completed", { threadId: THREAD, turn: turn("tu-1", 100, REASONING_ITEMS, { ...CLAUDE, status: "completed", completedAt: SECONDS(2500), durationMs: 2400 }) }),
  ],
  reopen: opened([storedTurn("tu-1", 100, REASONING_ITEMS, { ...CLAUDE, durationMs: 2400 })]),
};

// Stored turns that fold (CONV-FOLD-01, CONV-FOLD-02, CONV-GROUP-01, CONV-STEP-02): a turn of 184,310 ms and 9 steps, one of them a failed
// command and one a declined write; a turn with its context, commentary, three steps, a thought and its reply; a turn of two reads, a
// search and a command in a row; one of four steps whose third, a command, failed; a failed turn of two steps and no reply; an imported
// turn of two steps and no measured time; and a turn whose steps, each between two texts, open to a long diff, a search's hits and a
// failed command's facts.
export const FOLD_TEXTS = {
  reply1: "The parser is clean and its tests pass.",
  reply2: "The context covers the parser.",
  reply3: "The steps are grouped.",
  reply4: "The lint fails on one file.",
  failed5: "OpenAI cannot be reached right now (HTTP 503): Service Unavailable. Try again in a few minutes.",
  hits: "src/parser.mjs\n  12: export function slugify(text) {\nsrc/lexer.mjs\n  3: import { slugify } from \"./parser.mjs\";",
  output: "> parser@1.0.0 test\n> node --test\nnot ok 3 columns\n# fail 1",
} as const;
const smallDiff = "@@ -2,3 +2,3 @@ export function columnOf(line) {\n   const at = line.indexOf(mark);\n-  return column;\n+  return col;\n }";
const longDiff = ["@@ -1,2000 +1,2000 @@", ...Array.from({ length: 1999 }, (_, index) => `+  const offset${String(index)} = columnOf(line, ${String(index)});`)].join("\n");
const failedTest = { type: "commandExecution", id: "call_x7", command: "npm test", cwd: "H:/work/parser", status: "completed", aggregatedOutput: FOLD_TEXTS.output, exitCode: 1, durationMs: 4200 };
const FOLD_TURNS: readonly unknown[] = [
  storedLabelled("tu-7", 7000, [
    message("tu-7", "c-77", "Show me what changed"),
    commentary("segment-tu-7-1", "First the long edit."),
    editing("call_e7", "src/offsets.mjs", longDiff),
    commentary("segment-tu-7-2", "Then where slugify is used."),
    searching("call_s7", "slugify", null, "completed", { rawOutput: FOLD_TEXTS.hits }),
    commentary("segment-tu-7-3", "Then the small edit."),
    editing("call_e8", "src/parser.mjs", smallDiff),
    commentary("segment-tu-7-4", "And the tests."),
    failedTest,
    reply("tu-7", "segment-tu-7-5", "The tests fail on the columns."),
  ]),
  storedTurn("import-f1", 6000, [message("import-f1", null, "Read both files"), reading("call_i1", "a.md"), reading("call_i2", "b.md"), agentMessage("assistant-import-f1", "Both are read.")], {
    durationMs: 0,
    model: null,
    permissionProfile: null,
  }),
  // Its reads have the ids of tu-1's first two, call_r1 and call_r2: an item's id is unique only inside its turn (CONV-ROWS-01 c).
  storedLabelled("tu-5", 5000, [message("tu-5", "c-75", "Read the docs"), reading("call_r1", "docs/a.md"), reading("call_r2", "docs/b.md")], {
    status: "failed",
    durationMs: 3000,
    error: { message: FOLD_TEXTS.failed5 },
  }),
  storedLabelled("tu-4", 4000, [
    message("tu-4", "c-74", "Lint the parser"),
    reading("call_a4", "src/parser.mjs"),
    searching("call_b4", "TODO", "src"),
    running("call_c4", "npm run lint", "completed", { exitCode: 1, stdout: "src/parser.mjs: 2 problems", durationMs: 900 }),
    reading("call_d4", "src/lexer.mjs"),
    reply("tu-4", "segment-tu-4-1", FOLD_TEXTS.reply4),
  ]),
  storedLabelled("tu-3", 3000, [
    message("tu-3", "c-73", "Group the steps"),
    reading("call_a3", "src/parser.mjs"),
    reading("call_b3", "src/lexer.mjs"),
    searching("call_c3", "slugify", "src"),
    running("call_d3", "npm test", "completed", { exitCode: 0, stdout: "ok 4 tests", durationMs: 1200 }),
    reply("tu-3", "segment-tu-3-1", FOLD_TEXTS.reply3),
  ]),
  storedLabelled("tu-2", 2000, [
    message("tu-2", "c-72", "What does the context hold?"),
    { type: "context", id: "context-pk-2", status: "completed", title: "Trebell context", files: 6, tokens: 1800 },
    commentary("segment-tu-2-1", "I'll read the parser."),
    reading("call_a2", "src/parser.mjs"),
    reading("call_b2", "src/lexer.mjs"),
    searching("call_c2", "column", "src"),
    thought("reasoning-tu-2", "The context names the parser."),
    reply("tu-2", "segment-tu-2-2", FOLD_TEXTS.reply2),
  ]),
  storedLabelled(
    "tu-1",
    0,
    [
      message("tu-1", "c-71", "Clean up the parser"),
      commentary("segment-tu-1-1", "I'll look around first."),
      reading("call_r1", "src/parser.mjs"),
      reading("call_r2", "src/lexer.mjs"),
      searching("call_s1", "TODO", "src"),
      running("call_t1", "npm test", "completed", { exitCode: 1, stdout: "not ok 3 columns", durationMs: 4200 }),
      commentary("segment-tu-1-2", "The tests fail on the columns; fixing them."),
      editing("call_e1", "src/parser.mjs", smallDiff),
      declined("call_w1", "w3.txt"),
      running("call_t2", "npm test", "completed", { exitCode: 0, stdout: "ok 4 tests", durationMs: 1300 }),
      reading("call_r3", "src/parser.mjs"),
      listing("call_l1", { path: "src" }),
      reply("tu-1", "segment-tu-1-3", FOLD_TEXTS.reply1),
    ],
    { durationMs: 184_310 },
  ),
];
const FOLDS: ConversationSequence = { live: opened(FOLD_TURNS), reopen: opened(FOLD_TURNS) };

// A turn whose command is still running as the server ends it (CONV-STEP-03 d), then a turn stopped after 52 s with four steps, its
// command cut off (CONV-STEP-03 c, CONV-FOLD-01 b); the person then sends the thread's next message, and the stopped turn's command ends
// after that message's turn started (CONV-ROWS-01 f).
const STOP_MESSAGES = { first: message("tu-1", "c-81", "Tidy the tests"), second: message("tu-2", "c-82", "Now the docs"), third: message("tu-3", "c-83", "Go on") };
const STOPPED_ITEMS: readonly unknown[] = [
  STOP_MESSAGES.second,
  reading("call_d1", "docs/a.md"),
  reading("call_d2", "docs/b.md"),
  searching("call_d3", "slugify", "docs"),
  running("call_d4", "npm run docs", "stopped"),
];
const sendNext = sendStep("sub-5e1");
const STOPPED: ConversationSequence = {
  live: [
    ...opened([]),
    labelledStart(100, "tu-1", [STOP_MESSAGES.first]),
    modelCall(110, "tu-1", 1),
    phase(300, "tu-1", { kind: "working" }),
    started(310, "tu-1", running("call_t1", "npm test")),
    labelledEnd(1300, "tu-1", 100, [STOP_MESSAGES.first, running("call_t1", "npm test")], "completed"),
    labelledStart(2000, "tu-2", [STOP_MESSAGES.second]),
    modelCall(2010, "tu-2", 1),
    phase(2100, "tu-2", { kind: "working" }),
    started(2110, "tu-2", reading("call_d1", "docs/a.md", "inProgress")),
    completed(2150, "tu-2", reading("call_d1", "docs/a.md")),
    started(2160, "tu-2", reading("call_d2", "docs/b.md", "inProgress")),
    completed(2200, "tu-2", reading("call_d2", "docs/b.md")),
    started(2210, "tu-2", searching("call_d3", "slugify", "docs", "inProgress")),
    completed(2250, "tu-2", searching("call_d3", "slugify", "docs")),
    started(2260, "tu-2", running("call_d4", "npm run docs")),
    phase(2300, "tu-2", { kind: "stopping" }),
    labelledEnd(54_000, "tu-2", 2000, STOPPED_ITEMS, "cancelled"),
    sendNext(60_000, "turn", "running"),
    labelledStart(60_100, "tu-3", [STOP_MESSAGES.third]),
    sendNext(60_105, "turn", "done", { turnId: "tu-3" }),
    completed(60_200, "tu-2", running("call_d4", "npm run docs", "stopped")),
    modelCall(60_210, "tu-3", 1),
  ],
  reopen: opened([
    storedLabelled("tu-2", 2000, STOPPED_ITEMS, { status: "cancelled", durationMs: 52_000 }),
    storedLabelled("tu-1", 100, [STOP_MESSAGES.first, running("call_t1", "npm test")], { durationMs: 1200 }),
  ]),
};

// A Stop the turn does not answer (CONV-LIVE-01, CONV-LIVE-02): after the Stop the working line reads Stopping with a clock from the Stop,
// and the live tool line names what it named before; 15 s later the live tool line says the Stop went unanswered, with Force stop.
const STOPPING_MESSAGE = message("tu-1", "c-91", "Run the long tests");
const STOPPING: ConversationSequence = {
  live: [
    ...opened([]),
    labelledStart(100, "tu-1", [STOPPING_MESSAGE]),
    modelCall(110, "tu-1", 1),
    phase(300, "tu-1", { kind: "working" }),
    started(310, "tu-1", running("call_l9", "npm run test:long")),
    phase(1310, "tu-1", { kind: "stopping" }),
    phase(16_310, "tu-1", { kind: "stop-unanswered" }),
    labelledEnd(17_000, "tu-1", 100, [STOPPING_MESSAGE, running("call_l9", "npm run test:long", "stopped")], "cancelled"),
  ],
  reopen: opened([storedLabelled("tu-1", 100, [STOPPING_MESSAGE, running("call_l9", "npm run test:long", "stopped")], { status: "cancelled", durationMs: 16_900 })]),
};

// A thread opened while its turn runs a command (CONV-STEP-01 e, CONV-LIVE-02 f): the resume gives the command running with its output so
// far and the working phase, but no start the window was given; the command then ends.
const RESUMED_MESSAGE = message("tu-1", "c-95", "Run the tests");
const resumedTest = (testStatus: string, fields: Readonly<Record<string, unknown>> = {}) => ({ ...running("call_r9", "npm test", testStatus), ...fields });
const RESUMED_LIVE = { ...labelled("tu-1", -4000, [RESUMED_MESSAGE, commentary("segment-tu-1-1", "Running the tests."), resumedTest("inProgress", { aggregatedOutput: "ok 1 slugs\n" })]), phase: { kind: "working", startedAtMs: ms(-1000) } };
const RESUMED_ITEMS: readonly unknown[] = [RESUMED_MESSAGE, commentary("segment-tu-1-1", "Running the tests."), resumedTest("completed", { rawOutput: { success: true, exitCode: 0, stdout: "ok 1 slugs\nok 2 offsets\n", durationMs: 4500 } })];
const RESUMED_RUNNING: ConversationSequence = {
  live: [
    { at: 0, connection: "ready", features: TIMELINE_FEATURES, serverNowMs: ms(0) },
    { at: 1, show: THREAD },
    answer(2, { method: "thread/resume", params: { threadId: THREAD }, result: { thread: thread("active"), turnsBackwardsCursor: null, itemsBackwardsCursor: null, liveTurn: RESUMED_LIVE } }),
    newestTurns(3, [{ ...RESUMED_LIVE, itemsView: "full" }]),
    frame(100, "item/commandExecution/outputDelta", { threadId: THREAD, turnId: "tu-1", itemId: "call_r9", offset: "ok 1 slugs\n".length, delta: "ok 2 offsets\n" }),
    completed(500, "tu-1", RESUMED_ITEMS[2]),
    modelCall(510, "tu-1", 2),
    labelledEnd(1000, "tu-1", -4000, RESUMED_ITEMS, "completed"),
  ],
  reopen: opened([storedLabelled("tu-1", -4000, RESUMED_ITEMS, { durationMs: 5000 })]),
};

// The working line's clock from the server's start time (CONV-LIVE-01 c, WIRE-HELLO-01 e): the hello gives the server's clock 10 s into the
// sequence, and the turn started 3 s before that; then the next turn, sent after a switch of model and access level (CONV-LIVE-01 d).
const CLOCK_MESSAGES = { first: message("tu-1", "c-97", "Fix the offsets"), second: message("tu-2", "c-98", "Now the columns") };
const CLOCK: ConversationSequence = {
  live: [
    { at: 0, connection: "ready", features: TIMELINE_FEATURES, serverNowMs: ms(10_000) },
    { at: 1, show: THREAD },
    resumed(2),
    newestTurns(3, []),
    frame(10, "turn/started", { threadId: THREAD, turn: labelled("tu-1", 7000, [CLOCK_MESSAGES.first]) }),
    phase(20, "tu-1", { kind: "model-call", model: "gpt-5.6", provider: "openai", call: 1 }),
    labelledEnd(30, "tu-1", 7000, [CLOCK_MESSAGES.first, reply("tu-1", "segment-tu-1-1", "Done.")], "completed", { completedAt: SECONDS(10_030), durationMs: 3030 }),
    frame(40, "turn/started", { threadId: THREAD, turn: turn("tu-2", 9000, [CLOCK_MESSAGES.second], { model: "gpt-5.6-mini", modelLabel: "GPT-5.6 mini", permissionProfile: "edits" }) }),
    phase(50, "tu-2", { kind: "model-call", model: "gpt-5.6-mini", provider: "openai", call: 1 }),
  ],
  reopen: opened([]),
};

// Waits to send a call again (CONV-RETRY-01): OpenAI limits requests and asks for 4 s, then the call is sent again; the network then
// fails, and the call gets through once it is back, and the turn goes on to its reply. The next turn calls xAI, whose server errs once,
// and the last calls a provider Trebell has no name for (one a newer server could name), which is busy once. Each wait names the
// provider of its turn's last call by Trebell's name for it, or "Your model provider" when Trebell has none.
const WAIT_MESSAGE = message("tu-1", "c-99", "Fix the offsets");
const WAIT_ITEMS: readonly unknown[] = [WAIT_MESSAGE, reply("tu-1", "segment-tu-1-1", "The offsets now count from the start of the line.")];
const GROK = { model: "grok-4.7", modelLabel: "Grok 4.7" } as const;
const XAI_WAIT_MESSAGE = message("tu-2", "c-100", "Count a tab as one column");
const XAI_WAIT_ITEMS: readonly unknown[] = [XAI_WAIT_MESSAGE, reply("tu-2", "segment-tu-2-1", "A tab now counts as one column.")];
const UNNAMED_PROVIDER = "lab-gateway";
const UNNAMED_WAIT_MESSAGE = message("tu-3", "c-101", "Check a column past the end of the line");
const UNNAMED_WAIT_ITEMS: readonly unknown[] = [UNNAMED_WAIT_MESSAGE, reply("tu-3", "segment-tu-3-1", "A column past the end of the line now reads as its end.")];
const unnamedCall = (at: number) => phase(at, "tu-3", { kind: "model-call", model: "gpt-5.6", provider: UNNAMED_PROVIDER, call: 1 });
const WAITS: ConversationSequence = {
  live: [
    ...opened([]),
    labelledStart(100, "tu-1", [WAIT_MESSAGE]),
    modelCall(110, "tu-1", 1),
    phase(300, "tu-1", { kind: "retry-wait", reason: "rate-limit", attempt: 1, maxAttempts: 4, retryAtMs: ms(4300) }),
    modelCall(4300, "tu-1", 1),
    phase(4400, "tu-1", { kind: "retry-wait", reason: "network", attempt: 2, maxAttempts: 4, retryAtMs: ms(6400) }),
    modelCall(6400, "tu-1", 1),
    started(6900, "tu-1", segment("segment-tu-1-1")),
    ...textDeltas(6910, "tu-1", "segment-tu-1-1", ["The offsets now count from the start of the line."]),
    completed(7000, "tu-1", WAIT_ITEMS[1]),
    labelledEnd(7100, "tu-1", 100, WAIT_ITEMS, "completed"),
    frame(7200, "turn/started", { threadId: THREAD, turn: turn("tu-2", 7200, [XAI_WAIT_MESSAGE], GROK) }),
    phase(7210, "tu-2", { kind: "model-call", model: GROK.model, provider: "xai", call: 1 }),
    phase(7400, "tu-2", { kind: "retry-wait", reason: "server", attempt: 1, maxAttempts: 4, retryAtMs: ms(11_400) }),
    phase(11_400, "tu-2", { kind: "model-call", model: GROK.model, provider: "xai", call: 1 }),
    started(11_900, "tu-2", segment("segment-tu-2-1")),
    ...textDeltas(11_910, "tu-2", "segment-tu-2-1", ["A tab now counts as one column."]),
    completed(12_000, "tu-2", XAI_WAIT_ITEMS[1]),
    frame(12_100, "turn/completed", { threadId: THREAD, turn: turn("tu-2", 7200, XAI_WAIT_ITEMS, { ...GROK, status: "completed", completedAt: SECONDS(12_100), durationMs: 4900 }) }),
    labelledStart(12_200, "tu-3", [UNNAMED_WAIT_MESSAGE]),
    unnamedCall(12_210),
    phase(12_400, "tu-3", { kind: "retry-wait", reason: "provider", attempt: 1, maxAttempts: 4, retryAtMs: ms(16_400) }),
    unnamedCall(16_400),
    started(16_900, "tu-3", segment("segment-tu-3-1")),
    ...textDeltas(16_910, "tu-3", "segment-tu-3-1", ["A column past the end of the line now reads as its end."]),
    completed(17_000, "tu-3", UNNAMED_WAIT_ITEMS[1]),
    labelledEnd(17_100, "tu-3", 12_200, UNNAMED_WAIT_ITEMS, "completed"),
  ],
  reopen: opened([
    storedLabelled("tu-3", 12_200, UNNAMED_WAIT_ITEMS, { completedAt: SECONDS(17_100), durationMs: 4900 }),
    storedTurn("tu-2", 7200, XAI_WAIT_ITEMS, { ...GROK, completedAt: SECONDS(12_100), durationMs: 4900 }),
    storedLabelled("tu-1", 100, WAIT_ITEMS, { durationMs: 7000 }),
  ]),
};

// A command step that breaks while it draws (CONV-ROWS-01 e): a stored turn's failed command, which stays in view in its folded turn.
const BROKEN_STEP_TURNS = [
  storedLabelled("tu-41", 1000, [
    message("tu-41", "c-141", "Run the tests"),
    failedTest,
    reply("tu-41", "segment-tu-41-1", "The tests fail on the columns."),
  ]),
];
const BROKEN_STEP: ConversationSequence = { live: opened(BROKEN_STEP_TURNS), reopen: opened(BROKEN_STEP_TURNS), breaks: ["call_x7"] };

// The model's text as Markdown (U1-8): a Native turn whose reply streams into segment-tu-8-1 after its model call starts, then completes
// as the turn's answer and the turn ends. Each is also the thread opened again, its turn stored.

/** A turn whose reply streams in pieces everyMs apart once its segment starts, completes 1.5 s after its last piece, and then ends. */
function markdownTurn(said: string, pieces: readonly string[], everyMs: number, threadFields: Readonly<Record<string, unknown>> = {}): ConversationSequence {
  const items = (text: string) => [message("tu-8", "c-20", said), reply("tu-8", "segment-tu-8-1", text)];
  const text = pieces.join("");
  const last = 1010 + (pieces.length - 1) * everyMs;
  return {
    live: [
      ...opened([], threadFields),
      turnStarted(100, "tu-8", items("").slice(0, 1)),
      modelCall(110, "tu-8", 1),
      started(1000, "tu-8", segment("segment-tu-8-1")),
      ...textDeltas(1010, "tu-8", "segment-tu-8-1", pieces, { everyMs }),
      completed(last + 1500, "tu-8", reply("tu-8", "segment-tu-8-1", text)),
      ended(last + 1600, "tu-8", 100, items(text), "completed"),
    ],
    reopen: opened([storedTurn("tu-8", 100, items(text))], threadFields),
  };
}

// A reply that shows each kind of block as it streams (CONV-TEXT-02, CONV-STREAM-01): a paragraph, a second one, a fenced block whose
// first two lines come before its closing fence, and after it 20 more pieces, a third paragraph and a last one.
export const MARKDOWN_PIECES: readonly string[] = [
  "The offsets were counted from the start of the file, so every error pointed at the wrong column.\n\n",
  "Here is the fix:\n\n",
  "```js\nconst offset = index - line.start;\n",
  "const column = offset + 1;\n",
  "```\n\n",
  ...["The tests ", "now cover ", "a tab, ", "a line ", "of only ", "spaces, ", "a file ", "that starts ", "with a byte ", "order mark ", "and the last ", "line of a file ", "with no newline ", "at its end.", "\n\n", "Each error ", "names its line ", "and its column ", "as the editor ", "shows them."],
];
export const MARKDOWN_CODE = "const offset = index - line.start;\nconst column = offset + 1;";
const MARKDOWN_REPLY = markdownTurn("Fix the offsets and show me the code", MARKDOWN_PIECES, 200);

// PERF-P2's stream: 20 KB of the perf corpus (scripts/perf/lib/fake-openai.mjs), the reply the classic's B16 streams, cut at its last
// whole block and ended by a short paragraph, so no code block closes only as the reply ends. A reply streamed at 24 characters a delta
// and 32 deltas a second reaches the window as the server sends it: its first piece at once, then 48 characters every 62.5 ms.
const PERF_CORPUS = markdownReply(20_000, { seed: 3 });
export const PERF_REPLY = `${PERF_CORPUS.slice(0, PERF_CORPUS.lastIndexOf("\n\n"))}\n\nThat is the whole reply.`;
const PERF_PIECES = [PERF_REPLY.slice(0, 24), ...Array.from({ length: Math.ceil((PERF_REPLY.length - 24) / 48) }, (_, index) => PERF_REPLY.slice(24 + index * 48, 72 + index * 48))];
const MARKDOWN_STREAM = markdownTurn("Explain how the relay streams a long reply", PERF_PIECES, 62.5);

// PERF-P7's first reply after a load: a heading, bold text, a list and a code block, the classic's B11 reply.
export const FIRST_REPLY_PIECES: readonly string[] = [
  "## The relay\n\nIt keeps each turn **in order** and writes `item/completed` once, after the call returns, so a reader sees the same history after a reload as while the turn runs.\n\n",
  "- one\n- two\n\n",
  "```js\nconst value = 1;\n```\n",
];
const MARKDOWN_FIRST = markdownTurn("Say how the relay orders turns", FIRST_REPLY_PIECES, 300);

// A missing piece of a Markdown reply read again (CONV-SYNC-01 a): the window holds the reply's first 10 characters, a heading, when a
// piece comes at 14, so it reads the item; the piece at 23 waits for the answer, which holds the first 23 characters, and then goes on
// from it. Each character shows once, and the reply reads as Markdown throughout.
export const RESYNC_TEXTS = { held: "## Offsets", read: "## Offsets\n\nThe offsets", whole: "## Offsets\n\nThe offsets now count from the start of the line." } as const;
const RESYNC_ITEMS = (text: string) => [message("tu-8", "c-20", "Fix the offsets"), reply("tu-8", "segment-tu-8-1", text)];
const MARKDOWN_RESYNC: ConversationSequence = {
  live: [
    ...opened([]),
    turnStarted(100, "tu-8", RESYNC_ITEMS("").slice(0, 1)),
    modelCall(110, "tu-8", 1),
    started(1000, "tu-8", segment("segment-tu-8-1")),
    frame(1010, "item/agentMessage/delta", { threadId: THREAD, turnId: "tu-8", itemId: "segment-tu-8-1", offset: 0, delta: RESYNC_TEXTS.held }),
    frame(1100, "item/agentMessage/delta", { threadId: THREAD, turnId: "tu-8", itemId: "segment-tu-8-1", offset: 14, delta: "e offsets" }),
    frame(1200, "item/agentMessage/delta", { threadId: THREAD, turnId: "tu-8", itemId: "segment-tu-8-1", offset: 23, delta: " now count from the start of the line." }),
    answer(1300, { method: "trebell/item/read", params: { itemId: "segment-tu-8-1" }, result: { item: segment("segment-tu-8-1", { text: RESYNC_TEXTS.read }), open: true, turnStatus: "inProgress" } }),
    completed(1400, "tu-8", reply("tu-8", "segment-tu-8-1", RESYNC_TEXTS.whole)),
    ended(1500, "tu-8", 100, RESYNC_ITEMS(RESYNC_TEXTS.whole), "completed"),
  ],
  reopen: opened([storedTurn("tu-8", 100, RESYNC_ITEMS(RESYNC_TEXTS.whole))]),
};

// The kinds of Markdown a reply shows as such (CONV-TEXT-01 a): a heading, bold text, a list, a numbered list with code in its line, a
// table, a link to a web page, a link to a file's path, which reads as text in this thread, as it has no folder, and a code block, a block
// a piece.
export const KINDS_PIECES: readonly string[] = [
  "## Where the offsets come from\n\n",
  "The parser counts **each column** from the start of its line.\n\n",
  "- It finds the line.\n- It counts the column.\n\n",
  "1. Read `line.start`.\n2. Take it from the offset.\n\n",
  "| Field | Counted from |\n| --- | --- |\n| line | 1 |\n| column | 1 |\n\n",
  "See [the guide](https://example.com) and [the parser](src/parser.mjs).\n\n",
  "```js\nconst column = offset + 1;\n```\n",
];
const MARKDOWN_KINDS = markdownTurn("Show where the offsets come from", KINDS_PIECES, 200, { cwd: null });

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
  toolTurn: TOOL_TURN,
  parallel: PARALLEL,
  reasoning: REASONING,
  folds: FOLDS,
  stopped: STOPPED,
  stopping: STOPPING,
  resumedRunning: RESUMED_RUNNING,
  clock: CLOCK,
  waits: WAITS,
  brokenStep: BROKEN_STEP,
  markdownReply: MARKDOWN_REPLY,
  markdownStream: MARKDOWN_STREAM,
  markdownFirst: MARKDOWN_FIRST,
  markdownResync: MARKDOWN_RESYNC,
  markdownKinds: MARKDOWN_KINDS,
} as const satisfies Record<string, ConversationSequence>;
export type ConversationSequenceName = keyof typeof CONVERSATION_SEQUENCES;

// One of every row the conversation draws, for the gallery's page of rows, which draws them without the virtual list (and so on the
// server too, where the strings check draws it): its frames apply as they come, and its one request, a send's, is answered after it. The
// thread's turns: a sent message with its files and the send's warning, its context and a commentary, a steered message, the final reply;
// a reply a restart cut off; a handoff; an item of a kind the window does not know; a failed turn; a turn that finished without a reply;
// between them a compaction of each state; a finished turn whose steps group; a running turn whose steps read every status, with a
// thought and the live tool line; and last a send of this window whose turn has not started, its message and its working line.
const rowsSend = sendStep("sub-9a1");
const failedSend = sendStep("sub-9a2");
const stoppedSend = sendStep("sub-9a3");
const ROWS_TU_1 = [LIVE_MESSAGE, CONTEXT_ITEM, commentary("segment-tu-1-1", LIVE_TEXTS.first), STEERED, reply("tu-1", "segment-tu-1-2", LIVE_TEXTS.reply)];
const SAMPLE_TU_5 = message("tu-5", "c-5", "Run every kind of step");
const SAMPLE_TU_6 = message("tu-6", "c-6", "Group the steps");
const SAMPLE_TU_6_ITEMS: readonly unknown[] = [
  SAMPLE_TU_6,
  reading("call_g1", "src/parser.mjs"),
  searching("call_g2", "slugify", "src"),
  running("call_g3", "npm test", "completed", { exitCode: 1, stdout: "not ok 3 columns", durationMs: 4200 }),
  reply("tu-6", "segment-tu-6-1", "The steps are grouped."),
];
// One step of every status and of every kind a step's words name.
const SAMPLE_STEPS: readonly unknown[] = [
  thought("reasoning-tu-5", "Weighing the steps."),
  reading("call_s2", "src/parser.mjs"),
  running("call_s3", "npm run lint", "completed", { exitCode: 1, stdout: "src/parser.mjs: 2 problems", durationMs: 640 }),
  declined("call_s4", "w4.txt"),
  writing("call_s5", "w5.txt", "failed", { success: false, refusal: { status: "notAllowed", text: "Not run: Read only does not allow writing files." } }),
  writing("call_s6", "w6.txt", "notRun", { refusal: { status: "notRun", text: "Not run: the turn ended before it started." } }),
  running("call_s8", "npm run docs", "stopped"),
  tool("call_s9", "agent", "Plan the work", {}, "pending"),
  { type: "mcpToolCall", id: "call_s10", server: "github", tool: "create_issue", status: "completed" },
  { type: "webSearch", id: "call_s11", query: "slugify unicode" },
  { type: "imageView", id: "call_s12", path: "docs/diagram.png" },
  { type: "imageGeneration", id: "call_s13" },
  { type: "fileChange", id: "call_s14", status: "completed", changes: [{ path: "src/a.mjs", kind: "update", diff: "@@ -1 +1 @@\n-a\n+b" }, { path: "src/b.mjs", kind: "add", diff: "b" }] },
  writing("call_s7", "w7.txt", "inProgress", { awaitingApproval: true }),
  running("call_s1", "npm test", "inProgress", null, { aggregatedOutput: "ok 1 slugs\nok 2 offsets\n" }),
];
export const ROW_SAMPLE: FrameSequence = [
  { at: 0, connection: "ready", features: SEND_FEATURES },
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
  // A finished turn whose steps group, and a running turn whose steps read every status, with a thought and the live tool line.
  turnStarted(16, "tu-6", [SAMPLE_TU_6]),
  ended(17, "tu-6", 16, SAMPLE_TU_6_ITEMS, "completed"),
  labelledStart(18, "tu-5", [SAMPLE_TU_5]),
  phase(19, "tu-5", { kind: "working" }),
  ...SAMPLE_STEPS.map((item, index) => started(20 + index, "tu-5", item)),
  ...sendPressed(50, "c-7", "sub-9a5", { text: "Then the docs" }),
];
