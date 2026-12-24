import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CaretRightIcon } from "@phosphor-icons/react/dist/csr/CaretRight";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { useProjects } from "../app/projects";
import { selectFeedRecords, selectThreadList, selectThreadOrder, useTrebellStore } from "../store/store";
import { useRegionDraw } from "../perf";
import { pressOnce } from "../press/press-once";
import { t, type StringId } from "../strings/strings";
import { drawnRange, entryOffsets, scrollToShow } from "./drawn";
import { RowMenu, menuHasItem, type MenuAnchor } from "./RowMenu";
import { listEntries, sidebarSections, threadCount, type SidebarSection } from "./sections";
import styles from "./Sidebar.module.css";
import { SidebarRow } from "./SidebarRow";
import { menuActions, type MenuAction, type SidebarSource } from "./source";

// The thread list (SIDEBAR-LIST-01): the heading "Threads" with how many threads the list holds, then the sections, each under its name
// and its count, a press on a heading folding or opening it. Only the entries within a view's height of the visible part are drawn, each
// placed by its known height, so a list of thousands scrolls as one of ten and End reaches the last thread at once. ArrowUp and ArrowDown
// move the keyboard to the row or heading before or after, Home and End to the first and the last, drawing it first when it is not drawn
// yet; ArrowLeft folds a heading and ArrowRight opens it (SIDEBAR-KEYS-01). Until the list has answered it shows its still placeholder,
// and a read that failed says so with Retry (SIDEBAR-EMPTY-01).

const numbers = new Intl.NumberFormat("en-US");

const SECTION_NAMES: Readonly<Record<Exclude<SidebarSection["kind"], "named">, StringId>> = {
  pinned: "sidebar.section.pinned",
  general: "sidebar.section.general",
  active: "sidebar.section.active",
  snoozed: "sidebar.section.snoozed",
  settled: "sidebar.section.settled",
};

/** The heights the list places its entries by, read from the tokens once the list is in the page: a row, a heading. */
interface Heights {
  readonly row: number;
  readonly heading: number;
}
const DRAWN_HEIGHTS: Heights = { row: 32, heading: 28 };

