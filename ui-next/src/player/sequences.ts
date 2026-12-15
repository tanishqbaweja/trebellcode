import type { FrameSequence, FrameStep, ScriptedAnswer } from "./frame-player";

// Sequences of the server's frames for the frame player, written by hand from the examples of docs/ui-spec/15-wire.md: thread th-41,
// its turns and items under the spec's ids, its texts and times. Each starts with the socket ready. The unit tests play them
// (src/adapter/timeline-adapter.test.ts) and the gallery's player page draws them. A delta's offset is the length of its item's text
// before it, worked out here from the pieces, so every offset follows from the text. The conversation's sequences
// (conversation-sequences.ts) are built with the same frames, which is why their builders are exported.

export const THREAD = "th-41";
/** The features a timeline window takes for a turn's frames and item reads. */
export const TIMELINE_FEATURES: readonly string[] = Object.freeze(["timeline", "streamIdentity", "segments", "phases", "itemRead"]);
/** Every feature of version 1. */
export const ALL_FEATURES: readonly string[] = Object.freeze([...TIMELINE_FEATURES, "submit", "threadFeed", "toolAccess"]);

// The times of a sequence, from its start, as the server's milliseconds.
const START_MS = 1765350301000;
export const ms = (at: number): number => START_MS + at;

export const frame = (at: number, method: string, params: Readonly<Record<string, unknown>>): FrameStep => ({ at, frame: { method, params } });
export const answer = (at: number, given: ScriptedAnswer): FrameStep => ({ at, answer: given });

const userMessage = (turnId: string, clientId: string, text: string) => ({ type: "userMessage", id: `user-${turnId}`, clientId, content: [{ type: "text", text }] });
export const segment = (id: string, fields: Readonly<Record<string, unknown>> = {}) => ({ type: "textSegment", id, phase: null, text: "", reply: null, superseded: null, ...fields });

export const turn = (id: string, at: number, items: readonly unknown[], fields: Readonly<Record<string, unknown>> = {}) => ({
  id,
  status: "inProgress",
  startedAt: Math.floor(ms(at) / 1000),
  startedAtMs: ms(at),
  model: "gpt-5.6",
  permissionProfile: "supervised",
  completedAt: null,
  durationMs: null,
  error: null,
  items,
  ...fields,
});
export const turnStarted = (at: number, id: string, items: readonly unknown[]) => frame(at, "turn/started", { threadId: THREAD, turn: turn(id, at, items) });
export const turnCompleted = (at: number, id: string, startedAt: number, items: readonly unknown[], status = "completed") =>
  frame(at, "turn/completed", { threadId: THREAD, turn: turn(id, startedAt, items, { status, completedAt: Math.floor(ms(at) / 1000), durationMs: at - startedAt }) });
export const status = (at: number, type: "active" | "idle") => frame(at, "thread/status/changed", { threadId: THREAD, status: type === "active" ? { type, activeFlags: [] } : { type } });
export const phase = (at: number, turnId: string, value: Readonly<Record<string, unknown>>) => frame(at, "trebell/turn/phase", { threadId: THREAD, turnId, phase: { ...value, startedAtMs: ms(at) } });
export const modelCall = (at: number, turnId: string, call: number) => phase(at, turnId, { kind: "model-call", model: "gpt-5.6", provider: "openai", call });
export const started = (at: number, turnId: string, item: unknown) => frame(at, "item/started", { threadId: THREAD, turnId, item, startedAtMs: ms(at) });
export const completed = (at: number, turnId: string, item: unknown) => frame(at, "item/completed", { threadId: THREAD, turnId, item, completedAtMs: ms(at) });
export const progress = (at: number, turnId: string, item: unknown) => frame(at, "item/tool/progress", { threadId: THREAD, turnId, item });

