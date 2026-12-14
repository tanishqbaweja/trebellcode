import { test, expect } from "@playwright/test";
import { hook } from "./helpers.js";

// The conversation's first part (U1-6, docs/ui-spec/03-conversation.md) on recorded frames: the gallery's conversation page
// (ui-next/src/gallery/conversation/ConversationPage.tsx) plays one of the conversation's sequences (ui-next/src/player/
// conversation-sequences.ts) into a store of its own through the timeline adapter, and the conversation draws it in the virtual list,
// as a window that shows thread th-41 draws it. "After a reload" opens the same thread again in a new store, read as the server stores
// it. Each test is named by the spec item and the check it holds; a check whose other half belongs to a later item (the composer, the
// fold line, tool steps, Markdown) holds the part this item draws, and its title says which part. The page's controls are
// window.__tbConversation.

const PAGE="/next/gallery/conversation";
const SETTLE_MS=8_000;

// Runs in the page: the waits the checks use.
function installReader(settleMs){
  const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve()));
  window.__tbReader={
    frame,
    // Waits until the conversation's scroll position, its scroll height and the rows it draws have not changed for 10 frames, for at
    // most settleMs. Returns null once settled, or else what kept changing.
    async settle(){
      const started=performance.now();
      let last=null,quiet=0;
      while(quiet<10){
        if(performance.now()-started>settleMs)return `the conversation did not settle in ${settleMs} ms: ${JSON.stringify(last)}`;
        await frame();
        const el=document.querySelector('[data-tb="conv.scroller"]');
        const state=el?[Math.round(el.scrollTop),el.scrollHeight,el.querySelectorAll("[data-tb-row-id]").length].join(" "):"none";
        if(state===last&&el)quiet+=1;else quiet=0;
        last=state;
      }
      return null;
    },
    // The drawn rows' keys, top to bottom.
    keys(){
      const rows=[...document.querySelectorAll('[data-tb="conv.scroller"] [data-tb-row-id]')];
      return rows.map(row=>({key:row.dataset.tbRowId,top:row.getBoundingClientRect().top})).sort((a,b)=>a.top-b.top).map(row=>row.key);
    },
  };
}

const driver=page=>page.evaluateHandle(()=>window.__tbConversation);

async function settle(page){
  expect(await page.evaluate(()=>window.__tbReader.settle())).toBeNull();
}

async function open(page){
  await page.addInitScript(installReader,SETTLE_MS);
  await page.goto(PAGE);
  await expect(hook(page,"gallery.conversation")).toBeVisible();
  await expect(hook(page,"conv.scroller")).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>window.__tbConversation?.sequence()??null)).toBe("liveTurn");
}

/** Starts a sequence from its first step, live; reopened: the same thread opened again as after a reload. */
async function load(page,name,{reopened=false}={}){
  await page.evaluate(([name,reopened])=>reopened?window.__tbConversation.reload():window.__tbConversation.load(name),[name,reopened]);
  await expect.poll(()=>page.evaluate(()=>{const d=window.__tbConversation;return d?`${d.sequence()} ${d.reopened()} ${d.sent().length} ${d.next()?.at}`:null})).toBe(`${name} ${reopened} 0 0`);
}

/** Plays the steps up to a time of the sequence (all of them when none is given), then waits for the conversation to settle. */
async function playTo(page,at=null){
  await page.evaluate(at=>window.__tbConversation.playTo(at??undefined),at);
  await settle(page);
}

const row=(page,key)=>page.locator(`[data-tb="conv.scroller"] [data-tb-row-id="${key.replace(/"/g,'\\"')}"]`);
const item=(page,itemId)=>page.locator(`[data-tb="turn.item"][data-tb-item-id="${itemId}"]`);
const rowKey=(...parts)=>JSON.stringify(parts);
const keysOf=page=>page.evaluate(()=>window.__tbReader.keys());
const modelKeys=page=>page.evaluate(()=>window.__tbConversation.rows().map(row=>row.key));

