import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { webPicture } from "./pictures";
import { codeClosed, LookContext, MarkdownText, SourceContext, StreamingMarkdown, type BlockSource } from "./render";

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

/** A part of a streamed text drawn as StreamingMarkdown draws it, with the fade's class named fresh, while this much of the text is shown. */
function drawPart(text: string, from: number, shown: number): string {
  const source: BlockSource = { from, text, final: false, live: { text, shown, kept: new Map() } };
  return renderToStaticMarkup(createElement(LookContext, { value: { fresh: "fresh" } }, createElement(SourceContext, { value: source }, createElement(MarkdownText, { text }))));
}

test("CONV-STREAM-01: a block at the top level of a streamed text fades in when it starts where the text on screen ends or past it, and a block inside it never does", () => {
  const text = "Shown.\n\n- one\n\n  inside\n- two\n\nNew.\n\n```js\nconst a = 1;\n```\n";
  const html = drawPart(text, 0, text.indexOf("- one"));
  assert.match(html, /^<p>Shown\.<\/p>/);
  // The list starts where the text on screen ends: it fades, and the paragraphs of its items, inside it, do not.
  assert.match(html, /<ul class="fresh">\n<li>\n<p>one<\/p>\n<p>inside<\/p>\n<\/li>\n<li>\n<p>two<\/p>\n<\/li>\n<\/ul>/);
  assert.match(html, /<p class="fresh">New\.<\/p>/);
  assert.match(html, /<div class="fresh" data-tb="code\.block" data-tb-state="closed">/);
  assert.equal(html.match(/class="fresh"/g)?.length, 3);
  // A part that starts further on in the text counts from where it starts: a block whose words were shown does not fade again.
  assert.equal(drawPart("Moved.\n\nAdded.", 100, 108), '<p>Moved.</p>\n<p class="fresh">Added.</p>');
  assert.equal(drawPart("Moved.\n\nAdded.", 100, 114), "<p>Moved.</p>\n<p>Added.</p>");
});

test("CONV-STREAM-01: a streamed text drawn for the first time with its words shows them as they stand, with no block fading in", () => {
  const text = "## Offsets\n\nThey count **from the line**.\n\n- one\n- two\n\n| a |\n| - |\n| 1 |\n\n---\n\n> quote\n\n```js\ncode\n```\n";
  const html = renderToStaticMarkup(createElement(LookContext, { value: { fresh: "fresh" } }, createElement(StreamingMarkdown, { text, done: false })));
  assert.match(html, /<h2>Offsets<\/h2>/);
  assert.doesNotMatch(html, /fresh/);
});

test("CONV-TEXT-01 a and e: a web link opens in a new tab with no opener, a path reads as text with its target in the tooltip, and raw HTML stays text", () => {
  const html = renderToStaticMarkup(createElement(MarkdownText, { text: "See [the site](https://example.com) and [the parser](src/parser.mjs).\n\nUse <b>bold</b> here." }));
  assert.match(html, /<a href="https:\/\/example\.com\/" target="_blank" rel="noopener noreferrer" title="https:\/\/example\.com\/" data-tb="md\.link">the site<\/a>/);
  assert.match(html, /<span data-tb="md\.linkText" title="src\/parser\.mjs">the parser<\/span>/);
  assert.match(html, /<p>Use &lt;b&gt;bold&lt;\/b&gt; here\.<\/p>/);
  assert.doesNotMatch(html, /<b>/);
});

test("CONV-TEXT-04: a picture from the web is drawn as its name and whole address with two choices, never as a picture; one in a link stands beside it, and a path reads as text", () => {
  const address = "https://pictures.example/p.png?q=a%20secret", html = (text: string): string => renderToStaticMarkup(createElement(MarkdownText, { text }));
  const waiting = html(`Look: ![Latency](${address})`);
  assert.doesNotMatch(waiting, /<img/);
  assert.match(waiting, /data-tb="md\.picture" data-tb-state="waiting"/);
  assert.ok(waiting.includes(`Latency ${address}`), waiting);
  assert.match(waiting, /Show picture<.*Always show pictures from pictures\.example</);
  // The link holds its words alone, and the picture's own choices stand after it.
  assert.match(html(`[![Build](${address})](https://ci.example/)`), /<a href="https:\/\/ci\.example\/"[^>]*>Build<\/a>.*data-tb="md\.picture"/);
  assert.match(html(`[![](${address})](https://ci.example/)`), /<a [^>]*>https:\/\/ci\.example\/<\/a>/, "a link with no words of its own is named by where it goes");
  assert.match(html("![the plan](docs/plan.png)"), /<span data-tb="md\.pictureText" title="docs\/plan\.png">the plan<\/span>/);
});

test("CONV-TEXT-04: only a full web address is a picture from the web, and its site is what the address begins with", () => {
  assert.deepEqual(webPicture(" https://Pictures.example:8443/a.png "), { href: "https://pictures.example:8443/a.png", origin: "https://pictures.example:8443", site: "pictures.example:8443" });
  assert.notEqual(webPicture("http://pictures.example/a.png")?.origin, webPicture("https://pictures.example/a.png")?.origin, "trust in a site says nothing of the same name without encryption");
  for (const none of ["", null, undefined, "a.png", "/a.png", "//pictures.example/a.png", "C:\\shots\\a.png", "file:///a.png", "data:image/png;base64,AAAA", "javascript:alert(1)"]) assert.equal(webPicture(none), null, String(none));
});