/** Text deltas of an item, one every everyMs from at, each at the offset where the pieces before it end; from: the first's offset. */
function deltas(method: string, at: number, turnId: string, itemId: string, pieces: readonly string[], { everyMs = 50, from = 0 }: { everyMs?: number; from?: number } = {}): FrameStep[] {
  let offset = from;
  return pieces.map((delta, index) => {
    const step = frame(at + index * everyMs, method, { threadId: THREAD, turnId, itemId, offset, delta });
    offset += delta.length;
    return step;
  });
}
export const textDeltas = (at: number, turnId: string, itemId: string, pieces: readonly string[], options?: { everyMs?: number; from?: number }) => deltas("item/agentMessage/delta", at, turnId, itemId, pieces, options);
/** Reasoning deltas of one content part of an item, each at the offset where the pieces before it end within that part. */
export const reasoningDeltas = (at: number, turnId: string, itemId: string, pieces: readonly string[], options?: { everyMs?: number; from?: number }): FrameStep[] =>
  deltas("item/reasoning/textDelta", at, turnId, itemId, pieces, options).map(step => ("frame" in step ? { ...step, frame: { ...step.frame, params: { ...(step.frame.params as Record<string, unknown>), contentIndex: 0 } } } : step));
export const outputDeltas = (at: number, turnId: string, itemId: string, pieces: readonly string[], options?: { everyMs?: number; from?: number }) =>
  deltas("item/commandExecution/outputDelta", at, turnId, itemId, pieces, options);

export const readSource = (id: string, state: "inProgress" | "completed") => ({
  type: "dynamicToolCall",
  id,
  namespace: "trebell_repo",
  tool: "read_source",
  arguments: { path: "src/parser.mjs" },
  status: state,
  ...(state === "completed" ? { success: true } : {}),
});
export const npmTest = (fields: Readonly<Record<string, unknown>>) => ({ type: "commandExecution", id: "call_b7", command: "npm test", cwd: "H:/work/parser", status: "inProgress", aggregatedOutput: "", exitCode: null, ...fields });

const feedRecord = (seq: number, fields: Readonly<Record<string, unknown>> = {}) => ({
  id: THREAD,
  harness: "native",
  runtimeInstanceId: "native-default",
  title: "Fix the parser's offsets",
  project: { path: "H:/work/parser", environmentId: null },
  section: { kind: "active", name: null },
  snoozedUntil: null,
  archived: false,
  parentThreadId: null,
  run: "idle",
  pending: null,
  lastError: null,
  unseen: null,
  attention: null,
  activityAtMs: ms(0),
  pullRequests: [],
  seq,
  ...fields,
});
const feedChanged = (at: number, seq: number, fields: Readonly<Record<string, unknown>>) => frame(at, "trebell/threads/changed", { seq, threads: [feedRecord(seq, fields)], removed: [] });
export const thread = (type: "active" | "idle") => ({
  id: THREAD,
  runtime: "native",
  cwd: "H:/work/parser",
  name: "Fix the parser's offsets",
  status: type === "active" ? { type, activeFlags: [] } : { type },
  turns: [],
  historyMode: "paginated",
});

