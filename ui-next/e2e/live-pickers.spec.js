import { test, expect } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { writeFileCall } from "../../ui/e2e/relay-history-harness.js";
import { hook } from "./helpers.js";
import { bridgeToRelay, gate, NATIVE_CATALOG, routeNativeModels, startScriptedRelay } from "./relay-bridge.js";

// The composer's pickers in the app (U1-13a, docs/ui-spec/04-composer.md: COMPOSER-PICKS-01, COMPOSER-MODEL-01, COMPOSER-EFFORT-01 and
// COMPOSER-ACCESS-01) on Trebell's real relay, Trebell Native's provider scripted call by call (relay-bridge.js), with the e2e server's
// own settings (GET and POST /api/settings), which each test that changes them puts back as it found them. A thread opens with the model
// and the access level its last turn ran with; Auto-accept edits picked goes with the submit, the turn runs at it and its write needs no
// approval; Thinking and Speed picked are saved in the classic's shape, go with the send and are still picked after a reload, also when
// picked while the settings read is on its way; Ctrl+Shift+M opens and closes the model picker; and a thread whose resume failed sends
// nothing until Retry reads it again. The gallery's checks of the pickers are composer-pickers.spec.js'.

const input=page=>hook(page,"composer.input");
const sendButton=page=>hook(page,"composer.send");
const modelPicker=page=>hook(page,"composer.model");
const thinkingPicker=page=>hook(page,"composer.thinking");
const speedPicker=page=>hook(page,"composer.speed");
const accessPicker=page=>hook(page,"composer.access");
const list=page=>page.locator('[data-tb-layer="picker"]');
const modelOption=(page,id)=>page.locator(`[data-tb="composer.model.option"][data-tb-model="${id}"]`);
const levelOption=(page,level)=>page.locator(`[data-tb="composer.thinking.option"][data-tb-level="${level}"]`);
const speedOption=(page,speed)=>list(page).locator(`[role="menuitemradio"][data-tb-speed="${speed}"]`);
const accessOption=(page,level)=>list(page).locator(`[role="menuitemradio"][data-tb-access="${level}"]`);
/** The id of the newest turn drawn, from its message's row. */
const newestTurn=page=>page.locator('[data-tb="turn.item"][data-tb-kind="userMessage"][data-tb-state="sent"]').last().getAttribute("data-tb-turn-id");
const workingLine=(page,turnId)=>page.locator(`[data-tb="turn.working"][data-tb-turn-id="${turnId}"]`);

// Trebell Native on OpenAI, as the GUI server answers GET /api/models, and as the relay's submit checks a send's model against it.
const OPENAI_CATALOG={
  provider:"openai",agentRuntime:"native",ready:true,models:["gpt-5.6","gpt-6-luna"],defaultModel:"gpt-6-luna",error:null,
  metadata:{provider:"openai",models:[{id:"gpt-6-luna",name:"GPT-6 Luna",created:1_790_000_000},{id:"gpt-5.6",name:"GPT-5.6",created:1_780_000_000}]},
};

/**
 * A Native thread whose turns ran before the window opened, as the relay stores them: access is the level the thread started at, which
 * its record keeps; each turn is {user, reply, model, modelLabel, access}, what it ran with. provider: whose models it runs on, where that is
 * another one than the harness's own, since a thread is only ever offered those.
 */
function seedThread(harness,name,{access,provider=null,turns=[]}){
  const thread=harness.seedThread(name,[]);
  harness.threadStore.update(thread.id,{providerMeta:{...thread.providerMeta,permissionProfile:access,...(provider?{modelProvider:provider}:{})}});
  turns.forEach((step,index)=>{
    const turn=harness.threadStore.addTurn(thread.id,{inputText:step.user,items:[{type:"agentMessage",id:`reply-${index}`,text:step.reply}],model:step.model,modelLabel:step.modelLabel,permissionProfile:step.access});
    harness.threadStore.finishTurn(thread.id,turn.id,{status:"completed"});
  });
  return thread;
}

