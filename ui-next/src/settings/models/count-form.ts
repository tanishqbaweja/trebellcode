import { createStore } from "zustand/vanilla";
import { halfFilled, settingsWindow } from "../window";
import type { Countable } from "./countable";

/** What stands in the form of Count a model as another (PROVIDER-SAME-01). */
export interface CountForm {
  /** The entry it changes, by its key, or null for one to add. */
  readonly of: string | null;
  readonly model: Pick<Countable, "harness" | "provider" | "id"> | null;
  /** The model it counts as, by its ID, null for leaving it out, or undefined while nothing is picked. */
  readonly as: string | null | undefined;
}
const HALF = "count-as";
export const countForm = createStore<{ readonly form: CountForm | null; readonly began: CountForm | null }>(() => ({ form: null, began: null }));
export function openCount(form: CountForm = { of: null, model: null, as: undefined }): void {
  halfFilled.delete(HALF);
  countForm.setState({ form, began: form });
}
export function changeCount(change: Partial<CountForm>): void {
  const { form, began } = countForm.getState();
  if (!form || !began) return;
  const next = { ...form, ...change };
  countForm.setState({ form: next });
  if (next.model !== began.model || next.as !== began.as) halfFilled.set(HALF, () => ({ setting: "models.countAs", focus: true }));
  else halfFilled.delete(HALF);
}
export function closeCount(): void {
  halfFilled.delete(HALF);
  countForm.setState({ form: null, began: null });
}
settingsWindow.subscribe(({ open }, before) => { if (open === null && before.open !== null) closeCount(); });
