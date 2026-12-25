import type {
  ContextRoom,
  SubmitDraft,
  ThreadFeedRecord,
  TimelineItem,
  TimelineThread,
  TokenUsage,
  TurnError,
  TurnPhaseValue,
  TurnChanges,
  TurnPlan,
  TurnRetry,
  TurnStatus,
} from "../protocol/wire";

// What the store keeps of what the server reports, normalised by id: threads, turns and items in the shapes a timeline read gives
// (WIRE-SHAPE-01), whose types come from the wire contract's schemas (src/ui-protocol/), and the feed's records, the submissions and the
// requests that wait on the person. Times named ...At are seconds, ...Ms milliseconds.

/** A stored thread, without its turns, which the store keeps apart. */
export type ThreadRecord = Omit<TimelineThread, "turns">;

export interface TurnRecord {
  readonly id: string;
  readonly threadId: string;
  readonly status: TurnStatus;
  readonly startedAt: number | null;
  readonly startedAtMs: number | null;
  readonly completedAt: number | null;
  readonly durationMs: number | null;
  readonly error: TurnError;
  readonly model: string | null;
  readonly modelLabel: string | null;
  /** The Thinking level it ran with, "default" for the model's own; null where the server does not know. */
  readonly effort?: string | null;
  readonly permissionProfile: string | null;
  /** What the turn is doing (WIRE-PHASE-01): the last phase the server named, until the turn ends. */
  readonly phase: TurnPhaseValue | null;
  /**
   * The turn's last model call, kept through the phases after it until the turn ends: a working phase that comes before its first
   * step's start keeps the call's words on the live tool line (CONV-LIVE-02).
   */
  readonly callPhase: TurnPhaseValue | null;
  /** The last phase of the turn's work (a model call, a wait or its tools), kept through a Stop: after a Stop the live tool line names what it named before. */
  readonly workPhase: TurnPhaseValue | null;
  /** When the server took the turn's Stop (its stopping phase's start), kept while the Stop goes unanswered: the working line's clock counts from it. */
  readonly stopStartedAtMs: number | null;
  /**
   * Whether the window holds every item of the turn: its end came with the items the server stored, in its turn/completed or in a page
   * of whole turns. A turn that runs, or whose end came without them all, may lack items (CONV-ERROR-01).
   */
  readonly itemsWhole: boolean;
  /** The plan or to-do list its harness keeps for the turn (WIRE-PLAN-01), its last revision whole; null while it gave none. */
  readonly plan?: TurnPlan | null;
  /** The requests its harness sent again by itself (WIRE-RETRY-01), in the order they came. */
  readonly retries?: readonly TurnRetry[];
  /** The turn failed for want of room, and its harness went on by itself in the turn after it (WIRE-LIMIT-01). */
  readonly wentOn?: boolean;
  /** How many of its steps the rule of Storage deleted, and when (SETTINGS-STORAGE-01). */
  readonly stepsRemoved?: { readonly count: number; readonly atMs: number };
  /** What the turn did to files (WIRE-CHANGES-01), once it ended; null or absent for one that changed none. */
  readonly changes?: TurnChanges | null;
}

/** An item of a turn: its kind (type), its id, unique within its turn, the fields of its kind (WIRE-SHAPE-02), and where it is. */
export type ItemRecord = TimelineItem & { readonly threadId: string; readonly turnId: string };

/**
 * Server times in ms from an item's start and completion frames. An open item read or resume can supply a missed start.
 * A window that drops and reconnects keeps the times it had (CONV-STEP-01).
 */
export interface ItemTimes {
  readonly startedAtMs: number | null;
  readonly completedAtMs: number | null;
}

/**
 * How current the window's copy of a thread is (WIRE-RESYNC-01): current; reading again; or out of date, when frames for it were
 * dropped or the socket dropped, to be read again when the thread shows.
 */
export type ThreadSync = "current" | "reading" | "outOfDate";

/** The thread's usage as the last usage frame gave it (WIRE-USAGE-01), with the turn it came from. */
export interface UsageRecord {
  readonly turnId: string | null;
  readonly usage: TokenUsage;
}

/**
 * A submission (WIRE-SUBMIT-02): its steps so far, and how it ended once it has; unknown when the window lost its events and the server
 * no longer has it (WIRE-SUBMIT-05).
 */
export interface SubmissionRecord {
  readonly id: string;
  readonly state: "running" | "done" | "failed" | "unknown";
  readonly threadId: string | null;
  readonly turnId: string | null;
  readonly steps: readonly { readonly step: string; readonly state: string; readonly detail?: Readonly<Record<string, unknown>> }[];
  readonly failure: { readonly reason: string; readonly code: string; readonly message: string; readonly files?: readonly string[] } | null;
  readonly draft: SubmitDraft | null;
}

