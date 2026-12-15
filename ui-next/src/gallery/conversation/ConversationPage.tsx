import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Conversation } from "../../conversation/Conversation";
import { followShownThread } from "../../conversation/follow-shown-thread";
import { threadRowsSelector } from "../../conversation/rows";
import type { VirtualListHandle } from "../../list/VirtualList";
import { CONVERSATION_SEQUENCES, type ConversationSequenceName } from "../../player/conversation-sequences";
import { FramePlayer, type FrameStep, type SentRequest } from "../../player/frame-player";
import { THREAD } from "../../player/sequences";
import { createTrebellStore, type TrebellStore } from "../../store/store";
import { t, type StringId } from "../../strings/strings";
import styles from "./ConversationPage.module.css";

// The gallery's conversation (U1-6, U1-7): one of the conversation's sequences (src/player/conversation-sequences.ts) played by the frame
// player into a store of the page's own, through the timeline adapter, and drawn by the conversation itself in the virtual list, as a
// window that shows thread th-41 draws it. Each sequence also opens again as after a reload: a new store reads the thread as the server
// stores it. The page keeps the shown thread read again when its copy turns out of date (follow-shown-thread.ts), as the app's
// conversation does. The list draws only in the browser: a drawing outside it (the strings check) draws the page's bar alone, and the
// gallery's page of rows (RowsPage.tsx) draws every kind of row for that check. Each row counts its drawings, as the frame player's
// rows do, which the e2e reads to hold that a delta draws its own row alone (PERF-P1). The page's controls, for the tests, are
// window.__tbConversation.

const TITLES: Readonly<Record<ConversationSequenceName, StringId>> = {
  liveTurn: "gallery.conversation.sequence.liveTurn",
  storedTurns: "gallery.conversation.sequence.storedTurns",
  turnEnds: "gallery.conversation.sequence.turnEnds",
  compactions: "gallery.conversation.sequence.compactions",
  reopenedCompaction: "gallery.conversation.sequence.reopenedCompaction",
  outOfDate: "gallery.conversation.sequence.outOfDate",
  brokenRow: "gallery.conversation.sequence.brokenRow",
  longReplies: "gallery.conversation.sequence.longReplies",
  toolTurn: "gallery.conversation.sequence.toolTurn",
  parallel: "gallery.conversation.sequence.parallel",
  reasoning: "gallery.conversation.sequence.reasoning",
  folds: "gallery.conversation.sequence.folds",
  stopped: "gallery.conversation.sequence.stopped",
  stopping: "gallery.conversation.sequence.stopping",
  resumedRunning: "gallery.conversation.sequence.resumedRunning",
  clock: "gallery.conversation.sequence.clock",
  waits: "gallery.conversation.sequence.waits",
  brokenStep: "gallery.conversation.sequence.brokenStep",
};
const NAMES = Object.keys(CONVERSATION_SEQUENCES) as ConversationSequenceName[];
// "Play faster": this many times the sequence's own pace.
const FASTER = 8;

/** A row as the conversation's rows give it, for the tests: its key, its kind and the turn it is in, when it is in one. */
export interface DriverRow {
  readonly key: string;
  readonly kind: string;
  readonly turnId: string | null;
}

/** The page's controls, which the tests reach as window.__tbConversation. */
export interface ConversationDriver {
  sequence(): ConversationSequenceName;
  /** Whether the thread was opened again as after a reload. */
  reopened(): boolean;
  /** Starts a sequence from its first step, in a new store. */
  load(name: ConversationSequenceName): void;
  /** Opens the sequence's thread again as after a reload, in a new store. */
  reload(): void;
  next(): FrameStep | null;
  step(): boolean;
  /** Plays the steps up to the given time, or to the end, letting each answer reach the adapter before the next step. */
  playTo(at?: number): Promise<void>;
  done(): boolean;
  /** Every request the window sent. */
  sent(): readonly SentRequest[];
  /** The conversation's rows in order, from the store. */
  rows(): readonly DriverRow[];
  /** Each row's height estimate, by its key, as the list holds it for a row until it measures the row: at the lane's width now. */
  estimates(): Readonly<Record<string, number>>;
  /** How current the thread's copy is. */
  sync(): string | null;
  /** Stops the rows a test build breaks from breaking, so Reload draws them. */
  mend(): void;
  /** How often each row drew since the sequence started, by its key: the render count PERF-P1 is held by. */
  renders(): Record<string, number>;
  /** The turns whose Force stop the person pressed, in order. */
  forceStops(): readonly string[];
  scroller(): HTMLElement | null;
  scrollToIndex(index: number): void;
  scrollToEnd(): void;
}

declare global {
  interface Window {
    __tbConversation?: ConversationDriver;
  }
}

/**
 * One sequence playing: its own number, its store, its player, who to tell when the player moves, how often each row drew, and the Force
 * stops pressed.
 */
interface Session {
  readonly id: number;
  readonly name: ConversationSequenceName;
  readonly reopened: boolean;
  readonly store: TrebellStore;
  readonly player: FramePlayer;
  readonly listeners: Set<() => void>;
  readonly renders: Map<string, number>;
  readonly drew: (rowKey: string) => void;
  readonly forceStops: string[];
  readonly forceStop: (turnId: string) => void;
}

let sessions = 0;

