import assert from "node:assert/strict";
import test from "node:test";
import type { TrebellState } from "../store/store";
import { createTrebellStore } from "../store/store";
import { withThread, withTurnRecord } from "../store/timeline";
import { nativeModelsOf, sendModel, threadSettings, threadSubmit } from "./thread-send";

// What a thread's send goes with until the composer's pickers come (WIRE-SUBMIT-01, COMPOSER-PICKS-01, COMPOSER-SEND-01): Trebell
// Native's models from GET /api/models, the thread's own model, provider and access level, and the submit they make.

const CATALOG = {
  provider: "agentrouter",
  agentRuntime: "native",
  ready: true,
  models: ["gpt-5.6", "claude-opus-5"],
  defaultModel: "claude-opus-5",
  metadata: { provider: "agentrouter", models: [{ id: "gpt-5.6", name: "GPT-5.6" }, { id: "claude-opus-5" }] },
  error: null,
};

test("COMPOSER-SEND-01: Trebell Native's list is ready with its models' names; another harness's list or an empty one gives none to use, and a failed read gives the server's reason", () => {
  const ready = nativeModelsOf(CATALOG, true);
  assert.deepEqual(ready.state, { state: "ready", reason: null });
  assert.deepEqual(ready.models, [{ id: "gpt-5.6", label: "GPT-5.6" }, { id: "claude-opus-5", label: "claude-opus-5" }]);
  assert.equal(ready.defaultModel, "claude-opus-5");
  assert.deepEqual(nativeModelsOf({ ...CATALOG, agentRuntime: "codex" }, true).state, { state: "empty", reason: null });
  assert.deepEqual(nativeModelsOf({ ...CATALOG, models: [], error: "No key for AgentRouter." }, true).state, { state: "failed", reason: "No key for AgentRouter." });
  assert.deepEqual(nativeModelsOf({ ...CATALOG, models: [] }, true).state, { state: "empty", reason: null });
  assert.deepEqual(nativeModelsOf({ agentRuntime: "native", ready: false, models: [], error: "The provider did not answer." }, false).state, { state: "failed", reason: "The provider did not answer." });
  assert.deepEqual(nativeModelsOf(null, false).state, { state: "failed", reason: null });
  assert.equal(nativeModelsOf({ ...CATALOG, defaultModel: "gone" }, true).defaultModel, null, "a default the list does not offer is none");
});

test("COMPOSER-PICKS-01 b: a thread's send goes with the model and the access level its newest turn ran with, else its record's, and the model provider its record keeps", () => {
  const store = createTrebellStore();
  const state = (): TrebellState => store.getState();
  assert.deepEqual(threadSettings(state(), "th-a"), { model: null, provider: null, permissionMode: "supervised" }, "a thread the window knows nothing of");
  store.setState(withThread(state(), { id: "th-a", runtime: "native", model: "gpt-5.6", status: { type: "idle" }, providerMeta: { modelProvider: "agentrouter", permissionProfile: "auto" } }));
  assert.deepEqual(threadSettings(state(), "th-a"), { model: "gpt-5.6", provider: "agentrouter", permissionMode: "auto" });
  store.setState(withTurnRecord(state(), "th-a", { id: "tu-1", status: "completed", model: "claude-opus-5", permissionProfile: "full", items: [] }, { ended: true }));
  store.setState(withTurnRecord(state(), "th-a", { id: "tu-2", status: "completed", model: null, permissionProfile: null, items: [] }, { ended: true }));
  assert.deepEqual(threadSettings(state(), "th-a"), { model: "claude-opus-5", provider: "agentrouter", permissionMode: "full" }, "the newest turn that names them");
  store.setState(withTurnRecord(state(), "th-a", { id: "tu-3", status: "completed", model: "gpt-5.6", permissionProfile: "no-such-level", items: [] }, { ended: true }));
  assert.deepEqual(threadSettings(state(), "th-a"), { model: "gpt-5.6", provider: "agentrouter", permissionMode: "supervised" }, "an access level the composer does not know is Supervised");
});

test("WIRE-SUBMIT-01: a send goes with the thread's model when the list offers it, else the list's default, else its first; and its submit is Trebell Native's, to the thread, under its client id", () => {
  const models = nativeModelsOf(CATALOG, true);
  assert.equal(sendModel(models, "gpt-5.6")?.id, "gpt-5.6");
  assert.equal(sendModel(models, "retired-model")?.id, "claude-opus-5");
  assert.equal(sendModel({ ...models, defaultModel: null }, null)?.id, "gpt-5.6");
  assert.equal(sendModel(nativeModelsOf({ ...CATALOG, models: [] }, true), "gpt-5.6"), null);
  const draft = { text: "Fix the offsets", attachments: [], contextChips: [] };
  assert.deepEqual(threadSubmit("c-1", { draftKey: "thread:th-a", threadId: "th-a", draft, followUp: "queue" }, "gpt-5.6", { model: "gpt-5.6", provider: "agentrouter", permissionMode: "auto" }), {
    clientMessageId: "c-1",
    target: { threadId: "th-a" },
    draft,
    harness: "native",
    model: "gpt-5.6",
    provider: "agentrouter",
    thinking: null,
    speed: null,
    modelOptions: {},
    permissionMode: "auto",
    workspaceMode: "current",
    collaborationMode: null,
    providerAgent: null,
    goal: null,
    desktopTools: { browser: false, computer: false },
    followUp: "queue",
  });
});
