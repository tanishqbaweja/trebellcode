import { t, type StringId } from "../strings/strings";

// Trebell's names for the access levels and the model providers, by the ids the server gives them. A turn's meta and the composer's access
// picker name an access level by the permission profile a turn was sent with (CONV-LIVE-01, COMPOSER-ACCESS-01); a wait and the model
// picker's list name the provider Trebell Native calls by its id (src/provider-manager.mjs MODEL_PROVIDERS; CONV-RETRY-01,
// COMPOSER-MODEL-01).

const list = new Intl.ListFormat("en-GB", { type: "conjunction" });
/** Names as a sentence lists them: Codex, Cursor and Grok Build. */
export const listed = (names: readonly string[]): string => list.format(names);

export const ACCESS_NAMES: Readonly<Record<string, StringId>> = Object.freeze({
  supervised: "access.supervised",
  edits: "access.edits",
  auto: "access.auto",
  full: "access.full",
  "read-only": "access.readOnly",
});

export const PROVIDER_NAMES: Readonly<Record<string, StringId>> = Object.freeze({
  openai: "provider.openai",
  anthropic: "provider.anthropic",
  gemini: "provider.gemini",
  xai: "provider.xai",
  meta: "provider.meta",
  agentrouter: "provider.agentrouter",
  justworker: "provider.justworker",
  hcnsec: "provider.hcnsec",
  vyceai: "provider.vyceai",
});

/** The Thinking levels, by the ids the server gives them: another harness's level can have no name of its own, and reads as its id comes. */
export const LEVEL_NAMES: Readonly<Record<string, StringId>> = Object.freeze({
  none: "composer.thinking.level.none",
  minimal: "composer.thinking.level.minimal",
  low: "composer.thinking.level.low",
  medium: "composer.thinking.level.medium",
  high: "composer.thinking.level.high",
  xhigh: "composer.thinking.level.xhigh",
  max: "composer.thinking.level.max",
});

/** The string of an id's name among names, or null for an id Trebell has no name for, or none. */
export const nameOf = (names: Readonly<Record<string, StringId>>, id: string | null | undefined): StringId | null => (id && Object.hasOwn(names, id) ? (names[id] ?? null) : null);
/** A Thinking level by its name, or as its id comes. */
export function levelWords(level: string): string {
  const name = nameOf(LEVEL_NAMES, level);
  return name === null ? level : t(name);
}
/** A provider's name in a sentence, or its id where Trebell has none for it. */
export function providerWords(id: string): string {
  const name = nameOf(PROVIDER_NAMES, id);
  return name === null ? id : t(name);
}
