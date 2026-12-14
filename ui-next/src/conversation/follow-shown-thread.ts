import type { TrebellStore } from "../store/store";

// The thread the window shows is read again as soon as its copy turns out of date (CONV-SYNC-03, DECISIONS U1-5 build question): the
// timeline adapter marks a copy out of date when a piece it held still does not fit after its item was read, or an item read failed, and
// does not read the thread again itself. So whatever shows the thread watches the store and calls showThread again, which reads a thread
// whose copy is out of date, and no gap and no notice of it stays.
//
// Only a copy that was in step turns out of date this way. One that turns out of date from a read of its own (the thread's read failed,
// or its newest turns could not be read) is left for the next show or the next reconnect, so a server whose reads keep failing is not
// asked again and again. A drop marks every copy out of date too, while the socket is down: the read that call then makes does nothing,
// and the reconnect reads the shown thread itself (WIRE-RESYNC-02).

/** What the watcher needs of the adapter: the thread it shows, and the show that reads a thread whose copy is out of date. */
export interface ShownThreadReader {
  readonly shownThread: string | null;
  showThread(threadId: string | null): void;
}

/** Watches the store and reads the shown thread again when its copy turns out of date; returns the way to stop watching. */
export function followShownThread(store: TrebellStore, reader: ShownThreadReader): () => void {
  let before = store.getState().sync.byThread;
  let stopped = false;
  const unsubscribe = store.subscribe(state => {
    const sync = state.sync.byThread;
    if (sync === before) return;
    const was = before;
    before = sync;
    const shown = reader.shownThread;
    if (shown === null || sync[shown] !== "outOfDate" || was[shown] !== "current") return;
    // After the change that marked it has been written, not inside it: the read writes to the store as it starts.
    queueMicrotask(() => {
      if (!stopped && reader.shownThread === shown && store.getState().sync.byThread[shown] === "outOfDate") reader.showThread(shown);
    });
  });
  return () => {
    stopped = true;
    unsubscribe();
  };
}
