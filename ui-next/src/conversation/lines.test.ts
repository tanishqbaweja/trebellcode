import assert from "node:assert/strict";
import test from "node:test";
import { durationText } from "../format/durations";
import { CONVERSATION_SEQUENCES, type ConversationSequenceName } from "../player/conversation-sequences";
import { FramePlayer, type FrameSequence } from "../player/frame-player";
import { answer, modelCall, ms, newestTurns, phase, thread, THREAD, TIMELINE_FEATURES, turn } from "../player/sequences";
import type { ItemRecord } from "../store/records";
import { createTrebellStore, turnItemList, turnItems, turnKey, type TrebellStore } from "../store/store";
import { withItems, withPhase, withThread, withTurnRecord } from "../store/timeline";
import { foldWords, liveLine, providerName, sendLine, workingLine, type LiveLine, type WorkingLine } from "./lines";
import { threadRowsSelector } from "./rows";

// What a turn's working line and live tool line say (lines.ts), at each step of the conversation's sequences, played into a store as the
// gallery's conversation page plays them (CONV-LIVE-01, CONV-LIVE-02, CONV-FOLD-01).

const settle = (): Promise<void> => new Promise(resolve => setImmediate(resolve));

interface Lines {
  readonly working: WorkingLine;
  readonly live: LiveLine | null;
}

function linesOf(store: TrebellStore, turnId: string): Lines {
  const state = store.getState();
  const tKey = turnKey(THREAD, turnId);
  const turn = state.turns.byKey[tKey];
  assert.ok(turn, `the store holds ${turnId}`);
  const { keys } = turnItems(state, tKey);
  const items = turnItemList(state, tKey);
  const line = threadRowsSelector(THREAD)(state).find(row => row.kind === "turnLine" && row.turnId === turnId);
  const steps = line?.kind === "turnLine" ? line.steps : 0;
  return { working: workingLine(state, THREAD, turn, items, steps, durationText), live: turn.status === "inProgress" ? liveLine(state, THREAD, turn, keys, items) : null };
}

/** The lines of a turn after each step of a sequence (one of the conversation's by name), by the step's time (the last step at a time wins). */
async function linesThrough(name: ConversationSequenceName | FrameSequence, turnId: string): Promise<(at: number) => Lines> {
  const sequence = typeof name === "string" ? CONVERSATION_SEQUENCES[name].live : name;
  const store = createTrebellStore();
  const frames: (() => void)[] = [];
  const player = new FramePlayer({ store, sequence, newestTurnsOnOpen: true, schedule: run => frames.push(run), cancel: () => {} });
  const seen = new Map<number, Lines>();
  while (player.step()) {
    await settle();
    for (const run of frames.splice(0)) run();
    const step = sequence[player.position - 1];
    if (step && store.getState().turns.byKey[turnKey(THREAD, turnId)]) seen.set(step.at, linesOf(store, turnId));
  }
  return at => {
    const lines = seen.get(at);
    assert.ok(lines, `the sequence has a step at ${String(at)}`);
    return lines;
  };
}

test("CONV-LIVE-01 b: before its turn exists, a send's working line reads Sending from the press, then each step of the send from its event, the checkpoint while it runs and the context while it runs, with no clock", async () => {
  const sequence = CONVERSATION_SEQUENCES.liveTurn.live;
  const store = createTrebellStore();
  const frames: (() => void)[] = [];
  const player = new FramePlayer({ store, sequence, newestTurnsOnOpen: true, schedule: run => frames.push(run), cancel: () => {} });
  const seen = new Map<number, string>();
  while (player.step()) {
    await settle();
    for (const run of frames.splice(0)) run();
    const step = sequence[player.position - 1];
    const state = store.getState();
    const line = threadRowsSelector(THREAD)(state).find(row => row.kind === "turnLine" && row.sendId === "c-20");
    const send = state.sends.byClientId["c-20"];
    if (step && line && send) {
      const said = sendLine(state, THREAD, send);
      seen.set(step.at, `${said.state} ${String(said.step)} ${said.words} ${String(said.clockFrom)} ${said.meta}`);
    }
  }
  assert.deepEqual(Object.fromEntries(seen), {
    50: "sending null Sending null Trebell Native, gpt-5.6, Supervised",
    60: "sending null Sending null Trebell Native, gpt-5.6, Supervised",
    100: "preparing checkpoint Saving a checkpoint null Trebell Native, gpt-5.6, Supervised",
    101: "preparing checkpoint Saving a checkpoint null Trebell Native, gpt-5.6, Supervised",
    400: "preparing context Reading the repository null Trebell Native, gpt-5.6, Supervised",
    700: "preparing context Reading the repository null Trebell Native, gpt-5.6, Supervised",
    705: "preparing turn Starting the turn null Trebell Native, gpt-5.6, Supervised",
  });
});

