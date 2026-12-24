import { test, expect } from "@playwright/test";
import { codexWorld } from "../../tests/fixtures/codex-world.mjs";
import { desktopApp } from "./desktop-bridge.js";
import { hook } from "./helpers.js";

// The version and its updates (SETTINGS-ABOUT-01), with a stand-in for the desktop app's side and for what the releases say. What the desktop app
// does is in tests/updater.test.mjs and tests/desktop-settings.test.mjs, what the server finds in tests/release-notes.test.mjs.
const row=(page,id)=>page.locator(`[data-tb="settings.row"][data-tb-setting="${id}"]`),notice=page=>page.locator('[data-tb="notice"][data-tb-kind="update"]');
const stands=page=>hook(page,"about.update"),calls=(page,name)=>page.evaluate(name=>window.calls.filter(call=>call[0]===name).map(call=>call[1]),name);
const FOUND={current:"2.1.6",latest:"v2.2.0",url:"https://example.com/v2.2.0",name:"Trebell Code 2.2.0",checkedAtMs:Date.now(),yours:["Speed, Standard or Fast."],newer:[{version:"2.2.0",url:"https://example.com/v2.2.0",items:["Settings in the new UI.","Usage of every account in one place."]}]};
const openAbout=async page=>{await page.keyboard.press("Control+,");await page.locator('[data-tb="settings.section"][data-tb-section="about"]').click();await expect(row(page,"about.update")).toBeVisible()};

async function app(page,run,{desktop={},found=FOUND,settings={}}={}){
  const closes=[];
  try{
    const w=await codexWorld(close=>closes.push(close),{},{settings}),asked=[],releases={found};if(desktop)await desktopApp(page,desktop);
    await page.route(/\/api\/update\/check/,route=>{asked.push(new URL(route.request().url()).search);return releases.found.error?route.fulfill({status:502,json:releases.found}):route.fulfill({json:releases.found})});
    const start=async()=>{await page.goto(w.url()+"/next/");await expect(hook(page,"composer.input")).toBeVisible()};await start();await run({...w,asked,releases,start});
  }finally{for(const close of closes.reverse())await close()}
}

test("SETTINGS-ABOUT-01 a and b, LAYOUT-NOTICES-01: a version that comes out is told of as the person works, leads to what is new in it, and once put away stays so for that version, after a reload too",async({page})=>{
  await app(page,async({releases,start})=>{
    await expect(notice(page)).toHaveCount(0);await page.evaluate(()=>window.update({status:"available",availableVersion:"2.2.0",checkedAtMs:Date.now()}));await expect(notice(page)).toContainText("Trebell Code 2.2.0 is out.");
    await page.evaluate(()=>window.update({status:"checking"}));await expect(notice(page)).toBeVisible();await page.evaluate(()=>window.update({status:"available"}));
    await notice(page).getByRole("button",{name:"What is new"}).click();await expect(row(page,"about.update")).toHaveAttribute("data-tb-marked","true");await expect(stands(page)).toContainText("Version 2.2.0 is out.");await expect(hook(page,"about.newVersion")).toContainText("Usage of every account in one place.");
    await page.keyboard.press("Escape");await notice(page).getByRole("button",{name:"Dismiss"}).click();await expect(notice(page)).toHaveCount(0);await start();await page.evaluate(()=>window.update({status:"available",availableVersion:"2.2.0"}));await openAbout(page);await expect(stands(page)).toContainText("Version 2.2.0 is out.");await expect(notice(page)).toHaveCount(0);
    releases.found={...FOUND,newer:[{version:"2.3.0",url:"https://example.com/v2.3.0",items:["Automations."]},...FOUND.newer]};await page.evaluate(()=>window.update({availableVersion:"2.3.0"}));await expect(notice(page)).toContainText("Trebell Code 2.3.0 is out.");
    await start();await page.evaluate(()=>window.update({status:"available",availableVersion:"2.3.0"}));await openAbout(page);await expect(hook(page,"about.newVersion")).toHaveCount(2);expect(await hook(page,"about.newVersion").evaluateAll(all=>all.map(each=>[each.dataset.tbVersion,each.querySelector("a").getAttribute("href")]))).toEqual([["2.3.0","https://example.com/v2.3.0"],["2.2.0","https://example.com/v2.2.0"]]);
  });
});

