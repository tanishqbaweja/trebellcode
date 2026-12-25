import { test, expect } from "@playwright/test";
import { hook } from "./helpers.js";
import { DAY, figure, modal, model, part, pick, RAN, turn, usageApp, usd, used } from "./usage-page.js";

// The models and the latest turns in Usage (10-usage USAGE-MODELS-01, USAGE-TURNS-01, 19-providers PROVIDER-LOOK-01, PROVIDER-SAME-01). The page and its
// records are the GUI server's own.
const models=page=>hook(page,"usage.model").evaluateAll(all=>all.map(each=>each.dataset.tbModel)),look=page=>hook(page,"models.look"),turns=page=>hook(page,"usage.turn"),state=(page,name)=>expect(look(page)).toHaveAttribute("data-tb-state",name);
const kinds=page=>hook(page,"models.lookKind").evaluateAll(all=>all.map(row=>[row.dataset.tbKind,...[...row.children].map(cell=>cell.textContent)])),told=(page,what)=>look(page).locator(`[data-tb="models.lookLine"][data-tb-says="${what}"]`),rowOf=(page,key)=>page.locator(`[data-tb-list="models"] > li[data-tb-entry="${key}"]`);
const LUNA="codex::gpt-6-luna",OPUS="claude::claude-opus-5-5",GLM="native:hcnsec:glm-5.3",QWEN="opencode::local/qwen";
// GPT-6 Luna at $0.25, $0.025 and $2 for a million, as the spec's example has it.
const CHEAP=[["codex",null,"gpt-6-luna",{newInput:.25,storing:null,stored:.025,output:2}]];
const SOME=[{...RAN.codex,usage:used(2_200_000,100_000,2_000_000)},{...RAN.claude,usage:used(6,800,30_000,2000),cost:usd(4.1)},{...RAN.glm,usage:used(4_000_000,5000)}];

test("USAGE-MODELS-01, PROVIDER-LOOK-01, LEDGER-USAGE-20: the models stand by what they cost with those without a price last, each with its share, tokens and turns, and by tokens in that order with the open one still open",async({page})=>{
  await usageApp(page,async({start,open})=>{
    await start();await open();expect(await models(page)).toEqual([OPUS,LUNA,"native:openai:gpt-6-luna",GLM]);await expect(model(page,OPUS)).toHaveText("Claude Opus 5.5Claude Code89%32.8k1 turn$4.10");await expect(model(page,LUNA)).toHaveText("GPT-6 LunaCodex7%2.3M1 turnAbout $0.30");await expect(model(page,"native:openai:gpt-6-luna")).toHaveText("GPT-6 LunaTrebell Native, OpenAI4%2.0M1 turnAbout $0.20");
    await expect(model(page,GLM)).toHaveText("glm-5.3Trebell Native, HCNSec.cn4.0M1 turn");await expect(hook(rowOf(page,GLM),"models.setPrice")).toHaveText("Set a price");expect(await model(page,OPUS).getAttribute("data-tb-share")).toBe("89");await model(page,LUNA).click();await expect(look(page)).toHaveCount(1);
    await pick(page,"unit","tokens");expect(await models(page)).toEqual([GLM,LUNA,"native:openai:gpt-6-luna",OPUS]);await expect(model(page,GLM)).toHaveAttribute("data-tb-share","48");await expect(model(page,OPUS)).toContainText("Under 1%");await expect(model(page,LUNA)).toHaveAttribute("aria-expanded","true");await expect(look(page)).toBeVisible();
    // One list for the keyboard: Tab comes to the row it was on last, the arrows go through them, and the next Tab to what a row wants.
    await model(page,LUNA).focus();for(const [press,key] of [["ArrowUp",GLM],["End",OPUS],["Home",GLM]]){await page.keyboard.press(press);await expect(model(page,key)).toBeFocused()}await page.keyboard.press("Tab");await expect(hook(rowOf(page,GLM),"models.setPrice")).toBeFocused();
  },{records:[...SOME,{...RAN.native,usage:used(2_000_000)}],prices:CHEAP});
});

