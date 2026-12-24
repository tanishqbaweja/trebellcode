import type { TurnChanges } from "../protocol/wire";
import { exitCodeOf, isTerminalRun, type ToolItem } from "./steps";
import { terminalTail } from "./terminal-text";

// What an opened step shows (CONV-STEP-02), once each, carried over from the classic with its tests (ui/src/activity-details.js,
// ui/src/activity-item.js): a command's line, exit code, folder and duration, then its output, its end kept when it is long; a file
// change's files with what happened to each and its diff, cut with a count of the lines left out; one of Trebell's tools by the text it
// answered with; any other step by its arguments and result as readable text; and a step that did not run by why, in the server's words.

/** A line of a diff, with its tone: a file header (meta), a hunk's head, an added, a removed or an unchanged line. */
export interface DiffLine {
  readonly text: string;
  readonly tone: "meta" | "hunk" | "add" | "del" | "ctx";
}

/** What happened to a file: the words of conv.step.change.*. */
export type ChangeKind = "added" | "changed" | "deleted" | "moved";

/**
 * A file a change touched: its path, what happened to it (with its new path when moved), its diff's first lines and how many more there
 * are, and how many lines it added and removed when the server knows.
 */
export interface FileChangeRow {
  readonly path: string;
  readonly kind: ChangeKind | "";
  readonly movePath: string;
  readonly lines: readonly DiffLine[];
  readonly more: number;
  readonly counts: { readonly added: number; readonly removed: number } | null;
}

/** A file a turn changed (WIRE-CHANGES-01). */
export type TurnChangedFile = TurnChanges["files"][number];

/** A text cut to its first or last lines, and how many lines were left out. */
export interface CutText {
  readonly text: string;
  readonly left: number;
}

// An opened step shows at most this many lines of a diff or of a tool's text, and the last this many of a command's output.
export const DIFF_LINE_LIMIT = 400;
export const TEXT_LINE_LIMIT = 400;

const text = (value: unknown): string => (typeof value === "string" ? value : "");
const joined = (value: unknown): string => (Array.isArray(value) ? value.map(String).join(" ") : text(value));
const lines = (value: string): string[] => value.replace(/\r\n?/g, "\n").replace(/\n$/, "").split("\n");
const record = (value: unknown): Readonly<Record<string, unknown>> | null => (value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null);

/** A command's own line: one a relay harness titled with what it does keeps the line it ran beside it (line, or rawInput), which is shown instead. */
export function commandLine(raw: Readonly<Record<string, unknown>> | null | undefined): string {
  const said = text(raw?.["line"]).trim();
  if (said) return said;
  const input = raw?.["rawInput"];
  const given = record(input);
  const ran = (typeof input === "string" ? input : joined(given?.["command"]) || joined(given?.["cmd"])).trim();
  return ran || joined(raw?.["command"]).trim();
}

/** Whether a step is a command: a command item, or Native's terminal run. */
export const isCommand = (item: ToolItem): boolean => item.type === "commandExecution" || isTerminalRun(item);

/** A file name that stands for the language of a command's line, for its colours: PowerShell's, or a POSIX shell's. */
export const commandLanguage = (line: string): string => (/\b(?:powershell|pwsh)\b|\$env:|^\s*(?:Get|Set|New|Remove|Select|Copy|Move|Test|Write)-[A-Z]/i.test(line) ? "line.ps1" : "line.sh");

/** What an opened command says of itself: the line it ran, its exit code, its folder and its duration, each only when the server reported it. */
export interface CommandFacts {
  readonly line: string;
  readonly exitCode: number | null;
  readonly cwd: string;
  readonly durationMs: number | null;
}

const args = (item: ToolItem): Readonly<Record<string, unknown>> | null => {
  const given = item["arguments"];
  if (typeof given !== "string") return record(given);
  try {
    return record(JSON.parse(given));
  } catch {
    return null;
  }
};

/** A command step's facts: a command item's own fields, or Native's run, whose line is its arguments and whose end is in its output. */
export function commandFacts(item: ToolItem): CommandFacts {
  if (item.type === "commandExecution") {
    const duration = item["durationMs"];
    return { line: commandLine(item), exitCode: exitCodeOf(item), cwd: text(item["cwd"]).trim(), durationMs: typeof duration === "number" && duration >= 0 ? duration : null };
  }
  const given = args(item);
  const output = record(item["rawOutput"]);
  const command = given?.["command"];
  const extra = given?.["args"];
  const line = Array.isArray(command) ? joined(command).trim() : [text(command).trim(), ...(Array.isArray(extra) ? extra.map(String) : [])].filter(Boolean).join(" ");
  const duration = output?.["durationMs"];
  return { line, exitCode: exitCodeOf(output), cwd: text(given?.["cwd"]).trim(), durationMs: typeof duration === "number" && duration >= 0 ? duration : null };
}

