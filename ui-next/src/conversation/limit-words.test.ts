import assert from "node:assert/strict";
import test from "node:test";
import { timesIn } from "../format/times";
import { limitWords } from "./limit-words";

// The sentences under a used-up allowance (CONV-LIMIT-01), in a fixed locale.
const now = new Date(2026, 11, 24, 12, 0).getTime();
const HOUR = 3_600_000;
const words = (windowMins: number | null, inMs: number | null, more: "self" | "owner" | null = null) =>
  limitWords({ windowMins, resetsAtMs: inMs === null ? null : now + inMs, more }, "Codex", now, timesIn("en-GB"));

test("CONV-LIMIT-01: a used-up allowance is named by its window, with the time it resets on the person's clock, and the day when that is not today", () => {
  assert.equal(words(300, 2.5 * HOUR), "The 5-hour limit is used up. It resets at 14:30.");
  assert.equal(words(10_080, 91 * HOUR), "The weekly limit is used up. It resets on Monday at 07:00.");
  assert.equal(words(43_200, 20 * 24 * HOUR), "The monthly limit is used up. It resets on 13 January at 12:00.");
  assert.deepEqual([words(1440, null), words(4320, null), words(90, null)], ["The daily limit is used up.", "The 3-day limit is used up.", "The 90-minute limit is used up."]);
});

test("CONV-LIMIT-01: it says who could go on sooner by adding credits, and nothing where nothing is known", () => {
  assert.equal(words(300, 2.5 * HOUR, "self"), "The 5-hour limit is used up. It resets at 14:30. With credits on your account Codex can go on sooner.");
  assert.equal(words(null, null, "owner"), "The owner of your workspace can add credits or raise the limit.");
  assert.equal(limitWords(undefined, "Codex", now), "");
});
