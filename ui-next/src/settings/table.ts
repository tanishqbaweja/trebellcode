import type { ComponentType } from "react";
import type { StringId, StringValues } from "../strings/strings";
import { GENERAL } from "./general/table";
import type { Patch, Settings } from "./values";

// The one table of the app's settings (SETTINGS-ROW-01). The sections and the search read it, so a setting that stands here is in both. Each
// section keeps its settings in a table of its own, which is put together here.

export interface Option {
  readonly value: string;
  readonly name: StringId;
  readonly values?: StringValues;
}
export interface SwitchOf {
  readonly value: string;
  readonly name: StringId;
  readonly note?: StringId;
}
export type Control =
  /** One of several values. Two or three short ones stand side by side, others open a picker. A value that is none of the options shows as given by other. */
  | { readonly kind: "choice"; readonly options: readonly Option[]; readonly other?: (value: string) => Option }
  | { readonly kind: "switch" }
  /** Several switches kept as one value. */
  | { readonly kind: "switches"; readonly switches: readonly SwitchOf[] };
/** A choice's value, a switch's state, or which of several switches are on. */
export type SettingValue = string | boolean | Readonly<Record<string, boolean>>;

export interface Setting {
  /** Its section and its name in it, for example general.clock. */
  readonly id: string;
  readonly name: StringId;
  readonly about: StringId;
  /** With the few settings most people make, or in the fold at the section's end (SETTINGS-FOLD-01). */
  readonly place: "first" | "more";
  readonly control: Control;
  readonly came: SettingValue;
  readonly read: (settings: Settings) => SettingValue;
  readonly change: (value: SettingValue) => Patch;
  /** When a change takes effect, where that is not at once. */
  readonly takes?: StringId;
  /** What stands under the sentence and depends on more than the setting. */
  readonly Line?: ComponentType;
  /** Other words people type for it. */
  readonly words: string;
}

export const SETTINGS: readonly Setting[] = [...GENERAL];

/** Whether two values of a setting are the same. */
export const sameValue = (a: SettingValue, b: SettingValue): boolean =>
  typeof a === "object" && typeof b === "object" ? Object.keys({ ...a, ...b }).every(key => (a[key] ?? false) === (b[key] ?? false)) : a === b;
