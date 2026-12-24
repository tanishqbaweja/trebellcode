// What a step did to files, as the timeline gives it (src/step-changes.mjs, docs/ui-spec/15-wire.md WIRE-SHAPE-02): each harness's own way of
// saying it comes out as one change a file, with what happened to it, its diff and its lines counted.
import test from "node:test";
import assert from "node:assert/strict";
import { claudeEditChanges, diffCounts, stepChanges, textChange } from "../src/step-changes.mjs";
import { timelineItem } from "../src/timeline-items.mjs";
import { knownTimelineItem } from "../src/ui-protocol/items.mjs";

const file=(changes,fields={})=>({type:"fileChange",id:"call",status:"completed",changes,...fields});
const native=(tool,fields={})=>({type:"dynamicToolCall",id:"call",namespace:"trebell_workspace",tool,status:"completed",...fields});

test("CONV-STEP-02 b: a Native exact edit that went through reads as a file change with the diff Trebell returned, one pair or an edits list",()=>{
  const diff="@@ -2,3 +2,3 @@ def greet(self):\n     name = self.name\n-    return 'Hello ' + name\n+    return 'Hi ' + name\n     # end";
  const edit=native("replace_text",{arguments:{path:"src/greet.py",edits:[{old_text:"'Hello '",new_text:"'Hi '"}]},rawOutput:{path:"/repo/src/greet.py",size:80,replacements:1,diff}});
  const change=[{path:"src/greet.py",kind:"update",diff,added:1,removed:1}];
  assert.deepEqual(stepChanges(edit),change,"the path is the one the call named");
  assert.deepEqual(stepChanges({...edit,arguments:JSON.stringify({path:"src/greet.py",old_text:"'Hello '",new_text:"'Hi '"})}),change,"arguments sent as JSON text");
  assert.equal(stepChanges({...edit,status:"failed"}),null,"a failed edit claims no change");
  assert.equal(stepChanges({...edit,status:"inProgress",rawOutput:undefined}),null,"a running edit has no diff yet");
  assert.equal(stepChanges({...edit,rawOutput:{success:false,error:"Expected 1 exact replacement in src/greet.py, found 0."}}),null);
  assert.equal(stepChanges({...edit,namespace:"agent"}),null);
});

test("CONV-STEP-01, WIRE-SHAPE-02: a Native write says whether it made its file, and counts lines only where it knows them all",()=>{
  const write=existedBefore=>native("write_file",{arguments:{path:"notes/plan.md",content:"one\ntwo\n"},rawOutput:{path:"/repo/notes/plan.md",size:8,createdOrReplaced:true,existedBefore}});
  assert.deepEqual(stepChanges(write(false)),[{path:"notes/plan.md",kind:"add",diff:"one\ntwo\n",added:2,removed:0}]);
  assert.deepEqual(stepChanges(write(true)),[{path:"notes/plan.md",kind:"update"}],"what it replaced is not kept");
  assert.deepEqual(stepChanges(write(undefined)),[{path:"notes/plan.md",kind:"update"}],"an earlier build did not say");
});

test("CONV-STEP-01, CONV-STEP-02: the text before and after an edit is its diff, each change with the lines around it, and its lines are counted",()=>{
  const before=Array.from({length:40},(_,index)=>`line ${index+1}\n`),after=[...before];after[4]="five\n";after.splice(30,2,"a\n","b\n","c\n");
  const {diff,added,removed}=textChange(before.join(""),after.join(""));
  assert.deepEqual([added,removed],[4,3],"two changes far apart, not everything between them");
  assert.deepEqual(diff.split("\n"),["@@ line 2 @@"," line 2"," line 3"," line 4","-line 5","+five"," line 6"," line 7"," line 8","@@ line 28 @@"," line 28"," line 29"," line 30","-line 31","-line 32","+a","+b","+c"," line 33"," line 34"," line 35"]);
  assert.deepEqual(textChange("same\n","same\n"),{diff:"",added:0,removed:0});
  assert.deepEqual(stepChanges(file([{path:"a.txt",kind:"add",newText:"one\ntwo"},{path:"b.txt",kind:"update",oldText:"gone",newText:""}])),
    [{path:"a.txt",kind:"add",diff:"one\ntwo",added:2,removed:0},{path:"b.txt",kind:"update",diff:"-gone",added:0,removed:1}]);
  const [cut]=stepChanges(file([{path:"big.txt",kind:"add",newText:"one\ntwo\n[truncated]"}]));assert.equal(Object.hasOwn(cut,"added"),false,"a text the harness's frame cut is not counted");
});