test("CONV-LIVE-01: a harness's start names only actual operations, with a new thread and with an open one's turn, without a turn clock or raw process text", () => {
  const state = createTrebellStore().getState();
  const send = { clientMessageId: "message", threadId: THREAD, draft: { text: "Check", attachments: [], contextChips: [] }, harness: "cursor", model: "parser-fast", modelLabel: "Parser Fast", permissionMode: "supervised", followUp: null, submissionId: "s", refused: false, reason: null, unanswered: false };
  const line = (startup: unknown, harness = "cursor", step = "turn", status = "running", threadId: string | null = THREAD) => {
    const sub = { id: "s", threadId, turnId: null, state: "running" as const, steps: [{ step, state: status, detail: { startup } }], draft: null, failure: null };
    return sendLine({ ...state, submissions: { byId: { s: sub } } }, THREAD, { ...send, harness });
  };
  for (const [step, words] of Object.entries({
    check: "Checking Cursor", launch: "Starting Cursor", initialize: "Connecting to Cursor", authenticate: "Signing in to Cursor",
    load: "Loading the conversation", resume: "Resuming the conversation", create: "Starting a new session", model: "Setting the model",
  })) {
    assert.deepEqual(line(step), { state: "preparing", step: "turn", outcome: null, words, clockFrom: null, pulsing: true, meta: "Cursor, Parser Fast, Supervised" });
  }
  for (const unknown of ["arbitrary process text", "constructor", "__proto__", null, { operation: "load" }, ["load"]]) {
    assert.equal(line(unknown).words, "Starting the turn");
  }
  assert.equal(line("launch", "claude", "thread", "running", null).words, "Starting Claude Code", "a new thread has no id yet");
  assert.equal(line("launch", "opencode").words, "Starting OpenCode");
  assert.equal(line("launch", "native", "thread", "running", null).words, "Creating the thread");
  assert.equal(line("load", "native").words, "Starting the turn");
  assert.equal(line("load", "cursor", "context").words, "Reading the repository");
  assert.equal(line("load", "cursor", "turn", "done").words, "Starting the turn");
  assert.equal(line("load", "cursor", "turn", "running", "another-thread").words, "Starting the turn");
});

test("CONV-LIVE-01 a and d: a running turn's working line reads Working with the turn's clock, its mark pulsing, and names the turn's harness, model and access level", async () => {
  const at = await linesThrough("toolTurn", "tu-1");
  assert.deepEqual(at(110).working, { state: "working", step: null, outcome: null, words: "Working", clockFrom: ms(100), pulsing: true, meta: "Trebell Native, GPT-5.6, Supervised" });
});

test("CONV-LIVE-01 d: the next turn, sent after a switch of model and access level, names its own", async () => {
  const at = await linesThrough("clock", "tu-2");
  assert.equal(at(50).working.meta, "Trebell Native, GPT-5.6 mini, Auto-accept edits");
  const first = await linesThrough("clock", "tu-1");
  assert.equal(first(20).working.meta, "Trebell Native, GPT-5.6, Supervised");
  // The clock counts from the turn's start on the server, given in its turn/started.
  assert.equal(first(20).working.clockFrom, ms(7000));
});

