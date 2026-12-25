import { isSegmentItem, isUserMessageItem, type ContextRoom, type TurnChanges, type TurnPlan, type TurnRetry, type LiveTurn, type SendOnItsWay, type SubmissionFailedParams, type SubmissionPhaseParams, type SubmissionReadResult, type SubmitDraft, type ThreadCost, type ThreadFeedRecord, type TimelineItem, type TimelineThread, type TimelineTurn, type TokenUsage, type TurnPhaseValue } from "../protocol/wire";
import type { CompactionRecord, HistoryRecord, ItemRecord, ItemTimes, PendingRequest, SendRecord, SubmissionRecord, ThreadRecord, ThreadSync, TurnRecord } from "./records";
import { CACHE_THREADS, itemKey, threadOwner, turnKey, type CacheState, type ItemsState, type TimelineSlices, type TurnItems } from "./store";

// The changes the timeline adapter makes to the store, as functions of the store's timeline slices that return the slices they change.
// A record that does not change keeps its object, and so does a list whose keys do not change, so a selector of one item sees a change
// only when that item's record is replaced. Items are kept by thread and by turn, so a change of one item copies its turn's map and the
// two small maps above it, never every item of every thread.

type Slices = TimelineSlices;
type Change = Partial<Slices>;

const NO_KEYS: readonly string[] = Object.freeze([]);
const EMPTY_TURN_ITEMS: TurnItems = Object.freeze({ keys: NO_KEYS, byKey: Object.freeze({}), times: Object.freeze({}) });

/** The items with one turn's replaced: the thread's map of turns and the map of threads are copied, every other turn's map kept. */
function withTurnItems(items: ItemsState, threadId: string, tKey: string, next: TurnItems): ItemsState {
  return { byThread: { ...items.byThread, [threadId]: { ...items.byThread[threadId], [tKey]: next } } };
}

/** A stored thread, its turns left out: the store keeps them apart. */
export function withThread(state: Slices, thread: TimelineThread): Change {
  const { turns: _turns, ...record } = thread;
  return { threads: { ...state.threads, byId: { ...state.threads.byId, [thread.id]: record } } };
}

/** A change to a thread the store holds (its status or its name); a thread it does not hold stays unknown. */
export function withThreadPatch(state: Slices, threadId: string, patch: Partial<ThreadRecord>): Change {
  const held = state.threads.byId[threadId];
  if (!held) return {};
  return { threads: { ...state.threads, byId: { ...state.threads.byId, [threadId]: { ...held, ...patch } } } };
}

const emptyTurn = (threadId: string, turnId: string): TurnRecord => ({
  id: turnId,
  threadId,
  status: "inProgress",
  startedAt: null,
  startedAtMs: null,
  completedAt: null,
  durationMs: null,
  error: null,
  model: null,
  modelLabel: null,
  permissionProfile: null,
  phase: null,
  callPhase: null,
  workPhase: null,
  stopStartedAtMs: null,
  itemsWhole: false,
});

// The phases of the turn's own work, which a Stop's phases come after (WIRE-PHASE-01, WIRE-PHASE-02).
const WORK_PHASES: ReadonlySet<string> = new Set(["model-call", "retry-wait", "working"]);

/**
 * What a turn keeps of its phases as a new one comes: the phase itself, its last model call, the last phase of its work, and when the
 * server took its Stop, which an unanswered Stop keeps. The turn's end (phase null) ends them all.
 */
function phaseFields(held: TurnRecord | undefined, phase: TurnPhaseValue | null): Pick<TurnRecord, "phase" | "callPhase" | "workPhase" | "stopStartedAtMs"> {
  if (phase === null) return { phase: null, callPhase: null, workPhase: null, stopStartedAtMs: null };
  return {
    phase,
    callPhase: phase.kind === "model-call" ? phase : (held?.callPhase ?? null),
    workPhase: WORK_PHASES.has(phase.kind) ? phase : (held?.workPhase ?? null),
    stopStartedAtMs: phase.kind === "stopping" ? phase.startedAtMs : phase.kind === "stop-unanswered" ? (held?.stopStartedAtMs ?? null) : null,
  };
}

function placeTurn(state: Slices, record: TurnRecord): Change {
  const key = turnKey(record.threadId, record.id);
  const order = state.turns.byThread[record.threadId] ?? [];
  return {
    turns: {
      byKey: { ...state.turns.byKey, [key]: record },
      byThread: order.includes(key) ? state.turns.byThread : { ...state.turns.byThread, [record.threadId]: [...order, key] },
    },
  };
}

/** A turn the store has no frame of yet (an item or a phase came first): an empty running turn, added after the thread's others. */
export function withTurnKnown(state: Slices, threadId: string, turnId: string): Change {
  return state.turns.byKey[turnKey(threadId, turnId)] ? {} : placeTurn(state, emptyTurn(threadId, turnId));
}

/**
 * A newest page gives the order even of turns already held. A failed catch-up can leave the live turn ahead of an earlier
 * completion that waited for the read. Insert the page up to each shared turn, keeping older pages and later frames in place.
 */
export function withTurnOrder(state: Slices, threadId: string, turnIds: readonly string[]): Change {
  if (!turnIds.length) return {};
  const held = state.turns.byThread[threadId] ?? NO_KEYS;
  const page = [...new Set(turnIds.map(id => turnKey(threadId, id)))];
  const positions = new Map(page.map((key, index) => [key, index]));
  const order: string[] = [];
  let next = 0;
  for (const key of held) {
    const at = positions.get(key);
    if (at === undefined) order.push(key);
    else while (next <= at) order.push(page[next++]!);
  }
  while (next < page.length) order.push(page[next++]!);
  if (order.length === held.length && order.every((key, at) => held[at] === key)) return {};
  return { turns: { ...state.turns, byThread: { ...state.turns.byThread, [threadId]: order } } };
}

