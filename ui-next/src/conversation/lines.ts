import { underSecond } from "../format/durations";
import { ACCESS_NAMES, nameOf, PROVIDER_NAMES } from "../format/names";
import type { TurnPhaseValue } from "../protocol/wire";
import type { ItemRecord, ItemTimes, SendRecord, TurnRecord } from "../store/records";
import { itemAt, itemTimesAt, threadOwner, turnItems, turnKey, type TrebellState } from "../store/store";
import { harnessName } from "../sidebar/rows";
import { t, type StringId } from "../strings/strings";
import { runningRetry } from "./rows";
import { helpersOf, stepOpen, stepStatus, stepWords, TOOL_KINDS, wordsText, type StepStatus, type ToolItem } from "./steps";

// What a turn's two live lines say, worked out from the store alone (PRIN-THIN-01): the working line under the person's message, which
// names the send's steps before the turn exists and becomes the fold line when the turn ends (CONV-LIVE-01, CONV-FOLD-01), and the live
// tool line at the turn's end, which says what the turn does now (CONV-LIVE-02). Each is a small value of plain fields, which a row's selector turns into one string, so a row draws again only
// when what it says changes, never for a delta that grows another row (PERF-P1). Every step a line names is one the server sent.

/** What the working line says (CONV-LIVE-01), or the fold line once the turn has ended (CONV-FOLD-01). */
export interface WorkingLine {
  readonly state: "sending" | "preparing" | "working" | "waiting" | "stopping" | "unanswered" | "ended";
  /** The send's step it names while the send prepares the turn (WIRE-SUBMIT-02), else null. */
  readonly step: string | null;
  /** How the turn ended, on the fold line. */
  readonly outcome: "finished" | "stopped" | "failed" | null;
  readonly words: string;
  /** Where its clock counts from, in the server's ms, or null for no clock. */
  readonly clockFrom: number | null;
  /** Whether its mark pulses: while the turn works, and not while the person is waited on. */
  readonly pulsing: boolean;
  /** Its right side: the turn's harness, model and access level, each only when the turn carries it. */
  readonly meta: string;
}

/** What the live tool line says (CONV-LIVE-02). */
export interface LiveLine {
  readonly state: "call" | "answering" | "retry" | "starting" | "servers" | "step" | "waiting" | "unanswered";
  /** Its words as the line shows them; a wait's are filled in with its countdown as it draws. */
  readonly words: string;
  /** Whether its words are the call's own (a command's line), shown as data, rather than the string module's. */
  readonly data: boolean;
  /** Where its clock counts from (a call's start), or null. */
  readonly clockFrom: number | null;
  /** The item a step names, its status, and how many other steps are open beside it. */
  readonly stepId: string | null;
  readonly stepStatus: StepStatus | null;
  readonly more: number;
  /** Who a wait waits on: the provider of the turn's last call, by Trebell's name for it (providerName); null for a line that is no wait. */
  readonly provider: string | null;
  /** A wait's reason, its try, its last try and when it tries again (CONV-RETRY-01). A harness that sends a request again by itself says why in its own row, so its wait has no reason here, and a time only where the harness gave one. */
  readonly reason: RetryWait["reason"] | null;
  readonly attempt: number | null;
  readonly maxAttempts: number | null;
  readonly retryAtMs: number | null;
  /** Whether its mark pulses: while the turn works, and not while the person is waited on. */
  readonly pulsing: boolean;
}

type ModelCall = Extract<TurnPhaseValue, { kind: "model-call" }>;
type RetryWait = Extract<TurnPhaseValue, { kind: "retry-wait" }>;

function harnessLabel(runtime: string | null): string {
  const name = harnessName(runtime ?? "");
  return "data" in name ? name.data : t(name.id);
}

/**
 * A provider by Trebell's short name for it, as the provider id a call's phase names it, so that a wait says who it waits on; "Your model
 * provider" for an id Trebell has no name for, or none (CONV-RETRY-01).
 */
export function providerName(provider: string | null | undefined): string {
  return t(nameOf(PROVIDER_NAMES, provider) ?? "conv.wait.someProvider");
}

const lastPart = (model: string | null | undefined): string => String(model ?? "").split("/").filter(Boolean).pop() ?? "";

/** A turn's model as it names it: its label, else the last part of its model; "" when it carries neither. */
export const turnModel = (turn: Pick<TurnRecord, "model" | "modelLabel">): string => turn.modelLabel || lastPart(turn.model);

/** The harness a thread runs on, by Trebell's name for it. */
export const harnessOf = (state: Pick<TrebellState, "threads" | "feed">, threadId: string): string => harnessLabel(threadOwner(state, threadId));

