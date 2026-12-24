import assert from "node:assert/strict";
import test from "node:test";
import { TimelineAdapter } from "../adapter/timeline-adapter";
import type { ServerMessage } from "../adapter/timeline-adapter";
import type { TimelineItem, TimelineTurn, TurnRetry } from "../protocol/wire";
import { createTrebellStore, turnItemList, turnItems, turnKey, type TrebellStore } from "../store/store";
import { withItems, withPhase, withSendAnswered, withSendCompaction, withSendStarted, withSubmissionPhase, withThread, withTurnRecord } from "../store/timeline";
import type { Visibility } from "../settings/next-ui";
import { liveLine } from "./lines";
import { rowKey, threadRowsSelector, type ConversationRow } from "./rows";
import { stepStatus, type ToolItem } from "./steps";

// The rows the other harnesses' own habits add to a turn (03-conversation): the requests they send again by themselves, what they
// themselves tell the person, a usage limit's end, and work that goes on past the turn that started it.
const THREAD = "review";
const command = (id: string, status: string, extra = {}): TimelineItem => ({ type: "commandExecution", id, command: "npm run watch", status, aggregatedOutput: "", ...extra }) as TimelineItem;
const said = (id: string, text: string, phase: "commentary" | "final"): TimelineItem => ({ type: "textSegment", id, phase, text, reply: null, superseded: null });
const ask: TimelineItem = { type: "userMessage", id: "ask", content: [{ type: "text", text: "Watch the build" }] };
const retry = (id: string, state: TurnRetry["state"], afterItemId: string | null, at: number, retryAtMs: number | null = null): TurnRetry => ({ id, message: "429 Too Many Requests.", state, afterItemId, startedAtMs: at, updatedAtMs: at, retryAtMs });

function threadWith(turn: Omit<TimelineTurn, "id">, runtime = "opencode"): TrebellStore {
  const store = createTrebellStore();
  store.setState(withThread(store.getState(), { id: THREAD, runtime, status: { type: "idle" } }));
  store.setState(withTurnRecord(store.getState(), THREAD, { id: "one", ...turn }, { ended: turn.status !== "inProgress", whole: true }));
  store.setState(withItems(store.getState(), THREAD, "one", turn.items, "insert"));
  return store;
}
const rowsOf = (store: TrebellStore) => threadRowsSelector(THREAD)(store.getState());
const kinds = (store: TrebellStore) => rowsOf(store).map(row => ("retryId" in row ? row.retryId : "itemKey" in row && row.itemKey ? (JSON.parse(row.itemKey) as string[])[2] : row.kind));
const lineOf = (store: TrebellStore) => rowsOf(store).find((row): row is Extract<ConversationRow, { kind: "turnLine" }> => row.kind === "turnLine");
const live = (store: TrebellStore) => {
  const state = store.getState(), key = turnKey(THREAD, "one"), turn = state.turns.byKey[key];
  assert.ok(turn);
  return liveLine(state, THREAD, turn, turnItems(state, key).keys, turnItemList(state, key));
};

/** A thread whose person has just pressed Send on their message. */
function sentIn(runtime: string): TrebellStore {
  const store = createTrebellStore();
  store.setState(withThread(store.getState(), { id: THREAD, runtime, status: { type: "idle" } }));
  store.setState(withSendStarted(store.getState(), { clientMessageId: "c-1", threadId: THREAD, draft: { text: "Watch the build", attachments: [], contextChips: [] }, harness: runtime, model: "gpt-6-astra", modelLabel: "GPT-6 Astra", permissionMode: "supervised", followUp: null, submissionId: null, refused: false, reason: null, unanswered: false }));
  return store;
}