/**
 * A page of a thread's earlier turns (CONV-HISTORY-01), given oldest first. Its turns all started before those the store holds (the
 * page's cursor names the turn before the oldest one held), so each turn the store lacks goes before them, in the page's order, and a turn
 * the store holds already stays in its place: a turn in two pages is one (WIRE-HISTORY-01). Written before the page's turns are, so each
 * turn takes its place here and not after the thread's others.
 */
export function withOlderTurns(state: Slices, threadId: string, turnIds: readonly string[]): Change {
  const held = state.turns.byThread[threadId] ?? NO_KEYS;
  const known = new Set(held);
  const older: string[] = [];
  for (const turnId of turnIds) {
    const key = turnKey(threadId, turnId);
    if (known.has(key)) continue;
    known.add(key);
    older.push(key);
  }
  return older.length === 0 ? {} : { turns: { ...state.turns, byThread: { ...state.turns.byThread, [threadId]: [...older, ...held] } } };
}

/** Whether the store keeps a thread's timeline: the window opened it, or its frames came while the cache had room. */
export const cacheHolds = (cache: CacheState, threadId: string): boolean => cache.opened.includes(threadId) || cache.touched.includes(threadId);

/**
 * The cache once the window opens a thread, by showing it or reading it ahead (CONV-HISTORY-02): it is the thread opened last, and while
 * more than CACHE_THREADS threads are kept the one used longest ago goes, a thread only touched before any the window opened, and never
 * the pinned one, the thread the window shows. evicted: the threads that went, whose timelines go with them (withoutThreads).
 */
export function cacheAfterOpen(cache: CacheState, threadId: string, pinned: string | null): { readonly cache: CacheState; readonly evicted: readonly string[] } {
  const opened = [...cache.opened.filter(id => id !== threadId), threadId];
  const touched = cache.touched.filter(id => id !== threadId);
  const evicted: string[] = [];
  while (opened.length + touched.length > CACHE_THREADS) {
    const fromTouched = touched.findIndex(id => id !== pinned);
    if (fromTouched >= 0) {
      evicted.push(...touched.splice(fromTouched, 1));
      continue;
    }
    const fromOpened = opened.findIndex(id => id !== pinned && id !== threadId);
    if (fromOpened < 0) break;
    evicted.push(...opened.splice(fromOpened, 1));
  }
  const same = opened.length === cache.opened.length && opened.every((id, index) => id === cache.opened[index]) && touched.length === cache.touched.length;
  return { cache: same ? cache : { opened, touched }, evicted };
}

/**
 * The cache once a frame of a thread comes: one it holds stays as it is, and one it does not is taken in as touched while the cache has
 * room. Null when the cache is full of other threads: the frame is not kept, and the thread is read whole when it opens.
 */
export function cacheAfterTouch(cache: CacheState, threadId: string): CacheState | null {
  if (cacheHolds(cache, threadId)) return cache;
  if (cache.opened.length + cache.touched.length >= CACHE_THREADS) return null;
  return { opened: cache.opened, touched: [...cache.touched, threadId] };
}

// A record without the entries of the threads given, or the record itself when it holds none of them.
function without<T>(record: Readonly<Record<string, T>>, ids: readonly string[]): Readonly<Record<string, T>> {
  if (!ids.some(id => Object.hasOwn(record, id))) return record;
  const next = { ...record };
  for (const id of ids) delete next[id];
  return next;
}

/**
 * The store without the timelines of threads that left the cache (PERF-P4): their records, turns, items, the state of their copies,
 * usage, compactions and history, and the window's sends to them with their submissions once those have ended; a send still on its way
 * stays. Only the slices that held something of them change.
 */
export function withoutThreads(state: Slices, threadIds: readonly string[]): Change {
  if (threadIds.length === 0) return {};
  const gone = new Set(threadIds);
  const change: { -readonly [Slice in keyof Slices]?: Slices[Slice] } = {};
  const byId = without(state.threads.byId, threadIds);
  if (byId !== state.threads.byId) change.threads = { ...state.threads, byId };
  const turnKeys = threadIds.flatMap(id => state.turns.byThread[id] ?? NO_KEYS);
  const turnsByThread = without(state.turns.byThread, threadIds);
  if (turnsByThread !== state.turns.byThread || turnKeys.length > 0) change.turns = { byKey: without(state.turns.byKey, turnKeys), byThread: turnsByThread };
  const items = without(state.items.byThread, threadIds);
  if (items !== state.items.byThread) change.items = { byThread: items };
  const sync = without(state.sync.byThread, threadIds);
  const openFailures = state.sync.openFailures && without(state.sync.openFailures, threadIds);
  if (sync !== state.sync.byThread || openFailures !== state.sync.openFailures) change.sync = { ...state.sync, byThread: sync, openFailures };
  const usage = without(state.usage.byThread, threadIds);
  const costs = state.usage.costs && without(state.usage.costs, threadIds);
  if (usage !== state.usage.byThread || costs !== state.usage.costs) change.usage = { byThread: usage, ...(costs && { costs }) };
  const compactions = without(state.compactions.byThread, threadIds);
  if (compactions !== state.compactions.byThread) change.compactions = { byThread: compactions };
  const hostNotes = without(state.hostNotes.byThread, threadIds);
  if (hostNotes !== state.hostNotes.byThread) change.hostNotes = { byThread: hostNotes };
  const history = without(state.history.byThread, threadIds);
  if (history !== state.history.byThread) change.history = { byThread: history };
  const ended = (submission: SubmissionRecord | undefined): boolean => submission !== undefined && submission.state !== "running";
  const endedSubmissions = Object.values(state.submissions.byId)
    .filter(submission => submission.threadId !== null && gone.has(submission.threadId) && ended(submission))
    .map(submission => submission.id);
  const endedSends = Object.values(state.sends.byClientId)
    .filter(send => {
      const submission = send.submissionId === null ? undefined : state.submissions.byId[send.submissionId];
      const threadId = send.threadId ?? submission?.threadId ?? null;
      return threadId !== null && gone.has(threadId) && (send.refused || ended(submission));
    })
    .map(send => send.clientMessageId);
  if (endedSubmissions.length > 0) change.submissions = { byId: without(state.submissions.byId, endedSubmissions) };
  if (endedSends.length > 0) change.sends = { byClientId: without(state.sends.byClientId, endedSends) };
  return change;
}

