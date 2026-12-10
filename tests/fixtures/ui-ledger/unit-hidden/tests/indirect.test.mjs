import test from "node:test";
import { label } from "../ui/src/labels.js";

// Fixture: a member of test picked by a computed key, and test called through call, declare tests the script cannot read.
test[process.env.FIXTURE_FLAG ? "skip" : "only"]("picked by a computed key", () => {});
test.call(undefined, "called through call", () => {});
test("a plain test beside them", () => {
  label(" a ");
});
