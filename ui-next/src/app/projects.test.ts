import assert from "node:assert/strict";
import test from "node:test";
import { createSettingsSource } from "./app-settings";
import { projectPicks } from "./project-picks";
import { projectAt, projectsOf, readProjectSettings } from "./projects";

const named = (model: string) => ({ harness: "native", profile: null, provider: null, model });
const local = { id: "local", name: "Test tools", environmentId: null, path: "H:\\work\\tools", effectiveSettings: { defaultPermissionMode: "read-only", newThread: named("small") } };
const remote = { id: "remote", name: "Remote tools", environmentId: "other", path: "H:\\work\\tools", effectiveSettings: { defaultPermissionMode: "full" } };

test("LAYOUT-HOME-01: projects keep the server's order and their own identity, even when paths match in two environments", () => {
  const projects = projectsOf({ projects: [remote, local] });
  assert.deepEqual(projects.map(project => project.name), ["Remote tools", "Test tools"]);
  assert.equal(projectAt(projects, { path: "H:/work/tools", environmentId: null })?.id, "local");
  assert.equal(projectAt(projects, remote)?.id, "remote");
  assert.equal(projectAt(projects, { ...remote, environmentId: "missing" }), undefined);
  assert.deepEqual(projectsOf({ projects: [] }), []);
  assert.throws(() => projectsOf({}));
  assert.throws(() => projectsOf({ projects: [null] }));
});

test("COMPOSER-PICKS-01: only new drafts layer project defaults over the settings, including late reads and later saves", async () => {
  const global = { newThread: named("large"), defaultPermissionMode: "full", modelReasoningEfforts: { "native:openai:small": "high" } };
  const source = createSettingsSource(async (_url, init) => ({ ok: true, status: 200, json: async () => ({ ...global, ...(init?.body ? JSON.parse(init.body) as object : {}) }) }));
  const pending = projectPicks(source, undefined);
  const selected = projectPicks(source, local.effectiveSettings);
  assert.equal(selected.get().state, "loading");
  await source.read();
  assert.equal(pending.get().state, "loading");
  assert.notEqual(pending.get().defaultAccess, "full");
  assert.equal(selected.get().defaultAccess, "read-only");
  assert.equal(selected.get().newThread?.model, "small");
  assert.equal(selected.get().efforts["native:openai:small"], "high");
  assert.equal(selected.get(), selected.get(), "a snapshot is stable between changes");
  assert.equal(projectPicks(source, {}).get().defaultAccess, "full");
  assert.equal(projectPicks(source, remote.effectiveSettings).get().newThread?.model, "large");
  assert.equal(projectPicks(source, { newThread: null }).get().newThread, null, "a project can go by what was used last where the computer names a start");
  assert.equal(projectPicks(source, { defaultPermissionMode: "unexpected" }).get().defaultAccess, "supervised");
  let updates = 0;
  const stop = selected.subscribe(() => { updates += 1; });
  selected.saveThinking("openai", "small", "low");
  assert.equal(updates, 1);
  assert.equal(selected.get().efforts["native:openai:small"], "low");
  assert.equal(selected.get().defaultAccess, "read-only");
  assert.equal(source.get().newThread?.model, "large");
  assert.equal(source.get().defaultAccess, "full");
  stop();
});

test("COMPOSER-PICKS-01: an incomplete project reads just its own scope, with no global fallback on a bad answer", async () => {
  const settings = await readProjectSettings("a & b", async url => {
    assert.equal(url, "/api/scoped-settings?projectId=a%20%26%20b");
    return { ok: true, status: 200, json: async () => ({ effective: local.effectiveSettings }) };
  });
  assert.deepEqual(settings, local.effectiveSettings);
  await assert.rejects(readProjectSettings("a", async () => ({ ok: false, status: 400, json: async () => ({ error: "No project" }) })), /No project/);
  await assert.rejects(readProjectSettings("a", async () => ({ ok: true, status: 200, json: async () => ({}) })));
});