test("CONV-STEP-01: a diff's added and removed lines are counted as the file's own, never its headers, and not at all where it was cut",()=>{
  // Lines that look like headers once they are signed, a file after another, and a last line with no line ending.
  const two="diff --git a/x.sql b/x.sql\n--- a/x.sql\n+++ b/x.sql\n@@ -1,3 +1,3 @@\n select 1;\n--- old note\n+++ new note\n-end\n+done\n\\ No newline at end of file\ndiff --git a/y b/y\n--- a/y\n+++ b/y\n@@ -4 +4,2 @@\n-a\n+b\n+c\n";
  assert.deepEqual(diffCounts(two),{added:4,removed:3});
  assert.deepEqual(diffCounts("--- a/x\n+++ b/x\n@@ -1 +1 @@\n-a\n+b\n--- a/y\n+++ b/y\n@@ -1 +1 @@\n-c\n+d\n"),{added:2,removed:2},"files apart by their headers alone");
  assert.deepEqual(diffCounts("+one\n+two\n-three"),{added:2,removed:1},"a diff with no hunks");
  assert.deepEqual(diffCounts("@@ -1,20 +1,40 @@\n+a\n[Trebell: 27 more added lines]\n+b\n+c\n-x\n context\n"),{added:30,removed:1},"Trebell's own diff names the lines it leaves out");
  assert.equal(diffCounts("@@ -1,90 +1,90 @@\n+a\n[Trebell: diff truncated; 88 more diff lines. Read the file for the rest.]"),null);
});

test("CONV-STEP-01, WIRE-SHAPE-02: created, deleted and moved files say so, in each harness's words for it",()=>{
  assert.deepEqual(stepChanges(file([
    {path:"notes/todo.md",kind:{type:"add"},diff:"remember the milk\n- and the bread\n"},{path:"old.txt",kind:"delete",diff:"gone\nfor good\n"},
    {path:"src/app.js",kind:{type:"update",move_path:"src/main.js"},diff:"@@ -1,2 +1,2 @@\n-const a=1;\n+const a=2;\n keep();"},{path:"new.txt",kind:"add",diff:"--- /dev/null\n+++ b/new.txt\n@@ -0,0 +1 @@\n+x"},
  ])),[
    {path:"notes/todo.md",kind:"add",diff:"remember the milk\n- and the bread\n",added:2,removed:0},{path:"old.txt",kind:"delete",diff:"gone\nfor good\n",added:0,removed:2},
    {path:"src/app.js",kind:"move",movePath:"src/main.js",diff:"@@ -1,2 +1,2 @@\n-const a=1;\n+const a=2;\n keep();",added:1,removed:1},{path:"new.txt",kind:"add",diff:"--- /dev/null\n+++ b/new.txt\n@@ -0,0 +1 @@\n+x",added:1,removed:0},
  ]);
  // The Agent Client Protocol names a move by its two places, and a delete by one.
  assert.deepEqual(stepChanges(file([{path:"a.txt",kind:"move"},{path:"docs/a.txt",kind:"move"}])),[{path:"a.txt",kind:"move",movePath:"docs/a.txt",added:0,removed:0}]);
  assert.deepEqual(stepChanges(file([{path:"a.txt",kind:"delete"}])),[{path:"a.txt",kind:"delete"}]);
  assert.equal(stepChanges(file([])),null);
});

