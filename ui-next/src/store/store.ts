import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import type { ThreadCost } from "../protocol/wire";
import type { RequestCard } from "../requests/inbox";
import { localStore, readJson, sessionStore, writeNextJson, nextKey } from "../storage/next-storage";
import { clampSize, normalizeSizes, type LayoutSizes } from "../shell/sizes";
import type { CompactionRecord, HistoryRecord, HostNote, ItemRecord, ItemTimes, PendingRequest, SendRecord, SubmissionRecord, ThreadFeedRecord, ThreadRecord, ThreadSync, TurnRecord, UsageRecord } from "./records";

// The new UI's one store: the connection to Trebell's server, what the server reports of threads, turns and items, and the window's
// own layout. The server decides (PRIN-THIN-01): the store keeps what it reported and the view, never anything the server needs.
// Components read it only through selectors (useTrebell(selectX)), so each draws again only when the part it selected changes.
// The timeline adapter (src/adapter/timeline-adapter.ts) is what writes the server's reports into it, a whole slice at a time, so a
// part of a slice that did not change keeps its object and no selector of it sees a change: a delta replaces one item's record alone.
// It keeps the timelines of the threads the window opened last, at most CACHE_THREADS of them (CONV-HISTORY-02, PERF-P4), and drops a
// thread's timeline whole when it leaves that cache; the place and the folds of the threads read last are the window's own view, kept
// apart for VIEW_THREADS threads (CONV-SCROLL-04).

/** How many threads' timelines the store keeps: the threads opened last (CONV-HISTORY-02). */
export const CACHE_THREADS = 10;
/** How many threads the window remembers its place and its folds for: those read last (CONV-SCROLL-04). */
export const VIEW_THREADS = 100;

/** The agent socket's states (WIRE-SOCKET-01): stopped is a socket closed on purpose, which does not connect again. */
export type ConnectionStatus = "connecting" | "initializing" | "hello" | "ready" | "dropped" | "stopped";

/**
 * How the server answered the hello (WIRE-HELLO-01): waiting until it does; answered with the protocol and features it switched on;
 * noHello for a server older than the hello (-32601), which the window tolerates; otherVersion for one that speaks none of the
 * window's versions (-32602, with the versions it speaks).
 */
export type HelloOutcome = "waiting" | "answered" | "noHello" | "otherVersion";

export interface ConnectionState {
  readonly status: ConnectionStatus;
  /** Attempts since the socket was last ready: 0 while connected, then 1, 2, ... as each attempt fails. */
  readonly attempt: number;
  readonly hello: HelloOutcome;
  readonly protocol: number | null;
  readonly features: readonly string[];
  /** Owners of existing threads this socket can read without starting their harness. */
  readonly relayThreads: readonly string[];
  /** The harnesses this window can send to, each thread in its own whichever one is active. Valid only for the socket that granted them. */
  readonly harnessSends: readonly string[];
  readonly serverProtocols: readonly number[];
  /** The server's version, from /api/bootstrap as the app starts and from the hello's answer, kept for the error screen's report. */
  readonly serverVersion: string | null;
  /** The server's clock less the page's as the hello was answered, through which every server time is shown (PRIN-THIN-01). */
  readonly clockOffsetMs: number | null;
  /** Why the last attempt failed, as the socket or the server said it. */
  readonly error: string | null;
}

export interface ThreadsState {
  readonly byId: Readonly<Record<string, ThreadRecord>>;
  /** Thread ids in the feed's order (by activity). */
  readonly order: readonly string[];
}

export interface TurnsState {
  /** Turns by turnKey(thread id, turn id). */
  readonly byKey: Readonly<Record<string, TurnRecord>>;
  /** Each thread's turn keys, oldest first. */
  readonly byThread: Readonly<Record<string, readonly string[]>>;
}

/** One turn's items. */
export interface TurnItems {
  /** The turn's item keys, in the order the items started. */
  readonly keys: readonly string[];
  /** Its items by itemKey(thread id, turn id, item id): an item's id is unique only within its turn (WIRE-SHAPE-01). */
  readonly byKey: Readonly<Record<string, ItemRecord>>;
  /** Server times by item key, including starts recovered from open items. */
  readonly times: Readonly<Record<string, ItemTimes>>;
}

export interface ItemsState {
  /**
   * The items by thread id and then by turnKey: a change of one item copies its own turn's map, its thread's map of turns and this one,
   * which holds at most the cached threads, never every item the store holds (U1-5's review, finding 6).
   */
  readonly byThread: Readonly<Record<string, Readonly<Record<string, TurnItems>>>>;
}

