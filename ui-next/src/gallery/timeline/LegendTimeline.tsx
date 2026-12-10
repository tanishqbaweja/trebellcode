import { useImperativeHandle, useRef } from "react";
import { LegendList, type LegendListRef, type LegendListRenderItemProps } from "@legendapp/list/react";
import type { TimelineRow } from "./timeline-data";
import type { TimelineListProps } from "./TimelinePage";

// The timeline drawn by Legend List's web list (@legendapp/list/react, on React DOM). It estimates a row it has not drawn from the
// rows of the same kind it has measured. It keeps the rows in view still when rows are added at the top (maintainVisibleContentPosition
// with data), and while the view is at the end it stays there as the last row grows and follows rows added after it
// (maintainScrollAtEnd).
const keyOf = (row: TimelineRow): string => row.key;
const kindOf = (row: TimelineRow): string => row.kind;

export default function LegendTimeline({ rows, handle, Row, className }: TimelineListProps) {
  const list = useRef<LegendListRef>(null);

  useImperativeHandle(handle, () => ({
    scroller: () => list.current?.getScrollableNode() ?? null,
    scrollToIndex: index => void list.current?.scrollToIndex({ index, animated: false }),
    scrollToEnd: () => void list.current?.scrollToEnd({ animated: false }),
  }));

  return (
    <LegendList
      ref={list}
      data={rows}
      keyExtractor={keyOf}
      getItemType={kindOf}
      renderItem={({ item }: LegendListRenderItemProps<TimelineRow>) => <Row row={item} />}
      estimatedItemSize={120}
      initialScrollAtEnd
      maintainScrollAtEnd
      maintainVisibleContentPosition={{ data: true }}
      className={className}
      data-tb="timeline.scroller"
    />
  );
}
