import assert from "node:assert/strict";
import test from "node:test";
import { nextKey, type StorageLike } from "../storage/next-storage";
import { NEW_DRAFT_KEY, threadDraftKey } from "./drafts";
import { NO_PICKS, PickStore } from "./picks";

// The person's picks in each composer (COMPOSER-PICKS-01): a model and an access level kept for each thread or draft, and the last model
// used with each harness, kept in the browser under the new UI's own key, trebell-next:composer (WIRE-COEXIST-01).

/** A storage that records what is written, as the browser's local storage holds it. */
function memoryStorage(initial: Record<string, string> = {}): StorageLike & { readonly values: Map<string, string> } {
  const values = new Map(Object.entries(initial));
  return { values, getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}
const KEY = nextKey("composer");

test("COMPOSER-PICKS-01: each thread keeps its own picks, a pick wakes only its own composer, and a draft with none reads the one empty object", () => {
  const picks = new PickStore(null);
  const a = threadDraftKey("th-a");
  const b = threadDraftKey("th-b");
  const woken: string[] = [];
  picks.subscribe(a, () => woken.push("a"));
  picks.subscribe(b, () => woken.push("b"));
  picks.pickAccess(a, "full");
  picks.pickModel(b, "native", "gpt-5");
  assert.deepEqual(picks.get(a), { model: null, access: "full" });
  assert.deepEqual(picks.get(b), { model: "gpt-5", access: null });
  assert.equal(picks.get(NEW_DRAFT_KEY), NO_PICKS);
  picks.pickAccess(a, "full");
  assert.deepEqual(woken, ["a", "b"], "a pick that changes nothing wakes nobody");
  // A level the composer does not know is no pick.
  picks.pickAccess(a, "everything" as never);
  assert.equal(picks.get(a).access, "full");
});

test("COMPOSER-PICKS-01 c: the last model picked or sent with is kept in trebell-next:composer, read back after a reload, beside what another window kept", () => {
  const storage = memoryStorage({ [KEY]: JSON.stringify({ lastModel: { codex: "gpt-5.5-codex" }, other: 1 }) });
  const picks = new PickStore(storage);
  assert.equal(picks.lastModel("native"), null);
  assert.equal(picks.lastModel("codex"), "gpt-5.5-codex");
  let woken = 0;
  picks.subscribeLast(() => (woken += 1));
  picks.pickModel(threadDraftKey("th-a"), "native", "claude-opus-5");
  assert.equal(picks.lastModel("native"), "claude-opus-5");
  assert.deepEqual(JSON.parse(storage.values.get(KEY) ?? "{}"), { lastModel: { codex: "gpt-5.5-codex", native: "claude-opus-5" }, other: 1 });
  picks.used("native", "claude-opus-5");
  assert.equal(woken, 1, "the same model again wakes nobody");
  // A store made after a reload reads it back; another window's newer pick is kept beside this window's own.
  const reloaded = new PickStore(storage);
  assert.equal(reloaded.lastModel("native"), "claude-opus-5");
  storage.values.set(KEY, JSON.stringify({ lastModel: { native: "claude-opus-5", muse: "muse-spark-1.3" } }));
  reloaded.used("native", "gpt-5");
  assert.deepEqual(JSON.parse(storage.values.get(KEY) ?? "{}"), { lastModel: { native: "gpt-5", muse: "muse-spark-1.3" } });
  // A value the browser holds that cannot be read is none.
  assert.equal(new PickStore(memoryStorage({ [KEY]: "{not json" })).lastModel("native"), null);
  assert.equal(new PickStore(memoryStorage({ [KEY]: JSON.stringify({ lastModel: { native: 5 } }) })).lastModel("native"), null);
});

test("COMPOSER-PICKS-01, COMPOSER-HARNESS-02: the working mode, the agent and where a new thread runs are picks as the model is; another harness takes back the picks made for the last one, and is where the next draft starts", () => {
  const storage = memoryStorage({ [KEY]: JSON.stringify({ lastModel: { claude: "opus" }, other: 1 }) });
  const picks = new PickStore(storage);
  assert.equal(picks.lastStart, null);
  picks.pickAccess(NEW_DRAFT_KEY, "full");
  picks.pickModel(NEW_DRAFT_KEY, "claude", "opus");
  picks.pickMode(NEW_DRAFT_KEY, "plan");
  picks.pickAgent(NEW_DRAFT_KEY, "reviewer");
  assert.deepEqual(picks.get(NEW_DRAFT_KEY), { model: "opus", access: "full", mode: "plan", agent: "reviewer" });
  const start = { harness: "opencode", profile: "work" } as const;
  picks.pickStart(NEW_DRAFT_KEY, start);
  assert.deepEqual(picks.get(NEW_DRAFT_KEY), { model: null, access: "full", startIn: start }, "the access level is the person's own, whatever runs");
  assert.deepEqual(JSON.parse(storage.values.get(KEY) ?? "{}"), { lastModel: { claude: "opus" }, other: 1, lastStart: start });
  assert.deepEqual(new PickStore(storage).lastStart, start);
  // Parking a draft keeps where it goes, and a thread made from it takes only what was picked after the message was sent.
  picks.move(NEW_DRAFT_KEY, "parked");
  assert.deepEqual(picks.get("parked").startIn, start);
  assert.equal(picks.get(NEW_DRAFT_KEY), NO_PICKS);
  picks.move("parked", NEW_DRAFT_KEY);
  const sentAt = picks.revision;
  picks.pickMode(NEW_DRAFT_KEY, "default");
  picks.move(NEW_DRAFT_KEY, threadDraftKey("th-a"), sentAt);
  assert.deepEqual(picks.get(threadDraftKey("th-a")), { model: null, access: null, mode: "default" });
  for (const bad of ["opencode", { harness: 5 }, null]) assert.equal(new PickStore(memoryStorage({ [KEY]: JSON.stringify({ lastStart: bad }) })).lastStart, null);
});

test("WIRE-COEXIST-01, PROVIDER-START-01: Trebell Native's last model is kept for each provider, an older one is that of the provider picked in Settings, and a new draft goes to the provider used last until Settings has another", () => {
  const storage = memoryStorage({ [KEY]: JSON.stringify({ lastModel: { native: "gpt-6-luna", claude: "opus" }, other: 1 }) });
  const picks = new PickStore(storage), on = (provider: string, picked = "openai") => ({ provider, picked });
  assert.deepEqual([picks.lastModel("native", on("openai")), picks.lastModel("native", on("anthropic"))], ["gpt-6-luna", null]);
  assert.deepEqual([picks.nativeStart("openai"), picks.nativeStart(null)], ["openai", null]);
  let woken = 0;
  picks.subscribeLast(() => (woken += 1));
  picks.pickModel(NEW_DRAFT_KEY, "native", "claude-opus-5-5", on("anthropic"));
  assert.deepEqual(picks.get(NEW_DRAFT_KEY), { model: "claude-opus-5-5", provider: "anthropic", access: null });
  assert.deepEqual([picks.lastModel("native", on("anthropic")), picks.lastModel("native", on("openai")), picks.nativeStart("openai"), picks.nativeStart("xai"), woken], ["claude-opus-5-5", "gpt-6-luna", "anthropic", "xai", 1]);
  assert.deepEqual(JSON.parse(storage.values.get(KEY) ?? "{}"), { lastModel: { native: "gpt-6-luna", claude: "opus", "native:anthropic": "claude-opus-5-5" }, lastNative: { provider: "anthropic", picked: "openai" }, other: 1 });
  // After a reload it is so still. The same model used again once Settings has another provider counts for that pick from then on.
  const reloaded = new PickStore(storage);
  assert.deepEqual([reloaded.nativeStart("openai"), reloaded.nativeStart("xai"), reloaded.lastModel("native", on("anthropic", "xai"))], ["anthropic", "xai", "claude-opus-5-5"]);
  reloaded.used("native", "claude-opus-5-5", on("anthropic", "xai"));
  assert.deepEqual([reloaded.nativeStart("xai"), reloaded.nativeStart("openai")], ["anthropic", "openai"]);
  // Another harness picked for the draft takes the provider with it, as it takes the model.
  picks.pickStart(NEW_DRAFT_KEY, { harness: "claude", profile: null });
  assert.equal(picks.get(NEW_DRAFT_KEY).provider, undefined);
  assert.equal(new PickStore(memoryStorage({ [KEY]: JSON.stringify({ lastNative: { provider: 5 } }) })).nativeStart("openai"), "openai");
});
