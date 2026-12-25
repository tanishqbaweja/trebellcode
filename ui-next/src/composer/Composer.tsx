import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ChangeEvent, type ClipboardEvent, type DragEvent, type ReactNode } from "react";
import { ClipboardTextIcon } from "@phosphor-icons/react/dist/csr/ClipboardText";
import { FileIcon } from "@phosphor-icons/react/dist/csr/File";
import { FileTextIcon } from "@phosphor-icons/react/dist/csr/FileText";
import { FileVideoIcon } from "@phosphor-icons/react/dist/csr/FileVideo";
import { ImageIcon } from "@phosphor-icons/react/dist/csr/Image";
import { PlusIcon } from "@phosphor-icons/react/dist/csr/Plus";
import { WaveformIcon } from "@phosphor-icons/react/dist/csr/Waveform";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import { formatSize } from "../format/sizes";
import { HarnessAbout } from "../harness/HarnessAbout";
import { notReady, useStatus } from "../harness/status";
import { countComposer } from "../perf";
import { pressOnce } from "../press/press-once";
import type { SubmitDraft, ThreadCost, TokenUsage } from "../protocol/wire";
import { refusable } from "../requests/inbox";
import { useTrebellStore, type TrebellStore } from "../store/store";
import { t } from "../strings/strings";
import { desktopPicker, droppedSources, fileSource, holdsFiles } from "./browser-files";
import type { NativeModel, NativeModels } from "./catalog";
import { accessChoice, modelChoice, speedChoice, thinkingChoice, withOwnLevels, type AccessLevel, type AccessLimits, type EffortLimits } from "./choices";
import { contextCosts, contextReading, contextShown, contextTip } from "./context-meter";
import { EMPTY_DRAFT, type Draft, type DraftFile, type NoteLine } from "./drafts";
import type { FileKind } from "./files";
import { MAX_DRAFT_CHARS, MAX_NOTE_CHARS } from "./limits";
import { sameProject, type ComposerProject } from "./mentions";
import { onModelPickerCommand } from "./model-picker-command";
import { pasteRoute } from "./paste";
import type { DraftPicks, NativeUse, TurnMode } from "./picks";
import { openSettings } from "../settings/open";
import { AccessPicker, ModelPicker, SpeedPicker, ThinkingPicker, type OtherProvider } from "./Pickers";
import { HarnessOptions, harnessOptionsOf } from "./HarnessOptions";
import type { ComposerRuntime, SavedPicks, SavedPicksSource } from "./saved-picks";
import { composerButton, sendReasonText, type ComposerButton, type ComposerStatus, type ModelsState } from "./send-state";
import { submitDraftOf } from "./sent-drafts";
import type { ComposerSession } from "./session";
import { agentCommandIn, commandToken, type ComposerCommands } from "./slash";
import { useComposerInput } from "./use-composer-input";
import { useSkills } from "./use-skills";
import { threadAccess, threadAgent, threadLevels, threadMode, threadModel, threadModelLabel, threadProvider, threadReadState, type ThreadReadState } from "./thread-picks";
import { bindStop } from "./turn-commands";
import { composerCompacting, composerCompaction, composerSendId, composerSendMode, composerStopKeys, composerTurn, composerTurnId, composerTurnSendId, turnToCarryOut, turnToContinue } from "./turn-state";
import styles from "./Composer.module.css";

// The composer (04-composer): the text box and its keys (COMPOSER-TEXT-01, COMPOSER-KEYS-01), the thread's own draft (COMPOSER-DRAFT-01),
// files attached from the picker, a drop or a paste and their chips (COMPOSER-ATTACH-01, COMPOSER-PASTE-01), the note line, and the
// footer: Attach files, the model picker, Thinking and Speed where the model takes them, the access level (COMPOSER-MODEL-01,
// COMPOSER-EFFORT-01, COMPOSER-ACCESS-01), the workspace, the context meter (COMPOSER-CONTEXT-01) and Send, which is Queue or Steer while
// the turn runs, Stop while the draft is empty (CONV-STOP-01), and off with its reason when it cannot send (COMPOSER-SEND-01).
//
// The composer keeps the draft and the person's picks, and says what the server answers (PRIN-THIN-01): a send hands the draft to onSend,
// with what the pickers show (COMPOSER-PICKS-01), and leaves the composer at once; Stop, Compact and Configure go to whoever shows the
// composer. A model and an access level picked are this composer's, kept in the session for its thread or draft; a Thinking level or a
// Speed picked is kept for the model in the settings, as the classic keeps it. While no model is chosen (a provider that names no default
// with several to choose from, or a thread whose model the list no longer offers), a send opens the model list with the keyboard on the
// newest model, keeps the draft, and goes with the model once the person picks one. Until the settings are read a send waits, as for the
// models: it would go without the Thinking level and the Speed saved for its model. Until its thread is read every press waits, a
// follow-up too, with a reason of its own: it would go at another model and access level than the thread's own, which the server would
// then keep as the thread's. A thread whose read failed says so in the note line, with Retry, which reads it again; nothing else does.
// It reads its thread's turn, its sends on their way, its compaction, its context reading and its thread's own model and access level
// from the store, each as a plain value, and its draft and picks from the session, so typing draws the composer alone (PERF-P3).

/** What a send goes with, as the composer's pickers show it (WIRE-SUBMIT-01): null for a model or a level none is chosen for. */
export interface SendPicks {
  readonly model: string | null;
  /** The model's name, for the working line until the turn names it. */
  readonly modelLabel: string | null;
  /** Trebell Native's provider, whose model that is. */
  readonly provider: string | null;
  /** The Thinking level; null is Default, the provider's own. */
  readonly thinking: string | null;
  /** The Speed; null is Standard. */
  readonly speed: string | null;
  readonly permissionMode: AccessLevel;
  /** For another harness than Trebell Native: its model's own options, how it works on the message, and its agent ("" for its default). */
  readonly modelOptions?: Readonly<Record<string, string>>;
  readonly mode?: TurnMode | null;
  readonly agent?: string;
}

/**
 * A send, as the composer hands it over: the draft, the thread it goes to (null for a new draft), during a turn how it follows, and what
 * it goes with.
 */