// A Native turn (WIRE-SEGMENT-01, WIRE-STREAM-01, WIRE-STREAM-02, WIRE-PHASE-01, WIRE-USAGE-01): a commentary segment, a read of the
// parser, a second commentary segment, the parser's tests, whose output streams and is then given whole by a progress frame, and the
// final reply, whose first piece holds an emoji, two UTF-16 units long.
export const NATIVE_TEXTS = {
  first: "I'll read the parser first.",
  second: "The offsets are counted from the start of the file, not the line.",
  output: "> parser@1.0.0 test\n> node --test\nok 14 tests\n",
  reply: "Tests pass 🎉 on the parser, 14 of 14.",
} as const;
export const NATIVE_TURN: FrameSequence = [
  { at: 0, connection: "ready", features: TIMELINE_FEATURES },
  turnStarted(10, "tu-8", [userMessage("tu-8", "c-20", "Add a test for the offsets")]),
  status(12, "active"),
  modelCall(20, "tu-8", 1),
  started(1200, "tu-8", segment("segment-tu-8-1")),
  ...textDeltas(1210, "tu-8", "segment-tu-8-1", ["I'll read the parser", " first."]),
  completed(1300, "tu-8", segment("segment-tu-8-1", { phase: "commentary", text: NATIVE_TEXTS.first })),
  phase(1305, "tu-8", { kind: "working" }),
  started(1310, "tu-8", readSource("call_a2", "inProgress")),
  completed(1450, "tu-8", readSource("call_a2", "completed")),
  modelCall(1460, "tu-8", 2),
  started(2000, "tu-8", segment("segment-tu-8-2")),
  ...textDeltas(2010, "tu-8", "segment-tu-8-2", ["The offsets are counted from", " the start of the file,", " not the line."]),
  completed(2200, "tu-8", segment("segment-tu-8-2", { phase: "commentary", text: NATIVE_TEXTS.second })),
  phase(2205, "tu-8", { kind: "working" }),
  started(2210, "tu-8", npmTest({})),
  ...outputDeltas(2300, "tu-8", "call_b7", ["> parser@1.0.0 test\n", "> node --test\n"], { everyMs: 500 }),
  progress(3300, "tu-8", npmTest({ aggregatedOutput: "> parser@1.0.0 test\n> node --test\n" })),
  ...outputDeltas(3400, "tu-8", "call_b7", ["ok 14 tests\n"], { from: "> parser@1.0.0 test\n> node --test\n".length }),
  completed(3500, "tu-8", npmTest({ status: "completed", aggregatedOutput: NATIVE_TEXTS.output, exitCode: 0, durationMs: 1290 })),
  modelCall(3510, "tu-8", 3),
  frame(3520, "thread/tokenUsage/updated", {
    threadId: THREAD,
    turnId: "tu-8",
    tokenUsage: {
      total: { totalTokens: 18240, inputTokens: 16100, cachedInputTokens: 12000, cacheWriteInputTokens: 0, outputTokens: 1840, reasoningOutputTokens: 300 },
      last: { totalTokens: 9800, inputTokens: 9200, cachedInputTokens: 8000, cacheWriteInputTokens: 0, outputTokens: 600, reasoningOutputTokens: 0 },
      modelContextWindow: 400000,
      cost: null,
    },
  }),
  started(4000, "tu-8", segment("segment-tu-8-3")),
  ...textDeltas(4010, "tu-8", "segment-tu-8-3", ["Tests pass 🎉", " on the parser, 14 of 14."]),
  completed(4100, "tu-8", segment("segment-tu-8-3", { phase: "final", text: NATIVE_TEXTS.reply, reply: { itemId: "assistant-tu-8", offset: 0 } })),
  turnCompleted(4200, "tu-8", 10, [userMessage("tu-8", "c-20", "Add a test for the offsets")]),
  status(4210, "idle"),
];

// An approval (WIRE-REQUEST-01, WIRE-FEED-02): the call's row says its card waits, the request waits on the person and the feed says
// so, then the request is resolved (answered in another window), the call runs and the turn ends.
const runTests = (fields: Readonly<Record<string, unknown>>) => ({ type: "dynamicToolCall", id: "call_b8", namespace: "trebell_terminal", tool: "run", arguments: { command: "npm test" }, status: "inProgress", ...fields });
export const APPROVAL_REQUEST = { id: "agent-23", method: "item/tool/requestApproval", params: { threadId: THREAD, reason: "Run npm test", toolCall: { toolCallId: "call_b8", title: "npm test" } } } as const;
export const APPROVAL: FrameSequence = [
  { at: 0, connection: "ready", features: [...TIMELINE_FEATURES, "threadFeed"] },
  answer(5, { method: "trebell/threads/list", result: { threads: [feedRecord(4409)], nextCursor: null, seq: 4409 } }),
  turnStarted(100, "tu-9", [userMessage("tu-9", "c-21", "Run the parser's tests")]),
  feedChanged(110, 4410, { run: "working", activityAtMs: ms(100) }),
  modelCall(120, "tu-9", 1),
  started(900, "tu-9", runTests({})),
  progress(905, "tu-9", runTests({ awaitingApproval: true })),
  { at: 910, frame: APPROVAL_REQUEST },
  feedChanged(915, 4411, { run: "working", pending: "approval", attention: { id: "th-41:tu-9:approval:1", kind: "needs-you", atMs: ms(910) }, activityAtMs: ms(100) }),
  frame(4000, "serverRequest/resolved", { requestId: "agent-23", threadId: THREAD }),
  progress(4005, "tu-9", runTests({ awaitingApproval: false })),
  feedChanged(4010, 4412, { run: "working", pending: null, attention: { id: "th-41:tu-9:approval:1", kind: "needs-you", atMs: ms(910) }, activityAtMs: ms(100) }),
  completed(5200, "tu-9", runTests({ status: "completed", success: true, awaitingApproval: false })),
  started(5300, "tu-9", segment("segment-tu-9-1")),
  ...textDeltas(5310, "tu-9", "segment-tu-9-1", ["The parser's tests pass."]),
  completed(5320, "tu-9", segment("segment-tu-9-1", { phase: "final", text: "The parser's tests pass.", reply: { itemId: "assistant-tu-9", offset: 0 } })),
  turnCompleted(5400, "tu-9", 100, [userMessage("tu-9", "c-21", "Run the parser's tests")]),
  feedChanged(5410, 4413, { run: "idle", pending: null, attention: { id: "th-41:tu-9:finished:1", kind: "finished", atMs: ms(5400) }, activityAtMs: ms(5400) }),
];

