import { test as base } from "@playwright/test";
import { withRetries } from "./wrappers.js";

// A fixture module whose test is made by a function of its own, which the script does not follow, so a spec that takes
// its test from here has tests the script cannot see.
export const test = withRetries(base);
