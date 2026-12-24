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
  | { readonly kind: "switches"; readonly switches: readonly SwitchOf[] }
  /** A whole number typed in a field, brought within its limits. empty: the field may be empty, and one under min is empty too. */
  | { readonly kind: "number"; readonly min: number; readonly max: number; readonly wrong: StringId; readonly empty?: StringId; readonly unit?: StringId }
  /** A text typed in a field. lines: it has several, and takes the row's whole width under the words. */
  | { readonly kind: "text"; readonly placeholder?: StringId; readonly lines?: number };
/** A choice's or a text's value, a switch's state, which of several switches are on, or a number, null for none. */
export type SettingValue = string | boolean | number | null | Readonly<Record<string, boolean>>;

/** A sentence that may hold names or numbers. */
export interface Words {
  readonly id: StringId;
  readonly values?: StringValues;
}

interface Described {
  /** Its section and its name in it, for example general.clock. */
  readonly id: string;
  readonly name: StringId;
  readonly about: StringId;
  /** With the few settings most people make, or in the fold at the section's end (SETTINGS-FOLD-01). */
  readonly place: "first" | "more";
  /** When a change takes effect, where that is not at once. */
  readonly takes?: StringId;
  /** What stands under the sentence and depends on more than the setting. */
  readonly Line?: ComponentType;
  /** Whether it is there at all: one that another setting calls for, or that only the desktop app or one system has. The search asks it too. */
  readonly shows?: (settings: Settings) => boolean;
  /** Why it is off, by what rules it out and what would change that, or null while it works. It stays in its place, dimmed. */
  readonly off?: (settings: Settings) => Words | null;
  /** Other words people type for it. */
  readonly words: string;
}
/** A setting that is one value among the app's settings. */
export interface ValueSetting extends Described {
  readonly control: Control;
  readonly came: SettingValue;
  readonly read: (settings: Settings) => SettingValue;
  readonly change: (value: SettingValue) => Patch;
}
export interface OwnControl {
  /** The ids of the words that name it and say what it does. */
  readonly labelledBy: string;
  readonly describedBy: string;
}
/** A setting with a control of its own, such as a list, a key or an action's button, which keeps its value itself or has none. */
export interface OwnSetting extends Described {
  /** wide: it takes the row's whole width under the words. */
  readonly control: { readonly kind: "own"; readonly Own: ComponentType<OwnControl>; readonly wide?: boolean };
  /** Whether it is not as it came, for what the fold counts. */
  readonly changed?: (settings: Settings) => boolean;
}
export type Setting = ValueSetting | OwnSetting;

export const SETTINGS: readonly Setting[] = [...GENERAL];

/** Whether two values of a setting are the same. */
export const sameValue = (a: SettingValue, b: SettingValue): boolean =>
  typeof a === "object" && typeof b === "object" && a !== null && b !== null ? Object.keys({ ...a, ...b }).every(key => (a[key] ?? false) === (b[key] ?? false)) : a === b;

export const isOwn = (setting: Setting): setting is OwnSetting => setting.control.kind === "own";
/** Whether a setting is not as it came. */
export const isChanged = (setting: Setting, settings: Settings): boolean => (isOwn(setting) ? (setting.changed?.(settings) ?? false) : !sameValue(setting.read(settings), setting.came));
/** The settings that are there now, of some. */
export const present = (settings: readonly Setting[], values: Settings): readonly Setting[] => settings.filter(setting => setting.shows?.(values) !== false);
