import { test, expect } from "@playwright/test";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { onHarness, say } from "./harness-page.js";
import { hook } from "./helpers.js";

// The charts a reply names (CONV-TEXT-03), which the app's own server reads from the thread's folder.
const CHART='<!doctype html><meta charset=utf-8><h1>Latency chart</h1><button onclick="this.textContent=\'Last week\'">This week</button><p></p><script>try{parent.document.title;document.querySelector("p").textContent="Reached the app"}catch{document.querySelector("p").textContent="Kept apart"}</script>';
const named=path=>`::codex-inline-vis{path="${path}"}`;
/** Opens a stored thread whose reply is text, with these charts in its folder. */
async function onReply(page,text,{files=[],route=null},run){
  await onHarness(page,"claude",{route},async({thread,store,open,cwd,rows,reload})=>{
    await mkdir(join(cwd,"charts"));for(const name of files)await writeFile(join(cwd,"charts",name),CHART);
    const id=thread(),turn=store.addTurn(id,{inputText:"Draw the charts.",items:[{type:"agentMessage",id:"a",text}]});store.finishTurn(id,turn.id);
    await open(id);await run({cards:hook(page,"reply.chart"),rows,cwd,reload});
  });
}

test("CONV-TEXT-03, LEDGER-CONV-53: a reply's charts show under its words, used like a page and kept apart from the app, and one that is missing, goes before its frame opens or cannot be read says so by its file name, never a path",async({page})=>{
  const text=["Here are the charts.",named("charts/latency.html"),named("charts/missing.html"),named("charts/going.html"),named("charts/folder.html"),"They cover last week."].join("\n\n");
  const route=(page,{cwd})=>page.route(/\/api\/visualization\?.*going/,async route=>{if(route.request().method()==="GET")await rm(join(cwd,"charts","going.html"),{force:true});return route.continue()});
  await onReply(page,text,{files:["latency.html","going.html"],route},async({cards,rows,cwd,reload})=>{
    for(const again of [false,true]){
      if(again){await mkdir(join(cwd,"charts","folder.html"));await writeFile(join(cwd,"charts","going.html"),CHART);await reload()}
      const chart=cards.first().frameLocator("iframe");await expect(cards.first()).toHaveAttribute("data-tb-state","shown");await expect(chart.getByRole("heading")).toHaveText("Latency chart");await expect(chart.getByText("Kept apart")).toBeVisible();
      await chart.getByRole("button").click();await expect(chart.getByRole("button")).toHaveText("Last week");
      await expect(cards).toHaveText([/^latency\.html/,"missing.htmlChart not found: missing.html","going.htmlChart not found: going.html",again?"folder.htmlCould not show the chart folder.html":"folder.htmlChart not found: folder.html"]);
      await expect(rows.answer).toContainText("Here are the charts.");await expect(rows.answer).toContainText("They cover last week.");await expect(rows.answer).not.toContainText("codex-inline-vis");await expect(rows.answer).not.toContainText(cwd);
    }
  });
});

test("CONV-TEXT-03, LEDGER-CONV-53: a chart the server is slow to send says that it is loading until it shows, and the rows below keep their place",async({page})=>{
  const sent=Promise.withResolvers(),route=page=>page.route(/\/api\/visualization\?/,async route=>{if(route.request().method()==="GET")await sent.promise;return route.continue()});
  await onReply(page,"Here is the chart.\n\n"+named("charts/latency.html"),{files:["latency.html"],route},async({cards})=>{
    const place=async()=>(await hook(page,"reply.actions").boundingBox()).y;
    await expect(cards.getByRole("status")).toHaveText("Loading the chart latency.html");await expect(cards).toHaveAttribute("data-tb-state","loading");await expect(cards.locator("iframe")).not.toBeVisible();
    const before=await place();sent.resolve();await expect(cards).toHaveAttribute("data-tb-state","shown");await expect(cards.getByRole("status")).toHaveCount(0);await expect(cards.frameLocator("iframe").getByRole("heading")).toHaveText("Latency chart");expect(await place()).toBe(before);
  });
});

test("CONV-TEXT-03, CONV-STREAM-01: the directive that names a chart never shows while the reply streams, and the chart comes once it is whole",async({page})=>{
  const steps=[say("Here is the chart.\n\n::codex-in"),{waitForRelease:"more"},say('line-vis{path="charts/lat'),{waitForRelease:"rest"},say('ency.html"}\n\nIt covers last week.')];
  await onHarness(page,"cursor",{prompts:[{steps}]},async({thread,open,say:type,cwd,rows,ended,stand})=>{
    await mkdir(join(cwd,"charts"));await writeFile(join(cwd,"charts","latency.html"),CHART);await open(thread());
    const seen=await page.evaluateHandle(()=>{const shown=[];new MutationObserver(()=>{for(const text of document.querySelectorAll('[data-tb="turn.item"][data-tb-phase]'))if(text.textContent.includes("::"))shown.push(text.textContent)}).observe(document.body,{subtree:true,childList:true,characterData:true});return shown});
    await type("Draw the chart.");await expect(rows.text).toHaveText("Here is the chart.");await stand.release("more");await page.waitForTimeout(300);await expect(rows.text).toHaveText("Here is the chart.");await expect(hook(page,"reply.chart")).toHaveCount(0);
    await stand.release("rest");await ended("finished");await expect(hook(page,"reply.chart")).toHaveAttribute("data-tb-state","shown");await expect(rows.answer).toContainText("It covers last week.");expect(await seen.jsonValue()).toEqual([]);
  });
});
