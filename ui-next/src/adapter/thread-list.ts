import type { ThreadFeedRecord } from "../protocol/wire";

// The thread list until the server gives the feed (S1-11): the window lists the stored threads with thread/list, page by page, and keeps
// them up from the status events every window gets (thread/started, thread/status/changed, the name and preview, the turns' starts and
// ends, archive and delete), as the classic's sidebar does (ui/src/thread-sidebar-groups.js, ui/src/thread-list-state.js). Each listed
// thread becomes a record in the feed's own shape (WIRE-FEED-03), so the sidebar draws the same records whichever way they came, and
// stops reading these once the hello switches the feed on. What only the feed carries stays empty here: the requests waiting on the
// person (the server gives a window none it does not answer), the unseen marks, the snooze's wake time and the pull requests.

/** What the window keeps of a listed thread: the stored thread's fields that its record is made from, and its activity in ms. */
export interface ListedThread {
  readonly id: string;
  readonly harness: string;
  readonly runtimeInstanceId: string | null;
  readonly name: string | null;
  readonly preview: string | null;
  readonly cwd: string | null;
  readonly environmentId: string | null;
  readonly projectless: boolean;
  /** The stored thread's section, by its name ("Pinned", "Snoozed", "Settled" or another's), or null for none. */
  readonly sectionName: string | null;
  readonly archived: boolean;
  readonly parentThreadId: string | null;
  readonly run: ThreadFeedRecord["run"];
  readonly lastError: ThreadFeedRecord["lastError"];
  readonly activityAtMs: number;
}

const asRecord = (value: unknown): Record<string, unknown> | null => (value !== null && typeof value === "object" ? (value as Record<string, unknown>) : null);
const text = (value: unknown): string | null => (typeof value === "string" && value.trim() !== "" ? value : null);
const seconds = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);

/** A General chat can have a working folder without belonging to a project. */
export const isProjectless = (providerMeta: unknown): boolean => asRecord(providerMeta)?.["projectless"] === true;

/** The stored thread's last-update time in ms: thread/list gives seconds, as the store keeps them. */
function updatedAtMs(thread: Record<string, unknown>): number {
  const at = seconds(thread["updatedAt"]) ?? seconds(thread["createdAt"]) ?? 0;
  return at > 10_000_000_000 ? at : at * 1000;
}

/** The run a stored thread's status says: an active thread works, any other is idle. */
export const runOfStatus = (status: unknown): ThreadFeedRecord["run"] => (asRecord(status)?.["type"] === "active" ? "working" : "idle");

/**
 * A thread as thread/list or thread/started gives it, kept as a listed thread; null for one that is no listed thread (no id, or a
 * one-shot Git text thread, which is never listed: ui/src/thread-list-state.js).
 */
export function listedThreadOf(value: unknown): ListedThread | null {
  const thread = asRecord(value);
  const id = text(thread?.["id"]);
  if (!thread || id === null || thread["ephemeral"] === true) return null;
  const meta = asRecord(thread["providerMeta"]);
  if (thread["threadSource"] === "trebell-git-text" || meta?.["threadSource"] === "trebell-git-text") return null;
  const section = asRecord(thread["section"]);
  return {
    id,
    // An older list can omit the owner. Leave it for a safe thread/read rather than assuming Native.
    harness: text(thread["runtime"]) ?? "",
    runtimeInstanceId: text(thread["runtimeInstanceId"]) ?? text(meta?.["runtimeInstanceId"]),
    name: text(thread["name"]),
    preview: text(thread["preview"]),
    cwd: text(thread["cwd"]),
    environmentId: text(meta?.["environmentId"]),
    projectless: isProjectless(meta),
    sectionName: text(section?.["name"]) ?? text(section?.["id"]),
    archived: thread["archived"] === true,
    parentThreadId: text(meta?.["parentThreadId"]),
    run: runOfStatus(thread["status"]),
    lastError: null,
    activityAtMs: updatedAtMs(thread),
  };
}

const FIXED_SECTIONS: Readonly<Record<string, ThreadFeedRecord["section"]["kind"]>> = { Pinned: "pinned", Snoozed: "snoozed", Settled: "settled" };

