import type {
  SubmitDraft,
  ThreadFeedRecord,
  TimelineItem,
  TimelineThread,
  TokenUsage,
  TurnError,
  TurnPhaseValue,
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
  readonly permissionProfile: string | null;
  /** What the turn is doing (WIRE-PHASE-01): the last phase the server named, until the turn ends. */
  readonly phase: TurnPhaseValue | null;
  /**
   * Whether the window holds every item of the turn: its end came with the items the server stored, in its turn/completed or in a page
   * of whole turns. A turn that runs, or whose end came without them all, may lack items (CONV-ERROR-01).
   */
  readonly itemsWhole: boolean;
}

/** An item of a turn: its kind (type), its id, unique within its turn, the fields of its kind (WIRE-SHAPE-02), and where it is. */
export type ItemRecord = TimelineItem & { readonly threadId: string; readonly turnId: string };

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
}

/** A request of the server's that waits on the person (WIRE-REQUEST-01): an approval, a question or a form. */
export interface PendingRequest {
  readonly id: string | number;
  readonly method: string;
  readonly threadId: string | null;
  readonly params: unknown;
}

export type { ThreadFeedRecord };
