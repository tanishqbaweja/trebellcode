import { useImperativeHandle, useLayoutEffect, useMemo, useRef, type ComponentType, type RefObject } from "react";
import { flushSync } from "react-dom";
import type { Virtualizer } from "@tanstack/react-virtual";
import { useListVirtualizer } from "./virtualizer";

// The virtual list the conversation draws its rows in, TanStack Virtual, picked by U1-4's measurements (docs/ui-spec/notes/virtual-list.md).
// Only the rows near the view are drawn, each under its own key. It estimates a row it has not drawn from what the row is and measures
// it once drawn, keeping measured heights by key. Anchored to the end, it keeps the row at the top of the view in place when the rows at
// the edges change (a page of history added at the top), and while the view is at the end it stays there as the last row grows and
// follows rows added after it. When its own size changes (a narrower or shorter window, a panel docked beside it) a view at the end stays
// at the end, and the page can estimate the rows again for the new width, which keeps the view where it was. The gallery's long timeline
// and the conversation both draw in it. The rows' places and the list's height are written in the page by the list's virtualizer
// (virtualizer.ts), which draws the list again only when the rows it draws change.

/** What the list does for its page: its scrolling element, the two scrolls tests ask for, a change drawn at once, and its estimates. */
export interface VirtualListHandle {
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
  /** Each row's height as the list gives it until it has drawn and measured the row, by the row's key. */
  estimates(): Readonly<Record<string, number>>;
}

export interface VirtualListProps<Row> {
  readonly rows: readonly Row[];
  /** A row's key: the same from the row's first frame to its last. A row whose key changes is a new row. */
  readonly rowKey: (row: Row) => string;
  /** What a row is, for its estimate: a row that becomes another kind under its key is estimated again. */
  readonly rowKind: (row: Row) => string;
  /**
   * A row's height until it is drawn and measured, worked out once, when the row comes into the list or changes its kind. A new estimate
   * function (one for a new width) estimates every row again; a row the list has measured keeps its measured height.
   */
  readonly estimate: (row: Row) => number;
  /** Told the width of the list's scrolling element, less a scrollbar, once it is laid out and each time it changes. */
  readonly onWidth?: ((width: number) => void) | undefined;
  readonly handle?: RefObject<VirtualListHandle | null> | undefined;
  /** Draws one row. */
  readonly Row: ComponentType<{ readonly row: Row }>;
  /** The class of the list's scrolling element. */
  readonly className?: string | undefined;
  /** The scrolling element's data-tb hook. */
  readonly hook: string;
}

/** The keys, kinds and estimates of the rows, in order: what the virtualizer's key and estimate functions read. */
interface RowShape {
  readonly keys: readonly string[];
  readonly kinds: readonly string[];
  readonly sizes: readonly number[];
}

/** The last shape made, with the rows it was made or checked from and the estimate function its sizes came from. */
interface CheckedShape<Row> {
  readonly rows: readonly Row[];
  readonly estimate: (row: Row) => number;
  readonly shape: RowShape;
}

/** Where the view is: at the end of the rows, or on the row at its top, this far into it. */
type ViewPlace = { readonly end: true } | { readonly end: false; readonly key: string; readonly into: number };

/** Whether a shape holds these keys, each with this kind, in this order. */
const sameRows = (shape: RowShape, keys: readonly string[], kinds: readonly string[]): boolean =>
  shape.keys.length === keys.length && keys.every((key, index) => key === shape.keys[index] && kinds[index] === shape.kinds[index]);

// The shape of these rows. It is the last one while every row keeps its key and kind, as a streamed delta changes a row's words alone,
// and a new one once a row is added, removed or replaced, with the estimates of the rows it kept. A new estimate function estimates every
// row again. The same rows are not checked twice.
function shapeOf<Row>(last: { current: CheckedShape<Row> | null }, rows: readonly Row[], props: VirtualListProps<Row>): RowShape {
  const checked = last.current;
  const sameEstimate = checked?.estimate === props.estimate;
  if (checked?.rows === rows && sameEstimate) return checked.shape;
  const kept = checked?.shape;
  const keys = rows.map(props.rowKey);
  const kinds = rows.map(props.rowKind);
  let shape: RowShape;
  if (kept && sameEstimate && sameRows(kept, keys, kinds)) shape = kept;
  else {
    const held = new Map<string, number>();
    if (sameEstimate) kept?.keys.forEach((key, index) => held.set(`${key}\n${kept.kinds[index] ?? ""}`, kept.sizes[index] ?? 0));
    const sizes = rows.map((row, index) => held.get(`${keys[index] ?? ""}\n${kinds[index] ?? ""}`) ?? props.estimate(row));
    shape = { keys, kinds, sizes };
  }
  last.current = { rows, estimate: props.estimate, shape };
  return shape;
}