export interface ComposerSend {
  readonly draftKey: string;
  readonly threadId: string | null;
  readonly draft: SubmitDraft;
  readonly followUp: "queue" | "steer" | null;
  readonly picks: SendPicks;
}

/** A Stop, as the composer hands it over: the turn of its thread, or before the turn exists the send on its way. */
export interface ComposerStop {
  readonly draftKey: string;
  readonly threadId: string | null;
  /** Release this press alone if the socket cannot deliver it or the server refuses it, with why it refused. */
  readonly release: (refused?: string) => void;
}

/** What a Codex thread goes on with: its level and speed, and for the turn that runs another model with those of its own. */
export interface ThreadLevels {
  readonly effort?: string | null;
  readonly serviceTier?: string | null;
  readonly model?: string;
  readonly modelLabel?: string | null;
}

/** What a composer of Trebell Native goes by beside its models: whose they are, and what else can be picked (PROVIDER-MODELS-01). */
export interface NativeSide {
  /** The provider the thread or the draft runs on, and the one picked in Settings. */
  readonly provider: string | null;
  readonly picked: string | null;
  /** The name of the first where it has no key. */
  readonly keyless: string | null;
  /** The other providers with a key, which are looked up again as the picker opens. */
  readonly others: readonly OtherProvider[];
  readonly onOpen: () => void;
  readonly onRead: (provider: string) => void;
}

export interface ComposerProps {
  readonly session: ComposerSession;
  readonly store: TrebellStore;
  /** The draft's key: threadDraftKey(thread), or NEW_DRAFT_KEY for the start screen's new draft. */
  readonly draftKey: string;
  readonly threadId: string | null;
  /** Docked at the foot of a thread's lane, or centred in the main column for a new draft (LAYOUT-COMPOSER-01). */
  readonly place: "docked" | "centred";
  /** Whether the draft is in a project, whose own folder the footer names ("This folder"); a General chat names none. */
  readonly inProject: boolean;
  /** No file search until the page knows the project's own path and environment. */
  readonly project?: ComposerProject | null;
  readonly commands?: ComposerCommands;
  /** The harness's name, as the model picker and Send's reasons name it. */
  readonly harness: string;
  /** More pickers the screen has for the thread, after the composer's own. */
  readonly pickers?: ReactNode;
  /** Another harness than Trebell Native: which one, whether it has a Plan mode, can take a message into its running turn, and can end a compaction between turns. */
  readonly relay?: { readonly runtime: ComposerRuntime; readonly plans: boolean; readonly steers: boolean; readonly stopsCompaction?: boolean };
  /**
   * Hands on a model, level or speed as it is picked: for the turn that runs, where the harness takes them on the way (Codex, Claude Code),
   * and to a Codex thread at rest, which keeps its level and speed itself.
   */
  readonly onLevels?: (levels: ThreadLevels) => void;
  /** The access levels the harness will not run at, each with why, and the highest Thinking level of the models that have one. */
  readonly limits?: AccessLimits;
  readonly effortLimits?: EffortLimits;
  /** The current harness's catalog. */
  readonly models: NativeModels;
  /** Where the composer is Trebell Native's. */
  readonly native?: NativeSide;
  /** The settings' saved picks: the Thinking levels and Speeds kept for each model, and the default model and access level. */
  readonly saved: SavedPicksSource;
  /** The model Settings names for new threads, where this draft starts as it says (PROVIDER-START-01). */
  readonly namedModel?: string | null;
  /** A model list alone cannot confirm the active harness or provider. */
  readonly setupBlock?: ComposerStatus["setupBlock"];
  /** How a message sent during a turn goes: queued after it, or steered into it (followUpMode, COMPOSER-FOLLOW-01). */
  readonly followUpMode: "queue" | "steer";
  /** A queued message has a private text and file store, never the thread's unsent draft. */
  readonly editing?: {
    readonly session: ComposerSession;
    readonly busy: boolean;
    readonly ready: boolean;
    readonly changed: boolean;
    readonly save: (draft: Draft) => void;
    readonly cancel: () => void;
  };
  readonly onSend: (send: ComposerSend) => void;
  readonly onStop: (stop: ComposerStop) => void;
  /** Carries the thread's last turn on, one that was stopped or failed; refused with why it cannot. A new draft has none. */
  readonly onContinue?: ((turnId: string) => Promise<void>) | null;
  /** Bind to the timeline adapter's Compact only where the thread supports it. A new draft has none. */
  readonly onCompact?: ((threadId: string) => boolean) | null;
  /** Configure, for models the composer cannot use: LAYOUT-MODAL-01's dialog in M1. */
  readonly onConfigure: () => void;
  /** An address that has not been identified as Native is not a valid target, even if a turn frame named an access level. */
  readonly waitingForHarness?: boolean;
  /** Retry reads the thread record or opens the thread, depending on what the window knows. */
  readonly onReadThread?: ((threadId: string) => void) | null;
  /** In a test build, told each time the composer draws: the render count PERF-P3 is held by. */
  readonly onDraw?: (() => void) | null;
}

const MARKS: Readonly<Record<FileKind, typeof FileIcon>> = {
  image: ImageIcon,
  audio: WaveformIcon,
  video: FileVideoIcon,
  document: FileTextIcon,
  pasted: ClipboardTextIcon,
  file: FileIcon,
};

// The keyboard's place once a chip goes: the next chip's remove button, else the previous one's, else the text box.
const TEXT_BOX = "";

function useDraft(session: ComposerSession, key: string): Draft {
  const subscribe = useCallback((listener: () => void) => session.drafts.subscribe(key, listener), [session, key]);
  const read = useCallback(() => session.drafts.get(key), [session, key]);
  return useSyncExternalStore(subscribe, read, read);
}

function useDraftPicks(session: ComposerSession, key: string): DraftPicks {
  const subscribe = useCallback((listener: () => void) => session.picks.subscribe(key, listener), [session, key]);
  const read = useCallback(() => session.picks.get(key), [session, key]);
  return useSyncExternalStore(subscribe, read, read);
}

function useLastModel(session: ComposerSession, harness: string, native: NativeUse | null): string | null {
  const subscribe = useCallback((listener: () => void) => session.picks.subscribeLast(listener), [session]);
  const read = (): string | null => session.picks.lastModel(harness, native);
  return useSyncExternalStore(subscribe, read, read);
}

