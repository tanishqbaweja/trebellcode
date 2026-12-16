import { turnItems, turnKey, type TrebellState } from "../store/store";

// What the composer reads of its thread from the store (CONV-STOP-01, COMPOSER-SEND-01, COMPOSER-CONTEXT-01): whether the thread's turn
// runs or stops, whether a send of this window to it is on its way before its turn starts, and whether its context is being compacted.
// Each gives a plain value, so a composer that selects it draws again only when it changes, never for a streamed delta.

/** The thread's newest turn, when it is still running. */
function runningTurn(state: TrebellState, threadId: string | null) {
  if (threadId === null) return null;
  const keys = state.turns.byThread[threadId];
  const turn = keys === undefined ? undefined : state.turns.byKey[keys[keys.length - 1] ?? ""];
  return turn?.status === "inProgress" ? turn : null;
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

/** The id of the thread's running turn, or null: a Stop pressed is the Stop of that turn. */
export function composerTurnId(state: TrebellState, threadId: string | null): string | null {
  return runningTurn(state, threadId)?.id ?? null;
}

// The turns of a thread whose message carries a client id, by that id: a send's turn is in the store once its message is.
function turnsByClientId(state: TrebellState, threadId: string): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const tKey of state.turns.byThread[threadId] ?? []) {
    const items = turnItems(state, tKey);
    const first = items.byKey[items.keys[0] ?? ""];
    const clientId = first?.type === "userMessage" ? first["clientId"] : null;
    if (typeof clientId === "string" && clientId) ids.add(clientId);
  }
  return ids;
}

/**
 * The client id of a send of this window to the thread (or, for null, to a new thread) that is on its way, or null for none: a send is
 * on its way from the press until its submission's turn is in the store, or, for a follow-up, until the server queued or steered it. A
 * send the server refused, or whose submission failed or was lost, is not.
 */
export function composerSendId(state: TrebellState, threadId: string | null): string | null {
  let started: ReadonlySet<string> | null = null;
  for (const send of Object.values(state.sends.byClientId)) {
    if (send.threadId !== threadId || send.refused) continue;
    const submission = send.submissionId === null ? undefined : state.submissions.byId[send.submissionId];
    if (submission?.state === "failed" || submission?.state === "unknown") continue;
    if (submission?.state === "done" && submission.turnId === null) continue;
    if (threadId !== null) {
      const turnId = submission?.turnId ?? null;
      if (turnId !== null && state.turns.byKey[turnKey(submission?.threadId ?? threadId, turnId)] !== undefined) continue;
      started ??= turnsByClientId(state, threadId);
      if (started.has(send.clientMessageId)) continue;
    }
    return send.clientMessageId;
  }
  return null;
}

/** Whether a send of this window to the thread (or, for null, to a new thread) is on its way. */
export function composerSending(state: TrebellState, threadId: string | null): boolean {
  return composerSendId(state, threadId) !== null;
}

/** Whether a compaction of the thread's context runs: the person's Compact, or one a send runs first. */
export function composerCompacting(state: TrebellState, threadId: string | null): boolean {
  return threadId !== null && (state.compactions.byThread[threadId] ?? []).some(record => record.state === "running");
}
