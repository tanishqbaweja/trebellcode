import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { codexWorld } from "../../tests/fixtures/codex-world.mjs";
import { claudeResult } from "../../tests/fixtures/scripted-claude-sdk.mjs";
import { HARNESS_NAMES, onHarness, say } from "./harness-page.js";
import { hook } from "./helpers.js";

// A plan a harness proposes (CONV-PROPOSAL-01), as a person reads it and works with it: Codex in the page the GUI server gives, whose
// files are real, and the harnesses that propose one in their reply on the real relay.
const PLAN="# Count offsets from zero\n\nThe parser counts from one today.\n\n## Steps\n\n1. Change `parser.js`\n2. Add a test\n\n## Open points\n\n- Keep the old export";
const LONG=`# Split the parser\n\n${Array.from({length:40},(_,at)=>`${at+1}. Step ${at+1} of the split`).join("\n")}`;
const FILE="plan-count-offsets-from-zero.md";
const input=page=>hook(page,"composer.input"),card=page=>hook(page,"plan.proposal"),carryOut=page=>hook(page,"turn.carryOut");
const answer=page=>page.locator('[data-tb="turn.item"][data-tb-phase="final"]');

async function onCodex(page,scenario,run){
  const closes=[];
  try{
    const w=await codexWorld(close=>closes.push(close),scenario);
    await page.goto(w.url()+"/next/");await hook(page,"start.harnessPicker").click();await page.locator('[data-tb="start.harness"][data-tb-harness="codex"]').click();
    await expect(hook(page,"composer.model")).toHaveText("Codex, GPT-6-ASTRA");await hook(page,"composer.mode").click();await page.getByRole("menuitemradio",{name:"Plan",exact:true}).click();
    await input(page).fill("Plan the fix");await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-state","ready");await input(page).press("Enter");
    await run(w);
  }finally{for(const close of closes.reverse())await close()}
}

test("CONV-PROPOSAL-01 a, b: a plan Codex proposes stands in a card of its own, which is copied, saved as a file and added to the project, where no file is ever written over",async({page,context})=>{
  await context.grantPermissions(["clipboard-read","clipboard-write"]);
  await onCodex(page,{steps:[{propose:PLAN}]},async w=>{
    const shown=async()=>{await expect(card(page)).toContainText("Proposed plan");await expect(card(page).locator("h1")).toHaveText("Count offsets from zero");await expect(card(page).locator("li")).toHaveCount(3);await expect(hook(card(page),"reply.actions")).toHaveCount(1);await expect(hook(page,"turn.end")).toHaveCount(0)};
    await shown();await page.reload();await shown();
    await hook(card(page),"reply.copy").click();await expect(hook(card(page),"reply.copy")).toHaveAttribute("data-tb-state","copied");
    expect((await page.evaluate(()=>navigator.clipboard.readText())).replaceAll("\r\n","\n")).toBe(PLAN);
    const [download]=await Promise.all([page.waitForEvent("download"),hook(card(page),"plan.save").click()]);
    expect(download.suggestedFilename()).toBe(FILE);expect(await readFile(await download.path(),"utf8")).toBe(PLAN+"\n");
    const add=hook(card(page),"plan.add"),note=hook(card(page),"plan.note"),folder=join(w.cwd,"plans"),at=join(folder,FILE);
    await add.click();await expect(note).toHaveText("In the project as plans/"+FILE);expect(await readFile(at,"utf8")).toBe(PLAN+"\n");
    // The plan that is there already is the same file. One the person has written in since stays theirs.
    await add.click();await expect(add).toHaveAttribute("data-tb-state","added");expect(await readdir(folder)).toEqual([FILE]);
    await writeFile(at,"My own notes\n");await add.click();await expect(note).toHaveText("In the project as plans/"+FILE.replace(".md","-2.md"));
    expect(await readFile(at,"utf8")).toBe("My own notes\n");expect(await readFile(join(folder,FILE.replace(".md","-2.md")),"utf8")).toBe(PLAN+"\n");
  });
});

test("CONV-PROPOSAL-01 c: a point of the plan is answered by name, after what the message box holds",async({page})=>{
  await onCodex(page,{steps:[{propose:PLAN}]},async()=>{
    const choose=async name=>{await hook(card(page),"plan.answer").click();const points=page.locator('[data-tb="plan.point"]');await expect(points).toHaveText(["Steps","Change parser.js","Add a test","Open points","Keep the old export"]);await expect(page.getByRole("menuitem",{name:"Steps",exact:true})).toBeFocused();await points.getByText(name).click()};
    await expect(hook(card(page),"plan.answer")).toBeVisible();await input(page).fill("Two things.");
    await choose("Keep the old export");await expect(input(page)).toHaveValue("Two things.\n\n> Keep the old export\n\n");await expect(input(page)).toBeFocused();
    await page.keyboard.type("Yes, for one release.");await choose("Add a test");
    await expect(input(page)).toHaveValue("Two things.\n\n> Keep the old export\n\nYes, for one release.\n\n> Add a test\n\n");
  });
});

