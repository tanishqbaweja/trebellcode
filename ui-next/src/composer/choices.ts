import { modelReasoningEffortKey, reasoningEffortPicker, supportedReasoningEfforts } from "../../../src/model-reasoning-effort.mjs";
import { configuredModelServiceTier, supportedModelServiceTiers } from "../../../src/model-service-tier.mjs";
import type { SubmitParams } from "../protocol/wire";
import type { NativeModel, NativeModels } from "./catalog";

// What the composer's pickers show, and so what a send goes with (COMPOSER-PICKS-01, COMPOSER-MODEL-01, COMPOSER-EFFORT-01,
// COMPOSER-ACCESS-01): the model, its Thinking level and its Speed, and the access level. A pick of the person's own comes first, and no
// answer that comes after it takes it back. Without one, a thread shows its own model and access level, those its last turn ran with; a
// new draft, or a thread whose record names no model, lands on the last model the person used with Trebell Native, else the default
// model, else the list's own. A new draft starts at the default access level; a thread never does, since the server makes the level a
// send starts its turn at the thread's own: one that names no level the composer knows reads Supervised. The defaults are the settings'
// (GET /api/settings, app-settings.ts); a project's own defaults, which come before them for a new draft in that project, are read with
// the start screen's new draft (DECISIONS, U1-13a question 2), as no screen of M1's app has a new draft yet. A thread the window has not
// read yet lands on no model: its own is not known until it is read. A thread whose model the list no longer offers, and a provider that
// names no default model with several to choose from, have no model: the composer asks for one. Thinking and Speed are kept for each model
// in the settings (saved-picks.ts) and read here with the shared modules, as the classic reads them, so a send goes with the level the
// turn would run at: Default sends none, and a saved level the model no longer offers reads, and runs, as the model's default.

/** An access level, as the submit names it (WIRE-SUBMIT-01). */
export type AccessLevel = SubmitParams["permissionMode"];
export const ACCESS_LEVELS: readonly AccessLevel[] = Object.freeze(["supervised", "edits", "auto", "full", "read-only"]);
export const isAccessLevel = (value: unknown): value is AccessLevel => typeof value === "string" && (ACCESS_LEVELS as readonly string[]).includes(value);

/**
 * Where the shown model comes from: the person's pick, the thread's own, the landing, none to land on, the thread's own one gone, or
 * none yet while the thread opens.
 */
export type ModelSource = "picked" | "thread" | "landed" | "none" | "gone" | "opening";

/** The model the picker shows and a send goes with. */
export interface ModelChoice {
  /** The model's id; null while none is chosen, when the list asks for one before a send goes. */
  readonly id: string | null;
  /** The model's name: the list's, else the one its thread's turn gave, else its id; for a thread's model that is gone, the gone one's. */
  readonly label: string | null;
  readonly source: ModelSource;
}

/** What the model is chosen from. */
export interface ModelInputs {
  readonly catalog: NativeModels;
  /** The person's own pick for this composer. */
  readonly picked: string | null;
  /** The thread's own model and the name its turn gave it; null for a new draft, or a thread whose model the window does not know. */
  readonly thread: { readonly id: string; readonly label: string | null } | null;
  /** The last model the person used with Trebell Native. */
  readonly last: string | null;
  /** The default model: the settings' in M1's app. */
  readonly fallback: string | null;
  /** The composer's thread is not read yet, so whether it has a model of its own is not known. */
  readonly opening?: boolean;
}

export function modelChoice({ catalog, picked, thread, last, fallback, opening = false }: ModelInputs): ModelChoice {
  const offered = (id: string | null): NativeModel | undefined => (id === null ? undefined : catalog.models.find(model => model.id === id));
  if (catalog.state.state !== "ready") {
    // Until the list is read the picker cannot open, and names what it knows: the person's pick, else the thread's own model.
    if (picked !== null) return { id: picked, label: picked === thread?.id ? (thread.label ?? picked) : picked, source: "picked" };
    if (thread !== null) return { id: thread.id, label: thread.label ?? thread.id, source: "thread" };
    return { id: null, label: null, source: "none" };
  }
  const pick = offered(picked);
  if (pick) return { id: pick.id, label: pick.label, source: "picked" };
  if (thread !== null) {
    const own = offered(thread.id);
    return own ? { id: own.id, label: own.label, source: "thread" } : { id: null, label: thread.label ?? thread.id, source: "gone" };
  }
  if (opening) return { id: null, label: null, source: "opening" };
  const landed = offered(last) ?? offered(fallback) ?? offered(catalog.defaultModel) ?? (catalog.models.length === 1 ? catalog.models[0] : undefined);
  return landed ? { id: landed.id, label: landed.label, source: "landed" } : { id: null, label: null, source: "none" };
}

