import { test, expect } from "@playwright/test";
import { TrebellStateStore } from "../../src/trebell-state.mjs";
import { providerStandIn, providerWorld } from "../../tests/fixtures/provider-stand-in.mjs";
import { hook } from "./helpers.js";

// Prices in Settings, what a turn cost in the composer, and how long usage records are kept (19-providers PROVIDER-PRICE-01, 10-usage USAGE-COUNT-01
// and USAGE-HISTORY-01). The page, its settings and its records are the GUI server's own, and every provider is a stand-in on this computer.
const row=(page,id)=>page.locator(`[data-tb="settings.row"][data-tb-setting="${id}"]`),input=page=>hook(page,"composer.input"),send=page=>hook(page,"composer.send"),meter=page=>hook(page,"composer.context");
const price=(page,key)=>page.locator(`[data-tb="settings.entry"][data-tb-entry="${key}"]`),line=(page,key)=>price(page,key).locator("> button[aria-expanded]"),field=(page,name)=>page.locator(`[data-tb="models.priceField"][data-tb-field="${name}"]`);
const wrong=(page,name)=>page.locator(`[data-tb="settings.fieldError"][data-tb-field="${name}"]`),save=page=>hook(page,"settings.formSave"),find=page=>hook(page,"models.findPrice"),state=(locator,name)=>expect(locator).toHaveAttribute("data-tb-state",name);
const listed=page=>page.locator('[data-tb="settings.entry"]').evaluateAll(all=>all.map(each=>each.dataset.tbEntry)),fields=page=>hook(page,"models.priceField").evaluateAll(all=>all.map(each=>each.value));
const GLM="native:hcnsec:glm-5.3",LUNA="native:openai:gpt-6-luna",OPUS="claude::claude-opus-5-5",DAY=86_400_000;
const used=(inputTokens,outputTokens=0)=>({totalTokens:inputTokens+outputTokens,inputTokens,outputTokens});
const RECORDS=[
  {runtime:"native",provider:"hcnsec",model:"glm-5.3",threadId:"a",turnId:"1",usage:used(1_000_000,100_000)},{runtime:"native",provider:"openai",model:"gpt-6-luna",threadId:"a",turnId:"2",usage:used(2_000_000)},
  {runtime:"claude",provider:"claude-default",model:"claude-opus-5-5",threadId:"b",turnId:"3",usage:used(10,20),cost:{amount:4.1,currency:"USD"}},{runtime:"cursor",provider:"cursor-default",model:"composer-2",threadId:"c",turnId:"4",split:false,usage:used(12_000)},
];