/**
 * A turn's meta (CONV-LIVE-01): its harness, model and access level, a fact the turn does not carry left out, never guessed. harness: the
 * harness a send names, else the thread's.
 */
export function turnMeta(state: Pick<TrebellState, "threads" | "feed">, threadId: string, turn: Pick<TurnRecord, "model" | "modelLabel" | "permissionProfile">, harness = harnessOf(state, threadId)): string {
  const model = turnModel(turn);
  const access = nameOf(ACCESS_NAMES, turn.permissionProfile);
  // With neither model nor access level the meta is the harness's name alone (strings.md's conv.turn.metaHarness, "{harness}"), which
  // the module does not hold as a string of its own: a string that is only a placeholder would pass any text in the strings check.
  if (!model) return access ? t("conv.turn.metaNoModel", { harness, access: t(access) }) : harness;
  if (!access) return t("conv.turn.metaNoAccess", { harness, model });
  return t("conv.turn.meta", { harness, model, access: t(access) });
}

/**
 * Whether a request of the server's waits on the person in this thread, or a step of the turn waits for its approval (CONV-REQ-01). A card
 * they may leave as it is holds nothing up, so the turn goes on beside it.
 */
function waitedOn(state: Pick<TrebellState, "requests" | "feed">, threadId: string, items: readonly ItemRecord[]): boolean {
  if (Object.values(state.requests.byId).some(request => request.threadId === threadId && (request.params as { readonly trebellOptional?: unknown } | null)?.trebellOptional !== true)) return true;
  if (state.feed.records[threadId]?.pending) return true;
  return items.some(item => TOOL_KINDS.has(item.type) && stepStatus(item as unknown as ToolItem, false) === "awaitingApproval");
}

const FOLD_WORDS: Readonly<Record<"finished" | "stopped" | "failed", readonly [StringId, StringId, StringId, StringId, StringId, StringId]>> = {
  finished: ["conv.fold.finished", "conv.fold.finishedNoSteps", "conv.fold.finishedUntimed", "conv.fold.finishedBare", "conv.fold.finishedUnderSecond", "conv.fold.finishedUnderSecondNoSteps"],
  stopped: ["conv.fold.stopped", "conv.fold.stoppedNoSteps", "conv.fold.stoppedUntimed", "conv.fold.stoppedBare", "conv.fold.stoppedUnderSecond", "conv.fold.stoppedUnderSecondNoSteps"],
  failed: ["conv.fold.failed", "conv.fold.failedNoSteps", "conv.fold.failedUntimed", "conv.fold.failedBare", "conv.fold.failedUnderSecond", "conv.fold.failedUnderSecondNoSteps"],
};

/**
 * The fold line's words (CONV-FOLD-01): how the turn ended, how long it took and how many steps it made. A turn with no measured
 * duration (durationMs missing or 0, as an imported turn has) reads without a time, and a turn of no steps has no count.
 */
export function foldWords(outcome: "finished" | "stopped" | "failed", durationMs: number | null, steps: number, duration: (ms: number) => string): string {
  const [withSteps, noSteps, untimed, bare, underWithSteps, underNoSteps] = FOLD_WORDS[outcome];
  const timed = typeof durationMs === "number" && durationMs > 0;
  // A turn of under a second has whole sentences of its own: the string module's "Under 1s" starts with a capital, as it does where it
  // stands alone in a step's tooltip, and would read "Finished in Under 1s" put inside the line (PRIN-VOICE-02).
  if (timed && underSecond(durationMs)) return steps > 0 ? t(underWithSteps, { count: steps }) : t(underNoSteps);
  if (timed && steps > 0) return t(withSteps, { duration: duration(durationMs), count: steps });
  if (timed) return t(noSteps, { duration: duration(durationMs) });
  if (steps > 0) return t(untimed, { count: steps });
  return t(bare);
}

const outcomeOf = (status: TurnRecord["status"]): "finished" | "stopped" | "failed" => (status === "completed" ? "finished" : status === "cancelled" ? "stopped" : "failed");

