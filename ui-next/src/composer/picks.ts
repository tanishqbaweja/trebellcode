import { nextKey, readJson, writeNextJson, type StorageLike } from "../storage/next-storage";
import { isAccessLevel, type AccessLevel } from "./choices";
import type { ComposerRuntime } from "./saved-picks";

// The person's picks in each composer (COMPOSER-PICKS-01): the model, the access level and, for a harness that has them, the working mode
// and the agent, picked for a thread's next message, or for a new draft's with the harness its thread runs in. Each is kept for the
// page's life under its draft's key, so each thread keeps its own as the person switches between them. A pick is the person's own: no
// answer that comes after it (the model list, the settings, the thread's own) takes it back, and it changes only what that thread's next
// message is sent with. A thread with no pick shows its own model and access level, those its last turn ran
// with, which after a reload are those of the message last sent.
//
// The last model the person picked or sent with, for each harness, and the harness last picked for a new thread are kept in the browser
// under the new UI's own key, trebell-next:composer, and a new draft starts from them after a reload, where the list offers them (the classic keeps its own,
// trebell-last-model:<harness>, which the new UI never writes, WIRE-COEXIST-01). Trebell Native's are kept for each provider it calls, with
// the provider used last, where a new draft of Trebell Native goes until another one is picked in Settings (PROVIDER-START-01).

/** What the person picked in one composer; null for what they did not pick. */
export interface DraftPicks {
  readonly model: string | null;
  /** Trebell Native's provider, whose model that is. Left out while none was picked. */
  readonly provider?: string;
  readonly access: AccessLevel | null;
  /** How the harness works on the message, where it has the two (Claude Code, Cursor); left out while not picked. */
  readonly mode?: TurnMode;
  /** The harness's own agent, where it lists some; "" is its default one. Left out while not picked. */
  readonly agent?: string;
  /** For a new draft, where its thread runs. Left out while not picked. */
  readonly startIn?: StartIn;
}
export type TurnMode = "default" | "plan";
/** The harness a new thread runs in, and the profile of it; null for the harness's own. */
export interface StartIn {
  readonly harness: ComposerRuntime;
  readonly profile: string | null;
}

/** The provider of Trebell Native a model is used with, and the one that is picked in Settings then. */
export interface NativeUse {
  readonly provider: string;
  readonly picked: string;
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

// Track each pick separately. Picking a value again after Send is still a choice for the next message.
const FIELDS = ["model", "provider", "access", "mode", "agent", "startIn"] as const;
type Field = (typeof FIELDS)[number];
interface PicksAt {
  readonly value: DraftPicks;
  readonly at: Readonly<Partial<Record<Field, number>>>;
}
const NONE: PicksAt = { value: NO_PICKS, at: Object.freeze({}) };

function storedStart(storage: StorageLike | null): StartIn | null {
  const kept = readJson(storage, KEY);
  const start = isRecord(kept) ? kept["lastStart"] : null;
  if (!isRecord(start) || typeof start["harness"] !== "string") return null;
  return { harness: start["harness"] as ComposerRuntime, profile: typeof start["profile"] === "string" && start["profile"] ? start["profile"] : null };
}

function storedNative(storage: StorageLike | null): NativeUse | null {
  const kept = readJson(storage, KEY);
  const use = isRecord(kept) ? kept["lastNative"] : null;
  return isRecord(use) && typeof use["provider"] === "string" && typeof use["picked"] === "string" ? { provider: use["provider"], picked: use["picked"] } : null;
}

export class PickStore {
  readonly #storage: StorageLike | null;
  readonly #picks = new Map<string, PicksAt>();
  #revision = 0;
  readonly #listeners = new Map<string, Set<() => void>>();
  readonly #lastListeners = new Set<() => void>();
  #last: Readonly<Record<string, string>>;
  #lastStart: StartIn | null;
  #lastNative: NativeUse | null;

