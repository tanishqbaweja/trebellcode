import assert from "node:assert/strict";
import test from "node:test";
import { commandFacts, commandLine, commandOutput, cutEnd, cutStart, diffLines, fileChangeRows, lastLines, nativeEditChanges, readableText, refusalText, textChangeLines, toolText } from "./step-details";
import { exitCodeOf } from "./steps";

// What an opened step shows (CONV-STEP-02), carried over from the classic with its tests (tests/ui-activity-details.test.mjs): a command's
// line and facts, a file change's rows and diffs, a Native edit's diff, and the cut of a long text.

test("a command's line is the one it ran: a relay harness's raw input before the title it gave the step", () => {
  assert.equal(commandLine({ command: "grep -q TODO notes.md" }), "grep -q TODO notes.md");
  assert.equal(commandLine({ command: ["git", "status", "--short"] }), "git status --short");
  assert.equal(commandLine({ command: "Run the unit tests", rawInput: { command: "npm test -- --grep auth", description: "Run the unit tests" } }), "npm test -- --grep auth");
  assert.equal(commandLine({ command: "List files", rawInput: { cmd: ["ls", "-la"] } }), "ls -la");
  assert.equal(commandLine({ command: "Build", rawInput: "npm run build" }), "npm run build");
  assert.equal(commandLine({ command: "Build", rawInput: { timeout: 30 } }), "Build");
  assert.equal(commandLine(null), "");
});

test("CONV-STEP-02 a: a completed npm test that exited 1 in H:/work/parser after 4,200 ms gives its line, exit code, folder, duration and output", () => {
  const facts = commandFacts({ type: "commandExecution", id: "call_x7", command: "npm test", cwd: "H:/work/parser", status: "completed", aggregatedOutput: "not ok 3", exitCode: 1, durationMs: 4200 });
  assert.deepEqual(facts, { line: "npm test", exitCode: 1, cwd: "H:/work/parser", durationMs: 4200 });
  // Native's run: its line is its arguments, its end is in its output.
  const run = { type: "dynamicToolCall", namespace: "trebell_terminal", tool: "run", arguments: { command: "npm", args: ["test"], cwd: "H:/work/parser" }, status: "completed", rawOutput: { exitCode: 0, stdout: "ok 4 tests", durationMs: 1300 } };
  assert.deepEqual(commandFacts(run), { line: "npm test", exitCode: 0, cwd: "H:/work/parser", durationMs: 1300 });
  assert.equal(commandOutput(run), "ok 4 tests");
  assert.equal(commandOutput({ ...run, aggregatedOutput: "ok 1\n" }), "ok 1\n", "the output streamed into the item comes first");
  assert.equal(commandOutput({ type: "commandExecution", aggregatedOutput: null }), "");
});

test("CONV-STEP-02: an opened command shows its exit code, folder and duration each only when the server reported it", () => {
  const none = { line: "npm test", exitCode: null, cwd: "", durationMs: null };
  assert.deepEqual(commandFacts({ type: "commandExecution", command: "npm test" }), none, "a relay harness's command has none until it reports them: nothing is made up");
  assert.deepEqual(commandFacts({ type: "commandExecution", command: "npm test", exitCode: null, cwd: "", durationMs: null }), none);
  assert.deepEqual(commandFacts({ type: "commandExecution", command: "npm test", exitCode: "failed", durationMs: "soon" }), none);
  assert.deepEqual(commandFacts({ type: "commandExecution", command: "npm test", exitCode: 0, durationMs: -5 }), { ...none, exitCode: 0 });
  assert.deepEqual(commandFacts({ type: "dynamicToolCall", namespace: "trebell_terminal", tool: "run", arguments: { command: "npm test" } }), none);
});

test("a command that exited non-zero names its exit code, whatever form the harness gave it in", () => {
  assert.equal(exitCodeOf({ exitCode: 3 }), 3);
  assert.equal(exitCodeOf({ exitCode: " 0 " }), 0);
  assert.equal(exitCodeOf({ exitCode: "failed" }), null);
  assert.equal(exitCodeOf({ exitCode: 1.5 }), null);
  assert.equal(exitCodeOf(null), null);
});