function useSaved(source: SavedPicksSource): SavedPicks {
  const subscribe = useCallback((listener: () => void) => source.subscribe(listener), [source]);
  const read = useCallback(() => source.get(), [source]);
  return useSyncExternalStore(subscribe, read, read);
}

const LOADING: ModelsState = Object.freeze({ state: "loading", reason: null });

/** Which of the footer's pickers is open; one at a time. */
type OpenPicker = "model" | "thinking" | "speed" | "access" | "mode" | "agent" | `option:${string}` | null;

export function Composer(props: ComposerProps) {
  const { session: owner, editing, store, draftKey, threadId, place, inProject, harness, saved: savedSource, onSend, onStop, onConfigure, onReadThread = null, onDraw = countComposer } = props;
  const session = editing?.session ?? owner;
  const draft = useDraft(session, draftKey);
  const picks = useDraftPicks(owner, draftKey);
  const runtime = props.relay?.runtime ?? "native";
  const models = useSkills(props.models, runtime, props.project ?? null, draft.text.startsWith("/"));
  const { native } = props;
  // A model used with Trebell Native is kept with its provider, and with the one Settings had then.
  const useOf = (provider: string | null): NativeUse | null => (native?.picked && provider ? { provider, picked: native.picked } : null);
  const lastModel = useLastModel(owner, runtime, useOf(native?.provider ?? null));
  const saved = useSaved(savedSource);
  // A harness that cannot take a message into its running turn queues it, whatever the setting says.
  const followUpMode = props.relay && !props.relay.steers ? "queue" : saved.followUpMode ?? props.followUpMode;
  const ownModel = useTrebellStore(store, state => (threadId === null ? null : threadModel(state, threadId)));
  const ownModelLabel = useTrebellStore(store, state => (threadId === null ? null : threadModelLabel(state, threadId)));
  const ownAccess = useTrebellStore(store, state => (threadId === null ? null : threadAccess(state, threadId)));
  const ownProvider = useTrebellStore(store, state => (threadId === null ? null : threadProvider(state, threadId)));
  const ownMode = useTrebellStore(store, state => (threadId === null ? null : threadMode(state, threadId)));
  const ownAgent = useTrebellStore(store, state => (threadId === null ? null : threadAgent(state, threadId)));
  const ownRecord = useTrebellStore(store, state => (threadId === null || runtime !== "codex" ? null : (state.threads.byId[threadId] ?? null)));
  const readState = useTrebellStore(store, (state): ThreadReadState => (threadId === null ? "read" : threadReadState(state, threadId)));
  const connected = useTrebellStore(store, state => state.connection.status === "ready");
  const turn = useTrebellStore(store, state => composerTurn(state, threadId));
  const turnId = useTrebellStore(store, state => composerTurnId(state, threadId));
  const sync = useTrebellStore(store, state => threadId === null ? undefined : state.sync.holdingFrames ? "reading" : state.sync.byThread[threadId]);
  const checkingTurn = connected && turnId !== null && sync !== undefined && sync !== "current";
  const turnSendId = useTrebellStore(store, state => composerTurnSendId(state, threadId));
  const sendId = useTrebellStore(store, state => composerSendId(state, threadId));
  const sendMode = useTrebellStore(store, state => composerSendMode(state, threadId));
  const sending = sendId !== null;
  const compacting = useTrebellStore(store, state => composerCompacting(state, threadId));
  const asked = useTrebellStore(store, state => refusable(state, threadId));
  const usage = useTrebellStore(store, state => (threadId === null ? null : (state.usage.byThread[threadId]?.usage ?? null)));
  const cost = useTrebellStore(store, state => (threadId === null ? null : (state.usage.costs?.[threadId] ?? null)));
  // A Stop pressed is the Stop of the turn that runs, or before the turn exists of the send on its way, which carries on to the turn
  // that send starts: it reads Stopping until that turn ends or that send has gone, and the next turn or send has a Stop of its own.
  const compaction = useTrebellStore(store, state => (props.relay?.stopsCompaction ? composerCompaction(state, threadId) : null));
  const stopKeys = composerStopKeys(threadId, turnId, turnSendId, sendId, compaction);
  const subscribeStops = useCallback((listener: () => void) => owner.subscribeStops(listener), [owner]);
  const stopPressed = useSyncExternalStore(
    subscribeStops,
    () => stopKeys.some(key => owner.stopPressed(key)),
    () => false,
  );
  const [stopNote, setStopNote] = useState(false);
  // The turn or send whose Stop the server refused, and why.
  const [stopRefused, setStopRefused] = useState<{ readonly key: string; readonly reason: string } | null>(null);
  const [over, setOver] = useState(false);
  const [openPicker, setOpenPicker] = useState<OpenPicker>(null);
  // A send waits for a model to be picked from the list it opened (COMPOSER-MODEL-01).
  const [asking, setAsking] = useState(false);
  const [waiting, setWaiting] = useState<{ draftKey: string; draft: Draft; project: ComposerProject | null; mode: string } | null>(null);
  const drags = useRef(0);
  const card = useRef<HTMLDivElement | null>(null);
  const input = useRef<HTMLTextAreaElement | null>(null);
  const picker = useRef<HTMLInputElement | null>(null);
  const focusAfter = useRef<string | null>(null);

  // A thread whose read failed offers Retry where the window can read it again; elsewhere it waits as the thread opens.
  const failedRead = useTrebellStore(store, state => threadId !== null && state.sync.openFailures?.[threadId] !== undefined);
  // A reconnect can finish its handshake while the model and permissions still belong to the previous connection.
  const refreshing = sync !== undefined && sync !== "current";
  const threadState: ThreadReadState = failedRead && onReadThread ? "failed" : props.waitingForHarness || refreshing || (readState === "failed" && onReadThread === null) ? "opening" : readState;
  // What the pickers show, and so what a send goes with (COMPOSER-PICKS-01): the person's picks, else the thread's own, else the defaults,
  // which only a new draft lands on.
  const provider = props.relay ? models.provider : native?.provider ?? models.provider ?? ownProvider;
  const model = modelChoice({ catalog: models, picked: picks.model, thread: ownModel === null ? null : { id: ownModel, label: ownModelLabel }, last: lastModel, named: props.namedModel ?? null, opening: threadState !== "read" });
  const shownModel = model.id === null ? null : (models.models.find(item => item.id === model.id) ?? null);
  // The working mode and the agent are the harness's own. An agent it no longer lists is not sent to it.
  const mode = props.relay?.plans ? picks.mode ?? ownMode ?? "default" : null;
  const agents = models.agents ?? [];
  const wanted = picks.agent ?? ownAgent ?? "";
  const agent = agents.some(item => item.name === wanted) ? wanted : "";
  const ownLevels = threadLevels(ownRecord);
  // A level or speed picked is for the thread's own model: what Codex keeps for the thread, or what a turn that runs goes on with.
  const takesLevels = shownModel !== null && (ownLevels ? shownModel.id === ownLevels.model : turn !== "none" && shownModel.id === ownModel);
  const thinking = thinkingChoice(withOwnLevels(saved, provider, shownModel, ownLevels), provider, shownModel, runtime, props.effortLimits);
  const speed = speedChoice(withOwnLevels(saved, provider, shownModel, ownLevels), provider, shownModel, runtime);
  const access = accessChoice({ picked: picks.access, thread: threadId === null ? null : { access: ownAccess }, defaultAccess: saved.defaultAccess });
  const modelsReady = models.state.state === "ready";
  // A send waits for the settings, as for the models.
  const modelsState: ModelsState = modelsReady && saved.state === "loading" ? LOADING : models.state;

  useLayoutEffect(() => {
    onDraw?.();
  });
  // The window's command opens the model picker, or closes it; the list opens once it is read. One with no model of its own has the lines of
  // the other providers.
  const picksModels = modelsReady || (models.state.state !== "loading" && !!native?.others.length);
  useEffect(
    () =>
      onModelPickerCommand(() => {
        setAsking(false);
        setOpenPicker(open => (open === "model" ? null : picksModels ? "model" : open));
      }, picksModels),
    [picksModels],
  );
  // The keyboard goes where a chip's removal sent it, once the chip is gone.
  useLayoutEffect(() => {
    const target = focusAfter.current;
    if (target === null) return;
    focusAfter.current = null;
    const element = target === TEXT_BOX ? input.current : card.current?.querySelector<HTMLElement>(`[data-file-id="${CSS.escape(target)}"] [data-tb="composer.chipRemove"]`);
    element?.focus();
  });
  // The note that a Stop could not go goes once the connection is back.
  useEffect(() => {
    if (connected) setStopNote(false);
  }, [connected]);

  const attaching = draft.files.find(file => file.state === "attaching");
  const uploading = draft.files.reduce((count, file) => file.state === "uploading" ? count + 1 : count, 0);
  // The last turn when it was stopped or failed, and whether Continue was pressed for it. The press is over once the server took or refused it.
  const stoppedTurn = useTrebellStore(store, state => (props.onContinue ? turnToContinue(state, threadId) : null));
  const [carriedOn, setCarriedOn] = useState<string | null>(null);
  const carryOn = (): void => {
    const { onContinue } = props;
    if (!onContinue || stoppedTurn === null || carriedOn === stoppedTurn) return;
    setCarriedOn(stoppedTurn);
    session.drafts.update(draftKey, held => (held.note?.kind === "command" ? { ...held, note: null } : held));
    // The button becomes Stop: the keyboard goes to the text box, where the next message is typed.
    input.current?.focus();
    onContinue(stoppedTurn).catch((error: unknown) => {
      const reason = error instanceof Error ? error.message : String(error);
      session.drafts.update(draftKey, held => ({ ...held, note: { kind: "command", lines: [{ id: "composer.continue.failed", reason }] } }));
    }).finally(() => { setCarriedOn(null); });
  };
  // The last turn when it ended with a plan to carry out (CONV-PROPOSAL-01), for the model shown.
  const plannedTurn = useTrebellStore(store, state => (props.relay && !editing ? turnToCarryOut(state, threadId) : null));
  const button = composerButton(
    { connected, sending, proposal: plannedTurn !== null && shownModel !== null, sendingMode: sendMode, turn, compacting: compaction !== null, carryOn: stoppedTurn === null ? null : carriedOn === stoppedTurn ? "pressed" : "offered", followUpMode, setupBlock: props.setupBlock, models: modelsState, levelOff: props.limits?.[access] !== undefined, thread: threadState },
    // The command that runs stays in the text box until it ends, and is no message.
    { length: draft.text.length, blank: !/\S/.test(draft.text) || (compaction !== null && draft.text.trim() === commandToken("compact")), files: draft.files.length, uploading,
      command: props.relay !== undefined && agentCommandIn(draft.text, { plans: props.relay.plans, listed: models.commands ?? [] }) !== null },
    stopPressed,
  );
  // A press while the harness's own list is on its way waits for it. One while the settings, or a project's, are not read does nothing: what
  // it would go with is not known, and a read that failed waits for the person.
  const listComing = button.kind === "send" && button.reason === "models-loading" && models.state.state === "loading" && saved.state !== "loading";
  const takesPress = button.kind === "send" && (button.state === "ready" || listComing);
  const overBy = Math.max(0, draft.text.length - MAX_DRAFT_CHARS);
  // The models note: what the composer would send with is not there, when a send would need it (a follow-up goes to the turn's model).
  const modelsNote = turn === "none" && !sending && (models.state.state === "failed" || models.state.state === "empty");
  // Where the harness itself is the reason, its state says why.
  const known = useStatus(models.profile), why = notReady(known) ? known : null;
  // A thread whose model the list no longer offers says so, and asks for a model.
  const modelGone = model.source === "gone" && model.label !== null;
  // A thread whose read failed says so, with Retry.
  const openFailed = threadState === "failed";

  /** What a send goes with: the model given, its Thinking level and Speed as saved, and the access level shown. provider: the model's. */
  const sendPicks = (chosen: NativeModel | null, of: string | null = provider): ComposerSend["picks"] => {
    const levels = withOwnLevels(saved, of, chosen, ownLevels);
    const level = thinkingChoice(levels, of, chosen, runtime, props.effortLimits)?.level ?? "";
    return { model: chosen?.id ?? null, modelLabel: chosen?.label ?? null, provider: of, thinking: level || null, speed: speedChoice(levels, of, chosen, runtime)?.sends ?? null, permissionMode: access,
      ...(props.relay ? { modelOptions: chosen ? harnessOptionsOf(saved, runtime, of, chosen) : {}, mode, agent } : {}) };
  };
  /**
   * Sends the draft, as Send would: with the model shown, or the one just picked from the list a send opened. A send that starts a turn
   * needs a model: with none chosen it opens the list on the newest model instead, keeps the draft, and says so by its answer, "asked".
   */
  const canSave = editing?.ready && !editing.busy && !attaching && uploading === 0 && !overBy && (!!draft.text.trim() || draft.files.length > 0);
  const send = (picked: NativeModel | null = null, of: string | null = provider): "sent" | "asked" | "off" | "waiting" => {
    if (session.drafts.get(draftKey) !== draft) return "off";
    if (editing) {
      if (canSave) editing.save(draft);
      return "off";
    }
    if (button.kind !== "send" || !takesPress) return "off";
    if (attaching || listComing) {
      if (!waiting) {
        setWaiting({ draftKey, draft, project: props.project ?? null, mode: button.mode });
        // A mouse press leaves the keyboard where the person can keep typing or retry an import that the server refuses.
        input.current?.focus();
      }
      return "waiting";
    }
    const chosen = picked ?? shownModel;
    if (button.mode === "send" && chosen === null) {
      setAsking(true);
      setOpenPicker("model");
      return "asked";
    }
    // A follow-up can go before the list is read. It names the model that shows all the same: the thread's own, or the one picked.
    const named = chosen ?? (model.id === null ? null : { id: model.id, label: model.label ?? model.id, row: {} });
    const sent = submitDraftOf(draft);
    // The draft leaves the composer the moment the person sends; the model it goes with is the last one used, where a new draft starts.
    session.drafts.clear(draftKey);
    if (chosen !== null && button.mode === "send") session.picks.used(runtime, chosen.id, useOf(of));
    onSend({ draftKey, threadId, draft: sent, followUp: button.mode === "send" ? null : button.mode, picks: sendPicks(named, of) });
    return "sent";
  };
  // The plan is carried out by a message of the person's own, which the thread shows, out of the harness's Plan mode where it has one.
  const carryOut = (): void => {
    if (session.drafts.get(draftKey) !== draft) return;
    if (mode !== null) session.picks.pickMode(draftKey, "default");
    session.drafts.clear(draftKey);
    onSend({ draftKey, threadId, draft: submitDraftOf({ ...EMPTY_DRAFT, text: t("composer.carryOut.message") }), followUp: null, picks: { ...sendPicks(shownModel), ...(mode === null ? {} : { mode: "default" as const }) } });
    input.current?.focus();
  };
  // A model picked: this composer's, and the harness's last model. One of another provider takes the thread or the draft there. A send that
  // waited for it goes with it now. The keyboard goes to the text box either way.
  const pickModel = (id: string, of: string | null = provider): boolean => {
    session.picks.pickModel(draftKey, runtime, id, useOf(of));
    const list = of === provider ? models : native?.others.find(other => other.id === of)?.models;
    const chosen = list?.models.find(item => item.id === id) ?? null;
    if (asking) {
      setAsking(false);
      send(chosen, of);
    } else if (turn !== "none" && chosen !== null) {
      const { thinking: effort, speed: serviceTier } = sendPicks(chosen);
      // Codex goes on at a level of its own for a model without a pick. Claude Code would keep the last one, so it is told that there is none.
      props.onLevels?.({ model: chosen.id, modelLabel: chosen.label, ...(effort || !ownLevels ? { effort } : {}), ...(serviceTier || !ownLevels ? { serviceTier } : {}) });
    }
    input.current?.focus();
    return true;
  };
  // A message can be the refusal of the step whose card waits (REQUEST-REFUSE-01): its words alone, as the card's own line takes them.
  const refusing = button.kind === "send" && button.state === "ready" && button.mode !== "send" && !draft.files.length && draft.text.length <= MAX_NOTE_CHARS ? asked : null;
  const refuse = (): void => {
    if (!refusing || session.drafts.get(draftKey) !== draft) return;
    void refusing.answer({ decision: "decline", note: draft.text }).then(sent => {
      if (sent && session.drafts.get(draftKey) === draft) session.drafts.clear(draftKey);
    });
    input.current?.focus();
  };
  const openPickerOf =
    (name: Exclude<OpenPicker, null>) =>
    (open: boolean): void => {
      if (name === "model" && !open) setAsking(false);
      setOpenPicker(current => (open ? name : current === name ? null : current));
    };
  // Retry reads the thread again; the note goes as the read starts, so the keyboard goes back to the text box.
  const readAgain = (): void => {
    if (threadId === null || onReadThread === null) return;
    onReadThread(threadId);
    input.current?.focus();
  };
  // A command and a button press use the same target and latch, even if the draft has replaced the button with Queue or Steer.
  const stop = (): void => {
    const key = stopKeys[0];
    const state = store.getState();
    if (checkingTurn || key === undefined || stopKeys.some(id => owner.stopPressed(id)) || composerTurn(state, threadId) === "stopping") return;
    if (state.connection.status !== "ready") {
      setStopNote(true);
      return;
    }
    if (composerTurnId(state, threadId) !== turnId || (!turnId && composerSendId(state, threadId) !== sendId) || (!turnId && !sendId && composerCompaction(state, threadId) !== compaction)) return;
    owner.pressStop(key);
    setStopRefused(null);
    onStop({ draftKey, threadId, release: refused => {
      owner.releaseStop(key);
      if (refused) setStopRefused({ key, reason: refused });
    } });
  };
  useLayoutEffect(() => {
    if (threadId && !checkingTurn && !props.waitingForHarness && stopKeys.length) return bindStop(threadId, stop);
    return undefined;
  });

  const editor = useComposerInput({ ...props, session, models }, draft, input, send, { open: openPicker !== null, showModels: () => setOpenPicker("model") });
  // A pending press belongs only to the text and files that were there at that press. An edit, a cancellation, a failed import or a
  // different destination ends it. Re-enter the ordinary send path with the current guard, never an earlier render's permission level.
  useLayoutEffect(() => {
    if (!waiting) return;
    const expected = new Set(waiting.draft.files.map(file => file.id));
    const present = new Set(draft.files.flatMap(file => file.mergedFrom ? [file.id, file.mergedFrom] : [file.id]));
    const unchanged = waiting.draftKey === draftKey && sameProject(waiting.project, props.project ?? null) && waiting.draft.text === draft.text &&
      draft.files.every(file => expected.has(file.id)) && waiting.draft.files.every(file => present.has(file.id));
    if (unchanged && button.kind === "send" && button.mode === waiting.mode) {
      if (listComing || (button.state === "ready" && attaching)) return;
      if (button.state === "ready") send();
    }
    setWaiting(null);
  });
  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>): void => {
    const data = event.clipboardData;
    const files = [...data.files];
    const plain = data.getData("text/plain");
    const area = event.currentTarget;
    const route = pasteRoute({ files: files.length, plain, html: data.getData("text/html") }, area.value.length, area.selectionEnd - area.selectionStart);
    if (route === "insert") return;
    event.preventDefault();
    if (route === "files") void session.attacher.attach(draftKey, files.map(fileSource));
    else void session.attacher.paste(draftKey, plain, { start: area.selectionStart, end: area.selectionEnd, draft: area.value });
  };

  // Files dragged over the composer: it says what a drop does while they are over it, its own parts' drags counted as one.
  const onDragEnter = (event: DragEvent<HTMLDivElement>): void => {
    if (!holdsFiles(event.dataTransfer)) return;
    event.preventDefault();
    drags.current += 1;
    setOver(true);
  };
  const onDragOver = (event: DragEvent<HTMLDivElement>): void => {
    if (!holdsFiles(event.dataTransfer)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  };
  const onDragLeave = (event: DragEvent<HTMLDivElement>): void => {
    if (!holdsFiles(event.dataTransfer)) return;
    drags.current = Math.max(0, drags.current - 1);
    if (drags.current === 0) setOver(false);
  };
  const onDrop = (event: DragEvent<HTMLDivElement>): void => {
    if (!holdsFiles(event.dataTransfer)) return;
    event.preventDefault();
    drags.current = 0;
    setOver(false);
    void session.attacher.attach(draftKey, droppedSources(event.dataTransfer));
  };

  // Attach files: the desktop's picker, which gives paths the server takes in, or the browser's own in a tab.
  const attach = (): void => {
    const desktop = desktopPicker();
    if (desktop === null) {
      picker.current?.click();
      return;
    }
    // A new draft can change keys while the dialog is open. No chip exists yet to tell us where it went.
    const close = session.drafts.openPicker(draftKey);
    void desktop().then(
      paths => {
        const owner = close();
        if (paths.length > 0) void session.attacher.attachPaths(owner, paths);
      },
      () => { close(); },
    );
  };
  const onPicked = (event: ChangeEvent<HTMLInputElement>): void => {
    const files = [...(event.currentTarget.files ?? [])];
    // The same file can be picked again.
    event.currentTarget.value = "";
    if (files.length > 0) void session.attacher.attach(draftKey, files.map(fileSource));
  };
  const remove = (fileId: string): void => {
    const files = session.drafts.get(draftKey).files;
    const at = files.findIndex(file => file.id === fileId);
    if (at < 0) return;
    focusAfter.current = files[at + 1]?.id ?? files[at - 1]?.id ?? TEXT_BOX;
    session.attacher.remove(draftKey, fileId);
  };

  const refused = stopRefused && stopKeys.includes(stopRefused.key) ? stopRefused.reason : null;
  const levelOff = threadState === "read" ? props.limits?.[access] : undefined;
  const notes = overBy > 0 || openFailed || modelsNote || modelGone || levelOff !== undefined || draft.note !== null || (stopNote && !connected) || refused !== null;
  return (
    <div className={styles.dock} data-tb="layout.composer" data-tb-state={place}>
      <div
        ref={card}
        className={styles.card}
        data-tb="composer"
        data-tb-draft={draftKey}
        data-tb-area="composer"
        onDragEnter={onDragEnter}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
      >
        {over && (
          <div className={styles.drop} data-tb="composer.drop">
            {t("composer.drop")}
          </div>
        )}
        {editor.menu}
        {draft.files.length > 0 && <Chips files={draft.files} onRemove={remove} />}
        <textarea
          ref={input}
          className={styles.input}
          data-tb="composer.input"
          dir="auto"
          rows={1}
          placeholder={t("composer.hint")}
          value={draft.text}
          {...editor.input}
          onPaste={onPaste}
        />
        {notes && (
          <div className={styles.notes}>
            {overBy > 0 && (
              <p data-tb="composer.note" data-tb-kind="too-long">
                <NoteText lines={[{ id: "composer.off.tooLong", values: { count: overBy } }]} />
              </p>
            )}
            {openFailed && (
              <p data-tb="composer.note" data-tb-kind="open-failed">
                {t("composer.off.openFailed")}{" "}
                <button type="button" className={styles.retry} data-tb="composer.retry" onClick={pressOnce(readAgain)}>
                  {t("action.retry")}
                </button>
              </p>
            )}
            {modelsNote && (
              <p data-tb="composer.note" data-tb-kind="models">
                {why ? <>{t("notice.harnessNotReady", { harness })}<HarnessAbout status={why} harness={harness} /></> : native?.keyless ? t("models.noKey", { provider: native.keyless }) : <NoteText lines={[{ id: models.state.state === "failed" ? "composer.off.modelsFailed" : "composer.off.noModels", values: { harness }, ...(models.state.reason ? { reason: models.state.reason } : {}) }]} />}{" "}
                <button type="button" className={styles.configure} data-tb="composer.configure" onClick={pressOnce(() => onConfigure())}>
                  {t("composer.configure")}
                </button>
              </p>
            )}
            {modelGone && (
              <p data-tb="composer.note" data-tb-kind="model-gone">
                <NoteText lines={[{ id: "composer.model.gone", values: { model: model.label ?? "" } }]} />
              </p>
            )}
            {levelOff !== undefined && (
              <p data-tb="composer.note" data-tb-kind="level-off">
                <span data-tb-data="">{levelOff}</span> {t("composer.off.level")}
              </p>
            )}
            {draft.note !== null && (
              <p data-tb="composer.note" data-tb-kind={draft.note.kind}>
                <NoteText lines={draft.note.lines} />
              </p>
            )}
            {stopNote && !connected ? (
              <p className={styles.stopNote} data-tb="turn.stopNote">
                {t("conv.stop.notConnected")}
              </p>
            ) : refused !== null && (
              <p className={styles.stopNote} role="alert" data-tb="turn.stopNote">
                {t("conv.stop.refused")} <span data-tb-data="" dir="auto">{refused}</span>
              </p>
            )}
          </div>
        )}
        <div className={styles.footer}>
          <button type="button" className={styles.icon} data-tb="composer.attach" aria-label={t("composer.attach")} title={t("composer.attach")} onClick={pressOnce(attach)}>
            <PlusIcon className={styles.mark} aria-hidden="true" focusable="false" />
          </button>
          <input ref={picker} type="file" multiple hidden onChange={onPicked} />
          {editing ? (
            <>
              <span className={styles.workspace} data-tb="composer.editing">{t("queue.editing")}</span>
              <span className={styles.end}>
                <button type="button" className={styles.retry} data-tb="queue.cancel" disabled={editing.busy} onClick={pressOnce(editing.cancel)}>{t("action.cancel")}</button>
                <button type="button" className={styles.send} data-tb="queue.save" disabled={!canSave} aria-disabled={!canSave} onClick={pressOnce(() => editor.pressSend())}>{t(editing.changed ? "queue.restore" : "queue.save")}</button>
              </span>
            </>
          ) : <>
            <ModelPicker models={models} others={native?.others} onLook={native?.onOpen} onRead={native?.onRead} keyless={native?.keyless} choice={model} harness={harness} asking={asking} open={openPicker === "model"} onOpen={openPickerOf("model")} onPick={pickModel} onNeeds={() => openSettings(`harnesses.${runtime}`)} />
            {thinking !== null && shownModel !== null && (
              <ThinkingPicker choice={thinking} open={openPicker === "thinking"} onOpen={openPickerOf("thinking")} onPick={level => {
                savedSource.saveThinking(provider, shownModel.id, level || null, runtime);
                if (takesLevels) props.onLevels?.({ effort: level || null });
              }} />
            )}
            {speed !== null && shownModel !== null && (
              <SpeedPicker choice={speed} open={openPicker === "speed"} onOpen={openPickerOf("speed")} onPick={tier => {
                savedSource.saveSpeed(provider, shownModel.id, tier || speed.standard, runtime);
                if (takesLevels) props.onLevels?.({ serviceTier: tier || (ownLevels ? speed.standard : null) });
              }} />
            )}
            {props.relay && <HarnessOptions runtime={runtime} mode={mode} onMode={value => owner.picks.pickMode(draftKey, value)} agents={agents} agent={agent} onAgent={value => owner.picks.pickAgent(draftKey, value)}
              model={shownModel} provider={provider} source={savedSource} saved={saved} open={openPicker} show={setOpenPicker} />}
            {props.pickers}
            <AccessPicker access={access} limits={props.limits} autoNote={shownModel?.row["asksInAuto"] === true ? t("composer.access.autoAsks", { harness }) : null} open={openPicker === "access"} onOpen={openPickerOf("access")} onPick={level => session.picks.pickAccess(draftKey, level)} />
            {inProject && (
              <span className={styles.workspace} data-tb="composer.workspace">
                {t("composer.workspace.thisFolder")}
              </span>
            )}
            <span className={styles.end}>
              <ContextMeter threadId={props.onCompact ? threadId : null} usage={usage} cost={cost} compacting={compacting} onCompact={editor.compact} />
              {refusing && <button type="button" className={styles.retry} data-tb="composer.deny" onClick={pressOnce(refuse)}>{t("composer.deny")}</button>}
              <SendButton
                target={button.kind === "stop" ? stopKeys.at(-1) : button.kind === "continue" ? stoppedTurn ?? undefined : button.kind === "carryOut" ? plannedTurn ?? undefined : turnId ?? draftKey}
                draft={draft}
                checkingTurn={checkingTurn}
                button={waiting && button.kind === "send" ? { ...button, state: "waiting" as const } : button} takesPress={takesPress}
                attaching={attaching?.mention} overBy={overBy} harness={harness} models={modelsState} keyless={native?.keyless}
                onPress={() => { if (button.kind === "stop") stop(); else if (button.kind === "continue") carryOn(); else if (button.kind === "carryOut") carryOut(); else if (!waiting && takesPress) editor.pressSend(); }}
              />
            </span>
          </>}
        </div>
      </div>
    </div>
  );
}

