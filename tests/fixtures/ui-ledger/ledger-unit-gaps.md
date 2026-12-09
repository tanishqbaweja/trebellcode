# Fixture ledger with every fault the check reports in the unit suite and in the sources of rows no test pins

| id | area | behaviour | classic sources | spec item | new test | milestone | status |
|---|---|---|---|---|---|---|---|
| LEDGER-FIX-1 | fixture | Cites one unit test of many. | tests/labels.test.mjs "a plain test" |  |  | M1 | keep |
| LEDGER-FIX-2 | fixture | A row that names no source. |  |  |  | M1 | keep |
| LEDGER-FIX-3 | fixture | A file that is not there. | no test: ui/src/missing.js:1 |  |  | M1 | keep |
| LEDGER-FIX-4 | fixture | Lines past the file's end. | no test: ui/src/labels.js:3-40 |  |  | M1 | keep |
| LEDGER-FIX-5 | fixture | Lines that run backwards. | no test: ui/src/labels.js:3-2 |  |  | M1 | keep |
| LEDGER-FIX-6 | fixture | A file outside the repository. | no test: ../ledger-unit.md:1 |  |  | M1 | keep |
| LEDGER-FIX-7 | fixture | No test with nothing after it. | no test: |  |  | M1 | keep |
| LEDGER-FIX-8 | fixture | Tests and no test in one cell. | tests/dynamic.test.mjs (all 1); no test: ui/src/labels.js:1 |  |  | M1 | keep |
| LEDGER-FIX-9 | fixture | A test file the suite does not list. | tests/server-only.test.mjs "a server test" |  |  | M1 | keep |
| LEDGER-FIX-10 | fixture | Line zero. | no test: ui/src/labels.js:0 |  |  | M1 | keep |