test("CONV-PROPOSAL-01 d: behind a plan the empty message box offers to carry it out, which goes to Codex as the person's message and out of Plan mode",async({page})=>{
  await onCodex(page,{scripts:{"Carry out":[{edit:"parser.js",ask:false},{say:"The offsets count from zero."}]},steps:[{propose:PLAN}]},async w=>{
    await expect(carryOut(page)).toHaveText("Carry it out");await expect(hook(page,"composer.mode")).toContainText("Plan");
    await input(page).fill("Wait");await expect(carryOut(page)).toHaveCount(0);await input(page).fill("");await carryOut(page).click();
    await expect(answer(page).last()).toHaveText("The offsets count from zero.");await expect(page.locator('[data-tb="turn.item"][data-tb-kind="userMessage"]')).toHaveText(["Plan the fix","Carry out the plan."]);
    const sent=(await w.requests("turn/start")).map(({params})=>[params.collaborationMode.mode,params.input.map(part=>part.text).join("")]);
    expect(sent).toEqual([["plan","Plan the fix"],["default","Carry out the plan."]]);await expect(hook(page,"composer.mode")).toContainText("Default");
    // Once it is carried out there is nothing left to offer, and the plan stays in view over the work it led to.
    for(const again of [false,true]){if(again)await page.reload();await expect(card(page)).toBeVisible();await expect(hook(page,"composer.send")).toBeVisible();await expect(carryOut(page)).toHaveCount(0)}
  });
});

test("CONV-PROPOSAL-01 e: a long plan is whole while it is the newest, folds to its beginning behind a later turn, and opens on a press",async({page})=>{
  await onCodex(page,{scripts:{Thanks:[{say:"Any time."}]},steps:[{propose:LONG}]},async()=>{
    const more=hook(card(page),"plan.more"),tall=async()=>(await card(page).boundingBox()).height;
    await expect(card(page)).toHaveAttribute("data-tb-state","whole");await expect(more).toHaveText("Show less");expect(await tall()).toBeGreaterThan(900);
    await input(page).fill("Thanks");await input(page).press("Enter");await expect(answer(page).last()).toHaveText("Any time.");
    await expect(card(page)).toHaveAttribute("data-tb-state","folded");expect(await tall()).toBeLessThan(460);
    await more.click();await expect(card(page)).toHaveAttribute("data-tb-state","whole");await expect(more).toHaveAttribute("aria-expanded","true");expect(await tall()).toBeGreaterThan(900);
    await page.reload();await expect(card(page)).toHaveAttribute("data-tb-state","folded");await expect(more).toHaveText("Show all of it");
  });
});

const asks=(method,params)=>({request:{method,params}}),done=[{steps:[say("The offsets count from zero.")]}];
const PROPOSES={
  claude:{turn:async({message,index,emit,options})=>{
    const words=text=>emit({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-"+randomUUID(),content:[{type:"text",text}]}});
    if(index>0){words("The offsets count from zero.");return emit(claudeResult(message,{result:"The offsets count from zero."}))}
    words("I read the parser first.");await new Promise(resolve=>setTimeout(resolve,20));await options.canUseTool("ExitPlanMode",{plan:PLAN},{toolUseID:"plan-1"});
    emit({...claudeResult(message),subtype:"error_during_execution",is_error:true,terminal_reason:"aborted_tools",result:undefined,errors:["[Request interrupted by user for tool use]"]});
  }},
  cursor:{prompts:[{steps:[say("I read the parser first."),asks("cursor/create_plan",{toolCallId:"plan-1",name:"Offsets",plan:PLAN}),say("Say what to change.")]},...done]},
  grok:{prompts:[{steps:[say("I read the parser first."),asks("_x.ai/exit_plan_mode",{planContent:PLAN}),say("Say what to change.")]},...done]},
};
for(const kind of Object.keys(PROPOSES))test(`CONV-PROPOSAL-01 a, d: a plan ${HARNESS_NAMES[kind]} proposes in its reply is the same card, apart from the words around it, and is carried out the same way`,async({page})=>{
  await onHarness(page,kind,PROPOSES[kind],async({thread,open,say:tell,rows,ended,unfold,reload})=>{
    await open(thread());await tell("Plan the fix");await ended("finished");
    for(const again of [false,true]){
      if(again)await reload();
      await expect(card(page)).toHaveCount(1);await expect(card(page).locator("h1")).toHaveText("Count offsets from zero");await expect(card(page)).not.toContainText("I read the parser first.");await expect(card(page)).not.toContainText("Say what to change.");
      // The words on the way to the plan fold with the turn's work, and the plan stays.
      await expect(page.getByText("I read the parser first.")).toHaveCount(0);await expect(hook(page,"turn.end")).toHaveCount(0);
    }
    await unfold();await expect(page.getByText("I read the parser first.")).toBeVisible();await expect(card(page)).toHaveCount(1);
    await carryOut(page).click();await ended("finished");await expect(rows.answer.last()).toHaveText("The offsets count from zero.");await expect(rows.messages.last()).toHaveText("Carry out the plan.");await expect(carryOut(page)).toHaveCount(0);await expect(card(page)).toBeVisible();
  });
});
