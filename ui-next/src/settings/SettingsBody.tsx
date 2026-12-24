import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CaretRightIcon } from "@phosphor-icons/react/dist/csr/CaretRight";
import { useStore } from "zustand";
import { pressOnce } from "../press/press-once";
import { NARROW_NARROW } from "../shell/sizes";
import { t } from "../strings/strings";
import { showSection, type OpenSettings } from "./open";
import { findSettings } from "./search";
import { sectionOf, SECTIONS } from "./sections";
import { SettingRow } from "./SettingRow";
import { isChanged, present, SETTINGS, type Setting } from "./table";
import { settingsValues, useSettings } from "./values";
import styles from "./SettingsBody.module.css";

// What Settings shows: a section's settings, with those few people need in a fold at its end (SETTINGS-FOLD-01), and the results of the
// search in the place of the sections (SETTINGS-SEARCH-01).

/** How long the setting a way led to stays marked, and how long a highlighted result rests before it shows. */
const MARK_MS = 1_600;
const REST_MS = 120;
/** How long a setting keeps its place while something above it still loads (LEDGER-SET-14). */
const HOLD_MS = 10_000;

const rowOf = (within: HTMLElement | null, id: string): HTMLElement | null => within?.querySelector<HTMLElement>(`[data-tb-setting="${id}"]`) ?? null;

/** Brings a setting into view: one taller than the view by its top, a shorter one in the middle. */
function reveal(row: HTMLElement): void {
  const page = row.closest<HTMLElement>("[data-tb-page]")?.parentElement;
  row.scrollIntoView({ block: page && row.offsetHeight > page.clientHeight ? "start" : "center" });
}

export function SectionBody({ section, go, onReady }: { readonly section: string; readonly go: OpenSettings["go"]; readonly onReady: () => void }) {
  const settings = useMemo(() => SETTINGS.filter(setting => sectionOf(setting.id) === section), [section]);
  useEffect(onReady, [onReady]);
  return <SettingsList section={section} settings={settings} go={go} />;
}

/** A section's settings in their order, the fold last. */
export function SettingsList({ section, settings: all, go }: { readonly section: string; readonly settings: readonly Setting[]; readonly go: OpenSettings["go"] }) {
  const list = useRef<HTMLDivElement>(null);
  const values = useSettings(shown => shown);
  const settings = present(all, values);
  const more = settings.filter(setting => setting.place === "more");
  const failed = useStore(settingsValues.store, state => state.failed);
  const changed = more.filter(setting => isChanged(setting, values)).length;
  const [opened, setOpened] = useState(false);
  const wanted = go !== null && more.some(setting => setting.id === go.setting);
  const unfolded = opened || wanted || more.some(setting => failed[setting.id]);
  const [marked, setMarked] = useState<string | null>(null);

  useLayoutEffect(() => {
    const row = go && rowOf(list.current, go.setting);
    if (!row) return;
    // The fold a way opened stays open until the section is left.
    if (wanted) setOpened(true);
    setMarked(go.setting);
    reveal(row);
    if (go.focus) row.querySelector<HTMLElement>('[data-tb="settings.control"], button, input, textarea')?.focus({ preventScroll: true });
    const timer = setTimeout(() => setMarked(null), MARK_MS);
    // What is read later and comes above it must not push it away, until the person moves the view or works in it.
    const page = list.current!.parentElement!;
    const at = row.getBoundingClientRect().top;
    const watcher = new ResizeObserver(() => { page.scrollTop += row.getBoundingClientRect().top - at; });
    for (const child of list.current!.children) watcher.observe(child);
    const stop = (): void => {
      watcher.disconnect();
      for (const name of ["wheel", "pointerdown", "keydown"]) page.removeEventListener(name, stop);
    };
    for (const name of ["wheel", "pointerdown", "keydown"]) page.addEventListener(name, stop, { passive: true });
    const held = setTimeout(stop, HOLD_MS);
    return () => {
      clearTimeout(timer);
      clearTimeout(held);
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Once for each way into a setting.
  }, [go]);

  const rows = (some: readonly Setting[]) => some.map(setting => <SettingRow key={setting.id} setting={setting} marked={marked === setting.id} />);
  const Caret = unfolded ? CaretDownIcon : CaretRightIcon;
  return (
    <div ref={list} className={styles.rows} data-tb-page={section}>
      {rows(settings.filter(setting => setting.place === "first"))}
      {more.length > 0 && (
        <>
          <button type="button" className={styles.more} data-tb="settings.more" data-tb-changed={changed} aria-expanded={unfolded} onClick={pressOnce(() => {
            if (wanted) showSection(section);
            setOpened(!unfolded);
          })}>
            <Caret aria-hidden="true" focusable="false" />
            {changed > 0 ? t("settings.more.changed", { count: changed }) : t("settings.more")}
          </button>
          {unfolded && rows(more)}
        </>
      )}
    </div>
  );
}

export function RailResults({ query, index, onIndex, enter, onEntered }: {
  readonly query: string;
  readonly index: number;
  readonly onIndex: (index: number) => void;
  /** Enter was pressed: the highlighted setting takes the keyboard. */
  readonly enter: boolean;
  readonly onEntered: () => void;
}) {
  const values = useSettings(shown => shown);
  const found = useMemo(() => findSettings(query, present(SETTINGS, values), SECTIONS), [query, values]);
  const at = Math.min(index, found.length - 1);
  const setting = found[at];
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => { if (at !== index) onIndex(Math.max(0, at)); }, [at, index, onIndex]);
  // The highlighted result shows beside the rail once the highlight rests on it, while the keyboard and the words stay in the field.
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
    if (!setting) return;
    const timer = setTimeout(() => { if (window.innerWidth > NARROW_NARROW) showSection(sectionOf(setting.id), { setting: setting.id, focus: false }); }, REST_MS);
    return () => clearTimeout(timer);
  }, [setting]);
  const into = (chosen: Setting): void => showSection(sectionOf(chosen.id), { setting: chosen.id, focus: true });
  useEffect(() => {
    if (!enter) return;
    onEntered();
    if (setting) into(setting);
  }, [enter, onEntered, setting]);
  if (found.length === 0) return <p className={styles.none} data-tb="settings.noResult" role="status">{t("settings.search.none", { words: query.trim() })}</p>;
  return (
    <>
      <p className={styles.count} role="status">{t("settings.search.count", { count: found.length })}</p>
      <ul ref={list} id="tb-settings-results" className={styles.results} role="listbox" aria-label={t("settings.search")}>
        {found.map((result, position) => (
          <li key={result.id} id={`tb-setting-${String(position)}`} role="option" aria-selected={position === at} data-tb="settings.result" data-tb-setting={result.id}
            onClick={pressOnce(() => into(result))}>
            <span>{t(result.name)}</span>
            <small>{t(SECTIONS.find(section => section.id === sectionOf(result.id))!.name)}</small>
          </li>
        ))}
      </ul>
    </>
  );
}
