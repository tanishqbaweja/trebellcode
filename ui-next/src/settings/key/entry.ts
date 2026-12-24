import { createStore } from "zustand/vanilla";
import { halfFilled, settingsWindow, type Way } from "../window";
import type { Words } from "../table";
import { unsaid } from "../values";

// What stands in the field of a key and what came of the last press there (SETTINGS-KEY-01). It is kept apart from the row, so both stay
// while another section shows. A typed key is nowhere but here, until its service took it or the person left it.

/** What came of the last press, until the next one. */
export type Said =
  /** The key in use was tested, and its service takes it. */
  | { readonly kind: "works" }
  /** The service does not take the key that was sent. kept: one saved before goes on working. */
  | { readonly kind: "refused"; readonly reason: string; readonly kept: boolean }
  /** Nobody could tell whether a key works: the one that was sent, which was not kept then, or the one in use. */
  | { readonly kind: "untested"; readonly reason: string; readonly sent: boolean }
  /** The key was not saved, or not removed, for another reason. */
  | { readonly kind: "failed"; readonly reason: string; readonly doing: Doing };
type Doing = "save" | "test" | "remove";

export interface Entry {
  readonly typed: string;
  /** Replace was pressed: the field stands there although a key is in use. */
  readonly replacing: boolean;
  readonly doing: Doing | null;
  readonly said: Said | null;
}
/** How a key in use did: ok is null where that could not be told. */
export interface Tested {
  readonly ok: boolean | null;
  readonly reason: string | null;
}
/** The error of a key that was not kept: code tells a refusal of the service from a test that could not be made. */
export interface KeyRefusal extends Error {
  readonly code: string | null;
  readonly reason: string | null;
  readonly kept: boolean;
}
interface Job {
  readonly doing: Doing;
  /** The key that is sent, or null for what sends none. */
  readonly key: string | null;
  readonly run: () => Promise<Said | null>;
}

const EMPTY: Entry = { typed: "", replacing: false, doing: null, said: null };

function wentWrong(error: unknown, doing: Doing): Said {
  const { code, reason, kept } = error as Partial<KeyRefusal>, words = error instanceof Error ? error.message : String(error);
  if (code === "key-refused") return { kind: "refused", reason: reason ?? "", kept: kept === true };
  if (code === "key-not-tested" || doing === "test") return { kind: "untested", reason: reason ?? words, sent: doing !== "test" };
  return { kind: "failed", reason: words, doing };
}

export type KeyEntry = ReturnType<typeof createKeyEntry>;
/** way: how a person comes back to the row; name: what a notice calls it. Both are asked when they are needed, since the row can move. */
export function createKeyEntry(id: string, way: () => Way, name: () => Words) {
  const store = createStore<Entry>(() => EMPTY);
  let job: Job | null = null;
  let next: Job | null = null;
  let rows = 0;

  const change = (entry: Partial<Entry>): void => {
    store.setState(entry);
    const { typed } = store.getState();
    if (typed === "" || typed === (next ?? job)?.key) halfFilled.delete(id);
    else halfFilled.set(id, way);
  };
  // A failure whose row is out of sight is a notice, until the row shows it.
  const tell = (said: Said | null): void => {
    const { [`key/${id}`]: before, ...others } = unsaid.getState();
    if (said === null || said.kind === "works" || rows > 0) {
      if (before) unsaid.setState(others, true);
      return;
    }
    const { setting, provider = null } = way(), words = name();
    unsaid.setState({ [`key/${id}`]: { id: setting, place: null, provider, failure: { patch: {}, name: words.id, named: words.values, reason: said.reason } } });
  };
  const run = async (now: Job): Promise<void> => {
    job = now;
    change({ doing: now.doing, said: null });
    tell(null);
    let said: Said | null, failed = false;
    try {
      said = await now.run();
    } catch (error) {
      failed = true;
      said = wentWrong(error, now.doing);
    }
    // What was sent meanwhile goes now, and what came of the one before it is no news any more.
    const after = next;
    job = next = null;
    if (after && (failed || after.doing !== now.doing || after.key !== now.key)) return run(after);
    const { typed } = store.getState(), taken = !failed && now.doing !== "test" && (typed === "" || typed === now.key);
    change({ doing: null, said, ...(taken ? { typed: "", replacing: false } : {}) });
    tell(said);
    if (!failed && rows === 0 && settingsWindow.getState().open === null) leave();
  };
  const start = (now: Job): void => {
    if (!job) return void run(now);
    next = now;
    change({});
  };
  /** Settings closed, and nobody comes back to what stood here. A key on its way goes on. */
  const leave = (): void => change({ ...EMPTY, doing: job?.doing ?? null, typed: job?.key ?? "" });

  return {
    store,
    type: (text: string): void => change({ typed: text }),
    replace: (): void => change({ replacing: true, said: null }),
    /** Drops what was typed: the key in use stands there again. */
    back: (): void => change({ typed: "", replacing: false, said: null }),
    /** Sends what stands in the field, each key once: the same one again waits for its answer, and another goes after that answer. */
    save(send: (key: string) => Promise<void>): void {
      const key = store.getState().typed;
      if (key !== "" && key !== (next ?? job)?.key) start({ doing: "save", key, run: () => send(key).then(() => null) });
    },
    test(ask: () => Promise<Tested | null>): void {
      if (job) return;
      start({ doing: "test", key: null, run: () => ask().then(told => (told?.ok === true ? { kind: "works" } : told?.ok === null && told.reason !== null ? { kind: "untested", reason: told.reason, sent: false } : null)) });
    },
    remove(send: () => Promise<void>): void {
      if (job?.doing !== "remove") start({ doing: "remove", key: null, run: () => send().then(() => null) });
    },
    /** Tells that its row is on screen, until the function it gives is called. */
    show(): () => void {
      rows += 1;
      tell(null);
      return () => { rows -= 1; };
    },
    leave,
  };
}

const entries = new Map<string, KeyEntry>();
/** The entry of one key, by a name of its own among all keys of Settings. */
export function keyEntry(id: string, way: () => Way, name: () => Words): KeyEntry {
  const entry = entries.get(id) ?? createKeyEntry(id, way, name);
  entries.set(id, entry);
  return entry;
}
settingsWindow.subscribe(({ open }, before) => {
  if (open === null && before.open !== null) for (const entry of entries.values()) entry.leave();
});