test("USAGE-MODELS-01 c: ten rows show, and Show all puts the eleventh under the keyboard",async({page})=>{
  await usageApp(page,async({start,open})=>{
    await start();await open();await expect(hook(page,"usage.model")).toHaveCount(10);const all=hook(page,"usage.modelsAll");await expect(all).toHaveText("Show all 23");await all.focus();await page.keyboard.press("Enter");await expect(hook(page,"usage.model")).toHaveCount(23);await expect(hook(page,"usage.model").nth(10)).toBeFocused();await expect(all).toHaveCount(0);
  },{records:Array.from({length:23},(_,at)=>({...RAN.opencode,model:`local/m${at}`,usage:used(1000),cost:usd(23-at)}))});
});

test("PROVIDER-LOOK-01 a, b and c, P-262: a closer look has the tokens and the cost by kind with their sum, one sum where the harness names it, and No price with the way to set one",async({page})=>{
  await usageApp(page,async({start,open,reads})=>{
    await start();await open();const before=reads.length;await model(page,LUNA).click();await state(page,"split");expect(await kinds(page)).toEqual([["newInput","New input","200k","About $0.05"],["stored","Stored input","2.0M","About $0.05"],["output","Output","100k","About $0.20"],["sum","Together","2.3M","About $0.30"]]);
    await expect(told(page,"share")).toHaveText("36% of all tokens, 7% of all cost");await expect(look(page)).toContainText("Of the models whose cost is known.");await expect(told(page,"million")).toHaveText("A million of its tokens came to about $0.13.");await expect(told(page,"turns")).toHaveText(/^1 turn, the last one \d+:\d\d/);await expect(hook(look(page),"models.lookPrice")).toHaveText("$0.25 new input, $2.00 output Your price Change the price");
    // One at a time. Opening one asks for nothing.
    await model(page,OPUS).click();await expect(look(page)).toHaveCount(1);await state(page,"sum");expect((await kinds(page)).map(row=>row.at(-1))).toEqual(["","","","","$4.10"]);await expect(look(page)).toContainText("Claude Code names one cost for a turn, so it cannot be split.");await expect(told(page,"plan")).toHaveText("Your plan covers these turns. This is what they cost by use.");await expect(told(page,"million")).toHaveText("A million of its tokens came to $124.98.");
    await expect(hook(look(page),"models.lookPrice")).toHaveCount(0);await model(page,GLM).click();await state(page,"no-price");expect((await kinds(page)).map(row=>row.at(-1))).toEqual(["No price","No price","No price"]);await expect(told(page,"share")).toHaveText("63% of all tokens");await expect(hook(look(page),"models.lookPrice")).toHaveText("No price Set a price");expect(reads.slice(before)).toEqual([]);
    // Escape closes the row first, then Usage, and Set a price leads to the model's fields.
    await page.keyboard.press("Escape");await expect(look(page)).toHaveCount(0);await expect(model(page,GLM)).toBeFocused();await page.keyboard.press("Enter");await hook(look(page),"models.setPrice").click();const glm=page.locator('[data-tb="settings.entry"][data-tb-entry="native:hcnsec:glm-5.3"]');await expect(glm.locator('[data-tb-field="newInput"]')).toBeFocused();
    await page.keyboard.type("1");await page.keyboard.press("Enter");await expect(glm).toHaveAttribute("data-tb-state","yours");await page.keyboard.press("Escape");await open();await model(page,GLM).click();await state(page,"split");expect((await kinds(page)).at(-1)).toEqual(["sum","Together","4.0M","About $4.00"]);
  },{records:SOME,prices:CHEAP});
});

