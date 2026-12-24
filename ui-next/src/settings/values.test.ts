import assert from "node:assert/strict";
import test from "node:test";
import { createSettingsValues, nextUiOf, withPatch, type Settings } from "./values";

// How a change of a setting is saved (SETTINGS-SAVE-01): the server is played by hand, one answer at a time.
interface Asked {
  readonly method: string;
  readonly body: Settings;
  answer(value: unknown, status?: number): Promise<void>;
  fail(message: string): Promise<void>;
}
function server(now?: () => number) {
  const asked: Asked[] = [];
  const settled = async (): Promise<void> => { for (let turn = 0; turn < 6; turn++) await Promise.resolve(); };
  const values = createSettingsValues((_url, init) => new Promise((resolve, reject) => {
    asked.push({
      method: init?.method ?? "GET",
      body: init?.body ? (JSON.parse(init.body) as Settings) : {},
      answer: async (value, status = 200) => { resolve({ ok: status < 300, status, json: async () => value }); await settled(); },
      fail: async message => { reject(new Error(message)); await settled(); },
    });
  }), now);
  return { values, asked, shown: () => values.store.getState().shown, state: () => values.store.getState() };
}
const CAME: Settings = { followUpMode: "queue", nextUi: { clock: "24h", density: "tight" } };
const NAME = "settings.general.clock";

test("SETTINGS-SAVE-01: a change of the new UI's own values keeps the others, and null takes one away", () => {
  assert.deepEqual(withPatch(CAME, { nextUi: { clock: null } }), { followUpMode: "queue", nextUi: { density: "tight" } });
  assert.deepEqual(withPatch(CAME, { followUpMode: "steer" }), { ...CAME, followUpMode: "steer" });
  assert.deepEqual(nextUiOf(null), {});
});

test("SETTINGS-SAVE-01 b: a change shows at once; one that fails goes back, says why, and is sent again on Retry", async () => {
  const { values, asked, shown, state } = server();
  values.reading()(CAME);
  values.save("general.clock", { nextUi: { clock: "12h" } }, NAME);
  assert.deepEqual([nextUiOf(shown())["clock"], Object.keys(state().saving), asked[0]?.body], ["12h", ["general.clock"], { nextUi: { clock: "12h" } }]);
  await asked[0]!.answer({ error: "disk is full", code: "setting-not-saved" }, 500);
  assert.deepEqual([nextUiOf(shown())["clock"], state().saving, state().failed["general.clock"]?.reason], ["24h", {}, "disk is full"]);
  values.retry("general.clock");
  assert.deepEqual([nextUiOf(shown())["clock"], state().failed, asked[1]?.body], ["12h", {}, { nextUi: { clock: "12h" } }]);
  await asked[1]!.answer(withPatch(CAME, { nextUi: { clock: "12h" } }));
  assert.deepEqual([nextUiOf(shown())["clock"], state().saving, state().failed], ["12h", {}, {}]);
  values.save("general.clock", { nextUi: { clock: null } }, NAME);
  await asked[2]!.fail("Failed to fetch");
  assert.equal(state().failed["general.clock"]?.reason, "Failed to fetch");
});

test("SETTINGS-SAVE-01 c: what is changed while a save is on its way goes after the answer, the last change only", async () => {
  const { values, asked, shown, state } = server();
  values.reading()(CAME);
  for (const clock of ["12h", "24h", "12h"]) values.save("general.clock", { nextUi: { clock } }, NAME);
  assert.equal(asked.length, 1);
  await asked[0]!.answer({ error: "refused" }, 400);
  assert.deepEqual([asked.length, asked[1]?.body, state().failed, nextUiOf(shown())["clock"]], [2, { nextUi: { clock: "12h" } }, {}, "12h"], "a failure the person has moved on from is not said");
  // Two settings do not wait for each other.
  values.save("general.followUps", { followUpMode: "steer" }, "settings.general.followUps");
  assert.equal(asked.length, 3);
});

test("SETTINGS-SAVE-01 e: a read sent before a change never puts the older value back, whether it lands before the answer or after it", async () => {
  const { values, asked, shown } = server();
  const first = values.reading();
  const second = values.reading();
  values.save("general.clock", { nextUi: { clock: "12h" } }, NAME);
  assert.equal(shown(), null, "nothing is made up before the first read");
  first(CAME);
  assert.deepEqual(nextUiOf(shown()), { clock: "12h", density: "tight" });
  await asked[0]!.answer(withPatch(CAME, { nextUi: { clock: "12h" } }));
  second(CAME);
  assert.equal(nextUiOf(shown())["clock"], "12h");
});

test("SETTINGS-SAVE-01: answers of two settings that come in the other order lose neither change", async () => {
  const { values, asked, shown } = server();
  values.reading()(CAME);
  values.save("general.clock", { nextUi: { clock: "12h" } }, NAME);
  values.save("general.followUps", { followUpMode: "steer" }, "settings.general.followUps");
  // The server took the second first, and its answer comes last.
  await asked[0]!.answer({ followUpMode: "steer", nextUi: { clock: "12h", density: "tight" } });
  await asked[1]!.answer({ followUpMode: "steer", nextUi: { clock: "24h", density: "tight" } });
  assert.deepEqual(shown(), { followUpMode: "steer", nextUi: { clock: "12h", density: "tight" } });
});

test("SETTINGS-SAVE-01: the settings are read again only when the last read is over a minute old, and a change made meanwhile stays", async () => {
  let at = 0;
  const { values, asked, shown } = server(() => at);
  void values.refresh();
  assert.equal(asked.length, 0, "not before the app's own first read");
  values.reading()(CAME);
  at = 60_000;
  void values.refresh();
  assert.equal(asked.length, 0);
  at = 60_001;
  void values.refresh();
  assert.deepEqual([asked.length, asked[0]?.method], [1, "GET"]);
  values.save("general.clock", { nextUi: { clock: null } }, NAME);
  await asked[0]!.answer({ followUpMode: "steer", nextUi: { clock: "24h" } });
  assert.deepEqual(shown(), { followUpMode: "steer", nextUi: {} });
});

test("SETTINGS-SAVE-01 d: a row on screen says its failure itself, one out of sight leaves it to a notice", async () => {
  const { values, asked, state } = server();
  values.reading()(CAME);
  const leave = values.show("general.clock");
  assert.deepEqual(state().inView, { "general.clock": true });
  values.save("general.clock", { nextUi: { clock: null } }, NAME);
  leave();
  await asked[0]!.answer({}, 500);
  assert.deepEqual([state().inView, state().failed["general.clock"]?.name], [{}, NAME]);
});