test("WIRE-SHAPE-02: a Claude Code edit names its file, what its call asks for as it runs, and what Claude Code did once it went through",()=>{
  const shown=path=>path.replace("H:/work/parser/",""),input={file_path:"H:/work/parser/src/a.js",old_string:"let a=1;",new_string:"let a=2;"};
  assert.deepEqual(claudeEditChanges(input,null,shown),[{path:"src/a.js",kind:"update",oldText:"let a=1;",newText:"let a=2;"}]);
  const structuredPatch=[{oldStart:12,oldLines:3,newStart:12,newLines:4,lines:[" f();","-let a=1;","+let a=2;","+let b=3;"," g();"]},{oldStart:40,oldLines:1,newStart:41,newLines:1,lines:["-x","+y"]}];
  assert.deepEqual(claudeEditChanges(input,{filePath:input.file_path,structuredPatch},shown),[{path:"src/a.js",kind:"update",diff:"@@ -12,3 +12,4 @@\n f();\n-let a=1;\n+let a=2;\n+let b=3;\n g();\n@@ -40,1 +41,1 @@\n-x\n+y",added:3,removed:2}]);
  assert.deepEqual(claudeEditChanges({file_path:"b.md",content:"one\ntwo\n"},{type:"create",filePath:"b.md",content:"one\ntwo\n",structuredPatch:[]}),[{path:"b.md",kind:"add",newText:"one\ntwo\n",added:2,removed:0}]);
  assert.deepEqual(claudeEditChanges({file_path:"b.md",content:"one\n"}),[{path:"b.md",kind:"update"}],"whether a write makes its file is not known before it has");
  assert.deepEqual(claudeEditChanges({notebook_path:"n.ipynb",new_source:"x=2",cell_id:"c1"},{notebook_path:"n.ipynb",old_source:"x=1",new_source:"x=2"}),[{path:"n.ipynb",kind:"update",oldText:"x=1",newText:"x=2"}]);
  assert.equal(claudeEditChanges({}),null);
  // A long file is kept up to a bound, and counted whole.
  const long="a line of text\n".repeat(20_000),[kept]=claudeEditChanges({file_path:"c.txt",content:long},{type:"create",filePath:"c.txt",content:long});
  assert.equal(kept.added,20_000);assert.ok(kept.newText.length<=64*1024&&kept.newText.endsWith("\n"));assert.equal(stepChanges(file([kept]))[0].added,20_000);
});

test("WIRE-SHAPE-02: an edit of Claude Code's an earlier build stored with no file reads by its call, several edits of one file as one change of it",()=>{
  const stored=(rawInput,rawOutput="The file src/a.js has been updated successfully.")=>file([],{rawInput,rawOutput});
  assert.deepEqual(stepChanges(stored({file_path:"src/a.js",old_string:"a\n",new_string:"b\nc\n"})),[{path:"src/a.js",kind:"update",diff:"-a\n+b\n+c",added:2,removed:1}]);
  assert.deepEqual(stepChanges(stored({file_path:"src/a.js",edits:[{old_string:"a",new_string:"b"},{old_string:"c",new_string:""}]})),[{path:"src/a.js",kind:"update",diff:"-a\n+b\n-c",added:1,removed:2}]);
  assert.deepEqual(stepChanges(stored({file_path:"new.md",content:"one\n"},"File created successfully at: new.md")),[{path:"new.md",kind:"add",diff:"one\n",added:1,removed:0}]);
  assert.deepEqual(stepChanges(stored({file_path:"old.md",content:"one\n"})),[{path:"old.md",kind:"update"}]);
});

test("WIRE-SHAPE-02: the timeline's step holds its changes alone once it went through, the stored item stays as it was, and a second reading changes nothing",()=>{
  const edit=file([{path:"a.txt",kind:"update",oldText:"one\n",newText:"two\n"}],{rawInput:{path:"a.txt"},rawOutput:{ok:true}}),before=structuredClone(edit),read=timelineItem(edit);
  assert.deepEqual(read,{type:"fileChange",id:"call",status:"completed",changes:[{path:"a.txt",kind:"update",diff:"-one\n+two",added:1,removed:1}]});
  assert.deepEqual(edit,before);assert.deepEqual(timelineItem(read),read);assert.equal(knownTimelineItem.safeParse(read).success,true);
  const failed=timelineItem({...edit,status:"failed",rawOutput:"Permission denied"});assert.deepEqual([failed.answer,failed.rawOutput],["Permission denied",undefined],"a failed one says why");
  const plain=file([],{rawInput:null});assert.equal(timelineItem(plain),plain);
  const written=timelineItem(native("write_file",{arguments:{path:"b.txt",content:"x\n"},rawOutput:{existedBefore:false}}));
  assert.deepEqual([written.arguments,written.changes],[{path:"b.txt",content:"x\n"},[{path:"b.txt",kind:"add",diff:"x\n",added:1,removed:0}]]);assert.deepEqual(timelineItem(written),written);
});