test("CONV-FOLD-01 b: a turn stopped before the submission of its message had named it is the thread's newest all the same, and stays open", () => {
  const store = sentIn("codex"), select = threadRowsSelector(THREAD);
  const open = () => select(store.getState()).find((row): row is Extract<ConversationRow, { kind: "turnLine" }> => row.kind === "turnLine")?.open;
  store.setState(withSendAnswered(store.getState(), "c-1", "sub-1"));
  store.setState(withSubmissionPhase(store.getState(), { submissionId: "sub-1", step: "turn", state: "running", atMs: 1, threadId: THREAD }));
  store.setState(withTurnRecord(store.getState(), THREAD, { id: "one", status: "inProgress", items: [] }));
  store.setState(withItems(store.getState(), THREAD, "one", [{ ...ask, clientId: "c-1" } as TimelineItem, said("begun", "On it.", "commentary")], "insert"));
  assert.equal(open(), true);
  store.setState(withTurnRecord(store.getState(), THREAD, { id: "one", status: "cancelled", items: [], error: { message: "The project's Stop hook stopped this turn." } }, { ended: true }));
  assert.equal(open(), true);
  store.setState(withSubmissionPhase(store.getState(), { submissionId: "sub-1", step: "turn", state: "done", atMs: 2, threadId: THREAD, turnId: "one" }));
  assert.equal(open(), true);
  // The thread's next message folds it, before its own turn starts.
  store.setState(withSendStarted(store.getState(), { ...Object.values(store.getState().sends.byClientId)[0]!, clientMessageId: "c-2", submissionId: null }));
  assert.equal(open(), false);
});

test("CONV-MSG-01, CONV-ROWS-01: a turn in which its harness said something before the person's message came takes that message's send at once: the message and its line stay one row each, first, and what was said stands under them", () => {
  const store = sentIn("codex");
  const sent = rowsOf(store).map(row => row.key);
  assert.equal(sent.length, 2);
  const missing: TimelineItem = { type: "notice", id: "mcp-start-linear", title: "The MCP server did not start.", tone: "warning" };
  store.setState(withTurnRecord(store.getState(), THREAD, { id: "one", status: "inProgress", items: [] }));
  store.setState(withItems(store.getState(), THREAD, "one", [missing, { ...ask, clientId: "c-1" } as TimelineItem], "insert"));
  const rows = rowsOf(store);
  assert.deepEqual(rows.map(row => row.key).slice(0, 2), sent, "the same two rows");
  assert.equal(new Set(rows.map(row => row.key)).size, rows.length, "no two rows have one key");
  assert.deepEqual(kinds(store), ["ask", "turnLine", "mcp-start-linear"]);
  // A turn its harness began by itself has no message that opened it: one sent into it stays where it went in.
  const own = threadWith({ status: "inProgress", items: [command("tests", "completed", { exitCode: 0 }), { ...ask, id: "sent-in" } as TimelineItem] }, "codex");
  assert.deepEqual(rowsOf(own).map(row => (row.kind === "message" ? row.steered : row.kind)), ["turnLine", "step", true, "live"]);
});

test("CONV-RETRY-01: each request a harness sends again stands where it came, counts as no step, folds with the work, and the live line waits with the one that runs", () => {
  const items = [ask, said("intro", "Reading.", "commentary"), command("tests", "completed", { exitCode: 0 })];
  const store = threadWith({ status: "inProgress", items, retries: [retry("retry-1", "recovered", "ask", 1), retry("retry-2", "running", "tests", 5, 9000)] });
  assert.deepEqual(kinds(store), ["ask", "turnLine", "retry-1", "intro", "tests", "retry-2", "live"]);
  assert.equal(lineOf(store)?.steps, 1);
  assert.deepEqual([live(store).state, live(store).reason, live(store).retryAtMs, live(store).words], ["retry", null, 9000, "Waiting to send the request again"]);
  // A wait for the harness's connection sends nothing again.
  assert.equal(live(threadWith({ status: "inProgress", items, retries: [{ ...retry("retry-1", "running", "tests", 5), connection: true }] }, "opencode")).words, "Waiting for the connection to OpenCode");
  // One that got through leaves the line to the work again.
  store.setState(withTurnRecord(store.getState(), THREAD, { id: "one", status: "inProgress", items, retries: [{ ...retry("retry-2", "recovered", "tests", 5), updatedAtMs: 6 }] }));
  assert.deepEqual(kinds(store).slice(-2), ["retry-2", "live"]);
  assert.equal(live(store).state, "step");
  const ended = threadWith({ status: "completed", items: [...items, said("answer", "Done.", "final")], retries: [retry("retry-1", "recovered", "ask", 1)] });
  assert.deepEqual(kinds(ended), ["ask", "turnLine", "answer"]);
});

