import type { TrebellStore } from "../store/store";

// The seen mark (WIRE-FEED-04, SIDEBAR-STATUS-01): a finished or failed mark goes once the person has seen the thread in the new UI. The
// window says so when the thread shows in a visible, focused window while its record says it is unseen, and again when a turn ends while
// it shows; a thread whose record has no unseen mark is not reported again, and nothing is sent while the window is hidden or not focused.
// Each unseen mark is reported once, by the thread's activity, which the turn's end that made it moved.

export interface SeenWatch {
  /** The thread the window shows now, or null. */
  readonly shown: () => string | null;
  /** Whether the window is visible and focused. */
  readonly attending: () => boolean;
  /** Tells the watch when the shown thread or the window's attention may have changed; returns the way to stop. */
  readonly watch: (changed: () => void) => () => void;
  /** Sends the seen mark; returns whether it was sent. */
  readonly send: (threadId: string) => boolean;
}

/** Follows the store and the window, and sends each unseen mark of the shown thread once; returns the way to stop. */
export function followSeen(store: TrebellStore, watch: SeenWatch): () => void {
  const sent = new Set<string>();
  const check = (): void => {
    const threadId = watch.shown();
    if (threadId === null || !watch.attending()) return;
    const record = store.getState().feed.records[threadId];
    if (!record?.unseen) return;
    const mark = `${threadId}\u0000${String(record.activityAtMs)}\u0000${record.unseen}`;
    if (sent.has(mark)) return;
    if (watch.send(threadId)) sent.add(mark);
  };
  const stopStore = store.subscribe(check);
  const stopWatch = watch.watch(check);
  check();
  return () => {
    stopStore();
    stopWatch();
  };
}
