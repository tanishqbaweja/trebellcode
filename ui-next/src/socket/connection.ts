import { TimelineAdapter } from "../adapter/timeline-adapter";
import { VERSION } from "../build-info";
import { followShownThread } from "../conversation/follow-shown-thread";
import { RequestInbox } from "../requests/inbox";
import { windowTools } from "../requests/window-tools";
import { harnessChanged } from "../harness/status";
import { followAttention } from "../shell/attention";
import { trebellStore } from "../store/store";
import { usageMoved } from "../usage/open";
import { followNative, readBootstrap } from "./bootstrap";
import { AgentSocket, ANSWERED_REQUESTS, HELLO_FEATURES, RpcUnansweredError } from "./agent-socket";
import { pushed } from "./pushed";

// The app's connection to Trebell's server: the agent socket, opened on the page's own origin whatever the active harness is (M1,
// WIRE-SOCKET-01), and the server's version from /api/bootstrap, read once as the app starts and kept so the error screen asks for
// nothing (LAYOUT-ERROR-01). Both report into the store, the socket's frames through the timeline adapter, which also reads again what
// a drop or a missing piece left out (WIRE-RESYNC-01, WIRE-RESYNC-02). The app draws the shown thread's conversation, so the adapter
// opens a thread with its newest turns, and the shown thread is read again as soon as its copy turns out of date (CONV-SYNC-03).

/** The agent socket's address on the page's own origin: ws: for an http: page, wss: for an https: one. */
export function agentSocketUrl(location: Pick<Location, "protocol" | "host">): string {
  return `${location.protocol === "https:" ? "wss:" : "ws:"}//${location.host}/api/agent/ws`;
}

// The app's timeline adapter while the connection runs: the sidebar opens threads, reads them ahead and moves them through it.
let appAdapter: TimelineAdapter | null = null;

/** The app's timeline adapter, once the connection has started; null before and after. */
export const appTimeline = (): TimelineAdapter | null => appAdapter;

/** The slow actions' code comes once the window is connected. Where it cannot be had, Settings says so in the place of their rows. */
const withJobs = (take: (jobs: typeof import("../settings/job/jobs")) => unknown): void => void import("../settings/job/jobs").then(take, () => {});

/** Startup already read the setup. Refresh it only on focus or a reconnect. */
export function startConnection(): () => void {
  const focused = (): void => {
    void readBootstrap();
    adapter.comeBack();
  };
  window.addEventListener("focus", focused);
  let connected = false;
  // The development build checks every frame against the wire contract and logs what does not match. The production build reads
  // import.meta.env.DEV as false and drops the check, so it carries neither the contract's schemas nor zod.
  const check = import.meta.env.DEV ? (message: unknown, method: string | null) => void import("../protocol/dev-check").then(module => module.checkFrame(message, method)) : undefined;
  let socket: AgentSocket | null = null;
  // Use thread/list only when the server did not switch on the feed.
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
    answers: ANSWERED_REQUESTS,
    onServerRequest: request => {
      if (inbox.receive(request)) return true;
      check?.(request, null);
      return tools.receive(request, trebellStore.getState().connection.features.includes("toolAccess"));
    },
    onFirstAnswer: () => inbox.firstAnswer(),
    // The answers to the socket's own initialize and hello, which decide the features, are checked as they come too.
    check,
    onChange: patch => {
      // Mark the previous provider unconfirmed before a ready socket can wake a composer.
      if (patch.status === "ready" && connected) void readBootstrap();
      trebellStore.getState().patchConnection(patch);
      if (patch.status === "ready") {
        connected = true;
        adapter.connected(patch.features ?? []);
        if (patch.features?.includes("jobs")) withJobs(jobs => jobs.readJobs());
      }
      else if (patch.status === "dropped" || patch.status === "stopped") {
        tools.dropped();
        inbox.dropped();
        adapter.dropped();
      }
    },
    onNotification: message => {
      if (message.method === "serverRequest/resolved") tools.resolved(message.params);
      else if (message.method === "trebell/harness/changed") {
        const status = harnessChanged(message.params);
        if (status?.kind === "native") followNative(status);
      }
      else if (message.method === "trebell/job/changed") withJobs(jobs => jobs.learnFrom(message.params));
      else if (message.method === "trebell/usage/changed") usageMoved();
      else pushed.get(message.method)?.(message.params);
      adapter.receive(message);
    },
  });
  // The composers load after the first paint, and their drafts with them.
  const inbox = new RequestInbox(trebellStore, adapter, socket, undefined, (threadId, words) => void import("../app/app-composer").then(({ keepWords }) => keepWords(threadId, words)));
  const tools = windowTools(socket);
  const stopAttention = followAttention(trebellStore);
  socket.start();
  return () => {
    stopAttention();
    inbox.dispose();
    window.removeEventListener("focus", focused);
    stopFollowing();
    socket?.stop();
    adapter.dispose();
    if (appAdapter === adapter) appAdapter = null;
  };
}
