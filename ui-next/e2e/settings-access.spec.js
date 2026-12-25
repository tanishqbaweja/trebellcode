import { test, expect } from "@playwright/test";
import { codexWorld } from "../../tests/fixtures/codex-world.mjs";
import { hook } from "./helpers.js";

// What agents may use (SETTINGS-ACCESS-01), as the desktop app's window shows it, on the GUI server's own settings. What the switches do to a
// turn is in tests/tool-switches.test.mjs and tests/relay-thread-tools.test.mjs.
const row=(page,id)=>page.locator(`[data-tb="settings.row"][data-tb-setting="${id}"]`),control=(page,id)=>row(page,id).locator('[data-tb="settings.control"]');
const section=(page,id)=>page.locator(`[data-tb="settings.section"][data-tb-section="${id}"]`),rows=page=>hook(page,"settings.row").evaluateAll(all=>all.map(each=>each.dataset.tbSetting));

async function app(page,run,platform){
  const closes=[];
  try{
    const w=await codexWorld(close=>closes.push(close)),posts=[];
    if(platform)await page.addInitScript(platform=>{window.trebellDesktop={platform,browser:{},computer:{}}},platform);
    page.on("request",request=>{if(request.method()==="POST"&&/\/api\/(scoped-)?settings$/.test(request.url()))posts.push(request.postDataJSON())});
    await page.goto(w.url()+"/next/");await expect(hook(page,"composer.input")).toBeVisible();await page.keyboard.press("Control+,");await section(page,"access").click();await expect(row(page,"access.level")).toBeVisible();
    await run({...w,posts,saved:()=>w.api("/api/settings"),sources:()=>w.api("/api/settings/sources")});
  }finally{for(const close of closes.reverse())await close()}
}

test("SETTINGS-ACCESS-01, SETTINGS-PROJECTS-01: agents are kept from Trebell's browser or this computer by a switch each, which names whose agents it is for, and a project says otherwise for itself",async({page})=>{
  await app(page,async({posts,saved,sources})=>{
    expect(await rows(page)).toEqual(["access.level","access.browser","access.computer"]);const browser=control(page,"access.browser"),computer=control(page,"access.computer");
    for(const each of [browser,computer]){await expect(each).toHaveAttribute("aria-checked","true");await expect(each).toBeEnabled()}
    await expect(row(page,"access.browser")).toContainText("For Trebell Native and Codex.");await expect(row(page,"access.browser")).toContainText("A browser that a harness or an MCP server brings along has its own switch, in Harnesses or Connections.");
    await expect(row(page,"access.computer")).toContainText("use the mouse and keyboard only at Full access. For Trebell Native and Codex.");await expect(hook(row(page,"access.computer"),"settings.takesEffect")).toHaveText("From the next message");
    await browser.click();await expect(browser).toHaveAttribute("aria-checked","false");await expect.poll(()=>posts).toEqual([{agentBrowser:false}]);expect((await saved()).agentBrowser).toBe(false);
    await section(page,"projects").click();await expect(control(page,"access.browser")).toHaveAttribute("aria-checked","false");await control(page,"access.browser").click();
    await expect.poll(async()=>(await sources()).projects.map(({name,overrides})=>[name,overrides])).toEqual([["parser",{agentBrowser:true}]]);expect((await saved()).agentBrowser).toBe(false);
    await section(page,"access").click();await expect(hook(row(page,"access.browser"),"settings.differ")).toHaveText("1 project has its own");await hook(row(page,"access.browser"),"settings.putBack").click();await expect.poll(async()=>(await saved()).agentBrowser).toBe(true);
    await page.keyboard.press("Control+f");await hook(page,"settings.search").fill("computer use");await expect(hook(page,"settings.result").first()).toHaveAttribute("data-tb-setting","access.computer");
  },"win32");
});

test("SETTINGS-ACCESS-01 e: a browser tab shows the access level alone, and the desktop app shows no switch for a computer it cannot drive",async({page,context})=>{
  await app(page,async()=>{expect(await rows(page)).toEqual(["access.level"])});
  const linux=await context.newPage();await app(linux,async()=>{expect(await rows(linux)).toEqual(["access.level","access.browser"])},"linux");
});

test("SETTINGS-ACCESS-01 f: a site whose pictures show by themselves is taken back alone, the keyboard goes on in the list, Undo puts it back in its place, and with none left the list says how one comes to it",async({page})=>{
  await page.addInitScript(()=>{if(!localStorage.getItem("trebell-next:pictures"))localStorage.setItem("trebell-next:pictures",JSON.stringify({sites:["https://one.example","https://two.example","http://three.example:8080"]}))});
  await app(page,async()=>{
    await hook(page,"settings.more").click();const entries=hook(row(page,"access.pictures"),"settings.entry"),names=()=>entries.evaluateAll(all=>all.map(each=>each.dataset.tbEntry)),remove=at=>hook(entries.nth(at),"settings.remove"),kept=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("trebell-next:pictures")).sites);
    await expect.poll(names).toEqual(["https://one.example","https://two.example","http://three.example:8080"]);await remove(1).focus();await page.keyboard.press("Enter");await expect.poll(names).toEqual(["https://one.example","http://three.example:8080"]);expect(await kept()).toEqual(["https://one.example","http://three.example:8080"]);await expect(remove(1)).toBeFocused();
    await expect(hook(page,"toast.undo")).toContainText("Pictures from https://two.example wait for you again");await hook(page,"toast.undoButton").click();await expect.poll(kept).toEqual(["https://one.example","https://two.example","http://three.example:8080"]);
    for(let left=2;left>=0;left--){await remove(left).focus();await page.keyboard.press("Enter");await expect(entries).toHaveCount(left)}
    await expect(hook(row(page,"access.pictures"),"settings.empty")).toContainText("No sites yet.");await expect(hook(row(page,"access.pictures"),"settings.list")).toBeFocused();expect(await kept()).toEqual([]);
  });
});
