import { test, expect } from "@playwright/test";
import { codexWorld } from "../../tests/fixtures/codex-world.mjs";
import { providerWorld } from "../../tests/fixtures/provider-stand-in.mjs";
import { hook } from "./helpers.js";

// Your models in Settings (19-providers PROVIDER-OWN-01), with the settings and the lists of the GUI server's own. The providers are stand-ins, and
// so is Codex. What the server makes of a change is in tests/own-models.test.mjs.
const row=(page,id)=>page.locator(`[data-tb="settings.row"][data-tb-setting="${id}"]`),list=page=>row(page,"models.own"),form=page=>hook(list(page),"settings.form"),entry=(page,key)=>list(page).locator(`[data-tb="settings.entry"][data-tb-entry="${key}"]`),line=(page,key)=>entry(page,key).locator("> button[aria-expanded]");
const field=(page,name)=>form(page).locator(`[data-tb="settings.field"][data-tb-field="${name}"]`),wrong=(page,name)=>form(page).locator(`[data-tb="settings.fieldError"][data-tb-field="${name}"]`),says=page=>hook(form(page),"models.idSays"),save=page=>hook(form(page),"settings.formSave");
const listed=page=>list(page).locator('[data-tb="settings.entry"]').evaluateAll(all=>all.map(each=>each.dataset.tbEntry)),option=(page,value)=>page.locator(`[data-tb="settings.option"][data-tb-value="${value}"]`);
const picks=async page=>{await hook(page,"composer.model").click();const all=await hook(page,"composer.model.option").evaluateAll(options=>options.map(each=>each.innerText.split("\n")[0]));await page.keyboard.press("Escape");return all};
const open=async page=>{await page.keyboard.press("Control+,");await expect(hook(page,"modal.settings")).toHaveAttribute("data-tb-state","open");await page.locator('[data-tb="settings.section"][data-tb-section="models"]').click();await expect(list(page)).toBeVisible()};

async function app(page,run,{codex=null,...options}={}){
  const closes=[],posts=[];
  try{
    const w=codex?await codexWorld(close=>closes.push(close),codex):await providerWorld(close=>closes.push(close),{secrets:{openai:"openai-good"},...options}),url=codex?w.url():w.url;
    page.on("request",request=>{if(request.method()==="POST"&&/\/api\/own-models$/.test(request.url()))posts.push(request.postDataJSON())});
    const own=async()=>(await (await page.request.get(url+"/api/settings")).json()).customModels;
    await page.goto(url+"/next/");await expect(hook(page,"composer.input")).toBeVisible();await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");await run({...w,posts,own,url});
  }finally{for(const close of closes.reverse())await close()}
}