/** What a command's harness left out of its output: whether it did, and the file that holds all of it, or null when there is neither. */
export function outputNote(item: ToolItem): { readonly shortened: boolean; readonly logPath: string } | null {
  const shortened = item["outputCut"] === true;
  const logPath = text(item["logPath"]);
  return shortened || logPath ? { shortened, logPath } : null;
}

/** A command's output so far: what streamed into the item, else what Native's run gave as its end. */
export function commandOutput(item: ToolItem): string {
  if (typeof item["aggregatedOutput"] === "string") return item["aggregatedOutput"];
  const output = record(item["rawOutput"]);
  if (!output) return typeof item["rawOutput"] === "string" ? item["rawOutput"] : "";
  const parts = ["stdout", "stderr"].map(name => text(output[name])).filter(Boolean);
  return parts.length > 0 ? parts.join("\n") : text(output["output"]);
}

/** What shows under a running step's line: a command's last lines of output, or how far a connected tool says it is (CONV-LIVE-03). */
export const runningTail = (item: ToolItem, count: number): string => terminalTail(isCommand(item) ? commandOutput(item) : text(item["progress"]), count);

/** A text's first lines when it is long, with how many lines come after them. */
export function cutStart(value: string, limit = TEXT_LINE_LIMIT): CutText {
  const all = lines(value);
  return all.length <= limit ? { text: all.join("\n"), left: 0 } : { text: all.slice(0, limit).join("\n"), left: all.length - limit };
}

/** The lines of a long file around one of its own (null: from its start), the number of the first, and how many lines are left out in all. */
export function cutAround(value: string, line: number | null, limit = TEXT_LINE_LIMIT): CutText & { readonly from: number } {
  const all = lines(value);
  const start = all.length <= limit || line === null ? 0 : Math.max(0, Math.min(all.length - limit, line - 1 - Math.floor(limit / 4)));
  const shown = all.slice(start, start + limit);
  return { text: shown.join("\n"), left: all.length - shown.length, from: start + 1 };
}

function diffTone(line: string): DiffLine["tone"] {
  if (/^(diff --git |index |new file mode |deleted file mode |similarity index |rename (from|to) |--- |\+\+\+ )/.test(line)) return "meta";
  if (line.startsWith("@@")) return "hunk";
  if (line.startsWith("+")) return "add";
  if (line.startsWith("-")) return "del";
  return "ctx";
}
const DIFF_HEADER = /^(diff --git |--- |\+\+\+ |@@ )/m;

/** A unified diff as tinted lines. An added or deleted file's whole text sent as its diff reads as added or removed lines (unless they already are diff lines). */
export function diffLines(diff: unknown, kind: ChangeKind | "" = ""): DiffLine[] {
  const value = text(diff);
  if (!value.trim()) return [];
  const all = lines(value);
  const sign = kind === "added" ? "+" : kind === "deleted" ? "-" : "";
  if (sign && !DIFF_HEADER.test(value) && !all.every(line => !line || line.startsWith(sign))) return all.map(line => ({ text: sign + line, tone: sign === "+" ? "add" : "del" }));
  return all.map(line => ({ text: line, tone: diffTone(line) }));
}

const CHANGE_KINDS: Readonly<Record<string, ChangeKind>> = {
  add: "added",
  added: "added",
  create: "added",
  created: "added",
  delete: "deleted",
  deleted: "deleted",
  remove: "deleted",
  update: "changed",
  updated: "changed",
  edit: "changed",
  modify: "changed",
  modified: "changed",
  move: "moved",
  moved: "moved",
  rename: "moved",
  renamed: "moved",
};

/** Each file a change step touched: its path, what happened to it (added, changed, deleted or moved, with the new path), and its diff, cut. */
export function fileChangeRows(changes: unknown): FileChangeRow[] {
  const list = Array.isArray(changes) ? (changes as unknown[]) : [];
  return list
    .map(record)
    .filter((change): change is Readonly<Record<string, unknown>> => change !== null)
    .map(change => {
      const kind = record(change["kind"]);
      const kindName = String(typeof change["kind"] === "string" ? change["kind"] : (kind?.["type"] ?? change["type"] ?? "")).toLowerCase();
      const movePath = text(kind?.["move_path"] ?? kind?.["movePath"] ?? change["move_path"] ?? change["movePath"]).trim();
      const said: ChangeKind | "" = movePath ? "moved" : (CHANGE_KINDS[kindName] ?? "");
      const all = diffLines(change["diff"], said);
      const { added, removed } = change;
      const counts = typeof added === "number" && typeof removed === "number" ? { added, removed } : null;
      return { path: text(change["path"]).trim(), kind: said, movePath, lines: all.slice(0, DIFF_LINE_LIMIT), more: Math.max(0, all.length - DIFF_LINE_LIMIT), counts };
    })
    .filter(row => row.path || row.lines.length);
}