// External sessions can provide tool items and text but no model-call phase. The items are evidence of work,
// not of a particular model call, start time or provider. Native continues to follow its own phases.
function observedTurn(runtime: string) {
  const store = createTrebellStore();
  const status = { type: "active" as const, activeFlags: [] };
  store.setState(withThread(store.getState(), { id: THREAD, runtime, status }));
  store.setState(withTurnRecord(store.getState(), THREAD, { id: "outside", status: "inProgress", permissionProfile: "read-only", items: [] }));
  const rows = threadRowsSelector(THREAD);
  const changing = (id: string, status: "inProgress" | "completed" | "awaitingApproval", startedAtMs?: number) => {
    store.setState(withItems(store.getState(), THREAD, "outside", [{ type: "commandExecution", id, command: `check ${id}`, status, startedAtMs }], "replace", { readStarts: true }));
  };
  return { store, changing, rows: () => rows(store.getState()), lines: () => linesOf(store, "outside") };
}

test("CONV-LIVE-01: an external turn with access but no model still names the access it actually ran with", () => {
  assert.equal(observedTurn("cursor").lines().working.meta, "Cursor, Read only");
});

test("CONV-LIVE-02: concurrent relay calls stay visible through later text, a fold, completion and Stop with no model phase", () => {
  const { store, changing, rows, lines } = observedTurn("opencode");
  const live = () => rows().filter(row => row.kind === "live");
  assert.equal(live().length, 0, "no phase or tool yet");
  changing("first", "inProgress", ms(20));
  const key = live()[0]?.key;
  assert.ok(key, "the first tool supplies a live row");
  changing("second", "awaitingApproval");
  store.setState(withItems(store.getState(), THREAD, "outside", [{ type: "textSegment", id: "words", phase: null, text: "Looking.", reply: null, superseded: null }], "insert"));
  const line = rows().find(row => row.kind === "turnLine");
  assert.ok(line);
  store.getState().choose(THREAD, line.key, false);
  assert.deepEqual(live().map(row => row.key), [key]);
  assert.equal(rows().at(-1)?.kind, "live");
  assert.deepEqual([lines().live?.stepId, lines().live?.more, lines().live?.pulsing, lines().live?.clockFrom], ["second", 1, false, null]);
  changing("second", "completed");
  assert.deepEqual([lines().live?.words, lines().live?.more, lines().live?.pulsing], ["check first", 0, true]);
  store.setState(withPhase(store.getState(), THREAD, "outside", { kind: "stopping", startedAtMs: ms(45) }));
  assert.equal(lines().live?.stepId, "first");
  store.setState(withTurnRecord(store.getState(), THREAD, { id: "outside", status: "cancelled", items: [] }, { ended: true }));
  assert.deepEqual(live(), []);
});

test("CONV-LIVE-02 h: while the person is asked something and no step is open, the live line waits for them as the working line does, and names the step that waits for its approval", () => {
  const { store, changing, lines } = observedTurn("codex");
  changing("done", "completed", ms(20));
  assert.deepEqual([lines().live?.words, lines().live?.pulsing], ["check done", true]);
  const asked = (waiting: boolean) => store.setState(state => ({ feed: { ...state.feed, records: { ...state.feed.records, [THREAD]: { ...state.feed.records[THREAD], id: THREAD, harness: "codex", pending: waiting ? "question" : null } } } }) as unknown as Partial<typeof state>);
  asked(true);
  assert.deepEqual([lines().live?.state, lines().live?.words, lines().live?.stepId, lines().live?.pulsing, lines().working.words], ["waiting", "Waiting for you", null, false, "Waiting for you"]);
  changing("ask", "awaitingApproval", ms(30));
  assert.deepEqual([lines().live?.state, lines().live?.words, lines().live?.stepStatus], ["step", "check ask", "awaitingApproval"]);
  // A step that runs beside the question still runs.
  changing("ask", "inProgress", ms(30));
  assert.deepEqual([lines().live?.state, lines().live?.words], ["step", "check ask"]);
  changing("ask", "completed", ms(30));
  asked(false);
  assert.deepEqual([lines().live?.words, lines().live?.pulsing], ["check ask", true]);
  // A card the person may leave holds nothing up.
  const card = (params: Record<string, unknown>) => store.setState({ requests: { byId: { "agent-1": { id: "agent-1", method: "item/tool/requestApproval", threadId: THREAD, params } } } } as unknown as Partial<ReturnType<typeof store.getState>>);
  card({ trebellOptional: true });
  assert.deepEqual([lines().working.words, lines().live?.words, lines().live?.pulsing], ["Working", "check ask", true]);
  card({});
  assert.deepEqual([lines().working.words, lines().live?.words], ["Waiting for you", "Waiting for you"]);
});