/** The Thinking levels and Speeds saved for each model, in the classic's shape: one entry per harness, provider and model. */
export interface SavedLevels {
  readonly efforts: Readonly<Record<string, string>>;
  readonly tiers: Readonly<Record<string, string>>;
}

/** The key a model's saved Thinking level and Speed go under: native:<provider>:<model>, as the classic writes them. */
export const savedKey = (provider: string | null, model: string): string => modelReasoningEffortKey("native", provider, model);

/** Thinking for the shown model. */
export interface ThinkingChoice {
  /** The levels the model takes, by their ids, in the order the shared module gives them. */
  readonly levels: readonly string[];
  /** Whether Default comes first: on every model but one measured at a level of its own, where Default would never stay picked. */
  readonly offersDefault: boolean;
  /** The level Trebell Native was measured with on the model, shown with nothing saved and marked as its default; null for none. */
  readonly measured: string | null;
  /** The level a send goes with: the one saved, else the measured one; "" for Default, which sends none. */
  readonly level: string;
}

/** Thinking for a model (COMPOSER-EFFORT-01), or null for none: no model chosen, or one that takes no level, which shows no Thinking. */
export function thinkingChoice(saved: SavedLevels, provider: string | null, model: NativeModel | null): ThinkingChoice | null {
  if (model === null) return null;
  const levels = supportedReasoningEfforts("native", provider, model.id, model.row) as string[];
  if (levels.length === 0) return null;
  const picker = reasoningEffortPicker({ modelReasoningEfforts: saved.efforts }, "native", provider, model.id, model.row) as { value: string; defaultOption: boolean; defaultLevel: string | null };
  return { levels, offersDefault: picker.defaultOption, measured: picker.defaultLevel, level: levels.includes(picker.value) ? picker.value : "" };
}

/** Speed for the shown model. */
export interface SpeedChoice {
  /** The speeds the model has besides Standard: fast. */
  readonly tiers: readonly string[];
  /** The speed a send goes with: the one saved; "" for Standard, which sends none. */
  readonly tier: string;
}

/** Speed for a model (COMPOSER-EFFORT-01), or null for none: no model chosen, or one with no faster speed, which shows no Speed. */
export function speedChoice(saved: SavedLevels, provider: string | null, model: NativeModel | null): SpeedChoice | null {
  if (model === null) return null;
  const tiers = supportedModelServiceTiers("native", provider, model.id, model.row) as string[];
  if (tiers.length === 0) return null;
  const configured = (configuredModelServiceTier({ modelServiceTiers: saved.tiers }, "native", provider, model.id) as string | null) ?? "";
  return { tiers, tier: tiers.includes(configured) ? configured : "" };
}

/** What the access level is chosen from. */
export interface AccessInputs {
  /** The person's own pick for this composer. */
  readonly picked: AccessLevel | null;
  /** For a thread, its own level, null while it names none the composer knows; null for a new draft. */
  readonly thread: { readonly access: AccessLevel | null } | null;
  /** The default access level, a new draft's alone. */
  readonly defaultAccess: AccessLevel | null;
}

/**
 * The access level shown, and a send goes with: the person's pick; else for a thread its own, or Supervised while it names none the
 * composer knows; else for a new draft the default access level, Supervised by default. A thread never lands on the default: the server
 * starts a turn at the level its send carries and keeps that level as the thread's own (COMPOSER-ACCESS-01).
 */
export function accessChoice({ picked, thread, defaultAccess }: AccessInputs): AccessLevel {
  if (picked !== null) return picked;
  if (thread !== null) return thread.access ?? "supervised";
  return defaultAccess ?? "supervised";
}
