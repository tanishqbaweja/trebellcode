import { useContext, useRef, useState, type KeyboardEvent } from "react";
import { useStore } from "zustand";
import { saveFile } from "../../app/save-file";
import type { ColourTheme } from "../../appearance/colours";
import { pickOf, themesOf } from "../../appearance/look";
import { formatSize } from "../../format/sizes";
import { pressOnce } from "../../press/press-once";
import { t, type StringId } from "../../strings/strings";
import { MarkedContext } from "../marked";
import type { OwnControl } from "../parts";
import { useSettings } from "../values";
import { answer, bringIn, brought, MOST_BYTES, type Answer, type FileLine } from "./bring";
import { makeTheme, openLibrary } from "./making";
import { deleteTheme, freeName, keepTheme, newThemeId, openedTheme, showTheme } from "./own";
import { ThemeSample } from "./ThemeSample";
import body from "../SettingsBody.module.css";
import styles from "./Appearance.module.css";

// The themes the person made or brought in (SETTINGS-THEMES-01), the ways to get more, and how the files that were brought in went.

const madeFor = ({ appearance }: ColourTheme): StringId => (appearance === "dark" ? "settings.look.madeForDark" : "settings.look.madeForLight");
/** A name a file can have. */
const fileName = (name: string): string => `${name.replace(/[\\/:*?"<>|]+/g, "-").trim() || "theme"}.json`;

function Entry({ theme, themes, used, opened, stop, onOpen }: {
  readonly theme: ColourTheme;
  readonly themes: readonly ColourTheme[];
  readonly used: boolean;
  readonly opened: boolean;
  /** Whether Tab stops here. */
  readonly stop: boolean;
  readonly onOpen: () => void;
}) {
  const row = useRef<HTMLLIElement>(null);
  const { id, name } = theme, panel = `tb-theme-${id}`;
  const act = (hook: string, words: StringId, press: () => void) => <button type="button" className={body.back} data-tb={hook} aria-describedby={`${panel}n`} onClick={pressOnce(press)}>{t(words)}</button>;
  return (
    <li ref={row} data-tb="settings.entry" data-tb-entry={id} data-tb-state={used ? "used" : "kept"}>
      <button type="button" className={styles.entry} aria-expanded={opened} aria-controls={opened ? panel : undefined} tabIndex={stop ? 0 : -1} onClick={pressOnce(onOpen)}>
        <ThemeSample theme={theme} mode={theme.appearance} />
        <span id={`${panel}n`} data-tb-data="">{name}</span>
        <small>{t(madeFor(theme))}</small>
        {used && <small>{t("settings.look.inUse")}</small>}
      </button>
      {opened && (
        <div id={panel} className={styles.acts}>
          {!used && act("settings.themeUse", "settings.look.own.use", () => showTheme(theme))}
          {act("settings.edit", "action.edit", () => makeTheme({ edit: theme }))}
          {act("settings.themeCopy", "settings.look.own.copy", () => {
            const copy = { ...theme, id: newThemeId(), name: freeName(name, themes) };
            keepTheme(copy);
            openedTheme.setState({ id: copy.id });
          })}
          {act("settings.themeSave", "settings.look.own.saveFile", () => {
            const { id: _, from: __, ...file } = theme;
            saveFile(fileName(name), `${JSON.stringify(file, null, 2)}\n`, "application/json");
          })}
          {act("settings.remove", "action.delete", () => {
            // The keyboard goes on in the next theme, else the one before, else on what adds one.
            const entries = [...row.current!.parentElement!.children], at = entries.indexOf(row.current!), next = entries[at + 1] ?? entries[at - 1] ?? row.current!.closest('[data-tb="settings.list"]')!.querySelector('[data-tb="settings.add"]')!;
            (next.querySelector("button") ?? (next as HTMLElement)).focus();
            deleteTheme(theme);
          })}
        </div>
      )}
    </li>
  );
}

const REFUSED: Readonly<Record<NonNullable<FileLine["why"]>, StringId>> = {
  "too-large": "settings.look.file.tooLarge", "not-json": "settings.look.file.notTheme", "no-background": "settings.look.file.noBackground", unreadable: "settings.look.file.unreadable",
};
const ANSWERS: readonly (readonly [Answer, StringId])[] = [["renew", "settings.look.file.renew"], ["both", "settings.look.file.both"], ["skip", "settings.look.file.skip"]];

