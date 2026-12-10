import { lazy, Suspense, useEffect, useLayoutEffect, useReducer, useRef, useState, type ComponentType, type RefObject } from "react";
import { t, type StringId } from "../../strings/strings";
import { startTimeline, timelineReducer, type TimelineRow } from "./timeline-data";
import { TimelineRowView } from "./TimelineRow";
import styles from "./Timeline.module.css";

// The gallery's virtual list pages (U1-4): the same synthetic timeline of 5,000 rows drawn by each of the three virtual list libraries,
// so a test can measure them against each other. Each library's list is its own chunk, loaded when its page opens, and only in the
// browser: a drawing outside it (the strings check) draws the page's bar alone.
//
// A list knows nothing of how a row looks: the page hands it the row to draw and the class of its scrolling element. So a list's chunk
// holds its library and its own code and imports nothing from the gallery's chunk, which keeps the gallery's chunk the entry of the
// gallery alone, the one kind of chunk whose stylesheet the build's notices can follow (scripts/bundled-notices.mjs).

/** What a page's list does for the page: its scrolling element and the two scrolls the tests ask for. */
export interface TimelineListHandle {
  scroller(): HTMLElement | null;
  /** Shows the row at this index at the top of the list, and stops following the end. */
  scrollToIndex(index: number): void;
  /** Shows the end of the list, and keeps it shown while the last row grows and rows are added. */
  scrollToEnd(): void;
}

export interface TimelineListProps {
  readonly rows: readonly TimelineRow[];
  /** The last change added rows at the top, as a page of history does. */
  readonly prepended: boolean;
  readonly handle: RefObject<TimelineListHandle | null>;
  /** Draws one row. */
  readonly Row: ComponentType<{ readonly row: TimelineRow }>;
  /** The class of the list's scrolling element. */
  readonly className: string | undefined;
}

/** The page's controls, which the tests reach as window.__tbTimeline. */
export interface TimelineDriver extends TimelineListHandle {
  readonly library: string;
  count(): number;
  keyAt(index: number): string | null;
  indexOf(key: string): number;
  /** Adds count older rows at the top. */
  prepend(count: number): void;
  /** Adds a row at the end: a reply, which starts empty, or a tool line. */
  append(kind: "paragraph" | "tool"): void;
  /** Adds the next chars characters of the streamed reply to the last row. */
  stream(chars: number): void;
}

declare global {
  interface Window {
    __tbTimeline?: TimelineDriver;
  }
}

function TimelinePage({ library, titleId, List }: { readonly library: string; readonly titleId: StringId; readonly List: ComponentType<TimelineListProps> }) {
  const [state, dispatch] = useReducer(timelineReducer, undefined, startTimeline);
  const handle = useRef<TimelineListHandle | null>(null);
  const rows = useRef(state.rows);
  const [inBrowser, setInBrowser] = useState(false);

  // The driver reads the rows the page last drew.
  useLayoutEffect(() => {
    rows.current = state.rows;
  }, [state.rows]);

  useEffect(() => {
    setInBrowser(true);
    const driver: TimelineDriver = {
      library,
      count: () => rows.current.length,
      keyAt: index => rows.current[index]?.key ?? null,
      indexOf: key => rows.current.findIndex(row => row.key === key),
      prepend: count => dispatch({ type: "prepend", count }),
      append: kind => dispatch({ type: "append", kind }),
      stream: chars => dispatch({ type: "stream", chars }),
      scroller: () => handle.current?.scroller() ?? null,
      scrollToIndex: index => handle.current?.scrollToIndex(index),
      scrollToEnd: () => handle.current?.scrollToEnd(),
    };
    window.__tbTimeline = driver;
    return () => {
      if (window.__tbTimeline === driver) delete window.__tbTimeline;
    };
  }, [library]);

  return (
    <main className={styles.page} data-tb="timeline" data-tb-library={library}>
      <header className={styles.bar}>
        <h1 className={styles.title}>{t(titleId)}</h1>
        <span className={styles.count}>{t("timeline.rows", { count: state.rows.length })}</span>
      </header>
      {inBrowser && (
        <Suspense fallback={null}>
          <List rows={state.rows} prepended={state.prepended} handle={handle} Row={TimelineRowView} className={styles.scroller} />
        </Suspense>
      )}
    </main>
  );
}

const VirtuaList = lazy(() => import("./VirtuaTimeline"));
const TanstackList = lazy(() => import("./TanstackTimeline"));
const LegendList = lazy(() => import("./LegendTimeline"));

export function VirtuaTimelinePage() {
  return <TimelinePage library="virtua" titleId="gallery.entry.timelineVirtua" List={VirtuaList} />;
}

export function TanstackTimelinePage() {
  return <TimelinePage library="tanstack" titleId="gallery.entry.timelineTanstack" List={TanstackList} />;
}

export function LegendTimelinePage() {
  return <TimelinePage library="legend" titleId="gallery.entry.timelineLegend" List={LegendList} />;
}