/** Opens a thread's address with the page's socket on the relay and the model list given, and waits for the socket and the thread. */
async function openThread(page,harness,threadId,catalog=NATIVE_CATALOG){
  const bridge=await bridgeToRelay(page,harness);
  await routeNativeModels(page,catalog);
  await page.goto(`/next/thread/${encodeURIComponent(threadId)}`);
  await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
  await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id",threadId);
  return bridge;
}

/** Opens a picker with a click and waits for its list. */
async function openPicker(page,picker){
  await picker.click();
  await expect(picker).toHaveAttribute("aria-expanded","true");
  await expect(list(page)).toBeVisible();
}

/** The e2e server's saved Thinking levels and Speeds, as GET /api/settings answers them. */
const savedPicks=async page=>{
  const settings=await (await page.request.get("/api/settings")).json();
  return {modelReasoningEfforts:settings.modelReasoningEfforts??{},modelServiceTiers:settings.modelServiceTiers??{}};
};
/** Saves Thinking levels and Speeds on the e2e server, each map whole, as the classic and the new UI save them. */
const savePicks=async(page,picks)=>{
  const response=await page.request.post("/api/settings",{data:picks});
  expect(response.ok()).toBe(true);
};

test("COMPOSER-PICKS-01 b, COMPOSER-ACCESS-01 b: a thread opens with the model and the access level its last turn ran with, GPT-5.6 at Auto, and another at Full access, over the default Supervised",async({page})=>{
  const {harness}=await startScriptedRelay();
  try{
    const auto=seedThread(harness,"Count the offsets",{access:"supervised",turns:[
      {user:"Where are the offsets kept?",reply:"In parser.mjs.",model:"gpt-5.6",modelLabel:"GPT-5.6",access:"supervised"},
      {user:"Count them",reply:"There are three.",model:"gpt-5.6",modelLabel:"GPT-5.6",access:"auto"},
    ]});
    const full=seedThread(harness,"Clean the build",{access:"auto",turns:[{user:"Clean the build",reply:"Cleaned.",model:"gpt-5.6",modelLabel:"GPT-5.6",access:"full"}]});
    expect((await (await page.request.get("/api/settings")).json()).defaultPermissionMode).toBe("supervised");
    await openThread(page,harness,auto.id);
    await expect(modelPicker(page)).toHaveAttribute("data-tb-model","gpt-5.6");
    await expect(modelPicker(page)).toHaveText("Trebell Native, GPT-5.6");
    await expect(accessPicker(page)).toHaveAttribute("data-tb-access","auto");
    await expect(accessPicker(page)).toHaveAccessibleName("Access Auto");
    await page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${full.id}"]`).click();
    await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id",full.id);
    await expect(accessPicker(page)).toHaveAttribute("data-tb-access","full");
    await expect(accessPicker(page)).toHaveAccessibleName("Access Full access");
    // And after a reload, read from the server again.
    await page.reload();
    await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
    await expect(accessPicker(page)).toHaveAttribute("data-tb-access","full");
    await expect(modelPicker(page)).toHaveAttribute("data-tb-model","gpt-5.6");
  }finally{await harness.close()}
});

