import { mergeTests } from "@playwright/test";
import { test as base } from "playwright/test";
import { test as greeted } from "./fixtures.js";

// A fixture module whose tests come about in two more ways: a test merged from two, exported as the module's default,
// and another module's test passed on under a name of its own.
const timed = base.extend({ startedAt: async ({}, use) => use(0) });
export default mergeTests(greeted, timed);
export { test as greetedTest } from "./fixtures.js";
