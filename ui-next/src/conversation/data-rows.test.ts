import assert from "node:assert/strict";
import test from "node:test";
import { dataOf, dataRows } from "./data-rows";

const lines = (value: unknown) => dataRows(value).rows.map(row => `${"  ".repeat(row.depth)}${row.name}${row.value === null ? "" : `: ${row.value}`}`);

test("CONV-STEP-02: data reads as a line for each value, what stands inside another one step in, and no brace or quote is left", () => {
  assert.deepEqual(lines({ title: "Offsets", labels: ["bug", "parser"], open: true, milestone: null, assignee: { login: "ada", id: 7 }, comments: [{ by: "ada", text: "One.\nTwo." }, { by: "grace", text: "Yes." }] }), [
    "title: Offsets",
    "labels: bug, parser",
    "open: true",
    "milestone: ",
    "assignee",
    "  login: ada",
    "  id: 7",
    "comments",
    "  1",
    "    by: ada",
    "    text: One.\nTwo.",
    "  2",
    "    by: grace",
    "    text: Yes.",
  ]);
  assert.deepEqual(lines(["src/a.js", "src/b.js"]), [": src/a.js, src/b.js"]);
  for (const nothing of [{}, null, undefined, ""]) assert.deepEqual(lines(nothing), []);
  assert.deepEqual(lines({ lines: ["a\nb", "c"] }), ["lines", "  1: a\nb", "  2: c"]);
});

test("CONV-STEP-02: long data shows its first 200 lines and says how many it leaves out, and what lies very deep stays in one line", () => {
  const { rows, more } = dataRows(Object.fromEntries(Array.from({ length: 240 }, (_, index) => [`key${String(index)}`, index])));
  assert.equal(rows.length, 200);
  assert.equal(more, 40);
  assert.equal(lines({ a: { b: { c: { d: { e: { f: { g: { h: 1 } } } } } } } }).at(-1), '            g: {"h":1}');
});

test("CONV-STEP-02: a text is data only when it is JSON of an object or a list", () => {
  assert.deepEqual(dataOf(' {"a":1}'), { a: 1 });
  assert.deepEqual(dataOf("[1]"), [1]);
  for (const text of ["{not json", "12", '"words"', "Created #12", ""]) assert.equal(dataOf(text), null, text);
});
