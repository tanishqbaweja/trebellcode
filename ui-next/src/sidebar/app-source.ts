import { sharedRuntimeCapabilities } from "../../../src/runtime-capabilities.mjs";
import { requestNewDraft } from "../app/new-draft";
import { dismissMenus } from "../keys/focus";
import { clearFailure, runAction } from "./actions";
import { currentRoute, navigate, useRoute, watchRoute } from "../router/router";
import { HOME } from "../router/routes";
import type { ThreadFeedRecord } from "../protocol/wire";
import { NARROW_NARROW } from "../shell/sizes";
import { appTimeline } from "../socket/connection";
import { changesThread, readsThread, trebellStore, type TrebellState, type TrebellStore } from "../store/store";
import { AgeClock } from "./age-clock";
import { followSeen } from "./seen";
import type { SidebarSource } from "./source";

// The app's sidebar source: the app's store and clock, the route for the current row, and the app's timeline adapter for the presses.
// The adapter opens the chosen thread with its own read method (WIRE-RESUME-01). Only Native reads ahead on hover.
// A thread this socket cannot open shows the note about the classic UI and is never resumed.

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

/** A new screen takes focus as it mounts. An existing control must wait for the shell to remove inert first. */
export function showMain(store: TrebellStore, ready?: () => void): void {
  dismissMenus();
  const { layout, setPanel, setSidebarOver } = store.getState();
  setSidebarOver(false);
  const overlay = layout.panel !== "closed" && window.innerWidth <= NARROW_NARROW;
  if (overlay || layout.panel === "maximized") {
    setPanel(overlay ? "closed" : "docked");
    if (ready) requestAnimationFrame(ready);
  } else ready?.();
}

/** Whether a thread's harness can copy its conversation. One that says so session by session is known once the thread is read. */
function forks(state: TrebellState, record: ThreadFeedRecord): boolean {
  const can = sharedRuntimeCapabilities(record.harness).fork as boolean | "runtime";
  if (can !== "runtime") return can;
  const meta = state.threads.byId[record.id]?.providerMeta as { initialize?: { agentCapabilities?: { sessionCapabilities?: { fork?: unknown } } } } | undefined;
  return meta?.initialize?.agentCapabilities?.sessionCapabilities?.fork != null;
}

function createAppSource(store: TrebellStore): SidebarSource {
  return {
    store,
    clock: storeAgeClock(store, shownThread),
    useCurrentThread: () => {
      const route = useRoute();
      return route.name === "thread" ? route.threadId : null;
    },
    openThread: threadId => {
      clearFailure();
      const input = shownThread() === threadId ? document.querySelector<HTMLTextAreaElement>('[data-tb="composer.input"]') : null;
      showMain(store, input ? () => input.focus({ preventScroll: true }) : undefined);
      navigate({ name: "thread", threadId });
      const adapter = appTimeline();
      // A second press during a drop must not clear the conversation the next hello will recheck.
      if (adapter?.shownThread === threadId) return;
      if (readsThread(store.getState(), threadId)) adapter?.openThread(threadId);
      else adapter?.showThread(null);
    },
    readAhead: record => {
      if (record.harness !== "native") return null;
      return () => void appTimeline()?.readAhead(record.id);
    },
    newThread: target => {
      requestNewDraft(store.getState(), shownThread(), target);
      clearFailure();
      showMain(store);
      appTimeline()?.showThread(null);
      if (currentRoute().name !== "home") navigate(HOME);
    },
    retryList: () => void appTimeline()?.readThreads(),
    offers: (action, record) => action === "copyId" || (changesThread(store.getState(), record.id) && (action !== "fork" || forks(store.getState(), record))),
    act: runAction,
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
