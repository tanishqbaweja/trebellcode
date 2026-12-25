import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { test, expect } from "@playwright/test";
import { codexWorld } from "../../tests/fixtures/codex-world.mjs";
import { ended, ranOut, said } from "../../tests/fixtures/harness-programs.mjs";
import { hook } from "./helpers.js";

// Harnesses in Settings (17-harnesses HARNESS-LIST-01, HARNESS-STATE-01, HARNESS-USE-01, HARNESS-TIME-01), and what the notices, the sidebar and
// a composer say of a harness's state. The server is the GUI server's own with a stand-in Codex; what the other harnesses' programs answer
// when they are checked is the test's.
const modal=page=>hook(page,"modal.settings"),input=page=>hook(page,"composer.input"),section=(page,id)=>page.locator(`[data-tb="settings.section"][data-tb-section="${id}"]`);
const row=(page,harness)=>page.locator(`[data-tb="harness.row"][data-tb-harness="${harness}"]`),entry=(page,harness)=>page.locator(`[data-tb-setting="harnesses.${harness}"]`);
const main=(page,harness)=>hook(entry(page,harness),"harness.main"),uses=(page,harness)=>page.locator(`[data-tb="settings.row"][data-tb-setting="harness.use"][data-tb-harness="${harness}"]`);
const NAMES=["Trebell Native","Codex","Claude Code","Cursor","Grok Build","OpenCode","Antigravity","Muse Code"];

async function app(page,run,{programs={},settings={},before=async()=>{}}={}){
  const closes=[],posts=[];
  try{
    const w=await codexWorld(close=>closes.push(close),{},{programs,settings}),docs=join(w.root,"docs");await mkdir(docs);
    const add=async path=>(await w.api("/api/projects",{path,environmentId:null})).project.id,ids={docs:await add(docs),parser:await add(w.cwd)};
    page.on("request",request=>{if(request.method()==="POST"&&/\/api\/((scoped-)?settings|agent-runtimes)$/.test(request.url()))posts.push(request.postDataJSON())});
    await before({...w,ids});await page.goto(w.url()+"/next/");await expect(input(page)).toBeVisible();
    await run({...w,ids,posts,saved:()=>w.api("/api/settings")});
  }finally{for(const close of closes.reverse())await close()}
}
const openHarnesses=async page=>{await page.keyboard.press("Control+,");await expect(modal(page)).toHaveAttribute("data-tb-state","open");await section(page,"harnesses").click();await expect(hook(page,"harness.row")).toHaveCount(8)};
const rested=async page=>expect(hook(page,"harness.refresh")).toHaveText("Refresh",{timeout:30_000});

test("HARNESS-LIST-01 a, HARNESS-STATE-01 a, SETTINGS-WINDOW-01 a: every harness stands at once in its order, each changes as its own check ends however long another takes, and says its state, its version and what helps",async({page})=>{
  let answer;const slow=new Promise(resolve=>{answer=resolve});
  await app(page,async()=>{
    await openHarnesses(page);await expect(hook(page,"harness.row").locator("span:nth-child(2)")).toHaveText(NAMES);await expect(row(page,"claude")).toHaveAttribute("data-tb-state","checking");await expect(hook(page,"harness.refresh")).toHaveText("Refreshing");
    await expect(row(page,"cursor")).toHaveAttribute("data-tb-state","not-answering");await expect(row(page,"cursor")).toHaveAttribute("data-tb-why","ended");await expect(row(page,"muse")).toHaveAttribute("data-tb-state","not-installed");
    await expect(row(page,"codex")).toContainText("Ready",{timeout:20_000});await expect(row(page,"grok")).toContainText("Signed in");await expect(row(page,"claude")).toContainText("Checking");
    // The version without the words around it, and the one thing to do next.
    expect(await hook(entry(page,"grok"),"harness.version").innerText()).toBe("1.0.41");await expect(main(page,"cursor")).toHaveText("Refresh");await expect(main(page,"muse")).toHaveText("Install");await expect(main(page,"grok")).toHaveCount(0);
    answer(said("2.1.330 (Claude Code)"));await expect(row(page,"claude")).toHaveAttribute("data-tb-state","signed-out");await expect(main(page,"claude")).toHaveText("Sign in");await rested(page);await expect(hook(page,"harness.readAt")).toContainText("Read at");
    // A press opens a row in its place and closes the one that was open. What the program printed stands under the sentence as it came.
    await row(page,"cursor").click();await expect(row(page,"cursor")).toHaveAttribute("aria-expanded","true");await expect(hook(page,"harness.about")).toHaveText("Cursor stopped with an error when it was checked.");await expect(hook(page,"harness.said")).toHaveText("Error: Cannot find module 'index.js'");
    await row(page,"claude").click();await expect(row(page,"cursor")).toHaveAttribute("aria-expanded","false");await expect(hook(page,"harness.about")).toHaveText("No account is signed in to Claude Code.");await row(page,"claude").click();await expect(hook(page,"harness.about")).toHaveCount(0);
    // Where nobody is signed in the harness's own command stands there too, for a terminal. Signing in itself is settings-harness-accounts.spec.js's: this
    // server has the programs of the computer it runs on.
    await row(page,"claude").click();await hook(entry(page,"claude"),"harness.signIn.terminal").click();await expect(entry(page,"claude")).toContainText("Run this in a terminal, then press Refresh.");await expect(hook(entry(page,"claude"),"harness.command")).toHaveText("claude auth login");
  },{programs:{"claude --version":()=>slow,"claude auth":said('{"loggedIn":false}'),"cursor-agent --version":ended("Error: Cannot find module 'index.js'\n  at x"),"grok --version":said("grok 1.0.41"),"grok models":said("You are logged in with grok.com.\n")}});
});

