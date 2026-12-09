import { test } from "@playwright/test";

// Counting rule: a loop's list is found by its name in the scope the loop runs in, as the file runs it: a list declared
// again in an inner scope hides the outer one there, and a name that holds no list the file writes out (a parameter
// here) leaves the passes unknown.
const MODES = ["dark", "light"];
test.describe("one mode only", () => {
  const MODES = ["dark"];
  for (const mode of MODES) test(`draws in ${mode}`, async () => {});
});
test.describe("both modes", () => {
  for (const mode of MODES) test(`fits in ${mode}`, async () => {});
});
function declareModes(MODES) {
  for (const mode of MODES) test(`follows the passed ${mode}`, async () => {});
}
declareModes(["system"]);
