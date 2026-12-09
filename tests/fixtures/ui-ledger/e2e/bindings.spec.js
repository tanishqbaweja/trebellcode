import { test as base } from "@playwright/test";
import * as playwright from "@playwright/test";

// Counting rule: tests are found by what the file binds to Playwright's test, whatever its name, and an extended test
// declares tests too; a call of anything else is no test.
const test = base.extend({ fixture: async ({}, use) => use(1) });
const it = (title) => title;
base("declared on the imported test", async () => {});
test("declared on an extended test", async () => {});
playwright.test("declared through the namespace", async () => {});
it("not a Playwright test");