/** Shows the row with this key at the top of the view, so a check of a row far from the end reads it drawn. */
async function show(page,key){
  const index=await page.evaluate(key=>window.__tbConversation.rows().findIndex(row=>row.key===key),key);
  expect(index,`the conversation has the row ${key}`).toBeGreaterThanOrEqual(0);
  await page.evaluate(index=>window.__tbConversation.scrollToIndex(index),index);
  await settle(page);
}

const LIVE_ORDER=[
  rowKey("message","th-41","c-20"),
  rowKey("notice","th-41","sub-2b07","checkpoint"),
  rowKey("item","th-41","tu-8","context-pk-8"),
  rowKey("item","th-41","tu-8","segment-tu-8-1"),
  rowKey("item","th-41","tu-8","segment-tu-8-2"),
  rowKey("item","th-41","tu-8","steer-4e1a"),
  rowKey("item","th-41","tu-8","segment-tu-8-3"),
];

test("CONV-ROWS-01 a (this part's rows): a Native turn reads its message, its send's warning, its context, commentary, commentary, a steered message and its final reply, each row drawn as its item starts",async({page})=>{
  await open(page);
  // Each item's row is drawn by the time the frames after its first frame have settled.
  for(const [at,key] of [[710,LIVE_ORDER[0]],[720,LIVE_ORDER[2]],[1200,LIVE_ORDER[3]],[2000,LIVE_ORDER[4]],[2300,LIVE_ORDER[5]],[4000,LIVE_ORDER[6]]]){
    await playTo(page,at);
    await expect(row(page,key),`the row ${key} at ${at} ms`).toHaveCount(1);
  }
  await playTo(page);
  const keys=await keysOf(page);
  expect(keys.filter(key=>LIVE_ORDER.includes(key))).toEqual(LIVE_ORDER);
  expect(keys).toEqual(await modelKeys(page));
});

test("CONV-ROWS-01 b: read back after a reload, the turn is the same items in the same order under the same keys, the send's warning left out",async({page})=>{
  await open(page);
  await playTo(page);
  const live=await keysOf(page);
  await load(page,"liveTurn",{reopened:true});
  await playTo(page);
  expect(await keysOf(page)).toEqual(live.filter(key=>key!==LIVE_ORDER[1]));
});

test("CONV-ROWS-01 d: a stored item of a kind the window does not know draws as a line naming its kind, and the rows after it draw",async({page})=>{
  await open(page);
  await load(page,"storedTurns");
  await playTo(page);
  const unknown=item(page,"future-1");
  await expect(unknown).toHaveAttribute("data-tb-kind","futureKind");
  await expect(unknown).toHaveText("Unknown step: futureKind");
  await expect(item(page,"segment-tu-9-1")).toBeVisible();
  const keys=await keysOf(page);
  expect(keys.indexOf(rowKey("item","th-41","tu-9","segment-tu-9-1"))).toBe(keys.indexOf(rowKey("item","th-41","tu-9","future-1"))+1);
});

test("CONV-ROWS-01 e: a row that breaks while drawing reads that it could not be shown, with Reload, the rows around it draw, and no error screen shows",async({page})=>{
  const errors=[];
  page.on("console",message=>{if(message.type()==="error")errors.push(message.text())});
  await open(page);
  await load(page,"brokenRow");
  await playTo(page);
  const failed=hook(page,"row.failed");
  await expect(failed).toHaveCount(1);
  await expect(failed).toHaveAttribute("data-tb-row-id",rowKey("item","th-41","tu-30","segment-tu-30-1"));
  await expect(failed).toContainText("This part of the conversation could not be shown.");
  await expect(failed.locator('[data-tb="row.reload"]')).toHaveText("Reload");
  await expect(item(page,"user-tu-30")).toBeVisible();
  await expect(item(page,"segment-tu-30-2")).toBeVisible();
  await expect(item(page,"segment-tu-31-1")).toBeVisible();
  await expect(hook(page,"error.screen")).toHaveCount(0);
  expect(errors.some(text=>/could not be drawn/.test(text)),"the break goes to the console").toBe(true);
  // Once the row no longer breaks, its Reload draws it again in its place.
  await page.evaluate(()=>window.__tbConversation.mend());
  await failed.locator('[data-tb="row.reload"]').click();
  await expect(failed).toHaveCount(0);
  await expect(item(page,"segment-tu-30-1")).toHaveText("I'll read the parser first.");
});