test("COMPOSER-ACCESS-01 a: in a thread at Supervised, Auto-accept edits picked goes with the submit as edits, the turn's meta reads Auto-accept edits, and its write runs with no approval asked",async({page})=>{
  test.setTimeout(120_000);
  const {harness,script}=await startScriptedRelay();
  try{
    const thread=seedThread(harness,"Write the notes",{access:"supervised",turns:[{user:"What is left?",reply:"The notes.",model:"gpt-5.6",modelLabel:"GPT-5.6",access:"supervised"}]});
    script.push(()=>({toolCalls:[writeFileCall("call-notes","notes.txt","notes\n")]}),()=>({text:"Wrote notes.txt."}));
    const bridge=await openThread(page,harness,thread.id);
    await expect(accessPicker(page)).toHaveAttribute("data-tb-access","supervised");
    await openPicker(page,accessPicker(page));
    await accessOption(page,"edits").click();
    await expect(accessPicker(page)).toHaveAttribute("data-tb-access","edits");
    const seeded=await newestTurn(page);
    await input(page).fill("Write notes.txt with the word notes");
    await expect(sendButton(page)).toHaveAttribute("data-tb-state","ready");
    await input(page).press("Enter");
    await expect.poll(()=>newestTurn(page),{message:"the turn starts"}).not.toBe(seeded);
    const turnId=await newestTurn(page);
    await expect(workingLine(page,turnId)).toHaveAttribute("data-tb-state","ended",{timeout:30_000});
    await expect(workingLine(page,turnId)).toHaveAttribute("data-tb-outcome","finished");
    await expect(workingLine(page,turnId).locator('[data-tb="turn.meta"]')).toHaveText("Trebell Native, GPT-5.6, Auto-accept edits");
    // One submit, at Auto-accept edits in the thread's own folder; the server's turn ran at it, and the write ran without asking.
    const submits=bridge.sent("trebell/turn/submit");
    expect(submits).toHaveLength(1);
    expect(submits[0].params).toMatchObject({target:{threadId:thread.id},model:"gpt-5.6",permissionMode:"edits",workspaceMode:"current"});
    expect(harness.turns(thread).at(-1)?.permissionProfile).toBe("edits");
    expect(existsSync(join(harness.repo,"notes.txt"))&&readFileSync(join(harness.repo,"notes.txt"),"utf8")).toBe("notes\n");
    expect(bridge.requests().filter(request=>request.method==="item/tool/requestApproval")).toEqual([]);
    // The thread runs at its new level from then on: the picker reads it after a reload.
    await page.reload();
    await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
    await expect(accessPicker(page)).toHaveAttribute("data-tb-access","edits");
  }finally{await harness.close()}
});

test("COMPOSER-EFFORT-01 b: High and Fast picked on GPT-6 Luna are saved in the server's settings in the classic's shape, go with the send as thinking high and speed fast, and are both still picked after a reload",async({page})=>{
  test.setTimeout(120_000);
  const {harness,script}=await startScriptedRelay({submit:{models:async()=>OPENAI_CATALOG}});
  const before=await savedPicks(page);
  try{
    const thread=seedThread(harness,"Speed it up",{access:"supervised",provider:"openai"});
    script.push(()=>({text:"Done."}));
    const bridge=await openThread(page,harness,thread.id,OPENAI_CATALOG);
    await expect(modelPicker(page)).toHaveAttribute("data-tb-model","gpt-5.6");
    await openPicker(page,modelPicker(page));
    await modelOption(page,"gpt-6-luna").click();
    await expect(thinkingPicker(page)).toHaveAttribute("data-tb-level","max");
    await openPicker(page,thinkingPicker(page));
    await levelOption(page,"high").click();
    await expect(thinkingPicker(page)).toHaveAttribute("data-tb-level","high");
    await openPicker(page,speedPicker(page));
    await speedOption(page,"fast").click();
    await expect(speedPicker(page)).toHaveAttribute("data-tb-speed","fast");
    await expect(thinkingPicker(page)).toHaveAttribute("data-tb-level","high");
    await expect.poll(()=>savedPicks(page)).toEqual({
      modelReasoningEfforts:{...before.modelReasoningEfforts,"native:openai:gpt-6-luna":"high"},
      modelServiceTiers:{...before.modelServiceTiers,"native:openai:gpt-6-luna":"fast"},
    });
    await input(page).fill("Hi");
    await expect(sendButton(page)).toHaveAttribute("data-tb-state","ready");
    await input(page).press("Enter");
    await expect.poll(()=>bridge.sent("trebell/turn/submit").length).toBe(1);
    expect(bridge.sent("trebell/turn/submit")[0].params).toMatchObject({model:"gpt-6-luna",provider:"openai",thinking:"high",speed:"fast"});
    const turnId=await newestTurn(page);
    await expect(workingLine(page,turnId)).toHaveAttribute("data-tb-state","ended",{timeout:30_000});
    await page.reload();
    await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
    await expect(modelPicker(page)).toHaveAttribute("data-tb-model","gpt-6-luna");
    await expect(thinkingPicker(page)).toHaveAttribute("data-tb-level","high");
    await expect(speedPicker(page)).toHaveAttribute("data-tb-speed","fast");
  }finally{
    await savePicks(page,before);
    await harness.close();
  }
});