/**
 * Whether the view is at the end of the rows as the virtualizer has measured them while the scrolling element reads as away from the
 * end: the mark of growth drawn but not measured yet.
 */
function endHiddenByGrowth(virtualizer: Virtualizer<HTMLDivElement, HTMLDivElement>): boolean {
  const threshold = virtualizer.options.scrollEndThreshold;
  const fromMeasuredEnd = virtualizer.getTotalSize() - (virtualizer.scrollRect?.height ?? 0) - (virtualizer.scrollOffset ?? 0);
  return fromMeasuredEnd <= threshold && !virtualizer.isAtEnd(threshold);
}

/** Whether the scrolling element shows the end of what it holds. */
const atEnd = (element: HTMLElement, threshold: number): boolean => element.scrollHeight - element.clientHeight - element.scrollTop <= threshold;

// Where the view is, among the rows as the virtualizer has placed them so far: at the end when it follows the end, else on the row at
// its top. The element's own scroll position is read rather than the virtualizer's, which a scroll it has just written reaches only with
// the scroll's event.
function viewPlace(virtualizer: Virtualizer<HTMLDivElement, HTMLDivElement>, element: HTMLElement | null, followsEnd: boolean): ViewPlace | null {
  if (!element) return null;
  if (followsEnd || atEnd(element, virtualizer.options.scrollEndThreshold)) return { end: true };
  const top = element.scrollTop;
  const item = virtualizer.getVirtualItemForOffset(top);
  return item ? { end: false, key: String(item.key), into: top - item.start } : null;
}

