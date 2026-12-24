import assert from "node:assert/strict";
import test from "node:test";
import { shownPath, stepLines, classifyToolCall, dynamicToolWords, searchToolWords, stepAction, stepStatus, stepWords, wordsText, type StepWords, type ToolItem } from "./steps";

// A step's words, kind and status (CONV-STEP-01, CONV-STEP-03), carried over from the classic with its tests: tests/ui-tool-activity.test.mjs
// for the naming of a call (ui/src/tool-activity.js) and tests/ui-activity-details.test.mjs for its status (ui/src/activity-details.js),
// each case as the classic holds it, the words read as the step's line shows them.

const said = (words: StepWords | undefined): string | undefined => (words === undefined ? undefined : wordsText(words));
// The classic's dynamicToolLabel and searchToolLabel, read as words.
const dynamicToolLabel = (call: Readonly<Record<string, unknown>>): string | undefined => said(dynamicToolWords(call));
const searchToolLabel = (args: unknown, tool?: unknown): string | undefined => said(searchToolWords(args as Readonly<Record<string, unknown>> | undefined, tool));
const item = (fields: Readonly<Record<string, unknown>>): ToolItem => ({ type: "dynamicToolCall", ...fields });

test("Native's own tool calls are named by what they do", () => {
  assert.equal(dynamicToolLabel({ namespace: "trebell_workspace", tool: "read_file", arguments: { path: "src/slug.js" } }), "Read src/slug.js");
  assert.equal(dynamicToolLabel({ namespace: "trebell_repo", tool: "read_source", arguments: { path: "src/slug.js", startLine: 1, endLine: 40 } }), "Read src/slug.js");
  assert.equal(dynamicToolLabel({ namespace: "trebell_repo", tool: "search_code", arguments: { query: "slugify", regex: false } }), "Looked for slugify");
  assert.equal(dynamicToolLabel({ namespace: "trebell_repo", tool: "search_files", arguments: { query: "slug" } }), "Looked for slug");
  assert.equal(dynamicToolLabel({ namespace: "trebell_workspace", tool: "list", arguments: { path: "src/" } }), "Looked in src");
  assert.equal(dynamicToolLabel({ namespace: "trebell_terminal", tool: "run", arguments: { command: "node", args: ["--test"], cwd: "." } }), "node --test");
  assert.equal(dynamicToolLabel({ namespace: "trebell_workspace", tool: "replace_text", arguments: { path: "src/slug.js", old_text: "a", new_text: "b" } }), "Edited src/slug.js");
  assert.equal(dynamicToolLabel({ namespace: "trebell_workspace", tool: "write_file", arguments: { path: "test/new.test.js", content: "x" } }), "Wrote test/new.test.js");
});

test("CONV-STEP-01 a: Native's read_source, search_code with slugify in src, run of npm test and write_file of w3.txt read as the spec says", () => {
  assert.equal(said(stepWords(item({ namespace: "trebell_repo", tool: "read_source", arguments: { path: "src/parser.mjs" }, status: "completed" }))), "Read src/parser.mjs");
  assert.equal(said(stepWords(item({ namespace: "trebell_repo", tool: "search_code", arguments: { query: "slugify", path: "src" }, status: "completed" }))), "Looked for slugify in src");
  assert.equal(said(stepWords(item({ namespace: "trebell_terminal", tool: "run", arguments: { command: "npm test" }, status: "completed" }))), "npm test");
  assert.equal(said(stepWords(item({ namespace: "trebell_workspace", tool: "write_file", arguments: { path: "w3.txt" }, status: "completed" }))), "Wrote w3.txt");
  // A command's line is the call's own words, which show as they come.
  assert.equal(stepWords(item({ namespace: "trebell_terminal", tool: "run", arguments: { command: "npm test" } })).kind, "data");
});

