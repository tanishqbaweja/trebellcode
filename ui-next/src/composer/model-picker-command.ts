import { create } from "zustand";

// The window's command for the model picker (modelPicker, Mod+Shift+M, KEYS-TABLE-01): it opens the shown composer's model picker, or
// closes it. The window's commands start with the app, before a composer's code has loaded (PERF-BUDGET-01), so the command and the
// composer meet here: the composer that shows listens, and the command tells it. The palette offers the command only while that
// composer has a list to open, whichever harness it is for.

const useListener = create<{ run: (() => void) | null; ready: boolean }>(() => ({ run: null, ready: false }));

/** Opens the shown composer's model picker, or closes it when it is open. */
export function toggleModelPicker(): void {
  useListener.getState().run?.();
}
export const useModelPickerReady = (): boolean => useListener(state => state.ready);

/** The shown composer listens for the command while it shows, and says whether its list is read; returns the way to stop. */
export function onModelPickerCommand(run: () => void, ready: boolean): () => void {
  useListener.setState({ run, ready });
  return () => {
    if (useListener.getState().run === run) useListener.setState({ run: null, ready: false });
  };
}