test("CONV-LIVE-03: a running command shows its last 6 lines of output", () => {
  const output = Array.from({ length: 9 }, (_, index) => `line ${String(index + 1)}`).join("\n") + "\n";
  assert.equal(lastLines(output, 6), "line 4\nline 5\nline 6\nline 7\nline 8\nline 9");
  assert.equal(lastLines("ok 1\n", 6), "ok 1");
});

test("CONV-STEP-02: a long output keeps its end, where a failure shows, and other text its start, each with how many lines are left out", () => {
  const text = Array.from({ length: 450 }, (_, index) => `line ${String(index + 1)}`).join("\n");
  const end = cutEnd(text);
  assert.equal(end.left, 50);
  assert.equal(end.text.split("\n")[0], "line 51");
  assert.equal(end.text.split("\n").at(-1), "line 450");
  const start = cutStart(text);
  assert.equal(start.left, 50);
  assert.equal(start.text.split("\n").at(-1), "line 400");
  assert.deepEqual(cutEnd("short"), { text: "short", left: 0 });
});

test("a file change lists every file with what happened to it and its diff", () => {
  const rows = fileChangeRows([
    { path: "notes/todo.md", kind: { type: "add" }, diff: "remember the milk\n- and the bread\n" },
    { path: "src/app.js", kind: { type: "update", move_path: "src/main.js" }, diff: "@@ -1,2 +1,2 @@\n-const a=1;\n+const a=2;\n keep();" },
    { path: "old.txt", kind: "delete", diff: "gone\n" },
    { path: "src/auth.js", kind: "update", oldText: "a\nb\nc\nd\ne\nf\n", newText: "a\nb\nc\nD\ne\nf\n" },
    { path: "README.md", kind: "edit" },
    null,
    { path: "", kind: "edit" },
  ]);
  assert.deepEqual(
    rows.map(row => [row.path, row.kind, row.movePath]),
    [
      ["notes/todo.md", "added", ""],
      ["src/app.js", "moved", "src/main.js"],
      ["old.txt", "deleted", ""],
      ["src/auth.js", "changed", ""],
      ["README.md", "changed", ""],
    ],
  );
  // An added file's text sent as its diff: every line reads as added, even one that starts with "-".
  assert.deepEqual(rows[0]?.lines, [
    { text: "+remember the milk", tone: "add" },
    { text: "+- and the bread", tone: "add" },
  ]);
  assert.deepEqual(rows[1]?.lines.map(line => line.tone), ["hunk", "del", "add", "ctx"]);
  assert.deepEqual(rows[2]?.lines, [{ text: "-gone", tone: "del" }]);
  assert.deepEqual(rows[3]?.lines, [
    { text: "@@ line 2 @@", tone: "hunk" },
    { text: " b", tone: "ctx" },
    { text: " c", tone: "ctx" },
    { text: "-d", tone: "del" },
    { text: "+D", tone: "add" },
    { text: " e", tone: "ctx" },
    { text: " f", tone: "ctx" },
  ]);
  assert.deepEqual(rows[4]?.lines, []);
});

test("an added file whose diff already has diff lines is not signed twice, and text before and after an edit shows its changed lines", () => {
  assert.deepEqual(diffLines("+remember the milk", "added"), [{ text: "+remember the milk", tone: "add" }]);
  assert.deepEqual(diffLines("--- /dev/null\n+++ b/x\n@@ -0,0 +1 @@\n+x", "added").map(line => line.tone), ["meta", "meta", "hunk", "add"]);
  assert.deepEqual(diffLines("", ""), []);
  assert.deepEqual(textChangeLines(undefined, "one\ntwo\n"), [
    { text: "+one", tone: "add" },
    { text: "+two", tone: "add" },
  ]);
  assert.deepEqual(textChangeLines("same\n", "same\n"), []);
  assert.deepEqual(textChangeLines("gone", ""), [{ text: "-gone", tone: "del" }]);
});

