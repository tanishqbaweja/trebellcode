import playwrightTest from "@playwright/test";
import { test as entryTest } from "playwright/test";
import { test } from "./fixtures.js";
import mergedTest, { greetedTest } from "./more-fixtures.js";

// Counting rule: tests are found on Playwright's test however a spec gets it: as @playwright/test's default export, from
// playwright/test, or from a local module that exports it or a test made from it, also through a re-export.
playwrightTest("declared on the default import", async () => {});
entryTest("declared through the playwright/test entry", async () => {});
test("declared on a local fixture module's test", async () => {});
test.describe("a group on the fixture's test", () => {
  test("in a group on the fixture's test", async () => {});
});
mergedTest("declared on a merged test exported as a default", async () => {});
greetedTest("declared on a test passed on by a re-export", async () => {});
