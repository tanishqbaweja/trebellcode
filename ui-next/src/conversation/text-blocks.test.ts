import assert from "node:assert/strict";
import test from "node:test";
import { textBlocks } from "./text-blocks";

// The model's text as this part of the conversation draws it, until U1-8's Markdown: prose with its line breaks, and each fenced block of
// code apart, an open fence holding the rest of the text. The row draws these blocks and the height estimate counts them.

const brief = (text: string) => textBlocks(text).map(block => `${block.kind}${block.language ? `:${block.language}` : ""}${block.open ? " open" : ""} ${JSON.stringify(block.text)}`);

test("text with no fence is one block of prose with every line break kept (CONV-TEXT-01 b)", () => {
  assert.deepEqual(brief("one\ntwo\nthree"), ['prose "one\\ntwo\\nthree"']);
  assert.deepEqual(brief(""), []);
});

test("a fenced block is apart from the prose around it, without its fences or the blank lines that set it off, with its language", () => {
  assert.deepEqual(brief("Before.\n\n```js\nconst a = 1;\n  const b = 2;\n```\n\nAfter."), ['prose "Before."', 'code:js "const a = 1;\\n  const b = 2;"', 'prose "After."']);
  assert.deepEqual(brief("~~~\nplain\n~~~"), ['code "plain"']);
});

test("a fence still open holds the rest of the text, which the model is writing inside it", () => {
  assert.deepEqual(brief("Here it is:\n```ts\nconst offset = 0;\nconst col"), ['prose "Here it is:"', 'code:ts open "const offset = 0;\\nconst col"']);
});

test("a fence closes only with the same mark at least as long, alone on its line", () => {
  assert.deepEqual(brief("````md\n```js\ninside\n```\n````"), ['code:md "```js\\ninside\\n```"']);
  assert.deepEqual(brief("```\n~~~\n```"), ['code "~~~"']);
  assert.deepEqual(brief("```\nnot closed ``` here"), ['code open "not closed ``` here"']);
});

test("raw HTML stays text (CONV-TEXT-01 e)", () => {
  assert.deepEqual(brief("Use <b>bold</b> for the offsets."), ['prose "Use <b>bold</b> for the offsets."']);
});
