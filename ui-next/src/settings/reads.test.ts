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

test("SETTINGS-ERROR-01 b: what was read stays through the next read and through one that fails, which says why and how many failed one after the other", async () => {
  const { reads, asked, now } = played();
  assert.deepEqual(now(), { answer: null, readAt: null, reading: false, reason: null, failures: 0 });
  void reads.read();
  assert.deepEqual([now().answer, now().reading], [null, true], "nothing stands for what was not read yet");
  await asked[0]!.answer("three");
  assert.deepEqual(now(), { answer: "three", readAt: 1, reading: false, reason: null, failures: 0 });
  void reads.read();
  assert.deepEqual([now().answer, now().reading], ["three", true]);
  await asked[1]!.fail("locked");
  assert.deepEqual(now(), { answer: "three", readAt: 1, reading: false, reason: "locked", failures: 1 });
  void reads.read();
  assert.equal(now().reason, "locked", "the reason stays while it is read again");
  await asked[2]!.fail("locked");
  assert.equal(now().failures, 2);
  void reads.read();
  await asked[3]!.answer("four");
  assert.deepEqual(now(), { answer: "four", readAt: 2, reading: false, reason: null, failures: 0 });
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
