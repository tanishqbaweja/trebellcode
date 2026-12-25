import { createContext, useContext, type ComponentType } from "react";
import { ABOUT_PARTS } from "./about/About";
import { ACCESS_PARTS } from "./access/lines";
import { LOOK_PARTS } from "./appearance/parts";
import { CONNECTIONS_PARTS } from "./connections/Connections";
import { DESKTOP_PARTS } from "./desktop/Desktop";
import { GENERAL_PARTS } from "./general/lines";
import { GIT_PARTS } from "./git/style";
import { HARNESSES_PARTS } from "./harnesses/runs-on";
import { MODELS_PARTS } from "./models/Models";
import { NOTIFICATIONS_PARTS } from "./notifications/Sound";
import { PROJECTS_PARTS } from "./projects/Projects";
import { STORAGE_PARTS } from "./storage/Storage";
import type { SettingValue, Words } from "./table";

// What a setting's row draws that the table (table.ts) does not say, by the setting's id. Each section keeps its own, put together here.

export interface OwnControl {
  /** The ids of the words that name it and say what it does. */
  readonly labelledBy: string;
  readonly describedBy?: string | undefined;
  /** Whether it cannot be used now: its value is not read yet, or the row says why. */
  readonly off: boolean;
}
export interface Asked {
  readonly value: SettingValue;
  readonly onAnswer: (yes: boolean) => void;
}
/** The control of a setting's value that has its own. It shows the value and says what was picked; the row saves it. */
export interface PickControl extends OwnControl {
  readonly value: SettingValue;
  readonly onChange: (value: SettingValue) => void;
}
export interface Parts {
  /** A line under the sentence, which depends on more than the setting. */
  readonly Line?: ComponentType;
  /** What stands under the whole row, in its width, such as a field that one of its values calls for. */
  readonly Below?: ComponentType;
  /** The control of a setting that has its own. */
  readonly Own?: ComponentType<OwnControl>;
  /** The control of a setting that is one value and has its own way to show and pick it. */
  readonly Pick?: ComponentType<PickControl>;
  /** Why such a control is off, where that depends on more than the settings, or "said" where what stands below the row says it. A hook. */
  readonly useOff?: () => Words | "said" | null;
  /** What asks before a picked value is saved, where saving it does what cannot be undone. For a value that needs no question it answers yes by itself. */
  readonly Ask?: ComponentType<Asked>;
}
export const PARTS: Readonly<Record<string, Parts>> = { ...HARNESSES_PARTS, ...MODELS_PARTS, ...CONNECTIONS_PARTS, ...GIT_PARTS, ...ACCESS_PARTS, ...GENERAL_PARTS, ...LOOK_PARTS, ...PROJECTS_PARTS, ...STORAGE_PARTS, ...NOTIFICATIONS_PARTS, ...DESKTOP_PARTS, ...ABOUT_PARTS };
export const PartsContext = createContext(PARTS);
const NONE: Parts = {};
export const useParts = (setting: string): Parts => useContext(PartsContext)[setting] ?? NONE;
