import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ChangeEvent, type ClipboardEvent, type DragEvent, type KeyboardEvent } from "react";
import { ClipboardTextIcon } from "@phosphor-icons/react/dist/csr/ClipboardText";
import { FileIcon } from "@phosphor-icons/react/dist/csr/File";
import { FileTextIcon } from "@phosphor-icons/react/dist/csr/FileText";
import { FileVideoIcon } from "@phosphor-icons/react/dist/csr/FileVideo";
import { ImageIcon } from "@phosphor-icons/react/dist/csr/Image";
import { PlusIcon } from "@phosphor-icons/react/dist/csr/Plus";
import { WaveformIcon } from "@phosphor-icons/react/dist/csr/Waveform";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import { formatSize } from "../format/sizes";
import { pressOnce } from "../press/press-once";
import type { SubmitDraft, TokenUsage } from "../protocol/wire";
import { useTrebellStore, type TrebellStore } from "../store/store";
import { t } from "../strings/strings";
import { desktopPicker, droppedSources, fileSource, holdsFiles } from "./browser-files";
import { contextReading, contextShown, contextTip } from "./context-meter";
import type { Draft, DraftFile, NoteLine } from "./drafts";
import type { FileKind } from "./files";
import { enterAction } from "./keys";
import { MAX_DRAFT_CHARS } from "./limits";
import { pasteRoute } from "./paste";
import { composerButton, sendReasonText, type ComposerButton, type ModelsState } from "./send-state";
import type { ComposerSession } from "./session";
import { composerCompacting, composerSendId, composerSendMode, composerStopKeys, composerTurn, composerTurnId, composerTurnSendId } from "./turn-state";
import styles from "./Composer.module.css";

// The composer (04-composer), part 1: the text box and its keys (COMPOSER-TEXT-01, COMPOSER-KEYS-01), the thread's own draft
// (COMPOSER-DRAFT-01), files attached from the picker, a drop or a paste and their chips (COMPOSER-ATTACH-01, COMPOSER-PASTE-01), the
// note line, and the footer: Attach files, the workspace, the context meter (COMPOSER-CONTEXT-01) and Send, which is Queue or Steer while
// the turn runs, Stop while the draft is empty (CONV-STOP-01), and off with its reason when it cannot send (COMPOSER-SEND-01).
//
// The composer keeps the draft and says what the server answers (PRIN-THIN-01): a send hands the draft to onSend and leaves the composer
// at once, and Stop, Compact and Configure go to whoever shows the composer. It reads its thread's turn, its sends on their way, its
// compaction and its context reading from the store, each as a plain value, and its draft from the session's drafts, so typing draws the
// composer alone (PERF-P3). The model picker, Thinking, Speed and the access level are items of their own; the composer here sends with
// what whoever shows it picked.

/** A send, as the composer hands it over: the draft, the thread it goes to (null for a new draft) and, during a turn, how it follows. */
export interface ComposerSend {
  readonly draftKey: string;
  readonly threadId: string | null;
  readonly draft: SubmitDraft;
  readonly followUp: "queue" | "steer" | null;
}