test("an edit or write that failed or was declined names what it attempted, not a change that happened", () => {
  const write = { namespace: "trebell_workspace", tool: "write_file", arguments: { path: "tour-readonly.txt", content: "hello" } };
  const edit = { namespace: "trebell_workspace", tool: "replace_text", arguments: { path: "src/slug.js", old_text: "a", new_text: "b" } };
  assert.equal(dynamicToolLabel({ ...write, status: "failed" }), "Write tour-readonly.txt");
  assert.equal(dynamicToolLabel({ ...edit, status: "declined" }), "Edit src/slug.js");
  for (const status of ["completed", undefined]) {
    assert.equal(dynamicToolLabel({ ...write, status }), "Wrote tour-readonly.txt");
    assert.equal(dynamicToolLabel({ ...edit, status }), "Edited src/slug.js");
  }
  // One still waiting on its card or running has not changed the file yet.
  for (const status of ["inProgress", "pending", "stopped", "notRun"]) {
    assert.equal(dynamicToolLabel({ ...write, status }), "Write tour-readonly.txt");
    assert.equal(dynamicToolLabel({ ...edit, status }), "Edit src/slug.js");
  }
  // Reads, searches and commands do not claim an outcome, so a failed one keeps its name.
  assert.equal(dynamicToolLabel({ namespace: "trebell_repo", tool: "read_source", arguments: { path: "greet.py" }, status: "failed" }), "Read greet.py");
});

test('a listing or search whose arguments name no query, files or folder is "Looked through the files" (CONV-STEP-01 d)', () => {
  assert.equal(dynamicToolLabel({ namespace: "trebell_workspace", tool: "list", arguments: { depth: 2 } }), "Looked through the files");
  assert.equal(dynamicToolLabel({ namespace: "trebell_repo", tool: "search_code", arguments: { regex: false } }), "Looked through the files");
});

test("tools whose name says nothing about the action keep their name, and missing arguments never invent one", () => {
  assert.equal(dynamicToolLabel({ namespace: "trebell_process", tool: "start", arguments: { command: "npm", args: ["run", "dev"] } }), undefined);
  assert.equal(dynamicToolLabel({ namespace: "trebell_repo", tool: "invoke", arguments: { capability: "diagnostics" } }), undefined);
  // A run outside Native's terminal namespace is not assumed to be a command.
  assert.equal(dynamicToolLabel({ namespace: "github", tool: "run", arguments: { command: "x" } }), undefined);
  // Server-prefixed MCP names are not local reads.
  assert.equal(classifyToolCall({ namespace: "mcp", tool: "github.read_file" }), "other");
  assert.equal(classifyToolCall({ namespace: "mcp", tool: "mcp__db__find" }), "other");
  assert.equal(dynamicToolLabel({ namespace: "trebell_workspace", tool: "read_file", arguments: {} }), "Read file");
  assert.equal(dynamicToolLabel({ namespace: "trebell_workspace", tool: "replace_text", arguments: {} }), undefined);
  assert.equal(dynamicToolLabel({ namespace: "trebell_terminal", tool: "run", arguments: {} }), undefined);
  assert.equal(dynamicToolLabel({ namespace: "trebell_repo", tool: "search_code", arguments: {} }), undefined);
  // On the step's line a tool nothing names reads by its namespace and tool.
  assert.equal(said(stepWords(item({ namespace: "trebell_process", tool: "start", arguments: { command: "npm" } }))), "trebell_process / start");
});

test("arguments sent as a JSON string or a command array are read the same way", () => {
  assert.equal(dynamicToolLabel({ namespace: "codex", tool: "read_file", arguments: JSON.stringify({ path: "README.md" }) }), "Read README.md");
  assert.equal(dynamicToolLabel({ namespace: "codex", tool: "shell", arguments: { command: ["git", "status", "--short"] } }), "git status --short");
  assert.equal(dynamicToolLabel({ namespace: "codex", tool: "read_file", arguments: "not json" }), "Read file");
});

test("search rows use one wording for query, glob and folder", () => {
  assert.equal(searchToolLabel({ pattern: "TODO", path: "src/components" }), "Looked for TODO in components");
  assert.equal(searchToolLabel({ glob: "*.{js,jsx}", path: "ui/src" }), "Listed *.{js,jsx} in src");
  assert.equal(searchToolLabel({ glob: "*.md" }), "Listed *.md");
  assert.equal(searchToolLabel({ cwd: "." }), undefined);
  assert.equal(searchToolLabel({}), undefined);
});

