import assert from "node:assert/strict";
import test from "node:test";
import { t } from "../strings/strings";
import { findSettings, plainWords, searches } from "./search";
import { sectionOf, SECTIONS } from "./sections";
import { sameValue } from "./same-value";
import { isChanged, isOwn, nameNow, SETTINGS } from "./table";

// The search of Settings and the one table it reads (SETTINGS-SEARCH-01, SETTINGS-ROW-01).
const found = (query: string): string[] => findSettings(query, SETTINGS, SECTIONS).map(setting => setting.id);

test("SETTINGS-SEARCH-01 a, b, f: a setting is found by its name, by other words for it, by its sentence and by its section, from two letters on", () => {
  assert.equal(found("compact")[0], "general.compact");
  assert.equal(found("QUEUE")[0], "general.followUps");
  assert.equal(found("hello there").length, 0);
  assert.deepEqual([searches("c"), searches(" c "), searches("co"), found("c")], [false, false, true, []]);
  assert.equal(found("general").length, SETTINGS.filter(({ id }) => id.startsWith("general.")).length, "every setting of the section");
  // Every word somewhere is enough, and accents and marks do not matter.
  assert.equal(found("thread context")[0], "general.compact");
  assert.deepEqual([found("12-hours")[0], plainWords("  Größe, Café!  ")], ["general.clock", "große cafe"]);
});

test("SETTINGS-SEARCH-01 g: the name of any setting typed whole finds that setting first, with the others of that name where each harness has one", () => {
  for (const setting of SETTINGS) {
    const name = nameNow(setting, {}), named = SETTINGS.filter(each => nameNow(each, {}) === name).map(({ id }) => id);
    assert.deepEqual(found(name).slice(0, named.length), named, name);
  }
  assert.deepEqual([found("codex api key")[0], found("log out grok build")[0]], ["harnesses.codex.runsOn", "harnesses.grok"]);
});

test("SETTINGS-SEARCH-01 a, PROVIDER-CHOOSE-01: Trebell Native's provider is found by the name and the id of every provider, and its key by its variables and by the provider that is picked", () => {
  const providers = ["OpenAI", "Anthropic", "Google", "Gemini", "xAI", "Meta", "AgentRouter", "JustWorker.icu", "justworker", "HCNSec.cn", "hcnsec", "VyceAi", "GPT", "Claude", "Grok", "Muse", "inference"];
  for (const name of providers) assert.ok(found(name).includes("models.provider"), name);
  for (const variable of ["GOOGLE_API_KEY", "META_API_KEY", "JUST_WORKER_API_KEY", "HNSEC_API_KEY", "token", "secret"]) assert.equal(found(variable)[0], "models.key", variable);
  assert.equal(findSettings("anthropic api key", SETTINGS, SECTIONS, { modelProvider: "anthropic" })[0]?.id, "models.key");
});

test("SETTINGS-CHANGED-01: whose models a person uses is their own, so it never counts as changed", () => {
  const provider = SETTINGS.find(setting => setting.id === "models.provider");
  assert.ok(provider && !isOwn(provider)); assert.deepEqual([provider.read({ modelProvider: "xai" }), isChanged(provider, { modelProvider: "xai" })], ["xai", false]);
});

test("SETTINGS-ROW-01 c: every setting stands once and in a section there is, and what it came with is a value its control can show", () => {
  assert.equal(new Set(SETTINGS.map(setting => setting.id)).size, SETTINGS.length);
  for (const setting of SETTINGS) {
    const { id } = setting;
    assert.ok(SECTIONS.some(section => sectionOf(id) === section.id), id);
    // One that stands in another's row names one there is.
    assert.ok(setting.within === undefined || setting.within === "list" || SETTINGS.some(each => each.id === setting.within), id);
    if (isOwn(setting)) continue;
    const { control, came, read, change } = setting;
    assert.ok(sameValue(read({}), came), `${id} reads as it came with nothing saved`);
    if (control.kind === "choice") assert.ok(control.options.some(option => option.value === came), id);
    if (control.kind === "slider") assert.ok(Number(came) >= control.min && Number(came) <= control.max && (Number(came) - control.min) % control.step === 0, id);
    const patch = change(came);
    assert.ok(Object.keys(typeof patch === "function" ? patch({}) : patch).length > 0, id);
  }
});

test("SETTINGS-GENERAL-01 d: compacting is one choice kept as the classic's switch and its share, and a share from elsewhere shows as it is", () => {
  const compact = SETTINGS.find(setting => setting.id === "general.compact");
  assert.ok(compact && !isOwn(compact));
  assert.deepEqual([compact.change("off"), compact.change("90")], [{ autoCompactContext: false }, { autoCompactContext: true, autoCompactThresholdPercent: 90 }]);
  assert.deepEqual([compact.read({ autoCompactContext: false, autoCompactThresholdPercent: 90 }), compact.read({ autoCompactThresholdPercent: 75 })], ["off", "75"]);
  assert.ok(compact.control.kind === "choice" && compact.control.other);
  assert.equal(t(compact.control.other("75").name, compact.control.other("75").values), "At 75%");
});
