import assert from "node:assert/strict";
import test from "node:test";
import { createReads } from "./reads";

// What a section reads for itself (SETTINGS-ERROR-01): the answers are played by hand.
function played() {
  const asked: { answer(value: string): Promise<void>; fail(reason: string): Promise<void> }[] = [];
  let at = 0;
  const settle = async (): Promise<void> => { for (let turn = 0; turn < 6; turn++) await Promise.resolve(); };
  const reads = createReads(() => new Promise<string>((resolve, reject) => {
    asked.push({ answer: async value => { resolve(value); await settle(); }, fail: async reason => { reject(new Error(reason)); await settle(); } });
  }), () => ++at);
  return { reads, asked, now: () => reads.store.getState() };
}

test("SETTINGS-ERROR-01 b: what was read stays with when it was read through the next read and through one that fails, which says why until one works", async () => {
  const { reads, asked, now } = played();
  assert.deepEqual(now(), { answer: null, reading: false, readAtMs: null, failed: null });
  void reads.read();
  assert.deepEqual([now().answer, now().reading], [null, true], "nothing stands for what was not read yet");
  await asked[0]!.answer("three");
  assert.deepEqual(now(), { answer: "three", reading: false, readAtMs: 1, failed: null });
  void reads.read();
  assert.deepEqual([now().answer, now().reading], ["three", true]);
  await asked[1]!.fail("locked");
  assert.deepEqual(now(), { answer: "three", reading: false, readAtMs: 1, failed: "locked" });
  void reads.read();
  assert.deepEqual([now().failed, now().reading], ["locked", true], "the reason stays while it is read again");
  await asked[2]!.fail("gone");
  assert.deepEqual(now(), { answer: "three", reading: false, readAtMs: 1, failed: "gone" });
  void reads.read();
  await asked[3]!.answer("four");
  assert.deepEqual(now(), { answer: "four", reading: false, readAtMs: 2, failed: null });
});

test("SETTINGS-ERROR-01: a read asked for while one is on its way goes once more after it, whatever number of times it was asked for", async () => {
  const { reads, asked, now } = played();
  const first = reads.read();
  for (let more = 0; more < 3; more++) assert.equal(reads.read(), first);
  await asked[0]!.answer("before");
  assert.deepEqual([asked.length, now().answer, now().reading], [2, "before", true]);
  await asked[1]!.answer("after");
  await first;
  assert.deepEqual([asked.length, now().answer, now().reading], [2, "after", false]);
});

test("USAGE-WINDOW-01 d: a read that asks for another thing gives up the one on its way, whose answer never lands, and a question that stays keeps every answer", async () => {
  const { reads, asked, now } = played();
  void reads.anew();
  await asked[0]!.answer("30 days");
  void reads.anew();
  const last = reads.anew();
  await asked[1]!.answer("90 days");
  assert.deepEqual([asked.length, now().answer, now().reading], [3, "30 days", true], "the first of two answers is of a question given up");
  await asked[2]!.answer("7 days");
  await last;
  assert.deepEqual([now().answer, now().reading, now().failed], ["7 days", false, null]);
  void reads.anew();
  const gone = reads.anew();
  await asked[3]!.fail("aborted");
  await asked[4]!.answer("1 year");
  await gone;
  assert.deepEqual([now().answer, now().failed], ["1 year", null], "giving up is no failure");
});
