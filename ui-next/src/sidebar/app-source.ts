import { writeClipboardText } from "../markdown/clipboard";
import type { ThreadFeedRecord } from "../protocol/wire";
import { currentRoute, navigate, useRoute, watchRoute } from "../router/router";
import { HOME } from "../router/routes";
import { appTimeline } from "../socket/connection";
import { trebellStore, type TrebellState, type TrebellStore } from "../store/store";
import { AgeClock } from "./age-clock";
import { followSeen } from "./seen";
import type { MenuAction, SidebarSource } from "./source";

// The app's sidebar source: the app's store and clock, the route for the current row, and the app's timeline adapter for the presses.
// A row opens its thread with the adapter's openThread, which reads the thread's resume each time (CONV-HISTORY-02), and its pointer
// reads Trebell Native's threads ahead (DECISIONS, U1-9 question 2). In M1 a thread of another harness opens to the lane's note that it
// runs in the classic UI, and nothing is read for it (PRIN-NATIVE-01).

/** The relay's sections by their ids (WIRE-FEED-03): where Pin and Settle move a thread; null takes it back to General or Active. */
const MOVES: Partial<Readonly<Record<MenuAction, string | null>>> = { pin: "Pinned", unpin: null, settle: "Settled", unsettle: null, wake: null };

/** The actions the app's sidebar runs in this version; the others come with their dialogs and toasts (SIDEBAR-SNOOZE-01 and after). */
const RUNS: ReadonlySet<MenuAction> = new Set<MenuAction>(["pin", "unpin", "wake", "settle", "unsettle", "copyId"]);

/** Whether a turn runs in a thread: its record says it works, starts or stops, or the window holds one of its turns as running. */
export function turnRunsIn(state: Pick<TrebellState, "feed" | "turns">, threadId: string | null): boolean {
  if (threadId === null) return false;
  const run = state.feed.records[threadId]?.run;
  if (run !== undefined && run !== "idle") return true;
  return (state.turns.byThread[threadId] ?? []).some(key => state.turns.byKey[key]?.status === "inProgress");
}

const shownThread = (): string | null => {
  const route = currentRoute();
  return route.name === "thread" ? route.threadId : null;
};

const pageHidden = (): boolean => typeof document !== "undefined" && document.visibilityState === "hidden";

/** The rows' clock for a store: it waits while the shown thread's turn runs and while the page is hidden. */
export function storeAgeClock(store: TrebellStore, shown: () => string | null): AgeClock {
  return new AgeClock({
    now: () => Date.now() + (store.getState().connection.clockOffsetMs ?? 0),
    waiting: () => pageHidden() || turnRunsIn(store.getState(), shown()),
    watchWaiting: changed => {
      const stopStore = store.subscribe(changed);
      const stopRoute = watchRoute(changed);
      if (typeof document !== "undefined") document.addEventListener("visibilitychange", changed);
      return () => {
        stopStore();
        stopRoute();
        if (typeof document !== "undefined") document.removeEventListener("visibilitychange", changed);
      };
    },
  });
}

/** Copies a thread's id; fails when the clipboard refuses. */
async function copyId(threadId: string): Promise<void> {
  if (!(await writeClipboardText(threadId))) throw new Error(`The clipboard refused the ID of ${threadId}`);
}

/**
 * Keeps a thread's meta in step with a move the server took, as the classic's moveThread does (ui/src/thread-actions.js): the name of the
 * section it is in now, which the server's pull request sweep reads (it leaves a settled thread alone, src/branch-pull-request-sweep.mjs),
 * "Active" for a thread taken back to General or Active; and a thread taken back (Unpin, Wake, Un-settle) has no wake time any more.
 */
async function writeMovedMeta(threadId: string, sectionId: string | null): Promise<void> {
  const patch = sectionId === null ? { sectionName: "Active", snoozedUntil: null } : { sectionName: sectionId };
  const response = await fetch("/api/thread-meta", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ threadId, patch }) });
  if (!response.ok) throw new Error(`POST /api/thread-meta answered ${String(response.status)}`);
}

function createAppSource(store: TrebellStore): SidebarSource {
  // The threads whose action is on its way: a second press while one is sends nothing (SIDEBAR-MOVE-01).
  const acting = new Set<string>();
  const run = async (action: MenuAction, record: ThreadFeedRecord): Promise<void> => {
    if (action === "copyId") return copyId(record.id);
    const adapter = appTimeline();
    const move = MOVES[action];
    if (!adapter || move === undefined) return;
    await adapter.moveSection(record.id, move);
    await writeMovedMeta(record.id, move);
  };
  return {
    store,
    clock: storeAgeClock(store, shownThread),
    useCurrentThread: () => {
      const route = useRoute();
      return route.name === "thread" ? route.threadId : null;
    },
    openThread: threadId => {
      store.getState().setSidebarOver(false);
      navigate({ name: "thread", threadId });
      const record = store.getState().feed.records[threadId];
      const adapter = appTimeline();
      if (record?.harness === "native") adapter?.openThread(threadId);
      else adapter?.showThread(null);
    },
    readAhead: record => {
      if (record.harness !== "native") return null;
      return () => void appTimeline()?.readAhead(record.id);
    },
    newThread: () => {
      store.getState().setSidebarOver(false);
      appTimeline()?.showThread(null);
      if (currentRoute().name !== "home") navigate(HOME);
    },
    retryList: () => void appTimeline()?.readThreads(),
    offers: (action, record) => RUNS.has(action) && (record.harness === "native" || action === "copyId"),
    act: (action, record) => {
      if (acting.has(record.id)) return;
      acting.add(record.id);
      // A failed action leaves the row as its record has it; SIDEBAR-FAIL-01's line, which names it, comes with the actions' item.
      run(action, record)
        .catch((error: unknown) => console.warn(`The sidebar's ${action} of ${record.id} failed`, error))
        .finally(() => acting.delete(record.id));
    },
  };
}

/**
 * Sends the app's seen marks (WIRE-FEED-04): the shown thread's unseen mark, once, while the window is visible and focused. Returns the
 * way to stop.
 */
export function startSeenMarks(store: TrebellStore = trebellStore): () => void {
  return followSeen(store, {
    shown: shownThread,
    attending: () => document.visibilityState === "visible" && document.hasFocus(),
    watch: changed => {
      const stopRoute = watchRoute(changed);
      window.addEventListener("focus", changed);
      document.addEventListener("visibilitychange", changed);
      return () => {
        stopRoute();
        window.removeEventListener("focus", changed);
        document.removeEventListener("visibilitychange", changed);
      };
    },
    send: threadId => appTimeline()?.seen(threadId) ?? false,
  });
}

let appSource: SidebarSource | null = null;

/** The app's sidebar source, made the first time a sidebar draws without one given around it. */
export function appSidebarSource(): SidebarSource {
  appSource ??= createAppSource(trebellStore);
  return appSource;
}
