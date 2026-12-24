import assert from "node:assert/strict";
import test from "node:test";
import { createTrebellStore, type TrebellState } from "../store/store";
import { withItems, withPhase, withSync, withThread, withTurnRecord } from "../store/timeline";
import { accessChoice } from "./choices";
import { threadAccess, threadAgent, threadMode, threadModel, threadModelLabel, threadProvider, threadReadState, threadSettingsRead } from "./thread-picks";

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
  // A thread with no level the composer knows shows Supervised, never the default access level, which is a new draft's alone.
  assert.equal(accessChoice({ picked: null, thread: { access: threadAccess(state(), "th-a") }, defaultAccess: null }), "supervised");
  assert.equal(accessChoice({ picked: null, thread: { access: threadAccess(state(), "th-a") }, defaultAccess: "full" }), "supervised");
});

test("COMPOSER-PICKS-01: a thread's own settings are read once the window holds its record or a turn of it that names its access level, and not before", () => {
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

test("COMPOSER-PICKS-01, COMPOSER-ACCESS-01: a turn the window knows only from a phase or an item of its work names no access level, so its thread is not read until its record or a turn that names its level comes", () => {
  const store = createTrebellStore();
  const state = (): TrebellState => store.getState();
  // A window that connected while the turn ran, or missed its start in a drop, gets only its phases and its items.
  store.setState(withPhase(state(), "th-a", "tu-1", { kind: "model-call", model: "gpt-5.6", provider: "openai", call: 1, startedAtMs: 1 } as never));
  store.setState(withPhase(state(), "th-a", "tu-1", { kind: "stopping", startedAtMs: 2 } as never));
  assert.equal(threadSettingsRead(state(), "th-a"), false, "a phase frame");
  store.setState(withItems(state(), "th-b", "tu-1", [{ type: "agentMessage", id: "m-1", text: "Hi" } as never], "insert"));
  assert.equal(threadSettingsRead(state(), "th-b"), false, "an item frame");
  assert.deepEqual([threadModel(state(), "th-a"), threadAccess(state(), "th-a")], [null, null]);
  // Its turn/started, or a page of its turns, names the level the turn runs at.
  store.setState(withTurnRecord(state(), "th-a", { id: "tu-1", status: "inProgress", model: "gpt-5.6", modelLabel: "GPT-5.6", permissionProfile: "supervised", items: [] }));
  assert.equal(threadSettingsRead(state(), "th-a"), true, "the turn's start");
  assert.deepEqual([threadModel(state(), "th-a"), threadAccess(state(), "th-a")], ["gpt-5.6", "supervised"]);
  // Its record, as its resume answers, whatever its turns name.
  store.setState(withThread(state(), { id: "th-b", runtime: "native", model: "gpt-5.6", status: { type: "active", activeFlags: [] }, providerMeta: { permissionProfile: "auto" } }));
  assert.equal(threadSettingsRead(state(), "th-b"), true, "its record");
  assert.equal(threadAccess(state(), "th-b"), "auto");
});

test("COMPOSER-SEND-01: a thread is opening until it is read, and failed once the read the window asked for left its copy out of date while the socket is ready", () => {
  const store = createTrebellStore();
  const state = (): TrebellState => store.getState();
  store.getState().patchConnection({ status: "ready" });
  store.setState(withPhase(state(), "th-a", "tu-1", { kind: "model-call", model: "gpt-5.6", provider: "openai", call: 1, startedAtMs: 1 } as never));
  // A thread whose frames came while the window had not opened it is not failed: nothing asked for it yet.
  store.setState({ cache: { opened: [], touched: ["th-a"] } });
  store.setState(withSync(state(), "th-a", "outOfDate"));
  assert.equal(threadReadState(state(), "th-a"), "opening", "not opened");
  // Opened, its read on its way.
  store.setState({ cache: { opened: ["th-a"], touched: [] } });
  store.setState(withSync(state(), "th-a", "reading"));
  assert.equal(threadReadState(state(), "th-a"), "opening");
  // Its read failed.
  store.setState(withSync(state(), "th-a", "outOfDate"));
  assert.equal(threadReadState(state(), "th-a"), "failed");
  // A drop leaves every copy out of date, and the reconnect reads the shown thread again: until then it waits for the connection.
  store.getState().patchConnection({ status: "dropped" });
  assert.equal(threadReadState(state(), "th-a"), "opening");
  store.getState().patchConnection({ status: "ready" });
  assert.equal(threadReadState(state(), "th-a"), "failed");
  // Read, whatever its copy.
  store.setState(withThread(state(), { id: "th-a", runtime: "native", model: "gpt-5.6", status: { type: "idle" }, providerMeta: { permissionProfile: "supervised" } }));
  assert.equal(threadReadState(state(), "th-a"), "read");
  assert.equal(threadReadState(state(), "th-new"), "opening", "a thread the window knows nothing of");
});

test("COMPOSER-PICKS-01, LEDGER-COMP-126: a harness thread's own working mode and agent are its record's, and one that names none has none", () => {
  const store = createTrebellStore();
  const state = (): TrebellState => store.getState();
  const own = () => [threadMode(state(), "th-a"), threadAgent(state(), "th-a")];
  assert.deepEqual(own(), [null, null]);
  const record = { id: "th-a", runtime: "claude", status: { type: "idle" as const } };
  store.setState(withThread(state(), { ...record, agent: "reviewer", settings: { collaborationMode: { mode: "plan", settings: { model: "opus" } } } }));
  assert.deepEqual(own(), ["plan", "reviewer"]);
  store.setState(withThread(state(), { ...record, agent: null, settings: { collaborationMode: { mode: "ultra" } } }));
  assert.deepEqual(own(), [null, null]);
});
