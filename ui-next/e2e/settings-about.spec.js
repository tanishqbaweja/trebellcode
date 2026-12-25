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

const more=async page=>{await openAbout(page);await hook(page,"settings.more").click()};
const FACTS={version:"2.1.6",os:{name:"Windows 11 Home",version:"10.0.26300",arch:"x64"},harnesses:[{harness:"native",version:"2.1.6",state:"ready"},{harness:"claude",version:"2.1.330",state:"signed-out"},{harness:"cursor",version:null,state:"not-answering"}],provider:"openai",errors:[{atMs:Date.parse("2026-12-24T09:30:00Z"),from:"claude",text:"API Error: 529 Overloaded"}]};

test("SETTINGS-REPORT-01 b: the facts for a report are copied as one line each and can be read before they are pasted, and a clipboard that refuses leaves them there to select",async({page,context})=>{
  await context.grantPermissions(["clipboard-read","clipboard-write"]);
  await app(page,async()=>{
    await page.route(/\/api\/about\/facts$/,route=>route.fulfill({json:FACTS}));await openAbout(page);const copy=hook(page,"about.report"),text=hook(page,"about.reportText");await expect(text).toHaveCount(0);await copy.click();await expect(copy).toHaveText("Copied");
    const copied=await page.evaluate(()=>navigator.clipboard.readText());expect(copied.split(/\r?\n/),"Windows' clipboard ends a line its own way").toEqual([expect.stringMatching(/^Trebell Code 2\.1\.6, Desktop app, build \S+$/),"System: Windows 11 Home 10.0.26300, x64","Harness: Trebell Native 2.1.6, Ready","Harness: Claude Code 2.1.330, Signed out","Harness: Cursor, Not answering","Provider: OpenAI","Last errors:","Error at 2026-12-24 09:30 UTC from Claude Code: API Error: 529 Overloaded"]);
    await expect(copy).toHaveText("Copy");await expect(text).toBeHidden();await row(page,"about.report").getByText("What was copied").click();await expect(text).toHaveText(copied);
    await page.evaluate(()=>{navigator.clipboard.writeText=()=>Promise.reject(new Error("no"));document.execCommand=()=>false});await row(page,"about.report").getByText("What was copied").click();await copy.click();await expect(copy).toHaveText("Copy failed");await expect(text).toBeVisible();
  });
});

test("SETTINGS-REPORT-01 c, d and e, LEDGER-SET-11, LEDGER-SET-29: how each harness is reads as nothing until it was read, opens to its last lines with what the log holds, and Refresh asks each again and keeps those lines when it fails",async({page})=>{
  const first=Promise.withResolvers(),held=Promise.withResolvers(),asked=[],at=Date.parse("2026-12-24T09:30:00Z"),entry=(harness,name,state,more={})=>({harness,profile:harness+"-default",name,version:"1.0",state,why:null,note:null,detail:null,pid:null,checkedAtMs:at,lines:[],record:null,...more});
  const HEALTH={harnesses:[entry("native","Trebell Native","ready"),entry("codex","Codex","ready",{pid:4321,lines:[{atMs:at,from:"program",text:"listening"}]}),entry("claude","Claude Code","not-answering",{why:"ended",detail:"It stopped.",lines:[{atMs:at,from:"turn",text:"API Error: 529 Overloaded"}],record:"~/.claude/projects"})],provider:{id:"openai",key:"saved",state:"key-refused",detail:"invalid key",checkedAtMs:at},trebell:[{atMs:at,from:"auto-pull",text:"Skipped a project: fetch_failed"}]};
  await app(page,async()=>{
    await page.route(/\/api\/about\/health/,async route=>{asked.push(new URL(route.request().url()).search);await first.promise;if(broken)return route.fulfill({status:500,json:{error:broken}});await held.promise;return route.fulfill({json:HEALTH})});
    let broken="The server is starting.";await more(page);await expect(row(page,"about.health")).toContainText("Reading how your harnesses are");await expect(hook(page,"about.healthItem")).toHaveCount(0);first.resolve();
    const refused=hook(row(page,"about.health"),"settings.readFailed");await expect(refused).toContainText("Could not read how your harnesses are. The server is starting.");await expect(hook(page,"about.healthItem")).toHaveCount(0);broken=null;await hook(refused,"settings.retry").click();await expect(hook(page,"about.healthItem")).toHaveCount(0);held.resolve();
    const items=hook(page,"about.healthItem"),item=harness=>page.locator(`[data-tb="about.healthItem"][data-tb-harness="${harness}"]`);await expect(items).toHaveCount(5);await expect(item("codex")).toContainText("Process 4321");await expect(item("claude")).toHaveAttribute("data-tb-state","not-answering");
    await item("claude").getByRole("button").click();await expect(hook(item("claude"),"about.logLine")).toContainText("API Error: 529 Overloaded");await expect(item("claude")).toContainText("Claude Code keeps its own record in ~/.claude/projects.");await item("codex").getByRole("button").click();await expect(item("codex")).toContainText("What Codex printed goes when Trebell Code ends.");await item("native").getByRole("button").click();await expect(item("native")).toContainText("Nothing went wrong here.");
    await page.locator('[data-tb="about.healthItem"][data-tb-provider="openai"]').getByRole("button").click();await expect(page.locator('[data-tb="about.healthItem"][data-tb-provider="openai"]')).toContainText("invalid key");await item("trebell").getByRole("button").click();await expect(item("trebell")).toContainText("Skipped a project: fetch_failed");
    expect(asked).toEqual(["",""]);await hook(page,"about.healthRefresh").click();await expect.poll(()=>asked).toEqual(["","","?fresh=1"]);await expect(hook(item("claude"),"about.logLine")).toHaveCount(1);
    broken="The log could not be read.";await hook(page,"about.healthRefresh").click();const failed=hook(row(page,"about.health"),"settings.readFailed");await expect(failed).toContainText("Could not read how your harnesses are. The log could not be read.");await expect(hook(item("claude"),"about.logLine")).toContainText("API Error: 529 Overloaded");await expect(items).toHaveCount(5);
    broken=null;await hook(failed,"settings.retry").click();await expect(failed).toHaveCount(0);await expect(items).toHaveCount(5);
  });
});

