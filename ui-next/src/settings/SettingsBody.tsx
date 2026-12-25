import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CaretRightIcon } from "@phosphor-icons/react/dist/csr/CaretRight";
import { useStore } from "zustand";
import { pressOnce } from "../press/press-once";
import { inDesktop } from "../shell/desktop";
import { NARROW_NARROW } from "../shell/sizes";
import { t } from "../strings/strings";
import { Licences, licences } from "./about/Licences";
import { Library } from "./appearance/Library";
import { library } from "./appearance/making";
import { FolderRead } from "./appearance/ThemePick";
import { Changed } from "./changed/Changed";
import { DesktopRead } from "./desktop/Desktop";
import { desktopRead } from "./desktop/held";
import { focusControl } from "./focus";
import { MarkedContext, markOf } from "./marked";
import { ModelsHead } from "./models/Models";
import { showSection, type OpenSettings, type Way } from "./open";
import { Projects } from "./projects/Projects";
import { usePicked } from "./projects/place";
import type { PlaceKey } from "./places";
import { Harnesses } from "./harnesses/Harnesses";
import { UpdateAll } from "./harnesses/install";
import { Held, Untouched } from "./storage/Storage";
import { findSettings } from "./search";
import { CHANGED, sectionOf, SECTIONS } from "./sections";
import { SettingRow } from "./SettingRow";
import { Shortcuts } from "./shortcuts/Shortcuts";
import { isChanged, nameNow, present, rowName, SETTINGS, type Setting } from "./table";
import { settingsValues, useSettings } from "./values";
import styles from "./SettingsBody.module.css";

// What Settings shows: a section's settings, with those few people need in a fold at its end (SETTINGS-FOLD-01), and the results of the
// search in the place of the sections (SETTINGS-SEARCH-01).

/** How long the setting a way led to stays marked, and how long a highlighted result rests before it shows. */
const MARK_MS = 1_600;
const REST_MS = 120;
/** How long a setting keeps its place while something above it still loads (LEDGER-SET-14). */
const HOLD_MS = 10_000;

/** The row a way leads to: in Projects the one of the place it names, which the section may still have to turn to, a harness's own in that harness's row, and among the keys the one of its provider. */
function rowOf(within: HTMLElement, { setting, place, provider }: Way): HTMLElement | null {
  const known = SETTINGS.find(({ id }) => id === setting), name = known ? rowName(known) : setting;
  const harness = known?.of !== undefined && name !== setting ? `[data-tb-harness="${known.of}"]` : "";
  const key = provider ? `[data-tb-provider="${CSS.escape(provider)}"]` : "";
  return within.querySelector<HTMLElement>(place ? `[data-tb-place="${CSS.escape(place)}"] [data-tb-setting="${name}"]` : `[data-tb-setting="${name}"]${harness}${key}`);
}

/** Brings a setting into view: one taller than the view by its top, a shorter one in the middle. */
function reveal(row: HTMLElement): void {
  const page = row.closest<HTMLElement>("[data-tb-page]")?.parentElement;
  row.scrollIntoView({ block: page && row.offsetHeight > page.clientHeight ? "start" : "center" });
}

/** Brings a setting into view, marks it, and gives its control the keyboard when the way wants it there: a control that comes with a read, as it comes. */
function land(row: HTMLElement, list: HTMLElement, focus: boolean, mark: (row: string | null) => void): () => void {
  mark(markOf(row.dataset["tbSetting"]!, row.dataset["tbProvider"]));
  reveal(row);
  const held = document.activeElement;
  const comes = new MutationObserver(() => {
    // The person went on meanwhile, or the control is there.
    if (![held, document.body].includes(document.activeElement) || focusControl(row)) comes.disconnect();
  });
  if (focus && !focusControl(row)) comes.observe(row, { childList: true, subtree: true });
  const timer = setTimeout(() => mark(null), MARK_MS);
  // What is read later and comes above it must not push it away, until the person moves the view or works in it.
  const page = list.parentElement!;
  const at = row.getBoundingClientRect().top;
  const watcher = new ResizeObserver(() => { page.scrollTop += row.getBoundingClientRect().top - at; });
  for (const child of list.children) watcher.observe(child);
  const stop = (): void => {
    watcher.disconnect();
    comes.disconnect();
    for (const name of ["wheel", "pointerdown", "keydown"]) page.removeEventListener(name, stop);
  };
  for (const name of ["wheel", "pointerdown", "keydown"]) page.addEventListener(name, stop, { passive: true });
  const over = setTimeout(stop, HOLD_MS);
  return () => {
    clearTimeout(timer);
    clearTimeout(over);
    stop();
  };
}

// The search and What you changed know the desktop app's own settings too, whichever section opens first.
if (inDesktop()) void desktopRead.read();

