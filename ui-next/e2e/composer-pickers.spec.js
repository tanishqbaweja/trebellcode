import { test, expect } from "@playwright/test";
import { hook } from "./helpers.js";

// The composer, part 2 (U1-13a, docs/ui-spec/04-composer.md: COMPOSER-PICKS-01, COMPOSER-MODEL-01, COMPOSER-EFFORT-01 and
// COMPOSER-ACCESS-01, with the pickers' keys, COMPONENT-MENU-01) on the gallery's composer page
// (ui-next/src/gallery/composer/ComposerPage.tsx): the model picker, Thinking, Speed and the access level in the footer of the composer
// docked under a thread of project "parser", whose turns ran GPT-5.6 at Supervised, and of the start screen's new draft. The page's model list is Trebell Native's on OpenAI (GPT-6 Luna, its default, GPT-5.6 and GPT-5)
// until a test gives the list the server would answer; its settings are the page's own, read at once unless a test holds them, and each
// Thinking or Speed pick's save is kept in the shape POST /api/settings is sent. A thread's send goes to the gallery's stand-in for the
// server as a trebell/turn/submit; the new draft's is kept by the page. What the live server and relay do with the picks (a thread's own
// model and access level as it opens, Auto-accept edits on a write, the saved picks after a reload, Ctrl+Shift+M) is live-pickers.spec.js.
// The page's controls are window.__tbComposer.

const PAGE="/next/gallery/composer";
const COMPOSER_KEY="trebell-next:composer";

const input=page=>hook(page,"composer.input");
const sendButton=page=>hook(page,"composer.send");
const modelPicker=page=>hook(page,"composer.model");
const thinkingPicker=page=>hook(page,"composer.thinking");
const speedPicker=page=>hook(page,"composer.speed");
const accessPicker=page=>hook(page,"composer.access");
const note=(page,kind)=>page.locator(`[data-tb="composer.note"][data-tb-kind="${kind}"]`);
// The open list of a picker, drawn over the page, and its options.
const list=page=>page.locator('[data-tb-layer="picker"]');
const options=page=>list(page).locator('[role="menuitemradio"]');
const modelOption=(page,id)=>page.locator(`[data-tb="composer.model.option"][data-tb-model="${id}"]`);
const levelOption=(page,level)=>page.locator(`[data-tb="composer.thinking.option"][data-tb-level="${level}"]`);
const speedOption=(page,speed)=>list(page).locator(`[role="menuitemradio"][data-tb-speed="${speed}"]`);
const accessOption=(page,level)=>list(page).locator(`[role="menuitemradio"][data-tb-access="${level}"]`);
const place=(page,id)=>page.locator(`[data-tb="gallery.composer.place"][data-tb-place="${id}"]`);
const driver=(page,call,...args)=>page.evaluate(([call,args])=>window.__tbComposer[call](...args),[call,args]);
const sends=page=>driver(page,"sends");
const submits=page=>page.evaluate(()=>window.__tbComposer.sent().filter(request=>request.method==="trebell/turn/submit"));
/** The element that has the keyboard: its hook and the model or level it names. */
const focused=page=>page.evaluate(()=>{const element=document.activeElement;return element?{tb:element.getAttribute("data-tb"),model:element.getAttribute("data-tb-model"),level:element.getAttribute("data-tb-level")}:null});
/** What the open list offers, in order: each option's value by the attribute that names it, and whether it is checked. */
const offered=(page,attribute)=>options(page).evaluateAll((items,attribute)=>items.map(item=>[item.getAttribute(attribute),item.getAttribute("aria-checked")]),attribute);

async function frames(page,count=2){for(let index=0;index<count;index+=1)await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())))}

async function openPage(page,shown="th-forty",{reload=false}={}){
  if(reload)await page.reload();
  else await page.goto(PAGE);
  await expect(hook(page,"composer")).toBeVisible();
  await page.waitForFunction(()=>Boolean(window.__tbComposer));
  if(shown!=="th-forty")await openPlace(page,shown);
  else await expect.poll(()=>page.locator('[data-tb="conv.scroller"] [data-tb-row-id]').count(),{message:"th-forty's rows"}).toBeGreaterThan(0);
}
async function openPlace(page,id){
  await place(page,id).click();
  await expect(place(page,id)).toHaveAttribute("aria-current","true");
  await expect(hook(page,"composer")).toHaveAttribute("data-tb-draft",id==="new"?"new":`thread:${id}`);
}
/** Opens a picker with a click and waits for its list, placed. */
async function openPicker(page,picker){
  await picker.click();
  await expect(picker).toHaveAttribute("aria-expanded","true");
  await expect(list(page)).toBeVisible();
}
// A key held down for about 1 s: its press, then the repeats the system sends while it is held, then its release.
async function holdKey(page,key){
  await page.keyboard.down(key);
  for(let repeat=0;repeat<30;repeat+=1){await page.waitForTimeout(33);await page.keyboard.down(key)}
  await page.keyboard.up(key);
  await frames(page);
}
/** Sends a message from a thread's composer with Enter, waits for its submit and its turn, ends the turn, and gives the submit's params. */
async function sendInThread(page,threadId,text){
  const before=(await submits(page)).length;
  await input(page).fill(text);
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","ready");
  await input(page).press("Enter");
  await expect.poll(()=>submits(page)).toHaveLength(before+1);
  const working=page.locator('[data-tb="turn.working"][data-tb-state="working"]');
  await expect(working).toHaveCount(1);
  await driver(page,"finishTurn",threadId);
  await expect(working).toHaveCount(0);
  return (await submits(page)).at(-1).params;
}

