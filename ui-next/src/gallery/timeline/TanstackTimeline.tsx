import { VirtualList } from "../../list/VirtualList";
import type { TimelineRow, TimelineRowKind } from "./timeline-data";
import type { TimelineListProps } from "./TimelinePage";

// The timeline drawn by the virtual list the conversation draws in (src/list/VirtualList.tsx, TanStack Virtual). A row it has not drawn
// is estimated by its kind, as U1-4's spike estimated it, and measured once drawn.
const ESTIMATES: Readonly<Record<TimelineRowKind, number>> = { person: 72, line: 40, paragraph: 190, tool: 30, code: 250 };

const rowKey = (row: TimelineRow): string => row.key;
const rowKind = (row: TimelineRow): string => row.kind;
const estimate = (row: TimelineRow): number => ESTIMATES[row.kind];

export default function TanstackTimeline({ rows, handle, Row, className }: TimelineListProps) {
  return <VirtualList rows={rows} rowKey={rowKey} rowKind={rowKind} estimate={estimate} handle={handle} Row={Row} className={className} hook="timeline.scroller" />;
}
