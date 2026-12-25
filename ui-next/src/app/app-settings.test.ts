import assert from "node:assert/strict";
import test from "node:test";
import { createSettingsSource, type Fetch } from "./app-settings";

// The settings the app's composers read and write (WIRE-COEXIST-02, COMPOSER-EFFORT-01, COMPOSER-PICKS-01): GET /api/settings read once,
// and each Thinking or Speed pick saved with POST /api/settings in the classic's shape, the whole of the one key it changes, one save at a
// time and only once the settings are read; a pick shows at once and no answer after it takes it back.

interface Call {
  readonly url: string;
  readonly method: string;
  readonly body: unknown;
  readonly changed: unknown;
  answer(status: number, value: unknown): void;
  interrupt(): void;
}

/** A stand-in for the server: each request waits until the test answers it. */
function server(): { readonly fetch: Fetch; readonly calls: Call[] } {
  const calls: Call[] = [];
  const fetch: Fetch = (url, init) =>
    new Promise((resolve, reject) => {
      calls.push({
        interrupt: () => reject(new TypeError("Reply interrupted")),
        url,
        method: init?.method ?? "GET",
        body: init?.body === undefined ? undefined : (JSON.parse(init.body) as unknown),
        changed: JSON.parse(decodeURIComponent(init?.headers?.["x-trebell-model-picks"] ?? "null")) as unknown,
        answer: (status, value) => resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(value) }),
      });
    });
  return { fetch, calls };
}
const settled = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 0));

const SAVED = { modelReasoningEfforts: { "native:openai:gpt-5.6": "low", "native:anthropic:claude-opus-5": "max" }, modelServiceTiers: { "native:openai:gpt-6-luna": "fast" }, defaultPermissionMode: "auto", defaultModel: "gpt-5.6", appearance: "dark" };

test("WIRE-COEXIST-02: Cursor edits name the harness and individual model option, not a stale sibling or Native pick", async () => {
  const { fetch, calls } = server();
  const source = createSettingsSource(fetch);
  const key = "cursor:openai:gpt-5.6";
  const read = source.read();
  calls[0]?.answer(200, { ...SAVED, modelOptionValues: { [key]: { context: "300k", thinking: "true" } } });
  await read;
  source.saveThinking("openai", "gpt-5.6", "high", "cursor");
  source.saveSpeed("openai", "gpt-5.6", "fast", "cursor");
  assert.equal(source.get().efforts[key], "high");
  assert.equal(source.get().efforts["native:openai:gpt-5.6"], "low");
  assert.equal(source.get().tiers[key], "fast");
  await settled();
  assert.deepEqual(calls[1]?.changed, [key]);
  calls[1]?.answer(200, calls[1]?.body);await settled();
  assert.deepEqual(calls[2]?.changed, [key]);
  calls[2]?.answer(200, calls[2]?.body);await settled();
  assert.deepEqual(source.get().options?.[key], { context: "300k", thinking: "true" });
  source.saveOption(key, "context", "1m");await settled();
  assert.deepEqual(calls[3]?.changed, [{ model: key, option: "context" }]);
  assert.equal(source.get().options?.[key]?.context, "1m");
  // This reply never arrived. A later edit must not carry the earlier one back over a second window's change.
  calls[3]?.interrupt();await settled();
  source.saveOption(key, "thinking", null);await settled();
  assert.deepEqual(calls[4]?.changed, [{ model: key, option: "thinking" }]);
  assert.deepEqual(calls[4]?.body, { modelOptionValues: {} });
  calls[4]?.answer(200, { modelOptionValues: { [key]: { context: "300k" } } });await settled();
  assert.deepEqual(source.get().options?.[key], { context: "1m" });
  assert.equal(calls.length, 5);
});

test("COMPOSER-FOLLOW-01: the app reads Steer from the saved settings", async () => {
  const { fetch, calls } = server();
  const source = createSettingsSource(fetch);
  const read = source.read();
  calls[0]?.answer(200, { ...SAVED, followUpMode: "steer" });
  await read;
  assert.equal(source.get().followUpMode, "steer");
});

test("WIRE-COEXIST-02: the settings are read once, with the Thinking levels and Speeds saved for each model and the default model and access level", async () => {
  const { fetch, calls } = server();
  const source = createSettingsSource(fetch);
  assert.equal(source.get().state, "loading");
  const read = source.read();
  void source.read();
  assert.equal(calls.length, 1, "one read at a time");
  calls[0]?.answer(200, SAVED);
  await read;
  assert.deepEqual(source.get(), { state: "ready", efforts: SAVED.modelReasoningEfforts, tiers: SAVED.modelServiceTiers, newThread: null, defaultAccess: "auto" }, "the classic's Default model is the classic's alone");
  await source.read();
  assert.equal(calls.length, 1, "settings read are not read again");
});

