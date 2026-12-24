import assert from "node:assert/strict";
import test from "node:test";
import { CONVERSATION_SEQUENCES } from "../player/conversation-sequences";
import { FramePlayer, type FrameSequence } from "../player/frame-player";
import { REPLACED_ATTEMPT, THREAD } from "../player/sequences";
import { createTrebellStore } from "../store/store";
import { estimateRow, laneWidth, textHeight, wrappedLines } from "./estimate";
import { threadRowsSelector } from "./rows";

async function play(sequence: FrameSequence) {
  const store = createTrebellStore();
  const player = new FramePlayer({ store, sequence, newestTurnsOnOpen: true, schedule: run => (run(), null), cancel: () => {} });
  while (player.step()) await new Promise(resolve => setImmediate(resolve));
  return store;
}

/** The longReplies sequence played into a store: its state and the conversation's rows. */
async function longReplies() {
  const state = (await play(CONVERSATION_SEQUENCES.longReplies.live)).getState();
  return { state, rows: threadRowsSelector(THREAD)(state) };
}

// A row's height before the virtual list measures it (PERF-P8 as R1-3 changed it): by its kind and its length, so a long reply or a code
// block is not estimated as a short one. The e2e (ui-next/e2e/conversation.spec.js) holds the estimates against measured heights.

test("a text takes a line for each of its lines, and as many more as it wraps at the width", () => {
  assert.equal(wrappedLines("short", 704), 1);
  assert.equal(wrappedLines("one\ntwo\nthree", 704), 3);
  assert.equal(wrappedLines("x".repeat(200), 704), 3, "85 of them a line at 704 px");
  assert.equal(wrappedLines("", 704), 1, "a blank line still takes one");
});

test("text wraps by its characters' widths as the page wraps it: at spaces, a word that does not fit going whole to the next line, and a word longer than a line broken where it ends", () => {
  // Drawn 335.8 px wide at 15 px in the test browser: one line in a 336 px lane and two in a 335 px one.
  const reply = "The offsets now count from the start of the line.";
  assert.equal(wrappedLines(reply, 336), 1);
  assert.equal(wrappedLines(reply, 335), 2);
  // Narrow letters take less room than wide ones: 27 of each in 100 px.
  assert.equal(wrappedLines("i".repeat(27), 100), 1);
  assert.equal(wrappedLines("m".repeat(27), 100), 4);
  // A word that does not fit moves whole, and the spaces before it hang at the end of the line it leaves.
  assert.equal(wrappedLines("line " + "x".repeat(10), 100), 2);
  assert.equal(wrappedLines("line" + " ".repeat(40) + "x", 100), 2);
  assert.equal(wrappedLines("line" + " ".repeat(40), 100), 1);
  // Text the size of the interface's (13.5 px) takes nine tenths of the room.
  assert.equal(wrappedLines(reply, 302, 13.5), 1);
  assert.equal(wrappedLines(reply, 301, 13.5), 2);
});

test("a code block's lines are one line of code each, which scroll sideways rather than wrap, so a long line of code adds no height", () => {
  const block = (lines: number, width = 20) => "```\n" + Array.from({ length: lines }, () => "x".repeat(width)).join("\n") + "\n```";
  assert.equal(textHeight(block(40)), textHeight(block(40, 400)));
  assert.ok(textHeight(block(120)) > 2.5 * textHeight(block(40)));
  assert.ok(textHeight("Before.\n\n" + block(10)) > textHeight(block(10)), "the prose around a block counts too");
});

test("PERF-P8: within one kind, rows are estimated by their length: the long replies and code blocks of the gallery's sequence spread as their text does", async () => {
  const { state, rows } = await longReplies();
  const texts = rows.filter(row => row.kind === "text");
  const heights = texts.map(row => estimateRow(row, state));
  assert.equal(heights.length, 10);
  // The one-line reply, the three paragraphs, the reply with 40 lines of code and the one with 120.
  const [line = 0, paragraphs = 0, forty = 0, hundredTwenty = 0] = heights;
  assert.ok(line < 60, `a one-line reply is about a line high (${String(line)} px)`);
  assert.ok(paragraphs > 5 * line, `three paragraphs are many lines (${String(paragraphs)} px)`);
  assert.ok(hundredTwenty > 2.5 * forty, `120 lines of code are about three times 40 (${String(hundredTwenty)} and ${String(forty)} px)`);
  assert.ok(Math.max(...heights) / Math.min(...heights) > 10, "heights within the kind spread over a factor of ten");
});

