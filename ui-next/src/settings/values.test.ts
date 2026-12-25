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

test("SETTINGS-CHANGED-01: several settings are put back with one request, and a failure is said of each", async () => {
  const { values, asked, shown, state } = server();
  values.reading()({ followUpMode: "steer", nextUi: { clock: "24h", openAt: "lastMessage" } });
  const all = [{ id: "general.clock", patch: { nextUi: { clock: null } }, name: NAME }, { id: "general.openAt", patch: { nextUi: { openAt: null } }, name: NAME }, { id: "general.followUps", patch: { followUpMode: "queue" }, name: NAME }] as const;
  values.saveAll(all);
  assert.deepEqual([asked.map(({ body }) => body), shown()], [[{ followUpMode: "queue", nextUi: { clock: null, openAt: null } }], { followUpMode: "queue", nextUi: {} }]);
  await asked[0]!.answer({ error: "disk is full" }, 500);
  assert.deepEqual([shown(), Object.keys(state().failed)], [{ followUpMode: "steer", nextUi: { clock: "24h", openAt: "lastMessage" } }, all.map(({ id }) => id)]);
  values.saveAll(all);
  await asked[1]!.answer({ followUpMode: "queue", nextUi: {} });
  assert.deepEqual([shown(), state().failed, state().saving], [{ followUpMode: "queue", nextUi: {} }, {}, {}]);
});

test("HARNESS-USE-01, SETTINGS-SAVE-01: settings that share one list go one after the other, each from what the one before left, so a failure of one never takes another along", async () => {
  const off = (harness: string) => (settings: Settings) => ({ harnessesOff: [...(settings["harnessesOff"] as readonly string[] ?? []), harness] });
  for (const status of [200, 500]) {
    const { values, asked, shown, state } = server();
    values.reading()({ harnessesOff: [] });
    values.save("harnesses.codex.use", off("codex"), "harnesses.use", { harness: "Codex" });
    values.save("harnesses.cursor.use", off("cursor"), "harnesses.use", { harness: "Cursor" });
    assert.deepEqual(shown(), { harnessesOff: ["codex", "cursor"] });
    await Promise.resolve();
    assert.deepEqual(asked.map(({ body }) => body), [{ harnessesOff: ["codex"] }], "the second waits for the first");
    await asked[0]!.answer(status === 200 ? { harnessesOff: ["codex"] } : { error: "disk is full" }, status);
    const both = status === 200 ? ["codex", "cursor"] : ["cursor"];
    assert.deepEqual([asked[1]?.body, shown()], [{ harnessesOff: both }, { harnessesOff: both }]);
    await asked[1]!.answer({ harnessesOff: both });
    assert.deepEqual([shown(), Object.keys(state().failed)], [{ harnessesOff: both }, status === 200 ? [] : ["harnesses.codex.use"]]);
    if (status === 200) continue;
    assert.deepEqual([state().failed["harnesses.codex.use"]?.name, state().failed["harnesses.codex.use"]?.named], ["harnesses.use", { harness: "Codex" }]);
    values.retry("harnesses.codex.use");
    await Promise.resolve();
    assert.deepEqual(asked[2]?.body, { harnessesOff: ["cursor", "codex"] }, "sent again from what holds now");
  }
});

test("CONNECT-GIT-01: a setting of two parts loses neither when the second is changed while the first is on its way, also when the first fails", async () => {
  for (const status of [200, 500]) {
    const { values, asked, shown } = server();
    values.reading()({ sourceControlTextStyle: "repository", sourceControlCustomInstructions: "" });
    values.save("git.style", { sourceControlTextStyle: "custom" }, "git.style");
    values.save("git.style", { sourceControlCustomInstructions: "Short titles." }, "git.style");
    const both = { sourceControlTextStyle: "custom", sourceControlCustomInstructions: "Short titles." };
    assert.deepEqual(shown(), both);
    await asked[0]!.answer(status === 200 ? { sourceControlTextStyle: "custom", sourceControlCustomInstructions: "" } : { error: "Busy" }, status);
    assert.deepEqual([asked[1]?.body, shown()], [status === 200 ? { sourceControlCustomInstructions: "Short titles." } : both, both]);
  }
});

test("SETTINGS-STORAGE-01: rules that share one key lose nothing to each other, whichever answer comes first and when one fails, and a save carries its own alone", async () => {
  const { values, asked, shown, state } = server();
  values.reading()({ storageCleanup: { attachmentsAfterDays: null, terminalHistoryAfterDays: 7 } });
  values.save("storage.files", { storageCleanup: { attachmentsAfterDays: 30 } }, "settings.storage.files");
  values.save("storage.terminals", { storageCleanup: { terminalHistoryAfterDays: 14 } }, "settings.storage.terminals");
  assert.deepEqual(asked.map(({ body }) => body), [{ storageCleanup: { attachmentsAfterDays: 30 } }, { storageCleanup: { terminalHistoryAfterDays: 14 } }]);
  const both = { storageCleanup: { attachmentsAfterDays: 30, terminalHistoryAfterDays: 14 } };
  assert.deepEqual(shown(), both);
  await asked[1]!.answer(both);
  await asked[0]!.answer({ storageCleanup: { attachmentsAfterDays: 30, terminalHistoryAfterDays: 7 } });
  assert.deepEqual(shown(), both, "the first answer, given before the second rule was saved, came last");
  values.save("storage.steps", { storageCleanup: { stepsAfterDays: 28 } }, "settings.storage.steps");
  assert.deepEqual(shown(), { storageCleanup: { ...both.storageCleanup, stepsAfterDays: 28 } });
  await asked[2]!.answer({ error: "Busy" }, 500);
  assert.deepEqual([shown(), Object.keys(state().failed)], [both, ["storage.steps"]]);
});

test("SETTINGS-MOTION-01 a and b, LEDGER-SET-18: a value that moves under the hand shows at every step, and one save goes with the last once it rests or is let go", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { values, asked, shown, state } = server(), at = (): unknown => shown()?.["panelAnimationMs"];
  values.reading()({ panelAnimationMs: 0 });
  const move = (ms: number): void => values.move("look.panels", { panelAnimationMs: ms }, "settings.look.panels");
  const seen = [25, 50, 75, 100, 125, 150, 175, 200].map(ms => { move(ms); t.mock.timers.tick(100); return at(); });
  assert.deepEqual([seen, asked.length, state().saving], [[25, 50, 75, 100, 125, 150, 175, 200], 0, {}]);
  t.mock.timers.tick(200);
  assert.deepEqual(asked.map(({ body }) => body), [{ panelAnimationMs: 200 }]);
  // It moves on while that save is on its way, whose answer does not pull it back.
  move(300);
  await asked[0]!.answer({ panelAnimationMs: 200 });
  assert.deepEqual([at(), asked.length], [300, 1]);
  values.land("look.panels");
  assert.deepEqual([asked.length, asked[1]?.body], [2, { panelAnimationMs: 300 }]);
  t.mock.timers.tick(1_000);
  await asked[1]!.answer({ panelAnimationMs: 300 });
  // A value set another way counts over one that still moves.
  move(25);
  values.save("look.panels", { panelAnimationMs: 0 }, "settings.look.panels");
  t.mock.timers.tick(1_000);
  assert.deepEqual([asked.length, asked[2]?.body, at()], [3, { panelAnimationMs: 0 }, 0]);
});
