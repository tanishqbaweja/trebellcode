import type { StepPicture } from "../protocol/wire";
import type { StringId, StringValues } from "../strings/strings";
import { t } from "../strings/strings";

// A tool step's words, kind and status (CONV-STEP-01, CONV-STEP-03, CONV-GROUP-01), carried over from the classic's rules with their
// tests (ui/src/tool-activity.js, the naming in ui/src/activity-item.js and the status in ui/src/activity-details.js): what a call does
// is read from its tool's name or the kind it reports, and what it acted on from its arguments, Trebell Native's own names first:
// "Read src/parser.mjs", "Looked for slugify in src", "npm test". A change names what it attempts until it went through. Missing
// arguments never invent a name. The words are the string module's (strings.md), filled with what the call names; a command's line is the
// call's own words, which show as they come.

/** A step's words: one of the string module's strings with its values, or the call's own words (a command line), shown as data. */
export type StepWords = { readonly kind: "string"; readonly id: StringId; readonly values?: StringValues } | { readonly kind: "data"; readonly text: string };

/** What a call does, in CONV-GROUP-01's order: a command, an edit, a write, a search, a read, or another step. */
export type StepAction = "command" | "edit" | "write" | "search" | "read" | "other";
export const STEP_ACTIONS: readonly StepAction[] = ["command", "edit", "write", "search", "read", "other"];

/** A step's status as its line reads it (CONV-STEP-03): the server's, with a command's exit code and the end of its turn taken in. */
export type StepStatus = "running" | "done" | "failed" | "declined" | "notAllowed" | "notRun" | "awaitingApproval" | "stopped" | "pending";

/** The words as the step's line shows them. */
export const wordsText = (words: StepWords): string => (words.kind === "data" ? words.text : t(words.id, words.values));

const said = (id: StringId, values?: StringValues): StepWords => (values ? { kind: "string", id, values } : { kind: "string", id });

// The argument names each harness's documented tool schemas give the four things a step can name: file (what a read, edit or write
// acts on), text (what a search looks for), files (the file pattern a search keeps to) and folder (where it looks).
const DOCUMENTED_ARGUMENTS: readonly Readonly<Record<"file" | "text" | "files" | "folder", readonly string[]>>[] = [
  // Trebell Native (shared-tool-catalog.mjs, repository-tool-catalog.mjs): read_file, write_file, replace_text and read_source take
  // path; search_code, search_files and search_symbols take query, and glob and path as their scope; list takes path. Codex calls
  // Native's repository tools as its dynamic tools, so it sends these same names.
  { file: ["path"], text: ["query"], files: ["glob"], folder: ["path"] },
  // Claude Code (the Agent SDK's tool inputs): Read, Write and Edit take file_path, NotebookEdit notebook_path; Grep takes pattern (its
  // text), glob and path; Glob takes pattern (its file pattern, see FILE_FINDERS) and path.
  { file: ["file_path", "notebook_path"], text: ["pattern"], files: ["glob"], folder: ["path"] },
  // OpenCode: read, write and edit take filePath (1.x) or path (its current tools); grep takes pattern, include and path; glob takes
  // pattern and path; list takes path.
  { file: ["filePath", "path"], text: ["pattern"], files: ["include"], folder: ["path"] },
  // ACP leaves a call's raw input to its agent. Gemini CLI's file tools, which Antigravity carries on: read_file, write_file and replace
  // take file_path; grep_search takes pattern, include and path; glob takes pattern and path; list_directory dir_path.
  { file: ["file_path"], text: ["pattern"], files: ["include"], folder: ["path", "dir_path"] },
];

// Each thing's names in the order they are read: Trebell Native's own first, then the other harnesses' in the order above, a name two
// harnesses share at its first place. A call that sends more than one is named by the first that holds text.
const readOrder = (thing: "file" | "text" | "files" | "folder"): readonly string[] => [...new Set(DOCUMENTED_ARGUMENTS.flatMap(harness => harness[thing]))];
const READ_ORDER = { file: readOrder("file"), text: readOrder("text"), files: readOrder("files"), folder: readOrder("folder") } as const;