test("HARNESS-LIST-01 b, c and d: the section opened again starts no harness, Refresh finds one that was installed meanwhile, and a read that fails leaves the rows and says why with Retry",async({page})=>{
  await app(page,async({programs})=>{
    await openHarnesses(page);await rested(page);programs.ran.length=0;
    await section(page,"general").click();await section(page,"harnesses").click();await expect(row(page,"muse")).toContainText("Not installed");await page.waitForTimeout(400);expect(programs.ran).toEqual([]);
    programs.answers["claude --version"]=said("2.1.330 (Claude Code)");programs.answers["claude auth"]=said('{"loggedIn":true}');await hook(page,"harness.refresh").click();await expect(row(page,"claude")).toContainText("Ready");await rested(page);
    await page.route(/\/api\/agent-runtimes\?as=known/,route=>route.fulfill({status:500,json:{error:"The disk is gone"}}));await hook(page,"harness.refresh").click();
    const failed=hook(page,"settings.error");await expect(failed).toContainText("Could not check the harnesses again. This is from");await expect(failed).toContainText("The disk is gone");await expect(hook(page,"harness.row")).toHaveCount(8);await expect(row(page,"claude")).toContainText("Ready");
    await page.unroute(/\/api\/agent-runtimes\?as=known/);await hook(failed,"settings.retry").click();await expect(failed).toHaveCount(0);
  });
});

test("HARNESS-LIST-01 d: with nothing read yet the failure stands in the list's place, and Retry reads it",async({page})=>{
  await page.route(/\/api\/agent-runtimes\?as=known/,route=>route.fulfill({status:500,json:{error:"The disk is gone"}}));
  await app(page,async()=>{
    await page.keyboard.press("Control+,");const failed=hook(page,"settings.error");await expect(failed).toContainText("Could not read the harnesses. The disk is gone");await expect(hook(page,"harness.row")).toHaveCount(0);
    await page.unroute(/\/api\/agent-runtimes\?as=known/);await hook(failed,"settings.retry").click();await expect(hook(page,"harness.row")).toHaveCount(8);
  });
});

test("HARNESS-LIST-01 e and f: a harness with two profiles counts the ready ones and shows each with its own next step, and Trebell Native's row says what it calls and leads to its provider",async({page})=>{
  await app(page,async()=>{
    await openHarnesses(page);await expect(row(page,"claude")).toContainText("1 of 2 profiles ready");await expect(row(page,"claude")).toHaveAttribute("data-tb-state","ready");await expect(main(page,"claude")).toHaveCount(0);
    await row(page,"claude").click();const profiles=hook(page,"harness.profile");await expect(profiles).toHaveCount(2);await expect(profiles.nth(1)).toContainText("Work");await expect(profiles.nth(1)).toHaveAttribute("data-tb-state","no-key");await expect(hook(profiles.nth(1),"harness.main")).toHaveText("Add a key");
    await expect(hook(profiles.nth(1),"harness.about")).toHaveText("Claude Code is set to run on an API key, and none is saved.");await expect(hook(profiles.nth(0),"harness.main")).toHaveCount(0);
    await row(page,"native").click();await expect(entry(page,"native")).toContainText("Trebell Native is part of Trebell Code. It calls OpenAI API.");await expect(uses(page,"native")).toHaveCount(0);await main(page,"native").click();
    await expect(section(page,"models")).toHaveAttribute("aria-current","true");const provider=page.locator('[data-tb="settings.row"][data-tb-setting="models.provider"]');await expect(provider).toHaveAttribute("data-tb-marked","true");await expect(hook(provider,"settings.control")).toBeFocused();
  },{programs:{"claude --version":said("2.1.330 (Claude Code)"),"claude auth":said('{"loggedIn":true}')},before:w=>w.api("/api/settings",{agentRuntimeInstances:[{id:"claude-work",kind:"claude",displayName:"Work",enabled:true,auth:"api-key"}]})});
});

