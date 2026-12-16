import { useEffect, useRef, useState } from "react";
import { TimelineAdapter } from "../../adapter/timeline-adapter";
import { Conversation } from "../../conversation/Conversation";
import { followShownThread } from "../../conversation/follow-shown-thread";
import { useReadAhead } from "../../conversation/read-ahead";
import { threadRowsSelector } from "../../conversation/rows";
import type { FollowMode } from "../../list/follow";
import { AT_END, type ViewPlace } from "../../list/place";
import type { VirtualListHandle } from "../../list/VirtualList";
import type { SubmitParams } from "../../protocol/wire";
import { createTrebellStore, type CacheState, type TrebellStore } from "../../store/store";
import { t } from "../../strings/strings";
import { ThreadsServer, type Sent } from "./threads-server";
import styles from "./Threads.module.css";

// The gallery's threads page (U1-9): many Trebell Native threads in one store, opened in turn as the sidebar will open them, each drawn
// by the conversation with its own view. Its threads are read through the timeline adapter from a stand-in for the server
// (threads-server.ts), so opening a thread reads its resume and its newest page, its earlier turns come a page at a time, and the
// store keeps the timelines of the threads opened last (CONV-HISTORY-02). The list of threads on the left stands in for the sidebar: a
// press opens a thread, and the pointer resting on a row reads it ahead. Above the conversation a notices lane and below it a draft
// stand in for the shell's, so the conversation's view can be shrunk from either side (CONV-SCROLL-01). The page's controls, for the
// tests, are window.__tbThreads.

/** The threads the page holds: one of 45 turns, one of 40, one of 20, and 110 of 3. */
export const THREAD_IDS: readonly string[] = ["th-long", "th-forty", "th-twenty", ...Array.from({ length: 110 }, (_, index) => `th-${String(index + 1).padStart(3, "0")}`)];
const NAMES: Readonly<Record<string, string>> = { "th-long": "The parser's whole history", "th-forty": "Forty turns on the columns", "th-twenty": "Twenty turns on the tabs" };
const nameOf = (threadId: string): string => NAMES[threadId] ?? `Parser fixes ${threadId.slice(3)}`;
/** The features the page's window takes: the timeline's and the submit. */
const FEATURES: readonly string[] = ["timeline", "streamIdentity", "segments", "phases", "itemRead", "submit"];

/** A row of the shown conversation, for the tests: its key, its kind and its turn. */
export interface ThreadsDriverRow {
  readonly key: string;
  readonly kind: string;
  readonly turnId: string | null;
}

/** The page's controls, which the tests reach as window.__tbThreads. */
export interface ThreadsDriver {
  /** Opens a thread, as a press on its row does. */
  open(threadId: string): void;
  shown(): string | null;
  /** Every request the window sent since the page loaded, or since clearSent. */
  sent(): readonly Sent[];
  clearSent(): void;
  /** The thread's next reads answer after this many ms. */
  delay(threadId: string, ms: number): void;
  failNextPage(threadId: string, reason: string): void;
  forgetCursor(threadId: string): void;
  /** The thread's next send is refused, ms after it is sent. */
  refuseNextSend(threadId: string, reason: string, ms: number): void;
  /** The thread's next send is taken and its submission fails before its turn, ms after it is sent. */
  failNextSend(threadId: string, reason: string, ms: number): void;
  /** A running turn starts in the thread, as another window sent it. */
  turn(threadId: string): void;
  /** The running turn's reply streams for this many seconds, in a turn that starts first when none runs. */
  stream(threadId: string, seconds: number): void;
  /** This many steps start in the running turn, one every everyMs ms (200 when not given). */
  steps(threadId: string, count: number, everyMs?: number): void;
  /** Whether a reply streams in the thread now. */
  streaming(threadId: string): boolean;
  finishTurn(threadId: string): void;
  /** A whole short turn in the thread, as another window ran it. */
  shortTurn(threadId: string): void;
  /** The person's send to the thread, as the composer makes it. */
  send(threadId: string, text: string): void;
  /** Shows or takes away the stand-in notice above the conversation. */
  notice(shown: boolean): void;
  rows(): readonly ThreadsDriverRow[];
  scroller(): HTMLElement | null;
  scrollToIndex(index: number): void;
  scrollToEnd(): void;
  place(): ViewPlace;
  mode(): FollowMode;
  cache(): CacheState;
}

declare global {
  interface Window {
    __tbThreads?: ThreadsDriver;
  }
}

interface Session {
  readonly store: TrebellStore;
  readonly adapter: TimelineAdapter;
  readonly server: ThreadsServer;
}

let sends = 0;

function startSession(): Session {
  const store = createTrebellStore();
  // The adapter is made first and the stand-in hands it its frames, as a socket hands them to the app's adapter.
  const holder: { adapter: TimelineAdapter | null } = { adapter: null };
  const server = new ThreadsServer(THREAD_IDS, nameOf, message => holder.adapter?.receive(message));
  const adapter = new TimelineAdapter({ store, transport: { request: (method, params) => server.request(method, params) }, newestTurnsOnOpen: true });
  holder.adapter = adapter;
  return { store, adapter, server };
}

