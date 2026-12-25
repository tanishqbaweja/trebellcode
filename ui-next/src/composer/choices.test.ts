import assert from "node:assert/strict";
import test from "node:test";
import { nativeModelsOf, type NativeModel, type NativeModels } from "./catalog";
import { accessChoice, modelChoice, savedKey, speedChoice, thinkingChoice, type SavedLevels } from "./choices";

// What the composer's pickers show, and so what a send goes with (COMPOSER-PICKS-01, COMPOSER-MODEL-01, COMPOSER-EFFORT-01,
// COMPOSER-ACCESS-01).

const OPENAI = nativeModelsOf(
  {
    provider: "openai",
    agentRuntime: "native",
    models: ["gpt-4.1", "gpt-5", "gpt-5.6", "gpt-6-luna"],
    defaultModel: "gpt-6-luna",
    metadata: { provider: "openai", models: [{ id: "gpt-6-luna", name: "GPT-6 Luna" }, { id: "gpt-5.6", name: "GPT-5.6" }, { id: "gpt-5", name: "GPT-5" }, { id: "gpt-4.1" }] },
  },
  true,
);
const META = nativeModelsOf({ provider: "meta", agentRuntime: "native", models: ["muse-spark-1.3", "muse-spark-1.3-contributor", "muse-wonder-1.0"], defaultModel: null, metadata: { provider: "meta", models: [] } }, true);
const ANTHROPIC = nativeModelsOf({ provider: "anthropic", agentRuntime: "native", models: ["claude-opus-5-5", "claude-sonnet-5-5"], defaultModel: null, metadata: { provider: "anthropic", models: [] } }, true);
const ONE = nativeModelsOf({ provider: "vyceai", agentRuntime: "native", models: ["claude-sonnet-4-6"], defaultModel: null }, true);
const LOADING: NativeModels = { state: { state: "loading", reason: null }, provider: null, models: [], defaultModel: null };
const NOTHING: SavedLevels = { efforts: {}, tiers: {} };
const model = (catalog: NativeModels, id: string): NativeModel => {
  const found = catalog.models.find(item => item.id === id);
  assert.ok(found, `${id} is listed`);
  return found;
};
const pick = (patch: Partial<Parameters<typeof modelChoice>[0]>) => modelChoice({ catalog: OPENAI, picked: null, thread: null, last: null, fallback: null, ...patch });

// Only Codex names its own speeds and keeps Standard as a pick.
const ONE_FASTER = { tiers: ["fast"], names: {}, standard: null };

test("COMPOSER-EFFORT-01, LEDGER-COMP-67, LEDGER-COMP-134: Codex's speeds go by Codex's names; the one of the person's own Codex settings shows and is not sent, and Standard picked is", () => {
  const entry: NativeModel = { id: "gpt-6-astra", label: "GPT-6 Astra", row: { id: "gpt-6-astra", serviceTiers: [{ id: "priority", name: "Fast" }], defaultServiceTier: "default" } };
  const own = { ...entry, row: { ...entry.row, defaultServiceTier: "priority" } }, saved = (tier: string): SavedLevels => ({ efforts: {}, tiers: { "codex:openai:gpt-6-astra": tier } });
  const shape = { tiers: ["priority"], names: { priority: "Fast" }, standard: "default" };
  assert.deepEqual(speedChoice(NOTHING, "openai", entry, "codex"), { ...shape, tier: "", sends: null });
  assert.deepEqual(speedChoice(saved("priority"), "openai", entry, "codex"), { ...shape, tier: "priority", sends: "priority" });
  assert.deepEqual(speedChoice(NOTHING, "openai", own, "codex"), { ...shape, tier: "priority", sends: null });
  assert.deepEqual(speedChoice(saved("default"), "openai", own, "codex"), { ...shape, tier: "", sends: "default" });
});