test("CONV-MSG-01: the virtual height includes the wrapped server sentence instead of a fixed steer marker", async () => {
  const message = (id: string) => ({ type: "userMessage", id, content: [{ type: "text", text: "Check" }] });
  const notSent = "Not sent: Claude Code had not taken this message in when the turn was stopped.";
  const turn = { id: "stopped", status: "cancelled", items: [message("ask"), message("steer-1"), { ...message("steer-2"), notSent }] };
  const state = (await play([
    { at: 0, connection: "ready", features: ["timeline"] },
    { at: 1, frame: { method: "turn/completed", params: { threadId: THREAD, turn } } },
  ])).getState();
  const [sent, missed] = threadRowsSelector(THREAD)(state).filter(row => row.kind === "message" && row.steered);
  assert.ok(sent && missed);
  assert.equal(estimateRow(missed, state, 704), estimateRow(sent, state, 704), "one line replaces one line");
  assert.ok(estimateRow(missed, state, 200) > estimateRow(sent, state, 200), "only the note wraps in the narrow lane");
});

test("PERF-P8: replaced attempts take one line even in a narrow lane, and only the answer reserves room for actions", async () => {
  const store = await play(REPLACED_ATTEMPT);
  const rows = threadRowsSelector(THREAD);
  const line = rows(store.getState()).find(row => row.kind === "turnLine");
  assert.ok(line);
  store.getState().choose(THREAD, line.key, true);
  const state = store.getState();
  const texts = rows(state).filter(row => row.kind === "text");
  assert.deepEqual(texts.map(row => estimateRow(row, state)), [36, 36, 56]);
  assert.deepEqual(texts.slice(0, 2).map(row => estimateRow(row, state, 160)), [36, 36]);
  const attempt = texts[0]!;
  store.getState().choose(THREAD, attempt.key, true);
  assert.ok(estimateRow(attempt, store.getState(), 160) >= 36 + 24, "an open attempt reserves room for its text before measurement");
  assert.equal(estimateRow(texts[1]!, store.getState(), 160), 36, "the neighbouring attempt is still folded");
  store.getState().choose(THREAD, attempt.key, false);
  assert.equal(estimateRow(attempt, store.getState(), 160), 36);
});

test("LAYOUT-LANE-01: the lane is the list's width less the rows' padding at each side, at most the reading width, which a list not laid out yet reads at", () => {
  assert.equal(laneWidth(1600), 704);
  assert.equal(laneWidth(736), 704);
  assert.equal(laneWidth(560), 528, "a 560 px list");
  assert.equal(laneWidth(400), 368, "a 400 px list");
  assert.equal(laneWidth(0), 704, "a list with no width yet");
});

test("PERF-P8 at the lane's width: a narrower lane wraps prose into more lines, so replies and messages are estimated taller, and a code block's lines, which do not wrap, are not", async () => {
  const { state, rows } = await longReplies();
  const at = (key: string, lane?: number): number => {
    const row = rows.find(item => item.key === key);
    assert.ok(row, `the conversation has the row ${key}`);
    return estimateRow(row, state, lane);
  };
  // The fifth reply, 16 sentences of prose; the fourth, 120 lines of code after two sentences; the tenth message, three lines of prose.
  const prose = '["item","th-41","tu-5","segment-tu-5-1"]';
  const code = '["item","th-41","tu-4","segment-tu-4-1"]';
  const message = '["message","th-41","c-10"]';
  assert.equal(at(prose), at(prose, 704), "the reading width by default");
  assert.ok(at(prose, 368) > 1.7 * at(prose, 704), `prose at a 368 px lane takes about 704 / 368 times the lines (${String(at(prose, 368))} and ${String(at(prose, 704))} px)`);
  assert.ok(at(prose, 528) > 1.2 * at(prose, 704), "and at a 528 px lane about 704 / 528 times");
  assert.ok(at(message, 368) > 1.5 * at(message, 704), `the person's message wraps at three quarters of the lane (${String(at(message, 368))} and ${String(at(message, 704))} px)`);
  assert.ok(at(code, 368) < 1.1 * at(code, 704), `the code block's height stays (${String(at(code, 368))} and ${String(at(code, 704))} px)`);
});
