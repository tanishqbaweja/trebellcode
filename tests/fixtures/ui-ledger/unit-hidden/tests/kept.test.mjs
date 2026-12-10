import test from "node:test";
import * as nodeTest from "node:test";
import { label } from "../ui/src/labels.js";

// Fixture: test kept in an object, a member of it kept in a variable, test assigned to a name after its declaration, the
// module returned from a function and test as a parameter's default each declare a test the script cannot see.
const runner = { declare: test };
runner.declare("declared through an object", () => {});
const skip = test.skip;
skip("declared through a kept member", () => {});
let later;
later = test;
later("declared through a name assigned later", () => {});
function runnerModule() {
  return nodeTest;
}
runnerModule().test("declared through a returned module", () => {});
function declareWithDefault(declare = test) {
  declare("declared through a parameter's default", () => {});
}
declareWithDefault();
test("a plain test", () => {
  label(" a ");
});
