import { modelOptionKey } from "../../../src/model-options.mjs";
import type { SubmitParams } from "../protocol/wire";

// The shell can read and save choices without loading the rules for drawing a particular model's pickers.
export type AccessLevel = SubmitParams["permissionMode"];
export const ACCESS_LEVELS: readonly AccessLevel[] = Object.freeze(["supervised", "edits", "auto", "full", "read-only"]);
export const isAccessLevel = (value: unknown): value is AccessLevel => typeof value === "string" && (ACCESS_LEVELS as readonly string[]).includes(value);

/** Settings keep one entry per harness, provider and model, as in the classic UI. */
export type ComposerRuntime = "native" | "codex" | "claude" | "cursor" | "grok" | "opencode" | "antigravity" | "muse";
export const savedKey = (provider: string | null, model: string, runtime: ComposerRuntime = "native"): string => modelOptionKey(runtime, provider, model);
export type OptionMap = Readonly<Record<string, Readonly<Record<string, string>>>>;
export interface SavedLevels {
  readonly efforts: Readonly<Record<string, string>>;
  readonly tiers: Readonly<Record<string, string>>;
  readonly options?: OptionMap;
}

// What the composer reads and writes of Trebell's settings (WIRE-COEXIST-02): the Thinking level and the Speed kept for each model, in
// the shape the classic writes and reads them (modelReasoningEfforts and modelServiceTiers, one entry per harness, provider and model),
// and the default model and access level a new draft starts from (defaultModel, defaultPermissionMode). The app's source reads GET
// /api/settings and writes POST /api/settings (app/app-settings.ts); a gallery page gives its own.

/** The saved picks: loading until the settings are read, failed when they could not be, which reads as nothing saved. */
export interface SavedPicks extends SavedLevels {
  readonly state: "loading" | "ready" | "failed";
  readonly defaultModel: string | null;
  readonly defaultAccess: AccessLevel | null;
  readonly followUpMode?: "queue" | "steer";
}

/** Where the composer reads its saved picks from, and keeps a Thinking level or a Speed picked for a model. */
export interface SavedPicksSource {
  get(): SavedPicks;
  /** Wakes listener whenever the saved picks change; returns the way to stop. */
  subscribe(listener: () => void): () => void;
  /** Keeps the Thinking level picked for a model of a provider; null is Default, which clears the model's saved level. */
  saveThinking(provider: string | null, model: string, level: string | null, runtime?: ComposerRuntime): void;
  /** Keeps the Speed picked for a model of a provider; null is Standard, which clears the model's saved speed. */
  saveSpeed(provider: string | null, model: string, tier: string | null, runtime?: ComposerRuntime): void;
  saveOption?(model: string, option: string, value: string | null): void;
}

export const LOADING_PICKS: SavedPicks = Object.freeze({ state: "loading", efforts: Object.freeze({}), tiers: Object.freeze({}), defaultModel: null, defaultAccess: null });

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => value !== null && typeof value === "object" && !Array.isArray(value);

/** A saved map of the classic's shape: its keys with a word each, anything else left out. */
export function savedMap(value: unknown): Readonly<Record<string, string>> {
  if (!isRecord(value)) return {};
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1] !== ""));
}

/** The saved picks the settings hold, read as the classic reads them. */
export function savedPicksOf(settings: unknown): SavedPicks {
  const body = isRecord(settings) ? settings : {};
  const defaultModel = typeof body["defaultModel"] === "string" && body["defaultModel"] !== "" ? body["defaultModel"] : null;
  return {
    state: "ready",
    efforts: savedMap(body["modelReasoningEfforts"]),
    tiers: savedMap(body["modelServiceTiers"]),
    ...(isRecord(body.modelOptionValues) ? { options: Object.fromEntries(Object.entries(body.modelOptionValues).map(([key, picks]) => [key, savedMap(picks)])) } : {}),
    defaultModel,
    ...(body["followUpMode"] === "steer" || body["followUpMode"] === "queue" ? { followUpMode: body["followUpMode"] } : {}),
    defaultAccess: isAccessLevel(body["defaultPermissionMode"]) ? body["defaultPermissionMode"] : null,
  };
}

/** A saved map with one model's entry set, or taken away for null: the classic's Default and Standard keep no entry. */
export function withSaved(map: Readonly<Record<string, string>>, key: string, value: string | null): Readonly<Record<string, string>> {
  const next = { ...map };
  if (value) next[key] = value;
  else delete next[key];
  return next;
}
