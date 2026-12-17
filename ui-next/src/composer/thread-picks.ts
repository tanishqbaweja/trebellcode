import type { TrebellState } from "../store/store";
import { isAccessLevel, type AccessLevel } from "./choices";

// A thread's own model and access level, which its composer shows while the person has picked none (COMPOSER-PICKS-01): those its newest
// turn ran with, else those its record keeps, which the thread started with; and the model provider its record keeps. Each is a plain
// value, so a composer that selects it draws again only when it changes, never for a streamed delta. A thread the window has not read
// yet has none of them, and its composer waits until it has (threadSettingsRead): a default in their place would send the thread's next
// message at another model and access level than its own.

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

/** Whether the window has read what the thread's own model and access level are: its record, or a turn of it. */
export function threadSettingsRead(state: Pick<TrebellState, "turns" | "threads">, threadId: string): boolean {
  return state.threads.byId[threadId] !== undefined || (state.turns.byThread[threadId]?.length ?? 0) > 0;
}

/** The model provider the thread's record keeps; null when it keeps none. */
export function threadProvider(state: Pick<TrebellState, "threads">, threadId: string): string | null {
  return text(metaOf(state, threadId)["modelProvider"]);
}
