import { useEffect } from "react";
import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";
import { useTrebell } from "../store/store";

// What a section reads for itself, a list or figures (SETTINGS-ERROR-01). Until it was read once nothing stands for it, neither a nought nor an
// empty list. What was read stays through the next read and through one that fails. What a section says of all that is read.tsx's.

/** How a section's own read stands. */
export interface SectionRead {
  readonly reading: boolean;
  /** When what shows was read; null before the first answer. */
  readonly readAtMs: number | null;
  /** Why the last read failed, or null. */
  readonly failed: string | null;
}
export interface ReadOf<Answer> extends SectionRead {
  readonly answer: Answer | null;
}
export interface Reads<Answer> {
  readonly store: StoreApi<ReadOf<Answer>>;
  /** Reads it again, once more when a read is on its way already: what changed meanwhile may not be in that one's answer. */
  read(): Promise<void>;
  /** Reads it because another thing is asked for now: a read on its way is given up, and only the answer to this one lands. */
  anew(): Promise<void>;
}
/** ask: gives the answer, and gives up as its signal says so. */
export function createReads<Answer>(ask: (signal: AbortSignal) => Promise<Answer>, now: () => number = Date.now): Reads<Answer> {
  const store = createStore<ReadOf<Answer>>(() => ({ answer: null, reading: false, readAtMs: null, failed: null }));
  let flight: Promise<void> | null = null, again = false, asked = new AbortController();
  const run = async (): Promise<void> => {
    store.setState({ reading: true });
    do {
      again = false;
      const { signal } = asked;
      const read = await ask(signal).then(answer => ({ answer, readAtMs: now(), failed: null }), (error: unknown) => ({ failed: error instanceof Error ? error.message : String(error) }));
      if (!again) flight = null;
      store.setState(signal.aborted ? { reading: again } : { ...read, reading: again });
    } while (again);
  };
  const read = (): Promise<void> => {
    if (flight) again = true;
    return (flight ??= run());
  };
  return {
    store,
    read,
    anew: () => {
      asked.abort();
      asked = new AbortController();
      return read();
    },
  };
}

/** How old an answer may be as the person comes back to the window. */
const STALE_MS = 60_000;
/** What was read, for the section that shows it. It is read as the section opens, once the connection is back after a drop, as the window gets the focus with an old answer, and each time after changes: a job of its kind has ended, for example. */
export function useReads<Answer>(reads: Reads<Answer>, after = ""): ReadOf<Answer> {
  const connected = useTrebell(({ connection }) => connection.status === "ready");
  useEffect(() => { if (connected || reads.store.getState().answer === null) void reads.read(); }, [reads, connected, after]);
  useEffect(() => {
    const back = (): void => { if (Date.now() - (reads.store.getState().readAtMs ?? 0) > STALE_MS) void reads.read(); };
    window.addEventListener("focus", back);
    return () => window.removeEventListener("focus", back);
  }, [reads]);
  return useStore(reads.store);
}
