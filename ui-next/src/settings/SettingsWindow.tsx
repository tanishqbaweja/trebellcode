import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { createPortal, flushSync } from "react-dom";
import { CaretLeftIcon } from "@phosphor-icons/react/dist/csr/CaretLeft";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import { useStore } from "zustand";
import { backToClassic } from "../app/desktop-ui";
import { lazyPart } from "../app/lazy-part";
import { showModalAtCaret } from "../keys/focus";
import { ignorePressRest, pressOnce } from "../press/press-once";
import { NARROW_NARROW } from "../shell/sizes";
import { useWindowWidth } from "../sidebar/layout";
import { t } from "../strings/strings";
import { closeSettings, lastSection, settingsWindow, showSection, type OpenSettings } from "./open";
import { CHANGED, SECTIONS } from "./sections";
import styles from "./SettingsWindow.module.css";

// Settings, a large window over the view (LAYOUT-MODAL-01, SETTINGS-WINDOW-01): the rail with the search and the sections, and the open
// section beside it. The window, its rail and the field that takes the first keys are in the app's first load; what they show comes with
// the settings' own code, and says so in its place when that code cannot be had (LAYOUT-ERROR-03).
let loaded: Promise<typeof import("./SettingsBody")> | null = null;
const body = () => (loaded ??= import("./SettingsBody"));
const Section = lazyPart(async () => ({ default: (await body()).SectionBody }));
const Results = lazyPart(async () => ({ default: (await body()).RailResults }));
const Foot = lazyPart(async () => ({ default: (await body()).ChangedFoot }));
const Leave = lazyPart(async () => ({ default: (await body()).Leave }));
const Beside = lazyPart(async () => ({ default: (await body()).Beside }));

/** A section only passed on the way to another opens nothing. */
const REST_MS = 120;

export function SettingsWindow() {
  const { open, leaving } = useStore(settingsWindow);
  return open && createPortal(<Frame open={open} leaving={leaving !== null} />, document.body);
}