test("PROVIDER-OWN-01 a: a model the person added for Codex stands at the level and speed they gave it until another is picked, and has Codex's usual levels, as Codex names none for it", () => {
  const row = (more: Record<string, unknown>) => ({ id: "luna", label: "Luna", row: { id: "luna", ...more } }), at = (level: string): SavedLevels => ({ efforts: { "codex:openai:luna": level }, tiers: {} });
  const own = row({ custom: true, effort: "low", serviceTier: null }), five = ["minimal", "low", "medium", "high", "xhigh"];
  assert.deepEqual(thinkingChoice(NOTHING, "openai", own, "codex"), { levels: five, offersDefault: false, measured: "low", level: "low" });
  assert.equal(thinkingChoice(at("high"), "openai", own, "codex")?.level, "high");
  assert.deepEqual(thinkingChoice(NOTHING, "openai", row({ custom: true, effort: null }), "codex"), { levels: five, offersDefault: true, measured: null, level: "" });
  // One Codex lists keeps its own levels and speeds.
  const listed = row({ supportedReasoningEfforts: ["low", "high"], serviceTiers: [{ id: "priority", name: "Fast" }], effort: "high", serviceTier: "fast" });
  assert.deepEqual(thinkingChoice(NOTHING, "openai", listed, "codex"), { levels: ["low", "high"], offersDefault: false, measured: "high", level: "high" });
  assert.deepEqual([speedChoice(NOTHING, "openai", listed, "codex")?.tier, speedChoice({ efforts: {}, tiers: { "codex:openai:luna": "default" } }, "openai", listed, "codex")?.tier], ["priority", ""]);
  assert.equal(thinkingChoice(NOTHING, "openai", row({ supportedReasoningEfforts: ["low", "high"], effort: "max" }), "codex")?.level, "", "a level its model does not take is none");
});

test("COMPOSER-EFFORT-01: identical model ids in Cursor and Native have distinct levels and only advertised relay options", () => {
  const key = "cursor:openai:gpt-6-luna", other = "native:openai:gpt-6-luna";
  const saved = { efforts: { [key]: "high", [other]: "max" }, tiers: { [other]: "fast" } };
  const entry = model(OPENAI, "gpt-6-luna");
  assert.equal(thinkingChoice(saved, "openai", entry, "cursor"), null);
  assert.equal(speedChoice(saved, "openai", entry, "cursor"), null);
  const offered = { ...entry, row: { reasoningEfforts: ["low", "high"], serviceTiers: ["fast"] } };
  assert.deepEqual(thinkingChoice(saved, "openai", offered, "cursor"), { levels: ["low", "high"], level: "high", measured: null, offersDefault: true });
  assert.deepEqual(speedChoice(saved, "openai", offered, "cursor"), { ...ONE_FASTER, tier: "", sends: null });
  assert.equal(thinkingChoice(saved, "openai", entry)?.level, "max");
});

test("COMPOSER-PICKS-01: the person's pick wins over the thread's own model and every default, and a thread shows its own model while nothing is picked", () => {
  assert.deepEqual(pick({ picked: "gpt-5", thread: { id: "gpt-5.6", label: "GPT-5.6" }, last: "gpt-6-luna", fallback: "gpt-6-luna" }), { id: "gpt-5", label: "GPT-5", source: "picked" });
  assert.deepEqual(pick({ thread: { id: "gpt-5.6", label: null }, last: "gpt-5", fallback: "gpt-5" }), { id: "gpt-5.6", label: "GPT-5.6", source: "thread" }, "the list's name for the thread's model");
  // A pick the list does not offer (made before the provider changed) is no pick.
  assert.deepEqual(pick({ picked: "claude-opus-5", thread: { id: "gpt-5", label: null } }), { id: "gpt-5", label: "GPT-5", source: "thread" });
});

test("COMPOSER-PICKS-01 c: a new draft lands on the last model used with Trebell Native, else the default model, else the list's own, each only where the list offers it", () => {
  assert.equal(pick({ last: "gpt-5", fallback: "gpt-5.6" }).id, "gpt-5");
  assert.equal(pick({ last: "claude-opus-5", fallback: "gpt-5.6" }).id, "gpt-5.6", "a last model the list does not offer is passed over");
  assert.equal(pick({ last: "claude-opus-5", fallback: "o9" }).id, "gpt-6-luna", "then the list's default");
  assert.equal(pick({}).source, "landed");
  // A provider that names no default lands on no model, so the composer asks, unless a saved choice is listed or it lists one model.
  assert.deepEqual(modelChoice({ catalog: META, picked: null, thread: null, last: null, fallback: null }), { id: null, label: null, source: "none" });
  assert.equal(modelChoice({ catalog: META, picked: null, thread: null, last: "muse-wonder-1.0", fallback: null }).id, "muse-wonder-1.0");
  assert.deepEqual(modelChoice({ catalog: ONE, picked: null, thread: null, last: null, fallback: null }), { id: "claude-sonnet-4-6", label: "claude-sonnet-4-6", source: "landed" });
});

