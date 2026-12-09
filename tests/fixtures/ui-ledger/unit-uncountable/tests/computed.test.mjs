import test from "node:test";

// Fixture: an import() of a computed name that holds ui/src may load a module of ui/src, which the script cannot name.
test("loads a module by a computed name", async () => {
  const name = "labels.js";
  await import(new URL("../ui/src/" + name, import.meta.url));
});