/**
 * The threads whose timelines the store keeps (CONV-HISTORY-02, PERF-P4), the one used longest ago first. opened: those the window
 * opened (showed, or read ahead), at most CACHE_THREADS. touched: those whose frames came while the cache had room, which the window
 * never opened; an open drops them before any opened thread. Together they hold at most CACHE_THREADS threads.
 */
export interface CacheState {
  readonly opened: readonly string[];
  readonly touched: readonly string[];
}

/** Each thread's earlier turns (CONV-HISTORY-01): where the next older page starts, and how its last read went. */
export interface HistoryState {
  readonly byThread: Readonly<Record<string, HistoryRecord>>;
}

/** The thread feed (WIRE-FEED-01, WIRE-FEED-02): each thread's record with the highest seq; their order is threads.order. */
export interface FeedState {
  readonly records: Readonly<Record<string, ThreadFeedRecord>>;
  /** A list answer carries old events. A drop can release new changes while the list still reads as loading. */
  readonly fromList?: boolean;
  /** The feed's position: the highest seq the window holds, or null before the feed is read. */
  readonly seq: number | null;
}

/**
 * How the window's read of the thread list went (SIDEBAR-EMPTY-01): listed once a read has answered, reading while one is on its way, and
 * whether the last read failed, with the server's reason when it gave one, until a read answers. A failure before the list was ever read
 * is a list that could not load; one after is a refresh that failed over the list shown.
 */
export interface ThreadListState {
  readonly listed: boolean;
  readonly reading: boolean;
  readonly failed: boolean;
  readonly reason: string | null;
}

export interface SyncState {
  /** A different thread can finish opening while this socket still holds newer access and turn frames. */
  readonly holdingFrames?: boolean;
  /** An explicit failed open, distinct from a stale copy or dropped socket. A retry clears just its own thread. */
  readonly openFailures?: Readonly<Record<string, string>>;
  /** How current each thread's copy is; a thread not named here has not been read. */
  readonly byThread: Readonly<Record<string, ThreadSync>>;
}

export interface UsageState {
  readonly byThread: Readonly<Record<string, UsageRecord>>;
  /** What each thread's turns came to, for those of which anything was counted. */
  readonly costs?: Readonly<Record<string, ThreadCost>>;
}

export interface SubmissionsState {
  readonly byId: Readonly<Record<string, SubmissionRecord>>;
}

export interface SendsState {
  /** This window's sends by their client id, in the order they were sent. */
  readonly byClientId: Readonly<Record<string, SendRecord>>;
}

export interface RequestsState {
  /** The server's requests that wait on the person, by their id as a string. */
  readonly byId: Readonly<Record<string, PendingRequest>>;
}

export interface CompactionsState {
  /** The compactions the window saw happen, by thread, in the order they started. */
  readonly byThread: Readonly<Record<string, readonly CompactionRecord[]>>;
}

export interface HostNotesState {
  /** What each thread's harness said last between two turns. */
  readonly byThread: Readonly<Record<string, HostNote>>;
}

/** The right panel: closed or docked beside the main column (maximized and overlay come with the panel's own item). */
export type PanelState = "closed" | "docked" | "maximized";

/**
 * The sidebar as the person left it in this window: its width as stored (LAYOUT-SIZE-01), hidden by the person (Ctrl+B, Hide the sidebar,
 * or a pull past half its smallest width), opened over the page in a window too narrow to show it beside the page (LAYOUT-NARROW-01),
 * and the sections the person folded or opened, by their keys: a section the person never pressed starts as its rule says.
 */
export interface SidebarLayout {
  readonly width: number;
  readonly hidden: boolean;
  readonly over: boolean;
  readonly folded: Readonly<Record<string, boolean>>;
}

export interface LayoutState {
  readonly panel: PanelState;
  readonly sizes: LayoutSizes;
  readonly sidebar: SidebarLayout;
}

/**
 * Where a thread's view was as the person left it (CONV-SCROLL-04): at its end, or on the row at its top, this far into it. With the
 * row go the turn it is in and that turn's line: the line stands for the row when a fold hides it meanwhile, and a thread whose
 * timeline the cache dropped reads its earlier pages until that turn is in again (conversation/opening.ts).
 */
