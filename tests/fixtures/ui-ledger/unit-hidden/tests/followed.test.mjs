import test from "node:test";
import * as nodeTest from "node:test";
import { label } from "../ui/src/labels.js";

// Fixture: a name declared to hold test, or the module's test member, is followed to node:test's test, and a member of
// test or of the module called by its name declares a test, a group or nothing, so the script sees every test here.
const it = test;
const alsoTest = nodeTest.test;
it("declared on a name that holds test", () => {});
alsoTest("declared on a name that holds the module's test", () => {});
test.skip("a skipped test", () => {});
nodeTest.describe("a group on the module", () => {
  test("in the module's group", () => {});
});
test("a plain test", () => {
  nodeTest.mock.fn();
  label(" a ");
});