export function SectionBody({ section, go, onReady }: { readonly section: string; readonly go: OpenSettings["go"]; readonly onReady: () => void }) {
  const settings = useMemo(() => SETTINGS.filter(setting => sectionOf(setting.id) === section), [section]);
  // The search among other people's themes, and the licences, each stand in their section's place.
  const searches = useStore(library, state => state.open) && section === "appearance", licensed = useStore(licences, state => state.open) && section === "about";
  useEffect(onReady, [onReady]);
  if (searches) return <Library />;
  if (licensed) return <Licences />;
  return section === CHANGED.id ? <Changed /> : <SettingsList section={section} settings={settings} go={go} {...OWN[section]} />;
}
/** What a list of a section's own is given: the row that is marked, and the way that led here. */
export interface ListProps {
  readonly marked: string | null;
  readonly go: Way | null;
}
/** What a section draws beside its settings: over them, between them and the fold, and as its last line. */
interface OwnOfSection {
  readonly Above?: ComponentType;
  readonly List?: ComponentType<ListProps>;
  readonly Last?: ComponentType;
}
const LabsTop = () => <p className={styles.quiet}>{t("settings.labs.top")}</p>;
const OWN: Readonly<Record<string, OwnOfSection>> = { harnesses: { Above: UpdateAll, List: Harnesses }, appearance: { Above: FolderRead }, models: { Above: ModelsHead }, projects: { List: Projects }, shortcuts: { List: Shortcuts }, desktop: { Above: DesktopRead }, storage: { Above: Held, Last: Untouched }, labs: { Above: LabsTop } };

/** A section's settings in their order, the fold last. */
export function SettingsList({ section, settings: all, go, Above, List, Last }: OwnOfSection & {
  readonly section: string;
  readonly settings: readonly Setting[];
  readonly go: OpenSettings["go"];
}) {
  const list = useRef<HTMLDivElement>(null);
  const values = useSettings(shown => shown);
  // A harness's own settings stand in its row, and some others in the row of the setting they belong to.
  const settings = present(all, values).filter(setting => setting.of === undefined && setting.within === undefined);
  const more = settings.filter(setting => setting.place === "more");
  const failed = useStore(settingsValues.store, state => state.failed);
  const changed = more.filter(setting => isChanged(setting, values)).length;
  const [opened, setOpened] = useState(false);
  const wanted = go !== null && more.some(setting => setting.id === go.setting);
  const unfolded = opened || wanted || more.some(setting => failed[setting.id]);
  const [marked, setMarked] = useState<string | null>(null);

  useLayoutEffect(() => {
    if (!go || !list.current) return;
    if (go.place) usePicked.setState({ key: go.place as PlaceKey });
    // The fold a way opened stays open until the section is left.
    if (wanted) setOpened(true);
    const within = list.current;
    const row = rowOf(within, go);
    if (row) return land(row, within, go.focus, setMarked);
    // Its row comes with what the section still reads.
    let leave = (): void => {};
    const waits = new MutationObserver(() => {
      const late = rowOf(within, go);
      if (!late) return;
      waits.disconnect();
      leave = land(late, within, go.focus, setMarked);
    });
    waits.observe(within, { childList: true, subtree: true });
    const held = setTimeout(() => waits.disconnect(), HOLD_MS);
    return () => {
      clearTimeout(held);
      waits.disconnect();
      leave();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Once for each way into a setting.
  }, [go]);

  const rows = (some: readonly Setting[]) => some.map(setting => <SettingRow key={setting.id} setting={setting} marked={marked === rowName(setting)} />);
  const Caret = unfolded ? CaretDownIcon : CaretRightIcon;
  return (
    <MarkedContext.Provider value={marked}>
    <div ref={list} className={styles.rows} data-tb-page={section}>
      {Above && <Above />}
      {rows(settings.filter(setting => setting.place === "first"))}
      {List && <List marked={marked} go={go} />}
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
      {Last && <Last />}
    </div>
    </MarkedContext.Provider>
  );
}

export { ChangedFoot } from "./changed/Changed";
export { Leave } from "./Leave";
export { Editor as Beside } from "./appearance/Editor";

export function RailResults({ query, index, onIndex, enter, onEntered }: {
  readonly query: string;
  readonly index: number;
  readonly onIndex: (index: number) => void;
  /** Enter was pressed: the highlighted setting takes the keyboard. */
  readonly enter: boolean;
  readonly onEntered: () => void;
}) {
  const values = useSettings(shown => shown);
  const found = useMemo(() => findSettings(query, present(SETTINGS, values), SECTIONS, values), [query, values]);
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
            <span>{nameNow(result, values)}</span>
            <small>{t(SECTIONS.find(section => section.id === sectionOf(result.id))!.name)}</small>
            {result.more && <small data-tb-data="">{result.more(values)}</small>}
          </li>
        ))}
      </ul>
    </>
  );
}
