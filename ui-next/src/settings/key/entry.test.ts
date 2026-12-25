import assert from "node:assert/strict";
import test from "node:test";
import { closeSettings, halfFilled, settingsWindow, showSection } from "../window";
import { unsaid } from "../values";
import { createKeyEntry, keyEntry, type Said } from "./entry";

// What stands in a key's field and what came of the last press (SETTINGS-KEY-01). The service is played by hand, one answer at a time.
const WAY = { setting: "models.key", focus: true, provider: null };
const NAME = { id: "settings.key.variable", values: { name: "SAMPLE_API_KEY" } } as const;
function service(id = "openai") {
  const sent: { readonly key: string; take(): Promise<void>; refuse(code: string | null, reason: string, kept?: boolean): Promise<void> }[] = [];
  const settled = async (): Promise<void> => { for (let turn = 0; turn < 8; turn++) await Promise.resolve(); };
  const entry = createKeyEntry(id, () => WAY, () => NAME);
  const save = (key: string): Promise<void> => new Promise((resolve, reject) => {
    sent.push({
      key,
      take: async () => { resolve(); await settled(); },
      refuse: async (code, reason, kept = false) => { reject(Object.assign(new Error("Said by the server."), { code, reason, kept })); await settled(); },
    });
  });
  return { entry, sent, settled, state: () => entry.store.getState(), press: (key?: string) => { if (key !== undefined) entry.type(key); entry.save(save); } };
}

test("SETTINGS-KEY-01 b, LEDGER-NATIVE-4: a key is sent once however often it is pressed, another one goes after its answer, and the last one sent is the one that counts", async () => {
  const { sent, press, state, entry } = service();
  entry.show(); press("one"); press(); press();
  assert.deepEqual([sent.map(({ key }) => key), state().doing], [["one"], "save"]);
  press("two"); press(); press("three");
  assert.equal(sent.length, 1, "nothing goes while one is tested");
  await sent[0]!.refuse("key-refused", "invalid x-api-key");
  assert.deepEqual([sent.map(({ key }) => key), state().doing, state().said], [["one", "three"], "save", null], "the one before is no news any more");
  await sent[1]!.take();
  assert.deepEqual(state(), { typed: "", replacing: false, doing: null, said: null });
  // What is typed on while a key is tested stays in the field once that key was taken.
  press("four"); entry.type("fourth"); await sent[2]!.take();
  assert.deepEqual([state().typed, state().said], ["fourth", null]);
});

test("SETTINGS-KEY-01 a: a key that is refused, cannot be tested or cannot be saved stays in its field with why, and the next press goes at once", async () => {
  const { sent, press, state } = service();
  const after = async (code: string | null, kept = false): Promise<Said | null> => { press("wrong"); assert.equal(state().said, null, "the last answer goes with the press"); await sent.at(-1)!.refuse(code, "No.", kept); assert.equal(state().typed, "wrong"); return state().said; };
  assert.deepEqual(await after("key-refused", true), { kind: "refused", reason: "No.", kept: true });
  assert.deepEqual(await after("key-not-tested"), { kind: "untested", reason: "No.", sent: true });
  assert.deepEqual(await after(null), { kind: "failed", reason: "Said by the server.", doing: "save" });
  assert.equal(sent.length, 3);
});

test("SETTINGS-KEY-01: Test says whether the key in use works, and Escape brings the key in use back", async () => {
  const { entry, state, settled } = service();
  entry.show();
  const tried = async (told: { ok: boolean | null; reason: string | null } | null): Promise<Said | null> => { entry.test(() => Promise.resolve(told)); assert.equal(state().doing, "test"); await settled(); return state().said; };
  assert.deepEqual(await tried({ ok: true, reason: null }), { kind: "works" });
  assert.equal(await tried({ ok: false, reason: "Revoked." }), null, "the row says it of the key in use");
  assert.deepEqual(await tried({ ok: null, reason: "Busy." }), { kind: "untested", reason: "Busy.", sent: false });
  assert.equal(await tried({ ok: null, reason: null }), null, "a service that cannot test one says so in the row");
  entry.replace(); entry.type("half"); assert.deepEqual([state().replacing, state().said], [true, null]);
  entry.back(); assert.deepEqual(state(), { typed: "", replacing: false, doing: null, said: null });
});

test("SETTINGS-WINDOW-01 e: a typed key that was not sent is asked about before Settings closes, and goes with it", async () => {
  const { sent, press, entry, state } = service("asks");
  showSection("models"); entry.type("half"); let went = 0;
  closeSettings(() => { went += 1; }); assert.ok(settingsWindow.getState().open && settingsWindow.getState().leaving);
  assert.deepEqual(halfFilled.get("asks")?.(), WAY);
  // Once it was sent nobody asks: the key is on its way.
  press(); assert.equal(halfFilled.size, 0); closeSettings(() => { went += 1; }); assert.deepEqual([settingsWindow.getState().open, went], [null, 1]);
  await sent[0]!.take(); assert.equal(state().typed, "");
});

test("SETTINGS-SAVE-01 d: a key that fails after Settings was closed is a notice that names it and leads to it, and holds no part of it", async () => {
  const { sent, press, state, entry } = service("notice"), told = () => Object.values(unsaid.getState());
  showSection("models"); const away = entry.show(); press("made-up-key"); away(); closeSettings();
  await sent[0]!.refuse("key-refused", "invalid x-api-key", true);
  assert.deepEqual(told(), [{ id: "models.key", place: null, provider: null, failure: { patch: {}, name: "settings.key.variable", named: { name: "SAMPLE_API_KEY" }, reason: "invalid x-api-key" } }]);
  assert.equal(JSON.stringify(told()).includes("made-up-key"), false);
  // Its row says it from then on, with the key to be corrected.
  const gone = entry.show(); assert.deepEqual([told(), state().typed, state().said?.kind], [[], "made-up-key", "refused"]); gone(); entry.back();
});

test("SETTINGS-KEY-01: what stood in a field goes as Settings closes", () => {
  const entry = keyEntry("closes", () => WAY, () => NAME);
  showSection("models"); entry.replace(); entry.type("half"); halfFilled.clear(); closeSettings();
  assert.deepEqual(entry.store.getState(), { typed: "", replacing: false, doing: null, said: null });
  assert.equal(keyEntry("closes", () => WAY, () => NAME), entry);
});
