import test from "node:test";

// Fixture: a file that imports no module of ui/src by a path written out and loads a module by an import() of a path it
// is given may belong to the suite, which the script cannot tell.
async function load(path) {
  return import(path);
}
test("loads a module it is given", async () => {
  await load("./elsewhere.mjs");
});