export type KeptPlace =
  | { readonly end: true }
  /** key: null where the thread is to open at the turn itself. */
  | { readonly end: false; readonly key: string | null; readonly into: number; readonly turnId?: string | null; readonly line?: string | null };

/**
 * A thread as the person left it (CONV-SCROLL-04). choices: what the person opened or folded in its conversation, by the row's key: a
 * turn's work open (true) or folded (false) on its line, and a step, a group of steps or a thought opened (true) or closed. A row the
 * person never pressed follows its rules (CONV-FOLD-01). place: where its view was when the person left it, or null before they did.
 */
export interface ThreadView {
  readonly choices: Readonly<Record<string, boolean>>;
  readonly place: KeptPlace | null;
  /** How often a way led to one of its turns: its conversation opens anew then, at that turn. */
  readonly ways?: number;
}

/**
 * The window's own view of the threads it showed, for the VIEW_THREADS threads read last (order, the one read longest ago first). The
 * window keeps them while the page is open; after a reload every thread opens at its end and every row starts from its rules again.
 */
export interface ViewState {
  readonly byThread: Readonly<Record<string, ThreadView>>;
  readonly order: readonly string[];
}

export interface TrebellState {
  readonly connection: ConnectionState;
  readonly threads: ThreadsState;
  readonly turns: TurnsState;
  readonly items: ItemsState;
  readonly feed: FeedState;
  readonly sync: SyncState;
  readonly usage: UsageState;
  readonly submissions: SubmissionsState;
  readonly sends: SendsState;
  readonly requests: RequestsState;
  /** This window's cards and the lines they leave, independent of a socket's pending requests and the cache of opened threads. */
  readonly requestCards: Readonly<Record<string, readonly RequestCard[]>>;
  readonly compactions: CompactionsState;
  readonly hostNotes: HostNotesState;
  readonly cache: CacheState;
  readonly history: HistoryState;
  readonly threadList: ThreadListState;
  /** How many times each harness said its model list changed since the page read it. */
  readonly modelChanges: Readonly<Record<string, number>>;
  readonly layout: LayoutState;
  readonly view: ViewState;
  patchConnection(patch: Partial<ConnectionState>): void;
  setPanel(panel: PanelState): void;
  setPanelWidth(width: number): void;
  /**
   * The sidebar's width as the person gives it: stored in the new UI's own key when store is true (a key, or the end of a pull), shown
   * only while a pull moves it (LAYOUT-RESIZE-01: the size is stored when the pull ends, not on every move).
   */
  setSidebarWidth(width: number, store: boolean): void;
  /** Hides or shows the sidebar as the person asks; showing it closes it over the page too. */
  setSidebarHidden(hidden: boolean): void;
  /** Opens or closes the sidebar over the page, in a window too narrow to show it beside the page (LAYOUT-NARROW-01). */
  setSidebarOver(over: boolean): void;
  /** The person folds or opens a section of the list (SIDEBAR-LIST-01). */
  setSectionFolded(key: string, folded: boolean): void;
  /** The person's press on a row of a thread's conversation that opens or folds: the row's choice, open or not. */
  choose(threadId: string, key: string, open: boolean): void;
  /** Where the view of a thread was as the person left it (CONV-SCROLL-04). */
  rememberPlace(threadId: string, place: KeptPlace): void;
  /** Lets a thread open at one of its turns, also one that shows already: a way from elsewhere led there (USAGE-TURNS-01). */
  openAtTurn(threadId: string, turnId: string): void;
  /** A thread the window shows is the one read last: the window keeps its view among the VIEW_THREADS threads read last. */
  readView(threadId: string): void;
}

/** The slices that hold what the server reports, with the sends the window made, which the timeline adapter writes and replaces. */
export type TimelineSlices = Pick<TrebellState, "threads" | "turns" | "items" | "feed" | "sync" | "usage" | "submissions" | "sends" | "requests" | "compactions" | "hostNotes" | "cache" | "history" | "threadList" | "modelChanges">;

/** The key of a turn in the store: its thread's id with its own. */
export const turnKey = (threadId: string, turnId: string): string => JSON.stringify([threadId, turnId]);
/** The key of an item in the store: the ids of its thread, its turn and itself, which together name it everywhere. */
export const itemKey = (threadId: string, turnId: string, itemId: string): string => JSON.stringify([threadId, turnId, itemId]);

