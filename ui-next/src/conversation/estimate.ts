import { isNoticeItem, isTextItem, isUserMessageItem } from "../protocol/wire";
import type { ItemRecord } from "../store/records";
import { itemAt, type TrebellState } from "../store/store";
import { replyParts } from "./charts";
import { planIsLong } from "./proposed-plan";
import { isAnswer, type ConversationRow } from "./rows";
import { runningTail } from "./step-details";
import { stepPictures, stepStatus, type ToolItem } from "./steps";
import { textBlocks } from "./text-blocks";

// A row's height before the virtual list has drawn and measured it (PERF-P8 as changed by R1-3): from what the row is and how long it is,
// in lines of text at the lane's width and lines of code, since within one kind heights spread over a factor of ten (U1-4's census:
// replies of 40 to 520 px, code blocks of 84 to 797 px). The closer the estimate, the less a long reply or a code block moves the rows
// in view when it is measured as the person scrolls to it (docs/ui-spec/notes/virtual-list.md).
//
// The figures follow the tokens (src/theme/tokens.css) and the rows' styles (Conversation.module.css, and for the model's text, drawn
// as Markdown, src/markdown/Markdown.module.css): the lane is --lane-w, 704 px, or the list's width less the rows' 16 px of padding at
// each side where that is less (LAYOUT-LANE-01: a narrow window, or the right panel docked beside the main column), so text is wrapped
// at the lane's width as the list gives it (laneWidth); the conversation's text is 15 px at a line height of 1.6, 24 px a line; the
// interface's text is 13.5 px at 1.45, under 20 px a line; code is 12 px at 1.45. Each row is spaced by its own padding, 4 px above and
// below. Text is wrapped by the widths of its characters in Inter (ADVANCES), as the page wraps it, since an average width puts a line
// near the lane's width on the wrong side of it and its row a line off.

const LANE_PX = 704;
const ROW_SIDE_PX = 16;
const TEXT_PX = 15;
const UI_TEXT_PX = 13.5;
const TEXT_LINE_PX = 24;
const UI_LINE_PX = 20;
const SMALL_LINE_PX = 18;
const CODE_LINE_PX = 17.4;
// The model's text as Markdown: a code block's head, 28 px, and its padding below its code, 8 px; the gap between two blocks of one text;
// a heading's size and line by its level (the third level on are the text's own); a list's indent; a quote's indent and rule; a table
// row, a line with 4 px of padding above and below and its 1 px border; a rule's line.
const CODE_HEAD_PX = 28;
const CODE_PAD_PX = 8;
const BLOCK_GAP_PX = 8;
const HEADINGS: Readonly<Record<number, { readonly textPx: number; readonly linePx: number }>> = { 1: { textPx: 20, linePx: 28 }, 2: { textPx: 17, linePx: 26 } };
const LIST_INDENT_PX = 24;
const QUOTE_INDENT_PX = 14;
const TABLE_ROW_PX = 33;
const RULE_PX = 1;
const ROW_PAD_PX = 8;
// The person's bubble: at most three quarters of the lane, with 12 px of padding at each side and 8 px above and below.
const BUBBLE_SHARE = 0.75;
const BUBBLE_SIDES_PX = 24;
const BUBBLE_PAD_PX = 16;
// An error's words follow its 16 px mark and an 8 px gap.
const MARK_PX = 24;
// The model's text: 4 px above and below inside the row.
const TEXT_PAD_PX = 8;
// The finished answer's 24 px action strip takes the place of the row and text's two bottom paddings.
const REPLY_EXTRA_PX = 16;
// A proposed plan's frame: its name, the line of what one can do with it and their borders; its beginning, where it is folded; and the
// line that unfolds it (CONV-PROPOSAL-01).
const PLAN_PX = 26 + 37 + 2;
const PLAN_FOLDED_PX = 336;
const PLAN_MORE_PX = 24;
const PLAN_SIDES_PX = 34;
// A chart's card: its name, its frame and the space over it (ChartCard.module.css).
const CHART_PX = 376;
const CHART_WIDE_PX = 536;

/**
 * The lane's width in a list this wide (its scrolling element, less a scrollbar): the width the person has it at, the reading width unless
 * they set another, or the list less the rows' padding at each side where that is less. A list not laid out yet, with no width, reads at the reading width.
 */