// A tool that finds files by their names (Claude Code's Glob, OpenCode's glob, the ACP agents' glob) documents its file pattern as
// "pattern", the name every content search documents its text under.
const FILE_FINDERS: ReadonlySet<string> = new Set(["glob"]);
const FINDER_PATTERN = "pattern";

// Each action with the tool names that mean it, as plain words (see toolWord). When a call's name and its kind disagree, the action higher
// in this list is the one shown: a command can do anything, an edit or write changes files, a search or read only looks.
const ACTIONS: readonly (readonly [StepAction, string])[] = [
  ["command", "bash shell terminal"],
  ["edit", "edit editfile replacetext"],
  ["write", "write writefile"],
  ["search", "find glob grep list ls rg searchcode searchfiles searchsymbols"],
  ["read", "read readfile readsource"],
];
const ACTION_OF_WORD = new Map<string, StepAction>(ACTIONS.flatMap(([action, words]) => words.split(" ").map(word => [word, action] as const)));
const PRECEDENCE = new Map<StepAction, number>(ACTIONS.map(([action], place) => [action, place]));
// The kinds of the Agent Client Protocol that name one of these actions; its other kinds (delete, move, fetch, think) name none.
const ACTION_OF_KIND = new Map<string, StepAction>([
  ["execute", "command"],
  ["edit", "edit"],
  ["search", "search"],
  ["read", "read"],
]);

type Args = Readonly<Record<string, unknown>>;

const textOf = (value: unknown): string | undefined => (typeof value === "string" ? value.trim() || undefined : undefined);
const isPlainObject = (value: unknown): value is Args => typeof value === "object" && value !== null && !Array.isArray(value);

/** A call's arguments as an object: harnesses send them as one, or as the same object written as JSON text. */
export function argumentObject(value: unknown): Args | undefined {
  let parsed = value;
  if (typeof value === "string") {
    if (!value.trim().startsWith("{")) return undefined;
    try {
      parsed = JSON.parse(value);
    } catch {
      return undefined;
    }
  }
  return isPlainObject(parsed) ? parsed : undefined;
}

// The trimmed text of the first of these argument names that holds any; a blank or non-text value is passed over.
const firstText = (args: Args | undefined, names: readonly string[]): string | undefined => names.reduce<string | undefined>((found, name) => found ?? textOf(args?.[name]), undefined);

// A tool name as a plain word: "read_file", "Read File" and "read-file" are all "readfile". A name that carries its MCP server
// ("github.read_file", "mcp__db__find", "server/grep") gives none, so a server's tool is never taken for a local read or search.
function toolWord(name: unknown): string | undefined {
  const bare = textOf(name);
  if (bare === undefined || ["__", ".", "/"].some(mark => bare.includes(mark))) return undefined;
  return bare.toLowerCase().split(/[\s_-]+/).join("");
}

// A folder by its last part: "src/components" is "components" and "ui/src/" is "src". One made only of "." parts names none.
const lastFolderPart = (folder: string | undefined): string | undefined => folder?.split(/[\\/]+/).filter(part => part !== "" && part !== ".").pop();

// What a search says it looked for, which files it kept to and where. On a file finder "pattern" is the file pattern, read before the
// other file pattern names, and never the text.
interface SearchTerms {
  readonly text?: string | undefined;
  readonly files?: string | undefined;
  readonly folder?: string | undefined;
}
function searchTerms(args: Args | undefined, tool: unknown): SearchTerms {
  const finder = FILE_FINDERS.has(toolWord(tool) ?? "");
  const textNames = finder ? READ_ORDER.text.filter(name => name !== FINDER_PATTERN) : READ_ORDER.text;
  const fileNames = finder ? [FINDER_PATTERN, ...READ_ORDER.files] : READ_ORDER.files;
  return { text: firstText(args, textNames), files: firstText(args, fileNames), folder: lastFolderPart(firstText(args, READ_ORDER.folder)) };
}

/** The line of a command: one given as a list is its items joined by spaces (its args are not read then), one given as text is followed by its args. */
export function commandLineOf(args: Args | undefined): string | undefined {
  const command = args?.["command"];
  if (Array.isArray(command)) return command.map(String).join(" ").trim() || undefined;
  const program = textOf(command);
  if (program === undefined) return undefined;
  const given = args?.["args"];
  return Array.isArray(given) ? [program, ...given.map(String)].join(" ") : program;
}

