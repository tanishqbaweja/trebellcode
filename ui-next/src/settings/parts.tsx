import { createContext, useContext, type ComponentType } from "react";
import { GENERAL_PARTS } from "./general/lines";
import { GIT_PARTS } from "./git/style";
import { MODELS_PARTS } from "./models/Models";
import { PROJECTS_PARTS } from "./projects/Projects";
import type { SettingValue } from "./table";

// What a setting's row draws that the table (table.ts) does not say, by the setting's id. Each section keeps its own, put together here.

export interface OwnControl {
  /** The ids of the words that name it and say what it does. */
  readonly labelledBy: string;
  readonly describedBy?: string | undefined;
}
/** The control of a setting's value that has its own. It shows the value and says what was picked; the row saves it. */
export interface PickControl extends OwnControl {
  readonly value: SettingValue;
  /** Not read yet, or ruled out by something else. */
  readonly off: boolean;
  readonly onChange: (value: SettingValue) => void;
}
export interface Parts {
  /** A line under the sentence, which depends on more than the setting. */
  readonly Line?: ComponentType;
  /** What stands under the whole row, in its width, such as a field that one of its values calls for. */
  readonly Below?: ComponentType;
  /** The control of a setting that has its own. */
  readonly Own?: ComponentType<OwnControl>;
  readonly Pick?: ComponentType<PickControl>;
}
export const PARTS: Readonly<Record<string, Parts>> = { ...MODELS_PARTS, ...GIT_PARTS, ...GENERAL_PARTS, ...PROJECTS_PARTS };
export const PartsContext = createContext(PARTS);
const NONE: Parts = {};
export const useParts = (setting: string): Parts => useContext(PartsContext)[setting] ?? NONE;