test("CONV-RETRY-01: a retry before the turn's first item stands first in its work, and one alone already gives the turn its live line", () => {
  const store = threadWith({ status: "inProgress", items: [ask], retries: [retry("retry-1", "running", null, 1)] });
  assert.deepEqual(kinds(store), ["ask", "turnLine", "retry-1", "live"]);
  assert.equal(live(store).retryAtMs, null);
});

test("CONV-NOTICE-01: what a harness tells the person is a notice that stays in view, no step and no answer", () => {
  const store = threadWith({ status: "completed", items: [ask, { type: "notice", id: "claude-notice:1", title: "Blocked by a hook.", tone: "warning" }] });
  assert.deepEqual(kinds(store), ["ask", "turnLine", "claude-notice:1", "end"]);
  assert.deepEqual([lineOf(store)?.steps, lineOf(store)?.open], [0, false]);
});

test("CONV-COMPACT-01, LEDGER-CONV-156, LEDGER-CONV-239: a compaction in a turn has its divider there, compacting while it runs and compacted once done, also one stored with no status, and a turn of nothing else is no empty turn", () => {
  const compaction = (status?: string): TimelineItem => ({ type: "contextCompaction", id: "compaction", ...(status ? { status } : {}) }) as TimelineItem;
  const divider = (store: TrebellStore) => rowsOf(store).find((row): row is Extract<ConversationRow, { kind: "compaction" }> => row.kind === "compaction")?.state;
  const answer = said("answer", "Done.", "final");
  for (const [turn, item, state] of [["inProgress", "inProgress", "running"], ["inProgress", "completed", "done"], ["completed", undefined, "done"], ["cancelled", "inProgress", "stopped"], ["failed", "failed", "failed"]] as const)
    assert.equal(divider(threadWith({ status: turn, items: [ask, compaction(item)] })), state, `${turn}, ${String(item)}`);
  // Among the turn's work it stands where it happened, stays as the work folds and is no step.
  const among = threadWith({ status: "completed", items: [ask, command("tests", "completed", { exitCode: 0 }), compaction("completed"), answer] });
  assert.deepEqual([rowsOf(among).map(row => row.kind), lineOf(among)?.steps], [["message", "turnLine", "compaction", "text"], 1]);
  // Codex compacts in a turn that holds nothing else, and Grok Build in one opened by its own command. Neither finished without a reply.
  assert.deepEqual(rowsOf(threadWith({ status: "completed", items: [compaction()] })).map(row => row.kind), ["compaction"]);
  assert.deepEqual(rowsOf(threadWith({ status: "inProgress", items: [compaction("inProgress")] })).map(row => row.kind).slice(0, 2), ["turnLine", "compaction"]);
  assert.deepEqual(rowsOf(threadWith({ status: "completed", items: [{ type: "userMessage", id: "ask", content: [{ type: "text", text: "/compact" }] }, compaction("completed")] })).map(row => row.kind), ["message", "turnLine", "compaction"]);
  // One stopped or failed says so, and a turn the person asked something in still says that it has no reply.
  assert.deepEqual(rowsOf(threadWith({ status: "failed", items: [compaction("inProgress")], error: { message: "Out of credit." } })).map(row => row.kind), ["turnLine", "compaction", "end"]);
  assert.deepEqual(rowsOf(threadWith({ status: "completed", items: [ask, compaction("completed")] })).map(row => row.kind), ["message", "turnLine", "compaction", "end"]);
});

