import assert from "node:assert/strict";
import test from "node:test";
import { createPlaces, hasOwn, placeKey, type Place } from "./places";
import { unsaid } from "./values";

// What a project or a system has for itself (SETTINGS-SOURCE-01, SETTINGS-PROJECTS-01): read for all of them at once, and saved one change
// after the other. The server is played by hand.
interface Asked {
  readonly url: string;
  readonly body: unknown;
  answer(value: unknown, status?: number): Promise<void>;
}
function server() {
  const asked: Asked[] = [];
  let saved = 0;
  const settled = async (): Promise<void> => { for (let turn = 0; turn < 12; turn++) await Promise.resolve(); };
  const places = createPlaces((url, init) => new Promise(resolve => {
    asked.push({ url, body: init?.body ? JSON.parse(init.body) : null, answer: async (value, status = 200) => { resolve({ ok: status < 300, status, json: async () => value }); await settled(); } });
  }), () => { saved += 1; });
  const own = (place: Place) => places.store.getState().own[placeKey(place)]?.own;
  return { places, asked, own, settled, saved: () => saved };
}
const PARSER: Place = { kind: "project", id: "p-7", name: "parser", on: null };
const UBUNTU: Place = { kind: "system", id: "wsl", name: "Ubuntu", on: null };
const NAME = "settings.access.level";

test("SETTINGS-SOURCE-01: one read tells of every place, those that ask at once share it, and one that lost its value is told so by the next", async () => {
  const { places, asked, own } = server();
  void places.read();
  void places.read();
  assert.deepEqual(asked.map(({ url }) => url), ["/api/settings/sources"]);
  await asked[0]!.answer({ defaults: {}, environments: [{ id: "wsl", name: "Ubuntu", overrides: { autoPull: true } }], projects: [{ id: "p-7", name: "parser", environmentId: "wsl", overrides: { defaultPermissionMode: "full" } }, { id: 3 }] });
  assert.deepEqual([places.store.getState().state, own(PARSER), own(UBUNTU), Object.keys(places.store.getState().own)], ["ready", { defaultPermissionMode: "full" }, { autoPull: true }, ["system wsl", "project p-7"]]);
  assert.equal(places.store.getState().own[placeKey(PARSER)]?.place.on, "wsl");
  void places.read();
  await asked[1]!.answer({ defaults: {}, environments: [], projects: [] });
  assert.deepEqual([own(PARSER), own(UBUNTU)], [{}, {}]);
  // A read that fails later leaves what is known.
  void places.read();
  await asked[2]!.answer({ error: "Busy" }, 500);
  assert.deepEqual([places.store.getState().state, places.store.getState().reason], ["ready", "Busy"]);
});

test("SETTINGS-PROJECTS-01: a place's change is its own, taking it away names the keys, and two changes of one place go one after the other", async () => {
  const { places, asked, own, settled, saved } = server();
  void places.read();
  await asked[0]!.answer({ environments: [], projects: [] });
  const values = places.valuesOf(PARSER);
  values.save("access.level", { defaultPermissionMode: "auto" }, NAME);
  values.save("git.pull", { autoPull: true }, "git.pull");
  assert.deepEqual(own(PARSER), { defaultPermissionMode: "auto", autoPull: true }, "both show at once");
  await settled();
  assert.deepEqual(asked.slice(1).map(({ url, body }) => [url, body]), [["/api/scoped-settings", { projectId: "p-7", patch: { defaultPermissionMode: "auto" }, resetKeys: [] }]]);
  await asked[1]!.answer({ overrides: { defaultPermissionMode: "auto" } });
  assert.deepEqual([asked[2]?.body, own(PARSER), saved()], [{ projectId: "p-7", patch: { autoPull: true }, resetKeys: [] }, { defaultPermissionMode: "auto", autoPull: true }, 1]);
  await asked[2]!.answer({ overrides: { defaultPermissionMode: "auto", autoPull: true } });
  values.save("access.level", { defaultPermissionMode: undefined }, NAME);
  assert.equal(hasOwn(own(PARSER), ["defaultPermissionMode"]), false, "gone before the answer");
  await settled();
  assert.deepEqual(asked[3]?.body, { projectId: "p-7", patch: {}, resetKeys: ["defaultPermissionMode"] });
  await asked[3]!.answer({ overrides: { autoPull: true } });
  assert.deepEqual([own(PARSER), saved()], [{ autoPull: true }, 3]);
});

test("SETTINGS-SOURCE-01: a system's own values are asked for by its id, and its answer, which says what counts there, is not taken for what is its own", async () => {
  const { places, asked, own, settled } = server();
  places.valuesOf(UBUNTU).save("git.pull", { autoPull: true }, "git.pull");
  await settled();
  assert.deepEqual(asked[0]?.body, { environmentId: "wsl", patch: { autoPull: true }, resetKeys: [] });
  await asked[0]!.answer({ overrides: {}, effective: { autoPull: true, defaultPermissionMode: "full" } });
  assert.deepEqual(own(UBUNTU), { autoPull: true });
});

test("SETTINGS-SAVE-01 d: a place's change that fails goes back, and is said in a notice that names the place, once no row says it", async () => {
  const { places, asked, own, settled } = server();
  const values = places.valuesOf(PARSER), leave = values.show("access.level");
  values.save("access.level", { defaultPermissionMode: "full" }, NAME);
  await settled();
  await asked[0]!.answer({ error: "disk is full", code: "setting-not-saved" }, 500);
  assert.deepEqual([own(PARSER), values.store.getState().failed["access.level"]?.reason, unsaid.getState()], [{}, "disk is full", {}]);
  leave();
  assert.deepEqual(Object.entries(unsaid.getState()).map(([key, { id, place, failure }]) => [key, id, place, failure.reason]), [["project p-7/access.level", "access.level", "project p-7", "disk is full"]]);
  values.retry("access.level");
  assert.deepEqual(unsaid.getState(), {});
});