test("CONV-ROWS-01 g (the message's key): a message sent from this window keeps its client id's key live and after a reload; a steered message, with none, its item's",async({page})=>{
  await open(page);
  await playTo(page,710);
  await expect(row(page,rowKey("message","th-41","c-20"))).toHaveCount(1);
  await playTo(page);
  await expect(row(page,rowKey("message","th-41","c-20"))).toHaveAttribute("data-tb-item-id","user-tu-8");
  await expect(item(page,"steer-4e1a")).toHaveAttribute("data-tb-row-id",rowKey("item","th-41","tu-8","steer-4e1a"));
  await load(page,"liveTurn",{reopened:true});
  await playTo(page);
  await expect(row(page,rowKey("message","th-41","c-20"))).toHaveAttribute("data-tb-item-id","user-tu-8");
});

test("CONV-MSG-01 a (the server's copy): the message reads its text with each file it went with by its name, its path in the name's tooltip, the same after a reload",async({page})=>{
  await open(page);
  const check=async()=>{
    const message=item(page,"user-tu-8");
    await expect(message).toHaveAttribute("data-tb-state","sent");
    await expect(message.locator("[data-tb-data]").first()).toHaveText("Fix the offsets");
    const files=message.locator('[data-tb="message.file"]');
    await expect(files).toHaveCount(2);
    await expect(files.nth(0)).toHaveAttribute("data-tb-file-kind","file");
    await expect(files.nth(0)).toHaveText("log.txt");
    await expect(files.nth(0).locator("[title]")).toHaveAttribute("title","H:/trebell-home/attachments/1765350400123-4f2a9c1e-log.txt");
    // A file with no name of its own reads by its path's name, without the prefix Trebell saved it under.
    await expect(files.nth(1)).toHaveAttribute("data-tb-file-kind","image");
    await expect(files.nth(1)).toHaveText("screenshot.png");
    // The bubble keeps to about three quarters of the lane.
    const bubble=await message.locator("[data-tb-data]").first().evaluate(text=>{const lane=text.closest('[data-tb="turn.item"]').firstElementChild.getBoundingClientRect(),own=text.parentElement.getBoundingClientRect();return {right:lane.right-own.right,share:own.width/lane.width}});
    expect(Math.abs(bubble.right)).toBeLessThan(1);
    expect(bubble.share).toBeLessThanOrEqual(0.76);
  };
  await playTo(page);
  await check();
  await load(page,"liveTurn",{reopened:true});
  await playTo(page);
  await check();
});

test("CONV-MSG-01 b: a message steered in while a command runs shows inside the running turn, after the items before it, marked Sent during the turn",async({page})=>{
  await open(page);
  await playTo(page,2300);
  const steered=item(page,"steer-4e1a");
  await expect(steered).toHaveAttribute("data-tb-state","steered");
  await expect(steered).toHaveAttribute("data-tb-turn-id","tu-8");
  await expect(steered.locator('[data-tb="message.steered"]')).toHaveText("Sent during the turn");
  await expect(steered.locator("[data-tb-data]").first()).toHaveText("Also run the tests");
  const keys=await keysOf(page);
  expect(keys.at(-1)).toBe(rowKey("item","th-41","tu-8","steer-4e1a"));
  expect(keys.at(-2)).toBe(rowKey("item","th-41","tu-8","segment-tu-8-2"));
  await playTo(page);
  const after=await keysOf(page);
  expect(after.indexOf(rowKey("item","th-41","tu-8","segment-tu-8-3"))).toBe(after.indexOf(rowKey("item","th-41","tu-8","steer-4e1a"))+1);
});

