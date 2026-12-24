import assert from "node:assert/strict";
import test from "node:test";
import { formatSize } from "./sizes";

// How a file's size reads (PRIN-VOICE-02): 640 KB, 2.4 MB: whole kilobytes below a megabyte, one decimal from a megabyte on.

test("PRIN-VOICE-02: sizes read 640 KB and 2.4 MB", () => {
  assert.equal(formatSize(640 * 1024), "640 KB");
  assert.equal(formatSize(2.4 * 1024 * 1024), "2.4 MB");
});

test("a size is rounded once, at the step it reads in: a pasted 40,000 characters read 39 KB, and nothing under a kilobyte reads 0 KB but an empty file", () => {
  assert.deepEqual([40_000, 1, 0, 1023 * 1024 + 900, 1024 * 1024, 12 * 1024 * 1024].map(formatSize), ["39 KB", "1 KB", "0 KB", "1.0 MB", "1.0 MB", "12.0 MB"]);
});

test("SETTINGS-TIME-01 c: a size from a gigabyte on reads so, never 1024 MB or 0.0 MB, and one that is missing or negative is unavailable", () => {
  assert.deepEqual([0, 1, 1_048_575, 1_048_576, 2_469_606_195, 1023.96 * 1024 * 1024].map(formatSize), ["0 KB", "1 KB", "1.0 MB", "1.0 MB", "2.3 GB", "1.0 GB"]);
  assert.deepEqual([-1, null, undefined, Number.NaN].map(formatSize), ["Unavailable", "Unavailable", "Unavailable", "Unavailable"]);
});