function startSession(name: ConversationSequenceName, reopened: boolean): Session {
  sessions += 1;
  const listeners = new Set<() => void>();
  const store = createTrebellStore();
  const sequence = CONVERSATION_SEQUENCES[name];
  const player = new FramePlayer({
    store,
    sequence: reopened ? sequence.reopen : sequence.live,
    // The conversation opens a thread with its newest turns, as the app's conversation does.
    newestTurnsOnOpen: true,
    onChange: () => listeners.forEach(listener => listener()),
  });
  const renders = new Map<string, number>();
  const forceStops: string[] = [];
  return {
    id: sessions,
    name,
    reopened,
    store,
    player,
    listeners,
    renders,
    drew: rowKey => renders.set(rowKey, (renders.get(rowKey) ?? 0) + 1),
    forceStops,
    forceStop: turnId => forceStops.push(turnId),
  };
}

// Lets the answers the player gave reach the adapter: they come as promises, as a socket's do.
const settle = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 0));

export function ConversationGalleryPage() {
  const [session, setSession] = useState(() => startSession("liveTurn", false));
  const [mended, setMended] = useState(false);
  const [inBrowser, setInBrowser] = useState(false);
  const handle = useRef<VirtualListHandle | null>(null);
  // The rows the sequence's test build breaks, until the test mends them; a new sequence starts with its own.
  const listed = CONVERSATION_SEQUENCES[session.name].breaks;
  const breaks = useMemo(() => (!mended && listed ? new Set(listed) : null), [listed, mended]);

  useEffect(() => {
    setInBrowser(true);
  }, []);

  // The shown thread is read again when its copy turns out of date, as long as the session plays.
  useEffect(() => followShownThread(session.store, session.player.adapter), [session]);

  useEffect(() => {
    const start = (name: ConversationSequenceName, reopened: boolean): void => {
      setMended(false);
      setSession(startSession(name, reopened));
    };
    const rowsOf = threadRowsSelector(THREAD);
    const driver: ConversationDriver = {
      sequence: () => session.name,
      reopened: () => session.reopened,
      load: name => start(name, false),
      reload: () => start(session.name, true),
      next: () => session.player.next(),
      step: () => session.player.step(),
      playTo: async (at = Number.POSITIVE_INFINITY) => {
        for (let next = session.player.next(); next && next.at <= at; next = session.player.next()) {
          session.player.step();
          await settle();
        }
      },
      done: () => session.player.done,
      sent: () => session.player.sent,
      rows: () => rowsOf(session.store.getState()).map(row => ({ key: row.key, kind: row.kind, turnId: "turnId" in row ? row.turnId : null })),
      estimates: () => handle.current?.estimates() ?? {},
      sync: () => session.store.getState().sync.byThread[THREAD] ?? null,
      mend: () => setMended(true),
      renders: () => Object.fromEntries(session.renders),
      forceStops: () => [...session.forceStops],
      scroller: () => handle.current?.scroller() ?? null,
      scrollToIndex: index => handle.current?.scrollToIndex(index),
      scrollToEnd: () => handle.current?.scrollToEnd(),
    };
    window.__tbConversation = driver;
    // A session left (another sequence, or the page closed) stops playing; it is paused rather than disposed, so the development
    // build's second run of each effect at mount (React's StrictMode) finds its player as it was.
    return () => {
      session.player.pause();
      if (window.__tbConversation === driver) delete window.__tbConversation;
    };
  }, [session]);

  return (
    <main className={styles.page} data-tb="gallery.conversation" data-tb-sequence={session.name} data-tb-reopened={String(session.reopened)}>
      <header className={styles.bar}>
        <h1 className={styles.title}>{t("gallery.entry.conversation")}</h1>
        <nav className={styles.buttons} aria-label={t("gallery.player.sequences")}>
          {NAMES.map(name => (
            <button
              key={name}
              type="button"
              className={styles.button}
              aria-pressed={name === session.name}
              data-tb="conversation.sequence"
              data-tb-sequence={name}
              onClick={() => {
                setMended(false);
                setSession(startSession(name, false));
              }}
            >
              {t(TITLES[name])}
            </button>
          ))}
        </nav>
        <Controls session={session} onReload={() => setSession(startSession(session.name, true))} />
      </header>
      {/* Each session draws a conversation of its own, as a new page does: what its rows remember (the turns that folded once) starts again. */}
      {inBrowser && (
        <Conversation key={session.id} store={session.store} threadId={THREAD} handle={handle} breaks={breaks} onDraw={session.drew} onForceStop={session.forceStop} />
      )}
    </main>
  );
}

// Where the player is, as one string the bar draws from: the player is not React's state, so the bar reads none of it while it draws.
function usePlace(session: Session): { readonly position: number; readonly speed: number } {
  const { player, listeners } = session;
  const place = () => `${String(player.position)} ${String(player.speed)}`;
  const text = useSyncExternalStore(
    listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    place,
    place,
  );
  const [position = 0, speed = 0] = text.split(" ").map(Number);
  return { position, speed };
}

function Controls({ session, onReload }: { readonly session: Session; readonly onReload: () => void }) {
  const { position, speed } = usePlace(session);
  const { player } = session;
  const done = position >= player.length;
  return (
    <div className={styles.buttons} data-tb="conversation.controls">
      <button type="button" className={styles.button} data-tb="conversation.step" disabled={done} onClick={() => player.step()}>
        {t("gallery.player.step")}
      </button>
      <button type="button" className={styles.button} data-tb="conversation.faster" disabled={done || speed > 0} onClick={() => player.play(FASTER)}>
        {t("gallery.player.playFaster")}
      </button>
      <button type="button" className={styles.button} data-tb="conversation.reload" onClick={onReload}>
        {t("gallery.conversation.reload")}
      </button>
      <span className={styles.position} data-tb="conversation.position" data-tb-step={position}>
        {t("gallery.player.position", { step: position, steps: player.length })}
      </span>
    </div>
  );
}
