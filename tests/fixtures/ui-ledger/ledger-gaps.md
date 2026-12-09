# Fixture ledger with every kind of fault the check reports

| id | area | behaviour | classic sources | spec item | new test | milestone | status |
|---|---|---|---|---|---|---|---|
| LEDGER-FIX-1 | fixture | A real title and one that does not exist. | plain.spec.js "a plain title", "a title that does not exist" |  |  | M1 | keep |
| LEDGER-FIX-2 | fixture | A start that two titles share. | modifiers.spec.js "a skipped test"… |  |  | M1 | keep |
| LEDGER-FIX-3 | fixture | A whole file with the wrong count. | groups.spec.js (all 3) |  |  | M1 | keep |
| LEDGER-FIX-4 | fixture | A spec file the suite does not have. | missing.spec.js "anything" |  |  | M1 | keep |
| LEDGER-FIX-4 | fixture | The same id again. | windows-only.spec.js (all 2) |  |  | M1 | keep |
| LEDGER-FIX-6 | fixture | A title with no spec file before it. | "a test in a subfolder" |  |  | M1 | keep |
| LEDGER-fix-7 | fixture | An id that is not of the ledger's form. | nested/deep.spec.js "a test in a subfolder" |  |  | M1 | keep |

| id | behaviour |
|---|---|
| LEDGER-FIX-8 | A row in a table with no classic sources column. |
