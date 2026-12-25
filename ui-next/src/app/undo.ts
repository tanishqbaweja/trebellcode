import { createStore } from "zustand/vanilla";

// What was just taken away of a list, with the way to bring it back (SIDEBAR-UNDO-01, SETTINGS-LIST-01). One toast shows it, the same as that of
// a thread's last action, and one takes the other's place.

/** How long a toast offers to undo. */
export const UNDO_MS = 5_000;
export interface Removal {
  readonly words: string;
  readonly expires: number;
  readonly undo: () => void;
}
export const removal = createStore<{ readonly last: Removal | null }>(() => ({ last: null }));
export const offerUndo = (words: string, undo: () => void): void => removal.setState({ last: { words, undo, expires: Date.now() + UNDO_MS } });
