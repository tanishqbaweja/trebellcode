import { test, expect } from "@playwright/test";
import { AGY_PROGRAM } from "../../tests/fixtures/harness-world.mjs";
import { onHarness, say } from "./harness-page.js";
import { hook } from "./helpers.js";

// What a harness has a way of its own for: a message into the turn that runs.
for(const [kind,name,acp] of [["grok","Grok Build",{}],["antigravity","Antigravity",{initialize:AGY_PROGRAM}]])test(`COMPOSER-FOLLOW-01 e, CONV-MSG-01: a message goes into a running ${name} turn from the button that says so, and stands in that turn, live and after a reload`,async({page})=>{
  await onHarness(page,kind,{settings:{followUpMode:"steer"},acp,prompts:[{steps:[say("Checking."),{waitForRelease:true},say(" Done.")]},{}]},async({rows,thread,open,say:type,ended,reload,release,sent})=>{
    await open(thread());await type("Check the parser");await expect(rows.text).toContainText("Checking.");await rows.input.fill("And the docs");await expect(rows.send).toHaveText("Steer");await rows.input.press("Enter");
    const more=rows.messages.filter({hasText:"And the docs"});await expect(more).toHaveCount(1);await expect(rows.input).toHaveValue("");await expect(hook(page,"queue.item")).toHaveCount(0);
    await release();await ended("finished");expect((await sent()).filter(text=>text.includes("And the docs"))).toHaveLength(1);await reload();await expect(more).toHaveCount(1);await expect(rows.line).toHaveCount(1);
  });
});
