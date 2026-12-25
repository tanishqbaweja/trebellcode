import { useEffect } from "react";
import { createStore } from "zustand/vanilla";

/** The rows of Usage that stand open: one of the models and one of the latest turns, by their keys. */
export const openRows = createStore<{ readonly model: string | null; readonly turn: string | null }>(() => ({ model: null, turn: null }));
export const toggleRow = (list: "model" | "turn", key: string): void => openRows.setState(open => ({ [list]: open[list] === key ? null : key }));
/** One that is not among the rows of another time closes, and stays closed as its time is picked again. */
export function useOpenRow(list: "model" | "turn", open: string | null, keys: readonly string[]): void {
  const gone = open !== null && !keys.includes(open);
  useEffect(() => { if (gone) openRows.setState({ [list]: null }); }, [gone, list]);
}

/** Closes an open row, that of the list the keyboard is in where both have one, and says whether there was any (KEYS-LAYER-01). */
export function closeRow(): boolean {
  const { model, turn } = openRows.getState(), inModels = document.activeElement?.closest('[data-tb-part="used"]') != null;
  if (model === null && turn === null) return false;
  openRows.setState(turn === null || (model !== null && inModels) ? { model: null } : { turn: null });
  return true;
}
