import test from "node:test";

// Fixture: a file that loads its module of ui/src only by an import() of a name holding the module's path may load a
// module of ui/src that the script cannot name.
const target = new URL("../ui/src/labels.js", import.meta.url);
test("loads its module through a name", async () => {
  const { label } = await import(target);
  label(" a ");
});
