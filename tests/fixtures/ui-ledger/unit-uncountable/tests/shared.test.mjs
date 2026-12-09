import test from "node:test";
import { label } from "../ui/src/labels.js";
import { declareCases } from "./support/shared-cases.mjs";

// Fixture: the helper module's test runs in this file, which the script does not follow, so the helper is named instead.
declareCases();
test("a test of its own", () => {
  label(" a ");
});
