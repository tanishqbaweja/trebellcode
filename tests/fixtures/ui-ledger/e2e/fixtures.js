import { test as base } from "@playwright/test";

// A local fixture module, Playwright's usual way to share fixtures: a spec imports this test instead of Playwright's own,
// and the script follows the import to find the spec's tests. The module declares no test itself.
export const test = base.extend({ greeting: async ({}, use) => use("hello") });