/** A thread's earlier turns as a read of a page leaves them (CONV-HISTORY-01); the same record held changes nothing. */
export function withHistory(state: Slices, threadId: string, record: HistoryRecord): Change {
  const held = state.history.byThread[threadId];
  if (held && held.cursor === record.cursor && held.state === record.state && held.reason === record.reason) return {};
  return { history: { byThread: { ...state.history.byThread, [threadId]: record } } };
}

/**
 * Where a thread's earlier turns start, from the page of its newest turns read as it opens (WIRE-HISTORY-01): only for a thread whose
 * history the store does not hold yet. A thread read again keeps the cursor its earlier pages left, past the turns they gave.
 * An empty page also establishes the start: every turn arriving live from here on is known.
 */
export function withHistoryStart(state: Slices, threadId: string, cursor: string | null): Change {
  if (state.history.byThread[threadId]) return {};
  return withHistory(state, threadId, { cursor, state: "idle", reason: null });
}

/**
 * A turn's record from a frame or a read; ended: the turn's end, which ends its phase; whole: that end came with every item the server
 * stored of the turn. A turn written as running may lack items until its end comes with them.
 */
export function withTurnRecord(state: Slices, threadId: string, turn: TimelineTurn | LiveTurn, { ended = false, whole = false }: { ended?: boolean; whole?: boolean } = {}): Change {
  const held = state.turns.byKey[turnKey(threadId, turn.id)];
  const phase = ended ? null : "phase" in turn && turn.phase !== undefined ? turn.phase : (held?.phase ?? null);
  // A phase the frame or read names afresh is taken in as a phase frame would be; one it leaves as it was keeps what the turn kept of it.
  const phases = phase === null || phase !== held?.phase ? phaseFields(held, phase) : { phase, callPhase: held.callPhase, workPhase: held.workPhase, stopStartedAtMs: held.stopStartedAtMs };
  const removed = turn.stepsRemoved?.atMs === held?.stepsRemoved?.atMs ? held?.stepsRemoved : (turn.stepsRemoved ?? held?.stepsRemoved);
  return placeTurn(state, {
    id: turn.id,
    threadId,
    status: turn.status,
    startedAt: turn.startedAt ?? held?.startedAt ?? null,
    startedAtMs: turn.startedAtMs ?? held?.startedAtMs ?? null,
    completedAt: turn.completedAt ?? held?.completedAt ?? null,
    durationMs: turn.durationMs ?? held?.durationMs ?? null,
    error: turn.error === undefined ? (held?.error ?? null) : turn.error,
    model: turn.model ?? held?.model ?? null,
    modelLabel: turn.modelLabel ?? held?.modelLabel ?? null,
    effort: turn.effort ?? held?.effort ?? null,
    permissionProfile: turn.permissionProfile ?? held?.permissionProfile ?? null,
    ...phases,
    itemsWhole: ended && whole,
    plan: laterPlan(held?.plan, turn.plan),
    retries: laterRetries(held?.retries, turn.retries ?? []),
    ...(turn.wentOn ? { wentOn: true } : {}),
    ...(removed ? { stepsRemoved: removed } : {}),
    changes: ownChanges(held?.changes, turn.changes),
  });
}

/** The harness's own word on a turn's changes stays over what the turn's edits say of them, which name the steps they were read from. */
const ownChanges = (held: TurnChanges | null | undefined, next: TurnChanges | null | undefined): TurnChanges | null => (held && (!next || (next.files[0]?.items && !held.files[0]?.items)) ? held : (next ?? null));

export function withChanges(state: Slices, threadId: string, turnId: string, changes: TurnChanges): Change {
  const turns = withTurnKnown(state, threadId, turnId).turns ?? state.turns;
  const key = turnKey(threadId, turnId);
  const held = turns.byKey[key];
  return held ? { turns: { ...turns, byKey: { ...turns.byKey, [key]: { ...held, changes } } } } : {};
}

/** A read that left before a plan frame came can answer after it. The plan revised last stays. */
const laterPlan = (held: TurnPlan | null | undefined, next: TurnPlan | null | undefined): TurnPlan | null => (held && (!next || next.updatedAtMs < held.updatedAtMs) ? held : (next ?? null));

export function withPlan(state: Slices, threadId: string, turnId: string, plan: TurnPlan): Change {
  const turns = withTurnKnown(state, threadId, turnId).turns ?? state.turns;
  const key = turnKey(threadId, turnId);
  const held = turns.byKey[key];
  return held ? { turns: { ...turns, byKey: { ...turns.byKey, [key]: { ...held, plan: laterPlan(held.plan, plan) } } } } : {};
}

// Each retry by its id, the one written last, so no read that left before a retry ended starts it again. One that ended in the millisecond
// it was written in is the later of the two. The same list when nothing is newer.
const NO_RETRIES: readonly TurnRetry[] = Object.freeze([]);
const laterRetry = (old: TurnRetry, next: TurnRetry): boolean => old.updatedAtMs < next.updatedAtMs || (old.updatedAtMs === next.updatedAtMs && old.state === "running" && next.state !== "running");
function laterRetries(held: readonly TurnRetry[] = NO_RETRIES, next: readonly TurnRetry[]): readonly TurnRetry[] {
  const fresh = next.filter(retry => { const old = held.find(entry => entry.id === retry.id); return !old || laterRetry(old, retry); });
  if (fresh.length === 0) return held;
  return [...held.filter(entry => !fresh.some(retry => retry.id === entry.id)), ...fresh].sort((a, b) => a.startedAtMs - b.startedAtMs);
}

export function withRetry(state: Slices, threadId: string, turnId: string, retry: TurnRetry): Change {
  const turns = withTurnKnown(state, threadId, turnId).turns ?? state.turns;
  const key = turnKey(threadId, turnId);
  const held = turns.byKey[key];
  return held ? { turns: { ...turns, byKey: { ...turns.byKey, [key]: { ...held, retries: laterRetries(held.retries, [retry]) } } } } : {};
}

