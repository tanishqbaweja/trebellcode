import { isTextItem, isUserMessageItem } from "../protocol/wire";
import type { ItemRecord } from "../store/records";
import type { TrebellState } from "../store/store";
import type { ConversationRow } from "./rows";
import { commandOutput, isCommand, lastLines } from "./step-details";
import { stepStatus, type ToolItem } from "./steps";
import { textBlocks } from "./text-blocks";

// A row's height before the virtual list has drawn and measured it (PERF-P8 as changed by R1-3): from what the row is and how long it is,
// in lines of text at the lane's width and lines of code, since within one kind heights spread over a factor of ten (U1-4's census:
// replies of 40 to 520 px, code blocks of 84 to 797 px). The closer the estimate, the less a long reply or a code block moves the rows
// in view when it is measured as the person scrolls to it (docs/ui-spec/notes/virtual-list.md).
//
// The figures follow the tokens (src/theme/tokens.css) and the rows' styles (Conversation.module.css): the lane is --lane-w, 704 px, or
// the list's width less the rows' 16 px of padding at each side where that is less (LAYOUT-LANE-01: a narrow window, or the right panel
// docked beside the main column), so text is wrapped at the lane's width as the list gives it (laneWidth); the conversation's text is
// 15 px at a line height of 1.6, 24 px a line; the interface's text is 13.5 px at 1.45, under 20 px a line; code is 12 px at 1.45. Each
// row is spaced by its own padding, 4 px above and below. Text is wrapped by the widths of its characters in Inter (ADVANCES), as the
// page wraps it, since an average width puts a line near the lane's width on the wrong side of it and its row a line off.

const LANE_PX = 704;
const ROW_SIDE_PX = 16;
const TEXT_PX = 15;
const UI_TEXT_PX = 13.5;
const TEXT_LINE_PX = 24;
const UI_LINE_PX = 20;
const SMALL_LINE_PX = 18;
const CODE_LINE_PX = 17.4;
// A code block's padding, 8 px above and below, and the gap between two blocks of one text.
const CODE_PAD_PX = 16;
const BLOCK_GAP_PX = 8;
const ROW_PAD_PX = 8;
// The person's bubble: at most three quarters of the lane, with 12 px of padding at each side and 8 px above and below.
const BUBBLE_SHARE = 0.75;
const BUBBLE_SIDES_PX = 24;
const BUBBLE_PAD_PX = 16;
// An error's words follow its 16 px mark and an 8 px gap.
const MARK_PX = 24;
// The model's text: 4 px above and below inside the row.
const TEXT_PAD_PX = 8;

/**
 * The lane's width in a list this wide (its scrolling element, less a scrollbar): the reading width, or the list less the rows' padding
 * at each side where that is less. A list not laid out yet, with no width, reads at the reading width.
 */
export function laneWidth(listPx: number): number {
  return listPx > 0 ? Math.max(1, Math.min(LANE_PX, listPx - 2 * ROW_SIDE_PX)) : LANE_PX;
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

/**
 * The height of a text as the conversation draws it (text-blocks.ts): prose wraps at the lane's width, and a code block's lines are one
 * line of code each, which scroll sideways rather than wrap, inside the block's padding; blocks are 8 px apart.
 */
export function textHeight(text: string, widthPx = LANE_PX): number {
  const blocks = textBlocks(text);
  let height = Math.max(0, blocks.length - 1) * BLOCK_GAP_PX;
  for (const block of blocks) {
    height += block.kind === "prose" ? wrappedLines(block.text, widthPx) * TEXT_LINE_PX : CODE_PAD_PX + Math.max(1, block.text.split("\n").length) * CODE_LINE_PX;
  }
  return height;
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
export function estimateRow(row: ConversationRow, state: Pick<TrebellState, "items" | "turns" | "sends">, lanePx = LANE_PX): number {
  switch (row.kind) {
    case "message": {
      // The server's copy of the message, or before it the send as the person sent it.
      const item = row.itemKey === null ? undefined : state.items.byKey[row.itemKey];
      const draft = row.sendId === null ? undefined : state.sends.byClientId[row.sendId]?.draft;
      const files = item && isUserMessageItem(item) ? item.content.filter(part => part.type !== "text").length : draft ? draft.attachments.length + draft.contextChips.length : 0;
      const said = item ? textOf(item) : (draft?.text ?? "");
      const text = Math.max(1, wrappedLines(said, lanePx * BUBBLE_SHARE - BUBBLE_SIDES_PX)) * TEXT_LINE_PX;
      return ROW_PAD_PX + BUBBLE_PAD_PX + text + (files > 0 ? 4 + files * SMALL_LINE_PX : 0) + (row.steered ? 4 + SMALL_LINE_PX : 0);
    }
    case "text": {
      const text = Math.max(TEXT_LINE_PX, textHeight(textOf(state.items.byKey[row.itemKey]), lanePx));
      return ROW_PAD_PX + TEXT_PAD_PX + text + (row.restartCut ? 4 + SMALL_LINE_PX : 0);
    }
    case "end": {
      const message = state.turns.byKey[row.turnKey]?.error?.message ?? "";
      return ROW_PAD_PX + 8 + Math.max(1, wrappedLines(message, lanePx - MARK_PX, UI_TEXT_PX)) * UI_LINE_PX;
    }
    case "compaction":
      return ROW_PAD_PX + 16 + UI_LINE_PX + (row.reason ? wrappedLines(row.reason, lanePx, UI_TEXT_PX) * UI_LINE_PX : 0);
    case "step": {
      // One line, and under a running command its last lines of output, one line of code each (CONV-LIVE-03).
      const item = state.items.byKey[row.itemKey] as unknown as ToolItem | undefined;
      const running = item !== undefined && state.turns.byKey[row.turnKey]?.status === "inProgress" && stepStatus(item, false) === "running" && isCommand(item);
      const tail = running ? lastLines(commandOutput(item), TAIL_LINES) : "";
      return ROW_PAD_PX + 8 + UI_LINE_PX + (tail ? 4 + tail.split("\n").length * CODE_LINE_PX : 0);
    }
    case "turnLine":
    case "live":
    case "group":
    case "reasoning":
    case "sendNotice":
    case "notice":
    case "unknown":
      // A turn's line, the live tool line, a group line, a closed thought, a notice and a step line are one line whatever their length.
      return ROW_PAD_PX + 8 + UI_LINE_PX;
  }
}

/** The lines of a running command's output its step shows under its line (CONV-LIVE-03). */
export const TAIL_LINES = 6;
