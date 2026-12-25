import { createStore, useStore } from "zustand";
import type { StringId, StringValues } from "../strings/strings";

// Settings as this window shows them, and how a change of one is saved (SETTINGS-SAVE-01): the app's own, and those of a place, a project or
// a system, that has values of its own (places.ts). A change shows at once, before the server has it. Each setting has one request on its way
// at most: what is changed meanwhile goes after its answer, the last change only. A save that fails puts the saved value back and is said
// once, in its row, or in a notice when that row is out of sight.

export type Settings = Readonly<Record<string, unknown>>;
/** A change as it is posted: whole values by their key, and under nextUi the new UI's own, of which null takes one away. Of a place's own values undefined takes one away. */
export type Patch = Readonly<Record<string, unknown>>;
export type Fetch = (url: string, init?: { readonly method?: string; readonly headers?: Record<string, string>; readonly body?: string }) => Promise<Pick<Response, "ok" | "status" | "json">>;

/** What a change posts. Settings that share one value, such as a list of what is off, each work their part of it out from the settings as they are when it is sent. */
export type Making = Patch | ((settings: Settings) => Patch);
/** A setting's name, for a notice, and what it holds. */
interface Named {
  readonly name: StringId;
  readonly named?: StringValues | undefined;
  /** What a failure is said as, where that is more than that the setting could not be saved. */
  readonly fails?: { readonly id: StringId; readonly values?: StringValues } | undefined;
}
/** A change of one setting, by its id. */
export interface Change extends Named {
  readonly id: string;
  readonly patch: Making;
  /** Whether it goes in a request of its own, as what a route of its own takes has to. */
  readonly alone?: boolean | undefined;
}
/** How settings are read, and a change of them is sent: it gives the settings as they are then held, or nothing where the answer does not say. */
export interface Transport {
  read?(): Promise<unknown>;
  write(patch: Patch): Promise<unknown>;
}

export interface Failure extends Named {
  readonly patch: Making;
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

/** The settings the server keeps several values of under one key. A change names its own value alone, and leaves the others as they are. */
const SEVERAL: readonly string[] = ["storageCleanup", "backgroundChecks", "desktop"];
/** What a change makes of those keys, over what they hold. */
const joined = (settings: Settings, patch: Patch): Patch =>
  Object.fromEntries(Object.entries(patch).map(([key, value]) => [key, SEVERAL.includes(key) && isRecord(settings[key]) && isRecord(value) ? { ...settings[key], ...value } : value]));

/** The settings with a change in them, as the server merges it. */
export function withPatch(settings: Settings, patch: Patch): Settings {
  const { nextUi, ...rest } = joined(settings, patch);
  if (!isRecord(nextUi)) return { ...settings, ...rest };
  return { ...settings, ...rest, nextUi: Object.fromEntries(Object.entries({ ...nextUiOf(settings), ...nextUi }).filter(([, value]) => value !== null)) };
}

/** Several changes as one. */
export const together = (patches: readonly Patch[]): Patch =>
  patches.reduce((all, patch) => ({ ...all, ...joined(all, patch), ...(isRecord(all["nextUi"]) && isRecord(patch["nextUi"]) ? { nextUi: { ...all["nextUi"], ...patch["nextUi"] } } : {}) }), {});

const patchOn = (patch: Making, settings: Settings): Patch => (typeof patch === "function" ? patch(settings) : patch);
/** One change after another as one. */
const thenAlso = (first: Making, next: Making): Making => {
  if (typeof first !== "function" && typeof next !== "function") return together([first, next]);
  return settings => {
    const patch = patchOn(first, settings);
    return together([patch, patchOn(next, withPatch(settings, patch))]);
  };
};

/** The failed saves that no row on screen says, for the notices: the app's settings' and every place's, whose key stands before the setting's. */
export interface Unsaid {
  readonly id: string;
  readonly place: string | null;
  /** Which provider's key it is about, among the keys of the others. */
  readonly provider?: string | null;
  readonly failure: Failure;
}
export const unsaid = createStore<Readonly<Record<string, Unsaid>>>(() => ({}));
function tellUnsaid(place: string | null, { failed, inView }: SettingsValues): void {
  const before = unsaid.getState(), own = `${place ?? ""}/`;
  const others = Object.entries(before).filter(([key]) => !key.startsWith(own));
  const mine = Object.entries(failed).filter(([id]) => !inView[id]).map(([id, failure]) => [own + id, { id, place, failure }] as const);
  if (mine.length > 0 || others.length < Object.keys(before).length) unsaid.setState(Object.fromEntries([...others, ...mine]), true);
}

const STALE_MS = 60_000;
/** How long a change that moves under the hand rests before it is saved. */
const REST_MS = 300;

export type SettingsSource = ReturnType<typeof createValues>;
/** place: the key of the place whose own values these are, or null for the app's. */
export function createValues(transport: Transport, now: () => number = Date.now, place: string | null = null) {
  const store = createStore<SettingsValues>(() => ({ shown: null, saving: {}, failed: {}, inView: {} }));
  store.subscribe((state, before) => { if (state.failed !== before.failed || state.inView !== before.inView) tellUnsaid(place, state); });
  let saved: Settings | null = null;
  // What is kept elsewhere than with the settings, such as the desktop app's own, by the key it shows under here.
  let elsewhere: Settings = {};
  let changes: readonly Change[] = [];
  // The settings with a request on its way, each with what goes after its answer.
  const flights = new Map<string, Change | null>();
  // Counts the answers that hold every setting. A request that began before one of them landed brings nothing newer.
  let answers = 0;
  let readAt = 0;

  // The changes that still move under the hand (move), each with what lets it rest.
  const moving = new Map<string, { readonly change: Change; readonly timer: ReturnType<typeof setTimeout> }>();

  const draw = (more: Partial<SettingsValues> = {}): void =>
    store.setState({ ...more, shown: saved && [...changes, ...[...moving.values()].map(({ change }) => change)].reduce((settings, change) => withPatch(settings, patchOn(change.patch, settings)), { ...saved, ...elsewhere }) });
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
    const own = Object.fromEntries(Object.entries(patch).filter(([key]) => key !== "nextUi").map(([key, sent]) => {
      const value = held[key];
      return [key, SEVERAL.includes(key) && isRecord(value) && isRecord(sent) ? Object.fromEntries(Object.keys(sent).map(name => [name, value[name] ?? null])) : value];
    }));
    const named = isRecord(patch["nextUi"]) ? Object.fromEntries(Object.keys(patch["nextUi"]).map(key => [key, nextUiOf(held)[key] ?? null])) : null;
    saved = withPatch(saved ?? {}, { ...own, ...(named ? { nextUi: named } : {}) });
  };

