import { isUserMessageItem } from "../protocol/wire";
import { turnItems, type TrebellState } from "../store/store";

/** Read only on entry to history. Streaming more turns never moves a person already walking this list. */
export function messageHistory(state: TrebellState, threadId: string): string[] {
  const messages: string[] = [];
  for (const turn of state.turns.byThread[threadId] ?? []) {
    const items = turnItems(state, turn);
    for (const key of items.keys) {
      const item = items.byKey[key];
      if (!item || !isUserMessageItem(item) || item.notSent) continue;
      const text = item.content.flatMap(part => part.type === "text" ? [part.text] : []).join("\n");
      if (text) messages.push(text);
    }
  }
  return messages.reverse();
}

/** Null leaves the arrow to the text box. Place -1 is the person's own empty draft. */
export function historyMove(key: string, text: string, caret: number, index: number, hasFiles: boolean): number | null {
  if (hasFiles || (index < 0 && text !== "")) return null;
  if (key === "ArrowUp" && !text.slice(0, caret).includes("\n")) return index + 1;
  if (key === "ArrowDown" && index >= 0 && !text.includes("\n", caret)) return index - 1;
  return null;
}
