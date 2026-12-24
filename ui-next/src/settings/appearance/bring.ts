import { createStore } from "zustand/vanilla";
import { readTheme, ThemeRefused } from "../../../../src/theme-reading.mjs";
import type { ColourTheme } from "../../appearance/colours";
import { settled } from "../settled";
import { settingsValues } from "../values";
import { freeName, keepTheme, newThemeId, ownThemes } from "./own";

// Theme files a person brings in (SETTINGS-THEMES-01), Trebell Code's own and those made for VS Code. Each says in a line of its own how it
// went. What the last files did goes with the next ones.

export const MOST_BYTES = 1024 * 1024;
export type Answer = "renew" | "both" | "skip";
export interface FileLine {
  readonly key: number;
  readonly file: string;
  /** asks: a theme of its name is there already. */
  readonly state: "reading" | "done" | "asks" | "refused";
  readonly why?: "too-large" | "not-json" | "no-background" | "unreadable";
  readonly theme?: ColourTheme;
  /** The file it builds on, which is not here. */
  readonly missing?: string | null;
}
export const brought = createStore<{ readonly lines: readonly FileLine[] }>(() => ({ lines: [] }));
let count = 0;

const set = (key: number, line: Partial<FileLine>): void => brought.setState(({ lines }) => ({ lines: lines.map(each => (each.key === key ? { ...each, ...line } : each)) }));
const drop = (key: number): void => brought.setState(({ lines }) => ({ lines: lines.filter(each => each.key !== key) }));
const same = ({ name }: ColourTheme): ColourTheme | undefined => ownThemes().find(theme => theme.name.toLowerCase() === name.toLowerCase());

/** Keeps the theme of a file. A save that fails is said by the list itself, and the file's line goes. */
async function keep(key: number, theme: ColourTheme): Promise<void> {
  keepTheme(theme);
  if (await settled(settingsValues, "look.own")) set(key, { state: "done", theme });
  else drop(key);
}
export async function bringIn(files: readonly File[]): Promise<void> {
  const keys = files.map(() => ++count);
  brought.setState({ lines: files.map((file, at) => ({ key: keys[at]!, file: file.name, state: "reading" })) });
  for (const [at, file] of files.entries()) {
    const key = keys[at]!;
    if (file.size > MOST_BYTES) {
      set(key, { state: "refused", why: "too-large" });
      continue;
    }
    try {
      const { theme, missing } = readTheme(await file.text(), { id: newThemeId(), name: file.name.replace(/\.jsonc?$/i, "") });
      if (same(theme as ColourTheme)) set(key, { state: "asks", theme: theme as ColourTheme, missing });
      else {
        set(key, { missing });
        await keep(key, theme as ColourTheme);
      }
    } catch (error) {
      set(key, { state: "refused", why: error instanceof ThemeRefused ? (error.why as "not-json" | "no-background") : "unreadable" });
    }
  }
}
/** What becomes of a file whose theme's name is taken: it takes the place of that theme, stands beside it, or is left out. rest: so do the others that ask. */
export async function answer(key: number, how: Answer, rest: boolean): Promise<void> {
  for (const line of brought.getState().lines.filter(each => each.state === "asks" && (rest || each.key === key))) {
    const theme = line.theme!, there = same(theme);
    if (how === "skip") drop(line.key);
    else await keep(line.key, how === "renew" && there ? { ...theme, id: there.id } : { ...theme, name: freeName(theme.name, ownThemes()) });
  }
}
