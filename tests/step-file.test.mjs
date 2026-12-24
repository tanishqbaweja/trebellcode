// What a read showed, as the file it read (src/step-file.mjs, docs/ui-spec/03-conversation.md CONV-STEP-02), in the shapes each harness
// gives it: Claude Code's are what the real 2.1.276 answered.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "../src/step-file.mjs";
import { timelineItem } from "../src/timeline-items.mjs";
import { knownTimelineItem } from "../src/ui-protocol/items.mjs";

const read=(tool,input,fields={})=>({type:"dynamicToolCall",id:"r",namespace:"agent",tool,arguments:input,status:"completed",contentItems:null,success:true,...fields});
const shown=(tool,input,answer,fields)=>readFile(read(tool,input,fields),answer);

test("CONV-STEP-02: a file a harness numbered for the model comes as its own text, from the line it was read from",()=>{
  assert.deepEqual(shown("Read notes.txt",{file_path:"H:\\work\\notes.txt"},"1\talpha\n2\tbeta\n3\tgamma\n4\t"),{path:"H:\\work\\notes.txt",text:"alpha\nbeta\ngamma",from:1});
  assert.deepEqual(shown("Read notes.txt from line 2",{file_path:"notes.txt",offset:2,limit:1},"2\tbeta"),{path:"notes.txt",text:"beta",from:2});
  assert.deepEqual(shown("Read a.js",{file_path:"a.js"},"     9→  const a = 1;\n    10→\n    11→  return a;\n\n<system-reminder>\nThe file is code.\n</system-reminder>\n"),{path:"a.js",text:"  const a = 1;\n\n  return a;",from:9},"as earlier builds gave it, with a word to the model after it");
  assert.deepEqual(shown("Read todo.md",{filePath:"/work/todo.md"},"1: - ship it\n2: </content> is literal here\n\n(End of file - total 2 lines)\n\nThis file was read in part: it changed while it was read."),{path:"/work/todo.md",text:"- ship it\n</content> is literal here",from:1,note:"This file was read in part: it changed while it was read."});
  assert.deepEqual(shown("Read notes.txt",{filePath:"/work/notes.txt"},"Read file notes.txt, lines 1-2\n1: alpha line\n2: beta line"),{path:"/work/notes.txt",text:"alpha line\nbeta line",from:1},"OpenCode 2's");
  assert.deepEqual(shown("Read a.js",{filePath:"a.js"},"00041| one\n00042| two"),{path:"a.js",text:"one\ntwo",from:41});
});

test("CONV-STEP-02: a file that comes as it is keeps its text, with its lines numbered where the call says from which",()=>{
  const native=(namespace,tool,input,rawOutput)=>readFile({type:"dynamicToolCall",id:"n",namespace,tool,arguments:input,status:"completed",rawOutput},"");
  assert.deepEqual(native("trebell_repo","read_source",{path:"src/a.js",startLine:40},{path:"src/a.js",startLine:40,endLine:41,totalLines:90,content:"one\ntwo",truncated:false}),{path:"src/a.js",text:"one\ntwo",from:40});
  assert.deepEqual(native("trebell_workspace","read_file",JSON.stringify({path:"notes.md"}),{path:"/work/notes.md",content:"# Notes\n"}),{path:"notes.md",text:"# Notes",from:1});
  assert.deepEqual(shown("read_file",{target_file:"greet.py"},"print('hi')\nprint('there')\n",{does:{act:"read",what:"greet.py"}}),{path:"greet.py",text:"print('hi')\nprint('there')",from:1});
  assert.deepEqual(shown("Read a.md",{},"Read 120 lines",{locations:[{path:"a.md"}]}),{path:"a.md",text:"Read 120 lines"},"one line of words is not numbered");
});

test("CONV-STEP-02, WIRE-SHAPE-02: a folder, a read that failed or runs, a picture and any other call are no file, and the timeline's read says its text once",()=>{
  assert.equal(shown("Read src",{filePath:"/work/src"},"index.js\nparser/\n\n(2 entries)"),null);
  assert.equal(shown("Read a.js",{file_path:"a.js"},"File does not exist.",{status:"failed"}),null);assert.equal(shown("Read a.js",{file_path:"a.js"},"",{status:"inProgress"}),null);
  assert.equal(shown("Read shot.png",{file_path:"shot.png"},""),null);assert.equal(shown("Grep",{path:"a.js",pattern:"x"},"1: x"),null);
  const item=timelineItem(read("Read notes.txt",{file_path:"notes.txt"},{rawOutput:"1\talpha\n2\tbeta"}));
  assert.deepEqual(item.file,{path:"notes.txt",text:"alpha\nbeta",from:1});assert.deepEqual([item.rawOutput,item.answer,item.contentItems],[undefined,undefined,undefined]);
  assert.ok(knownTimelineItem.safeParse(item).success);assert.deepEqual(timelineItem(item),item,"a second reading changes nothing");
});