// A replaced attempt (WIRE-SEGMENT-02, WIRE-SEGMENT-03): the first call's text is sent again (restart), the second call's final text is
// then replaced by a reply the loop wrote itself, which comes as a segment of its own. Both replaced segments keep their place, marked.
export const REPLACED_TEXTS = {
  restarted: "The offsets are counted from",
  replaced: "The offsets count from the line's start.",
  reply: "The offsets now count from the start of the line, and the parser's tests cover it.",
} as const;
export const REPLACED_ATTEMPT: FrameSequence = [
  { at: 0, connection: "ready", features: TIMELINE_FEATURES },
  turnStarted(10, "tu-9", [userMessage("tu-9", "c-22", "Fix the offsets in the parser's errors")]),
  started(1000, "tu-9", segment("segment-tu-9-1")),
  ...textDeltas(1010, "tu-9", "segment-tu-9-1", ["The offsets are", " counted from"]),
  completed(1100, "tu-9", segment("segment-tu-9-1", { phase: "commentary", text: REPLACED_TEXTS.restarted, superseded: { reason: "restart" } })),
  started(1500, "tu-9", segment("segment-tu-9-2")),
  ...textDeltas(1510, "tu-9", "segment-tu-9-2", ["The offsets count from", " the line's start."]),
  completed(1600, "tu-9", segment("segment-tu-9-2", { phase: "final", text: REPLACED_TEXTS.replaced, reply: { itemId: "assistant-tu-9", offset: 0 } })),
  completed(2000, "tu-9", segment("segment-tu-9-2", { phase: "final", text: REPLACED_TEXTS.replaced, superseded: { reason: "replaced" } })),
  started(2010, "tu-9", segment("segment-tu-9-3")),
  ...textDeltas(2012, "tu-9", "segment-tu-9-3", [REPLACED_TEXTS.reply]),
  completed(2015, "tu-9", segment("segment-tu-9-3", { phase: "final", text: REPLACED_TEXTS.reply, reply: { itemId: "assistant-tu-9", offset: 0 } })),
  turnCompleted(2100, "tu-9", 10, [userMessage("tu-9", "c-22", "Fix the offsets in the parser's errors")]),
];

