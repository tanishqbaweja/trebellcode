import assert from "node:assert/strict";
import test from "node:test";
import { nativeModelsOf } from "./catalog";

// Trebell Native's models as the composer offers them (COMPOSER-SEND-01, COMPOSER-MODEL-01): the list the server answers GET /api/models
// with, the provider it is of, each model's name and its row of the provider's catalog, newest first, and the list's default.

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
  assert.deepEqual(
    ready.models.map(model => ({ id: model.id, label: model.label })),
    [
      { id: "gpt-5.6", label: "GPT-5.6" },
      { id: "claude-opus-5", label: "claude-opus-5" },
    ],
  );
  assert.equal(ready.defaultModel, "claude-opus-5");
  assert.deepEqual(nativeModelsOf({ ...CATALOG, agentRuntime: "codex" }, true).state, { state: "empty", reason: null });
  assert.deepEqual(nativeModelsOf({ ...CATALOG, models: [], error: "No key for AgentRouter." }, true).state, { state: "failed", reason: "No key for AgentRouter." });
  assert.deepEqual(nativeModelsOf({ ...CATALOG, models: [] }, true).state, { state: "empty", reason: null });
  assert.deepEqual(nativeModelsOf({ agentRuntime: "native", ready: false, models: [], error: "The provider did not answer." }, false).state, { state: "failed", reason: "The provider did not answer." });
  assert.deepEqual(nativeModelsOf(null, false).state, { state: "failed", reason: null });
  assert.equal(nativeModelsOf({ ...CATALOG, defaultModel: "gone" }, true).defaultModel, null, "a default the list does not offer is none");
});

test("COMPOSER-MODEL-01: a Cursor catalog keeps the settings provider separate from the harness name and rejects stale lists", () => {
  const cursor = { ...CATALOG, agentRuntime: "cursor", metadata: { ...CATALOG.metadata, provider: "cursor", agentRuntime: "cursor" } };
  const parsed = nativeModelsOf(cursor, true, { runtime: "cursor", provider: "openai" });
  assert.equal(parsed.state.state, "ready");
  assert.equal(parsed.provider, "openai");
  assert.equal(parsed.defaultModel, CATALOG.defaultModel);
  for (const other of [CATALOG, { ...cursor, ready: false }, { ...cursor, error: "Unavailable" }, { ...cursor, metadata: { agentRuntime: "native" } }]) {
    assert.deepEqual(nativeModelsOf(other, true, { runtime: "cursor", provider: "openai" }).models, []);
  }
  assert.deepEqual(nativeModelsOf(cursor, true).models, []);
});

test("PRIN-NATIVE-01: a listed model cannot enable Send when the selected Native catalog says it is not ready", () => {
  const unavailable = nativeModelsOf({ ...CATALOG, ready: false, error: "Provider is not ready" }, true);
  assert.deepEqual(unavailable.state, { state: "failed", reason: "Provider is not ready" });
  assert.deepEqual(unavailable.models, []);
  assert.equal(unavailable.defaultModel, null);
  assert.equal(nativeModelsOf({ ...CATALOG, ready: false }, true).state.state, "empty");
});

test("COMPOSER-MODEL-01: the list names the provider Trebell Native calls, keeps each model's row of the provider's catalog, names a model as the provider does, and comes newest first", () => {
  const anthropic = nativeModelsOf(
    {
      agentRuntime: "native",
      provider: "anthropic",
      models: ["claude-opus-4-8", "claude-opus-5", "claude-sonnet-5"],
      defaultModel: null,
      metadata: {
        provider: "anthropic",
        models: [
          { id: "claude-opus-5", display_name: "Claude Opus 5", created_at: "2026-06-01T00:00:00Z", capabilities: { effort: { supported: true } } },
          { id: "claude-sonnet-5", display_name: "Claude Sonnet 5", created_at: "2026-06-02T00:00:00Z" },
          { id: "claude-opus-4-8", display_name: "Claude Opus 4.8", created_at: "2026-03-01T00:00:00Z" },
        ],
      },
    },
    true,
  );
  assert.equal(anthropic.provider, "anthropic");
  assert.deepEqual(
    anthropic.models.map(model => [model.id, model.label]),
    [
      ["claude-sonnet-5", "Claude Sonnet 5"],
      ["claude-opus-5", "Claude Opus 5"],
      ["claude-opus-4-8", "Claude Opus 4.8"],
    ],
  );
  assert.deepEqual(anthropic.models[1]?.row["capabilities"], { effort: { supported: true } }, "the row the shared modules read the model's levels and speeds from");
  assert.equal(anthropic.defaultModel, null);
  // The provider comes from the catalog's metadata when the answer names none of its own, and a failed answer keeps it.
  assert.equal(nativeModelsOf({ ...CATALOG, provider: undefined }, true).provider, "agentrouter");
  assert.equal(nativeModelsOf({ provider: "openai", agentRuntime: "native", models: [], error: "No key for OpenAI." }, false).provider, "openai");
});