  // One request for what was changed together. What was changed of one of them meanwhile goes after the answer, with what that did not take.
  const run = async (sent: readonly Change[]): Promise<void> => {
    const began = answers, held = saved ?? {};
    const patch = sent.reduce<Patch>((all, change) => together([all, patchOn(change.patch, withPatch(held, all))]), {});
    let reason: string | null = null;
    try {
      accept(began, await transport.write(patch), patch);
    } catch (error) {
      reason = error instanceof Error ? error.message : String(error);
    }
    const again: Change[] = [], ended = new Map<string, Change>();
    for (const change of sent) {
      const next = flights.get(change.id);
      if (next) {
        flights.set(change.id, null);
        again.push(reason === null ? next : { ...next, patch: thenAlso(change.patch, next.patch) });
      } else {
        flights.delete(change.id);
        ended.set(change.id, change);
      }
    }
    changes = changes.filter(({ id }) => !ended.has(id));
    const { saving, failed } = store.getState();
    // One that goes again has been on its way since its first change.
    draw({
      saving: Object.fromEntries(Object.entries(saving).filter(([id]) => !ended.has(id))),
      ...(reason === null ? {} : { failed: { ...failed, ...Object.fromEntries([...ended].map(([id, change]) => [id, { patch: change.patch, name: change.name, named: change.named, fails: change.fails, reason }])) } }),
    });
    for (const change of again) send([change]);
  };
  // Changes that share a value go one after the other, each worked out from what the one before left. The others go at once.
  let sharing: Promise<void> = Promise.resolve();
  const send = (sent: readonly Change[]): void => {
    if (sent.some(({ patch }) => typeof patch === "function")) sharing = sharing.then(() => run(sent));
    else void run(sent);
  };

  /** Saves several settings with one request. One of them with a request on its way goes after that. */
  const saveAll = (all: readonly Change[]): void => {
    const ids = new Set(all.map(({ id }) => id));
    for (const id of ids) {
      clearTimeout(moving.get(id)?.timer);
      moving.delete(id);
    }
    const drawn = (change: Change): Change => {
      const before = changes.find(({ id }) => id === change.id);
      return before ? { ...change, patch: thenAlso(before.patch, change.patch) } : change;
    };
    changes = [...changes.filter(({ id }) => !ids.has(id)), ...all.map(drawn)];
    const { saving, failed } = store.getState();
    draw({ failed: Object.fromEntries(Object.entries(failed).filter(([id]) => !ids.has(id))), saving: { ...saving, ...Object.fromEntries(all.map(({ id }) => [id, saving[id] ?? now()])) } });
    const free = all.filter(change => {
      const next = flights.get(change.id);
      flights.set(change.id, next === undefined ? null : next === null ? change : { ...change, patch: thenAlso(next.patch, change.patch) });
      return next === undefined;
    });
    const others = free.filter(change => !change.alone);
    for (const change of free) if (change.alone) send([change]);
    if (others.length > 0) send(others);
  };

