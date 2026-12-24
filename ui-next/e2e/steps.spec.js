import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { appendFile, mkdir, writeFile } from "node:fs/promises";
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

test("CONV-STEP-01 i, CONV-STEP-02 f and g, WIRE-SHAPE-02: a Claude Code step says what it did, a web search, a page, a skill, a helper or a connected service, a search opens to its pages as links, and an answer shows as text with what was asked laid out beside it",async({page})=>{
  const HITS=[{title:"Unicode slugs",url:"https://example.com/slugs"},{title:"NFD, explained",url:"https://example.org/nfd"}],ISSUE={title:"Offsets",labels:["bug","parser"],assignee:{login:"ada"}};
  const STEPS=["Web search: slugify unicode","Web page: docs.example.com/guide","Skill: pdf","Helper: Read the parser","github / create_issue","Looked for slugify in src","Asked you 2 questions","Notebook read"];
  await onHarness(page,"claude",{turn:({message,emit})=>{
    const uses=[["search","WebSearch",{query:"slugify unicode"},`Web search results for query: "slugify unicode"\n\nLinks: ${JSON.stringify(HITS)}\n\nBoth normalise first.\n\nREMINDER: You MUST include the sources above in your response to the user using markdown hyperlinks.`],
      ["page","WebFetch",{url:"https://docs.example.com/guide",prompt:"How do offsets count?"},"They count from the start of the line."],["skill","Skill",{skill:"pdf"},"Launching skill: pdf"],
      ["helper","Agent",{description:"Read the parser",prompt:"Read src/parser.js whole.\nThen say where offsets go wrong.",subagent_type:"Explore"},"Two offsets start at 1."],["issue","mcp__github__create_issue",ISSUE,JSON.stringify({number:12,state:"open"})],
      ["grep","Grep",{pattern:"slugify",path:"src"},"src/parser.js"],["ask","AskUserQuestion",{questions:[{question:"Which?"},{question:"Why?"}]},"Answered."],["note","NotebookRead",{notebook_path:"a.ipynb"},"1 cell"]];
    for(const [id,name,input,text] of uses){emit(calls([id,name,input]));emit(answers(id,text))}
    reply(emit,message,"Found it.");
  }},async({thread,open,say:type,rows,ended,unfold,reload})=>{
    await open(thread());await type("Look into slugs");await ended("finished");
    for(const again of [false,true]){if(again)await reload();await unfold();await expect(hook(page,"step.label")).toHaveText(STEPS)}
    const opened=async(label,name)=>{const step=rows.step(label);await toggle(step);return hook(step,name)};
    const hits=await opened(STEPS[0],"step.hit"),links=hook(hits,"step.link");await expect(links).toHaveText(HITS.map(hit=>hit.title));await expect(hits.first()).toContainText(HITS[0].url);
    for(const [index,{url}] of HITS.entries()){await expect(links.nth(index)).toHaveAttribute("href",url);await expect(links.nth(index)).toHaveAttribute("target","_blank")}
    await expect(hook(rows.step(STEPS[0]),"step.output")).toHaveCount(0);await expect(page.getByText("REMINDER")).toHaveCount(0);
    await expect(await opened(STEPS[1],"step.page")).toHaveText("https://docs.example.com/guide");await expect(hook(rows.step(STEPS[1]),"step.given")).toHaveText("promptHow do offsets count?");await expect(hook(rows.step(STEPS[1]),"step.output")).toHaveText("They count from the start of the line.");
    await expect(await opened(STEPS[3],"step.given")).toHaveText("promptRead src/parser.js whole.\nThen say where offsets go wrong.subagent_typeExplore",{useInnerText:false});await expect(hook(rows.step(STEPS[3]),"step.output")).toHaveText("Two offsets start at 1.");
    await expect(await opened(STEPS[4],"step.given")).toHaveText("titleOffsetslabelsbug, parserassigneeloginada");await expect(hook(rows.step(STEPS[4]),"step.output")).toHaveText("number12stateopen");await expect(hook(rows.step(STEPS[4]),"step.body")).not.toContainText(/[{}"]/);
  });
});

test("CONV-STEP-01 i, CONV-STEP-02 f: a Cursor step goes by what its tool does or by the title Cursor gave it, never by a tool's internal name, and its web search opens to the pages it found",async({page})=>{
  const step=(id,title,rawInput,fields={})=>update({sessionUpdate:"tool_call",toolCallId:id,title,kind:"other",status:"completed",rawInput,...fields}),said=text=>({content:[{type:"content",content:{type:"text",text}}]});
  await onHarness(page,"cursor",{prompts:[{steps:[
    step("a","read_file",{path:"greet.py"},said("print('hi')")),step("b","Search the repo",{pattern:"slugify"},said("src/a.js")),step("c","web_search",{search_term:"slugs"},said("See [Unicode slugs](https://example.com/slugs).")),step("d","browser_navigate",{url:"about:blank"},said("Ready.")),say("Done."),
  ]}]},async({thread,open,say:type,ended,unfold,rows})=>{
    await open(thread());await type("Look around");await ended("finished");await unfold();await expect(hook(page,"step.label")).toHaveText(["Read greet.py","Search the repo","Web search: slugs","Browser navigate"]);
    await toggle(rows.step("Web search: slugs"));await expect(hook(rows.step("Web search: slugs"),"step.link")).toHaveAttribute("href","https://example.com/slugs");await toggle(rows.step("Search the repo"));await expect(hook(rows.step("Search the repo"),"step.output")).toHaveText("src/a.js");
  });
});

const NFD="@@ -1,2 +1,3 @@\n export const a = 1;\n-export const b = 2;\n+export const b = 3;\n+export const c = 4;\n",PATCH="*** Begin Patch\n*** Update File: src/a.js\n@@\n-export const b = 2;\n+export const b = 3;\n*** Add File: notes.md\n+One\n*** End Patch";
const opened=async(rows,label)=>{const step=rows.step(label);await toggle(step);return step};
test("CONV-STEP-01 f and g, CONV-STEP-02, WIRE-SHAPE-02: an OpenCode 1.x edit names its file and its lines and opens to the change, a patch every file it touched, and a patch that failed the files it was for",async({page})=>{
  let at;
  await onHarness(page,"opencode",{onPrompt:async({part})=>{
    const tool=(callID,name,state)=>part({type:"tool",tool:name,callID,state:{time:{start:1,end:2},title:"",metadata:{},output:"Edit applied successfully.",status:"completed",...state}});
    tool("e","edit",{input:{filePath:at("src/a.js"),oldString:"export const b = 2;",newString:"export const b = 3;\nexport const c = 4;"},metadata:{diff:NFD,filediff:{file:at("src/a.js"),patch:NFD,additions:2,deletions:1}}});
    tool("p","apply_patch",{input:{patchText:PATCH},metadata:{files:[{filePath:at("src/a.js"),type:"update",patch:NFD,additions:2,deletions:1},{filePath:at("notes.md"),type:"add",patch:"@@ -0,0 +1 @@\n+One\n",additions:1,deletions:0}]}});
    tool("f","apply_patch",{status:"error",output:undefined,error:"apply_patch verification failed: src/a.js does not hold these lines",input:{patchText:PATCH}});
    return "Done.";
  }},async({cwd,thread,open,say:type,rows,ended,unfold,reload})=>{
    at=path=>join(cwd,...path.split("/"));await open(thread());await type("Fix the constants");await ended("finished");
    for(const again of [false,true]){
      if(again)await reload();
      await unfold();await expect(hook(page,"step.label")).toHaveText(["Edited src/a.js","Edited 2 files","Edit 2 files"]);await expect(lines(rows.step("Edited src/a.js"))).toHaveText("+2−1");await expect(lines(rows.step("Edited 2 files"))).toHaveText("+3−1");await expect(lines(rows.step("Edit 2 files"))).toHaveCount(0);
    }
    await expect(hook(await opened(rows,"Edited src/a.js"),"step.diff")).toContainText("+export const c = 4;");await expect(hook(await opened(rows,"Edited 2 files"),"step.change")).toContainText(["src/a.js","notes.md"]);
    const failed=await opened(rows,"Edit 2 files");await expect(failed).toHaveAttribute("data-tb-state","failed");await expect(hook(failed,"step.output")).toContainText("src/a.js does not hold these lines");
  });
});

test("CONV-STEP-01 f and g, WIRE-SHAPE-02: an OpenCode 2 patch names its files while it runs and once it is done, with the lines of each, and is no plain tool call",async({page})=>{
  const ran=Promise.withResolvers();
  await onHarness(page,"opencode",{version:2,onPrompt:async({sessionID,emit})=>{
    const tool=(type,id,data)=>emit({type:`session.tool.${type}`,data:{sessionID,assistantMessageID:"msg_a1",id,...data}});
    tool("input.started","p",{name:"patch"});tool("called","p",{input:{patchText:PATCH},executed:false});await ran.promise;
    tool("success","p",{content:[{type:"text",text:"Patched 2 files."}],metadata:{files:[{file:"src/a.js",patch:NFD,additions:2,deletions:1,status:"modified"},{file:"notes.md",patch:"@@ -0,0 +1 @@\n+One\n",additions:1,deletions:0,status:"added"}]},executed:true});
    emit({type:"session.text.started",data:{sessionID,assistantMessageID:"msg_a1",ordinal:0}});emit({type:"session.text.delta",data:{sessionID,assistantMessageID:"msg_a1",ordinal:0,delta:"Done."}});emit({type:"session.execution.succeeded",data:{sessionID}});
  }},async({thread,open,say:type,rows,ended,unfold})=>{
    await open(thread());await type("Patch it");await expect(rows.step("Edit 2 files")).toHaveAttribute("data-tb-state","running");await expect(rows.step("Edit 2 files")).toHaveAttribute("data-tb-kind","fileChange");
    ran.resolve();await ended("finished");await unfold();await expect(lines(rows.step("Edited 2 files"))).toHaveText("+3−1");await expect(hook(await opened(rows,"Edited 2 files"),"step.change")).toContainText(["src/a.jsChanged+2−1","notes.mdAdded+1"]);
  });
});

test("CONV-STEP-02, CONV-PLAN-01, WIRE-PLAN-01: an Antigravity edit that failed says why, a command whose output comes as plain text shows it as it runs, and its task list is the turn's plan, not a step",async({page})=>{
  const said=text=>({type:"content",content:{type:"text",text}}),step=(id,fields)=>update({sessionUpdate:"tool_call",toolCallId:id,...fields}),more=(id,fields)=>update({sessionUpdate:"tool_call_update",toolCallId:id,...fields});
  const todos=(...states)=>({rawInput:{todos:["Read the parser","Fix the offsets"].map((content,index)=>({content,status:states[index]}))}}),WHY="TargetContent was not found in src/parser.js.";
  await onHarness(page,"antigravity",{prompts:[{steps:[
    step("t1",{title:"Update tasks",kind:"other",status:"in_progress",...todos("in_progress","pending")}),more("t1",{status:"completed"}),
    step("e",{title:"Run replace_file_content?",kind:"edit",status:"in_progress",content:[{type:"diff",path:"src/parser.js",oldText:"a",newText:"b"}]}),more("e",{status:"failed",content:[{type:"diff",path:"src/parser.js",oldText:"a",newText:"b"},said(WHY)]}),
    step("c",{title:"npm test",kind:"execute",status:"in_progress",rawInput:{CommandLine:"npm test"},content:[said("one passing\n")]}),{waitForRelease:"tests"},more("c",{status:"completed",content:[said("one passing\ntwo passing\n")]}),
    step("t2",{title:"Update tasks",kind:"other",status:"completed",...todos("completed","in_progress")}),say("The edit did not go through."),
  ]}]},async({thread,open,say:type,rows,stand,ended,unfold,reload})=>{
    await open(thread());await type("Fix the offsets");await expect(hook(rows.step("npm test"),"step.tail")).toHaveText("one passing");await expect(hook(page,"plan.step").first()).toHaveAttribute("data-tb-state","inProgress");
    await stand.release("tests");await ended("finished");
    for(const again of [false,true]){
      if(again)await reload();
      await unfold();await expect(hook(page,"step.label")).toHaveText(["Edit src/parser.js","npm test"]);const edit=await opened(rows,"Edit src/parser.js");await expect(edit).toHaveAttribute("data-tb-state","failed");await expect(hook(edit,"step.output")).toHaveText(WHY);
      await expect(hook(await opened(rows,"npm test"),"step.output")).toHaveText("one passing\ntwo passing");
      await expect(hook(page,"plan.toggle")).toHaveCount(1);
    }
  });
});

test("CONV-LIVE-03, CONV-STEP-02 i: a Claude Code command prints line by line while it runs, says its exit code once it failed, and one whose output Claude Code shortened says so and gives the path of all of it, to copy",async({page,context},info)=>{
  const tmp=info.outputPath("claude-tmp"),session="dcf9e001-f642-415e-9753-e257048c69a2",folder=join(tmp,"claude","parser",session,"tasks"),file=join(folder,"bepk1dayn.output"),LOG="H:\\home\\projects\\parser\\tool-results\\b2.txt",second=Promise.withResolvers(),end=Promise.withResolvers();
  await mkdir(folder,{recursive:true});await writeFile(file,"");await context.grantPermissions(["clipboard-read","clipboard-write"]);
  await onHarness(page,"claude",{env:{CLAUDE_CODE_TMPDIR:tmp},turn:async({message,emit})=>{
    emit(calls(["c1","Bash",{command:"npm test",description:"Run the tests"}]));
    emit({type:"system",subtype:"task_started",task_id:"bepk1dayn",tool_use_id:"c1",description:"Run the tests",is_backgrounded:false,task_type:"local_bash",uuid:randomUUID(),session_id:session});
    await appendFile(file,"one passing\n");await second.promise;emit({type:"tool_progress",tool_use_id:"c1",tool_name:"Bash",parent_tool_use_id:null,elapsed_time_seconds:30,uuid:randomUUID(),session_id:session});await appendFile(file,"two passing\n");await end.promise;
    emit(answers("c1","Exit code 1\none passing\ntwo passing\n1 failing","Error: Exit code 1\none passing\ntwo passing\n1 failing",{is_error:true}));
    emit(calls(["c2","Bash",{command:"node rows.js",description:"Print the rows"}]));emit(answers("c2",`<persisted-output>\nOutput too large (227.4KB). Full output saved to: ${LOG}\n\nPreview (first 2KB):\nrow 0\n...\n</persisted-output>`,{stdout:"row 0\nrow 1",stderr:"",interrupted:false,persistedOutputPath:LOG,persistedOutputSize:232890}));
    reply(emit,message,"One fails.");
  }},async({thread,open,say:type,rows,ended,unfold,reload})=>{
    await open(thread());await type("Run the tests");const step=rows.step("Run the tests"),tail=hook(step,"step.tail");
    await expect(tail).toHaveText("one passing");second.resolve();await expect(tail).toHaveText("one passing\ntwo passing");await expect(step).toHaveAttribute("data-tb-state","running");end.resolve();await ended("finished");
    for(const again of [false,true]){
      if(again)await reload();
      await unfold();await expect(step).toHaveAttribute("data-tb-state","failed");await opened(rows,"Run the tests");await expect(hook(step,"step.facts")).toHaveText("Exit code 1");await expect(hook(step,"step.output")).toHaveText("one passing\ntwo passing\n1 failing");await expect(hook(step,"step.log")).toHaveCount(0);
      const rowsStep=await opened(rows,"Print the rows");await expect(hook(rowsStep,"step.output")).toHaveText("row 0\nrow 1");await expect(hook(rowsStep,"step.log")).toHaveText(`Output shortenedWhole output:${LOG}Copy`);
      await hook(rowsStep,"step.copyPath").click();await expect(hook(rowsStep,"step.copyPath")).toHaveAttribute("data-tb-state","copied");expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe(LOG);
    }
  });
});

test("CONV-LIVE-03, CONV-STEP-02 i: an OpenCode command prints while it runs, in both OpenCode versions, and gives the path of an output OpenCode shortened",async({page})=>{
  const LOG="/home/ada/.local/share/opencode/tool-output/tool_1";
  for(const version of [1,2]){
    const second=Promise.withResolvers(),end=Promise.withResolvers(),metadata={output:"one\ntwo\nthree",exit:0,truncated:true,outputPath:LOG},input={command:"npm test",description:"Run the tests"};
    await onHarness(page,"opencode",{version,onPrompt:async({sessionID,emit,part})=>{
      const one=state=>part({type:"tool",tool:"bash",callID:"b",state:{input,time:{start:1,end:2},title:"Run the tests",...state}}),two=(type,data)=>emit({type:`session.tool.${type}`,data:{sessionID,assistantMessageID:"msg_a1",id:"b",...data}});
      const prints=output=>version===1?one({status:"running",metadata:{output,description:input.description}}):two("progress",{metadata:{output}});
      if(version===2){two("input.started",{name:"shell"});two("called",{input,executed:false})}
      prints("one\n");await second.promise;prints("one\ntwo\n");await end.promise;
      const answer="one\ntwo\nthree\n\n...truncated...\n\nThe tool call succeeded but the output was truncated.";
      if(version===1){one({status:"completed",output:answer,metadata});return "They pass."}
      two("success",{content:[{type:"text",text:answer}],metadata,executed:true});emit({type:"session.text.started",data:{sessionID,assistantMessageID:"msg_a1",ordinal:0}});emit({type:"session.text.delta",data:{sessionID,assistantMessageID:"msg_a1",ordinal:0,delta:"They pass."}});emit({type:"session.execution.succeeded",data:{sessionID}});
    }},async({thread,open,say:type,rows,ended,unfold})=>{
      await open(thread());await type("Run the tests");const step=rows.step("Run the tests"),tail=hook(step,"step.tail");
      await expect(tail).toHaveText("one");second.resolve();await expect(tail).toHaveText("one\ntwo");end.resolve();await ended("finished");
      await unfold();await opened(rows,"Run the tests");await expect(hook(step,"step.output")).toHaveText("one\ntwo\nthree");await expect(hook(step,"step.log")).toContainText(LOG);
    });
  }
});

test("CONV-STEP-02 j, CONV-LIVE-03: a command's output keeps the colours its program gave it and shows a progress bar that redraws itself as one line, while it runs too, and a long one opens at its end and scrolls inside itself",async({page})=>{
  const step=(sessionUpdate,id,fields)=>update({sessionUpdate,toolCallId:id,...fields}),many=Array.from({length:120},(_,index)=>`row ${index+1}`).join("\n")+"\n";
  await onHarness(page,"cursor",{prompts:[{steps:[
    step("tool_call","c",{title:"npm test",kind:"execute",status:"in_progress",rawInput:{command:"npm test"},rawOutput:"Installing\n10%\r50%"}),{waitForRelease:"rest"},
    step("tool_call_update","c",{status:"completed",rawOutput:"Installing\n10%\r50%\r100%\n\x1b[32m✓\x1b[39m slugs\n\x1b[1;31m1 failed\x1b[0m\n"}),step("tool_call","m",{title:"node rows.js",kind:"execute",status:"completed",rawInput:{command:"node rows.js"},rawOutput:many}),say("One fails."),
  ]}]},async({thread,open,say:type,rows,stand,ended,unfold})=>{
    await open(thread());await type("Test it");const test=rows.step("npm test"),output=hook(test,"step.output");
    await expect(hook(test,"step.tail")).toHaveText("Installing\n50%");await stand.release("rest");await ended("finished");await unfold();
    await opened(rows,"npm test");await expect(output).toHaveJSProperty("textContent","Installing\n100%\n✓ slugs\n1 failed");await expect(output.locator('[data-tb-hue="green"]')).toHaveText("✓");await expect(output.locator('[data-tb-hue="red"]')).toHaveText("1 failed");
    const colour=(of,name)=>of.evaluate((element,name)=>{const probe=document.createElement("i");probe.style.color=`var(${name})`;element.append(probe);const is=getComputedStyle(probe).color;probe.remove();return [getComputedStyle(element).color,is]},name);
    for(const [hue,token] of [["green","--term-green"],["red","--term-red"]]){const [is,wanted]=await colour(output.locator(`[data-tb-hue="${hue}"]`),token);expect(is).toBe(wanted)}
    await opened(rows,"node rows.js");const long=hook(rows.step("node rows.js"),"step.output"),place=()=>long.evaluate(({scrollTop,scrollHeight,clientHeight})=>({tall:clientHeight,scrolls:scrollHeight>clientHeight,atEnd:scrollHeight-scrollTop-clientHeight<8}));
    await expect.poll(place).toEqual({tall:expect.any(Number),scrolls:true,atEnd:true});expect((await place()).tall).toBeLessThanOrEqual(420);
  });
});

test("CONV-STEP-02 k, WIRE-SHAPE-02: a file an agent read opens as that file, its own lines numbered from where the read began, in the colours of its language, without a word meant for the model",async({page})=>{
  let at;
  await onHarness(page,"claude",{turn:({message,emit})=>{
    emit(calls(["r","Read",{file_path:at("src/parser.js"),offset:12,limit:3}]));emit(answers("r","12\texport const offset = 1;\n13\t// Lines count from here.\n14\treturn `at ${offset}`;\n\n<system-reminder>\nThe file is code.\n</system-reminder>\n"));reply(emit,message,"It starts at 1.");
  }},async({cwd,thread,open,say:type,rows,ended,unfold,reload})=>{
    at=path=>join(cwd,...path.split("/"));await open(thread());await type("Where do offsets start?");await ended("finished");
    for(const again of [false,true]){
      if(again)await reload();
      await unfold();const read=await opened(rows,"Read src/parser.js from line 12"),output=hook(read,"step.output");await expect(output).toHaveJSProperty("textContent","export const offset = 1;\n// Lines count from here.\nreturn `at ${offset}`;");
      await expect(output).toHaveAttribute("data-tb-colours","");expect(await output.locator("[data-tb-line]").evaluateAll(lines=>lines.map(line=>line.dataset.tbLine))).toEqual(["12","13","14"]);
      await expect(hook(read,"step.path")).toHaveText(at("src/parser.js"));for(const name of ["step.given","step.note"])await expect(hook(read,name)).toHaveCount(0);await expect(page.getByText("The file is code.")).toHaveCount(0);
    }
  });
});