test("CONV-LIMIT-01: a turn a usage limit ended ends with its limit line, any other failure with its error line", () => {
  const ends = (error: TimelineTurn["error"]) => rowsOf(threadWith({ status: "failed", items: [ask], error })).flatMap(row => (row.kind === "end" ? [row.state] : []));
  assert.deepEqual(ends({ message: "Used up until 2:30pm.", usageLimit: true }), ["limit"]);
  assert.deepEqual(ends({ message: "Insufficient balance." }), ["failed"]);
});

test("CONV-RETRY-01, WIRE-LIMIT-01: a turn its harness went on from by itself never reads as finished without a reply, and one that only waited is that wait alone", () => {
  const retries = [{ id: "retry-1", message: "The model is at capacity.", state: "recovered" as const, afterItemId: null, startedAtMs: 5, updatedAtMs: 9, retryAtMs: 9 }];
  const kinds = (turn: Partial<TimelineTurn>) => rowsOf(threadWith({ status: "completed", items: [ask, said("half", "Half of it.", "commentary")], retries, ...turn })).map(row => row.kind);
  assert.deepEqual(kinds({ wentOn: true }), ["message", "turnLine"]);
  assert.deepEqual(kinds({}), ["message", "turnLine", "end"]);
  assert.deepEqual(kinds({ wentOn: true, items: [] }), ["retry"]);
});

test("CONV-ERROR-01, LEDGER-CONV-62: a turn something other than the person stopped ends with what stopped it, and one the person stopped with no line of its own", () => {
  const store = (error: TimelineTurn["error"]) => threadWith({ status: "cancelled", items: [ask, said("begun", "On it.", "commentary")], error });
  assert.deepEqual(rowsOf(store({ message: "The project's Stop hook stopped this turn." })).flatMap(row => (row.kind === "end" ? [row.state] : [])), ["stopped"]);
  assert.ok(!rowsOf(store(null)).some(row => row.kind === "end"));
});

// ---- Work that goes on past its turn, as frames come and as a read gives it.
function adapted() {
  const store = createTrebellStore();
  store.setState(withThread(store.getState(), { id: THREAD, runtime: "muse", status: { type: "idle" } }));
  const flushes: (() => void)[] = [];
  const adapter = new TimelineAdapter({ store, transport: { request: () => new Promise(() => {}) }, schedule: run => { flushes.push(run); return 0 as never; }, cancel: () => {} });
  adapter.connected(["timeline", "streamIdentity", "segments", "phases", "itemRead"]);
  const frame = (method: string, params: Record<string, unknown>) => { adapter.receive({ method, params: { threadId: THREAD, turnId: "one", ...params } } as ServerMessage); for (const run of flushes.splice(0)) run(); };
  const step = () => turnItems(store.getState(), turnKey(THREAD, "one")).byKey[JSON.stringify([THREAD, "one", "watch"])] as unknown as ToolItem;
  return { store, adapter, frame, step };
}

