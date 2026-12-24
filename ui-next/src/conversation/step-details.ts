import { exitCodeOf, isTerminalRun, type ToolItem } from "./steps";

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

/** A file a change touched: its path, what happened to it (with its new path when moved), its diff's first lines and how many more there are. */
export interface FileChangeRow {
  readonly path: string;
  readonly kind: ChangeKind | "";
  readonly movePath: string;
  readonly lines: readonly DiffLine[];
  readonly more: number;
}

/** A text cut to its first or last lines, and how many lines were left out. */
export interface CutText {
  readonly text: string;
  readonly left: number;
}

// An opened step shows at most this many lines of a diff or of a tool's text, and the last this many of a command's output.
export const DIFF_LINE_LIMIT = 400;
export const TEXT_LINE_LIMIT = 400;
const CONTEXT_LINES = 2;

const text = (value: unknown): string => (typeof value === "string" ? value : "");
const joined = (value: unknown): string => (Array.isArray(value) ? value.map(String).join(" ") : text(value));
const lines = (value: string): string[] => value.replace(/\r\n?/g, "\n").replace(/\n$/, "").split("\n");
const record = (value: unknown): Readonly<Record<string, unknown>> | null => (value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null);

/** A command's own line: one a relay harness titled with what it does keeps the line it ran in rawInput, which is shown instead. */
export function commandLine(raw: Readonly<Record<string, unknown>> | null | undefined): string {
  const input = raw?.["rawInput"];
  const given = record(input);
  const ran = (typeof input === "string" ? input : joined(given?.["command"]) || joined(given?.["cmd"])).trim();
  return ran || joined(raw?.["command"]).trim();
}

/** Whether a step is a command: a command item, or Native's terminal run. */
export const isCommand = (item: ToolItem): boolean => item.type === "commandExecution" || isTerminalRun(item);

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

/** A command's output so far: what streamed into the item, else what Native's run gave as its end. */
export function commandOutput(item: ToolItem): string {
  if (typeof item["aggregatedOutput"] === "string") return item["aggregatedOutput"];
  const output = record(item["rawOutput"]);
  if (!output) return typeof item["rawOutput"] === "string" ? item["rawOutput"] : "";
  const parts = ["stdout", "stderr"].map(name => text(output[name])).filter(Boolean);
  return parts.length > 0 ? parts.join("\n") : text(output["output"]);
}

/** The last count lines of a command's output, as a running step's line shows them under it (CONV-LIVE-03). */
export function lastLines(output: string, count: number): string {
  const all = lines(output);
  return all.slice(-count).join("\n");
}

/** What shows under a running step's line: a command's last lines of output, or how far a connected tool says it is (CONV-LIVE-03). */
export const runningTail = (item: ToolItem, count: number): string => lastLines(isCommand(item) ? commandOutput(item) : text(item["progress"]), count);

/** A text's last lines when it is long, where a command's failure shows, with how many lines come before them. */
export function cutEnd(value: string, limit = TEXT_LINE_LIMIT): CutText {
  const all = lines(value);
  return all.length <= limit ? { text: all.join("\n"), left: 0 } : { text: all.slice(-limit).join("\n"), left: all.length - limit };
}

/** A text's first lines when it is long, with how many lines come after them. */
export function cutStart(value: string, limit = TEXT_LINE_LIMIT): CutText {
  const all = lines(value);
  return all.length <= limit ? { text: all.join("\n"), left: 0 } : { text: all.slice(0, limit).join("\n"), left: all.length - limit };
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

/** The text before and after an edit, as a harness may send it: the lines that differ, with up to two unchanged lines around them. */
export function textChangeLines(oldText: unknown, newText: unknown): DiffLine[] {
  const before = typeof oldText === "string" && oldText.length ? lines(oldText) : [];
  const after = typeof newText === "string" && newText.length ? lines(newText) : [];
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start += 1;
  let end = 0;
  while (end < before.length - start && end < after.length - start && before[before.length - 1 - end] === after[after.length - 1 - end]) end += 1;
  if (start === before.length && start === after.length) return [];
  const from = Math.max(0, start - CONTEXT_LINES);
  const rows: DiffLine[] = [];
  if (before.length && from > 0) rows.push({ text: `@@ line ${String(from + 1)} @@`, tone: "hunk" });
  for (const line of before.slice(from, start)) rows.push({ text: " " + line, tone: "ctx" });
  for (const line of before.slice(start, before.length - end)) rows.push({ text: "-" + line, tone: "del" });
  for (const line of after.slice(start, after.length - end)) rows.push({ text: "+" + line, tone: "add" });
  for (const line of after.slice(after.length - end, after.length - end + CONTEXT_LINES)) rows.push({ text: " " + line, tone: "ctx" });
  return rows;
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
      const all = text(change["diff"]).trim() ? diffLines(change["diff"], said) : textChangeLines(change["oldText"], change["newText"]);
      return { path: text(change["path"]).trim(), kind: said, movePath, lines: all.slice(0, DIFF_LINE_LIMIT), more: Math.max(0, all.length - DIFF_LINE_LIMIT) };
    })
    .filter(row => row.path || row.lines.length);
}

/**
 * A Native exact edit (trebell_workspace/replace_text, one pair or an edits list) that went through, as a file change: the file it changed
 * and the diff Trebell returned for it. An edit that failed, is still running or carries no diff has none (null), and its step keeps
 * showing the call itself.
 */
export function nativeEditChanges(item: ToolItem): { path: string; kind: "edit"; diff: string }[] | null {
  if (item.type !== "dynamicToolCall" || item["namespace"] !== "trebell_workspace" || item["tool"] !== "replace_text" || item["status"] === "failed") return null;
  const output = record(item["rawOutput"]);
  const diff = text(output?.["diff"]);
  if (!output || !diff.trim() || output["success"] === false) return null;
  const path = text(args(item)?.["path"]).trim() || text(output["path"]).trim();
  return [{ path, kind: "edit", diff }];
}

/** The text one of Trebell's tools answered with (a repository search's hits grouped by file), or null when it answered with none. */
export function toolText(item: ToolItem): string | null {
  if (item.type !== "dynamicToolCall") return null;
  if (!String(item["namespace"] ?? "").startsWith("trebell_") && item["textOutput"] !== true) return null;
  if (typeof item["rawOutput"] === "string") return item["rawOutput"];
  const items = Array.isArray(item["contentItems"]) ? (item["contentItems"] as unknown[]) : [];
  const texts = items.map(entry => text(record(entry)?.["text"])).filter(Boolean);
  return texts.length > 0 ? texts.join("\n") : null;
}

/** The whole path of the file or folder an OpenCode read read, or null: its line names it too, but ends where it does not fit. */
export function readPath(item: ToolItem): string | null {
  return item.type === "dynamicToolCall" && item["textOutput"] === true ? text(args(item)?.["filePath"]).trim() || null : null;
}

/** Why a step did not run, in the server's words (its refusal), or null. */
export function refusalText(item: ToolItem): string | null {
  const said = text(record(item["refusal"])?.["text"]).trim();
  return said || null;
}

/** A step's arguments and its result as readable text, for a step with no readable form of its own (an MCP tool, any other). */
export function readableText(item: ToolItem): string {
  const parts: string[] = [];
  const show = (value: unknown): string => (typeof value === "string" ? value : JSON.stringify(value, null, 2));
  const given = item["arguments"] ?? item["input"];
  if (given !== undefined && given !== null) parts.push(show(given));
  const result = item["result"] ?? item["rawOutput"] ?? item["contentItems"];
  if (result !== undefined && result !== null) parts.push(show(result));
  return parts.join("\n\n");
}
