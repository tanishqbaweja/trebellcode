import assert from "node:assert/strict";
import test from "node:test";
import { CONVERSATION_SEQUENCES } from "../player/conversation-sequences";
import { FramePlayer } from "../player/frame-player";
import { THREAD } from "../player/sequences";
import { createTrebellStore } from "../store/store";
import { estimateRow, textHeight, wrappedLines } from "./estimate";
import { threadRowsSelector } from "./rows";

// A row's height before the virtual list measures it (PERF-P8 as R1-3 changed it): by its kind and its length, so a long reply or a code
// block is not estimated as a short one. The e2e (ui-next/e2e/conversation.spec.js) holds the estimates against measured heights.

test("a text takes a line for each of its lines, and as many more as it wraps at the width", () => {
  assert.equal(wrappedLines("short", 704), 1);
  assert.equal(wrappedLines("one\ntwo\nthree", 704), 3);
  assert.equal(wrappedLines("x".repeat(200), 704), 3, "92 characters a line at 704 px");
  assert.equal(wrappedLines("", 704), 1, "a blank line still takes one");
});

test("a code block's lines are one line of code each, which scroll sideways rather than wrap, so a long line of code adds no height", () => {
  const block = (lines: number, width = 20) => "```\n" + Array.from({ length: lines }, () => "x".repeat(width)).join("\n") + "\n```";
  assert.equal(textHeight(block(40)), textHeight(block(40, 400)));
  assert.ok(textHeight(block(120)) > 2.5 * textHeight(block(40)));
  assert.ok(textHeight("Before.\n\n" + block(10)) > textHeight(block(10)), "the prose around a block counts too");
});

test("PERF-P8: within one kind, rows are estimated by their length: the long replies and code blocks of the gallery's sequence spread as their text does", async () => {
  const store = createTrebellStore();
  const player = new FramePlayer({ store, sequence: CONVERSATION_SEQUENCES.longReplies.live, newestTurnsOnOpen: true, schedule: run => (run(), null), cancel: () => {} });
  while (player.step()) await new Promise(resolve => setImmediate(resolve));
  const state = store.getState();
  const texts = threadRowsSelector(THREAD)(state).filter(row => row.kind === "text");
  const heights = texts.map(row => estimateRow(row, state));
  assert.equal(heights.length, 10);
  // The one-line reply, the three paragraphs, the reply with 40 lines of code and the one with 120.
  const [line = 0, paragraphs = 0, forty = 0, hundredTwenty = 0] = heights;
  assert.ok(line < 60, `a one-line reply is about a line high (${String(line)} px)`);
  assert.ok(paragraphs > 5 * line, `three paragraphs are many lines (${String(paragraphs)} px)`);
  assert.ok(hundredTwenty > 2.5 * forty, `120 lines of code are about three times 40 (${String(hundredTwenty)} and ${String(forty)} px)`);
  assert.ok(Math.max(...heights) / Math.min(...heights) > 10, "heights within the kind spread over a factor of ten");
});
