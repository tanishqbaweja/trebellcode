import { t } from "../strings/strings";
import { MAX_DRAFT_CHARS } from "./limits";

// The composer's button (COMPOSER-SEND-01, COMPOSER-FOLLOW-01, CONV-STOP-01). With a draft it is Send, or, while the thread's turn runs,
// Queue or Steer by the setting for messages sent during a turn (a command of the agent's is always queued). It is off, with its reason in its tooltip and its name, while:
//   - the connection to Trebell's server is not ready (it reads Connecting), which comes before every other reason;
//   - a send from this composer is on its way and its turn has not started;
//   - the draft is empty and holds no file, or is over the limit;
//   - files are still uploading;
//   - the harness is being switched;
//   - its thread is opening: the window has not read the thread's own model and access level yet, or could not, as its read failed. A
//     follow-up waits too: the server starts a queued one as a turn of its own at the level it carries once the thread is idle;
//   - its access level is one the harness will not run at (COMPOSER-ACCESS-01);
//   - the models are loading, or there is none to use (a follow-up goes to the running turn's model, so it needs no model list).
// With the draft empty, while the turn runs, a send is on its way or a compaction that can be stopped runs, the button is Stop, and
// Stopping once it was pressed or the server says the turn is stopping. With the draft empty and nothing running behind a turn that was
// stopped or failed, it is Continue, which carries that turn on without a message (COMPOSER-CONTINUE-01). Behind a turn that ended with a
// plan its harness proposes, it is Carry it out, which sends that as the person's message (CONV-PROPOSAL-01).

/** The models the composer sends with (COMPOSER-MODEL-01): ready, loading, or none to use, with the server's reason. */
export interface ModelsState {
  readonly state: "ready" | "loading" | "empty" | "failed";
  readonly reason: string | null;
}

/** What the composer's button depends on besides its draft. */
export interface ComposerStatus {
  readonly connected: boolean;
  /** A send from this composer is on its way, and its turn has not started (or its follow-up has not been queued or steered). */
  readonly sending: boolean;
  /** The word of that send's press, Send, or Queue or Steer for a follow-up, which the button keeps while it is on its way; null for none. */
  readonly sendingMode: SendMode | null;
  /** The thread's turn: none, running, or stopping (the server took its Stop). */
  readonly turn: "none" | "running" | "stopping";
  /** The person's Compact runs between the turns, in a harness that can end it. */
  readonly compacting?: boolean;
  readonly followUpMode: "queue" | "steer";
  /** The thread's last turn was stopped or failed and can go on: offered, or pressed and on its way. */
  readonly carryOn?: "offered" | "pressed" | null;
  /** The thread's last turn ended with a plan to carry out. */
  readonly proposal?: boolean;
  readonly setupBlock?: "checking" | "unconfirmed" | null;
  readonly models: ModelsState;
  /** The harness will not run at the access level shown. */
  readonly levelOff?: boolean;
  /** The composer's thread: read, opening, or failed to open (thread-picks.ts); a new draft's is read, as it has none to read. */
  readonly thread: "read" | "opening" | "failed";
}

/** What the button needs of the draft: its length, whether its text is blank, its files and how many still upload. */
export interface DraftMeasure {
  readonly length: number;
  readonly blank: boolean;
  readonly files: number;
  readonly uploading: number;
  /** Whether it starts with a command of the agent's own, which runs as a turn of its own. */
  readonly command?: boolean;
}

export type SendReason = "connecting" | "sending" | "empty" | "too-long" | "uploading" | "opening" | "open-failed" | "level-off" | "models-loading" | "no-models" | NonNullable<ComposerStatus["setupBlock"]>;
export type SendMode = "send" | "queue" | "steer";