export function withPhase(state: Slices, threadId: string, turnId: string, phase: TurnPhaseValue | null): Change {
  const known = withTurnKnown(state, threadId, turnId);
  const turns = known.turns ?? state.turns;
  const key = turnKey(threadId, turnId);
  const held = turns.byKey[key];
  if (!held || held.phase === phase) return known;
  return { turns: { ...turns, byKey: { ...turns.byKey, [key]: { ...held, ...phaseFields(held, phase) } } } };
}

/** The model a running turn goes on with, where it changed on its way (WIRE-PHASE-01). */
export function withTurnModel(state: Slices, threadId: string, turnId: string, model: string, modelLabel: string | null): Change {
  const held = state.turns.byKey[turnKey(threadId, turnId)];
  return held ? placeTurn(state, { ...held, model, modelLabel }) : {};
}

// A superseded segment keeps its mark (WIRE-SEGMENT-02): a replaced attempt never stands as the turn's answer again, so a later copy of
// it without the mark (an item read, a turn's stored items) changes its text and fields but not the mark, and its reply stays null.
function keepMark(held: ItemRecord | undefined, next: ItemRecord): ItemRecord {
  // Force stop can settle before a delivery report. A pre-report completion held across a read cannot undo it.
  if (held && isUserMessageItem(held) && held.notSent && isUserMessageItem(next) && !next.notSent) return { ...next, notSent: held.notSent };
  if (held && isSegmentItem(held) && held.superseded && isSegmentItem(next) && !next.superseded) return { ...next, superseded: held.superseded, reply: null } as ItemRecord;
  return next;
}

const record = (threadId: string, turnId: string, item: TimelineItem): ItemRecord => ({ ...item, threadId, turnId }) as ItemRecord;

/**
 * The order of a list after adding keys from another: each key not yet there goes right before the first key after it in the other
 * list that the list holds, or at the end when none does, so a new item is added last and both lists' orders hold. The list keeps its
 * object when nothing is added.
 */
export function mergedOrder(held: readonly string[], incoming: readonly string[]): readonly string[] {
  let result: string[] | null = null;
  incoming.forEach((key, index) => {
    const list: readonly string[] = result ?? held;
    if (list.includes(key)) return;
    let at = -1;
    for (let next = index + 1; next < incoming.length && at < 0; next += 1) at = list.indexOf(incoming[next] ?? "");
    result ??= [...held];
    if (at < 0) result.push(key);
    else result.splice(at, 0, key);
  });
  return result ?? held;
}

/**
 * Items of one turn, in the order given. How each is written:
 * - "insert": only items the store does not hold yet are added; those it holds stay as they are.
 * - "replace": every item given replaces the one held (an item's completed frame, an item read); the turn's list keeps its order.
 * - "merge": every item given is laid over the one held (a tool's progress replaces the fields it carries).
 * replaceHeld: for "insert", replace open items with their final copies and take a missed superseded mark even on a completed one.
 * order: "server" puts the given order first and keeps held items the list does not name after their neighbours (a resume's live turn).
 * readStarts: an open item read or a live turn can supply the original start the window missed.
 */
export function withItems(
  state: Slices,
  threadId: string,
  turnId: string,
  items: readonly TimelineItem[],
  mode: "insert" | "replace" | "merge",
  { replaceHeld, order = "held", readStarts = false }: { replaceHeld?: (key: string) => boolean; order?: "held" | "server"; readStarts?: boolean } = {},
): Change {
  const known = withTurnKnown(state, threadId, turnId);
  const tKey = turnKey(threadId, turnId);
  const turn = state.items.byThread[threadId]?.[tKey] ?? EMPTY_TURN_ITEMS;
  // The turn's items are copied only once an item changes: a frame that repeats what the store holds copies nothing.
  let byKey: Record<string, ItemRecord> | null = null;
  let times: Record<string, ItemTimes> | null = null;
  let returned: Record<string, SendRecord> | undefined;
  // An item listed twice stands where it was listed first: listed again after another item, it would move that one before itself.
  const keys = new Set<string>();
  for (const item of items) {
    // Without an id an item has no place of its own, so it is left out.
    if (!item.id) continue;
    const key = itemKey(threadId, turnId, item.id);
    keys.add(key);
    // Seed all missing clocks in the same store change as the text. Never restart a clock on reconnect.
    if (readStarts && "startedAtMs" in item && typeof item.startedAtMs === "number" && Number.isFinite(item.startedAtMs)) {
      const prior = (times ?? turn.times)[key];
      if (prior?.startedAtMs == null) {
        times ??= { ...turn.times };
        times[key] = { startedAtMs: item.startedAtMs, completedAtMs: prior?.completedAtMs ?? null };
      }
    }
    const held = (byKey ?? turn.byKey)[key];
    const missed = isUserMessageItem(item) && typeof item.notSent === "string" && item.notSent.length > 0;
    if (held && mode === "insert" && !replaceHeld?.(key)) {
      // The final record can supply a missing mark even for an item already completed on this socket.
      const newlyMissed = missed && isUserMessageItem(held) && !held.notSent;
      const replaced = isSegmentItem(item) && item.superseded && isSegmentItem(held) && !held.superseded;
      if (!replaceHeld || (!newlyMissed && !replaced)) continue;
    }
    const next = held && mode === "merge" ? ({ ...held, ...item, threadId, turnId } as ItemRecord) : record(threadId, turnId, item);
    byKey ??= { ...turn.byKey };
    byKey[key] = keepMark(held, next);
    // Flag only our own matching send. The draft watcher need not search other turns on a streaming delta.
    if (missed && item.clientId && item.id.startsWith("steer-")) {
      const send = state.sends.byClientId[item.clientId];
      if (send?.threadId === threadId && send.followUp === "steer" && !send.notSentIn) {
        returned ??= { ...state.sends.byClientId };
        returned[item.clientId] = { ...send, notSentIn: turnId };
      }
    }
  }
  const heldOrder = turn.keys;
  const nextOrder = order === "server" ? mergedOrder([...keys], heldOrder) : mergedOrder(heldOrder, [...keys]);
  const sameOrder = nextOrder.length === heldOrder.length && nextOrder.every((key, index) => key === heldOrder[index]);
  if (!byKey && !times && sameOrder) return known;
  const itemsState = withTurnItems(state.items, threadId, tKey, { keys: sameOrder ? heldOrder : nextOrder, byKey: byKey ?? turn.byKey, times: times ?? turn.times });
  return { ...known, items: itemsState, ...(returned ? { sends: { byClientId: returned } } : {}) };
}

