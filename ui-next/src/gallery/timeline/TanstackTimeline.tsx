import { useImperativeHandle, useLayoutEffect, useMemo, useRef } from "react";
import { flushSync } from "react-dom";
import { useVirtualizer, type Virtualizer } from "@tanstack/react-virtual";
import type { TimelineRow, TimelineRowKind } from "./timeline-data";
import type { TimelineListProps } from "./TimelinePage";

// The timeline drawn by TanStack Virtual. It estimates a row it has not drawn by the row's kind and measures it once drawn. Anchored to
// the end, it keeps the row at the top of the view in place when the rows at the edges change (a page of history added at the top),
// and while the view is at the end it stays there as the last row grows and follows rows added after it.
const ESTIMATES: Readonly<Record<TimelineRowKind, number>> = { person: 72, line: 40, paragraph: 190, tool: 30, code: 250 };

/** The keys and kinds of the rows, in order: what the virtualizer's key and estimate functions read. */
interface RowShape {
  readonly keys: readonly string[];
  readonly kinds: readonly TimelineRowKind[];
}

/** The last shape made, with the rows it was made or checked from. */
interface CheckedShape {
  readonly rows: readonly TimelineRow[];
  readonly shape: RowShape;
}

// The shape of these rows. It is the last one while every row keeps its key and kind, as a streamed delta changes a row's words alone,
// and a new one once a row is added, removed or replaced. The same rows are not checked twice.
function shapeOf(last: { current: CheckedShape | null }, rows: readonly TimelineRow[]): RowShape {
  const checked = last.current;
  if (checked?.rows === rows) return checked.shape;
  const kept = checked?.shape;
  const shape =
    kept && kept.keys.length === rows.length && rows.every((row, index) => row.key === kept.keys[index] && row.kind === kept.kinds[index])
      ? kept
      : { keys: rows.map(row => row.key), kinds: rows.map(row => row.kind) };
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

export default function TanstackTimeline({ rows, handle, Row, className }: TimelineListProps) {
  // The virtualizer is one object that changes inside itself, so the compiler's memoizing of what is drawn from it would keep stale
  // rows on screen: this component is left to React's own drawing.
  "use no memo";
  const scroller = useRef<HTMLDivElement>(null);
  // The virtualizer works out what a change of the rows did (rows added at the top or at the end, the row to keep in place) by reading
  // the rows as they were through the key function it was given before the change, also when it has measured a row since and must
  // place the rows again first. So its key and estimate functions read one fixed shape of the rows, and new ones come only with a new
  // shape: functions that read the newest rows would show it the new keys at the old places. A streamed delta keeps the shape and the
  // functions, so it does not make the virtualizer work out every row's place again.
  const checkedShape = useRef<CheckedShape | null>(null);
  const shape = shapeOf(checkedShape, rows);
  const { getItemKey, estimateSize } = useMemo(
    () => ({
      getItemKey: (index: number) => shape.keys[index] ?? index,
      estimateSize: (index: number) => ESTIMATES[shape.kinds[index] ?? "line"],
    }),
    [shape],
  );
  // The virtualizer follows a row added at the end only when it finds its view at the end, and it reads that from how far the
  // scrolling element can still scroll. A row that grew in an earlier drawing of the same frame has already stretched that, before the
  // frame's resize observers let the virtualizer measure the growth, so the virtualizer would count itself away from the end, leave
  // the new row below the view and from then on follow nothing. So before a drawing that changes the last row's key, the list checks
  // whether its view is at the end of the rows as measured, which growth not measured yet does not change, while the scrolling
  // element reads as away from it; if so, it shows the end itself once the drawing is done. Every other drawing is the virtualizer's.
  const lastKey = rows[rows.length - 1]?.key;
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

  // The timeline opens at its end, as a conversation does.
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
    <div ref={scroller} className={className} data-tb="timeline.scroller">
      <div style={{ position: "relative", height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map(item => {
          const row = rows[item.index];
          return row ? (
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
