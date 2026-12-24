import { test, expect } from "@playwright/test";
import { codexWorld } from "../../tests/fixtures/codex-world.mjs";
import { AGY_PROGRAM } from "../../tests/fixtures/harness-world.mjs";
import { onHarness, say } from "./harness-page.js";
import { hook } from "./helpers.js";

// What a harness has a way of its own for: skills by name, and a message into the turn that runs.
const input=page=>hook(page,"composer.input");

test("COMPOSER-SLASH-01 h: a Codex skill is in the menu by its name once a slash is typed, and a message that starts with it reaches Codex as that skill",async({page})=>{
  const cleanups=[],w=await codexWorld(step=>cleanups.push(step),{skills:[{name:"triage",description:"Sort the failures of a run",path:"/s/triage/SKILL.md",scope:"user",enabled:true}],steps:[{say:"Sorted."}]});
  try{
    await page.goto(w.url()+"/next/");await hook(page,"start.harnessPicker").click();await page.locator('[data-tb="start.harness"][data-tb-harness="codex"]').click();await expect(hook(page,"composer.model")).toHaveText("Codex, GPT-6-ASTRA");
    await input(page).click();await page.keyboard.type("/tri");const skill=page.locator('[data-tb="composer.menu.item"][data-tb-command="triage"]');await expect(skill).toContainText("Sort the failures of a run");
    await page.keyboard.press("Enter");await expect(input(page)).toHaveValue("/triage ");await page.keyboard.type("the last run");await page.keyboard.press("Enter");await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-outcome","finished",{timeout:15_000});
    expect((await w.requests("turn/start"))[0].params.input).toEqual([{type:"text",text:"$triage the last run",textElements:[]},{type:"skill",name:"triage",path:"/s/triage/SKILL.md"}]);
  }finally{for(const close of cleanups.reverse())await close()}
});

for(const [kind,name,acp] of [["grok","Grok Build",{}],["antigravity","Antigravity",{initialize:AGY_PROGRAM}]])test(`COMPOSER-FOLLOW-01 e, CONV-MSG-01: a message goes into a running ${name} turn from the button that says so, and stands in that turn, live and after a reload`,async({page})=>{
  await onHarness(page,kind,{settings:{followUpMode:"steer"},acp,prompts:[{steps:[say("Checking."),{waitForRelease:true},say(" Done.")]},{}]},async({rows,thread,open,say:type,ended,reload,release,sent})=>{
    await open(thread());await type("Check the parser");await expect(rows.text).toContainText("Checking.");await rows.input.fill("And the docs");await expect(rows.send).toHaveText("Steer");await rows.input.press("Enter");
    const more=rows.messages.filter({hasText:"And the docs"});await expect(more).toHaveCount(1);await expect(rows.input).toHaveValue("");await expect(hook(page,"queue.item")).toHaveCount(0);
    await release();await ended("finished");expect((await sent()).filter(text=>text.includes("And the docs"))).toHaveLength(1);await reload();await expect(more).toHaveCount(1);await expect(rows.line).toHaveCount(1);
  });
});
