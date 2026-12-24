import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { codexWorld } from "../../tests/fixtures/codex-world.mjs";
import { claudeResult } from "../../tests/fixtures/scripted-claude-sdk.mjs";
import { onHarness } from "./harness-page.js";
import { hook } from "./helpers.js";

// What a reply names besides its words: files, which open under it (CONV-FILE-01), and the marks Codex writes for the program that shows
// it (CONV-MARK-01). Nothing in the repository records Codex's own marks, so these are written in the two forms its charts come in.
const file=page=>hook(page,"reply.file"),links=page=>hook(page,"md.file"),offers=page=>hook(page,"reply.offer");

test("CONV-FILE-01 a, CONV-MARK-01 a: a Codex reply's marks read as links to files, next steps and templates, a link opens the file under the reply at its line, and a press on a step writes it after the words in the message box and sends nothing",async({page})=>{
  const cleanups=[],w=await codexWorld(step=>cleanups.push(step),{steps:[{say:[
    "The parser counts from one: ::open-file{path=\"lexer.js\" line=600 title=\"the lexer\"}. The [plan](gone.md) says why.","","::git-commit{cwd=\"H:/work\"}",
    "::next-step{title=\"Run the tests\" prompt=\"Run all tests and fix what fails.\"}","\uFFFCsuggested_prompts\uFFFC{\"items\":[\"Add a changelog line\"]}\uFFFC","::template{title=\"Bug report\" description=\"Steps, expected, got\" text=\"Steps, then what I expected:\"}",
  ].join("\n")}]});
  await writeFile(join(w.cwd,"lexer.js"),Array.from({length:900},(_,index)=>`const line${index+1}=${index+1};`).join("\n")+"\n");
  try{
    await page.goto(w.url()+"/next/");await hook(page,"start.harnessPicker").click();await page.locator('[data-tb="start.harness"][data-tb-harness="codex"]').click();await expect(hook(page,"composer.model")).toHaveText("Codex, GPT-6-ASTRA");
    const input=hook(page,"composer.input"),answer=page.locator('[data-tb="turn.item"][data-tb-phase="final"]');await input.fill("Why?");await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-state","ready");await input.press("Enter");
    await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-outcome","finished",{timeout:15_000});
    for(const again of [false,true]){
      if(again)await page.reload();
      await expect(links(page)).toHaveText(["the lexer","plan"]);await expect(offers(page)).toHaveText(["Run the tests","Add a changelog line","Bug reportSteps, expected, got"]);await expect(offers(page).last()).toHaveAttribute("data-tb-kind","template");
      await expect(answer).not.toContainText(/::|\uFFFC|git-commit/);
    }
    await links(page).first().click();await expect(file(page)).toHaveAttribute("data-tb-state","shown");await expect(file(page)).toContainText("lexer.js:600");
    const at=file(page).locator('[data-tb-line="600"]');await expect(at).toHaveText("const line600=600;");await expect(at).toBeInViewport();await expect(hook(page,"reply.file.cut")).toHaveText("500 lines not shown");
    await links(page).last().click();await expect(file(page)).toHaveCount(1);await expect(file(page)).toHaveAttribute("data-tb-state","failed");await expect(file(page)).toContainText("The file could not be read.");
    await links(page).last().click();await expect(file(page)).toHaveCount(0);await links(page).first().click();await hook(page,"reply.file.close").click();await expect(file(page)).toHaveCount(0);
    const asked=(await w.requests("turn/start")).length;await input.fill("Then");await offers(page).first().click();await expect(input).toHaveValue("Then\n\nRun all tests and fix what fails.");await expect(input).toBeFocused();
    await input.fill("");await offers(page).last().click();await expect(input).toHaveValue("Steps, then what I expected:");expect((await w.requests("turn/start")).length).toBe(asked);
  }finally{for(const close of cleanups.reverse())await close()}
});

test("CONV-FILE-01, CONV-MARK-01 b: in a Claude Code reply a link to a file opens it too, and two colons and a brace are the words they were written as",async({page})=>{
  const read=[];
  await onHarness(page,"claude",{route:at=>at.route(/\/api\/workspace\/file\?/,found=>{
    const asked=new URL(found.request().url()).searchParams;read.push([asked.get("root"),asked.get("path")]);return found.fulfill({status:200,contentType:"application/json",body:JSON.stringify({path:asked.get("path"),name:"parser.js",content:"// The parser.\nexport const offset=1;\n"})});
  }),turn:async({message,emit})=>{const text="See [the parser](parser.js:2). ::next-step{title=\"Run the tests\"}";emit({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-1",content:[{type:"text",text}]}});emit(claudeResult(message,{result:text}))}},async({thread,open,say,ended,rows})=>{
    await open(thread());await say("Where?");await ended("finished");await expect(rows.answer).toContainText('::next-step{title="Run the tests"}');await expect(offers(page)).toHaveCount(0);
    await links(page).click();await expect(hook(page,"reply.file.text")).toContainText("export const offset=1;");expect(read[0][1]).toBe(`${read[0][0]}/parser.js`);
  });
});
