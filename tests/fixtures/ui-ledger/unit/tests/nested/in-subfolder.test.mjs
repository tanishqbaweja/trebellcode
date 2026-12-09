import test from "node:test";
import { label } from "../../ui/src/labels.js";

// Fixture: package.json's test script runs tests/*.test.mjs only, so a test file in a subfolder of tests/ is not listed.
test("in a subfolder", () => {
  label(" a ");
});
