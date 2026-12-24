import { createContext, useContext, type ComponentType } from "react";
import { GENERAL_PARTS } from "./general/lines";
import { GIT_PARTS } from "./git/style";
import { PROJECTS_PARTS } from "./projects/Projects";
import { STORAGE_PARTS } from "./storage/Storage";
import type { SettingValue, Words } from "./table";

// What a setting's row draws that the table (table.ts) does not say, by the setting's id. Each section keeps its own, put together here.

export interface OwnControl {
  /** The ids of the words that name it and say what it does. */
  readonly labelledBy: string;
  readonly describedBy?: string | undefined;
  /** Whether it cannot be used now, which the row says why. */
  readonly off: boolean;
}
export interface Asked {
  readonly value: SettingValue;
  readonly onAnswer: (yes: boolean) => void;
}
export interface Parts {
  /** A line under the sentence, which depends on more than the setting. */
  readonly Line?: ComponentType;
  /** What stands under the whole row, in its width, such as a field that one of its values calls for. */
  readonly Below?: ComponentType;
  /** The control of a setting that has its own. */
  readonly Own?: ComponentType<OwnControl>;
  /** Why such a control is off, where that depends on more than the settings. A hook. */
  readonly useOff?: () => Words | null;
  /** What asks before a picked value is saved, where saving it does what cannot be undone. For a value that needs no question it answers yes by itself. */
  readonly Ask?: ComponentType<Asked>;
}
export const PARTS: Readonly<Record<string, Parts>> = { ...GIT_PARTS, ...GENERAL_PARTS, ...PROJECTS_PARTS, ...STORAGE_PARTS };
export const PartsContext = createContext(PARTS);
const NONE: Parts = {};
export const useParts = (setting: string): Parts => useContext(PartsContext)[setting] ?? NONE;
