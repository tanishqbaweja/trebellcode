import assert from "node:assert/strict";
import test from "node:test";
import { threadSubmit } from "./thread-send";

// The submit of a send from a thread's composer (WIRE-SUBMIT-01): one trebell/turn/submit to the thread, under the send's client id, with
// what the composer's pickers showed (COMPOSER-PICKS-01): the model, its provider, the Thinking level, the Speed and the access level.

const draft = { text: "Fix the offsets", attachments: [], contextChips: [] };
const picks = { model: "gpt-6-luna", modelLabel: "GPT-6 Luna", provider: "openai", thinking: "max", speed: "fast", permissionMode: "edits" } as const;

test("WIRE-SUBMIT-01, COMPOSER-PICKS-01: a thread's send goes as Trebell Native's submit to the thread with the model, provider, Thinking, Speed and access level the composer showed", () => {
  assert.deepEqual(threadSubmit("c-1", { draftKey: "thread:th-a", threadId: "th-a", draft, followUp: null, picks }), {
    clientMessageId: "c-1",
    target: { threadId: "th-a" },
    draft,
    harness: "native",
    model: "gpt-6-luna",
    provider: "openai",
    thinking: "max",
    speed: "fast",
    modelOptions: {},
    permissionMode: "edits",
    workspaceMode: "current",
    collaborationMode: null,
    providerAgent: null,
    goal: null,
    desktopTools: { browser: false, computer: false },
    followUp: null,
  });
});

test("COMPOSER-EFFORT-01 d, COMPOSER-FOLLOW-01: Default and Standard send no level, and a follow-up sent while no model is chosen goes with none, which the server takes", () => {
  const followUp = threadSubmit("c-2", { draftKey: "thread:th-a", threadId: "th-a", draft, followUp: "queue", picks: { ...picks, model: null, modelLabel: null, thinking: null, speed: null, permissionMode: "supervised" } });
  assert.deepEqual([followUp.model, followUp.thinking, followUp.speed, followUp.permissionMode, followUp.followUp, followUp.workspaceMode], [null, null, null, "supervised", "queue", "current"]);
});
