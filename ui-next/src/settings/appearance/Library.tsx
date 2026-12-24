import { useEffect, useRef, useState } from "react";
import { CaretLeftIcon } from "@phosphor-icons/react/dist/csr/CaretLeft";
import { useStore } from "zustand";
import type { ColourTheme } from "../../appearance/colours";
import { pickOf, themesOf } from "../../appearance/look";
import { pressOnce } from "../../press/press-once";
import { t } from "../../strings/strings";
import { ReadFailed, useSlow } from "../read";
import { useSettings } from "../values";
import { showSection } from "../window";
import { addFrom, addThemes, fromLibrary, leaveLibrary, librarySearch, renewAll, renewFrom, searchLibrary, type LibraryItem } from "./open-vsx";
import { library } from "./making";
import { showTheme } from "./own";
import { ThemeSample } from "./ThemeSample";
import body from "../SettingsBody.module.css";
import styles from "./Library.module.css";

// The search among the themes others made (SETTINGS-LIBRARY-01), in the place of the section. Back leads to the person's own themes again.

/** Typing rests this long before the words are sent. */
const REST_MS = 300;

function Several({ id, themes }: { readonly id: string; readonly themes: readonly ColourTheme[] }) {
  const [without, setWithout] = useState<ReadonlySet<string>>(new Set());
  const picked = themes.filter(theme => !without.has(theme.id));
  return (
    <div className={styles.several}>
      <ul className={body.plain}>
        {themes.map(theme => (
          <li key={theme.id}>
            <label>
              <input type="checkbox" data-tb="settings.libraryTheme" checked={!without.has(theme.id)} onChange={() => setWithout(held => { const next = new Set(held); if (!next.delete(theme.id)) next.add(theme.id); return next; })} />
              <ThemeSample theme={theme} mode={theme.appearance} />
              <span data-tb-data="">{theme.name}</span>
            </label>
          </li>
        ))}
      </ul>
      <button type="button" className={styles.act} data-tb="settings.libraryAddThese" aria-disabled={picked.length === 0 || undefined} onClick={pressOnce(() => { if (picked.length > 0) addThemes(id, picked); })}>{t("settings.look.library.addCount", { count: picked.length })}</button>
    </div>
  );
}

function Item({ item }: { readonly item: LibraryItem }) {
  const { id, name, by, about, downloads, licence, version } = item;
  const settings = useSettings(shown => shown);
  const doing = useStore(librarySearch, state => state.doing[id]);
  const row = useRef<HTMLLIElement>(null);
  const here = fromLibrary(id, themesOf(settings["customThemes"])), older = here.some(({ from }) => from!.version !== version);
  const unused = here.find(theme => pickOf(settings, theme.appearance) !== theme.id), adding = doing?.kind === "adding";
  const label = `tb-library-${id}`;
  // What was pressed goes, and the keyboard with it. It goes on in what stands there now.
  useEffect(() => { if (document.activeElement === document.body) row.current!.querySelector("button")?.focus({ preventScroll: true }); }, [doing?.kind, here.length]);
  return (
    <li ref={row} data-tb="settings.libraryItem" data-tb-theme-id={id} data-tb-state={here.length === 0 ? "new" : older ? "older" : "added"}>
      <div className={styles.item}>
        <div className={styles.words}>
          <p id={label} data-tb-data="">{name}</p>
          <p className={styles.facts}><span>{t("settings.by", { maker: by })}</span><span>{t("settings.look.library.downloads", { count: downloads })}</span>{licence === null ? <span>{t("settings.look.library.noLicence")}</span> : <span data-tb-data="">{licence}</span>}</p>
          {about !== "" && <p className={styles.about} data-tb-data="">{about}</p>}
        </div>
        <div className={styles.acts}>
          {here.length === 0 && doing?.kind !== "several" && <button type="button" className={styles.act} data-tb="settings.libraryAdd" aria-disabled={adding || undefined} aria-describedby={label} onClick={pressOnce(() => { if (!adding) void addFrom(id); })}>{t(adding ? "action.add.doing" : "action.add")}</button>}
          {here.length > 0 && <span className={body.quiet}>{t("settings.added")}</span>}
          {older && doing?.kind !== "asks" && <button type="button" className={styles.act} data-tb="settings.libraryRenew" aria-disabled={adding || undefined} aria-describedby={label} onClick={pressOnce(() => { if (!adding) void renewFrom(id); })}>{t("settings.look.file.renew")}</button>}
          {!older && unused && <button type="button" className={styles.act} data-tb="settings.themeUse" aria-describedby={label} onClick={pressOnce(() => showTheme(unused))}>{t("settings.look.own.use")}</button>}
        </div>
      </div>
      {doing?.kind === "several" && <Several id={id} themes={doing.themes} />}
      {doing?.kind === "asks" && (
        <p role="status" data-tb="settings.libraryEdited">
          {t("settings.look.library.edited", { theme: doing.edited.map(theme => theme.name).join(", ") })}{" "}
          <button type="button" className={body.back} data-tb="settings.libraryRenewIt" onClick={pressOnce(() => renewAll(id, doing.fetched, false))}>{t("settings.look.file.renew")}</button>{" "}
          <button type="button" className={body.back} data-tb="settings.libraryKeepBoth" onClick={pressOnce(() => renewAll(id, doing.fetched, true))}>{t("settings.look.file.both")}</button>
        </p>
      )}
      {doing?.kind === "failed" && <p className={body.failure} role="alert" data-tb="settings.error">{t("settings.look.library.addFailed", { theme: name })} <span data-tb-data="">{doing.reason}</span></p>}
    </li>
  );
}

