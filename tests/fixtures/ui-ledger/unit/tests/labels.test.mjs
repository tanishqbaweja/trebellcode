import test, { after, describe, it, suite } from "node:test";
import * as nodeTest from "node:test";
import Card from "../ui/src/components/Card.jsx";
import { label } from "../ui/src/labels.js";

// Counting rule for node:test: test() and it() under any name declare a test, also as .skip, .todo and .only, and
// describe() and suite() make groups. The skip and todo options and the test context's t.skip() and t.todo() only mark
// the test. Hooks declare none.
after(() => {});
test("a plain test", () => {});
test.skip("a skipped test", () => {});
test.todo("a todo test");
test.only("an only test", () => {});
test("skipped by its option", { skip: "not on this machine" }, () => {});
test("skipped when a condition holds", { skip: process.platform !== "win32" && "lays out Windows folders" }, () => {});
test("not skipped by a false option", { skip: false }, () => {});
test("skips itself", (t) => {
  t.skip("always");
});
test("skips itself when told to", (t) => {
  if (process.env.FIXTURE_FLAG) t.skip("told to");
});
test("marks itself todo", (t) => {
  t.todo();
});
test(function namedAfterItsBody() {});
test({ timeout: 10 }, () => {});
it("declared with it", () => {});
nodeTest.test("declared through the namespace", () => {});
test.it("declared through the default export's it", () => {});

describe("a group", () => {
  it("in the group", () => {});
  describe("an inner group", () => {
    test("in the inner group", () => {});
  });
});
describe.skip("a skipped group", () => {
  it("skipped with its group", () => {});
});
suite("a suite with options", { todo: true }, () => {
  test("marked by its suite's option", () => {});
});
test.describe("a group on the default export", () => {
  test("in the default export's group", () => {});
});

for (const mode of ["dark", "light"]) {
  test(`draws in ${mode}`, () => {
    label(mode);
    Card();
  });
}