/** What a call does: "command", "edit", "write", "search", "read", or "other" when neither its name nor its kind says. */
export function classifyToolCall({ namespace, tool, kind }: { readonly namespace?: unknown; readonly tool?: unknown; readonly kind?: unknown } = {}): StepAction {
  const word = toolWord(tool);
  // "run" is a command as Native's terminal tool only; another server's run could be anything.
  const byName = word === "run" && namespace === "trebell_terminal" ? "command" : ACTION_OF_WORD.get(word ?? "");
  const byKind = ACTION_OF_KIND.get(textOf(kind)?.toLowerCase() ?? "");
  const named = [byName, byKind].filter((action): action is StepAction => action !== undefined);
  if (named.length === 0) return "other";
  return named.reduce((first, action) => ((PRECEDENCE.get(action) ?? 0) < (PRECEDENCE.get(first) ?? 0) ? action : first));
}

/**
 * A search's words. Its text comes first, else its file pattern: "Looked for {text}", "Listed {pattern}", followed by " in {folder}" when
 * it names a folder. One that names only a folder is "Looked in {folder}", one that names none of them undefined. tool: the call's tool
 * name, when there is one, so that a file finder's pattern reads as its file pattern.
 */
export const searchToolWords = (args: Args | undefined, tool?: unknown): StepWords | undefined => termWords(searchTerms(args, tool));
function termWords({ text, files, folder }: SearchTerms): StepWords | undefined {
  if (text !== undefined) return folder === undefined ? said("conv.step.lookedFor", { text }) : said("conv.step.lookedForIn", { text, folder });
  if (files !== undefined) return folder === undefined ? said("conv.step.listed", { pattern: files }) : said("conv.step.listedIn", { pattern: files, folder });
  return folder === undefined ? undefined : said("conv.step.lookedIn", { folder });
}

/** A path as it reads in its thread: from the thread's folder when it is inside it, with slashes on every system, else as it came. */
export function shownPath(path: string, folder: string | null = null): string {
  const flat = (value: string): string => value.replace(/\\/g, "/").replace(/\/+$/, "");
  const root = flat(folder ?? "");
  const whole = flat(path);
  // Windows compares names without their case, and takes either slash.
  const windows = /^[a-z]:\//i.test(root);
  const same = (value: string): string => (windows ? value.toLowerCase() : value);
  if (root !== "" && same(whole).startsWith(`${same(root)}/`)) return whole.slice(root.length + 1);
  return windows && !/^(?:[a-z]:|[\\/])/i.test(path) ? whole : path;
}

// An edit or write is named by its file. Only one that went through (completed, or from a harness that sends no status) names a change;
// one that waits on its approval, runs, failed, was declined, stopped or did not run names what is attempted ("Write notes.txt").
function fileChangeWords(args: Args | undefined, status: unknown, done: StringId, attempted: StringId): StepWords | undefined {
  const file = firstText(args, READ_ORDER.file);
  if (file === undefined) return undefined;
  return said(status == null || status === "completed" ? done : attempted, { file });
}

interface Call {
  readonly namespace?: unknown;
  readonly tool?: unknown;
  readonly kind?: unknown;
  readonly status?: unknown;
  readonly arguments?: unknown;
  readonly input?: unknown;
}

const WORDS_OF_ACTION: Readonly<Record<StepAction, (args: Args, call: Call) => StepWords | undefined>> = {
  read: args => {
    const file = firstText(args, READ_ORDER.file);
    return file === undefined ? said("conv.step.readFile") : said("conv.step.read", { file });
  },
  edit: (args, { status }) => fileChangeWords(args, status, "conv.step.edited", "conv.step.edit"),
  write: (args, { status }) => fileChangeWords(args, status, "conv.step.wrote", "conv.step.write"),
  // A search whose arguments name no text, file pattern or folder, such as a listing given only a depth.
  search: (args, { tool }) => searchToolWords(args, tool) ?? (Object.keys(args).length > 0 ? said("conv.step.lookedThrough") : undefined),
  command: args => {
    const line = commandLineOf(args);
    return line === undefined ? undefined : { kind: "data", text: line };
  },
  other: () => undefined,
};

