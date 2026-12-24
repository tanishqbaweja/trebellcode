import { test, expect } from "@playwright/test";
import { codexWorld } from "../../tests/fixtures/codex-world.mjs";
import { providerStandIn, providerWorld } from "../../tests/fixtures/provider-stand-in.mjs";
import { hook } from "./helpers.js";

// Settings' section Models (19-providers): Trebell Native's provider, the key of each provider and the models it opens. The page and its
// settings are the GUI server's own, every provider is a stand-in on this computer, and every key is made up.
const row=(page,id)=>page.locator(`[data-tb="settings.row"][data-tb-setting="${id}"]`),modal=page=>hook(page,"modal.settings"),input=page=>hook(page,"composer.input"),send=page=>hook(page,"composer.send");
const pick=page=>row(page,"models.provider").locator('[data-tb="settings.control"]'),options=page=>page.locator('[data-tb="settings.option"]');
/** A provider's key, in the row of the one that is picked or among the others. */
const key=(page,provider)=>page.locator(`[data-tb="settings.key"][data-tb-provider="${provider}"]`),field=(page,provider)=>hook(key(page,provider),"settings.keyField"),save=(page,provider)=>hook(key(page,provider),"settings.keySave");
const list=(page,provider)=>page.locator(`[data-tb="models.list"][data-tb-provider="${provider}"]`),items=(page,provider)=>hook(list(page,provider),"models.listItem"),others=page=>hook(page,"models.otherKeys");
const state=(locator,name)=>expect(locator).toHaveAttribute("data-tb-state",name);