test("CONV-STEP-03, LEDGER-CONV-159: a command that runs on past its turn takes its words and state from its progress and its output from the deltas, once each, in the turn that started it, until its own end", () => {
  const { store, frame, step } = adapted();
  const watch = (status: string, extra = {}) => command("watch", status, { runsPastTurn: true, ...extra });
  frame("turn/started", { turn: { id: "one", status: "inProgress", items: [ask] } });
  frame("item/started", { item: watch("inProgress"), startedAtMs: 1 });
  frame("item/commandExecution/outputDelta", { itemId: "watch", offset: 0, delta: "ready\n" });
  frame("turn/completed", { turn: { id: "one", status: "completed", items: [ask, watch("inProgress", { aggregatedOutput: "ready\n" }), said("answer", "Watching.", "final")] } });
  assert.equal(stepStatus(step(), true), "running");
  // Its output goes on, each piece once, and changes no row of the list.
  const select = threadRowsSelector(THREAD);
  store.getState().choose(THREAD, rowKey("turn", THREAD, "turn", "one"), true);
  const rows = select(store.getState());
  assert.ok(rows.some(row => row.kind === "step"));
  frame("item/commandExecution/outputDelta", { itemId: "watch", offset: 6, delta: "changed a.js\n" });
  frame("item/commandExecution/outputDelta", { itemId: "watch", offset: 6, delta: "changed a.js\n" });
  assert.equal(step()["aggregatedOutput"], "ready\nchanged a.js\n");
  assert.equal(select(store.getState()), rows);
  // What the command is called now, without the output it streamed.
  frame("item/tool/progress", { item: { ...watch("inProgress"), command: "npm run watch (2 changes)", aggregatedOutput: null } });
  assert.deepEqual([step()["command"], step()["aggregatedOutput"], stepStatus(step(), true)], ["npm run watch (2 changes)", "ready\nchanged a.js\n", "running"]);
  frame("item/completed", { item: watch("completed", { aggregatedOutput: "ready\nchanged a.js\nstopped\n", exitCode: 0 }), completedAtMs: 9 });
  assert.deepEqual([step()["aggregatedOutput"], stepStatus(step(), true)], ["ready\nchanged a.js\nstopped\n", "done"]);
  frame("item/tool/progress", { item: watch("inProgress") });
  frame("item/commandExecution/outputDelta", { itemId: "watch", offset: 27, delta: "late" });
  assert.deepEqual([step()["aggregatedOutput"], stepStatus(step(), true)], ["ready\nchanged a.js\nstopped\n", "done"], "nothing comes after its end");
});

test("CONV-STEP-03, LEDGER-CONV-241: a call that has not started waits, one its turn ended before it started did not run, and any step still running as its turn ends is done, but for work that runs on past it", () => {
  const of = (status: string, extra = {}) => ({ ...command("c", status, extra) }) as unknown as ToolItem;
  assert.deepEqual([stepStatus(of("pending"), false), stepStatus(of("pending"), true)], ["pending", "notRun"]);
  assert.deepEqual([stepStatus(of("inProgress"), false), stepStatus(of("inProgress"), true)], ["running", "done"]);
  assert.deepEqual([stepStatus(of("inProgress", { runsPastTurn: true }), true), stepStatus(of("pending", { runsPastTurn: true }), true)], ["running", "pending"]);
  assert.deepEqual([stepStatus(of("stopped"), true), stepStatus(of("failed"), true), stepStatus(of("completed"), true)], ["stopped", "failed", "done"]);
});

test("CONV-LIVE-02 i: while nothing is open but helpers at work, the live line says that the agent waits for them and for how many, and names a step again while anything else is open or the model writes", () => {
  const helper = (id: string, status = "inProgress"): TimelineItem => ({ type: "dynamicToolCall", id, namespace: "agent", tool: "Task", arguments: {}, status, does: { act: "helper", what: `Read ${id}` } }) as unknown as TimelineItem;
  const store = threadWith({ status: "inProgress", items: [ask, helper("a"), helper("b"), command("tests", "inProgress")] }, "claude");
  const put = (...items: TimelineItem[]) => store.setState(withItems(store.getState(), THREAD, "one", items, "replace"));
  const says = () => [live(store).words, live(store).more, live(store).stepStatus];
  assert.deepEqual(says(), ["npm run watch", 2, "running"]);
  put(command("tests", "completed", { exitCode: 0 }));
  assert.deepEqual(says(), ["Waiting for 2 helpers", 0, "running"]);
  put(helper("a", "awaitingApproval"));
  assert.deepEqual(says(), ["Helper: Read b", 1, "running"], "one that waits for the person is not at work");
  put(helper("a", "completed"));
  assert.deepEqual(says(), ["Waiting for 1 helper", 0, "running"]);
  put({ type: "textSegment", id: "words", phase: null, text: "Meanwhile,", reply: null, superseded: null });
  assert.deepEqual(says(), ["Helper: Read b", 0, "running"], "the model writes beside it");
  // Codex waits for its helpers by a call of its own, which says for how many.
  const codex = threadWith({ status: "inProgress", items: [ask, helper("a", "completed"), { type: "dynamicToolCall", id: "w", namespace: "", tool: "Wait for agents", arguments: {}, status: "inProgress", does: { act: "helpers", count: 3 } } as unknown as TimelineItem] }, "codex");
  assert.equal(live(codex).words, "Waiting for 3 helpers");
});

