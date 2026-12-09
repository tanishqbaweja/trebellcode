import { label } from "../ui/src/labels.js";
import test from "./support/wrapper.mjs";

// Fixture: the test comes from a module the script cannot follow to node:test's test, so the script sees no test here.
test("a test on a wrapper the script cannot follow", () => {
  label(" a ");
});