/** records: what the server has of turns before the page opens. */
async function app(page,run,{records=RECORDS,...options}={}){
  const closes=[],posts=[];
  try{
    const w=await providerWorld(close=>closes.push(close),{secrets:{openai:"openai-good"},...options}),store=new TrebellStateStore({...process.env,TREBELL_HOME:w.home});
    try{for(const record of records)store.recordUsage(record)}finally{store.close()}
    page.on("request",request=>{if(request.method()==="POST"&&/\/api\/(own-models|settings)$/.test(request.url()))posts.push(request.postDataJSON())});
    const start=async()=>{await page.goto(w.url+"/next/");await expect(input(page)).toBeVisible();await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready")};
    await run({...w,posts,start,own:async()=>(await w.settings()).customModels});
  }finally{for(const close of closes.reverse())await close()}
}
const open=async(page,section="models")=>{await page.keyboard.press("Control+,");await expect(hook(page,"modal.settings")).toHaveAttribute("data-tb-state","open");await page.locator(`[data-tb="settings.section"][data-tb-section="${section}"]`).click()};

test("PROVIDER-PRICE-01, P-191: the models used lately stand in Prices, one without a price first and then by what they cost, each with its price and who says so",async({page})=>{
  await app(page,async({start,posts})=>{
    let release;await page.route("**/api/model-prices",route=>{release=()=>route.continue()});await start();await open(page);await expect(row(page,"models.prices")).toContainText("Reading the prices");await expect(hook(page,"models.pricesNone")).toHaveCount(0);release();await page.unroute("**/api/model-prices");
    await expect.poll(()=>listed(page)).toEqual([GLM,OPUS,LUNA,"cursor::composer-2"]);
    await state(price(page,GLM),"none");await expect(line(page,GLM)).toHaveText("glm-5.3Trebell Native, HCNSec.cnNo price");await expect(hook(price(page,GLM),"models.setPrice")).toHaveText("Set a price");
    await state(price(page,OPUS),"harness");await expect(line(page,OPUS)).toHaveText("Claude Opus 5.5Claude CodeClaude Code says what each turn cost.");
    await state(price(page,LUNA),"public");await expect(line(page,LUNA)).toHaveText(/^GPT-6 LunaTrebell Native, OpenAI\$0\.10 new input, \$0\.50 outputPublic price of OpenAI, \S.{3,12}$/);
    await state(price(page,"cursor::composer-2"),"none");await expect(price(page,LUNA).getByRole("button")).toHaveCount(1);
    // Opened, one at a time: what counts now, what a price of the person's own does, and the maker's other prices to be read.
    await line(page,LUNA).click();await expect(line(page,LUNA)).toBeFocused();expect(await fields(page)).toEqual(["0.1","0.125","0.01","0.5"]);const form=hook(page,"settings.form");await expect(form).toContainText("Your price counts for every length of prompt and every speed, and for past turns too.");
    await expect(form.locator('[data-tb="models.priceMore"]')).toHaveText(["Prompts over 272k tokens: $0.20 new input, $0.75 output","Fast: $0.20 new input, $1.00 output"]);await expect(form).toContainText("Dollars for a million tokens");
    await line(page,OPUS).click();await expect(form).toHaveCount(1);await expect(form).toContainText("Claude Code names the cost of a turn itself. Your price counts only where it names none.");expect(await fields(page)).toEqual(["4","5","0.2","20"]);
    await line(page,"cursor::composer-2").click();await expect(form).toContainText("Cursor gave one number for the tokens of each turn, so no price can tell what they cost.");await line(page,"cursor::composer-2").click();await expect(form).toHaveCount(0);expect(posts).toEqual([]);
  });
});

test("PROVIDER-PRICE-01 e and f, P-314, LEDGER-NATIVE-9: Set a price opens the model with the keyboard in New input, the price once saved shows in its row and is changed there, and Put back and Remove take it away with Undo",async({page})=>{
  await app(page,async({start,own,posts})=>{
    await start();await open(page);await hook(price(page,GLM),"models.setPrice").click();await expect(field(page,"newInput")).toBeFocused();expect(await fields(page)).toEqual(["","","",""]);await expect(wrong(page,"price")).toHaveCount(0);
    await page.keyboard.type("0.6");await page.keyboard.press("Tab");await page.keyboard.press("Tab");await page.keyboard.press("Tab");await page.keyboard.type("2,2");await page.keyboard.press("Enter");
    await state(price(page,GLM),"yours");await expect(line(page,GLM)).toHaveText("glm-5.3Trebell Native, HCNSec.cn$0.60 new input, $2.20 outputYour price");await expect(hook(page,"settings.form")).toHaveCount(0);await expect(line(page,GLM)).toBeFocused();
    expect((await own()).map(({id,provider,inputPrice,outputPrice,added})=>[id,provider,inputPrice,outputPrice,added])).toEqual([["glm-5.3","hcnsec",.6,2.2,false]]);
    // It keeps its place while the person is here, and is changed there. Refresh puts it where it belongs.
    expect((await listed(page))[0]).toBe(GLM);await page.keyboard.press("Enter");expect(await fields(page)).toEqual(["0.6","","","2.2"]);await field(page,"newInput").fill("$1.50");await save(page).click();await expect(line(page,GLM)).toContainText("$1.50 new input, $2.20 output");
    await hook(page,"settings.refresh").click();await expect.poll(()=>listed(page)).toEqual([OPUS,GLM,LUNA,"cursor::composer-2"]);
    // Over a public price: Put back brings that one back, and the maker's other prices with it.
    await line(page,LUNA).click();await field(page,"newInput").fill("0.2");await page.keyboard.press("Enter");await state(price(page,LUNA),"yours");await line(page,LUNA).click();await expect(hook(page,"models.priceMore")).toHaveCount(0);await line(page,LUNA).click();
    await hook(price(page,LUNA),"settings.putBack").click();await state(price(page,LUNA),"public");await expect(line(page,LUNA)).toBeFocused();const toast=hook(page,"toast.undo");await expect(toast).toContainText("Your price was removed");await toast.getByRole("button").click();
    await state(price(page,LUNA),"yours");await expect(line(page,LUNA)).toContainText("$0.20 new input, $0.50 output");expect((await own()).find(({id})=>id==="gpt-6-luna").inputPrice).toBe(.2);
    // One without a public price has Remove.
    await expect(hook(price(page,GLM),"settings.putBack")).toHaveCount(0);await hook(price(page,GLM),"settings.remove").click();await state(price(page,GLM),"none");await expect(hook(price(page,GLM),"models.setPrice")).toBeVisible();await expect.poll(async()=>(await own()).map(({id})=>id)).toEqual(["gpt-6-luna"]);
    expect(posts.map(({of,fields})=>[of.id,fields.price?.newInput??null])).toEqual([["glm-5.3",.6],["glm-5.3",1.5],["gpt-6-luna",.2],["gpt-6-luna",null],["gpt-6-luna",.2],["glm-5.3",null]]);
  });
});

test("PROVIDER-OWN-01 c and d, SETTINGS-LIST-01 b, SETTINGS-WINDOW-01 g: what is no price says so at its field and is not sent, what was typed stays through another section, a close and a save that failed, and Cancel drops it",async({page})=>{
  await app(page,async({start,own,posts})=>{
    await start();await open(page);await hook(price(page,GLM),"models.setPrice").click();await expect(save(page)).toHaveAttribute("aria-disabled","true");await save(page).click({force:true});await expect(wrong(page,"price")).toHaveText("Fill in new input, output or both.");await expect(field(page,"newInput")).toBeFocused();
    await page.keyboard.type("-1");await expect(wrong(page,"newInput")).toHaveText("A price is a number of 0 or more.");await expect(wrong(page,"price")).toHaveCount(0);await expect(save(page)).toHaveAttribute("aria-disabled","true");await expect(field(page,"newInput")).toHaveAttribute("aria-invalid","true");await page.keyboard.press("Enter");expect(posts).toEqual([]);
    await page.locator('[data-tb="settings.section"][data-tb-section="general"]').click();await page.locator('[data-tb="settings.section"][data-tb-section="models"]').click();await expect(field(page,"newInput")).toHaveValue("-1");
    await hook(page,"modal.close").click();await expect(hook(page,"dialog.leave")).toBeVisible();await hook(page,"dialog.cancel").click();await expect(field(page,"newInput")).toHaveValue("-1");
    // A save the server refuses leaves the form as it is, with the reason and a way to send it again.
    await field(page,"newInput").fill("0.6");await page.route("**/api/own-models",route=>route.fulfill({status:500,json:{error:"The settings file is read-only."}}));await save(page).click();const failed=hook(price(page,GLM),"settings.error");
    await expect(failed).toContainText("Could not save this. The settings file is read-only.");await expect(field(page,"newInput")).toHaveValue("0.6");expect(await own()).toEqual([]);await page.unroute("**/api/own-models");await hook(failed,"settings.retry").click();
    await state(price(page,GLM),"yours");await expect(failed).toHaveCount(0);await expect(hook(page,"settings.form")).toHaveCount(0);
    // Escape and Cancel drop what was typed, and Settings stays.
    for(const leave of [()=>page.keyboard.press("Escape"),()=>hook(page,"settings.formCancel").click()]){await line(page,GLM).click();await field(page,"output").fill("9");await leave();await expect(hook(page,"settings.form")).toHaveCount(0);await expect(line(page,GLM)).toBeFocused();await expect(line(page,GLM)).toContainText("$0.60 new input")}
    // Numbers that stand as they were are nothing to lose, so Settings closes without a question.
    await line(page,GLM).click();await field(page,"output").fill("9");await field(page,"output").fill("");await hook(page,"modal.close").click();await expect(hook(page,"modal.settings")).toHaveCount(0);await expect(hook(page,"dialog.leave")).toHaveCount(0);expect(posts).toHaveLength(2);
  });
});

test("PROVIDER-PRICE-01, SETTINGS-LIST-01: Find a model has the models of the makers' prices and of every provider with a key, used or not, one price can be set there, and the list is one stop for Tab with the arrows in it",async({page})=>{
  const standIn=providerStandIn();
  await app(page,async({start})=>{
    await start();await open(page);await expect(price(page,LUNA)).toBeVisible();expect(standIn.of("vyceai")).toEqual([]);
    await find(page).fill("qwen");await expect.poll(()=>listed(page)).toEqual(["native:vyceai:qwen-5"]);expect(standIn.of("vyceai")).toHaveLength(1);await find(page).fill("hcnsec");await expect.poll(()=>listed(page)).toEqual([GLM]);
    await find(page).fill("no such model");await expect(hook(page,"models.pricesNone")).toHaveText("No model matches “no such model”.");await find(page).fill("g");await expect(row(page,"models.prices")).toContainText(/\d+ more models match\. Type more of the name\./);
    // One nobody used yet gets a price, and stands in the list from then on.
    await find(page).fill("gpt-5.2-pro");const pro="native:openai:gpt-5.2-pro";await state(price(page,pro),"public");await line(page,pro).click();await field(page,"output").fill("100");await page.keyboard.press("Enter");await state(price(page,pro),"yours");
    await find(page).focus();await page.keyboard.press("Escape");await expect(find(page)).toHaveValue("");await expect.poll(()=>listed(page)).toEqual([GLM,OPUS,LUNA,"cursor::composer-2",pro]);
    // Tab comes to the model the keyboard was on last.
    await page.keyboard.press("Tab");await expect(line(page,pro)).toBeFocused();for(const [press,key] of [["Home",GLM],["ArrowUp",GLM],["ArrowDown",OPUS],["End",pro],["ArrowDown",pro],["Home",GLM]]){await page.keyboard.press(press);await expect(line(page,key)).toBeFocused()}
    await page.keyboard.press("Tab");await expect(hook(price(page,GLM),"models.setPrice")).toBeFocused();await page.keyboard.press("Shift+Tab");await page.keyboard.press("End");await page.keyboard.press("Tab");await expect(hook(price(page,pro),"settings.putBack")).toBeFocused();
    // Once its price is gone it leaves the list, and the keyboard goes on in the one before. Undo brings it back to its place.
    await page.keyboard.press("Enter");await expect(price(page,pro)).toHaveCount(0);await expect(line(page,"cursor::composer-2")).toBeFocused();await hook(page,"toast.undo").getByRole("button").click();await expect.poll(async()=>(await listed(page)).at(-1)).toBe(pro);
  },{standIn,secrets:{openai:"openai-good",vyceai:"vyceai-good"}});
});

test("SETTINGS-ERROR-01, PROVIDER-PRICE-01: prices that cannot be read say why with Retry, and with no model used the list says how to find one",async({page})=>{
  await app(page,async({start})=>{
    await page.route("**/api/model-prices",route=>route.fulfill({status:500,json:{error:"The database is locked."}}));await start();await open(page);const failed=hook(row(page,"models.prices"),"settings.readFailed");await expect(failed).toContainText("Could not read the prices. The database is locked.");
    await expect(hook(page,"models.pricesNone")).toHaveCount(0);await page.unroute("**/api/model-prices");await hook(failed,"settings.retry").click();await expect(failed).toHaveCount(0);await expect(hook(page,"models.pricesNone")).toHaveText("No model was used in the last 90 days. Find one to see its price.");
  },{records:[]});
});

test("COMPOSER-CONTEXT-01 e, USAGE-COUNT-01 i, P-314, LEDGER-USAGE-20: the meter's tooltip says what the turn and the thread cost, and a price saved in Settings changes both at once, with no reload",async({page})=>{
  await app(page,async({start})=>{
    await start();await hook(page,"composer.model").click();await hook(page,"composer.model.option").filter({hasText:"Claude Opus 5.5"}).click();await input(page).fill("Hello.");await expect(send(page)).toHaveAttribute("data-tb-state","ready");await input(page).press("Enter");
    await expect(page.locator('[data-tb="turn.item"][data-tb-phase="final"]')).toHaveText("Done.");await expect(meter(page)).toHaveAttribute("title",/\nThis turn cost under \$0\.01\nThis thread cost under \$0\.01 so far\nCompact the thread's context$/);
    // 9 tokens of new input at $100,000 for a million.
    await open(page);const opus="native:anthropic:claude-opus-5-5";await line(page,opus).click();await field(page,"newInput").fill("100000");await field(page,"output").fill("");await page.keyboard.press("Enter");await state(price(page,opus),"yours");await page.keyboard.press("Escape");
    await expect(meter(page)).toHaveAttribute("title",/\nThis turn cost about \$0\.90\nThis thread cost about \$0\.90 so far\nCompact the thread's context$/);await expect(meter(page)).toHaveAttribute("data-tb-cost","0.9");
    await page.reload();await expect(meter(page)).toHaveAttribute("data-tb-cost","0.9");await open(page);await hook(price(page,opus),"settings.putBack").click();await expect(meter(page)).toHaveAttribute("title",/\nThis thread cost under \$0\.01 so far\n/);
  },{records:[],secrets:{anthropic:"anthropic-good"},settings:{modelProvider:"anthropic"}});
});

test("USAGE-HISTORY-01 e, SETTINGS-JOB-01, P-184: Keep usage records stands under More at Always, a shorter time asks with how many records go, and once agreed they are gone with a line that says so",async({page})=>{
  const old=Array.from({length:3},(_,index)=>({...RECORDS[0],turnId:`old-${index}`,at:Date.now()-(100+index)*DAY}));
  await app(page,async({start,settings,posts})=>{
    await start();await open(page,"storage");await expect(row(page,"storage.usage")).toHaveCount(0);await hook(page,"settings.more").click();const keep=row(page,"storage.usage"),pick=name=>keep.getByRole("radio",{name});await expect(keep).toContainText("What each turn used and cost, for the Usage window.");
    await expect(keep.getByRole("radio")).toHaveText(["Always","1 year","90 days"]);await expect(pick("Always")).toBeChecked();await pick("90 days").click();const ask=hook(page,"dialog.keepUsage");await expect(ask).toContainText("Delete 3 records older than that?");await expect(ask).toContainText("They cannot be brought back.");await expect(hook(ask,"dialog.cancel")).toBeFocused();
    await page.keyboard.press("Escape");await expect(ask).toHaveCount(0);await expect(pick("Always")).toBeChecked();expect(posts).toEqual([]);
    // A year takes none of them, so it is saved with no question.
    await pick("1 year").click();await expect(pick("1 year")).toBeChecked();await expect.poll(async()=>(await settings()).usageKeepDays).toBe(365);await expect(ask).toHaveCount(0);await expect(page.locator('[data-tb="job"][data-tb-job="storage.clean"]')).toHaveCount(0);
    await pick("90 days").click();await hook(ask,"dialog.confirm").click();await expect(pick("90 days")).toBeChecked();await expect(page.locator('[data-tb="job"][data-tb-job="storage.clean"]')).toContainText("Deleted 3 usage records.");
    await expect(page.locator('[data-tb="storage.held"][data-tb-what="usage"]')).toContainText("Usage records: 4 since");expect(posts).toEqual([{usageKeepDays:365},{usageKeepDays:90}]);
    await hook(keep,"settings.putBack").click();await expect(pick("Always")).toBeChecked();await expect.poll(async()=>(await settings()).usageKeepDays).toBe(null);
  },{records:[...RECORDS,...old]});
});
