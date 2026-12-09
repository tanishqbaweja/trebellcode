import { test } from "@playwright/test";
import { test as wrapped } from "./fixtures.js";

// Fixture: the second test is declared on a test from a module the script cannot follow to Playwright's test, so the
// file's tests cannot all be counted, though the first one is.
test("a test the script sees", async () => {});
wrapped("a test on a wrapped test the script cannot see", async () => {});