test("CONV-STEP-02 d: a diff of 2,000 lines shows its first 400 lines and says how many are left out", () => {
  const diff = Array.from({ length: 2000 }, (_, index) => "+line " + String(index)).join("\n");
  const [row] = fileChangeRows([{ path: "big.txt", kind: "add", diff }]);
  assert.equal(row?.lines.length, 400);
  assert.equal(row?.more, 1600);
});

test("CONV-STEP-02 b: a Native exact edit that went through reads as a file change with the diff Trebell returned, one pair or an edits list", () => {
  const diff = "@@ -2,3 +2,3 @@ def greet(self):\n     name = self.name\n-    return 'Hello ' + name\n+    return 'Hi ' + name\n     # end";
  const edit = {
    type: "dynamicToolCall",
    id: "edit-1",
    namespace: "trebell_workspace",
    tool: "replace_text",
    status: "completed",
    arguments: { path: "src/greet.py", edits: [{ old_text: "'Hello '", new_text: "'Hi '" }] },
    rawOutput: { path: "/repo/src/greet.py", size: 80, replacements: 1, diff },
  };
  assert.deepEqual(nativeEditChanges(edit), [{ path: "src/greet.py", kind: "edit", diff }], "the path is the one the call named");
  const [row] = fileChangeRows(nativeEditChanges(edit));
  assert.equal(row?.path, "src/greet.py");
  assert.equal(row?.kind, "changed");
  assert.deepEqual(row?.lines.map(line => line.tone), ["hunk", "ctx", "del", "add", "ctx"]);
  assert.deepEqual(nativeEditChanges({ ...edit, arguments: JSON.stringify({ path: "src/greet.py", old_text: "'Hello '", new_text: "'Hi '" }) }), [{ path: "src/greet.py", kind: "edit", diff }], "arguments sent as JSON text");
  assert.equal(nativeEditChanges({ ...edit, status: "failed" }), null, "a failed edit claims no change");
  assert.equal(nativeEditChanges({ ...edit, status: "inProgress", rawOutput: undefined }), null, "a running edit has no diff yet");
  assert.equal(nativeEditChanges({ ...edit, rawOutput: { success: false, error: "Expected 1 exact replacement in src/greet.py, found 0." } }), null);
  assert.equal(nativeEditChanges({ ...edit, tool: "write_file" }), null);
  assert.equal(nativeEditChanges({ ...edit, namespace: "agent" }), null);
});

test("CONV-STEP-02 c: a harness's tool whose step says its output is text (an OpenCode read) opens to that text, and any other to its arguments and result", () => {
  const read = { type: "dynamicToolCall", namespace: "agent", tool: "Read notes.txt", arguments: { filePath: "/repo/notes.txt" }, status: "completed", contentItems: null, rawOutput: "1: alpha line\n2: beta line", textOutput: true };
  assert.equal(toolText(read), "1: alpha line\n2: beta line");
  assert.equal(toolText({ ...read, textOutput: undefined }), null);
  assert.equal(toolText({ ...read, rawOutput: { lines: 2 } }), null, "a result that is no text is none");
  assert.equal(readableText({ ...read, textOutput: undefined, rawOutput: { lines: 2 } }), '{\n  "filePath": "/repo/notes.txt"\n}\n\n{\n  "lines": 2\n}');
});

test("CONV-STEP-02 c: one of Trebell's tools opens to the text it answered with, and a step that did not run to why", () => {
  const hits = "src/parser.mjs\n  12: export function slugify(text) {";
  assert.equal(toolText({ type: "dynamicToolCall", namespace: "trebell_repo", tool: "search_code", rawOutput: hits }), hits);
  assert.equal(toolText({ type: "dynamicToolCall", namespace: "trebell_repo", tool: "search_code", contentItems: [{ type: "inputText", text: hits }] }), hits);
  assert.equal(toolText({ type: "dynamicToolCall", namespace: "github", tool: "search", rawOutput: hits }), null, "another server's tool is no text answer of Trebell's");
  assert.equal(refusalText({ type: "dynamicToolCall", refusal: { status: "declined", text: "Not run: it was not approved." } }), "Not run: it was not approved.");
  assert.equal(refusalText({ type: "dynamicToolCall" }), null);
});
