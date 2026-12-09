import { readFileSync } from "node:fs";
import test from "node:test";

// Fixture: a test file that reads a file of ui/src as text imports no module of it, so it is not one of the suite's.
test("reads ui/src as text", () => {
  readFileSync(new URL("../ui/src/labels.js", import.meta.url), "utf8");
});