test("PROVIDER-LOOK-01 d and e: turns without a cost are counted and left out of what a million came to, and a look stays open through another time with its figures, until the model has no turn there",async({page})=>{
  await usageApp(page,async({start,open})=>{
    await start();await open();await model(page,QWEN).click();await expect(told(page,"noCost")).toHaveText("5 turns have no cost.");await expect(told(page,"million")).toHaveText("A million of its tokens came to $100.00.");await expect(told(page,"turns")).toHaveText(/^12 turns, /);
    await pick(page,"time","7d");await expect(told(page,"turns")).toHaveText(/^2 turns, /);await expect(model(page,QWEN)).toHaveAttribute("aria-expanded","true");await pick(page,"time","24h");await expect(look(page)).toHaveCount(0);await expect(model(page,LUNA)).toBeVisible();
  },{records:[...Array.from({length:12},(_,at)=>({...RAN.opencode,model:"local/qwen",usage:used(1000),...(at<7?{cost:usd(.1)}:{}),at:Date.now()-(at<2?3:20)*DAY})),{...RAN.codex,usage:used(1000)}]});
});

test("USAGE-TURNS-01 a and d, P-313, LEDGER-USAGE-3, LEDGER-USAGE-4, LEDGER-USAGE-6: a turn on two models is one row that names both with their sum, opened each has its own, and each row says where it ran and what is no turn",async({page})=>{
  const SUB={...RAN.claude,threadId:"c1",turnId:"sub"};
  await usageApp(page,async({start,open})=>{
    await start();await open();await expect(turns(page)).toHaveCount(3);const sub=turn(page,"sub");await expect(sub).toContainText("Claude Opus 5.5, Claude Haiku 5.5");await expect(sub).toContainText("61.9k");await expect(sub).toContainText("$0.05");await expect(sub).toContainText("This computer");await expect(sub).toContainText("A thread that is gone");
    await sub.click();const own=hook(page,"usage.turnModel");await expect(own).toHaveCount(2);await expect(own.first()).toHaveText("Claude Opus 5.5New input900Storing input2.0kStored input56.0kOutput2.0kCost$0.05");await expect(own.last()).toHaveText("Claude Haiku 5.5New input600Output400CostUnder $0.01");await expect(hook(page,"usage.turnOpen")).toHaveCount(0);
    await page.keyboard.press("Escape");await expect(own).toHaveCount(0);await expect(sub).toBeFocused();await expect(modal(page)).toBeVisible();await expect(turn(page,"there")).toContainText("Ubuntu");await expect(page.locator('[data-tb="usage.turn"][data-tb-kind="compaction"]')).toContainText("Compacting a thread");await expect(figure(page,"turns")).toContainText("2");
  },{records:[{...SUB,usage:{...used(900,2000,56_000,2000),totalTokens:60_900},cost:usd(.05)},{...SUB,id:"claude:c1:sub:haiku",model:"claude-haiku-5-5",usage:used(600,400),cost:usd(.0025)},{...RAN.native,kind:"compaction",turnId:"compaction:1",usage:used(3000)}],
    prepare(store){store.collections.keepNote("placeName:wsl-1","Ubuntu");store.recordUsage({...RAN.codex,turnId:"there",environmentId:"wsl-1",usage:used(1000)})}});
});

test("USAGE-TURNS-01 b and c: the newest hundred stand there with how many there are, and a cost has the parts that are known",async({page})=>{
  await usageApp(page,async({start,open})=>{
    await start();await open();await expect(turns(page)).toHaveCount(100);await expect(hook(page,"usage.newest")).toHaveText("The newest 100 of 104.");await expect(figure(page,"turns").locator("dd").first()).toHaveText("104");await expect(turns(page).first()).toHaveAttribute("data-tb-turn-id","two");await expect(turns(page).first()).toContainText("About $0.10");await expect(turns(page).nth(1)).toContainText("No price");
  },{records:[...Array.from({length:103},(_,at)=>({...RAN.glm,usage:used(1000),at:Date.now()-(at+2)*60_000})),{...RAN.native,turnId:"two",usage:used(1_000_000)},{...RAN.glm,turnId:"two",id:"n:two:glm",usage:used(1000)}]});
});