export function Library() {
  const { found, reading, failed } = useStore(librarySearch);
  const [words, setWords] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const slow = useSlow(reading !== null);
  useEffect(() => {
    field.current!.focus({ preventScroll: true });
    return () => {
      library.setState({ open: false });
      leaveLibrary();
    };
  }, []);
  const first = useRef(true);
  useEffect(() => {
    // The most popular are read as the search opens, and typed words once they rest.
    const timer = setTimeout(() => void searchLibrary(words.trim()), first.current ? 0 : REST_MS);
    first.current = false;
    return () => clearTimeout(timer);
  }, [words]);
  const state = failed !== null ? "failed" : found === null ? "reading" : found.themes.length === 0 ? "none" : found.words === "" ? "popular" : "results";
  return (
    <div className={body.rows} data-tb="settings.library" data-tb-state={state} data-tb-page="appearance">
      <button type="button" className={styles.back} data-tb="settings.libraryBack" onClick={pressOnce(() => {
        library.setState({ open: false });
        showSection("appearance", { setting: "look.library", focus: true });
      })}><CaretLeftIcon aria-hidden="true" focusable="false" />{t("action.back")}</button>
      <h3 className={styles.name}>{t("settings.look.library")}</h3>
      <p className={body.quiet}>{t("settings.look.library.from")}</p>
      <input ref={field} type="text" className={styles.field} data-tb="settings.libraryField" autoComplete="off" spellCheck={false} aria-label={t("settings.look.library.field")} placeholder={t("settings.look.library.field")} value={words} onChange={event => setWords(event.currentTarget.value)} />
      {failed !== null && <ReadFailed words={t("settings.look.library.failed")} reason={failed} reading={reading !== null} onRetry={() => void searchLibrary(words.trim())} />}
      {state === "none" && <p className={body.quiet} role="status">{t("settings.look.library.none", { words: found!.words })}</p>}
      {state === "popular" && <h4 className={body.group}>{t("settings.look.library.popular")}</h4>}
      {found && found.themes.length > 0 && <ul className={styles.items} aria-busy={reading === "first" && slow ? true : undefined}>{found.themes.map(item => <Item key={item.id} item={item} />)}</ul>}
      {found?.next != null && <button type="button" className={styles.act} data-tb="settings.libraryMore" aria-disabled={reading !== null || undefined} onClick={pressOnce(() => { if (reading === null) void searchLibrary(found.words, true); })}>{t("settings.showMore")}</button>}
    </div>
  );
}
