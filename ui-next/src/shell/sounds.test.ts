import assert from "node:assert/strict";
import { existsSync, readdirSync, statSync } from "node:fs";
import test from "node:test";
import { SOUNDS, soundFor, soundsOf } from "./sounds";

test("SETTINGS-ALERTS-01: each of the two sounds is the person's own, or the one it came with", () => {
  assert.deepEqual(soundsOf({}), { done: "chime", waits: "two-notes" });
  assert.deepEqual(soundsOf({ nextUi: { sounds: { done: "none", waits: "bell" } } }), { done: "none", waits: "bell" });
  assert.deepEqual(soundsOf({ nextUi: { sounds: { waits: "klaxon" } } }), { done: "chime", waits: "two-notes" });
});

test("SETTINGS-ALERTS-01: every sound is a small file of the new UI's own", () => {
  const folder = new URL("../../public/sounds/", import.meta.url);
  assert.deepEqual(readdirSync(folder).sort(), SOUNDS.map(name => `${name}.ogg`).sort());
  for (const name of SOUNDS) assert.ok(existsSync(new URL(`${name}.ogg`, folder)) && statSync(new URL(`${name}.ogg`, folder)).size < 30_000, name);
});

test("SETTINGS-ALERTS-01: of several events within a second each of the two sounds plays once, none is silent, and one that cannot play is passed over", async t => {
  const played: string[] = [];
  const before = globalThis.Audio;
  class Quiet extends EventTarget {
    readonly src: string;
    constructor(src: string) { super(); this.src = src; }
    play(): Promise<void> {
      played.push(this.src.split("/").at(-1)!);
      if (this.src.includes("bell")) return Promise.reject(new Error("no device"));
      queueMicrotask(() => this.dispatchEvent(new Event("ended")));
      return Promise.resolve();
    }
  }
  globalThis.Audio = Quiet as unknown as typeof Audio;
  t.after(() => { globalThis.Audio = before; });
  for (const at of [10_000, 10_400, 10_900]) soundFor("done", "chime", at);
  soundFor("waits", "two-notes", 10_500);
  soundFor("done", "none", 12_000);
  soundFor("done", "bell", 12_100);
  await new Promise(resolve => setTimeout(resolve, 5));
  soundFor("done", "pop", 13_200);
  assert.deepEqual(played, ["chime.ogg", "two-notes.ogg", "bell.ogg", "pop.ogg"]);
});
