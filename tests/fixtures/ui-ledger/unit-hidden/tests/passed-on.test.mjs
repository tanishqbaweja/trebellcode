import test from "node:test";
import { label } from "../ui/src/labels.js";
import { declareCases } from "./support/cases.mjs";

// Fixture: test passed to a helper module's function and to a function of the file declares tests the script cannot see.
test("a test of its own", () => {
  label(" a ");
});
declareCases(test);
function declareHere(declare) {
  declare("a test a function of the file declares", () => {});
}
declareHere(test);
