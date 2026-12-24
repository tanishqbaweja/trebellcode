import { type ReplyChart, replyParts as withoutCharts } from "./charts";

// The marks Codex writes into a reply for the program that shows it (CONV-MARK-01): `::name{key="value"}` on a line or between words, and
// a name with its data between two object replacement characters. None is words of the reply. One that names a file becomes a link to it
// where it stands; a next step to take and a template on offer show below the words, each a press away from the message box; what a mark
// says of the agent's own Git work stays with its steps; and any other gives the words it holds, if it holds any.

/** What a reply offers to go on with: its words on the button, more about it, and what a press puts into the message box. */
export interface ReplyOffer {
  readonly kind: "step" | "template";
  readonly title: string;
  readonly detail: string;
  readonly prompt: string;
}
export interface MarkedReply {
  readonly text: string;
  readonly charts: readonly ReplyChart[];
  readonly offers: readonly ReplyOffer[];
}

const NO_OFFERS: readonly ReplyOffer[] = Object.freeze([]);
const MARKED = /::[a-z][a-z-]*\{|[\uFFFC\uFFFD]/i;
const REFERENCE = /[\uFFFC\uFFFD]([a-z][\w-]*)[\uFFFC\uFFFD](\{[^\r\n]*?\})[\uFFFC\uFFFD]/;
const DIRECTIVE = /(^|\s)::([a-z][a-z-]*)\{((?:\s*[a-z][\w-]*\s*=\s*(?:"(?:[^"\\]|\\.)*"|'[^']*'|[^\s"'{}]+))*\s*)\}/;
const MARK = new RegExp(`${REFERENCE.source}|${DIRECTIVE.source}`, "gim");
const ATTRIBUTE = /([a-z][\w-]*)\s*=\s*(?:"((?:[^"\\]|\\.)*)"|'([^']*)'|([^\s"'{}]+))/gi;
// Code in the text is never read for marks.
const CODE = /(```[\s\S]*?(?:```|$)|~~~[\s\S]*?(?:~~~|$)|`[^`\n]*`)/;

type Fields = Readonly<Record<string, unknown>>;
const isFields = (value: unknown): value is Fields => value !== null && typeof value === "object" && !Array.isArray(value);
function wordsOf(fields: Fields, ...names: readonly string[]): string {
  for (const name of names) {
    const value = fields[name];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number") return String(value);
  }
  return "";
}
const TITLE = ["title", "label", "name"], DETAIL = ["description", "summary", "detail", "subtitle"], PROMPT = ["prompt", "message", "text", "body", "content"];
const LISTS = ["items", "steps", "suggestions", "actions", "templates", "options", "prompts"];

function offersOf(name: string, fields: Fields): ReplyOffer[] {
  const list = LISTS.map(key => fields[key]).find(Array.isArray) as readonly unknown[] | undefined;
  return (list ?? [fields]).flatMap((entry): ReplyOffer[] => {
    const given = typeof entry === "string" ? { text: entry } : isFields(entry) ? entry : {};
    const prompt = wordsOf(given, ...PROMPT, ...TITLE), title = wordsOf(given, ...TITLE, ...PROMPT);
    return prompt ? [{ kind: /template/i.test(name) ? "template" : "step", title, detail: wordsOf(given, ...DETAIL), prompt }] : [];
  });
}
const plain = (words: string): string => words.replace(/([\\[\]])/g, "\\$1").replace(/\s+/g, " ");
/** A link to a file, as Markdown, with what the mark says of it before it. */
function fileLink(fields: Fields, path: string): string {
  const line = wordsOf(fields, "line", "start", "startLine", "start_line", "line_start", "line_range_start"), title = wordsOf(fields, ...TITLE), said = wordsOf(fields, "body", "text", ...DETAIL);
  const link = `[${plain(said || !title ? `${path.split(/[\\/]/).pop() ?? path}${line ? `:${line}` : ""}` : title)}](<${path}${line ? `:${line}` : ""}>)`;
  return said ? `${title ? `**${plain(title)}** ` : ""}${said} ${link}` : link;
}

/** What one mark stands for in the text, its offers told apart; null for one that is no mark of these. */
function meant(name: string, fields: Fields, offers: ReplyOffer[]): string | null {
  if (/visuali[sz]e|inline-vis/i.test(name)) return null;
  const path = wordsOf(fields, "path", "file", "file_path", "filePath");
  if (path) return fileLink(fields, path);
  if (/^git-/i.test(name)) return "";
  if (/next|step|suggest|follow|prompt|task|template|action|option/i.test(name)) {
    offers.push(...offersOf(name, fields));
    return "";
  }
  return [wordsOf(fields, ...TITLE), wordsOf(fields, ...DETAIL, ...PROMPT, "reason")].filter(Boolean).join(": ");
}

function parsed(json: string): Fields | null {
  try {
    const value: unknown = JSON.parse(json);
    return isFields(value) ? value : null;
  } catch {
    return null;
  }
}
const attributes = (raw: string): Fields => Object.fromEntries([...raw.matchAll(ATTRIBUTE)].map(([, key, quoted, single, bare]) => [key, quoted?.replace(/\\(["\\])/g, "$1") ?? single ?? bare ?? ""]));

// Where a mark the text still streams begins, or the text's end: its first characters are no words of the reply.
const OPEN = /(?:^|\s):(?::(?:[a-z][a-z-]*(?:\{[^}]*)?)?)?$/i, OPEN_REFERENCE = /[\uFFFC\uFFFD](?:[a-z][\w-]*(?:[\uFFFC\uFFFD](?:\{[^\r\n]*)?)?)?$/i;
function openMark(text: string): number {
  const at = Math.max(text.search(OPEN), text.search(OPEN_REFERENCE));
  return at < 0 ? text.length : at;
}

/**
 * A reply's words, the charts it names and what it offers. done: the text has ended, so what is left of a mark is only text. marked: its
 * harness writes such marks; in any other's text two colons and a brace are code or prose.
 */
export function readReply(text: string, done: boolean, marked: boolean): MarkedReply {
  const { text: said, charts } = withoutCharts(text, done);
  if (!marked || (!MARKED.test(said) && (done || !OPEN.test(said)))) return { text: said, charts, offers: NO_OFFERS };
  const offers: ReplyOffer[] = [];
  const whole = done ? said : said.slice(0, openMark(said));
  const words = whole.split(CODE).map((part, index) => index % 2 === 1 ? part : part.replace(MARK, (full: string, name: string | undefined, json: string, before: string, directive: string, raw: string) => {
    const fields = name === undefined ? attributes(raw) : parsed(json);
    const stands = fields && meant(name ?? directive, fields, offers);
    return stands === null ? full : (before ?? "") + stands;
  }));
  return { text: words.join("").replace(/\n{3,}/g, "\n\n").trimEnd(), charts, offers: offers.length > 0 ? offers : NO_OFFERS };
}
