import { useEffect, useRef } from "react";

// Reading a thread ahead of its open (CONV-HISTORY-02): the pointer resting on a thread's row for 150 ms reads the thread's newest page,
// so a click then draws it from the cache in its first frame. A pointer that passes over rows sends nothing. The sidebar's rows take
// these handlers; in M1 only Trebell Native's threads are read ahead, so a row of another harness's thread gives no read.

/** How long the pointer rests on a thread's row before the thread is read ahead. */
export const READ_AHEAD_MS = 150;

export interface ReadAheadHandlers {
  readonly onPointerEnter: () => void;
  readonly onPointerLeave: () => void;
}

/** The handlers of a row whose thread read reads ahead once the pointer has rested on the row for READ_AHEAD_MS; null reads nothing. */
export function useReadAhead(read: (() => void) | null): ReadAheadHandlers {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(read);
  latest.current = read;
  const stop = (): void => {
    if (timer.current === null) return;
    clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);
  return {
    onPointerEnter: () => {
      stop();
      if (latest.current === null) return;
      timer.current = setTimeout(() => {
        timer.current = null;
        latest.current?.();
      }, READ_AHEAD_MS);
    },
    onPointerLeave: stop,
  };
}