test("a Native edit sent as an edits list is named by its file like a single replacement", () => {
  const edit = { namespace: "trebell_workspace", tool: "replace_text", arguments: { path: "src/slug.js", edits: [{ old_text: "a", new_text: "b" }, { old_text: "c", new_text: "d" }] } };
  assert.equal(dynamicToolLabel(edit), "Edited src/slug.js");
  assert.equal(dynamicToolLabel({ ...edit, status: "failed" }), "Edit src/slug.js");
});

test("a file is read from each harness's documented names, Native's first, the first that holds text winning, trimmed", () => {
  const read = (args: unknown) => dynamicToolLabel({ namespace: "codex", tool: "read_file", arguments: args });
  for (const name of ["path", "file_path", "notebook_path", "filePath"]) assert.equal(read({ [name]: "notes.md" }), "Read notes.md", name);
  assert.equal(read({ filePath: "oc.md", notebook_path: "nb.ipynb", file_path: "cc.md", path: "p.md" }), "Read p.md");
  assert.equal(read({ filePath: "oc.md", notebook_path: "nb.ipynb", file_path: "cc.md" }), "Read cc.md");
  assert.equal(read({ filePath: "oc.md", notebook_path: "nb.ipynb" }), "Read nb.ipynb");
  assert.equal(read({ file_path: "snake.md", filePath: "camel.md" }), "Read snake.md");
  // A blank or non-text value is passed over for the next name; a value is shown trimmed.
  assert.equal(read({ path: "   ", file_path: 42, notebook_path: null, filePath: "  docs/a.md  " }), "Read docs/a.md");
  assert.equal(read({ Path: "a.md", relative_path: "b.md" }), "Read file");
  for (const name of ["filename", "fileName", "newPath", "oldPath", "relativePath", "target_file"]) assert.equal(read({ [name]: "notes.md" }), "Read file", name);
  assert.equal(dynamicToolLabel({ namespace: "codex", tool: "write_file", arguments: { content: "x" } }), undefined);
  assert.equal(dynamicToolLabel({ namespace: "codex", tool: "write_file", arguments: { fileName: "notes.md", content: "x" } }), undefined);
});

test("a search's text, file pattern and folder are each read from their documented names, Native's first", () => {
  for (const name of ["query", "pattern"]) assert.equal(searchToolLabel({ [name]: "TODO" }), "Looked for TODO", name);
  for (const name of ["glob", "include"]) assert.equal(searchToolLabel({ [name]: "*.md" }), "Listed *.md", name);
  for (const name of ["path", "dir_path"]) assert.equal(searchToolLabel({ [name]: "docs/guides" }), "Looked in guides", name);
  assert.equal(searchToolLabel({ pattern: "p", query: "q" }), "Looked for q");
  assert.equal(searchToolLabel({ include: "*.i", glob: "*.g" }), "Listed *.g");
  assert.equal(searchToolLabel({ dir_path: "d", path: "p" }), "Looked in p");
  for (const name of ["cwd", "directory", "file_pattern", "filePattern", "glob_pattern", "globPattern", "grep", "needle", "regex", "root", "searchTerm", "target_directory", "targetDirectory"])
    assert.equal(searchToolLabel({ [name]: "src/x" }), undefined, name);
  // Native's regex flag is a boolean, not a query.
  assert.equal(searchToolLabel({ query: "slugify", regex: true }), "Looked for slugify");
  assert.equal(searchToolLabel({ regex: false, path: "src" }), "Looked in src");
});