/**
 * When an item started or completed, as its item/started or item/completed frame says: the first such frame of the item gives it, and a
 * repeat (a superseded mark's second completion) changes nothing. No read changes or takes away a time the window was given.
 */
export function withItemTime(state: Slices, threadId: string, turnId: string, key: string, field: keyof ItemTimes, atMs: number): Change {
  const tKey = turnKey(threadId, turnId);
  const turn = state.items.byThread[threadId]?.[tKey] ?? EMPTY_TURN_ITEMS;
  const held = turn.times[key];
  if (!Number.isFinite(atMs) || (held?.[field] ?? null) !== null) return {};
  const times: ItemTimes = { startedAtMs: held?.startedAtMs ?? null, completedAtMs: held?.completedAtMs ?? null, [field]: atMs };
  return { items: withTurnItems(state.items, threadId, tKey, { ...turn, times: { ...turn.times, [key]: times } }) };
}

/**
 * Fields of items the store holds, each by its turn's key and its own, written at once: the streamed text of every item that grew since
 * the last frame. Each turn whose items changed has its map copied once, and the maps of the other turns keep their objects.
 */
export function withItemFields(state: Slices, patches: Iterable<readonly [string, string, Readonly<Record<string, unknown>>]>): Change {
  const changed = new Map<string, { readonly threadId: string; readonly turn: TurnItems; readonly byKey: Record<string, ItemRecord> }>();
  for (const [tKey, key, fields] of patches) {
    const threadId = state.turns.byKey[tKey]?.threadId;
    const turn = threadId === undefined ? undefined : state.items.byThread[threadId]?.[tKey];
    if (threadId === undefined || !turn) continue;
    let copy = changed.get(tKey);
    const held = (copy?.byKey ?? turn.byKey)[key];
    if (!held) continue;
    if (!copy) {
      copy = { threadId, turn, byKey: { ...turn.byKey } };
      changed.set(tKey, copy);
    }
    copy.byKey[key] = { ...held, ...fields } as ItemRecord;
  }
  if (changed.size === 0) return {};
  const byThread: Record<string, Readonly<Record<string, TurnItems>>> = { ...state.items.byThread };
  for (const [tKey, { threadId, turn, byKey }] of changed) byThread[threadId] = { ...byThread[threadId], [tKey]: { ...turn, byKey } };
  return { items: { byThread } };
}

export function withOpenFailure(state: Slices, threadId: string, reason: string | null): Change {
  const held = state.sync.openFailures ?? {};
  if ((held[threadId] ?? null) === reason) return {};
  const openFailures = reason === null ? without(held, [threadId]) : { ...held, [threadId]: reason };
  return { sync: { ...state.sync, openFailures } };
}

export function withSync(state: Slices, threadId: string, sync: ThreadSync): Change {
  return state.sync.byThread[threadId] === sync ? {} : { sync: { ...state.sync, byThread: { ...state.sync.byThread, [threadId]: sync } } };
}

export function withUsage(state: Slices, threadId: string, turnId: string | null, usage: TokenUsage): Change {
  return { usage: { ...state.usage, byThread: { ...state.usage.byThread, [threadId]: { turnId, usage } } } };
}

/** What the thread's turns came to, or null while nothing of it is counted. */
export function withCost(state: Slices, threadId: string, cost: ThreadCost | null): Change {
  const held = state.usage.costs ?? {};
  return cost === null && held[threadId] === undefined ? {} : { usage: { ...state.usage, costs: cost === null ? without(held, [threadId]) : { ...held, [threadId]: cost } } };
}

/**
 * Thread records into the feed, each kept only when its seq is at least the held one's (WIRE-FEED-02), the removed ones taken out, and
 * the feed's order made again: newest activity first, then by id, descending (WIRE-FEED-01). replace: a full list, which stands for the
 * feed as the server had it, so a record it leaves out goes.
 */
export function withFeed(state: Slices, records: readonly ThreadFeedRecord[], removed: readonly string[], seq: number, { replace = false }: { replace?: boolean } = {}): Change {
  const next: Record<string, ThreadFeedRecord> = replace ? {} : { ...state.feed.records };
  for (const item of records) {
    const held = next[item.id];
    if (!held || held.seq <= item.seq) next[item.id] = item;
  }
  for (const id of removed) delete next[id];
  const order = Object.values(next)
    .sort((a, b) => b.activityAtMs - a.activityAtMs || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0))
    .map(item => item.id);
  const held = state.threads.order;
  const sameOrder = order.length === held.length && order.every((id, index) => id === held[index]);
  return {
    feed: { records: next, fromList: replace, seq: replace ? seq : Math.max(state.feed.seq ?? seq, seq) },
    ...(sameOrder ? {} : { threads: { ...state.threads, order } }),
  };
}

const emptySubmission = (id: string): SubmissionRecord => ({ id, state: "running", threadId: null, turnId: null, steps: [], failure: null, draft: null });

/**
 * A message meant for the running turn whose turn was over goes next (COMPOSER-FOLLOW-01): from then on its send is an ordinary one, on its
 * way until its own turn starts, or a queued one when another turn runs by now.
 */
