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
