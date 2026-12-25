import { permissionPreset } from "../../../src/thread-start-params.mjs";
import type {
  AgentMessageDeltaParams,
  CommandOutputDeltaParams,
  ContextRoom,
  ItemCompletedParams,
  ItemReadResult,
  ItemStartedParams,
  ReasoningTextDeltaParams,
  ResumeResult,
  ServerRequestResolvedParams,
  SubmissionFailedParams,
  SubmissionPhaseParams,
  SubmissionReadResult,
  SubmitDraft,
  SubmitParams,
  ThreadCostParams,
  ThreadFeedRecord,
  ThreadNameUpdatedParams,
  ThreadsChangedParams,
  ThreadsListResult,
  ThreadStatusChangedParams,
  TimelineItem,
  TimelineThread,
  TimelineTurn,
  TokenUsageParams,
  ToolProgressParams,
  TurnCompletedParams,
  TurnPhaseParams,
  TurnChangesParams,
  TurnPlanParams,
  TurnRetryParams,
  TurnStartedParams,
} from "../protocol/wire";
import type { ItemRecord, SendRecord, SubmissionRecord, TurnRecord } from "../store/records";
import { itemKey, openingClientId, readsThread, threadOwner, turnKey, type TimelineSlices, type TrebellStore } from "../store/store";
import {
  cacheAfterOpen,
  cacheAfterTouch,
  cacheHolds,
  storedCompactionId,
  withCompacted,
  withCompactionEnd,
  withCompactionReadBack,
  withCompactionStarted,
  withFeed,
  withHistory,
  withHistoryStart,
  withHostNote,
  withItemFields,
  withItems,
  withItemTime,
  withOlderTurns,
  withOpenFailure,
  withoutRequest,
  withoutCompaction,
  withoutThreads,
  withPhase,
  withChanges,
  withTurnModel,
  withPlan,
  withRequest,
  withRetry,
  withSendAnswered,
  withSendCompaction,
  withSendOnItsWay,
  withSendStarted,
  withSendStopped,
  withSendUnanswered,
  withSentNow,
  withSubmissionFailed,
  withSubmissionPhase,
  withSubmissionRead,
  withSubmissionUnknown,
  withSync,
  withThread,
  withThreadPatch,
  withTurnOrder,
  withTurnRecord,
  withCost,
  withUsage,
} from "../store/timeline";
import { placeDelta } from "./offset-rule";
import { LIST_EVENTS, LISTED_THREAD_EVENTS, listedAfter, listedRecord, listedSection, listedThreadOf, type ListedThread } from "./thread-list";

// The timeline adapter: the layer between the agent socket and the store. It turns the frames a timeline window gets (15-wire) into
// changes of the store, keeps every streamed item's text by the offset rule (WIRE-RESYNC-01), reads an item again when a piece of it
// went missing (WIRE-READ-01), and after a reconnect reads the open thread, the feed and the submissions on their way again before it
// applies any new frame (WIRE-RESYNC-02). A thread that shows while the socket is connected is read the same way, holding only that
// thread's own frames meanwhile. With a thread's resume, a window that holds turns of the thread reads its newest turns too, which
// carry the ends of the turns that ended while it was away and the turns it missed whole (WIRE-HISTORY-01); a window that draws the
// conversation reads them as it opens any thread (newestTurnsOnOpen). A thread's own record can be read alone, without its turns, which
// starts nothing on the server (readThreadRecord): the app reads it for a thread whose harness the list does not name, as a thread's
// resume would start the session of another harness (PRIN-NATIVE-01). It also keeps the compactions it sees happen (CONV-COMPACT-01):
// the person's Compact, a send's compaction step and the server's thread/compacted, one record each; and the person's sends, each kept
// from the press under its client id (WIRE-SUBMIT-01). Submits are idempotent by that id, so a submit that got no answer is sent again
// as it was: after a reconnect, and once after its 60 s ran out with the socket still up; one sent again that gets no answer either ends
// the send as unanswered, and its draft goes back to the composer (WIRE-SUBMIT-01, WIRE-SOCKET-01).
//
// Until the server gives the feed (S1-11), a window made with threadList lists the threads itself from thread/list and the status events
// (adapter/thread-list.ts), into the feed's slice in the feed's own shape, so the sidebar draws one kind of record either way. The read is
// one of the reconnect's reads, so the events that come while it is on its way apply after its answer. A read of the list at any other
// time (a Retry, a thread brought back from the archive, which is read alone) holds only the list's own events, so the shown thread's turn
// streams on meanwhile. Once a hello switches the feed on, the feed is read instead and nothing is listed here.
//
// The store keeps the timelines of the threads the window opened last (CONV-HISTORY-02, PERF-P4): a thread shown, opened by the person
// or read ahead is opened, and the one opened longest ago goes, with its streams here, once more than the cache's threads are kept. The
// server sends every thread's frames to every window, so the frames of a thread the cache does not hold are kept only while the cache
// has room for it; any other is read whole when it opens. A thread's earlier turns come a page at a time from the cursor its newest page
// gave (readEarlier, WIRE-HISTORY-01), and the pointer resting on a thread's row reads its newest page ahead (readAhead).
//
// Streamed text is kept outside React's state: each delta goes into its item's buffer, and the buffers are written into the store at most
// once per animation frame, all in one change, so a delta redraws its own item's row and nothing else, once a frame at most
// (PERF-P1, PRIN-CALM-01). Every other frame changes the store as it comes. Production code checks no frame against the wire contract;
// the development build hands every frame to check (src/protocol/dev-check.ts), which logs those that do not match.

/** What the adapter needs of the socket: a request answered with its result, which fails on an error or a closed socket. */
export interface Transport {
  request(method: string, params: unknown): Promise<unknown>;
}

/** A message from the server: a notification, or a request of the server's to the window (with its id). */
export interface ServerMessage {
  readonly id?: string | number;
  readonly method: string;
  readonly params?: unknown;
}

export interface TimelineAdapterOptions {
  readonly store: TrebellStore;
  readonly transport: Transport;
  /** Runs the flush at the next animation frame; the default is the browser's requestAnimationFrame. */
  readonly schedule?: (run: () => void) => unknown;
  readonly cancel?: (handle: unknown) => void;
  /** Checks a message from the server, or the result of a request (with the request's method), against the wire contract. */
  readonly check?: (message: unknown, method: string | null) => void;
  /**
   * Whether a thread the window holds no turn of is read with its newest turns when it shows, as a window that draws the thread's
   * conversation opens it (WIRE-RESUME-01: the resume, then its pages). Off, such a show reads the resume alone, and the newest turns are
   * read only to catch up a thread whose turns the window holds.
   */
  readonly newestTurnsOnOpen?: boolean;
  /**
   * Whether the window lists the threads from thread/list and the status events while the server gives no feed (S1-11): the app's window,
   * whose sidebar draws them. Off, a window without the feed lists nothing, as the gallery's pages, which draw no sidebar.
   */
  readonly threadList?: boolean;
}

// Each streamed field of an item is a channel: its text (text items), its output (commands) or one content part (reasoning). length is
// what the window holds, in the store and in pending together; pending waits for the next frame's flush.
interface Channel {
  length: number;
  pending: string;
}
interface Delta {
  readonly channel: string;
  readonly offset: number;
  readonly delta: string;
}
interface ItemStream {
  readonly threadId: string;
  readonly turnId: string;
  readonly itemId: string;
  readonly channels: Map<string, Channel>;
  /** An item read is on its way; the item's deltas wait in held until its answer. */
  reading: boolean;
  held: Delta[];
  /** The item completed: its text is whole, and a delta for it is dropped. */
  completed: boolean;
}

interface Opening {
  readonly threadId: string;
  readonly kind: "resume" | "ahead";
  /** A key press while the resume is pending may already have interrupted this exact feed turn. */
  interruptedTurnId?: string;
}

interface Read {
  readonly opening?: Opening;
  send(): Promise<unknown>;
  apply(result: unknown): void;
  failed(error?: unknown): void;
}

/**
 * A send whose submit has not been answered yet: the submit as it was sent, which goes again under the same client id; whether it was
 * sent again already (after a reconnect, or after its first 60 s ran out); whether it is on its way now; and whether the person pressed
 * Stop for it, which goes as the submission's cancel once the answer names the submission.
 */
interface Unanswered {
  readonly params: SubmitParams;
  again: boolean;
  sending: boolean;
  stop: ((refused?: string) => void) | null;
}

/**
 * What of the list waits for a read of it on its way: one of the list's own events, with the time it came (whole: a frame that is the
 * list's alone, the feed's changes, applied whole; else only the list's part, as the timeline applied the rest), or a thread a move's
 * answer gave.
 */
type ListWaiting = { readonly message: ServerMessage; readonly at: number; readonly whole: boolean } | { readonly listed: ListedThread };

/** One step of a change of the store: the slices it changes, worked out from the store as the steps before it left it. */
type Step = (state: TimelineSlices) => Partial<TimelineSlices>;

/**
 * What a thread's resume read gets: the resume's answer, the thread's newest turns, oldest first, and the cursor of the page before them
 * (WIRE-HISTORY-01). turns is null when the window held no turn of the thread, so read none, and false when that read failed or did not
 * answer with a page.
 */
interface Resumed {
  readonly resumed: unknown;
  readonly failure?: string;
  readonly turns: readonly TimelineTurn[] | null | false;
  readonly cursor: string | null;
}

// The frames that give a thread's timeline: kept only for a thread the cache holds, or takes in while it has room.
const TIMELINE_FRAMES: ReadonlySet<string> = new Set([
  "item/started",
  "item/completed",
  "item/notSent",
  "item/agentMessage/delta",
  "item/reasoning/textDelta",
  "item/commandExecution/outputDelta",
  "item/tool/progress",
  "turn/started",
  "turn/completed",
  "trebell/turn/phase",
  "trebell/turn/plan",
  "trebell/turn/retry",
  "trebell/turn/changes",
  "thread/tokenUsage/updated",
  "thread/compacted",
  "error",
]);

/** The requests of the server's that wait on the person (WIRE-REQUEST-01), which the store keeps until they are answered. */
const PERSON_REQUESTS: ReadonlySet<string> = new Set([
  "item/tool/requestApproval",
  "applyPatchApproval",
  "execCommandApproval",
  "item/tool/requestUserInput",
  "mcpServer/elicitation/request",
]);
// Both trebell/threads/list and thread/list give the window 200 records at a time.
const LIST_PAGE = 200;
const TURN_PAGE = 20;
// A window may never reopen an evicted thread. Bound its outstanding drafts separately from the ten timelines.
const MAX_EVICTED_STEERS = 100;

const asRecord = (value: unknown): Record<string, unknown> | null => (value !== null && typeof value === "object" ? (value as Record<string, unknown>) : null);
const isId = (value: unknown): value is string => typeof value === "string" && value.length > 0;
const hasItem = (params: { item?: unknown } | null): params is { item: TimelineItem } => isId(asRecord(params?.item)?.["id"]) && isId(asRecord(params?.item)?.["type"]);
// A request can be answered while its thread is still loading. Only the position of its card has to wait in frame order.
type HeldFrame = ServerMessage | { readonly params: { readonly threadId: string }; readonly place: () => void };
const threadOf = (message: HeldFrame): string | null => {
  const threadId = asRecord(message.params)?.["threadId"];
  return isId(threadId) ? threadId : null;
};
/** Whether the store holds a turn as ended: completed, failed or stopped. */
const ended = (turn: TurnRecord | undefined): boolean => turn !== undefined && turn.status !== "inProgress";
// Whether a step is of work that its harness follows past the turn's end, and that has not ended itself (WIRE-SHAPE-02's runsPastTurn).
const runsOn = (item: ItemRecord | undefined): boolean => {
  const step = asRecord(item);
  return step?.["runsPastTurn"] === true && (step["status"] === "inProgress" || step["status"] === "pending");
};
/** Whether the store holds a turn as ended with every item it has. */
const endedWhole = (turn: TurnRecord | undefined): boolean => ended(turn) && turn?.itemsWhole === true;

