import { test } from "@playwright/test";

// Counting rule: test.skip, test.fixme and test.fail with a title and a body declare a test; with a condition, a fixture
// callback or nothing, they only mark the group or test they sit in.
test.skip("a skipped test", async () => {});
test.fixme("a test to fix", async () => {});
test.fail("a test expected to fail", async () => {});
test.skip("a skipped test with details", { annotation: { type: "issue", description: "none" } }, async () => {});
test.describe("a group with a condition", () => {
  test.fixme(({ browserName }) => browserName === "webkit", "broken on webkit");
  test("marked by its group's condition", async () => {});
});
test("skips itself when told to", async () => {
  test.skip(!process.env.FIXTURE_FLAG, "needs the flag");
  test.slow();
});
test.describe("a group whose hook skips", () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(testInfo.retry > 0, "no retries");
  });
  test("skipped by its group's hook", async () => {});
});