export const INITIAL_CONNECTION: ConnectionState = Object.freeze({
  status: "connecting",
  attempt: 0,
  hello: "waiting",
  protocol: null,
  features: Object.freeze([]),
  relayThreads: Object.freeze([]),
  harnessSends: Object.freeze([]),
  serverProtocols: Object.freeze([]),
  serverVersion: null,
  clockOffsetMs: null,
  error: null,
});

// Whether the right panel is open is kept per window (LAYOUT-PANEL-01), so in the window's session storage.
function storedPanel(): PanelState {
  const stored = readJson(sessionStore(), nextKey("panel"));
  const state = (stored as { state?: unknown } | null)?.state;
  return state === "docked" || state === "maximized" ? state : "closed";
}

// The regions' sizes are the browser's, shared by the windows of the new UI (LAYOUT-SIZE-01); whether the sidebar is hidden and which
// sections are folded are each window's own (SIDEBAR-LIST-01), in its session storage. Neither is ever written to a key of the classic's.
function storedSidebar(sizes: LayoutSizes): SidebarLayout {
  const stored = readJson(sessionStore(), nextKey("sidebar"));
  const held = stored !== null && typeof stored === "object" ? (stored as { hidden?: unknown; folded?: unknown }) : {};
  const folded: Record<string, boolean> = {};
  if (held.folded !== null && typeof held.folded === "object") {
    for (const [key, value] of Object.entries(held.folded as Record<string, unknown>)) if (typeof value === "boolean") folded[key] = value;
  }
  return { width: sizes.sidebarWidth, hidden: held.hidden === true, over: false, folded };
}

const keepSidebar = (sidebar: SidebarLayout): void => writeNextJson(sessionStore(), "sidebar", { hidden: sidebar.hidden, folded: sidebar.folded });

/** The timeline slices of a store that holds nothing yet. */
export function emptyTimeline(): TimelineSlices {
  return {
    threads: { byId: {}, order: [] },
    turns: { byKey: {}, byThread: {} },
    items: { byThread: {} },
    feed: { records: {}, seq: null },
    sync: { byThread: {} },
    usage: { byThread: {} },
    submissions: { byId: {} },
    sends: { byClientId: {} },
    requests: { byId: {} },
    compactions: { byThread: {} },
    hostNotes: { byThread: {} },
    cache: { opened: [], touched: [] },
    history: { byThread: {} },
    threadList: { listed: false, reading: false, failed: false, reason: null },
    modelChanges: {},
  };
}

const NO_VIEW: ThreadView = Object.freeze({ choices: Object.freeze({}), place: null });

/**
 * The view with one thread's changed and that thread read last: the thread read longest ago goes once more than VIEW_THREADS threads
 * are kept, with its place and its folds (CONV-SCROLL-04).
 */
export function withThreadView(view: ViewState, threadId: string, change: (held: ThreadView) => ThreadView): ViewState {
  const held = view.byThread[threadId] ?? NO_VIEW;
  const next = change(held);
  const last = view.order[view.order.length - 1] === threadId;
  if (next === held && last) return view;
  const byThread: Record<string, ThreadView> = { ...view.byThread, [threadId]: next };
  const order = last ? [...view.order] : [...view.order.filter(id => id !== threadId), threadId];
  while (order.length > VIEW_THREADS) {
    const oldest = order.shift();
    if (oldest !== undefined) delete byThread[oldest];
  }
  return { byThread, order };
}

