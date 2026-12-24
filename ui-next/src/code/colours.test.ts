import assert from "node:assert/strict";
import test from "node:test";
import { colouredLines, type Piece } from "./colours";

const words = (lines: readonly (readonly Piece[])[] | null, tone: Piece["tone"]) => lines?.flat().filter(piece => piece.tone === tone).map(piece => piece.text.trim());
const whole = (lines: readonly (readonly Piece[])[] | null) => lines?.map(line => line.map(piece => piece.text).join("")).join("\n");

test("CONV-STEP-02: code keeps every sign of its text and says of each piece whether it is a word of its language, a quote, a value, a comment or a mark", () => {
  const shell = `cd "src" && npm run lint # the parser's\ntail -20 out.log`;
  const command = colouredLines(shell, "line.sh");
  assert.equal(whole(command), shell);
  assert.equal(command?.length, 2);
  assert.deepEqual(words(command, "word"), ["cd", "npm", "tail"]);
  assert.deepEqual(words(command, "quote"), ['"src"']);
  assert.deepEqual(words(command, "note"), ["# the parser's"]);
  const script = "/* two\n   lines */\nexport const slug = `a-${name}`;";
  const file = colouredLines(script, "src/slug.ts");
  assert.equal(whole(file), script);
  assert.deepEqual(words(file, "note"), ["/* two", "lines */"], "a comment over two lines has a piece on each");
  assert.deepEqual(words(file, "word"), ["export", "const"]);
  assert.deepEqual(words(colouredLines("$env:CI = '1'; Get-ChildItem -Recurse src", "line.ps1"), "word"), ["Get-ChildItem"]);
});

test("CONV-STEP-02: code of a language nothing here knows, and a text too long to colour at a press, stay as they are", () => {
  assert.equal(colouredLines("if you read this, stop", "notes.txt"), null);
  assert.equal(colouredLines("const a = 1;\n".repeat(6000), "long.js"), null);
});
