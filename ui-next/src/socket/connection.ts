import { TimelineAdapter } from "../adapter/timeline-adapter";
import { VERSION } from "../build-info";
import { followShownThread } from "../conversation/follow-shown-thread";
import { trebellStore } from "../store/store";
import { AgentSocket, ANSWERED_REQUESTS, HELLO_FEATURES, RpcUnansweredError } from "./agent-socket";

// The app's connection to Trebell's server: the agent socket, opened on the page's own origin whatever the active harness is (M1,
// WIRE-SOCKET-01), and the server's version from /api/bootstrap, read once as the app starts and kept so the error screen asks for
// nothing (LAYOUT-ERROR-01). Both report into the store, the socket's frames through the timeline adapter, which also reads again what
// a drop or a missing piece left out (WIRE-RESYNC-01, WIRE-RESYNC-02). The app draws the shown thread's conversation, so the adapter
// opens a thread with its newest turns, and the shown thread is read again as soon as its copy turns out of date (CONV-SYNC-03).

/** The agent socket's address on the page's own origin: ws: for an http: page, wss: for an https: one. */
export function agentSocketUrl(location: Pick<Location, "protocol" | "host">): string {
  return `${location.protocol === "https:" ? "wss:" : "ws:"}//${location.host}/api/agent/ws`;
}

async function readServerVersion(): Promise<void> {
  try {
    const response = await fetch("/api/bootstrap", { headers: { accept: "application/json" } });
    if (!response.ok) return;
    const version = ((await response.json()) as { version?: unknown } | null)?.version;
    // A hello the server answers names the version too and takes its place; this one only fills the place until then.
    if (typeof version === "string" && trebellStore.getState().connection.serverVersion === null) trebellStore.getState().patchConnection({ serverVersion: version });
  } catch {
    // A server that does not answer leaves the version unknown; the error screen's report says so.
  }
}

// The app's timeline adapter while the connection runs: the sidebar opens threads, reads them ahead and moves them through it.
let appAdapter: TimelineAdapter | null = null;

/** The app's timeline adapter, once the connection has started; null before and after. */
export const appTimeline = (): TimelineAdapter | null => appAdapter;

/** Starts the connection and returns the way to stop it. */
export function startConnection(): () => void {
  void readServerVersion();
  // The development build checks every frame against the wire contract and logs what does not match. The production build reads
  // import.meta.env.DEV as false and drops the check, so it carries neither the contract's schemas nor zod.
  const check = import.meta.env.DEV ? (message: unknown, method: string | null) => void import("../protocol/dev-check").then(module => module.checkFrame(message, method)) : undefined;
  let socket: AgentSocket | null = null;
  // Until the server gives the feed (S1-11), the app lists the threads from thread/list and the status events, for its sidebar.
  const adapter = new TimelineAdapter({
    store: trebellStore,
    transport: { request: (method, params) => socket?.request(method, params) ?? Promise.reject(new RpcUnansweredError(method, "closed")) },
    check,
    newestTurnsOnOpen: true,
    threadList: true,
  });
  appAdapter = adapter;
  const stopFollowing = followShownThread(trebellStore, adapter);
  socket = new AgentSocket({
    url: agentSocketUrl(window.location),
    clientVersion: VERSION,
    accepts: HELLO_FEATURES,
    // The window answers none of the server's requests yet (the approval, question and form cards and the app's tools come with the
    // requests chapter, R1-4), so its hello names none and the server gives it none: each goes to a window that answers it, or waits
    // for one. Should one come all the same, the socket refuses it at once with -32601 (WW-REQ-10), so none waits on this window, where
    // nobody could answer it. The development build checks each first, as it checks every frame.
    answers: ANSWERED_REQUESTS,
    onServerRequest: check ? request => (check(request, null), false) : undefined,
    // The answers to the socket's own initialize and hello, which decide the features, are checked as they come too.
    check,
    onChange: patch => {
      trebellStore.getState().patchConnection(patch);
      if (patch.status === "ready") adapter.connected(patch.features ?? []);
      else if (patch.status === "dropped" || patch.status === "stopped") adapter.dropped();
    },
    onNotification: message => adapter.receive(message),
  });
  socket.start();
  return () => {
    stopFollowing();
    socket?.stop();
    adapter.dispose();
    if (appAdapter === adapter) appAdapter = null;
  };
}
