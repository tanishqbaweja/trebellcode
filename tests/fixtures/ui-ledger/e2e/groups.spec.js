import { test } from "@playwright/test";

// Counting rule: describe groups are not tests; their titles make each test's describe path.
test.describe("outer group", () => {
  test("in the outer group", async () => {});
  test.describe("inner group", () => {
    test("in the inner group", async () => {});
  });
});
test.describe.serial("a serial group", () => {
  test("first in order", async () => {});
  test("second in order", async () => {});
});
test.describe.parallel("a parallel group", () => {
  test("runs beside the others", async () => {});
});
test.describe("a group made serial by configure", () => {
  test.describe.configure({ mode: "serial" });
  test("in the configured group", async () => {});
});
test.describe(() => {
  test("in a group with no title", async () => {});
});
test.describe.skip("a skipped group", () => {
  test("skipped with its group", async () => {});
});
test.describe.fixme("a fixme group", () => {
  test("fixme with its group", async () => {});
});
test.describe("same titles", () => {
  test("twice the same title", async () => {});
});
test.describe("other titles", () => {
  test("twice the same title", async () => {});
});