for(const reset of [false,true])test(`WIRE-COEXIST-02: a delayed Thinking save in another window cannot ${reset?"restore a cleared level":"erase another model's level"}`,async({page,context})=>{
  const other=await context.newPage(),waiting=gate();
  const {harness}=await startScriptedRelay();
  const before=await savedPicks(page);
  const first="native:openai:gpt-5.6",second="native:openai:gpt-6-luna";
  try{
    const efforts={...before.modelReasoningEfforts,[first]:"low",[second]:"medium"};
    await savePicks(page,{modelReasoningEfforts:efforts});
    const thread=seedThread(harness,"Check both levels",{access:"supervised",provider:"openai"});
    await openThread(page,harness,thread.id,OPENAI_CATALOG);
    await expect(thinkingPicker(page)).toHaveAttribute("data-tb-level","low");
    await openThread(other,harness,thread.id,OPENAI_CATALOG);
    await openPicker(other,modelPicker(other));
    await modelOption(other,"gpt-6-luna").click();
    await expect(thinkingPicker(other)).toHaveAttribute("data-tb-level","medium");
    await other.route(/\/api\/settings$/,async route=>{
      if(route.request().method()==="POST")await waiting.at();
      await route.fallback();
    });
    await openPicker(other,thinkingPicker(other));
    await levelOption(other,"high").click();
    await waiting.reached;
    await openPicker(page,thinkingPicker(page));
    await levelOption(page,reset?"":"high").click();
    if(reset)delete efforts[first];
    else efforts[first]="high";
    await expect.poll(()=>savedPicks(page)).toEqual({...before,modelReasoningEfforts:efforts});
    waiting.go();
    efforts[second]="high";
    await expect.poll(()=>savedPicks(page)).toEqual({...before,modelReasoningEfforts:efforts});
    await page.reload();
    await expect(modelPicker(page)).toHaveAttribute("data-tb-model","gpt-5.6");
    await expect(thinkingPicker(page)).toHaveAttribute("data-tb-level",reset?"":"high");
    await openPicker(page,modelPicker(page));
    await modelOption(page,"gpt-6-luna").click();
    await expect(thinkingPicker(page)).toHaveAttribute("data-tb-level","high");
  }finally{
    waiting.go();
    await other.close();
    await savePicks(page,before);
    await harness.close();
  }
});

test("WIRE-COEXIST-02: an interrupted Thinking reply cannot undo a reset in the other window on the next save",async({page,context})=>{
  const other=await context.newPage(),waiting=gate();
  const {harness}=await startScriptedRelay();
  const before=await savedPicks(page);
  const first="native:openai:gpt-5.6",second="native:openai:gpt-6-luna";
  try{
    const efforts={...before.modelReasoningEfforts,[first]:"low",[second]:"medium"};
    await savePicks(page,{modelReasoningEfforts:efforts});
    const thread=seedThread(harness,"Check both levels",{access:"supervised",provider:"openai"});
    await openThread(page,harness,thread.id,OPENAI_CATALOG);
    await openThread(other,harness,thread.id,OPENAI_CATALOG);
    await expect(thinkingPicker(other)).toHaveAttribute("data-tb-level","low");
    await page.route(/\/api\/settings$/,async route=>{
      // Apply the save, then lose its reply after the other window has reset the model.
      const response=await route.fetch();
      expect(response.ok()).toBe(true);
      await waiting.at();
      await route.abort("failed");
    },{times:1});
    await openPicker(page,thinkingPicker(page));
    await levelOption(page,"high").click();
    await waiting.reached;
    expect((await savedPicks(page)).modelReasoningEfforts[first]).toBe("high");
    await openPicker(other,thinkingPicker(other));
    await levelOption(other,"").click();
    delete efforts[first];
    await expect.poll(()=>savedPicks(page)).toEqual({...before,modelReasoningEfforts:efforts});
    await openPicker(page,modelPicker(page));
    await modelOption(page,"gpt-6-luna").click();
    await openPicker(page,thinkingPicker(page));
    await levelOption(page,"high").click();
    waiting.go();
    await expect.poll(async()=>(await savedPicks(page)).modelReasoningEfforts[second]).toBe("high");
    expect(await savedPicks(page)).toEqual({...before,modelReasoningEfforts:{...efforts,[second]:"high"}});
  }finally{
    waiting.go();
    await other.close();
    await savePicks(page,before);
    await harness.close();
  }
});