export function laneWidth(listPx: number, widest: number = LANE_PX): number {
  return listPx > 0 ? Math.max(1, Math.min(widest, listPx - 2 * ROW_SIDE_PX)) : Math.min(widest, LANE_PX);
}

// Inter's advance of each printable ASCII character, from the space (32) to the tilde (126), in thousandths of the text's size, with
// the tabular figures the page sets (src/styles/global.css): measured in the test browser, where a sentence's advances add up to its
// drawn width within a pixel, at 15 px and at 13.5 px alike. A character past ASCII takes a lowercase letter's average, one of the wide
// scripts (from the CJK radicals on) nine tenths of the size, as the fallback face draws them, and a tab eight spaces.
const ADVANCES: readonly number[] = [
  269, 288, 466, 633, 642, 982, 644, 300, 391, 391, 648, 648, 269, 648, 269, 360,
  648, 648, 648, 648, 648, 648, 648, 648, 648, 648, 269, 269, 648, 648, 648, 511,
  966, 704, 654, 730, 722, 601, 590, 746, 743, 269, 571, 672, 565, 903, 753, 765,
  639, 765, 644, 642, 646, 744, 704, 1009, 682, 679, 629, 391, 314, 391, 471, 456,
  323, 562, 612, 571, 612, 583, 333, 613, 591, 242, 242, 549, 242, 876, 591, 600,
  612, 612, 391, 528, 327, 591, 562, 818, 546, 562, 552, 391, 333, 391, 648,
];
const SPACE = 269;
const LETTER = 536;
const WIDE = 900;
const WIDE_FROM = 0x2e80;
const TAB_SPACES = 8;

/** A character's advance, in thousandths of the text's size; a control character takes none. */
function advanceOf(code: number): number {
  if (code >= 32 && code < 127) return ADVANCES[code - 32] ?? LETTER;
  if (code === 9) return TAB_SPACES * SPACE;
  if (code < 32) return 0;
  return code >= WIDE_FROM ? WIDE : LETTER;
}

/**
 * How many lines one line of text takes in a room this wide (in thousandths of the text's size), wrapped as the page wraps it
 * (white-space: pre-wrap, overflow-wrap: anywhere): at spaces, which hang past a line's end rather than break it, a word that does not
 * fit going whole to the next line, and a word longer than a line broken where the line ends.
 */
function lineCount(line: string, room: number): number {
  let lines = 1;
  // How far the line is filled, and where the word being read starts on it (-1 after a space, before the next word starts).
  let at = 0;
  let word = -1;
  for (let index = 0; index < line.length; index += 1) {
    let code = line.charCodeAt(index);
    // A character past the basic plane takes two code units, and its advance is counted once.
    if (code >= 0xd800 && code < 0xdc00 && index + 1 < line.length) {
      code = line.codePointAt(index) ?? code;
      index += 1;
    }
    const advance = advanceOf(code);
    if (code === 32 || code === 9) {
      word = -1;
      at += advance;
      continue;
    }
    if (word < 0) word = at;
    if (at + advance > room) {
      lines += 1;
      const sofar = at - word;
      at = word > 0 && sofar + advance <= room ? sofar : 0;
      word = 0;
    }
    at += advance;
  }
  return lines;
}

/**
 * How many lines a text takes at a width, in text of this size: each of its lines wraps at the width by its characters' widths, and a
 * blank line still takes one.
 */
export function wrappedLines(text: string, widthPx: number, textPx = TEXT_PX): number {
  const room = (Math.max(1, widthPx) / textPx) * 1000;
  let lines = 0;
  for (const line of text.split("\n")) lines += lineCount(line, room);
  return lines;
}

// How the height reads the lines of Markdown between its fences: a heading, a rule, a list item, a quote, a table's rows and its delimiter
// row, and a line that is blank.
const HEADING = /^ {0,3}(#{1,6})(?:[ \t]+|$)/;
const RULE = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const LIST_ITEM = /^([ \t]*)(?:[-*+]|\d{1,9}[.)])(?:[ \t]+|$)/;
const QUOTE = /^ {0,3}>[ \t]?/;
const TABLE_ROW = /^ {0,3}\|/;
const TABLE_DELIMITER = /^ {0,3}\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;
const BLANK = /^[ \t]*$/;

