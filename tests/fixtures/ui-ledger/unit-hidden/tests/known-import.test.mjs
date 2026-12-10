import test from "node:test";
import { label } from "../ui/src/labels.js";

// Fixture: a file that imports a module of ui/src by a path written out is one of the suite's whatever else it loads, so
// an import() of a path it is given hides none of its tests; one of a name that holds a path of ui/src is a module of
// ui/src the script cannot name.
async function load(path) {
  return import(path);
}
const other = "../ui/src/" + "labels.js";
test("imports one module by its path and loads others", async () => {
  label(" a ");
  await load("node:path");
  await import(other);
});
