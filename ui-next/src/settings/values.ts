import { createStore, useStore } from "zustand";
import type { StringId } from "../strings/strings";

// The app's settings as this window shows them, and how a change of one is saved (SETTINGS-SAVE-01). A change shows at once, before the
// server has it. Each setting has one request on its way at most: what is changed meanwhile goes after its answer, the last change only.
// A save that fails puts the saved value back and is said once, in its row, or in a notice when that row is out of sight.

export type Settings = Readonly<Record<string, unknown>>;
/** A change as it is posted: whole values by their key, and under nextUi the new UI's own, of which null takes one away. */
export type Patch = Readonly<Record<string, unknown>>;
export type Fetch = (url: string, init?: { readonly method?: string; readonly headers?: Record<string, string>; readonly body?: string }) => Promise<Pick<Response, "ok" | "status" | "json">>;

export interface Failure {
  readonly patch: Patch;
  /** The setting's name, for a notice. */
  readonly name: StringId;
  readonly reason: string;
}
export interface SettingsValues {
  /** What the server holds with the changes on their way over it, or null until it was read. */
  readonly shown: Settings | null;
  /** The settings with a change on its way, by the moment it was made. */
  readonly saving: Readonly<Record<string, number>>;
  readonly failed: Readonly<Record<string, Failure>>;
  /** The settings whose rows are on screen, which say themselves how their save went. */
  readonly inView: Readonly<Record<string, true>>;
}

const isRecord = (value: unknown): value is Settings => typeof value === "object" && value !== null && !Array.isArray(value);
const without = <Value,>(record: Readonly<Record<string, Value>>, key: string): Readonly<Record<string, Value>> => Object.fromEntries(Object.entries(record).filter(([name]) => name !== key));

/** The new UI's own values among the settings. */
export const nextUiOf = (settings: Settings | null): Settings => (isRecord(settings?.["nextUi"]) ? settings["nextUi"] : {});

/** The settings with a change in them, as the server merges it. */
export function withPatch(settings: Settings, patch: Patch): Settings {
  const { nextUi, ...rest } = patch;
  if (!isRecord(nextUi)) return { ...settings, ...rest };
  return { ...settings, ...rest, nextUi: Object.fromEntries(Object.entries({ ...nextUiOf(settings), ...nextUi }).filter(([, value]) => value !== null)) };
}

const STALE_MS = 60_000;

export function createSettingsValues(fetchSettings: Fetch, now: () => number = Date.now) {
  const store = createStore<SettingsValues>(() => ({ shown: null, saving: {}, failed: {}, inView: {} }));
  let saved: Settings | null = null;
  let changes: readonly { readonly id: string; readonly patch: Patch }[] = [];
  const flights = new Map<string, { next: { readonly patch: Patch; readonly name: StringId } | null }>();
  // Counts the answers that hold every setting. A request that began before one of them landed brings nothing newer.
  let answers = 0;
  let readAt = 0;

  const draw = (more: Partial<SettingsValues> = {}): void =>
    store.setState({ ...more, shown: saved && changes.reduce((settings, change) => withPatch(settings, change.patch), saved) });
  const take = (settings: Settings): void => {
    answers += 1;
    readAt = now();
    saved = settings;
  };

  /** Call as a read of the settings goes out. What it gives takes the answer, unless a newer one has landed meanwhile. */
  const reading = (): ((settings: unknown) => void) => {
    const began = answers;
    return settings => {
      if (began !== answers || !isRecord(settings)) return;
      take(settings);
      draw();
    };
  };

  // The server has the change, so what it holds now is known for these keys whichever answer came first.
  const accept = (began: number, answer: unknown, patch: Patch): void => {
    if (began === answers && isRecord(answer)) return take(answer);
    const held = isRecord(answer) ? answer : withPatch(saved ?? {}, patch);
    const own = Object.fromEntries(Object.keys(patch).filter(key => key !== "nextUi").map(key => [key, held[key]]));
    const named = isRecord(patch["nextUi"]) ? Object.fromEntries(Object.keys(patch["nextUi"]).map(key => [key, nextUiOf(held)[key] ?? null])) : null;
    saved = withPatch(saved ?? {}, { ...own, ...(named ? { nextUi: named } : {}) });
  };

  const run = async (id: string, first: { readonly patch: Patch; readonly name: StringId }): Promise<void> => {
    const flight = flights.get(id)!;
    for (let change: typeof first | null = first; change; ) {
      const { patch, name }: typeof first = change;
      const began = answers;
      let reason: string | null = null;
      try {
        const response = await fetchSettings("/api/settings", { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify(patch) });
        const answer: unknown = await response.json().catch(() => null);
        if (!response.ok) throw new Error(isRecord(answer) && typeof answer["error"] === "string" ? answer["error"] : String(response.status));
        accept(began, answer, patch);
      } catch (error) {
        reason = error instanceof Error ? error.message : String(error);
      }
      change = flight.next;
      flight.next = null;
      if (change) {
        draw({ saving: { ...store.getState().saving, [id]: now() } });
        continue;
      }
      flights.delete(id);
      changes = changes.filter(each => each.id !== id);
      const { saving, failed } = store.getState();
      draw({ saving: without(saving, id), ...(reason === null ? {} : { failed: { ...failed, [id]: { patch, name, reason } } }) });
    }
  };

  return {
    store,
    reading,
    /** Saves a change of the setting id. */
    save(id: string, patch: Patch, name: StringId): void {
      changes = [...changes.filter(each => each.id !== id), { id, patch }];
      const { saving, failed } = store.getState();
      draw({ failed: without(failed, id), saving: { ...saving, [id]: saving[id] ?? now() } });
      const flight = flights.get(id);
      if (flight) {
        flight.next = { patch, name };
        return;
      }
      flights.set(id, { next: null });
      void run(id, { patch, name });
    },
    /** Sends once more what a failed save would have saved. */
    retry(id: string): void {
      const failure = store.getState().failed[id];
      if (failure) this.save(id, failure.patch, failure.name);
    },
    /** Tells that the setting's row is on screen, until the function it gives is called. */
    show(id: string): () => void {
      store.setState(state => ({ inView: { ...state.inView, [id]: true } }));
      return () => store.setState(state => ({ inView: without(state.inView, id) }));
    },
    /** Reads the settings again when they were read over a minute ago: another window may have changed them. */
    async refresh(): Promise<void> {
      if (saved === null || now() - readAt <= STALE_MS) return;
      readAt = now();
      const landed = reading();
      const response = await fetchSettings("/api/settings", { headers: { accept: "application/json" } }).catch(() => null);
      if (response?.ok) landed(await response.json().catch(() => null));
    },
  };
}

/** The app's settings. */
export const settingsValues = createSettingsValues((url, init) => fetch(url, init));

/** What the settings read as before they are read: always the same record, so a component that takes it whole is not drawn again for it. */
const NONE: Settings = {};
/** A value worked out from the settings as they show, or from none while they are not read. */
export const useSettings = <Value,>(select: (settings: Settings) => Value): Value => useStore(settingsValues.store, state => select(state.shown ?? NONE));