test("CONV-LIVE-02: a relay's completed step yields to later words, without a made-up model clock", () => {
  const { store, changing, rows, lines } = observedTurn("claude");
  changing("test", "completed", ms(20));
  assert.equal(rows().at(-1)?.kind, "live");
  assert.deepEqual([lines().live?.stepId, lines().live?.stepStatus], ["test", "done"]);
  store.setState(withItems(store.getState(), THREAD, "outside", [{ type: "textSegment", id: "reply", phase: null, text: "Done.", reply: null, superseded: null }], "insert"));
  assert.equal(rows().at(-1)?.kind, "live");
  assert.deepEqual([lines().live?.stepId, lines().live?.clockFrom], [null, null]);
});

test("CONV-LIVE-02: a Native command before its phase never invents an extra live row", () => {
  const { changing, rows } = observedTurn("native");
  changing("test", "inProgress");
  assert.equal(rows().some(row => row.kind === "live"), false);
});

test("CONV-LIVE-02 a: a call's line reads Calling GPT-5.6 with the call's clock, then GPT-5.6 is answering once its text starts to come, the clock going on", async () => {
  const at = await linesThrough("toolTurn", "tu-1");
  assert.deepEqual([at(110).live?.state, at(110).live?.words, at(110).live?.clockFrom], ["call", "Calling GPT-5.6", ms(110)]);
  assert.deepEqual([at(2110).live?.state, at(2110).live?.words, at(2110).live?.clockFrom], ["answering", "GPT-5.6 is answering", ms(110)], "a segment started with no text yet is open: the call answers");
  assert.deepEqual([at(2120).live?.state, at(2120).live?.words, at(2120).live?.clockFrom], ["answering", "GPT-5.6 is answering", ms(110)]);
});

test("CONV-LIVE-02 c: during working the line names the running step in its words with its running status and no clock, then the step ended last with its status until the next phase", async () => {
  const at = await linesThrough("toolTurn", "tu-1");
  // The working phase before its first step's start keeps the call's words.
  assert.equal(at(2210).live?.words, "GPT-5.6 is answering");
  assert.deepEqual([at(2220).live?.state, at(2220).live?.words, at(2220).live?.stepStatus, at(2220).live?.clockFrom], ["step", "Looked for slugify in src", "running", null]);
  assert.deepEqual([at(2300).live?.words, at(2300).live?.stepStatus], ["Looked for slugify in src", "done"]);
  assert.deepEqual([at(3070).live?.words, at(3070).live?.data, at(3070).live?.stepStatus, at(3070).live?.clockFrom], ["npm test", true, "running", null]);
  assert.deepEqual([at(4070).live?.words, at(4070).live?.stepStatus], ["npm test", "running"], "the command's output does not change the line");
  assert.deepEqual([at(5100).live?.words, at(5100).live?.stepStatus], ["npm test", "done"]);
  assert.deepEqual([at(5300).live?.words, at(5300).live?.stepStatus], ["npm run lint", "failed"]);
  assert.deepEqual([at(5310).live?.state, at(5310).live?.words], ["call", "Calling GPT-5.6"]);
});