test("CONV-MSG-01 e (the conversation's part): a message steered in right before a Stop stays in the stopped turn marked Sent during the turn, with no note under it, live and after a reload",async({page})=>{
  await open(page);
  await load(page,"turnEnds");
  for(const reopened of [false,true]){
    if(reopened)await load(page,"turnEnds",{reopened:true});
    await playTo(page);
    const steered=item(page,"steer-5b2c");
    await expect(steered).toHaveAttribute("data-tb-state","steered");
    await expect(steered.locator('[data-tb="message.steered"]')).toHaveText("Sent during the turn");
    await expect(steered.locator('[data-tb="message.notSent"]')).toHaveCount(0);
    // A stopped turn says so on its fold line alone: no error and no end line.
    await expect(page.locator('[data-tb="turn.error"][data-tb-turn-id="tu-24"], [data-tb="turn.end"][data-tb-turn-id="tu-24"]')).toHaveCount(0);
  }
});

test("CONV-TEXT-01 b: a reply one\\ntwo\\nthree shows three lines",async({page})=>{
  await open(page);
  await load(page,"storedTurns");
  await playTo(page);
  await show(page,rowKey("item","th-41","tu-5","assistant-tu-5"));
  const lines=await item(page,"assistant-tu-5").locator("[data-tb-data] p").evaluate(text=>{const style=getComputedStyle(text);return Math.round(text.getBoundingClientRect().height/parseFloat(style.lineHeight))});
  expect(lines).toBe(3);
  await expect(item(page,"assistant-tu-5").locator("[data-tb-data]")).toHaveText("one\ntwo\nthree",{useInnerText:true});
});

test("CONV-TEXT-01 c (the phases): a Native turn's commentary rows read commentary, a step lighter, and its final segment final, at full strength",async({page})=>{
  await open(page);
  await playTo(page,1210);
  await expect(item(page,"segment-tu-8-1"),"a segment still open reads as commentary until its phase comes").toHaveAttribute("data-tb-phase","open");
  await playTo(page);
  for(const id of ["segment-tu-8-1","segment-tu-8-2"])await expect(item(page,id)).toHaveAttribute("data-tb-phase","commentary");
  await expect(item(page,"segment-tu-8-3")).toHaveAttribute("data-tb-phase","final");
  const colours=await page.evaluate(()=>{
    const colour=id=>getComputedStyle(document.querySelector(`[data-tb-item-id="${id}"] [data-tb-data]`)).color;
    const probe=document.createElement("div");document.body.append(probe);
    probe.style.color="var(--text)";const text=getComputedStyle(probe).color;
    probe.style.color="var(--text-2)";const text2=getComputedStyle(probe).color;probe.remove();
    return {commentary:colour("segment-tu-8-1"),final:colour("segment-tu-8-3"),text,text2};
  });
  expect(colours.final).toBe(colours.text);
  expect(colours.commentary).toBe(colours.text2);
});

test("CONV-TEXT-01 d: each turn imported from history shows its reply as its final text, and none reads as finished without a reply",async({page})=>{
  await open(page);
  await load(page,"storedTurns");
  await playTo(page);
  for(const [turnId,said] of [["import-a1","They count from the start of the file."],["import-a2","From 1, so the first character is column 1."]]){
    await show(page,rowKey("item","th-41",turnId,`assistant-${turnId}`));
    const reply=item(page,`assistant-${turnId}`);
    await expect(reply).toHaveAttribute("data-tb-kind","agentMessage");
    await expect(reply).toHaveAttribute("data-tb-phase","final");
    await expect(reply).toHaveText(said);
  }
  expect(await page.evaluate(()=>window.__tbConversation.rows().filter(row=>row.kind==="end").length)).toBe(0);
});

test("CONV-TEXT-01 e: a reply holding <b>bold</b> shows those characters and no b element",async({page})=>{
  await open(page);
  await load(page,"storedTurns");
  await playTo(page);
  await show(page,rowKey("item","th-41","tu-6","segment-tu-6-1"));
  const reply=item(page,"segment-tu-6-1");
  await expect(reply).toHaveText("Use <b>bold</b> for the offsets.");
  await expect(reply.locator("b")).toHaveCount(0);
});

