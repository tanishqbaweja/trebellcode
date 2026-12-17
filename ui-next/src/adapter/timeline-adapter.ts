import type {
  AgentMessageDeltaParams,
  CommandOutputDeltaParams,
  ItemCompletedParams,
  ItemReadResult,
  ItemStartedParams,
  ReasoningTextDeltaParams,
  ResumeResult,
  ServerRequestResolvedParams,
  SubmissionFailedParams,
  SubmissionPhaseParams,
  SubmissionReadResult,
  SubmitParams,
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
  TurnStartedParams,
} from "../protocol/wire";
import type { ItemRecord, TurnRecord } from "../store/records";
import { itemKey, turnKey, type TimelineSlices, type TrebellStore } from "../store/store";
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
  withItemFields,
  withItems,
  withItemTime,
  withOlderTurns,
  withoutRequest,
  withoutThreads,
  withPhase,
  withRequest,
  withSendAnswered,
  withSendCompaction,
  withSendStarted,
  withSendStopped,
  withSendUnanswered,
  withSubmissionFailed,
  withSubmissionPhase,
  withSubmissionRead,
  withSubmissionUnknown,
  withSync,
  withThread,
  withThreadPatch,
  withTurnOrder,
  withTurnRecord,
  withUsage,
} from "../store/timeline";
import { placeDelta } from "./offset-rule";
import { LIST_EVENTS, LISTED_THREAD_EVENTS, listedAfter, listedRecord, listedThreadOf, type ListedThread } from "./thread-list";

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

interface Read {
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
  stop: boolean;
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
  readonly turns: readonly TimelineTurn[] | null | false;
  readonly cursor: string | null;
}

// The frames that give a thread's timeline: kept only for a thread the cache holds, or takes in while it has room.
const TIMELINE_FRAMES: ReadonlySet<string> = new Set([
  "item/started",
  "item/completed",
  "item/agentMessage/delta",
  "item/reasoning/textDelta",
  "item/commandExecution/outputDelta",
  "item/tool/progress",
  "turn/started",
  "turn/completed",
  "trebell/turn/phase",
  "thread/tokenUsage/updated",
  "thread/compacted",
]);

/** The requests of the server's that wait on the person (WIRE-REQUEST-01), which the store keeps until they are answered. */
const PERSON_REQUESTS: ReadonlySet<string> = new Set([
  "item/tool/requestApproval",
  "applyPatchApproval",
  "execCommandApproval",
  "item/tool/requestUserInput",
  "mcpServer/elicitation/request",
]);
const FEED_PAGE = 200;
// thread/list answers at most 200 threads a page (src/agent-relay.mjs paginateAgentThreads).
const LIST_PAGE = 200;
// A feed of 10,000 threads is 50 pages; the reads stop there rather than follow a server that names cursors without end.
const FEED_PAGES_AT_MOST = 50;
// The newest turns read with a resume: one page of the thread's history (WIRE-HISTORY-01).
const TURN_PAGE = 20;

