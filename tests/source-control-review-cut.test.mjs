import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sourceControlReviewRangeContext, withSourceControlExecutor } from "../src/source-control-service.mjs";
import { createNativeSourceControlExecutor } from "../src/native-source-control.mjs";

// The GUI server reads a branch's changes for its review text through the native executor. A patch past that read's 4 MB buffer
// counts as read, cut at the buffer, so the title and description still come: the executor keeps the buffer's own error code for
// that check instead of turning it into exit code 1, which failed the whole request with "stdout maxBuffer length exceeded".
test("a branch whose patch passes the 4 MB read still gives review text through the native executor, marked cut", async () => {
  const dir = await mkdtemp(join(tmpdir(), "trebell-review-cut-"));
  try {
    const git = (...args) => execFileSync("git", ["-c", "user.name=Trebell Test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false", ...args], { cwd: dir, encoding: "utf8" });
    git("init", "-q", "-b", "main");
    await writeFile(join(dir, "notes.txt"), "base\n");
    git("add", ".");
    git("commit", "-q", "-m", "base");
    git("checkout", "-q", "-b", "feature");
    await writeFile(join(dir, "generated.txt"), `${"x".repeat(99)}\n`.repeat(43_000));
    git("add", ".");
    git("commit", "-q", "-m", "Add generated data");

    const executor = createNativeSourceControlExecutor();
    const context = await withSourceControlExecutor(executor, () => sourceControlReviewRangeContext(dir, { base: "main" }));

    assert.equal(context.isGit, true);
    assert.equal(context.cut, true);
    assert.match(context.commitSummary, /Add generated data/);
    assert.match(context.diffSummary, /generated\.txt/);
    assert.ok(context.diff.length > 3_000_000, `the patch read keeps its first 4 MB, got ${context.diff.length} characters`);
    assert.ok(context.diff.length <= 4 * 1024 * 1024);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