test("CONV-TEXT-01 f (the conversation's part): a reply a restart cut off reads as commentary under its note, and the final segment after it is the answer",async({page})=>{
  await open(page);
  for(const reopened of [false,true]){
    await load(page,"storedTurns",{reopened});
    await playTo(page);
    await show(page,rowKey("item","th-41","tu-8","assistant-tu-8-restart1"));
    const cut=item(page,"assistant-tu-8-restart1");
    await expect(cut).toHaveAttribute("data-tb-phase","commentary");
    await expect(cut.locator('[data-tb="text.restartCut"]')).toHaveText("Cut off when Trebell restarted");
    await expect(cut.locator("[data-tb-data]")).toHaveText("The offsets are");
    await expect(item(page,"segment-tu-8-1")).toHaveAttribute("data-tb-phase","final");
    const keys=await keysOf(page);
    expect(keys.indexOf(rowKey("item","th-41","tu-8","segment-tu-8-1"))).toBe(keys.indexOf(rowKey("item","th-41","tu-8","assistant-tu-8-restart1"))+1);
  }
});

test("CONV-NOTICE-01 a: a send whose context step read 14 files of 3,200 tokens shows Trebell context, 14 files with 3.2k tokens first among its turn's items, live and after a reload",async({page})=>{
  await open(page);
  for(const reopened of [false,true]){
    if(reopened)await load(page,"liveTurn",{reopened:true});
    await playTo(page);
    const context=item(page,"context-pk-8");
    await expect(context).toHaveAttribute("data-tb-kind","context");
    const notice=context.locator('[data-tb="turn.notice"]');
    await expect(notice).toHaveAttribute("data-tb-kind","context");
    await expect(notice).toHaveAttribute("data-tb-tone","info");
    await expect(notice).toHaveText(/^Trebell context, 14 files\s*3\.2k tokens$/);
    // The first of the turn's items after its message: the send's warning, which is no item, may stand between them.
    const items=await page.evaluate(()=>[...document.querySelectorAll('[data-tb="turn.item"][data-tb-turn-id="tu-8"]')].sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top).map(row=>row.dataset.tbItemId));
    expect(items.slice(0,2)).toEqual(["user-tu-8","context-pk-8"]);
  }
});

test("CONV-NOTICE-01 b: a checkpoint step that fails shows its notice as a warning, first under the turn's message, in the window that sent it and not after a reload",async({page})=>{
  await open(page);
  await playTo(page);
  const warning=page.locator('[data-tb="turn.notice"][data-tb-kind="checkpoint"]');
  await expect(warning).toHaveAttribute("data-tb-tone","warning");
  await expect(warning).toHaveAttribute("data-tb-turn-id","tu-8");
  await expect(warning).toHaveText("Could not save a checkpoint, so this turn's file changes cannot be put back.");
  await expect(warning.locator('[role="img"]')).toHaveAttribute("aria-label","Warning");
  const keys=await keysOf(page);
  expect(keys.indexOf(LIVE_ORDER[1])).toBe(keys.indexOf(LIVE_ORDER[0])+1);
  await load(page,"liveTurn",{reopened:true});
  await playTo(page);
  await expect(page.locator('[data-tb="turn.notice"][data-tb-kind="checkpoint"]')).toHaveCount(0);
});

test("CONV-NOTICE-01 c: a turn without context has no context line",async({page})=>{
  await open(page);
  await playTo(page);
  await expect(page.locator('[data-tb="turn.item"][data-tb-turn-id="tu-7"]').first()).toBeVisible();
  await expect(page.locator('[data-tb="turn.item"][data-tb-turn-id="tu-7"][data-tb-kind="context"]')).toHaveCount(0);
});

test("CONV-NOTICE-01 d (the conversation's part): a handoff is one line in the server's words, and pressing the context line opens nothing",async({page})=>{
  await open(page);
  await playTo(page);
  const before=await keysOf(page);
  const context=item(page,"context-pk-8");
  await context.click();
  await page.evaluate(()=>window.__tbReader.settle());
  expect(await keysOf(page)).toEqual(before);
  await expect(context.locator("[aria-expanded]")).toHaveCount(0);
  await load(page,"storedTurns");
  await playTo(page);
  const handoff=item(page,"session-handoff-tu-10");
  const words="Trebell Native no longer had this conversation, so it continues in a new session with the earlier messages handed over.";
  await expect(handoff).toHaveAttribute("data-tb-kind","sessionHandoff");
  await expect(handoff.locator('[data-tb="turn.notice"]')).toHaveText(words);
  // One line: words that do not fit end with an ellipsis and show whole in the tooltip.
  const height=await handoff.locator('[data-tb="turn.notice"]').evaluate(line=>line.getBoundingClientRect().height/parseFloat(getComputedStyle(line).lineHeight));
  expect(height,"one line").toBeLessThan(2);
  await expect(handoff.locator('[data-tb="turn.notice"] [title]')).toHaveAttribute("title",words);
});

