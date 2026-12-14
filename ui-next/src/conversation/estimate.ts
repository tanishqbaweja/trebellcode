import { isTextItem, isUserMessageItem } from "../protocol/wire";
import type { ItemRecord } from "../store/records";
import type { TrebellState } from "../store/store";
import type { ConversationRow } from "./rows";
import { textBlocks } from "./text-blocks";

// A row's height before the virtual list has drawn and measured it (PERF-P8 as changed by R1-3): from what the row is and how long it is,
// in lines of text at the lane's width and lines of code, since within one kind heights spread over a factor of ten (U1-4's census:
// replies of 40 to 520 px, code blocks of 84 to 797 px). The closer the estimate, the less a long reply or a code block moves the rows
// in view when it is measured as the person scrolls to it (docs/ui-spec/notes/virtual-list.md).
//
// The figures follow the tokens (src/theme/tokens.css) and the rows' styles (Conversation.module.css): the lane is --lane-w, 704 px; the
// conversation's text is 15 px at a line height of 1.6, 24 px a line, and Inter's characters average about 7.6 px there; the interface's
// text is 13.5 px at 1.45, under 20 px a line; code is 12 px at 1.45. Each row is spaced by its own padding, 4 px above and below.

const LANE_PX = 704;
const TEXT_LINE_PX = 24;
const CHAR_PX = 7.6;
const UI_LINE_PX = 20;
const SMALL_LINE_PX = 18;
const CODE_LINE_PX = 17.4;
// A code block's padding, 8 px above and below, and the gap between two blocks of one text.
const CODE_PAD_PX = 16;
const BLOCK_GAP_PX = 8;
const ROW_PAD_PX = 8;
// The person's bubble: at most three quarters of the lane, with 12 px of padding at each side and 8 px above and below.
const BUBBLE_TEXT_PX = LANE_PX * 0.75 - 24;
const BUBBLE_PAD_PX = 16;
// The model's text: 4 px above and below inside the row.
const TEXT_PAD_PX = 8;

/** How many lines a text takes at a width: each of its lines wraps at the width, and a blank line still takes one. */
export function wrappedLines(text: string, widthPx: number, charPx = CHAR_PX): number {
  const perLine = Math.max(1, Math.floor(widthPx / charPx));
  let lines = 0;
  for (const line of text.split("\n")) lines += Math.max(1, Math.ceil(line.length / perLine));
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

/** A row's estimated height in px, from its kind and its length, as the store holds its item when the row comes into the list. */
export function estimateRow(row: ConversationRow, state: Pick<TrebellState, "items" | "turns">): number {
  switch (row.kind) {
    case "message": {
      const item = state.items.byKey[row.itemKey];
      const files = item && isUserMessageItem(item) ? item.content.filter(part => part.type !== "text").length : 0;
      const text = Math.max(1, wrappedLines(textOf(item), BUBBLE_TEXT_PX)) * TEXT_LINE_PX;
      return ROW_PAD_PX + BUBBLE_PAD_PX + text + (files > 0 ? 4 + files * SMALL_LINE_PX : 0) + (row.steered ? 4 + SMALL_LINE_PX : 0);
    }
    case "text": {
      const text = Math.max(TEXT_LINE_PX, textHeight(textOf(state.items.byKey[row.itemKey])));
      return ROW_PAD_PX + TEXT_PAD_PX + text + (row.restartCut ? 4 + SMALL_LINE_PX : 0);
    }
    case "end": {
      const message = state.turns.byKey[row.turnKey]?.error?.message ?? "";
      return ROW_PAD_PX + 8 + Math.max(1, wrappedLines(message, LANE_PX - 24, 6.8)) * UI_LINE_PX;
    }
    case "compaction":
      return ROW_PAD_PX + 16 + UI_LINE_PX + (row.reason ? wrappedLines(row.reason, LANE_PX, 6.8) * UI_LINE_PX : 0);
    case "sendNotice":
      return ROW_PAD_PX + 8 + wrappedLines(row.notice, LANE_PX - 24, 6.8) * UI_LINE_PX;
    case "notice":
    case "unknown":
      return ROW_PAD_PX + 8 + UI_LINE_PX;
  }
}