/** A model list as the server answers GET /api/models with Trebell Native the active harness: rows are [id, name, when made]. */
function catalog(provider,rows,{defaultModel=null,ids=rows.map(([id])=>id).sort()}={}){
  const made=at=>typeof at==="number"?{created:at}:typeof at==="string"?{created_at:at}:{};
  return {provider,agentRuntime:"native",ready:true,models:ids,defaultModel,metadata:{provider,models:rows.map(([id,name,at])=>({id,...(name?{name}:{}),...made(at)}))},error:null};
}
const OPENAI=catalog("openai",[["gpt-6-luna","GPT-6 Luna",1_790_000_000],["gpt-5.6","GPT-5.6",1_780_000_000],["gpt-5","GPT-5",1_760_000_000],["gpt-4.1","GPT-4.1",1_740_000_000]],{defaultModel:"gpt-6-luna"});
// Anthropic's catalog as the provider lists it, with the dates it made each model; it names no default model.
const ANTHROPIC=catalog("anthropic",[
  ["claude-haiku-5-5","Claude Haiku 5.5","2026-10-01T00:00:00Z"],
  ["claude-sonnet-5-5","Claude Sonnet 5.5","2026-09-20T00:00:00Z"],
  ["claude-opus-5-5","Claude Opus 5.5","2026-09-10T00:00:00Z"],
  ["claude-opus-5","Claude Opus 5","2026-06-01T00:00:00Z"],
  ["claude-sonnet-5","Claude Sonnet 5","2026-06-01T00:00:00Z"],
  ["claude-opus-4-8","Claude Opus 4.8","2026-03-01T00:00:00Z"],
  ["claude-haiku-4-5-20251001","Claude Haiku 4.5","2025-10-01T00:00:00Z"],
]);
// Meta's catalog names neither a default model nor when it made its models: they keep the provider's order.
const META=catalog("meta",[["muse-wonder-1.0","Muse Wonder 1.0"],["muse-spark-1.3","Muse Spark 1.3"],["muse-spark-1.1","Muse Spark 1.1"]]);

test("COMPOSER-MODEL-01 a: Trebell Native on Anthropic lists Anthropic's models under the provider's name, newest first, each model's versions together and highest first, every model once",async({page})=>{
  await openPage(page,"new");
  await driver(page,"catalog",ANTHROPIC);
  await openPicker(page,modelPicker(page));
  await expect(list(page)).toHaveAttribute("aria-label","Trebell Native");
  await expect(list(page).locator('[role="group"]')).toHaveAttribute("aria-label","Anthropic");
  const order=["claude-haiku-5-5","claude-haiku-4-5-20251001","claude-sonnet-5-5","claude-sonnet-5","claude-opus-5-5","claude-opus-5","claude-opus-4-8"];
  expect((await offered(page,"data-tb-model")).map(([id])=>id)).toEqual(order);
  await expect(page.locator('[data-tb="composer.model.option"]')).toHaveCount(order.length);
  // Each model by the name the provider gives it.
  await expect(modelOption(page,"claude-opus-4-8")).toHaveAccessibleName("Claude Opus 4.8");
  await expect(modelOption(page,"claude-haiku-4-5-20251001")).toHaveAccessibleName("Claude Haiku 4.5");
});