/**
 * What a turn did to one file, as its diff's first lines and how many more there are: the diff of the turn's own, or those of the steps
 * that changed the file, in the order they ran (items: the turn's, by their ids).
 */
export function turnFileDiff(file: TurnChangedFile, items: (id: string) => ToolItem | undefined): { readonly lines: readonly DiffLine[]; readonly more: number } {
  const parts = file.diff ? [file] : (file.items ?? []).flatMap(id => ((items(id)?.["changes"] ?? []) as readonly TurnChangedFile[]).filter(change => [change.path, change.movePath].some(path => path && (path === file.path || path === file.movePath))));
  const lines = parts.flatMap(part => diffLines(part.diff, CHANGE_KINDS[String(part.kind)] ?? ""));
  return { lines: lines.slice(0, DIFF_LINE_LIMIT), more: Math.max(0, lines.length - DIFF_LINE_LIMIT) + (file.left ?? 0) };
}

/** The text a call answered with, as the server gives it, or one of Trebell's own tools (a repository search's hits grouped by file); null for none. */
export function toolText(item: ToolItem): string | null {
  if (typeof item["answer"] === "string") return item["answer"];
  if (item.type !== "dynamicToolCall") return null;
  if (!String(item["namespace"] ?? "").startsWith("trebell_") && item["textOutput"] !== true) return null;
  if (typeof item["rawOutput"] === "string") return item["rawOutput"];
  const items = Array.isArray(item["contentItems"]) ? (item["contentItems"] as unknown[]) : [];
  const texts = items.map(entry => text(record(entry)?.["text"])).filter(Boolean);
  return texts.length > 0 ? texts.join("\n") : null;
}

/** The file a read showed, as the server gives it (src/step-file.mjs): its own text, the number of its first line where that is known. */
export interface OpenedFile {
  readonly path: string;
  readonly text: string;
  readonly from?: number | undefined;
  readonly note?: string | undefined;
}
export const openedFile = (item: ToolItem): OpenedFile | null => record(item["file"]) as unknown as OpenedFile | null;

/** The whole path of the file or folder a read read, or null: its line names it too, but ends where it does not fit. */
export function readPath(item: ToolItem): string | null {
  const file = openedFile(item);
  if (file) return file.path;
  return item.type === "dynamicToolCall" && item["textOutput"] === true ? text(args(item)?.["filePath"]).trim() || null : null;
}

/** Why a step did not run, in the server's words (its refusal), or null. */
export function refusalText(item: ToolItem): string | null {
  const said = text(record(item["refusal"])?.["text"]).trim();
  return said || null;
}

/** The page a step opened, as its whole address, or null. */
export function pageOf(item: ToolItem): string | null {
  return text(record(item["does"])?.["url"]) || null;
}

/** A page a web search found: its title, its address and, where the harness gave some, a piece of its text. */
export interface SearchHit {
  readonly title: string;
  readonly url: string;
  readonly snippet?: string | undefined;
}
export const searchHits = (item: ToolItem): readonly SearchHit[] => (item.type === "webSearch" && Array.isArray(item["results"]) ? (item["results"] as readonly SearchHit[]) : []);

/**
 * What a call was given that its line does not say already, as data: nothing for one of Trebell's own tools, or a harness's read or
 * question, whose line and text say what it was given.
 */
export function givenData(item: ToolItem): unknown {
  const does = record(item["does"]);
  if (openedFile(item) || String(item["namespace"] ?? "").startsWith("trebell_") || (item["textOutput"] === true && does?.["act"] !== "helper")) return null;
  const given = item.type === "fileChange" ? item["rawInput"] : item["arguments"];
  const all = record(given) ?? args(item);
  if (!all) return given ?? null;
  const said = new Set([does?.["what"], does?.["url"], does?.["text"], does?.["files"]].filter(value => typeof value === "string" && value !== ""));
  return Object.fromEntries(Object.entries(all).filter(([, value]) => !said.has(value)));
}

/** What a call came to when it answered with no text: its result as data. */
export const resultData = (item: ToolItem): unknown => item["result"] ?? item["rawOutput"] ?? item["contentItems"] ?? null;
