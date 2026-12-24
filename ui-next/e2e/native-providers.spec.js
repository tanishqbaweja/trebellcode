import { test, expect } from "@playwright/test";
import { providerStandIn, providerWorld } from "../../tests/fixtures/provider-stand-in.mjs";
import { hook } from "./helpers.js";

// Trebell Native's composer where several providers have a key (19-providers, 04-composer): whose models it lists, how a thread or a draft goes
// to another provider, and where Configure leads. The page is the GUI server's own, every provider is a stand-in on this computer, and every
// key is made up. No turn goes to OpenAI, whose turns take a way of their own that no stand-in plays.
const input=page=>hook(page,"composer.input"),send=page=>hook(page,"composer.send"),picker=page=>hook(page,"composer.model"),models=page=>hook(page,"composer.model.option");
const line=(page,provider)=>page.locator(`[data-tb="composer.model.provider"][data-tb-provider="${provider}"]`),list=page=>page.locator('[data-tb-layer="picker"]');
const row=(page,id)=>page.locator(`[data-tb="settings.row"][data-tb-setting="${id}"]`),modal=page=>hook(page,"modal.settings"),field=(page,provider)=>page.locator(`[data-tb="settings.key"][data-tb-provider="${provider}"] [data-tb="settings.keyField"]`);
const note=page=>page.locator('[data-tb="composer.note"][data-tb-kind="models"]'),keyNotice=page=>page.locator('[data-tb="notice"][data-tb-kind="native-key"]');
const OPUS="Claude Opus 5.5",SECRETS={openai:"openai-good",anthropic:"anthropic-good",xai:"xai-good"};