test("COMPOSER-MODEL-01 b: in a list of 60 models with the 50th checked, the picker opens with the 50th in view and the keyboard on it",async({page})=>{
  await openPage(page);
  // 49 versions of a model made after GPT-5.6, then GPT-5.6, the thread's own model, then 10 versions of an older one.
  const rows=[
    ...Array.from({length:49},(_,index)=>[`alpha-${index+1}`,null,1_790_000_000+index]),
    ["gpt-5.6","GPT-5.6",1_780_000_000],
    ...Array.from({length:10},(_,index)=>[`zeta-${index+1}`,null,1_700_000_000+index]),
  ];
  await driver(page,"catalog",catalog("openai",rows));
  await expect(modelPicker(page)).toHaveAttribute("data-tb-model","gpt-5.6");
  await openPicker(page,modelPicker(page));
  const list60=await offered(page,"data-tb-model");
  expect(list60).toHaveLength(60);
  expect(list60.findIndex(([id])=>id==="gpt-5.6")).toBe(49);
  expect(list60.filter(([,checked])=>checked==="true").map(([id])=>id)).toEqual(["gpt-5.6"]);
  await expect.poll(()=>focused(page)).toEqual({tb:"composer.model.option",model:"gpt-5.6",level:null});
  // The list fits in the window and scrolls inside itself to show the checked model.
  const seen=await page.evaluate(()=>{
    const option=document.activeElement,box=option.closest('[data-tb-layer="picker"]'),a=option.getBoundingClientRect(),b=box.getBoundingClientRect();
    return {inside:a.top>=b.top-0.5&&a.bottom<=b.bottom+0.5,inWindow:b.top>=0&&b.bottom<=window.innerHeight,scrolled:box.scrollTop>0,scrolls:box.scrollHeight>box.clientHeight};
  });
  expect(seen).toEqual({inside:true,inWindow:true,scrolled:true,scrolls:true});
});

test("COMPOSER-MODEL-01 c: with a provider that names no default model and nothing picked, a send opens the list on the newest model and sends nothing, a held Enter picks nothing, and the model picked then goes with the message",async({page})=>{
  await openPage(page,"new");
  await driver(page,"catalog",META);
  await expect(modelPicker(page)).toHaveAttribute("data-tb-model","");
  await expect(modelPicker(page)).toHaveText("Choose a model");
  // With no model there is no Thinking to show.
  await expect(thinkingPicker(page)).toHaveCount(0);
  await input(page).fill("Hi");
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","ready");
  // Enter held for 1 s: its press opens the list with the keyboard on the newest model; its repeats neither pick nor send.
  await input(page).focus();
  await holdKey(page,"Enter");
  await expect(modelPicker(page)).toHaveAttribute("aria-expanded","true");
  expect((await offered(page,"data-tb-model")).map(([id])=>id)).toEqual(["muse-wonder-1.0","muse-spark-1.3","muse-spark-1.1"]);
  expect(await focused(page)).toEqual({tb:"composer.model.option",model:"muse-wonder-1.0",level:null});
  expect(await sends(page)).toEqual([]);
  await expect(input(page)).toHaveValue("Hi");
  await expect(modelPicker(page)).toHaveAttribute("data-tb-model","");
  // The person moves down one and picks Muse Spark 1.3 with Enter: the message goes with it, and the keyboard is back in the text box.
  await page.keyboard.press("ArrowDown");
  expect(await focused(page)).toEqual({tb:"composer.model.option",model:"muse-spark-1.3",level:null});
  await page.keyboard.press("Enter");
  await expect.poll(()=>sends(page)).toHaveLength(1);
  expect((await sends(page))[0]).toMatchObject({place:"new",text:"Hi",picks:{model:"muse-spark-1.3",modelLabel:"Muse Spark 1.3",provider:"meta",permissionMode:"supervised"}});
  await expect(list(page)).toHaveCount(0);
  await expect(input(page)).toHaveValue("");
  await expect(input(page)).toBeFocused();
  await expect(modelPicker(page)).toHaveText("Trebell Native, Muse Spark 1.3");
  // Picked, it stays: the next send goes with it at once.
  await input(page).fill("And again");
  await input(page).press("Enter");
  await expect.poll(()=>sends(page)).toHaveLength(2);
  expect((await sends(page))[1].picks.model).toBe("muse-spark-1.3");
});

test("COMPOSER-MODEL-01 c: a provider with a default model, or with one model, has it picked already, and a send goes with it at once",async({page})=>{
  await openPage(page,"new");
  await expect(modelPicker(page)).toHaveAttribute("data-tb-model","gpt-6-luna");
  await driver(page,"catalog",catalog("vyceai",[["claude-sonnet-4-6","Claude Sonnet 4.6"]]));
  await expect(modelPicker(page)).toHaveText("Trebell Native, Claude Sonnet 4.6");
  await input(page).fill("Hi");
  await input(page).press("Enter");
  await expect.poll(()=>sends(page)).toHaveLength(1);
  expect((await sends(page))[0].picks).toMatchObject({model:"claude-sonnet-4-6",provider:"vyceai"});
  await expect(list(page)).toHaveCount(0);
});