/** The person's send of a message to a thread, as the composer makes it with Trebell Native's GPT-5.6 at Supervised. */
function sendParams(threadId: string, text: string): SubmitParams {
  sends += 1;
  return {
    clientMessageId: `c-page-${String(sends)}`,
    target: { threadId },
    draft: { text, attachments: [], contextChips: [] },
    harness: "native",
    model: "gpt-5.6",
    provider: "openai",
    thinking: "medium",
    speed: null,
    modelOptions: {},
    permissionMode: "supervised",
    workspaceMode: "current",
    collaborationMode: null,
    providerAgent: null,
    goal: null,
    desktopTools: { browser: true, computer: false },
    followUp: null,
  } as SubmitParams;
}

export function ThreadsGalleryPage() {
  const [session] = useState(startSession);
  const [shown, setShown] = useState<string | null>(null);
  const [notice, setNotice] = useState(false);
  const [inBrowser, setInBrowser] = useState(false);
  const handle = useRef<VirtualListHandle | null>(null);
  const open = (threadId: string): void => {
    setShown(threadId);
    session.adapter.openThread(threadId);
  };
  const latestOpen = useRef(open);
  latestOpen.current = open;

  useEffect(() => {
    setInBrowser(true);
    const { adapter, server, store } = session;
    adapter.connected(FEATURES);
    const rowsOf = (threadId: string) => threadRowsSelector(threadId);
    const driver: ThreadsDriver = {
      open: threadId => latestOpen.current(threadId),
      shown: () => adapter.shownThread,
      sent: () => [...server.sent],
      clearSent: () => {
        server.sent.length = 0;
      },
      delay: (threadId, ms) => server.delay(threadId, ms),
      failNextPage: (threadId, reason) => server.failNextPage(threadId, reason),
      forgetCursor: threadId => server.forgetCursor(threadId),
      refuseNextSend: (threadId, reason, ms) => server.refuseNextSend(threadId, reason, ms),
      failNextSend: (threadId, reason, ms) => server.failNextSend(threadId, reason, ms),
      turn: threadId => {
        server.startTurn(threadId, "Read every part of the parser");
      },
      stream: (threadId, seconds) => {
        if (!server.runs(threadId)) server.startTurn(threadId, "Explain the whole parser");
        server.streamReply(threadId, { seconds });
      },
      steps: (threadId, count, everyMs) => server.runSteps(threadId, count, everyMs),
      streaming: threadId => server.streaming(threadId),
      finishTurn: threadId => server.finishTurn(threadId),
      shortTurn: threadId => server.runShortTurn(threadId, "One more check", "The columns are right."),
      send: (threadId, text) => {
        adapter.submit(sendParams(threadId, text), "GPT-5.6");
      },
      notice: on => setNotice(on),
      rows: () => {
        const threadId = adapter.shownThread;
        return threadId === null ? [] : rowsOf(threadId)(store.getState()).map(row => ({ key: row.key, kind: row.kind, turnId: "turnId" in row ? row.turnId : null }));
      },
      scroller: () => handle.current?.scroller() ?? null,
      scrollToIndex: index => handle.current?.scrollToIndex(index),
      scrollToEnd: () => handle.current?.scrollToEnd(),
      place: () => handle.current?.place() ?? AT_END,
      mode: () => handle.current?.mode() ?? "follow",
      cache: () => store.getState().cache,
    };
    window.__tbThreads = driver;
    return () => {
      if (window.__tbThreads === driver) delete window.__tbThreads;
    };
  }, [session]);

  useEffect(() => () => session.server.dispose(), [session]);
  // The shown thread is read again when its copy turns out of date, as the app's conversation does.
  useEffect(() => followShownThread(session.store, session.adapter), [session]);

  return (
    <main className={styles.page} data-tb="gallery.threads">
      <header className={styles.bar}>
        <h1 className={styles.title}>{t("gallery.entry.threads")}</h1>
      </header>
      <div className={styles.body}>
        <nav className={styles.list} aria-label={t("gallery.threads.list")}>
          {THREAD_IDS.map(threadId => (
            <ThreadRow key={threadId} session={session} threadId={threadId} current={threadId === shown} onOpen={open} />
          ))}
        </nav>
        <div className={styles.main}>
          <div className={styles.notices} data-tb="gallery.threads.notices">
            {notice && (
              <p className={styles.notice} data-tb="gallery.threads.notice">
                {t("gallery.threads.notice")}
              </p>
            )}
          </div>
          {inBrowser && shown !== null && <Conversation key={shown} store={session.store} threadId={shown} handle={handle} onReadEarlier={() => session.adapter.readEarlier(shown)} />}
          <textarea className={styles.draft} data-tb="gallery.threads.draft" aria-label={t("gallery.threads.draft")} rows={1} />
        </div>
      </div>
    </main>
  );
}

/** A thread's row in the stand-in for the sidebar: a press opens the thread, and the pointer resting on it reads it ahead. */
function ThreadRow({ session, threadId, current, onOpen }: { readonly session: Session; readonly threadId: string; readonly current: boolean; readonly onOpen: (threadId: string) => void }) {
  const readAhead = useReadAhead(() => session.adapter.readAhead(threadId));
  return (
    <button
      type="button"
      className={styles.row}
      data-tb="gallery.threads.row"
      data-tb-thread-id={threadId}
      aria-current={current ? "true" : undefined}
      onClick={() => onOpen(threadId)}
      onPointerEnter={readAhead.onPointerEnter}
      onPointerLeave={readAhead.onPointerLeave}
    >
      <span data-tb-data="">{nameOf(threadId)}</span>
    </button>
  );
}
