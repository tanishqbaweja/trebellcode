import assert from "node:assert/strict";
import test from "node:test";
import { createTrebellStore, type TrebellState } from "../store/store";
import { withThread, withTurnRecord } from "../store/timeline";
import { accessChoice } from "./choices";
import { threadAccess, threadModel, threadModelLabel, threadProvider, threadSettingsRead } from "./thread-picks";

// A thread's own model and access level, which its composer shows while the person has picked none (COMPOSER-PICKS-01 b): those its
// newest turn ran with, else those its record keeps; and the model provider its record keeps.

test("COMPOSER-PICKS-01 b: a thread's own model and access level are those its newest turn ran with, else its record's, and its model provider its record's", () => {
  const store = createTrebellStore();
  const state = (): TrebellState => store.getState();
  const own = () => ({ model: threadModel(state(), "th-a"), label: threadModelLabel(state(), "th-a"), access: threadAccess(state(), "th-a"), provider: threadProvider(state(), "th-a") });
  assert.deepEqual(own(), { model: null, label: null, access: null, provider: null }, "a thread the window knows nothing of");
  store.setState(withThread(state(), { id: "th-a", runtime: "native", model: "gpt-5.6", status: { type: "idle" }, providerMeta: { modelProvider: "agentrouter", permissionProfile: "auto" } }));
  assert.deepEqual(own(), { model: "gpt-5.6", label: null, access: "auto", provider: "agentrouter" });
  store.setState(withTurnRecord(state(), "th-a", { id: "tu-1", status: "completed", model: "claude-opus-5", modelLabel: "Claude Opus 5", permissionProfile: "full", items: [] }, { ended: true }));
  store.setState(withTurnRecord(state(), "th-a", { id: "tu-2", status: "completed", model: null, permissionProfile: null, items: [] }, { ended: true }));
  assert.deepEqual(own(), { model: "claude-opus-5", label: "Claude Opus 5", access: "full", provider: "agentrouter" }, "the newest turn that names them");
  store.setState(withTurnRecord(state(), "th-a", { id: "tu-3", status: "completed", model: "gpt-5.6", permissionProfile: "no-such-level", items: [] }, { ended: true }));
  assert.deepEqual(own(), { model: "gpt-5.6", label: null, access: null, provider: "agentrouter" }, "a level the composer does not know is none, and a name given another model is not this one's");
  // A thread with no level the composer knows shows the default access level, Supervised by default.
  assert.equal(accessChoice(null, threadAccess(state(), "th-a"), null), "supervised");
  assert.equal(accessChoice(null, threadAccess(state(), "th-a"), "edits"), "edits");
});

test("COMPOSER-PICKS-01: a thread's own settings are read once the window holds its record or a turn of it, and not before", () => {
  const store = createTrebellStore();
  const state = (): TrebellState => store.getState();
  assert.equal(threadSettingsRead(state(), "th-a"), false, "a thread the window knows nothing of");
  store.setState(withThread(state(), { id: "th-a", runtime: "native", model: "gpt-5.6", status: { type: "idle" } }));
  assert.equal(threadSettingsRead(state(), "th-a"), true, "its record");
  assert.equal(threadSettingsRead(state(), "th-b"), false);
  store.setState(withTurnRecord(state(), "th-b", { id: "tu-1", status: "completed", model: "gpt-5", permissionProfile: "full", items: [] }, { ended: true }));
  assert.equal(threadSettingsRead(state(), "th-b"), true, "a turn of it, read before its record");
  assert.deepEqual([threadModel(state(), "th-b"), threadAccess(state(), "th-b")], ["gpt-5", "full"]);
});
