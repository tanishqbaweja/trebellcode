import assert from "node:assert/strict";
import test from "node:test";
import { formatTokens } from "./tokens";

// How a count of tokens reads (PRIN-VOICE-02): one decimal below 100k, none from 100k to 1M, one from 1M on.

test("PRIN-VOICE-02 c: 950, 18,240, 412,000 and 1,234,000 tokens read 950, 18.2k, 412k and 1.2M", () => {
  assert.deepEqual([950, 18_240, 412_000, 1_234_000].map(formatTokens), ["950", "18.2k", "412k", "1.2M"]);
});

test("a count is rounded once, at the step it reads in, and nothing that is not a count reads below 0", () => {
  assert.deepEqual([3_200, 1_000, 99_949, 99_960, 999_400, 999_600, 0, -4, Number.NaN].map(formatTokens), ["3.2k", "1.0k", "99.9k", "100k", "999k", "1.0M", "0", "0", "0"]);
});
