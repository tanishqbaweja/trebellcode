import { useEffect } from "react";
import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";
import { useTrebell } from "../store/store";

// What a section reads for itself, a list or figures (SETTINGS-ERROR-01). Until it was read once nothing stands for it, neither a nought nor an
// empty list. What was read stays through the next read and through one that fails, which says why beside what it was about, with a way to try
// again (ReadLine.tsx).

export interface ReadState<Answer> {
  readonly answer: Answer | null;
  /** When the answer that shows was read. */
  readonly readAt: number | null;
  readonly reading: boolean;
  /** Why the last read failed, or null, and how many failed one after the other. */
  readonly reason: string | null;
  readonly failures: number;
}
export interface Reads<Answer> {
  readonly store: StoreApi<ReadState<Answer>>;
  /** Reads it again, once more when a read is on its way already: what changed meanwhile may not be in that one's answer. */
  read(): Promise<void>;
}
export function createReads<Answer>(ask: () => Promise<Answer>, now: () => number = Date.now): Reads<Answer> {
  const store = createStore<ReadState<Answer>>(() => ({ answer: null, readAt: null, reading: false, reason: null, failures: 0 }));
  let flight: Promise<void> | null = null, again = false;
  const run = async (): Promise<void> => {
    store.setState({ reading: true });
    do {
      again = false;
      try {
        store.setState({ answer: await ask(), readAt: now(), reason: null, failures: 0 });
      } catch (error) {
        store.setState(({ failures }) => ({ reason: error instanceof Error ? error.message : String(error), failures: failures + 1 }));
      }
    } while (again);
    flight = null;
    store.setState({ reading: false });
  };
  return {
    store,
    read: () => {
      if (flight) again = true;
      return (flight ??= run());
    },
  };
}

/** How old an answer may be as the person comes back to the window. */
const STALE_MS = 60_000;
/** What was read, for the section that shows it. It is read as the section opens, once the connection is back after a drop, as the window gets the focus with an old answer, and each time after changes: a job of its kind has ended, for example. */
export function useReads<Answer>(reads: Reads<Answer>, after = ""): ReadState<Answer> {
  const connected = useTrebell(({ connection }) => connection.status === "ready");
  useEffect(() => { if (connected || reads.store.getState().answer === null) void reads.read(); }, [reads, connected, after]);
  useEffect(() => {
    const back = (): void => { if (Date.now() - (reads.store.getState().readAt ?? 0) > STALE_MS) void reads.read(); };
    window.addEventListener("focus", back);
    return () => window.removeEventListener("focus", back);
  }, [reads]);
  return useStore(reads.store);
}
