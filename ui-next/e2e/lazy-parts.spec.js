import { test, expect } from "@playwright/test";
import { agentStandIn, feedRecord, standInFeed, storedThread, WITH_FEED } from "./agent-stand-in.js";
import { hook } from "./helpers.js";
import { routeNativeModels } from "./relay-bridge.js";

// Some of the window's code comes only when it is needed (PERF-BUDGET-02). A script that cannot be had, as after Trebell was updated under
// an open window, is said in the place of the part it holds, and the rest of the window goes on (LAYOUT-ERROR-03). The scripts are asked
// for by their built names, and refused until a test lets them through.

const WORDS="This part of Trebell could not load. Reload Trebell to get it back.";
const REPLY="## The offsets\n\nThey count **characters**, not bytes.";
const row=(page,id)=>page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${id}"]`);
const failed=page=>hook(page,"part.failed");

async function refuse(page,script){
  let refusing=true;
  await page.route(new RegExp(`/assets/${script}-[^/]*\\.js$`),route=>refusing?route.abort("failed"):route.continue());
  return ()=>{refusing=false};
}

async function open(page,path){
  const feed=standInFeed([feedRecord("a",{title:"Fix the parser"}),feedRecord("b",{title:"Tidy the changelog",activityAtMs:Date.now()-120_000})]);
  await agentStandIn(page,{features:[...WITH_FEED,"submit"],answer:(method,params)=>{
    if(method==="trebell/threads/list")return feed.list(params);
    if(method==="thread/resume"||method==="thread/read")return {thread:storedThread(params.threadId)};
    if(method==="thread/turns/list")return {data:[{id:"turn-1",status:"completed",durationMs:2_000,itemsView:"full",items:[
      {type:"userMessage",id:"ask",content:[{type:"text",text:"What do the offsets count?"}]},{type:"agentMessage",id:"reply",text:REPLY}]}],nextCursor:null};
    return {};
  }});
  await routeNativeModels(page);
  await page.goto(path);
  await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
  await expect(row(page,"a")).toBeVisible();
}

test("LAYOUT-ERROR-03 a: a thread whose screen cannot load says so in the main column with Reload, wide and narrow, while the header, the sidebar and a new thread go on, and Reload from the keyboard brings the thread back once its code can load",async({page})=>{
  const allow=await refuse(page,"ThreadScreen");
  await open(page,"/next/");
  await row(page,"a").click();
  await expect(failed(page)).toContainText(WORDS);
  await expect(failed(page)).toHaveAttribute("role","alert");
  await expect(hook(page,"error.screen")).toHaveCount(0);
  await expect(hook(page,"header.title")).toHaveText("Fix the parser");
  await expect(row(page,"a")).toHaveAttribute("aria-current","page");
  await page.setViewportSize({width:420,height:680});
  await expect(hook(page,"part.reload")).toBeInViewport({ratio:1});
  await page.setViewportSize({width:1280,height:800});
  await hook(page,"sidebar.search").fill("changelog");
  await expect(hook(page,"sidebar.row")).toHaveAttribute("data-tb-thread-id","b");
  await page.keyboard.press("Escape");
  await hook(page,"sidebar.newThread").click();
  await expect(failed(page)).toHaveCount(0);
  await expect(hook(page,"composer.input")).toBeFocused();
  await row(page,"b").click();
  await expect(failed(page)).toContainText(WORDS);
  allow();
  await hook(page,"part.reload").focus();
  await Promise.all([page.waitForEvent("load"),page.keyboard.press("Enter")]);
  await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id","b");
  await expect(hook(page,"turn.item").first()).toContainText("What do the offsets count?");
  await expect(failed(page)).toHaveCount(0);
});

test("LAYOUT-ERROR-03 b: a start screen that cannot load says so on Home, and a thread still opens",async({page})=>{
  await refuse(page,"StartScreen");
  await open(page,"/next/");
  await expect(failed(page)).toContainText(WORDS);
  await expect(hook(page,"part.reload")).toBeVisible();
  await row(page,"a").click();
  await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id","a");
  await expect(hook(page,"composer.input")).toBeFocused();
  await expect(failed(page)).toHaveCount(0);
});

test("LAYOUT-ERROR-03 c: a palette whose lists cannot load says so under its field, with Reload a Tab away, and Escape gives the keyboard back to a window that is as it was",async({page})=>{
  await refuse(page,"PaletteList");
  await open(page,"/next/thread/a");
  await hook(page,"composer.input").fill("Keep this");
  for(const again of [false,true]){
    await page.keyboard.press("Control+k");
    await expect(hook(page,"palette").locator('[data-tb="part.failed"]')).toContainText(WORDS);
    await expect(hook(page,"palette.field")).toBeFocused();
    await page.keyboard.type("new");await page.keyboard.press("Enter");
    await expect(hook(page,"palette.field")).toHaveValue("new");
    await page.keyboard.press("Tab");
    await expect(hook(page,"part.reload")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(hook(page,"palette.field")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(hook(page,"palette"),again?"opened again":"the first time").toHaveCount(0);
    await expect(hook(page,"composer.input")).toBeFocused();
  }
  await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id","a");
  await expect(hook(page,"composer.input")).toHaveValue("Keep this");
  await expect(hook(page,"error.screen")).toHaveCount(0);
});

test("LAYOUT-ERROR-03 d: when the Markdown renderer cannot be had, a reply shows as it was written rather than not at all",async({page})=>{
  await refuse(page,"Markdown");
  await open(page,"/next/thread/a");
  const reply=page.locator('[data-tb="turn.item"][data-tb-item-id="reply"] [data-tb-data]').first();
  await expect(reply).toHaveText(REPLY,{useInnerText:true});
  await expect(reply.locator("h1,h2,h3,h4,strong")).toHaveCount(0);
});