test("a search names its folder by the last part, and a first folder of only dots names none", () => {
  assert.equal(searchToolLabel({ query: "x", dir_path: "C:\\work\\repo\\lib\\" }), "Looked for x in lib");
  assert.equal(searchToolLabel({ query: "x", path: "./src/./" }), "Looked for x in src");
  assert.equal(searchToolLabel({ query: "x", path: " src/ " }), "Looked for x in src");
  assert.equal(searchToolLabel({ query: "x", path: "./" }), "Looked for x");
  assert.equal(searchToolLabel({ query: "x", path: ".", dir_path: "repo" }), "Looked for x");
  assert.equal(searchToolLabel({ path: ".", dir_path: "src" }), undefined);
  assert.equal(dynamicToolLabel({ namespace: "trebell_workspace", tool: "list", arguments: { path: "." } }), "Looked through the files");
});

test("a search names its text before its file pattern, with a folder or without one", () => {
  assert.equal(searchToolLabel({ query: "slugify", glob: "*.js", path: "src" }), "Looked for slugify in src");
  assert.equal(searchToolLabel({ query: "slugify", glob: "*.js" }), "Looked for slugify");
  assert.equal(dynamicToolLabel({ namespace: "trebell_repo", tool: "search_code", arguments: { query: "slugify", glob: "*.js" } }), "Looked for slugify");
  assert.equal(searchToolLabel({ glob: "*.js", path: "src" }), "Listed *.js in src");
  assert.equal(searchToolLabel({ query: "slugify" }), "Looked for slugify");
  assert.equal(searchToolLabel({ path: "src" }), "Looked in src");
  assert.equal(searchToolLabel(undefined), undefined);
  assert.equal(searchToolLabel(undefined, "Glob"), undefined);
});

test("each harness's documented tool arguments name its rows", () => {
  const row = (tool: string, args: unknown, extra: Readonly<Record<string, unknown>> = {}) => dynamicToolLabel({ namespace: "harness", tool, arguments: args, ...extra });
  assert.equal(row("Read", { file_path: "/repo/README.md", offset: 10, limit: 40 }), "Read /repo/README.md");
  assert.equal(row("Write", { file_path: "/repo/notes.txt", content: "x" }), "Wrote /repo/notes.txt");
  assert.equal(row("Edit", { file_path: "/repo/a.js", old_string: "a", new_string: "b", replace_all: false }, { status: "declined" }), "Edit /repo/a.js");
  assert.equal(row("NotebookEdit", { notebook_path: "/repo/nb.ipynb", new_source: "x" }, { kind: "edit" }), "Edited /repo/nb.ipynb");
  assert.equal(row("Grep", { pattern: "TODO", glob: "*.ts", path: "/repo/src", output_mode: "content", "-n": true }), "Looked for TODO in src");
  assert.equal(row("Grep", { pattern: "TODO", type: "js" }), "Looked for TODO");
  assert.equal(row("read", { filePath: "/repo/notes.txt" }), "Read /repo/notes.txt");
  assert.equal(row("edit", { path: "src/a.ts", oldString: "a", newString: "b" }), "Edited src/a.ts");
  assert.equal(row("grep", { pattern: "slugify", include: "*.{ts,tsx}" }), "Looked for slugify");
  assert.equal(row("grep", { include: "*.{ts,tsx}", path: "packages/core" }), "Listed *.{ts,tsx} in core");
  assert.equal(row("list", { path: "src/tool" }), "Looked in tool");
  assert.equal(row("read_file", { file_path: "/w/main.py" }, { kind: "read" }), "Read /w/main.py");
  assert.equal(row("replace", { file_path: "/w/main.py", old_string: "a", new_string: "b" }, { kind: "edit" }), "Edited /w/main.py");
  assert.equal(row("grep_search", { pattern: "def main", include: "*.py", path: "/w/app" }, { kind: "search" }), "Looked for def main in app");
  assert.equal(row("list_directory", { dir_path: "/w/app/models" }, { kind: "search" }), "Looked in models");
});

