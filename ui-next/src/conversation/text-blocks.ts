// The model's text as this part of the conversation draws it, until the Markdown renderer of U1-8 draws it block by block: plain text
// with every line break kept, and each fenced block of code apart, in the code face, scrolling sideways rather than wrapping. A fence
// still open (the model is writing inside it) holds the rest of the text. The row draws these blocks and the height estimate counts them,
// so the two agree.

export interface TextBlock {
  readonly kind: "prose" | "code";
  readonly text: string;
  /** A code block's language, as its opening fence names it, or "". */
  readonly language: string;
  /** A code block whose closing fence has not come yet. */
  readonly open: boolean;
}

const FENCE = /^ {0,3}(`{3,}|~{3,})\s*([^\s`]*)/;

/** The text's blocks in order: prose between fences, and each fenced block's code without its fences. */
export function textBlocks(text: string): TextBlock[] {
  const blocks: TextBlock[] = [];
  // A text that has not begun (a segment that just opened) has no block yet.
  if (text === "") return blocks;
  let lines: string[] = [];
  let fence: { readonly marks: string; readonly language: string } | null = null;
  const push = (kind: TextBlock["kind"], language: string, open: boolean): void => {
    if (kind === "prose" && lines.length === 0) return;
    blocks.push({ kind, text: lines.join("\n"), language, open });
    lines = [];
  };
  for (const line of text.split("\n")) {
    const found = FENCE.exec(line);
    if (fence === null && found) {
      // The blank line that ends the prose before a block belongs to neither.
      if (lines.at(-1) === "") lines.pop();
      push("prose", "", false);
      fence = { marks: found[1] ?? "```", language: found[2] ?? "" };
      continue;
    }
    if (fence !== null && found && (found[1] ?? "").startsWith(fence.marks.charAt(0)) && (found[1] ?? "").length >= fence.marks.length && line.trim() === found[1]) {
      push("code", fence.language, false);
      fence = null;
      continue;
    }
    // A blank line right after a block belongs to neither.
    if (fence === null && lines.length === 0 && line === "" && blocks.at(-1)?.kind === "code") continue;
    lines.push(line);
  }
  if (fence !== null) push("code", fence.language, true);
  else push("prose", "", false);
  return blocks;
}
