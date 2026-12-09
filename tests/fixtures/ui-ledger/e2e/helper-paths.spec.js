import { test } from "@playwright/test";

// Counting rule: a test declared in a helper function takes the describe path of the helper's calls, as Playwright does,
// also through a helper that calls it; when the calls sit in different groups, or the helper may run anywhere (passed
// on, or an object's method), its describe path is unknown.
function declareCase(name) {
  test(`the ${name} case`, async () => {});
}
function declareInner(name) {
  test(`inner ${name}`, async () => {});
}
function declareGroup(name) {
  test.describe(`group for ${name}`, () => {
    declareInner(name);
  });
}
const declareTwice = () => {
  test("declared from two groups", async () => {});
};
function declarePassed(name) {
  test(`passed ${name}`, async () => {});
}
const helpers = {
  declareFromObject() {
    test("declared in an object's method", async () => {});
  },
};
test.describe("group A", () => {
  declareCase("alpha");
  declareTwice();
});
test.describe.skip("group B", () => {
  declareGroup("beta");
  declareGroup("gamma");
});
test.describe("group C", () => {
  declareTwice();
  helpers.declareFromObject();
});
["x", "y"].forEach(declarePassed);