test("CONV-LIVE-02 d: of three reads run side by side, the line names the one that started last and how many more are open, the count going down as each ends", async () => {
  const at = await linesThrough("parallel", "tu-1");
  assert.deepEqual([at(512).live?.words, at(512).live?.more, at(512).live?.stepId], ["Read src/parser.mjs", 2, "call_p3"]);
  assert.deepEqual([at(600).live?.words, at(600).live?.more], ["Read src/parser.mjs", 1]);
  assert.deepEqual([at(700).live?.words, at(700).live?.more], ["Read src/parser.mjs", 0]);
  assert.deepEqual([at(800).live?.words, at(800).live?.more, at(800).live?.stepStatus], ["Read src/parser.mjs", 0, "done"], "none open: the step that ended last, done");
});

test("CONV-LIVE-01 e, CONV-LIVE-02 e: while a write waits on its approval the working line reads Waiting for you, its clock running and its mark at rest, and the live tool line names the write waiting", async () => {
  const at = await linesThrough("parallel", "tu-1");
  assert.deepEqual([at(1020).working.state, at(1020).working.words, at(1020).working.pulsing, at(1020).working.clockFrom], ["waiting", "Waiting for you", false, ms(100)]);
  assert.deepEqual([at(1020).live?.words, at(1020).live?.stepStatus, at(1020).live?.pulsing], ["Write w3.txt", "awaitingApproval", false]);
  assert.deepEqual([at(3100).working.state, at(3100).live?.words, at(3100).live?.stepStatus, at(3100).live?.pulsing], ["working", "Wrote w3.txt", "done", true]);
});

test("CONV-FOLD-01 a, c and e, CONV-STEP-03 b: the fold line says how the turn ended, how long it took and how many steps it made, a declined step not counted as failed", async () => {
  const tools = await linesThrough("toolTurn", "tu-1");
  assert.deepEqual(tools(6000).working, { state: "ended", step: null, outcome: "finished", words: "Finished in 6s, 6 steps", clockFrom: null, pulsing: false, meta: "Trebell Native, GPT-5.6, Supervised" });
  const parallel = await linesThrough("parallel", "tu-1");
  assert.equal(parallel(5000).working.words, "Finished in 5s, 5 steps");
  const rows = threadRowsSelector(THREAD);
  const store = createTrebellStore();
  const player = new FramePlayer({ store, sequence: CONVERSATION_SEQUENCES.folds.live, newestTurnsOnOpen: true, schedule: run => (run(), null), cancel: () => {} });
  while (player.step()) await settle();
  const said = (turnId: string): string => linesOf(store, turnId).working.words;
  const line = (turnId: string) => rows(store.getState()).find(row => row.kind === "turnLine" && row.turnId === turnId);
  assert.equal(said("tu-1"), "Finished in 3m 4s, 9 steps");
  const first = line("tu-1");
  assert.ok(first?.kind === "turnLine");
  assert.deepEqual([first.steps, first.failed], [9, 1], "9 steps, the failed npm test counted, the declined write not");
  assert.equal(said("import-f1"), "Finished, 2 steps", "an imported turn has no measured time");
  assert.equal(said("tu-5"), "Failed in 3s, 2 steps");
});

test("CONV-FOLD-01 b, CONV-STEP-03 c: a turn stopped after 52 s with four steps reads Stopped in 52s, 4 steps, its cut-off command stopped", async () => {
  const at = await linesThrough("stopped", "tu-2");
  assert.deepEqual([at(54_000).working.outcome, at(54_000).working.words], ["stopped", "Stopped in 52s, 4 steps"]);
  // A turn that ended while its command still read running: the command reads done (CONV-STEP-03 d), and a stopped one stopped.
  const first = await linesThrough("stopped", "tu-1");
  assert.equal(first(1300).working.words, "Finished in 1s, 1 step");
});

