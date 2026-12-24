import { test, expect } from "@playwright/test";
import { hook } from "./helpers.js";

// The conversation (U1-6 and U1-7, docs/ui-spec/03-conversation.md) on recorded frames: the gallery's conversation page
// (ui-next/src/gallery/conversation/ConversationPage.tsx) plays one of the conversation's sequences (ui-next/src/player/
// conversation-sequences.ts) into a store of its own through the timeline adapter, and the conversation draws it in the virtual list,
// as a window that shows thread th-41 draws it. "After a reload" opens the same thread again in a new store, read as the server stores
// it. Each test is named by the spec item and the check it holds; a check whose other half belongs to a later item (the composer's
// buttons, Markdown, the request cards) holds the part this item draws, and its title says which part. The page's controls are
// window.__tbConversation.
//
// The sequences' times are the server's: the hello gives its clock as the sequence starts, and a sequence played to a time plays its
// steps at once, so a clock reads the real time since the sequence started less the time of what it counts from, never below 0:00.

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
    // Marks the element a selector finds with a value of its own, so a later check knows it is the same element, never drawn anew.
    mark(selector){
      const element=document.querySelector(selector);
      if(!element)return null;
      element.__tbMark=element.__tbMark??Math.random();
      return element.__tbMark;
    },
    marked(selector){
      return document.querySelector(selector)?.__tbMark??null;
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

// The server's time of a sequence's step (src/player/sequences.ts ms).
const ms=at=>1765350301000+at;
const THREAD="th-41";
/** The key of a turn's line, the working line and then the fold line: its message's client id's, else the turn's own (CONV-ROWS-01). */
const lineKey=(clientId,turnId=null)=>clientId===null?rowKey("turn",THREAD,"turn",turnId):rowKey("turn",THREAD,"message",clientId);
const lineOf=(page,turnId)=>page.locator(`[data-tb="turn.working"][data-tb-turn-id="${turnId}"]`);
const liveOf=page=>hook(page,"turn.live");

/** Shows a turn's line at the top of the view and presses it, which folds or opens the turn's work. */
async function pressLine(page,turnId){
  const index=await page.evaluate(turnId=>window.__tbConversation.rows().findIndex(row=>row.kind==="turnLine"&&row.turnId===turnId),turnId);
  expect(index,`the turn ${turnId} has its line`).toBeGreaterThanOrEqual(0);
  await page.evaluate(index=>window.__tbConversation.scrollToIndex(index),index);
  await settle(page);
  await lineOf(page,turnId).click();
  await settle(page);
}

/** Shows an item's row at the top of the view and presses its toggle: a step's, a thought's. */
async function pressItem(page,turnId,itemId,toggle){
  await show(page,rowKey("item",THREAD,turnId,itemId));
  await item(page,itemId).locator(`[data-tb="${toggle}"]`).click();
  await settle(page);
}

/** The group line of a turn, shown at the top of the view. */
async function groupOf(page,turnId){
  const key=await page.evaluate(turnId=>window.__tbConversation.rows().find(row=>row.kind==="group"&&row.turnId===turnId)?.key??null,turnId);
  expect(key,`the turn ${turnId} has a group line`).not.toBeNull();
  await show(page,key);
  return row(page,key).locator('[data-tb="turn.group"]');
}

// A colour as the page draws a token of the look, for comparing a drawn colour with it.
const tokenColour=(page,token)=>page.evaluate(token=>{const probe=document.createElement("div");document.body.append(probe);probe.style.color=`var(${token})`;const colour=getComputedStyle(probe).color;probe.remove();return colour},token);

// The live turn's rows in the order things happened (CONV-ROWS-01 a): the message and its working line from the press, the send's warning,
// the context, commentary, the read step, commentary, the command step, the steered message, the final reply and the live tool line.
const LIVE={
  message:rowKey("message",THREAD,"c-20"),
  line:lineKey("c-20"),
  warning:rowKey("notice",THREAD,"sub-2b07","checkpoint"),
  context:rowKey("item",THREAD,"tu-8","context-pk-8"),
  first:rowKey("item",THREAD,"tu-8","segment-tu-8-1"),
  read:rowKey("item",THREAD,"tu-8","call_a2"),
  second:rowKey("item",THREAD,"tu-8","segment-tu-8-2"),
  command:rowKey("item",THREAD,"tu-8","call_b7"),
  steered:rowKey("item",THREAD,"tu-8","steer-4e1a"),
  reply:rowKey("item",THREAD,"tu-8","segment-tu-8-3"),
  live:rowKey("live",THREAD,"tu-8"),
};
const LIVE_ORDER=[LIVE.message,LIVE.line,LIVE.warning,LIVE.context,LIVE.first,LIVE.read,LIVE.second,LIVE.command,LIVE.steered,LIVE.reply,LIVE.live];

test("CONV-ROWS-01 a: a Native turn reads its message, its working line, commentary, the read step, commentary, the command step, its final reply and the live tool line, in that order, each row drawn as its item starts",async({page})=>{
  await open(page);
  // Each row is drawn by the time the frames after its first frame have settled: the message and its line from the press of Send.
  for(const [at,key] of [[50,LIVE.message],[50,LIVE.line],[400,LIVE.warning],[720,LIVE.context],[730,LIVE.live],[1200,LIVE.first],[1310,LIVE.read],[2000,LIVE.second],[2210,LIVE.command],[2300,LIVE.steered],[4000,LIVE.reply]]){
    await playTo(page,at);
    await expect(row(page,key),`the row ${key} at ${at} ms`).toHaveCount(1);
  }
  await playTo(page,4100);
  const keys=await keysOf(page);
  expect(keys.filter(key=>LIVE_ORDER.includes(key))).toEqual(LIVE_ORDER);
  expect(keys).toEqual(await modelKeys(page));
  // The spec's order, the send's warning, the context and the steered message left out.
  expect(keys.filter(key=>[LIVE.message,LIVE.line,LIVE.first,LIVE.read,LIVE.second,LIVE.command,LIVE.reply,LIVE.live].includes(key))).toEqual([LIVE.message,LIVE.line,LIVE.first,LIVE.read,LIVE.second,LIVE.command,LIVE.reply,LIVE.live]);
  // The read step and the command step are steps of their kinds.
  await expect(item(page,"call_a2")).toHaveAttribute("data-tb-kind","dynamicToolCall");
  await expect(item(page,"call_a2").locator('[data-tb="step.label"]')).toHaveText("Read src/parser.mjs");
  await expect(item(page,"call_b7")).toHaveAttribute("data-tb-kind","commandExecution");
  await expect(item(page,"call_b7").locator('[data-tb="step.label"]')).toHaveText("npm test");
});

test("CONV-ROWS-01 b: read back after a reload, the turn is the same items in the same order under the same keys, the live tool line gone and the working line now the fold line, the send's warning left out",async({page})=>{
  await open(page);
  await playTo(page,4100);
  const running=await keysOf(page);
  await load(page,"liveTurn",{reopened:true});
  await playTo(page);
  await expect(row(page,LIVE.line)).toHaveAttribute("data-tb-state","ended");
  await pressLine(page,"tu-8");
  const back=await keysOf(page);
  expect(back).toEqual(running.filter(key=>key!==LIVE.warning&&key!==LIVE.live));
  await expect(liveOf(page)).toHaveCount(0);
});

test("CONV-ROWS-01 c: two turns whose tool items both have the id call_r1 each show their own step with its own label",async({page})=>{
  await open(page);
  await load(page,"folds");
  await playTo(page);
  for(const [turnId,label] of [["tu-1","Read src/parser.mjs"],["tu-5","Read docs/a.md"]]){
    await pressLine(page,turnId);
    await (await groupOf(page,turnId)).click();
    await settle(page);
    await show(page,rowKey("item",THREAD,turnId,"call_r1"));
    const step=page.locator(`[data-tb="turn.item"][data-tb-item-id="call_r1"][data-tb-turn-id="${turnId}"]`);
    await expect(step).toHaveCount(1);
    await expect(step.locator('[data-tb="step.label"]')).toHaveText(label);
  }
});

test("CONV-ROWS-01 d: a stored item of a kind the window does not know draws as a line naming its kind, and the rows after it draw",async({page})=>{
  await open(page);
  await load(page,"storedTurns");
  await playTo(page);
  // Stored turns open folded, and the unknown item folds with the turn's other work: the person opens the turn.
  await expect(item(page,"future-1")).toHaveCount(0);
  await pressLine(page,"tu-9");
  const unknown=item(page,"future-1");
  await expect(unknown).toHaveAttribute("data-tb-kind","futureKind");
  await expect(unknown).toHaveText("Unknown step: futureKind");
  await expect(item(page,"segment-tu-9-1")).toBeVisible();
  const keys=await keysOf(page);
  expect(keys.indexOf(rowKey("item",THREAD,"tu-9","segment-tu-9-1"))).toBe(keys.indexOf(rowKey("item",THREAD,"tu-9","future-1"))+1);
});

test("CONV-ROWS-01 e: a row that breaks while drawing reads that it could not be shown, with Reload, the rows around it draw, and no error screen shows",async({page})=>{
  const errors=[];
  page.on("console",message=>{if(message.type()==="error")errors.push(message.text())});
  await open(page);
  await load(page,"brokenRow");
  await playTo(page);
  // The broken row is the first turn's commentary, which folds with its turn: the person opens the turn.
  await pressLine(page,"tu-30");
  const failed=hook(page,"row.failed");
  await expect(failed).toHaveCount(1);
  await expect(failed).toHaveAttribute("data-tb-row-id",rowKey("item",THREAD,"tu-30","segment-tu-30-1"));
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

test("CONV-ROWS-01 e (a command step): a command step that throws while drawing reads that it could not be shown, with Reload, the rest of the conversation draws, and no error screen shows",async({page})=>{
  await open(page);
  await load(page,"brokenStep");
  await playTo(page);
  // The command failed, so it stays in view in its folded turn.
  const failed=hook(page,"row.failed");
  await expect(failed).toHaveCount(1);
  await expect(failed).toHaveAttribute("data-tb-row-id",rowKey("item",THREAD,"tu-41","call_x7"));
  await expect(failed.locator('[data-tb="row.reload"]')).toHaveText("Reload");
  await expect(item(page,"user-tu-41")).toBeVisible();
  await expect(lineOf(page,"tu-41")).toBeVisible();
  await expect(item(page,"segment-tu-41-1")).toBeVisible();
  await expect(hook(page,"error.screen")).toHaveCount(0);
  await page.evaluate(()=>window.__tbConversation.mend());
  await failed.locator('[data-tb="row.reload"]').click();
  await expect(failed).toHaveCount(0);
  await expect(item(page,"call_x7")).toHaveAttribute("data-tb-state","failed");
});

test("CONV-ROWS-01 f: a stopped turn's command that ends after the next turn's turn/started shows in the stopped turn, and the next turn shows none of it",async({page})=>{
  await open(page);
  await load(page,"stopped");
  await playTo(page);
  // tu-2 folded once the next message was sent: the person opens it and its group of steps.
  await pressLine(page,"tu-2");
  await (await groupOf(page,"tu-2")).click();
  await settle(page);
  await show(page,rowKey("item",THREAD,"tu-2","call_d4"));
  await expect(page.locator('[data-tb="turn.item"][data-tb-item-id="call_d4"]')).toHaveCount(1);
  await expect(item(page,"call_d4")).toHaveAttribute("data-tb-turn-id","tu-2");
  await expect(item(page,"call_d4")).toHaveAttribute("data-tb-state","stopped");
  const keys=await modelKeys(page);
  expect(keys.indexOf(rowKey("item",THREAD,"tu-2","call_d4"))).toBeLessThan(keys.indexOf(rowKey("message",THREAD,"c-83")));
  expect(keys.filter(key=>key.includes('"tu-3"')&&key.includes("call_d4"))).toEqual([]);
});

test("CONV-ROWS-01 g, CONV-LIVE-01 f: a message sent from this window keeps its client id's key, and its working line one key and one element from the press through turn/started to the fold line, and after a reload; a classic window's turn keys its line by its id",async({page})=>{
  await open(page);
  await playTo(page,50);
  const line=row(page,LIVE.line);
  await expect(line).toHaveAttribute("data-tb","turn.working");
  await expect(line).toHaveAttribute("data-tb-key",LIVE.line);
  await expect(row(page,LIVE.message)).toHaveAttribute("data-tb-state","sending");
  const mark=await page.evaluate(key=>window.__tbReader.mark(`[data-tb-row-id="${CSS.escape(key)}"]`),LIVE.line);
  expect(mark).not.toBeNull();
  for(const at of [400,710,2300,4200]){
    await playTo(page,at);
    await expect(line,`the working line at ${at} ms`).toHaveAttribute("data-tb-key",LIVE.line);
    expect(await page.evaluate(key=>window.__tbReader.marked(`[data-tb-row-id="${CSS.escape(key)}"]`),LIVE.line),`the same element at ${at} ms`).toBe(mark);
  }
  await expect(line).toHaveAttribute("data-tb-state","ended");
  await expect(row(page,LIVE.message)).toHaveAttribute("data-tb-item-id","user-tu-8");
  await expect(item(page,"steer-4e1a")).toHaveAttribute("data-tb-row-id",rowKey("item",THREAD,"tu-8","steer-4e1a"));
  await load(page,"liveTurn",{reopened:true});
  await playTo(page);
  await expect(row(page,LIVE.message)).toHaveAttribute("data-tb-item-id","user-tu-8");
  await expect(row(page,LIVE.line)).toHaveAttribute("data-tb-turn-id","tu-8");
  // A turn a classic window sent, or one imported, has no client id: its line's key is built from the turn's id.
  await load(page,"storedTurns");
  await playTo(page);
  await show(page,lineKey(null,"import-a1"));
  await expect(lineOf(page,"import-a1")).toHaveAttribute("data-tb-row-id",lineKey(null,"import-a1"));
});

test("CONV-MSG-01 a (the conversation's part): from the press the message reads its text with each file it went with by its name, its path in the name's tooltip, and keeps its key and what it reads when the server's copy comes and after a reload",async({page})=>{
  await open(page);
  const check=async state=>{
    const message=row(page,LIVE.message);
    await expect(message).toHaveAttribute("data-tb-state",state);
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
  // From the press, the send as the person sent it; the server's copy takes its place under the same key.
  await playTo(page,50);
  await check("sending");
  await playTo(page);
  await check("sent");
  await load(page,"liveTurn",{reopened:true});
  await playTo(page);
  await check("sent");
});

test("CONV-MSG-01 b: a message steered in while a command runs shows inside the running turn, after the command's step, marked Sent during the turn",async({page})=>{
  await open(page);
  await playTo(page,2300);
  const steered=item(page,"steer-4e1a");
  await expect(steered).toHaveAttribute("data-tb-state","steered");
  await expect(steered).toHaveAttribute("data-tb-turn-id","tu-8");
  await expect(steered.locator('[data-tb="message.steered"]')).toHaveText("Sent during the turn");
  await expect(steered.locator("[data-tb-data]").first()).toHaveText("Also run the tests");
  const keys=await keysOf(page);
  // The live tool line stays the turn's last row.
  expect(keys.at(-1)).toBe(LIVE.live);
  expect(keys.at(-2)).toBe(LIVE.steered);
  expect(keys.at(-3)).toBe(LIVE.command);
  await playTo(page,4100);
  const after=await keysOf(page);
  expect(after.indexOf(LIVE.reply)).toBe(after.indexOf(LIVE.steered)+1);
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
    await expect(lineOf(page,"tu-24")).toHaveAttribute("data-tb-outcome","stopped");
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

test("CONV-TEXT-01 c: a Native turn's commentary rows read commentary, a step lighter, and its final segment final, at full strength, and only the final shows after the fold",async({page})=>{
  await open(page);
  await playTo(page,1210);
  await expect(item(page,"segment-tu-8-1"),"a segment still open reads as commentary until its phase comes").toHaveAttribute("data-tb-phase","open");
  await playTo(page,4100);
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
  // The turn ends and folds: the commentary folds, and the final reply stays in view.
  await playTo(page);
  for(const id of ["segment-tu-8-1","segment-tu-8-2"])await expect(item(page,id)).toHaveCount(0);
  await expect(item(page,"segment-tu-8-3")).toHaveAttribute("data-tb-phase","final");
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

test("CONV-TEXT-01 f: a reply a restart cut off reads as commentary under its note, the final segment after it is the answer, and after the fold only the answer of the two is in view",async({page})=>{
  await open(page);
  for(const reopened of [false,true]){
    await load(page,"storedTurns",{reopened});
    await playTo(page);
    // The stored turn opens folded, its answer alone of the two in view.
    await show(page,rowKey("item",THREAD,"tu-8","segment-tu-8-1"));
    await expect(item(page,"segment-tu-8-1")).toHaveAttribute("data-tb-phase","final");
    await expect(item(page,"assistant-tu-8-restart1")).toHaveCount(0);
    await pressLine(page,"tu-8");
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

test("CONV-NOTICE-01 b: a checkpoint step that fails shows its notice as a warning, first among its turn's items under its working line, still in view after the turn folds, in the window that sent it and not after a reload",async({page})=>{
  await open(page);
  await playTo(page);
  await expect(row(page,LIVE.line)).toHaveAttribute("aria-expanded","false");
  const warning=page.locator('[data-tb="turn.notice"][data-tb-kind="checkpoint"]');
  await expect(warning).toHaveAttribute("data-tb-tone","warning");
  await expect(warning).toHaveAttribute("data-tb-turn-id","tu-8");
  await expect(warning).toHaveText("Could not save a checkpoint, so this turn's file changes cannot be put back.");
  await expect(warning.locator('[role="img"]')).toHaveAttribute("aria-label","Warning");
  const keys=await keysOf(page);
  expect(keys.indexOf(LIVE.line)).toBe(keys.indexOf(LIVE.message)+1);
  expect(keys.indexOf(LIVE.warning)).toBe(keys.indexOf(LIVE.line)+1);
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
  // The error line ends the turn: under its fold line once it folds, after its last row when the person opens it.
  const keys=await keysOf(page);
  expect(keys.indexOf(rowKey("end",THREAD,"tu-20"))).toBe(keys.indexOf(lineKey("c-30"))+1);
  await pressLine(page,"tu-20");
  const opened=await keysOf(page);
  expect(opened.indexOf(rowKey("end",THREAD,"tu-20"))).toBe(opened.indexOf(rowKey("item",THREAD,"tu-20","segment-tu-20-1"))+1);
});

test("CONV-ERROR-01 b: a turn that failed before any item of its own shows its fold line under its message and its error line under that, live and after a reload",async({page})=>{
  await open(page);
  for(const reopened of [false,true]){
    await load(page,"turnEnds",{reopened});
    await playTo(page);
    await show(page,rowKey("message","th-41","c-31"));
    const keys=await keysOf(page);
    expect(keys.indexOf(lineKey("c-31"))).toBe(keys.indexOf(rowKey("message",THREAD,"c-31"))+1);
    expect(keys.indexOf(rowKey("end",THREAD,"tu-21"))).toBe(keys.indexOf(lineKey("c-31"))+1);
    await expect(lineOf(page,"tu-21")).toHaveAttribute("data-tb-outcome","failed");
    // With no reply to head, the line still names what the turn ran with.
    await expect(lineOf(page,"tu-21").locator('[data-tb="turn.meta"]')).toHaveText("Trebell Native, gpt-5.6, Supervised");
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
  await expect(divider).toHaveText(/^Compacting the thread's context\d+:\d\d$/);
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

// The working line (CONV-LIVE-01), the live tool line (CONV-LIVE-02) and the work as it happens (CONV-LIVE-03).

test("CONV-LIVE-01 a: from the press of Send the working line shows within 100 ms, and once the turn exists it reads Working and the turn's clock, 0:01 before any text",async({page})=>{
  await open(page);
  await playTo(page,3);
  // The press is the sequence's step at 50 ms: the line is drawn in the frames that follow it.
  const shown=await page.evaluate(async key=>{
    const driver=window.__tbConversation,started=performance.now();
    driver.step();
    while(!document.querySelector(`[data-tb-row-id="${CSS.escape(key)}"]`)&&performance.now()-started<2000)await window.__tbReader.frame();
    return performance.now()-started;
  },LIVE.line);
  expect(shown,"the line shows within 100 ms of the press").toBeLessThan(100);
  const line=row(page,LIVE.line);
  await expect(line).toHaveAttribute("data-tb-state","sending");
  await expect(line.locator("[data-tb-clock]"),"no clock before the turn exists").toHaveCount(0);
  // The turn starts at 710 ms and its first text comes at 1200: played to the start (the sequence started again, so its clock starts
  // now), the clock reads 0:01 a second after the turn's start, with no text yet.
  await load(page,"liveTurn");
  await playTo(page,1000);
  await expect(line).toHaveAttribute("data-tb-state","working");
  await expect(line.locator("[data-tb-clock]")).toHaveAttribute("data-tb-clock",String(ms(710)));
  await expect(line.locator("[data-tb-clock]")).toHaveText("0:01",{timeout:4_000});
  await expect(line).toContainText("Working");
  await expect(page.locator('[data-tb="turn.item"][data-tb-turn-id="tu-8"][data-tb-kind="textSegment"]'),"before any text").toHaveCount(0);
});

test("CONV-LIVE-01 b: before the turn exists the working line reads Sending, then each step of the send from its event: Saving a checkpoint while it runs and Reading the repository while the context step runs",async({page})=>{
  await open(page);
  const line=row(page,LIVE.line);
  for(const [at,state,step,words] of [[50,"sending",null,"Sending"],[100,"preparing","checkpoint","Saving a checkpoint"],[400,"preparing","context","Reading the repository"],[705,"preparing","turn","Starting the turn"]]){
    await playTo(page,at);
    await expect(line,`the line at ${at} ms`).toHaveAttribute("data-tb-state",state);
    if(step===null)expect(await line.getAttribute("data-tb-step")).toBeNull();
    else await expect(line).toHaveAttribute("data-tb-step",step);
    await expect(line).toContainText(words);
    await expect(line.locator("[data-tb-clock]")).toHaveCount(0);
  }
});

test("CONV-LIVE-01 c and d: a turn whose server start is 3 s before the server's time reads Working 0:03 at once, and each turn's line names its harness, model and access level, the next turn its own after a switch",async({page})=>{
  await open(page);
  await load(page,"clock");
  await playTo(page,20);
  const first=lineOf(page,"tu-1");
  await expect(first.locator("[data-tb-clock]")).toHaveText("0:03");
  await expect(first.locator('[data-tb="turn.meta"]')).toHaveText("Trebell Native, GPT-5.6, Supervised");
  await playTo(page);
  await expect(lineOf(page,"tu-2").locator('[data-tb="turn.meta"]')).toHaveText("Trebell Native, GPT-5.6 mini, Auto-accept edits");
  await expect(first.locator('[data-tb="turn.meta"]')).toHaveText("Trebell Native, GPT-5.6, Supervised");
});

test("CONV-LIVE-01 e, CONV-LIVE-02 e, CONV-STEP-01 b: while a write waits on its approval the working line reads Waiting for you, its mark at rest and its clock counting, and the write's step and the live tool line read Write w3.txt waiting for approval; once allowed and done, Wrote w3.txt",async({page})=>{
  await open(page);
  await load(page,"parallel");
  await playTo(page,1030);
  const line=lineOf(page,"tu-1");
  await expect(line).toHaveAttribute("data-tb-state","waiting");
  await expect(line).toContainText("Waiting for you");
  await expect(line.locator("[data-tb-loop]"),"the mark does not move").toHaveCount(0);
  const clock=line.locator("[data-tb-clock]");
  await expect(clock).toHaveAttribute("data-tb-clock",String(ms(100)));
  const before=await clock.textContent();
  await expect(clock,"its clock keeps counting").not.toHaveText(String(before),{timeout:4_000});
  const step=item(page,"call_w3");
  await expect(step).toHaveAttribute("data-tb-state","awaitingApproval");
  await expect(step.locator('[data-tb="step.label"]')).toHaveText("Write w3.txt");
  await expect(step.locator('[data-tb="step.status"]')).toHaveText("Waiting for approval");
  const live=liveOf(page);
  await expect(live).toHaveAttribute("data-tb-step-id","call_w3");
  await expect(live).toContainText("Write w3.txt");
  await expect(live.locator('[data-tb="step.status"]')).toHaveAttribute("data-tb-state","awaitingApproval");
  await expect(live.locator("[data-tb-loop]"),"the live tool line's mark does not move either").toHaveCount(0);
  await playTo(page,3100);
  await expect(line).toHaveAttribute("data-tb-state","working");
  await expect(line.locator("[data-tb-loop]")).toHaveCount(1);
  await expect(step).toHaveAttribute("data-tb-state","done");
  await expect(step.locator('[data-tb="step.label"]')).toHaveText("Wrote w3.txt");
});

test("CONV-LIVE-01 g: the person's press on the working line while the send's checkpoint runs folds the turn's work: once the turn starts its steps and commentary come folded, the line keeps its words and its clock, the live tool line still shows, and the turn stays folded at its end",async({page})=>{
  await open(page);
  await playTo(page,100);
  const line=row(page,LIVE.line);
  await expect(line).toHaveAttribute("data-tb-step","checkpoint");
  await line.click();
  await settle(page);
  await expect(line).toHaveAttribute("aria-expanded","false");
  await playTo(page,2300);
  await expect(line).toHaveAttribute("data-tb-state","working");
  await expect(line).toContainText("Working");
  await expect(line.locator("[data-tb-clock]")).toHaveAttribute("data-tb-clock",String(ms(710)));
  await expect(line).toHaveAttribute("aria-expanded","false");
  for(const key of [LIVE.first,LIVE.read,LIVE.second,LIVE.command])await expect(row(page,key),`${key} comes folded`).toHaveCount(0);
  await expect(row(page,LIVE.live),"the live tool line still shows").toHaveCount(1);
  await expect(row(page,LIVE.steered),"a steered message stays in view").toHaveCount(1);
  // What stays in view of the folded running turn is CONV-FOLD-02's, in its order, with the live tool line last.
  const keys=await keysOf(page);
  expect(keys.slice(keys.indexOf(LIVE.message))).toEqual([LIVE.message,LIVE.line,LIVE.warning,LIVE.context,LIVE.steered,LIVE.live]);
  await playTo(page);
  await expect(line).toHaveAttribute("data-tb-state","ended");
  await expect(line).toHaveAttribute("aria-expanded","false");
});

test("CONV-LIVE-02 a: a call's live tool line reads Calling GPT-5.6 with a clock from the phase's start, then GPT-5.6 is answering once the call's text grows in its own row, the clock going on",async({page})=>{
  await open(page);
  await load(page,"toolTurn");
  await playTo(page,110);
  const live=liveOf(page);
  await expect(live).toHaveAttribute("data-tb-state","call");
  await expect(live).toContainText("Calling GPT-5.6");
  await expect(live.locator("[data-tb-clock]")).toHaveAttribute("data-tb-clock",String(ms(110)));
  await expect(live.locator("[data-tb-loop]")).toHaveCount(1);
  await playTo(page,2120);
  await expect(live).toHaveAttribute("data-tb-state","answering");
  await expect(live).toContainText("GPT-5.6 is answering");
  await expect(live.locator("[data-tb-clock]")).toHaveAttribute("data-tb-clock",String(ms(110)));
  await expect(item(page,"segment-tu-1-1")).toContainText("I'll look for");
});

test("CONV-LIVE-02 b and g: the live tool line keeps one key and one element from the turn's first phase to its end, is the turn's last row and one line high in every frame, and is gone at the end",async({page})=>{
  await open(page);
  await load(page,"toolTurn");
  await playTo(page,110);
  const key=rowKey("live",THREAD,"tu-1");
  await expect(liveOf(page)).toHaveAttribute("data-tb-key",key);
  const seen=await page.evaluate(async key=>{
    const driver=window.__tbConversation,reader=window.__tbReader,selector=`[data-tb="turn.live"]`,checks=[];
    const mark=reader.mark(selector);
    for(let step=driver.next();step;step=driver.next()){
      driver.step();
      await reader.frame();
      await reader.frame();
      const live=document.querySelector(selector);
      if(!live){checks.push({at:step.at,gone:true});continue}
      const lane=live.firstElementChild,style=getComputedStyle(lane);
      const height=lane.getBoundingClientRect().height-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom);
      const keys=reader.keys();
      checks.push({at:step.at,key:live.dataset.tbKey,same:reader.marked(selector)===mark,last:keys.at(-1)===key,lines:height/parseFloat(style.lineHeight)});
    }
    return checks;
  },key);
  const running=seen.filter(check=>!check.gone);
  expect(running.length,"the line showed through the turn").toBeGreaterThan(30);
  for(const check of running){
    expect(check.key,`its key at ${check.at} ms`).toBe(key);
    expect(check.same,`the same element at ${check.at} ms`).toBe(true);
    expect(check.last,`the turn's last row at ${check.at} ms`).toBe(true);
    expect(check.lines,`one line high at ${check.at} ms`).toBeLessThan(1.5);
  }
  // CONV-LIVE-02 g: at the turn's end the line is gone.
  expect(seen.at(-1)?.gone).toBe(true);
  await expect(liveOf(page)).toHaveCount(0);
});

test("CONV-LIVE-02 c: during working the live tool line reads npm test with the running mark and no clock, and once the command ends npm test with the done mark until the next phase",async({page})=>{
  await open(page);
  await load(page,"toolTurn");
  await playTo(page,3070);
  const live=liveOf(page);
  await expect(live).toHaveAttribute("data-tb-state","step");
  await expect(live).toHaveAttribute("data-tb-step-id","call_t1");
  await expect(live).toContainText("npm test");
  await expect(live.locator('[data-tb="step.status"]')).toHaveAttribute("data-tb-state","running");
  await expect(live.locator("[data-tb-clock]")).toHaveCount(0);
  await playTo(page,5100);
  await expect(live).toContainText("npm test");
  await expect(live.locator('[data-tb="step.status"]')).toHaveAttribute("data-tb-state","done");
  await playTo(page,5310);
  await expect(live).toHaveAttribute("data-tb-state","call");
});

test("CONV-LIVE-02 d: of three reads run side by side, the live tool line reads Read src/parser.mjs and 2 more, the count going down as the other two end",async({page})=>{
  await open(page);
  await load(page,"parallel");
  const live=liveOf(page);
  for(const [at,more,words] of [[512,2,"Read src/parser.mjs and 2 more"],[600,1,"Read src/parser.mjs and 1 more"],[700,0,"Read src/parser.mjs"]]){
    await playTo(page,at);
    await expect(live,`at ${at} ms`).toHaveAttribute("data-tb-more",String(more));
    await expect(live).toHaveAttribute("data-tb-step-id","call_p3");
    await expect(live.locator("[title]").first()).toHaveAttribute("title",words);
  }
});

test("CONV-LIVE-02 f, CONV-STEP-01 e: a thread opened while its command runs names that command on its live tool line at once, from the resume, and its step reads running with no clock until it ends",async({page})=>{
  await open(page);
  await load(page,"resumedRunning");
  await playTo(page,3);
  const live=liveOf(page);
  await expect(live).toHaveAttribute("data-tb-state","step");
  await expect(live).toHaveAttribute("data-tb-step-id","call_r9");
  await expect(live).toContainText("npm test");
  const step=item(page,"call_r9");
  await expect(step).toHaveAttribute("data-tb-state","running");
  await expect(step.locator('[data-tb="step.clock"]'),"its start was never given to this window").toHaveCount(0);
  await expect(step.locator('[data-tb="step.status"]')).toHaveAttribute("data-tb-state","running");
  await playTo(page,500);
  await expect(step).toHaveAttribute("data-tb-state","done");
  await expect(step.locator('[data-tb="step.status"]')).toHaveAttribute("data-tb-state","done");
});

test("CONV-LIVE-03 a and CONV-STEP-01 c: the turn's text, a command with its clock from its own start and its output growing line by line under it, and the next text show in that order, each before the turn ends",async({page})=>{
  await open(page);
  await load(page,"toolTurn");
  await playTo(page,3070);
  const command=item(page,"call_t1");
  await expect(command.locator('[data-tb="step.clock"]')).toHaveAttribute("data-tb-clock",String(ms(3070)));
  const output=["ok 1 slugs","ok 2 offsets","ok 3 columns","ok 4 tabs"];
  for(let line=1;line<=output.length;line+=1){
    await playTo(page,3570+(line-1)*500);
    await expect(command.locator('[data-tb="step.tail"]'),`${line} lines of output`).toHaveText(output.slice(0,line).join("\n"),{useInnerText:true});
  }
  await playTo(page,5900);
  await expect(command.locator('[data-tb="step.tail"]'),"once it ends its lines go").toHaveCount(0);
  await expect(command).toHaveAttribute("data-tb-state","done");
  const keys=await keysOf(page);
  const at=id=>keys.indexOf(rowKey("item",THREAD,"tu-1",id));
  expect(at("segment-tu-1-2")).toBeLessThan(at("call_t1"));
  expect(at("call_t1")).toBeLessThan(at("segment-tu-1-3"));
  await expect(liveOf(page),"the turn has not ended").toHaveCount(1);
});

test("CONV-LIVE-03 b and c: the rail has one tick per step, in the accent while its step runs, ink once done and the failed colour when it failed, its count on the working line; text has none, and the rail goes at the turn's end",async({page})=>{
  await open(page);
  await load(page,"toolTurn");
  const [accent,ink,fail]=await Promise.all(["--accent","--text","--fail"].map(token=>tokenColour(page,token)));
  const tick=id=>item(page,id).locator('[data-tb="rail.tick"]');
  const colour=id=>tick(id).evaluate(element=>getComputedStyle(element).backgroundColor);
  await playTo(page,3070);
  await expect(tick("call_t1")).toHaveAttribute("data-tb-state","running");
  expect(await colour("call_t1")).toBe(accent);
  await expect(item(page,"segment-tu-1-1").locator('[data-tb="rail.tick"]'),"text has no tick").toHaveCount(0);
  await playTo(page,5300);
  await expect(tick("call_t1")).toHaveAttribute("data-tb-state","done");
  expect(await colour("call_t1")).toBe(ink);
  await expect(tick("call_t2")).toHaveAttribute("data-tb-state","failed");
  expect(await colour("call_t2")).toBe(fail);
  await expect(item(page,"call_t2")).toHaveAttribute("data-tb-state","failed");
  expect(await page.locator('[data-tb="rail.tick"]').count(),"one tick per step").toBe(6);
  await expect(hook(page,"turn.rail")).toHaveAttribute("data-tb-steps","6");
  await playTo(page);
  await expect(hook(page,"turn.rail")).toHaveCount(0);
  await expect(page.locator('[data-tb="rail.tick"]')).toHaveCount(0);
  await expect(lineOf(page,"tu-1")).toHaveAttribute("data-tb-steps","6");
});

// Tool steps (CONV-STEP-01 to CONV-STEP-03) and their groups (CONV-GROUP-01).

test("CONV-STEP-01 a and d: Native's calls read Looked for slugify in src, Read src/parser.mjs, npm test and, once done, Wrote w3.txt, and a listing that names no text, pattern or folder Looked through the files",async({page})=>{
  await open(page);
  await load(page,"toolTurn");
  await playTo(page,5110);
  await expect(item(page,"call_w1").locator('[data-tb="step.label"]')).toHaveText("Write w3.txt");
  await playTo(page,5900);
  for(const [id,label] of [["call_s1","Looked for slugify in src"],["call_r1","Read src/parser.mjs"],["call_l1","Looked through the files"],["call_t1","npm test"],["call_w1","Wrote w3.txt"],["call_t2","npm run lint"]]){
    await expect(item(page,id).locator('[data-tb="step.label"]'),id).toHaveText(label);
  }
  // A done step's tooltip holds its duration when the server reported one.
  await expect(item(page,"call_t1").locator('[data-tb="step.status"]')).toHaveAttribute("title","2s");
});

test("CONV-STEP-02 a: a completed npm test that exited 1 in H:/work/parser after 4,200 ms, opened, shows npm test, exit code 1, the folder, 4s and the output, once each",async({page})=>{
  await open(page);
  await load(page,"folds");
  await playTo(page);
  // A failed step stays in view in its folded turn.
  await pressItem(page,"tu-7","call_x7","step.toggle");
  const step=item(page,"call_x7");
  await expect(step.locator('[data-tb="step.toggle"]')).toHaveAttribute("aria-expanded","true");
  const body=step.locator('[data-tb="step.body"]');
  await expect(body.locator('[data-tb="step.command"]')).toHaveText("npm test");
  const facts=body.locator('[data-tb="step.facts"]');
  await expect(facts).toContainText("Exit code 1");
  await expect(facts).toContainText("H:/work/parser");
  await expect(facts).toContainText("4s");
  await expect(body.locator('[data-tb="step.output"]')).toHaveText("> parser@1.0.0 test\n> node --test\nnot ok 3 columns\n# fail 1",{useInnerText:true});
  const text=await body.innerText();
  for(const once of ["npm test","Exit code 1","H:/work/parser","not ok 3 columns"])expect(text.split(once).length-1,`${once} once`).toBe(1);
});

test("CONV-STEP-02 b, c and d: opened, a Native exact edit shows its file as changed with the diff Trebell returned, a search its hits as text, and a 2,000-line diff its first lines and how many are left out",async({page})=>{
  await open(page);
  await load(page,"folds");
  await playTo(page);
  await pressLine(page,"tu-7");
  await pressItem(page,"tu-7","call_e8","step.toggle");
  const edit=item(page,"call_e8").locator('[data-tb="step.body"]');
  await expect(edit.locator('[data-tb="step.change"]')).toHaveAttribute("data-tb-change-kind","changed");
  await expect(edit.locator('[data-tb="step.change"]')).toContainText("src/parser.mjs");
  await expect(edit.locator('[data-tb="step.diff"]')).toContainText("-  return column;");
  await expect(edit.locator('[data-tb="step.diff"]')).toContainText("+  return col;");
  await expect(item(page,"call_e8").locator('[data-tb="step.lines"]')).toHaveText("+1\u22121");
  await pressItem(page,"tu-7","call_s7","step.toggle");
  const search=item(page,"call_s7").locator('[data-tb="step.body"]');
  await expect(search.locator('[data-tb="step.output"]')).toHaveText("src/parser.mjs\n  12: export function slugify(text) {\nsrc/lexer.mjs\n  3: import { slugify } from \"./parser.mjs\";",{useInnerText:true});
  expect(await search.innerText()).not.toContain("{\"");
  await pressItem(page,"tu-7","call_e7","step.toggle");
  const long=item(page,"call_e7").locator('[data-tb="step.body"]');
  await expect(long.locator('[data-tb="step.cut"]')).toHaveText("1,600 more lines not shown");
  await expect(long.locator('[data-tb="step.diff"]')).toContainText("@@ -1,2000 +1,2000 @@");
  expect(await long.locator('[data-tb="step.diff"]').evaluate(diff=>diff.innerText.trimEnd().split("\n").length)).toBe(400);
});

test("CONV-STEP-02 e: a running command opened shows its output growing, and it keeps growing once the person closes it and opens it again",async({page})=>{
  await open(page);
  await load(page,"toolTurn");
  await playTo(page,3570);
  await pressItem(page,"tu-1","call_t1","step.toggle");
  const output=item(page,"call_t1").locator('[data-tb="step.output"]');
  await expect(output).toHaveText("ok 1 slugs",{useInnerText:true});
  await playTo(page,4070);
  await expect(output).toHaveText("ok 1 slugs\nok 2 offsets",{useInnerText:true});
  await pressItem(page,"tu-1","call_t1","step.toggle");
  await expect(output).toHaveCount(0);
  await playTo(page,4570);
  await pressItem(page,"tu-1","call_t1","step.toggle");
  await expect(output).toHaveText("ok 1 slugs\nok 2 offsets\nok 3 columns",{useInnerText:true});
  await playTo(page,5070);
  await expect(output).toHaveText("ok 1 slugs\nok 2 offsets\nok 3 columns\nok 4 tabs",{useInnerText:true});
});

test("CONV-STEP-03 a and b: a command that exited 1 reads failed, a Native command that exited 0 done, and a declined write declined, not failed: the fold line does not count it, and it folds with the turn's other steps",async({page})=>{
  await open(page);
  await load(page,"toolTurn");
  await playTo(page,5900);
  await expect(item(page,"call_t2")).toHaveAttribute("data-tb-state","failed");
  await expect(item(page,"call_t2").locator('[data-tb="step.status"]')).toHaveText("Failed");
  await expect(item(page,"call_t1")).toHaveAttribute("data-tb-state","done");
  await load(page,"parallel");
  await playTo(page,4010);
  const declined=item(page,"call_w4");
  await expect(declined).toHaveAttribute("data-tb-state","declined");
  await expect(declined.locator('[data-tb="step.status"]')).toHaveText("Declined");
  const failColour=await tokenColour(page,"--fail");
  expect(await declined.locator('[data-tb="step.status"]').evaluate(status=>getComputedStyle(status).color)).not.toBe(failColour);
  await playTo(page);
  const line=lineOf(page,"tu-1");
  await expect(line).toHaveAttribute("data-tb-failed","0");
  await expect(line).toContainText("Finished in 5s, 5 steps");
  await expect(item(page,"call_w4"),"it folds with the turn's other steps").toHaveCount(0);
});

test("CONV-STEP-03 c and d: a turn stopped while a command runs reads that command stopped, live and after a reload, and a turn that ended while its command still read running reads it done",async({page})=>{
  await open(page);
  await load(page,"stopped");
  await playTo(page,54_000);
  await expect(item(page,"call_d4")).toHaveAttribute("data-tb-state","stopped");
  await expect(item(page,"call_d4").locator('[data-tb="step.status"]')).toHaveText("Stopped");
  await load(page,"stopped",{reopened:true});
  await playTo(page);
  await show(page,rowKey("item",THREAD,"tu-2","call_d4"));
  await expect(item(page,"call_d4")).toHaveAttribute("data-tb-state","stopped");
  await pressLine(page,"tu-1");
  await expect(item(page,"call_t1")).toHaveAttribute("data-tb-state","done");
});

test("CONV-GROUP-01 a and b: an opened fold shows two reads, a search and a command in a row as one group line, 4 steps: 1 command, 1 search, 2 reads; with the command failed it also reads 1 failed and the failed command shows under it while it is closed",async({page})=>{
  await open(page);
  await load(page,"folds");
  await playTo(page);
  await pressLine(page,"tu-3");
  const group=await groupOf(page,"tu-3");
  await expect(group).toHaveAttribute("data-tb-count","4");
  await expect(group).toHaveAttribute("data-tb-failed","0");
  await expect(group).toHaveAttribute("aria-expanded","false");
  await expect(group.locator("[title]")).toHaveAttribute("title","4 steps: 1 command, 1 search, 2 reads");
  for(const id of ["call_a3","call_b3","call_c3","call_d3"])await expect(item(page,id)).toHaveCount(0);
  await group.click();
  await settle(page);
  await expect(group).toHaveAttribute("aria-expanded","true");
  for(const id of ["call_a3","call_b3","call_c3","call_d3"])await expect(item(page,id)).toHaveCount(1);
  await group.click();
  await settle(page);
  for(const id of ["call_a3","call_b3","call_c3","call_d3"])await expect(item(page,id)).toHaveCount(0);
  await pressLine(page,"tu-4");
  const failed=await groupOf(page,"tu-4");
  await expect(failed).toHaveAttribute("data-tb-failed","1");
  await expect(failed.locator("[title]")).toHaveAttribute("title","4 steps: 1 command, 1 search, 2 reads");
  await expect(failed).toContainText("1 failed");
  await expect(item(page,"call_c4"),"the failed command shows under the closed group").toHaveAttribute("data-tb-state","failed");
  for(const id of ["call_a4","call_b4","call_d4"])await expect(item(page,id)).toHaveCount(0);
});

test("CONV-GROUP-01 c: a running turn's steps show as lines of their own and no group line",async({page})=>{
  await open(page);
  await load(page,"toolTurn");
  await playTo(page,5300);
  for(const id of ["call_s1","call_r1","call_l1","call_t1","call_w1","call_t2"])await expect(item(page,id)).toHaveCount(1);
  await expect(hook(page,"turn.group")).toHaveCount(0);
});

// The reasoning line (CONV-REASON-01).

test("CONV-REASON-01 a and d: the reasoning line shows before the text, reading First, the offsets. while its first line streams, Then the tests. while its second does, First, the offsets. once done; a thought with no words has no row",async({page})=>{
  await open(page);
  await load(page,"reasoning");
  const thought=item(page,"reasoning-tu-1-a");
  await playTo(page,500);
  await expect(thought,"no words yet: no row").toHaveCount(0);
  await playTo(page,510);
  await expect(thought).toHaveAttribute("data-tb-state","streaming");
  await expect(thought.locator('[data-tb="reasoning.line"]')).toHaveText("First, the offsets.");
  await expect(thought).toContainText("Reasoning");
  await playTo(page,1510);
  await expect(thought.locator('[data-tb="reasoning.line"]')).toHaveText("Then the tests.");
  await playTo(page,2000);
  await expect(thought).toHaveAttribute("data-tb-state","done");
  await expect(thought.locator('[data-tb="reasoning.line"]')).toHaveText("First, the offsets.");
  await playTo(page,2200);
  await expect(item(page,"reasoning-tu-1-b")).toHaveCount(0);
  const keys=await keysOf(page);
  expect(keys.indexOf(rowKey("item",THREAD,"tu-1","reasoning-tu-1-a"))).toBeLessThan(keys.indexOf(rowKey("item",THREAD,"tu-1","segment-tu-1-1")));
});

test("CONV-REASON-01 b: pressed, the reasoning line opens to the whole thought as Markdown, both lines with tests in bold, and stays open while it streams and after its turn ends",async({page})=>{
  await open(page);
  await load(page,"reasoning");
  await playTo(page,510);
  await pressItem(page,"tu-1","reasoning-tu-1-a","reasoning.toggle");
  const thought=item(page,"reasoning-tu-1-a");
  await expect(thought.locator('[data-tb="reasoning.toggle"]')).toHaveAttribute("aria-expanded","true");
  await expect(thought.locator('[data-tb="reasoning.text"]')).toHaveText("First, the offsets.",{useInnerText:true});
  await playTo(page,2200);
  await expect(thought.locator('[data-tb="reasoning.text"]')).toHaveText("First, the offsets.\nThen the tests.",{useInnerText:true});
  await expect(thought.locator('[data-tb="reasoning.text"] strong')).toHaveText("tests");
  // The turn ends and folds; opened again, the thought the person opened is still open.
  await playTo(page);
  await pressLine(page,"tu-1");
  await show(page,rowKey("item",THREAD,"tu-1","reasoning-tu-1-a"));
  await expect(thought.locator('[data-tb="reasoning.toggle"]')).toHaveAttribute("aria-expanded","true");
});

test("CONV-REASON-01 c: a Native turn on OpenAI, which gives no reasoning text, shows no reasoning row",async({page})=>{
  await open(page);
  await load(page,"toolTurn");
  await playTo(page,5900);
  await expect(page.locator('[data-tb="turn.item"][data-tb-kind="reasoning"]')).toHaveCount(0);
});

// The fold line (CONV-FOLD-01) and what stays in view after the fold (CONV-FOLD-02).

test("CONV-FOLD-01 a and e: a turn of 184,310 ms and 9 steps, one failed and one declined, reads Finished in 3m 4s, 9 steps with 1 failed beside it, its steps hidden; pressing the line shows them in order, and pressing again hides them",async({page})=>{
  await open(page);
  await load(page,"folds");
  await playTo(page);
  const line=lineOf(page,"tu-1");
  await show(page,lineKey("c-71"));
  await expect(line).toHaveAttribute("data-tb-state","ended");
  await expect(line).toHaveAttribute("data-tb-outcome","finished");
  await expect(line).toHaveAttribute("data-tb-steps","9");
  await expect(line).toHaveAttribute("data-tb-failed","1");
  await expect(line).toHaveAttribute("aria-expanded","false");
  await expect(line).toContainText("Finished in 3m 4s, 9 steps");
  await expect(line).toContainText("1 failed");
  await expect(line.locator('[data-tb="turn.meta"]')).toHaveText("Trebell Native, GPT-5.6, Supervised");
  await expect(item(page,"segment-tu-1-1")).toHaveCount(0);
  await pressLine(page,"tu-1");
  await expect(line).toHaveAttribute("aria-expanded","true");
  // Opened, its work in order: commentary, a group of four steps with its failed command under it, commentary, a group of five, the reply.
  const own=(await modelKeys(page)).filter(key=>key.includes('"tu-1"')).map(key=>JSON.parse(key)[0]==="group"?"group":JSON.parse(key).at(-1));
  expect(own).toEqual(["segment-tu-1-1","group","call_t1","segment-tu-1-2","group","segment-tu-1-3"]);
  await pressLine(page,"tu-1");
  await expect(line).toHaveAttribute("aria-expanded","false");
  await expect(item(page,"segment-tu-1-1")).toHaveCount(0);
});

test("CONV-FOLD-01 b: a stopped turn of 52 s and 4 steps, the thread's newest, reads Stopped in 52s, 4 steps and stays open, also after a reload; when the person sends the next message it folds before that message's turn starts",async({page})=>{
  await open(page);
  await load(page,"stopped");
  await playTo(page,54_000);
  const line=lineOf(page,"tu-2");
  await expect(line).toHaveAttribute("data-tb-outcome","stopped");
  await expect(line).toContainText("Stopped in 52s, 4 steps");
  await expect(line).toHaveAttribute("aria-expanded","true");
  for(const id of ["call_d1","call_d2","call_d3","call_d4"])await expect(item(page,id)).toHaveCount(1);
  await playTo(page,60_000);
  await expect(line).toHaveAttribute("aria-expanded","false");
  await expect(item(page,"call_d1")).toHaveCount(0);
  await expect(page.locator('[data-tb="turn.item"][data-tb-turn-id="tu-3"]'),"the next turn has not started").toHaveCount(0);
  await load(page,"stopped",{reopened:true});
  await playTo(page);
  await expect(lineOf(page,"tu-2")).toHaveAttribute("aria-expanded","true");
  for(const id of ["call_d1","call_d2","call_d3","call_d4"])await expect(item(page,id)).toHaveCount(1);
});

test("CONV-FOLD-01 c and d: an imported turn of 2 steps and no measured time reads Finished, 2 steps, and a thread of stored turns opens with each turn folded under its own line, the same after a reload",async({page})=>{
  await open(page);
  await load(page,"folds");
  for(const reopened of [false,true]){
    if(reopened)await load(page,"folds",{reopened:true});
    await playTo(page);
    const lines=await page.evaluate(()=>window.__tbConversation.rows().filter(row=>row.kind==="turnLine").map(row=>({turnId:row.turnId,key:row.key})));
    expect(lines.map(line=>line.turnId)).toEqual(["tu-1","tu-2","tu-3","tu-4","tu-5","import-f1","tu-7"]);
    for(const {turnId,key} of lines){
      await show(page,key);
      await expect(lineOf(page,turnId),turnId).toHaveAttribute("aria-expanded","false");
    }
    await show(page,lineKey(null,"import-f1"));
    await expect(lineOf(page,"import-f1")).toContainText("Finished, 2 steps");
  }
});

test("CONV-FOLD-01 f: at the turn's end its fold line is the element that was its working line, under the same data-tb-key",async({page})=>{
  await open(page);
  await load(page,"toolTurn");
  await playTo(page,110);
  const key=lineKey("c-41");
  const selector=`[data-tb="turn.working"][data-tb-key="${key.replace(/"/g,'\\"')}"]`;
  const mark=await page.evaluate(selector=>window.__tbReader.mark(selector),selector);
  expect(mark).not.toBeNull();
  await expect(lineOf(page,"tu-1")).toHaveAttribute("data-tb-state","working");
  await playTo(page);
  await expect(lineOf(page,"tu-1")).toHaveAttribute("data-tb-state","ended");
  await expect(lineOf(page,"tu-1")).toHaveAttribute("data-tb-key",key);
  expect(await page.evaluate(selector=>window.__tbReader.marked(selector),selector)).toBe(mark);
});

test("CONV-FOLD-01 g: a running turn the person folds gets its next steps folded, keeps its line's words and clock and its live tool line, and stays folded when it completes; one folded and opened again stays open",async({page})=>{
  await open(page);
  await load(page,"toolTurn");
  await playTo(page,2210);
  await pressLine(page,"tu-1");
  await playTo(page,3070);
  await expect(item(page,"call_s1"),"a step that came while folded").toHaveCount(0);
  await expect(item(page,"call_t1")).toHaveCount(0);
  await expect(liveOf(page),"the live tool line stays in view").toHaveCount(1);
  await expect(lineOf(page,"tu-1")).toHaveAttribute("data-tb-state","working");
  await expect(lineOf(page,"tu-1")).toContainText("Working");
  await expect(lineOf(page,"tu-1").locator("[data-tb-clock]")).toHaveCount(1);
  await playTo(page);
  await expect(lineOf(page,"tu-1")).toHaveAttribute("aria-expanded","false");
  await load(page,"toolTurn");
  await playTo(page,2210);
  await pressLine(page,"tu-1");
  await playTo(page,3060);
  await pressLine(page,"tu-1");
  await playTo(page);
  await expect(lineOf(page,"tu-1")).toHaveAttribute("aria-expanded","true");
  await expect(item(page,"segment-tu-1-1")).toHaveCount(1);
});

test("CONV-FOLD-01 h: a finished turn the person opened is still open after the thread's next message is sent and its turn ends",async({page})=>{
  await open(page);
  await load(page,"stopped");
  await playTo(page,1300);
  await pressLine(page,"tu-1");
  await expect(lineOf(page,"tu-1")).toHaveAttribute("aria-expanded","true");
  await playTo(page,54_000);
  await show(page,lineKey("c-81"));
  await expect(lineOf(page,"tu-1")).toHaveAttribute("aria-expanded","true");
  await expect(item(page,"call_t1")).toHaveCount(1);
});

test("CONV-FOLD-01, PRIN-VOICE-02 b: turns that ended in under a second read Failed in under 1s, Finished in under 1s and Stopped in under 1s on their fold lines, live and after a reload",async({page})=>{
  await open(page);
  for(const reopened of [false,true]){
    await load(page,"turnEnds",{reopened});
    await playTo(page);
    for(const [turnId,clientId,words] of [["tu-20","c-30","Failed in under 1s"],["tu-22","c-32","Finished in under 1s"],["tu-24","c-34","Stopped in under 1s"]]){
      await show(page,lineKey(clientId));
      await expect(lineOf(page,turnId),`${turnId}'s fold line`).toContainText(words);
    }
  }
});

test("CONV-FOLD-02 a, b and e: folded, a finished turn keeps in view its message, its line, its context and its reply; a failed turn of 2 steps and no reply its message, line and error line; a turn whose third step failed that step between the rows around it",async({page})=>{
  await open(page);
  await load(page,"folds");
  await playTo(page);
  const keys=await modelKeys(page);
  const own=(turnId,clientId)=>keys.filter(key=>key===lineKey(clientId)||key===rowKey("message",THREAD,clientId)||JSON.parse(key).includes(turnId));
  expect(own("tu-2","c-72")).toEqual([rowKey("message",THREAD,"c-72"),lineKey("c-72"),rowKey("item",THREAD,"tu-2","context-pk-2"),rowKey("item",THREAD,"tu-2","segment-tu-2-2")]);
  expect(own("tu-5","c-75")).toEqual([rowKey("message",THREAD,"c-75"),lineKey("c-75"),rowKey("end",THREAD,"tu-5")]);
  expect(own("tu-4","c-74")).toEqual([rowKey("message",THREAD,"c-74"),lineKey("c-74"),rowKey("item",THREAD,"tu-4","call_c4"),rowKey("item",THREAD,"tu-4","segment-tu-4-1")]);
  await show(page,rowKey("item",THREAD,"tu-4","call_c4"));
  await expect(item(page,"call_c4")).toHaveAttribute("data-tb-state","failed");
  await show(page,rowKey("end",THREAD,"tu-5"));
  await expect(page.locator('[data-tb="turn.error"][data-tb-turn-id="tu-5"]')).toHaveText("OpenAI cannot be reached right now (HTTP 503): Service Unavailable. Try again in a few minutes.");
});

test("CONV-FOLD-02 f (the step's part; the request's answered line is CONV-REQ-01's, drawn with the requests' cards): folded, a turn hides the write whose approval the person allowed, as it hides its other steps that went through",async({page})=>{
  await open(page);
  await load(page,"parallel");
  await playTo(page,3100);
  await expect(item(page,"call_w3"),"the write was allowed and went through").toHaveAttribute("data-tb-state","done");
  await playTo(page);
  await expect(lineOf(page,"tu-1")).toHaveAttribute("aria-expanded","false");
  await expect(item(page,"call_w3"),"the allowed write folds with the turn").toHaveCount(0);
  expect(await modelKeys(page)).toEqual([rowKey("message",THREAD,"c-51"),lineKey("c-51"),rowKey("item",THREAD,"tu-1","segment-tu-1-1")]);
});

test("CONV-FOLD-02 c and d: folded, a turn keeps in view the message steered into it, under the fold line and before the final reply, and its send's checkpoint warning",async({page})=>{
  await open(page);
  await playTo(page);
  await expect(row(page,LIVE.line)).toHaveAttribute("aria-expanded","false");
  const keys=await keysOf(page);
  expect(keys.slice(keys.indexOf(LIVE.message))).toEqual([LIVE.message,LIVE.line,LIVE.warning,LIVE.context,LIVE.steered,LIVE.reply]);
});

// The wait to send a call again (CONV-RETRY-01, the live tool line's part) and the Stop's lines (CONV-STOP-01, the conversation's part).

test("CONV-RETRY-01 a and c (the live tool line's part): a wait reads OpenAI is limiting requests with its countdown and its try, then names the call sent again; no step reads failed and the rail has no tick",async({page})=>{
  await open(page);
  await load(page,"waits");
  await playTo(page,300);
  const live=liveOf(page);
  await expect(live).toHaveAttribute("data-tb-state","retry");
  await expect(live).toHaveAttribute("data-tb-reason","rate-limit");
  const words=live.locator("[data-tb-clock]");
  await expect(words).toHaveAttribute("data-tb-clock",String(ms(4300)));
  await expect(words).toHaveText(/^OpenAI is limiting requests\. Trying again in 0:0[1-5]\.$/);
  const first=await words.textContent();
  await expect(words,"it counts down").not.toHaveText(String(first),{timeout:4_000});
  await expect(live).toContainText("Try 1 of 4");
  await expect(page.locator('[data-tb="turn.item"][data-tb-state="failed"]')).toHaveCount(0);
  await expect(page.locator('[data-tb="rail.tick"]')).toHaveCount(0);
  await playTo(page,4300);
  await expect(live).toHaveAttribute("data-tb-state","call");
  await expect(live).toContainText("Calling GPT-5.6");
});

test("CONV-RETRY-01 b and c (the live tool line's part): a network failure reads Waiting for the network with its countdown, with no failed step and no tick, and the turn goes on once the call gets through",async({page})=>{
  await open(page);
  await load(page,"waits");
  await playTo(page,4400);
  const live=liveOf(page);
  await expect(live).toHaveAttribute("data-tb-state","retry");
  await expect(live).toHaveAttribute("data-tb-reason","network");
  const words=live.locator("[data-tb-clock]");
  await expect(words,"it counts down to the next try").toHaveAttribute("data-tb-clock",String(ms(6400)));
  await expect(words).toHaveText(/^Waiting for the network\. Trying again in 0:0\d\.$/);
  await expect(live).toContainText("Try 2 of 4");
  await expect(page.locator('[data-tb="turn.item"][data-tb-state="failed"]')).toHaveCount(0);
  await expect(page.locator('[data-tb="rail.tick"]')).toHaveCount(0);
  await playTo(page,6400);
  await expect(live).toHaveAttribute("data-tb-state","call");
  await playTo(page,6910);
  await expect(live).toHaveAttribute("data-tb-state","answering");
  await expect(item(page,"segment-tu-1-1")).toHaveText("The offsets now count from the start of the line.");
  await playTo(page);
  await expect(liveOf(page)).toHaveCount(0);
  await expect(lineOf(page,"tu-1")).toHaveAttribute("data-tb-outcome","finished");
  await expect(page.locator('[data-tb="turn.item"][data-tb-state="failed"]')).toHaveCount(0);
});

test("CONV-RETRY-01 a (who it waits on): a wait names the provider of its turn's last call by Trebell's name for it, xAI as xAI writes it, and Your model provider after a call to a provider Trebell has no name for",async({page})=>{
  await open(page);
  await load(page,"waits");
  await playTo(page,7400);
  const live=liveOf(page);
  await expect(live).toHaveAttribute("data-tb-turn-id","tu-2");
  await expect(live).toHaveAttribute("data-tb-state","retry");
  await expect(live).toHaveAttribute("data-tb-reason","server");
  const words=live.locator("[data-tb-clock]");
  await expect(words).toHaveAttribute("data-tb-clock",String(ms(11_400)));
  await expect(words).toHaveText(/^xAI answered with a server error\. Trying again in \d+:\d\d\.$/);
  await expect(live).toContainText("Try 1 of 4");
  await playTo(page,11_400);
  await expect(live).toHaveAttribute("data-tb-state","call");
  await expect(live).toContainText("Calling Grok 4.7");
  await playTo(page,12_400);
  await expect(live).toHaveAttribute("data-tb-turn-id","tu-3");
  await expect(live).toHaveAttribute("data-tb-state","retry");
  await expect(live).toHaveAttribute("data-tb-reason","provider");
  await expect(words).toHaveAttribute("data-tb-clock",String(ms(16_400)));
  await expect(words).toHaveText(/^Your model provider is busy\. Trying again in \d+:\d\d\.$/);
  await playTo(page);
  await expect(liveOf(page)).toHaveCount(0);
  await expect(page.locator('[data-tb="turn.item"][data-tb-state="failed"]')).toHaveCount(0);
});

test("CONV-STOP-01 (the conversation's part): after a Stop the working line reads Stopping with a clock from the Stop and the live tool line names what it named before; once unanswered the live tool line gives the note with Force stop, whose press reaches the window once",async({page})=>{
  await open(page);
  await load(page,"stopping");
  await playTo(page,1310);
  const line=lineOf(page,"tu-1");
  await expect(line).toHaveAttribute("data-tb-state","stopping");
  await expect(line).toContainText("Stopping");
  await expect(line.locator("[data-tb-clock]")).toHaveAttribute("data-tb-clock",String(ms(1310)));
  const live=liveOf(page);
  await expect(live).toHaveAttribute("data-tb-state","step");
  await expect(live).toContainText("npm run test:long");
  await playTo(page,16_310);
  await expect(line).toHaveAttribute("data-tb-state","unanswered");
  await expect(live).toHaveAttribute("data-tb-state","unanswered");
  await expect(live).toContainText("Trebell Native has not stopped this turn 15 seconds after Stop. Force stop ends the turn and closes its session, and your next message starts it again.");
  const force=live.locator('[data-tb="turn.forceStop"]');
  await expect(force).toHaveText("Force stop");
  await force.click();
  expect(await page.evaluate(()=>window.__tbConversation.forceStops())).toEqual(["tu-1"]);
  await playTo(page);
  await expect(liveOf(page)).toHaveCount(0);
  await expect(line).toHaveAttribute("data-tb-outcome","stopped");
});

// PERF-P1: a delta draws only its own row.

test("PERF-P1 (the render count): in a running turn with its working line, steps and live tool line, each streamed delta draws its own row and no other, the clocks at most once a second",async({page})=>{
  await open(page);
  await load(page,"toolTurn");
  const result=await page.evaluate(async()=>{
    const driver=window.__tbConversation,reader=window.__tbReader,checks=[];
    const started=performance.now();
    for(let step=driver.next();step;step=driver.next()){
      const before=driver.renders();
      driver.step();
      await reader.frame();
      await reader.frame();
      const method=step.frame?.method??"";
      if(!/delta$/i.test(method))continue;
      const {turnId,itemId}=step.frame.params;
      checks.push({at:step.at,own:JSON.stringify(["item","th-41",turnId,itemId]),before,after:driver.renders()});
    }
    return {checks,seconds:(performance.now()-started)/1000};
  });
  expect(result.checks.length,"text and output deltas").toBeGreaterThanOrEqual(7);
  // The rows with a clock: the working line, the live tool line and a running step's line, each drawn at most once a second by its clock.
  const clocks=new Set([lineKey("c-41"),rowKey("live",THREAD,"tu-1"),rowKey("item",THREAD,"tu-1","call_t1")]);
  const clockDraws=new Map();
  for(const {at,own,before,after} of result.checks){
    expect((after[own]??0)-(before[own]??0),`the delta at ${at} ms drew its own row once`).toBe(1);
    for(const key of Object.keys(after)){
      if(key===own)continue;
      const drew=(after[key]??0)-(before[key]??0);
      if(clocks.has(key))clockDraws.set(key,(clockDraws.get(key)??0)+drew);
      else expect(drew,`the delta at ${at} ms drew ${key}`).toBe(0);
    }
  }
  for(const [key,drew] of clockDraws)expect(drew,`${key}'s clock`).toBeLessThanOrEqual(Math.ceil(result.seconds)+1);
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
