import { useState, useSyncExternalStore } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { useStore } from "zustand";
import { shownLook, shownMode, watchLook } from "../../appearance/appearance";
import type { Mode } from "../../appearance/colours";
import { pickOf } from "../../appearance/look";
import { Picker, type PickerOption } from "../../composer/Picker";
import { t } from "../../strings/strings";
import type { PickControl } from "../parts";
import { useReads } from "../reads";
import { useSettings } from "../values";
import { THEME_OF, themeGroups, themesFolder, type ThemeChoice } from "./themes";
import { ThemeSample } from "./ThemeSample";
import body from "../SettingsBody.module.css";
import styles from "./Appearance.module.css";

// The theme of dark mode and that of light mode (SETTINGS-LOOK-01), each picked from a list with a sample of its colours.

/** Appearance reads the themes folder as it opens, so a theme of it is there to pick and shows as its file is now. */
export function FolderRead() {
  useReads(themesFolder);
  return null;
}

function ThemePick({ mode, off, labelledBy, describedBy, onChange }: PickControl & { readonly mode: Mode }) {
  const settings = useSettings(shown => shown);
  const folder = useStore(themesFolder.store, state => state.answer?.themes);
  const [open, setOpen] = useState(false);
  const [first, ...others] = themeGroups(mode, settings, folder ?? []), pick = pickOf(settings, mode);
  const all = [first!, ...others].flatMap(({ choices }) => choices);
  // One that is not there shows as Trebell, which the row says.
  const used = all.find(({ id }) => id === pick) ?? all[0]!;
  const option = (choice: ThemeChoice): PickerOption => ({
    value: choice.id, checked: choice === used, hook: "settings.option", data: { "data-tb-value": choice.id },
    children: (
      <span className={styles.theme}>
        <ThemeSample theme={choice.theme} mode={mode} />
        <span data-tb-data="">{choice.name}</span>
        {choice === used && <small>{t("settings.look.inUse")}</small>}
      </span>
    ),
  });
  return (
    <Picker hook="settings.control" look={body.picker} labelledBy={`${labelledBy} ${labelledBy}v`} describedBy={describedBy} listName={t(THEME_OF[mode])} open={open} onOpen={setOpen} off={off ? "" : null}
      options={first!.choices.map(option)} after={others.map(({ heading, choices }) => ({ name: t(heading!), heading: t(heading!), options: choices.map(option) }))}
      onPick={next => { onChange(next); return false; }}>
      <ThemeSample theme={used.theme} mode={mode} />
      <span id={`${labelledBy}v`} data-tb-data="">{used.name}</span>
      <CaretDownIcon aria-hidden="true" focusable="false" />
    </Picker>
  );
}
export const DarkPick = (control: PickControl) => <ThemePick mode="dark" {...control} />;
export const LightPick = (control: PickControl) => <ThemePick mode="light" {...control} />;

/** Under a mode's theme: that the other mode shows now, and a picked theme that is gone. */
function ThemeLine({ mode }: { readonly mode: Mode }) {
  const shown = useSyncExternalStore(watchLook, shownMode, () => "dark" as const);
  const gone = useSyncExternalStore(watchLook, shownLook, shownLook)[mode]?.gone;
  return (
    <>
      {shown !== mode && <p data-tb="settings.shownIn">{t(mode === "dark" ? "settings.look.showsInDark" : "settings.look.showsInLight")}</p>}
      {gone !== undefined && <p role="status" data-tb="settings.themeGone">{t("settings.look.gone", { theme: gone })}</p>}
    </>
  );
}
export const DarkLine = () => <ThemeLine mode="dark" />;
export const LightLine = () => <ThemeLine mode="light" />;
