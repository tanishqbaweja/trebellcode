import { lazy, Suspense, useEffect, useLayoutEffect, useReducer, useRef, useState, type ComponentType, type RefObject } from "react";
import { t } from "../../strings/strings";
import { startTimeline, timelineReducer, type TimelineRow } from "./timeline-data";
import { TimelineRowView } from "./TimelineRow";
import styles from "./Timeline.module.css";

// The gallery's virtual timeline (U1-4): a synthetic timeline of 5,000 rows of very different heights, drawn by the virtual list the
// conversation is to use, TanStack Virtual, picked against two others by the measurements in docs/ui-spec/notes/virtual-list.md. Its
// e2e (ui-next/e2e/virtual-timeline.spec.js) keeps the page working and holds what the list was picked for. The list is a chunk of its
// own, loaded when the page opens, and only in the browser: a drawing outside it (the strings check) draws the page's bar alone.
//
// The list knows nothing of how a row looks: the page hands it the row to draw and the class of its scrolling element. So the list's
// chunk holds its library and its own code and imports nothing from the gallery's chunk, which keeps the gallery's chunk the entry of
// the gallery alone, the one kind of chunk whose stylesheet the build's notices can follow (scripts/bundled-notices.mjs). For the same
// reason the gallery's chunk imports nothing the list's chunk imports and the app's entry does not, such as React DOM's main module,
// which the list's library imports and the entry does not (it imports react-dom/client): a module both chunks import would be put in
// the gallery's chunk and handed from there to the list's.
// So the drawing at once the tests ask for (drawNow) is the list's to do.

/** What the page's list does for the page: its scrolling element, the two scrolls the tests ask for, and a change drawn at once. */
export interface TimelineListHandle {
  scroller(): HTMLElement | null;
  /** Shows the row at this index at the top of the list, and stops following the end. */
  scrollToIndex(index: number): void;
  /** Shows the end of the list, and keeps it shown while the last row grows and rows are added. */
  scrollToEnd(): void;
  /**
   * Makes the changes change asks for and draws them before it returns (React DOM's flushSync), so changes made in two calls are two
   * drawings, as those of two messages handled one after the other between two frames are.
   */
  drawNow(change: () => void): void;
}

export interface TimelineListProps {
  readonly rows: readonly TimelineRow[];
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

const LIBRARY = "tanstack";
const TimelineList = lazy(() => import("./TanstackTimeline"));

export function TimelineGalleryPage() {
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
      library: LIBRARY,
      count: () => rows.current.length,
      keyAt: index => rows.current[index]?.key ?? null,
      indexOf: key => rows.current.findIndex(row => row.key === key),
      prepend: count => dispatch({ type: "prepend", count }),
      append: kind => dispatch({ type: "append", kind }),
      stream: chars => dispatch({ type: "stream", chars }),
      scroller: () => handle.current?.scroller() ?? null,
      scrollToIndex: index => handle.current?.scrollToIndex(index),
      scrollToEnd: () => handle.current?.scrollToEnd(),
      // Before the list has loaded there is nothing to draw at once, and the change is made as any other.
      drawNow: change => (handle.current ? handle.current.drawNow(change) : change()),
    };
    window.__tbTimeline = driver;
    return () => {
      if (window.__tbTimeline === driver) delete window.__tbTimeline;
    };
  }, []);

  return (
    <main className={styles.page} data-tb="timeline" data-tb-library={LIBRARY}>
      <header className={styles.bar}>
        <h1 className={styles.title}>{t("gallery.entry.timeline")}</h1>
        <span className={styles.count}>{t("gallery.timeline.rows", { count: state.rows.length })}</span>
      </header>
      {inBrowser && (
        <Suspense fallback={null}>
          <TimelineList rows={state.rows} handle={handle} Row={TimelineRowView} className={styles.scroller} />
        </Suspense>
      )}
    </main>
  );
}
