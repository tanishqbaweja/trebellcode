import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { codeClosed, MarkdownText, StreamingMarkdown } from "./render";

// The model's text drawn as Markdown (CONV-TEXT-01, CONV-TEXT-02, CONV-STREAM-01): links, raw HTML and code blocks, whose Copy shows once
// the block is closed. The e2e (ui-next/e2e/markdown.spec.js) streams texts through the conversation and holds the rest.

const draw = (text: string, done: boolean): string => renderToStaticMarkup(createElement(StreamingMarkdown, { text, done }));
/** Each code block's state, in order, as a text's first drawing gives them. */
const codeStates = (text: string, done = false): string[] => [...draw(text, done).matchAll(/data-tb="code\.block" data-tb-state="(\w+)"/g)].map(match => match[1] ?? "");

test("CONV-TEXT-02: a fenced block is closed once its closing fence has come with the line ending after it, and not before", () => {
  assert.deepEqual(codeStates("Here:\n\n```js\nconst a = 1;\n"), ["open"]);
  assert.deepEqual(codeStates("Here:\n\n```js\nconst a = 1;\n``"), ["open"]);
  // The closing line could still go on and become ```js, which closes nothing.
  assert.deepEqual(codeStates("Here:\n\n```js\nconst a = 1;\n```"), ["open"]);
  assert.deepEqual(codeStates("Here:\n\n```js\nconst a = 1;\n```\n"), ["closed"]);
  assert.deepEqual(codeStates("~~~\nplain\n~~~\n"), ["closed"]);
  // A fence closes only with the same mark, at least as long.
  assert.deepEqual(codeStates("````md\n```\ninner\n```\n"), ["open"]);
  assert.deepEqual(codeStates("```\n~~~\n"), ["open"]);
  // Inside a quote or a list, the closing fence stands behind the quote's mark or the item's indent.
  assert.deepEqual(codeStates("> ```js\n> code\n> ```\n"), ["closed"]);
  assert.deepEqual(codeStates("- item\n\n  ```js\n  code\n  ```\n"), ["closed"]);
});

test("CONV-TEXT-02: a code block that text follows has ended, and every code block of a text that has ended is closed", () => {
  // The quote ended at the blank line, and its code with it, though no closing fence came.
  assert.deepEqual(codeStates("> ```js\n> code\n\nAfter."), ["closed"]);
  assert.deepEqual(codeStates("    indented code\n"), ["open"]);
  assert.deepEqual(codeStates("    indented code\n\nAfter."), ["closed"]);
  assert.deepEqual(codeStates("Here:\n\n```js\nconst a = 1;\n", true), ["closed"]);
  assert.deepEqual(codeStates("    indented code", true), ["closed"]);
  // The rule itself, by offsets into the text parsed.
  assert.equal(codeClosed("```js\ncode\n```\n", 0, 14), true);
  assert.equal(codeClosed("```js\ncode\n```", 0, 14), false);
  assert.equal(codeClosed("```js\ncode\n```\r\n", 0, 14), true);
  assert.equal(codeClosed("```", 0, 3), false);
});

test("CONV-TEXT-02: a closed code block names its language, or Code, over its code and offers Copy code; an open one offers no Copy", () => {
  const closed = draw("```js\nconst a = 1;\n```\n", false);
  assert.match(closed, /<span>js<\/span><button type="button" data-tb="code\.copy" data-tb-state="idle">[\s\S]*?<span>Copy code<\/span><\/button>/);
  assert.match(closed, /<pre><code class="language-js">const a = 1;\n<\/code><\/pre>/);
  const open = draw("```\nconst a = 1;\n", false);
  assert.match(open, /<span>Code<\/span><\/div><pre>/);
  assert.doesNotMatch(open, /code\.copy/);
});

test("CONV-STREAM-01: a text's first drawing is one block, open while the text streams and finished once it has ended", () => {
  assert.match(draw("One.\n\nTwo.", false), /^<div data-tb="md\.block" data-tb-state="open"><p>One\.<\/p>\n<p>Two\.<\/p><\/div>$/);
  assert.match(draw("One.\n\nTwo.", true), /^<div data-tb="md\.block" data-tb-state="finished">/);
  // A text with no words yet has no block.
  assert.equal(draw("", false), "");
});

test("CONV-TEXT-01 a and e: a web link opens in a new tab with no opener, a path reads as text with its target in the tooltip, and raw HTML stays text", () => {
  const html = renderToStaticMarkup(createElement(MarkdownText, { text: "See [the site](https://example.com) and [the parser](src/parser.mjs).\n\nUse <b>bold</b> here." }));
  assert.match(html, /<a href="https:\/\/example\.com\/" target="_blank" rel="noopener noreferrer" title="https:\/\/example\.com\/" data-tb="md\.link">the site<\/a>/);
  assert.match(html, /<span data-tb="md\.linkText" title="src\/parser\.mjs">the parser<\/span>/);
  assert.match(html, /<p>Use &lt;b&gt;bold&lt;\/b&gt; here\.<\/p>/);
  assert.doesNotMatch(html, /<b>/);
});
