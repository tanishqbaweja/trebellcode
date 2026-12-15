// The model's Markdown as it streams, cut into the top-level blocks it has finished and the open tail after them, so a long text is not
// parsed again whole on every frame (CONV-STREAM-01, PERF-P2): each finished block is drawn once and kept, and only the tail is parsed
// again as text arrives. This is the classic window's block splitter (ui/src/markdown-blocks.js) carried over with its tests.
//
// Where a block ends comes from the tail's own parse: a remark step records the root's children as the tail is drawn, and the next text
// moves the children before the open one into a finished block. A child is finished once a blank line follows it and the next child's
// first line is complete: text added later cannot reach back across that, since a list, a fence or indented code goes on only through
// what its next line starts with. Link reference and footnote definitions do reach back, and a carriage return is a line ending the cut
// does not look for, so a text with either is drawn whole.

/** A node of the parsed Markdown as the cut reads it: its kind, where it stands in the text it was parsed from, and its children. */
export interface MarkdownNode {
  readonly type: string;
  readonly children?: readonly MarkdownNode[];
  readonly position?: { readonly start?: { readonly offset?: number }; readonly end?: { readonly offset?: number } };
}

/** One of the root's children in a parse of the tail: where it starts and ends, and whether it begins or ends with indented code. */
export type RootChild = readonly [start: number, end: number, nextToIndentedCode?: boolean];

/** What the parse of a tail found: its text, the root's children, and whether the text must be drawn whole. */
export interface TailParse {
  readonly text: string;
  readonly children: readonly RootChild[];
  readonly whole: boolean;
}

/** A finished block: where it starts in the text, and its text with the line ending after it. */
export interface FinishedBlock {
  readonly from: number;
  readonly text: string;
}

/** What to draw for a text so far: whole, or its finished blocks and the offset the open tail starts at. */
export interface StreamView {
  readonly whole: boolean;
  readonly blocks: readonly FinishedBlock[];
  readonly from: number;
}

/** A remark step: it reads the tree a parse made, with the parsed text in the file's value. */
export type RecordStep = (tree: MarkdownNode, file: { readonly value: unknown }) => void;

/** One text's cut, from its first frame to its last. */
export interface MarkdownStream {
  /** The remark plugin for the tail's parse: what its step finds is used by the next step(). */
  readonly record: () => RecordStep;
  /** Whether the tail just parsed defines a link or a footnote, so the text is to be drawn whole before that frame shows. */
  wantsWhole(): boolean;
  /** What to draw for the text so far. */
  step(text: string): StreamView;
}

const CONTAINERS: ReadonlySet<string> = new Set(["blockquote", "list", "listItem"]);

const defines = (node: MarkdownNode): boolean =>
  (node.children ?? []).some(child => child.type === "definition" || child.type === "footnoteDefinition" || (CONTAINERS.has(child.type) && defines(child)));

// Whether a child begins or ends with indented code. micromark looks past the blank lines after such code for more of it, so how the
// line after them reads depends on what came before the code (after a paragraph an ordered list there must start at 1), and a tail
// parsed on its own reads it afresh: no cut is made next to such code. Fenced code starts at its fence, indented code at its indentation.
function edgeIsIndentedCode(node: MarkdownNode, text: string, edge: (list: readonly MarkdownNode[]) => MarkdownNode | undefined): boolean {
  let at: MarkdownNode | undefined = node;
  while (at && CONTAINERS.has(at.type) && at.children?.length) at = edge(at.children);
  return at?.type === "code" && !/^ {0,3}(?:`{3}|~{3})/.test(text.slice(at.position?.start?.offset ?? 0));
}

const nextToIndentedCode = (node: MarkdownNode, text: string): boolean =>
  edgeIsIndentedCode(node, text, list => list[0]) || edgeIsIndentedCode(node, text, list => list[list.length - 1]);

/**
 * What the parse of a tail found: its text and, for each of the root's children, its offsets and whether it begins or ends with indented
 * code; whole when it defines a link or a footnote (or a child has no position).
 */
export function rootBlocks(tree: MarkdownNode | null | undefined, text: string): TailParse {
  const children: RootChild[] = [];
  for (const child of tree?.children ?? []) {
    const start = child.position?.start?.offset;
    const end = child.position?.end?.offset;
    if (typeof start !== "number" || typeof end !== "number" || !Number.isInteger(start) || !Number.isInteger(end)) return { text, children: [], whole: true };
    children.push([start, end, nextToIndentedCode(child, text)]);
  }
  return { text, children, whole: tree ? defines(tree) : false };
}

/**
 * Where the finished part of a parsed tail ends and the open part starts: the end of the last finished child and the start of the line
 * that begins the child after it, or null while every child can still change. No cut is made on either side of a child that begins or
 * ends with indented code.
 */
export function finishedThrough({ text, children }: Pick<TailParse, "text" | "children">): { readonly end: number; readonly next: number } | null {
  for (let index = children.length - 1; index > 0; index -= 1) {
    const child = children[index];
    const before = children[index - 1];
    if (!child || !before) continue;
    const start = child[0];
    const end = before[1];
    const line = text.lastIndexOf("\n", start - 1) + 1;
    if (before[2] === true || child[2] === true || line <= end || text.indexOf("\n", start) < 0) continue;
    const gap = text.slice(end, line);
    if (/^\s*$/.test(gap) && gap.indexOf("\n") !== gap.lastIndexOf("\n")) return { end, next: line };
  }
  return null;
}

/**
 * One text's cut. step(text) says what to draw for the text so far: whole, or the finished blocks and the offset the tail starts at.
 * record is the remark plugin for the tail's parse; what it finds is used by the next step, and wantsWhole() says when it found a
 * definition, so the text can be drawn whole before that frame shows.
 */
export function markdownStream(): MarkdownStream {
  let blocks: readonly FinishedBlock[] = [];
  let from = 0;
  let prefix = "";
  let whole = false;
  let seen: TailParse | null = null;
  return {
    record: () => (tree, file) => {
      seen = rootBlocks(tree, String(file.value));
    },
    wantsWhole: () => !whole && seen?.whole === true,
    step(text) {
      // A text that does not go on from the one the blocks were cut from (it was read again, or started over) is cut afresh.
      if (!text.startsWith(prefix)) {
        blocks = [];
        from = 0;
        prefix = "";
        whole = false;
      }
      if (!whole && text.includes("\r", from)) whole = true;
      const parsed: TailParse | null = seen;
      if (!whole && parsed && text.startsWith(parsed.text, from)) {
        if (parsed.whole) whole = true;
        else {
          // A finished block keeps the line ending after it: micromark reads a list item or a quote whose last line is a lone tag
          // (<br>) as a paragraph's lazy line before a line ending and as a block of HTML at the very end of a text.
          const cut = finishedThrough(parsed);
          if (cut) {
            blocks = [...blocks, { from, text: parsed.text.slice(0, parsed.text.indexOf("\n", cut.end) + 1) }];
            from += cut.next;
            prefix = text.slice(0, from);
          }
        }
      }
      seen = null;
      return { whole, blocks, from };
    },
  };
}
