import { useCallback, useImperativeHandle, useLayoutEffect, useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { TimelineRowKind } from "./timeline-data";
import type { TimelineListProps } from "./TimelinePage";

// The timeline drawn by TanStack Virtual. It estimates a row it has not drawn by the row's kind and measures it once drawn. Anchored to
// the end, it keeps the row at the top of the view in place when the rows at the edges change (a page of history added at the top),
// and while the view is at the end it stays there as the last row grows and follows rows added after it.
const ESTIMATES: Readonly<Record<TimelineRowKind, number>> = { person: 72, line: 40, paragraph: 190, tool: 30, code: 250 };

export default function TanstackTimeline({ rows, handle, Row, className }: TimelineListProps) {
  // The virtualizer is one object that changes inside itself, so the compiler's memoizing of what is drawn from it would keep stale
  // rows on screen: this component is left to React's own drawing.
  "use no memo";
  const scroller = useRef<HTMLDivElement>(null);
  // The virtualizer reads keys and estimates through two functions that keep their identity, so a streamed delta, which changes no
  // key and no count, does not make it work out every row's place again. They read the rows of this drawing, which the virtualizer
  // asks for while it is set up during the drawing.
  const latest = useRef(rows);
  latest.current = rows;
  const getItemKey = useCallback((index: number) => latest.current[index]?.key ?? index, []);
  const estimateSize = useCallback((index: number) => ESTIMATES[latest.current[index]?.kind ?? "line"], []);
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    getItemKey,
    estimateSize,
    overscan: 4,
    anchorTo: "end",
    followOnAppend: true,
  });

  useImperativeHandle(handle, () => ({
    scroller: () => scroller.current,
    scrollToIndex: index => virtualizer.scrollToIndex(index, { align: "start" }),
    scrollToEnd: () => virtualizer.scrollToEnd(),
  }));

  // The timeline opens at its end, as a conversation does.
  useLayoutEffect(() => {
    virtualizer.scrollToEnd();
  }, [virtualizer]);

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