test("PROVIDER-OWN-01 b, e and f, LEDGER-SET-46: a model added by its ID and one a provider lists that got a name show in the composer's picker at once, each once, and go again with Undo to bring them back",async({page})=>{
  await app(page,async({posts,own})=>{
    await expect.poll(()=>picks(page)).toEqual(["GPT-6 Luna","GPT-6 Sol"]);await open(page);await expect(hook(list(page),"settings.empty")).toContainText("No models of your own yet.");
    await hook(list(page),"settings.add").click();await expect(hook(form(page),"models.ownOf")).toBeFocused();await expect(hook(form(page),"models.ownOf")).toHaveText("Trebell Native, OpenAI");await expect(hook(form(page),"models.ownThinking")).toHaveCount(0);
    await field(page,"id").fill("gpt-7-preview");await expect(says(page)).toHaveText("Trebell Code cannot check this ID. The first message tells whether OpenAI takes it.");await field(page,"name").fill("Next");await page.keyboard.press("Enter");
    await expect(form(page)).toHaveCount(0);await expect(line(page,"native:openai:gpt-7-preview")).toHaveText("Nextgpt-7-previewTrebell Native, OpenAI");await expect(entry(page,"native:openai:gpt-7-preview")).toHaveAttribute("data-tb-state","added");
    // One of the list is offered as its letters are typed, and needs a name to stand here.
    await hook(list(page),"settings.add").click();await field(page,"id").pressSequentially("luna");await expect(hook(page,"settings.suggestions").getByRole("option")).toHaveText(["GPT-6 Lunagpt-6-luna"]);await page.keyboard.press("ArrowDown");await page.keyboard.press("Enter");
    await expect(field(page,"id")).toHaveValue("gpt-6-luna");await expect(hook(page,"settings.suggestions")).toHaveCount(0);await expect(says(page)).toHaveText("OpenAI lists this model. Your name for it shows in its place.");await save(page).click();await expect(field(page,"name")).toBeFocused();expect(posts).toHaveLength(1);
    await page.keyboard.type("Luna");await hook(form(page),"models.ownPrice").click();await form(page).locator('[data-tb="models.priceField"][data-tb-field="newInput"]').fill("0,3");await save(page).click();await expect(line(page,"native:openai:gpt-6-luna")).toHaveText("Lunagpt-6-lunaTrebell Native, OpenAI$0.30 new input");await expect(entry(page,"native:openai:gpt-6-luna")).toHaveAttribute("data-tb-state","named");
    await page.keyboard.press("Escape");expect(await picks(page)).toEqual(["Luna","GPT-6 Sol","Next"]);
    // Removed, an added one goes whole, and a listed one goes from here and keeps its price.
    await open(page);await line(page,"native:openai:gpt-6-luna").click();await hook(form(page),"settings.remove").click();await expect.poll(()=>listed(page)).toEqual(["native:openai:gpt-7-preview"]);await expect(line(page,"native:openai:gpt-7-preview")).toBeFocused();
    expect((await own()).map(({id,name,inputPrice})=>[id,name,inputPrice])).toEqual([["gpt-7-preview","Next",null],["gpt-6-luna",null,.3]]);await expect(hook(page,"toast.undo")).toContainText("Model removed");await hook(page,"toast.undoButton").click();await expect(line(page,"native:openai:gpt-6-luna")).toContainText("Luna");
    await line(page,"native:openai:gpt-7-preview").click();await hook(form(page),"settings.remove").click();await expect.poll(()=>listed(page)).toEqual(["native:openai:gpt-6-luna"]);await page.keyboard.press("Escape");expect(await picks(page)).toEqual(["Luna","GPT-6 Sol"]);
  });
});

test("PROVIDER-OWN-01 a: a model added for Codex at Low is in Codex's open picker at once, and a message in it names its ID and that level until another level is picked",async({page})=>{
  await app(page,async({requests,own})=>{
    await hook(page,"start.harnessPicker").click();await page.locator('[data-tb="start.harness"][data-tb-harness="codex"]').click();await expect.poll(()=>picks(page)).toContain("gpt-6-astra");
    await open(page);await hook(list(page),"settings.add").click();await hook(form(page),"models.ownOf").click();await option(page,"codex").click();await field(page,"id").fill("gpt-6-luna-preview");await expect(says(page)).toHaveText("Trebell Code cannot check this ID. The first message tells whether Codex takes it.");await field(page,"name").fill("Luna preview");
    await hook(form(page),"models.ownThinking").click();expect(await hook(page,"settings.option").allInnerTexts()).toEqual(["Default","Minimal","Low","Medium","High","Extra high"]);await option(page,"low").click();await hook(form(page),"models.ownSpeed").click();expect(await hook(page,"settings.option").allInnerTexts()).toEqual(["Default","Standard","Fast"]);await page.keyboard.press("Escape");await save(page).click();
    await expect(line(page,"codex::gpt-6-luna-preview")).toHaveText("Luna previewgpt-6-luna-previewCodexLow");await page.keyboard.press("Escape");
    await hook(page,"composer.model").click();await hook(page,"composer.model.option").filter({hasText:"Luna preview"}).click();await expect(hook(page,"composer.thinking")).toContainText("Low");await hook(page,"composer.input").fill("Check parser.js");await page.keyboard.press("Enter");
    await expect.poll(async()=>(await requests("turn/start")).map(({params})=>[params.model,params.effort])).toEqual([["gpt-6-luna-preview","low"]]);expect((await own())[0]).toMatchObject({id:"gpt-6-luna-preview",name:"Luna preview",runtime:"codex",effort:"low",added:true});
  },{codex:{}});
});