test("HARNESS-USE-01 a and c, SETTINGS-CHANGED-01, SETTINGS-SEARCH-01: a harness that is switched off is gone from where new threads start, the draft that stood on it keeps its words, and it is found, counted and put back like any setting",async({page})=>{
  await app(page,async({posts,saved,programs})=>{
    const picker=hook(page,"start.harnessPicker"),offered=async()=>{await picker.click();const all=await hook(page,"start.harness").evaluateAll(items=>items.map(item=>item.dataset.tbHarness));await page.keyboard.press("Escape");return all};
    await picker.click();await page.locator('[data-tb="start.harness"][data-tb-harness="cursor"]').click();await expect(picker).toHaveAttribute("data-tb-harness","cursor");await input(page).fill("Fix the parser");
    await page.keyboard.press("Control+,");await expect(modal(page)).toHaveAttribute("data-tb-state","open");await hook(page,"settings.search").fill("use cursor");await expect(hook(page,"settings.result").first()).toContainText("Use Cursor");await page.keyboard.press("Enter");
    // The way into it opens its harness's row, with the keyboard on the switch.
    const toggle=hook(uses(page,"cursor"),"settings.control");await expect(row(page,"cursor")).toHaveAttribute("aria-expanded","true");await expect(toggle).toBeFocused();await rested(page);programs.ran.length=0;await toggle.click();
    await expect(row(page,"cursor")).toHaveAttribute("data-tb-state","off");await expect(hook(entry(page,"cursor"),"harness.about")).toHaveText("Switched off. It is not offered for new threads, and its threads stay.");await expect(main(page,"cursor")).toHaveCount(0);
    await row(page,"muse").click();await hook(uses(page,"muse"),"settings.control").click();await expect(row(page,"muse")).toHaveAttribute("data-tb-state","off");await expect.poll(async()=>(await saved()).harnessesOff).toEqual(["cursor","muse"]);
    expect(posts.filter(post=>"harnessesOff" in post)).toEqual([{harnessesOff:["cursor"]},{harnessesOff:["cursor","muse"]}]);
    await page.keyboard.press("Escape");await page.keyboard.press("Escape");await expect(modal(page)).toHaveCount(0);await expect(picker).not.toHaveAttribute("data-tb-harness","cursor");await expect(input(page)).toHaveValue("Fix the parser");expect(await offered()).toEqual(["native","codex","claude","grok","opencode","antigravity"]);
    // One is put back alone: the other stays off.
    await page.keyboard.press("Control+,");await expect(hook(page,"settings.changed")).toHaveAttribute("data-tb-count","2");await hook(page,"settings.changed").click();const items=hook(page,"settings.changedItem");await expect(items).toHaveText([/Use Cursor.*Now: Off.*Came as: On/s,/Use Muse Code/]);
    await hook(items.nth(0),"settings.putBack").click();await expect(items).toHaveCount(1);await expect.poll(async()=>(await saved()).harnessesOff).toEqual(["muse"]);
    await page.keyboard.press("Escape");expect(await offered()).toContain("cursor");
  });
});

test("HARNESS-USE-01 b, SETTINGS-SOURCE-01, SETTINGS-PROJECTS-01: a project has a list of its own, its drafts are offered what that list lets in, and one harness can follow the others again",async({page})=>{
  await app(page,async({ids,api})=>{
    const picker=hook(page,"start.harnessPicker"),offers=async()=>{await picker.click();const all=await hook(page,"start.harness").evaluateAll(items=>items.map(item=>item.dataset.tbHarness));await page.keyboard.press("Escape");return all.includes("cursor")};
    const project=async name=>{await hook(page,"start.projectPicker").click();await page.locator(`[data-tb="start.project"][data-tb-project="${ids[name]}"]`).click()};
    await project("parser");await expect.poll(offers).toBe(true);await project("docs");await expect.poll(offers).toBe(false);
    await openHarnesses(page);await row(page,"cursor").click();const differ=hook(uses(page,"cursor"),"settings.differ");await expect(differ).toHaveText("1 project has its own");await row(page,"muse").click();await expect(hook(uses(page,"muse"),"settings.differ")).toHaveCount(0);
    // The project's name leads to its own list, where the switches are one setting.
    await row(page,"cursor").click();await differ.click();await hook(uses(page,"cursor"),"settings.differItem").getByRole("button",{name:"parser"}).click();const own=page.locator('[data-tb-page="projects"] [data-tb-setting="harness.use"]');await expect(own).toHaveAttribute("data-tb-marked","true");await expect(own).toContainText("Set for parser");
    await expect(own.locator('[data-tb-value="cursor"]')).toHaveAttribute("aria-checked","true");await own.locator('[data-tb-value="grok"]').click();const list=async()=>(await api("/api/settings/sources")).projects.map(({name,overrides})=>[name,overrides.harnessesOff]);await expect.poll(list).toEqual([["parser",["grok"]]]);
    // Under Cursor the project follows the general list again. What it has of its own for Grok Build stays.
    await section(page,"harnesses").click();await row(page,"cursor").click();await differ.click();await hook(uses(page,"cursor"),"settings.useGeneral").click();await expect(differ).toHaveCount(0);await expect.poll(list).toEqual([["parser",["cursor","grok"]]]);
    await row(page,"grok").click();await hook(uses(page,"grok"),"settings.differ").click();await hook(uses(page,"grok"),"settings.useGeneral").click();await expect.poll(list).toEqual([]);
  },{settings:{harnessesOff:["cursor"]},before:({api,ids})=>api("/api/scoped-settings",{projectId:ids.parser,patch:{harnessesOff:[]}})});
});