export function createTrebellStore() {
  const sizes = normalizeSizes(readJson(localStore(), nextKey("layout")));
  return createStore<TrebellState>()(set => ({
    connection: INITIAL_CONNECTION,
    requestCards: {},
    ...emptyTimeline(),
    layout: { panel: storedPanel(), sizes, sidebar: storedSidebar(sizes) },
    view: { byThread: {}, order: [] },
    patchConnection: patch => set(state => ({ connection: { ...state.connection, ...patch } })),
    setPanel: panel => {
      writeNextJson(sessionStore(), "panel", panel === "closed" ? { state: panel } : { state: panel, tab: "overview" });
      set(state => ({ layout: { ...state.layout, panel } }));
    },
    setPanelWidth: width => set(state => {
      const sizes = { ...state.layout.sizes, rightPanelWidth: clampSize("rightPanelWidth", width) };
      writeNextJson(localStore(), "layout", sizes);
      return { layout: { ...state.layout, sizes } };
    }),
    setSidebarWidth: (width, store) =>
      set(state => {
        const next = clampSize("sidebarWidth", width);
        const sizes = store ? { ...state.layout.sizes, sidebarWidth: next } : state.layout.sizes;
        if (store) writeNextJson(localStore(), "layout", sizes);
        if (next === state.layout.sidebar.width && sizes === state.layout.sizes) return state;
        return { layout: { ...state.layout, sizes, sidebar: { ...state.layout.sidebar, width: next } } };
      }),
    setSidebarHidden: hidden =>
      set(state => {
        const held = state.layout.sidebar;
        if (held.hidden === hidden && !held.over) return state;
        const sidebar = { ...held, hidden, over: false };
        keepSidebar(sidebar);
        return { layout: { ...state.layout, sidebar } };
      }),
    setSidebarOver: over =>
      set(state => (state.layout.sidebar.over === over ? state : { layout: { ...state.layout, sidebar: { ...state.layout.sidebar, over } } })),
    setSectionFolded: (key, folded) =>
      set(state => {
        const held = state.layout.sidebar;
        if (held.folded[key] === folded) return state;
        const sidebar = { ...held, folded: { ...held.folded, [key]: folded } };
        keepSidebar(sidebar);
        return { layout: { ...state.layout, sidebar } };
      }),
    // A choice the store holds already changes nothing, so no selector is woken for it.
    choose: (threadId, key, open) =>
      set(state => {
        if (state.view.byThread[threadId]?.choices[key] === open) return state;
        return { view: withThreadView(state.view, threadId, held => ({ ...held, choices: { ...held.choices, [key]: open } })) };
      }),
    rememberPlace: (threadId, place) => set(state => ({ view: withThreadView(state.view, threadId, held => ({ ...held, place })) })),
    openAtTurn: (threadId, turnId) =>
      set(state => ({ view: withThreadView(state.view, threadId, held => ({ ...held, place: { end: false, key: null, into: 0, turnId }, ways: (held.ways ?? 0) + 1 })) })),
    readView: threadId =>
      set(state => {
        const view = withThreadView(state.view, threadId, held => held);
        return view === state.view ? state : { view };
      }),
  }));
}

export type TrebellStore = ReturnType<typeof createTrebellStore>;

/** The app's store. Code outside React reads and changes it through getState(); components through useTrebell. */
export const trebellStore: TrebellStore = createTrebellStore();

/** The part of the store a component draws from, which it draws again only when that part changes. */
export function useTrebell<T>(selector: (state: TrebellState) => T): T {
  return useStore(trebellStore, selector);
}

const NONE: readonly string[] = Object.freeze([]);
const NO_TURN_ITEMS: TurnItems = Object.freeze({ keys: NONE, byKey: Object.freeze({}), times: Object.freeze({}) });

/** A turn's items, by the turn's key: the turn's record names its thread. A turn the store does not hold has none, as one object. */
export function turnItems(state: Pick<TrebellState, "turns" | "items">, tKey: string): TurnItems {
  const threadId = state.turns.byKey[tKey]?.threadId;
  return (threadId === undefined ? undefined : state.items.byThread[threadId]?.[tKey]) ?? NO_TURN_ITEMS;
}

// What can stand in a turn before the message that opens it: what the harness or Trebell says as the turn begins, and a compaction made first.
const BEFORE_MESSAGE: ReadonlySet<string> = new Set(["notice", "context", "sessionHandoff", "contextCompaction"]);

/**
 * The message that opens a turn, or null while it has not come and for a turn its harness began by itself. A message after the turn's own
 * work, and one a harness marks as steered, was sent into the running turn.
 */
export function openingMessage({ keys, byKey }: Pick<TurnItems, "keys" | "byKey">): ItemRecord | null {
  for (const key of keys) {
    const item = byKey[key];
    if (item === undefined || BEFORE_MESSAGE.has(item.type)) continue;
    return item.type === "userMessage" && !item.id.startsWith("steer-") ? item : null;
  }
  return null;
}

/** The client id the message that opens a turn carries, the id of the send of a window that started it, or null. */
export function openingClientId(items: Pick<TurnItems, "keys" | "byKey">): string | null {
  const message = openingMessage(items);
  const clientId = message?.type === "userMessage" ? message["clientId"] : null;
  return typeof clientId === "string" && clientId ? clientId : null;
}

/** An item of a turn, by the turn's key and the item's. */
export const itemAt = (state: Pick<TrebellState, "turns" | "items">, tKey: string, key: string): ItemRecord | undefined => turnItems(state, tKey).byKey[key];

