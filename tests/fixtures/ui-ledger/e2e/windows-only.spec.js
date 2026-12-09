import { test } from "@playwright/test";

// Counting rule: a condition at the top of a file marks every test of the file and declares none.
test.skip(process.platform !== "win32", "lays out Windows folders");
test("first Windows test", async () => {});
test("second Windows test", async () => {});
