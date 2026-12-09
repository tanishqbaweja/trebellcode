import { test } from "@playwright/test";
import { sharedSetup } from "./support.js";

// Counting rule: test.skip, test.fixme and test.fail(title, body) declare a test also when the body is a function's
// name, a member or an import, since Playwright checks only as the file runs that the body is a function; a condition
// beside them, its reason a constant the script reads as a string, marks only the scope it sits in.
async function body() {}
const cases = { body };
const REASON = "waits for a fix";
test.skip("a skipped test whose body is a named function", body);
test.fixme("a fixme test whose body is an imported function", sharedSetup);
test.fail("a failing test whose body is a member", cases.body);
test.skip("a skipped test with details and a named body", { tag: "@later" }, body);
test.describe("a group with a condition and a named reason", () => {
  test.fixme(process.env.FIXTURE_FLAG, REASON);
  test("marked by its group's condition", body);
});
test("a plain test beside them", body);