/** The words of a dynamic (Native's or a harness's) tool call, or undefined when its tool's own name is the best there is. Reads, searches and commands claim no outcome, so a failed one keeps its words. */
export function dynamicToolWords(call: Call = {}): StepWords | undefined {
  const args = argumentObject(call.arguments) ?? argumentObject(call.input) ?? {};
  return WORDS_OF_ACTION[classifyToolCall(call)](args, call);
}

// What a call of a harness's tool does, as the server reads it (src/step-meaning.mjs), by the string that says it and the value it names.
const MEANINGS: Readonly<Record<string, readonly [id: StringId, value?: string]>> = {
  read: ["conv.step.read", "file"],
  page: ["conv.step.page", "page"],
  helper: ["conv.step.helper", "task"],
  tell: ["conv.step.helperTold", "what"],
  dismiss: ["conv.step.helperEnded"],
  skill: ["conv.step.skill", "skill"],
  later: ["conv.step.later", "what"],
  plan: ["conv.step.plan"],
  todo: ["conv.step.todo"],
  check: ["conv.step.backgroundCheck"],
  stop: ["conv.step.backgroundStop"],
  tools: ["conv.step.tools"],
};
const meaningOf = (item: ToolItem): Args | undefined => (isPlainObject(item["does"]) ? item["does"] : undefined);
function meaningWords(does: Args, folder: string | null): StepWords | undefined {
  const what = textOf(does["what"]);
  if (does["act"] === "own") return what === undefined ? undefined : { kind: "data", text: what };
  if (does["act"] === "look") return termWords({ text: textOf(does["text"]), files: textOf(does["files"]), folder: textOf(does["folder"]) }) ?? said("conv.step.lookedThrough");
  if (does["act"] === "question") return said("conv.step.asked", { count: Number(does["count"]) || 1 });
  if (does["act"] === "helpers") return said("conv.step.helpers", { count: Number(does["count"]) || 1 });
  const [id, value] = MEANINGS[String(does["act"])] ?? [];
  if (id === undefined || (value !== undefined && what === undefined)) return undefined;
  return said(id, value === undefined ? undefined : { [value]: does["act"] === "read" ? shownPath(what ?? "", folder) : (what ?? "") });
}

/** A tool item as the step reads it: its kind (type) and the fields its kind may carry (WIRE-SHAPE-02). */
export type ToolItem = Readonly<Record<string, unknown>> & { readonly type: string };

const PICTURE_FILE = /\.(?:png|jpe?g|gif|webp)$/i;
const NO_PICTURES: readonly StepPicture[] = Object.freeze([]);
/** The pictures of a step (CONV-PICTURE-01): those its answer holds, the file the agent looked at, or the one it made, once it is there. */
export function stepPictures(item: ToolItem): readonly StepPicture[] {
  if (Array.isArray(item["pictures"])) return item["pictures"] as readonly StepPicture[];
  const path = textOf(item["path"]);
  const looked = item.type === "imageView" || (item.type === "imageGeneration" && item["status"] === "completed");
  return looked && path !== undefined && PICTURE_FILE.test(path) ? [{ path }] : NO_PICTURES;
}

/** How many helpers a step stands for: the one it gave work to, or those it waits for; 0 for any other step. */
export function helpersOf(item: ToolItem): number {
  const does = meaningOf(item);
  return does?.["act"] === "helper" ? 1 : does?.["act"] === "helpers" ? Number(does["count"]) || 1 : 0;
}

/** The item kinds that are tool steps (WIRE-SHAPE-02): each is one step line. */
export const TOOL_KINDS: ReadonlySet<string> = new Set(["commandExecution", "fileChange", "mcpToolCall", "dynamicToolCall", "webSearch", "imageView", "imageGeneration"]);

/** Whether an item is Native's command, its terminal's run, which is named and opened as a command. */
export const isTerminalRun = (item: ToolItem): boolean => item.type === "dynamicToolCall" && item["namespace"] === "trebell_terminal" && toolWord(item["tool"]) === "run";

