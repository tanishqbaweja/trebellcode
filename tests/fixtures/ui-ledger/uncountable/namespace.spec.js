import * as fixtures from "./fixtures.js";

// Fixture: the test is declared on the test of a module imported whole, which the script cannot follow to Playwright's
// test.
fixtures.test("a test on a module's test the script cannot see", async () => {});
