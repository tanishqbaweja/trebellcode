import test from "node:test";

// A helper module of tests/ that declares a test: every test file that calls it gets the test.
export function declareCases() {
  test("a shared case", () => {});
}