// The thread's turn before tu-8, as WIRE-SHAPE-01's example stores it.
export const TU_7 = {
  id: "tu-7",
  status: "completed",
  startedAt: 1765350000,
  startedAtMs: 1765350000120,
  completedAt: 1765350184,
  durationMs: 184310,
  error: null,
  model: "gpt-5.6",
  permissionProfile: "supervised",
  itemsView: "full",
  items: [
    userMessage("tu-7", "c-19", "Fix the offsets in the parser's errors"),
    segment("segment-tu-7-1", { phase: "commentary", text: "I'll read the parser first." }),
    readSource("call_a1", "completed"),
    segment("segment-tu-7-2", { phase: "final", text: "The offsets now count from the start of the line.", reply: { itemId: "assistant-tu-7", offset: 0 } }),
  ],
} as const;
/** The params of the read of a thread's newest turns that goes with a resume (WIRE-HISTORY-01). */
export const NEWEST_TURNS = { threadId: THREAD, limit: 20, sortDirection: "desc", itemsView: "full" } as const;
export const newestTurns = (at: number, turns: readonly unknown[], nextCursor: string | null = null) =>
  answer(at, { method: "thread/turns/list", params: NEWEST_TURNS, result: { data: turns, nextCursor, backwardsCursor: "agent-turn-v1:dHUtOA" } });

// A reconnect with a gap (WIRE-RESYNC-02, WIRE-RESUME-01, WIRE-RESYNC-01): the window shows th-41 while its turn streams and an
// approval waits. The socket drops, and the piece the server sends meanwhile never comes. Connected again, the window reads the thread
// and the feed, holding the frames that come until both answers are in, then applies them by the offset rule: the piece sent before the
// resume's answer is in that answer and is dropped, the piece sent after it is appended. As it holds a turn of the thread, it reads the
// thread's newest turns after the resume too, which bring tu-7 in before tu-8. The approval is asked again under its id. Later a piece
// never comes, so the next is past the end of the text: the window reads the item once, holding the piece after it meanwhile.
export const RECONNECT_PIECES: readonly string[] = Object.freeze(["The offsets are counted from", " the start of", " the file", ", not the line", ", so a tab", " counts as one", " column", "."]);
const upTo = (count: number): string => RECONNECT_PIECES.slice(0, count).join("");
const piece = (at: number, index: number) =>
  frame(at, "item/agentMessage/delta", { threadId: THREAD, turnId: "tu-8", itemId: "segment-tu-8-2", offset: upTo(index).length, delta: RECONNECT_PIECES[index] ?? "" });
export const RECONNECT_TEXTS = { beforeDrop: upTo(2), atResume: upTo(4), whole: upTo(RECONNECT_PIECES.length) } as const;
const liveTurnItems = (text: string) => [
  userMessage("tu-8", "c-20", "Add a test for the offsets"),
  segment("segment-tu-8-1", { phase: "commentary", text: NATIVE_TEXTS.first }),
  readSource("call_a2", "completed"),
  segment("segment-tu-8-2", { text }),
];
const resumeAnswer = (at: number, text: string) =>
  answer(at, {
    method: "thread/resume",
    params: { threadId: THREAD },
    result: {
      thread: thread("active"),
      turnsBackwardsCursor: "agent-turn-v1:dHUtOA",
      itemsBackwardsCursor: "agent-item-v1:WyJ0dS04IiwiY2FsbF9hMiJd",
      liveTurn: { ...turn("tu-8", 10, liveTurnItems(text)), phase: { kind: "model-call", model: "gpt-5.6", provider: "openai", call: 2, startedAtMs: ms(1460) } },
    },
  });
export const RECONNECT_GAP: FrameSequence = [
  { at: 0, connection: "ready", features: ALL_FEATURES },
  answer(2, { method: "trebell/threads/list", result: { threads: [feedRecord(4410, { run: "working" })], nextCursor: null, seq: 4410 } }),
  { at: 3, show: THREAD },
  resumeAnswer(6, ""),
  piece(100, 0),
  piece(150, 1),
  { at: 300, frame: APPROVAL_REQUEST },
  { at: 500, connection: "dropped" },
  // Piece 2 goes out while the socket is down.
  { at: 900, connection: "ready", features: ALL_FEATURES },
  { at: 901, frame: APPROVAL_REQUEST },
  piece(905, 3),
  // The page waits until the window asks for it, which it does once the resume has answered.
  newestTurns(909, [{ ...turn("tu-8", 10, liveTurnItems(RECONNECT_TEXTS.atResume)), itemsView: "full" }, TU_7]),
  resumeAnswer(910, RECONNECT_TEXTS.atResume),
  piece(911, 4),
  answer(912, {
    method: "trebell/threads/list",
    result: { threads: [feedRecord(4411, { run: "working", pending: "approval", attention: { id: "th-41:tu-8:approval:1", kind: "needs-you", atMs: ms(300) } })], nextCursor: null, seq: 4411 },
  }),
  // Piece 5 never comes.
  piece(1005, 6),
  piece(1010, 7),
  answer(1020, {
    method: "trebell/item/read",
    params: { threadId: THREAD, turnId: "tu-8", itemId: "segment-tu-8-2" },
    result: { item: segment("segment-tu-8-2", { text: RECONNECT_TEXTS.whole }), open: true, turnStatus: "inProgress" },
  }),
  completed(1100, "tu-8", segment("segment-tu-8-2", { phase: "commentary", text: RECONNECT_TEXTS.whole })),
];

