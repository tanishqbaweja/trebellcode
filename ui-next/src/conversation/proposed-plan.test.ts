import assert from "node:assert/strict";
import test from "node:test";
import { answerTo, planFile, planIsLong, planPoints, planTitle } from "./proposed-plan";

const PLAN = `# Fix the parser's **offsets**

The offsets count from one.

## Steps

1. Read \`src/parser.js\`
2. Change the [counter](https://example.com/counter)
   - only in the tokenizer
- [ ] Run the tests

\`\`\`sh
# not a heading
- not a point
\`\`\`
`;

test("CONV-PROPOSAL-01: a plan is called by the heading it opens with, and its points are its other headings and the entries of its lists, never code", () => {
  assert.equal(planTitle(PLAN), "Fix the parser's offsets");
  assert.deepEqual(planPoints(PLAN), ["Steps", "Read src/parser.js", "Change the counter", "Run the tests"]);
  assert.equal(planTitle("First read the parser.\n\n# Later"), null);
  assert.deepEqual([planPoints(""), planPoints("Just do it.")], [[], []]);
  assert.deepEqual(planPoints("10. Ten\n    - under ten\n11. Eleven\n\nThen:\n\n  - indented\n    - under it\n  - again\n\n    - code"), ["Ten", "Eleven", "indented", "again"]);
  assert.equal(planPoints(Array.from({ length: 60 }, (_, at) => `- step ${String(at)}`).join("\n")).length, 40);
});

test("CONV-PROPOSAL-01: its file is named after it, in any script, and a plan with no title is plan.md", () => {
  assert.deepEqual([planFile(PLAN), planFile("# Größe & Länge: prüfen!"), planFile("# ../../etc"), planFile("No title"), planFile("# ???")], ["plan-fix-the-parser-s-offsets.md", "plan-größe-länge-prüfen.md", "plan-etc.md", "plan.md", "plan.md"]);
  assert.ok(planFile(`# ${"long ".repeat(40)}`).length <= 57);
});

test("CONV-PROPOSAL-01: a plan that would fill the window is long, and answering a point quotes it with room to write", () => {
  assert.deepEqual([planIsLong(PLAN), planIsLong("- a\n".repeat(30)), planIsLong("word ".repeat(600))], [false, true, true]);
  assert.equal(answerTo("Run the tests"), "> Run the tests\n\n");
});