test("PROVIDER-OWN-01 c and d, LEDGER-NATIVE-8: an OpenCode model without its provider is refused under its field, in view with room under it, by mouse and by keyboard, what was typed stays, and so is what is no price",async({page})=>{
  await page.setViewportSize({width:1100,height:460});
  await app(page,async({posts})=>{
    await open(page);await hook(list(page),"settings.add").click();await save(page).click();await expect(wrong(page,"id")).toHaveText("Type the model's ID.");await expect(field(page,"id")).toBeFocused();
    await hook(form(page),"models.ownOf").click();await option(page,"opencode").click();await field(page,"id").fill("sonnet");
    const seen=async()=>{const [box,view]=await Promise.all([wrong(page,"id").boundingBox(),hook(page,"modal.settings").boundingBox()]);return view.y+view.height-box.y-box.height};
    for(const press of [()=>save(page).click(),()=>field(page,"id").press("Enter")]){await save(page).scrollIntoViewIfNeeded();await press();await expect(wrong(page,"id")).toHaveText("An OpenCode model needs its provider in front, as in provider/model.");expect(await seen()).toBeGreaterThanOrEqual(15);await expect(field(page,"id")).toBeFocused();await expect(field(page,"id")).toHaveValue("sonnet")}
    await field(page,"id").fill("anthropic/sonnet");await expect(wrong(page,"id")).toHaveCount(0);await hook(form(page),"models.ownPrice").click();const input=form(page).locator('[data-tb="models.priceField"][data-tb-field="newInput"]');await input.fill("-1");await expect(wrong(page,"newInput")).toHaveText("A price is a number of 0 or more.");await page.keyboard.press("Enter");await expect(input).toBeFocused();expect(posts).toEqual([]);
    // A form that is half filled asks before Settings closes over it, and Escape in it leaves it at once.
    await hook(page,"modal.close").click();await expect(hook(page,"dialog.leave")).toBeVisible();await hook(page,"dialog.cancel").click();await expect(input).toHaveValue("-1");await input.focus();await page.keyboard.press("Escape");await expect(form(page)).toHaveCount(0);await expect(hook(list(page),"settings.add")).toBeFocused();expect(posts).toEqual([]);
  });
});

test("PROVIDER-OWN-01 e and g: a model saved in the classic UI stands here with its provider, a new form over one that is on the list changes that entry alone, and a save that fails says why and goes again",async({page})=>{
  const saved=[{id:"muse-spark-2",name:"muse-spark-2",runtime:"native",provider:"meta",effort:null,serviceTier:null,inputPrice:1,outputPrice:2}];
  await app(page,async({posts,own})=>{
    await open(page);await expect(line(page,"native:meta:muse-spark-2")).toHaveText("muse-spark-2Trebell Native, Meta$1.00 new input, $2.00 output");await hook(list(page),"settings.add").click();await hook(form(page),"models.ownOf").click();await option(page,"native:meta").click();
    await field(page,"id").fill("muse-spark-2");await expect(says(page)).toHaveText("This model is on your list already. Saving changes that entry.");await field(page,"name").fill("Spark");let broken=true;await page.route("**/api/own-models",route=>broken?route.fulfill({status:500,json:{error:"The disk is full."}}):route.continue());
    await save(page).click();await expect(hook(form(page),"settings.error")).toContainText("The disk is full.");await expect(field(page,"name")).toHaveValue("Spark");broken=false;await hook(form(page),"settings.retry").click();await expect(form(page)).toHaveCount(0);await expect(line(page,"native:meta:muse-spark-2")).toHaveText("Sparkmuse-spark-2Trebell Native, Meta$1.00 new input, $2.00 output");
    expect((await own()).map(({id,name,inputPrice,outputPrice})=>[id,name,inputPrice,outputPrice])).toEqual([["muse-spark-2","Spark",1,2]]);expect(posts.at(-1).fields).toEqual({name:"Spark"});
    // Another ID keeps the entry whole.
    await line(page,"native:meta:muse-spark-2").click();await field(page,"id").fill("muse-spark-2.1");await save(page).click();await expect(line(page,"native:meta:muse-spark-2.1")).toContainText("Spark");expect((await own()).map(({id,name,inputPrice})=>[id,name,inputPrice])).toEqual([["muse-spark-2.1","Spark",1]]);
  },{settings:{customModels:saved}});
});
