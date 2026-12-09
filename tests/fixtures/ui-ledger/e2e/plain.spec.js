import { test } from "@playwright/test";

// Counting rule: a test(), test.only() or a test with a details object outside any loop or helper is one declared test
// and one test in a run, whatever its title is built from. Hooks, steps and test.use declare no test.
test.beforeEach(async () => {});
test.use({ viewport: { width: 800, height: 600 } });
test("a plain title", async () => {
  test.setTimeout(10_000);
  await test.step("a step is no test", async () => {});
});
test.only("an only test", async () => {});
test(`a template title with no loop ${1 + 1}`, async () => {});
test("a title " + "joined with plus", async () => {});
test("a test with details", { tag: "@slow" }, async () => {});
test.afterAll(async () => {});