test("a file finder's pattern is its file pattern, every other search's pattern its text", () => {
  assert.equal(searchToolLabel({ pattern: "**/*.ts", path: "src/components" }, "Glob"), "Listed **/*.ts in components");
  assert.equal(searchToolLabel({ pattern: "*.md" }, "glob"), "Listed *.md");
  assert.equal(dynamicToolLabel({ namespace: "harness", tool: "Glob", arguments: { pattern: "src/**/*.tsx" } }), "Listed src/**/*.tsx");
  assert.equal(dynamicToolLabel({ namespace: "harness", tool: "glob", arguments: { pattern: "**/*.py", path: "/w/app" }, kind: "search" }), "Listed **/*.py in app");
  assert.equal(searchToolLabel({ pattern: "*.a", glob: "*.b" }, "Glob"), "Listed *.a");
  assert.equal(searchToolLabel({ glob: "*.b" }, "Glob"), "Listed *.b");
  assert.equal(searchToolLabel({ query: "x", pattern: "*.a" }, "Glob"), "Looked for x");
  assert.equal(searchToolLabel({ pattern: "*.md" }), "Looked for *.md");
  assert.equal(searchToolLabel({ pattern: "TODO", glob: "*.md" }, "Grep"), "Looked for TODO");
  assert.equal(dynamicToolLabel({ namespace: "mcp", tool: "fs.glob", arguments: { pattern: "*.md" } }), undefined);
});

test("a tool's name is read whatever its case, spaces, hyphens or underscores, and a server's tool is never a local read or search", () => {
  const cases: readonly (readonly [string, string])[] = [
    ["Read", "read"],
    ["READ_FILE", "read"],
    ["read-source", "read"],
    ["Read File", "read"],
    ["Grep", "search"],
    ["LS", "search"],
    ["rg", "search"],
    ["Search_Symbols", "search"],
    ["find", "search"],
    ["Glob", "search"],
    ["Bash", "command"],
    ["Terminal", "command"],
    ["Edit", "edit"],
    ["edit-file", "edit"],
    ["Write", "write"],
    ["WriteFile", "write"],
  ];
  for (const [tool, action] of cases) assert.equal(classifyToolCall({ namespace: "codex", tool }), action, tool);
  for (const tool of ["server/grep", "mcp__fs__read_file", "github.search_code", "files.ls", "read__file"]) {
    assert.equal(classifyToolCall({ namespace: "mcp", tool }), "other", tool);
    assert.equal(dynamicToolLabel({ namespace: "mcp", tool, arguments: { path: "src/app.js", query: "x" } }), undefined, tool);
  }
  assert.equal(classifyToolCall({ namespace: "trebell_terminal", tool: "Run" }), "command");
  assert.equal(classifyToolCall({ namespace: "trebell_process", tool: "run" }), "other");
});

test("an ACP kind names the action when the tool's name does not, and the stronger of the two wins when both do", () => {
  const kinds: readonly (readonly [string, string])[] = [
    ["execute", "command"],
    ["edit", "edit"],
    ["search", "search"],
    ["read", "read"],
    [" Execute ", "command"],
    ["EDIT", "edit"],
    ["delete", "other"],
    ["move", "other"],
    ["fetch", "other"],
    ["think", "other"],
  ];
  for (const [kind, action] of kinds) assert.equal(classifyToolCall({ namespace: "codex", tool: "snapshot", kind }), action, kind);
  assert.equal(classifyToolCall({ namespace: "codex", tool: "read_file", kind: "edit" }), "edit");
  assert.equal(classifyToolCall({ namespace: "codex", tool: "write", kind: "search" }), "write");
  assert.equal(classifyToolCall({ namespace: "codex", tool: "grep", kind: "read" }), "search");
  assert.equal(classifyToolCall({ namespace: "codex", tool: "replace_text", kind: "execute" }), "command");
  assert.equal(dynamicToolLabel({ namespace: "codex", tool: "View", kind: "read", arguments: { file_path: "README.md" } }), "Read README.md");
  assert.equal(dynamicToolLabel({ namespace: "codex", tool: "Exec", kind: "execute", arguments: { command: "ls -la" } }), "ls -la");
});

