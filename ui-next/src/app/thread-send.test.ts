import assert from "node:assert/strict";
import test from "node:test";
import { composerSubmit, threadSubmit } from "./thread-send";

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

test("DESKTOP-TOOLS-01: a new submit offers the browser on desktop and computer use only on Windows with a bridge", () => {
  const page = globalThis as { trebellDesktop?: unknown };
  const send = () => composerSubmit("c-new", { draftKey: "new", threadId: null, draft, followUp: null, picks }, { project: { path: "H:/parser", environmentId: null } }).desktopTools;
  assert.deepEqual(send(), { browser: false, computer: false });
  try {
    page.trebellDesktop = { platform: "win32", browser: {}, computer: {} };
    assert.deepEqual(send(), { browser: true, computer: true });
    page.trebellDesktop = { platform: "linux", browser: {}, computer: {} };
    assert.deepEqual(send(), { browser: true, computer: false });
    page.trebellDesktop = { platform: "win32", computer: {} };
    assert.deepEqual(send(), { browser: false, computer: true });
    page.trebellDesktop = { platform: "win32" };
    assert.deepEqual(send(), { browser: false, computer: false });
  } finally {
    delete page.trebellDesktop;
  }
});

test("COMPOSER-EFFORT-01 d, COMPOSER-FOLLOW-01: Default and Standard send no level, and a follow-up sent while no model is chosen goes with none, which the server takes", () => {
  const followUp = threadSubmit("c-2", { draftKey: "thread:th-a", threadId: "th-a", draft, followUp: "queue", picks: { ...picks, model: null, modelLabel: null, thinking: null, speed: null, permissionMode: "supervised" } });
  assert.deepEqual([followUp.model, followUp.thinking, followUp.speed, followUp.permissionMode, followUp.followUp, followUp.workspaceMode], [null, null, null, "supervised", "queue", "current"]);
});

test("WIRE-SUBMIT-01, COMPOSER-HARNESS-01: another harness's message carries its own options, working mode and agent, no provider of Trebell's, and asks to hear how the harness starts", () => {
  const send = { draftKey: "thread:th-a", threadId: "th-a", draft, followUp: null, picks: { ...picks, modelOptions: { context: "1m" }, mode: "plan", agent: "reviewer" } } as const;
  const params = threadSubmit("c-3", send, "claude");
  assert.deepEqual([params.harness, params.provider, params.modelOptions, params.collaborationMode, params.providerAgent, params.startupProgress], ["claude", null, { context: "1m" }, "plan", "reviewer", true]);
  assert.equal(Object.hasOwn(params, "profile"), false, "an open thread keeps its own profile");
  const plain = threadSubmit("c-4", { ...send, picks: { ...picks, mode: null, agent: "" } }, "grok");
  assert.deepEqual([plain.modelOptions, plain.collaborationMode, plain.providerAgent], [{}, null, null], "a harness with neither is sent neither");
  const project = { project: { path: "H:/parser", environmentId: null } };
  const started = composerSubmit("c-5", { ...send, threadId: null }, project, "claude", "work");
  assert.deepEqual([started.target, started.harness, started.profile], [project, "claude", "work"]);
  assert.equal(Object.hasOwn(composerSubmit("c-6", { ...send, threadId: null }, project, "claude", null), "profile"), false);
});