async function app(page,run,{settings={modelProvider:"anthropic"},secrets=SECRETS,...options}={}){
  const closes=[];
  try{
    const w=await providerWorld(close=>closes.push(close),{settings,secrets,...options}),turns=()=>w.standIn.asked.filter(({what})=>what==="turn").map(({provider,body})=>[provider,body.model]);
    const start=async()=>{await page.goto(w.url+"/next/");await expect(input(page)).toBeVisible();await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready")};
    await run({...w,start,turns});
  }finally{for(const close of closes.reverse())await close()}
}
const pickModel=async(page,name)=>{await picker(page).click();await models(page).filter({hasText:name}).click()};
/** Sends and waits until the reply is there and the composer takes the next message. */
const say=async(page,words)=>{
  await input(page).fill(words);await expect(send(page)).toHaveAttribute("data-tb-state","ready");await input(page).press("Enter");
  await expect(page.locator('[data-tb="turn.item"][data-tb-kind="userMessage"]').last()).toHaveText(words);await expect(page.locator('[data-tb="turn.item"][data-tb-phase="final"]').last()).toHaveText("Done.");await expect(hook(page,"turn.stop")).toHaveCount(0);await expect(send(page)).toHaveAttribute("data-tb-reason","empty");
};

test("PROVIDER-MODELS-01 d and e, COMPOSER-MODEL-01, WIRE-SUBMIT-01: the picker has the models of the provider in use and a closed line for each other one with a key, which is asked only as its line opens, and a model picked there takes the thread to that provider",async({page})=>{
  const standIn=providerStandIn();
  await app(page,async({start,turns})=>{
    await start();await pickModel(page,OPUS);await say(page,"Hello.");expect(turns()).toEqual([["anthropic","claude-opus-5-5"]]);
    await picker(page).click();await expect(list(page).getByRole("group",{name:"Anthropic"}).getByRole("menuitemradio")).toHaveText([OPUS,"Claude Haiku 5.5"]);await expect(hook(page,"composer.model.provider")).toHaveText(["OpenAI","xAI"]);
    await expect(line(page,"xai")).toHaveAttribute("data-tb-state","closed");await expect(line(page,"xai")).toHaveAttribute("aria-expanded","false");await expect(line(page,"gemini")).toHaveCount(0);expect(standIn.of("xai")).toEqual([]);expect(standIn.of("openai")).toEqual([]);
    // Its list fails first. The line says why with Retry, and the models in use can still be picked.
    let release;standIn.answers.xai=()=>new Promise(resolve=>{release=()=>resolve(standIn.json({error:"Overloaded."},503))});await page.keyboard.press("End");await expect(line(page,"xai")).toBeFocused();await page.keyboard.press("ArrowRight");
    await expect(line(page,"xai")).toHaveAttribute("data-tb-state","reading");await expect(line(page,"xai")).toContainText("Reading the models of xAI");await expect.poll(()=>typeof release).toBe("function");release();
    await expect(line(page,"xai")).toHaveAttribute("data-tb-state","failed");await expect(line(page,"xai")).toContainText("Could not read the models of xAI.");await expect(line(page,"xai")).toContainText("Overloaded.");await expect(models(page)).toHaveCount(2);await expect(models(page).first()).toBeVisible();
    delete standIn.answers.xai;await page.keyboard.press("ArrowDown");await expect(hook(page,"composer.model.retry")).toBeFocused();await page.keyboard.press("Enter");await expect(line(page,"xai")).toHaveAttribute("data-tb-state","open");await expect(line(page,"xai")).toBeFocused();
    await expect(models(page)).toHaveText([OPUS,"Claude Haiku 5.5","grok-4.7","grok-4.5"]);await page.keyboard.press("ArrowDown");await page.keyboard.press("ArrowLeft");await expect(line(page,"xai")).toBeFocused();await expect(line(page,"xai")).toHaveAttribute("aria-expanded","false");await expect(models(page)).toHaveCount(2);
    await page.keyboard.press("ArrowRight");await expect(models(page)).toHaveCount(4);const box=await list(page).boundingBox();expect(box.y).toBeGreaterThanOrEqual(0);expect(box.y+box.height).toBeLessThanOrEqual(page.viewportSize().height);
    await models(page).filter({hasText:"grok-4.7"}).click();await expect(input(page)).toBeFocused();await expect(picker(page)).toContainText("Trebell Native, grok-4.7");await say(page,"And now?");expect(turns()).toEqual([["anthropic","claude-opus-5-5"],["xai","grok-4.7"]]);
    // From then on it is a thread of xAI's, after a reload too.
    for(const again of [false,true]){
      if(again){await page.reload();await expect(input(page)).toBeVisible()}
      await expect(picker(page)).toContainText("grok-4.7");await picker(page).click();await expect(list(page).getByRole("group",{name:"xAI"}).getByRole("menuitemradio")).toHaveText(["grok-4.7","grok-4.5"]);await expect(hook(page,"composer.model.provider")).toHaveText(["OpenAI","Anthropic"]);await page.keyboard.press("Escape");
    }
    await say(page,"Go on.");expect(turns().at(-1)).toEqual(["xai","grok-4.7"]);
  },{standIn});
});

test("PROVIDER-CHOOSE-01 c and e: a thread keeps its provider, its model and what is typed in it when another provider is picked in Settings, and follows a message another window sends to another provider",async({page})=>{
  await app(page,async({start,turns,open,send:sendAs,settings})=>{
    await start();await pickModel(page,OPUS);await say(page,"Hello.");await input(page).fill("Half a thought");const threadId=new URL(page.url()).pathname.split("/").at(-1);
    await page.keyboard.press("Control+,");await page.locator('[data-tb="settings.section"][data-tb-section="models"]').click();await row(page,"models.provider").locator('[data-tb="settings.control"]').click();await page.getByRole("menuitemradio",{name:/^xAI API/}).click();await expect.poll(async()=>(await settings()).modelProvider).toBe("xai");
    await page.keyboard.press("Escape");await expect(modal(page)).toHaveCount(0);await expect(picker(page)).toContainText(OPUS);await expect(input(page)).toHaveValue("Half a thought");await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id",threadId);
    await say(page,"Go on.");expect(turns()).toEqual([["anthropic","claude-opus-5-5"],["anthropic","claude-opus-5-5"]]);
    // The page has no pick of its own for the thread after a reload, so it goes by the thread.
    await page.reload();await expect(picker(page)).toContainText(OPUS);const other=await open(),sent=await sendAs(other,"elsewhere",{threadId},{model:"grok-4.5",provider:"xai"});expect(sent.error).toBeUndefined();
    await expect(picker(page)).toContainText("grok-4.5");await picker(page).click();await expect(list(page).getByRole("group",{name:"xAI"}).getByRole("menuitemradio",{checked:true})).toHaveText("grok-4.5");
  });
});

test("PROVIDER-START-01, WIRE-COEXIST-01: a new draft of Trebell Native starts with the provider and the model used last, until another provider is picked in Settings",async({page})=>{
  await app(page,async({start,provider,standIn})=>{
    await start();await picker(page).click();await line(page,"xai").click();await models(page).filter({hasText:"grok-4.5"}).click();await expect(picker(page)).toContainText("grok-4.5");await say(page,"Hello.");
    const kept=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("trebell-next:composer")));expect(await kept()).toMatchObject({lastModel:{"native:xai":"grok-4.5"},lastNative:{provider:"xai",picked:"anthropic"}});
    await page.goto(new URL("/next/",page.url()).href);await expect(picker(page)).toContainText("grok-4.5");await provider({provider:"openai"});await expect(picker(page)).toContainText("gpt-6-luna");expect(standIn.of("openai","turn")).toEqual([]);
    // A key saved in another window has its line the next time the list opens.
    await picker(page).click();await expect(line(page,"meta")).toHaveCount(0);await page.keyboard.press("Escape");await provider({provider:"meta",apiKey:"meta-good",select:false});await picker(page).click();await expect(line(page,"meta")).toHaveText("Meta");await page.keyboard.press("Escape");
    // One whose key is gone is no place to start either.
    await provider({provider:"anthropic"});await expect(picker(page)).toContainText("grok-4.5");await provider({provider:"xai",apiKey:"",select:false});await page.reload();await expect(picker(page)).toContainText("Choose a model");
  });
});