function tokenHeight(element: Element, name: string, fallback: number): number {
  const value = parseFloat(getComputedStyle(element).getPropertyValue(name));
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

/** Whether the person asked for reduced motion: then no mark pulses (PRIN-MOTION-01). */
function watchMotion(changed: () => void): () => void {
  const media = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  media?.addEventListener("change", changed);
  document.addEventListener("visibilitychange", changed);
  return () => {
    media?.removeEventListener("change", changed);
    document.removeEventListener("visibilitychange", changed);
  };
}
const motionAllowed = (): boolean => document.visibilityState !== "hidden" && !(typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

/** The open row menu: the thread it is for and where it opened. */
interface OpenMenu {
  readonly threadId: string;
  readonly anchor: MenuAnchor;
}

/** The list's heading, "Threads" and how many threads the list holds. */
export function ThreadsHeading({ source }: { readonly source: SidebarSource }) {
  useRegionDraw("sidebarRenders");
  const order = useTrebellStore(source.store, selectThreadOrder);
  const records = useTrebellStore(source.store, selectFeedRecords);
  const count = useMemo(() => threadCount(sidebarSections(order, records)), [order, records]);
  const { listed } = useTrebellStore(source.store, selectThreadList);
  return (
    <h2 className={styles.threadsHeading}>
      <span>{t("sidebar.threads")}</span>
      {listed ? (
        <span className={styles.count} data-tb="sidebar.count" data-tb-data="">
          {numbers.format(count)}
        </span>
      ) : null}
    </h2>
  );
}

export function SidebarList({ source, shown, query = "" }: { readonly source: SidebarSource; readonly shown: boolean; readonly query?: string }) {
  useRegionDraw("sidebarRenders");
  const { store } = source;
  const projects = useProjects();
  const searching = !!query.trim();
  const order = useTrebellStore(store, selectThreadOrder);
  const records = useTrebellStore(store, selectFeedRecords);
  const folded = useTrebellStore(store, state => state.layout.sidebar.folded);
  const list = useTrebellStore(store, selectThreadList);
  const current = source.useCurrentThread();
  const canPulse = useSyncExternalStore(watchMotion, motionAllowed, () => true);
  const sections = useMemo(() => sidebarSections(order, records), [order, records]);
  const entries = useMemo(() => listEntries(sections, folded, { query, records, projects: projects.state === "ready" ? projects.projects : [] }), [sections, folded, query, records, projects]);
  const [heights, setHeights] = useState<Heights>(DRAWN_HEIGHTS);
  const offsets = useMemo(() => entryOffsets(entries.map(entry => (entry.kind === "row" ? heights.row : heights.heading))), [entries, heights]);
  const scroller = useRef<HTMLDivElement | null>(null);
  const [view, setView] = useState({ top: 0, height: 600 });
  const [menu, setMenu] = useState<OpenMenu | null>(null);
  const menuId = useId();
  const [focused, setFocused] = useState<string | null>(null);
  const previous = useRef(entries);
  const currentIndex = entries.findIndex(entry => entry.kind === "row" && entry.threadId === current);
  const activeIndex = focused ? entries.findIndex(entry => entry.key === focused) : -1;
  const tabIndex = activeIndex >= 0 ? activeIndex : currentIndex >= 0 ? currentIndex : Math.max(0, entries.findIndex(entry => entry.kind === "row"));
  // Where the list was scrolled, kept while the sidebar hides, so it shows the same rows when it shows again (LAYOUT-SHELL-01).
  const keptTop = useRef(0);
  // Show the first match even when the old scroll offset lies beyond the end of the narrowed list.
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0;
    keptTop.current = 0;
    setView(held => held.top ? { ...held, top: 0 } : held);
  }, [query]);
  // The thread whose row is still to be brought into view: the one that became the current one, from wherever it was opened, and once a
  // search that hid the rest of the list is cleared. The list moves as little as that takes, and only once, so a person who scrolls away
  // stays there. A row its own folded section hides is left folded.
  const toShow = useRef<string | null>(null);
  useLayoutEffect(() => {
    toShow.current = searching ? null : current;
  }, [current, searching]);
  useLayoutEffect(() => {
    const element = scroller.current;
    if (toShow.current === null || !element?.clientHeight) return;
    if (currentIndex < 0) {
      if (records[toShow.current]) toShow.current = null;
      return;
    }
    toShow.current = null;
    const top = scrollToShow(offsets, currentIndex, element.scrollTop, element.clientHeight);
    if (top === null) return;
    element.scrollTop = top;
    keptTop.current = top;
    setView({ top, height: element.clientHeight });
  });
  // The open menu as the last draw left it, for the presses that read it between draws.
  const menuNow = useRef<OpenMenu | null>(null);
  // The entry the keyboard goes to once it is drawn.
  const focusNext = useRef<number | null>(null);

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    setHeights({ row: tokenHeight(element, "--row-h", DRAWN_HEIGHTS.row), heading: tokenHeight(element, "--sidebar-heading-h", DRAWN_HEIGHTS.heading) });
    const measure = (): void => {
      if (element.clientHeight === 0) return;
      if (element.scrollTop !== keptTop.current) element.scrollTop = keptTop.current;
      setView(held => (held.height === element.clientHeight && held.top === element.scrollTop ? held : { top: element.scrollTop, height: element.clientHeight }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
    // The list's element is in the page once the list has answered.
  }, [list.listed]);

  useLayoutEffect(() => {
    const index = focusNext.current;
    if (index === null) return;
    const target = scroller.current?.querySelector<HTMLElement>(`[data-tb-entry="${String(index)}"]`);
    if (!target) return;
    focusNext.current = null;
    target.focus({ preventScroll: true });
  });

  // A thread the menu was open for that left the list, or a folded section that hid it, closes the menu.
  const menuRecord = menu ? records[menu.threadId] : undefined;
  useEffect(() => {
    if (menu && !menuRecord) setMenu(null);
  }, [menu, menuRecord]);

  useLayoutEffect(() => {
    menuNow.current = menu;
  }, [menu]);
  const backToRow = useCallback((threadId: string): void => {
    scroller.current?.querySelector<HTMLElement>(`[data-tb="sidebar.row"][data-tb-thread-id="${CSS.escape(threadId)}"]`)?.focus({ preventScroll: true });
  }, []);
  // A right click or the menu key opens the row's menu where it was asked for; the menu button opens it, or closes it when it is open for
  // its row, giving the keyboard back to the row (SIDEBAR-MENU-01).
  const onMenu = useCallback(
    (threadId: string, anchor: MenuAnchor, toggle: boolean) => {
      if (toggle && menuNow.current?.threadId === threadId) {
        menuNow.current = null;
        setMenu(null);
        backToRow(threadId);
        return;
      }
      setMenu({ threadId, anchor });
    },
    [backToRow],
  );

  const goTo = (index: number): void => {
    const element = scroller.current;
    if (!element || index < 0 || index >= entries.length) return;
    const top = scrollToShow(offsets, index, element.scrollTop, element.clientHeight);
    setFocused(entries[index]?.key ?? null);
    const drawn = element.querySelector<HTMLElement>(`[data-tb-entry="${String(index)}"]`);
    focusNext.current = drawn ? null : index;
    drawn?.focus({ preventScroll: true });
    if (top !== null) {
      element.scrollTop = top;
      keptTop.current = top;
      setView({ top, height: element.clientHeight });
    } else setView(held => ({ ...held }));
  };

  // A removed row can take its section heading with it. Find the next surviving thread by id, not its old entry number.
  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = entries;
    if (!shown || !focused || before === entries || activeIndex >= 0) return;
    if (document.activeElement !== document.body && !document.activeElement?.closest('[data-tb="dialog.delete"]')) return;
    const index = before.findIndex(entry => entry.key === focused);
    if (index < 0) return;
    const positions = new Map(entries.map((entry, i) => [entry.key, i]));
    for (const entry of [...before.slice(index + 1), ...before.slice(0, index).reverse()]) {
      const next = positions.get(entry.key);
      if (entry.kind === "row" && next !== undefined) return goTo(next);
    }
    document.querySelector<HTMLElement>('[data-tb="sidebar.search"], [data-tb="sidebar.newThread"]')?.focus();
  }, [entries, activeIndex, focused, shown]);

  const keys = (event: KeyboardEvent<HTMLDivElement>): void => {
    const at = Number((event.target as HTMLElement).getAttribute("data-tb-entry"));
    if (!Number.isInteger(at) || (event.target as HTMLElement).getAttribute("data-tb-entry") === null) return;
    const entry = entries[at];
    let next: number | null = null;
    if (event.key === "ArrowDown") next = Math.min(entries.length - 1, at + 1);
    else if (event.key === "ArrowUp") next = Math.max(0, at - 1);
    else if (event.key === "PageUp" || event.key === "PageDown") {
      const amount = Math.max(1, Math.floor(event.currentTarget.clientHeight / heights.row));
      next = Math.max(0, Math.min(entries.length - 1, at + (event.key === "PageUp" ? -amount : amount)));
    } else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = entries.length - 1;
    else if (!searching && entry?.kind === "heading" && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      event.preventDefault();
      store.getState().setSectionFolded(entry.section.key, event.key === "ArrowLeft");
      return;
    }
    if (next === null || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    goTo(next);
  };

  if (!list.listed && !list.failed) {
    return (
      <div className={styles.placeholder} data-tb="sidebar.placeholder" role="status">
        {t("sidebar.loading")}
      </div>
    );
  }
  if (!list.listed) return <ListFailed source={source} kind="load" />;

  const { start, end } = drawnRange(offsets, view.top, view.height);
  const total = offsets[offsets.length - 1] ?? 0;
  const actionsFor = (threadId: string): readonly MenuAction[] => {
    const record = records[threadId];
    return record ? menuActions(record, true).filter(action => menuHasItem(action) && source.offers(action, record)) : [];
  };

  return (
    <>
      {list.failed ? <ListFailed source={source} kind="refresh" /> : null}
      {entries.length === 0 ? (
        <p className={styles.empty} data-tb={searching ? "sidebar.noMatch" : "sidebar.empty"}>
          {t(searching ? "sidebar.noMatch" : "sidebar.empty")}
        </p>
      ) : null}
      <div
        ref={scroller}
        className={styles.scroller}
        data-tb="sidebar.list"
        tabIndex={tabIndex >= start && tabIndex < end ? -1 : 0}
        onFocus={event => {
          if (event.target === event.currentTarget) goTo(tabIndex);
          else setFocused(entries[Number(event.target.dataset.tbEntry)]?.key ?? null);
        }}
        onBlur={event => {
          // The row still owns focus while its menu or dialog borrows it. A removal can arrive in the same commit as dialog close.
          const next = event.relatedTarget;
          if (next instanceof Element && !event.currentTarget.contains(next) && !next.closest("[data-tb-layer]")) setFocused(null);
        }}
        hidden={entries.length === 0}
        onScroll={event => {
          const element = event.currentTarget;
          if (!shown || element.clientHeight === 0) return;
          keptTop.current = element.scrollTop;
          setView({ top: element.scrollTop, height: element.clientHeight });
        }}
        onKeyDown={keys}
      >
        <div className={styles.space} style={{ height: `${String(total)}px` }}>
          {entries.slice(start, end).map((entry, offset) => {
            const index = start + offset;
            const top = offsets[index] ?? 0;
            if (entry.kind === "heading") {
              const { section } = entry;
              return (
                <button
                  key={entry.key}
                  type="button"
                  className={styles.section}
                  style={{ transform: `translateY(${String(top)}px)` }}
                  data-tb="sidebar.section"
                  data-tb-section={section.kind}
                  {...(section.kind === "named" ? { "data-tb-section-name": section.name ?? "" } : {})}
                  data-tb-entry={index}
                  tabIndex={index === tabIndex ? 0 : -1}
                  aria-expanded={!entry.folded}
                  aria-disabled={searching || undefined}
                  onClick={() => { if (!searching) store.getState().setSectionFolded(section.key, !entry.folded); }}
                >
                  {entry.folded ? <CaretRightIcon className={styles.caret} aria-hidden="true" focusable="false" /> : <CaretDownIcon className={styles.caret} aria-hidden="true" focusable="false" />}
                  {section.kind === "named" ? (
                    <span className={styles.sectionName} data-tb-data="">
                      {section.name}
                    </span>
                  ) : (
                    <span className={styles.sectionName}>{t(SECTION_NAMES[section.kind])}</span>
                  )}
                  <span className={styles.count} data-tb-data="">
                    {numbers.format(section.threadIds.length)}
                  </span>
                </button>
              );
            }
            return (
              <SidebarRow
                key={entry.key}
                source={source}
                threadId={entry.threadId}
                top={top}
                index={index}
                tabStop={index === tabIndex}
                current={entry.threadId === current}
                canPulse={canPulse}
                menuOpen={menu?.threadId === entry.threadId}
                menuId={menuId}
                onMenu={onMenu}
              />
            );
          })}
        </div>
      </div>
      {menu && menuRecord ? (
        <RowMenu
          key={menu.threadId}
          id={menuId}
          record={menuRecord}
          actions={actionsFor(menu.threadId)}
          anchor={menu.anchor}
          onPick={action => {
            const record = menuRecord;
            setMenu(null);
            setFocused(`row:${record.id}`);
            backToRow(record.id);
            source.act(action, record);
          }}
          onClose={back => {
            const { threadId } = menu;
            setMenu(null);
            if (back) backToRow(threadId);
          }}
        />
      ) : null}
    </>
  );
}

/** A read of the list that failed (SIDEBAR-EMPTY-01): the first, which reads "Could not load threads.", or a later one over the list. */
function ListFailed({ source, kind }: { readonly source: SidebarSource; readonly kind: "load" | "refresh" }) {
  const { reading, reason } = useTrebellStore(source.store, selectThreadList);
  return (
    <div className={styles.failed} data-tb="sidebar.listFailed" data-tb-kind={kind} role="alert">
      <span className={styles.failedTitle}>{t(kind === "load" ? "sidebar.loadFailed" : "sidebar.refreshFailed")}</span>
      {reason ? (
        <span className={styles.failedReason} data-tb-data="">
          {reason}
        </span>
      ) : null}
      <button type="button" className={styles.retry} data-tb="sidebar.retry" disabled={reading} onClick={pressOnce(() => source.retryList())}>
        {t(reading ? "sidebar.retrying" : "action.retry")}
      </button>
    </div>
  );
}
