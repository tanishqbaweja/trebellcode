// What an approval card shows of a request, worked out on the server for every harness (src/approval-card.mjs, src/shown-text.mjs,
// src/changed-lines.mjs; docs/ui-spec/05-requests.md REQUEST-APPROVAL-01).
import test from "node:test";
import assert from "node:assert/strict";
import { approvalCard, withPresentText } from "../src/approval-card.mjs";
import { changesOfCall } from "../src/tool-subject.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";

const workspace="H:/work/parser",at={workspace};
const card=(params,given=at)=>{const shown=approvalCard({threadId:"th",...params},given);assert.deepEqual(frameIssues({id:"agent-1",method:"item/tool/requestApproval",params:shown},{from:"server"}),[]);return shown};
const run=(rawInput,extra={})=>card({toolCall:{toolCallId:"c",kind:"execute",title:"Run command?",rawInput},...extra});
const files=(rawInput,extra={})=>card({toolCall:{toolCallId:"c",kind:"edit",title:"Edit?",rawInput,...extra}}).trebellFileChanges;

test("REQUEST-APPROVAL-01: a card shows the command, whatever its harness calls it",()=>{
  for(const input of [{command:"npm test"},{cmd:"npm test"},{CommandLine:"npm test",Cwd:"H:/work/parser"},{command:"npm",args:["test"]},{command:["npm","test"]},{patterns:["npm test"]},{resources:["npm test"]},"npm test"])
    assert.equal(run(input).command,"npm test",JSON.stringify(input));
  // The end of each argument shows, and a script keeps its lines.
  assert.equal(run({command:"node",args:["--test","two words","",'a"b']}).command,'node --test "two words" "" "a\\"b"');
  assert.equal(run({command:"echo first\necho second\n"}).command,"echo first\necho second\n");
  assert.equal(run({patterns:["npm test","git push"]}).command,"npm test\ngit push","OpenCode names the commands of a line one by one");
  assert.equal(run({command:"other"},{command:"what the server says"}).command,"what the server says");
  assert.equal(run({}).command,undefined);assert.equal(run({command:"npm test"}).trebellCommand,undefined,"nothing to draw in another way");
});

test("REQUEST-APPROVAL-01: characters a screen does not draw stand as their names, in the command, its words, its files and its buttons",()=>{
  const turned=run({command:"rm \u202Egpj.exe\u200B\r"},{reason:"Delete \u202Ethe picture",approvalOptions:[{decision:"accept",label:"Al\u2066low"}]});
  assert.equal(turned.command,"rm [U+202E right-to-left override]gpj.exe[U+200B zero-width space][U+000D carriage return]");
  assert.deepEqual(turned.trebellCommand,["rm ",{hidden:"right-to-left override",code:"U+202E"},"gpj.exe",{hidden:"zero-width space",code:"U+200B"},{hidden:"carriage return",code:"U+000D"}]);
  assert.deepEqual([turned.reason,turned.approvalOptions],["Delete [U+202E right-to-left override]the picture",[{decision:"accept",label:"Al[U+2066 left-to-right isolate]low"}]]);
  const names=text=>run({command:text}).trebellCommand?.filter(part=>typeof part==="object").map(part=>part.hidden)??[];
  assert.deepEqual(names("a\u00a0b\u3164c\u{e0041}d\u001b[8me\u2028f\u00adg\u2009h"),["no-break space","Hangul filler","tag character","escape","line separator","soft hyphen","unusual space"]);
  // A tab, a line's end, an emoji and the letters of any language are what they look like.
  assert.deepEqual(names("echo \"\tüber 日本 👩‍💻 ❤️\"\r\necho done"),[]);
  assert.equal(card({reason:"می\u200cخواهم"}).reason,"می\u200cخواهم","a joiner between letters is the language's own");
  assert.equal(files({file_path:"H:/work/parser/a\u202Etxt.js",old_string:"a",new_string:"b"})[0].path,"a[U+202E right-to-left override]txt.js");
});

test("REQUEST-APPROVAL-01: a very long command shows its start, its end and how much lies between, and nothing is dropped in silence",()=>{
  const command=`echo ${"a".repeat(8000)}; git push`,shown=run({command});
  assert.equal(shown.command,command,"the whole of it goes along");
  const [start,between,end]=shown.trebellCommand;
  assert.equal(shown.trebellCommand.length,3);assert.ok(command.startsWith(start)&&command.endsWith(end)&&end.endsWith("; git push"));
  assert.equal(start.length+between.between+end.length,command.length);
  assert.equal(run({command:"a".repeat(2400)}).trebellCommand,undefined);
  const huge=run({command:"b".repeat(300_000)+"END"});
  assert.ok(huge.command.length<201_000);assert.match(huge.command,/b\[100,003 more characters between\]b+END$/);assert.equal(huge.trebellCommand[1].between,300_003-880);
});

