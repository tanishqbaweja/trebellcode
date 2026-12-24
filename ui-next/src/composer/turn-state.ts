import { isProposal, isTextItem } from "../protocol/wire";
import { openingClientId, turnItems, turnKey, type TrebellState } from "../store/store";

// What the composer reads of its thread from the store (CONV-STOP-01, COMPOSER-SEND-01, COMPOSER-FOLLOW-01, COMPOSER-CONTEXT-01): whether
// the thread's turn runs or stops and which send started it, whether a send of this window to it is on its way before its turn starts
// and how it went, and whether its context is being compacted; and the keys of the Stop its button stands for. Each gives a plain value,
// so a composer that selects it draws again only when it changes, never for a streamed delta.

/** The key of the thread's newest turn, when that turn is still running. */
function runningTurnKey(state: TrebellState, threadId: string | null): string | null {
  if (threadId === null) return null;
  const keys = state.turns.byThread[threadId];
  const key = keys?.[keys.length - 1];
  return key !== undefined && state.turns.byKey[key]?.status === "inProgress" ? key : null;
}

/** The thread's newest turn, when it is still running. */
function runningTurn(state: TrebellState, threadId: string | null) {
  const key = runningTurnKey(state, threadId);
  return key === null ? null : (state.turns.byKey[key] ?? null);
}

/**
 * The thread's turn: running while its newest turn is in progress, and stopping once the server took its Stop (the turn's stopping
 * phase, an unanswered Stop's, or the feed record's run), until it ends (WIRE-PHASE-02, WIRE-FEED-03).
 */
export function composerTurn(state: TrebellState, threadId: string | null): "none" | "running" | "stopping" {
  const turn = runningTurn(state, threadId);
  if (!turn || threadId === null) return "none";
  const stopping = turn.phase?.kind === "stopping" || turn.phase?.kind === "stop-unanswered" || state.feed.records[threadId]?.run === "stopping";
  return stopping ? "stopping" : "running";
}

/**
 * The id of the thread's last turn when the person can carry it on (COMPOSER-CONTINUE-01), or null: it was stopped or failed, no send of
 * theirs waits behind it, and it was more than a compaction of its harness's own. A turn read from another app's history has nothing here to
 * go on with.
 */
export function turnToContinue(state: TrebellState, threadId: string | null): string | null {
  const tKey = threadId === null ? undefined : state.turns.byThread[threadId]?.at(-1);
  const turn = tKey === undefined ? undefined : state.turns.byKey[tKey];
  if (!turn || tKey === undefined || (turn.status !== "cancelled" && turn.status !== "failed") || turn.id.startsWith("import-")) return null;
  const { keys, byKey } = turnItems(state, tKey);
  if (keys.length > 0 && keys.every(key => byKey[key]?.type === "contextCompaction")) return null;
  return composerSendId(state, threadId) === null ? turn.id : null;
}

// What can stand after a plan without being work on it.
const NO_WORK: ReadonlySet<string> = new Set(["reasoning", "notice", "context", "contextCompaction", "question"]);

/**
 * The id of the thread's last turn when it ended with a plan its harness proposes (CONV-PROPOSAL-01), or null: the agent has done nothing
 * after the plan, and no message of the person's waits behind it.
 */
export function turnToCarryOut(state: TrebellState, threadId: string | null): string | null {
  const tKey = threadId === null ? undefined : state.turns.byThread[threadId]?.at(-1);
  const turn = tKey === undefined ? undefined : state.turns.byKey[tKey];
  if (!turn || tKey === undefined || turn.status !== "completed" || turn.id.startsWith("import-")) return null;
  const { keys, byKey } = turnItems(state, tKey);
  const items = keys.flatMap(key => byKey[key] ?? []);
  const plan = items.findLastIndex(isProposal);
  if (plan < 0 || !items.slice(plan + 1).every(item => isTextItem(item) || NO_WORK.has(item.type))) return null;
  return composerSendId(state, threadId) === null ? turn.id : null;
}

/** The id of the thread's running turn, or null: a Stop pressed is the Stop of that turn. */
export function composerTurnId(state: TrebellState, threadId: string | null): string | null {
  return runningTurn(state, threadId)?.id ?? null;
}

// The turns of a thread whose message carries a client id, by that id: a send's turn is in the store once its message is.
function turnsByClientId(state: TrebellState, threadId: string): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const tKey of state.turns.byThread[threadId] ?? []) {
    const clientId = openingClientId(turnItems(state, tKey));
    if (clientId !== null) ids.add(clientId);
  }
  return ids;
}

/**
 * The client id of a send of this window to the thread (or, for null, to a new thread) that is on its way, or null for none: a send is
 * on its way from the press until its submission's turn is in the store, or, for a follow-up, until the server queued or steered it. A
 * send the server refused, one whose submit was never answered (WIRE-SUBMIT-01), or one whose submission failed or was lost, is not. A
 * send to a new thread is the new draft's until its submission names the thread it made, and from then on that thread's, as the
 * conversation reads it (WIRE-SUBMIT-02).
 */