export function VirtualList<Row>(props: VirtualListProps<Row>) {
  // The virtualizer is one object that changes inside itself, so memoizing what is drawn from it would keep stale rows on screen: this
  // component is left to React's own drawing, and this says so where it is read (the virtual list's note).
  "use no memo";
  const { rows, handle, Row, className, hook, onWidth } = props;
  const scroller = useRef<HTMLDivElement>(null);
  const earlier = useRef<Virtualizer<HTMLDivElement, HTMLDivElement> | null>(null);
  // The virtualizer works out what a change of the rows did (rows added at the top or at the end, the row to keep in place) by reading
  // the rows as they were through the key function it was given before the change, also when it has measured a row since and must
  // place the rows again first. So its key and estimate functions read one fixed shape of the rows, and new ones come only with a new
  // shape: functions that read the newest rows would show it the new keys at the old places. A streamed delta keeps the shape and the
  // functions, so it does not make the virtualizer work out every row's place again.
  const checkedShape = useRef<CheckedShape<Row> | null>(null);
  const before = checkedShape.current?.shape ?? null;
  const shape = shapeOf(checkedShape, rows, props);
  // Whether the view follows the end: it was at the end at its last scroll, or is after a drawing. A change of the list's own size can
  // stretch what is below the view before anything scrolls (rows measured taller as the list narrows, before the list learns it got
  // shorter), so the view's place is not read again then but taken from here.
  const followsEnd = useRef(true);
  // The same rows estimated again (a new width) move every row below one whose estimate changed, and the virtualizer keeps the view in
  // place only when rows come or go at the edges. So the list notes where the view is before the virtualizer takes the new estimates,
  // and puts the view back there once they are drawn: at the end, or with the row at its top where it was.
  const reestimated = useRef<ViewPlace | null>(null);
  if (before !== null && shape !== before && sameRows(before, shape.keys, shape.kinds) && earlier.current) {
    reestimated.current = viewPlace(earlier.current, scroller.current, followsEnd.current);
  }
  const { getItemKey, estimateSize } = useMemo(
    () => ({
      getItemKey: (index: number) => shape.keys[index] ?? index,
      estimateSize: (index: number) => shape.sizes[index] ?? 40,
    }),
    [shape],
  );
  // The virtualizer follows a row added at the end only when it finds its view at the end, and it reads that from how far the
  // scrolling element can still scroll. A row that grew in an earlier drawing of the same frame has already stretched that, before the
  // frame's resize observers let the virtualizer measure the growth, so the virtualizer would count itself away from the end, leave
  // the new row below the view and from then on follow nothing. So before a drawing that changes the last row's key, the list checks
  // whether its view is at the end of the rows as measured, which growth not measured yet does not change, while the scrolling
  // element reads as away from it; if so, it shows the end itself once the drawing is done. Every other drawing is the virtualizer's.
  const lastKey = shape.keys[shape.keys.length - 1];
  const drawnLastKey = useRef<string | undefined>(undefined);
  const showEnd = useRef(false);
  const lastKeyChanges = drawnLastKey.current !== undefined && lastKey !== drawnLastKey.current;
  showEnd.current = lastKeyChanges && earlier.current !== null && endHiddenByGrowth(earlier.current);
  // A row measured at a new size, or a scroll, moves the rows and the list's height in the page itself, and the list draws again only
  // when the rows it draws change (those in view and the overscan around them): a reply growing as it streams costs its own commit a
  // frame, where a drawing of the list for each measurement, each scroll to the end and each start and stop of scrolling nearly doubled
  // the commits (PERF-P2).
  const virtualizer = useListVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    getItemKey,
    estimateSize,
    overscan: 4,
    anchorTo: "end",
    followOnAppend: true,
  });
  earlier.current = virtualizer;

  useImperativeHandle(handle, () => ({
    scroller: () => scroller.current,
    scrollToIndex: index => virtualizer.scrollToIndex(index, { align: "start" }),
    scrollToEnd: () => virtualizer.scrollToEnd(),
    drawNow: change => flushSync(change),
    estimates: () => {
      const held = checkedShape.current?.shape;
      return Object.fromEntries((held?.keys ?? []).map((key, index) => [key, held?.sizes[index] ?? 0]));
    },
  }));

  // The list opens at its end, as a conversation does.
  useLayoutEffect(() => {
    virtualizer.scrollToEnd();
  }, [virtualizer]);

  // After every drawing, once the virtualizer has done its own part of it: the end the check above asked for, or the view put back
  // where it was before the rows were estimated again.
  useLayoutEffect(() => {
    drawnLastKey.current = lastKey;
    if (scroller.current && atEnd(scroller.current, virtualizer.options.scrollEndThreshold)) followsEnd.current = true;
    const place = reestimated.current;
    reestimated.current = null;
    if (showEnd.current || place?.end) {
      showEnd.current = false;
      virtualizer.scrollToEnd();
      return;
    }
    if (!place) return;
    const index = shape.keys.indexOf(place.key);
    const start = index < 0 ? undefined : virtualizer.getOffsetForIndex(index, "start")?.[0];
    const top = scroller.current?.scrollTop;
    if (start !== undefined && top !== undefined && Math.abs(start + place.into - top) >= 1) virtualizer.scrollToOffset(start + place.into);
  });

  // The list's own size. A view that follows the end stays at the end when the list changes size, where the browser would keep its
  // distance from the top instead and so leave the end below the view; and each new width goes to onWidth. Each scroll says again
  // whether the view follows the end.
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const threshold = virtualizer.options.scrollEndThreshold;
    let width = 0;
    const resized = (): void => {
      if (followsEnd.current && !atEnd(element, threshold)) virtualizer.scrollToEnd();
      if (element.clientWidth > 0 && element.clientWidth !== width) {
        width = element.clientWidth;
        onWidth?.(width);
      }
    };
    const scrolled = (): void => {
      followsEnd.current = atEnd(element, threshold);
    };
    resized();
    const observer = new ResizeObserver(resized);
    observer.observe(element);
    element.addEventListener("scroll", scrolled, { passive: true });
    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", scrolled);
    };
  }, [virtualizer, onWidth]);

  return (
    <div ref={scroller} className={className} data-tb={hook}>
      {/* The virtualizer gives this element its height and each row its place (virtualizer.ts), so neither is in their style. */}
      <div ref={virtualizer.containerRef} style={{ position: "relative" }}>
        {virtualizer.getVirtualItems().map(item => {
          const row = rows[item.index];
          return row !== undefined ? (
            <div key={item.key} ref={virtualizer.measureElement} data-index={item.index} style={{ position: "absolute", top: 0, left: 0, width: "100%" }}>
              <Row row={row} />
            </div>
          ) : null;
        })}
      </div>
    </div>
  );
}