/** A listed thread's section by the classic's rule: none is General for a thread with no project and Active otherwise. */
export function listedSection(thread: Pick<ListedThread, "sectionName" | "projectless">): ThreadFeedRecord["section"] {
  if (thread.sectionName === null) return { kind: thread.projectless ? "general" : "active", name: null };
  const fixed = FIXED_SECTIONS[thread.sectionName];
  return fixed ? { kind: fixed, name: null } : { kind: "named", name: thread.sectionName };
}

/** A listed thread as a record of the feed's shape, at the list's position seq. */
export function listedRecord(thread: ListedThread, seq: number): ThreadFeedRecord {
  return {
    id: thread.id,
    harness: thread.harness,
    runtimeInstanceId: thread.runtimeInstanceId,
    title: thread.name ?? thread.preview,
    project: thread.projectless || thread.cwd === null ? null : { path: thread.cwd, environmentId: thread.environmentId },
    section: listedSection(thread),
    snoozedUntil: null,
    archived: thread.archived,
    parentThreadId: thread.parentThreadId,
    run: thread.run,
    pending: null,
    lastError: thread.lastError,
    unseen: null,
    attention: null,
    activityAtMs: thread.activityAtMs,
    pullRequests: [],
    seq,
  };
}

/** When a turn started, in ms, as its turn/started gives it; null when it names no time. */
export function turnStartMs(turn: unknown): number | null {
  const held = asRecord(turn);
  const ms = seconds(held?.["startedAtMs"]);
  if (ms !== null) return ms;
  const at = seconds(held?.["startedAt"]);
  return at === null ? null : at * 1000;
}

/** When a turn ended, in ms, as its turn/completed gives it; null when it names no time. */
export function turnEndMs(turn: unknown): number | null {
  const held = asRecord(turn);
  const start = seconds(held?.["startedAtMs"]);
  const duration = seconds(held?.["durationMs"]);
  if (start !== null && duration !== null) return start + duration;
  const at = seconds(held?.["completedAt"]);
  return at === null ? null : at * 1000;
}

/**
 * A listed thread after one of the status events, or the thread as it was when the event changes nothing of it. at: the time the event
 * came, in the server's clock, for an event that names none (a rename), which moves the thread's activity as the store's own rename does.
 */
export function listedAfter(thread: ListedThread, method: string, params: Record<string, unknown>, at: number): ListedThread {
  switch (method) {
    case "thread/status/changed": {
      const run = runOfStatus(params["status"]);
      return run === thread.run ? thread : { ...thread, run };
    }
    case "thread/name/updated":
      return { ...thread, name: text(params["name"]), activityAtMs: Math.max(thread.activityAtMs, at) };
    case "thread/preview/updated":
      return { ...thread, preview: text(params["preview"]) };
    case "turn/started":
      // A new turn is not the last one's error: the thread works, and reads as failed again only if this turn fails.
      return { ...thread, run: "working", lastError: null, activityAtMs: Math.max(thread.activityAtMs, turnStartMs(params["turn"]) ?? at) };
    case "turn/completed": {
      const turn = asRecord(params["turn"]);
      const ended = turnEndMs(turn) ?? at;
      const message = text(asRecord(turn?.["error"])?.["message"]);
      const lastError = turn?.["status"] === "failed" ? { message: message ?? "", atMs: ended } : null;
      return { ...thread, run: "idle", lastError, activityAtMs: Math.max(thread.activityAtMs, ended) };
    }
    default:
      return thread;
  }
}

/** The events that change a listed thread in place. */
export const LISTED_THREAD_EVENTS: ReadonlySet<string> = new Set(["thread/status/changed", "thread/name/updated", "thread/preview/updated", "turn/started", "turn/completed"]);

/** The events the list follows: a thread's start, archive, return from the archive and delete, and those that change it in place. */
export const LIST_EVENTS: ReadonlySet<string> = new Set(["thread/started", "thread/archived", "thread/unarchived", "thread/deleted", ...LISTED_THREAD_EVENTS]);