/** Known start and completion times, by the turn's key and the item's. */
export const itemTimesAt = (state: Pick<TrebellState, "turns" | "items">, tKey: string, key: string): ItemTimes | undefined => turnItems(state, tKey).times[key];

/** A turn's items in the order they started. */
export function turnItemList(state: Pick<TrebellState, "turns" | "items">, tKey: string): readonly ItemRecord[] {
  const { keys, byKey } = turnItems(state, tKey);
  return keys.map(key => byKey[key]).filter((item): item is ItemRecord => item !== undefined);
}

/** A missing list owner needs a record read. The active harness and the model catalog never identify a thread. */
export function threadOwner(state: Pick<TrebellState, "feed" | "threads">, threadId: string): string | null {
  const listed = state.feed.records[threadId]?.harness;
  return typeof listed === "string" && listed ? listed : state.threads.byId[threadId]?.runtime || null;
}

/** Viewing a relay thread is independent of which harness can accept a send. */
export function readsThread(state: TrebellState, threadId: string): boolean {
  const owner = threadOwner(state, threadId);
  return owner === "native" || (owner !== null && state.connection.relayThreads.includes(owner));
}

/** Whether the window can rename, move, fork, archive or delete a thread. The server does each in the thread's own harness. */
export function changesThread(state: TrebellState, threadId: string): boolean {
  const owner = threadOwner(state, threadId);
  return owner === "native" || (owner !== null && state.connection.harnessSends.includes(owner));
}

export const selectConnection = (state: TrebellState): ConnectionState => state.connection;
export const selectConnectionStatus = (state: TrebellState): ConnectionStatus => state.connection.status;
export const selectServerVersion = (state: TrebellState): string | null => state.connection.serverVersion;
export const selectPanel = (state: TrebellState): PanelState => state.layout.panel;
export const selectSidebarLayout = (state: TrebellState): SidebarLayout => state.layout.sidebar;
export const selectThreadList = (state: TrebellState): ThreadListState => state.threadList;
export const selectFeedRecords = (state: TrebellState): FeedState["records"] => state.feed.records;
export const selectThreadOrder = (state: TrebellState): readonly string[] => state.threads.order;
export const selectThread =
  (threadId: string) =>
  (state: TrebellState): ThreadRecord | null =>
    state.threads.byId[threadId] ?? null;
export const selectTurnKeys =
  (threadId: string) =>
  (state: TrebellState): readonly string[] =>
    state.turns.byThread[threadId] ?? NONE;
export const selectTurn =
  (key: string) =>
  (state: TrebellState): TurnRecord | null =>
    state.turns.byKey[key] ?? null;
export const selectItemKeys =
  (threadId: string, turnId: string) =>
  (state: TrebellState): readonly string[] =>
    state.items.byThread[threadId]?.[turnKey(threadId, turnId)]?.keys ?? NONE;
export const selectItem =
  (threadId: string, turnId: string, itemId: string) =>
  (state: TrebellState): ItemRecord | null =>
    state.items.byThread[threadId]?.[turnKey(threadId, turnId)]?.byKey[itemKey(threadId, turnId, itemId)] ?? null;
export const selectFeedRecord =
  (threadId: string) =>
  (state: TrebellState): ThreadFeedRecord | null =>
    state.feed.records[threadId] ?? null;
export const selectThreadSync =
  (threadId: string) =>
  (state: TrebellState): ThreadSync | null =>
    state.sync.byThread[threadId] ?? null;
export const selectUsage =
  (threadId: string) =>
  (state: TrebellState): UsageRecord | null =>
    state.usage.byThread[threadId] ?? null;
export const selectSubmission =
  (submissionId: string) =>
  (state: TrebellState): SubmissionRecord | null =>
    state.submissions.byId[submissionId] ?? null;
export const selectRequests = (state: TrebellState): RequestsState["byId"] => state.requests.byId;
export const selectHistory =
  (threadId: string) =>
  (state: TrebellState): HistoryRecord | null =>
    state.history.byThread[threadId] ?? null;
/** The person's choices in a thread's conversation, one object while none of them changes. */
export const selectChoices =
  (threadId: string) =>
  (state: TrebellState): ThreadView["choices"] =>
    (state.view.byThread[threadId] ?? NO_VIEW).choices;

/** The part of a given store a component draws from: the gallery's pages draw from stores of their own, apart from the app's. */
export function useTrebellStore<T>(store: TrebellStore, selector: (state: TrebellState) => T): T {
  return useStore(store, selector);
}
