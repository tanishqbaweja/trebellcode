import test from "node:test";
import { label } from "../ui/src/labels.js";

// Fixture: a subtest, declared on the test context or by a test() called while a test runs, is not counted, so the file
// cannot be counted in full, though its three top-level tests are.
test("declares a subtest on its context", async (t) => {
  await t.test("a subtest", () => {});
});
test("declares a test while it runs", async () => {
  test("a test inside a test", () => {});
});
test("a plain test beside them", () => {
  label(" a ");
});
