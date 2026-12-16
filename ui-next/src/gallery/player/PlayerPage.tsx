import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { FramePlayer, type FrameStep } from "../../player/frame-player";
import { SEQUENCES, type SequenceName } from "../../player/sequences";
import { createTrebellStore, itemAt, itemKey, turnItems, turnKey as keyOfTurn, useTrebellStore, type TrebellState, type TrebellStore } from "../../store/store";
import { t, type StringId } from "../../strings/strings";
import styles from "./Player.module.css";

// The gallery's frame player (U1-5): it plays one of the hand-written sequences of 15-wire's examples (src/player/sequences.ts) into a
// store of the page's own, never the app's, at the sequence's pace, faster, or a step at a time, and shows the store as plain text. Each
// item has a row that reads its own item from the store, as a conversation row will, and counts how often it drew, which the e2e
// (ui-next/e2e/frame-player.spec.js) reads to hold that a delta redraws its own item's row once and no other. The page draws again only
// when another sequence starts: the bar and the store's text follow the player and the store by subscriptions of their own, so a step
// draws no row that it does not change. The page's controls, for the tests, are window.__tbPlayer.

const SEQUENCE_TITLES: Readonly<Record<SequenceName, StringId>> = {
  nativeTurn: "gallery.player.sequence.nativeTurn",
  approval: "gallery.player.sequence.approval",
  replacedAttempt: "gallery.player.sequence.replacedAttempt",
  reconnectGap: "gallery.player.sequence.reconnectGap",
  endedDuringDrop: "gallery.player.sequence.endedDuringDrop",
  outOfOrder: "gallery.player.sequence.outOfOrder",
};
const NAMES = Object.keys(SEQUENCES) as SequenceName[];
// "Play faster": this many times the sequence's own pace.
const FASTER = 8;

/** The page's controls, which the tests reach as window.__tbPlayer. */
export interface PlayerDriver {
  sequence(): SequenceName;
  /** Starts a sequence again from its first step, in a new store. */
  load(name: SequenceName): void;
  next(): FrameStep | null;
  step(): boolean;
  play(speed?: number): void;
  pause(): void;
  done(): boolean;
  /** How often each item's row drew, by its item key. */
  renders(): Record<string, number>;
  /** The store's copy of an item. */
  item(threadId: string, turnId: string, itemId: string): unknown;
  itemKey(threadId: string, turnId: string, itemId: string): string;
}

declare global {
  interface Window {
    __tbPlayer?: PlayerDriver;
  }
}

/** One sequence playing: its store, its player, how often each row drew, and who to tell when the player moves. */
interface Session {
  readonly name: SequenceName;
  readonly store: TrebellStore;
  readonly player: FramePlayer;
  readonly renders: Map<string, number>;
  readonly listeners: Set<() => void>;
}

function startSession(name: SequenceName): Session {
  const listeners = new Set<() => void>();
  const store = createTrebellStore();
  const player = new FramePlayer({ store, sequence: SEQUENCES[name], onChange: () => listeners.forEach(listener => listener()) });
  return { name, store, player, renders: new Map(), listeners };
}

export function PlayerGalleryPage() {
  const [session, setSession] = useState(() => startSession("nativeTurn"));

  useEffect(() => {
    const driver: PlayerDriver = {
      sequence: () => session.name,
      load: name => setSession(startSession(name)),
      next: () => session.player.next(),
      step: () => session.player.step(),
      play: (speed = 1) => session.player.play(speed),
      pause: () => session.player.pause(),
      done: () => session.player.done,
      renders: () => Object.fromEntries(session.renders),
      item: (threadId, turnId, itemId) => itemAt(session.store.getState(), keyOfTurn(threadId, turnId), itemKey(threadId, turnId, itemId)) ?? null,
      itemKey,
    };
    window.__tbPlayer = driver;
    // A session left (another sequence, or the page closed) stops playing; it is paused rather than disposed, so the development
    // build's second run of each effect at mount (React's StrictMode) finds its player as it was.
    return () => {
      session.player.pause();
      if (window.__tbPlayer === driver) delete window.__tbPlayer;
    };
  }, [session]);

  return (
    <main className={styles.page} data-tb="player" data-tb-sequence={session.name}>
      <h1 className={styles.title}>{t("gallery.entry.player")}</h1>
      <p className={styles.intro}>{t("gallery.player.intro")}</p>
      <nav className={styles.bar} aria-label={t("gallery.player.sequences")}>
        {NAMES.map(name => (
          <button key={name} type="button" className={styles.button} aria-pressed={name === session.name} data-tb="player.sequence" data-tb-sequence={name} onClick={() => setSession(startSession(name))}>
            {t(SEQUENCE_TITLES[name])}
          </button>
        ))}
      </nav>
      <PlayerBar session={session} onRestart={() => setSession(startSession(session.name))} />
      <h2 className={styles.heading}>{t("gallery.player.items")}</h2>
      <ItemRows session={session} />
      <h2 className={styles.heading}>{t("gallery.player.state")}</h2>
      <StoreText store={session.store} />
    </main>
  );
}