test("SETTINGS-ABOUT-01 c and g, LEDGER-SET-23: Check now keeps the keyboard and looks once, a loading that broke off says why and starts again, and Download becomes Restart to update under the keyboard",async({page})=>{
  await app(page,async()=>{
    await openAbout(page);await expect(stands(page)).toHaveText("Not looked for a new version yet.");const check=hook(page,"about.checkNow");await check.focus();await page.keyboard.press("Enter");await expect(stands(page)).toHaveText("Looking for a new version");await expect(check).toBeFocused();await page.keyboard.press("Enter");
    await page.evaluate(()=>window.endStep({status:"current",checkedAtMs:Date.now()}));await expect(stands(page)).toHaveText(/^This is the newest version\. Looked at \d\d:\d\d\.$/);await expect(check).toBeFocused();expect(await calls(page,"update")).toEqual(["check"]);
    await page.evaluate(()=>window.update({status:"available",availableVersion:"2.2.0"}));await hook(page,"about.download").click();await expect(stands(page)).toHaveAttribute("data-tb-state","downloading");await page.evaluate(()=>window.update({percent:41.6}));await expect(stands(page)).toHaveText("Loading version 2.2.042%");await expect(check).toHaveCount(0);
    await hook(page,"about.download").press("Enter");expect(await calls(page,"update")).toEqual(["check","download"]);await page.evaluate(()=>window.endStep({status:"error",failed:"download",error:"Could not download the update: there is no connection to the release server."}));
    await expect(hook(stands(page),"settings.error")).toHaveText("Could not download the update: there is no connection to the release server.");const load=hook(page,"about.download");await expect(load).toHaveText("Download again");await expect(load).toBeFocused();await page.keyboard.press("Enter");
    await page.evaluate(()=>window.endStep({status:"downloaded",percent:100}));const install=hook(page,"about.install");await expect(install).toHaveText("Restart to update");await expect(install).toBeFocused();await expect(stands(page)).toContainText("Version 2.2.0 is ready.");await expect(check).toHaveCount(0);
  });
});

test("SETTINGS-ABOUT-01 d: a version that is ready goes in once the person said so, who is told what a restart cuts off and whether threads go on",async({page})=>{
  const ready={status:"downloaded",availableVersion:"2.2.0"};
  await app(page,async({api})=>{
    await expect(notice(page)).toContainText("An update of Trebell Code is ready.");await notice(page).getByRole("button",{name:"Restart to update"}).click();const ask=hook(page,"dialog.update");await expect(ask).toContainText("Restart Trebell Code to update to 2.2.0?");await expect(ask).toContainText("Turns and commands that run may be cut off.");
    await expect(ask).toContainText("Threads that were cut off stay stopped. “Continue threads after a restart” in General changes that.");await hook(ask,"dialog.cancel").click();await expect(ask).toHaveCount(0);expect(await calls(page,"update")).toEqual([]);
    await notice(page).getByRole("button",{name:"Restart to update"}).click();await hook(ask,"dialog.way").click();await expect(row(page,"general.continue").locator('[data-tb="settings.control"]')).toBeFocused();await page.keyboard.press("Enter");await expect.poll(async()=>(await api("/api/settings")).continueThreadsAfterRestart).toBe(true);
    await page.locator('[data-tb="settings.section"][data-tb-section="about"]').click();await hook(page,"about.install").click();await expect(ask).toContainText("Threads that were cut off go on afterwards.");await hook(ask,"dialog.confirm").click();await expect.poll(()=>calls(page,"update")).toEqual(["install"]);await expect(stands(page)).toHaveText("Restarting");
    await page.evaluate(()=>window.endStep({status:"downloaded",failed:"install",error:"Could not install the update: the installer did not start."}));await expect(stands(page)).toContainText("Version 2.2.0 is ready.");await expect(hook(stands(page),"settings.error")).toContainText("the installer did not start.");
  },{desktop:{update:ready}});
});

test("SETTINGS-ABOUT-01 f, LEDGER-SET-22: a browser tab says that the computer Trebell runs on installs the version, looks again on a press, and keeps a failed look in its row",async({page})=>{
  await app(page,async({asked,releases})=>{
    await openAbout(page);await expect(stands(page)).toHaveText("Version 2.2.0 is out.The computer that Trebell Code runs on installs it.");await expect(hook(page,"about.open")).toHaveAttribute("href","https://example.com/v2.2.0");await expect(notice(page)).toHaveCount(0);expect(asked).toEqual([""]);
    releases.found={current:"2.1.6",error:"GitHub release check failed (403): API rate limit exceeded"};const check=hook(page,"about.checkNow");await check.focus();await page.keyboard.press("Enter");await expect(hook(stands(page),"settings.error")).toHaveText("GitHub release check failed (403): API rate limit exceeded");await expect(check).toBeFocused();expect(asked).toEqual(["","?fresh=1"]);
    releases.found={...FOUND,newer:[]};await page.keyboard.press("Enter");await expect(stands(page)).toHaveText(/^This is the newest version\./);await expect(hook(page,"about.open")).toHaveCount(0);
  },{desktop:null});
});

test("SETTINGS-ABOUT-01: the version is copied alone, and what was new in it is asked for as its list opens",async({page,context})=>{
  await context.grantPermissions(["clipboard-read","clipboard-write"]);
  await app(page,async({asked})=>{
    await openAbout(page);const version=await hook(page,"about.version").innerText();expect(version).toMatch(/^\d+\.\d+\.\d+$/);const copy=hook(page,"about.copyVersion");await copy.click();await expect(copy).toHaveText("Copied");expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe(version);await expect(copy).toHaveText("Copy");
    expect(asked).toEqual([]);const fold=page.getByRole("button",{name:`What is new in ${version}`});await fold.click();await expect(row(page,"about.version")).toContainText("Speed, Standard or Fast.");expect(asked).toEqual([""]);await fold.press("Enter");await expect(row(page,"about.version")).not.toContainText("Speed, Standard or Fast.");
  });
});
