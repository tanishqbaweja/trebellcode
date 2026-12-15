import { useCallback, useMemo, useState, type RefObject } from "react";
import { VirtualList, type VirtualListHandle } from "../list/VirtualList";
import { useTrebellStore, type TrebellStore } from "../store/store";
import { ConversationRowView, ConversationScopeContext, type ConversationScope } from "./ConversationRow";
import { estimateRow, laneWidth } from "./estimate";
import { threadRowsSelector, type ConversationRow } from "./rows";
import styles from "./Conversation.module.css";

// A thread's conversation (03-conversation): its rows (rows.ts), worked out from the store and drawn in the virtual list
// (src/list/VirtualList.tsx), which draws only the rows near the view and keeps each row's measured height by its key. A row it has not
// drawn is estimated by its kind and its length (PERF-P8), from the store as it holds the row's item when the row comes in, with its
// words wrapped at the lane's width, which follows the list's width (LAYOUT-LANE-01).

export interface ConversationProps {
  readonly store: TrebellStore;
  readonly threadId: string;
  readonly handle?: RefObject<VirtualListHandle | null>;
  /** In a test build, the items whose rows break while drawing (CONV-ROWS-01 e). */
  readonly breaks?: ReadonlySet<string> | null;
  /** In a test build, told each time a row draws, by its key: the render count PERF-P1 is held by. */
  readonly onDraw?: ((rowKey: string) => void) | null;
  /** In a test build, told the length of each Markdown text parsed: the parse count PERF-P2 is held by. */
  readonly onParse?: ((length: number) => void) | null;
  /** Force stop of a turn whose Stop went unanswered (CONV-STOP-01), where whoever shows the conversation offers it. */
  readonly onForceStop?: ((turnId: string) => void) | null;
}

const keyOf = (row: ConversationRow): string => row.key;
const kindOf = (row: ConversationRow): string => row.kind;

export function Conversation({ store, threadId, handle, breaks = null, onDraw = null, onParse = null, onForceStop = null }: ConversationProps) {
  // The selector keeps what it worked out last, so each conversation has its own, made once for its thread.
  const select = useMemo(() => threadRowsSelector(threadId), [threadId]);
  const rows = useTrebellStore(store, select);
  const scope = useMemo<ConversationScope>(() => ({ store, threadId, breaks, onDraw, onParse, onForceStop }), [store, threadId, breaks, onDraw, onParse, onForceStop]);
  // The lane's width: the reading width until the list is laid out, then as wide as the list allows. A new width is a new estimate
  // function, with which the list estimates again the rows it has not measured.
  const [lane, setLane] = useState(() => laneWidth(0));
  const onWidth = useCallback((width: number) => setLane(laneWidth(width)), []);
  const estimate = useMemo(() => (row: ConversationRow) => estimateRow(row, store.getState(), lane), [store, lane]);
  return (
    <ConversationScopeContext value={scope}>
      <section className={styles.conversation} data-tb="conv" data-tb-thread-id={threadId}>
        <VirtualList
          rows={rows}
          rowKey={keyOf}
          rowKind={kindOf}
          estimate={estimate}
          onWidth={onWidth}
          handle={handle}
          Row={ConversationRowView}
          className={styles.scroller}
          hook="conv.scroller"
        />
      </section>
    </ConversationScopeContext>
  );
}