/**
 * A send of this window (WIRE-SUBMIT-01), from the press of Send on: the message as the person sent it, under the window's own id for
 * it (its client id, which the server stores as the message's clientId), the thread it goes to, what the turn is sent with, and its
 * submission once the server's answer names it. The conversation shows the message and its working line from the press, before the
 * server answers, until the turn the send started shows them (CONV-MSG-01, CONV-LIVE-01).
 */
export interface SendRecord {
  readonly clientMessageId: string;
  /** The draft left behind by New thread while this send still waits for its thread. This key stays in the window. */
  readonly previousDraft?: string | null;
  /** The thread it goes to: the target's, or for a new thread the one its submission's thread step names, until then null. */
  readonly threadId: string | null;
  readonly draft: SubmitDraft;
  readonly harness: string;
  readonly model: string | null;
  /** The model's name as the window shows it, when the window gave one, for the working line until the turn carries its own. */
  readonly modelLabel: string | null;
  /** The Thinking level it goes with, as a turn names it (TurnRecord); absent on a send that does not say. */
  readonly effort?: string;
  readonly permissionMode: string;
  /** A follow-up to the thread's running turn, queued or steered in, which starts no turn of its own at the press. */
  readonly followUp: "queue" | "steer" | null;
  /** The submission the server's answer named, null until it comes. */
  readonly submissionId: string | null;
  /** The server could not read the send and started nothing (its answer was an error): the message leaves the conversation. */
  readonly refused: boolean;
  /** Why the server refused the send, in its own words, when it said. */
  readonly reason: string | null;
  /**
   * The submit got no answer, sent again too (WIRE-SUBMIT-01): the window no longer waits for it, so the message leaves the conversation
   * and its draft goes back to the composer, though its turn may still start.
   */
  readonly unanswered: boolean;
  /** Another window sent it (WIRE-SUBMIT-06): its draft is that window's, and comes back here only where the server gives it. */
  readonly elsewhere?: boolean;
  /** A delivery report on this window's steer. Only its matching completed submission can give the draft back. */
  readonly notSentIn?: string;
}

/** What a harness said between two of a thread's turns (CONV-NOTICE-01), as its host that ended by itself: it stands after that turn until another comes. */
export interface HostNote {
  readonly message: string;
  /** The thread's last turn as it came; null for one with no turn yet. */
  readonly afterTurnId: string | null;
}

/**
 * A compaction of a thread's context that the window saw happen (CONV-COMPACT-01): the person's Compact, the compaction a send runs
 * first (its submission's compaction step), or one another window ran, which this window learns of by thread/compacted. One compaction
 * is one record, which changes in place as its events come.
 */
export interface CompactionRecord {
  /** The window's own name for it, the same from its first event to its last. */
  readonly key: string;
  readonly threadId: string;
  /** The server's id for it, once an event or an answer names it. */
  readonly id: string | null;
  /** Running; done; failed, with the server's reason; or stopped, when a Stop or an error ended the send it ran for. */
  readonly state: "running" | "done" | "failed" | "stopped";
  readonly reason: string | null;
  /**
   * Where it happened: after this turn, the thread's last when it ran. Null when the window knows no turn of the thread to put it after:
   * it started before the window read the thread's turns, until a read gives them (withCompactionReadBack), or before the first.
   */
  readonly afterTurnId: string | null;
  /** The send whose compaction step it is, or null. */
  readonly submissionId: string | null;
  /** When it started, in the server's ms; null for one the window did not see start. */
  readonly startedAtMs: number | null;
  /** How full the context was before it and after it, as far as the server has said. */
  readonly context: ContextRoom | null;
}

/**
 * A thread's earlier turns (CONV-HISTORY-01, WIRE-HISTORY-01): the cursor of the next older page, null once the thread's start is loaded;
 * the state of the last read of a page, idle when none is on its way; and why the last page failed, in the server's words.
 */
export interface HistoryRecord {
  readonly cursor: string | null;
  readonly state: "idle" | "loading" | "failed";
  readonly reason: string | null;
}

/** A request of the server's that waits on the person (WIRE-REQUEST-01): an approval, a question or a form. */
export interface PendingRequest {
  readonly id: string | number;
  readonly method: string;
  readonly threadId: string | null;
  readonly params: unknown;
}

export type { ThreadFeedRecord };