test("PROVIDER-KEY-01 h, COMPOSER-SEND-01, COMPOSER-SLASH-01, LAYOUT-NOTICES-01: a thread whose provider lost its key says so, and Configure, /model and the notice open that provider's key among the others",async({page})=>{
  await app(page,async({start,provider,turns})=>{
    await start();await pickModel(page,OPUS);await say(page,"Hello.");await provider({provider:"openai"});await provider({provider:"anthropic",apiKey:"",select:false});await page.reload();await input(page).fill("Go on");
    await expect(note(page)).toContainText("Anthropic has no API key.");await expect(send(page)).toHaveAttribute("data-tb-reason","no-models");await expect(send(page)).toHaveAccessibleName("Anthropic has no API key.");await expect(keyNotice(page)).toHaveCount(1);
    const opened=async()=>{await expect(hook(page,"models.otherKeys")).toHaveAttribute("aria-expanded","true");await expect(field(page,"anthropic")).toBeFocused();await expect(page.locator('[data-tb-setting="models.key"][data-tb-provider="anthropic"]')).toHaveAttribute("data-tb-marked","true");await page.keyboard.press("Escape");await expect(modal(page)).toHaveCount(0)};
    await hook(page,"composer.configure").click();await opened();await keyNotice(page).getByRole("button").click();await opened();
    // Another provider's model can be picked meanwhile, and it takes the thread there.
    await picker(page).click();await expect(hook(page,"composer.model.provider")).toHaveText(["OpenAI","xAI"]);await page.keyboard.press("Escape");await input(page).fill("/model");await page.keyboard.press("Enter");await expect(field(page,"anthropic")).toBeFocused();
    await page.keyboard.type("anthropic-good");await page.keyboard.press("Enter");await expect(field(page,"anthropic")).toHaveCount(0);await page.keyboard.press("Escape");await expect(keyNotice(page)).toHaveCount(0);await expect(note(page)).toHaveCount(0);await say(page,"Go on.");expect(turns()).toHaveLength(2);
    // With a key that works /model leads to the pick.
    await input(page).fill("/model");await page.keyboard.press("Enter");await expect(row(page,"models.provider")).toHaveCount(1);
  });
});

test("SIDEBAR-FOOTER-01, SETTINGS-WINDOW-01: the harness button leads to the provider, and to its key while that one does not work",async({page})=>{
  await app(page,async({start,provider,standIn})=>{
    await start();await hook(page,"sidebar.harness").click();await expect(row(page,"models.provider")).toHaveAttribute("data-tb-marked","true");await expect(row(page,"models.provider").locator('[data-tb="settings.control"]')).toBeFocused();await page.keyboard.press("Escape");
    standIn.answers.anthropic=()=>standIn.json({error:{message:"This key was revoked."}},401);await provider({provider:"anthropic",test:true});await hook(page,"sidebar.harness").click();await expect(row(page,"models.key")).toHaveCount(1);await expect(page.locator('[data-tb="settings.key"][data-tb-provider="anthropic"]')).toHaveAttribute("data-tb-state","refused");
  });
});