test("COMPOSER-MODEL-01 d: Escape closes the list and leaves the keyboard on the picker; a model picked with Enter or a click gives the keyboard back to the text box",async({page})=>{
  await openPage(page);
  await expect(modelPicker(page)).toHaveText("Trebell Native, GPT-5.6");
  await openPicker(page,modelPicker(page));
  await expect.poll(()=>focused(page)).toEqual({tb:"composer.model.option",model:"gpt-5.6",level:null});
  await page.keyboard.press("Escape");
  await expect(list(page)).toHaveCount(0);
  await expect(modelPicker(page)).toHaveAttribute("aria-expanded","false");
  await expect(modelPicker(page)).toBeFocused();
  await expect(modelPicker(page)).toHaveAttribute("data-tb-model","gpt-5.6");
  // ArrowDown on the picker opens it; ArrowUp moves to the newest model and Enter picks it.
  await page.keyboard.press("ArrowDown");
  await expect(list(page)).toBeVisible();
  await expect.poll(()=>focused(page)).toEqual({tb:"composer.model.option",model:"gpt-5.6",level:null});
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(list(page)).toHaveCount(0);
  await expect(modelPicker(page)).toHaveAttribute("data-tb-model","gpt-6-luna");
  await expect(input(page)).toBeFocused();
  await openPicker(page,modelPicker(page));
  await modelOption(page,"gpt-5").click();
  await expect(list(page)).toHaveCount(0);
  await expect(modelPicker(page)).toHaveText("Trebell Native, GPT-5");
  await expect(input(page)).toBeFocused();
});

test("COMPOSER-PICKS-01, COMPOSER-MODEL-01: a thread keeps its own model when the list lands with another default, and a thread whose model the list no longer offers says so and asks for a model before its send goes",async({page})=>{
  await openPage(page);
  await driver(page,"models","loading","");
  // Until the list is read the picker is off and names the thread's own model.
  await expect(modelPicker(page)).toHaveText("Trebell Native, GPT-5.6");
  await expect(modelPicker(page)).toHaveAttribute("aria-disabled","true");
  await driver(page,"models","ready","");
  await expect(modelPicker(page)).toHaveAttribute("data-tb-model","gpt-5.6");
  await expect(modelPicker(page)).not.toHaveAttribute("aria-disabled");
  // A list that does not offer GPT-5.6: the note line says so, the picker asks, and a send opens the list.
  await driver(page,"catalog",ANTHROPIC);
  await expect(note(page,"model-gone")).toHaveText("GPT-5.6 is no longer offered. Choose a model to send.");
  await expect(modelPicker(page)).toHaveText("Choose a model");
  await input(page).fill("Fix the offsets");
  await input(page).press("Enter");
  await expect(list(page)).toBeVisible();
  expect(await focused(page)).toEqual({tb:"composer.model.option",model:"claude-haiku-5-5",level:null});
  await page.waitForTimeout(200);
  expect(await submits(page)).toEqual([]);
  await modelOption(page,"claude-opus-5").click();
  await expect.poll(()=>submits(page)).toHaveLength(1);
  expect((await submits(page))[0].params).toMatchObject({target:{threadId:"th-forty"},model:"claude-opus-5",provider:"anthropic",draft:{text:"Fix the offsets"}});
  await expect(note(page,"model-gone")).toHaveCount(0);
  await expect(modelPicker(page)).toHaveText("Trebell Native, Claude Opus 5");
});