// A turn that ends while the socket is down (WIRE-RESYNC-02, WIRE-RESUME-01, WIRE-HISTORY-01): the window shows th-41 while
// segment-tu-8-2 streams, and the socket drops. While it is down the segment completes, the tests run, the final reply streams and the
// turn ends; none of it reaches the window. Connected again, the resume names no running turn, and as the window holds tu-8 running, it
// reads the thread's newest turns as well, holding the frames that come until every answer is in. From that page it ends tu-8 as tu-8's
// turn/completed would have: the turn completed, its phase over, the open segment whole and the items it missed in their places.
export const ENDED_TURN_ITEMS: readonly unknown[] = Object.freeze([
  userMessage("tu-8", "c-20", "Add a test for the offsets"),
  segment("segment-tu-8-1", { phase: "commentary", text: NATIVE_TEXTS.first }),
  readSource("call_a2", "completed"),
  segment("segment-tu-8-2", { phase: "commentary", text: NATIVE_TEXTS.second }),
  npmTest({ status: "completed", aggregatedOutput: NATIVE_TEXTS.output, exitCode: 0, durationMs: 1290 }),
  segment("segment-tu-8-3", { phase: "final", text: NATIVE_TEXTS.reply, reply: { itemId: "assistant-tu-8", offset: 0 } }),
]);
export const ENDED_TURN = { ...turn("tu-8", 10, ENDED_TURN_ITEMS, { status: "completed", completedAt: Math.floor(ms(4200) / 1000), durationMs: 4190 }), itemsView: "full" };
export const ENDED_DURING_DROP: FrameSequence = [
  { at: 0, connection: "ready", features: ALL_FEATURES },
  answer(2, { method: "trebell/threads/list", result: { threads: [feedRecord(4410, { run: "working" })], nextCursor: null, seq: 4410 } }),
  { at: 3, show: THREAD },
  resumeAnswer(6, ""),
  piece(100, 0),
  { at: 500, connection: "dropped" },
  // The rest of segment-tu-8-2, the tests, the final reply and the turn's end go out while the socket is down.
  { at: 900, connection: "ready", features: ALL_FEATURES },
  status(905, "idle"),
  answer(910, { method: "thread/resume", params: { threadId: THREAD }, result: { thread: thread("idle"), turnsBackwardsCursor: "agent-turn-v1:dHUtOA", itemsBackwardsCursor: null } }),
  newestTurns(911, [ENDED_TURN, TU_7], "agent-turn-v1:dHUtNg"),
  answer(912, {
    method: "trebell/threads/list",
    result: { threads: [feedRecord(4415, { attention: { id: "th-41:tu-8:finished:1", kind: "finished", atMs: ms(4200) }, activityAtMs: ms(4200) })], nextCursor: null, seq: 4415 },
  }),
];

