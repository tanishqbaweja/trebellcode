import { test } from "@playwright/test";

// A helper module that declares a test: every spec that calls it gets the test, which the ledger script cannot follow.
export function sharedCase() {
  test("declared in a helper module", async () => {});
}