test("arguments come from the item's input when its arguments are not an object, and JSON text that is no object counts as none", () => {
  assert.equal(dynamicToolLabel({ namespace: "codex", tool: "read_file", arguments: "not json", input: { path: "a.md" } }), "Read a.md");
  assert.equal(dynamicToolLabel({ namespace: "codex", tool: "read_file", input: '\n  {"filePath":"b.md"}' }), "Read b.md");
  assert.equal(dynamicToolLabel({ namespace: "codex", tool: "read_file", arguments: '[{"path":"c.md"}]' }), "Read file");
  assert.equal(dynamicToolLabel({ namespace: "codex", tool: "read_file", arguments: '{"path":' }), "Read file");
  assert.equal(dynamicToolLabel({ namespace: "codex", tool: "read_file", arguments: ["d.md"] }), "Read file");
  assert.equal(dynamicToolLabel({ namespace: "codex", tool: "grep", arguments: "{}" }), undefined);
});

test("a command line is a listed command's items joined by spaces, or a command's text followed by its args", () => {
  const run = (args: unknown) => dynamicToolLabel({ namespace: "trebell_terminal", tool: "run", arguments: args });
  assert.equal(run({ command: ["git", 1, null, "x"] }), "git 1 null x");
  assert.equal(run({ command: ["  npm ", "test  "], args: ["ignored"] }), "npm  test");
  assert.equal(run({ command: [] }), undefined);
  assert.equal(run({ command: [" "] }), undefined);
  assert.equal(run({ command: "  npm  ", args: ["run", 1] }), "npm run 1");
  assert.equal(run({ command: "npm", args: "run" }), "npm");
  assert.equal(run({ command: 42 }), undefined);
});

test("every kind of tool step has its words: a command's line, a file change, an MCP tool, a web search, an image and a kind the window does not know", () => {
  assert.equal(said(stepWords({ type: "commandExecution", command: ["git", "status"], status: "inProgress" })), "git status");
  assert.equal(said(stepWords({ type: "commandExecution", command: "", status: "inProgress" })), "A command");
  assert.equal(said(stepWords({ type: "fileChange", changes: [{ path: "src/a.mjs" }], status: "completed" })), "Edited src/a.mjs");
  assert.equal(said(stepWords({ type: "fileChange", changes: [{ path: "src/a.mjs" }, { path: "src/b.mjs" }], status: "completed" })), "Edited 2 files");
  assert.equal(said(stepWords({ type: "fileChange", changes: [{ path: "src/a.mjs" }, { path: "src/b.mjs" }], status: "failed" })), "Edit 2 files");
  assert.equal(said(stepWords({ type: "mcpToolCall", server: "github", tool: "create_issue", status: "completed" })), "github / create_issue");
  assert.equal(said(stepWords({ type: "webSearch", query: "slugify" })), "Web search: slugify");
  assert.equal(said(stepWords({ type: "webSearch", query: " " })), "Web search");
  assert.equal(said(stepWords({ type: "imageView", path: "docs/a.png" })), "Looked at docs/a.png");
  assert.equal(said(stepWords({ type: "imageGeneration" })), "Made an image");
  // A harness's own tool, filed under the relay's placeholder namespace, keeps the title it came with.
  assert.equal(said(stepWords({ type: "dynamicToolCall", namespace: "agent", tool: "Plan the work", status: "pending" })), "Plan the work");
});

test("what a step does, for its mark and its group: a call by its tool, every other kind by what it is", () => {
  assert.equal(stepAction({ type: "dynamicToolCall", namespace: "trebell_repo", tool: "read_source" }), "read");
  assert.equal(stepAction({ type: "dynamicToolCall", namespace: "trebell_terminal", tool: "run" }), "command");
  assert.equal(stepAction({ type: "commandExecution" }), "command");
  assert.equal(stepAction({ type: "fileChange" }), "edit");
  assert.equal(stepAction({ type: "webSearch" }), "search");
  assert.equal(stepAction({ type: "imageView" }), "read");
  assert.equal(stepAction({ type: "mcpToolCall" }), "other");
});

