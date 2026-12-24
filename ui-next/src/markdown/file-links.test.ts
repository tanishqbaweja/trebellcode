import assert from "node:assert/strict";
import test from "node:test";
import { fileReference, wholePath } from "./file-links";

test("CONV-FILE-01: a link's target is a file by its path in the project or whole, with the line it points at, and never an address, a place in the text or a word", () => {
  const read = (target: string) => { const file = fileReference(target); return file && [file.path, file.line]; };
  assert.deepEqual(["src/parser.js", "./docs/notes.md:12", "../lib/a.ts#L7", "/work/app/main.py:12:4", "C:\\work\\a.js:3", "C:/work/a%20b.js#L10-L20", "file:///C:/work/a.js", "file:///home/me/a.rs:9", "/usr/bin/env"].map(read), [
    ["src/parser.js", null], ["./docs/notes.md", 12], ["../lib/a.ts", 7], ["/work/app/main.py", 12], ["C:\\work\\a.js", 3], ["C:/work/a b.js", 10], ["C:/work/a.js", null], ["/home/me/a.rs", 9], ["/usr/bin/env", null],
  ]);
  for (const target of ["https://example.com/a.js", "mailto:me@example.com", "#usage", "", null, "README", "javascript:alert(1)", "vscode://file/a.js", "//example.com/a.js", "a.js?raw=1", "data:text/plain,a.js"]) assert.equal(fileReference(target), null, String(target));
  assert.deepEqual(read("50%/a.js"), ["50%/a.js", null]);
});

test("CONV-FILE-01, CONV-PICTURE-01: the server is asked for a file by its whole path, with the thread's folder before one that is not whole", () => {
  const asked = [["src/a.js", "H:\\work\\"], ["src/a.js", "/home/me/app"], ["C:\\x\\a.js", "H:\\work"], ["/etc/a.conf", "/home/me/app"], ["\\\\host\\share\\a.js", "H:\\work"], ["a.js", null]] as const;
  assert.deepEqual(asked.map(([path, folder]) => wholePath(path, folder)), ["H:\\work/src/a.js", "/home/me/app/src/a.js", "C:\\x\\a.js", "/etc/a.conf", "\\\\host\\share\\a.js", "a.js"]);
});