test("HARNESS-TIME-01 a: a harness that ran out of time is given more from its row, is checked again with it, and the choice under More says so",async({page})=>{
  await app(page,async({saved,programs})=>{
    await openHarnesses(page);await expect(row(page,"cursor")).toHaveAttribute("data-tb-why","timed-out");await row(page,"cursor").click();await expect(hook(page,"harness.about")).toHaveText("Cursor did not answer in 6 seconds. A slow computer can need longer.");
    await hook(page,"harness.moreTime").click();await expect(row(page,"cursor")).toContainText("Ready");await expect(hook(page,"harness.moreTime")).toHaveCount(0);expect((await saved()).harnessCheckTime).toBe(2);expect(programs.ran.filter(([asked])=>asked==="cursor-agent --version").at(-1)).toEqual(["cursor-agent --version",12_000]);
    await expect(hook(page,"settings.more")).toHaveText("More, 1 changed");await hook(page,"settings.more").click();await expect(page.locator('[data-tb="settings.row"][data-tb-setting="harnesses.checkTime"] [data-tb="settings.control"]')).toContainText("Twice as long");
  },{programs:{"cursor-agent --version":ms=>ms>=10_000?said("2026.12.15"):ranOut,"cursor-agent about":said('{"userEmail":"sam@example.com"}')}});
});

test("COMPOSER-HARNESS-02 c, HARNESS-STATE-01 g, SIDEBAR-FOOTER-01 c, LAYOUT-NOTICES-01: the composer, the notice and the sidebar say the same of a harness that is not ready, lead to its row, and say nothing more once it is",async({page})=>{
  await app(page,async({programs})=>{
    // Claude Code is the app's default and signed out. The draft stands on it, so its composer says why, and no notice says it again.
    const note=page.locator('[data-tb="composer.note"][data-tb-kind="models"]'),notice=page.locator('[data-tb="notice"][data-tb-kind="harness-not-ready"]'),button=hook(page,"sidebar.harness"),picker=hook(page,"start.harnessPicker");
    await expect(picker).toHaveAttribute("data-tb-harness","claude");await expect(button).toHaveAttribute("data-tb-state","disconnected");
    await picker.click();await page.locator('[data-tb="start.harness"][data-tb-harness="muse"]').click();await input(page).fill("Fix the parser");await expect(note).toHaveText(/^Muse Code is not ready\. Muse Code is not on this computer\. Configure$/,{timeout:20_000});await expect(notice).toHaveCount(0);await expect(hook(page,"composer.send")).toHaveAttribute("aria-disabled","true");await expect(input(page)).toHaveValue("Fix the parser");
    await hook(note,"composer.configure").click();await expect(row(page,"muse")).toHaveAttribute("aria-expanded","true");await expect(row(page,"muse")).toBeFocused();await expect(hook(entry(page,"muse"),"harness.about")).toHaveText("Muse Code is not on this computer.");await page.keyboard.press("Escape");await expect(modal(page)).toHaveCount(0);
    // The sidebar's button leads to the default's row. Signed in elsewhere and asked again, it is ready everywhere at once.
    await button.hover();await expect(page.getByText("No account is signed in to Claude Code.")).toBeVisible();await button.click();await expect(row(page,"claude")).toHaveAttribute("aria-expanded","true");await expect(row(page,"claude")).toHaveAttribute("data-tb-state","signed-out");
    programs.answers["claude auth"]=said('{"loggedIn":true}');await hook(page,"harness.refresh").click();await expect(row(page,"claude")).toHaveAttribute("data-tb-state","ready");await page.keyboard.press("Escape");await expect(button).toHaveAttribute("data-tb-state","connected");await expect(notice).toHaveCount(0);
  },{programs:{"claude --version":said("2.1.330 (Claude Code)"),"claude auth":said('{"loggedIn":false}')},settings:{agentRuntime:"claude",agentRuntimeInstanceId:"claude-default"}});
});
