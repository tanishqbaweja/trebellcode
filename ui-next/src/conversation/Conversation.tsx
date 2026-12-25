import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { ArrowDownIcon } from "@phosphor-icons/react/dist/csr/ArrowDown";
import { pressOnce } from "../press/press-once";
import type { FollowMode } from "../list/follow";
import { AT_END, type ViewPlace } from "../list/place";
import { VirtualList, type AnchorRequest, type VirtualListHandle } from "../list/VirtualList";
import { countParse, countRow } from "../perf";
import type { HistoryRecord } from "../store/records";
import { selectHistory, turnItems, useTrebellStore, type KeptPlace, type TrebellStore } from "../store/store";
import { t, type StringId } from "../strings/strings";
import { ConversationRowView, ConversationScopeContext, type ConversationScope } from "./ConversationRow";
import { estimateRow, laneWidth } from "./estimate";
import { openAtOf, visibilityOf } from "../settings/next-ui";
import { useReading } from "../shell/lane";
import { settingsValues, useSettings } from "../settings/values";
import { keptPlace, lastMessagePlace, openingPlace } from "./opening";
import { threadRowsSelector, type ConversationRow } from "./rows";
import styles from "./Conversation.module.css";

// A thread's conversation (03-conversation): its rows (rows.ts), worked out from the store and drawn in the virtual list
// (src/list/VirtualList.tsx), which draws only the rows near the view and keeps each row's measured height by its key. A row it has not
// drawn is estimated by its kind and its length (PERF-P8), from the store as it holds the row's item when the row comes in, with its
// words wrapped at the lane's width, which follows the list's width (LAYOUT-LANE-01).
//
// The view follows the thread's end until the person scrolls up (CONV-SCROLL-01); while it does not, a button at the lane's bottom right
// goes to the end and says how many rows came below the view since (CONV-SCROLL-02). A message the person sends while the view follows
// the end sits near the top of the lane with room for the answer below it (CONV-SCROLL-03). The thread opens where the person left it,
// found again as opening.ts says, and its place goes back to the store as the conversation goes (CONV-SCROLL-04). While the thread has
// earlier turns than those loaded, the line above them loads the next page, pressed or as the view comes near the top (CONV-HISTORY-01).
// A thread the store holds nothing of shows nothing for its first 200 ms, then a still line, until its first page comes
// (LAYOUT-LOADING-01). One conversation is one thread's: another thread is a conversation of its own, with its own view.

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
  /** Puts what a reply offers to go on with into the thread's message box (CONV-MARK-01), where there is one. */
  readonly onCompose?: ((words: string) => void) | null;
  /** Both the lane and composer retry through the same read of the requested thread. */
  readonly onRetryOpen?: (threadId: string) => void;
  /** Loads the next page of the thread's earlier turns (CONV-HISTORY-01), where whoever shows the conversation reads them. */
  readonly onReadEarlier?: (() => void) | null;
}

/** The line above the loaded turns is this tall in each of its states, so the rows under it never move as it changes. */
export const HISTORY_LINE_PX = 44;
/** A message the person sends while the view follows the end sits this far below the lane's top (CONV-SCROLL-03). */
export const SENT_GAP_PX = 16;
// A thread the store holds nothing of shows nothing for this long as it opens, then the opening line (LAYOUT-LOADING-01).
const OPENING_MS = 200;
// The rows the new-content button counts (CONV-SCROLL-02): messages, text, reasoning, steps, notices, errors and end lines, and an item
// of a kind the window does not know. A turn's line, the live tool line, a group line and a divider are not items that start.
const COUNTED: ReadonlySet<string> = new Set(["message", "text", "reasoning", "step", "notice", "sendNotice", "request", "end", "unknown"]);

const keyOf = (row: ConversationRow): string => row.key;
const kindOf = (row: ConversationRow): string => row.kind;

export function Conversation(props: ConversationProps) {
  // A way to one of the thread's turns opens its conversation anew, also where it shows already.
  const ways = useTrebellStore(props.store, state => state.view.byThread[props.threadId]?.ways ?? 0);
  return <ThreadConversation key={`${props.threadId} ${String(ways)}`} {...props} />;
}