// Force stop and the retry watch can both finish a turn before the harness reports a missed steer.
// Only reopen a whole turn for a delivery note missing from this window's copy, or for work that ran on past it: that may have ended, or
// lost the harness that ran it, while the window was away.
function needsEnd(state: TimelineSlices, threadId: string, turn: TimelineTurn): boolean {
  if (turn.status === "inProgress") return false;
  const key = turnKey(threadId, turn.id);
  if (!endedWhole(state.turns.byKey[key])) return true;
  const held = state.items.byThread[threadId]?.[key];
  if (Object.values(held?.byKey ?? {}).some(runsOn)) return true;
  if ((turn.status !== "cancelled" && turn.status !== "failed") || !Array.isArray(turn.items)) return false;
  return turn.items.some(item => {
    if (item.type !== "userMessage" || !isId(item["notSent"])) return false;
    const previous = held?.byKey[itemKey(threadId, turn.id, item.id)];
    return previous?.type === "userMessage" && !previous["notSent"];
  });
}
// Whether a turn's end gives every item of the turn: a turn/completed always does, and so does a page's turn unless the page gives it
// lighter than whole (its itemsView, WIRE-HISTORY-01).
const givesWhole = (turn: TimelineTurn): boolean => Array.isArray(turn.items) && (asRecord(turn)?.["itemsView"] ?? "full") === "full";
// The turns of a page of turns that the window can write, oldest first; false for an answer that is no page of turns.
function pageTurns(answer: unknown): readonly TimelineTurn[] | false {
  const data = asRecord(answer)?.["data"];
  if (!Array.isArray(data)) return false;
  return (data as unknown[]).filter((turn): turn is TimelineTurn => isId(asRecord(turn)?.["id"]) && isId(asRecord(turn)?.["status"])).reverse();
}
// Cursors are opaque. Only null says there is no next page. An unreadable cursor must not turn a partial read into a full one.
const nextCursorOf = (answer: unknown): string | null | false => {
  const cursor = asRecord(answer)?.["nextCursor"];
  return cursor === null || (isId(cursor) && cursor.trim()) ? cursor : false;
};

// A reconnect holds frames while it follows pages. Bound that wait by the socket's ordinary read time, not by the size of a
// valid list. Fresh cursor names alone are not progress: a continuation must also bring new ids. A repeated cursor ends a list
// (SIDEBAR-LIST-01), but cannot bridge missing turns. A failed read leaves the last good snapshot in place for Retry.
function pageWalk(kind: "list" | "history") {
  const cursors = new Set<string>();
  const deadline = performance.now() + 60_000;
  let previous = -1;
  return (answer: unknown, count: number): string | null => {
    const next = nextCursorOf(answer);
    if (next === null) return null;
    if (next === false) throw new Error();
    if (kind === "list" && cursors.has(next)) return null;
    if (cursors.has(next) || count === previous || performance.now() >= deadline) throw new Error();
    cursors.add(next);
    previous = count;
    return next;
  };
}
// The code of a request's error that the server answered, or null for a request that got no answer.
const errorCode = (error: unknown): number | null => {
  const code = asRecord(error)?.["code"];
  return typeof code === "number" ? code : null;
};
// A cursor the server no longer knows (WIRE-HISTORY-01).
const UNKNOWN_CURSOR = -32602;
// A failed read's reason as the server or the socket said it, or null when it said none (an answer that holds no list).
const failureText = (error: unknown): string | null => (error instanceof Error && error.message ? error.message : null);
/** Why the server refused a request, in its words. A request no answer came to was not refused. */
const refusedWords = (error: unknown): string | undefined => (errorCode(error) === null ? undefined : (failureText(error) ?? undefined));

function frameScheduler(): { schedule: (run: () => void) => unknown; cancel: (handle: unknown) => void } {
  if (typeof requestAnimationFrame === "function") return { schedule: run => requestAnimationFrame(run), cancel: handle => cancelAnimationFrame(handle as number) };
  return { schedule: run => setTimeout(run, 16), cancel: handle => clearTimeout(handle as ReturnType<typeof setTimeout>) };
}

export class TimelineAdapter {
  readonly #store: TrebellStore;
  readonly #transport: Transport;
  readonly #schedule: (run: () => void) => unknown;
  readonly #cancel: (handle: unknown) => void;
  readonly #check: ((message: unknown, method: string | null) => void) | null;
  readonly #newestTurnsOnOpen: boolean;
  readonly #threadList: boolean;
  // The threads listed from thread/list while the server gives no feed, by id, and the position of the records made from them.
  readonly #listed = new Map<string, ListedThread>();
  #listSeq = 0;
  // A read of the thread list (the feed's or thread/list's) is on its way: a Retry while it is reads nothing more.
  #listReading = false;
  // The reads of the list on their way that are no reconnect's (a Retry, a thread brought back from the archive). While one is, the
  // list's own events wait in listWaiting and apply in their order once none is; every other frame applies as it comes, so a turn
  // streams on while the list is read. A reconnect's reads hold every frame instead (WIRE-RESYNC-02).
  #listReads = 0;
  #listWaiting: ListWaiting[] = [];
  readonly #streams = new Map<string, ItemStream>();
  // The person's Compacts made in this window, counted for their keys.
  #compacts = 0;
  // Those of them the person stopped, until the server says how they ended.
  readonly #stoppedCompacts = new Set<string>();
  readonly #dirty = new Set<string>();
  #flushHandle: unknown = null;
  #features: ReadonlySet<string> = new Set();
  #connected = false;
  // Reconnects hold every frame. Otherwise only the latest read of each thread holds its frames: an open takes over from a hover,
  // and a read that outlived its cache entry cannot write into a new one or release its frames.
  #holdingAll = 0;
  #resync: Promise<void> = Promise.resolve();
  readonly #opening = new Map<string, Opening>();
  // New frames and a hover page can arrive for a hidden thread after reconnect. Only reaching the turn from before the drop
  // proves there is no gap between those new turns and the history the person already loaded.
  readonly #beforeDrop = new Map<string, string>();
  // Scrolling can ask for another page as soon as the previous one lands. Track progress across those separate reads.
  readonly #earlier = new Map<string, { cursors: Set<string>; turns: Set<string>; restarted: boolean }>();
  #held: HeldFrame[] = [];
  #shown: string | null = null;
  // A lookup starts no session and holds no frames. A resume supersedes it even on the same connection.
  readonly #recordReads = new Map<string, Array<(reason: string | null) => void>>();
  #lastArchived: ThreadFeedRecord | undefined;
  // The sends whose submit has not been answered yet, by client id.
  readonly #unanswered = new Map<string, Unanswered>();
  // Only the sender has these. They carry no timeline and do not participate in rendering or reconnect retries.
  #evictedSteers: { send: SendRecord; receipt: SubmissionRecord }[] = [];
  readonly #forcing = new Set<string>();
  readonly #queueListeners = new Set<(threadId: string) => void>();
  // Each drop starts a new generation: an answer to a read of an earlier one is not applied.
  #generation = 0;

  constructor(options: TimelineAdapterOptions) {
    this.#store = options.store;
    this.#transport = options.transport;
    const frames = frameScheduler();
    this.#schedule = options.schedule ?? frames.schedule;
    this.#cancel = options.cancel ?? frames.cancel;
    this.#check = options.check ?? null;
    this.#newestTurnsOnOpen = options.newestTurnsOnOpen === true;
    this.#threadList = options.threadList === true;
  }

  /** The thread the window shows, whose missing items are read again; null for none. */
  get shownThread(): string | null {
    return this.#shown;
  }

