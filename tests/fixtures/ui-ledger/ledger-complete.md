# Fixture ledger that cites every test of the fixture suite

Rows cite tests in each form the script reads: an exact title, a title's start, a describe path, a whole file, and
titles that need escapes.

## Declarations

| id | area | behaviour | classic sources | spec item | new test | milestone | status |
|---|---|---|---|---|---|---|---|
| LEDGER-FIX-1 | fixture | Plain declarations, cited as a whole file. | plain.spec.js (all 5) |  |  | M1 | keep |
| LEDGER-FIX-2 | fixture | Nested groups and a subfolder. | groups.spec.js "outer group › in the outer group", "in the inner group"; nested/deep.spec.js "a test in a subfolder" |  |  | M1 | keep |
| LEDGER-FIX-3 | fixture | Serial, parallel, configured and nameless groups. | groups.spec.js "first in order", "second in order", "runs beside"…, "in the configured group", "in a group with no title" |  |  | M1 | keep |
| LEDGER-FIX-4 | fixture | Skipped groups and one title in two groups. | groups.spec.js "skipped with its group", "fixme with its group", "same titles › twice the same title", "other titles › twice"… |  |  | M1 | keep |
| LEDGER-FIX-5 | fixture | Declared skip, fixme and fail. | modifiers.spec.js "a skipped test", "a skipped test with"…, "a test to fix", "a test expected to fail" |  |  | M1 | keep |
| LEDGER-FIX-6 | fixture | Tests a condition marks. | modifiers.spec.js "marked by its group's condition", "skips itself when told to", "a group whose hook skips › skipped by its group's hook"; windows-only.spec.js (all 2) |  |  | M1 | keep |

Text between the tables ends the first one.

## Parameterised and special titles

| id | area | behaviour | classic sources | spec item | new test | milestone | status |
|---|---|---|---|---|---|---|---|
| LEDGER-FIX-7 | fixture | Loops over written lists. | loops.spec.js "follows the ${mode} mode", "fits ${width} wide in ${mode}", "pass ${pass}", "the ${name} case", "the ${name} size"…, "a key ${key}", "spread list ${mode}" |  |  | M2 | keep |
| LEDGER-FIX-8 | fixture | A group in a loop and lists built at run time. | loops.spec.js "in ${mode} mode › draws the header", "draws the footer", "a case read at run time: ${item}", "round ${round}" |  |  | M2 | keep |
| LEDGER-FIX-9 | fixture | Helpers and conditional declarations. | helpers.spec.js (all 6) |  |  | M2 | keep |
| LEDGER-FIX-10 | fixture | Tests on other names for Playwright's test. | bindings.spec.js "declared on the imported test", "declared on an extended test", "declared through the namespace" |  |  | M2 | keep |
| LEDGER-FIX-11 | fixture | Titles with quotes, a pipe, a backtick, ellipses and markdown marks. | titles.spec.js "the \"Files \| Changes\" switch agrees with the tabs", "Ctrl+\` opens the terminal", "says Sending… until"…, "ends with an ellipsis…", "a \*starred\* and \_underscored\_ word" |  |  | M5 | keep |
| LEDGER-FIX-12 | fixture | A test may pin two behaviours, and three dots mark a title's start as well. | titles.spec.js "Ctrl+\` opens"... |  |  | M5 | drop: the fixture shows a second citation |

## Imports, named bodies, helpers and scopes

| id | area | behaviour | classic sources | spec item | new test | milestone | status |
|---|---|---|---|---|---|---|---|
| LEDGER-FIX-13 | fixture | Tests on Playwright's test from its default export, playwright/test and local fixture modules. | imports.spec.js (all 6) |  |  | M2 | keep |
| LEDGER-FIX-14 | fixture | Skip, fixme and fail with a named body, and a condition beside them. | named-bodies.spec.js (all 6); fail-only.spec.js "an only test expected to fail"… |  |  | M2 | keep |
| LEDGER-FIX-15 | fixture | Helpers' tests under the describe path of their calls, or of none. | helper-paths.spec.js "group A › the ${name} case", "group B › group for ${name} › inner ${name}", "declared from two groups", "passed ${name}", "declared in an object's method" |  |  | M2 | keep |
| LEDGER-FIX-16 | fixture | Loop lists found through the scopes around the loop. | scopes.spec.js "one mode only › draws in ${mode}", "fits in ${mode}", "follows the passed ${mode}" |  |  | M2 | keep |
