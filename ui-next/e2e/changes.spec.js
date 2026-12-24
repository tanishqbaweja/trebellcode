import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { codexWorld } from "../../tests/fixtures/codex-world.mjs";
import { claudeResult } from "../../tests/fixtures/scripted-claude-sdk.mjs";
import { onHarness } from "./harness-page.js";
import { hook } from "./helpers.js";

// What a turn did to files, all together, on the last row of the turn (CONV-CHANGES-01): by the turn's edits, or by the turn's own diff where
// its harness gives one. Each harness is scripted as it speaks, on the real relay.
const line=turn=>hook(turn,"changes.line"),counts=turn=>hook(hook(turn,"changes.toggle"),"step.lines"),open=turn=>hook(turn,"changes.toggle").click();
const file=(turn,path)=>hook(turn,"changes.file").filter({has:turn.page().locator('[data-tb="changes.path"]').getByText(path,{exact:true})});

test("CONV-CHANGES-01 a and b, WIRE-CHANGES-01: a Claude Code turn that changed files ends with one row that says how many files and lines, folded or not, after a reload and once more turns came, and opens to each file and its change",async({page})=>{
  let at;const ran=Promise.withResolvers(),use=(id,name,input)=>({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-"+id,content:[{type:"tool_use",id,name,input}]}}),done=(id,text,result,extra={})=>({type:"user",parent_tool_use_id:null,message:{role:"user",content:[{type:"tool_result",tool_use_id:id,content:text,...extra}]},...(result?{tool_use_result:result}:{})});
  const patch=(path,...lines)=>({filePath:at(path),structuredPatch:[{oldStart:1,oldLines:2,newStart:1,newLines:3,lines}]});
  await onHarness(page,"claude",{turn:async({message,index,emit})=>{
    const say=text=>{emit({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-"+randomUUID(),content:[{type:"text",text}]}});emit(claudeResult(message,{result:text}))};
    if(index>0)return say("Nothing else to change.");
    emit(use("a","Edit",{file_path:at("src/parser.js"),old_string:"one",new_string:"two"}));emit(done("a","Updated.",patch("src/parser.js"," a","-one","+two","+three")));await ran.promise;
    emit(use("b","Write",{file_path:at("notes.md"),content:"One\nTwo\n"}));emit(done("b","Created.",{type:"create",filePath:at("notes.md"),content:"One\nTwo\n",structuredPatch:[]}));
    emit(use("c","Edit",{file_path:at("src/parser.js"),old_string:"three",new_string:"four"}));emit(done("c","Updated.",patch("src/parser.js"," two","-three","+four")));
    emit(use("d","Edit",{file_path:at("src/lexer.js"),old_string:"gone",new_string:"x"}));emit(done("d","String not found.",null,{is_error:true}));say("Both offsets count from zero now.");
  }},async({cwd,thread,open:show,say,rows,ended,reload})=>{
    at=path=>join(cwd,...path.split("/"));const turn=hook(page,"turn.changes");
    await show(thread());await say("Fix the offsets");await expect(rows.step("Edited src/parser.js")).toHaveCount(1);await expect(turn).toHaveCount(0);ran.resolve();await ended("finished");
    for(const again of [false,true]){
      if(again)await reload();
      await expect(turn).toHaveCount(1);await expect(line(turn)).toHaveText("2 files changed");await expect(counts(turn)).toHaveText("+5−2");await expect(hook(page,"turn.working")).toHaveAttribute("aria-expanded","false");
      const order=await page.locator('[data-tb="turn.item"][data-tb-phase="final"],[data-tb="turn.changes"]').evaluateAll(found=>found.map(row=>row.dataset.tb));expect(order,"under the answer").toEqual(["turn.item","turn.changes"]);
    }
    await open(turn);await expect(hook(turn,"changes.path")).toHaveText(["src/parser.js","notes.md"]);await expect(hook(file(turn,"src/parser.js"),"step.lines")).toHaveText("+3−2");await expect(file(turn,"notes.md")).toContainText("Added");await expect(hook(turn,"step.diff")).toHaveCount(0);
    await hook(file(turn,"src/parser.js"),"changes.fileToggle").click();const diff=hook(file(turn,"src/parser.js"),"step.diff");for(const words of ["-one","+two","-three","+four"])await expect(diff).toContainText(words);await expect(diff).not.toContainText("gone");
    await say("Anything else?");await expect(hook(page,"turn.working")).toHaveCount(2);await ended("finished");await expect(turn).toHaveCount(1);await expect(line(turn)).toHaveText("2 files changed");await open(turn);await expect(hook(turn,"changes.files")).toHaveCount(0);
  });
});

const parser='diff --git a/parser.js b/parser.js\n--- a/parser.js\n+++ b/parser.js\n@@ -1 +1 @@\n-export const offset=1;\n+export const offset=0;\n',lock=added=>`diff --git a/package-lock.json b/package-lock.json\nnew file mode 100644\n--- /dev/null\n+++ b/package-lock.json\n@@ -0,0 +1,${added} @@\n${Array.from({length:added},(_,index)=>`+line ${index+1}`).join("\n")}\n`;
test("CONV-CHANGES-01 c, WIRE-CHANGES-01, LEDGER-CONV-45, LEDGER-CONV-139: a Codex turn's own diff, however often Codex sends it, is one row once the turn ended, counts what a command changed too, and cuts a long file with a count of the lines left out",async({page})=>{
  const cleanups=[],updates=Array.from({length:64},(_,index)=>({tell:"turn/diff/updated",params:{diff:parser+lock(index===63?3_000:index+1)}}));
  const w=await codexWorld(step=>cleanups.push(step),{steps:[{edit:"parser.js"},{run:"npm install",ask:false,output:"added 3 packages\n"},...updates,{say:"The offset starts at zero now."}]});
  try{
    await page.goto(w.url()+"/next/");await hook(page,"start.harnessPicker").click();await page.locator('[data-tb="start.harness"][data-tb-harness="codex"]').click();await expect(hook(page,"composer.model")).toHaveText("Codex, GPT-6-ASTRA");await hook(page,"composer.input").fill("Fix the offset");await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-state","ready");
    await hook(page,"composer.access").click();await page.locator('[data-tb="composer.access.option"][data-tb-access="edits"]').click();await hook(page,"composer.input").press("Enter");await expect(page).toHaveURL(/\/next\/thread\/.+/);
    const turn=hook(page,"turn.changes");await expect(line(turn)).toHaveText("2 files changed");await expect(counts(turn)).toHaveText("+3,001−1");await expect(turn).toHaveCount(1);
    await open(turn);await hook(file(turn,"package-lock.json"),"changes.fileToggle").click();const long=file(turn,"package-lock.json");await expect(hook(long,"step.diff").locator("> span")).toHaveCount(400);await expect(hook(long,"step.cut")).toHaveText("2,605 more lines not shown");
    await page.reload();await expect(turn).toHaveCount(1);await expect(line(turn)).toContainText("changed");
  }finally{for(const close of cleanups.reverse())await close()}
});

test("CONV-CHANGES-01 c, WIRE-CHANGES-01: what OpenCode sums a turn up to, which comes after the turn's end, is what its row says, and stays after a reload",async({page})=>{
  const patch="@@ -1 +1 @@\n-export const offset=1;\n+export const offset=0;\n";let tell;
  await onHarness(page,"opencode",{onPrompt:async({body,sessionID,emit,part})=>{
    part({type:"tool",tool:"edit",callID:"e",state:{status:"completed",input:{filePath:"parser.js",oldString:"1",newString:"0"},output:"ok",title:"parser.js",metadata:{diff:patch},time:{start:1,end:2}}});
    tell=()=>emit({type:"message.updated",properties:{info:{id:body.messageID,sessionID,role:"user",summary:{diffs:[{file:"parser.js",patch,additions:1,deletions:1,status:"modified"},{file:"dist/parser.js",patch:"@@ -0,0 +1,2 @@\n+one\n+two\n",additions:2,deletions:0,status:"added"}]}}}});
    return "Done.";
  }},async({thread,open:show,say,ended,reload})=>{
    const turn=hook(page,"turn.changes");await show(thread());await say("Fix the offset");await ended("finished");await expect(line(turn)).toHaveText("1 file changed");
    // The one file of a turn shows its change as soon as the row is opened.
    await open(turn);await expect(hook(turn,"step.diff")).toContainText("+export const offset=0;");tell();await expect(line(turn)).toHaveText("2 files changed");await expect(counts(turn)).toHaveText("+3−1");
    await reload();await expect(line(turn)).toHaveText("2 files changed");await expect(counts(turn)).toHaveText("+3−1");
  });
});