/** What the working line of a turn says now; steps: the turn's step count, for the fold line; duration: how a finished duration reads. */
export function workingLine(state: TrebellState, threadId: string, turn: TurnRecord, items: readonly ItemRecord[], steps: number, duration: (ms: number) => string): WorkingLine {
  const meta = turnMeta(state, threadId, turn);
  if (turn.status !== "inProgress") {
    const outcome = outcomeOf(turn.status);
    return { state: "ended", step: null, outcome, words: foldWords(outcome, turn.durationMs, steps, duration), clockFrom: null, pulsing: false, meta };
  }
  const phase = turn.phase?.kind;
  // After a Stop the line reads Stopping, its clock counted from the Stop, also once the Stop goes unanswered (CONV-STOP-01).
  if (phase === "stopping" || phase === "stop-unanswered") {
    return { state: phase === "stopping" ? "stopping" : "unanswered", step: null, outcome: null, words: t("conv.working.stopping"), clockFrom: turn.stopStartedAtMs, pulsing: true, meta };
  }
  // The clock counts from the turn's start on the server, never from the press or the page's load.
  const clockFrom = turn.startedAtMs;
  if (waitedOn(state, threadId, items)) return { state: "waiting", step: null, outcome: null, words: t("conv.working.waiting"), clockFrom, pulsing: false, meta };
  return { state: "working", step: null, outcome: null, words: t("conv.working"), clockFrom, pulsing: true, meta };
}

// A startup phase describes a real operation, never the harness's raw status or a sign-in link.
const STARTUP_WORDS = {
  check: "conv.startup.check", launch: "conv.startup.launch", initialize: "conv.startup.initialize", authenticate: "conv.startup.authenticate",
  load: "conv.startup.load", resume: "conv.startup.resume", create: "conv.startup.create", servers: "conv.startup.servers", model: "conv.startup.model",
} as const;
const startupWords = (step: unknown): StringId | null => (typeof step === "string" && Object.hasOwn(STARTUP_WORDS, step) ? STARTUP_WORDS[step as keyof typeof STARTUP_WORDS] : null);

// The steps of a send the working line names while they run, before the turn exists (WIRE-SUBMIT-02); a follow-up's queue and steer
// steps are not among them, as a follow-up has no working line of its own.
const SEND_STEPS: Readonly<Record<string, StringId>> = {
  clone: "conv.working.step.clone",
  files: "conv.working.step.files",
  compaction: "conv.working.step.compaction",
  thread: "conv.working.step.thread",
  worktree: "conv.working.step.worktree",
  checkpoint: "conv.working.step.checkpoint",
  context: "conv.working.step.context",
  goal: "conv.working.step.goal",
  turn: "conv.working.step.turn",
};

/**
 * The working line of a send whose turn has not started (CONV-LIVE-01): "Sending" from the press until the server names a step of the
 * send, then the step that runs, the one that started first when two run at once (the checkpoint and the context may), and between two
 * steps the one named last. Every step it names is one the server sent. It has no clock before the turn exists; its meta is what the
 * send names.
 */
export function sendLine(state: Pick<TrebellState, "threads" | "feed" | "submissions">, threadId: string, send: SendRecord): WorkingLine {
  const submission = send.submissionId === null ? undefined : state.submissions.byId[send.submissionId];
  const steps = (submission?.steps ?? []).filter(step => Object.hasOwn(SEND_STEPS, step.step));
  const named = steps.find(step => step.state === "running") ?? steps.at(-1);
  const words = named ? SEND_STEPS[named.step] : undefined;
  const harness = harnessLabel(send.harness);
  const meta = turnMeta(state, threadId, { model: send.model, modelLabel: send.modelLabel, permissionProfile: send.permissionMode }, harness);
  if (!named || !words) return { state: "sending", step: null, outcome: null, words: t("conv.working.sending"), clockFrom: null, pulsing: true, meta };
  const startup = named.detail?.startup;
  // A new thread's harness starts with the thread, before the window knows the thread's id; an existing one's starts with its turn.
  const starts = named.state === "running" && send.harness !== "native" && (named.step === "thread" || (named.step === "turn" && submission?.threadId === threadId));
  const operation = starts ? startupWords(startup) : null;
  return { state: "preparing", step: named.step, outcome: null, words: operation ? t(operation, { harness }) : t(words), clockFrom: null, pulsing: true, meta };
}

// The model a call names: as the turn names it when the call is to the turn's model, else as the phase names it.
const callModel = (turn: TurnRecord, call: ModelCall): string => (call.model === turn.model ? turnModel(turn) || lastPart(call.model) : lastPart(call.model));

/** When each item of a turn started and completed, by item key, as its frames said. */
type Times = Readonly<Record<string, ItemTimes>>;

const startOf = (times: Times, key: string): number | null => times[key]?.startedAtMs ?? null;

/** Whether an item is the model's text or reasoning still being written: an open segment, or a thought that has not completed. */
function writing(times: Times, key: string, item: ItemRecord, last: boolean): boolean {
  if (item.type === "textSegment") return item.phase === null && item.superseded === null;
  // A thought is done once its item/completed came, or once something started after it; with neither, it is still being written.
  if (item.type === "reasoning") return times[key]?.completedAtMs == null && last;
  return false;
}