test("CONV-FOLD-01, PRIN-VOICE-02 b: a turn that ended in under a second reads under 1s inside its fold line, in lower case as the sentence goes on, and one of a second reads 1s", async () => {
  // The turn ends' sequence: a refused turn failed after 300 ms, a turn with commentary alone completed after 200 ms, and the person
  // stopped one after 250 ms, none of them with a step.
  assert.equal((await linesThrough("turnEnds", "tu-20"))(400).working.words, "Failed in under 1s");
  assert.equal((await linesThrough("turnEnds", "tu-22"))(900).working.words, "Finished in under 1s");
  assert.equal((await linesThrough("turnEnds", "tu-24"))(1850).working.words, "Stopped in under 1s");
  assert.equal(foldWords("finished", 400, 2, durationText), "Finished in under 1s, 2 steps");
  assert.equal(foldWords("failed", 999, 1, durationText), "Failed in under 1s, 1 step");
  assert.equal(foldWords("stopped", 1, 3, durationText), "Stopped in under 1s, 3 steps");
  assert.equal(foldWords("finished", 1000, 1, durationText), "Finished in 1s, 1 step");
});

test("CONV-LIVE-01, CONV-LIVE-02: after a Stop the working line reads Stopping with a clock from the Stop and the live tool line names what it named before, until the Stop goes unanswered", async () => {
  const at = await linesThrough("stopping", "tu-1");
  assert.deepEqual([at(1310).working.state, at(1310).working.words, at(1310).working.clockFrom], ["stopping", "Stopping", ms(1310)]);
  assert.deepEqual([at(1310).live?.state, at(1310).live?.words], ["step", "npm run test:long"]);
  assert.deepEqual([at(16_310).working.state, at(16_310).working.words, at(16_310).working.clockFrom], ["unanswered", "Stopping", ms(1310)]);
  assert.equal(at(16_310).live?.state, "unanswered");
  assert.equal(at(16_310).live?.words, "Trebell Native has not stopped this turn 15 seconds after Stop. Force stop ends the turn and closes its session, and your next message starts it again.");
  assert.equal(at(17_000).live, null, "the live tool line goes at the turn's end");
});

test("CONV-LIVE-02 f, CONV-STEP-01 e: a thread opened while its command runs names that command at once, from the resume", async () => {
  const at = await linesThrough("resumedRunning", "tu-1");
  assert.deepEqual([at(3).live?.state, at(3).live?.words, at(3).live?.stepStatus], ["step", "npm test", "running"]);
  assert.deepEqual([at(500).live?.words, at(500).live?.stepStatus], ["npm test", "done"]);
});

test("CONV-RETRY-01 a (the live tool line's part): a wait names the provider it waits on, its reason, its try and when it tries again, and the call sent again names the call", async () => {
  const at = await linesThrough("waits", "tu-1");
  const wait = at(300).live;
  assert.deepEqual([wait?.state, wait?.provider, wait?.reason, wait?.attempt, wait?.maxAttempts, wait?.retryAtMs], ["retry", "OpenAI", "rate-limit", 1, 4, ms(4300)]);
  assert.deepEqual([at(4300).live?.state, at(4300).live?.words, at(4300).live?.provider], ["call", "Calling GPT-5.6", null]);
});

test("CONV-RETRY-01 a (who it waits on): a wait names the provider of its turn's last call by Trebell's name for it, xAI as xAI writes it, and Your model provider for a provider Trebell has no name for", async () => {
  const openai = await linesThrough("waits", "tu-1");
  assert.equal(openai(4400).live?.provider, "OpenAI", "the network's wait keeps the call's provider, though its words do not name one");
  const xai = await linesThrough("waits", "tu-2");
  assert.deepEqual([xai(7400).live?.state, xai(7400).live?.reason, xai(7400).live?.provider], ["retry", "server", "xAI"]);
  assert.deepEqual([xai(11_400).live?.state, xai(11_400).live?.words], ["call", "Calling Grok 4.7"]);
  const unnamed = await linesThrough("waits", "tu-3");
  assert.deepEqual([unnamed(12_400).live?.state, unnamed(12_400).live?.reason, unnamed(12_400).live?.provider], ["retry", "provider", "Your model provider"]);
});