/** How each file went that was brought in last. One whose theme's name is taken asks what becomes of it. */
function Files({ used }: { readonly used: (theme: ColourTheme) => boolean }) {
  const { lines } = useStore(brought);
  const [rest, setRest] = useState(false);
  const asking = lines.filter(({ state }) => state === "asks");
  if (lines.length === 0) return null;
  return (
    <ul className={styles.files} role="status">
      {lines.map(({ key, file, state, why, theme, missing }) => (
        <li key={key} data-tb="settings.themeFile" data-tb-state={state}>
          {state === "done" ? (
            <>
              {t("settings.look.file.done", { theme: theme!.name })}{missing != null && <> {t("settings.look.file.partMissing", { file: missing })}</>}
              {!used(theme!) && <> <button type="button" className={body.back} data-tb="settings.themeUse" onClick={pressOnce(() => showTheme(theme!))}>{t("settings.look.own.use")}</button></>}
            </>
          ) : state === "asks" ? (
            <>
              <span id={`tb-file-${String(key)}`}>{t("settings.look.file.exists", { theme: theme!.name })}</span>{" "}
              {ANSWERS.map(([how, words]) => <button key={how} type="button" className={body.back} data-tb="settings.themeFileAnswer" data-tb-value={how} aria-describedby={`tb-file-${String(key)}`} onClick={pressOnce(() => void answer(key, how, rest))}>{t(words)}</button>)}
              {asking.length > 1 && key === asking[0]!.key && <label><input type="checkbox" data-tb="settings.themeFileRest" checked={rest} onChange={event => setRest(event.currentTarget.checked)} />{t("settings.look.file.rest")}</label>}
            </>
          ) : (
            <><span data-tb-data="">{file}</span> {state === "refused" && t(REFUSED[why!], { size: formatSize(MOST_BYTES) })}</>
          )}
        </li>
      ))}
    </ul>
  );
}

export function YourThemes({ labelledBy }: OwnControl) {
  const settings = useSettings(shown => shown);
  const themes = themesOf(settings["customThemes"]), picks = [pickOf(settings, "dark"), pickOf(settings, "light")];
  const opened = useStore(openedTheme, state => state.id);
  const marked = useContext(MarkedContext);
  const picker = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  // Which entry Tab comes to: the one the keyboard was on last.
  const [stop, setStop] = useState<string | null>(null);
  const stops = themes.some(({ id }) => id === stop) ? stop : themes[0]?.id;
  const used = ({ id }: ColourTheme): boolean => picks.includes(id);
  const keys = (event: KeyboardEvent<HTMLUListElement>): void => {
    const entries = [...event.currentTarget.querySelectorAll<HTMLElement>(":scope > li > button")], at = entries.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: entries.length - 1 }[event.key];
    if (to === undefined || at < 0) return;
    event.preventDefault();
    entries[Math.max(0, Math.min(entries.length - 1, to))]!.focus();
  };
  const bring = (files: FileList | null): void => { if (files && files.length > 0) void bringIn([...files]); };
  return (
    <div className={styles.own} data-tb="settings.list" data-tb-setting="look.own" data-tb-over={over || undefined}
      onDragOver={event => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false); }}
      onDrop={event => {
        event.preventDefault();
        setOver(false);
        bring(event.dataTransfer.files);
      }}>
      {themes.length === 0 ? <p className={body.quiet} data-tb="settings.empty">{t("settings.look.own.none")}</p> : (
        <ul aria-labelledby={labelledBy} onKeyDown={keys} onFocus={event => setStop((event.target as HTMLElement).closest<HTMLElement>("[data-tb-entry]")?.dataset["tbEntry"] ?? null)}>
          {themes.map(theme => <Entry key={theme.id} theme={theme} themes={themes} used={used(theme)} opened={opened === theme.id} stop={stops === theme.id} onOpen={() => openedTheme.setState({ id: opened === theme.id ? null : theme.id })} />)}
        </ul>
      )}
      <Files used={used} />
      <div className={styles.ways}>
        <button type="button" data-tb="settings.add" onClick={pressOnce(() => makeTheme({}))}>{t("settings.look.own.make")}</button>
        <button type="button" data-tb="settings.themeFiles" onClick={pressOnce(() => picker.current!.click())}>{t("settings.look.own.files")}</button>
        <span data-tb-setting="look.library" data-tb-marked={marked === "look.library" || undefined}><button type="button" data-tb="settings.libraryOpen" onClick={pressOnce(openLibrary)}>{t("settings.look.library")}</button></span>
        <input ref={picker} type="file" multiple hidden accept=".json,.jsonc,application/json" onChange={event => {
          bring(event.currentTarget.files);
          // The same file picked again is read again.
          event.currentTarget.value = "";
        }} />
      </div>
    </div>
  );
}
