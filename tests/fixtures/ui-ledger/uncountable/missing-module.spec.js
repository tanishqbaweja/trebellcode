import { test } from "./no-such-fixtures.js";

// Fixture: the test comes from a module that is not there.
test("a test on a test from a missing module", async () => {});