test("COMPOSER-PICKS-01: a thread the window has not read yet lands on no model, as its own is not known, and a pick made while it opens stays", () => {
  assert.deepEqual(pick({ opening: true, last: "gpt-5", fallback: "gpt-5.6" }), { id: null, label: null, source: "opening" });
  assert.deepEqual(pick({ opening: true, picked: "gpt-5" }), { id: "gpt-5", label: "GPT-5", source: "picked" });
  // Read, it shows its own model; a thread whose record names none lands as a new draft does.
  assert.deepEqual(pick({ thread: { id: "gpt-5.6", label: null }, last: "gpt-5" }), { id: "gpt-5.6", label: "GPT-5.6", source: "thread" });
  assert.deepEqual(pick({ last: "gpt-5" }), { id: "gpt-5", label: "GPT-5", source: "landed" });
});

test("COMPOSER-MODEL-01: a thread whose model the list no longer offers has no model and names the one gone; until the list is read the picker names the pick or the thread's own", () => {
  assert.deepEqual(pick({ thread: { id: "gpt-4o", label: "GPT-4o" }, last: "gpt-5", fallback: "gpt-5" }), { id: null, label: "GPT-4o", source: "gone" });
  assert.deepEqual(pick({ thread: { id: "gpt-4o", label: null } }), { id: null, label: "gpt-4o", source: "gone" });
  assert.deepEqual(modelChoice({ catalog: LOADING, picked: null, thread: { id: "gpt-5.6", label: "GPT-5.6" }, last: "gpt-5", fallback: null }), { id: "gpt-5.6", label: "GPT-5.6", source: "thread" });
  assert.deepEqual(modelChoice({ catalog: LOADING, picked: null, thread: null, last: "gpt-5", fallback: null }), { id: null, label: null, source: "none" });
  assert.deepEqual(modelChoice({ catalog: LOADING, picked: "gpt-5", thread: null, last: null, fallback: null }), { id: "gpt-5", label: "gpt-5", source: "picked" });
});

test("COMPOSER-EFFORT-01 a: GPT-6 Luna with nothing saved reads Max, the level it was measured at, offers None to Max and no Default; Fast picked leaves Thinking at Max", () => {
  const luna = model(OPENAI, "gpt-6-luna");
  assert.deepEqual(thinkingChoice(NOTHING, "openai", luna), { levels: ["none", "low", "medium", "high", "xhigh", "max"], offersDefault: false, measured: "max", level: "max" });
  const fast: SavedLevels = { efforts: {}, tiers: { [savedKey("openai", "gpt-6-luna")]: "fast" } };
  assert.equal(thinkingChoice(fast, "openai", luna)?.level, "max");
  assert.deepEqual(speedChoice(fast, "openai", luna), { ...ONE_FASTER, tier: "fast", sends: "fast" });
  assert.deepEqual(speedChoice(NOTHING, "openai", luna), { ...ONE_FASTER, tier: "", sends: null }, "Standard with nothing saved");
});

test("COMPOSER-EFFORT-01 d: GPT-5.6 with nothing saved reads Default, which sends no level, and offers Default then Low to Extra high; a saved level reads as itself, and Speed is not offered", () => {
  const gpt56 = model(OPENAI, "gpt-5.6");
  assert.deepEqual(thinkingChoice(NOTHING, "openai", gpt56), { levels: ["low", "medium", "high", "xhigh"], offersDefault: true, measured: null, level: "" });
  assert.equal(thinkingChoice({ efforts: { "native:openai:gpt-5.6": "high" }, tiers: {} }, "openai", gpt56)?.level, "high");
  assert.equal(speedChoice(NOTHING, "openai", gpt56), null);
  assert.equal(savedKey("openai", "gpt-5.6"), "native:openai:gpt-5.6", "the classic's key for the model's saved picks");
});

