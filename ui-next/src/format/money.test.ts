import assert from "node:assert/strict";
import test from "node:test";
import { formatCost, formatPrice, underCent } from "./money";

test("PRIN-VOICE-02, PROVIDER-PRICE-01: a cost has two decimals, and a price as many as it has, two at least", () => {
  assert.deepEqual([0.42, 1.236, 3, 1234.5].map(formatCost), ["$0.42", "$1.24", "$3.00", "$1,234.50"]);
  assert.deepEqual([2, 0.25, 0.025, 12.5, 0.0003, 0].map(formatPrice), ["$2.00", "$0.25", "$0.025", "$12.50", "$0.0003", "$0.00"]);
  assert.deepEqual([0.00114, 0.0099, 0.01].map(underCent), [true, true, false]);
});