test("WIRE-COEXIST-02: a scoped model save rejects other settings before applying any of them",async({page})=>{
  const before=await savedPicks(page);
  const model="native:openai:gpt-5.6";
  try{
    const response=await page.request.post("/api/settings",{headers:{"x-trebell-model-picks":encodeURIComponent(JSON.stringify([model]))},data:{modelReasoningEfforts:{[model]:"high"},modelServiceTiers:{}}});
    expect(response.status()).toBe(400);
    expect(await savedPicks(page)).toEqual(before);
  }finally{await savePicks(page,before)}
});

test("COMPOSER-PICKS-01: a Thinking level picked while the settings read is on its way stays picked when the server answers with another saved for the model, and is saved over it",async({page})=>{
  const {harness}=await startScriptedRelay({submit:{models:async()=>OPENAI_CATALOG}});
  const before=await savedPicks(page);
  try{
    await savePicks(page,{...before,modelReasoningEfforts:{...before.modelReasoningEfforts,"native:openai:gpt-5.6":"low"}});
    const thread=seedThread(harness,"Think it over",{access:"supervised",provider:"openai"});
    // The page's read of the settings waits until the test lets it go; its saves go at once.
    let release=()=>{};
    const held=new Promise(resolve=>{release=resolve});
    await page.route(/\/api\/settings$/,async route=>{if(route.request().method()==="GET")await held;await route.fallback()});
    await openThread(page,harness,thread.id,OPENAI_CATALOG);
    await expect(thinkingPicker(page)).toHaveAttribute("data-tb-level","");
    await input(page).fill("Hi");
    // Until the settings are read a send would go without the level saved for its model, so it waits for them.
    await expect(sendButton(page)).toHaveAttribute("data-tb-reason","models-loading");
    await openPicker(page,thinkingPicker(page));
    await levelOption(page,"high").click();
    await expect(thinkingPicker(page)).toHaveAttribute("data-tb-level","high");
    release();
    await expect(sendButton(page)).toHaveAttribute("data-tb-state","ready");
    await expect(thinkingPicker(page)).toHaveAttribute("data-tb-level","high");
    await expect.poll(()=>savedPicks(page).then(picks=>picks.modelReasoningEfforts["native:openai:gpt-5.6"])).toBe("high");
    await page.reload();
    await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
    await expect(thinkingPicker(page)).toHaveAttribute("data-tb-level","high");
  }finally{
    await savePicks(page,before);
    await harness.close();
  }
});

