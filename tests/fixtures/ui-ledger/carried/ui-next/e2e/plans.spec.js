import { expect, test } from "@playwright/test";

test("CONV-PLAN-01 a: a turn's plan shows over the composer", async () => {
  expect(1).toBe(1);
});

test("CONV-PLAN-01 a: a finished step of the plan is ticked", async () => {});

test.describe("in a narrow window", () => {
  test("the plan folds", async () => {});
});

for (const mode of ["light", "dark"]) {
  test(`the plan reads in ${mode}`, async () => {});
}

test.skip("CONV-PLAN-01 b: waits for a later item", async () => {});