test("CONV-RETRY-01: the providers Trebell Native calls read by Trebell's short names for them, and any other id as Your model provider", () => {
  const ids = ["openai", "anthropic", "gemini", "xai", "meta", "agentrouter", "justworker", "hcnsec", "vyceai"];
  assert.deepEqual(ids.map(providerName), ["OpenAI", "Anthropic", "Google Gemini", "xAI", "Meta", "AgentRouter", "JustWorker.icu", "HCNSec.cn", "VyceAi"]);
  for (const id of ["lab-gateway", "", null, undefined, "constructor", "toString"]) assert.equal(providerName(id), "Your model provider", String(id));
});

test("CONV-RETRY-01: every provider the server can call has Trebell's short name, so a wait on one never reads Your model provider", async () => {
  const { MODEL_PROVIDERS } = (await import("../../../src/provider-manager.mjs")) as { MODEL_PROVIDERS: Readonly<Record<string, unknown>> };
  assert.ok(Object.keys(MODEL_PROVIDERS).length >= 9, "the server's providers are read");
  assert.deepEqual(Object.keys(MODEL_PROVIDERS).filter(id => providerName(id) === providerName(null)), [], "providers with no short name");
});

test("CONV-RETRY-01: a thread opened while its turn waits reads Your model provider, as the window saw no call of the turn, and names the provider once the call is sent again", async () => {
  const message = { type: "userMessage", id: "user-tu-1", clientId: "c-1", content: [{ type: "text", text: "Fix the offsets" }] };
  const waiting = { ...turn("tu-1", -3000, [message], { modelLabel: "GPT-5.6" }), phase: { kind: "retry-wait", reason: "rate-limit", attempt: 1, maxAttempts: 4, retryAtMs: ms(1000), startedAtMs: ms(-1000) } };
  const sequence: FrameSequence = [
    { at: 0, connection: "ready", features: TIMELINE_FEATURES, serverNowMs: ms(0) },
    { at: 1, show: THREAD },
    answer(2, { method: "thread/resume", params: { threadId: THREAD }, result: { thread: thread("active"), turnsBackwardsCursor: null, itemsBackwardsCursor: null, liveTurn: waiting } }),
    newestTurns(3, [{ ...waiting, itemsView: "full" }]),
    modelCall(1000, "tu-1", 1),
    phase(1200, "tu-1", { kind: "retry-wait", reason: "server", attempt: 2, maxAttempts: 4, retryAtMs: ms(5200) }),
  ];
  const at = await linesThrough(sequence, "tu-1");
  assert.deepEqual([at(3).live?.state, at(3).live?.reason, at(3).live?.provider], ["retry", "rate-limit", "Your model provider"]);
  assert.deepEqual([at(1200).live?.state, at(1200).live?.reason, at(1200).live?.provider], ["retry", "server", "OpenAI"]);
});

test("CONV-RETRY-01 b (the live tool line's part): a network failure's wait names its reason, its try and when it tries again, and the turn goes on once the call gets through", async () => {
  const at = await linesThrough("waits", "tu-1");
  const wait = at(4400).live;
  assert.deepEqual([wait?.state, wait?.reason, wait?.attempt, wait?.maxAttempts, wait?.retryAtMs], ["retry", "network", 2, 4, ms(6400)]);
  assert.deepEqual([at(6400).live?.state, at(6400).live?.words], ["call", "Calling GPT-5.6"]);
  assert.deepEqual([at(6910).live?.state, at(6910).live?.words], ["answering", "GPT-5.6 is answering"]);
  assert.equal(at(7100).live, null, "the live tool line goes at the turn's end");
  assert.deepEqual([at(7100).working.state, at(7100).working.outcome], ["ended", "finished"]);
});

test("CONV-LIVE-02 a (the model it names): a call to the turn's model reads as the turn names it", async () => {
  const at = await linesThrough("reasoning", "tu-1");
  assert.equal(at(110).live?.words, "Calling Claude Opus 4.8");
  assert.equal(at(500).live?.words, "Claude Opus 4.8 is answering", "the call answers once its thought is open");
  assert.equal(at(2200).live?.words, "Claude Opus 4.8 is answering", "and goes on answering to the call's end");
});
