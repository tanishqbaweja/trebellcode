import { test } from "@playwright/test";

// Counting rule: a test declared in a helper function is one declared test, and in a run one test per call of the
// helper outside test bodies; a test declared under a condition is one declared test, marked conditional.
function declareCase(name) {
  test(`the ${name} case works`, async () => {});
}
const declareTwo = (name) => {
  test(`${name} first`, async () => {});
  test(`${name} second`, async () => {});
};
declareCase("alpha");
declareCase("beta");
for (const name of ["gamma", "delta"]) declareTwo(name);
withSetup(() => {
  test("inside a callback the script cannot count", async () => {});
});
if (process.env.EXTRA) test("declared only when EXTRA is set", async () => {});
process.env.MORE && test("declared only when MORE is set", async () => {});
function withSetup(callback) {
  callback();
}
