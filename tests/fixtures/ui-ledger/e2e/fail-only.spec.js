import { test } from "@playwright/test";

// Counting rule: test.fail.only always declares a test, whatever its body is written as.
async function body() {}
test.fail.only("an only test expected to fail, its body a named function", body);
