import { createStore } from "zustand/vanilla";
import { offerUndo } from "../../app/undo";
import type { ColourTheme, Mode } from "../../appearance/colours";
import { themesOf, withPick } from "../../appearance/look";
import { t } from "../../strings/strings";
import { settingsValues, type Making, type Settings } from "../values";
import { THEME_OF } from "./themes";

// The person's own themes (SETTINGS-THEMES-01), kept with the settings as the classic UI keeps them. Each change is worked out from the list as
// it is when it is sent, so what another window or the last change did to another theme stays.

const LIST = "look.own";
const listOf = (settings: Settings): readonly Settings[] => (Array.isArray(settings["customThemes"]) ? (settings["customThemes"] as readonly Settings[]) : []);
const shown = (): Settings => settingsValues.store.getState().shown ?? {};
export const ownThemes = (): readonly ColourTheme[] => themesOf(shown()["customThemes"]);
const save = (patch: Making, fails?: Parameters<typeof settingsValues.saveAll>[0][number]["fails"]): void => settingsValues.saveAll([{ id: LIST, patch, name: "settings.look.group.yours", fails }]);

export const newThemeId = (): string => `custom-${crypto.randomUUID()}`;
/** A name none of the themes has yet: "Evening", then "Evening 2". */
export function freeName(name: string, themes: readonly Pick<ColourTheme, "name">[]): string {
  const has = new Set(themes.map(theme => theme.name.toLowerCase()));
  for (let number = 1; ; number++) {
    const free = number === 1 ? name : `${name} ${String(number)}`;
    if (!has.has(free.toLowerCase())) return free;
  }
}

/** Keeps a theme: one that is there in its place, a new one after the others. pick: the mode it shows for from now on. */
export function keepTheme(theme: ColourTheme, pick: Mode | null = null): void {
  save(settings => {
    const list = listOf(settings);
    return {
      customThemes: list.some(({ id }) => id === theme.id) ? list.map(each => (each["id"] === theme.id ? theme : each)) : [...list, theme],
      ...(pick ? { nextUi: { themes: withPick(settings, pick, theme.id) } } : {}),
    };
  });
}
/** Shows a theme for the mode it was made for. */
export const showTheme = ({ id, appearance }: ColourTheme): void =>
  settingsValues.save(`look.${appearance}`, settings => ({ nextUi: { themes: withPick(settings, appearance, id) } }), THEME_OF[appearance]);

/** Takes a theme away at once and offers to bring it back to its place. A mode that shows it goes on naming it, so it shows there again then, unless another was picked. */
export function deleteTheme({ id, name }: ColourTheme): void {
  const list = listOf(shown()), at = list.findIndex(theme => theme["id"] === id), theme = list[at];
  if (!theme) return;
  save(settings => ({ customThemes: listOf(settings).filter(each => each["id"] !== id) }));
  offerUndo(t("settings.look.own.deleted", { theme: name }), () => save(settings => {
    const others = listOf(settings).filter(each => each["id"] !== id);
    return { customThemes: [...others.slice(0, at), theme, ...others.slice(at)] };
  }, { id: "settings.look.own.undoFailed", values: { theme: name } }));
}

/** The theme whose entry stands open in the list. */
export const openedTheme = createStore<{ readonly id: string | null }>(() => ({ id: null }));