test("CONV-ERROR-01 a: a turn its provider refused ends with an error line in the server's plain words, holding the provider's reason and no {",async({page})=>{
  await open(page);
  await load(page,"turnEnds");
  await playTo(page);
  const error=page.locator('[data-tb="turn.error"][data-tb-turn-id="tu-20"]');
  await expect(error).toHaveText("OpenAI refused the request (HTTP 400): Unsupported value: 'reasoning.effort' does not support 'minimal' with this model.");
  expect(await error.textContent()).not.toContain("{");
  const keys=await keysOf(page);
  expect(keys.indexOf(rowKey("end","th-41","tu-20"))).toBe(keys.indexOf(rowKey("item","th-41","tu-20","segment-tu-20-1"))+1);
});

test("CONV-ERROR-01 b (the error line): a turn that failed before any item of its own ends with its error line right under its message, live and after a reload",async({page})=>{
  await open(page);
  for(const reopened of [false,true]){
    await load(page,"turnEnds",{reopened});
    await playTo(page);
    await show(page,rowKey("message","th-41","c-31"));
    const keys=await keysOf(page);
    expect(keys.indexOf(rowKey("end","th-41","tu-21"))).toBe(keys.indexOf(rowKey("message","th-41","c-31"))+1);
    await expect(page.locator('[data-tb="turn.error"][data-tb-turn-id="tu-21"]')).toContainText("OpenAI refused the API key");
  }
});

test("CONV-ERROR-01 c: a turn that completed with no final segment and no reply ends with The turn finished without a reply.",async({page})=>{
  await open(page);
  await load(page,"turnEnds");
  await playTo(page);
  const end=page.locator('[data-tb="turn.end"][data-tb-turn-id="tu-22"]');
  await expect(end).toHaveAttribute("data-tb-state","noReply");
  await expect(end).toHaveText("The turn finished without a reply.");
  await expect(page.locator('[data-tb="turn.end"]')).toHaveCount(1);
});

test("CONV-ERROR-01 d: a turn the server ran again after a restart that failed twice with different errors shows the last error, once, live and after a reload",async({page})=>{
  await open(page);
  for(const reopened of [false,true]){
    await load(page,"turnEnds",{reopened});
    await playTo(page);
    const error=page.locator('[data-tb="turn.error"][data-tb-turn-id="tu-23"]');
    await expect(error).toHaveCount(1);
    await expect(error).toHaveText("OpenAI cannot be reached right now (HTTP 503): Service Unavailable. Try again in a few minutes.");
  }
});

test("CONV-COMPACT-01 a: the person's Compact shows one divider reading Compacting the thread's context, then Compacted the thread's context in place once thread/compacted comes",async({page})=>{
  await open(page);
  await load(page,"compactions");
  await playTo(page,100);
  const divider=hook(page,"conv.compaction");
  await expect(divider).toHaveCount(1);
  await expect(divider).toHaveAttribute("data-tb-state","running");
  await expect(divider).toHaveText("Compacting the thread's context");
  const key=await divider.getAttribute("data-tb-row-id");
  const sent=await page.evaluate(()=>window.__tbConversation.sent().filter(request=>request.method==="thread/compact/start").length);
  expect(sent).toBe(1);
  await playTo(page,400);
  await expect(divider).toHaveCount(1);
  await expect(divider).toHaveAttribute("data-tb-state","done");
  await expect(divider).toHaveText("Compacted the thread's context");
  await expect(divider).toHaveAttribute("data-tb-row-id",key);
  // It sits after the thread's last turn.
  const keys=await keysOf(page);
  expect(keys.at(-1)).toBe(key);
});