test("USAGE-TURNS-01 e: Open the thread closes Usage and shows that turn, in another thread and in the one behind Usage",async({page})=>{
  test.setTimeout(90_000);await page.setViewportSize({width:1100,height:640});
  await usageApp(page,async({start,open,window,send,ended,project})=>{
    const other=await window(),say=async(at,target)=>{const sent=await send(other,`m${at}`,target,{model:"claude-opus-5-5",provider:"anthropic",text:`Message ${at}`});await ended(other,sent.turnId);return sent},first=await say(0,project),ids=[first.turnId];
    for(let at=1;at<14;at++)ids.push((await say(at,{threadId:first.threadId})).turnId);
    const message=at=>hook(page,"turn.item").filter({hasText:new RegExp(`^Message ${at}$`)}),to=async at=>{await open();const row=turn(page,ids[at]);await expect(row).toContainText("Message 0");await row.focus();await page.keyboard.press("Enter");await hook(page,"usage.turnOpen").click();await expect(modal(page)).toHaveCount(0);await expect(message(at)).toBeInViewport()};
    await start();await to(2);await expect(page).toHaveURL(new RegExp(`/thread/${first.threadId}$`));await expect(message(13)).not.toBeInViewport();expect((await message(2).boundingBox()).y).toBeLessThan(200);
    await to(12);await to(3);expect((await message(3).boundingBox()).y).toBeLessThan(200);await expect(message(13)).not.toBeInViewport();
  },{settings:{modelProvider:"anthropic"},secrets:{anthropic:"anthropic-good"}});
});

test("PROVIDER-SAME-01 a, b and c, P-264: from the closer look a model counts as another with its turns and its price there, or is left out of every figure, the latest turns say so, and Undo brings it back",async({page})=>{
  const PREVIEW="codex::gpt-6-luna-preview";
  await usageApp(page,async({start,open,settings})=>{
    await start();await open();expect(await models(page)).toEqual([LUNA,PREVIEW]);await expect(hook(rowOf(page,PREVIEW),"models.setPrice")).toBeVisible();await model(page,PREVIEW).click();await hook(look(page),"models.lookCountAs").click();await page.locator('[data-tb="settings.option"][data-tb-value="gpt-6-luna"]').click();
    await expect.poll(()=>models(page)).toEqual([LUNA]);await expect(model(page,LUNA)).toContainText("4 turns");await expect(model(page,LUNA)).toContainText("About $0.40");await expect(turns(page).filter({hasText:"gpt-6-luna-preview"})).toHaveCount(3);const toast=hook(page,"toast.undo");await expect(toast).toContainText("It counts as GPT-6 Luna now");
    await model(page,LUNA).click();await expect(told(page,"counted")).toHaveText("gpt-6-luna-preview counts as this model.");await expect(hook(look(page),"models.lookLeaveOut")).toHaveCount(0);await turns(page).filter({hasText:"gpt-6-luna-preview"}).first().click();await expect(hook(page,"usage.turnCounts")).toHaveText("Counts as GPT-6 Luna");expect((await settings()).modelsCountAs).toEqual([{harness:"codex",provider:null,model:"gpt-6-luna-preview",as:"gpt-6-luna"}]);
    await hook(toast,"toast.undoButton").click();await expect.poll(()=>models(page)).toEqual([LUNA,PREVIEW]);await model(page,PREVIEW).click();await hook(look(page),"models.lookLeaveOut").click();await expect.poll(()=>models(page)).toEqual([LUNA]);await expect(figure(page,"turns").locator("dd").first()).toHaveText("1");await expect(turns(page)).toHaveCount(4);await expect(hook(page,"usage.turnCounts")).toHaveText("Not counted");
    await expect(toast).toContainText("It is left out of the totals now");expect((await settings()).modelsCountAs.map(({as})=>as)).toEqual([null]);await expect(part(page,"used")).not.toContainText("gpt-6-luna-preview");
  },{records:[{...RAN.codex,usage:used(1_000_000)},...[0,1,2].map(at=>({...RAN.codex,model:"gpt-6-luna-preview",turnId:`p${at}`,usage:used(1_000_000)}))]});
});
