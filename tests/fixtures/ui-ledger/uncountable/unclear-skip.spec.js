import { test } from "@playwright/test";
import { title, body } from "./cases.js";

// Fixture: a test.skip call whose file does not show whether it gets a title and a body, which declare a test, or a
// condition and a reason, which mark the tests around it.
test.skip(title, body);
test("a plain test beside it", async () => {});
