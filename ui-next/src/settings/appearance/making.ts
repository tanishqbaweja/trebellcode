import { createStore } from "zustand/vanilla";
import { solidColour } from "../../../../src/theme-reading.mjs";
import type { ColourTheme, Mode } from "../../appearance/colours";
import { shownMode } from "../../appearance/appearance";
import { ownTokens } from "../../appearance/follow";
import { pickOf, themeFor, themesOf } from "../../appearance/look";
import { t } from "../../strings/strings";
import { settingsValues } from "../values";
import { settingsWindow, showSection, stepAside } from "../window";
import { keepTheme, newThemeId, openedTheme } from "./own";
import { ALL, CANVAS, type ThemeColour } from "./roles";
import { folderThemes } from "./themes";

// A theme while it is made (SETTINGS-THEMES-01). Settings steps aside, this window alone shows it, and nothing of it is saved before Save.

export interface Made {
  readonly theme: ColourTheme;
  /** What a new one was copied from, by its pick, or null while one that is there already is edited. */
  readonly from: string | null;
  /** What was typed in a colour's field where that is no colour, by its role. The last good colour goes on showing. */
  readonly wrong: Readonly<Record<string, string>>;
  readonly changed: boolean;
  readonly pointing: boolean;
}
export const made = createStore<{ readonly made: Made | null }>(() => ({ made: null }));
const change = (next: Partial<Made>): void => made.setState(({ made: held }) => ({ made: held && { ...held, changed: true, ...next } }));

/** A theme to go on from: the one of a pick as it shows in a mode. Of Trebell itself its background, its text and its accent, from which the rest follows. */
export function startFrom(pick: string, mode: Mode): ColourTheme {
  const theme = themeFor(pick, mode, themesOf(settingsValues.store.getState().shown?.["customThemes"]), folderThemes());
  const { canvas, text, accent } = ownTokens()[mode];
  const { from: _, ...start } = theme ?? { id: "", name: "", appearance: mode, canvas: canvas!.toLowerCase(), accent: accent!.toLowerCase(), colors: { foreground: text!.toLowerCase() } };
  return { ...start, id: newThemeId(), name: t("settings.look.edit.newName") };
}

/** Begins to make a theme, from a copy of the one that shows, or to edit one. */
export function makeTheme({ edit }: { readonly edit?: ColourTheme }): void {
  const mode = shownMode(), pick = pickOf(settingsValues.store.getState().shown ?? {}, mode);
  made.setState({ made: { theme: edit ?? startFrom(pick, mode), from: edit ? null : pick, wrong: {}, changed: false, pointing: false } });
  stepAside(() => {
    const now = made.getState().made!;
    if (now.pointing) point(false);
    else if (now.changed) settingsWindow.setState({ leaving: () => end(edit?.id ?? null) });
    else end(edit?.id ?? null);
  });
}
/** Ends it without saving: the look from before shows again. */
export function end(opened: string | null = openedTheme.getState().id): void {
  made.setState({ made: null });
  openedTheme.setState({ id: opened });
  showSection("appearance", { setting: "look.own", focus: true });
}
export function save(): void {
  const { theme, wrong } = made.getState().made!;
  if (Object.keys(wrong).length > 0) return;
  // One of the library that was changed is not simply put in the place of (SETTINGS-LIBRARY-01).
  const kept = { ...theme, name: theme.name.trim() || t("settings.look.edit.newName"), roles: theme.roles ?? {}, code: theme.code ?? {}, ...(theme.from ? { from: { ...theme.from, edited: true } } : {}) };
  keepTheme(kept, theme.appearance);
  end(theme.id);
}

export const rename = (name: string): void => change({ theme: { ...made.getState().made!.theme, name } });
export const makeFor = (mode: Mode): void => change({ theme: { ...made.getState().made!.theme, appearance: mode } });
/** Starts over from another theme. What the new one is called stays. */
export function restart(pick: string): void {
  const { theme } = made.getState().made!;
  change({ from: pick, wrong: {}, theme: { ...startFrom(pick, theme.appearance), id: theme.id, name: theme.name } });
}
/** Takes what was typed or picked for a colour. An empty field gives it back to be worked out, but the background has to be named. */
export function setColour({ role, write }: ThemeColour, typed: string): void {
  const { theme, wrong } = made.getState().made!, { [role]: _, ...others } = wrong;
  const text = typed.trim(), colour = solidColour(text === "" || text.startsWith("#") ? text : `#${text}`, theme.canvas);
  if (colour) change({ theme: write(theme, colour), wrong: others });
  else if (text === "" && role !== CANVAS.role) change({ theme: write(theme, undefined), wrong: others });
  else change({ wrong: { ...others, [role]: typed } });
}
export const point = (pointing: boolean): void => made.setState(({ made: held }) => ({ made: held && { ...held, pointing } }));
export const colourOf = (role: string): ThemeColour => ALL.find(each => each.role === role)!;

/** The search in the library (SETTINGS-LIBRARY-01), which shows in the section's place. */
export const library = createStore<{ readonly open: boolean }>(() => ({ open: false }));
export const openLibrary = (): void => library.setState({ open: true });