test("SETTINGS-LICENCES-01, LEDGER-SET-1, LEDGER-SET-2, LEDGER-SET-3, LEDGER-SET-4: the licences are read once their list opens, are found by name, version, licence and use while they are read again, and the text of the package opened last is the one that shows",async({page})=>{
  const pack=(name,license="MIT",component="Runtime dependency")=>({id:`${name}@1.0.0`,name,version:"1.0.0",license,component,homepage:`https://example.com/${name}`}),items=[pack("@types/react","MIT","Development dependency"),pack("react"),pack("shiki","Apache-2.0")];
  let gone=true,list=()=>({status:500,json:{error:"The folder could not be read."}});const texts={"react@1.0.0":Promise.withResolvers()};
  await app(page,async()=>{
    await page.route(/\/api\/licenses$/,async route=>route.fulfill(await list()));await page.route(/\/api\/licenses\/detail/,async route=>{const id=new URL(route.request().url()).searchParams.get("id");await texts[id]?.promise;return route.fulfill(gone&&id.startsWith("@types")?{status:404,json:{error:"License entry was not found"}}:{json:{text:`The text of ${id}`}})});
    await more(page);await hook(page,"about.licences").click();const field=hook(page,"licences.search"),item=hook(page,"licences.item");await expect(field).toBeFocused();await expect(hook(page,"settings.readFailed")).toContainText("Could not read the licences. The folder could not be read.");await expect(hook(page,"settings.empty")).toHaveCount(0);
    const slow=Promise.withResolvers();list=async()=>{await slow.promise;return {json:{items}}};await hook(page,"settings.retry").click();await field.pressSequentially("react");await expect(field).toBeFocused();await expect(hook(page,"licences.count")).toHaveCount(0);slow.resolve();await expect(field).toHaveValue("react");await expect(field).toBeFocused();await expect(item).toHaveCount(2);await expect(hook(page,"licences.count")).toHaveText("2 of 3");
    await item.nth(1).getByRole("button").click();await expect(item.nth(1)).toContainText("Reading the text");await field.fill("apache");await item.first().getByRole("button").click();await expect(hook(page,"licences.text")).toHaveText("The text of shiki@1.0.0");texts["react@1.0.0"].resolve();await page.waitForTimeout(100);await expect(hook(page,"licences.text")).toHaveText("The text of shiki@1.0.0");
    await field.fill("development");await item.first().getByRole("button").click();await expect(item.first()).toHaveAttribute("data-tb-state","failed");await expect(item.first()).toContainText("Could not read this text. License entry was not found");gone=false;await hook(item.first(),"settings.retry").click();await expect(hook(page,"licences.text")).toHaveText("The text of @types/react@1.0.0");await field.fill("zzz");await expect(hook(page,"settings.empty")).toHaveText("No package matches “zzz”.");await field.press("Escape");await expect(field).toHaveValue("");await expect(item).toHaveCount(3);
    await hook(page,"licences.back").click();await expect(hook(page,"about.licences")).toBeFocused();
  });
});