async function app(page,run,options){
  const closes=[],asked=[];
  try{
    const w=await providerWorld(close=>closes.push(close),options);
    page.on("request",request=>{const {pathname,search}=new URL(request.url());if(pathname.startsWith("/api/"))asked.push({method:request.method(),url:pathname+search,body:request.method()==="POST"?request.postDataJSON():null})});
    const start=async()=>{await page.goto(w.url+"/next/");await expect(input(page)).toBeVisible();await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready")};
    await run({...w,asked,start,saves:provider=>asked.filter(({method,url,body})=>method==="POST"&&url==="/api/providers"&&(!provider||body.provider===provider)).map(({body})=>body)});
    // No key ever reaches the page again, and none stands on it.
    expect(await page.evaluate(()=>document.documentElement.outerHTML)).not.toMatch(/-good\b/);
  }finally{for(const close of closes.reverse())await close()}
}
const openModels=async page=>{await page.keyboard.press("Control+,");await page.locator('[data-tb="settings.section"][data-tb-section="models"]').click();await expect(row(page,"models.key")).toBeVisible()};

test("PROVIDER-CHOOSE-01 a and b, LEDGER-NATIVE-13, LEDGER-PERF-29: the nine providers stand in their order, each with how its key stands, and a pick is one request whose answer brings the key, the models and the app's own state",async({page})=>{
  await app(page,async({start,asked,saves,settings})=>{
    await start();await openModels(page);await expect(pick(page)).toHaveText("OpenAI API");await expect(hook(row(page,"models.provider"),"settings.takesEffect")).toHaveText("From the next thread");
    await pick(page).click();await expect(options(page)).toHaveText([/^OpenAI API\s*A key is saved$/,/^Anthropic API\s*A key is saved$/,/^Google Gemini API\s*From the variable GOOGLE_API_KEY$/,/^xAI API\s*No key saved$/,/^Meta Model API\s*No key saved$/,/^AgentRouter/,/^JustWorker\.icu/,/^HCNSec\.cn/,/^VyceAi/]);
    expect(await options(page).evaluateAll(all=>all.map(each=>each.dataset.tbKey))).toEqual(["saved","saved","variable","none","none","none","none","none","none"]);
    await expect(page.getByRole("group",{name:"Other services"})).toContainText("Not the makers of the models. Their prices and terms are their own.");await expect(page.getByRole("group",{name:"Other services"}).getByRole("menuitemradio")).toHaveCount(4);
    asked.length=0;await page.getByRole("menuitemradio",{name:/^Anthropic API/}).click();await expect(pick(page)).toBeFocused();await expect(pick(page)).toHaveText("Anthropic API");
    await expect(row(page,"models.key")).toContainText("Anthropic API key");await expect(row(page,"models.key")).toContainText("It goes to Anthropic and nowhere else.");await state(key(page,"anthropic"),"saved");
    await expect(list(page,"anthropic")).toHaveText("2 models with this key");await expect(hook(page,"sidebar.harness")).toContainText("Anthropic API");expect(saves()).toEqual([{provider:"anthropic",answer:"native"}]);
    await page.keyboard.press("Escape");await hook(page,"composer.model").click();await expect(hook(page,"composer.model.option")).toHaveText(["Claude Opus 5.5","Claude Haiku 5.5"]);
    expect(asked.filter(({url})=>/^\/api\/(models|bootstrap|settings)/.test(url)).map(({method,url})=>method+" "+url)).toEqual([]);expect((await settings()).modelProvider).toBe("anthropic");
  },{env:{GOOGLE_API_KEY:"gemini-good"},secrets:{openai:"openai-good",anthropic:"anthropic-good"}});
});

test("PROVIDER-CHOOSE-01 d, LEDGER-NATIVE-11: a pick that fails brings the provider before back and says why in the row, and nothing else is asked",async({page})=>{
  await app(page,async({start,asked,saves})=>{
    await start();await input(page).fill("Fix the parser");await openModels(page);await page.route("**/api/providers",route=>route.request().method()==="POST"?route.fulfill({status:500,json:{error:"The disk is full."}}):route.continue());asked.length=0;
    await pick(page).click();await page.getByRole("menuitemradio",{name:/^xAI API/}).click();await expect(hook(row(page,"models.provider"),"settings.error")).toContainText("Could not save this. The disk is full.");await expect(pick(page)).toHaveText("OpenAI API");
    await expect(row(page,"models.key")).toContainText("OpenAI API key");await expect(hook(page,"sidebar.harness")).toContainText("OpenAI API");await page.waitForTimeout(200);expect(asked).toHaveLength(1);
    await page.unroute("**/api/providers");await hook(row(page,"models.provider"),"settings.retry").click();await expect(pick(page)).toHaveText("xAI API");await expect(hook(row(page,"models.provider"),"settings.error")).toHaveCount(0);expect(saves()).toHaveLength(2);
    await page.keyboard.press("Escape");await expect(input(page)).toHaveValue("Fix the parser");
  },{secrets:{openai:"openai-good"}});
});

test("PROVIDER-KEY-01 a and b, SETTINGS-KEY-01 a, SETTINGS-WINDOW-01 g, LEDGER-NATIVE-2, LEDGER-NATIVE-3: a key that is refused stays in its field with the provider's words, the right one is saved, and the draft that waited for it can be sent with no reload",async({page})=>{
  await app(page,async({start,kept,standIn,asked})=>{
    await start();await input(page).fill("Fix the parser");await expect(send(page)).not.toHaveAttribute("data-tb-state","ready");const notice=page.locator('[data-tb="notice"][data-tb-kind="native-key"]');
    await notice.getByRole("button").click();await expect(row(page,"models.key")).toHaveAttribute("data-tb-marked","true");await expect(field(page,"xai")).toBeFocused();await state(key(page,"xai"),"none");await expect(key(page,"xai")).toContainText("No key saved");
    await page.keyboard.type("xai-wrong");await state(key(page,"xai"),"typed");await page.keyboard.press("Enter");await state(key(page,"xai"),"refused");await expect(key(page,"xai")).toContainText("xAI refused this key. invalid x-api-key");await expect(key(page,"xai")).not.toContainText("goes on working");
    await expect(field(page,"xai")).toHaveValue("xai-wrong");await expect(field(page,"xai")).toBeFocused();expect(standIn.of("xai").map(({what,key:sent})=>[what,sent])).toEqual([["list","xai-wrong"]]);expect(await kept()).toEqual({});
    // Once Settings was closed the reason is still there, and the typed key is not.
    await page.keyboard.press("Escape");await expect(field(page,"xai")).toHaveValue("");await page.keyboard.press("Escape");await expect(modal(page)).toHaveCount(0);await notice.getByRole("button").click();await state(key(page,"xai"),"refused");await expect(key(page,"xai")).toContainText("xAI refused this key. invalid x-api-key");await expect(field(page,"xai")).toHaveValue("");
    // The right one reads Testing alone.
    let answer;standIn.answers.xai=()=>new Promise(resolve=>{answer=()=>resolve(null)});await field(page,"xai").fill("xai-good");await page.keyboard.press("Enter");await state(key(page,"xai"),"testing");await expect(key(page,"xai")).toContainText("Testing");await expect(key(page,"xai")).not.toContainText("refused");asked.length=0;
    await expect.poll(()=>typeof answer).toBe("function");delete standIn.answers.xai;answer();await state(key(page,"xai"),"saved");await expect(key(page,"xai")).toContainText("A key is saved");await expect(hook(key(page,"xai"),"settings.keyTest")).toBeFocused();await expect(list(page,"xai")).toHaveText("2 models with this key");
    expect(await kept()).toEqual({xai:"xai-good"});await expect(notice).toHaveCount(0);await page.keyboard.press("Escape");await expect(send(page)).toHaveAttribute("data-tb-state",/ready|choose/);
    expect(asked.filter(({url})=>/^\/api\/(models|bootstrap)/.test(url))).toEqual([]);
    // Without the key no message goes. The question says so first.
    await openModels(page);await hook(key(page,"xai"),"settings.keyRemove").click();const ask=page.locator('[data-tb="dialog.removeKey"][data-tb-provider="xai"]');await expect(ask).toContainText("Remove the xAI API key?");await expect(ask).toContainText("Threads of Trebell Native on xAI take no message until there is a key again.");
    await expect(hook(ask,"dialog.cancel")).toBeFocused();await page.keyboard.press("Escape");await expect(hook(key(page,"xai"),"settings.keyRemove")).toBeFocused();await state(key(page,"xai"),"saved");await page.keyboard.press("Enter");await hook(ask,"dialog.confirm").click();
    await state(key(page,"xai"),"none");await expect(key(page,"xai")).toContainText("No key saved");await expect(field(page,"xai")).toBeFocused();await expect(list(page,"xai")).toHaveCount(0);expect(await kept()).toEqual({});await page.keyboard.press("Escape");await expect(notice).toBeVisible();await expect(send(page)).not.toHaveAttribute("data-tb-state","ready");
  },{settings:{modelProvider:"xai"}});
});

test("SETTINGS-KEY-01 b, PROVIDER-KEY-01 d, LEDGER-NATIVE-4: one press sends a key once, and another key sent meanwhile goes after its answer and is the one that is kept",async({page})=>{
  const standIn=providerStandIn({keys:{openai:["openai-one","openai-two"]}});
  await app(page,async({start,kept,saves})=>{
    await start();await openModels(page);const waits=[];standIn.answers.openai=()=>new Promise(resolve=>waits.push(()=>resolve(null)));
    // Enter held for a second, and a double click on Save.
    await field(page,"openai").fill("  openai-one ");await page.keyboard.down("Enter");for(let at=0;at<12;at++){await page.waitForTimeout(40);await page.keyboard.down("Enter")}await page.keyboard.up("Enter");await state(key(page,"openai"),"testing");await save(page,"openai").dblclick();
    await expect.poll(()=>waits.length).toBe(1);await page.waitForTimeout(100);expect(saves().map(({apiKey})=>apiKey)).toEqual(["openai-one"]);
    await field(page,"openai").fill("openai-two");await page.keyboard.press("Enter");await page.keyboard.press("Enter");await page.waitForTimeout(100);expect(waits).toHaveLength(1);
    waits[0]();await expect.poll(()=>waits.length).toBe(2);await state(key(page,"openai"),"testing");waits[1]();await state(key(page,"openai"),"saved");expect(saves().map(({apiKey})=>apiKey)).toEqual(["openai-one","openai-two"]);expect(await kept()).toEqual({openai:"openai-two"});
  },{standIn});
});

test("PROVIDER-KEY-01 c, SETTINGS-KEY-01 a: while a key is in use another is tried beside it, and one that is refused or cannot be tested leaves it in use",async({page})=>{
  await app(page,async({start,kept,standIn})=>{
    await start();await openModels(page);await hook(key(page,"openai"),"settings.keyReplace").click();await expect(field(page,"openai")).toBeFocused();await expect(key(page,"openai")).toContainText("A key is saved");
    await page.keyboard.press("Escape");await expect(field(page,"openai")).toHaveCount(0);await expect(hook(key(page,"openai"),"settings.keyReplace")).toBeFocused();await page.keyboard.press("Enter");
    await page.keyboard.type("openai-wrong");await page.keyboard.press("Enter");await state(key(page,"openai"),"refused");await expect(key(page,"openai")).toContainText("OpenAI refused this key. invalid x-api-key The key saved before goes on working.");await expect(field(page,"openai")).toHaveValue("openai-wrong");
    standIn.answers.openai=()=>standIn.json({error:{message:"The server is busy."}},503);await field(page,"openai").fill("openai-good");await save(page,"openai").click();await state(key(page,"openai"),"untested");await expect(key(page,"openai")).toContainText("Could not test this key, so it was not saved. The server is busy.");
    delete standIn.answers.openai;await hook(key(page,"openai"),"settings.retry").click();await state(key(page,"openai"),"saved");expect(await kept()).toEqual({openai:"openai-good"});
    // Test asks again with the one in use.
    await hook(key(page,"openai"),"settings.keyTest").click();await expect(key(page,"openai")).toContainText("It works.");standIn.answers.openai=()=>standIn.json({error:{message:"This key was revoked."}},401);await hook(key(page,"openai"),"settings.keyTest").click();
    await state(key(page,"openai"),"refused");await expect(key(page,"openai")).toContainText("OpenAI refused this key. This key was revoked.");await expect(key(page,"openai")).toContainText("A key is saved");expect(await kept()).toEqual({openai:"openai-good"});
    standIn.answers.openai=()=>standIn.json({error:{message:"Try later."}},503);await hook(key(page,"openai"),"settings.keyTest").click();await state(key(page,"openai"),"untested");await expect(key(page,"openai")).toContainText("Could not test this key now. Try later.");
    delete standIn.answers.openai;await hook(key(page,"openai"),"settings.retry").click();await state(key(page,"openai"),"saved");
  },{secrets:{openai:"openai-earlier"}});
});

test("SETTINGS-KEY-01 c, SETTINGS-SAVE-01: a key file that cannot be read is named with what to do, and no key is sent",async({page})=>{
  await app(page,async({start,home,saves})=>{
    await start();await openModels(page);await state(key(page,"openai"),"unreadable");await expect(key(page,"openai")).toContainText("provider-secrets.json");await expect(key(page,"openai")).toContainText("Fix or remove that file, then restart Trebell Code.");expect(home).toBeTruthy();
    await expect(field(page,"openai")).toHaveAttribute("aria-disabled","true");await save(page,"openai").focus();await page.keyboard.press("Enter");await page.waitForTimeout(150);expect(saves()).toEqual([]);
  },{secrets:"{ not json"});
});

test("SETTINGS-WINDOW-01 e, SETTINGS-KEY-01: a typed key stays while another section shows, and Settings asks before it closes with one",async({page})=>{
  await app(page,async({start,saves})=>{
    await start();await openModels(page);await field(page,"openai").fill("openai-half");await page.locator('[data-tb="settings.section"][data-tb-section="general"]').click();await expect(row(page,"general.clock")).toBeVisible();
    await hook(page,"modal.close").click();const ask=hook(page,"dialog.leave");await expect(ask).toContainText("Leave without saving?");await expect(ask).toContainText("What you typed is not saved yet.");await expect(hook(ask,"dialog.cancel")).toHaveText("Keep editing");await expect(hook(ask,"dialog.cancel")).toBeFocused();
    await page.keyboard.press("Enter");await expect(ask).toHaveCount(0);await expect(field(page,"openai")).toHaveValue("openai-half");await expect(field(page,"openai")).toBeFocused();
    await page.mouse.click(4,4);await hook(ask,"dialog.confirm").click();await expect(modal(page)).toHaveCount(0);await openModels(page);await expect(field(page,"openai")).toHaveValue("");await page.keyboard.press("Escape");await expect(modal(page)).toHaveCount(0);expect(saves()).toEqual([]);
  });
});

test("PROVIDER-KEY-01, PROVIDER-KEY-01 e and f, LEDGER-NATIVE-6: every other provider has a key of its own, a variable's is named and cannot be removed, and a service with no list keeps a key until its first use",async({page})=>{
  const standIn=providerStandIn({keys:{meta:["meta-other"]}});standIn.answers.hcnsec=()=>standIn.json({error:"not found"},404);
  await app(page,async({start,kept,saves,settings})=>{
    await start();await openModels(page);await expect(others(page)).toHaveAttribute("aria-expanded","false");await expect(others(page)).toHaveAttribute("data-tb-count","1");await expect(others(page)).toHaveText("Keys of other providers1 saved");await others(page).click();
    await expect(page.locator('[data-tb="settings.key"]')).toHaveCount(9);await expect(modal(page)).toContainText("With a key of its own, a provider's models can be picked in any thread of Trebell Native.");await state(key(page,"anthropic"),"saved");await state(key(page,"gemini"),"none");
    await state(key(page,"meta"),"variable");await expect(key(page,"meta")).toContainText("From the variable META_API_KEY");await expect(hook(key(page,"meta"),"settings.keyRemove")).toHaveCount(0);
    await hook(key(page,"meta"),"settings.keyReplace").click();await page.keyboard.type("meta-other");await page.keyboard.press("Enter");await state(key(page,"meta"),"saved");await expect(others(page)).toHaveAttribute("data-tb-count","2");await expect(list(page,"meta")).toHaveText("1 model with this key");
    await hook(key(page,"meta"),"settings.keyRemove").click();const ask=hook(page,"dialog.removeKey");await expect(ask.locator("p")).toHaveText(["The key from the variable META_API_KEY is used then."]);await hook(ask,"dialog.confirm").click();await state(key(page,"meta"),"variable");
    await field(page,"hcnsec").fill("hcnsec-any");await page.keyboard.press("Enter");await state(key(page,"hcnsec"),"untested");await expect(key(page,"hcnsec")).toContainText("A key is saved");await expect(key(page,"hcnsec")).toContainText("It cannot be tested here. The first use tells whether it works.");
    await expect(list(page,"hcnsec")).toHaveText("HCNSec.cn offers one model here: glm-5.3");expect(await kept()).toEqual({anthropic:"anthropic-good",hcnsec:"hcnsec-any"});expect((await settings()).modelProvider).toBe("openai");
    expect(saves().every(body=>body.select===false)).toBe(true);
  },{standIn,env:{META_API_KEY:"meta-good"},secrets:{anthropic:"anthropic-good"}});
});

test("PROVIDER-MODELS-01 a, b and e, LEDGER-NATIVE-7, LEDGER-NATIVE-14: the models a key opens are counted and listed newest first with what they take, and a list that cannot be read again stays",async({page})=>{
  const day=86_400,now=Math.floor(Date.now()/1000);
  await app(page,async({start,standIn})=>{
    await start();await openModels(page);await expect(list(page,"openai")).toHaveText("1 model with this key");await list(page,"openai").getByRole("button").click();await expect(items(page,"openai")).toHaveText([/gpt-6-luna.*Default/]);
    await pick(page).click();await page.getByRole("menuitemradio",{name:/^xAI API/}).click();await expect(list(page,"xai")).toHaveText("3 models with this key");await list(page,"xai").getByRole("button").click();
    await expect(items(page,"xai")).toHaveText([/^grok-4\.7\s*256k context\s*Low to Extra high$/,/^grok-4\.5\s*Low to High$/,/^My Grok\s*Yours\s*grok-mine/]);await expect(hook(page,"settings.readAt")).toHaveText(/^Read at \d/);
    standIn.answers.xai=()=>standIn.json({error:"Overloaded."},503);await hook(page,"settings.refresh").click();const failed=hook(list(page,"xai"),"settings.readFailed");await expect(failed).toContainText("Could not read the models of xAI.");await expect(failed).toContainText("Overloaded.");await expect(items(page,"xai")).toHaveCount(3);await expect(hook(page,"settings.refresh")).toBeFocused();
    delete standIn.answers.xai;await hook(failed,"settings.retry").click();await expect(failed).toHaveCount(0);await expect(items(page,"xai")).toHaveCount(3);
  },{secrets:{openai:"openai-good",xai:"xai-good"},settings:{customModels:[{id:"grok-mine",name:"My Grok",runtime:"native",provider:"xai"}]},standIn:providerStandIn({lists:{xai:[{id:"grok-4.5",created:1780000000,capabilities:{reasoning_effort:["low","medium","high"]}},{id:"grok-4.7",created:1789000000,context_length:256_000,capabilities:{reasoning_effort:["low","medium","high","xhigh"]}}],openai:[{id:"gpt-6-luna",created:now-30*day},{id:"text-embedding-4",created:now-day},{id:"gpt-6-old",created:now-90*day,shutdown_date:new Date((now-day)*1000).toISOString().slice(0,10)}]}})});
});

test("PROVIDER-KEY-01, WIRE-HARNESS-01: a provider picked and a key saved in another window show here with no reload, and what this window asks for itself it reads from the answer alone",async({page})=>{
  await app(page,async({start,provider,asked})=>{
    await start();await openModels(page);await state(key(page,"openai"),"none");await expect(hook(page,"notice").filter({hasText:"Trebell Native has no API key"})).toHaveCount(1);
    await provider({provider:"openai",apiKey:"openai-good",select:false});await state(key(page,"openai"),"saved");await expect(list(page,"openai")).toHaveText("2 models with this key");await expect(hook(page,"notice")).toHaveCount(0);
    await provider({provider:"anthropic"});await expect(pick(page)).toHaveText("Anthropic API");await expect(row(page,"models.key")).toContainText("Anthropic API key");await state(key(page,"anthropic"),"saved");await expect(hook(page,"sidebar.harness")).toContainText("Anthropic API");
    await expect(list(page,"anthropic")).toHaveText("2 models with this key");await page.waitForTimeout(300);asked.length=0;
    await hook(key(page,"anthropic"),"settings.keyRemove").click();await hook(page,"dialog.removeKey").locator('[data-tb="dialog.confirm"]').click();await state(key(page,"anthropic"),"none");await page.waitForTimeout(400);
    // The question reads how many threads work on the key now. The answer to its removal says everything else.
    expect(asked.map(({method,url})=>method+" "+url)).toEqual(["GET /api/providers","POST /api/providers"]);
  },{secrets:{anthropic:"anthropic-good"}});
});

test("PROVIDER-KEY-01 g: a key says who stands on it beside Trebell Native, the question before it goes names them and the threads that work on it now, Cancel changes nothing and Remove stops them",async({page})=>{
  const closes=[],standIn=providerStandIn(),profile=(kind,more={})=>({id:kind+"-default",kind,displayName:kind,enabled:true,...more});
  try{
    const w=await codexWorld(close=>closes.push(close),{steps:[{say:"Reading it."},{wait:"never"}]},{settings:{agentRuntimeInstances:[profile("native"),profile("codex"),profile("codex",{id:"codex-work",displayName:"Work",auth:"api-key"})]},options:{fetchFn:standIn.fetchFn}});
    await w.api("/api/providers",{provider:"openai",apiKey:"openai-good",select:false,answer:"native"});await page.goto(w.url()+"/next/");await expect(input(page)).toBeVisible();await openModels(page);
    await expect(hook(row(page,"models.key"),"models.keyUsedBy")).toHaveText("Also used by Codex, Work.");const window=await w.open(),sent=await w.send(window,w.draft("one",w.project,{profile:"codex-work"}));expect(sent.error).toBeUndefined();
    const ask=hook(page,"dialog.removeKey"),remove=hook(key(page,"openai"),"settings.keyRemove");await remove.click();
    await expect(ask.locator("p")).toHaveText(["Threads of Trebell Native on OpenAI take no message until there is a key again.","No message goes to Codex, Work until there is a key again.","1 thread is working on this key and is stopped."]);
    await hook(ask,"dialog.cancel").click();await expect(ask).toHaveCount(0);await state(key(page,"openai"),"saved");await page.waitForTimeout(200);expect(window.frames.some(frame=>frame.method==="turn/completed")).toBe(false);
    await remove.click();await hook(ask,"dialog.confirm").click();await state(key(page,"openai"),"none");expect((await w.ended(window,sent.turnId)).status).not.toBe("completed");
  }finally{for(const close of closes.reverse())await close()}
});

test("PROVIDER-CHOOSE-01 g, LEDGER-NATIVE-10: among the harnesses Trebell Native is part of Trebell Code, names the provider it calls and how that one's key stands, and leads to it",async({page})=>{
  await app(page,async({start,provider,standIn})=>{
    await start();await page.keyboard.press("Control+,");await page.locator('[data-tb="settings.section"][data-tb-section="harnesses"]').click();const native=page.locator('[data-tb-setting="harnesses.native"]');
    await expect(hook(page,"harness.row").first()).toHaveAttribute("data-tb-harness","native");await expect(hook(native,"harness.row")).toHaveAttribute("data-tb-state","ready");await expect(native).toContainText("Anthropic API");await hook(native,"harness.row").click();
    await expect(native).toContainText("Trebell Native is part of Trebell Code. It calls Anthropic API.");await expect(hook(native,"harness.profile")).toHaveCount(0);await expect(native).not.toContainText("Sign in");
    standIn.answers.anthropic=()=>standIn.json({error:{message:"This key was revoked."}},401);await provider({provider:"anthropic",test:true});await expect(hook(native,"harness.row")).toHaveAttribute("data-tb-state","key-refused");await expect(native).toContainText("This key was revoked.");
    await hook(native,"harness.main").click();await expect(row(page,"models.provider")).toHaveAttribute("data-tb-marked","true");await expect(pick(page)).toBeFocused();await state(key(page,"anthropic"),"refused");await expect(key(page,"anthropic")).toContainText("Anthropic refused this key. This key was revoked.");
  },{settings:{modelProvider:"anthropic"},secrets:{anthropic:"anthropic-good"}});
});

test("SETTINGS-ERROR-01: until the providers were read nothing says so but one line after a moment, and a read that fails says why with Retry",async({page})=>{
  await app(page,async({start})=>{
    let fail=true;await page.route("**/api/providers",async route=>{if(!fail)return route.continue();await new Promise(resolve=>setTimeout(resolve,400));return route.fulfill({status:500,json:{error:"Out of memory."}})});
    await start();await page.keyboard.press("Control+,");await page.locator('[data-tb="settings.section"][data-tb-section="models"]').click();await expect(hook(page,"settings.reading")).toHaveText("Reading your providers and models");await expect(page.locator('[data-tb="settings.key"]')).toHaveCount(0);
    const failed=hook(page,"settings.readFailed"),retry=hook(failed,"settings.retry");await expect(failed).toContainText("Could not read the providers. Out of memory.");
    // Retry keeps the keyboard while it reads, a second failure is said as one, and once the read worked the keyboard is in the section.
    await retry.focus();await page.keyboard.press("Enter");await page.waitForTimeout(100);await expect(retry).toBeFocused();await expect(failed).toContainText("Still could not read this. Out of memory.");await expect(retry).toBeFocused();
    fail=false;await page.keyboard.press("Enter");await expect(failed).toHaveCount(0);await expect(key(page,"openai")).toBeVisible();await expect(hook(page,"settings.refresh")).toBeFocused();
  });
});