test("CONV-STEP-03 a: a command that exited non-zero failed, whichever harness ran it, and a Native command that exited 0 is done", () => {
  const status = (fields: Readonly<Record<string, unknown>>) => stepStatus({ type: "commandExecution", ...fields }, false);
  assert.equal(status({ status: "completed", exitCode: 3 }), "failed");
  assert.equal(status({ status: "completed", exitCode: "-1" }), "failed");
  assert.equal(status({ status: "completed", exitCode: 0 }), "done");
  assert.equal(status({ status: "completed", exitCode: null }), "done");
  assert.equal(status({ status: "failed", exitCode: 1 }), "failed");
  assert.equal(status({ status: "declined" }), "declined");
  // Native's run gives its exit code in its output.
  const run = (exitCode: number) => stepStatus(item({ namespace: "trebell_terminal", tool: "run", status: "completed", rawOutput: { exitCode } }), false);
  assert.equal(run(1), "failed");
  assert.equal(run(0), "done");
  // A failed item the relay says was not allowed reads as what happened (agentToolRefusal).
  assert.equal(stepStatus(item({ status: "failed", refusal: { status: "declined" } }), false), "declined");
  assert.equal(stepStatus(item({ status: "failed", refusal: { status: "notAllowed" } }), false), "notAllowed");
  assert.equal(stepStatus(item({ status: "completed", refusal: { status: "declined" } }), false), "done");
  // Only a command's exit code counts; a running item runs; one waiting on its card waits.
  assert.equal(stepStatus({ type: "mcpToolCall", status: "completed", exitCode: 2 }, false), "done");
  assert.equal(stepStatus({ type: "commandExecution", status: "inProgress", exitCode: null }, false), "running");
  assert.equal(stepStatus({ type: "fileChange" }, false), "running");
  assert.equal(stepStatus(item({ status: "inProgress", awaitingApproval: true }), false), "awaitingApproval");
  assert.equal(stepStatus(item({ status: "pending", awaitingApproval: true }), false), "awaitingApproval");
});

test("CONV-STEP-03 d: when its turn has ended, a step still running reads done and one still pending reads not run, unless it runs on past its turn", () => {
  assert.equal(stepStatus(item({ status: "inProgress" }), true), "done");
  assert.equal(stepStatus(item({ status: "pending" }), true), "notRun");
  assert.equal(stepStatus(item({ status: "stopped" }), true), "stopped");
  assert.equal(stepStatus(item({ status: "inProgress", runsPastTurn: true }), true), "running");
  assert.equal(stepStatus(item({ status: "inProgress" }), false), "running");
  assert.equal(stepStatus(item({ status: "pending" }), false), "pending");
});

test("CONV-STEP-01: a file inside the thread's folder is named from there, with slashes, and any other by its whole path", () => {
  const windows = "C:\\Work\\parser", posix = "/home/ada/parser";
  assert.equal(shownPath("C:\\Work\\parser\\src\\a.js", windows), "src/a.js");
  assert.equal(shownPath("c:/work/Parser/src/a.js", windows), "src/a.js", "Windows compares names without their case");
  assert.equal(shownPath("src\\a.js", windows), "src/a.js");
  assert.equal(shownPath("C:\\Work\\parser-old\\a.js", windows), "C:\\Work\\parser-old\\a.js", "a folder whose name begins the same is another folder");
  assert.equal(shownPath("\\\\server\\share\\a.js", windows), "\\\\server\\share\\a.js");
  assert.equal(shownPath("/home/ada/parser/src/a.js", posix), "src/a.js");
  assert.equal(shownPath("/home/Ada/parser/src/a.js", posix), "/home/Ada/parser/src/a.js");
  assert.equal(shownPath("odd\\name.txt", posix), "odd\\name.txt", "a name of its own there");
  assert.equal(shownPath("/etc/hosts", null), "/etc/hosts");
});

