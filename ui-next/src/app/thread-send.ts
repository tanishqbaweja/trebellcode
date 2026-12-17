import type { ComposerSend } from "../composer/Composer";
import type { ModelsState } from "../composer/send-state";
import type { SubmitParams } from "../protocol/wire";
import type { TrebellState } from "../store/store";

// What a send from a thread's composer goes with (WIRE-SUBMIT-01) until the composer's pickers come (COMPOSER-MODEL-01,
// COMPOSER-ACCESS-01): Trebell Native, the model the thread's newest turn ran with (else its record's) when Trebell Native's list offers
// it, else the list's default, and the thread's own access level and model provider, as a thread shows those its last turn ran with
// (COMPOSER-PICKS-01). Thinking and Speed are the model's own (null), the workspace is the thread's own folder, and the window answers
// neither the browser's nor the computer's tools (it answers no request of the server's yet, ANSWERED_REQUESTS). The models are the list
// the server answers GET /api/models with, the active harness's: a list of another harness's gives Trebell Native none to use.

export type PermissionMode = SubmitParams["permissionMode"];
const PERMISSION_MODES: ReadonlySet<string> = new Set<PermissionMode>(["supervised", "edits", "auto", "full", "read-only"]);

/** A model of Trebell Native's list: its id, and the name the window shows for it. */
export interface NativeModel {
  readonly id: string;
  readonly label: string;
}

/** Trebell Native's models as the composer sends with them: their state for Send's reasons, the list, and the list's default. */
export interface NativeModels {
  readonly state: ModelsState;
  readonly models: readonly NativeModel[];
  readonly defaultModel: string | null;
}

export const LOADING_MODELS: NativeModels = Object.freeze({ state: Object.freeze({ state: "loading", reason: null }), models: Object.freeze([]), defaultModel: null });

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => value !== null && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);

/**
 * Trebell Native's models from the server's answer to GET /api/models: ok is whether it answered with success. A failed answer gives the
 * server's reason; a list of another harness's, or an empty one, gives none to use (with the server's reason when it named one).
 */
export function nativeModelsOf(answer: unknown, ok: boolean): NativeModels {
  const body = isRecord(answer) ? answer : {};
  const reason = text(body["error"]);
  if (!ok) return { state: { state: "failed", reason }, models: [], defaultModel: null };
  const listed = Array.isArray(body["models"]) ? body["models"].filter((id): id is string => typeof id === "string" && id !== "") : [];
  if (body["agentRuntime"] !== "native" || listed.length === 0) return { state: { state: reason === null ? "empty" : "failed", reason }, models: [], defaultModel: null };
  const meta = isRecord(body["metadata"]) && Array.isArray(body["metadata"]["models"]) ? body["metadata"]["models"].filter(isRecord) : [];
  const labelOf = (id: string): string => text(meta.find(entry => entry["id"] === id)?.["name"]) ?? id;
  const defaultModel = text(body["defaultModel"]);
  return { state: { state: "ready", reason: null }, models: listed.map(id => ({ id, label: labelOf(id) })), defaultModel: defaultModel !== null && listed.includes(defaultModel) ? defaultModel : null };
}

/** A thread's own settings: the model, the model provider and the access level its newest turn ran with, else those its record keeps. */
export interface ThreadSettings {
  readonly model: string | null;
  readonly provider: string | null;
  readonly permissionMode: PermissionMode;
}

export function threadSettings(state: TrebellState, threadId: string): ThreadSettings {
  const record = state.threads.byId[threadId];
  const meta = isRecord(record?.providerMeta) ? record.providerMeta : {};
  const keys = state.turns.byThread[threadId] ?? [];
  let model: string | null = null;
  let profile: string | null = null;
  for (let index = keys.length - 1; index >= 0 && (model === null || profile === null); index -= 1) {
    const turn = state.turns.byKey[keys[index] ?? ""];
    model ??= text(turn?.model);
    profile ??= text(turn?.permissionProfile);
  }
  model ??= text(record?.model);
  profile ??= text(meta["permissionProfile"]);
  return { model, provider: text(meta["modelProvider"]), permissionMode: profile !== null && PERMISSION_MODES.has(profile) ? (profile as PermissionMode) : "supervised" };
}

/** The model a send goes with: the thread's own when the list offers it, else the list's default, else its first; null when it has none. */
export function sendModel(models: NativeModels, threadModel: string | null): NativeModel | null {
  const pick = (id: string | null): NativeModel | null => (id === null ? null : (models.models.find(model => model.id === id) ?? null));
  return pick(threadModel) ?? pick(models.defaultModel) ?? models.models[0] ?? null;
}

/**
 * The submit of a send from a thread's composer: one trebell/turn/submit to the thread, under the send's own client id. model: the model
 * it goes with, null for none, which the server takes only for a follow-up (it goes to the running turn's model).
 */
export function threadSubmit(clientMessageId: string, send: ComposerSend & { readonly threadId: string }, model: string | null, settings: ThreadSettings): SubmitParams {
  return {
    clientMessageId,
    target: { threadId: send.threadId },
    draft: send.draft,
    harness: "native",
    model,
    provider: settings.provider,
    thinking: null,
    speed: null,
    modelOptions: {},
    permissionMode: settings.permissionMode,
    workspaceMode: "current",
    collaborationMode: null,
    providerAgent: null,
    goal: null,
    desktopTools: { browser: false, computer: false },
    followUp: send.followUp,
  };
}
