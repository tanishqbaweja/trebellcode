import { inDesktop } from "../shell/desktop";
import { t, type StringId, type StringValues } from "../strings/strings";
import { ABOUT } from "./about/table";
import { ACCESS } from "./access/table";
import { LOOK } from "./appearance/table";
import { CONNECTIONS } from "./connections/table";
import { DESKTOP } from "./desktop/table";
import { GENERAL } from "./general/table";
import { GIT } from "./git/table";
import { HARNESSES, HARNESSES_OF_A_PROJECT } from "./harnesses/table";
import { LABS } from "./labs/table";
import { MODELS } from "./models/table";
import { NOTIFICATIONS } from "./notifications/table";
import { PROJECTS } from "./projects/table";
import { sameValue } from "./same-value";
import { SHORTCUTS } from "./shortcuts/table";
import { STORAGE } from "./storage/table";
import type { Making, Patch, Settings } from "./values";

// The one table of the app's settings (SETTINGS-ROW-01). The sections, the search, What you changed and Projects read it, so a setting that
// stands here is in all of them. Each section keeps its settings in a table of its own, which is put together here. What a row draws beside
// its words and its control, or in the control's place, stands in parts.tsx by the setting's id.

export interface Option {
  readonly value: string;
  readonly name: StringId;
  readonly values?: StringValues;
  /** What it means, under its name in the picker. */
  readonly about?: StringId;
}
export interface SwitchOf {
  readonly value: string;
  readonly name: StringId;
  readonly named?: StringValues;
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
  /** A text typed in a field. lines: it has several, and takes the row's whole width under the words. most: how many letters it takes. */
  | { readonly kind: "text"; readonly placeholder?: StringId; readonly lines?: number; readonly most?: number }
  /** A number moved along a line, which is saved once it rests. say: how it reads. ends: what stands at the line's two ends. */
  | { readonly kind: "slider"; readonly min: number; readonly max: number; readonly step: number; readonly say: (value: number) => Words; readonly ends?: readonly [StringId, StringId] }
  /** One value, picked with a control that parts.tsx gives (Pick), such as a list that says more of each value than its name. say: how it reads where that control does not show it. */
  | { readonly kind: "part"; readonly wide?: boolean; readonly say?: (value: SettingValue, settings: Settings) => string };
/** A choice's or a text's value, a switch's state, a number, null for none, or what several of these say by their names. */
export type SettingValue = string | boolean | number | null | { readonly [name: string]: SettingValue | undefined };

/** A sentence that may hold names or numbers. */
export interface Words {
  readonly id: StringId;
  readonly values?: StringValues;
}

interface Described {
  /** Its section and its name in it, for example general.clock. */
  readonly id: string;
  readonly name: StringId;
  /** What the name holds. */
  readonly named?: StringValues;
  /** What its name and its sentence hold where that is by another setting, such as the provider whose key it is. */
  readonly namedBy?: (settings: Settings) => StringValues;
  readonly about?: StringId;
  /** The harness it belongs to, in whose row it stands. Its id names that too: harnesses.codex is the row, harnesses.codex.use a setting in it. */
  readonly of?: string;
  /** The setting in whose row it stands, by its id, or "list" for one of its section's own list. The search and the ways into Settings find it there. */
  readonly within?: string;
  /** What else it is found by as the settings are now, which the search shows with it, such as a command's keys. */
  readonly more?: (settings: Settings) => string;
  /** With the few settings most people make, or in the fold at the section's end (SETTINGS-FOLD-01). */
  readonly place: "first" | "more";
  /** When a change takes effect, where that is not at once. */
  readonly takes?: StringId;
  /** The keys of the settings a project can have for itself here (SETTINGS-SOURCE-01). Without them the setting is this computer's alone. */
  readonly project?: readonly string[];
  /** Whether it is there at all: one that another setting calls for, or that only the desktop app or one system has. The search asks it too. */
  readonly shows?: (settings: Settings) => boolean;
  /** Why it is off, by what rules it out and what would change that, or null while it works. It stays in its place, dimmed. go: the setting that would, by its id. */
  readonly off?: (settings: Settings) => (Words & { readonly go?: string }) | null;
  /** Other words people type for it. */
  readonly words: string;
}
/** A setting that is one value among the app's settings. */
export interface ValueSetting extends Described {
  /** The person's own, such as whose models they use: it never counts as changed, and nothing puts it back. */
  readonly theirs?: boolean;
  readonly control: Control;
  readonly came: SettingValue;
  readonly read: (settings: Settings) => SettingValue;
  readonly change: (value: SettingValue) => Making;
  /** Whether a change of it goes in a request of its own, also when several are put back at once. */
  readonly alone?: boolean;
  /** For a value that several settings share: what makes a place follow the general one again in this setting alone. */
  readonly follow?: (own: Settings, general: Settings) => Patch;
}
/** A setting with a control of its own (parts.tsx), such as a list, a key or an action's button, which keeps its value itself or has none. */
export interface OwnSetting extends Described {
  /** wide: it takes the row's whole width under the words. */
  readonly control: { readonly kind: "own"; readonly wide?: boolean };
  /** Whether it is not as it came, for what the fold counts. */
  readonly changed?: (settings: Settings) => boolean;
}
export type Setting = ValueSetting | OwnSetting;

export const SETTINGS: readonly Setting[] = [...HARNESSES, ...MODELS, ...CONNECTIONS, ...GIT, ...ACCESS, ...GENERAL, ...LOOK, ...(inDesktop() ? NOTIFICATIONS : []), ...SHORTCUTS, ...(inDesktop() ? DESKTOP : []), ...PROJECTS, ...STORAGE, ...LABS, ...ABOUT];
/** What Projects shows for a place. The switches of the harnesses are one setting there, since a place has its own list of them or none. */
export const PROJECT_SETTINGS: readonly Setting[] = [HARNESSES_OF_A_PROJECT, ...SETTINGS.filter(setting => setting.project && !setting.of)];

/** What its row goes by on screen: a harness's setting by its part of the row, which reads alike for each harness. */
export const rowName = ({ id, of }: Pick<Setting, "id" | "of">): string => (of !== undefined && id !== `harnesses.${of}` ? `harness.${id.slice(`harnesses.${of}.`.length)}` : id);

/** What a setting's name and its sentence hold now. */
export const heldBy = ({ named, namedBy }: Setting, settings: Settings): StringValues | undefined => namedBy?.(settings) ?? named;
/** A setting's name as it reads now. */
export const nameNow = (setting: Setting, settings: Settings): string => t(setting.name, heldBy(setting, settings));
/** The name of one that holds nothing of another setting. */
export const nameOf = ({ name, named }: Pick<Setting, "name" | "named">): string => t(name, named);
export const isOwn = (setting: Setting): setting is OwnSetting => setting.control.kind === "own";
/** Whether a setting is not as it came. */
export const isChanged = (setting: Setting, settings: Settings): boolean => (isOwn(setting) ? (setting.changed?.(settings) ?? false) : !setting.theirs && !sameValue(setting.read(settings), setting.came));
/** The settings that are there now, of some. */
export const present = (settings: readonly Setting[], values: Settings): readonly Setting[] => settings.filter(setting => setting.shows?.(values) !== false);