/** A Stop, as the composer hands it over: the turn of its thread, or before the turn exists the send on its way. */
export interface ComposerStop {
  readonly draftKey: string;
  readonly threadId: string | null;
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
  /** The harness's name, as Send's reasons name it. */
  readonly harness: string;
  readonly models: ModelsState;
  /** The harness is being switched. */
  readonly switching: boolean;
  /** How a message sent during a turn goes: queued after it, or steered into it (followUpMode, COMPOSER-FOLLOW-01). */
  readonly followUpMode: "queue" | "steer";
  readonly onSend: (send: ComposerSend) => void;
  readonly onStop: (stop: ComposerStop) => void;
  readonly onCompact: (threadId: string) => void;
  /** Configure, for models the composer cannot use: LAYOUT-MODAL-01's dialog in M1. */
  readonly onConfigure: () => void;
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

export function Composer(props: ComposerProps) {
  const { session, store, draftKey, threadId, place, inProject, harness, models, switching, followUpMode, onSend, onStop, onCompact, onConfigure, onDraw = null } = props;
  const draft = useDraft(session, draftKey);
  const connected = useTrebellStore(store, state => state.connection.status === "ready");
  const turn = useTrebellStore(store, state => composerTurn(state, threadId));
  const turnId = useTrebellStore(store, state => composerTurnId(state, threadId));
  const turnSendId = useTrebellStore(store, state => composerTurnSendId(state, threadId));
  const sendId = useTrebellStore(store, state => composerSendId(state, threadId));
  const sendMode = useTrebellStore(store, state => composerSendMode(state, threadId));
  const sending = sendId !== null;
  const compacting = useTrebellStore(store, state => composerCompacting(state, threadId));
  const usage = useTrebellStore(store, state => (threadId === null ? null : (state.usage.byThread[threadId]?.usage ?? null)));
  // A Stop pressed is the Stop of the turn that runs, or before the turn exists of the send on its way, which carries on to the turn
  // that send starts: it reads Stopping until that turn ends or that send has gone, and the next turn or send has a Stop of its own.
  const stopKeys = composerStopKeys(threadId, turnId, turnSendId, sendId);
  const subscribeStops = useCallback((listener: () => void) => session.subscribeStops(listener), [session]);
  const stopPressed = useSyncExternalStore(
    subscribeStops,
    () => stopKeys.some(key => session.stopPressed(key)),
    () => false,
  );
  const [stopNote, setStopNote] = useState(false);
  const [over, setOver] = useState(false);
  const drags = useRef(0);
  const card = useRef<HTMLDivElement | null>(null);
  const input = useRef<HTMLTextAreaElement | null>(null);
  const picker = useRef<HTMLInputElement | null>(null);
  const focusAfter = useRef<string | null>(null);

  useLayoutEffect(() => {
    onDraw?.();
  });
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

  const uploading = draft.files.reduce((count, file) => (file.state === "attached" ? count : count + 1), 0);
  const button = composerButton(
    { connected, sending, sendingMode: sendMode, turn, followUpMode, switching, models },
    { length: draft.text.length, blank: !/\S/.test(draft.text), files: draft.files.length, uploading },
    stopPressed,
  );
  const overBy = Math.max(0, draft.text.length - MAX_DRAFT_CHARS);
  // The models note: what the composer would send with is not there, when a send would need it (a follow-up goes to the turn's model).
  const modelsNote = turn === "none" && !sending && (models.state === "failed" || models.state === "empty");

  const send = (): void => {
    if (button.kind !== "send" || button.state !== "ready") return;
    const held = session.drafts.get(draftKey);
    const attachments = held.files.flatMap(file => (file.state === "attached" && file.path !== null ? [{ path: file.path, name: file.name, mime: file.mime, size: file.size }] : []));
    const contextChips = held.chips.map(chip => ({ type: chip.type, path: chip.path }));
    // The draft leaves the composer the moment the person sends.
    session.drafts.clear(draftKey);
    onSend({ draftKey, threadId, draft: { text: held.text, attachments, contextChips }, followUp: button.mode === "send" ? null : button.mode });
  };
  const stop = (): void => {
    if (button.kind !== "stop" || button.stopping) return;
    if (!connected) {
      setStopNote(true);
      return;
    }
    const key = stopKeys[0];
    if (key !== undefined) session.pressStop(key);
    onStop({ draftKey, threadId });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    const action = enterAction({
      key: event.key,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      repeat: event.repeat,
      isComposing: event.nativeEvent.isComposing,
      keyCode: event.keyCode,
    });
    if (action === "send") {
      // Enter sends only what Send would send: while Send is off it does nothing, and shows no failure.
      event.preventDefault();
      send();
    } else if (action === "repeat") event.preventDefault();
  };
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
    // A picker that fails to open attaches nothing, as one the person closed.
    void desktop().then(
      paths => session.attacher.attachPaths(draftKey, paths),
      () => undefined,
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

  const notes = overBy > 0 || modelsNote || draft.note !== null || (stopNote && !connected);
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
        {draft.files.length > 0 && <Chips files={draft.files} onRemove={remove} />}
        <textarea
          ref={input}
          className={styles.input}
          data-tb="composer.input"
          dir="auto"
          rows={1}
          placeholder={t("composer.hint")}
          value={draft.text}
          onChange={event => session.drafts.setText(draftKey, event.currentTarget.value)}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
        />
        {notes && (
          <div className={styles.notes}>
            {overBy > 0 && (
              <p data-tb="composer.note" data-tb-kind="too-long">
                <NoteText lines={[{ id: "composer.off.tooLong", values: { count: overBy } }]} />
              </p>
            )}
            {modelsNote && (
              <p data-tb="composer.note" data-tb-kind="models">
                <NoteText lines={[{ id: models.state === "failed" ? "composer.off.modelsFailed" : "composer.off.noModels", values: { harness }, ...(models.reason ? { reason: models.reason } : {}) }]} />{" "}
                <button type="button" className={styles.configure} data-tb="composer.configure" onClick={pressOnce(() => onConfigure())}>
                  {t("composer.configure")}
                </button>
              </p>
            )}
            {draft.note !== null && (
              <p data-tb="composer.note" data-tb-kind={draft.note.kind}>
                <NoteText lines={draft.note.lines} />
              </p>
            )}
            {stopNote && !connected && (
              <p className={styles.stopNote} data-tb="turn.stopNote">
                {t("conv.stop.notConnected")}
              </p>
            )}
          </div>
        )}
        <div className={styles.footer}>
          <button type="button" className={styles.icon} data-tb="composer.attach" aria-label={t("composer.attach")} title={t("composer.attach")} onClick={pressOnce(attach)}>
            <PlusIcon className={styles.mark} aria-hidden="true" focusable="false" />
          </button>
          <input ref={picker} type="file" multiple hidden onChange={onPicked} />
          {inProject && (
            <span className={styles.workspace} data-tb="composer.workspace">
              {t("composer.workspace.thisFolder")}
            </span>
          )}
          <span className={styles.gap} />
          <ContextMeter threadId={threadId} usage={usage} compacting={compacting} onCompact={onCompact} />
          <SendButton button={button} overBy={overBy} harness={harness} models={models} onPress={() => (button.kind === "stop" ? stop() : send())} />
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
            {file.state === "uploading" ? (
              <span className={styles.chipName}>{t("composer.chip.uploading")}</span>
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
 * The context meter (COMPOSER-CONTEXT-01): the thread's reading as a share of the window, its tooltip the tokens and the turn's total,
 * and a press that compacts the thread, once, while no compaction runs. A new draft has no thread to read or compact.
 */
function ContextMeter({ threadId, usage, compacting, onCompact }: { readonly threadId: string | null; readonly usage: TokenUsage | null; readonly compacting: boolean; readonly onCompact: (threadId: string) => void }) {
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
      aria-disabled={compacting ? true : undefined}
      title={reading ? `${contextTip(reading)}\n${compact}` : compact}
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
function SendButton({ button, overBy, harness, models, onPress }: { readonly button: ComposerButton; readonly overBy: number; readonly harness: string; readonly models: ModelsState; readonly onPress: () => void }) {
  if (button.kind === "stop") {
    return (
      <button
        type="button"
        className={styles.send}
        data-tb="turn.stop"
        data-tb-state={button.stopping ? "stopping" : "stop"}
        aria-disabled={button.stopping ? true : undefined}
        title={button.stopping ? undefined : t("conv.stop.tooltip")}
        onClick={pressOnce(onPress)}
      >
        {t(button.stopping ? "conv.stopping" : "conv.stop")}
      </button>
    );
  }
  const ready = button.state === "ready";
  const reason = button.reason === null ? null : sendReasonText(button.reason, overBy, harness, models);
  const tip = reason ?? (button.mode === "queue" ? t("composer.queue.tooltip") : button.mode === "steer" ? t("composer.steer.tooltip") : undefined);
  const words = button.reason === "connecting" ? t("composer.connecting") : button.mode === "queue" ? t("composer.queue") : button.mode === "steer" ? t("composer.steer") : t("composer.send");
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
      onClick={pressOnce(onPress)}
    >
      {words}
    </button>
  );
}
