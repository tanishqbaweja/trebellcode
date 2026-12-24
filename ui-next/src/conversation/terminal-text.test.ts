import assert from "node:assert/strict";
import test from "node:test";
import { terminalLines, terminalTail, terminalView } from "./terminal-text";

const texts = (output: string) => terminalLines(output).map(line => line.map(piece => piece.text).join(""));
const pieces = (output: string) => terminalLines(output).map(line => line.map(({ text, hue, strong }) => [text, hue, strong]));

test("CONV-STEP-02: a program's colours stay with its words and leave no sign in the text", () => {
  assert.deepEqual(pieces("\x1b[31mred\x1b[0m plain \x1b[1;32mok\x1b[22;39m\n\x1b[2mfaint\x1b[0m \x1b[90mgrey\x1b[m"), [
    [["red", "red", false], [" plain ", null, false], ["ok", "green", true]],
    [["faint", "dim", false], [" ", null, false], ["grey", "dim", false]],
  ]);
  assert.deepEqual(pieces("\x1b[30;42m PASS \x1b[0m a.test.ts"), [[[" PASS ", "green", true], [" a.test.ts", null, false]]], "words on a coloured ground take its colour");
  assert.deepEqual(pieces("\x1b[38;5;208mwarn\x1b[0m \x1b[38;2;80;160;255mlink\x1b[0m \x1b[38;5;244mold\x1b[0m"), [[["warn", "yellow", false], [" ", null, false], ["link", "blue", false], [" ", null, false], ["old", "dim", false]]], "a shade a program mixes is the nearest of these");
  assert.deepEqual(texts("\x1b]0;npm test\x07\x1b[?25lready\x1b[?25h \x1b]8;;https://example.com\x1b\\docs\x1b]8;;\x1b\\"), ["ready docs"], "a title, a hidden cursor and a link's address leave nothing");
});

test("CONV-STEP-02: a progress bar that draws itself again is one line, as it last stood, and so are several drawn together", () => {
  assert.deepEqual(texts("Downloading\r\n10%\r20%\r30%\nDone\n"), ["Downloading", "30%", "Done", ""]);
  assert.deepEqual(texts("[####      ] 40%\r\x1b[K[##########] 100%\n"), ["[##########] 100%", ""]);
  assert.deepEqual(texts("building\rok\x1b[K\n"), ["ok", ""], "what a shorter line leaves over is erased as the program asks");
  assert.deepEqual(texts("a 1%\nb 1%\n\x1b[2A\x1b[2Ka 50%\n\x1b[2Kb 60%\n\x1b[2A\x1b[2Ka 100%\n\x1b[2Kb 100%\ndone"), ["a 100%", "b 100%", "done"]);
  assert.deepEqual(texts("12\b3"), ["13"]);
});

test("CONV-STEP-02: an output no terminal would act on is its lines as they came, with their spaces", () => {
  assert.deepEqual(texts("  one\r\n\ttwo  \n\n"), ["  one", "\ttwo  ", "", ""]);
  assert.deepEqual(terminalLines(""), [[]]);
});

test("CONV-STEP-02: a long output shows its last lines, and says how many came before them", () => {
  const { lines, left } = terminalView(Array.from({ length: 500 }, (_, index) => `line ${String(index + 1)}`).join("\n") + "\n", 400);
  assert.equal(lines.length, 400);
  assert.equal(left, 100);
  assert.equal(lines[0]?.[0]?.text, "line 101");
  const huge = terminalView("x".repeat(99) + "\n" + ("y".repeat(99) + "\n").repeat(3_000), 400);
  assert.deepEqual([huge.lines.length, huge.left], [400, 2_601]);
  assert.deepEqual(terminalView("one\n", 400), { lines: [[{ text: "one", hue: null, strong: false }]], left: 0 });
  assert.deepEqual(terminalView("", 400), { lines: [], left: 0 });
});

test("CONV-LIVE-03: a running command's last lines are read as they stand, however much it printed before", () => {
  assert.equal(terminalTail("one\ntwo\n\x1b[32mthree\x1b[0m\n10%\r20%", 2), "three\n20%");
  assert.equal(terminalTail(`${"row\n".repeat(50_000)}last\n`, 2), "row\nlast");
  const began = performance.now();
  terminalLines("\x1b[32m✓\x1b[39m a test that passed in the suite \x1b[2m12 ms\x1b[22m\n".repeat(4_000));
  assert.ok(performance.now() - began < 1_000, "a quarter of a megabyte is read at once");
});
