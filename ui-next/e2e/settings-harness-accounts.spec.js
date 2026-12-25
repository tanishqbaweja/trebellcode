import { copyFile, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { test, expect } from "@playwright/test";
import { antigravityProgramName } from "../../src/antigravity-program.mjs";
import { codexWorld } from "../../tests/fixtures/codex-world.mjs";
import { npmBin } from "../../tests/fixtures/harness-computer.mjs";
import { said } from "../../tests/fixtures/harness-programs.mjs";
import { openCode1Accounts } from "../../tests/fixtures/opencode-accounts.mjs";
import { signInPrograms } from "../../tests/fixtures/sign-in-programs.mjs";
import { hook } from "./helpers.js";

// Signing in to the harnesses and out of them in Settings, and the account each runs on (17-harnesses HARNESS-SIGNIN-01, 09-settings SETTINGS-ADDRESS-01).
// The server is the GUI server's own. Every program is a stand-in in a folder of the test's own, which alone is on PATH, so nothing is signed in to
// anywhere, and a page that opens is answered by the test.
const modal=page=>hook(page,"modal.settings"),section=(page,id)=>page.locator(`[data-tb="settings.section"][data-tb-section="${id}"]`);
const row=(page,harness)=>page.locator(`[data-tb="harness.row"][data-tb-harness="${harness}"]`),entry=(page,harness)=>page.locator(`[data-tb-setting="harnesses.${harness}"]`),main=(page,harness)=>hook(entry(page,harness),"harness.main"),line=(page,harness)=>hook(entry(page,harness),"job");
const account=(page,harness)=>hook(entry(page,harness),"harness.account"),address=(page,harness)=>hook(entry(page,harness),"settings.address");

/** accounts, signs: who the stand-ins of the programs have signed in, and what else than usual they do. scenario: Codex's. */
async function app(page,run,{accounts={},signs={},scenario={},settings={},npm=["claude","grok"],programs={},before=async()=>{}}={}){
  const closes=[],opened=[];
  try{
    const w=await codexWorld(close=>closes.push(close),scenario,{npm,programs,settings:{harnessesOff:["antigravity","cursor","muse","opencode"],...settings}}),signIns=await signInPrograms({bin:npmBin(join(w.root,"npm")),root:w.root,accounts,scenario:signs});
    Object.assign(w.programs.answers,signIns.answers);
    await page.context().route(/^https:\/\/(?:[\w-]+\.)+example\//,route=>{opened.push(route.request().url());return route.fulfill({contentType:"text/html",body:"<title>The maker's page</title>Sign in here"})});
    await page.addInitScript(()=>{window.copied=[];Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>{window.copied.push(text)}}})});
    await before(w);await page.goto(w.url()+"/next/");await expect(hook(page,"composer.input")).toBeVisible();
    await run({...w,signIns,opened});
  }finally{for(const close of closes.reverse())await close()}
}
const openHarnesses=async page=>{await page.keyboard.press("Control+,");await expect(modal(page)).toHaveAttribute("data-tb-state","open");await section(page,"harnesses").click();await expect(hook(page,"harness.row")).toHaveCount(8);await expect(hook(page,"harness.refresh")).toHaveText("Refresh",{timeout:30_000})};
const closeSettings=async page=>{await page.keyboard.press("Escape");await expect(modal(page)).toHaveCount(0)};
const pickHarness=async(page,harness)=>{await hook(page,"start.harnessPicker").click();await page.locator(`[data-tb="start.harness"][data-tb-harness="${harness}"]`).click()};
const send=async(page,text)=>{const input=hook(page,"composer.input");await input.fill(text);await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-state","ready",{timeout:20_000});await input.press("Enter")};
const SIGNED_OUT={account:null,requiresOpenaiAuth:true};

test("HARNESS-SIGNIN-01 a, g, P-181, SETTINGS-ADDRESS-01 a, b and P-234: Claude Code is signed in in its row with the code its page gives, a refused code says why, and its plan shows while the mail address stays covered until it is asked for",async({page})=>{
  await app(page,async({opened,signIns})=>{
    await openHarnesses(page);await expect(row(page,"claude")).toHaveAttribute("data-tb-state","signed-out");await main(page,"claude").focus();await page.keyboard.press("Enter");
    await expect(row(page,"claude")).toHaveAttribute("data-tb-state","signing-in");await expect(line(page,"claude")).toContainText("Finish signing in in your browser",{timeout:20_000});await expect(hook(entry(page,"claude"),"job.open")).toHaveAttribute("href",/^https:\/\/claude\.example\/oauth\/authorize\?/);
    // Its program opens the page itself, so this window does not.
    const field=hook(entry(page,"claude"),"job.code");await expect(field).toBeVisible();expect(opened).toEqual([]);expect(page.context().pages()).toHaveLength(1);
    await hook(entry(page,"claude"),"harness.signIn.terminal").click();await expect(hook(entry(page,"claude"),"harness.command")).toHaveText("claude auth login");
    await field.fill("wrong-code");await field.press("Enter");await expect(line(page,"claude")).toHaveText("Could not sign in to Claude Code. Login failed: Invalid authorization code",{timeout:20_000});await expect(row(page,"claude")).toHaveAttribute("data-tb-state","signed-out");
    await main(page,"claude").click();await expect(field).toBeVisible({timeout:20_000});await field.fill("good-code#page-secret-1");await field.press("Enter");
    await expect(line(page,"claude")).toHaveText("Signed in",{timeout:20_000});await expect(row(page,"claude")).toContainText("Ready");await expect(row(page,"claude")).toContainText("Claude Max");expect((await signIns.started()).map(({args,terminal})=>[args.join(" "),terminal])).toEqual([["auth login",true],["auth login",true]]);
    // The address is in no text, name or tooltip of the page until somebody asks for it, and is covered again once Settings was closed.
    const holds=()=>page.evaluate(()=>document.documentElement.outerHTML.includes("new-claude@example.com"));
    await row(page,"claude").click();await expect(account(page,"claude")).toContainText("Claude Max");await expect(address(page,"claude")).toHaveText("Address coveredShow");expect(await holds()).toBe(false);
    await hook(address(page,"claude"),"settings.addressShow").click();await expect(address(page,"claude")).toHaveText("new-claude@example.comHide");await expect(address(page,"claude")).toHaveAttribute("data-tb-state","shown");
    await closeSettings(page);await openHarnesses(page);await row(page,"claude").click();await expect(address(page,"claude")).toHaveAttribute("data-tb-state","covered");expect(await holds()).toBe(false);
    // An end is said once, and nothing of the page or the code stays in the page.
    await expect(line(page,"claude")).toHaveCount(0);expect(await page.evaluate(()=>/page-secret|good-code/.test(document.documentElement.outerHTML))).toBe(false);
  });
});

test("HARNESS-SIGNIN-01 c: Codex's page is opened once by the window that pressed, only the address it waits for is taken in place of a browser that comes back, and a message goes right after with no reload",async({page})=>{
  await app(page,async({opened})=>{
    await pickHarness(page,"codex");await hook(page,"composer.input").fill("Check parser.js");const note=page.locator('[data-tb="composer.note"][data-tb-kind="models"]');await expect(note).toContainText("Codex is not ready.",{timeout:20_000});
    await openHarnesses(page);const popup=page.waitForEvent("popup");await main(page,"codex").click();await expect(await popup).toHaveTitle("The maker's page");expect(opened).toHaveLength(1);
    const wanted=new URL(opened[0]),back=new URL(wanted.searchParams.get("redirect_uri"));back.search=new URLSearchParams({code:"one-time",state:wanted.searchParams.get("state")});
    const field=hook(entry(page,"codex"),"job.code"),away=new URL(back);away.hostname="example.com";await expect(entry(page,"codex").getByText("Address your browser ended on")).toBeVisible();
    await field.fill(away.href);await field.press("Enter");await expect(hook(entry(page,"codex"),"job.notTaken")).toHaveText("This is not the address the sign-in waits for.");await expect(field).toHaveValue(away.href);await expect(line(page,"codex")).toHaveAttribute("data-tb-state","needs-you");
    await field.fill(back.href);await entry(page,"codex").getByRole("button",{name:"Send the address"}).click();await expect(line(page,"codex")).toHaveText("Signed in",{timeout:20_000});await expect(row(page,"codex")).toContainText("ChatGPT Plus");expect(opened).toHaveLength(1);
    await closeSettings(page);await expect(note).toHaveCount(0);await expect(hook(page,"composer.input")).toHaveValue("Check parser.js");await send(page,"Check parser.js");await expect(page.getByText("Checked.")).toBeVisible({timeout:20_000});
  },{scenario:{account:SIGNED_OUT,steps:[{say:"Checked."}]}});
});

test("HARNESS-SIGNIN-01: Use a code instead shows the code to type large with Copy beside its own page, and Cancel ends the sign-in and gives the keyboard back to the row",async({page})=>{
  await app(page,async({opened,release})=>{
    await openHarnesses(page);const first=page.waitForEvent("popup");await main(page,"codex").click();await first;const second=page.waitForEvent("popup");await hook(entry(page,"codex"),"harness.signIn.useCode").click();await second;
    expect(opened[1]).toBe("https://auth.openai.example/codex/device");const shown=hook(entry(page,"codex"),"job.show");await expect(shown).toHaveText("Type this code on the page: QZ4T-8KPWN");await expect(hook(entry(page,"codex"),"job.code")).toHaveCount(0);await expect(hook(entry(page,"codex"),"harness.signIn.useCode")).toHaveCount(0);
    expect(await shown.locator("strong").evaluate(code=>parseFloat(getComputedStyle(code).fontSize))).toBeGreaterThan(await shown.evaluate(words=>parseFloat(getComputedStyle(words).fontSize)));
    await hook(entry(page,"codex"),"job.copy").click();expect(await page.evaluate(()=>window.copied)).toEqual(["QZ4T-8KPWN"]);
    await hook(entry(page,"codex"),"job.cancel").focus();await page.keyboard.press("Enter");await expect(line(page,"codex")).toHaveText("Cancelled");await expect(row(page,"codex")).toHaveAttribute("data-tb-state","signed-out");await expect(row(page,"codex")).toBeFocused();
    await main(page,"codex").click();await hook(entry(page,"codex"),"harness.signIn.useCode").click();await expect(shown).toBeVisible();await release("code-typed");await expect(row(page,"codex")).toContainText("ChatGPT Plus",{timeout:20_000});
  },{scenario:{account:SIGNED_OUT}});
});

test("HARNESS-SIGNIN-01 b and LEDGER-HARN-14: a sign-in goes on once Settings is closed, one that is refused then is a notice with the reason that opens the row, and one that goes through interrupts nobody",async({page})=>{
  await app(page,async({signIns})=>{
    const notice=page.locator('[data-tb="notice"][data-tb-kind="job-failed"]');
    await openHarnesses(page);await main(page,"grok").click();await expect(line(page,"grok")).toHaveAttribute("data-tb-state","needs-you",{timeout:20_000});await closeSettings(page);await hook(page,"composer.input").fill("Meanwhile");await expect(notice).toHaveCount(0);
    await signIns.browser("grok");await expect(notice).toContainText("Not finished: Signing in to Grok Build.",{timeout:20_000});await expect(notice).toContainText("Error: this account has no access to Grok Build");
    await notice.getByRole("button",{name:"Open"}).click();await expect(row(page,"grok")).toHaveAttribute("aria-expanded","true");await expect(line(page,"grok")).toContainText("Could not sign in to Grok Build. Error: this account has no access to Grok Build");await expect(notice).toHaveCount(0);
    await signIns.set({});await main(page,"grok").click();await closeSettings(page);await expect(hook(page,"sidebar.harness")).toBeVisible();await expect.poll(async()=>(await signIns.account("grok"))?.email,{timeout:20_000}).toBe("new-grok@example.com");
    await openHarnesses(page);await expect(row(page,"grok")).toContainText("Signed in",{timeout:20_000});await expect(notice).toHaveCount(0);await expect(hook(page,"composer.input")).toHaveValue("Meanwhile");
  },{signs:{grok:{refuses:"Error: this account has no access to Grok Build"}}});
});

test("HARNESS-SIGNIN-01 e, HARNESS-KEPT-01 c and P-188: Sign out names the threads that work and that the terminal is signed out too, changes nothing when it is cancelled, and ends the turn and keeps the thread once it is agreed to",async({page})=>{
  await app(page,async()=>{
    await pickHarness(page,"codex");await send(page,"Check parser.js");await expect(page.getByText("Reading it.")).toBeVisible({timeout:20_000});await openHarnesses(page);await row(page,"codex").click();
    await expect(account(page,"codex")).toContainText("ChatGPT Pro 200");const out=hook(entry(page,"codex"),"harness.signOut"),dialog=hook(page,"dialog.signOut");await out.click();
    await expect(dialog).toContainText("Sign out of Codex?");await expect(dialog).toContainText("1 thread is working in it and is stopped.");await expect(dialog).toContainText("This signs Codex out in the terminal too.");await expect(dialog).toContainText("Its threads stay.");
    await page.keyboard.press("Escape");await expect(dialog).toHaveCount(0);await expect(out).toBeFocused();await expect(row(page,"codex")).toHaveAttribute("data-tb-state","ready");await expect(hook(page,"turn.working")).toHaveCount(1);
    // Another account asks the same way, as the one there is goes.
    await hook(entry(page,"codex"),"harness.otherAccount").click();await expect(dialog).toContainText("Use another account in Codex?");await expect(dialog).toContainText("1 thread is working in it and is stopped.");await hook(dialog,"dialog.cancel").click();
    await out.click();await hook(dialog,"dialog.confirm").click();await expect(row(page,"codex")).toHaveAttribute("data-tb-state","signed-out",{timeout:20_000});await expect(account(page,"codex")).toHaveCount(0);await expect(main(page,"codex")).toHaveText("Sign in");await expect(main(page,"codex")).toBeFocused();
    await closeSettings(page);await expect(hook(page,"turn.working")).toHaveCount(0);await expect(page.getByText("Reading it.")).toBeVisible();
  },{scenario:{scripts:{"Check parser.js":[{say:"Reading it."},{wait:"go"},{say:"Checked."}]}}});
});

test("HARNESS-SIGNIN-01 d, h: OpenCode's row reads its providers once Sign in is pressed, the connected ones first, a key adds a provider's models, a search narrows them, and Disconnect takes one away",async({page})=>{
  const server=await openCode1Accounts({connected:["opencode"],refuses:(_id,key)=>key==="bad-made-up-key"?`Rejected ${key}`:null});let up=Promise.withResolvers();
  try{
    await app(page,async()=>{
      await openHarnesses(page);await expect(row(page,"opencode")).toContainText("1 provider",{timeout:20_000}).catch(()=>{});await row(page,"opencode").click();await expect(hook(entry(page,"opencode"),"harness.plan")).toHaveText("OpenCode Zen");
      await page.route(/\/api\/agent-runtime-auth$/,async route=>{if(route.request().postDataJSON().action==="ways")await up.promise;await route.continue()});await hook(entry(page,"opencode"),"harness.signIn").click();
      const list=hook(entry(page,"opencode"),"harness.providers"),provider=id=>list.locator(`[data-tb="harness.provider"][data-tb-provider="${id}"]`);await expect(list).toHaveAttribute("data-tb-state","reading");await expect(list).toHaveText("Reading OpenCode's providers");up.resolve();
      await expect(list).toHaveAttribute("data-tb-state","listed");await expect(hook(list,"harness.provider").locator("span")).toHaveText(["OpenCode Zen","Acme Cloud","Anthropic","GitHub Copilot","OpenRouter"]);await expect(provider("opencode")).toHaveAttribute("data-tb-state","connected");
      const search=hook(list,"harness.provider.search");await search.fill("nobody");await expect(list).toContainText("No provider matches “nobody”.");await search.fill("router");await expect(hook(list,"harness.provider")).toHaveCount(1);await provider("openrouter").getByRole("button",{name:"OpenRouter"}).click();
      const key=hook(provider("openrouter"),"harness.provider.key");await expect(provider("openrouter")).toContainText("OpenCode keeps this key itself.");await expect(key).toHaveAttribute("type","password");await key.fill(" bad-made-up-key ");await key.press("Enter");
      await expect(line(page,"opencode")).toHaveText("Could not connect OpenRouter. Rejected",{timeout:20_000});await expect(key).toHaveValue("bad-made-up-key");await key.fill("or-made-up-key");await provider("openrouter").getByRole("button",{name:"Connect"}).click();
      await expect(provider("openrouter")).toHaveAttribute("data-tb-state","connected",{timeout:20_000});await expect(key).toHaveValue("");await expect(row(page,"opencode")).toContainText("2 providers");expect(server.kept.get("openrouter")).toBe("or-made-up-key");
      await hook(provider("openrouter"),"harness.provider.disconnect").click();await expect(provider("openrouter")).toHaveAttribute("data-tb-state","free",{timeout:20_000});await expect(row(page,"opencode")).toContainText("OpenCode Zen");
      // A way that asks for something first: what it asks for hangs on the answer before.
      await search.fill("");await provider("github-copilot").getByRole("button",{name:"GitHub Copilot"}).click();const way=hook(provider("github-copilot"),"harness.provider.way"),fields=hook(way,"harness.provider.field");await expect(fields).toHaveCount(1);await fields.first().click();await page.getByRole("option",{name:"GitHub Enterprise"}).or(page.getByRole("menuitemradio",{name:"GitHub Enterprise"})).first().click();
      await expect(fields).toHaveCount(2);await fields.nth(1).fill("acme.example");const popup=page.waitForEvent("popup");await way.getByRole("button",{name:"Login with GitHub Copilot"}).click();await popup;await expect(hook(provider("github-copilot"),"job.show")).toContainText("WDJB-MJHT");server.finish();
      await expect(provider("github-copilot")).toHaveAttribute("data-tb-state","connected",{timeout:20_000});expect(server.kept.get("asked").inputs).toEqual({deployment:"enterprise",enterpriseUrl:"acme.example"});
    },{npm:["opencode"],settings:{harnessesOff:["antigravity","claude","cursor","grok","muse"],agentRuntimeInstances:[{id:"opencode-default",kind:"opencode",displayName:"OpenCode",enabled:true,serverUrl:server.url,environment:{}}]},programs:{"opencode --version":said("1.18.4")}});
  }finally{up.resolve();await server.close()}
});

test("HARNESS-SIGNIN-01 i and LEDGER-HARN-13: Antigravity signed in from its row takes a message at once with its models and no reload, also when the person went on meanwhile",async({page})=>{
  test.setTimeout(120_000);const agent=pathToFileURL(fileURLToPath(new URL("../../tests/fixtures/antigravity-acp-agent.mjs",import.meta.url))).href;
  await app(page,async({root})=>{
    await openHarnesses(page);await expect(row(page,"antigravity")).toHaveAttribute("data-tb-state","signed-out");await main(page,"antigravity").click();await expect(line(page,"antigravity")).toHaveText(/^Finish signing in in your browser.*Cancel$/,{timeout:30_000});await expect(hook(entry(page,"antigravity"),"job.open")).toHaveCount(0);await expect(hook(entry(page,"antigravity"),"job.code")).toHaveCount(0);
    await closeSettings(page);await pickHarness(page,"antigravity");await hook(page,"composer.input").fill("Check the parser");await writeFile(join(root,"signed-in"),"");
    await expect(hook(page,"composer.model")).toContainText("Gemini Fixture Flash",{timeout:30_000});await send(page,"Check the parser");await expect(page.getByText("fixture reply")).toBeVisible({timeout:30_000});
    await openHarnesses(page);await expect(row(page,"antigravity")).toContainText("Ready");await expect(row(page,"antigravity")).toContainText("Signed in");await row(page,"antigravity").click();await expect(account(page,"antigravity")).toContainText("Antigravity takes one account at a time, so this one is signed out first.");
  },{settings:{harnessesOff:["claude","cursor","grok","muse","opencode"]},before:async({env,home,root})=>{
    // The place Trebell Code keeps its own copy in, with Node.js standing in for the program: it runs the file its first argument names.
    const current=join(home,"agent-runtimes","antigravity","current"),name=antigravityProgramName(process.platform);await mkdir(current,{recursive:true});await copyFile(process.execPath,join(current,name));await writeFile(join(current,"acp"),`import(${JSON.stringify(agent)});\n`);
    await writeFile(join(current,"install.json"),JSON.stringify({version:"1.6.2",binary:name}));await writeFile(join(root,"agy.json"),JSON.stringify({holdSignInUntil:join(root,"signed-in")}));env.TREBELL_AGY_SCENARIO=join(root,"agy.json");
  }});
});

test("HARNESS-SIGNIN-01 f and LEDGER-HARN-29: a Codex profile whose folder is under a user this computer does not have says so and starts nothing",async({page})=>{
  await app(page,async({opened})=>{
    await openHarnesses(page);await row(page,"codex").click();const profile=page.locator('[data-tb="harness.profile"][data-tb-profile="codex-work"]');await expect(profile).toHaveAttribute("data-tb-why","no-folder");await expect(profile).toContainText("The folder of this profile belongs to a user this computer does not have.");
    await expect(hook(profile,"harness.signIn.terminal")).toHaveCount(0);expect(opened).toEqual([]);
  },{settings:{agentRuntimeInstances:[{id:"codex-default",kind:"codex",displayName:"Codex",enabled:true,environment:{}},{id:"codex-work",kind:"codex",displayName:"Work",enabled:true,homePath:"~nobody-here/.codex",environment:{}}]}});
});

test("SETTINGS-ADDRESS-01, SETTINGS-PRIVATE-01 and P-234: while private details are covered an address has no Show, one that shows is covered again, and an account without an address shows its plan alone",async({page})=>{
  await app(page,async({api})=>{
    await openHarnesses(page);await row(page,"claude").click();await expect(account(page,"claude")).toContainText("Claude Team at Lovelace Ltd");await hook(address(page,"claude"),"settings.addressShow").click();await expect(address(page,"claude")).toContainText("ada@example.com");
    await section(page,"general").click();const covers=page.locator('[data-tb="settings.row"][data-tb-setting="general.private"]');await hook(covers,"settings.control").click();await expect.poll(async()=>(await api("/api/settings")).nextUi?.coverPrivate).toBe(true);
    await section(page,"harnesses").click();await row(page,"claude").click();await expect(address(page,"claude")).toHaveText("Address covered");await expect(hook(page,"settings.addressShow")).toHaveCount(0);
    await row(page,"grok").click();await expect(account(page,"grok")).toContainText("Signed in");await expect(address(page,"grok")).toHaveCount(0);
  },{accounts:{claude:{email:"ada@example.com",plan:"team",organization:"Lovelace Ltd"},grok:{email:"ada@example.com"}}});
});
