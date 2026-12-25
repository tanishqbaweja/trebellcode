import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test, expect } from "@playwright/test";
import { codexWorld } from "../../tests/fixtures/codex-world.mjs";
import { npmPackage } from "../../tests/fixtures/harness-computer.mjs";
import { said } from "../../tests/fixtures/harness-programs.mjs";
import { hook } from "./helpers.js";

// Installing, updating and removing the programs of the harnesses in Settings (17-harnesses HARNESS-INSTALL-01, HARNESS-UPDATE-01, HARNESS-AUTO-01,
// HARNESS-VERSION-01). The server is the GUI server's own with a stand-in Codex. npm and the other harnesses' programs are stood in for, so nothing is
// installed on this computer.
const modal=page=>hook(page,"modal.settings"),section=(page,id)=>page.locator(`[data-tb="settings.section"][data-tb-section="${id}"]`);
const row=(page,harness)=>page.locator(`[data-tb="harness.row"][data-tb-harness="${harness}"]`),entry=(page,harness)=>page.locator(`[data-tb-setting="harnesses.${harness}"]`),main=(page,harness)=>hook(entry(page,harness),"harness.main"),line=(page,harness)=>hook(entry(page,harness),"job");
const failed=(stderr,code=1)=>({ok:false,code,error:null,stdout:"",stderr});

/** A computer with these harnesses from npm, by their version, and what npm's registry names as their newest. */
async function app(page,run,{here={},newest={},install=async()=>null,settings={},before=async()=>{},scenario={}}={}){
  const closes=[],posts=[],{codex="0.179.0",...others}=here,versions={...others},npm={there:true,ran:[]};let w;
  const programs={"npm --version":()=>npm.there?said("11.6.0"):null,"npm config":()=>said(npm.settings??""),
    "npm view":(_,args)=>{const kind=PACKAGES[args[1]];return args.includes("time")?said(JSON.stringify(npm.out[kind])):said(JSON.stringify(newest[kind]??null))},
    "npm install":async(_,args)=>{
      const [,name,version]=/^(@?[^@]+)(?:@(.+))?$/.exec(args.at(-1)),kind=PACKAGES[name];npm.ran.push([kind,version??null]);const refused=await install(kind);if(refused)return refused;
      // What npm does once it has the package.
      const next=version??newest[kind];versions[kind]=next;await (kind==="codex"?w.script({...scenario,version:next}):npmPackage(join(w.root,"npm"),kind,next));return said("changed 1 package in 4s");
    },
    "claude --version":()=>versions.claude?said(versions.claude+" (Claude Code)"):null,"claude auth":said('{"loggedIn":true}'),"grok --version":()=>versions.grok?said("grok "+versions.grok):null,"grok models":said("You are logged in with grok.com.\n")};
  try{
    w=await codexWorld(close=>closes.push(close),{...scenario,version:codex},{npm:["codex",...Object.keys(others)],programs,settings:{harnessesOff:["cursor","muse","opencode"],...settings}});
    const docs=join(w.root,"docs");await mkdir(docs);await w.api("/api/projects",{path:docs,environmentId:null});
    page.on("request",request=>{if(request.method()==="POST"&&/\/api\/(agent-runtimes|settings)$/.test(request.url()))posts.push(request.postDataJSON())});
    await before(w);await page.goto(w.url()+"/next/");await expect(hook(page,"composer.input")).toBeVisible();
    await run({...w,npm,posts,versions,presses:()=>posts.filter(({job})=>job===true)});
  }finally{for(const close of closes.reverse())await close()}
}
const PACKAGES={"@openai/codex":"codex","@anthropic-ai/claude-code":"claude","@xai-official/grok":"grok"};
const openHarnesses=async page=>{await page.keyboard.press("Control+,");await expect(modal(page)).toHaveAttribute("data-tb-state","open");await section(page,"harnesses").click();await expect(hook(page,"harness.row")).toHaveCount(8);await expect(hook(page,"harness.refresh")).toHaveText("Refresh",{timeout:30_000})};
const held=()=>Promise.withResolvers();