/** A line's words as Markdown shows them, near enough to wrap them: a link's words without its address, and no emphasis or code marks. */
const shownWords = (line: string): string =>
  line
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<((?:https?:|mailto:)[^>\s]+)>/g, "$1")
    .replace(/\*\*|__|~~|`/g, "");

/**
 * The height of the Markdown between a text's fences (src/markdown/Markdown.module.css) and how many blocks it is: a paragraph's lines
 * each wrap at the lane's width, a single line break being kept; a heading wraps at its own size; a list's items wrap at the lane less
 * their indent, a blank line between them keeping the list; a quote's lines wrap inside its indent; a table is a line a row; a rule is its
 * line. The blank lines between blocks are the 8 px gap between them.
 */
function markdownHeight(text: string, widthPx: number): { readonly height: number; readonly blocks: number } {
  type Kind = "paragraph" | "heading" | "rule" | "list" | "quote" | "table";
  const lines = text.split("\n");
  let height = 0;
  let blocks = 0;
  let kind: Kind | null = null;
  let blank = false;
  let itemPx = widthPx;
  const begin = (next: Kind): Kind => {
    blocks += 1;
    return next;
  };
  const lineHeight = (words: string, roomPx: number): number => wrappedLines(shownWords(words.trim()), Math.max(1, roomPx)) * TEXT_LINE_PX;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    if (BLANK.test(line)) {
      blank = true;
      continue;
    }
    const heading = HEADING.exec(line);
    const rule = RULE.test(line);
    const item = rule ? null : LIST_ITEM.exec(line);
    if (heading) {
      kind = begin("heading");
      const size = HEADINGS[heading[1]?.length ?? 0] ?? { textPx: TEXT_PX, linePx: TEXT_LINE_PX };
      height += wrappedLines(shownWords(line.slice(heading[0].length).trim()), widthPx, size.textPx) * size.linePx;
    } else if (rule && (kind !== "paragraph" || blank)) {
      kind = begin("rule");
      height += RULE_PX;
    } else if (TABLE_ROW.test(line) && ((kind === "table" && !blank) || TABLE_DELIMITER.test(lines[index + 1] ?? ""))) {
      // A table's first row is its head, whose delimiter row below it draws nothing but the table's last border.
      if (kind !== "table" || blank) {
        kind = begin("table");
        height += RULE_PX;
        index += 1;
      }
      height += TABLE_ROW_PX;
    } else if (item) {
      if (kind !== "list") kind = begin("list");
      itemPx = widthPx - LIST_INDENT_PX * (1 + Math.min(3, Math.floor((item[1]?.length ?? 0) / 2)));
      height += lineHeight(line.slice(item[0].length), itemPx);
    } else if (kind === "list" && (!blank || /^[ \t]/.test(line))) {
      // A line of the item above: its next line, or after a blank line an indented paragraph of its own, 8 px below the one before.
      height += (blank ? BLOCK_GAP_PX : 0) + lineHeight(line, itemPx);
    } else if (QUOTE.test(line) || (kind === "quote" && !blank)) {
      if (kind !== "quote" || blank) kind = begin("quote");
      height += lineHeight(line.replace(/^(?: {0,3}>[ \t]?)+/, ""), widthPx - QUOTE_INDENT_PX);
    } else if (kind === "table" && !blank) {
      height += TABLE_ROW_PX;
    } else {
      if (kind !== "paragraph" || blank) kind = begin("paragraph");
      height += lineHeight(line, widthPx);
    }
    blank = false;
  }
  return { height, blocks };
}

/**
 * The height of a text as the conversation draws it, as Markdown: its blocks 8 px apart, each fenced block of code (text-blocks.ts) its
 * head over one line of code a line, which scroll sideways rather than wrap, and the Markdown between the fences as markdownHeight reads
 * it.
 */
export function textHeight(text: string, widthPx = LANE_PX): number {
  let height = 0;
  let blocks = 0;
  for (const block of textBlocks(text)) {
    if (block.kind === "code") {
      height += CODE_HEAD_PX + Math.max(1, block.text.split("\n").length) * CODE_LINE_PX + CODE_PAD_PX;
      blocks += 1;
      continue;
    }
    const prose = markdownHeight(block.text, widthPx);
    height += prose.height;
    blocks += prose.blocks;
  }
  return height + Math.max(0, blocks - 1) * BLOCK_GAP_PX;
}

const textOf = (item: ItemRecord | undefined): string => {
  if (!item) return "";
  if (isUserMessageItem(item)) return item.content.map(part => (part.type === "text" ? part.text : "")).join("\n");
  if (isTextItem(item)) return item.text;
  return "";
};

/**
 * A row's estimated height in px, from its kind and its length, as the store holds its item when the row comes into the list, with its
 * words wrapped at the lane's width (laneWidth; the reading width when none is given).
 */
export function estimateRow(row: ConversationRow, state: Pick<TrebellState, "items" | "turns" | "sends" | "view">, lanePx = LANE_PX): number {
  switch (row.kind) {
    case "message": {
      // The server's copy of the message, or before it the send as the person sent it.
      const item = row.itemKey === null || row.turnKey === null ? undefined : itemAt(state, row.turnKey, row.itemKey);
      const draft = row.sendId === null ? undefined : state.sends.byClientId[row.sendId]?.draft;
      const files = item && isUserMessageItem(item) ? item.content.filter(part => part.type !== "text").length : draft ? draft.attachments.length + draft.contextChips.length : 0;
      const said = item ? textOf(item) : (draft?.text ?? "");
      const text = Math.max(1, wrappedLines(said, lanePx * BUBBLE_SHARE - BUBBLE_SIDES_PX)) * TEXT_LINE_PX;
      const note = item && isUserMessageItem(item) ? item.notSent : null;
      const lines = typeof note === "string" && note ? wrappedLines(note, lanePx * BUBBLE_SHARE, 12) : 1;
      return ROW_PAD_PX + BUBBLE_PAD_PX + text + (files > 0 ? 4 + files * SMALL_LINE_PX : 0) + (row.steered ? 4 + lines * SMALL_LINE_PX : 0);
    }
    case "text": {
      const item = itemAt(state, row.turnKey, row.itemKey);
      if (item?.type === "textSegment" && item.superseded) {
        // On reopening the saved scroll offset can be far inside the attempt, before the list has measured any rows.
        const open = state.view.byThread[item.threadId]?.choices[row.key];
        return ROW_PAD_PX + 8 + UI_LINE_PX + (open ? TEXT_PAD_PX + textHeight(textOf(item), lanePx) : 0);
      }
      const { text: words, charts } = replyParts(textOf(item), true);
      if (row.proposal !== null) {
        const plan = textHeight(words, lanePx - PLAN_SIDES_PX) + 12;
        return ROW_PAD_PX + PLAN_PX + (row.proposal === "folded" ? Math.min(plan, PLAN_FOLDED_PX) : plan) + (planIsLong(words) ? PLAN_MORE_PX : 0);
      }
      const text = Math.max(TEXT_LINE_PX, textHeight(words, lanePx)) + charts.reduce((sum, chart) => sum + (chart.mode === "wide" ? CHART_WIDE_PX : CHART_PX), 0);
      const actions = item && isAnswer(item) && state.turns.byKey[row.turnKey]?.status !== "inProgress";
      return ROW_PAD_PX + TEXT_PAD_PX + text + (row.restartCut ? 4 + SMALL_LINE_PX : 0) + (actions ? REPLY_EXTRA_PX : 0);
    }
    case "end": {
      const message = state.turns.byKey[row.turnKey]?.error?.message ?? "";
      return ROW_PAD_PX + 8 + Math.max(1, wrappedLines(message, lanePx - MARK_PX, UI_TEXT_PX)) * UI_LINE_PX;
    }
    case "retry": {
      // While it waits its words show whole; then it is one line, which opens to them.
      const turn = state.turns.byKey[row.turnKey];
      const retry = turn?.retries?.find(entry => entry.id === row.retryId);
      const waits = retry?.state === "running" && turn?.status === "inProgress";
      const lines = wrappedLines(retry?.message ?? "", lanePx - MARK_PX, UI_TEXT_PX);
      const open = turn !== undefined && state.view.byThread[turn.threadId]?.choices[row.key] === true;
      return ROW_PAD_PX + 8 + (waits ? Math.max(1, lines) : 1 + (open ? lines : 0)) * UI_LINE_PX;
    }
    case "notice": {
      // What a harness says to the person shows whole. Every other notice is one line.
      const item = itemAt(state, row.turnKey, row.itemKey);
      return ROW_PAD_PX + 8 + (item && isNoticeItem(item) ? Math.max(1, wrappedLines(item.title, lanePx - MARK_PX, UI_TEXT_PX)) : 1) * UI_LINE_PX;
    }
    case "hostNote":
      return ROW_PAD_PX + 8 + Math.max(1, wrappedLines(row.message, lanePx - MARK_PX, UI_TEXT_PX)) * UI_LINE_PX;
    case "choice":
      return ROW_PAD_PX + 16 + UI_LINE_PX;
    case "compaction":
      return ROW_PAD_PX + 16 + UI_LINE_PX + (row.reason ? wrappedLines(row.reason, lanePx, UI_TEXT_PX) * UI_LINE_PX : 0);
    case "step": {
      // One line, and under a running command its last lines of output, one line of code each (CONV-LIVE-03).
      const item = itemAt(state, row.turnKey, row.itemKey) as unknown as ToolItem | undefined;
      const running = item !== undefined && state.turns.byKey[row.turnKey]?.status === "inProgress" && stepStatus(item, false) === "running";
      const tail = running ? runningTail(item, TAIL_LINES) : "";
      // A row of small pictures under it, each as tall as --picture-h (CONV-PICTURE-01).
      return ROW_PAD_PX + 8 + UI_LINE_PX + (tail ? 4 + tail.split("\n").length * CODE_LINE_PX : 0) + (item && stepPictures(item).length > 0 ? 96 + 8 : 0);
    }
    case "plan": {
      // Its line, and while it is open one line for each step.
      const turn = state.turns.byKey[row.turnKey];
      const open = (turn && state.view.byThread[turn.threadId]?.choices[row.key]) ?? turn?.status === "inProgress";
      const steps = open ? (turn?.plan?.steps ?? []) : [];
      return ROW_PAD_PX + 8 + UI_LINE_PX + steps.reduce((sum, step) => sum + 4 + wrappedLines(step.text, lanePx - 2 * MARK_PX, UI_TEXT_PX) * UI_LINE_PX, 0);
    }
    case "request":
      if (row.card.state === "kept") return ROW_PAD_PX + 8 + row.card.asked.questions.reduce((sum, { question, said, others }) => sum + 12 + (wrappedLines(question, lanePx, UI_TEXT_PX) + Math.max(1, wrappedLines(said, lanePx, UI_TEXT_PX)) + (others.length ? 1 : 0)) * UI_LINE_PX, -12)
        + (row.card.asked.note ? 12 + wrappedLines(row.card.asked.note, lanePx, UI_TEXT_PX) * UI_LINE_PX : 0);
      return ROW_PAD_PX + (row.card.state === "waiting" ? (row.card.kind === "approval" ? 7 : 11) * UI_LINE_PX : 8 + UI_LINE_PX);
    case "changes": {
      // Its line, and while it is open a line for each file. A file's diff is measured once it is drawn.
      const turn = state.turns.byKey[row.turnKey];
      const open = turn !== undefined && state.view.byThread[turn.threadId]?.choices[row.key] === true;
      return ROW_PAD_PX + 8 + UI_LINE_PX + (open ? (turn.changes?.files.length ?? 0) * (8 + UI_LINE_PX) : 0);
    }
    case "turnLine":
    case "live":
    case "group":
    case "reasoning":
    case "sendNotice":
    case "stepsRemoved":
    case "unknown":
      // A turn's line, the live tool line, a group line, a closed thought, a notice and a step line are one line whatever their length.
      return ROW_PAD_PX + 8 + UI_LINE_PX;
  }
}

/** The lines of a running command's output its step shows under its line (CONV-LIVE-03). */
export const TAIL_LINES = 6;