/** What a step does, for its mark and its group's counts: a dynamic call by its tool and kind, every other kind by what it is. */
export function stepAction(item: ToolItem): StepAction {
  switch (item.type) {
    case "dynamicToolCall": {
      const act = meaningOf(item)?.["act"];
      if (act !== undefined) return act === "look" ? "search" : act === "read" || act === "page" ? "read" : "other";
      return textOf(item["main"]) ? "command" : classifyToolCall(item as Call);
    }
    case "commandExecution":
      return "command";
    case "fileChange":
      return "edit";
    case "webSearch":
      return "search";
    case "imageView":
      return "read";
    default:
      return "other";
  }
}

const joined = (value: unknown): string => (Array.isArray(value) ? value.map(String).join(" ") : typeof value === "string" ? value : "");

/** What a step did to one file, as the server says it (WIRE-SHAPE-02). */
export interface StepChange {
  readonly path?: unknown;
  readonly kind?: unknown;
  readonly movePath?: unknown;
  readonly added?: unknown;
  readonly removed?: unknown;
}
const changesOf = (item: ToolItem): readonly StepChange[] => (Array.isArray(item["changes"]) ? (item["changes"] as unknown[]).filter(isPlainObject) : []);

/** The lines a step's changes added and removed, all its files together, or null when it changed nothing or the server does not know. */
export function stepLines(item: ToolItem): { readonly added: number; readonly removed: number } | null {
  let added = 0;
  let removed = 0;
  const changes = changesOf(item);
  for (const change of changes) {
    if (typeof change.added !== "number" || typeof change.removed !== "number") return null;
    added += change.added;
    removed += change.removed;
  }
  return changes.length > 0 && added + removed > 0 ? { added, removed } : null;
}

// What a change did to one file, and to several that had the same done to them: once it went through, then while it is only attempted.
type ChangeWords = readonly [one: StringId, several: StringId, attempted: StringId, attemptedSeveral: StringId];
const CHANGE_WORDS: Readonly<Record<string, ChangeWords>> = {
  add: ["conv.step.created", "conv.step.createdFiles", "conv.step.create", "conv.step.createFiles"],
  delete: ["conv.step.deleted", "conv.step.deletedFiles", "conv.step.delete", "conv.step.deleteFiles"],
  move: ["conv.step.moved", "conv.step.movedFiles", "conv.step.move", "conv.step.moveFiles"],
};
const EDIT_WORDS: ChangeWords = ["conv.step.edited", "conv.step.editedFiles", "conv.step.edit", "conv.step.editFiles"];

// A change names its file and what it did to it (P-027): created, edited, deleted or moved. Several files are counted, by the one word that is
// true of them all, else as edited.
function changeWords(item: ToolItem, folder: string | null): StepWords {
  const changes = changesOf(item);
  const first = changes[0];
  const attempted = item["status"] != null && item["status"] !== "completed" ? 2 : 0;
  const words = (first && changes.every(change => change.kind === first.kind) && CHANGE_WORDS[String(first.kind)]) || EDIT_WORDS;
  const path = textOf(first?.path);
  if (changes.length === 1 && path !== undefined) return said(words[attempted], { file: shownPath(path, folder), to: shownPath(textOf(first?.movePath) ?? "", folder) });
  return changes.length === 0 ? said(attempted ? "conv.step.editUnnamed" : "conv.step.editedUnnamed") : said(words[attempted + 1] as StringId, { count: changes.length });
}

/**
 * A tool step's words on its line (CONV-STEP-01): the classic's naming of every kind, the call's own name when nothing names it. folder: the
 * thread's, from which a changed file is named.
 */
