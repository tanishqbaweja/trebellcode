// What a turn did to files, all together (src/turn-changes.mjs, docs/ui-spec/15-wire.md WIRE-CHANGES-01).
import test from "node:test";
import assert from "node:assert/strict";
import { diffChanges, editsChanges, withTurnChanges } from "../src/turn-changes.mjs";

const edit=(id,changes,status="completed")=>({type:"fileChange",id,status,changes});
const brief=changes=>changes&&{...changes,files:changes.files.map(({diff:_diff,...file})=>file)};

test("WIRE-CHANGES-01: a turn's edits give each file once, with what became of it, its lines and the steps that made them",()=>{
  const items=[edit("a",[{path:"src/a.js",kind:"update",diff:"@@ -1 +1,2 @@\n-one\n+one\n+two"}]),edit("b",[{path:"notes.md",kind:"add",diff:"One\nTwo\n"}]),{type:"commandExecution",id:"c",command:"npm test",status:"completed"},
    edit("d",[{path:"src/a.js",kind:"update",diff:"@@ -2 +2 @@\n-two\n+three"},{path:"notes.md",kind:"update",oldText:"Two\n",newText:"Two\nThree\n"}]),edit("e",[{path:"src/b.js",kind:"delete",diff:"gone\n"}]),edit("f",[{path:"src/c.js",kind:"update",diff:"+x"}],"failed")];
  assert.deepEqual(brief(editsChanges(items)),{files:[{path:"src/a.js",kind:"update",added:3,removed:2,items:["a","d"]},{path:"notes.md",kind:"add",added:3,removed:0,items:["b","d"]},{path:"src/b.js",kind:"delete",added:0,removed:1,items:["e"]}],added:6,removed:3});
  assert.deepEqual(editsChanges([edit("a",[{path:"a.js",kind:"update",diff:"+x"}]),edit("b",[{path:"b.js",kind:"add",diff:"x"}]),edit("c",[{path:"a.js",kind:"update",diff:"+y"}])]).files.map(file=>file.path),["a.js","b.js"],"in the order they were first changed");
  // Made and deleted in one turn, a file was never there; moved, it goes on under its new path.
  assert.equal(editsChanges([edit("a",[{path:"t.js",kind:"add",diff:"x\n"}]),edit("b",[{path:"t.js",kind:"delete",diff:"x\n"}])]),null);
  assert.deepEqual(editsChanges([edit("a",[{path:"t.js",kind:"move",movePath:"lib/t.js",added:0,removed:0}]),edit("b",[{path:"lib/t.js",kind:"update",diff:"+x"}])]),{files:[{path:"t.js",kind:"move",movePath:"lib/t.js",added:1,removed:0,items:["a","b"]}],added:1,removed:0});
  // Lines are counted only where every file's are known.
  assert.deepEqual(editsChanges([edit("a",[{path:"a",kind:"update"}]),edit("b",[{path:"b",kind:"add",diff:"x"}])]),{files:[{path:"a",kind:"update",items:["a"]},{path:"b",kind:"add",added:1,removed:0,items:["b"]}]});
  const native={type:"dynamicToolCall",id:"n",namespace:"trebell_workspace",tool:"write_file",arguments:{path:"n.md",content:"x\n"},status:"completed",rawOutput:{existedBefore:false}};
  assert.deepEqual(editsChanges([native]).files,[{path:"n.md",kind:"add",added:1,removed:0,items:["n"]}]);assert.equal(editsChanges([]),null);
});

const CODEX='diff --git a/parser.js b/parser.js\nindex 1..2 100644\n--- a/parser.js\n+++ b/parser.js\n@@ -1 +1 @@\n-export const offset=1;\n+export const offset=0;\ndiff --git a/notes.md b/notes.md\nnew file mode 100644\nindex 0..3\n--- /dev/null\n+++ b/notes.md\n@@ -0,0 +1,2 @@\n+One\n+Two\ndiff --git a/old.js b/old.js\ndeleted file mode 100644\n--- a/old.js\n+++ /dev/null\n@@ -1 +0,0 @@\n-gone\ndiff --git a/a.js b/lib/a.js\nsimilarity index 100%\nrename from a.js\nrename to lib/a.js\n';
test("WIRE-CHANGES-01: a turn's own diff gives its files the same way, whether it is one text or a list, and a long one is cut with a count",()=>{
  assert.deepEqual(brief(diffChanges(CODEX)),{files:[{path:"parser.js",kind:"update",added:1,removed:1},{path:"notes.md",kind:"add",added:2,removed:0},{path:"old.js",kind:"delete",added:0,removed:1},{path:"a.js",kind:"move",movePath:"lib/a.js",added:0,removed:0}],added:3,removed:2});
  assert.match(diffChanges(CODEX).files[1].diff,/^diff --git a\/notes\.md[\s\S]*\+Two$/);
  assert.deepEqual(brief(diffChanges("--- a/x.js\n+++ b/x.js\n@@ -1 +1 @@\n-1\n+2\n--- a/y.js\n+++ b/y.js\n@@ -1 +1 @@\n-1\n+2\n")).files.map(file=>file.path),["x.js","y.js"],"without Git's own headers");
  assert.deepEqual(diffChanges([{file:"src/a.js",patch:"@@ -1 +1 @@\n-1\n+2",additions:1,deletions:1,status:"modified"},{file:"b.md",additions:2,deletions:0,status:"added"},{file:"same.js",additions:0,deletions:0}]),{files:[{path:"src/a.js",kind:"update",diff:"@@ -1 +1 @@\n-1\n+2",added:1,removed:1},{path:"b.md",kind:"add",added:2,removed:0}],added:3,removed:1});
  const lock=diffChanges(`diff --git a/package-lock.json b/package-lock.json\n--- a/package-lock.json\n+++ b/package-lock.json\n@@ -1,1 +1,5000 @@\n${Array.from({length:5_000},(_,index)=>`+line ${index}`).join("\n")}`).files[0];
  assert.deepEqual([lock.added,lock.diff.split("\n").length,lock.left],[5_000,2_000,3_004]);
  for(const nothing of ["","  \n",[],null,undefined,"diff update 1/64"])assert.equal(diffChanges(nothing),null,JSON.stringify(nothing));
});

test("WIRE-CHANGES-01: a turn says what it changed once it ended, by its own diff where its harness gave one, and one that changed nothing stays the same turn",()=>{
  const items=[edit("a",[{path:"a.js",kind:"add",diff:"x"}])],running={id:"1",status:"inProgress",items},plain={id:"2",status:"completed",items:[]},own={id:"3",status:"completed",items,changes:diffChanges(CODEX)};
  assert.equal(withTurnChanges(running),running);assert.equal(withTurnChanges(plain),plain);assert.equal(withTurnChanges(own),own);
  for(const status of ["completed","failed","cancelled"])assert.equal(withTurnChanges({id:"4",status,items}).changes.files.length,1,status);
});