// What the bar shows of the player, as one string, which the bar draws from: the player is not React's state, so the bar reads none of
// it while it draws, and draws again exactly when the string changes.
function usePlayerPlace(session: Session): { readonly position: number; readonly speed: number; readonly sent: readonly unknown[] } {
  const { player, listeners } = session;
  const place = () => JSON.stringify({ position: player.position, speed: player.speed, sent: player.sent });
  const text = useSyncExternalStore(
    listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    place,
    place,
  );
  return JSON.parse(text) as { position: number; speed: number; sent: unknown[] };
}

function PlayerBar({ session, onRestart }: { readonly session: Session; readonly onRestart: () => void }) {
  const { position, speed, sent } = usePlayerPlace(session);
  const { player } = session;
  const done = position >= player.length;
  return (
    <>
      <div className={styles.bar} data-tb="player.controls">
        <button type="button" className={styles.button} data-tb="player.step" disabled={done} onClick={() => player.step()}>
          {t("gallery.player.step")}
        </button>
        <button type="button" className={styles.button} data-tb="player.play" disabled={done} onClick={() => player.play(1)}>
          {t("gallery.player.play")}
        </button>
        <button type="button" className={styles.button} data-tb="player.faster" disabled={done} onClick={() => player.play(FASTER)}>
          {t("gallery.player.playFaster")}
        </button>
        <button type="button" className={styles.button} data-tb="player.pause" disabled={speed === 0} onClick={() => player.pause()}>
          {t("gallery.player.pause")}
        </button>
        <button type="button" className={styles.button} data-tb="player.restart" onClick={onRestart}>
          {t("gallery.player.restart")}
        </button>
        <span className={styles.position} data-tb="player.position" data-tb-step={position}>
          {t("gallery.player.position", { step: position, steps: player.length })}
        </span>
      </div>
      <h2 className={styles.heading}>{t("gallery.player.sent")}</h2>
      <pre className={styles.text} data-tb="player.sent" data-tb-data="">
        {sent.map(request => JSON.stringify(request)).join("\n")}
      </pre>
    </>
  );
}

const selectTurnLists = (state: TrebellState) => state.turns.byThread;

/** A row per item, turn by turn, each reading its own item. */
function ItemRows({ session }: { readonly session: Session }) {
  const byThread = useTrebellStore(session.store, selectTurnLists);
  const turnKeys = Object.values(byThread).flat();
  return (
    <ul className={styles.rows} data-tb="player.items">
      {turnKeys.map(key => (
        <TurnRows key={key} session={session} turnKey={key} />
      ))}
    </ul>
  );
}

function TurnRows({ session, turnKey }: { readonly session: Session; readonly turnKey: string }) {
  const keys = useTrebellStore(session.store, state => turnItems(state, turnKey).keys);
  return keys.map(key => <ItemRow key={key} session={session} turnKey={turnKey} itemKey={key} />);
}

function ItemRow({ session, turnKey, itemKey: key }: { readonly session: Session; readonly turnKey: string; readonly itemKey: string }) {
  const item = useTrebellStore(session.store, state => itemAt(state, turnKey, key) ?? null);
  const row = useRef<HTMLLIElement>(null);
  // Counted once for each drawing the row commits, after it commits; the count shows on the row as data-tb-draws.
  useLayoutEffect(() => {
    const draws = (session.renders.get(key) ?? 0) + 1;
    session.renders.set(key, draws);
    row.current?.setAttribute("data-tb-draws", String(draws));
  });
  return (
    <li ref={row} className={styles.row} data-tb="player.item" data-tb-row-id={key} data-tb-kind={item?.type}>
      <pre className={styles.text} data-tb-data="">
        {JSON.stringify(item, null, 1)}
      </pre>
    </li>
  );
}

function StoreText({ store }: { readonly store: TrebellStore }) {
  const state = useTrebellStore(store, whole => whole);
  const { threads, turns, items, feed, sync, usage, submissions, requests, compactions } = state;
  return (
    <pre className={styles.text} data-tb="player.state" data-tb-data="">
      {JSON.stringify({ threads, turns, items, feed, sync, usage, submissions, requests, compactions }, null, 1)}
    </pre>
  );
}