export function stepWords(item: ToolItem, folder: string | null = null): StepWords {
  switch (item.type) {
    case "dynamicToolCall": {
      const namespace = textOf(item["namespace"]) ?? "";
      const tool = textOf(item["tool"]) ?? "";
      const does = meaningOf(item);
      const meant = does && meaningWords(does, folder);
      if (meant) return meant;
      // The relay files a harness's own tool (ACP) under the placeholder namespace "agent" with the harness's own title, shown as it comes;
      // Native's and Codex's dynamic tools have no title, and are named by what they do.
      if (namespace === "agent" || namespace === "") return tool ? { kind: "data", text: tool } : said("conv.step.tool", { namespace, tool });
      // A write that made its file says so. One that replaced a file keeps its own words.
      if (changesOf(item)[0]?.kind === "add") return changeWords(item, folder);
      if (textOf(item["main"])) return { kind: "data", text: String(item["main"]) };
      return dynamicToolWords(item as Call) ?? said("conv.step.tool", { namespace, tool });
    }
    case "commandExecution": {
      // What the agent says the command is for, else the part of its line that matters, else the line (CONV-STEP-01).
      const line = textOf(item["purpose"]) ?? textOf(item["main"]) ?? textOf(item["line"]) ?? joined(item["command"]).trim();
      return line ? { kind: "data", text: line } : said("conv.step.commandUnnamed");
    }
    case "fileChange":
      return changeWords(item, folder);
    case "mcpToolCall": {
      const server = textOf(item["server"]);
      const tool = textOf(item["tool"]) ?? textOf(item["name"]) ?? "";
      return server === undefined ? { kind: "data", text: tool } : said("conv.step.mcpTool", { server, tool });
    }
    case "webSearch": {
      const query = textOf(item["query"]);
      return query === undefined ? said("conv.step.webSearchUnnamed") : said("conv.step.webSearch", { query });
    }
    case "imageView": {
      const file = textOf(item["path"]);
      return file === undefined ? said("conv.step.imageViewUnnamed") : said("conv.step.imageView", { file });
    }
    case "imageGeneration":
      // A picture that is still being made, or was not, is only attempted.
      return said(item["status"] == null || item["status"] === "completed" ? "conv.step.imageGeneration" : "conv.step.imageMake");
    default:
      return said("conv.step.unknown", { kind: item.type });
  }
}

/** The exit code a command reported (a number, or a numeric string from a relay harness), or null. */
export function exitCodeOf(raw: unknown): number | null {
  const exit = (raw as { exitCode?: unknown } | null | undefined)?.exitCode;
  const code = typeof exit === "number" ? exit : typeof exit === "string" && /^-?\d+$/.test(exit.trim()) ? Number(exit) : null;
  return Number.isInteger(code) ? code : null;
}

const KNOWN_STATUSES: ReadonlySet<string> = new Set(["running", "done", "failed", "declined", "notAllowed", "notRun", "awaitingApproval", "stopped", "pending"]);

/**
 * A step's status, as the server stores it: running while it is in progress, done once completed. A command that exited with a code
 * other than 0 failed, whichever harness ran it (a Native command gives its exit code in its output). A call that was not allowed reads
 * so (the relay's refusal: declined, or notAllowed), and one whose approval waits reads that it waits. When its turn has ended, a step
 * the server still lists as running reads done and one still pending reads not run, unless it runs on past its turn (runsPastTurn).
 */
export function stepStatus(item: ToolItem, turnEnded: boolean): StepStatus {
  const status = item["status"];
  let read: string;
  if (item["awaitingApproval"] === true && (status === "inProgress" || status === "pending")) read = "awaitingApproval";
  else if (status === "completed") read = (exitCodeOf(item.type === "commandExecution" ? item : isTerminalRun(item) ? item["rawOutput"] : null) ?? 0) !== 0 ? "failed" : "done";
  else if (status === "inProgress" || status == null) read = "running";
  else {
    const refusal = (item["refusal"] as { status?: unknown } | null | undefined)?.status;
    read = status === "failed" && typeof refusal === "string" && refusal ? refusal : String(status);
  }
  // A status this window does not know reads as running while its turn runs, and settles with the turn's end as running does.
  const known: StepStatus = KNOWN_STATUSES.has(read) ? (read as StepStatus) : "running";
  if (!turnEnded || item["runsPastTurn"] === true) return known;
  return known === "running" ? "done" : known === "pending" ? "notRun" : known;
}

/** Whether a step reads failed (CONV-STEP-03): declined, not allowed and not run did not fail. */
export const stepFailed = (item: ToolItem, turnEnded: boolean): boolean => stepStatus(item, turnEnded) === "failed";

/** Whether a step is still open: running, or waiting for its approval or to start (CONV-LIVE-02). */
export const stepOpen = (status: StepStatus): boolean => status === "running" || status === "awaitingApproval" || status === "pending";