function withFollowUp(state: Slices, submissionId: string, steps: SubmissionRecord["steps"]): Change {
  const send = Object.values(state.sends.byClientId).find(item => item.submissionId === submissionId);
  if (!send || !steps.some(step => step.step === "steer" && step.state === "skipped")) return {};
  const followUp = steps.some(step => step.step === "queue") ? "queue" : null;
  return followUp === send.followUp ? {} : { sends: { byClientId: { ...state.sends.byClientId, [send.clientMessageId]: { ...send, followUp } } } };
}

/** A step of a submission (WIRE-SUBMIT-02): its turn, queue or steer step done ends it. */
export function withSubmissionPhase(state: Slices, phase: SubmissionPhaseParams): Change {
  const held = state.submissions.byId[phase.submissionId] ?? emptySubmission(phase.submissionId);
  // A startup update captured before reconnect cannot replace the outcome from a later read.
  if (phase.detail?.startup && (held.state !== "running" || held.turnId || (held.threadId && held.threadId !== phase.threadId))) return {};
  const step = { step: phase.step, state: phase.state, ...(phase.detail ? { detail: phase.detail } : {}) };
  const at = held.steps.findIndex(item => item.step === phase.step);
  const steps = at >= 0 ? held.steps.map((item, index) => (index === at ? step : item)) : [...held.steps, step];
  const ends = phase.state === "done" && (phase.step === "turn" || phase.step === "queue" || phase.step === "steer");
  const next: SubmissionRecord = {
    ...held,
    steps,
    threadId: phase.threadId ?? held.threadId,
    turnId: phase.turnId ?? held.turnId,
    state: held.state === "running" && ends ? "done" : held.state,
  };
  return { submissions: { byId: { ...state.submissions.byId, [phase.submissionId]: next } }, ...withFollowUp(state, phase.submissionId, steps) };
}

/** A submission that did not start its turn (WIRE-SUBMIT-04), with its draft to give back to the composer. */
export function withSubmissionFailed(state: Slices, failed: SubmissionFailedParams): Change {
  const held = state.submissions.byId[failed.submissionId] ?? emptySubmission(failed.submissionId);
  const { code, message, files } = failed.error;
  const next: SubmissionRecord = { ...held, state: "failed", threadId: failed.threadId ?? held.threadId, failure: { reason: failed.reason, code, message, ...(files ? { files } : {}) }, draft: failed.draft };
  return { submissions: { byId: { ...state.submissions.byId, [failed.submissionId]: next } } };
}

/** A submission read after a reconnect (WIRE-SUBMIT-05), taken as if its events had come. */
export function withSubmissionRead(state: Slices, read: SubmissionReadResult): Change {
  const held = state.submissions.byId[read.submissionId] ?? emptySubmission(read.submissionId);
  const next: SubmissionRecord = {
    ...held,
    state: read.state,
    threadId: read.threadId ?? held.threadId,
    turnId: read.turnId ?? held.turnId,
    steps: read.steps ?? held.steps,
    failure: read.state === "failed" && read.error ? { reason: read.reason ?? "error", code: read.error.code, message: read.error.message, ...(read.error.files ? { files: read.error.files } : {}) } : held.failure,
    draft: read.draft ?? held.draft,
  };
  return { submissions: { byId: { ...state.submissions.byId, [read.submissionId]: next } }, ...withFollowUp(state, read.submissionId, next.steps) };
}

/**
 * A submission still on its way whose read after a reconnect failed: the server no longer has it (WIRE-SUBMIT-05), so how it went is
 * unknown. A submission the window knew only from its submit's answer gets a record of its own; one that had ended stays as it ended.
 */
export function withSubmissionUnknown(state: Slices, submissionId: string): Change {
  const held = state.submissions.byId[submissionId];
  if (held && held.state !== "running") return {};
  return { submissions: { byId: { ...state.submissions.byId, [submissionId]: { ...(held ?? emptySubmission(submissionId)), state: "unknown" } } } };
}

/** A send of this window, from the press of Send (WIRE-SUBMIT-01): kept under its client id, which a second press of the same send keeps. */
export function withSendStarted(state: Slices, send: SendRecord): Change {
  if (state.sends.byClientId[send.clientMessageId]) return {};
  return { sends: { byClientId: { ...state.sends.byClientId, [send.clientMessageId]: send } } };
}

/**
 * A message another window sent, on its way as this one read its thread (WIRE-SUBMIT-06): kept as a send of this window is, so it shows
 * the same way, with its steps so far. A send this window made itself, or one it already follows, stays as it is.
 */
export function withSendOnItsWay(state: Slices, threadId: string, { submissionId, clientMessageId, steps, ...sent }: SendOnItsWay): Change {
  if (state.sends.byClientId[clientMessageId]) return {};
  const send: SendRecord = { ...sent, clientMessageId, threadId, modelLabel: null, followUp: null, submissionId, refused: false, reason: null, unanswered: false, elsewhere: true };
  const next = { ...state, ...withSendStarted(state, send), ...withSubmissionRead(state, { submissionId, state: "running", threadId, steps }) };
  const compaction = steps.find(step => step.step === "compaction");
  return { sends: next.sends, submissions: next.submissions, ...(compaction ? withSendCompaction(next, submissionId, threadId, compaction) : {}) };
}

/**
 * A queued message sent now (COMPOSER-QUEUE-01), which the turn took in: from here on it is this window's steer, whose receipt is the
 * server's answer, so its draft comes back as a steer's does when its harness reports that it never took it in (CONV-MSG-01).
 */
export function withSentNow(state: Slices, threadId: string, turnId: string, clientMessageId: string, draft: SubmitDraft): Change {
  const submissionId = `sent-now-${clientMessageId}`;
  const send: SendRecord = {
    clientMessageId, threadId, draft, harness: threadOwner(state, threadId) ?? "", model: null, modelLabel: null, permissionMode: "", followUp: "steer",
    submissionId, refused: false, reason: null, unanswered: false,
  };
  return {
    sends: { byClientId: { ...state.sends.byClientId, [clientMessageId]: send } },
    ...withSubmissionRead(state, { submissionId, state: "done", threadId, turnId, steps: [{ step: "steer", state: "done" }] }),
  };
}

