import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { TimelineAdapter } from "../../adapter/timeline-adapter";
import { nativeModelsOf, type NativeModels } from "../../composer/catalog";
import { savedKey } from "../../composer/choices";
import { useClassicSettings } from "../../composer/ClassicSettings";
import { Composer, type ComposerSend, type ComposerStop, type SendPicks } from "../../composer/Composer";
import { NEW_DRAFT_KEY, threadDraftKey } from "../../composer/drafts";
import { LOADING_PICKS, savedPicksOf, withSaved, type SavedPicks, type SavedPicksSource } from "../../composer/saved-picks";
import type { ModelsState } from "../../composer/send-state";
import { pageComposerSession, type ComposerSession } from "../../composer/session";
import { Conversation } from "../../conversation/Conversation";
import { followShownThread } from "../../conversation/follow-shown-thread";
import type { VirtualListHandle } from "../../list/VirtualList";
import type { SubmitParams, ThreadCost } from "../../protocol/wire";
import { createTrebellStore, type TrebellStore } from "../../store/store";
import { t } from "../../strings/strings";
import { ThreadsServer, type Sent } from "../threads/threads-server";
import styles from "./ComposerPage.module.css";

// The gallery's composer page (U1-10): the composer docked under a thread's conversation (LAYOUT-COMPOSER-01), with a draft for each
// place it can be in: Trebell Native threads of 40 and 20 turns in project "parser", a General chat, and the start screen's new draft,
// centred where no conversation shows. The threads are read through the timeline adapter from the gallery's stand-in for the server
// (threads-server.ts). The drafts and the picks are the page's own session's, kept in the browser as the app keeps them. Each send goes
// to a send of the page's own, which keeps it with what it goes with and hands it to the stand-in as a submit, so its message shows in
// the conversation; each Stop and Configure is kept, and Compact goes to the stand-in. Files go to the server's own attachment routes.
// The model list is Trebell Native's on OpenAI (GPT-6 Luna, its default, GPT-5.6 and GPT-5) unless a test gives another, as the server
// answers GET /api/models; the settings the pickers read and save are the page's own, as the server keeps them. The page's controls, for
// the tests, are window.__tbComposer: the connection, the models, the settings and their saves, a thread's slow, held or failed reads, a
// harness switch, the follow-up setting, a turn, its usage and its Stop.

/** A place the composer can be in: a thread, or the start screen's new draft (thread null). */
interface Place {
  readonly id: string;
  readonly threadId: string | null;
  readonly inProject: boolean;
  /** The thread's name, as its server holds it; the new draft has none. */
  readonly name: string | null;
}

/** The place the page opens on: the thread of 40 turns. */
const FIRST: Place = { id: "th-forty", threadId: "th-forty", inProject: true, name: "Forty turns on the columns" };
const START: Place = { id: "new", threadId: null, inProject: true, name: null };
const PLACES: readonly Place[] = [
  FIRST,
  { id: "th-twenty", threadId: "th-twenty", inProject: true, name: "Twenty turns on the tabs" },
  { id: "th-general", threadId: "th-general", inProject: false, name: "How parsers count columns" },
  START,
];
const THREAD_IDS = PLACES.flatMap(place => (place.threadId === null ? [] : [place.threadId]));
const nameOf = (threadId: string): string => PLACES.find(place => place.threadId === threadId)?.name ?? threadId;
const draftKeyOf = (place: Place): string => (place.threadId === null ? NEW_DRAFT_KEY : threadDraftKey(place.threadId));
/** The features the page's window takes: the timeline's and the submit. */
const FEATURES: readonly string[] = ["timeline", "streamIdentity", "segments", "phases", "itemRead", "submit"];

/** The model list the page opens with: Trebell Native's on OpenAI, as the server answers GET /api/models, GPT-6 Luna its default. */
const CATALOG = {
  provider: "openai",
  agentRuntime: "native",
  ready: true,
  models: ["gpt-5", "gpt-5.6", "gpt-6-luna"],
  defaultModel: "gpt-6-luna",
  metadata: {
    provider: "openai",
    models: [
      { id: "gpt-6-luna", name: "GPT-6 Luna", created: 1_790_000_000 },
      { id: "gpt-5.6", name: "GPT-5.6", created: 1_780_000_000 },
      { id: "gpt-5", name: "GPT-5", created: 1_760_000_000 },
    ],
  },
  error: null,
};