function Frame({ open, leaving }: { readonly open: OpenSettings; readonly leaving: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  // Enter goes into the highlighted result, once the results are there.
  const [enter, setEnter] = useState(false);
  const [state, setState] = useState<"opening" | "failed" | "open">("opening");
  // What stands in the window takes the keyboard only once the window is open.
  const [shown, setShown] = useState(false);
  const onReady = useCallback(() => setState("open"), []);
  useEffect(() => { body().catch(() => setState("failed")); }, []);
  const narrow = useWindowWidth() <= NARROW_NARROW;
  // A narrow window that was at its rail and grew has room for the section again.
  const showing = open.section ?? (narrow ? null : lastSection());
  const section = [...SECTIONS, CHANGED].find(each => each.id === showing) ?? null;
  const aside = open.aside !== undefined;
  const showsRail = !aside && (!narrow || showing === null);
  const searching = query.trim().length >= 2;
  const aimed = useRef(open.go !== null);
  useLayoutEffect(() => {
    const close = showModalAtCaret(dialog.current!);
    if (!aimed.current) field.current?.focus({ preventScroll: true });
    setShown(true);
    return close;
  }, []);
  // The keyboard goes from a section in a narrow window back to its place in the rail.
  const back = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (open.section !== null || back.current === null) return;
    rail.current?.querySelector<HTMLElement>(`[data-tb-section="${back.current}"]`)?.focus();
    back.current = null;
  }, [open.section]);
  // A way in one section that leads to another as a whole went with it: the keyboard goes on from that section's name, or in a narrow window from Back.
  useLayoutEffect(() => {
    if (open.section === null || open.go !== null || document.activeElement !== document.body) return;
    dialog.current!.querySelector<HTMLElement>(narrow ? '[data-tb="settings.back"]' : `[data-tb-section="${open.section}"]`)?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Once as the section changes.
  }, [open.section]);

  const rest = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (rest.current !== null) clearTimeout(rest.current); }, []);
  const search = (words: string): void => {
    setQuery(words);
    setIndex(0);
    setEnter(false);
  };
  // At once, so the next key already finds the keyboard in the field: in a narrow window the rail comes back for it first.
  const toSearch = (): void => {
    if (!showsRail) flushSync(() => showSection(null));
    field.current?.focus();
    field.current?.select();
  };
  /** Takes the words of the search away, or else Settings itself (KEYS-LAYER-01). */
  const escape = (): void => {
    ignorePressRest(true);
    if (open.aside) open.aside();
    else if (query === "") closeSettings();
    else {
      search("");
      toSearch();
    }
  };
  const keys = (event: KeyboardEvent<HTMLDialogElement>): void => {
    if (event.nativeEvent.isComposing || event.keyCode === 229 || event.defaultPrevented) return;
    const mod = event.ctrlKey !== event.metaKey && !event.altKey && !event.shiftKey;
    if (mod && event.key.toLowerCase() === "f") {
      // The page's own find would look behind this window too.
      event.preventDefault();
      event.stopPropagation();
      if (!aside) toSearch();
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) escape();
    }
  };
  const fieldKeys = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.nativeEvent.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (searching) setIndex(at => Math.max(0, at + (event.key === "ArrowDown" ? 1 : -1)));
      else if (event.key === "ArrowDown") sections()[0]?.focus();
    } else if (event.key === "Enter" && searching) {
      event.preventDefault();
      if (!event.repeat) setEnter(true);
    }
  };
  const sections = (): HTMLElement[] => [...(rail.current?.querySelectorAll<HTMLElement>('[data-tb="settings.section"]') ?? [])];
  const railKeys = (event: KeyboardEvent<HTMLUListElement>): void => {
    const all = sections(), at = all.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[event.key];
    if (to === undefined || at < 0) return;
    event.preventDefault();
    const next = all[Math.max(0, Math.min(all.length - 1, to))]!;
    next.focus();
    if (rest.current !== null) clearTimeout(rest.current);
    if (!narrow) rest.current = setTimeout(() => showSection(next.dataset["tbSection"]!), REST_MS);
  };
  // A press that began inside the window and ended outside it is a selection, not a wish to close.
  const outside = useRef(false);
  return (
    <dialog ref={dialog} className={aside ? `${styles.window} ${styles.beside}` : styles.window} data-tb="modal.settings" data-tb-layer="dialog" data-tb-state={aside ? "aside" : state} aria-label={t("sidebar.settings")}
      onKeyDown={keys} onCancel={event => { event.preventDefault(); if (event.target === event.currentTarget) escape(); }}
      onPointerDown={(event: PointerEvent) => { outside.current = event.target === event.currentTarget; }}
      onClick={event => { if (outside.current && event.target === event.currentTarget && !aside) pressOnce(() => closeSettings())(event); }}>
      <div className={styles.frame}>
        <div ref={rail} className={styles.rail} hidden={!showsRail}>
          <div className={styles.search}>
            <input ref={field} type="text" data-tb="settings.search" autoComplete="off" spellCheck={false} role="combobox" aria-expanded={searching} aria-controls="tb-settings-results" aria-autocomplete="list"
              aria-activedescendant={searching ? `tb-setting-${String(index)}` : undefined} aria-label={t("settings.search")} placeholder={t("settings.search")} value={query}
              onChange={event => search(event.currentTarget.value)} onKeyDown={fieldKeys} />
            {query !== "" && <button type="button" data-tb="settings.searchClear" aria-label={t("settings.search.clear")} onClick={pressOnce(() => { search(""); field.current?.focus(); })}><XIcon aria-hidden="true" focusable="false" /></button>}
          </div>
          {searching ? (
            <Suspense fallback={null}>
              <Results query={query} index={index} onIndex={setIndex} enter={enter} onEntered={() => setEnter(false)} />
            </Suspense>
          ) : (
            <ul className={styles.sections} onKeyDown={railKeys}>
              {SECTIONS.map(({ id, heading, name }, at) => (
                <li key={id} className={heading === null && SECTIONS[at - 1]?.heading !== null ? styles.apart : undefined}>
                  {heading !== null && SECTIONS[at - 1]?.heading !== heading && <h3 className={styles.heading}>{t(heading)}</h3>}
                  <button type="button" data-tb="settings.section" data-tb-section={id} aria-current={showing === id ? "true" : undefined} tabIndex={(section?.id ?? SECTIONS[0]!.id) === id ? 0 : -1}
                    onClick={pressOnce(() => { if (narrow) back.current = id; showSection(id); })}>{t(name)}</button>
                </li>
              ))}
            </ul>
          )}
          <div className={styles.foot}>
            <Suspense fallback={null}><Foot open={showing === CHANGED.id} onOpen={() => { if (narrow) back.current = CHANGED.id; showSection(CHANGED.id); }} /></Suspense>
          </div>
          <p className={styles.elsewhere}>
            {t("settings.elsewhere")}{" "}
            <a href="/" data-tb="settings.classic" data-tb-action="backToClassic" onClick={pressOnce(event => backToClassic(event))}>{t("dialog.classicSettings.open")}</a>
          </p>
        </div>
        {aside && <Suspense fallback={null}><Beside /></Suspense>}
        {/* One for each section, so that a section opens at its top. */}
        <div key={section?.id} className={styles.page} hidden={section === null || aside}>
          <header className={styles.head}>
            {narrow && <button type="button" className={styles.back} data-tb="settings.back" onClick={pressOnce(() => { back.current = open.section; showSection(null); })}><CaretLeftIcon aria-hidden="true" focusable="false" />{t("action.back")}</button>}
            <h2>{section && t(section.name)}</h2>
            <div id="tb-settings-aside" className={styles.aside} />
            <p>{section && t(section.about)}</p>
          </header>
          {section && shown && !aside && <Suspense fallback={null}><Section key={section.id} section={section.id} go={open.go} onReady={onReady} /></Suspense>}
        </div>
        <button type="button" hidden={aside} className={styles.close} data-tb="modal.close" aria-label={t("modal.close")} title={t("modal.close")} onClick={pressOnce(() => closeSettings())}><XIcon aria-hidden="true" focusable="false" /></button>
        <Suspense fallback={null}>{leaving && <Leave />}</Suspense>
      </div>
    </dialog>
  );
}
