import assert from "node:assert/strict";
import test from "node:test";
import { readReply } from "./marks";

// The marks of a Codex reply (CONV-MARK-01). There is no recording of them in the repository, so these are written as Codex's own charts
// come: a directive with attributes, and a name with its data between two object replacement characters.
const reference = (name: string, data: unknown) => `\uFFFC${name}\uFFFC${JSON.stringify(data)}\uFFFC`;
const read = (text: string, done = true) => readReply(text, done, true);

test("CONV-MARK-01: a mark that names a file is a link to it where it stands, with its line and what it says of it", () => {
  assert.equal(read(`Look at ${reference("file", { path: "src/parser.js", line: 12 })} first.`).text, "Look at [parser.js:12](<src/parser.js:12>) first.");
  assert.equal(read('It is ::file-citation{path="src/my file.js" line_range_start=3 line_range_end=9} there.').text, "It is [my file.js:3](<src/my file.js:3>) there.");
  assert.equal(read('::code-comment{title="[P2] Off by one" body="The loop reads \\"past\\" the end." file="/work/a.ts" start=10 end=11 priority=2}').text, '**\\[P2\\] Off by one** The loop reads "past" the end. [a.ts:10](</work/a.ts:10>)');
  assert.equal(read('::open-file{path="a.js" title="The parser"}').text, "[The parser](<a.js>)");
});

test("CONV-MARK-01: next steps and templates leave the text and are offered with their words and what a press writes, one mark at a time or as a list", () => {
  const { text, offers } = read(`Done.\n\n::next-step{title="Run the tests" prompt="Run all tests and fix what fails."}\n${reference("suggested_prompts", { items: ["Add a changelog line", { label: "Open a pull request", prompt: "Open a pull request for this." }] })}\n${reference("template", { title: "Bug report", description: "Steps, expected, got", text: "Steps:\nExpected:\nGot:" })}`);
  assert.equal(text, "Done.");
  assert.deepEqual(offers, [
    { kind: "step", title: "Run the tests", detail: "", prompt: "Run all tests and fix what fails." },
    { kind: "step", title: "Add a changelog line", detail: "", prompt: "Add a changelog line" },
    { kind: "step", title: "Open a pull request", detail: "", prompt: "Open a pull request for this." },
    { kind: "template", title: "Bug report", detail: "Steps, expected, got", prompt: "Steps:\nExpected:\nGot:" },
  ]);
});

test("CONV-MARK-01: a mark of the agent's own Git work shows nothing, any other gives the words it holds, and a chart's stays a chart", () => {
  assert.deepEqual([read('Committed.\n::git-stage{cwd="/work"} ::git-commit{cwd="/work"}').text, read('::archive{reason="All done"}').text, read('Hi ::ping{} there').text], ["Committed.", "All done", "Hi  there"]);
  const { text, charts } = read('Sales. ::codex-inline-vis{file="sales.html"}');
  assert.deepEqual([text, charts.map(chart => chart.file)], ["Sales.", ["sales.html"]]);
});

test("CONV-MARK-01 b: code, prose with two colons and any other harness's text stay as they were written, and data that is none stays in view", () => {
  const code = 'Write `::next-step{title="x"}` or\n```\n::next-step{title="x"}\n```\nand std::vector{1, 2} or a::b{c}.';
  assert.equal(read(code).text, code);
  const mark = '::next-step{title="Run the tests"}';
  assert.deepEqual([readReply(mark, true, false).text, readReply(mark, true, false).offers], [mark, []]);
  assert.equal(read("\uFFFCfile\uFFFC{not json}\uFFFC").text, "\uFFFCfile\uFFFC{not json}\uFFFC");
});

test("CONV-MARK-01: a mark that still streams is held back until it is whole, and what is left of one at the end is text", () => {
  const whole = 'Done. ::next-step{title="Run the tests" prompt="Run them."}';
  for (let length = 7; length < whole.length; length += 1) assert.equal(read(whole.slice(0, length), false).text.trimEnd(), "Done.", whole.slice(0, length));
  assert.equal(read(whole, false).offers.length, 1);
  assert.equal(read(`Done. ${reference("file", { path: "a.js" }).slice(0, 12)}`, false).text.trimEnd(), "Done.");
  assert.equal(read("Done. ::next-step{title=").text, "Done. ::next-step{title=");
  assert.equal(read("a : b :: c", false).text, "a : b :: c");
});
