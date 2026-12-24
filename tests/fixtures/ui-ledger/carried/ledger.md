# Fixture ledger whose new side holds: a row carried in full, one that waits for its test and one that waits for both

| id | area | behaviour | classic sources | spec item | new test | milestone | status |
|---|---|---|---|---|---|---|---|
| LEDGER-FIX-1 | fixture | A turn shows its plan. | no test: tests/turn-plan.test.mjs:3 | CONV-PLAN-01, WIRE-PLAN-01 | ui-next/e2e/plans.spec.js "CONV-PLAN-01 a: a turn's plan shows"…, "in a narrow window › the plan folds", "the plan reads in ${mode}"; `ui-next/src/composer/choices.test.ts` "a level the model lost"…; tests/turn-plan.test.mjs (all 2) | M1 | keep |
| LEDGER-FIX-2 | fixture | A second row the server's test pins. | no test: tests/turn-plan.test.mjs:4 | WIRE-PLAN-01 | tests/turn-plan.test.mjs "a plan is no step of its turn" | M1 | keep |
| LEDGER-FIX-3 | fixture | A row that names its spec item and still waits for its test, with a behaviour long enough that the list cuts it at a word near its hundredth character. | no test: tests/turn-plan.test.mjs:1 | CONV-PLAN-01 |  | M2 | keep |
| LEDGER-FIX-4 | fixture | A row that names neither. | no test: tests/turn-plan.test.mjs:1 |  |  | M2 | keep |
| LEDGER-FIX-5 | fixture | A dropped row, which the new UI never carries. | no test: tests/turn-plan.test.mjs:1 |  |  | M1 | drop: the fixture shows a dropped row |
