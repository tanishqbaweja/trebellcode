import { privateIn } from "../../../src/people-shapes.mjs";

// The bars over private details while the person shares their screen (SETTINGS-PRIVATE-01). The browser draws them over ranges of the text that
// is in the page, whoever drew it, so no part of the UI knows of them, and the text stays what it is to select, copy and send. What changes in
// the page is looked at before the next frame is painted.

/** What stands in the place of a piece where no bar can: an alert, a tooltip. */
const BLOCKS = "\u2588".repeat(5);
export const inBlocks = (text: string): string => privateIn(text).reduceRight((shown, { start, end }) => shown.slice(0, start) + BLOCKS + shown.slice(end), text);

/** What a person types is theirs to see. */
const TYPED = "input,textarea,select,[contenteditable],script,style";
/** Where text still grows: the open end of a reply, thinking, and the last lines of a running step. */
const GROWS = '[data-tb="md.block"][data-tb-state="open"],[data-tb="turn.item"][data-tb-state="streaming"],[data-tb="step.tail"]';
/** The last word of a text, with the number before it: "USD" would make it a sum. */
const LAST = /(?:[\d.,]*\d[\d.,]*\s+)?\S*$/;

type Kinds = Record<"bars" | "waits", StaticRange[]>;
/** Text nodes that read as one text, by where each starts in it. */
interface Flow {
  readonly text: string;
  readonly nodes: readonly Text[];
  readonly starts: readonly number[];
}

export function startCover(root: HTMLElement): () => void {
  const lights = { bars: new Highlight(), waits: new Highlight() };
  CSS.highlights.set("tb-cover", lights.bars);
  CSS.highlights.set("tb-wait", lights.waits);
  const drawn = new Map<Element, Kinds>();
  let displays = new Map<Element, boolean>();
  const inline = (element: Element): boolean => {
    let is = displays.get(element);
    if (is === undefined) displays.set(element, (is = ["inline", "contents"].includes(getComputedStyle(element).display)));
    return is;
  };
  /** The element whose text reads as one: a paragraph, a line, a button. */
  const blockOf = (node: Node): Element | null => {
    let at = node instanceof Element ? node : node.parentElement;
    while (at && at !== root && inline(at)) at = at.parentElement;
    return at;
  };
  const flowOf = (block: Element): Flow => {
    const nodes: Text[] = [], starts: number[] = [], walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let text = "";
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node instanceof Text) {
        if (blockOf(node) !== block) {
          if (!text.endsWith("\n")) text += "\n";
          continue;
        }
        nodes.push(node);
        starts.push(text.length);
        text += node.data;
      } else if ((node as Element).tagName === "BR") text += "\n";
    }
    return { text, nodes, starts };
  };
  const rangeOf = ({ nodes, starts }: Flow, start: number, end: number): StaticRange => {
    const at = (position: number, last: boolean): readonly [Text, number] => {
      let index = starts.length - 1;
      while (index > 0 && (last ? starts[index]! >= position : starts[index]! > position)) index -= 1;
      return [nodes[index]!, Math.min(position - starts[index]!, nodes[index]!.length)];
    };
    const [startContainer, startOffset] = at(start, false), [endContainer, endOffset] = at(end, true);
    return new StaticRange({ startContainer, startOffset, endContainer, endOffset });
  };
  const clear = (block: Element): void => {
    const held = drawn.get(block);
    if (!held) return;
    for (const range of held.bars) lights.bars.delete(range);
    for (const range of held.waits) lights.waits.delete(range);
    drawn.delete(block);
  };
  /** Whether what a block holds is the end of a text that still grows. */
  const isEnd = (block: Element, last: Text): boolean => {
    const growing = block.closest(GROWS);
    if (!growing) return false;
    const walker = document.createTreeWalker(growing, NodeFilter.SHOW_TEXT);
    let end: Node | null = null;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) if ((node as Text).data.trim() !== "") end = node;
    return end === last || end === null;
  };
  const cover = (block: Element): void => {
    clear(block);
    if (block.closest(TYPED)) return;
    const flow = flowOf(block), last = flow.nodes.findLast(node => node.data.trim() !== "");
    if (!last) return;
    const held: Kinds = { bars: privateIn(flow.text, { code: block.closest("pre") !== null }).map(({ start, end }) => rangeOf(flow, start, end)), waits: [] };
    if (isEnd(block, last)) {
      const start = LAST.exec(flow.text)!.index;
      if (start < flow.text.length) held.waits.push(rangeOf(flow, start, flow.text.length));
    }
    if (held.bars.length + held.waits.length === 0) return;
    for (const range of held.bars) lights.bars.add(range);
    for (const range of held.waits) lights.waits.add(range);
    drawn.set(block, held);
  };
  const blocksIn = (node: Node, blocks: Set<Element>): void => {
    if (node instanceof Text) {
      const block = blockOf(node);
      if (block) blocks.add(block);
      return;
    }
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    for (let text = walker.nextNode(); text; text = walker.nextNode()) if ((text as Text).data.trim() !== "") blocksIn(text, blocks);
  };
  const look = (records: readonly MutationRecord[]): void => {
    displays = new Map();
    const blocks = new Set<Element>();
    for (const { type, target, addedNodes } of records) {
      if (!target.isConnected) continue;
      if (type === "attributes") blocksIn(target, blocks);
      else {
        const block = blockOf(target);
        if (block) blocks.add(block);
        for (const node of addedNodes) if (node.isConnected) blocksIn(node, blocks);
      }
    }
    // What is gone needs no bar, and a word that waited may be whole now that something follows it.
    for (const [block, { waits }] of drawn) if (!block.isConnected) clear(block); else if (waits.length > 0) blocks.add(block);
    for (const block of blocks) cover(block);
  };
  const observer = new MutationObserver(look);
  observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["data-tb-state"] });
  const first = new Set<Element>();
  blocksIn(root, first);
  for (const block of first) cover(block);

  // A tooltip of the browser's own is text no bar reaches.
  let tip: { readonly on: Element; readonly title: string } | null = null;
  const restore = (): void => {
    if (tip && tip.on.getAttribute("title") === inBlocks(tip.title)) tip.on.setAttribute("title", tip.title);
    tip = null;
  };
  const over = (event: Event): void => {
    const on = event.target instanceof Element ? event.target.closest("[title]") : null, title = on?.getAttribute("title") ?? "";
    if (on === tip?.on) return;
    restore();
    if (!on || inBlocks(title) === title) return;
    tip = { on, title };
    on.setAttribute("title", inBlocks(title));
  };
  root.addEventListener("pointerover", over, true);
  return () => {
    root.removeEventListener("pointerover", over, true);
    restore();
    observer.disconnect();
    CSS.highlights.delete("tb-cover");
    CSS.highlights.delete("tb-wait");
  };
}
