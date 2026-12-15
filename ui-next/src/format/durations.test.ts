import assert from "node:assert/strict";
import test from "node:test";
import { clockText, durationText } from "./durations";

// How times read (PRIN-VOICE-02): a running clock, and a finished duration.

test("PRIN-VOICE-02 a: running times of 42,000 ms, 725,000 ms and 3,729,000 ms read 0:42, 12:05 and 1:02:09", () => {
  assert.equal(clockText(42_000), "0:42");
  assert.equal(clockText(725_000), "12:05");
  assert.equal(clockText(3_729_000), "1:02:09");
  // A clock reads whole seconds, and never below 0:00.
  assert.equal(clockText(999), "0:00");
  assert.equal(clockText(3_000), "0:03");
  assert.equal(clockText(-2_000), "0:00");
  assert.equal(clockText(Number.NaN), "0:00");
});

test("PRIN-VOICE-02 b: finished durations of 400 ms, 42,000 ms, 184,000 ms and 3,725,000 ms read Under 1s where it stands alone, 42s, 3m 4s and 1h 2m", () => {
  // strings.md writes "under 1s"; the string module writes it with a capital, as the strings check takes every string as a sentence starts.
  // Inside a sentence it reads "under 1s": a fold line of under a second is a sentence of its own (lines.test.ts, CONV-FOLD-01).
  assert.equal(durationText(400), "Under 1s");
  assert.equal(durationText(42_000), "42s");
  assert.equal(durationText(184_000), "3m 4s");
  assert.equal(durationText(3_725_000), "1h 2m");
  // The forms with nothing over, and CONV-FOLD-01's 184,310 ms.
  assert.equal(durationText(120_000), "2m");
  assert.equal(durationText(7_200_000), "2h");
  assert.equal(durationText(184_310), "3m 4s");
  assert.equal(durationText(52_000), "52s");
  assert.equal(durationText(4_200), "4s");
});