test("COMPOSER-PICKS-01, WIRE-COEXIST-02 d: a Thinking level picked before the settings answer shows at once and stays, and is saved after the read as the whole map in the classic's shape", async () => {
  const { fetch, calls } = server();
  const source = createSettingsSource(fetch);
  let woken = 0;
  source.subscribe(() => (woken += 1));
  const read = source.read();
  source.saveThinking("openai", "gpt-5.6", "high");
  assert.equal(source.get().efforts["native:openai:gpt-5.6"], "high", "the pick shows at once");
  assert.equal(calls.length, 1, "the save waits for the read");
  calls[0]?.answer(200, SAVED);
  await read;
  await settled();
  assert.equal(source.get().efforts["native:openai:gpt-5.6"], "high", "the read answered after the pick does not take it back");
  assert.deepEqual(calls[1] && { url: calls[1].url, method: calls[1].method, body: calls[1].body }, {
    url: "/api/settings",
    method: "POST",
    body: { modelReasoningEfforts: { "native:openai:gpt-5.6": "high", "native:anthropic:claude-opus-5": "max" } },
  });
  calls[1]?.answer(200, { ...SAVED, modelReasoningEfforts: { "native:openai:gpt-5.6": "high", "native:anthropic:claude-opus-5": "max" } });
  await settled();
  assert.equal(source.get().efforts["native:openai:gpt-5.6"], "high");
  assert.ok(woken >= 2);
});

test("COMPOSER-EFFORT-01 d: Default clears the model's saved level, Standard its Speed, each save naming only its own key; saves go one at a time, the later with the picks before it", async () => {
  const { fetch, calls } = server();
  const source = createSettingsSource(fetch);
  const read = source.read();
  calls[0]?.answer(200, SAVED);
  await read;
  source.saveThinking("openai", "gpt-5.6", null);
  source.saveSpeed("openai", "gpt-6-luna", null);
  source.saveThinking("anthropic", "claude-opus-5", "high");
  await settled();
  assert.equal(calls.length, 2, "one save at a time");
  assert.deepEqual(calls[1]?.body, { modelReasoningEfforts: { "native:anthropic:claude-opus-5": "high" } }, "the first save already holds every Thinking pick made by then");
  assert.deepEqual(source.get().efforts, { "native:anthropic:claude-opus-5": "high" });
  assert.deepEqual(source.get().tiers, {});
  calls[1]?.answer(200, { ...SAVED, modelReasoningEfforts: { "native:anthropic:claude-opus-5": "high" } });
  await settled();
  assert.deepEqual(calls[2]?.body, { modelServiceTiers: {} }, "Standard keeps no entry");
  calls[2]?.answer(200, { ...SAVED, modelReasoningEfforts: { "native:anthropic:claude-opus-5": "high" }, modelServiceTiers: {} });
  await settled();
  await settled();
  assert.equal(calls.length, 3, "the third pick was saved with the first, so nothing is left to save");
  assert.deepEqual(source.get().tiers, {});
});

test("COMPOSER-PICKS-01: a late save acknowledges only its own picks, never a queued reset or a change of access", async () => {
  const { fetch, calls } = server();
  const source = createSettingsSource(fetch);
  const read = source.read();
  calls[0]?.answer(200, SAVED);
  await read;
  source.saveThinking("openai", "gpt-5.6", "high");
  await settled();
  source.saveSpeed("openai", "gpt-6-luna", null);
  source.saveThinking("openai", "gpt-5.6", null);
  const late = { ...SAVED, defaultPermissionMode: "full", modelReasoningEfforts: { ...SAVED.modelReasoningEfforts, "native:openai:gpt-5.6": "high" }, modelServiceTiers: {} };
  calls[1]?.answer(200, late);
  await settled();
  assert.equal(source.get().defaultAccess, "auto");
  assert.deepEqual(source.get().efforts, { "native:anthropic:claude-opus-5": "max" });
  assert.deepEqual(source.get().tiers, {});
  assert.deepEqual(calls[1]?.changed, ["native:openai:gpt-5.6"]);
  assert.deepEqual(calls[2]?.changed, ["native:openai:gpt-6-luna"]);
  assert.deepEqual(calls[2]?.body, { modelServiceTiers: {} });
  calls[2]?.answer(200, late);
  await settled();
  assert.deepEqual(calls[3]?.changed, ["native:openai:gpt-5.6"]);
  assert.deepEqual(calls[3]?.body, { modelReasoningEfforts: { "native:anthropic:claude-opus-5": "max" } });
  calls[3]?.answer(200, { ...late, modelReasoningEfforts: { "native:anthropic:claude-opus-5": "max" } });
  await settled();
  assert.deepEqual(source.get().tiers, {});
  assert.equal(source.get().defaultAccess, "auto");
});

