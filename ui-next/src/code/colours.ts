import Prism from "prismjs";
import { syntaxLanguage } from "../../../ui/src/syntax-language.js";

// Code in the colours of its language (CONV-STEP-02), by the grammars the classic's Files viewer uses. It is code of its own that only an
// opened step asks for (Code.tsx). Its tones are the interface's own: strength for the words that matter, one warm tint for what is quoted,
// quiet for the rest, so code never competes with the live work's green.

// Prism would colour every code block of the page by itself once it has loaded. Here the caller draws what it is given.
Prism.manual = true;

/** How a piece of code reads: a word of the language, a quoted text, a plain value, a comment, a mark between them, a line of a diff. */
export type Tone = "word" | "quote" | "value" | "note" | "mark" | "added" | "removed";
export interface Piece {
  readonly text: string;
  readonly tone: Tone | null;
}

const NAMES: Readonly<Record<Tone, string>> = {
  word: "keyword atrule important selector tag function builtin class-name function-variable cmdlet",
  quote: "string char attr-value regex template-string triple-quoted-string here-string",
  value: "number boolean constant symbol variable property attr-name parameter",
  note: "comment prolog doctype cdata shebang",
  mark: "operator punctuation entity url",
  added: "inserted inserted-sign",
  removed: "deleted deleted-sign",
};
const TONES: ReadonlyMap<string, Tone> = new Map(Object.entries(NAMES).flatMap(([tone, names]) => names.split(" ").map(name => [name, tone as Tone] as const)));

// Beyond this a grammar takes longer than a press may (PERF-P5), and the text shows as it is.
const LONGEST = 60_000;

/** A text's lines, each in pieces with their tones, or null when its language is not known by its file's name or it is too long to colour. */
export function colouredLines(text: string, file: string): readonly (readonly Piece[])[] | null {
  const language = text.length > LONGEST ? "" : syntaxLanguage(file);
  const grammar = language ? Prism.languages[language] : undefined;
  if (!grammar) return null;
  const lines: Piece[][] = [[]];
  const add = (value: string, tone: Tone | null): void => {
    value.split("\n").forEach((part, index) => {
      if (index > 0) lines.push([]);
      if (part) lines[lines.length - 1]?.push({ text: part, tone });
    });
  };
  const walk = (tokens: Prism.Content, tone: Tone | null): void => {
    for (const token of Array.isArray(tokens) ? tokens : [tokens]) {
      if (typeof token === "string") add(token, tone);
      else walk(token.content, TONES.get(token.type) ?? tone);
    }
  };
  walk(Prism.tokenize(text, grammar), null);
  return lines;
}