test("REQUEST-APPROVAL-01: a card names the files a change touches, by their place in the project, with the lines that change",()=>{
  const one=[{path:"src\\a.js",kind:"update",movePath:null,added:1,removed:1,lines:["-let a=1;","+let a=2;"],more:0}],path="H:/work/parser/src/a.js";
  assert.deepEqual(files({file_path:path,old_string:"let a=1;",new_string:"let a=2;"}),one,"Claude Code and Grok Build");
  assert.deepEqual(files({TargetFile:path,TargetContent:"let a=1;",ReplacementContent:"let a=2;"}),one,"Antigravity");
  assert.deepEqual(files({path:"src/a.js",old_text:"let a=1;",new_text:"let a=2;"}),one,"Trebell Native");
  assert.deepEqual(files({filepath:path,patterns:["src/a.js"],diff:`Index: ${path}\n===================================================================\n--- ${path}\n+++ ${path}\n@@ -1,1 +1,1 @@\n-let a=1;\n+let a=2;\n`}).slice(0,1),one,"OpenCode");
  const diff={type:"diff",path,oldText:"let a=1;",newText:"let a=2;"};
  assert.deepEqual(files({},{content:[diff],locations:[{path}]}),one,"Cursor, by the call's diff");
  assert.deepEqual(files({},{locations:[{path},{path:"H:/elsewhere/b.js"}]}).map(file=>[file.path,file.lines]),[["src\\a.js",undefined],["H:/elsewhere/b.js",undefined]],"a call that says only which files");
  assert.deepEqual(files({},{content:[{type:"diff",path,newText:"one\ntwo\n"}]}).map(file=>[file.kind,file.lines]),[["add",["+one","+two"]]],"a new file");
  assert.deepEqual(card({toolCall:{toolCallId:"c",kind:"delete",locations:[{path}]}}).trebellFileChanges,[{path:"src\\a.js",kind:"delete",movePath:null}]);
  // Several edits of one file, and the lines around a change further down.
  const text=Array.from({length:20},(_,index)=>`line ${index+1}`),after=text.with(9,"LINE 10");
  assert.deepEqual(files({},{content:[{type:"diff",path,oldText:text.join("\n"),newText:after.join("\n")}]})[0].lines,["@@ line 8 @@"," line 8"," line 9","-line 10","+LINE 10"," line 11"," line 12"]);
  assert.deepEqual(files({file_path:path,edits:[{old_string:"a",new_string:"b"},{old_string:"c",new_string:""}]})[0].lines,["-a","+b","@@","-c"]);
  assert.equal(card({toolCall:{toolCallId:"c",kind:"execute",rawInput:{command:"cat a.js",path}}}).trebellFileChanges,undefined,"only a change names files");
});

test("REQUEST-APPROVAL-01: a card says how many lines and files it leaves out, and shows no line of a file that can hold keys",()=>{
  const long=files({file_path:"H:/work/parser/a.js",old_string:"",new_string:Array.from({length:100},(_,index)=>"x"+index).join("\n")})[0];
  assert.deepEqual([long.added,long.lines.length,long.more],[100,80,20]);
  const many=card({toolCall:{toolCallId:"c",kind:"edit",content:Array.from({length:230},(_,index)=>({type:"diff",path:`src/${index}.js`,oldText:"a",newText:"b"}))}});
  assert.deepEqual([many.trebellFileChanges.length,many.trebellFileChangesMore],[200,30]);
  assert.equal(many.trebellFileChanges.reduce((sum,file)=>sum+file.lines.length,0),240);assert.equal(many.trebellFileChanges.at(-1).more,2);
  assert.match(files({file_path:"a.js",old_string:"",new_string:"y".repeat(700)})[0].lines[0],/^\+y+ \[101 more characters\]$/);
  for(const path of [".env","config/server.key","H:/work/parser/.npmrc"])assert.deepEqual(files({file_path:path,old_string:"KEY=1",new_string:"KEY=2"}).map(file=>[file.secret,file.lines]),[[true,undefined]],path);
});

test("REQUEST-APPROVAL-01: a write of a whole file shows what it changes in the file that is there, and says so when that cannot be told",async()=>{
  const asked=[],shown=async(path,present)=>{
    const changes=await withPresentText(changesOfCall({kind:"edit",rawInput:{path,content:"one\nTWO\n"}}),{...at,read:async file=>{asked.push(file);if(present instanceof Error)throw present;return present}});
    return card({toolCall:{toolCallId:"c",kind:"edit"}},{...at,changes}).trebellFileChanges.map(file=>[file.kind,file.lines]);
  };
  assert.deepEqual(await shown("a.txt","one\ntwo\n"),[["update",[" one","-two","+TWO"]]]);
  assert.deepEqual(await shown("a.txt",null),[["add",["+one","+TWO"]]]);
  for(const unknown of [undefined,new Error("locked")])assert.deepEqual(await shown("a.txt",unknown),[["write",["+one","+TWO"]]]);
  asked.length=0;
  assert.deepEqual(await shown("../other.txt","x"),[["write",["+one","+TWO"]]]);assert.deepEqual(await shown(".env","KEY=1"),[["write",undefined]]);
  assert.deepEqual(asked,[],"no file outside the project and none that can hold keys is read for it");
});