test("CONV-COMPACT-01 b: a send's compaction step shows its divider before the send's message, compacted before the turn starts",async({page})=>{
  await open(page);
  await load(page,"compactions");
  await playTo(page,1405);
  const send=row(page,rowKey("compaction","th-41","send-sub-3c1"));
  await expect(send).toHaveAttribute("data-tb-state","done");
  await expect(row(page,rowKey("message","th-41","c-23"))).toHaveCount(0);
  await playTo(page);
  const keys=await keysOf(page);
  expect(keys.indexOf(rowKey("message","th-41","c-23"))).toBe(keys.indexOf(rowKey("compaction","th-41","send-sub-3c1"))+1);
});

test("CONV-COMPACT-01 c: a compaction the provider refuses reads that it could not compact, with the reason in plain words",async({page})=>{
  await open(page);
  await load(page,"compactions");
  await playTo(page);
  const failed=page.locator('[data-tb="conv.compaction"][data-tb-state="failed"]');
  await expect(failed).toHaveCount(1);
  await expect(failed).toContainText("Could not compact the thread's context");
  await expect(failed.locator("[data-tb-data]")).toHaveText("OpenAI refused the request (HTTP 400): The conversation is too long to summarize in one request.");
  expect(await failed.textContent()).not.toContain("{");
  expect((await keysOf(page)).at(-1)).toBe(await failed.getAttribute("data-tb-row-id"));
});

test("CONV-COMPACT-01 d: a thread of five turns compacted through its third and keeping its fourth and fifth, opened again, shows its divider after the fifth turn",async({page})=>{
  await open(page);
  await load(page,"reopenedCompaction");
  await playTo(page);
  const divider=hook(page,"conv.compaction");
  await expect(divider).toHaveCount(1);
  await expect(divider).toHaveAttribute("data-tb-state","done");
  const keys=await keysOf(page);
  expect(keys.at(-1)).toBe(await divider.getAttribute("data-tb-row-id"));
  expect(keys.at(-2)).toBe(rowKey("item","th-41","tu-5","segment-tu-5-1"));
});

test("CONV-SYNC-03 c: the shown thread marked out of date while its turn runs is read again within one frame, and its rows match the server's",async({page})=>{
  await open(page);
  await load(page,"outOfDate");
  await playTo(page,200);
  expect(await page.evaluate(()=>window.__tbConversation.sync())).toBe("current");
  // The item's read answers with less than the held piece needs: the thread is marked out of date and read again in the same frame.
  const read=await page.evaluate(async()=>{
    const d=window.__tbConversation,resumes=()=>d.sent().filter(request=>request.method==="thread/resume").length;
    const before=resumes();
    d.step();
    await window.__tbReader.frame();
    return {before,after:resumes()};
  });
  expect(read).toEqual({before:1,after:2});
  await playTo(page);
  expect(await page.evaluate(()=>window.__tbConversation.sync())).toBe("current");
  await expect(item(page,"segment-tu-8-1")).toHaveText("I'll read the parser first. Then the tests.");
});

// The width of the lane the rows' words sit in, as drawn.
const laneOf=page=>page.evaluate(()=>document.querySelector('[data-tb="conv.scroller"] [data-tb-row-id] > div')?.getBoundingClientRect().width??null);

// Whether the conversation's view is at the end of its rows.
const atEnd=page=>page.evaluate(()=>{const el=window.__tbConversation.scroller();return el.scrollHeight-el.clientHeight-el.scrollTop<=1});

/**
 * PERF-P8's check on the sequence the page shows: the height the list gives each row before it measures it, read from the list now,
 * against the row's height once drawn, each within a fifth, and the list's whole height within a twentieth, so long replies and code
 * blocks do not jump as the list measures them.
 */