/** What the new-content button counts against: the thread's items and rows when the view stopped following, and the rows it counted. */
interface Counting {
  readonly items: ReadonlySet<string>;
  readonly rows: ReadonlySet<string>;
  readonly counted: Set<string>;
}

/**
 * Where the list opens, worked out once the thread has rows: at place, or, while seek, at the end until the kept row's turn comes in an
 * earlier page. lists counts the lists opened for the thread, which the list's key names: the list opens again at the place found.
 */
interface Opening {
  readonly seek: boolean;
  readonly place: ViewPlace;
  readonly lists: number;
}

function ThreadConversation({ store, threadId, handle, breaks = null, onDraw = countRow, onParse = countParse, onForceStop = null, onCompose = null, onRetryOpen, onReadEarlier = null }: ConversationProps) {
  // The selector keeps what it worked out last, so each conversation has its own, made once for its thread.
  const visibility = useSettings(visibilityOf);
  const select = useMemo(() => threadRowsSelector(threadId, visibility), [threadId, visibility]);
  const rows = useTrebellStore(store, select);
  const scope = useMemo<ConversationScope>(() => ({ store, threadId, breaks, onDraw, onParse, onForceStop, onCompose }), [store, threadId, breaks, onDraw, onParse, onForceStop, onCompose]);
  // The lane's width: the reading width until the list is laid out, then as wide as the list allows. A new width is a new estimate
  // function, with which the list estimates again the rows it has not measured.
  // So is a new look: a wider lane, larger text or closer lines (SETTINGS-TYPE-01).
  const [listPx, onWidth] = useState(0);
  const look = useReading();
  const estimate = useMemo(() => {
    const lane = laneWidth(listPx, look.widest);
    return (row: ConversationRow) => (row.kind === "text" || row.kind === "message" ? estimateRow(row, store.getState(), lane / look.size) * look.size * look.line : estimateRow(row, store.getState(), lane));
  }, [store, listPx, look]);
  const own = useRef<VirtualListHandle | null>(null);
  const list = handle ?? own;
  // The rows of this drawing, for the list's reports about it, which come before this component's own effects run.
  const drawn = useRef(rows);
  drawn.current = rows;

  // The thread's earlier turns: the line above the loaded turns says how their pages go, and their cursor tells whether one is left.
  const history = useTrebellStore(store, selectHistory(threadId));

  // Where the thread opens: where the person left it, else at its end, worked out as the thread's rows come (opening.ts). While the turn
  // of the row kept is in an earlier page than those loaded, the view waits at the end as the pages are read, one at a time; once the turn
  // is in, the list opens again at the place, unless the person moved the view or sent meanwhile. Shown, it is the thread read last.
  const [kept] = useState<KeptPlace>(() => store.getState().view.byThread[threadId]?.place ?? AT_END);
  const opening = useRef<Opening | null>(null);
  // At the person's last message, where they chose that: also a thread they left elsewhere, but for a way to one of its turns. The choice counts as
  // the thread opens.
  const [atMessage] = useState(() => (kept.end || kept.key !== null) && openAtOf(settingsValues.store.getState().shown ?? {}) === "lastMessage");
  if (rows.length > 0 && (opening.current === null || opening.current.seek)) {
    const found = atMessage ? lastMessagePlace(rows) : openingPlace(kept, rows, history, onReadEarlier !== null);
    const held = opening.current;
    if (found === "seek") opening.current = held ?? { seek: true, place: AT_END, lists: 1 };
    else if (held === null) opening.current = { seek: false, place: found, lists: 1 };
    else opening.current = { seek: false, place: found, lists: found.end ? held.lists : held.lists + 1 };
  }
  const seeking = opening.current?.seek === true;
  // A list that goes while the view waits for the kept row's turn leaves the place as it was kept.
  const onLeave = useCallback(
    (place: ViewPlace) => store.getState().rememberPlace(threadId, opening.current?.seek ? kept : keptPlace(place, drawn.current)),
    [store, threadId, kept],
  );
  useEffect(() => store.getState().readView(threadId), [store, threadId]);
  useEffect(() => {
    if (seeking && history?.state === "idle" && history.cursor !== null) onReadEarlier?.();
  }, [seeking, history, onReadEarlier]);

  // Whether the view follows the end, and how many rows came below it since it stopped. The list tells how it opens, and each change.
  const [mode, setMode] = useState<FollowMode>(() => (opening.current && !opening.current.seek && !opening.current.place.end ? "free" : "follow"));
  const [fresh, setFresh] = useState(0);
  const counting = useRef<Counting | null>(null);
  const startCounting = useCallback(() => {
    const state = store.getState();
    const items = new Set<string>();
    for (const tKey of state.turns.byThread[threadId] ?? []) for (const key of turnItems(state, tKey).keys) items.add(key);
    counting.current = { items, rows: new Set(drawn.current.map(keyOf)), counted: new Set() };
  }, [store, threadId]);
  if (counting.current === null && mode === "free") startCounting();
  const onFollow = useCallback(
    (next: FollowMode) => {
      // A move of the person's own or a send while the view waits for the kept row's turn: the view is theirs, and stays where it is.
      if (next !== "follow" && opening.current?.seek) opening.current = { ...opening.current, seek: false };
      setMode(next);
      setFresh(0);
      if (next === "free") startCounting();
      else counting.current = null;
    },
    [startCounting],
  );
  // A row counts once, when it comes below the view, if it is an item that started since the view stopped following: rows that show as a
  // fold opens, or a page of earlier turns, are of items the thread already held.
  const onAddedBelow = useCallback((keys: readonly string[]) => {
    const held = counting.current;
    if (!held) return;
    const byKey = new Map(drawn.current.map(row => [row.key, row]));
    let added = 0;
    for (const key of keys) {
      const row = byKey.get(key);
      if (!row || !COUNTED.has(row.kind) || held.rows.has(key) || held.counted.has(key)) continue;
      const item = "itemKey" in row ? row.itemKey : null;
      if (item !== null && held.items.has(item)) continue;
      held.counted.add(key);
      added += 1;
    }
    if (added > 0) setFresh(count => count + added);
  }, []);

  // A message the person sent from this window comes in at the end: while the view follows the end, it is anchored near the lane's top.
  const sends = useRef<{ rows: readonly ConversationRow[]; request: AnchorRequest | null; count: number }>({ rows, request: null, count: 0 });
  if (sends.current.rows !== rows) {
    const before = new Set(sends.current.rows.map(keyOf));
    const sent = rows.find(row => row.kind === "message" && row.sendId !== null && !before.has(row.key));
    sends.current.rows = rows;
    if (sent && list.current?.mode() !== "free") {
      sends.current.count += 1;
      sends.current.request = { id: sends.current.count, key: sent.key, gap: SENT_GAP_PX };
    }
  }

  // The line above the loaded turns, and the next page read as the view comes within one view's height of the loaded turns' top.
  const historyShown = history !== null && (history.cursor !== null || history.state !== "idle");
  const readIfNear = useCallback(() => {
    const element = list.current?.scroller();
    const held = store.getState().history.byThread[threadId];
    if (!element || !held || held.cursor === null || held.state !== "idle") return;
    if (element.scrollTop - HISTORY_LINE_PX <= element.clientHeight) onReadEarlier?.();
  }, [list, store, threadId, onReadEarlier]);
  const onView = useCallback(() => readIfNear(), [readIfNear]);
  // A page that lands leaves the view where it was: if that is still near the top, the next page is read.
  useEffect(() => readIfNear(), [history, readIfNear]);

  // A thread the store holds nothing of: nothing for 200 ms, then the opening line until its first page comes.
  const sync = useTrebellStore(store, state => state.sync.byThread[threadId] ?? null);
  const reason = useTrebellStore(store, state => state.sync.openFailures?.[threadId]);
  const empty = rows.length === 0 && sync !== "current" && reason === undefined;
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!empty) return;
    const timer = setTimeout(() => setLate(true), OPENING_MS);
    return () => {
      clearTimeout(timer);
      setLate(false);
    };
  }, [empty]);

  return (
    <ConversationScopeContext value={scope}>
      <section className={styles.conversation} data-tb="conv" data-tb-thread-id={threadId}>
        {reason !== undefined && onRetryOpen && (
          <div className={styles.opening} role="alert" data-tb="lane.openFailed">
            {t("lane.openFailed")}{" "}<span data-tb-data="">{reason}</span>{" "}
            <button type="button" className={styles.reload} data-tb="lane.retry" onClick={pressOnce(() => onRetryOpen(threadId))}>{t("action.retry")}</button>
          </div>
        )}
        {empty && late && (
          <p className={styles.opening} data-tb="lane.opening">
            {t("lane.opening")}
          </p>
        )}
        {/* The list opens again as the thread's first rows come, so the place kept for a thread the cache no longer holds is found then,
            and once more at the place once the kept row's turn comes in an earlier page; only a list that held rows tells where its view
            was. */}
        <VirtualList
          key={rows.length > 0 ? `rows-${String(opening.current?.lists ?? 1)}` : "empty"}
          rows={rows}
          rowKey={keyOf}
          rowKind={kindOf}
          estimate={estimate}
          onWidth={onWidth}
          handle={list}
          Row={ConversationRowView}
          className={styles.scroller}
          hook="conv.scroller"
          initialPlace={opening.current && !opening.current.seek ? opening.current.place : AT_END}
          header={historyShown ? <HistoryLine history={history} onReadEarlier={onReadEarlier} /> : null}
          headerPx={historyShown ? HISTORY_LINE_PX : 0}
          anchor={sends.current.request}
          onFollow={onFollow}
          onAddedBelow={onAddedBelow}
          onView={onView}
          onLeave={rows.length > 0 ? onLeave : undefined}
        />
        {mode === "free" && rows.length > 0 && (
          <div className={styles.corner}>
            <button
              type="button"
              className={styles.toEnd}
              data-tb="conv.toEnd"
              data-tb-count={fresh}
              aria-label={fresh > 0 ? t("conv.toEnd.withNew", { count: fresh }) : t("conv.toEnd")}
              onClick={() => list.current?.scrollToEnd()}
            >
              <ArrowDownIcon className={styles.mark} aria-hidden="true" focusable="false" />
              {fresh > 0 && <span>{t("conv.toEnd.new", { count: fresh })}</span>}
            </button>
          </div>
        )}
      </section>
    </ConversationScopeContext>
  );
}

