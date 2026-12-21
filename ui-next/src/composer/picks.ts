import { nextKey, readJson, writeNextJson, type StorageLike } from "../storage/next-storage";
import { isAccessLevel, type AccessLevel } from "./choices";

// The person's picks in each composer (COMPOSER-PICKS-01): the model and the access level picked for a thread's next message, or for a
// new draft's, each kept for the page's life under its draft's key, so each thread keeps its own as the person switches between them. A
// pick is the person's own: no answer that comes after it (the model list, the settings, the thread's own) takes it back, and it changes
// only what that thread's next message is sent with. A thread with no pick shows its own model and access level, those its last turn ran
// with, which after a reload are those of the message last sent.
//
// The last model the person picked or sent with, for each harness, is kept in the browser under the new UI's own key,
// trebell-next:composer, and a new draft starts from it after a reload, where the list offers it (the classic keeps its own,
// trebell-last-model:<harness>, which the new UI never writes, WIRE-COEXIST-01).

/** What the person picked in one composer; null for what they did not pick. */
export interface DraftPicks {
  readonly model: string | null;
  readonly access: AccessLevel | null;
}

/** No pick: one object, so a composer with none draws from the same one. */
export const NO_PICKS: DraftPicks = Object.freeze({ model: null, access: null });

const KEY = nextKey("composer");
const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => value !== null && typeof value === "object" && !Array.isArray(value);

/** The last model of each harness, as the browser keeps it; nothing when it keeps none or it cannot be read. */
function storedLast(storage: StorageLike | null): Readonly<Record<string, string>> {
  const stored = readJson(storage, KEY);
  const last = isRecord(stored) && isRecord(stored["lastModel"]) ? stored["lastModel"] : {};
  return Object.fromEntries(Object.entries(last).filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1] !== ""));
}

// Track the two picks separately. Picking a value again after Send is still a choice for the next message.
interface PicksAt {
  readonly value: DraftPicks;
  readonly modelAt: number;
  readonly accessAt: number;
}
const NONE: PicksAt = { value: NO_PICKS, modelAt: 0, accessAt: 0 };

export class PickStore {
  readonly #storage: StorageLike | null;
  readonly #picks = new Map<string, PicksAt>();
  #revision = 0;
  readonly #listeners = new Map<string, Set<() => void>>();
  readonly #lastListeners = new Set<() => void>();
  #last: Readonly<Record<string, string>>;

  /** storage: the browser's local storage, or null where there is none. */
  constructor(storage: StorageLike | null) {
    this.#storage = storage;
    this.#last = storedLast(storage);
  }

  /** The picks under a draft's key, or NO_PICKS. */
  get(key: string): DraftPicks {
    return this.#picks.get(key)?.value ?? NO_PICKS;
  }

  get revision(): number {
    return this.#revision;
  }

  /** Parking keeps every pick. At thread creation only picks made after Send compete with the thread's own newer picks. */
  move(from: string, to: string, after = 0): void {
    const source = this.#picks.get(from);
    if (!source) return;
    const held = this.#picks.get(to) ?? NONE;
    const model = source.modelAt > Math.max(after, held.modelAt) ? source : held;
    const access = source.accessAt > Math.max(after, held.accessAt) ? source : held;
    this.clear(from);
    if (model !== held || access !== held) {
      this.#set(to, { model: model.value.model, access: access.value.access }, model.modelAt, access.accessAt);
    }
  }

  /** Wakes listener whenever the picks under key change, and no others'; returns the way to stop. */
  subscribe(key: string, listener: () => void): () => void {
    let listeners = this.#listeners.get(key);
    if (!listeners) {
      listeners = new Set();
      this.#listeners.set(key, listeners);
    }
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0 && this.#listeners.get(key) === listeners) this.#listeners.delete(key);
    };
  }

  /** A new target must not carry a previous project's access override into a different folder. The last model is kept per harness. */
  clear(key: string): void {
    if (this.#picks.delete(key)) for (const listener of [...(this.#listeners.get(key) ?? [])]) listener();
  }

  /** The person picked a model in the composer under key: it is that composer's, and the harness's last model. */
  pickModel(key: string, harness: string, model: string): void {
    const held = this.#picks.get(key) ?? NONE;
    this.#set(key, { ...held.value, model }, ++this.#revision, held.accessAt);
    this.used(harness, model);
  }

  /** The person picked an access level in the composer under key. */
  pickAccess(key: string, access: AccessLevel): void {
    if (!isAccessLevel(access)) return;
    const held = this.#picks.get(key) ?? NONE;
    this.#set(key, { ...held.value, access }, held.modelAt, ++this.#revision);
  }

  /** The last model the person picked or sent with for a harness, as this page or the browser last kept it. */
  lastModel(harness: string): string | null {
    return this.#last[harness] ?? null;
  }

  /** Wakes listener whenever a harness's last model changes; returns the way to stop. */
  subscribeLast(listener: () => void): () => void {
    this.#lastListeners.add(listener);
    return () => {
      this.#lastListeners.delete(listener);
    };
  }

  /** A model the person picked or sent with: the harness's last model, kept in the browser with what another window kept for the others. */
  used(harness: string, model: string): void {
    if (model === "") return;
    const changed = this.#last[harness] !== model;
    const stored = readJson(this.#storage, KEY);
    const kept = storedLast(this.#storage);
    this.#last = { ...this.#last, ...kept, [harness]: model };
    if (kept[harness] !== model) writeNextJson(this.#storage, "composer", { ...(isRecord(stored) ? stored : {}), lastModel: { ...kept, [harness]: model } });
    if (changed) for (const listener of [...this.#lastListeners]) listener();
  }

  #set(key: string, next: DraftPicks, modelAt: number, accessAt: number): void {
    const held = this.get(key);
    const same = next.model === held.model && next.access === held.access;
    this.#picks.set(key, { value: same ? held : next, modelAt, accessAt });
    if (same) return;
    for (const listener of [...(this.#listeners.get(key) ?? [])]) listener();
  }
}