  const land = (id: string): void => {
    const move = moving.get(id);
    if (move) saveAll([move.change]);
  };

  return {
    store,
    reading,
    /** Takes what is kept elsewhere under a key, as it was read there. A change of it goes there too (savers). */
    keep(key: string, value: unknown): void {
      elsewhere = { ...elsewhere, [key]: value };
      draw();
    },
    /** Takes what the answer of a route of its own says some of the settings are now. */
    learn(some: Patch): void {
      if (saved === null) return;
      answers += 1;
      saved = withPatch(saved, some);
      draw();
    },
    /** Shows a change that may go on, as a slider's under the hand, and saves it once it has rested, also when Settings closed meanwhile. */
    move(id: string, patch: Making, name: StringId, named?: StringValues): void {
      clearTimeout(moving.get(id)?.timer);
      moving.set(id, { change: { id, patch, name, named }, timer: setTimeout(() => land(id), REST_MS) });
      draw();
    },
    /** Saves such a change now: it was let go. */
    land,
    /** Saves a change of the setting id. */
    save: (id: string, patch: Making, name: StringId, named?: StringValues): void => saveAll([{ id, patch, name, named }]),
    saveAll,
    /** Sends once more what a failed save would have saved. */
    retry(id: string): void {
      const failure = store.getState().failed[id];
      if (failure) saveAll([{ id, patch: failure.patch, name: failure.name, named: failure.named, fails: failure.fails }]);
    },
    /** Tells that the setting's row is on screen, until the function it gives is called. */
    show(id: string): () => void {
      store.setState(state => ({ inView: { ...state.inView, [id]: true } }));
      return () => store.setState(state => ({ inView: without(state.inView, id) }));
    },
    /** Reads the settings again when they were read over a minute ago: another window may have changed them. */
    async refresh(): Promise<void> {
      if (saved === null || !transport.read || now() - readAt <= STALE_MS) return;
      readAt = now();
      const landed = reading();
      landed(await transport.read().catch(() => null));
    },
  };
}

/** Asks one of the settings' routes. It throws what the server says is wrong. */
/** A question the server refused, with what else it said beside the reason, such as a code. */
export interface Refusal extends Error {
  readonly answer: Readonly<Record<string, unknown>>;
}
export async function askSettings(fetchSettings: Fetch, url: string, body?: unknown): Promise<unknown> {
  const response = await fetchSettings(url, body === undefined ? { headers: { accept: "application/json" } } : { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify(body) });
  const answer: unknown = await response.json().catch(() => null);
  if (!response.ok) throw Object.assign(new Error(isRecord(answer) && typeof answer["error"] === "string" ? answer["error"] : String(response.status)), { answer: isRecord(answer) ? answer : {} }) satisfies Refusal;
  return answer;
}
/** The settings whose change goes through a route of its own, by their key. A section that has one names it as its code loads. */
export const savers: Record<string, (value: unknown) => Promise<void>> = {};
export const createSettingsValues = (fetchSettings: Fetch, now?: () => number, onSaved?: (patch: Patch) => void): SettingsSource =>
  createValues({
    read: () => askSettings(fetchSettings, "/api/settings"),
    write: async patch => {
      const [own, value] = Object.entries(patch).find(([key]) => Object.hasOwn(savers, key)) ?? [];
      if (own !== undefined) {
        await savers[own]!(value);
        return undefined;
      }
      const answer = await askSettings(fetchSettings, "/api/settings", patch);
      onSaved?.(patch);
      return answer;
    },
  }, now);

/** Who hears of a change of the app's settings once it is saved. */
export const savedListeners = new Set<(patch: Patch) => void>();
/** The app's settings. */
export const settingsValues = createSettingsValues((url, init) => fetch(url, init), undefined, patch => { for (const listener of savedListeners) listener(patch); });

/** What the settings read as before they are read: always the same record, so a component that takes it whole is not drawn again for it. */
const NONE: Settings = {};
/** A value worked out from the settings as they show, or from none while they are not read. */
export const useSettings = <Value,>(select: (settings: Settings) => Value): Value => useStore(settingsValues.store, state => select(state.shown ?? NONE));