test("COMPOSER-EFFORT-01 a: GPT-6 Luna with nothing saved reads Max, marked as its default, offers None to Max and no Default; picking Fast keeps Max, and a send goes with both",async({page})=>{
  await openPage(page,"new");
  await expect(modelPicker(page)).toHaveAttribute("data-tb-model","gpt-6-luna");
  await expect(thinkingPicker(page)).toHaveAttribute("data-tb-level","max");
  await expect(thinkingPicker(page)).toHaveText("Thinking Max");
  await openPicker(page,thinkingPicker(page));
  expect(await offered(page,"data-tb-level")).toEqual([["none","false"],["low","false"],["medium","false"],["high","false"],["xhigh","false"],["max","true"]]);
  const names=["None","Low","Medium","High","Extra high"];
  for(const [index,level] of ["none","low","medium","high","xhigh"].entries())await expect(levelOption(page,level)).toHaveAccessibleName(names[index]);
  await expect(levelOption(page,"max")).toHaveAccessibleName("Max Default");
  await expect(levelOption(page,"")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(thinkingPicker(page)).toBeFocused();
  // Speed: Standard with nothing saved, and Fast says what it does and that it costs more.
  await expect(speedPicker(page)).toHaveAttribute("data-tb-speed","standard");
  await expect(speedPicker(page)).toHaveText("Speed Standard");
  await openPicker(page,speedPicker(page));
  expect(await offered(page,"data-tb-speed")).toEqual([["standard","true"],["fast","false"]]);
  for(const speed of ["standard","fast"])await expect(speedOption(page,speed)).toHaveAttribute("data-tb","composer.speed.option");
  await expect(speedOption(page,"fast")).toHaveAccessibleName("Fast Faster answers, at a higher price");
  await speedOption(page,"fast").click();
  await expect(speedPicker(page)).toHaveAttribute("data-tb-speed","fast");
  await expect(speedPicker(page)).toBeFocused();
  await expect(thinkingPicker(page)).toHaveAttribute("data-tb-level","max");
  expect(await driver(page,"settingsSaves")).toEqual([{modelServiceTiers:{"native:openai:gpt-6-luna":"fast"}}]);
  // COMPOSER-EFFORT-01 b (the send; the reload is live-pickers.spec.js'): the send goes with Fast and Max.
  await input(page).fill("Hi");
  await input(page).press("Enter");
  await expect.poll(()=>sends(page)).toHaveLength(1);
  expect((await sends(page))[0].picks).toEqual({model:"gpt-6-luna",modelLabel:"GPT-6 Luna",provider:"openai",thinking:"max",speed:"fast",permissionMode:"supervised"});
});

test("COMPOSER-EFFORT-01 c: a model that takes no level shows no Thinking, and one with no faster speed no Speed; its send goes with neither",async({page})=>{
  await openPage(page);
  await driver(page,"catalog",OPENAI);
  await expect(thinkingPicker(page)).toHaveCount(1);
  await openPicker(page,modelPicker(page));
  await modelOption(page,"gpt-4.1").click();
  await expect(modelPicker(page)).toHaveAttribute("data-tb-model","gpt-4.1");
  await expect(thinkingPicker(page)).toHaveCount(0);
  await expect(speedPicker(page)).toHaveCount(0);
  const params=await sendInThread(page,"th-forty","Fix the offsets");
  expect([params.model,params.thinking,params.speed]).toEqual(["gpt-4.1",null,null]);
});

test("COMPOSER-EFFORT-01 d: GPT-5.6 with nothing saved reads Default and offers Default, then Low to Extra high, and a send carries no level; High picked then Default clears its saved level, and the next send carries none again",async({page})=>{
  await openPage(page);
  await expect(thinkingPicker(page)).toHaveAttribute("data-tb-level","");
  await expect(thinkingPicker(page)).toHaveText("Thinking Default");
  await expect(speedPicker(page)).toHaveCount(0);
  await openPicker(page,thinkingPicker(page));
  expect(await offered(page,"data-tb-level")).toEqual([["","true"],["low","false"],["medium","false"],["high","false"],["xhigh","false"]]);
  await expect(levelOption(page,"")).toHaveAccessibleName("Default The provider's own level");
  await expect(levelOption(page,"xhigh")).toHaveAccessibleName("Extra high");
  await page.keyboard.press("Escape");
  expect((await sendInThread(page,"th-forty","Fix the offsets")).thinking).toBe(null);
  // High, then a send with it.
  await openPicker(page,thinkingPicker(page));
  await levelOption(page,"high").click();
  await expect(thinkingPicker(page)).toHaveAttribute("data-tb-level","high");
  await expect(thinkingPicker(page)).toHaveText("Thinking High");
  expect((await sendInThread(page,"th-forty","Now the tabs")).thinking).toBe("high");
  // Default clears the model's saved level: the next send carries none.
  await openPicker(page,thinkingPicker(page));
  await levelOption(page,"").click();
  await expect(thinkingPicker(page)).toHaveAttribute("data-tb-level","");
  expect(await driver(page,"settingsSaves")).toEqual([{modelReasoningEfforts:{"native:openai:gpt-5.6":"high"}},{modelReasoningEfforts:{}}]);
  expect((await sendInThread(page,"th-forty","Check the last line")).thinking).toBe(null);
});

test("COMPOSER-ACCESS-01: the access level offers Supervised, Auto-accept edits, Auto, Full access and Read only; Auto-accept edits picked goes with the thread's next submit as edits, and another thread keeps its own level",async({page})=>{
  await openPage(page);
  await expect(accessPicker(page)).toHaveAttribute("data-tb-access","supervised");
  await expect(accessPicker(page)).toHaveAccessibleName("Access Supervised");
  await openPicker(page,accessPicker(page));
  await expect(list(page)).toHaveAttribute("aria-label","Access");
  expect(await offered(page,"data-tb-access")).toEqual([["supervised","true"],["edits","false"],["auto","false"],["full","false"],["read-only","false"]]);
  const names=["Supervised","Auto-accept edits","Auto","Full access","Read only"];
  for(const [index,level] of ["supervised","edits","auto","full","read-only"].entries()){
    await expect(accessOption(page,level)).toHaveAccessibleName(names[index]);
    await expect(accessOption(page,level)).toHaveAttribute("data-tb","composer.access.option");
  }
  await accessOption(page,"edits").click();
  await expect(accessPicker(page)).toHaveAttribute("data-tb-access","edits");
  await expect(accessPicker(page)).toHaveAccessibleName("Access Auto-accept edits");
  // A pick sends nothing until the next message, and goes with it, with the workspace the thread's own folder.
  await page.waitForTimeout(200);
  expect(await submits(page)).toEqual([]);
  const params=await sendInThread(page,"th-forty","Write the notes");
  expect([params.permissionMode,params.workspaceMode,params.model]).toEqual(["edits","current","gpt-5.6"]);
  // The pick is this thread's: th-twenty reads its own level, and th-forty still reads the pick.
  await openPlace(page,"th-twenty");
  await expect(accessPicker(page)).toHaveAttribute("data-tb-access","supervised");
  await openPlace(page,"th-forty");
  await expect(accessPicker(page)).toHaveAttribute("data-tb-access","edits");
});

test("COMPONENT-MENU-01 b: the access picker opens on Supervised with the keyboard on it; ArrowDown and Enter pick Auto-accept edits, close it and give the keyboard back to the picker",async({page})=>{
  await openPage(page);
  await openPicker(page,accessPicker(page));
  await expect(accessOption(page,"supervised")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(accessOption(page,"edits")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(list(page)).toHaveCount(0);
  await expect(accessPicker(page)).toHaveAttribute("data-tb-access","edits");
  await expect(accessPicker(page)).toBeFocused();
});

test("COMPONENT-MENU-01: one picker is open at a time; Home and End go to the ends; Tab and a press outside close the list with nothing picked",async({page})=>{
  await openPage(page);
  await openPicker(page,accessPicker(page));
  await openPicker(page,thinkingPicker(page));
  await expect(list(page)).toHaveCount(1);
  await expect(list(page)).toHaveAttribute("aria-label","Thinking");
  await expect(accessPicker(page)).toHaveAttribute("aria-expanded","false");
  await page.keyboard.press("End");
  await expect(levelOption(page,"xhigh")).toBeFocused();
  await page.keyboard.press("Home");
  await expect(levelOption(page,"")).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(levelOption(page,"xhigh")).toBeFocused();
  // Tab closes it with the keyboard back on the picker; a press outside closes it with the keyboard where the press put it.
  await page.keyboard.press("Tab");
  await expect(list(page)).toHaveCount(0);
  await expect(thinkingPicker(page)).toBeFocused();
  await openPicker(page,thinkingPicker(page));
  // The list opens up over the text box from the picker's left edge: the press is on the text box's right end, which it leaves clear.
  const [box,over]=await Promise.all([input(page).boundingBox(),list(page).boundingBox()]);
  expect(box.x+box.width-16).toBeGreaterThan(over.x+over.width);
  await input(page).click({position:{x:box.width-16,y:box.height/2}});
  await expect(list(page)).toHaveCount(0);
  await expect(input(page)).toBeFocused();
  await expect(thinkingPicker(page)).toHaveAttribute("data-tb-level","");
  await expect(accessPicker(page)).toHaveAttribute("data-tb-access","supervised");
  expect(await driver(page,"settingsSaves")).toEqual([]);
});

test("COMPOSER-PICKS-01 a: Full access picked while the models load stays picked when the default access level (Supervised) answers after it, and the send goes with it",async({page})=>{
  await openPage(page,"new");
  await driver(page,"settings",null);
  await driver(page,"models","loading","");
  await expect(sendButton(page)).toHaveAttribute("data-tb-reason","empty");
  await expect(modelPicker(page)).toHaveAttribute("aria-disabled","true");
  await openPicker(page,accessPicker(page));
  await accessOption(page,"full").click();
  await expect(accessPicker(page)).toHaveAttribute("data-tb-access","full");
  await input(page).fill("Hi");
  await expect(sendButton(page)).toHaveAttribute("data-tb-reason","models-loading");
  await driver(page,"settings",{defaultPermissionMode:"supervised",newThread:null});
  await driver(page,"models","ready","");
  await expect(modelPicker(page)).toHaveAttribute("data-tb-model","gpt-6-luna");
  await expect(accessPicker(page)).toHaveAttribute("data-tb-access","full");
  await input(page).press("Enter");
  await expect.poll(()=>sends(page)).toHaveLength(1);
  expect((await sends(page))[0].picks).toMatchObject({model:"gpt-6-luna",permissionMode:"full"});
});

test("COMPOSER-PICKS-01: a thread that opens slowly sends nothing at the default model and access level: until it is read Send waits and the picker names the harness alone, then the send goes with the thread's own",async({page})=>{
  await openPage(page);
  await driver(page,"settings",{defaultPermissionMode:"full",newThread:{harness:"native",profile:null,provider:null,model:"gpt-5"}});
  await driver(page,"slowReads","th-twenty",1_000);
  await openPlace(page,"th-twenty");
  await input(page).fill("Fix B");
  await expect(sendButton(page)).toHaveAttribute("data-tb-reason","opening");
  await expect(sendButton(page)).toHaveAttribute("title","Opening the thread");
  await expect(modelPicker(page)).toHaveAttribute("data-tb-model","");
  await expect(modelPicker(page)).toHaveText("Trebell Native");
  await input(page).press("Enter");
  await frames(page);
  expect(await submits(page)).toEqual([]);
  // Read, the thread shows its own model and level, and the send goes with them.
  await expect(modelPicker(page)).toHaveAttribute("data-tb-model","gpt-5.6");
  await expect(accessPicker(page)).toHaveAttribute("data-tb-access","supervised");
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","ready");
  await expect(input(page)).toHaveValue("Fix B");
  await input(page).press("Enter");
  await expect.poll(()=>submits(page)).toHaveLength(1);
  expect((await submits(page))[0].params).toMatchObject({target:{threadId:"th-twenty"},model:"gpt-5.6",permissionMode:"supervised",draft:{text:"Fix B"}});
});

test("COMPOSER-PICKS-01, COMPOSER-ACCESS-01: a thread the window knows only from a phase of its running turn is not read yet: the default Full access is never shown or sent, a follow-up waits for the read, and then goes at the thread's own level",async({page})=>{
  await openPage(page);
  // th-twenty's turn starts while the window is away, so the window never sees its start, only its stopping phase once it is back.
  await driver(page,"connect",false);
  await driver(page,"turn","th-twenty");
  await driver(page,"connect",true);
  await driver(page,"stopping","th-twenty");
  await driver(page,"settings",{defaultPermissionMode:"full",newThread:{harness:"native",profile:null,provider:null,model:"gpt-5"}});
  await driver(page,"holdReads","th-twenty");
  await openPlace(page,"th-twenty");
  await input(page).fill("Then the docs");
  await expect(sendButton(page)).toHaveAttribute("data-tb-mode","queue");
  await expect(sendButton(page)).toHaveAttribute("data-tb-reason","opening");
  await expect(sendButton(page)).toHaveAttribute("title","Opening the thread");
  await expect(accessPicker(page)).toHaveAttribute("data-tb-access","supervised");
  await expect(modelPicker(page)).toHaveText("Trebell Native");
  await input(page).press("Enter");
  await frames(page);
  expect(await submits(page)).toEqual([]);
  // Read, the thread shows its own level and model, and the follow-up goes with them.
  await driver(page,"releaseReads");
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","ready");
  await expect(sendButton(page)).toHaveAttribute("data-tb-mode","queue");
  await expect(accessPicker(page)).toHaveAttribute("data-tb-access","supervised");
  await expect(modelPicker(page)).toHaveAttribute("data-tb-model","gpt-5.6");
  await input(page).press("Enter");
  await expect.poll(()=>submits(page)).toHaveLength(1);
  expect((await submits(page))[0].params).toMatchObject({target:{threadId:"th-twenty"},followUp:"queue",permissionMode:"supervised",draft:{text:"Then the docs"}});
});

test("COMPOSER-SEND-01, COMPOSER-PICKS-01: a thread whose read failed says so in the note line with Retry, its Send off with that reason and nothing sent; Retry reads it again, and the send then goes with the thread's own model and level",async({page})=>{
  await openPage(page);
  await driver(page,"settings",{defaultPermissionMode:"full",newThread:{harness:"native",profile:null,provider:null,model:"gpt-5"}});
  await driver(page,"failRead","th-twenty","The thread's store could not be read.");
  await openPlace(page,"th-twenty");
  await input(page).fill("Fix B");
  await expect(sendButton(page)).toHaveAttribute("data-tb-reason","open-failed");
  await expect(sendButton(page)).toHaveAttribute("title","Could not open this thread.");
  await expect(sendButton(page)).toHaveAccessibleName("Could not open this thread.");
  await expect(note(page,"open-failed")).toHaveText("Could not open this thread. Retry");
  await expect(modelPicker(page)).toHaveText("Trebell Native");
  await expect(accessPicker(page)).toHaveAttribute("data-tb-access","supervised");
  await input(page).press("Enter");
  await frames(page);
  expect(await submits(page)).toEqual([]);
  const resumes=async()=>(await driver(page,"sent")).filter(request=>request.method==="thread/resume"&&request.params.threadId==="th-twenty").length;
  expect(await resumes()).toBe(1);
  await hook(page,"composer.retry").click();
  await expect.poll(resumes).toBe(2);
  await expect(note(page,"open-failed")).toHaveCount(0);
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","ready");
  await expect(modelPicker(page)).toHaveAttribute("data-tb-model","gpt-5.6");
  await expect(accessPicker(page)).toHaveAttribute("data-tb-access","supervised");
  await expect(input(page)).toBeFocused();
  await expect(input(page)).toHaveValue("Fix B");
  await input(page).press("Enter");
  await expect.poll(()=>submits(page)).toHaveLength(1);
  expect((await submits(page))[0].params).toMatchObject({target:{threadId:"th-twenty"},model:"gpt-5.6",permissionMode:"supervised",draft:{text:"Fix B"}});
});

test("COMPOSER-ACCESS-01, COMPOSER-PICKS-01: a new draft with nothing picked starts at the default access level and the model Settings names for new threads, once the settings answer",async({page})=>{
  await openPage(page,"new");
  await driver(page,"settings",{defaultPermissionMode:"auto",newThread:{harness:"native",profile:null,provider:null,model:"gpt-5"}});
  await expect(accessPicker(page)).toHaveAttribute("data-tb-access","auto");
  await expect(modelPicker(page)).toHaveAttribute("data-tb-model","gpt-5");
  // A thread shows its own level, those its last turn ran with, whatever the default.
  await openPlace(page,"th-twenty");
  await expect(accessPicker(page)).toHaveAttribute("data-tb-access","supervised");
  await expect(modelPicker(page)).toHaveAttribute("data-tb-model","gpt-5.6");
});

test("COMPOSER-PICKS-01 c: the last model used with Trebell Native, Claude Opus 5, is the new draft's after a reload where the list offers it, and the list's own default where it does not",async({page})=>{
  await openPage(page,"new");
  await driver(page,"catalog",ANTHROPIC);
  await expect(modelPicker(page)).toHaveText("Choose a model");
  await openPicker(page,modelPicker(page));
  await modelOption(page,"claude-opus-5").click();
  await expect(modelPicker(page)).toHaveText("Trebell Native, Claude Opus 5");
  expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)??"null"),COMPOSER_KEY)).toEqual({lastModel:{native:"claude-opus-5"}});
  await openPage(page,"new",{reload:true});
  await driver(page,"catalog",ANTHROPIC);
  await expect(modelPicker(page)).toHaveAttribute("data-tb-model","claude-opus-5");
  await expect(modelPicker(page)).toHaveText("Trebell Native, Claude Opus 5");
  // A list that does not offer it lands on its own default, and the last model is kept for a list that does.
  await driver(page,"catalog",OPENAI);
  await expect(modelPicker(page)).toHaveAttribute("data-tb-model","gpt-6-luna");
  expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)??"null"),COMPOSER_KEY)).toEqual({lastModel:{native:"claude-opus-5"}});
  await driver(page,"catalog",ANTHROPIC);
  await expect(modelPicker(page)).toHaveAttribute("data-tb-model","claude-opus-5");
});

