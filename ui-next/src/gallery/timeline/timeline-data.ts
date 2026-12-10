// The synthetic timeline the gallery's virtual list pages draw (U1-4): a long thread of rows of very different heights, made the same
// way on every page and on every load, so the pages can be measured against each other. A row's kind and words follow from its id
// alone, and its key is made from the id, so a row keeps its key when older rows are added above it or newer rows below.

/** The kinds of row the timeline mixes: a person's message, a short line, a long reply, a tool line and a code block. */
export type TimelineRowKind = "person" | "line" | "paragraph" | "tool" | "code";

export interface TimelineRow {
  readonly id: number;
  readonly key: string;
  readonly kind: TimelineRowKind;
  readonly text: string;
}

/** How many rows a page starts with. */
export const TIMELINE_ROWS = 5_000;

// A small seeded generator (mulberry32): the same seed gives the same numbers in every browser.
function generator(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const rowSeed = (id: number): number => (Math.imul(id, 2_654_435_761) ^ 0x5bd1e995) >>> 0;
const between = (next: () => number, low: number, high: number): number => low + Math.floor(next() * (high - low + 1));
const pick = <T>(next: () => number, list: readonly T[]): T => list[Math.floor(next() * list.length)] as T;

const WORDS = [
  "the", "the", "the", "a", "a", "this", "that", "each", "every", "one", "two", "its", "their", "our",
  "relay", "window", "thread", "turn", "item", "row", "server", "socket", "frame", "delta", "store", "page", "list", "scroll",
  "height", "estimate", "reader", "history", "reply", "tool", "command", "output", "file", "path", "test", "build", "budget",
  "chunk", "bundle", "module", "function", "value", "record", "key", "index", "offset", "view", "text", "block", "line", "change",
  "branch", "commit", "review", "check", "limit", "queue", "cache", "request", "answer", "error", "notice", "setting", "project",
  "keeps", "sends", "reads", "writes", "checks", "moves", "grows", "holds", "takes", "gives", "finds", "starts", "stops", "draws",
  "measures", "opens", "closes", "waits", "runs", "passes", "fails", "returns", "adds", "drops", "names", "shows",
  "and", "or", "then", "when", "while", "before", "after", "so", "because", "with", "without", "from", "into", "over", "under",
  "only", "once", "again", "still", "first", "last", "next", "new", "old", "same", "other", "whole", "short", "long", "small",
  "large", "slow", "fast", "early", "late", "open", "closed", "busy", "free", "near", "far", "above", "below", "at", "to", "in",
  "of", "for", "by", "on", "as", "it", "is", "was", "be", "not", "no", "more", "less", "most", "least",
] as const;

const NAMES = [
  "rows", "turn", "items", "frame", "store", "relay", "window", "height", "offset", "reader", "history", "batch", "queue", "delta",
  "record", "pending", "measured", "visible", "anchor", "estimate", "thread", "socket", "result", "options", "budget", "chunk",
] as const;
const CALLS = ["read", "write", "measure", "send", "draw", "update", "find", "start", "stop", "settle", "resume", "list"] as const;
const COMMANDS = ["npm test", "npm run build", "git status", "git diff --stat", "node --test", "npm run typecheck"] as const;
const FOLDERS = ["src", "ui-next/src", "tests", "scripts", "docs/ui-spec"] as const;
const VERBS = ["Ran", "Read", "Edited", "Searched", "Listed", "Created"] as const;

function sentence(next: () => number, low: number, high: number): string {
  const words: string[] = [];
  for (let count = between(next, low, high); words.length < count; ) words.push(pick(next, WORDS));
  const text = words.join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1) + ".";
}

function sentences(next: () => number, low: number, high: number): string {
  const parts: string[] = [];
  for (let count = between(next, low, high); parts.length < count; ) parts.push(sentence(next, 6, 18));
  return parts.join(" ");
}

function codeLine(next: () => number): string {
  const name = (): string => pick(next, NAMES);
  switch (between(next, 0, 5)) {
    case 0:
      return `const ${name()} = await ${name()}.${pick(next, CALLS)}(${name()});`;
    case 1:
      return `if (${name()}.length > ${between(next, 1, 400)}) return ${name()};`;
    case 2:
      return `for (const ${name()} of ${name()}) ${name()}.${pick(next, CALLS)}(${name()});`;
    case 3:
      return `${name()}.${pick(next, CALLS)}({ ${name()}, ${name()}: ${between(next, 0, 9_999)} });`;
    case 4:
      return `// ${sentence(next, 4, 12)}`;
    default:
      return `return ${name()}.filter(${name()} => ${name()}.${name()} !== ${name()});`;
  }
}