/** Whether a thought is done (CONV-REASON-01): its turn ended, its item/completed came, or something started after it in its turn. */
export function reasoningDone(state: Pick<TrebellState, "items" | "turns">, tKey: string, key: string): boolean {
  if (state.turns.byKey[tKey]?.status !== "inProgress") return true;
  if (itemTimesAt(state, tKey, key)?.completedAtMs != null) return true;
  return turnItems(state, tKey).keys.at(-1) !== key;
}

/**
 * Whether the model's text has ended, so its last block is finished and its code blocks closed (CONV-TEXT-02, CONV-STREAM-01): its turn
 * ended, its item/completed came, or it is a segment whose phase is known, which only its completion gives (WIRE-SEGMENT-01).
 */
export function textDone(state: Pick<TrebellState, "items" | "turns">, tKey: string, key: string): boolean {
  if (state.turns.byKey[tKey]?.status !== "inProgress") return true;
  if (itemTimesAt(state, tKey, key)?.completedAtMs != null) return true;
  const item = itemAt(state, tKey, key);
  return item?.type === "textSegment" && item.phase !== null;
}

const EMPTY_LIVE: Omit<LiveLine, "pulsing" | "state" | "words"> = {
  data: false,
  clockFrom: null,
  stepId: null,
  stepStatus: null,
  more: 0,
  provider: null,
  reason: null,
  attempt: null,
  maxAttempts: null,
  retryAtMs: null,
};

/**
 * A call's words: "Calling {model}" with the call's clock, until an item of the turn that started after the call's phase (a text segment
 * or a reasoning item) is open, then "{model} is answering", the clock going on, for the rest of the call. An item whose start the window
 * has belongs to the call when it started at or after the call's phase; a resume gives no start, and then only an item still open can be
 * the running call's own.
 */
function callLine(times: Times, turn: TurnRecord, keys: readonly string[], items: readonly ItemRecord[], call: ModelCall): Omit<LiveLine, "pulsing"> {
  const model = callModel(turn, call);
  const answering = items.some((item, index) => {
    const key = keys[index] ?? "";
    const started = startOf(times, key);
    if (started === null) return writing(times, key, item, index === items.length - 1);
    return started >= call.startedAtMs && (item.type === "textSegment" || item.type === "agentMessage" || item.type === "reasoning");
  });
  return { ...EMPTY_LIVE, state: answering ? "answering" : "call", words: t(answering ? "conv.live.answering" : "conv.live.call", { model }), clockFrom: call.startedAtMs };
}

/**
 * The live line during a working phase: the step that started last among those still open (running, or waiting for its approval or to
 * start), and how many others are open beside it; with none open, the step of the phase that ended last, with its status. A step belongs
 * to the phase when it started at or after the phase's start, or, its start not known (a resume), when it comes after the turn's last
 * text or thought. Null while no step of the phase has started: the line keeps the call's words until one does.
 */
function stepLine(times: Times, keys: readonly string[], items: readonly ItemRecord[], from: number | null, folder: string | null): Omit<LiveLine, "pulsing"> | null {
  let lastWords = -1;
  items.forEach((item, index) => {
    if (item.type === "textSegment" || item.type === "agentMessage" || item.type === "reasoning") lastWords = index;
  });
  const steps: { readonly item: ToolItem; readonly key: string; readonly status: StepStatus }[] = [];
  items.forEach((item, index) => {
    if (!TOOL_KINDS.has(item.type)) return;
    const key = keys[index] ?? "";
    const started = startOf(times, key);
    const tool = item as unknown as ToolItem;
    const status = stepStatus(tool, false);
    // An external tool can still be running while the harness writes more text. Only a finished step
    // gives way to the next stretch. No provider clock is inferred from the step's position.
    if (from === null) {
      if (!stepOpen(status) && index < lastWords) return;
    } else if (started === null ? index < lastWords : started < from) return;
    steps.push({ item: tool, key, status });
  });
  if (steps.length === 0) return null;
  const open = steps.filter(step => stepOpen(step.status));
  // A list position cannot be compared to a timestamp. Use the server's order if any time is missing.
  const choices = open.length > 0 ? open : steps;
  const at = (step: (typeof steps)[number]) => open.length > 0 ? startOf(times, step.key) : times[step.key]?.completedAtMs;
  const timed = choices.every(step => at(step) != null);
  const named = choices.reduce((best, step) => !timed || Number(at(step)) >= Number(at(best)) ? step : best);
  // Nothing is open but helpers at work, so the model waits for them.
  const waits = open.length > 0 && open.every(step => step.status === "running" && helpersOf(step.item) > 0) && !items.some((item, index) => writing(times, keys[index] ?? "", item, index === items.length - 1));
  if (waits) {
    const count = open.reduce((sum, step) => sum + helpersOf(step.item), 0);
    return { ...EMPTY_LIVE, state: "step", words: t("conv.live.helpers", { count }), stepId: String(named.item["id"] ?? ""), stepStatus: named.status };
  }
  const words = stepWords(named.item, folder);
  return {
    ...EMPTY_LIVE,
    state: "step",
    words: wordsText(words),
    data: words.kind === "data",
    stepId: String(named.item["id"] ?? ""),
    stepStatus: named.status,
    more: open.length > 0 ? open.length - 1 : 0,
  };
}

