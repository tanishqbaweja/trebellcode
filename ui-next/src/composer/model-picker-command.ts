// The window's command for the model picker (modelPicker, Mod+Shift+M, KEYS-TABLE-01): it opens the shown composer's model picker, or
// closes it. The window's commands start with the app, before a composer's code has loaded (PERF-BUDGET-01), so the command and the
// composer meet here: the composer that shows listens, and the command tells whoever listens.

const listeners = new Set<() => void>();

/** Opens the shown composer's model picker, or closes it when it is open. */
export function toggleModelPicker(): void {
  for (const listener of [...listeners]) listener();
}

/** The shown composer listens for the command while it shows; returns the way to stop. */
export function onModelPickerCommand(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