  /**
   * A notification from the server. Frames that come before the socket is ready, or on a socket whose hello did not switch the timeline
   * on (a server older than the hello), are the classic's, which the new UI does not read (WIRE-HELLO-01).
   */
  receive(message: ServerMessage): void {
    if (!this.#connected) return;
    // A withdrawal is not a timeline delta. Retire the buttons at once, even while the thread's resume is on its way.
    if (message.method === "serverRequest/resolved") {
      this.#check?.(message, null);
      const resolved = message.params as ServerRequestResolvedParams | null;
      if (resolved && resolved.requestId !== undefined) this.finishRequest(resolved.requestId, resolved.threadId);
      return;
    }
    if (!this.#features.has("timeline")) return;
    this.#check?.(message, null);
    if (this.#holds(message)) this.#held.push(message);
    else this.#apply(message);
  }

  /**
   * A request of the server's: an approval, a question or a form is kept in the store until it is answered or resolved, and the
   * adapter says it took it; any other it leaves to the socket, which refuses it.
   */
  serverRequest(request: ServerMessage & { readonly id: string | number }): boolean {
    if (!this.#connected || !PERSON_REQUESTS.has(request.method)) return false;
    if (this.#features.has("timeline")) this.#check?.(request, null);
    const threadId = asRecord(request.params)?.["threadId"];
    this.#write(state => withRequest(state, { id: request.id, method: request.method, threadId: isId(threadId) ? threadId : null, params: request.params }));
    return true;
  }

  /** While a read holds frames, locate the request after the frames that preceded it and before any later turn starts. */
  deferRequestPlace(threadId: string, place: () => void): boolean {
    const marker = { params: { threadId }, place };
    if (!this.#holds(marker)) return false;
    this.#held.push(marker);
    return true;
  }

  /** A local answer or a withdrawal ends just the pending request named in its own thread. */
  finishRequest(id: string | number, threadId?: string | null): void {
    this.#write(state => {
      const pending = state.requests.byId[String(id)];
      if (!pending || pending.id !== id || (threadId != null && pending.threadId !== threadId)) return {};
      return withoutRequest(state, id);
    });
  }

  /**
   * The socket is ready with the features the hello switched on. Before it applies any frame, the window reads again the thread it
   * shows, then the feed, then each submission still on its way, holding the frames that come meanwhile (WIRE-RESYNC-02); and it sends
   * again, under the same client id, the submit of each send whose submit the drop left unanswered (WIRE-SUBMIT-01), or ends that send
   * as unanswered when the new hello no longer switches the submit on.
   */
  connected(features: readonly string[]): void {
    this.#features = new Set(features);
    this.#connected = true;
    const reads: Read[] = [];
    // The new hello is in the store before the screen sees it. Never resume a viewer left by the old socket.
    if (this.#shown !== null && !this.#readable(this.#shown)) this.#shown = null;
    if (this.#shown !== null && this.#can("timeline")) reads.push(this.#resumeRead(this.#shown));
    const list = this.#threadsRead();
    if (list) reads.push(list);
    if (this.#can("submit")) {
      const state = this.#store.getState();
      const onItsWay = new Set<string>();
      for (const submission of Object.values(state.submissions.byId)) if (submission.state === "running") onItsWay.add(submission.id);
      // A send answered with its submission before any of the submission's events came holds no record of it yet: it is on its way too.
      for (const send of Object.values(state.sends.byClientId)) if (send.submissionId !== null && !state.submissions.byId[send.submissionId]) onItsWay.add(send.submissionId);
      for (const submissionId of onItsWay) reads.push(this.#submissionRead(submissionId));
    }
    this.#resync = this.#readAgain(reads, true);
    for (const [clientMessageId, held] of this.#unanswered) {
      if (held.sending) continue;
      // A server that no longer takes the submit cannot be asked again: the window stops waiting for the send, whose turn may have started.
      if (!this.#can("submit") || (held.params.harness !== "native" && !this.#store.getState().connection.harnessSends.includes(held.params.harness))) {
        this.#unanswered.delete(clientMessageId);
        held.stop?.();
        this.#write(state => withSendUnanswered(state, clientMessageId));
        continue;
      }
      held.again = true;
      this.#sendSubmit(clientMessageId, held);
    }
  }

  /**
   * The socket dropped. The item reads and the holds of its generation end; the requests that waited on the person go, since the server
   * asks them again of the window that connects next; and every thread copy may miss frames now, so each is out of date until read.
   */
  dropped(): void {
    this.#connected = false;
    this.#generation += 1;
    for (const stream of this.#streams.values()) {
      if (!stream.reading) continue;
      stream.reading = false;
      stream.held = [];
    }
    this.#holdingAll = 0;
    this.#opening.clear();
    this.#recordReads.clear();
    // The list's own events that waited for a read the drop cut off go with it: the reconnect reads the whole list again.
    this.#listReads = 0;
    this.#listWaiting = [];
    this.#release();
    this.flush();
    // A read of the list that the drop cut off is no read under way any more: the reconnect reads the list again.
    if (this.#listReading) {
      this.#listReading = false;
      this.#write(state => ({ threadList: { ...state.threadList, reading: false } }));
    }
    // A thread read when the socket dropped is out of date too: its read went with the socket, and the next show reads it again.
    this.#write(state => {
      const threads = new Set([...Object.keys(state.turns.byThread), ...Object.keys(state.sync.byThread)]);
      const byThread = { ...state.sync.byThread };
      let history = state.history;
      this.#earlier.clear();
      for (const threadId of threads) {
        byThread[threadId] = "outOfDate";
        const last = state.turns.byThread[threadId]?.at(-1);
        const turn = last && state.turns.byKey[last];
        if (turn && !this.#beforeDrop.has(threadId)) this.#beforeDrop.set(threadId, turn.id);
        // Only a drop with no turn to reconnect to invalidates a known empty start. The first offline page may now have a cursor.
        if (!last && history.byThread[threadId]?.cursor === null) {
          const { [threadId]: empty, ...others } = history.byThread;
          history = { byThread: others };
        }
      }
      return { history, sync: { ...state.sync, byThread, holdingFrames: false }, ...(Object.keys(state.requests.byId).length ? { requests: { byId: {} } } : {}) };
    });
  }

  /**
   * The thread the window shows, which is opened in the cache and stays there while it shows. A thread it has not read, or whose copy is
   * out of date, is read now; its own frames wait for the read, and every other frame applies as it comes.
   */
  showThread(threadId: string | null): void {
    if (this.#connected && threadId !== null && !this.#readable(threadId)) threadId = null;
    this.#shown = threadId;
    if (threadId === null) return;
    this.#open(threadId);
    if (!this.#can("timeline")) return;
    const { byThread, openFailures } = this.#store.getState().sync;
    const sync = byThread[threadId];
    if (this.#opening.get(threadId)?.kind === "resume" || (openFailures?.[threadId] === undefined && (sync === "current" || sync === "reading"))) return;
    void this.#readAgain([this.#resumeRead(threadId)]);
  }

  /**
   * The person opens a thread (CONV-HISTORY-02, SIDEBAR-OPEN-01): it shows, from the cache at once when the cache holds it, and it reads
   * its resume all the same, with its newest turns, whose answers show in place. The thread already shown reads nothing again.
   */
  openThread(threadId: string): void {
    if (threadId === this.#shown) return;
    this.showThread(threadId);
    if (this.#shown !== threadId) return;
    const sync = this.#store.getState().sync.byThread[threadId];
    if ((sync === "current" || sync === "reading") && this.#opening.get(threadId)?.kind !== "resume" && this.#can("timeline")) void this.#readAgain([this.#resumeRead(threadId)]);
  }

  /**
   * The person comes back to the window. Meanwhile they may have gone on with the thread it shows in a terminal, which Claude Code allows
   * (WIRE-CLAUDE-02): the server looks, and sends what was added there as frames.
   */
  comeBack(): void {
    const threadId = this.#shown;
    const state = this.#store.getState();
    if (threadId === null || state.sync.byThread[threadId] !== "current" || threadOwner(state, threadId) !== "claude" || !this.#can("timeline")) return;
    this.#request("trebell/thread/view", { threadId }).catch(() => {});
  }

  /**
   * Reads a thread ahead of its open, as the pointer rests on its row (CONV-HISTORY-02): one page of its newest turns, which starts nothing
   * on the server, never its resume. The thread is opened in the cache. Nothing is sent for a thread the cache holds in step or reads
   * already. Returns whether it sent the read.
   */
  readAhead(threadId: string): boolean {
    if (!this.#can("timeline") || !isId(threadId)) return false;
    const state = this.#store.getState();
    const sync = state.sync.byThread[threadId];
    if (state.sync.openFailures?.[threadId] !== undefined || sync === "reading" || (sync === "current" && cacheHolds(state.cache, threadId))) return false;
    this.#open(threadId);
    void this.#readAgain([this.#pageRead(threadId)]);
    return true;
  }

  /**
   * Reads a thread's own record without its turns (thread/read), which starts nothing on the server, for a thread whose harness the window
   * must know before it reads more of it: a thread's resume starts the session of a harness that does not open its sessions lazily, as
   * Claude Code's (PRIN-NATIVE-01). The record goes into the store's threads, as a resume's does, and the thread is neither shown nor
   * opened in the cache. A draft and a lane on the same socket share one read and its failure reason. A late answer from the
   * previous socket must not select a project for the draft or clear the next read. Returns whether a new read was sent.
   */
  readThreadRecord(threadId: string, settled?: (reason: string | null) => void): boolean {
    if (!this.#can("timeline") || !isId(threadId) || this.#opening.get(threadId)?.kind === "resume") return false;
    const pending = this.#recordReads.get(threadId);
    if (pending) {
      if (settled) pending.push(settled);
      return false;
    }
    // The waiting callbacks identify this lookup. A resume, removal or disconnect invalidates all of them at once.
    const listeners = settled ? [settled] : [];
    this.#recordReads.set(threadId, listeners);
    this.#write(state => withOpenFailure(state, threadId, null));
    const finish = (thread: TimelineThread | null, reason: string | null): void => {
      if (this.#recordReads.get(threadId) !== listeners) return;
      this.#recordReads.delete(threadId);
      if (thread) {
        this.#write(state => withThread(state, thread));
        // The header, row actions and shortcuts all use the list. Keep its newer title, status and position.
        const listed = this.#listing() && this.#listed.get(threadId);
        if (listed && !listed.harness) this.#putListed(listed);
      } else if (!this.#store.getState().feed.records[threadId]?.harness) this.#write(state => withOpenFailure(state, threadId, reason));
      for (const listener of listeners) listener(reason);
    };
    void this.#request("thread/read", { threadId, includeTurns: false }).then(
      result => {
        const thread = asRecord(asRecord(result)?.["thread"]);
        if (thread?.["id"] === threadId && isId(thread["runtime"])) finish(thread as unknown as TimelineThread, null);
        else finish(null, "");
      },
      error => finish(null, failureText(error) ?? ""),
    );
    return true;
  }

  /**
   * The next page of a thread's earlier turns (CONV-HISTORY-01): 20 whole turns from the cursor its history holds, one page at a time. A
   * page that fails keeps its reason for the line that offers Retry; a cursor the server no longer knows reads the thread again from its
   * resume (WIRE-HISTORY-01); a page that got no answer (the socket dropped) can be asked for again. An answer is applied only while the
   * thread's history still waits for that page: a thread the cache dropped and opened again meanwhile goes on from its newest page, and a
   * page from the cursor it had would leave the turns between them never to load. Returns whether it sent the read.
   */
  readEarlier(threadId: string): boolean {
    const history = this.#store.getState().history.byThread[threadId];
    if (!this.#can("timeline") || !this.#readable(threadId) || !history || history.cursor === null || history.state === "loading") return false;
    const { cursor } = history;
    // A failed page is read only by a person's Retry. The automatic walk must not start itself again forever.
    if (history.state === "failed") this.#earlier.delete(threadId);
    const walk = this.#earlier.get(threadId) ?? { cursors: new Set<string>(), turns: new Set<string>(), restarted: false };
    this.#earlier.set(threadId, walk);
    // A thread opened again after Undo can be waiting for the same cursor, but not for this request.
    const loading = { cursor, state: "loading", reason: null } as const;
    this.#write(state => withHistory(state, threadId, loading));
    const waits = (): boolean => {
      const state = this.#store.getState();
      return cacheHolds(state.cache, threadId) && state.history.byThread[threadId] === loading;
    };
    this.#request("thread/turns/list", { threadId, limit: TURN_PAGE, sortDirection: "desc", itemsView: "full", cursor }).then(
      answer => {
        if (!waits()) return;
        const turns = pageTurns(answer);
        const next = nextCursorOf(answer);
        walk.cursors.add(cursor);
        const before = walk.turns.size;
        if (turns) for (const turn of turns) walk.turns.add(turn.id);
        if (turns === false || next === false || (next !== null && (walk.cursors.has(next) || walk.turns.size === before))) {
          this.#write(state => withHistory(state, threadId, { cursor, state: "failed", reason: null }));
          return;
        }
        if (next === null) this.#earlier.delete(threadId);
        this.#writeOlder(threadId, turns, next);
      },
      (error: unknown) => {
        if (!waits()) return;
        const code = errorCode(error);
        if (code === UNKNOWN_CURSOR && !walk.restarted) {
          // The fresh page can point back through already loaded turns. Let it cross them once, not restart in a loop.
          walk.restarted = true;
          walk.cursors.clear();
          walk.turns.clear();
          this.#write(state => ({ history: { byThread: Object.fromEntries(Object.entries(state.history.byThread).filter(([id]) => id !== threadId)) } }));
          if (this.#can("timeline")) void this.#readAgain([this.#resumeRead(threadId)]);
          return;
        }
        const reason = code !== null && error instanceof Error && error.message ? error.message : null;
        this.#write(state => withHistory(state, threadId, { cursor, state: code === null ? "idle" : "failed", reason }));
      },
    );
    return true;
  }

  /**
   * The person's Compact of a thread's context (CONV-COMPACT-01): its compaction runs after the thread's last turn until the server says
   * it is done (thread/compacted, or the request's answer) or answers why it could not compact. A request that got no answer (the socket
   * dropped) leaves it running: the server may still finish it, which its event or the thread's next read says. Returns false, sending
   * nothing, while the socket is not ready.
   */
  compact(threadId: string): boolean {
    if (!this.#connected || !isId(threadId)) return false;
    this.#compacts += 1;
    const key = `compact-${String(this.#compacts)}`;
    this.#write(state => withCompactionStarted(state, threadId, key, null, this.#serverNow()));
    this.#request("thread/compact/start", { threadId }).then(
      result => {
        // Grok Build compacts in a turn of its own, which has only started: it says how that went, where it happened.
        if (isId(asRecord(asRecord(result)?.["turn"])?.["id"])) return this.#write(state => withoutCompaction(state, threadId, key));
        const id = asRecord(asRecord(result)?.["compaction"])?.["id"];
        this.#write(state => withCompactionEnd(state, threadId, key, { state: "done", id: isId(id) ? id : null }));
      },
      (error: unknown) => {
        // An answer with an error is the server's refusal, in plain words; no answer at all is no end of the compaction.
        if (typeof asRecord(error)?.["code"] !== "number") return;
        const message = error instanceof Error && error.message ? error.message : null;
        this.#write(state => withCompactionEnd(state, threadId, key, this.#stoppedCompacts.delete(key) ? { state: "stopped" } : { state: "failed", reason: message }));
      },
    );
    return true;
  }

  /**
   * The person's Stop of the compaction their Compact runs between the turns (CONV-STOP-01), of a harness that can end one. It has no
   * turn, so the Stop names the thread alone. Returns false, sending nothing, when none runs or the socket is not ready.
   */
  stopCompaction(threadId: string, release: () => void = () => {}): boolean {
    const running = this.#store.getState().compactions.byThread[threadId]?.find(record => record.state === "running" && record.submissionId === null);
    if (!running || !this.#canStop(threadId)) return false;
    this.#stoppedCompacts.add(running.key);
    return this.#sendInterrupt(threadId, undefined, () => {
      this.#stoppedCompacts.delete(running.key);
      release();
    });
  }

  /**
   * The person's send (WIRE-SUBMIT-01): one trebell/turn/submit. The send is kept from the press under the message's client id, so the
   * conversation shows the message and its working line at once, before the server answers (CONV-MSG-01, CONV-LIVE-01); the answer
   * names the submission, whose steps the working line then names until its turn starts (WIRE-SUBMIT-02). An answer with an error is the
   * server's refusal of params it could not read: nothing started, and the message leaves (WIRE-SUBMIT-01). A submit that got no answer
   * is sent again as it was, since the server takes the same client id once: after the reconnect when the socket dropped, at once when
   * its 60 s ran out with the socket up (once: one sent again that gets no answer either ends the send as unanswered). Meanwhile its
   * submission's events, or the thread's next read, may say what became of it. modelLabel: the model's name as the window shows it, for
   * the working line until the turn names its own. Returns false, sending nothing, while the socket is not ready, the server takes no
   * submit, or the client id was sent already.
   */
  submit(params: SubmitParams, modelLabel: string | null = null): boolean {
    const { clientMessageId } = params;
    if (!this.#can("submit") || !isId(clientMessageId) || this.#store.getState().sends.byClientId[clientMessageId]) return false;
    const threadId = "threadId" in params.target ? params.target.threadId : null;
    // A new press needs the current thread's access level. Recovery of a send already in flight uses #sendSubmit directly.
    const sync = this.#store.getState().sync;
    const current = threadId === null ? undefined : sync.byThread[threadId];
    if (threadId !== null && (sync.holdingFrames || (current !== undefined && current !== "current"))) return false;
    // Another harness takes a message only on the socket that granted it, and only for a thread of its own that is on screen and current.
    if (params.harness !== "native") {
      const state = this.#store.getState();
      if (!state.connection.harnessSends.includes(params.harness) ||
          (threadId !== null && (current !== "current" || threadOwner(state, threadId) !== params.harness))) return false;
    }
    this.#write(state =>
      withSendStarted(state, {
        clientMessageId,
        threadId,
        draft: params.draft,
        harness: params.harness,
        model: params.model,
        modelLabel,
        effort: params.thinking || "default",
        permissionMode: params.permissionMode,
        followUp: params.followUp,
        submissionId: null,
        refused: false,
        reason: null,
        unanswered: false,
      }),
    );
    const held: Unanswered = { params, again: false, sending: false, stop: null };
    this.#unanswered.set(clientMessageId, held);
    this.#sendSubmit(clientMessageId, held);
    return true;
  }

  // One submit of a send on its way. The answer names the submission, or refuses the send; no answer at all (the socket dropped, or 60 s
  // went by) leaves the send waiting to be sent again, unless it had been sent again already and its 60 s ran out too.
  #sendSubmit(clientMessageId: string, held: Unanswered): void {
    held.sending = true;
    const answered = (): boolean => {
      held.sending = false;
      if (this.#unanswered.get(clientMessageId) !== held) return false;
      this.#unanswered.delete(clientMessageId);
      return true;
    };
    this.#request("trebell/turn/submit", held.params).then(
      result => {
        if (!answered()) return;
        const submissionId = asRecord(result)?.["submissionId"];
        // An answer that names no submission leaves nothing to follow: the window stops waiting for it, as for one never answered.
        if (!isId(submissionId)) {
          held.stop?.();
          this.#write(state => withSendUnanswered(state, clientMessageId));
          return;
        }
        this.#write(state => withSendAnswered(state, clientMessageId, submissionId));
        const outcome = held.again ? this.#readRetry(submissionId, this.#generation) : null;
        // Do not wait for a read to cancel a checkpoint. Only a too-late cancel needs the resumed turn.
        if (held.stop) this.#cancelSubmission(clientMessageId, submissionId, held.stop, outcome);
      },
      (error: unknown) => {
        if (typeof errorCode(error) === "number") {
          if (answered()) {
            held.stop?.();
            this.#write(state => withSendAnswered(state, clientMessageId, null, failureText(error)));
          }
          return;
        }
        held.sending = false;
        if (this.#unanswered.get(clientMessageId) !== held) return;
        // A socket that closed takes its unanswered requests with it: the reconnect sends this one again. One whose 60 s ran out is sent
        // again at once, the first time; the second time the window stops waiting for it.
        if (asRecord(error)?.["reason"] !== "timeout") return;
        if (!held.again) {
          held.again = true;
          this.#sendSubmit(clientMessageId, held);
          return;
        }
        this.#unanswered.delete(clientMessageId);
        held.stop?.();
        this.#write(state => withSendUnanswered(state, clientMessageId));
      },
    );
  }

  // The reconnect's read set predates this id. The relay repeats the answer, not the events it sent while we were away.
  // Apply the resume and its held events first, so an unknown outcome cannot return a draft already present in the turn.
  async #readRetry(submissionId: string, generation: number): Promise<void> {
    await this.#resync;
    if (generation !== this.#generation || !this.#can("submit")) return;
    const previous = this.#store.getState().submissions.byId[submissionId];
    if (previous && previous.state !== "running") return;
    await this.#sendReads([this.#submissionRead(submissionId)], generation);
  }

  /**
   * The person's Stop of a send on its way, before its turn exists (WIRE-SUBMIT-03, CONV-STOP-01): one trebell/submission/cancel, sent
   * once the submit's answer names the submission if it has not come yet. A cancel answered too late, the turn there already, stops that
   * turn with turn/interrupt. Returns false, sending nothing, while the socket is not ready or the send is not on its way.
   */
  cancelSend(clientMessageId: string, release: (refused?: string) => void = () => {}): boolean {
    if (!this.#can("submit")) return false;
    const send = this.#store.getState().sends.byClientId[clientMessageId];
    if (!send || send.refused || send.unanswered) return false;
    if (send.submissionId !== null) {
      this.#cancelSubmission(clientMessageId, send.submissionId, release);
      return true;
    }
    const held = this.#unanswered.get(clientMessageId);
    if (!held) return false;
    held.stop = release;
    return true;
  }

  #cancelSubmission(clientMessageId: string, submissionId: string, release: (refused?: string) => void, outcome: Promise<void> | null = null): void {
    const generation = this.#generation;
    this.#request("trebell/submission/cancel", { submissionId }).then(
      async result => {
        const answer = asRecord(result);
        if (answer?.["cancelled"] === true) return;
        const turnId = answer?.["turnId"];
        if (answer?.["cancelled"] !== false || !isId(turnId)) return release();
        const send = this.#store.getState().sends.byClientId[clientMessageId];
        // A Home send may learn its thread only from the outcome. An existing thread already has a target of its own.
        await (outcome && !send?.threadId ? outcome : this.#resync);
        const state = this.#store.getState();
        const submission = state.submissions.byId[submissionId];
        const threadId = send?.threadId ?? submission?.threadId;
        if (generation !== this.#generation || !threadId || send?.followUp === "steer" ||
          (submission?.threadId && submission.threadId !== threadId) || (submission?.turnId && submission.turnId !== turnId)) return release();
        const key = turnKey(threadId, turnId);
        const items = state.items.byThread[threadId]?.[key];
        const opening = items ? openingClientId(items) : null;
        if ((outcome && !state.turns.byKey[key]) || (opening && opening !== clientMessageId) || !this.interrupt(threadId, turnId, release)) release();
      },
      (error: unknown) => release(refusedWords(error)),
    );
  }

  // A socket can be ready before the resume confirms which turn runs. A cached id is not a live Stop target then.
  #canStop(threadId: string, turnId?: string): boolean {
    if (!this.#connected || !isId(threadId) || (turnId !== undefined && !isId(turnId))) return false;
    const state = this.#store.getState();
    const sync = state.sync.byThread[threadId];
    if (state.sync.holdingFrames || (sync !== undefined && sync !== "current")) return false;
    const last = state.turns.byKey[state.turns.byThread[threadId]?.at(-1) ?? ""];
    return !turnId || (!last ? sync === undefined : last.id === turnId && last.status === "inProgress");
  }

  /**
   * The person's Stop of a thread's running turn (CONV-STOP-01): one turn/interrupt, which the server answers once the turn has ended,
   * or as unanswered after its own wait; the stopping phases say how it goes (WIRE-PHASE-02). Returns false while the socket is not ready.
   * release: the press is over with the turn still running, with the server's reason when it refused the Stop.
   */
  interrupt(threadId: string, turnId?: string, release: (refused?: string) => void = () => {}): boolean {
    if (!this.#canStop(threadId, turnId)) return false;
    return this.#sendInterrupt(threadId, turnId, release);
  }

  /** The keyboard and palette can reach a newly opened thread before its composer knows the turn. A reconnect's old feed cannot. */
  interruptOpening(threadId: string): boolean {
    if (!this.#can("threadFeed") || this.#holdingAll || this.#shown !== threadId) return false;
    const opening = this.#opening.get(threadId);
    const record = this.#store.getState().feed.records[threadId];
    if (opening?.kind !== "resume" || record?.harness !== "native" || record.run !== "working") return false;
    const turnId = record.activeTurnId;
    if (!isId(turnId) || opening.interruptedTurnId === turnId) return false;
    // The relay checks this id against the active turn before touching the session. Never interrupt by thread alone.
    opening.interruptedTurnId = turnId;
    return this.#sendInterrupt(threadId, turnId, () => {
      if (opening.interruptedTurnId === turnId) delete opening.interruptedTurnId;
    });
  }

  #sendInterrupt(threadId: string, turnId: string | undefined, release: (refused?: string) => void): boolean {
    const generation = this.#generation;
    this.#request("turn/interrupt", turnId ? { threadId, turnId } : { threadId }).then(result => {
      if (asRecord(result)?.["ok"] === false) return release();
      // An explicit unanswered result is evidence even if its phase was missed. Never infer that from a socket timeout.
      if (!turnId || generation !== this.#generation || asRecord(result)?.["unanswered"] !== true) return;
      const turn = this.#store.getState().turns.byKey[turnKey(threadId, turnId)];
      if (turn?.status !== "inProgress" || turn.phase?.kind === "stop-unanswered") return;
      const startedAtMs = turn.stopStartedAtMs === null ? this.#serverNow() : turn.stopStartedAtMs + 15_000;
      this.#write(state => withPhase(state, threadId, turnId, { kind: "stop-unanswered", startedAtMs }));
      // A drop is no refusal: the connection's own note says that.
    }, (error: unknown) => release(refusedWords(error)));
    return true;
  }

  /** Force stop of a turn whose Stop went unanswered (CONV-STOP-01): one turn/forceStop. Returns false while the socket is not ready. */
  forceStop(threadId: string, turnId: string): boolean {
    if (!this.#canStop(threadId, turnId)) return false;
    const key = turnKey(threadId, turnId);
    const turn = this.#store.getState().turns.byKey[key];
    if (this.#forcing.has(key) || (turn && (turn.status !== "inProgress" || turn.phase?.kind !== "stop-unanswered"))) return false;
    this.#forcing.add(key);
    const release = (): void => { this.#forcing.delete(key); };
    this.#request("turn/forceStop", { threadId, turnId }).then(release, release);
    return true;
  }

  /** Changes include submissions from other windows. Only the visible queue reads again. */
  watchQueue(listener: (threadId: string) => void): () => void {
    this.#queueListeners.add(listener);
    return () => { this.#queueListeners.delete(listener); };
  }

  queueRequest(method: `thread/queue/${"list" | "update" | "delete" | "reorder" | "add" | "start"}` | "turn/steer", params: { readonly threadId: string; readonly [name: string]: unknown }): Promise<unknown> {
    return this.#request(method, params);
  }

  /** A queued message the person sent into the running turn from this window, once the server says the turn has it (COMPOSER-QUEUE-01). */
  keepSentNow(threadId: string, turnId: string, clientMessageId: string, draft: SubmitDraft): void {
    this.#write(state => withSentNow(state, threadId, turnId, clientMessageId, draft));
  }

  /**
   * Reads the thread list again from its first page (SIDEBAR-EMPTY-01's Retry): the feed, or thread/list while the server gives no feed.
   * Returns false, sending nothing, while the socket is not ready, the window lists no threads, or a read of the list is on its way.
   */
  readThreads(): boolean {
    const read = this.#threadsRead();
    if (!read) return false;
    void this.#readList(read);
    return true;
  }

  /** A title follows the feed, not this request's answer. A late answer must never rename the thread opened next. */
  async rename(threadId: string, name: string): Promise<void> {
    await this.#request("thread/name/set", { threadId, name });
  }

  /**
   * The level or speed picked for what a Codex thread goes on with (WIRE-CODEX-03). It shows at once, and the next message names it, so a
   * server that could not be told now gets it then. model: the one the running turn should go on with. Answers whether that turn took it.
   */
  async keepLevels(threadId: string, { model, modelLabel, ...levels }: { readonly effort?: string | null; readonly serviceTier?: string | null; readonly model?: string; readonly modelLabel?: string | null }): Promise<boolean> {
    if (!model) this.#write(state => withThreadPatch(state, threadId, { settings: { ...asRecord(state.threads.byId[threadId]?.settings), ...levels } }));
    const answer = await this.#request("thread/settings/update", { threadId, ...levels, ...(model ? { model, modelLabel: modelLabel ?? null } : {}) }).catch(() => null);
    return asRecord(answer)?.["changed"] === true;
  }

  /** Carries the thread's last turn on, which was stopped or failed, with no message (WIRE-CONTINUE-01). The server says why it cannot. */
  async continueTurn(threadId: string, turnId: string): Promise<void> {
    await this.#request("trebell/turn/continue", { threadId, turnId });
  }

  /** The model, level or speed picked for the turn that runs (WIRE-CLAUDE-01), which the thread keeps nowhere. Answers whether the turn took them. */
  async goOnWith(threadId: string, levels: { readonly effort?: string | null; readonly serviceTier?: string | null; readonly model?: string; readonly modelLabel?: string | null }): Promise<boolean> {
    return asRecord(await this.#request("thread/settings/update", { threadId, ...levels }).catch(() => null))?.["changed"] === true;
  }

  /** /feedback on a Codex thread: Codex sends OpenAI the thread and its logs, with the person's words. */
  async sendFeedback(threadId: string, reason: string): Promise<void> {
    await this.#request("trebell/thread/feedback", { threadId, reason: reason || null });
  }

  /**
   * Goes on with a thread in another profile of its harness. The server checks that one first and says why it cannot be used. Null once it
   * switched, else what the harness still does in the background, which the switch would end: endWork is the person's yes to that.
   */
  async switchProfile(threadId: string, instanceId: string, endWork = false): Promise<readonly string[] | null> {
    try {
      await this.#request("thread/runtimeInstance/set", { threadId, instanceId, ...(endWork ? { endWork } : {}) });
      return null;
    } catch (error) {
      const work = asRecord(asRecord(error)?.["data"])?.["backgroundWork"];
      if (Array.isArray(work) && work.length > 0) return work.map(String);
      throw error;
    }
  }

  /**
   * Fork from the source's stored settings, never the draft's choices. Reading the record starts no session. Another harness than Trebell
   * Native copies its own thread, settings and all.
   */
  async fork(threadId: string): Promise<string> {
    const source = asRecord(asRecord(await this.#request("thread/read", { threadId, includeTurns: false }))?.["thread"]);
    if (source?.["id"] !== threadId || !isId(source["runtime"])) throw new Error("Thread not found");
    const meta = asRecord(source["providerMeta"]);
    const permissionProfile = meta?.["permissionProfile"] ?? "supervised";
    const answer = await this.#request("thread/fork", {
      threadId, cwd: source["cwd"], threadSource: "trebell-code", excludeTurns: true,
      ...(source["runtime"] === "native" ? { model: source["model"] ?? null, modelProvider: meta?.["modelProvider"] ?? null, permissionProfile, ...permissionPreset(permissionProfile) } : {}),
    });
    const thread = asRecord(asRecord(answer)?.["thread"]);
    const id = thread?.["id"];
    if (!isId(id) || !thread || thread["runtime"] !== source["runtime"]) throw new Error("Thread not found");
    this.#write(state => withThread(state, thread as unknown as TimelineThread));
    return id;
  }

  /** A removal may answer before the next changed frame. Drop the row once, and let that frame update the feed's position. */
  async removeThread(threadId: string, action: "archive" | "delete"): Promise<void> {
    const before = this.#store.getState().feed.records[threadId];
    await this.#request(action === "archive" ? "thread/archive" : "thread/delete", { threadId });
    if (action === "archive") this.#lastArchived = before;
    // Drop this open, not one that replaced it. A late resume of the removed thread must not refill its cache entry.
    if (this.#shown === threadId) this.#shown = null;
    const { cache } = this.#store.getState();
    this.#replaceCache({ opened: cache.opened.filter(id => id !== threadId), touched: cache.touched.filter(id => id !== threadId) }, [threadId]);
    this.#write(state => state.feed.records[threadId] ? withFeed(state, [], [threadId], state.feed.seq ?? 0) : {});
  }

  async unarchive(threadId: string): Promise<string | null> {
    const saved = this.#lastArchived;
    const result = await this.#request("thread/unarchive", { threadId });
    const listed = listedThreadOf(asRecord(result)?.["thread"]);
    // Archive and Undo can cancel out within a single feed interval. Restore the missing row without overwriting a newer frame.
    if (this.#can("threadFeed") && !this.#store.getState().feed.records[threadId]) {
      if (saved?.id === threadId) {
        const section = listed ? listedSection({ ...listed, projectless: saved.project === null }) : saved.section;
        this.#write(state => withFeed(state, [{ ...saved, section }], [], saved.seq));
      } else this.readThreads();
    }
    if (saved === this.#lastArchived) this.#lastArchived = undefined;
    return listed?.sectionName ?? null;
  }

  /**
   * Moves a thread to a section of the relay's (WIRE-FEED-03's sections by their ids: "Pinned", "Settled", "Snoozed"), or back to General
   * or Active with null (SIDEBAR-MOVE-01): one thread/section/move, which keeps the thread's place by activity. The row moves when the
   * changed record or the answer arrives first. A window that lists the threads itself waits for any read of the list on its way. Resolves once the server answers, and fails with the server's error.
   */
  async moveSection(threadId: string, sectionId: string | null): Promise<void> {
    const before = this.#store.getState().feed.records[threadId];
    const result = await this.#request("thread/section/move", { threadId, sectionId, beforeThreadId: null });
    const listed = listedThreadOf(asRecord(result)?.["thread"]);
    if (!listed) return;
    if (!this.#listing()) {
      // An answer can beat the feed. Only its section is authoritative and a changed record that already landed wins.
      if (before && before === this.#store.getState().feed.records[threadId] && listed.sectionName === sectionId) {
        const section = listedSection({ ...listed, projectless: before.project === null });
        this.#write(state => withFeed(state, [{ ...before, section }], [], before.seq));
      }
      return;
    }
    if (this.#listReads > 0) this.#listWaiting.push({ listed });
    else this.#putListed(listed);
  }

  /**
   * The person has seen a thread whose record says it is unseen (WIRE-FEED-04): one trebell/thread/seen, which the server answers by
   * sending the record again with no unseen mark. Only with the feed on: the method is the feed's. Returns whether it sent it.
   */
  seen(threadId: string): boolean {
    if (!this.#can("threadFeed") || !isId(threadId)) return false;
    this.#request("trebell/thread/seen", { threadId }).catch(() => {
      // A seen mark the server did not take leaves the record's mark as it is; the thread's next show sends it again.
    });
    return true;
  }

  /** Writes every item's text that waits for the next frame into the store now, in one change. */
  flush(): void {
    if (this.#flushHandle !== null) {
      this.#cancel(this.#flushHandle);
      this.#flushHandle = null;
    }
    if (this.#dirty.size === 0) return;
    const patches: [string, string, Record<string, unknown>][] = [];
    for (const key of this.#dirty) {
      const stream = this.#streams.get(key);
      const item = stream ? (this.#item(stream.threadId, stream.turnId, key) as unknown as Record<string, unknown> | undefined) : undefined;
      if (!stream || !item) continue;
      const fields: Record<string, unknown> = {};
      for (const [name, channel] of stream.channels) {
        if (!channel.pending) continue;
        if (name === "text") fields["text"] = String(item["text"] ?? "") + channel.pending;
        else if (name === "output") fields["aggregatedOutput"] = String(item["aggregatedOutput"] ?? "") + channel.pending;
        else {
          const index = Number(name.slice("content:".length));
          const content = [...((fields["content"] ?? item["content"] ?? []) as string[])];
          while (content.length < index) content.push("");
          content[index] = (content[index] ?? "") + channel.pending;
          fields["content"] = content;
        }
        channel.pending = "";
      }
      if (Object.keys(fields).length > 0) patches.push([turnKey(stream.threadId, stream.turnId), key, fields]);
    }
    this.#dirty.clear();
    if (patches.length > 0) this.#write(state => withItemFields(state, patches));
  }

  /** Stops the adapter: a flush that waits is cancelled and what it held is let go. */
  dispose(): void {
    if (this.#flushHandle !== null) this.#cancel(this.#flushHandle);
    this.#flushHandle = null;
    this.#connected = false;
    this.#generation += 1;
    this.#streams.clear();
    this.#dirty.clear();
    this.#held = [];
    this.#holdingAll = 0;
    this.#opening.clear();
    this.#beforeDrop.clear();
    this.#earlier.clear();
    this.#listReads = 0;
    this.#listWaiting = [];
    this.#unanswered.clear();
    this.#evictedSteers = [];
    this.#recordReads.clear();
  }

  #can(feature: string): boolean {
    return this.#connected && this.#features.has(feature);
  }

  // Standalone timeline players can open a supplied id without a list. The app always requires a listed or safely read owner.
  #readable(threadId: string): boolean {
    const state = this.#store.getState();
    return readsThread(state, threadId) || (!this.#threadList && threadOwner(state, threadId) === null);
  }

  /** Whether the window lists the threads itself: it was made to, the server gives no feed, and its frames are the timeline's. */
  #listing(): boolean {
    return this.#threadList && this.#can("timeline") && !this.#features.has("threadFeed");
  }

  /** The read of the thread list the window makes, the feed's or thread/list's; null when it makes none or one is on its way. */
  #threadsRead(): Read | null {
    if (this.#listReading) return null;
    const feed = this.#can("threadFeed");
    return feed || this.#listing() ? this.#listRead(feed) : null;
  }

  // The list's read starts: the sidebar keeps what it shows, and says so only if the read fails.
  #listStarted(): void {
    this.#listReading = true;
    this.#write(state => (state.threadList.reading ? {} : { threadList: { ...state.threadList, reading: true } }));
  }

  // The list's read ends: listed, or failed with the server's reason when it gave one.
  #listEnded(failed: boolean, reason: string | null = null): void {
    this.#listReading = false;
    this.#write(state => ({ threadList: { listed: state.threadList.listed || !failed, reading: false, failed, reason: failed ? reason : null } }));
  }

  // Older list and section replies can omit the owner. A safe record read fills that gap, never an explicit owner.
  #rememberListed(thread: ListedThread, seq: number): ThreadFeedRecord {
    if (!thread.harness) {
      const harness = this.#store.getState().threads.byId[thread.id]?.runtime;
      if (harness) thread = { ...thread, harness };
    }
    this.#listed.set(thread.id, thread);
    return listedRecord(thread, seq);
  }

  // A listed thread's record, written into the feed at the list's next position.
  #putListed(thread: ListedThread): void {
    const record = this.#rememberListed(thread, ++this.#listSeq);
    this.#write(state => withFeed(state, [record], [], this.#listSeq));
  }

  #dropListed(threadId: string): void {
    if (!this.#listed.delete(threadId)) return;
    this.#listSeq += 1;
    this.#write(state => withFeed(state, [], [threadId], this.#listSeq));
  }

  // The server's now, through the clock's offset.
  #serverNow(): number {
    return Date.now() + (this.#store.getState().connection.clockOffsetMs ?? 0);
  }

  // The list's part of a frame: applied now, or kept in listWaiting while a read of the list that is no reconnect's is on its way. Returns
  // true for a frame that is the list's alone (the feed's changes), which then waits whole and goes no further now.
  #listFrame(message: ServerMessage): boolean {
    if (this.#listing()) {
      if (!LIST_EVENTS.has(message.method)) return false;
      const at = this.#serverNow();
      if (this.#listReads > 0) this.#listWaiting.push({ message, at, whole: false });
      else this.#listEvent(message, at);
      return false;
    }
    if (message.method !== "trebell/threads/changed" || this.#listReads === 0) return false;
    this.#listWaiting.push({ message, at: 0, whole: true });
    return true;
  }

  // A read of the list that is no reconnect's answered: once none is on its way, what waited for them applies in its order. A thread
  // brought back from the archive among it starts a read of its own, and what comes after it waits on for that one.
  #listAnswered(): void {
    this.#listReads = Math.max(0, this.#listReads - 1);
    while (this.#listReads === 0) {
      const waiting = this.#listWaiting.shift();
      if (!waiting) return;
      try {
        if ("listed" in waiting) this.#putListed(waiting.listed);
        else if (waiting.whole) this.#apply(waiting.message);
        else this.#listEvent(waiting.message, waiting.at);
      } catch {
        // An event the list cannot apply does not stop the events after it; the list's next read brings the list up to date.
      }
    }
  }

  // A status event of a thread the window lists: thread/started lists a new thread once, by its id, whichever comes first, its notice or
  // the answer that names it (ui/src/thread-list-state.js); an archived or deleted thread leaves the list, and one brought back from the
  // archive is read alone and listed again. at: when the event came, in the server's clock, for an event that names no time of its own.
  #listEvent(message: ServerMessage, at: number): void {
    const params = asRecord(message.params) ?? {};
    if (message.method === "thread/started") {
      const listed = listedThreadOf(params["thread"]);
      if (listed && !listed.archived) this.#putListed(listed);
      return;
    }
    const threadId = threadOf(message);
    if (threadId === null) return;
    if (message.method === "thread/archived" || message.method === "thread/deleted") return this.#dropListed(threadId);
    if (message.method === "thread/unarchived") {
      void this.#listUnarchived(threadId);
      return;
    }
    const held = this.#listed.get(threadId);
    if (!held || !LISTED_THREAD_EVENTS.has(message.method)) return;
    const next = listedAfter(held, message.method, params, at);
    if (next !== held) this.#putListed(next);
  }

  // A thread brought back from the archive, in any window, is read alone, without its turns, and listed. Its read holds the list's own
  // events as a Retry's does, so an archive or a status that comes meanwhile applies after its answer; every other frame goes on.
  async #listUnarchived(threadId: string): Promise<void> {
    const generation = this.#generation;
    this.#listReads += 1;
    try {
      const result = await this.#request("thread/read", { threadId, includeTurns: false });
      if (generation !== this.#generation) return;
      const listed = listedThreadOf(asRecord(result)?.["thread"]);
      if (listed && !listed.archived) this.#putListed(listed);
    } catch {
      // A thread the server could not read now is listed with the list's next read.
    } finally {
      if (generation === this.#generation) this.#listAnswered();
    }
  }

  /** The store's copy of an item, by its thread, its turn and its key. */
  #item(threadId: string, turnId: string, key: string): ItemRecord | undefined {
    return this.#store.getState().items.byThread[threadId]?.[turnKey(threadId, turnId)]?.byKey[key];
  }

  /**
   * Opens a thread in the cache: it is the one opened last, and the threads the cache drops to keep its bound go, their timelines from
   * the store and their streams and held frames from here. The thread shown is never dropped.
   */
  #open(threadId: string): void {
    const { cache, evicted } = cacheAfterOpen(this.#store.getState().cache, threadId, this.#shown);
    this.#replaceCache(cache, evicted, threadId);
  }

  // Only Claude Code and Codex can still report a missed steer after its receipt. A later turn is not proof of delivery:
  // Force stop and the retry watch can both finish the steered turn before the harness answers.
  #keepSteers(gone: ReadonlySet<string>): void {
    const state = this.#store.getState();
    for (const send of Object.values(state.sends.byClientId)) {
      const { threadId, submissionId } = send;
      if (!threadId || !gone.has(threadId) || (send.harness !== "claude" && send.harness !== "codex") || send.followUp !== "steer" || !submissionId ||
        send.refused || send.unanswered || send.notSentIn || threadOwner(state, threadId) !== send.harness) continue;
      const receipt = state.submissions.byId[submissionId];
      if (receipt?.state !== "done" || receipt.threadId !== threadId || !receipt.turnId ||
        !receipt.steps.some(step => step.step === "steer" && step.state === "done")) continue;
      if (state.turns.byKey[turnKey(threadId, receipt.turnId)]?.status === "completed") continue;
      this.#evictedSteers.push({ send, receipt });
    }
    if (this.#evictedSteers.length > MAX_EVICTED_STEERS) this.#evictedSteers = this.#evictedSteers.slice(-MAX_EVICTED_STEERS);
  }

  #replaceCache(cache: TimelineSlices["cache"], evicted: readonly string[], entering?: string): void {
    const back = this.#evictedSteers.filter(({ send }) => send.threadId === entering);
    if (back.length) this.#evictedSteers = this.#evictedSteers.filter(({ send }) => send.threadId !== entering);
    if (evicted.length > 0) {
      const gone = new Set(evicted);
      // Archive and Delete remove a thread explicitly, rather than making room for another timeline.
      if (entering !== undefined) this.#keepSteers(gone);
      else this.#evictedSteers = this.#evictedSteers.filter(({ send }) => send.threadId !== null && !gone.has(send.threadId));
      for (const id of gone) {
        this.#opening.delete(id);
        this.#beforeDrop.delete(id);
        this.#earlier.delete(id);
        this.#recordReads.delete(id);
      }
      for (const [key, stream] of this.#streams) {
        if (!gone.has(stream.threadId)) continue;
        this.#streams.delete(key);
        this.#dirty.delete(key);
      }
      // Request cards outlive the cache, so their placement markers survive eviction too.
      this.#held = this.#held.filter(message => !("method" in message) || !gone.has(threadOf(message) ?? ""));
    }
    this.#write(
      state => (state.cache === cache ? {} : { cache }),
      state => withoutThreads(state, evicted),
      // Rejoin the original send to its receipt before the new history or frame arrives. Only a matching note returns it.
      state => {
        if (!back.length || entering === undefined) return {};
        const owner = threadOwner(state, entering);
        const byClientId = { ...state.sends.byClientId }, byId = { ...state.submissions.byId };
        for (const { send, receipt } of back) {
          if (byClientId[send.clientMessageId] || (owner && owner !== send.harness)) continue;
          const newer = byId[receipt.id];
          if (newer && (newer.state !== "done" || newer.threadId !== entering || newer.turnId !== receipt.turnId)) continue;
          byClientId[send.clientMessageId] = send;
          byId[receipt.id] ??= receipt;
        }
        return { sends: { byClientId }, submissions: { byId } };
      },
    );
  }

  /** Whether a frame of a thread's timeline is kept: the cache holds the thread, or takes it in while it has room. */
  #admit(threadId: string): boolean {
    const held = this.#store.getState().cache;
    const cache = cacheAfterTouch(held, threadId);
    if (cache === null) return false;
    if (cache !== held) this.#replaceCache(cache, [], threadId);
    return true;
  }

  // Each change is worked out from the store as it is and written in one setState; a change of nothing is not written, so no
  // subscriber is woken for it.
  #write(...steps: Step[]): void {
    let working: TimelineSlices = this.#store.getState();
    let change: Partial<TimelineSlices> = {};
    for (const step of steps) {
      const next = step(working);
      if (Object.keys(next).length === 0) continue;
      change = { ...change, ...next };
      working = { ...working, ...next };
    }
    if (Object.keys(change).length > 0) this.#store.setState(change);
  }

  async #request(method: string, params: unknown): Promise<unknown> {
    const result = await this.#transport.request(method, params);
    if (this.#features.has("timeline")) this.#check?.({ id: 0, result }, method);
    return result;
  }

  #apply(message: ServerMessage): void {
    const params = asRecord(message.params);
    // The list follows every thread's events, also those of a thread whose timeline the cache does not hold; a frame that is the list's
    // alone goes no further while a read of the list holds it.
    if (this.#listFrame(message)) return;
    // A frame of a thread the cache does not hold, and has no room for, is not kept: that thread is read whole when it opens.
    if (TIMELINE_FRAMES.has(message.method)) {
      const threadId = threadOf(message);
      if (threadId !== null && !this.#admit(threadId)) return;
    }
    switch (message.method) {
      case "item/started":
        return this.#itemStarted(params as ItemStartedParams | null);
      case "item/completed":
        return this.#itemCompleted(params as ItemCompletedParams | null);
      case "item/notSent": {
        const { threadId, turnId, itemId, notSent } = params ?? {};
        if (!isId(threadId) || !isId(turnId) || !isId(itemId) || !isId(notSent)) return;
        const item = this.#item(threadId, turnId, itemKey(threadId, turnId, itemId));
        if (item?.type !== "userMessage" || item["notSent"]) return;
        this.#write(state => withItems(state, threadId, turnId, [{ ...item, notSent }], "replace"));
        return;
      }
      case "item/agentMessage/delta":
        return this.#delta(params as AgentMessageDeltaParams | null, "text");
      case "item/reasoning/textDelta": {
        const index = (params as ReasoningTextDeltaParams | null)?.contentIndex;
        return Number.isSafeInteger(index) && Number(index) >= 0 ? this.#delta(params as ReasoningTextDeltaParams | null, `content:${String(index)}`) : undefined;
      }
      case "item/commandExecution/outputDelta":
        return this.#delta(params as CommandOutputDeltaParams | null, "output");
      case "item/tool/progress":
        return this.#toolProgress(params as ToolProgressParams | null);
      case "turn/started":
        return this.#turnStarted(params as TurnStartedParams | null);
      case "turn/completed":
        return this.#turnCompleted(params as TurnCompletedParams | null);
      case "thread/queue/changed": {
        const id = params?.["threadId"];
        if (isId(id)) for (const listener of this.#queueListeners) listener(id);
        return;
      }
      case "thread/status/changed": {
        const changed = params as ThreadStatusChangedParams | null;
        if (isId(changed?.threadId) && changed.status) this.#write(state => withThreadPatch(state, changed.threadId, { status: changed.status }));
        return;
      }
      case "thread/name/updated": {
        const named = params as ThreadNameUpdatedParams | null;
        if (isId(named?.threadId)) this.#write(state => withThreadPatch(state, named.threadId, { name: named.name }));
        return;
      }
      case "thread/providerMetadata/updated": {
        // What a harness says of its open session, such as the commands and agents it takes now. The server keeps it with the thread
        // under the same name, so a window that opens the thread later reads the same.
        const { threadId, type } = params ?? {};
        if (isId(threadId) && isId(type)) this.#write(state => withThreadPatch(state, threadId, { providerMeta: { ...asRecord(state.threads.byId[threadId]?.providerMeta), [type]: params?.["update"] } }));
        return;
      }
      case "thread/settings/updated": {
        // What Codex goes on with in the thread: its model, level, speed and working mode.
        const { threadId, model, settings } = params ?? {};
        if (isId(threadId) && asRecord(settings)) this.#write(state => withThreadPatch(state, threadId, { settings, ...(isId(model) ? { model } : {}) }));
        return;
      }
      case "thread/runtimeInstance/updated": {
        const { threadId, runtimeInstanceId } = params ?? {};
        if (isId(threadId) && isId(runtimeInstanceId)) this.#write(state => withThreadPatch(state, threadId, { runtimeInstanceId }));
        return;
      }
      case "agentRuntime/models/updated": {
        const runtime = params?.["runtime"];
        if (isId(runtime)) this.#write(state => ({ modelChanges: { ...state.modelChanges, [runtime]: (state.modelChanges[runtime] ?? 0) + 1 } }));
        return;
      }
      case "trebell/turn/phase": {
        const phase = params as TurnPhaseParams | null;
        if (!isId(phase?.threadId) || !isId(phase.turnId) || !phase.phase) return;
        this.#write(state => withPhase(state, phase.threadId, phase.turnId, phase.phase));
        const { model, modelLabel } = phase;
        if (isId(model)) this.#write(state => withTurnModel(state, phase.threadId, phase.turnId, model, modelLabel ?? null));
        return;
      }
      case "trebell/turn/plan": {
        const planned = params as TurnPlanParams | null;
        if (isId(planned?.threadId) && isId(planned.turnId) && Array.isArray(planned.plan?.steps)) this.#write(state => withPlan(state, planned.threadId, planned.turnId, planned.plan));
        return;
      }
      case "trebell/turn/changes": {
        const did = params as TurnChangesParams | null;
        if (isId(did?.threadId) && isId(did.turnId) && did.changes?.files.length) this.#write(state => withChanges(state, did.threadId, did.turnId, did.changes));
        return;
      }
      case "trebell/turn/retry": {
        const sentAgain = params as TurnRetryParams | null;
        if (isId(sentAgain?.threadId) && isId(sentAgain.turnId) && isId(sentAgain.retry?.id)) this.#write(state => withRetry(state, sentAgain.threadId, sentAgain.turnId, sentAgain.retry));
        return;
      }
      case "thread/tokenUsage/updated": {
        const usage = params as TokenUsageParams | null;
        if (!isId(usage?.threadId) || !usage.tokenUsage) return;
        this.#write(state => withUsage(state, usage.threadId, usage.turnId ?? null, usage.tokenUsage), state => (usage.cost ? withCost(state, usage.threadId, usage.cost) : {}));
        return;
      }
      case "trebell/thread/cost": {
        const came = params as ThreadCostParams | null;
        // A price that was saved is told of many threads. The answer that opens one the window does not hold says it then.
        if (isId(came?.threadId) && cacheHolds(this.#store.getState().cache, came.threadId)) this.#write(state => withCost(state, came.threadId, came.cost ?? null));
        return;
      }
      case "trebell/threads/changed": {
        const changed = params as ThreadsChangedParams | null;
        if (changed && Array.isArray(changed.threads)) this.#write(state => withFeed(state, changed.threads, changed.removed ?? [], changed.seq));
        return;
      }
      case "trebell/submission/phase": {
        const phase = params as SubmissionPhaseParams | null;
        if (!isId(phase?.submissionId)) return;
        // A send's compaction is its thread's, kept as the thread's own frames are.
        const threadId = (isId(phase.threadId) ? phase.threadId : null) ?? this.#store.getState().submissions.byId[phase.submissionId]?.threadId ?? null;
        const compaction = phase.step === "compaction" && threadId !== null && this.#admit(threadId);
        this.#write(
          state => withSubmissionPhase(state, phase),
          state => (compaction ? withSendCompaction(state, phase.submissionId, state.submissions.byId[phase.submissionId]?.threadId ?? null, phase) : {}),
        );
        return;
      }
      case "trebell/submission/failed": {
        const failed = params as SubmissionFailedParams | null;
        if (!isId(failed?.submissionId) || !failed.error) return;
        this.#write(
          state => withSubmissionFailed(state, failed),
          state => withSendStopped(state, failed.submissionId, state.submissions.byId[failed.submissionId]?.threadId ?? null),
        );
        return;
      }
      case "thread/compacted": {
        // It names the compaction, and says how full the context was before it and is after it, once more when that is known.
        const threadId = threadOf(message);
        const { id, context } = (params?.["compaction"] ?? {}) as { readonly id?: unknown; readonly context?: ContextRoom };
        // One that names its turn is an item of that turn.
        if (threadId !== null && !isId(params?.["turnId"])) this.#write(state => withCompacted(state, threadId, isId(id) ? id : null, context ?? null));
        return;
      }
      case "error": {
        // A turn's error is that turn's end, or a retry of its own. One that names no turn is what the harness said between them.
        const threadId = threadOf(message);
        const said = params?.["message"];
        if (threadId !== null && params?.["turnId"] === null && typeof said === "string" && said) this.#write(state => withHostNote(state, threadId, said));
        return;
      }
      default:
        // A window ignores a notification it does not know, which a later version of the server may send (15-wire).
        return;
    }
  }

  #itemStarted(params: ItemStartedParams | null): void {
    if (!isId(params?.threadId) || !isId(params.turnId) || !hasItem(params)) return;
    const { threadId, turnId, item } = params;
    const key = itemKey(threadId, turnId, item.id);
    // An earlier read may have supplied the start already. A late frame fills in a missing time without replacing newer output.
    const started = (state: TimelineSlices): Partial<TimelineSlices> => (typeof params.startedAtMs === "number" ? withItemTime(state, threadId, turnId, key, "startedAtMs", params.startedAtMs) : {});
    if (this.#item(threadId, turnId, key)) {
      this.#write(started);
      return;
    }
    this.#write(state => withItems(state, threadId, turnId, [item], "insert"), started);
  }

  #itemCompleted(params: ItemCompletedParams | null): void {
    if (!isId(params?.threadId) || !isId(params.turnId) || !hasItem(params)) return;
    const { threadId, turnId, item } = params;
    const key = itemKey(threadId, turnId, item.id);
    // The completed item holds the whole text, so what waits for the next frame and the deltas held for a read are let go; a read on
    // its way is not applied when it comes. A second completion of the item (a segment's superseded mark) replaces it again.
    const stream = this.#newStream(key, threadId, turnId, item.id);
    stream.completed = true;
    stream.held = [];
    stream.channels.clear();
    this.#dirty.delete(key);
    this.#write(
      state => withItems(state, threadId, turnId, [item], "replace"),
      state => (typeof params.completedAtMs === "number" ? withItemTime(state, threadId, turnId, key, "completedAtMs", params.completedAtMs) : {}),
    );
  }

  #toolProgress(params: ToolProgressParams | null): void {
    if (!isId(params?.threadId) || !isId(params.turnId) || !hasItem(params)) return;
    const { threadId, turnId } = params;
    let { item } = params;
    const key = itemKey(threadId, turnId, item.id);
    const stream = this.#streams.get(key);
    if (stream?.completed) return;
    if ("aggregatedOutput" in item) {
      // A command's whole output so far replaces the streamed one, and the next delta's offset counts from it (WIRE-STREAM-02). A
      // progress without output (null: the update had none) leaves the output the window holds, and what waits for the next frame.
      if (typeof item.aggregatedOutput === "string") stream?.channels.delete("output");
      else if (this.#item(threadId, turnId, key)) {
        const { aggregatedOutput: _none, ...rest } = item;
        item = rest as TimelineItem;
      }
    }
    this.#write(state => withItems(state, threadId, turnId, [item], "merge"));
  }

  #turnStarted(params: TurnStartedParams | null): void {
    if (!isId(params?.threadId) || !isId(asRecord(params.turn)?.["id"])) return;
    const { threadId, turn } = params;
    this.#write(
      state => withTurnRecord(state, threadId, turn),
      state => withItems(state, threadId, turn.id, Array.isArray(turn.items) ? turn.items : [], "insert"),
    );
  }

  #turnCompleted(params: TurnCompletedParams | null): void {
    if (!isId(params?.threadId) || !isId(asRecord(params.turn)?.["id"])) return;
    const { threadId, turn } = params;
    // The turn's text so far is drawn before its end.
    this.flush();
    this.#write(...this.#endSteps(threadId, turn));
    this.#closeStreams(threadId, turn.id);
  }

  // A turn's end, as its turn/completed gives it or a read of the thread's turns does: its record, whose end ends its phase, and its
  // stored items, which are final: replace open ones, add missing ones and keep completed ones except for a missed superseded
  // mark. An end that gives every item marks the turn's items whole.
  #endSteps(threadId: string, turn: TimelineTurn): Step[] {
    const open = (key: string): boolean => this.#streams.get(key)?.completed !== true;
    const whole = givesWhole(turn);
    return [
      state => withTurnRecord(state, threadId, turn, { ended: true, whole }),
      state => withItems(state, threadId, turn.id, Array.isArray(turn.items) ? turn.items : [], "insert", { replaceHeld: open }),
    ];
  }

  // Once a turn's end is written its items are whole: their streams are complete, so a later delta of theirs is dropped, and what
  // waited in them goes.
  #closeStreams(threadId: string, turnId: string): void {
    for (const key of this.#store.getState().items.byThread[threadId]?.[turnKey(threadId, turnId)]?.keys ?? []) {
      const stream = this.#streams.get(key);
      // Work that runs on past its turn goes on changing its step, and only its own end closes it (CONV-STEP-03).
      if (!stream || runsOn(this.#item(threadId, turnId, key))) continue;
      stream.completed = true;
      stream.held = [];
      stream.channels.clear();
      this.#dirty.delete(key);
    }
  }

  // The item's stream: the one the adapter keeps, else one made from the store's copy of the item, or null when the store has none. An
  // item of a turn that has ended is whole, so a stream made for it is complete and its delta is dropped.
  #streamOf(key: string, threadId: string, turnId: string, itemId: string): ItemStream | null {
    const kept = this.#streams.get(key);
    if (kept) return kept;
    const state = this.#store.getState();
    const item = this.#item(threadId, turnId, key);
    if (!item) return null;
    const stream = this.#newStream(key, threadId, turnId, itemId);
    stream.completed = ended(state.turns.byKey[turnKey(threadId, turnId)]) && !runsOn(item);
    return stream;
  }

  // A stream also for an item the store does not hold: its first delta came before its start, or its completion is the first frame.
  #newStream(key: string, threadId: string, turnId: string, itemId: string): ItemStream {
    const held = this.#streams.get(key);
    if (held) return held;
    const stream: ItemStream = { threadId, turnId, itemId, channels: new Map(), reading: false, held: [], completed: false };
    this.#streams.set(key, stream);
    return stream;
  }

  // A channel's length starts as the store's copy holds it.
  #channel(key: string, stream: ItemStream, name: string): Channel {
    const held = stream.channels.get(name);
    if (held) return held;
    const item = this.#item(stream.threadId, stream.turnId, key) as unknown as Record<string, unknown> | undefined;
    let text: unknown;
    if (name === "text") text = item?.["text"];
    else if (name === "output") text = item?.["aggregatedOutput"];
    else text = (item?.["content"] as unknown[] | undefined)?.[Number(name.slice("content:".length))];
    const channel: Channel = { length: typeof text === "string" ? text.length : 0, pending: "" };
    stream.channels.set(name, channel);
    return channel;
  }

  #delta(params: { threadId: string; turnId: string; itemId: string; offset: number; delta: string } | null, channel: string): void {
    if (!isId(params?.threadId) || !isId(params.turnId) || !isId(params.itemId) || typeof params.delta !== "string" || typeof params.offset !== "number") return;
    const { threadId, turnId, itemId, offset, delta } = params;
    const key = itemKey(threadId, turnId, itemId);
    const stream = this.#streamOf(key, threadId, turnId, itemId);
    if (!stream) {
      // An item the window never saw start: read it when its thread shows; otherwise drop the delta and mark the thread's copy out of
      // date, to be read again when it shows (WIRE-RESYNC-01).
      if (this.#shown === threadId && this.#can("itemRead")) {
        const made = this.#newStream(key, threadId, turnId, itemId);
        made.held.push({ channel, offset, delta });
        this.#read(key, made);
      } else this.#outOfDate(threadId);
      return;
    }
    if (stream.completed) return;
    if (stream.reading) {
      stream.held.push({ channel, offset, delta });
      return;
    }
    this.#place(key, stream, { channel, offset, delta }, false);
  }

  // afterRead: a delta held while its item was read. The server answers a read with the item as it stands when it sends the answer, so
  // every delta sent before it is in it; one that still does not fit means the window's copy cannot be trusted, and the thread is marked
  // out of date rather than read in a loop.
  #place(key: string, stream: ItemStream, delta: Delta, afterRead: boolean): void {
    const channel = this.#channel(key, stream, delta.channel);
    switch (placeDelta(channel.length, delta.offset, delta.delta.length)) {
      case "append":
        if (!delta.delta) return;
        channel.pending += delta.delta;
        channel.length += delta.delta.length;
        this.#dirty.add(key);
        this.#scheduleFlush();
        return;
      case "drop":
        return;
      case "read":
        if (afterRead) {
          this.#outOfDate(stream.threadId);
          return;
        }
        stream.held.push(delta);
        this.#read(key, stream);
        return;
    }
  }

  #scheduleFlush(): void {
    if (this.#flushHandle !== null) return;
    this.#flushHandle = this.#schedule(() => {
      this.#flushHandle = null;
      this.flush();
    });
  }

  // One read is asked per item at a time (WIRE-RESYNC-01); the item's later deltas wait for its answer.
  #read(key: string, stream: ItemStream): void {
    if (stream.reading) return;
    if (!this.#can("itemRead")) {
      stream.held = [];
      this.#outOfDate(stream.threadId);
      return;
    }
    stream.reading = true;
    const generation = this.#generation;
    const { threadId, turnId, itemId } = stream;
    this.#request("trebell/item/read", { threadId, turnId, itemId }).then(
      result => this.#itemRead(key, stream, generation, result as ItemReadResult | null),
      (error: unknown) => {
        if (generation !== this.#generation || this.#streams.get(key) !== stream) return;
        stream.reading = false;
        stream.held = [];
        // An item the server does not have, of which the window holds no copy either, was never there: its deltas go and the thread's
        // copy is as good as before. Any other failure leaves the copy short of text it should have.
        const reason = asRecord(asRecord(error)?.["data"])?.["reason"];
        if (reason === "no-item" && !this.#item(threadId, turnId, key)) {
          this.#streams.delete(key);
          return;
        }
        this.#outOfDate(threadId);
      },
    );
  }