test("CONV-CHOICE-01: a line before the message that went to another model or Thinking level names what changed, from the press of Send, and stays the same row as its turn starts", () => {
  const store = createTrebellStore(), select = threadRowsSelector(THREAD);
  store.setState(withThread(store.getState(), { id: THREAD, runtime: "claude", status: { type: "idle" } }));
  const turn = (id: string, fields: Partial<TimelineTurn>, clientId: string | null = null, items: TimelineItem[] = []) => {
    store.setState(withTurnRecord(store.getState(), THREAD, { id, status: "completed", items: [], ...fields }, { ended: true, whole: true }));
    store.setState(withItems(store.getState(), THREAD, id, [{ ...ask, id: `ask-${id}`, clientId } as TimelineItem, ...items, said(`said-${id}`, "Done.", "final")], "insert"));
  };
  const lines = () => select(store.getState()).flatMap((row, index, rows) => (row.kind === "choice" ? [[row.model, row.effort, rows[index + 1]?.kind]] : []));
  turn("a", { model: "claude-sonnet-5", modelLabel: "Claude Sonnet 5", effort: "default" });
  turn("b", { model: "claude-sonnet-5", modelLabel: "Claude Sonnet 5", effort: "default" });
  assert.deepEqual(lines(), []);
  store.setState(withSendStarted(store.getState(), { clientMessageId: "c-3", threadId: THREAD, draft: { text: "And now", attachments: [], contextChips: [] }, harness: "claude", model: "claude-opus-5-5", modelLabel: "Claude Opus 5.5", effort: "high", permissionMode: "supervised", followUp: null, submissionId: null, refused: false, reason: null, unanswered: false }));
  assert.deepEqual(lines(), [["Claude Opus 5.5", "high", "message"]]);
  const sent = select(store.getState()).find(row => row.kind === "choice");
  turn("c", { model: "claude-opus-5-5", modelLabel: "Claude Opus 5.5", effort: "high" }, "c-3");
  assert.equal(select(store.getState()).find(row => row.kind === "choice"), sent, "the same row");
  // A turn the harness began by itself names no model, and one before levels were kept names none: neither is a change.
  turn("wake", {});
  turn("d", { model: "claude-opus-5-5", modelLabel: "Claude Opus 5.5" });
  turn("e", { model: "claude-opus-5-5", modelLabel: "Claude Opus 5.5", effort: "low" });
  // Codex moved this one by itself, which it says in the turn.
  turn("f", { model: "claude-haiku-5-5", modelLabel: null, effort: "low" }, null, [{ type: "notice", id: "rerouted-f", title: "Codex moved this turn.", tone: "info" }]);
  turn("g", { model: "org/claude-sonnet-5", modelLabel: null, effort: "low" });
  assert.deepEqual(lines(), [["Claude Opus 5.5", "high", "message"], [null, "low", "message"], ["claude-sonnet-5", null, "message"]]);
});