test("HARNESS-INSTALL-01 a, e: Install without npm says that Node.js is missing with the way to its page, and once that is there one held Enter starts one job, whose row says how it goes and ends with the version",async({page})=>{
  const gate=held();
  await app(page,async({npm,presses})=>{
    const reads=[];page.on("request",request=>{if(request.method()==="GET"&&/\/api\//.test(request.url()))reads.push(new URL(request.url()).pathname)});
    npm.there=false;await openHarnesses(page);await expect(row(page,"claude")).toContainText("Not installed");await row(page,"claude").click();
    await expect(entry(page,"claude")).toContainText("Install runs npm install -g --allow-scripts=@anthropic-ai/claude-code @anthropic-ai/claude-code");await main(page,"claude").click();
    const failure=hook(entry(page,"claude"),"harness.failure");await expect(failure).toHaveAttribute("data-tb-code","no-npm");await expect(failure).toContainText("Could not install Claude Code. Claude Code is installed with npm, which comes with Node.js. Install Node.js, then press Install again.");
    await expect(hook(failure,"harness.failure.page")).toHaveAttribute("href","https://nodejs.org");expect(npm.ran).toEqual([]);await expect(row(page,"claude")).toHaveAttribute("data-tb-state","not-installed");
    npm.there=true;await main(page,"claude").focus();await page.keyboard.down("Enter");for(let at=0;at<5;at++)await page.keyboard.down("Enter");await page.keyboard.up("Enter");
    await expect(row(page,"claude")).toHaveAttribute("data-tb-state","installing");await expect(main(page,"claude")).toHaveText("Installing");await expect(main(page,"claude")).toBeFocused();await expect(line(page,"claude")).toHaveAttribute("data-tb-job","harness.install");await expect(line(page,"claude")).toContainText("Installing with npm");
    reads.length=0;gate.resolve(null);await expect(line(page,"claude")).toHaveText("Installed 2.1.330");await expect(row(page,"claude")).toContainText("Ready");expect(presses()).toHaveLength(2);expect(npm.ran).toEqual([["claude",null]]);
    // What the server says of that harness is all the window needs: nothing of the app's start, of another harness or of a thread is read again.
    expect(reads.filter(path=>!["/api/models","/api/jobs"].includes(path))).toEqual([]);
    // The button went with nothing left to do, and the keyboard stays in the row.
    await expect(main(page,"claude")).toHaveCount(0);await expect(row(page,"claude")).toBeFocused();
    // An end is said once.
    await section(page,"general").click();await section(page,"harnesses").click();await expect(row(page,"claude")).toContainText("Ready");await expect(line(page,"claude")).toHaveCount(0);
  },{newest:{claude:"2.1.330"},install:()=>gate.promise});
});

test("HARNESS-UPDATE-01 b, KEYS-RETURN-01: once nothing is left to update, Update all goes and leaves the keyboard on Refresh over the same list",async({page})=>{
  await app(page,async()=>{
    await openHarnesses(page);const all=hook(page,"harness.updateAll");await all.focus();await page.keyboard.press("Enter");await expect(line(page,"claude")).toHaveText("Updated to 2.1.331");await expect(all).toHaveCount(0);await expect(hook(page,"harness.refresh")).toBeFocused();
  },{here:{codex:"0.179.0",claude:"2.1.330"},newest:{codex:"0.183.0",claude:"2.1.331"}});
});

test("HARNESS-UPDATE-01 b, i, P-196, LEDGER-HARN-36, LEDGER-HARN-38: Update all updates each harness with a newer version one after the other, says how far it is, each row says how its own went, somebody who has gone on stays where they are, and an open thread hears nothing of it",async({page})=>{
  const gate=held();
  await app(page,async({npm})=>{
    const draft=hook(page,"composer.input");await draft.fill("Keep these words");let sockets=0;page.on("websocket",()=>sockets++);
    await openHarnesses(page);await expect(main(page,"grok")).toHaveText("Update");const all=hook(page,"harness.updateAll");await expect(all.locator("..")).toContainText("3 harnesses have a newer version");await all.focus();await page.keyboard.press("Enter");
    await expect(all).toHaveText("Updating 1 of 3");await expect(all).toHaveAttribute("aria-disabled","true");await expect(line(page,"codex")).toContainText("Updating with npm");await expect(line(page,"claude")).toContainText("Waiting for Codex");await expect(line(page,"grok")).toContainText("Waiting for Claude Code");
    // Somebody who has gone on stays where they are, whatever the rows say meanwhile.
    const fold=page.locator('[data-tb="settings.more"]').last();await fold.click();const time=page.locator('[data-tb="settings.row"][data-tb-setting="harnesses.checkTime"]');await time.scrollIntoViewIfNeeded();await hook(time,"settings.control").focus();
    for(const harness of ["codex","claude","grok"])await expect(row(page,harness)).toContainText("Updating");await expect.poll(()=>npm.ran).toEqual([["codex","0.183.0"]]);gate.resolve(null);
    await expect(line(page,"codex")).toHaveText("Updated to 0.183.0");await expect(hook(entry(page,"claude"),"harness.failure")).toHaveText("Could not update Claude Code. npm ended with an error. 503 Service Unavailable");await expect(line(page,"grok")).toHaveText("Updated to 1.0.42");
    expect(npm.ran.map(([kind])=>kind)).toEqual(["codex","claude","grok"]);await expect(main(page,"claude")).toHaveText("Update");
    await expect(all).toHaveCount(0);await expect(hook(time,"settings.control")).toBeFocused();await expect(hook(time,"settings.control")).toBeInViewport();await page.keyboard.press("Escape");await expect(draft).toHaveText("Keep these words");expect(sockets).toBe(0);
  },{here:{codex:"0.179.0",claude:"2.1.330",grok:"1.0.41"},newest:{codex:"0.183.0",claude:"2.1.331",grok:"1.0.42"},install:kind=>kind==="codex"?gate.promise:kind==="claude"?failed("npm error code E503\nnpm error 503 Service Unavailable"):null});
});

test("HARNESS-UPDATE-01 f, LEDGER-HARN-37, LEDGER-HARN-38: an update goes on when Settings is closed, a page loaded meanwhile shows it since its real start, and one that fails out of sight is a notice that opens its row",async({page})=>{
  let gate=held();
  await app(page,async({posts,api})=>{
    await openHarnesses(page);await main(page,"codex").click();await expect(line(page,"codex")).toContainText("Updating with npm");const {startedAtMs}=(await api("/api/jobs")).jobs[0];
    await page.reload();await expect(hook(page,"composer.input")).toBeVisible();await openHarnesses(page).catch(()=>{});await expect(line(page,"codex")).toContainText("Updating with npm");await expect(main(page,"codex")).toHaveText("Updating");
    await expect(hook(line(page,"codex"),"job.clock")).toHaveAttribute("data-tb-clock",String(startedAtMs),{timeout:15_000});await page.keyboard.press("Escape");await expect(modal(page)).toHaveCount(0);
    gate.resolve(failed("npm error 503 Service Unavailable"));const notice=page.locator('[data-tb="notice"][data-tb-kind="job-failed"]');await expect(notice).toContainText("Not finished: Updating Codex. npm ended with an error. 503 Service Unavailable");
    await notice.getByRole("button",{name:"Open"}).click();await expect(row(page,"codex")).toHaveAttribute("aria-expanded","true");await expect(hook(entry(page,"codex"),"harness.failure")).toHaveAttribute("data-tb-code","tool-failed");await expect(notice).toHaveCount(0);
    await expect(main(page,"codex")).toHaveText("Update");expect(posts.some(body=>body.action==="select"||"agentRuntime" in body)).toBe(false);
  },{newest:{codex:"0.183.0"},install:()=>gate.promise});
});

test("HARNESS-UPDATE-01 c, HARNESS-KEPT-01 a: an update that waits for a turn says so and can be cancelled, which gives the keyboard back to the row's button, and the turn goes on",async({page})=>{
  test.skip(process.platform!=="win32","Elsewhere a program that runs can be replaced, and an update waits for no turn.");
  await app(page,async w=>{
    const input=hook(page,"composer.input");await hook(page,"start.harnessPicker").click();await page.locator('[data-tb="start.harness"][data-tb-harness="codex"]').click();await expect(hook(page,"composer.model")).toHaveAttribute("data-tb-model",/./);await input.fill("Check parser.js");await page.keyboard.press("Enter");await expect(page.getByText("Reading it.")).toBeVisible({timeout:20_000});
    await openHarnesses(page);await main(page,"codex").click();await expect(line(page,"codex")).toContainText("Waiting for 1 turn to end");await expect(row(page,"codex")).toContainText("Updating");const cancel=hook(line(page,"codex"),"job.cancel");await cancel.focus();await page.keyboard.press("Enter");
    await expect(line(page,"codex")).toHaveText("Cancelled");await expect(main(page,"codex")).toHaveText("Update");await expect(main(page,"codex")).toBeFocused();expect(w.npm.ran).toEqual([]);
    await main(page,"codex").click();await expect(line(page,"codex")).toContainText("Waiting for 1 turn to end");await w.release("go");await expect(line(page,"codex")).toHaveText("Updated to 0.183.0",{timeout:20_000});await page.keyboard.press("Escape");await expect(page.getByText("Checked.")).toBeVisible();
  },{newest:{codex:"0.183.0"},scenario:{scripts:{"Check parser.js":[{say:"Reading it."},{wait:"go"},{say:"Checked."}]}}});
});

test("HARNESS-UPDATE-01 a, d, HARNESS-VERSION-01 b: an opened row names the newer version with the command that Update runs and the one npm still holds back, and a Codex too old for Trebell Code says so and is put right with one press",async({page})=>{
  const ago=days=>new Date(Date.now()-days*86_400_000).toISOString();
  await app(page,async({npm,versions})=>{
    npm.settings="before=null\nmin-release-age=7\nmin-release-age-exclude=";npm.out={claude:{versions:["2.1.330","2.1.331","2.1.333"],time:{"2.1.330":ago(20),"2.1.331":ago(9),"2.1.333":ago(2)}},codex:{versions:["0.110.0","0.183.0"],time:{"0.110.0":ago(300),"0.183.0":ago(30)}}};
    await openHarnesses(page);await row(page,"claude").click();const newer=state=>entry(page,"claude").locator(`[data-tb="harness.newer"][data-tb-state="${state}"]`);
    await expect(newer("update")).toContainText("Claude Code 2.1.331 is out");await expect(newer("update")).toContainText("Update runs npm install -g --prefix ");await expect(hook(newer("update"),"harness.command")).toContainText("@anthropic-ai/claude-code@2.1.331");await expect(newer("held")).toContainText("2.1.333 is out. npm on this computer takes it from ");
    await hook(entry(page,"claude"),"harness.more").click();await expect(hook(page,"harness.program")).toContainText("Installed with npm");
    await expect(row(page,"codex")).toHaveAttribute("data-tb-state","wrong-version");await expect(row(page,"codex")).toHaveAttribute("data-tb-why","too-old");await row(page,"codex").click();await expect(hook(entry(page,"codex"),"harness.about")).toHaveText("Codex 0.110.0 is older than Trebell Code can use.");
    await expect(main(page,"codex")).toHaveText("Install 0.183.0");await main(page,"codex").click();await expect(row(page,"codex")).toContainText("Ready",{timeout:20_000});await expect(line(page,"codex")).toHaveText("Updated to 0.183.0");expect(npm.ran).toEqual([["codex","0.183.0"]]);
  },{here:{codex:"0.110.0",claude:"2.1.330"},newest:{codex:"0.183.0",claude:"2.1.333"}});
});

test("HARNESS-AUTO-01 a, d, SETTINGS-SAVE-01: once harnesses keep themselves up to date a row says when its newer version comes, and Update still works",async({page})=>{
  await app(page,async({api,npm})=>{
    await openHarnesses(page);await row(page,"codex").click();await expect(hook(page,"harness.auto")).toHaveCount(0);const keep=page.locator('[data-tb="settings.row"][data-tb-setting="harnesses.keepUpdated"]');await expect(keep).toContainText("Installs a new version once it has been out for 3 days and no agent is at work.");
    await hook(keep,"settings.control").click();const auto=hook(entry(page,"codex"),"harness.auto");await expect(auto).toHaveAttribute("data-tb-state","date");await expect(auto).toContainText("Updates by itself from ");expect((await api("/api/settings")).harnessAutoUpdate).toBe(true);
    await main(page,"codex").click();await expect(line(page,"codex")).toHaveText("Updated to 0.183.0");await expect(auto).toHaveCount(0);expect(npm.ran).toEqual([["codex","0.183.0"]]);
  },{newest:{codex:"0.183.0"}});
});

test("HARNESS-INSTALL-01 d, P-188: Trebell Code's own copy of Antigravity says its size under More, is removed after a question, and its row then reads Not installed",async({page})=>{
  const {antigravityProgramName}=await import("../../src/antigravity-program.mjs");
  await app(page,async()=>{
    await openHarnesses(page);await expect(row(page,"antigravity")).toContainText("1.6.2");await row(page,"antigravity").click();await hook(entry(page,"antigravity"),"harness.more").click();const more=hook(page,"harness.program");await expect(more).toContainText("Trebell Code's own copy, 1.6.2");await expect(more).toContainText("It takes 2.0 MB");
    await hook(more,"harness.removeCopy").click();const question=hook(page,"dialog.removeCopy");await expect(question).toContainText("Remove Trebell Code's copy of Antigravity? This frees 2.0 MB. Its sign-in and its threads stay.");await hook(question,"dialog.cancel").click();await expect(question).toHaveCount(0);await expect(hook(more,"harness.removeCopy")).toBeFocused();
    await hook(more,"harness.removeCopy").click();await hook(question,"dialog.confirm").click();await expect(line(page,"antigravity")).toHaveText("Removed. 2.0 MB is free again.");await expect(row(page,"antigravity")).toHaveAttribute("data-tb-state","not-installed");await expect(main(page,"antigravity")).toHaveText("Install");
    await expect(entry(page,"antigravity")).toContainText("Install gets Antigravity from storage.googleapis.com");
  },{before:async({home})=>{
    const folder=join(home,"agent-runtimes","antigravity","current"),name=antigravityProgramName(process.platform);await mkdir(folder,{recursive:true});await writeFile(join(folder,name),Buffer.alloc(2*1024*1024));
    await writeFile(join(folder,"install.json"),JSON.stringify({runtime:"antigravity",source:"acp-registry",version:"1.6.2",cmd:name,args:["acp"]}));
  }});
});

test("HARNESS-INSTALL-01: Cursor's button leads to its maker's page, which its opened row says",async({page})=>{
  await app(page,async()=>{
    await openHarnesses(page);const page_=main(page,"cursor");await expect(page_).toHaveText("Open Cursor's page");await expect(page_).toHaveAttribute("href","https://cursor.com/cli");await expect(page_).toHaveAttribute("data-tb-action","page");
    await row(page,"cursor").click();await expect(entry(page,"cursor")).toContainText("Install Cursor from its maker's page, then press Refresh.");
  },{settings:{harnessesOff:["muse","opencode"]}});
});

test("HARNESS-VERSION-01 c, COMPOSER-MODEL-01, P-205: a model that needs a newer Codex stands last in the picker with that version and is never picked, a press on it opens Codex's row, and once Codex is updated it can be picked",async({page})=>{
  const model=id=>[id,["low","high"],"low"],models=[model("gpt-5.6-sol")];
  await app(page,async()=>{
    await hook(page,"start.harnessPicker").click();await page.locator('[data-tb="start.harness"][data-tb-harness="codex"]').click();const picker=hook(page,"composer.model"),needs=hook(page,"composer.model.needs");await expect(picker).toHaveAttribute("data-tb-model","gpt-5.6-sol");
    await picker.click();const options=page.locator('[role="menu"] [data-tb-model]');await expect(options).toHaveCount(2);await expect(options.last()).toHaveAttribute("data-tb","composer.model.needs");await expect(needs).toContainText("GPT-6.1 Terra");await expect(needs).toContainText("Needs Codex 0.159.0");await expect(needs).toHaveAttribute("aria-disabled","true");
    await page.keyboard.press("End");await expect(needs).toBeFocused();await page.keyboard.press("Enter");await expect(row(page,"codex")).toHaveAttribute("aria-expanded","true");await expect(picker).toHaveAttribute("data-tb-model","gpt-5.6-sol");
    models.push(model("gpt-6.1-terra"));await main(page,"codex").click();await expect(line(page,"codex")).toHaveText("Updated to 0.159.1",{timeout:20_000});await page.keyboard.press("Escape");await expect(modal(page)).toHaveCount(0);
    await picker.click();const offered=page.locator('[data-tb="composer.model.option"][data-tb-model="gpt-6.1-terra"]');await expect(offered).toBeVisible();await expect(needs).toHaveCount(0);await offered.click();await expect(picker).toHaveAttribute("data-tb-model","gpt-6.1-terra");
  },{here:{codex:"0.150.0"},newest:{codex:"0.159.1"},scenario:{models}});
});

test("HARNESS-KEPT-01 e, f, WIRE-HARNESS-01 b, LEDGER-HARN-19: a change made while the harnesses are being read is not put back by an answer from before it, a thread that is open stays open on its own model, and no request names another harness to run",async({page})=>{
  const late=held(),asked=held();let thread;
  await app(page,async({posts,api})=>{
    await page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${thread}"]`).click();const model=hook(page,"composer.model");await expect(page.getByText("Checked.")).toBeVisible();await expect(model).toHaveAttribute("data-tb-model","gpt-5.6-sol");
    // This read is answered as things were before the change, and only once the change is made.
    await openHarnesses(page);await page.route(/\/api\/agent-runtimes\?as=known/,async route=>{const response=await route.fetch();asked.resolve();await late.promise;await route.fulfill({response})},{times:1});await hook(page,"harness.refresh").click();await asked.promise;
    await row(page,"grok").click();const control=hook(page.locator('[data-tb="settings.row"][data-tb-setting="harness.use"][data-tb-harness="grok"]'),"settings.control");await expect(control).toHaveAttribute("aria-checked","true");await control.click();await expect(row(page,"grok")).toHaveAttribute("data-tb-state","off");
    const answered=page.waitForResponse(response=>response.url().includes("as=known&refresh=1"));late.resolve();await answered;await expect(hook(page,"harness.refresh")).toHaveText("Refresh",{timeout:20_000});await expect(row(page,"grok")).toHaveAttribute("data-tb-state","off");await expect(control).toHaveAttribute("aria-checked","false");
    expect((await api("/api/settings")).harnessesOff).toContain("grok");await page.keyboard.press("Escape");await expect(modal(page)).toHaveCount(0);await expect(page.getByText("Checked.")).toBeVisible();await expect(model).toHaveAttribute("data-tb-model","gpt-5.6-sol");await expect(model).toContainText("Codex");
    expect(posts.filter(body=>body.action==="select"||"agentRuntime" in body||"agentRuntimeInstanceId" in body)).toEqual([]);
  },{here:{codex:"0.179.0",grok:"1.0.41"},newest:{codex:"0.179.0",grok:"1.0.41"},scenario:{scripts:{"Check parser.js":[{say:"Checked."}]}},before:async w=>{
    const window=await w.open(),sent=await w.send(window,w.draft("one",w.project,{model:"gpt-5.6-sol"}));await w.ended(window,sent.turnId);thread=sent.threadId;
  }});
});