  #itemRead(key: string, stream: ItemStream, generation: number, result: ItemReadResult | null): void {
    if (generation !== this.#generation || this.#streams.get(key) !== stream) return;
    stream.reading = false;
    const held = stream.held;
    stream.held = [];
    if (stream.completed) return;
    if (!result || !hasItem(result) || result.item.id !== stream.itemId) {
      this.#outOfDate(stream.threadId);
      return;
    }
    stream.channels.clear();
    this.#dirty.delete(key);
    stream.completed = result.open === false;
    this.#write(state => withItems(state, stream.threadId, stream.turnId, [result.item], "replace", { readStarts: result.open }));
    for (const delta of held) {
      if (stream.completed) break;
      this.#place(key, stream, delta, true);
    }
  }

  #outOfDate(threadId: string): void {
    this.#write(state => withSync(state, threadId, "outOfDate"));
  }

  // A reconnect holds all frames until its reads settle. Each batch has at most one thread opening, whose frames belong to the
  // newest read of that thread. Replacing a read transfers its hold without waiting for an outdated answer.
  async #readAgain(reads: readonly Read[], reconnect = false): Promise<void> {
    if (reads.length === 0) return;
    const generation = this.#generation;
    if (reconnect && ++this.#holdingAll === 1) {
      this.#write(state => ({ sync: { ...state.sync, holdingFrames: true } }));
    }
    for (const { opening } of reads) {
      if (!opening) continue;
      this.#opening.set(opening.threadId, opening);
      if (opening.kind === "resume") this.#recordReads.delete(opening.threadId);
    }
    try {
      await this.#sendReads(reads, generation);
    } finally {
      if (generation === this.#generation) {
        if (reconnect) this.#holdingAll -= 1;
        for (const { opening } of reads) {
          if (opening && this.#opening.get(opening.threadId) === opening) this.#opening.delete(opening.threadId);
        }
        this.#release();
        // Release the send guard only after the last held change of permission has reached the store.
        if (reconnect && this.#holdingAll === 0) this.#write(state => ({ sync: { ...state.sync, holdingFrames: false } }));
      }
    }
  }

  // A read of the list that is no reconnect's (a Retry): it holds no frame of the window, only the list's own events, which wait for its
  // answer in listWaiting, so the shown thread's turn streams on however long the list takes.
  async #readList(read: Read): Promise<void> {
    const generation = this.#generation;
    this.#listReads += 1;
    try {
      await this.#sendReads([read], generation);
    } finally {
      if (generation === this.#generation) this.#listAnswered();
    }
  }

  // Sends reads at once and applies their answers in their order once all have come, unless a drop started another generation meanwhile.
  async #sendReads(reads: readonly Read[], generation: number): Promise<void> {
    const outcomes = await Promise.all(
      reads.map(read => read.send().then(
        result => ({ ok: true as const, result, error: null }),
        (error: unknown) => ({ ok: false as const, result: null, error }),
      )),
    );
    if (generation !== this.#generation) return;
    outcomes.forEach((outcome, index) => {
      const read = reads[index];
      if (!read || (read.opening && this.#opening.get(read.opening.threadId) !== read.opening)) return;
      try {
        if (outcome.ok) read.apply(outcome.result);
        else read.failed(outcome.error);
      } catch (error) {
        if (outcome.ok) read.failed(error);
      }
    });
  }

  // Whether a frame waits: every frame while a reconnect's reads are on their way, and a thread's own frames while it is read as it
  // shows. A frame that names no thread (the feed's) waits only for a reconnect's reads.
  #holds(message: HeldFrame): boolean {
    if (this.#holdingAll > 0) return true;
    if (this.#opening.size === 0) return false;
    const threadId = threadOf(message);
    return threadId !== null && this.#opening.has(threadId);
  }

  // The held frames that no read holds any longer are applied, in the order they came; those a read still holds wait on, in order. A
  // frame the window cannot apply does not stop the frames after it: its thread's copy is out of date instead, to be read again.
  #release(): void {
    if (this.#held.length === 0) return;
    const held = this.#held;
    this.#held = [];
    for (const message of held) {
      if (this.#holds(message)) {
        this.#held.push(message);
        continue;
      }
      try {
        if ("method" in message) this.#apply(message);
        else message.place();
      } catch {
        const threadId = threadOf(message);
        if (threadId !== null) this.#outOfDate(threadId);
      }
    }
  }

  // The thread as it stands (WIRE-RESUME-01): its record, and the turn that runs with every item so far, which replaces the window's
  // copy of that turn; the streams of its items start again from the answer's text. A window that holds turns of the thread reads its
  // newest turns too, once the resume has answered (WIRE-HISTORY-01): a turn the window holds as running that ended while it was away,
  // and a turn it missed whole, are in that page and in no resume. Each such turn is written as its turn/completed would have written
  // it, as is a turn the window holds as ended without all its items, and the thread's copy is current only when no turn it holds is
  // still running but the one the resume names. With newestTurnsOnOpen the page is read for a thread the window holds no turn of too,
  // so its stored turns come in the same way. The thread's latest compaction is kept as the read gives it (withCompactionReadBack): it
  // ends the compaction the window saw start if one still runs and the read names one the window did not know of, and else stays as a
  // divider of its own.
  #resumeRead(threadId: string): Read {
    const opening: Opening = { threadId, kind: "resume" };
    return {
      opening,
      send: () => {
        this.#write(state => withOpenFailure(state, threadId, null), state => withSync(state, threadId, "reading"));
        return this.#resume(opening);
      },
      apply: result => {
        // A thread the cache dropped while it was read stays dropped: its answer would bring part of a timeline back.
        if (!cacheHolds(this.#store.getState().cache, threadId)) return;
        const { resumed: answer, turns, cursor, failure } = result as Resumed;
        const resumed = answer as ResumeResult | null;
        if (resumed?.thread?.id !== threadId) return this.#openFailed(threadId);
        const state = this.#store.getState();
        const page = turns || [];
        // The page is read after the resume, so it can hold a turn that started in between: a queued one, or one that goes on under its id
        // after a restart, whose earlier items no frame brings.
        const live = resumed.liveTurn ?? page.find(turn => turn.status === "inProgress");
        const liveItems = Array.isArray(live?.items) ? live.items : [];
        const liveKey = live ? turnKey(threadId, live.id) : null;
        if (live && liveKey) {
          const keys = new Set([...(state.items.byThread[threadId]?.[liveKey]?.keys ?? []), ...liveItems.map(item => itemKey(threadId, live.id, item.id))]);
          for (const key of keys) {
            this.#streams.delete(key);
            this.#dirty.delete(key);
          }
        }
        // The page's turns that have ended, which the window does not hold as ended with every item yet.
        const ending = page.filter(turn => needsEnd(state, threadId, turn));
        const endingIds = new Set(ending.map(turn => turn.id));
        const compactedBefore = storedCompactionId(state.threads.byId[threadId]);
        this.#write(
          next => withThread(next, resumed.thread),
          next => (resumed.thread.tokenUsage ? withUsage(next, threadId, live?.id ?? null, resumed.thread.tokenUsage) : {}),
          next => withCost(next, threadId, resumed.thread.cost ?? null),
          next => (live ? withTurnRecord(next, threadId, live) : {}),
          next => (live ? withItems(next, threadId, live.id, liveItems, "replace", { order: "server", readStarts: true }) : {}),
          next => withTurnOrder(next, threadId, page.filter(turn => endingIds.has(turn.id) || next.turns.byKey[turnKey(threadId, turn.id)]).map(turn => turn.id)),
          ...ending.flatMap(turn => this.#endSteps(threadId, turn)),
          // Once the turns are written, so a compaction without a place yet takes it among them.
          next => withCompactionReadBack(next, threadId, compactedBefore, resumed.thread),
          next => (turns === false || turns === null ? {} : withHistoryStart(next, threadId, cursor)),
          next => (resumed.sending ? withSendOnItsWay(next, threadId, resumed.sending) : {}),
          next => withOpenFailure(next, threadId, turns === false ? failure ?? "" : null),
          next => withSync(next, threadId, turns !== false && !this.#runsBesides(next, threadId, liveKey) ? "current" : "outOfDate"),
        );
        for (const turn of ending) this.#closeStreams(threadId, turn.id);
        if (turns && this.#store.getState().sync.byThread[threadId] === "current") this.#beforeDrop.delete(threadId);
      },
      failed: error => this.#openFailed(threadId, error),
    };
  }

  // A drop or a speculative read is not an open error. Only the requested read has a reason to show and a Retry to offer.
  #openFailed(threadId: string, error?: unknown): void {
    if (!cacheHolds(this.#store.getState().cache, threadId)) return;
    this.#write(state => withOpenFailure(state, threadId, failureText(error) ?? ""), state => withSync(state, threadId, "outOfDate"));
  }

  // Normally only the newest page is needed. After a drop, follow the gap back to the last turn we saw, not all the way to
  // the start. Apply the pages together so a failed continuation never strands a partial history above the person's old cursor.
  async #resume(opening: Opening, restart = true): Promise<Resumed> {
    const { threadId } = opening;
    // Retry and an expired page cursor return here too. A missing grant is never permission to start a session.
    if (!this.#readable(threadId)) throw new Error();
    const owner = threadOwner(this.#store.getState(), threadId);
    const resumed = owner && owner !== "native"
      ? await this.#request("trebell/thread/view", { threadId })
      : await this.#request("thread/resume", { threadId, excludeTurns: true });
    const thread = asRecord(asRecord(resumed)?.["thread"]);
    if (owner && (thread?.["id"] !== threadId || thread["runtime"] !== owner)) throw new Error();
    if (this.#opening.get(threadId) !== opening || (!this.#newestTurnsOnOpen && !this.#store.getState().turns.byThread[threadId]?.length)) return { resumed, turns: null, cursor: null };
    const through = this.#beforeDrop.get(threadId);
    const nextPage = pageWalk("history");
    const seen = new Set<string>();
    const pages: TimelineTurn[][] = [];
    let cursor: string | null = null;
    try {
      do {
        const answer = await this.#request("thread/turns/list", { threadId, limit: TURN_PAGE, sortDirection: "desc", itemsView: "full", ...(cursor ? { cursor } : {}) });
        if (this.#opening.get(threadId) !== opening) return { resumed, turns: null, cursor: null };
        const turns = pageTurns(answer);
        if (!turns) throw new Error();
        pages.push(turns.filter(turn => {
          if (seen.has(turn.id)) return false;
          seen.add(turn.id);
          return true;
        }));
        cursor = nextPage(answer, seen.size);
      } while (cursor && through && !seen.has(through));
      return { resumed, turns: pages.reverse().flat(), cursor };
    } catch (error) {
      // A cursor can expire mid-read. Restart once under the same hold, never on a newer socket or for an evicted thread.
      if (restart && cursor && errorCode(error) === UNKNOWN_CURSOR && this.#opening.get(threadId) === opening) return this.#resume(opening, false);
      return { resumed, turns: false, cursor: null, failure: failureText(error) ?? "" };
    }
  }

  // A thread's newest turns read ahead of its open (readAhead): one page, no resume. The page gives a running turn as the resume does,
  // with its work so far, which replaces the window's copy of it; each turn that ended is written as its turn/completed would have
  // written it. The thread's copy is current once the page is in, and its history starts from the page's cursor.
  #pageRead(threadId: string): Read {
    return {
      opening: { threadId, kind: "ahead" },
      send: () => {
        this.#write(state => withSync(state, threadId, "reading"));
        return this.#request("thread/turns/list", { threadId, limit: TURN_PAGE, sortDirection: "desc", itemsView: "full" });
      },
      apply: answer => {
        if (!cacheHolds(this.#store.getState().cache, threadId) || this.#store.getState().sync.openFailures?.[threadId] !== undefined) return;
        const turns = pageTurns(answer);
        const cursor = nextCursorOf(answer);
        if (turns === false || cursor === false) return this.#outOfDate(threadId);
        const through = this.#beforeDrop.get(threadId);
        const gap = cursor && through && !turns.some(turn => turn.id === through);
        const state = this.#store.getState();
        const running = turns.filter(turn => turn.status === "inProgress");
        for (const turn of running) {
          const tKey = turnKey(threadId, turn.id);
          for (const key of [...(state.items.byThread[threadId]?.[tKey]?.keys ?? []), ...(Array.isArray(turn.items) ? turn.items : []).map(item => itemKey(threadId, turn.id, item.id))]) {
            this.#streams.delete(key);
            this.#dirty.delete(key);
          }
        }
        const ending = turns.filter(turn => needsEnd(state, threadId, turn));
        this.#write(
          next => withTurnOrder(next, threadId, turns.map(turn => turn.id)),
          ...running.flatMap((turn): Step[] => [next => withTurnRecord(next, threadId, turn), next => withItems(next, threadId, turn.id, Array.isArray(turn.items) ? turn.items : [], "replace", { order: "server" })]),
          ...ending.flatMap(turn => this.#endSteps(threadId, turn)),
          next => (gap ? {} : withHistoryStart(next, threadId, cursor)),
          next => withSync(next, threadId, gap ? "outOfDate" : "current"),
        );
        for (const turn of ending) this.#closeStreams(threadId, turn.id);
        if (!gap) this.#beforeDrop.delete(threadId);
      },
      failed: () => {
        if (this.#store.getState().sync.byThread[threadId] === "reading") this.#outOfDate(threadId);
      },
    };
  }

  // A page of a thread's earlier turns (readEarlier): its turns go before those held, each written as its turn/completed would have
  // written it, and the history goes on from the page's cursor.
  #writeOlder(threadId: string, turns: readonly TimelineTurn[], cursor: string | null): void {
    const state = this.#store.getState();
    const ending = turns.filter(turn => needsEnd(state, threadId, turn));
    this.#write(
      next => withOlderTurns(next, threadId, turns.map(turn => turn.id)),
      ...ending.flatMap(turn => this.#endSteps(threadId, turn)),
      next => withHistory(next, threadId, { cursor, state: "idle", reason: null }),
    );
    for (const turn of ending) this.#closeStreams(threadId, turn.id);
  }

  // Whether the store holds a turn of the thread as running other than the one the server runs (liveKey): one whose end the window
  // does not know.
  #runsBesides(state: TimelineSlices, threadId: string, liveKey: string | null): boolean {
    return (state.turns.byThread[threadId] ?? []).some(key => key !== liveKey && state.turns.byKey[key]?.status === "inProgress");
  }

  // Read the whole feed (WIRE-FEED-01) or the older server's thread/list. Build the replacement off the store so the list
  // stays as it was until the last page arrives. A later socket starts its own walk and never continues the previous one.
  #listRead(feed: boolean): Read {
    const records = new Map<string, ThreadFeedRecord>();
    const listed = new Map<string, ListedThread>();
    let seq = 0;
    return {
      send: async () => {
        const generation = this.#generation;
        this.#listStarted();
        const nextPage = pageWalk("list");
        // A whole fallback page may consist of ephemeral or archived records. Count source ids, not just visible rows.
        const sourceIds = new Set<string>();
        let cursor: string | null = null;
        do {
          const params = { limit: LIST_PAGE, ...(cursor ? { cursor } : {}) };
          const answer = feed
            ? await this.#request("trebell/threads/list", params)
            : await this.#request("thread/list", { ...params, sortKey: "updated_at", sortDirection: "desc" });
          if (generation !== this.#generation) return;
          if (feed) {
            const page = answer as ThreadsListResult;
            if (!Array.isArray(page?.threads) || !Number.isSafeInteger(page.seq)) throw new Error();
            seq = Math.max(seq, page.seq);
            for (const record of page.threads) {
              const held = records.get(record.id);
              if (!held || held.seq <= record.seq) records.set(record.id, record);
            }
          } else {
            const data = asRecord(answer)?.["data"];
            if (!Array.isArray(data)) throw new Error();
            for (const thread of data) {
              const id = asRecord(thread)?.["id"];
              if (isId(id)) sourceIds.add(id);
              const held = listedThreadOf(thread);
              if (held && !held.archived && !listed.has(held.id)) listed.set(held.id, held);
            }
          }
          cursor = nextPage(answer, feed ? records.size : sourceIds.size);
        } while (cursor !== null);
      },
      apply: () => {
        if (!feed) {
          this.#listed.clear();
          seq = ++this.#listSeq;
          for (const [id, thread] of listed) records.set(id, this.#rememberListed(thread, seq));
        }
        this.#write(state => withFeed(state, [...records.values()], [], seq, { replace: true }));
        this.#listEnded(false);
      },
      failed: error => this.#listEnded(true, failureText(error)),
    };
  }

  // A submission still on its way when the socket dropped, taken as if its events had come (WIRE-SUBMIT-05); one the server no longer
  // has is unknown, also one the window knew only from its submit's answer.
  #submissionRead(submissionId: string): Read {
    // A retry read holds no frames. A later phase or failure takes precedence over the snapshot it returns.
    const snapshot = this.#store.getState();
    const previous = snapshot.submissions.byId[submissionId];
    // The receipt id reads the outcome. Only the returning sender can also follow another harness's start as it goes on.
    const owner = Object.values(snapshot.sends.byClientId).find(send => send.submissionId === submissionId && send.harness !== "native" && !send.followUp);
    const unchanged = (): boolean => this.#store.getState().submissions.byId[submissionId] === previous;
    const failed = (): void => { if (unchanged()) this.#write(state => withSubmissionUnknown(state, submissionId)); };
    return {
      send: () => this.#request("trebell/submission/read", owner ? { submissionId, clientMessageId: owner.clientMessageId } : { submissionId }),
      apply: result => {
        if (!unchanged()) return;
        const read = result as SubmissionReadResult | null;
        if (!read || read.submissionId !== submissionId) return failed();
        // Its compaction step as the read gives it, and a send that failed meanwhile stops the compaction it ran.
        const compaction = read.steps?.find(step => step.step === "compaction");
        const threadOfRead = (state: TimelineSlices): string | null => state.submissions.byId[read.submissionId]?.threadId ?? null;
        this.#write(
          state => withSubmissionRead(state, read),
          state => (compaction ? withSendCompaction(state, read.submissionId, threadOfRead(state), compaction) : {}),
          state => (read.state === "failed" ? withSendStopped(state, read.submissionId, threadOfRead(state)) : {}),
        );
      },
      failed,
    };
  }
}
