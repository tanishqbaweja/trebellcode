import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { claudeResult } from "../../tests/fixtures/scripted-claude-sdk.mjs";
import { onHarness, say, update } from "./harness-page.js";
import { hook } from "./helpers.js";

// What a step says it did and shows when it is opened (CONV-STEP-01, CONV-STEP-02), harness by harness: each harness's calls are scripted
// as it sends them, on the real relay, and what counts is what the person reads.
const calls=(...uses)=>({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-"+randomUUID(),content:uses.map(([id,name,input])=>({type:"tool_use",id,name,input}))}});
/** What a tool answered, with its structured result (tool_use_result) as Claude Code gives it beside the text. */
const answers=(id,content,result,extra={})=>({type:"user",parent_tool_use_id:null,message:{role:"user",content:[{type:"tool_result",tool_use_id:id,content,...extra}]},...(result===undefined?{}:{tool_use_result:result})});
const words=text=>({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-"+randomUUID(),content:[{type:"text",text}]}});
const reply=(emit,message,text)=>{emit(words(text));emit(claudeResult(message,{result:text}))};
const lines=step=>hook(step,"step.lines"),toggle=step=>hook(step,"step.toggle").click();

test("CONV-STEP-01 f, CONV-GROUP-01 d, WIRE-SHAPE-02: a Claude Code edit names its file while it runs and its lines once done, a new file reads as created, a refused edit claims nothing, and a row of edits counts their sum, live and after a reload",async({page})=>{
  const ran=Promise.withResolvers();let at;
  await onHarness(page,"claude",{turn:async({message,emit})=>{
    emit(calls(["e1","Edit",{file_path:at("src/parser.js"),old_string:"let a=1;",new_string:"let a=2;\nlet b=3;"}]));await ran.promise;
    emit(answers("e1","The file has been updated successfully.",{filePath:at("src/parser.js"),oldString:"let a=1;",newString:"let a=2;\nlet b=3;",originalFile:"",structuredPatch:[{oldStart:12,oldLines:3,newStart:12,newLines:4,lines:[" start();","-let a=1;","+let a=2;","+let b=3;"," end();"]}],userModified:false,replaceAll:false}));
    emit(calls(["w1","Write",{file_path:at("notes.md"),content:"# Notes\n\nOne.\n"}]));emit(answers("w1","File created successfully at: "+at("notes.md"),{type:"create",filePath:at("notes.md"),content:"# Notes\n\nOne.\n",structuredPatch:[],originalFile:null}));
    emit(calls(["e2","Edit",{file_path:at("src/lexer.js"),old_string:"gone",new_string:"x"}]));emit(answers("e2","<tool_use_error>String to replace not found in file.</tool_use_error>",undefined,{is_error:true}));
    reply(emit,message,"The parser keeps both offsets now.");
  }},async({cwd,thread,open,say:type,rows,ended,unfold,reload})=>{
    at=path=>join(cwd,...path.split("/"));
    await open(thread());await type("Keep both offsets");const running=rows.step("Edit src/parser.js");await expect(running).toHaveAttribute("data-tb-state","running");await expect(rows.live).toContainText("Edit src/parser.js");await expect(lines(running)).toHaveCount(0);
    ran.resolve();await ended("finished");
    for(const again of [false,true]){
      if(again)await reload();
      const group=hook(page,"turn.group");if(await rows.line.last().getAttribute("aria-expanded")!=="true")await rows.line.last().click();
      await expect(group).toContainText("3 steps");await expect(lines(group)).toHaveText("+5\u22121");await unfold();
      const edited=rows.step("Edited src/parser.js"),created=rows.step("Created notes.md"),missed=rows.step("Edit src/lexer.js");
      await expect(lines(edited)).toHaveText("+2\u22121");await expect(lines(edited)).toHaveAttribute("title","Lines added: 2, removed: 1");await expect(lines(created)).toHaveText("+3");
      await expect(missed).toHaveAttribute("data-tb-state","failed");await expect(lines(missed)).toHaveCount(0);await expect(rows.steps).toHaveCount(3);
    }
    // Opened, each shows the change itself, at the file's own line numbers, and the failed one why.
    const edited=rows.step("Edited src/parser.js"),created=rows.step("Created notes.md"),missed=rows.step("Edit src/lexer.js");
    await toggle(edited);await expect(hook(edited,"step.diff")).toHaveText("@@ -12,3 +12,4 @@\n start();\n-let a=1;\n+let a=2;\n+let b=3;\n end();\n",{useInnerText:true});await expect(hook(edited,"step.change")).toHaveAttribute("data-tb-change-kind","changed");await expect(edited).not.toContainText("old_string");
    await toggle(created);await expect(hook(created,"step.change")).toHaveAttribute("data-tb-change-kind","added");await expect(hook(created,"step.diff")).toHaveText("+# Notes\n+\n+One.\n",{useInnerText:true});
    await toggle(missed);await expect(missed).toContainText("String to replace not found in file.");
  });
});

test("CONV-STEP-01 f and g, WIRE-SHAPE-02: a Cursor edit counts the lines that differ, a deleted and a moved file say so, and several new files are counted as created",async({page})=>{
  const before=Array.from({length:30},(_,index)=>`line ${index+1}`).join("\n")+"\n",after=before.replace("line 3\n","third\n").replace("line 28\n","");
  const call=(id,title,kind,fields)=>update({sessionUpdate:"tool_call",toolCallId:id,title,kind,status:"completed",...fields});
  await onHarness(page,"cursor",{prompts:[{steps:[
    call("e","Edit File","edit",{content:[{type:"diff",path:"src/long.txt",oldText:before,newText:after}]}),
    call("d","Delete old.txt","delete",{locations:[{path:"old.txt"}]}),
    call("m","Move notes","move",{locations:[{path:"notes.md"},{path:"docs/notes.md"}]}),
    call("n","Edit Files","edit",{content:["a","b","c"].map(name=>({type:"diff",path:`new/${name}.txt`,newText:"one\ntwo\n"}))}),
    say("Tidied up."),
  ]}]},async({thread,open,say:type,rows,ended,unfold})=>{
    await open(thread());await type("Tidy up");await ended("finished");await unfold();
    await expect(hook(page,"step.label")).toHaveText(["Edited src/long.txt","Deleted old.txt","Moved notes.md to docs/notes.md","Created 3 files"]);
    await expect(lines(rows.step("Edited src/long.txt"))).toHaveText("+1\u22122");await expect(lines(rows.step("Deleted old.txt"))).toHaveCount(0);
    const made=rows.step("Created 3 files");await expect(lines(made)).toHaveText("+6");await toggle(made);await expect(hook(made,"step.change")).toHaveCount(3);
    await expect(hook(hook(made,"step.change").first(),"step.lines")).toHaveText("+2");await expect(hook(made,"step.change").first()).toContainText("new/a.txt");
  });
});

test("CONV-STEP-01 h, CONV-STEP-02, WIRE-SHAPE-02: a command reads as what the agent says it is for, else as the part of its line that matters, and opens to the whole line it ran, in its shell's colours, which only an opened step loads",async({page})=>{
  const TESTS='cd "src" && NODE_ENV=test npm test 2>&1 | tail -20',LINT="set -euo pipefail\n# The rules of the house\nnpm run lint -- --max-warnings 0",ran=Promise.withResolvers(),colours=[];
  page.on("request",request=>{if(/\/assets\/colours-/.test(request.url()))colours.push(request.url())});
  await onHarness(page,"claude",{turn:async({message,emit})=>{
    emit(calls(["t","Bash",{command:TESTS,description:"Run the parser's tests"}]));await ran.promise;emit(answers("t","3 passing\n"));
    emit(calls(["l","Bash",{command:LINT}]));emit(answers("l","No problems.\n"));reply(emit,message,"Both pass.");
  }},async({thread,open,say:type,rows,ended,unfold,reload})=>{
    await open(thread());await type("Check the parser");await expect(rows.live).toContainText("Run the parser's tests");ran.resolve();await ended("finished");
    for(const again of [false,true]){
      if(again)await reload();
      await unfold();await expect(hook(page,"step.label")).toHaveText(["Run the parser's tests","npm run lint -- --max-warnings 0"]);
    }
    expect(colours,"no colours load with a thread").toEqual([]);
    const tests=rows.step("Run the parser's tests"),line=hook(tests,"step.command");await toggle(tests);await expect(line).toHaveText(TESTS,{useInnerText:true});await expect(line).toHaveAttribute("data-tb-colours","");expect(colours).toHaveLength(1);
    await expect(line.locator("span span").first()).toBeVisible();expect(await line.evaluate(pre=>[...pre.querySelectorAll("span span")].find(piece=>piece.textContent==='"src"')&&getComputedStyle(pre).fontFamily.includes("Mono"))).toBe(true);
    const lint=rows.step("npm run lint -- --max-warnings 0");await toggle(lint);await expect(hook(lint,"step.command")).toHaveText(LINT,{useInnerText:true});expect(colours).toHaveLength(1);
  });
});
