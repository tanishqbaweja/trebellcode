import type { ColourTheme, Mode } from "../../appearance/colours";
import { shownLook } from "../../appearance/appearance";
import { classicPick, OWN_THEMES, ownTheme, themeFor, themesOf } from "../../appearance/look";
import { t, type StringId } from "../../strings/strings";
import { askSettings, settingsValues, type Settings } from "../values";
import { createReads } from "../reads";

// The themes there are to pick from (SETTINGS-LOOK-01, SETTINGS-THEMES-01): Trebell Code's own, the person's, and those of the themes folder.

/** The themes folder as the server read it last. */
export interface ThemesFolder {
  readonly directory: string;
  readonly themes: readonly ColourTheme[];
  readonly unusable: readonly { readonly file: string; readonly why: string; readonly bytes: number }[];
  readonly limits: { readonly files: number; readonly bytesPerFile: number; readonly bytesInAll: number };
}
/** The folder is read as Appearance opens, and at Refresh. A picked theme of it shows then as its file is now. */
export const themesFolder = createReads(async () => {
  const answer = (await askSettings((url, init) => fetch(url, init), "/api/environment/themes?id=")) as Omit<ThemesFolder, "themes"> & { readonly themes: unknown };
  const themes = themesOf(answer.themes), settings = settingsValues.store.getState().shown;
  const { takeFolder } = await import("../../appearance/follow");
  if (settings) takeFolder(themes, settings);
  return { ...answer, themes } satisfies ThemesFolder;
});
export const folderThemes = (): readonly ColourTheme[] => themesFolder.store.getState().answer?.themes ?? [];

/** What a mode's theme is called in Settings. */
export const THEME_OF: Readonly<Record<Mode, StringId>> = { dark: "settings.look.dark", light: "settings.look.light" };
type OwnId = (typeof OWN_THEMES)[number];
const OWN_NAMES: Readonly<Record<Mode, Readonly<Record<OwnId, StringId>>>> = {
  dark: { trebell: "settings.look.theme.trebell", midnight: "settings.look.theme.midnight", black: "settings.look.theme.black" },
  light: { trebell: "settings.look.theme.trebell", midnight: "settings.look.theme.coolGrey", black: "settings.look.theme.white" },
};
export const isOurs = (id: string): id is OwnId => (OWN_THEMES as readonly string[]).includes(id);
/** The name of a pick for a mode, or of what counts without one. */
export function themeWords(pick: string | null, mode: Mode, settings: Settings): string {
  const id = pick ?? classicPick(settings);
  if (isOurs(id)) return t(OWN_NAMES[mode][id]);
  const kept = shownLook()[mode];
  return themeFor(id, mode, themesOf(settings["customThemes"]), folderThemes())?.name ?? (kept?.theme === id ? (kept.name ?? kept.gone) : undefined) ?? id.replace(/^folder:/, "");
}

export interface ThemeChoice {
  /** What a pick of it is kept as. */
  readonly id: string;
  readonly name: string;
  /** Null for Trebell, whose colours are the look's. */
  readonly theme: ColourTheme | null;
}
export interface ThemeGroup {
  readonly heading: StringId | null;
  readonly choices: readonly ThemeChoice[];
}
/** The themes a mode's picker offers. Those made for the other mode stand last: they show with colours worked out for this one. */
export function themeGroups(mode: Mode, settings: Settings, folder: readonly ColourTheme[]): readonly ThemeGroup[] {
  const mine = themesOf(settings["customThemes"]).map(theme => ({ id: theme.id, name: theme.name, theme })), theirs = folder.map(theme => ({ id: `folder:${theme.id}`, name: theme.name, theme }));
  const made = (choices: readonly (ThemeChoice & { readonly theme: ColourTheme })[], own: boolean): readonly ThemeChoice[] => choices.filter(({ theme }) => (theme.appearance === mode) === own);
  return [
    { heading: null, choices: OWN_THEMES.map(id => ({ id, name: t(OWN_NAMES[mode][id]), theme: ownTheme(id, mode) })) },
    { heading: "settings.look.group.yours", choices: made(mine, true) },
    { heading: "settings.look.group.folder", choices: made(theirs, true) },
    { heading: mode === "dark" ? "settings.look.madeForLight" : "settings.look.madeForDark", choices: [...made(mine, false), ...made(theirs, false)] },
  ].filter(({ choices }) => choices.length > 0) as readonly ThemeGroup[];
}
