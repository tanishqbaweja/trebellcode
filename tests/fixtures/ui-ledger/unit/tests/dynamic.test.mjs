import test from "node:test";

// Fixture: a file that imports its module of ui/src only by import() of a path written out is listed too.
test("loads its module when it runs", async () => {
  const { label } = await import("../ui/src/labels.js");
  label(" a ");
});