/**
 * The server's answer to a send: the submission it names, or null when the server could not read the send and started nothing, with
 * its reason in its own words when it gave one.
 */
export function withSendAnswered(state: Slices, clientMessageId: string, submissionId: string | null, reason: string | null = null): Change {
  const held = state.sends.byClientId[clientMessageId];
  if (!held) return {};
  const next: SendRecord = submissionId === null ? { ...held, refused: true, reason } : { ...held, submissionId };
  return { sends: { byClientId: { ...state.sends.byClientId, [clientMessageId]: next } } };
}

/** A send whose submit got no answer, sent again too (WIRE-SUBMIT-01): the window waits for it no longer. */
export function withSendUnanswered(state: Slices, clientMessageId: string): Change {
  const held = state.sends.byClientId[clientMessageId];
  if (!held || held.unanswered || held.submissionId !== null || held.refused) return {};
  return { sends: { byClientId: { ...state.sends.byClientId, [clientMessageId]: { ...held, unanswered: true } } } };
}

// The compactions the window saw happen (CONV-COMPACT-01). One compaction is one record, under the key it started with, which its later
// events change in place; each sits after the last turn its thread had when it started.

/** The id of the last turn the store holds of a thread, or null. */
export function lastTurnId(state: Slices, threadId: string): string | null {
  const keys = state.turns.byThread[threadId];
  const key = keys?.[keys.length - 1];
  return key === undefined ? null : (state.turns.byKey[key]?.id ?? null);
}

/** What a harness said between turns, after the thread's last one (CONV-NOTICE-01). The next turn leaves it behind. */
export const withHostNote = (state: Slices, threadId: string, message: string): Change => ({
  hostNotes: { byThread: { ...state.hostNotes.byThread, [threadId]: { message, afterTurnId: lastTurnId(state, threadId) } } },
});

const withCompactions = (state: Slices, threadId: string, records: readonly CompactionRecord[]): Change => ({
  compactions: { byThread: { ...state.compactions.byThread, [threadId]: records } },
});

/** A compaction that starts, the person's Compact or a send's compaction step, after the thread's last turn; a key held changes nothing. */
export function withCompactionStarted(state: Slices, threadId: string, key: string, submissionId: string | null = null, startedAtMs: number | null = null): Change {
  const held = state.compactions.byThread[threadId] ?? [];
  if (held.some(record => record.key === key)) return {};
  const record: CompactionRecord = { key, threadId, id: null, state: "running", reason: null, afterTurnId: lastTurnId(state, threadId), submissionId, startedAtMs, context: null };
  return withCompactions(state, threadId, [...held, record]);
}

/** The window's own record of a compaction gives way to the turn its harness runs it in, which shows it. */
export const withoutCompaction = (state: Slices, threadId: string, key: string): Change =>
  withCompactions(state, threadId, (state.compactions.byThread[threadId] ?? []).filter(record => record.key !== key));

/** A compaction's end, or a later end of the same compaction, written in place; a record the store does not hold changes nothing. */
export function withCompactionEnd(state: Slices, threadId: string, key: string, end: { readonly state: CompactionRecord["state"]; readonly reason?: string | null; readonly id?: string | null; readonly context?: ContextRoom | null }): Change {
  const held = state.compactions.byThread[threadId] ?? [];
  const at = held.findIndex(record => record.key === key);
  const record = held[at];
  if (!record) return {};
  const next: CompactionRecord = { ...record, state: end.state, reason: end.reason ?? null, id: end.id ?? record.id, context: end.context ?? record.context };
  if (next.state === record.state && next.reason === record.reason && next.id === record.id && next.context === record.context) return {};
  return withCompactions(state, threadId, held.map((item, index) => (index === at ? next : item)));
}

/**
 * A compaction the server says is done (thread/compacted): the one the store holds under its id, else the thread's oldest running one
 * (the person's Compact, or a send's compaction step, which the server ends with this event), else one another window ran, added after
 * the thread's last turn. The server names one again once it knows how full the context is after it.
 */
export function withCompacted(state: Slices, threadId: string, id: string | null, context: ContextRoom | null = null): Change {
  const held = state.compactions.byThread[threadId] ?? [];
  const target = (id === null ? undefined : held.find(record => record.id === id)) ?? held.find(record => record.state === "running");
  if (target) return withCompactionEnd(state, threadId, target.key, { state: "done", id: id ?? target.id, context });
  // One that names no id (another harness's) is counted among those of its kind, which are never taken away, so its key is new.
  const unnamed = held.filter(record => record.key.startsWith("compacted-")).length;
  const record: CompactionRecord = { key: id === null ? `compacted-${String(unnamed + 1)}` : `compaction-${id}`, threadId, id, state: "done", reason: null, afterTurnId: lastTurnId(state, threadId), submissionId: null, startedAtMs: null, context };
  return withCompactions(state, threadId, [...held, record]);
}

/** The key of a send's compaction: its submission's. */
export const sendCompactionKey = (submissionId: string): string => `send-${submissionId}`;

/**
 * A send's compaction step (WIRE-SUBMIT-02): running starts its compaction, done and failed end it (failed with the step's notice as the
 * reason), and skipped takes away one that had started, as no compaction ran.
 */
export function withSendCompaction(state: Slices, submissionId: string, threadId: string | null, step: { readonly state: string; readonly atMs?: number; readonly detail?: Readonly<Record<string, unknown>> }): Change {
  if (threadId === null) return {};
  const key = sendCompactionKey(submissionId);
  if (step.state === "skipped") {
    const held = state.compactions.byThread[threadId] ?? [];
    const kept = held.filter(record => record.key !== key || record.state !== "running");
    return kept.length === held.length ? {} : withCompactions(state, threadId, kept);
  }
  const started = withCompactionStarted(state, threadId, key, submissionId, step.state === "running" ? (step.atMs ?? null) : null);
  if (step.state === "running") return started;
  const ended = { ...state, ...started };
  const notice = step.detail?.["notice"];
  const end = step.state === "done" ? { state: "done" as const } : { state: "failed" as const, reason: typeof notice === "string" && notice ? notice : null };
  // A compaction the server already said is done (thread/compacted) stays done when its step's own end comes after it.
  const record = ended.compactions.byThread[threadId]?.find(item => item.key === key);
  if (record?.state === "done" && end.state === "done") return started;
  return { ...started, ...withCompactionEnd(ended, threadId, key, end) };
}

