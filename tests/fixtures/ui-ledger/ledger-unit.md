# Fixture ledger that cites every test of the unit fixture suite and names the lines of rows no test pins

| id | area | behaviour | classic sources | spec item | new test | milestone | status |
|---|---|---|---|---|---|---|---|
| LEDGER-FIX-1 | fixture | Plain, skipped, todo and only tests. | tests/labels.test.mjs "a plain test", "a skipped test", "a todo test", "an only test" |  |  | M1 | keep |
| LEDGER-FIX-2 | fixture | Tests their options or their context mark. | tests/labels.test.mjs "skipped by its option", "skipped when a condition"…, "not skipped by a false option", "skips itself", "skips itself when told to", "marks itself todo" |  |  | M1 | keep |
| LEDGER-FIX-3 | fixture | Titles taken from the body, and other names for the test. | tests/labels.test.mjs "namedAfterItsBody", "\<anonymous\>", "declared with it", "declared through the namespace", "declared through the default export's it" |  |  | M1 | keep |
| LEDGER-FIX-4 | fixture | Groups, one cited with its describe path. | tests/labels.test.mjs "a group › in the group", "in the inner group", "skipped with its group", "marked by its suite's option", "in the default export's group" |  |  | M2 | keep |
| LEDGER-FIX-5 | fixture | A loop, an import() and a helper module. | tests/labels.test.mjs "draws in ${mode}"; tests/dynamic.test.mjs (all 1); tests/through-helper.test.mjs (all 1) |  |  | M2 | keep |
| LEDGER-FIX-6 | fixture | A behaviour no test pins, from lines of two files. | no test: ui/src/labels.js:2-4, ui/src/components/Card.jsx:2 |  |  | M2 | keep |
| LEDGER-FIX-7 | fixture | Another, its source in backticks. | no test: `ui/src/turns.js:2` |  |  | M3 | keep |