/**
 * The line above the loaded turns (CONV-HISTORY-01): "Load earlier messages", which loads the next page; "Loading earlier messages" while
 * a page comes; and, when a page failed, that it failed with the server's reason and Retry. Its button is one element in every state,
 * so the keyboard stays on it as a page loads, lands under it or fails, and as Retry asks again; a press while a page loads does nothing.
 */
function HistoryLine({ history, onReadEarlier }: { readonly history: HistoryRecord | null; readonly onReadEarlier: (() => void) | null }) {
  const state = history?.state ?? "idle";
  const failed = state === "failed";
  const words: StringId = failed ? "action.retry" : state === "loading" ? "conv.history.loading" : "conv.history.loadEarlier";
  return (
    <div className={styles.history} data-tb="history.more" data-tb-state={state}>
      {failed && (
        <p className={styles.historyFailed}>
          <span>{t("conv.history.failed")}</span>
          {history?.reason && (
            <span className={styles.historyReason} title={history.reason} data-tb-data="">
              {history.reason}
            </span>
          )}
        </p>
      )}
      <button
        type="button"
        className={styles.reload}
        data-tb={failed ? "history.retry" : "history.loadEarlier"}
        aria-disabled={state === "loading" ? true : undefined}
        onClick={() => {
          if (state !== "loading") onReadEarlier?.();
        }}
      >
        {t(words)}
      </button>
    </div>
  );
}
