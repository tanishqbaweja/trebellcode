import { useImperativeHandle, useLayoutEffect, useMemo, useRef, type ComponentType, type RefObject } from "react";
import { flushSync } from "react-dom";
import { useVirtualizer, type Virtualizer } from "@tanstack/react-virtual";

// The virtual list the conversation draws its rows in, TanStack Virtual, picked by U1-4's measurements (docs/ui-spec/notes/virtual-list.md).
// Only the rows near the view are drawn, each under its own key. It estimates a row it has not drawn from what the row is and measures
// it once drawn, keeping measured heights by key. Anchored to the end, it keeps the row at the top of the view in place when the rows at
// the edges change (a page of history added at the top), and while the view is at the end it stays there as the last row grows and
// follows rows added after it. The gallery's long timeline and the conversation both draw in it.

/** What the list does for its page: its scrolling element, the two scrolls tests ask for, and a change drawn at once. */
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
}

export interface VirtualListProps<Row> {
  readonly rows: readonly Row[];
  /** A row's key: the same from the row's first frame to its last. A row whose key changes is a new row. */
  readonly rowKey: (row: Row) => string;
  /** What a row is, for its estimate: a row that becomes another kind under its key is estimated again. */
  readonly rowKind: (row: Row) => string;
  /** A row's height until it is drawn and measured, worked out once, when the row comes into the list or changes its kind. */
  readonly estimate: (row: Row) => number;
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

/** The last shape made, with the rows it was made or checked from. */
interface CheckedShape<Row> {
  readonly rows: readonly Row[];
  readonly shape: RowShape;
}

// The shape of these rows. It is the last one while every row keeps its key and kind, as a streamed delta changes a row's words alone,
// and a new one once a row is added, removed or replaced, with the estimates of the rows it kept. The same rows are not checked twice.
function shapeOf<Row>(last: { current: CheckedShape<Row> | null }, rows: readonly Row[], props: VirtualListProps<Row>): RowShape {
  const checked = last.current;
  if (checked?.rows === rows) return checked.shape;
  const kept = checked?.shape;
  const keys = rows.map(props.rowKey);
  const kinds = rows.map(props.rowKind);
  let shape: RowShape;
  if (kept && kept.keys.length === keys.length && keys.every((key, index) => key === kept.keys[index] && kinds[index] === kept.kinds[index])) shape = kept;
  else {
    const held = new Map<string, number>();
    kept?.keys.forEach((key, index) => held.set(`${key}\n${kept.kinds[index] ?? ""}`, kept.sizes[index] ?? 0));
    const sizes = rows.map((row, index) => held.get(`${keys[index] ?? ""}\n${kinds[index] ?? ""}`) ?? props.estimate(row));
    shape = { keys, kinds, sizes };
  }
  last.current = { rows, shape };
  return shape;
}

/**
 * Whether the view is at the end of the rows as the virtualizer has measured them while the scrolling element reads as away from the
 * end: the mark of growth drawn but not measured yet.
 */
function endHiddenByGrowth(virtualizer: Virtualizer<HTMLDivElement, Element>): boolean {
  const threshold = virtualizer.options.scrollEndThreshold;
  const fromMeasuredEnd = virtualizer.getTotalSize() - (virtualizer.scrollRect?.height ?? 0) - (virtualizer.scrollOffset ?? 0);
  return fromMeasuredEnd <= threshold && !virtualizer.isAtEnd(threshold);
}

export function VirtualList<Row>(props: VirtualListProps<Row>) {
  // The virtualizer is one object that changes inside itself, so memoizing what is drawn from it would keep stale rows on screen: this
  // component is left to React's own drawing. The React Compiler skips it anyway, as it knows useVirtualizer cannot be memoized safely
  // (the virtual list's note), and this says so where it is read.
  "use no memo";
  const { rows, handle, Row, className, hook } = props;
  const scroller = useRef<HTMLDivElement>(null);
  // The virtualizer works out what a change of the rows did (rows added at the top or at the end, the row to keep in place) by reading
  // the rows as they were through the key function it was given before the change, also when it has measured a row since and must
  // place the rows again first. So its key and estimate functions read one fixed shape of the rows, and new ones come only with a new
  // shape: functions that read the newest rows would show it the new keys at the old places. A streamed delta keeps the shape and the
  // functions, so it does not make the virtualizer work out every row's place again.
  const checkedShape = useRef<CheckedShape<Row> | null>(null);
  const shape = shapeOf(checkedShape, rows, props);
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
  const earlier = useRef<Virtualizer<HTMLDivElement, Element> | null>(null);
  const showEnd = useRef(false);
  const lastKeyChanges = drawnLastKey.current !== undefined && lastKey !== drawnLastKey.current;
  showEnd.current = lastKeyChanges && earlier.current !== null && endHiddenByGrowth(earlier.current);
  const virtualizer = useVirtualizer({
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
  }));

  // The list opens at its end, as a conversation does.
  useLayoutEffect(() => {
    virtualizer.scrollToEnd();
  }, [virtualizer]);

  // After every drawing, once the virtualizer has done its own part of it: the end the check above asked for.
  useLayoutEffect(() => {
    drawnLastKey.current = lastKey;
    if (!showEnd.current) return;
    showEnd.current = false;
    virtualizer.scrollToEnd();
  });

  return (
    <div ref={scroller} className={className} data-tb={hook}>
      <div style={{ position: "relative", height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map(item => {
          const row = rows[item.index];
          return row !== undefined ? (
            <div
              key={item.key}
              ref={virtualizer.measureElement}
              data-index={item.index}
              style={{ position: "absolute", top: 0, left: 0, width: "100%", transform: `translateY(${item.start}px)` }}
            >
              <Row row={row} />
            </div>
          ) : null;
        })}
      </div>
    </div>
  );
}
