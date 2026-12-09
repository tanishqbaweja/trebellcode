import test from "node:test";
import { turnLabel } from "./support/ui-helpers.mjs";

// Fixture: a file that reaches ui/src through a helper module of tests/ is listed, with the module the helper imports.
test("reaches ui/src through a helper", () => {
  turnLabel(1);
});