test("COMPOSER-EFFORT-01 c and LEDGER-COMP-32: a model that takes no level shows no Thinking, and a saved level the model no longer offers reads as its default", () => {
  assert.equal(thinkingChoice(NOTHING, "openai", model(OPENAI, "gpt-4.1")), null);
  assert.equal(thinkingChoice(NOTHING, "openai", null), null, "no model chosen");
  assert.equal(speedChoice(NOTHING, "openai", null), null);
  // Saved while the picker still offered Extra high for gpt-5, which the Responses API refuses for it: it reads, and runs, as Default.
  assert.deepEqual(thinkingChoice({ efforts: { "native:openai:gpt-5": "xhigh" }, tiers: {} }, "openai", model(OPENAI, "gpt-5")), { levels: ["low", "medium", "high"], offersDefault: true, measured: null, level: "" });
  // Meta's Muse Spark 1.3 takes Minimal to Max, and so does its Contributor.
  for (const id of ["muse-spark-1.3", "muse-spark-1.3-contributor"]) {
    assert.deepEqual(thinkingChoice(NOTHING, "meta", model(META, id))?.levels, ["minimal", "low", "medium", "high", "xhigh", "max"], id);
    assert.equal(thinkingChoice({ efforts: { [`native:meta:${id}`]: "max" }, tiers: {} }, "meta", model(META, id))?.level, "max", id);
  }
});

test("COMPOSER-EFFORT-01 a, LEDGER-COMP-33: Speed offers Fast on each provider's own fast models, OpenAI's and Anthropic's, saved under that provider's key, and no Speed on their others", () => {
  for (const [provider, catalog, fast, other] of [["openai", OPENAI, "gpt-6-luna", "gpt-5"], ["anthropic", ANTHROPIC, "claude-opus-5-5", "claude-sonnet-5-5"]] as const) {
    assert.deepEqual(speedChoice(NOTHING, provider, model(catalog, fast)), { ...ONE_FASTER, tier: "", sends: null }, `${fast} starts at Standard`);
    assert.deepEqual(speedChoice({ efforts: {}, tiers: { [`native:${provider}:${fast}`]: "fast" } }, provider, model(catalog, fast)), { ...ONE_FASTER, tier: "fast", sends: "fast" });
    assert.equal(speedChoice({ efforts: {}, tiers: { [`native:${provider}:${other}`]: "fast" } }, provider, model(catalog, other)), null, `${other} has no faster speed`);
  }
});

test("COMPOSER-ACCESS-01: the access level is the person's pick, else the thread's own, else for a new draft the default access level, else Supervised", () => {
  assert.equal(accessChoice({ picked: "full", thread: { access: "supervised" }, defaultAccess: "auto" }), "full");
  assert.equal(accessChoice({ picked: null, thread: { access: "auto" }, defaultAccess: "supervised" }), "auto");
  assert.equal(accessChoice({ picked: null, thread: null, defaultAccess: "edits" }), "edits");
  assert.equal(accessChoice({ picked: null, thread: null, defaultAccess: null }), "supervised");
});

test("COMPOSER-ACCESS-01: a thread never lands on the default access level, which a send would make its own: one that names no level the composer knows reads Supervised", () => {
  assert.equal(accessChoice({ picked: null, thread: { access: null }, defaultAccess: "full" }), "supervised");
  assert.equal(accessChoice({ picked: null, thread: { access: null }, defaultAccess: "read-only" }), "supervised");
  assert.equal(accessChoice({ picked: "edits", thread: { access: null }, defaultAccess: "full" }), "edits", "the person's pick still wins");
});

test("COMPOSER-EFFORT-01 e: a level over the model's limit is off with the reason, one saved before shows and goes as the limit, and a limit on another model changes nothing", () => {
  const opus = { id: "opus", label: "Opus", row: { id: "opus", reasoningEfforts: ["high", "xhigh", "max"] } } as unknown as Parameters<typeof thinkingChoice>[2];
  const saved = (level: string) => ({ efforts: { "claude::opus": level }, tiers: {} }), limits = { opus: { max: "high", why: "Your organization's Claude Code settings stop at High." } };
  assert.deepEqual(thinkingChoice(saved("max"), null, opus, "claude", limits), { levels: ["high", "xhigh", "max"], offersDefault: true, measured: null, level: "high", over: ["xhigh", "max"], why: limits.opus.why });
  assert.equal(thinkingChoice(saved(""), null, opus, "claude", limits)?.level, "");
  assert.deepEqual(thinkingChoice(saved("max"), null, opus, "claude", { sonnet: limits.opus }), { levels: ["high", "xhigh", "max"], offersDefault: true, measured: null, level: "max" });
});