// Deltas out of order and repeated (WIRE-RESYNC-01): a repeated delta is dropped; one past the end makes one read, and the delta that
// was overtaken waits for it and is then dropped as held; one inside the held text is dropped with no read; one that starts inside it
// and goes past it makes a read; and a delta that comes before its item's start is read too, as the thread shows, after which the
// start repeats what the window holds. A delta for a thread the window does not show is dropped, and that thread marked out of date.
export const OUT_OF_ORDER_TEXTS = {
  first: "I'll read the parser first.",
  firstThen: "I'll read the parser first. Then",
  firstWhole: "I'll read the parser first. Then I'll run the tests.",
  second: "The offsets count from the line's start.",
} as const;
export const OUT_OF_ORDER: FrameSequence = [
  { at: 0, connection: "ready", features: TIMELINE_FEATURES },
  { at: 1, show: THREAD },
  answer(3, { method: "thread/resume", params: { threadId: THREAD }, result: { thread: thread("active") } }),
  turnStarted(10, "tu-8", [userMessage("tu-8", "c-20", "Add a test for the offsets")]),
  started(100, "tu-8", segment("segment-tu-8-1")),
  frame(110, "item/agentMessage/delta", { threadId: THREAD, turnId: "tu-8", itemId: "segment-tu-8-1", offset: 0, delta: "I'll read" }),
  frame(120, "item/agentMessage/delta", { threadId: THREAD, turnId: "tu-8", itemId: "segment-tu-8-1", offset: 0, delta: "I'll read" }),
  frame(130, "item/agentMessage/delta", { threadId: THREAD, turnId: "tu-8", itemId: "segment-tu-8-1", offset: 20, delta: " first." }),
  frame(140, "item/agentMessage/delta", { threadId: THREAD, turnId: "tu-8", itemId: "segment-tu-8-1", offset: 9, delta: " the parser" }),
  answer(150, {
    method: "trebell/item/read",
    params: { itemId: "segment-tu-8-1" },
    result: { item: segment("segment-tu-8-1", { text: OUT_OF_ORDER_TEXTS.first }), open: true, turnStatus: "inProgress" },
  }),
  frame(160, "item/agentMessage/delta", { threadId: THREAD, turnId: "tu-8", itemId: "segment-tu-8-1", offset: 4, delta: "read t" }),
  frame(170, "item/agentMessage/delta", { threadId: THREAD, turnId: "tu-8", itemId: "segment-tu-8-1", offset: 27, delta: " Then" }),
  frame(180, "item/agentMessage/delta", { threadId: THREAD, turnId: "tu-8", itemId: "segment-tu-8-1", offset: 30, delta: "en I'll" }),
  answer(190, {
    method: "trebell/item/read",
    params: { itemId: "segment-tu-8-1" },
    result: { item: segment("segment-tu-8-1", { text: OUT_OF_ORDER_TEXTS.firstWhole }), open: true, turnStatus: "inProgress" },
  }),
  completed(200, "tu-8", segment("segment-tu-8-1", { phase: "commentary", text: OUT_OF_ORDER_TEXTS.firstWhole })),
  frame(300, "item/agentMessage/delta", { threadId: THREAD, turnId: "tu-8", itemId: "segment-tu-8-2", offset: 0, delta: "The offsets count from" }),
  answer(310, {
    method: "trebell/item/read",
    params: { itemId: "segment-tu-8-2" },
    result: { item: segment("segment-tu-8-2", { text: "The offsets count from" }), open: true, turnStatus: "inProgress" },
  }),
  started(320, "tu-8", segment("segment-tu-8-2")),
  ...textDeltas(330, "tu-8", "segment-tu-8-2", [" the line's start."], { from: "The offsets count from".length }),
  frame(400, "item/agentMessage/delta", { threadId: "th-77", turnId: "tu-2", itemId: "segment-tu-2-1", offset: 0, delta: "Another thread's text" }),
  completed(500, "tu-8", segment("segment-tu-8-2", { phase: "final", text: OUT_OF_ORDER_TEXTS.second, reply: { itemId: "assistant-tu-8", offset: 0 } })),
];

/** The sequences the gallery's player page offers, by name. */
export const SEQUENCES = {
  nativeTurn: NATIVE_TURN,
  approval: APPROVAL,
  replacedAttempt: REPLACED_ATTEMPT,
  reconnectGap: RECONNECT_GAP,
  endedDuringDrop: ENDED_DURING_DROP,
  outOfOrder: OUT_OF_ORDER,
} as const satisfies Record<string, FrameSequence>;
export type SequenceName = keyof typeof SEQUENCES;