function codeBlock(next: () => number): string {
  const lines: string[] = [];
  let depth = 0;
  for (let count = between(next, 3, 40); lines.length < count; ) {
    const roll = next();
    if (roll < 0.12 && depth < 4) {
      lines.push(`${"  ".repeat(depth)}export function ${pick(next, NAMES)}(${pick(next, NAMES)}, ${pick(next, NAMES)}) {`);
      depth += 1;
    } else if (roll < 0.22 && depth > 0) {
      depth -= 1;
      lines.push(`${"  ".repeat(depth)}}`);
    } else {
      lines.push("  ".repeat(depth) + codeLine(next));
    }
  }
  while (depth > 0) {
    depth -= 1;
    lines.push(`${"  ".repeat(depth)}}`);
  }
  return lines.join("\n");
}

function toolLine(next: () => number): string {
  const verb = pick(next, VERBS);
  if (verb === "Ran") return `Ran ${pick(next, COMMANDS)} -- ${pick(next, NAMES)}`;
  return `${verb} ${pick(next, FOLDERS)}/${pick(next, NAMES)}/${pick(next, NAMES)}.ts`;
}

function rowKind(next: () => number): TimelineRowKind {
  const roll = next();
  if (roll < 0.1) return "person";
  if (roll < 0.35) return "line";
  if (roll < 0.65) return "paragraph";
  if (roll < 0.9) return "tool";
  return "code";
}

/** The text a row of this kind starts with, from its own generator. */
function rowText(kind: TimelineRowKind, next: () => number): string {
  switch (kind) {
    case "person":
      return sentences(next, 1, 3);
    case "line":
      return sentence(next, 4, 9);
    case "paragraph":
      return Array.from({ length: between(next, 1, 3) }, () => sentences(next, 2, 8)).join("\n\n");
    case "tool":
      return toolLine(next);
    case "code":
      return codeBlock(next);
  }
}

/** The row with this id: the same kind and words every time. */
export function timelineRow(id: number): TimelineRow {
  const next = generator(rowSeed(id));
  const kind = rowKind(next);
  return { id, key: `r${id}`, kind, text: rowText(kind, next) };
}

/** A new row added at the end while a turn runs: a reply starts empty and grows as text streams in. */
export function appendedRow(id: number, kind: "paragraph" | "tool"): TimelineRow {
  return { id, key: `r${id}`, kind, text: kind === "tool" ? toolLine(generator(rowSeed(id))) : "" };
}

// The streamed text: one long reply made once, the same on every page, and read in order from a running offset.
const STREAM_LENGTH = 1 << 18;
let streamText: string | null = null;

function makeStreamText(): string {
  const next = generator(0x7eb311);
  const parts: string[] = [];
  let length = 0;
  while (length < STREAM_LENGTH) {
    const part = sentences(next, 3, 9) + "\n\n";
    parts.push(part);
    length += part.length;
  }
  return parts.join("").slice(0, STREAM_LENGTH);
}

/** The next characters of the streamed reply, from offset on, wrapping round at its end. */
export function streamSlice(offset: number, length: number): string {
  streamText ??= makeStreamText();
  let text = "";
  for (let at = offset % STREAM_LENGTH; text.length < length; at = 0) text += streamText.slice(at, at + length - text.length);
  return text;
}

/** The rows a page holds, the ids its next older and newer rows take, how much of the stream it has drawn, and how it last changed. */
export interface TimelineState {
  readonly rows: readonly TimelineRow[];
  readonly firstId: number;
  readonly nextId: number;
  readonly streamed: number;
  /** The last change added rows at the top, as a page of history does. */
  readonly prepended: boolean;
}

export type TimelineAction =
  | { readonly type: "prepend"; readonly count: number }
  | { readonly type: "append"; readonly kind: "paragraph" | "tool" }
  | { readonly type: "stream"; readonly chars: number };

export function startTimeline(): TimelineState {
  return { rows: Array.from({ length: TIMELINE_ROWS }, (_, id) => timelineRow(id)), firstId: 0, nextId: TIMELINE_ROWS, streamed: 0, prepended: false };
}

/** The timeline after one change. Every row the change does not touch keeps its object, so a row drawn from it can skip drawing. */
export function timelineReducer(state: TimelineState, action: TimelineAction): TimelineState {
  switch (action.type) {
    case "prepend": {
      const firstId = state.firstId - action.count;
      const older = Array.from({ length: action.count }, (_, index) => timelineRow(firstId + index));
      return { ...state, rows: [...older, ...state.rows], firstId, prepended: true };
    }
    case "append":
      return { ...state, rows: [...state.rows, appendedRow(state.nextId, action.kind)], nextId: state.nextId + 1, prepended: false };
    case "stream": {
      const last = state.rows.at(-1);
      if (!last) return state;
      const grown = { ...last, text: last.text + streamSlice(state.streamed, action.chars) };
      return { ...state, rows: state.rows.with(-1, grown), streamed: state.streamed + action.chars, prepended: false };
    }
  }
}