  /** storage: the browser's local storage, or null where there is none. */
  constructor(storage: StorageLike | null) {
    this.#storage = storage;
    this.#last = storedLast(storage);
    this.#lastStart = storedStart(storage);
    this.#lastNative = storedNative(storage);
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
    const newer = FIELDS.filter(field => (source.at[field] ?? 0) > Math.max(after, held.at[field] ?? 0));
    this.clear(from);
    if (newer.length > 0) {
      const taken = Object.fromEntries(newer.map(field => [field, source.value[field]]));
      this.#set(to, { ...held.value, ...taken }, { ...held.at, ...Object.fromEntries(newer.map(field => [field, source.at[field]])) });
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

  /** The person picked a model in the composer under key: it is that composer's, and the harness's last model. native: Trebell Native's provider it is of. */
  pickModel(key: string, harness: string, model: string, native: NativeUse | null = null): void {
    this.#pick(key, native ? { model, provider: native.provider } : { model });
    this.used(harness, model, native);
  }

  /** The person picked an access level in the composer under key. */
  pickAccess(key: string, access: AccessLevel): void {
    if (isAccessLevel(access)) this.#pick(key, { access });
  }

  /** The person picked where a new draft's thread runs. The model, the working mode and the agent picked before it were the other harness's. */
  pickStart(key: string, startIn: StartIn): void {
    const held = this.#picks.get(key) ?? NONE;
    const at = ++this.#revision;
    this.#set(key, { model: null, access: held.value.access, startIn }, { ...held.at, model: at, provider: at, mode: at, agent: at, startIn: at });
    this.#lastStart = startIn;
    const stored = readJson(this.#storage, KEY);
    writeNextJson(this.#storage, "composer", { ...(isRecord(stored) ? stored : {}), lastStart: startIn });
  }

  /** The harness last picked for a new thread, as this page or the browser last kept it. The caller checks that it is still offered. */
  get lastStart(): StartIn | null {
    return this.#lastStart;
  }

  /** The person picked Plan or Agent, or one of the harness's agents, in the composer under key. */
  pickMode(key: string, mode: TurnMode): void {
    this.#pick(key, { mode });
  }
  pickAgent(key: string, agent: string): void {
    this.#pick(key, { agent });
  }

  #pick(key: string, pick: Partial<DraftPicks>): void {
    const held = this.#picks.get(key) ?? NONE;
    const at = ++this.#revision;
    this.#set(key, { ...held.value, ...pick }, { ...held.at, ...Object.fromEntries(Object.keys(pick).map(field => [field, at])) });
  }

  /** The last model the person picked or sent with for a harness, as this page or the browser last kept it; for Trebell Native with the provider given. */
  lastModel(harness: string, native: NativeUse | null = null): string | null {
    if (!native) return this.#last[harness] ?? null;
    // One kept before the providers had models of their own is that of the provider picked in Settings.
    return this.#last[`${harness}:${native.provider}`] ?? (native.provider === native.picked ? (this.#last[harness] ?? null) : null);
  }
  /** Whose models a new draft of Trebell Native has: those of the provider used last, or of the one picked in Settings since. */
  nativeStart(picked: string | null): string | null {
    return this.#lastNative !== null && this.#lastNative.picked === picked ? this.#lastNative.provider : picked;
  }

  /** Wakes listener whenever a harness's last model changes; returns the way to stop. */
  subscribeLast(listener: () => void): () => void {
    this.#lastListeners.add(listener);
    return () => {
      this.#lastListeners.delete(listener);
    };
  }

  /** A model the person picked or sent with: the harness's last model, kept in the browser with what another window kept for the others. */
  used(harness: string, model: string, native: NativeUse | null = null): void {
    if (model === "") return;
    const name = native ? `${harness}:${native.provider}` : harness, was = this.#lastNative;
    const sameUse = native === null || (was?.provider === native.provider && was.picked === native.picked);
    const changed = this.#last[name] !== model || !sameUse;
    const stored = readJson(this.#storage, KEY);
    const kept = storedLast(this.#storage), use = storedNative(this.#storage);
    this.#last = { ...this.#last, ...kept, [name]: model };
    if (native) this.#lastNative = native;
    if (kept[name] !== model || (native && (use?.provider !== native.provider || use.picked !== native.picked))) {
      writeNextJson(this.#storage, "composer", { ...(isRecord(stored) ? stored : {}), lastModel: { ...kept, [name]: model }, ...(native ? { lastNative: native } : {}) });
    }
    if (changed) for (const listener of [...this.#lastListeners]) listener();
  }

  #set(key: string, next: DraftPicks, at: PicksAt["at"]): void {
    const held = this.get(key);
    const same = FIELDS.every(field => next[field] === held[field]);
    this.#picks.set(key, { value: same ? held : next, at });
    if (same) return;
    for (const listener of [...(this.#listeners.get(key) ?? [])]) listener();
  }
}