test("CONV-COMPACT-01: a compaction a send waits for, which its harness makes in a turn of its own, has one divider, that turn's, while it runs and once it is done", () => {
  const store = threadWith({ status: "completed", items: [ask, said("done", "Checked.", "final")] }, "grok");
  const dividers = () => rowsOf(store).flatMap(row => (row.kind === "compaction" ? [[row.state, row.itemKey !== null]] : []));
  const step = (state: string) => store.setState(withSendCompaction(store.getState(), "sub-1", THREAD, { state, atMs: 5 }));
  step("running");
  assert.deepEqual(dividers(), [["running", false]], "until its harness has begun");
  const compact = (status: "inProgress" | "completed") => {
    store.setState(withTurnRecord(store.getState(), THREAD, { id: "two", status, items: [] }, status === "completed" ? { ended: true, whole: true } : {}));
    store.setState(withItems(store.getState(), THREAD, "two", [{ type: "userMessage", id: "own", content: [{ type: "text", text: "/compact" }] }, { type: "contextCompaction", id: "c", status }] as TimelineItem[], "replace"));
  };
  compact("inProgress");
  assert.deepEqual(dividers(), [["running", true]]);
  compact("completed");
  step("done");
  assert.deepEqual(dividers(), [["done", true]]);
});

test("CONV-LIVE-02 k: the live line names the step of its own start a harness is on that starts with the message, then its MCP servers, until the turn has done anything", () => {
  const store = threadWith({ status: "inProgress", items: [ask] }, "claude");
  const on = (fields: Readonly<Record<string, unknown>>) => { store.setState(withPhase(store.getState(), THREAD, "one", { kind: "working", startedAtMs: 1, ...fields } as never)); return [live(store).state, live(store).words]; };
  assert.deepEqual(on({ startup: "launch" }), ["starting", "Starting Claude Code"]);
  assert.deepEqual(on({ startup: "resume" }), ["starting", "Resuming the conversation"]);
  assert.deepEqual(on({ servers: ["docs"] }), ["servers", "Starting the MCP server docs"]);
  store.setState(withItems(store.getState(), THREAD, "one", [command("tests", "inProgress")], "insert"));
  assert.equal(on({ startup: "launch" })[0], "step");
});

test("CONV-VIS-01 a and b: Hide finished steps leaves out what went through and keeps what runs or failed, Replies only the messages, the answers and the warnings, and no count changes", () => {
  const notice = (id: string, tone: "info" | "warning"): TimelineItem => ({ type: "notice", id, title: "A word of the harness.", tone }) as TimelineItem;
  const items = [ask, said("way", "Reading first.", "commentary"), command("read", "completed"), command("tests", "failed"), notice("hook", "warning"), notice("fast", "info"), said("done", "Fixed.", "final")];
  const shown = (visibility: Visibility, turn: Omit<TimelineTurn, "id">, open: boolean | null = null): string[] => {
    const store = threadWith(turn);
    const line = lineOf(store);
    if (open !== null && line) store.getState().choose(THREAD, line.key, open);
    return threadRowsSelector(THREAD, visibility)(store.getState()).map(row => ("itemKey" in row && row.itemKey ? (JSON.parse(row.itemKey) as string[])[2]! : row.kind === "turnLine" ? `line of ${String(row.steps)}` : row.kind));
  };
  const ended = { status: "completed", startedAtMs: 1, durationMs: 9, items } as Omit<TimelineTurn, "id">;
  const folded = ["ask", "line of 2", "tests", "hook", "fast", "done"];
  assert.deepEqual([shown("all", ended), shown("hideFinished", ended)], [folded, folded], "a folded turn shows no step that went through anyway");
  assert.deepEqual(shown("all", ended, true), ["ask", "line of 2", "way", "group", "tests", "hook", "fast", "done"]);
  assert.deepEqual(shown("hideFinished", ended, true), ["ask", "line of 2", "way", "tests", "hook", "fast", "done"]);
  for (const open of [null, true]) assert.deepEqual(shown("repliesOnly", ended, open), ["ask", "hook", "done"]);
  // While a turn runs its line and the live tool line show too, and with finished steps hidden the step that runs.
  const runs = { status: "inProgress", startedAtMs: 1, items: [ask, said("way", "Reading first.", "commentary"), command("read", "completed"), command("tests", "inProgress")] } as Omit<TimelineTurn, "id">;
  assert.deepEqual(shown("hideFinished", runs), ["ask", "line of 2", "way", "tests", "live"]);
  assert.deepEqual(shown("repliesOnly", runs), ["ask", "line of 2", "live"]);
});
