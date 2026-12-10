import { useImperativeHandle, useLayoutEffect, useRef } from "react";
import { Virtualizer, type VirtualizerHandle } from "virtua";
import type { TimelineListProps } from "./TimelinePage";

// The timeline drawn by virtua, its Virtualizer in a scrolling element of the page's (as its VList is, in one of its own). virtua
// measures each row as it draws it and estimates the rows it has not drawn from those it has. It keeps the rows in view still when rows
// are added at the top only when told so (shift), and it does not follow the end by itself: this list follows it while the person is
// there, and asks for the last row again after every change of the rows or of their sizes. Only a gesture of the person's (wheel,
// touch, keys, the scrollbar) decides whether they left the end or came back to it, since the list's own scrolls land after the
// content has grown.
const END_SLACK = 2;
const GESTURE_MS = 400;

export default function VirtuaTimeline({ rows, prepended, handle, Row, className }: TimelineListProps) {
  const list = useRef<VirtualizerHandle>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const gestureAt = useRef(-Infinity);
  const last = useRef(rows.length - 1);

  const showEnd = (): void => {
    list.current?.scrollToIndex(last.current, { align: "end" });
  };

  useImperativeHandle(handle, () => ({
    scroller: () => scroller.current,
    scrollToIndex: index => {
      following.current = false;
      list.current?.scrollToIndex(index, { align: "start" });
    },
    scrollToEnd: () => {
      following.current = true;
      showEnd();
    },
  }));

  useLayoutEffect(() => {
    last.current = rows.length - 1;
    if (following.current) showEnd();
  }, [rows]);

  const gesture = (): void => {
    gestureAt.current = performance.now();
  };

  return (
    <div
      ref={scroller}
      className={className}
      data-tb="timeline.scroller"
      onWheel={gesture}
      onTouchMove={gesture}
      onKeyDown={gesture}
      onPointerDown={gesture}
    >
      <Virtualizer
        ref={list}
        data={rows}
        shift={prepended}
        onScroll={offset => {
          const view = list.current;
          if (!view || performance.now() - gestureAt.current > GESTURE_MS) return;
          following.current = view.scrollSize - view.viewportSize - offset <= END_SLACK;
        }}
        onResize={() => {
          if (following.current) showEnd();
        }}
      >
        {row => <Row key={row.key} row={row} />}
      </Virtualizer>
    </div>
  );
}