/** The button: Stop, Continue or Carry it out, which have no reason to be off, or Send (Queue, Steer) in its state with the reason it is off. */
export type ComposerButton =
  | { readonly kind: "stop"; readonly stopping: boolean; readonly reason?: undefined }
  | { readonly kind: "continue"; readonly pressed: boolean; readonly reason?: undefined }
  | { readonly kind: "carryOut"; readonly reason?: undefined }
  | { readonly kind: "send"; readonly mode: SendMode; readonly state: "ready" | "off" | "sending" | "waiting"; readonly reason: SendReason | null };

/** Whether a press on Send does something: it sends, or while the harness's models are still being read it waits for them and sends then. */
export const takesPress = (button: Extract<ComposerButton, { kind: "send" }>): boolean => button.state === "ready" || button.reason === "models-loading";

/** The button, from the composer's status, its draft and whether the person pressed Stop for the turn that runs. */
export function composerButton(status: ComposerStatus, draft: DraftMeasure, stopPressed = false): ComposerButton {
  const empty = draft.blank && draft.files === 0;
  if (empty && (status.turn !== "none" || status.sending || status.compacting)) return { kind: "stop", stopping: stopPressed || status.turn === "stopping" };
  // Neither Continue nor Carry it out is offered where a message could not go.
  const free = status.connected && !status.setupBlock && !status.levelOff && status.thread === "read";
  if (empty && status.carryOn && free) return { kind: "continue", pressed: status.carryOn === "pressed" };
  if (empty && status.proposal && free && status.models.state === "ready") return { kind: "carryOut" };
  // The word says what a press does: Send, or while the turn runs Queue or Steer by the setting. While a press is on its way it keeps
  // that press's word, whatever the turn or the setting does meanwhile (COMPOSER-FOLLOW-01); without it, the turn's state gives it.
  const turnMode: SendMode = status.turn === "none" ? "send" : draft.command ? "queue" : status.followUpMode;
  const mode: SendMode = status.sending ? (status.sendingMode ?? turnMode) : turnMode;
  const off = (reason: SendReason) => ({ kind: "send" as const, mode, state: "off" as const, reason });
  if (!status.connected) return off("connecting");
  if (status.sending) return { kind: "send", mode, state: "sending", reason: "sending" };
  if (empty) return off("empty");
  if (draft.length > MAX_DRAFT_CHARS) return off("too-long");
  if (draft.uploading > 0) return off("uploading");
  if (status.setupBlock) return off(status.setupBlock);
  if (status.thread === "opening") return off("opening");
  if (status.thread === "failed") return off("open-failed");
  if (status.levelOff) return off("level-off");
  if (mode === "send" && status.models.state === "loading") return off("models-loading");
  if (mode === "send" && (status.models.state === "empty" || status.models.state === "failed")) return off("no-models");
  return { kind: "send", mode, state: "ready", reason: null };
}

/**
 * Why Send is off, as its tooltip says it: over, how many characters the draft is over its limit; harness, the harness's name; keyless, the
 * provider the composer runs on, where that has no key.
 */
export function sendReasonText(reason: SendReason, over: number, harness: string, models: ModelsState, keyless: string | null = null): string {
  switch (reason) {
    case "connecting":
      return t("composer.off.connecting");
    case "sending":
      return t("composer.off.sending");
    case "empty":
      return t("composer.off.empty");
    case "too-long":
      return t("composer.off.tooLong", { count: over });
    case "uploading":
      return t("composer.off.uploading");
    case "checking":
      return t("startup.waiting");
    case "unconfirmed":
      return t("notice.setupUnconfirmed");
    case "opening":
      return t("composer.off.opening");
    case "open-failed":
      return t("composer.off.openFailed");
    case "level-off":
      return t("composer.off.level");
    case "models-loading":
      return t("composer.off.modelsLoading");
    case "no-models":
      if (keyless !== null) return t("models.noKey", { provider: keyless });
      return models.state === "failed" ? t("composer.off.modelsFailed", { harness }) : t("composer.off.noModels", { harness });
  }
}