/** A note's sentences, each a string of the UI followed by its reason in the words of whoever gave it. */
function NoteText({ lines }: { readonly lines: readonly NoteLine[] }) {
  return (
    <>
      {lines.map((line, index) => (
        <span key={`${line.id}\n${String(index)}`}>
          {index > 0 && " "}
          {t(line.id, line.values)}
          {line.reason && (
            <>
              {" "}
              <span data-tb-data="">{line.reason}</span>
            </>
          )}
        </span>
      ))}
    </>
  );
}

/** The draft's files: each its kind's mark, "Uploading" until the server has it, then its name, and a remove button of its own. */
function Chips({ files, onRemove }: { readonly files: readonly DraftFile[]; readonly onRemove: (fileId: string) => void }) {
  return (
    <ul className={styles.chips}>
      {files.map(file => {
        const Mark = MARKS[file.kind];
        const pasted = file.kind === "pasted";
        return (
          <li key={file.id} className={styles.chip} data-tb="composer.chip" data-tb-state={file.state} data-tb-file-kind={file.kind} data-file-id={file.id}>
            <Mark className={styles.mark} aria-hidden="true" focusable="false" />
            {file.state !== "attached" ? (
              <span className={styles.chipName}>{t(file.state === "attaching" ? "composer.chip.attaching" : "composer.chip.uploading")}</span>
            ) : pasted ? (
              <>
                <span className={styles.chipName}>{t("composer.chip.pasted")}</span>
                <span className={styles.size}>{formatSize(file.size)}</span>
              </>
            ) : (
              <span className={styles.chipName} data-tb-data="">
                <span title={file.name}>{file.name}</span>
              </span>
            )}
            <button
              type="button"
              className={styles.chipRemove}
              data-tb="composer.chipRemove"
              aria-label={t("composer.chip.remove", { name: pasted ? t("composer.chip.pasted") : file.name })}
              onClick={pressOnce(() => onRemove(file.id))}
            >
              <XIcon className={styles.mark} aria-hidden="true" focusable="false" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The context meter (COMPOSER-CONTEXT-01): the thread's reading as a share of the window, its tooltip the tokens, the turn's total and what
 * both cost, and a press that compacts the thread, once, while no compaction runs. A new draft has no thread to read or compact.
 */
function ContextMeter({ threadId, usage, cost, compacting, onCompact }: { readonly threadId: string | null; readonly usage: TokenUsage | null; readonly cost: ThreadCost | null; readonly compacting: boolean; readonly onCompact: (threadId: string) => void }) {
  const reading = contextReading(usage);
  const state = compacting ? "compacting" : reading ? "reading" : "empty";
  const parts = (
    <>
      {reading !== null && reading.share !== null && (
        <span className={styles.bar} aria-hidden="true">
          <span className={styles.fill} style={{ width: `${String(reading.share)}%` }} />
        </span>
      )}
      <span>{t("composer.context")}</span>
      {reading && <span data-tb-data="">{contextShown(reading)}</span>}
    </>
  );
  if (threadId === null) {
    return (
      <span className={styles.meter} data-tb="composer.context" data-tb-state={state}>
        {parts}
      </span>
    );
  }
  const compact = t("composer.context.compact");
  return (
    <button
      type="button"
      className={styles.meter}
      data-tb="composer.context"
      data-tb-state={state}
      data-tb-share={reading?.share ?? undefined}
      data-tb-cost={cost?.turn.amount ?? ""}
      aria-disabled={compacting ? true : undefined}
      title={[...(reading ? [contextTip(reading)] : []), ...contextCosts(cost), compact].join("\n")}
      onClick={pressOnce(() => {
        if (!compacting) onCompact(threadId);
      })}
    >
      {parts}
    </button>
  );
}

/**
 * Send, Queue or Steer, off with its reason in its tooltip and its name while it cannot send; Stop in its place while the draft is empty
 * and a turn runs or a send is on its way, Stopping once pressed. One element in every state, so the keyboard stays on it.
 */
function SendButton({ button, takesPress, target, draft, checkingTurn, attaching, overBy, harness, models, keyless, onPress }: {
  readonly button: ComposerButton;
  /** Whether a press on Send does something now: it sends, or waits for the models and sends then. */
  readonly takesPress: boolean;
  readonly target: string | undefined;
  readonly draft: Draft;
  readonly checkingTurn: boolean;
  readonly attaching?: string;
  readonly overBy: number;
  readonly harness: string;
  readonly models: ModelsState;
  readonly keyless?: string | null | undefined;
  readonly onPress: () => void;
}) {
  // The same focused button can become Send after a refusal or Stop for a different turn between down and click.
  // Keep the original action, not its handler: a press still has to pass the current dispatch checks.
  const action = button.kind === "send" ? button.mode : button.kind;
  const held = useRef<{ action: string; target?: string; draft: Draft; enabled: boolean } | null>(null);
  const begin = () => {
    held.current = { action, target, draft, enabled: button.kind === "stop" ? !button.stopping && !checkingTurn : button.kind === "continue" ? !button.pressed : button.kind === "carryOut" || takesPress };
  };
  const press = {
    onPointerDown: begin,
    onPointerCancel: () => { held.current = null; },
    onKeyDown: (event: React.KeyboardEvent<HTMLButtonElement>) => {
      if (!event.repeat && (event.key === " " || event.key === "Enter")) begin();
    },
    onClick: pressOnce(() => {
      const started = held.current;
      held.current = null;
      if (started && (!started.enabled || started.action !== action || started.target !== target || (action !== "stop" && started.draft !== draft))) return;
      onPress();
    }),
  };
  if (button.kind === "stop") {
    return (
      <button
        type="button"
        className={styles.send}
        data-tb="turn.stop"
        data-tb-state={button.stopping ? "stopping" : "stop"}
        disabled={checkingTurn}
        aria-disabled={button.stopping ? true : undefined}
        title={checkingTurn ? t("composer.off.opening") : button.stopping ? undefined : t("conv.stop.tooltip")}
        {...press}
      >
        {t(button.stopping ? "conv.stopping" : "conv.stop")}
      </button>
    );
  }
  if (button.kind === "continue") {
    return (
      <button type="button" className={styles.send} data-tb="turn.continue" data-tb-state={button.pressed ? "pressed" : "offered"} aria-disabled={button.pressed ? true : undefined}
        title={button.pressed ? undefined : t("composer.continue.tooltip")} {...press}>
        {t(button.pressed ? "composer.continuing" : "composer.continue")}
      </button>
    );
  }
  if (button.kind === "carryOut") {
    return (
      <button type="button" className={styles.send} data-tb="turn.carryOut" title={t("composer.carryOut.tooltip")} {...press}>
        {t("composer.carryOut")}
      </button>
    );
  }
  const ready = button.state === "ready";
  const waits = button.state === "waiting";
  const reason = waits && button.reason === "models-loading" ? t("composer.waitingModels") : button.reason !== null ? sendReasonText(button.reason, overBy, harness, models, keyless) : attaching ? t("composer.waitingFile", { file: attaching }) : null;
  const tip = reason ?? (button.mode === "queue" ? t("composer.queue.tooltip") : button.mode === "steer" ? t("composer.steer.tooltip") : undefined);
  const words = button.reason === "connecting" ? t("composer.connecting") : waits ? t("composer.waiting") : button.mode === "queue" ? t("composer.queue") : button.mode === "steer" ? t("composer.steer") : t("composer.send");
  return (
    <button
      type="button"
      className={styles.send}
      data-tb="composer.send"
      data-tb-state={button.state}
      data-tb-reason={button.reason ?? undefined}
      data-tb-mode={button.mode}
      aria-disabled={ready ? undefined : true}
      aria-label={ready ? undefined : (reason ?? undefined)}
      title={tip}
      {...press}
    >
      {words}
    </button>
  );
}