/** The wait's words by its reason (CONV-RETRY-01), filled in with the provider's name and the countdown as the line draws. */
export const WAIT_WORDS: Readonly<Record<RetryWait["reason"], StringId>> = {
  "rate-limit": "conv.wait.rateLimit",
  network: "conv.wait.network",
  server: "conv.wait.server",
  provider: "conv.wait.provider",
};

/** What the live tool line of a running turn says now (CONV-LIVE-02). */
export function liveLine(state: TrebellState, threadId: string, turn: TurnRecord, keys: readonly string[], items: readonly ItemRecord[]): LiveLine {
  const pulsing = !waitedOn(state, threadId, items);
  const phase = turn.phase;
  if (phase?.kind === "stop-unanswered") {
    // The server's wait before it called the Stop unanswered, from the Stop's start, else its 15 s (src/agent-relay.mjs stopConfirmMs).
    const waited = turn.stopStartedAtMs === null ? 15 : Math.max(1, Math.round((phase.startedAtMs - turn.stopStartedAtMs) / 1000));
    return { ...EMPTY_LIVE, state: "unanswered", words: t("conv.stop.unanswered", { harness: harnessOf(state, threadId), count: waited }), pulsing };
  }
  // After a Stop the line says what it said before, until the turn ends.
  const work = phase === null || phase.kind === "stopping" ? turn.workPhase : phase;
  if (work?.kind === "retry-wait") {
    // Native sends the same call again, so a wait is on the provider of the turn's last call; a window that saw no call of the turn (it
    // opened the thread during the wait) knows of none.
    const provider = providerName(turn.callPhase?.kind === "model-call" ? turn.callPhase.provider : null);
    return { ...EMPTY_LIVE, state: "retry", words: "", provider, reason: work.reason, attempt: work.attempt, maxAttempts: work.maxAttempts, retryAtMs: work.retryAtMs, pulsing };
  }
  const retry = runningRetry(turn);
  if (retry) return { ...EMPTY_LIVE, state: "retry", words: retry.connection ? t("conv.live.connection", { harness: harnessOf(state, threadId) }) : t("conv.live.retry"), retryAtMs: retry.retryAtMs, pulsing };
  const { times } = turnItems(state, turnKey(threadId, turn.id));
  const owner = threadOwner(state, threadId);
  if (work?.kind === "working" || (!work && owner !== null && owner !== "native")) {
    const step = stepLine(times, keys, items, work?.startedAtMs ?? null, state.threads.byId[threadId]?.cwd ?? null);
    // The person is asked and nothing of the turn's is open: what it did last is not what it does now.
    if (!pulsing && !(step?.stepStatus && stepOpen(step.stepStatus))) return { ...EMPTY_LIVE, state: "waiting", words: t("conv.working.waiting"), pulsing };
    if (step) return { ...step, pulsing };
  }
  // Nothing of the turn's has come yet, and its harness names the MCP servers it still starts, or the step of its own start it is on.
  const before = work?.kind === "working" && !items.some(item => item.type !== "userMessage" && item.type !== "notice") ? work : null;
  const servers = before?.servers ?? [], starts = startupWords(before?.startup);
  if (starts) return { ...EMPTY_LIVE, state: "starting", words: t(starts, { harness: harnessLabel(owner) }), pulsing };
  if (servers.length > 0) return { ...EMPTY_LIVE, state: "servers", words: t("conv.live.servers", { count: servers.length, names: servers.join(", ") }), pulsing };
  const call = work?.kind === "model-call" ? work : turn.callPhase?.kind === "model-call" ? turn.callPhase : null;
  if (call) return { ...callLine(times, turn, keys, items, call), pulsing };
  // A turn whose call the window never saw (opened during its tools, before any of them started) names its model at work.
  const model = turnModel(turn);
  return { ...EMPTY_LIVE, state: "answering", words: model ? t("conv.live.answering", { model }) : t("conv.working"), pulsing };
}
