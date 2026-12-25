import { newestFirst, type CatalogRow } from "./model-order";
import type { ComposerRuntime } from "./saved-picks";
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

/** A model that its harness's maker offers and the installed version does not know: from that version on it does (HARNESS-VERSION-01). */
export interface ModelToCome {
  readonly id: string;
  readonly name: string;
  readonly from: string;
}

/** An agent or a command a harness lists: its name, and what it says it does, on one line. */
export interface HarnessEntry {
  readonly name: string;
  readonly description: string | null;
}

/** Trebell Native's models: their state for Send's reasons, the provider they are of, the list newest first, and the list's default. */
export interface NativeModels {
  readonly state: ModelsState;
  /** Another harness's list. The settings' provider is not the owner of it. */
  readonly relay?: boolean;
  /** The harness's profile it was read of, by which its state is known (harness/status.ts). */
  readonly profile?: string | null;
  /** The harness's own agents and commands, where it lists some. */
  readonly agents?: readonly HarnessEntry[];
  readonly commands?: readonly HarnessEntry[];
  /** The id of the provider Trebell Native calls (openai, anthropic), whose models these are; null when the server named none. */
  readonly provider: string | null;
  readonly models: readonly NativeModel[];
  readonly defaultModel: string | null;
  /** The models that need a newer version of the harness. None of them can be picked. */
  readonly toCome?: readonly ModelToCome[];
  /** What a million tokens of new input and of output cost in dollars, by the ID of each model of a provider's that has a price. */
  readonly prices?: Readonly<Record<string, ModelCosts>>;
}
export interface ModelCosts { readonly newInput: number | null; readonly output: number | null }

export const LOADING_MODELS: NativeModels = Object.freeze({
  state: Object.freeze({ state: "loading", reason: null }),
  provider: null,
  models: Object.freeze([]),
  defaultModel: null,
});

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => value !== null && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);
const NO_ROW: Readonly<Record<string, unknown>> = Object.freeze({});

/** The named entries of a harness's list, each once: it gives plain names, or records with a name (or an id) and a description. */
function entriesOf(value: unknown): readonly HarnessEntry[] {
  const entries = new Map<string, HarnessEntry>();
  for (const item of Array.isArray(value) ? value : []) {
    const record = isRecord(item) ? item : {};
    const name = (text(item) ?? text(record["name"]) ?? text(record["id"]))?.replace(/^\//, "");
    if (name && !entries.has(name)) entries.set(name, { name, description: text(record["description"])?.replace(/\s+/g, " ") ?? null });
  }
  return [...entries.values()];
}

/**
 * What a composer offers for an open thread: the harness's lists with what the thread's own session listed over them, since a session
 * knows its folder's commands and agents too. The kinds are the ones the server keeps with the thread, the later over the earlier.
 */
export function withSessionLists(models: NativeModels, providerMeta: unknown): NativeModels {
  const meta = isRecord(providerMeta) ? providerMeta : {};
  const said: Record<string, unknown> = {};
  for (const kind of ["available_commands_update", "config_option_update", "session_info_update"]) if (isRecord(meta[kind])) Object.assign(said, meta[kind]);
  return {
    ...models,
    ...(Array.isArray(said["commands"]) ? { commands: entriesOf(said["commands"]) } : {}),
    ...(Array.isArray(said["agents"]) ? { agents: entriesOf(said["agents"]) } : {}),
  };
}

/**
 * Trebell Native's models from the server's answer to GET /api/models: ok is whether it answered with success. A failed answer gives the
 * server's reason; a list of another harness's, or an empty one, gives none to use (with the server's reason when it named one).
 */
export function nativeModelsOf(answer: unknown, ok: boolean, relay?: { runtime: ComposerRuntime; provider: string | null }): NativeModels {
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
  const inventory = isRecord(body["inventory"]) ? body["inventory"] : {};
  const toCome = (Array.isArray(body["needsUpdate"]) ? body["needsUpdate"].filter(isRecord) : []).flatMap(({ id, name, from }): readonly ModelToCome[] => (text(id) && text(name) && text(from) ? [{ id: text(id)!, name: text(name)!, from: text(from)! }] : []));
  const prices = relay ? {} : { prices: (isRecord(body["prices"]) ? body["prices"] : {}) as Readonly<Record<string, ModelCosts>> };
  return { state: { state: "ready", reason: null }, provider, models, ...prices,
    ...(relay ? { relay: true, agents: entriesOf(inventory["agents"]), commands: entriesOf(inventory["commands"]), ...(toCome.length > 0 ? { toCome } : {}) } : {}), defaultModel: defaultModel !== null && listed.includes(defaultModel) ? defaultModel : null };
}