test("COMPOSER-MODEL-01, KEYS-TABLE-01: Ctrl+Shift+M opens the model picker with the keyboard on the checked model and closes it again, the keyboard back on the picker; held, it opens once",async({page})=>{
  const {harness}=await startScriptedRelay();
  try{
    const thread=seedThread(harness,"Pick a model",{access:"supervised",turns:[]});
    await openThread(page,harness,thread.id);
    await expect(modelPicker(page)).toHaveAttribute("data-tb-model","gpt-5.6");
    await expect(modelPicker(page)).toHaveAttribute("data-tb-shortcut","modelPicker");
    await input(page).click();
    await page.keyboard.press("Control+Shift+M");
    await expect(modelPicker(page)).toHaveAttribute("aria-expanded","true");
    await expect(modelOption(page,"gpt-5.6")).toBeFocused();
    await page.keyboard.press("Control+Shift+M");
    await expect(list(page)).toHaveCount(0);
    await expect(modelPicker(page)).toBeFocused();
    await expect(input(page)).toHaveValue("");
    // Held for about 1 s, the key opens the picker once, however many repeats come.
    await page.keyboard.down("Control");
    await page.keyboard.down("Shift");
    for(let repeat=0;repeat<30;repeat+=1){await page.keyboard.down("M");await page.waitForTimeout(33)}
    await page.keyboard.up("M");
    await page.keyboard.up("Shift");
    await page.keyboard.up("Control");
    await expect(list(page)).toBeVisible();
    await expect(modelOption(page,"gpt-5.6")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(list(page)).toHaveCount(0);
    await expect(modelPicker(page)).toBeFocused();
  }finally{await harness.close()}
});

test("COMPOSER-SEND-01, COMPOSER-PICKS-01: a thread whose resume fails says so with Retry and sends nothing, not even at the default Full access; Retry reads it again, and the send then goes at the thread's own level",async({page})=>{
  test.setTimeout(90_000);
  const {harness}=await startScriptedRelay();
  try{
    const thread=seedThread(harness,"Read on the second try",{access:"supervised",turns:[{user:"Count the offsets",reply:"Three.",model:"gpt-5.6",modelLabel:"GPT-5.6",access:"supervised"}]});
    // The settings' default access level is Full access, as the page reads GET /api/settings; the server's own settings stay as they are.
    await page.route(/\/api\/settings$/,async route=>{
      if(route.request().method()!=="GET")return route.fallback();
      const response=await route.fetch();
      await route.fulfill({response,json:{...await response.json(),defaultPermissionMode:"full"}});
    });
    // The thread's first resume fails, as a server that cannot read the thread answers; the relay answers every other request.
    let failing=true;
    const failFirst=message=>{
      if(!failing||message.method!=="thread/resume"||message.params?.threadId!==thread.id)return null;
      failing=false;
      return {error:{code:-32603,message:"The thread's store could not be read."}};
    };
    const bridge=await bridgeToRelay(page,harness,{answer:failFirst});
    await routeNativeModels(page);
    const resumes=()=>bridge.sent("thread/resume").filter(message=>message.params?.threadId===thread.id).length;
    await page.goto(`/next/thread/${encodeURIComponent(thread.id)}`);
    await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
    await expect.poll(resumes).toBe(1);
    await input(page).fill("Write the notes");
    await expect(sendButton(page)).toHaveAttribute("data-tb-reason","open-failed");
    await expect(page.locator('[data-tb="composer.note"][data-tb-kind="open-failed"]')).toHaveText("Could not open this thread. Retry");
    await expect(accessPicker(page)).toHaveAttribute("data-tb-access","supervised");
    await expect(modelPicker(page)).toHaveText("Trebell Native");
    await input(page).press("Enter");
    expect(bridge.sent("trebell/turn/submit")).toEqual([]);
    expect(resumes()).toBe(1);
    await hook(page,"composer.retry").click();
    await expect(sendButton(page)).toHaveAttribute("data-tb-state","ready");
    expect(resumes()).toBe(2);
    await expect(accessPicker(page)).toHaveAttribute("data-tb-access","supervised");
    await expect(modelPicker(page)).toHaveAttribute("data-tb-model","gpt-5.6");
    await expect(input(page)).toHaveValue("Write the notes");
    await input(page).press("Enter");
    await expect.poll(()=>bridge.sent("trebell/turn/submit").length).toBe(1);
    expect(bridge.sent("trebell/turn/submit")[0].params).toMatchObject({target:{threadId:thread.id},model:"gpt-5.6",permissionMode:"supervised",followUp:null});
    await expect.poll(()=>harness.turns(thread).length,{timeout:20_000}).toBe(2);
    expect(harness.turns(thread).at(-1)?.permissionProfile).toBe("supervised");
  }finally{await harness.close()}
});