/** A send the page kept: the place it came from, its text, its files, how it followed a running turn and what it went with. */
export interface ComposerSendRecord {
  readonly place: string;
  readonly text: string;
  readonly followUp: "queue" | "steer" | null;
  readonly attachments: SubmitParams["draft"]["attachments"];
  readonly chips: SubmitParams["draft"]["contextChips"];
  readonly picks: SendPicks;
}

/**
 * The settings the page's pickers read and save, as the server keeps them: read at once, or held until a test answers them; each save
 * kept, in the shape POST /api/settings is sent.
 */
class PageSettings implements SavedPicksSource {
  readonly saves: Record<string, unknown>[] = [];
  #saved: SavedPicks = savedPicksOf({});
  readonly #listeners = new Set<() => void>();

  get = (): SavedPicks => this.#saved;

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  /** The settings as the server answers them; null holds them, as a read still on its way. */
  answer(settings: Readonly<Record<string, unknown>> | null): void {
    this.#set(settings === null ? LOADING_PICKS : savedPicksOf(settings));
  }

  saveThinking = (provider: string | null, model: string, level: string | null): void => {
    const efforts = withSaved(this.#saved.efforts, savedKey(provider, model), level);
    this.saves.push({ modelReasoningEfforts: efforts });
    this.#set({ ...this.#saved, efforts });
  };

  saveSpeed = (provider: string | null, model: string, tier: string | null): void => {
    const tiers = withSaved(this.#saved.tiers, savedKey(provider, model), tier);
    this.saves.push({ modelServiceTiers: tiers });
    this.#set({ ...this.#saved, tiers });
  };

  #set(next: SavedPicks): void {
    this.#saved = next;
    for (const listener of [...this.#listeners]) listener();
  }
}

/** How often the composer, the conversation's rows and the rest of the page drew since the counts were last set back. */
export interface ComposerDraws {
  composer: number;
  rows: number;
  page: number;
}

/** The page's controls, which the tests reach as window.__tbComposer. */
export interface ComposerDriver {
  /** The sends the composer handed over, in order. */
  sends(): readonly ComposerSendRecord[];
  /** Every request the window sent to the stand-in, in order. */
  sent(): readonly Sent[];
  /** While on, the stand-in answers no send until releaseSends. */
  holdSends(on: boolean): void;
  releaseSends(): void;
  /** The connection to the server ready, or down. */
  connect(ready: boolean): void;
  /** The models: ready (the list the page has), loading, none (empty), or failed with the server's reason. */
  models(state: ModelsState["state"], reason: string): void;
  /** The model list as the server answers GET /api/models, in place of the one the page has. */
  catalog(answer: unknown): void;
  /** The settings as the server answers GET /api/settings; null holds them, as a read still on its way. */
  settings(answer: Readonly<Record<string, unknown>> | null): void;
  /** The settings each Thinking or Speed pick saved, in order, as POST /api/settings is sent. */
  settingsSaves(): readonly Record<string, unknown>[];
  /** The thread's reads, its resume and its pages, answer after this many ms from now on. */
  slowReads(threadId: string, ms: number): void;
  /** The thread's reads wait from now on, unanswered until releaseReads. */
  holdReads(threadId: string): void;
  /** Answers every read held, and holds none from now on. */
  releaseReads(): void;
  /** The thread's next resume fails with the server's reason. */
  failRead(threadId: string, reason: string): void;
  /** How often Configure was pressed. */
  configures(): number;
  palettes(): number;
  newProject(path: string): void;
  failCompact(threadId: string, reason: string): void;
  /** The setting for messages sent during a turn. */
  followUp(mode: "queue" | "steer"): void;
  /** A running turn starts in the thread, as another window sent it. */
  turn(threadId: string): void;
  finishTurn(threadId: string): void;
  /** The server takes the Stop of the thread's turn. */
  stopping(threadId: string): void;
  /** The Stops pressed, by the thread they stop (or the draft's key before its thread exists). */
  stops(): readonly string[];
  /** The usage of the thread's turn after a model call: the call's input, the model's window (null for none known) and the turn's total. */
  usage(threadId: string, reading: { readonly input: number; readonly window: number | null; readonly total: number; readonly cost?: ThreadCost }): void;
  /** What the thread came to, with no word on its tokens. */
  cost(threadId: string, cost: ThreadCost | null): void;
  resetDraws(): void;
  draws(): ComposerDraws;
}

declare global {
  interface Window {
    __tbComposer?: ComposerDriver;
  }
}

interface Session {
  readonly store: TrebellStore;
  readonly adapter: TimelineAdapter;
  readonly server: ThreadsServer;
  readonly composer: ComposerSession;
  readonly settings: PageSettings;
  readonly sends: ComposerSendRecord[];
  readonly stops: string[];
  configures: number;
  readonly draws: ComposerDraws;
}

function startSession(): Session {
  const store = createTrebellStore();
  // The page's window is connected from its first frame: its socket is the stand-in, which a test takes down and brings back.
  store.getState().patchConnection({ status: "ready", hello: "answered", features: FEATURES });
  const holder: { adapter: TimelineAdapter | null } = { adapter: null };
  const server = new ThreadsServer(THREAD_IDS, nameOf, message => holder.adapter?.receive(message));
  const adapter = new TimelineAdapter({ store, transport: { request: (method, params) => server.request(method, params) }, newestTurnsOnOpen: true });
  holder.adapter = adapter;
  return { store, adapter, server, composer: pageComposerSession(), settings: new PageSettings(), sends: [], stops: [], configures: 0, draws: { composer: 0, rows: 0, page: 0 } };
}

let submits = 0;

/** A send's submit, as the app's makes it, with what the composer's pickers show (WIRE-SUBMIT-01). */
function submitParams(threadId: string, send: ComposerSend): SubmitParams {
  submits += 1;
  return {
    clientMessageId: `c-composer-${String(submits)}`,
    target: { threadId },
    draft: send.draft,
    harness: "native",
    model: send.picks.model,
    provider: send.picks.provider,
    thinking: send.picks.thinking,
    speed: send.picks.speed,
    modelOptions: {},
    permissionMode: send.picks.permissionMode,
    workspaceMode: "current",
    collaborationMode: null,
    providerAgent: null,
    goal: null,
    desktopTools: { browser: true, computer: false },
    followUp: send.followUp,
  };
}

/** A model call's token counts, all of them its input, as the stand-in reports a call. */
const counts = (tokens: number) => ({ totalTokens: tokens, inputTokens: tokens, cachedInputTokens: 0, cacheWriteInputTokens: 0, outputTokens: 0, reasoningOutputTokens: 0 });

export function ComposerGalleryPage() {
  const [session] = useState(startSession);
  const settings = useClassicSettings();
  const palettes = useRef(0);
  const [newProject, setNewProject] = useState("H:/work/parser");
  const [shown, setShown] = useState<Place>(FIRST);
  // The list the page offers once ready, and the models as the composer sees them: that list, or a state with none to offer.
  const listed = useRef<NativeModels>(nativeModelsOf(CATALOG, true));
  const [models, setModels] = useState<NativeModels>(listed.current);
  const startNow = () => session.settings.get().newThread;
  const named = useSyncExternalStore(listener => session.settings.subscribe(listener), startNow, startNow);
  const [followUpMode, setFollowUpMode] = useState<"queue" | "steer">("queue");
  const [inBrowser, setInBrowser] = useState(false);
  const handle = useRef<VirtualListHandle | null>(null);

  useLayoutEffect(() => {
    session.draws.page += 1;
  });

  const open = (place: Place): void => {
    setShown(place);
    if (place.threadId === null) session.adapter.showThread(null);
    else session.adapter.openThread(place.threadId);
  };

  useEffect(() => {
    setInBrowser(true);
    const { adapter, server, store, composer } = session;
    adapter.connected(FEATURES);
    adapter.openThread(FIRST.threadId ?? "");
    const stopPersisting = composer.persist();
    const driver: ComposerDriver = {
      sends: () => [...session.sends],
      sent: () => [...server.sent],
      holdSends: on => server.holdSends(on),
      releaseSends: () => server.releaseSends(),
      connect: ready => {
        store.getState().patchConnection({ status: ready ? "ready" : "dropped" });
        if (ready) adapter.connected(FEATURES);
        else adapter.dropped();
      },
      models: (state, reason) => setModels(state === "ready" ? listed.current : { state: { state, reason: reason || null }, provider: listed.current.provider, models: [], defaultModel: null }),
      catalog: answer => {
        listed.current = nativeModelsOf(answer, true);
        setModels(listed.current);
      },
      settings: answer => session.settings.answer(answer),
      settingsSaves: () => [...session.settings.saves],
      slowReads: (threadId, ms) => server.delay(threadId, ms),
      holdReads: threadId => server.holdReads(threadId),
      releaseReads: () => server.releaseReads(),
      failRead: (threadId, reason) => server.failNextRead(threadId, reason),
      configures: () => session.configures,
      palettes: () => palettes.current,
      newProject: setNewProject,
      failCompact: (threadId, reason) => server.failNextCompact(threadId, reason),
      followUp: mode => setFollowUpMode(mode),
      turn: threadId => {
        server.startTurn(threadId, "Read every part of the parser");
      },
      finishTurn: threadId => server.finishTurn(threadId),
      stopping: threadId => server.stopping(threadId),
      stops: () => [...session.stops],
      usage: (threadId, { input, window, total, cost }) => server.usage(threadId, { total: counts(total), last: counts(input), modelContextWindow: window, cost: null }, cost),
      cost: (threadId, cost) => server.cost(threadId, cost),
      resetDraws: () => {
        session.draws.composer = 0;
        session.draws.rows = 0;
        session.draws.page = 0;
      },
      draws: () => ({ ...session.draws }),
    };
    window.__tbComposer = driver;
    return () => {
      stopPersisting();
      if (window.__tbComposer === driver) delete window.__tbComposer;
    };
  }, [session]);

  useEffect(() => () => session.server.dispose(), [session]);
  // The shown thread is read again when its copy turns out of date, as the app's conversation does.
  useEffect(() => followShownThread(session.store, session.adapter), [session]);

  const send = (sent: ComposerSend): void => {
    session.sends.push({ place: sent.threadId ?? NEW_DRAFT_KEY, text: sent.draft.text, followUp: sent.followUp, attachments: sent.draft.attachments, chips: sent.draft.contextChips, picks: sent.picks });
    // A new draft's send starts a thread, which is the start screen's to show (LAYOUT-START-01); the page keeps it and sends nothing.
    if (sent.threadId !== null) session.adapter.submit(submitParams(sent.threadId, sent), sent.picks.modelLabel);
  };
  const stop = (stopped: ComposerStop): void => {
    session.stops.push(stopped.threadId ?? stopped.draftKey);
  };
  const compact = (threadId: string): boolean => session.adapter.compact(threadId);
  const configure = (): void => {
    session.configures += 1;
    settings.show();
  };
  // Retry reads the shown thread again, as the app's does: the window shows it already.
  const readThread = (threadId: string): void => {
    session.adapter.showThread(threadId);
  };
  const drawComposer = (): void => {
    session.draws.composer += 1;
  };
  const drawRow = (): void => {
    session.draws.rows += 1;
  };

  const draftKey = draftKeyOf(shown);
  const threadId = shown.threadId;
  return (
    <main className={styles.page} data-tb="gallery.composer">
      <header className={styles.bar}>
        <h1 className={styles.title}>{t("gallery.entry.composer")}</h1>
      </header>
      <div className={styles.body}>
        <Places session={session} shown={shown} onOpen={open} />
        <div className={styles.main} data-tb="gallery.composer.main">
          {inBrowser && threadId !== null && (
            <Conversation key={threadId} store={session.store} threadId={threadId} handle={handle} onDraw={drawRow} onReadEarlier={() => session.adapter.readEarlier(threadId)} />
          )}
          <Composer
            key={draftKey}
            session={session.composer}
            store={session.store}
            draftKey={draftKey}
            threadId={threadId}
            place={threadId === null ? "centred" : "docked"}
            inProject={shown.inProject}
            project={shown.inProject ? { path: threadId ? "H:/work/parser" : newProject, environmentId: null } : null}
            commands={{ newChat: () => open(START), commandPalette: () => { palettes.current += 1; } }}
            harness={t("harness.native")}
            models={models}
            saved={session.settings}
            namedModel={named?.model ?? null}
            followUpMode={followUpMode}
            onSend={send}
            onStop={stop}
            onCompact={compact}
            onConfigure={configure}
            onReadThread={readThread}
            onDraw={drawComposer}
          />
          {settings.dialog}
        </div>
      </div>
    </main>
  );
}

/** The places the composer can be in, standing in for the sidebar: a press opens one. */
function Places({ session, shown, onOpen }: { readonly session: Session; readonly shown: Place; readonly onOpen: (place: Place) => void }) {
  useLayoutEffect(() => {
    session.draws.page += 1;
  });
  return (
    <nav className={styles.list} aria-label={t("gallery.composer.places")}>
      {PLACES.map(place => (
        <button
          key={place.id}
          type="button"
          className={styles.row}
          data-tb="gallery.composer.place"
          data-tb-place={place.id}
          aria-current={place.id === shown.id ? "true" : undefined}
          onClick={() => onOpen(place)}
        >
          {place.name === null ? <span>{t("gallery.composer.new")}</span> : <span data-tb-data="">{place.name}</span>}
        </button>
      ))}
    </nav>
  );
}
