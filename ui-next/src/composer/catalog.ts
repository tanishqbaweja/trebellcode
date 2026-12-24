import { newestFirst, type CatalogRow } from "./model-order";
import type { ModelsState } from "./send-state";

// Trebell Native's models as the composer offers them (COMPOSER-MODEL-01): the list the server answers GET /api/models with, the active
// harness's, of the provider Trebell Native calls, chosen in Settings (LEDGER-COMP-25). Each model has the name the provider gives it,
// else its id, and its row of the provider's catalog, from which the shared modules read the Thinking levels and the speeds it takes
// (COMPOSER-EFFORT-01). The list is offered newest first (model-order.ts), with the provider's default model, which counts only when the
// list offers it. A failed answer gives the server's reason; a list of another harness's, or an empty one, gives Trebell Native none to
// use, with the server's reason when it named one.

/** A model of Trebell Native's list: its id, the name the window shows for it and its row of the provider's catalog. */
export interface NativeModel {
  readonly id: string;
  readonly label: string;
  readonly row: Readonly<Record<string, unknown>>;
}

/** Trebell Native's models: their state for Send's reasons, the provider they are of, the list newest first, and the list's default. */
export interface NativeModels {
  readonly state: ModelsState;
  /** On a relay, the settings provider is not the owner of the catalog. */
  readonly relay?: boolean;
  /** The id of the provider Trebell Native calls (openai, anthropic), whose models these are; null when the server named none. */
  readonly provider: string | null;
  readonly models: readonly NativeModel[];
  readonly defaultModel: string | null;
}

export const LOADING_MODELS: NativeModels = Object.freeze({
  state: Object.freeze({ state: "loading", reason: null }),
  provider: null,
  models: Object.freeze([]),
  defaultModel: null,
});

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => value !== null && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);
const NO_ROW: Readonly<Record<string, unknown>> = Object.freeze({});

/**
 * Trebell Native's models from the server's answer to GET /api/models: ok is whether it answered with success. A failed answer gives the
 * server's reason; a list of another harness's, or an empty one, gives none to use (with the server's reason when it named one).
 */
export function nativeModelsOf(answer: unknown, ok: boolean, relay?: { runtime: "cursor"; provider: string | null }): NativeModels {
  const body = isRecord(answer) ? answer : {};
  const metadata = isRecord(body["metadata"]) ? body["metadata"] : {};
  const reason = text(body["error"]);
  const provider = relay ? relay.provider : text(body["provider"]) ?? text(metadata["provider"]);
  const none = (state: ModelsState["state"]): NativeModels => ({ state: { state, reason }, provider, models: [], defaultModel: null });
  if (!ok) return none("failed");
  const listed = Array.isArray(body["models"]) ? body["models"].filter((id): id is string => typeof id === "string" && id !== "") : [];
  const runtime = relay?.runtime ?? "native";
  if (relay && (body["ready"] !== true || reason || (metadata["agentRuntime"] ?? runtime) !== runtime)) return none("failed");
  if (body["agentRuntime"] !== runtime || body["ready"] === false || listed.length === 0) return none(reason === null ? "empty" : "failed");
  const rows = Array.isArray(metadata["models"]) ? metadata["models"].filter(isRecord) : [];
  const rowOf = (id: string): Readonly<Record<string, unknown>> => rows.find(row => row["id"] === id) ?? NO_ROW;
  const models = newestFirst(listed, rows as readonly CatalogRow[]).map(id => {
    const row = rowOf(id);
    return { id, label: text(row["name"]) ?? text(row["display_name"]) ?? id, row };
  });
  const defaultModel = text(body["defaultModel"]);
  return { state: { state: "ready", reason: null }, provider, models, ...(relay ? { relay: true } : {}), defaultModel: defaultModel !== null && listed.includes(defaultModel) ? defaultModel : null };
}