const asRecord = (value: unknown): Record<string, unknown> | null => (value !== null && typeof value === "object" ? (value as Record<string, unknown>) : null);
const isId = (value: unknown): value is string => typeof value === "string" && value.length > 0;
const hasItem = (params: { item?: unknown } | null): params is { item: TimelineItem } => isId(asRecord(params?.item)?.["id"]) && isId(asRecord(params?.item)?.["type"]);
const threadOf = (message: ServerMessage): string | null => {
  const threadId = asRecord(message.params)?.["threadId"];
  return isId(threadId) ? threadId : null;
};
/** Whether the store holds a turn as ended: completed, failed or stopped. */
const ended = (turn: TurnRecord | undefined): boolean => turn !== undefined && turn.status !== "inProgress";
/** Whether the store holds a turn as ended with every item it has. */
const endedWhole = (turn: TurnRecord | undefined): boolean => ended(turn) && turn?.itemsWhole === true;
// Whether a turn's end gives every item of the turn: a turn/completed always does, and so does a page's turn unless the page gives it
// lighter than whole (its itemsView, WIRE-HISTORY-01).
const givesWhole = (turn: TimelineTurn): boolean => Array.isArray(turn.items) && (asRecord(turn)?.["itemsView"] ?? "full") === "full";
// The turns of a page of turns that the window can write, oldest first; false for an answer that is no page of turns.
function pageTurns(answer: unknown): readonly TimelineTurn[] | false {
  const data = asRecord(answer)?.["data"];
  if (!Array.isArray(data)) return false;
  return (data as unknown[]).filter((turn): turn is TimelineTurn => isId(asRecord(turn)?.["id"]) && isId(asRecord(turn)?.["status"])).reverse();
}
// The cursor of the page before a page of turns (its older turns), null when the page holds the thread's first turn.
const nextCursorOf = (answer: unknown): string | null => {
  const cursor = asRecord(answer)?.["nextCursor"];
  return isId(cursor) ? cursor : null;
};
// The code of a request's error that the server answered, or null for a request that got no answer.
const errorCode = (error: unknown): number | null => {
  const code = asRecord(error)?.["code"];
  return typeof code === "number" ? code : null;
};
// A cursor the server no longer knows (WIRE-HISTORY-01).
const UNKNOWN_CURSOR = -32602;
// A failed read's reason as the server or the socket said it, or null when it said none (an answer that holds no list).
const failureText = (error: unknown): string | null => (error instanceof Error && error.message ? error.message : null);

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
  readonly #dirty = new Set<string>();
  #flushHandle: unknown = null;
  #features: ReadonlySet<string> = new Set();
  #connected = false;
  // Frames wait in held while reads hold them: the reads after a reconnect hold every frame (holdingAll), and a thread read as it shows
  // holds that thread's own frames alone (holding, a count by thread id), so the feed and the other threads go on meanwhile.
  #holdingAll = 0;
  readonly #holding = new Map<string, number>();
  #held: ServerMessage[] = [];
  #shown: string | null = null;
  // The threads whose resume read is on its way: an open while only a read ahead is on its way still reads the thread's resume.
  readonly #resuming = new Set<string>();
  // The threads whose own record is read without its turns (readThreadRecord), so a second ask while one is on its way sends nothing.
  readonly #recordReads = new Set<string>();
  // The sends whose submit has not been answered yet, by client id.
  readonly #unanswered = new Map<string, Unanswered>();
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
    if (!this.#connected || !this.#features.has("timeline")) return;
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
    void this.#readAgain(reads, null);
    for (const [clientMessageId, held] of this.#unanswered) {
      if (held.sending) continue;
      // A server that no longer takes the submit cannot be asked again: the window stops waiting for the send, whose turn may have started.
      if (!this.#can("submit")) {
        this.#unanswered.delete(clientMessageId);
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
    this.#holding.clear();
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
      for (const threadId of threads) byThread[threadId] = "outOfDate";
      return { sync: { byThread }, ...(Object.keys(state.requests.byId).length ? { requests: { byId: {} } } : {}) };
    });
  }

  /**
   * The thread the window shows, which is opened in the cache and stays there while it shows. A thread it has not read, or whose copy is
   * out of date, is read now; its own frames wait for the read, and every other frame applies as it comes.
   */
  showThread(threadId: string | null): void {
    this.#shown = threadId;
    if (threadId === null) return;
    this.#open(threadId);
    if (!this.#can("timeline")) return;
    const sync = this.#store.getState().sync.byThread[threadId];
    if (sync === "current" || sync === "reading") return;
    void this.#readAgain([this.#resumeRead(threadId)], threadId);
  }

  /**
   * The person opens a thread (CONV-HISTORY-02, SIDEBAR-OPEN-01): it shows, from the cache at once when the cache holds it, and it reads
   * its resume all the same, with its newest turns, whose answers show in place. The thread already shown reads nothing again.
   */
  openThread(threadId: string): void {
    if (threadId === this.#shown) return;
    this.showThread(threadId);
    const sync = this.#store.getState().sync.byThread[threadId];
    if ((sync === "current" || sync === "reading") && !this.#resuming.has(threadId) && this.#can("timeline")) void this.#readAgain([this.#resumeRead(threadId)], threadId);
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
    if (sync === "reading" || (sync === "current" && cacheHolds(state.cache, threadId))) return false;
    this.#open(threadId);
    void this.#readAgain([this.#pageRead(threadId)], threadId);
    return true;
  }

  /**
   * Reads a thread's own record without its turns (thread/read), which starts nothing on the server, for a thread whose harness the window
   * must know before it reads more of it: a thread's resume starts the session of a harness that does not open its sessions lazily, as
   * Claude Code's (PRIN-NATIVE-01). The record goes into the store's threads, as a resume's does, and the thread is neither shown nor
   * opened in the cache. A thread the server does not have, or a read that got no answer, changes nothing. Returns whether it sent the
   * read: nothing is sent while the socket is not ready, or while a read of the same thread's record is on its way.
   */
  readThreadRecord(threadId: string): boolean {
    if (!this.#can("timeline") || !isId(threadId) || this.#recordReads.has(threadId)) return false;
    this.#recordReads.add(threadId);
    this.#request("thread/read", { threadId, includeTurns: false })
      .then(
        result => {
          const thread = asRecord(asRecord(result)?.["thread"]);
          if (thread?.["id"] === threadId) this.#write(state => withThread(state, thread as unknown as TimelineThread));
        },
        () => {
          // The thread stays as the window knew it: the record is read again the next time it is asked for.
        },
      )
      .finally(() => this.#recordReads.delete(threadId));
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
    if (!this.#can("timeline") || !history || history.cursor === null || history.state === "loading") return false;
    const { cursor } = history;
    this.#write(state => withHistory(state, threadId, { cursor, state: "loading", reason: null }));
    const waits = (): boolean => {
      const state = this.#store.getState();
      const held = state.history.byThread[threadId];
      return cacheHolds(state.cache, threadId) && held?.state === "loading" && held.cursor === cursor;
    };
    this.#request("thread/turns/list", { threadId, limit: TURN_PAGE, sortDirection: "desc", itemsView: "full", cursor }).then(
      answer => {
        if (!waits()) return;
        const turns = pageTurns(answer);
        if (turns === false) {
          this.#write(state => withHistory(state, threadId, { cursor, state: "failed", reason: null }));
          return;
        }
        this.#writeOlder(threadId, turns, nextCursorOf(answer));
      },
      (error: unknown) => {
        if (!waits()) return;
        const code = errorCode(error);
        if (code === UNKNOWN_CURSOR) {
          // The thread is read again, and its newest page gives the cursor again.
          this.#write(state => ({ history: { byThread: Object.fromEntries(Object.entries(state.history.byThread).filter(([id]) => id !== threadId)) } }));
          if (this.#can("timeline")) void this.#readAgain([this.#resumeRead(threadId)], threadId);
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
    this.#write(state => withCompactionStarted(state, threadId, key));
    this.#request("thread/compact/start", { threadId }).then(
      result => {
        const id = asRecord(asRecord(result)?.["compaction"])?.["id"];
        this.#write(state => withCompactionEnd(state, threadId, key, { state: "done", id: isId(id) ? id : null }));
      },
      (error: unknown) => {
        // An answer with an error is the server's refusal, in plain words; no answer at all is no end of the compaction.
        if (typeof asRecord(error)?.["code"] !== "number") return;
        const message = error instanceof Error && error.message ? error.message : null;
        this.#write(state => withCompactionEnd(state, threadId, key, { state: "failed", reason: message }));
      },
    );
    return true;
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
    this.#write(state =>
      withSendStarted(state, {
        clientMessageId,
        threadId,
        draft: params.draft,
        harness: params.harness,
        model: params.model,
        modelLabel,
        permissionMode: params.permissionMode,
        followUp: params.followUp,
        submissionId: null,
        refused: false,
        reason: null,
        unanswered: false,
      }),
    );
    const held: Unanswered = { params, again: false, sending: false, stop: false };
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
          this.#write(state => withSendUnanswered(state, clientMessageId));
          return;
        }
        this.#write(state => withSendAnswered(state, clientMessageId, submissionId));
        // A Stop pressed while the submit was on its way goes now that the submission has an id.
        if (held.stop) this.#cancelSubmission(submissionId);
      },
      (error: unknown) => {
        if (typeof errorCode(error) === "number") {
          if (answered()) this.#write(state => withSendAnswered(state, clientMessageId, null, failureText(error)));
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
        this.#write(state => withSendUnanswered(state, clientMessageId));
      },
    );
  }

  /**
   * The person's Stop of a send on its way, before its turn exists (WIRE-SUBMIT-03, CONV-STOP-01): one trebell/submission/cancel, sent
   * once the submit's answer names the submission if it has not come yet. A cancel answered too late, the turn there already, stops that
   * turn with turn/interrupt. Returns false, sending nothing, while the socket is not ready or the send is not on its way.
   */
  cancelSend(clientMessageId: string): boolean {
    if (!this.#can("submit")) return false;
    const send = this.#store.getState().sends.byClientId[clientMessageId];
    if (!send || send.refused || send.unanswered) return false;
    if (send.submissionId !== null) {
      this.#cancelSubmission(send.submissionId);
      return true;
    }
    const held = this.#unanswered.get(clientMessageId);
    if (!held) return false;
    held.stop = true;
    return true;
  }

  #cancelSubmission(submissionId: string): void {
    this.#request("trebell/submission/cancel", { submissionId }).then(
      result => {
        const answer = asRecord(result);
        const turnId = answer?.["turnId"];
        const threadId = this.#store.getState().submissions.byId[submissionId]?.threadId ?? null;
        if (answer?.["cancelled"] === false && isId(turnId) && threadId !== null) this.interrupt(threadId, turnId);
      },
      () => {
        // A cancel the server could not take leaves the send to its own events: its turn starts, and its Stop is the turn's.
      },
    );
  }

  /**
   * The person's Stop of a thread's running turn (CONV-STOP-01): one turn/interrupt, which the server answers once the turn has ended,
   * or as unanswered after its own wait; the stopping phases say how it goes (WIRE-PHASE-02). Returns false while the socket is not ready.
   */
  interrupt(threadId: string, turnId: string): boolean {
    if (!this.#connected || !isId(threadId) || !isId(turnId)) return false;
    this.#request("turn/interrupt", { threadId, turnId }).catch(() => {
      // A Stop with no answer leaves the turn to its own frames, which say whether it stopped.
    });
    return true;
  }

  /** Force stop of a turn whose Stop went unanswered (CONV-STOP-01): one turn/forceStop. Returns false while the socket is not ready. */
  forceStop(threadId: string, turnId: string): boolean {
    if (!this.#connected || !isId(threadId) || !isId(turnId)) return false;
    this.#request("turn/forceStop", { threadId, turnId }).catch(() => {
      // The turn's end, or its record, says whether it ended.
    });
    return true;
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

  /**
   * Moves a thread to a section of the relay's (WIRE-FEED-03's sections by their ids: "Pinned", "Settled", "Snoozed"), or back to General
   * or Active with null (SIDEBAR-MOVE-01): one thread/section/move, which keeps the thread's place by activity. The row moves when the
   * feed's changed record says so; while the window lists the threads itself, the answer's thread moves it, after any read of the list on
   * its way. Resolves once the server answers, and fails with the server's error.
   */
  async moveSection(threadId: string, sectionId: string | null): Promise<void> {
    const result = await this.#request("thread/section/move", { threadId, sectionId, beforeThreadId: null });
    const listed = listedThreadOf(asRecord(result)?.["thread"]);
    if (!listed || !this.#listing()) return;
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
    this.#holding.clear();
    this.#listReads = 0;
    this.#listWaiting = [];
    this.#unanswered.clear();
    this.#recordReads.clear();
  }

  #can(feature: string): boolean {
    return this.#connected && this.#features.has(feature);
  }

  /** Whether the window lists the threads itself: it was made to, the server gives no feed, and its frames are the timeline's. */
  #listing(): boolean {
    return this.#threadList && this.#can("timeline") && !this.#features.has("threadFeed");
  }

  /** The read of the thread list the window makes, the feed's or thread/list's; null when it makes none or one is on its way. */
  #threadsRead(): Read | null {
    if (this.#listReading) return null;
    if (this.#can("threadFeed")) return this.#feedRead();
    if (this.#listing()) return this.#listRead();
    return null;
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

  // A listed thread's record, written into the feed at the list's next position.
  #putListed(thread: ListedThread): void {
    this.#listed.set(thread.id, thread);
    this.#listSeq += 1;
    const record = listedRecord(thread, this.#listSeq);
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
    if (evicted.length > 0) {
      const gone = new Set(evicted);
      for (const [key, stream] of this.#streams) {
        if (!gone.has(stream.threadId)) continue;
        this.#streams.delete(key);
        this.#dirty.delete(key);
      }
      this.#held = this.#held.filter(message => !gone.has(threadOf(message) ?? ""));
    }
    this.#write(
      state => (state.cache === cache ? {} : { cache }),
      state => withoutThreads(state, evicted),
    );
  }

  /** Whether a frame of a thread's timeline is kept: the cache holds the thread, or takes it in while it has room. */
  #admit(threadId: string): boolean {
    const held = this.#store.getState().cache;
    const cache = cacheAfterTouch(held, threadId);
    if (cache === null) return false;
    if (cache !== held) this.#write(() => ({ cache }));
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
      case "trebell/turn/phase": {
        const phase = params as TurnPhaseParams | null;
        if (isId(phase?.threadId) && isId(phase.turnId) && phase.phase) this.#write(state => withPhase(state, phase.threadId, phase.turnId, phase.phase));
        return;
      }
      case "thread/tokenUsage/updated": {
        const usage = params as TokenUsageParams | null;
        if (isId(usage?.threadId) && usage.tokenUsage) this.#write(state => withUsage(state, usage.threadId, usage.turnId ?? null, usage.tokenUsage));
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
        // The relay sends thread/compacted to every window as the classic gets it; Native's names its compaction.
        const threadId = threadOf(message);
        const id = asRecord(params?.["compaction"])?.["id"];
        if (threadId !== null) this.#write(state => withCompacted(state, threadId, isId(id) ? id : null));
        return;
      }
      case "serverRequest/resolved": {
        const resolved = params as ServerRequestResolvedParams | null;
        if (resolved && resolved.requestId !== undefined) this.#write(state => withoutRequest(state, resolved.requestId));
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
    // The start is the frame's alone (no read gives it), so it is kept even for an item the window holds already, which came in a read,
    // a resume or a frame before: this start repeats it, and the item stays as it is.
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
  // stored items, which are final: those the window holds open are replaced by them, those it lacks are added, and those that
  // completed by their own frames stay as they are. An end that gives every item marks the turn's items whole.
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
      if (!stream) continue;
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
    if (!this.#item(threadId, turnId, key)) return null;
    const stream = this.#newStream(key, threadId, turnId, itemId);
    stream.completed = ended(state.turns.byKey[turnKey(threadId, turnId)]);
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
    this.#write(state => withItems(state, stream.threadId, stream.turnId, [result.item], "replace"));
    for (const delta of held) {
      if (stream.completed) break;
      this.#place(key, stream, delta, true);
    }
  }

  #outOfDate(threadId: string): void {
    this.#write(state => withSync(state, threadId, "outOfDate"));
  }

  // Reads whose answers the window applies before the frames they hold: every frame for a reconnect's reads (holdFor null), the
  // thread's own frames for a thread read as it shows. They are sent at once, their answers applied in their order once all have come,
  // and then the frames held meanwhile, by the offset rule. An answer the window cannot apply (one the contract does not describe,
  // which production does not check) fails its read like any other failure, and the hold ends whatever happens. A drop ends it at once
  // (dropped), and the answers of its generation are not applied.
  async #readAgain(reads: readonly Read[], holdFor: string | null): Promise<void> {
    if (reads.length === 0) return;
    const generation = this.#generation;
    this.#hold(holdFor, 1);
    try {
      await this.#sendReads(reads, generation);
    } finally {
      if (generation === this.#generation) {
        this.#hold(holdFor, -1);
        this.#release();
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
      if (!read) return;
      try {
        if (outcome.ok) read.apply(outcome.result);
        else read.failed(outcome.error);
      } catch (error) {
        if (outcome.ok) read.failed(error);
      }
    });
  }

  #hold(threadId: string | null, by: 1 | -1): void {
    if (threadId === null) {
      this.#holdingAll = Math.max(0, this.#holdingAll + by);
      return;
    }
    const count = (this.#holding.get(threadId) ?? 0) + by;
    if (count > 0) this.#holding.set(threadId, count);
    else this.#holding.delete(threadId);
  }

  // Whether a frame waits: every frame while a reconnect's reads are on their way, and a thread's own frames while it is read as it
  // shows. A frame that names no thread (the feed's) waits only for a reconnect's reads.
  #holds(message: ServerMessage): boolean {
    if (this.#holdingAll > 0) return true;
    if (this.#holding.size === 0) return false;
    const threadId = threadOf(message);
    return threadId !== null && this.#holding.has(threadId);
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
        this.#apply(message);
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
    return {
      send: async (): Promise<Resumed> => {
        this.#write(state => withSync(state, threadId, "reading"));
        this.#resuming.add(threadId);
        try {
          return await this.#resume(threadId);
        } finally {
          this.#resuming.delete(threadId);
        }
      },
      apply: result => {
        // A thread the cache dropped while it was read stays dropped: its answer would bring part of a timeline back.
        if (!cacheHolds(this.#store.getState().cache, threadId)) return;
        const { resumed: answer, turns, cursor } = result as Resumed;
        const resumed = answer as ResumeResult | null;
        if (!resumed?.thread) return this.#outOfDate(threadId);
        const state = this.#store.getState();
        const live = resumed.liveTurn;
        const liveKey = live ? turnKey(threadId, live.id) : null;
        if (live && liveKey) {
          const keys = new Set([...(state.items.byThread[threadId]?.[liveKey]?.keys ?? []), ...live.items.map(item => itemKey(threadId, live.id, item.id))]);
          for (const key of keys) {
            this.#streams.delete(key);
            this.#dirty.delete(key);
          }
        }
        // The page's turns that have ended, which the window does not hold as ended with every item yet; a running one is the resume's
        // to give.
        const page = turns || [];
        const ending = page.filter(turn => turn.status !== "inProgress" && !endedWhole(state.turns.byKey[turnKey(threadId, turn.id)]));
        const endingIds = new Set(ending.map(turn => turn.id));
        const compactedBefore = storedCompactionId(state.threads.byId[threadId]);
        this.#write(
          next => withThread(next, resumed.thread),
          next => (live ? withTurnRecord(next, threadId, live) : {}),
          next => (live ? withItems(next, threadId, live.id, live.items, "replace", { order: "server" }) : {}),
          next => withTurnOrder(next, threadId, page.filter(turn => endingIds.has(turn.id) || next.turns.byKey[turnKey(threadId, turn.id)]).map(turn => turn.id)),
          ...ending.flatMap(turn => this.#endSteps(threadId, turn)),
          // Once the turns are written, so a compaction without a place yet takes it among them.
          next => withCompactionReadBack(next, threadId, compactedBefore, resumed.thread),
          next => (turns === false || turns === null ? {} : withHistoryStart(next, threadId, cursor)),
          next => withSync(next, threadId, turns !== false && !this.#runsBesides(next, threadId, liveKey) ? "current" : "outOfDate"),
        );
        for (const turn of ending) this.#closeStreams(threadId, turn.id);
      },
      failed: () => this.#outOfDate(threadId),
    };
  }

  // The resume of a thread and, when the window holds turns of it or opens it as the conversation does, its newest page.
  async #resume(threadId: string): Promise<Resumed> {
    const resumed = await this.#request("thread/resume", { threadId, excludeTurns: true });
    if (!this.#newestTurnsOnOpen && !this.#store.getState().turns.byThread[threadId]?.length) return { resumed, turns: null, cursor: null };
    let cursor: string | null = null;
    const turns = await this.#request("thread/turns/list", { threadId, limit: TURN_PAGE, sortDirection: "desc", itemsView: "full" }).then(
      answer => {
        cursor = nextCursorOf(answer);
        return pageTurns(answer);
      },
      () => false as const,
    );
    return { resumed, turns, cursor };
  }

  // A thread's newest turns read ahead of its open (readAhead): one page, no resume. The page gives a running turn as the resume does,
  // with its work so far, which replaces the window's copy of it; each turn that ended is written as its turn/completed would have
  // written it. The thread's copy is current once the page is in, and its history starts from the page's cursor.
  #pageRead(threadId: string): Read {
    return {
      send: () => {
        this.#write(state => withSync(state, threadId, "reading"));
        return this.#request("thread/turns/list", { threadId, limit: TURN_PAGE, sortDirection: "desc", itemsView: "full" });
      },
      apply: answer => {
        if (!cacheHolds(this.#store.getState().cache, threadId)) return;
        const turns = pageTurns(answer);
        if (turns === false) return this.#outOfDate(threadId);
        const state = this.#store.getState();
        const running = turns.filter(turn => turn.status === "inProgress");
        for (const turn of running) {
          const tKey = turnKey(threadId, turn.id);
          for (const key of [...(state.items.byThread[threadId]?.[tKey]?.keys ?? []), ...(Array.isArray(turn.items) ? turn.items : []).map(item => itemKey(threadId, turn.id, item.id))]) {
            this.#streams.delete(key);
            this.#dirty.delete(key);
          }
        }
        const ending = turns.filter(turn => turn.status !== "inProgress" && !endedWhole(state.turns.byKey[turnKey(threadId, turn.id)]));
        this.#write(
          next => withTurnOrder(next, threadId, turns.map(turn => turn.id)),
          ...running.flatMap((turn): Step[] => [next => withTurnRecord(next, threadId, turn), next => withItems(next, threadId, turn.id, Array.isArray(turn.items) ? turn.items : [], "replace", { order: "server" })]),
          ...ending.flatMap(turn => this.#endSteps(threadId, turn)),
          next => withHistoryStart(next, threadId, nextCursorOf(answer)),
          next => withSync(next, threadId, "current"),
        );
        for (const turn of ending) this.#closeStreams(threadId, turn.id);
      },
      failed: () => this.#outOfDate(threadId),
    };
  }

  // A page of a thread's earlier turns (readEarlier): its turns go before those held, each written as its turn/completed would have
  // written it, and the history goes on from the page's cursor.
  #writeOlder(threadId: string, turns: readonly TimelineTurn[], cursor: string | null): void {
    const state = this.#store.getState();
    const ending = turns.filter(turn => turn.status !== "inProgress" && !endedWhole(state.turns.byKey[turnKey(threadId, turn.id)]));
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

  // The whole feed, page by page (WIRE-FEED-01), which stands for the feed as the server had it; a cursor already read ends the read
  // (SIDEBAR-LIST-01), as it does thread/list's.
  #feedRead(): Read {
    return {
      send: async () => {
        this.#listStarted();
        const pages: ThreadsListResult[] = [];
        const cursors = new Set<string>();
        let cursor: string | null = null;
        do {
          const page = (await this.#request("trebell/threads/list", cursor === null ? { limit: FEED_PAGE } : { limit: FEED_PAGE, cursor })) as ThreadsListResult;
          pages.push(page);
          const next = isId(page?.nextCursor) ? page.nextCursor : null;
          cursor = next === null || cursors.has(next) ? null : next;
          if (cursor !== null) cursors.add(cursor);
        } while (cursor !== null && pages.length < FEED_PAGES_AT_MOST);
        return pages;
      },
      apply: result => {
        const pages = (result as ThreadsListResult[]).filter(page => page && Array.isArray(page.threads));
        if (pages.length === 0) return this.#listEnded(true);
        const seq = Math.max(...pages.map(page => page.seq));
        this.#write(state => withFeed(state, pages.flatMap(page => page.threads), [], seq, { replace: true }));
        this.#listEnded(false);
      },
      failed: error => this.#listEnded(true, failureText(error)),
    };
  }

  // Every page of thread/list while the server gives no feed, newest activity first, each thread once; a cursor already read ends the
  // read (ui/src/thread-list-query.js). It stands for the list as the server had it, so a thread it leaves out goes.
  #listRead(): Read {
    return {
      send: async () => {
        this.#listStarted();
        const threads: unknown[] = [];
        const cursors = new Set<string>();
        let cursor: string | null = null;
        for (let page = 0; page < FEED_PAGES_AT_MOST; page += 1) {
          const answer = asRecord(await this.#request("thread/list", { limit: LIST_PAGE, sortKey: "updated_at", sortDirection: "desc", ...(cursor === null ? {} : { cursor }) }));
          const data = answer?.["data"];
          if (!Array.isArray(data)) throw new Error();
          threads.push(...(data as unknown[]));
          const next = answer?.["nextCursor"];
          if (!isId(next) || cursors.has(next)) break;
          cursors.add(next);
          cursor = next;
        }
        return threads;
      },
      apply: result => {
        const listed = new Map<string, ListedThread>();
        for (const thread of result as unknown[]) {
          const held = listedThreadOf(thread);
          if (held && !held.archived && !listed.has(held.id)) listed.set(held.id, held);
        }
        this.#listed.clear();
        for (const [id, thread] of listed) this.#listed.set(id, thread);
        this.#listSeq += 1;
        const seq = this.#listSeq;
        this.#write(state => withFeed(state, [...listed.values()].map(thread => listedRecord(thread, seq)), [], seq, { replace: true }));
        this.#listEnded(false);
      },
      failed: error => this.#listEnded(true, failureText(error)),
    };
  }

  // A submission still on its way when the socket dropped, taken as if its events had come (WIRE-SUBMIT-05); one the server no longer
  // has is unknown, also one the window knew only from its submit's answer.
  #submissionRead(submissionId: string): Read {
    return {
      send: () => this.#request("trebell/submission/read", { submissionId }),
      apply: result => {
        const read = result as SubmissionReadResult | null;
        if (!read || !isId(read.submissionId)) return;
        // Its compaction step as the read gives it, and a send that failed meanwhile stops the compaction it ran.
        const compaction = read.steps?.find(step => step.step === "compaction");
        const threadOfRead = (state: TimelineSlices): string | null => state.submissions.byId[read.submissionId]?.threadId ?? null;
        this.#write(
          state => withSubmissionRead(state, read),
          state => (compaction ? withSendCompaction(state, read.submissionId, threadOfRead(state), compaction) : {}),
          state => (read.state === "failed" ? withSendStopped(state, read.submissionId, threadOfRead(state)) : {}),
        );
      },
      failed: () => this.#write(state => withSubmissionUnknown(state, submissionId)),
    };
  }
}