test("CONV-STEP-01 f and g: a change says what became of its file, several by the one word true of them all, and its lines only where the server counted them", () => {
  const change = (changes: unknown[], status = "completed") => item({ type: "fileChange", status, changes });
  const reads = (changes: unknown[], status?: string) => wordsText(stepWords(change(changes, status), "/repo"));
  assert.deepEqual(
    ["completed", "failed"].map(status => [
      reads([{ path: "/repo/a.md", kind: "add" }], status), reads([{ path: "/repo/a.md", kind: "delete" }], status), reads([{ path: "/repo/a.md", kind: "move", movePath: "/repo/docs/a.md" }], status), reads([{ path: "a.md", kind: "update" }], status),
      reads([{ path: "a", kind: "add" }, { path: "b", kind: "add" }], status), reads([{ path: "a", kind: "delete" }, { path: "b", kind: "delete" }], status), reads([{ path: "a", kind: "add" }, { path: "b", kind: "update" }], status), reads([], status),
    ]),
    [
      ["Created a.md", "Deleted a.md", "Moved a.md to docs/a.md", "Edited a.md", "Created 2 files", "Deleted 2 files", "Edited 2 files", "Edited files"],
      ["Create a.md", "Delete a.md", "Move a.md to docs/a.md", "Edit a.md", "Create 2 files", "Delete 2 files", "Edit 2 files", "Edit files"],
    ],
  );
  const write = item({ type: "dynamicToolCall", namespace: "trebell_workspace", tool: "write_file", arguments: { path: "notes.md" }, status: "completed" });
  assert.equal(wordsText(stepWords({ ...write, changes: [{ path: "notes.md", kind: "add" }] })), "Created notes.md");
  assert.equal(wordsText(stepWords({ ...write, changes: [{ path: "notes.md", kind: "update" }] })), "Wrote notes.md", "it replaced a file");
  assert.deepEqual(stepLines(change([{ path: "a", added: 2, removed: 1 }, { path: "b", added: 3, removed: 0 }])), { added: 5, removed: 1 });
  assert.equal(stepLines(change([{ path: "a", added: 2, removed: 1 }, { path: "b" }])), null, "one it does not know leaves the sum unknown");
  assert.equal(stepLines(change([{ path: "a", added: 0, removed: 0 }])), null);
  assert.equal(stepLines(change([])), null);
});

test("CONV-STEP-01 i: a harness's call reads as the server says it means, a mark and a count of its kind with it, and one the window does not know keeps its own name", () => {
  const call = (does: Readonly<Record<string, unknown>>) => item({ namespace: "agent", tool: "Tool", arguments: {}, status: "completed", does });
  const reads = (does: Readonly<Record<string, unknown>>) => [wordsText(stepWords(call(does), "/repo")), stepAction(call(does))];
  assert.deepEqual(reads({ act: "page", what: "example.com/a" }), ["Web page: example.com/a", "read"]);
  assert.deepEqual(reads({ act: "read", what: "/repo/src/a.js" }), ["Read src/a.js", "read"]);
  assert.deepEqual(reads({ act: "look", text: "slugify", folder: "src" }), ["Looked for slugify in src", "search"]);
  assert.deepEqual(reads({ act: "look" }), ["Looked through the files", "search"]);
  assert.deepEqual(
    [{ act: "helper", what: "Read the parser" }, { act: "skill", what: "pdf" }, { act: "later", what: "The build" }, { act: "question", count: 1 }, { act: "question", count: 3 }, { act: "plan" }, { act: "todo" }, { act: "check" }, { act: "stop" }, { act: "tools" }, { act: "own", what: "Browser: click" }].map(does => reads(does)[0]),
    ["Helper: Read the parser", "Skill: pdf", "Planned for later: The build", "Asked you a question", "Asked you 3 questions", "Proposed a plan", "To-do list", "Checked on work in the background", "Stopped work in the background", "Looked for tools", "Browser: click"],
  );
  assert.deepEqual(reads({ act: "helper" }), ["Tool", "other"], "a meaning without its words");
  assert.equal(stepAction(item({ namespace: "agent", tool: "Read src/a.js", kind: "read" })), "read", "a read a harness's session titled");
  assert.deepEqual(reads({ act: "something-new", what: "x" }), ["Tool", "other"]);
  assert.deepEqual([wordsText(stepWords(item({ namespace: "trebell_process", tool: "start", main: "npm run dev" }))), stepAction(item({ namespace: "trebell_process", tool: "start", main: "npm run dev" }))], ["npm run dev", "command"]);
});