/** A send that ended before its turn (WIRE-SUBMIT-04) stops the compaction it was running: it never reads compacted. */
export function withSendStopped(state: Slices, submissionId: string, threadId: string | null): Change {
  if (threadId === null) return {};
  const key = sendCompactionKey(submissionId);
  const record = state.compactions.byThread[threadId]?.find(item => item.key === key);
  return record?.state === "running" ? withCompactionEnd(state, threadId, key, { state: "stopped" }) : {};
}

/**
 * The latest compaction between turns a thread record keeps (in its providerMeta, Trebell Native's apart from another harness's): its id,
 * what it freed, and where it happened, after the last turn it kept as it was, else after the turn it summarised through; null when the
 * record keeps none.
 */
export function storedCompaction(thread: { readonly providerMeta?: unknown } | null | undefined): { readonly id: string; readonly afterTurnId: string | null; readonly context: ContextRoom | null } | null {
  const meta = thread?.providerMeta;
  const { nativeCompaction, lastCompaction } = (meta !== null && typeof meta === "object" ? meta : {}) as { nativeCompaction?: unknown; lastCompaction?: unknown };
  const stored = nativeCompaction ?? lastCompaction ?? null;
  if (stored === null || typeof stored !== "object") return null;
  const { id, throughTurnId, retainedTurnIds, context } = stored as { id?: unknown; throughTurnId?: unknown; retainedTurnIds?: unknown; context?: ContextRoom };
  if (typeof id !== "string" || !id) return null;
  const retained = Array.isArray(retainedTurnIds) ? retainedTurnIds.filter((turnId): turnId is string => typeof turnId === "string" && turnId.length > 0) : [];
  return { id, afterTurnId: retained.at(-1) ?? (typeof throughTurnId === "string" && throughTurnId ? throughTurnId : null), context: context ?? null };
}

/**
 * Where a send's compaction happened once the store holds the turn its send started: after the turn before that one, or null, before
 * the thread's first turn, when it is the first. Undefined for the person's Compact, and while the store does not hold the send's turn.
 */
function beforeSendTurn(state: Slices, threadId: string, record: CompactionRecord): string | null | undefined {
  const turnId = record.submissionId === null ? null : (state.submissions.byId[record.submissionId]?.turnId ?? null);
  const order = state.turns.byThread[threadId] ?? [];
  const at = turnId === null ? -1 : order.indexOf(turnKey(threadId, turnId));
  if (at < 0) return undefined;
  const previous = order[at - 1];
  return previous === undefined ? null : (state.turns.byKey[previous]?.id ?? null);
}

/** The id of the latest compaction a thread record keeps (Native's, in its providerMeta), or null. */
export function storedCompactionId(thread: { readonly providerMeta?: unknown } | null | undefined): string | null {
  return storedCompaction(thread)?.id ?? null;
}

/**
 * The compactions after a read of the thread, written once the read's turns are (WIRE-RESUME-01), so that a divider once drawn stays
 * through later reads (CONV-SYNC-02). before: the latest compaction the thread record named before the read.
 * - A latest compaction the window did not know of, while one it saw start still runs: that one ended while the window was away (its
 *   answer or its event went with a dropped socket), so it is done, under the id the read gives.
 * - Else a latest compaction the window holds no record of is kept as one, done, where it happened: a later read that names a newer
 *   compaction does not take its divider away.
 * - A record made while the store held none of the thread's turns has no place yet, and takes it now that the read gives them: the
 *   place the read gives its latest compaction when it is that one, else right before its send's turn when the store holds that turn,
 *   else after the thread's last turn, as one started then.
 */
export function withCompactionReadBack(state: Slices, threadId: string, before: string | null, thread: { readonly providerMeta?: unknown } | null | undefined): Change {
  const held = state.compactions.byThread[threadId] ?? [];
  const stored = storedCompaction(thread);
  let records = held;
  if (stored && stored.id !== before && !held.some(record => record.id === stored.id)) {
    const running = held.find(record => record.state === "running");
    records = running
      ? held.map(record => (record === running ? { ...record, state: "done", reason: null, id: stored.id, context: stored.context } : record))
      : [...held, { key: `compaction-${stored.id}`, threadId, id: stored.id, state: "done", reason: null, afterTurnId: stored.afterTurnId, submissionId: null, startedAtMs: null, context: stored.context }];
  }
  const last = lastTurnId(state, threadId);
  const placed = records.map(given => {
    // How full the context was after it can have come while the window was away.
    const known = stored !== null && given.id === stored.id && stored.context !== null && stored.context.after !== given.context?.after;
    const record = known ? { ...given, context: stored.context } : given;
    if (record.afterTurnId !== null) return record;
    const sendPlace = beforeSendTurn(state, threadId, record);
    const afterTurnId = stored !== null && record.id === stored.id ? stored.afterTurnId : sendPlace === undefined ? last : sendPlace;
    return afterTurnId === null ? record : { ...record, afterTurnId };
  });
  const same = placed.length === held.length && placed.every((record, index) => record === held[index]);
  return same ? {} : withCompactions(state, threadId, placed);
}

export function withRequest(state: Slices, request: PendingRequest): Change {
  return { requests: { byId: { ...state.requests.byId, [String(request.id)]: request } } };
}

export function withoutRequest(state: Slices, requestId: string | number): Change {
  const id = String(requestId);
  if (!(id in state.requests.byId)) return {};
  const { [id]: _gone, ...rest } = state.requests.byId;
  return { requests: { byId: rest } };
}