test("COMPOSER-PICKS-01: a model and an access level picked in one thread are that thread's, through switches to another thread and the new draft, and change nothing until its next message",async({page})=>{
  await openPage(page);
  await openPicker(page,modelPicker(page));
  await modelOption(page,"gpt-5").click();
  await openPicker(page,accessPicker(page));
  await accessOption(page,"full").click();
  await expect(modelPicker(page)).toHaveAttribute("data-tb-model","gpt-5");
  await expect(accessPicker(page)).toHaveAttribute("data-tb-access","full");
  const before=(await driver(page,"sent")).length;
  await openPlace(page,"th-twenty");
  await expect(modelPicker(page)).toHaveAttribute("data-tb-model","gpt-5.6");
  await expect(accessPicker(page)).toHaveAttribute("data-tb-access","supervised");
  await openPlace(page,"new");
  await expect(accessPicker(page)).toHaveAttribute("data-tb-access","supervised");
  await openPlace(page,"th-forty");
  await expect(modelPicker(page)).toHaveAttribute("data-tb-model","gpt-5");
  await expect(accessPicker(page)).toHaveAttribute("data-tb-access","full");
  // The picks sent nothing to the server: no settings change and no send, only the reads of the threads opened.
  const since=(await driver(page,"sent")).slice(before).map(request=>request.method);
  expect(since.filter(method=>method==="thread/settings/update"||method==="trebell/turn/submit")).toEqual([]);
  const params=await sendInThread(page,"th-forty","Fix the offsets");
  expect([params.model,params.permissionMode]).toEqual(["gpt-5","full"]);
});