export function composerSendId(state: TrebellState, threadId: string | null): string | null {
  let started: ReadonlySet<string> | null = null;
  for (const send of Object.values(state.sends.byClientId)) {
    if (send.refused || send.unanswered || (threadId === null && send.previousDraft)) continue;
    const submission = send.submissionId === null ? undefined : state.submissions.byId[send.submissionId];
    if ((send.threadId ?? submission?.threadId ?? null) !== threadId) continue;
    if (submission?.state === "failed" || submission?.state === "unknown") continue;
    // A steer names the ongoing turn, not a new opening message. Its completed step is enough even in a thread left behind.
    if (submission?.state === "done" && (submission.turnId === null || send.followUp === "steer")) continue;
    if (threadId !== null) {
      const turnId = submission?.turnId ?? null;
      if (turnId !== null && state.turns.byKey[turnKey(threadId, turnId)] !== undefined) continue;
      started ??= turnsByClientId(state, threadId);
      if (started.has(send.clientMessageId)) continue;
    }
    return send.clientMessageId;
  }
  return null;
}

/** How the send of this window on its way to the thread went (COMPOSER-FOLLOW-01): sent, queued or steered; null while none is on its way. */
export function composerSendMode(state: TrebellState, threadId: string | null): "send" | "queue" | "steer" | null {
  const clientId = composerSendId(state, threadId);
  return clientId === null ? null : (state.sends.byClientId[clientId]?.followUp ?? "send");
}

/**
 * The client id of the send that started the thread's running turn, or null: the one its opening message carries, else that of the
 * send of this window whose submission names the turn. A Stop pressed for that send before the turn existed is the turn's Stop.
 */
export function composerTurnSendId(state: TrebellState, threadId: string | null): string | null {
  const tKey = runningTurnKey(state, threadId);
  if (tKey === null || threadId === null) return null;
  const opening = openingClientId(turnItems(state, tKey));
  if (opening !== null) return opening;
  const turnId = state.turns.byKey[tKey]?.id ?? null;
  if (turnId === null) return null;
  for (const send of Object.values(state.sends.byClientId)) {
    // A steered follow-up's submission names the running turn too, but it did not start it.
    if (send.followUp !== null || send.submissionId === null) continue;
    const submission = state.submissions.byId[send.submissionId];
    if (submission?.turnId === turnId && (send.threadId ?? submission.threadId) === threadId) return send.clientMessageId;
  }
  return null;
}

/** The compaction the person's Compact runs between the thread's turns, by its key, or null: with no turn and no send, Stop is its own. */
export const composerCompaction = (state: TrebellState, threadId: string | null): string | null =>
  threadId === null ? null : (state.compactions.byThread[threadId]?.find(record => record.state === "running" && record.submissionId === null)?.key ?? null);

/** The key a Stop pressed for a running turn is kept under in the composers' session: the turn's, by its thread. */
export const turnStopKey = (threadId: string, turnId: string): string => `turn\n${turnKey(threadId, turnId)}`;
/** The key a Stop pressed for a send on its way is kept under: its client id, the window's own in every composer. */
export const sendStopKey = (clientMessageId: string): string => `send\n${clientMessageId}`;
/** The key a Stop pressed for a compaction between turns is kept under. */
export const compactionStopKey = (threadId: string, key: string): string => `compaction\n${threadId}\n${key}`;

/**
 * The keys of the Stop the composer's button stands for (CONV-STOP-01), the one a press keeps first: the running turn's, followed by
 * that of the send that started it, or before the turn exists the send's on its way, or with neither the compaction's between turns. A
 * Stop kept under any of them reads Stopping, so a Stop pressed for a send stays Stopping in the composer of the thread its submission
 * made and on into the turn it starts, while the thread's next send and its turn have keys, and a Stop, of their own.
 */
export function composerStopKeys(threadId: string | null, turnId: string | null, turnSendId: string | null, sendId: string | null, compaction: string | null = null): readonly string[] {
  if (threadId !== null && turnId !== null) return turnSendId === null ? [turnStopKey(threadId, turnId)] : [turnStopKey(threadId, turnId), sendStopKey(turnSendId)];
  if (sendId !== null) return [sendStopKey(sendId)];
  return threadId === null || compaction === null ? [] : [compactionStopKey(threadId, compaction)];
}

/** Whether a send of this window to the thread (or, for null, to a new thread) is on its way. */
export function composerSending(state: TrebellState, threadId: string | null): boolean {
  return composerSendId(state, threadId) !== null;
}

/** Whether a compaction of the thread's context runs: the person's Compact, or one a send runs first. */
export function composerCompacting(state: TrebellState, threadId: string | null): boolean {
  return threadId !== null && (state.compactions.byThread[threadId] ?? []).some(record => record.state === "running");
}