test("COMPOSER-PICKS-01: an interrupted reply keeps the pick on this page without replaying it over another window's reset", async () => {
  const { fetch, calls } = server();
  const source = createSettingsSource(fetch);
  const first = "native:openai:gpt-5.6", second = "native:openai:gpt-6-luna";
  const read = source.read();
  calls[0]?.answer(200, SAVED);
  await read;
  source.saveThinking("openai", "gpt-5.6", "high");
  await settled();
  assert.deepEqual(calls[1]?.changed, [first]);
  // The server saved High and then another window reset it. Only the reply to this page was lost.
  source.saveThinking("openai", "gpt-6-luna", "medium");
  calls[1]?.interrupt();
  await settled();
  assert.deepEqual(calls[2]?.changed, [second]);
  calls[2]?.answer(200, { modelReasoningEfforts: { [second]: "medium" }, defaultPermissionMode: "full" });
  await settled();
  assert.deepEqual(source.get().efforts, { [first]: "high", [second]: "medium" });
  assert.equal(source.get().defaultAccess, "auto");
  source.saveThinking("openai", "gpt-5.6", "high");
  await settled();
  assert.deepEqual(calls[3]?.changed, [first], "an explicit new selection may save the same value again");
  calls[3]?.answer(200, { modelReasoningEfforts: { [first]: "high", [second]: "medium" } });
  await settled();
  assert.equal(calls.length, 4);
});

test("COMPOSER-EFFORT-01: a reset while the settings load still reaches the server if the old read also shows Standard", async () => {
  const { fetch, calls } = server();
  const source = createSettingsSource(fetch);
  const read = source.read();
  source.saveSpeed("openai", "gpt-6-luna", null);
  calls[0]?.answer(200, { ...SAVED, modelServiceTiers: {} });
  await read;
  await settled();
  assert.deepEqual(calls[1]?.body, { modelServiceTiers: {} });
  assert.deepEqual(calls[1]?.changed, ["native:openai:gpt-6-luna"]);
});

test("COMPOSER-EFFORT-01: selecting Fast again during a delayed response is a new pick, not an acknowledgement", async () => {
  const { fetch, calls } = server();
  const source = createSettingsSource(fetch);
  const read = source.read();
  calls[0]?.answer(200, { ...SAVED, modelServiceTiers: {} });
  await read;
  source.saveSpeed("openai", "gpt-6-luna", "fast");
  await settled();
  source.saveSpeed("openai", "gpt-6-luna", null);
  source.saveSpeed("openai", "gpt-6-luna", "fast");
  calls[1]?.answer(200, SAVED);
  await settled();
  assert.deepEqual(calls[2]?.body, { modelServiceTiers: SAVED.modelServiceTiers });
  calls[2]?.answer(200, SAVED);
  await settled();
  assert.equal(calls.length, 3);
  assert.deepEqual(source.get().tiers, SAVED.modelServiceTiers);
});

test("COMPOSER-PICKS-01: with the settings unreadable a pick still shows and goes with the page's sends, and nothing is written over settings the page never read", async () => {
  const { fetch, calls } = server();
  const source = createSettingsSource(fetch);
  const read = source.read();
  calls[0]?.answer(503, { error: "busy" });
  await read;
  assert.equal(source.get().state, "failed");
  source.saveSpeed("openai", "gpt-6-luna", "fast");
  assert.equal(source.get().tiers["native:openai:gpt-6-luna"], "fast");
  await settled();
  // The save reads the settings again first; while they still cannot be read it writes nothing.
  assert.deepEqual(calls.map(call => call.method), ["GET", "GET"]);
  calls[1]?.answer(503, { error: "busy" });
  await settled();
  await settled();
  assert.deepEqual(calls.map(call => call.method), ["GET", "GET"]);
  assert.equal(source.get().tiers["native:openai:gpt-6-luna"], "fast");
});

test("PROVIDER-CHOOSE-01 f: the levels another harness's models were given go along when another provider is picked for Trebell Native, and a pick saved after that keeps them", async () => {
  const { fetch, calls } = server(), source = createSettingsSource(fetch), read = source.read();
  calls[0]?.answer(200, { modelProvider: "openai", modelReasoningEfforts: { "claude:openai:opus": "high", "native:openai:gpt-6-luna": "low" }, modelServiceTiers: { "cursor:openai:composer-2": "fast" } });
  await read;
  let woken = 0; source.subscribe(() => { woken += 1; });
  source.moved({ modelProvider: "anthropic", modelReasoningEfforts: { "claude:anthropic:opus": "high", "native:openai:gpt-6-luna": "low" } });
  assert.deepEqual([source.get().efforts, source.get().tiers, woken], [{ "claude:anthropic:opus": "high", "native:openai:gpt-6-luna": "low" }, { "cursor:openai:composer-2": "fast" }, 1]);
  source.saveThinking("anthropic", "claude-opus-5-5", "max"); await settled();
  assert.deepEqual(calls[1]?.body, { modelReasoningEfforts: { "claude:anthropic:opus": "high", "native:openai:gpt-6-luna": "low", "native:anthropic:claude-opus-5-5": "max" } });
});
