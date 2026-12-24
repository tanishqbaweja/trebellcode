# Fixture ledger with every fault the check reports in the spec items and the new tests

| id | area | behaviour | classic sources | spec item | new test | milestone | status |
|---|---|---|---|---|---|---|---|
| LEDGER-FIX-1 | fixture | An item that is no heading, and one that a chapter only names. | no test: tests/turn-plan.test.mjs:1 | CONV-NONE-01, CONV-NAMED-01 | tests/turn-plan.test.mjs "a plan is no step of its turn" | M1 | keep |
| LEDGER-FIX-2 | fixture | An item the spec dropped. | no test: tests/turn-plan.test.mjs:1 | CONV-OLD-01 | tests/turn-plan.test.mjs "a plan is no step of its turn" | M1 | keep |
| LEDGER-FIX-3 | fixture | Words where an id belongs. | no test: tests/turn-plan.test.mjs:1 | CONV-PLAN-01 (later) | tests/turn-plan.test.mjs "a plan is no step of its turn" | M1 | keep |
| LEDGER-FIX-4 | fixture | A file that is not there, and one of the classic suite. | no test: tests/turn-plan.test.mjs:1 | CONV-PLAN-01 | ui-next/e2e/missing.spec.js "anything"; ui/e2e/plans.spec.js "anything" | M1 | keep |
| LEDGER-FIX-5 | fixture | A title no test has, and a start two titles share. | no test: tests/turn-plan.test.mjs:1 | CONV-PLAN-01 | ui-next/e2e/plans.spec.js "a plan nobody shows", "CONV-PLAN-01 a:"… | M1 | keep |
| LEDGER-FIX-6 | fixture | A whole file with the wrong count. | no test: tests/turn-plan.test.mjs:1 | CONV-PLAN-01 | tests/turn-plan.test.mjs (all 3) | M1 | keep |
| LEDGER-FIX-7 | fixture | Tests that never run. | no test: tests/turn-plan.test.mjs:1 | CONV-PLAN-01 | ui-next/e2e/plans.spec.js "CONV-PLAN-01 b: waits for a later item"; ui-next/src/composer/choices.test.ts "a level still to come" | M1 | keep |
| LEDGER-FIX-8 | fixture | A file with no title, before one with a title. | no test: tests/turn-plan.test.mjs:1 | CONV-PLAN-01 | ui-next/e2e/plans.spec.js; tests/turn-plan.test.mjs "a plan is no step of its turn" | M1 | keep |
| LEDGER-FIX-9 | fixture | Words beside a file, as the first rows had them. | no test: tests/turn-plan.test.mjs:1 | CONV-PLAN-01 | `ui-next/e2e/plans.spec.js` (a, the plan) | M1 | keep |
| LEDGER-FIX-10 | fixture | Lines of a file where a test belongs. | no test: tests/turn-plan.test.mjs:1 | CONV-PLAN-01 | no test: tests/turn-plan.test.mjs:1 | M1 | keep |
| LEDGER-FIX-11 | fixture | A row that holds. | no test: tests/turn-plan.test.mjs:1 | CONV-PLAN-01 | tests/turn-plan.test.mjs "a plan is no step of its turn" | M1 | keep |