async function checkEstimates(page){
  const estimates=await page.evaluate(()=>window.__tbConversation.estimates());
  const keys=await modelKeys(page);
  const measured={};
  for(let index=keys.length-1;index>=0;index-=1){
    await page.evaluate(index=>window.__tbConversation.scrollToIndex(index),index);
    await settle(page);
    const height=await row(page,keys[index]).evaluate(element=>element.parentElement.getBoundingClientRect().height);
    measured[keys[index]]=height;
  }
  const off=keys.map(key=>({key,estimate:Math.round(estimates[key]),measured:Math.round(measured[key]),share:Math.abs(estimates[key]-measured[key])/measured[key]}));
  console.log(`PERF-P8 estimates against measured heights at a ${String(await laneOf(page))} px lane:`,JSON.stringify(off));
  const texts=off.filter(entry=>entry.key.includes("segment-"));
  expect(Math.max(...texts.map(entry=>entry.measured))/Math.min(...texts.map(entry=>entry.measured)),"the replies' heights spread over a factor of ten").toBeGreaterThan(10);
  for(const entry of off)expect(entry.share,`${entry.key}: estimated ${entry.estimate} px, measured ${entry.measured} px`).toBeLessThanOrEqual(0.2);
  // The list's whole height as estimated at the start is within a twentieth of its height once every row is measured.
  const total=off.reduce((sum,entry)=>sum+entry.estimate,0),whole=off.reduce((sum,entry)=>sum+entry.measured,0);
  expect(Math.abs(total-whole)/whole,`estimated ${total} px in all, measured ${whole} px`).toBeLessThanOrEqual(0.05);
}

test("PERF-P8 (the estimates): long replies and code blocks are estimated by their length, each within a fifth of its measured height, so they do not jump as the list measures them",async({page})=>{
  await open(page);
  await page.evaluate(()=>document.fonts.ready);
  await load(page,"longReplies");
  await playTo(page);
  expect(await laneOf(page),"the lane at its reading width").toBe(704);
  await checkEstimates(page);
});

// LAYOUT-LANE-01 lets the lane narrow with the main column (a narrower window, or the right panel docked beside it), and PERF-P8 counts
// lines of text at the lane's width: a 560 px window holds a 528 px lane, a 400 px one a 368 px lane.
for(const [width,lane] of [[560,528],[400,368]]){
  test.describe(`a ${String(width)} px window`,()=>{
    test.use({viewport:{width,height:980}});

    test(`PERF-P8 (the estimates at the lane's width): at a ${String(lane)} px lane each long reply and code block is estimated within a fifth of its measured height`,async({page})=>{
      await open(page);
      await page.evaluate(()=>document.fonts.ready);
      await load(page,"longReplies");
      await playTo(page);
      expect(await laneOf(page)).toBe(lane);
      await checkEstimates(page);
    });
  });
}

test("PERF-P8 (the estimates when the lane narrows): the rows the list has not measured are estimated again at the narrower lane, and the view stays at the end",async({page})=>{
  await open(page);
  await page.evaluate(()=>document.fonts.ready);
  await load(page,"longReplies");
  await playTo(page);
  const wide=await page.evaluate(()=>window.__tbConversation.estimates());
  expect(await atEnd(page)).toBe(true);
  await page.setViewportSize({width:400,height:980});
  await settle(page);
  expect(await laneOf(page)).toBe(368);
  expect(await atEnd(page),"a conversation read at its end stays at its end").toBe(true);
  const narrow=await page.evaluate(()=>window.__tbConversation.estimates());
  // The second turn's reply, three paragraphs, far above the view and never drawn.
  const key=rowKey("item","th-41","tu-2","segment-tu-2-1");
  expect(narrow[key],"a reply far above the view is estimated taller in the narrower lane").toBeGreaterThan(wide[key]*1.5);
  await checkEstimates(page);
});

test("PERF-P8 (the estimates when the lane narrows): the row at the top of the view stays in place while the rows above it are estimated again",async({page})=>{
  await open(page);
  await page.evaluate(()=>document.fonts.ready);
  await load(page,"longReplies");
  await playTo(page);
  const keys=await modelKeys(page);
  const top=keys[Math.floor(keys.length/2)];
  await show(page,top);
  const offset=()=>row(page,top).evaluate(element=>Math.round(element.getBoundingClientRect().top-window.__tbConversation.scroller().getBoundingClientRect().top));
  expect(await offset()).toBe(0);
  await page.setViewportSize({width:400,height:980});
  await settle(page);
  expect(await laneOf(page)).toBe(368);
  expect(await offset(),`${top} stays at the top of the view`).toBe(0);
});
