import type { TrebellState } from "../store/store";
import { isAccessLevel, type AccessLevel, type OwnLevels } from "./choices";
import type { TurnMode } from "./picks";

// A thread's own model and access level, which its composer shows while the person has picked none (COMPOSER-PICKS-01): those its newest
// turn ran with, else those its record keeps, which the thread started with; and the model provider its record keeps. Each is a plain
// value, so a composer that selects it draws again only when it changes, never for a streamed delta. A thread the window has not read
// yet has none of them, and its composer waits until it has (threadReadState): a default in their place would send the thread's next
// message at another model and access level than its own, and the server makes the level a turn starts at the thread's own.
//
// What the window holds of a thread is read only when it names the thread's level: its record, which a resume or a read of the record
// gives, or a turn whose start or stored copy names the level it ran at (turn/started, a page of turns). A turn the window knows only from
// a frame of its work, a phase or an item, names none: a window that connected while the turn ran, or missed its start in a drop, gets
// only those, and its copy of the turn has no model and no level.

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => value !== null && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);

/** The newest of the thread's turns that names a field, read from the newest turn back. */
function newestTurnWith<T>(state: Pick<TrebellState, "turns">, threadId: string, read: (turn: NonNullable<TrebellState["turns"]["byKey"][string]>) => T | null): T | null {
  const keys = state.turns.byThread[threadId] ?? [];
  for (let index = keys.length - 1; index >= 0; index -= 1) {
    const turn = state.turns.byKey[keys[index] ?? ""];
    const value = turn ? read(turn) : null;
    if (value !== null) return value;
  }
  return null;
}

const metaOf = (state: Pick<TrebellState, "threads">, threadId: string): Readonly<Record<string, unknown>> => {
  const meta = state.threads.byId[threadId]?.providerMeta;
  return isRecord(meta) ? meta : {};
};

/** The thread's own model: its newest turn's, else its record's; null when the window knows none. */
export function threadModel(state: Pick<TrebellState, "turns" | "threads">, threadId: string): string | null {
  return newestTurnWith(state, threadId, turn => text(turn.model)) ?? text(state.threads.byId[threadId]?.model);
}

/** The name the thread's newest turn gave its own model, when that turn named the model; null otherwise. */
export function threadModelLabel(state: Pick<TrebellState, "turns" | "threads">, threadId: string): string | null {
  const model = threadModel(state, threadId);
  return model === null ? null : newestTurnWith(state, threadId, turn => (text(turn.model) === model ? text(turn.modelLabel) : null));
}

/** The thread's own access level: its newest turn's, else its record's; null when the window knows none or it is no level it knows. */
export function threadAccess(state: Pick<TrebellState, "turns" | "threads">, threadId: string): AccessLevel | null {
  const profile = newestTurnWith(state, threadId, turn => text(turn.permissionProfile)) ?? text(metaOf(state, threadId)["permissionProfile"]);
  return isAccessLevel(profile) ? profile : null;
}

/** How the thread's last message was worked on, for a harness with a Plan mode; null while the thread names none. */
export function threadMode(state: Pick<TrebellState, "threads">, threadId: string): TurnMode | null {
  const settings = state.threads.byId[threadId]?.settings as { collaborationMode?: { mode?: unknown } | null } | null | undefined;
  const mode = settings?.collaborationMode?.mode;
  return mode === "plan" || mode === "default" ? mode : null;
}

/** What Codex goes on with in the thread, as its record says it; null without a record. */
export function threadLevels(record: { readonly model?: unknown; readonly settings?: unknown } | null): OwnLevels | null {
  if (record === null) return null;
  const settings = isRecord(record.settings) ? record.settings : {};
  return { model: text(record.model), effort: text(settings["effort"]), serviceTier: text(settings["serviceTier"]) };
}

/** The harness's agent the thread runs; null for the harness's default one, or while the thread is not read. */
export function threadAgent(state: Pick<TrebellState, "threads">, threadId: string): string | null {
  return text((state.threads.byId[threadId] as { agent?: unknown } | undefined)?.agent);
}

/** Whether the window has read what the thread's own model and access level are: its record, or a turn of it that names its level. */
export function threadSettingsRead(state: Pick<TrebellState, "turns" | "threads">, threadId: string): boolean {
  return state.threads.byId[threadId] !== undefined || newestTurnWith(state, threadId, turn => text(turn.permissionProfile)) !== null;
}

/** How far the window has read a thread's own model and access level: read, opening, or failed (threadReadState). */
export type ThreadReadState = "read" | "opening" | "failed";

/**
 * Whether a thread's composer can send (COMPOSER-SEND-01): read once the window knows the thread's own model and access level; failed
 * when it does not and the read the window asked for left the thread's copy out of date while the socket is ready, which no one reads
 * again on its own (follow-shown-thread.ts); else opening, while that read is on its way or not yet asked for. A thread the window never
 * opened is not failed whatever its copy: frames it got while the cache had room, and a drop, leave such a copy out of date too.
 */
export function threadReadState(state: Pick<TrebellState, "turns" | "threads" | "sync" | "cache" | "connection">, threadId: string): ThreadReadState {
  if (threadSettingsRead(state, threadId)) return "read";
  const failed = state.connection.status === "ready" && state.sync.byThread[threadId] === "outOfDate" && state.cache.opened.includes(threadId);
  return failed ? "failed" : "opening";
}

/** The model provider the thread's record keeps; null when it keeps none. */
export function threadProvider(state: Pick<TrebellState, "threads">, threadId: string): string | null {
  return text(metaOf(state, threadId)["modelProvider"]);
}
