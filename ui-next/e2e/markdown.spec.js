import { test, expect } from "@playwright/test";
import { hook } from "./helpers.js";

// The model's text as Markdown (U1-8, docs/ui-spec/03-conversation.md and 16-performance.md) on recorded frames: the gallery's
// conversation page (ui-next/src/gallery/conversation/ConversationPage.tsx) plays one of the Markdown sequences (ui-next/src/player/
// conversation-sequences.ts) into a store of its own through the timeline adapter, and the conversation draws it, as a window that shows
// thread th-41 draws it. Each reply streams into segment-tu-8-1 of turn tu-8. Each test is named by the spec item and the check it holds.
// The page's controls are window.__tbConversation.

const PAGE="/next/gallery/conversation";
const SETTLE_MS=8_000;
const REPLY="segment-tu-8-1";

// Runs in the page: waits for the conversation to settle, marks elements so a later check knows they were never drawn anew, and watches
// one reply's blocks as they are drawn.
function installReader(settleMs){
  const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve()));
  // The reply watched (watch(itemId)): each fade started on its blocks, the lowest opacity each block showed in a frame once it had shown
  // at full opacity, and the md.block elements added to it.
  const watched={itemId:null,fades:{},lowest:{},added:0};
  window.__tbReader={
    frame,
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
    watch(itemId){
      Object.assign(watched,{itemId,fades:{},lowest:{},added:0});
    },
    watched:()=>JSON.parse(JSON.stringify(watched)),
  };
  // Each fade the model's text starts, counted on the element that fades (CONV-STREAM-01).
  document.addEventListener("animationstart",event=>{
    if(event.target instanceof Element&&event.target.closest('[data-tb="md.block"]'))event.target.__tbFades=(event.target.__tbFades??0)+1;
  },true);
  const textOf=()=>watched.itemId===null?null:document.querySelector(`[data-tb="turn.item"][data-tb-item-id="${watched.itemId}"] [data-tb-data]`);
  // A block of the text (a paragraph, a code block: an element an md.block holds) by its first eight characters, a code block's by its
  // code's; the blocks of the replies watched each start their own way.
  const blockKey=block=>((block.matches('[data-tb="code.block"]')?block.querySelector("pre"):block)?.textContent??"").slice(0,8);
  // A fade on an md.block element fades each block it holds.
  document.addEventListener("animationstart",event=>{
    const text=textOf(),target=event.target;
    if(!text||!(target instanceof Element)||!text.contains(target))return;
    const blocks=target.matches('[data-tb="md.block"]')?[...target.children]:target.parentElement?.matches('[data-tb="md.block"]')?[target]:[];
    for(const block of blocks){const key=blockKey(block);watched.fades[key]=(watched.fades[key]??0)+1}
  },true);
  new MutationObserver(records=>{
    if(watched.itemId===null)return;
    for(const record of records)for(const node of record.addedNodes){
      if(!(node instanceof Element))continue;
      for(const block of [...(node.matches('[data-tb="md.block"]')?[node]:[]),...node.querySelectorAll('[data-tb="md.block"]')]){
        if(block.closest(`[data-tb="turn.item"][data-tb-item-id="${watched.itemId}"]`))watched.added+=1;
      }
    }
  }).observe(document,{subtree:true,childList:true});
  // In every frame, each block's opacity as the page draws it: its own and that of every element between it and the reply's text.
  const sample=()=>{
    const text=textOf();
    if(text)for(const block of text.querySelectorAll('[data-tb="md.block"] > *')){
      let opacity=1;
      for(let element=block;element&&element!==text;element=element.parentElement)opacity*=Number(getComputedStyle(element).opacity);
      const key=blockKey(block),lowest=watched.lowest[key];
      if(lowest!==undefined)watched.lowest[key]=Math.min(lowest,opacity);
      else if(opacity===1)watched.lowest[key]=1;
    }
    requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
}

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

async function load(page,name){
  await page.evaluate(name=>window.__tbConversation.load(name),name);
  await expect.poll(()=>page.evaluate(()=>{const d=window.__tbConversation;return d?`${d.sequence()} ${d.sent().length} ${d.next()?.at}`:null})).toBe(`${name} 0 0`);
}

/** Plays the steps up to a time of the sequence (all of them when none is given), then waits for the conversation to settle. */
async function playTo(page,at=null){
  await page.evaluate(at=>window.__tbConversation.playTo(at??undefined),at);
  await settle(page);
}

const item=(page,itemId)=>page.locator(`[data-tb="turn.item"][data-tb-item-id="${itemId}"]`);
const text=page=>item(page,REPLY).locator("[data-tb-data]");
const reads=page=>page.evaluate(()=>window.__tbConversation.sent().filter(request=>request.method==="trebell/item/read").length);
// A piece of a Markdown sequence comes at 1010 ms and then everyMs apart (markdownTurn).
const pieceAt=(index,everyMs)=>1010+index*everyMs;

// PERF-P2: the commits counted through React's development hook, which React looks for as it loads.
function countCommits(){
  const counts=window.__tbCommits={count:0};
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__={renderers:new Map(),supportsFiber:true,isDisabled:false,checkDCE(){},inject(renderer){const id=this.renderers.size+1;this.renderers.set(id,renderer);return id},onScheduleFiberRoot(){},onCommitFiberRoot(){counts.count+=1},onCommitFiberUnmount(){},onPostCommitFiberRoot(){}};
}

// The HTML of the reply's text with the blocks' states left out: the open tail reads finished once the reply has ended, by design.
const withoutStates=html=>html.replace(/ data-tb-state="(open|finished)"/g,"");

test("PERF-P2 a, b and c: a 20 KB reply streamed at the server's pace parses no text over 4 KB and at most 200,000 characters in all, commits at most 17 times a second, and its finished HTML is what it streamed last",async({page})=>{
  test.setTimeout(120_000);
  await page.addInitScript(countCommits);
  await open(page);
  await load(page,"markdownStream");
  // The thread opened, the turn started and its call began; the reply's segment starts at 1000 ms.
  await playTo(page,999);
  const before=await page.evaluate(()=>({commits:window.__tbCommits.count,parses:window.__tbConversation.markdownParses().length}));
  // The rest plays on a schedule from now, each step at its own time, so the pace does not drift with the page's timers.
  const startedAt=Date.now();
  await page.evaluate(()=>{
    const driver=window.__tbConversation,first=driver.next().at,start=performance.now();
    window.__tbPlayed=(async()=>{
      for(let step=driver.next();step;step=driver.next()){
        const wait=start+step.at-first-performance.now();
        if(wait>0)await new Promise(resolve=>setTimeout(resolve,wait));
        driver.step();
      }
    })();
  });
  // The last piece is on screen once the reply's text stops growing (a piece every 62.5 ms, drawn on the next frame).
  let shown=-1;
  await expect.poll(async()=>{const length=await text(page).evaluate(element=>element.textContent.length).catch(()=>0),steady=length>0&&length===shown;shown=length;return steady},{intervals:[300],timeout:60_000}).toBe(true);
  const seconds=(Date.now()-startedAt)/1000;
  const after=await page.evaluate(()=>({commits:window.__tbCommits.count,parses:window.__tbConversation.markdownParses()}));
  const streamedHtml=await text(page).innerHTML();
  const parsed=after.parses.slice(before.parses);
  const commits=after.commits-before.commits,commitsPerSecond=Number((commits/seconds).toFixed(1));
  const overFourKb=parsed.filter(length=>length>4096).length,charsParsed=parsed.reduce((sum,length)=>sum+length,0);
  console.log("PERF-P2 a 20 KB reply streaming:",JSON.stringify({seconds,commits,commitsPerSecond,parses:parsed.length,longest:Math.max(...parsed),overFourKb,charsParsed}));
  expect(parsed.length,"the reply was parsed as it streamed").toBeGreaterThan(100);
  expect(overFourKb,"parses of more than 4 KB").toBe(0);
  expect(charsParsed,"characters parsed in all").toBeLessThanOrEqual(200_000);
  expect(commitsPerSecond,`${commits} commits in ${seconds} s`).toBeLessThanOrEqual(17);
  // The reply completes and its turn ends: nothing is drawn again, and the finished reply is what the stream showed last.
  await expect(item(page,REPLY)).toHaveAttribute("data-tb-phase","final",{timeout:10_000});
  await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-state","ended");
  await settle(page);
  expect(await text(page).locator('[data-tb="md.block"][data-tb-state="open"]').count(),"every block reads finished once the reply has ended").toBe(0);
  expect(withoutStates(await text(page).innerHTML())).toBe(withoutStates(streamedHtml));
});

// PERF-P7: every text node added to the conversation, from before the page's scripts run.
function watchTextNodes(){
  const seen=window.__tbTextNodes=[];
  const inConversation=node=>Boolean((node.nodeType===Node.ELEMENT_NODE?node:node.parentElement)?.closest?.('[data-tb="conv"]'));
  const add=node=>{
    if(!inConversation(node))return;
    if(node.nodeType===Node.TEXT_NODE){seen.push(node.textContent);return}
    if(node.nodeType!==Node.ELEMENT_NODE)return;
    const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
    for(let found=walker.nextNode();found;found=walker.nextNode())seen.push(found.textContent);
  };
  new MutationObserver(records=>{
    for(const record of records){
      if(record.type==="characterData")add(record.target);
      for(const node of record.addedNodes)add(node);
    }
  }).observe(document,{subtree:true,childList:true,characterData:true});
}

test("PERF-P7 a: after a fresh load the first reply reads as Markdown from its first frame: held while the renderer loads, then no text node added holds ## or ** or a fence, and the heading and the bold show as such",async({page})=>{
  await page.addInitScript(watchTextNodes);
  // The renderer, loaded as the app boots, is held back until the reply has streamed, so the reply arrives before it.
  let release=()=>{};
  const held=new Promise(resolve=>{release=resolve});
  const asked=[];
  await page.route(/\/next\/assets\/Markdown-[^/]*\.js$/,async route=>{asked.push(route.request().url());await held;await route.continue()});
  await open(page);
  expect(asked.length,"the app asked for the renderer as it booted").toBe(1);
  await load(page,"markdownFirst");
  await playTo(page,pieceAt(2,300));
  // The reply's text has come and is held: its row draws none of it, and the working line shows.
  await expect(item(page,REPLY)).toHaveCount(1);
  await expect(text(page).locator('[data-tb="md.block"]')).toHaveCount(0);
  await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-state","working");
  release();
  await expect(text(page).locator("h2")).toHaveText("The relay");
  await expect(text(page).locator("strong")).toHaveText("in order");
  await expect(text(page).locator("li")).toHaveText(["one","two"]);
  await expect(text(page).locator('[data-tb="code.block"] pre')).toHaveText("const value = 1;");
  await playTo(page);
  await expect(item(page,REPLY)).toHaveAttribute("data-tb-phase","final");
  const source=await page.evaluate(()=>window.__tbTextNodes.filter(text=>/## |\*\*|```/.test(text)));
  expect(source,"text nodes holding the reply's Markdown source").toEqual([]);
});

test("CONV-SYNC-01 a (on drawn Markdown): a piece that lands past what the row holds sends one trebell/item/read, the row keeps its heading until the answer, and then shows the server's text with the held piece, each character once",async({page})=>{
  await open(page);
  await load(page,"markdownResync");
  await playTo(page,1010);
  await expect(text(page).locator("h2")).toHaveText("Offsets");
  expect(await reads(page)).toBe(0);
  // The piece at 14 leaves a gap after the 10 characters held: the item is read, and the row keeps what it shows.
  await playTo(page,1100);
  expect(await reads(page)).toBe(1);
  await expect(text(page).locator("h2")).toHaveText("Offsets");
  await expect(text(page).locator("p")).toHaveCount(0);
  // The piece at 23 waits for the answer.
  await playTo(page,1200);
  expect(await reads(page)).toBe(1);
  await expect(text(page).locator("p")).toHaveCount(0);
  // The answer holds 23 characters; the held piece goes on from them.
  await playTo(page,1300);
  await expect(text(page).locator("h2")).toHaveText("Offsets");
  await expect(text(page).locator("p")).toHaveText("The offsets now count from the start of the line.");
  expect(await reads(page)).toBe(1);
  await playTo(page);
  await expect(item(page,REPLY)).toHaveAttribute("data-tb-phase","final");
  await expect(text(page).locator("h2")).toHaveText("Offsets");
  await expect(text(page).locator("p")).toHaveText("The offsets now count from the start of the line.");
  expect(await reads(page)).toBe(1);
});

test("CONV-TEXT-02 a: a fenced block shows its first two lines with no Copy while it streams, and Copy once its closing fence has come",async({page})=>{
  await open(page);
  await load(page,"markdownReply");
  await playTo(page,pieceAt(3,200));
  const block=text(page).locator('[data-tb="code.block"]');
  await expect(block).toHaveAttribute("data-tb-state","open");
  expect(await block.locator("pre").evaluate(pre=>pre.textContent)).toBe("const offset = index - line.start;\nconst column = offset + 1;\n");
  await expect(block.locator('[data-tb="code.copy"]')).toHaveCount(0);
  await playTo(page,pieceAt(4,200));
  await expect(block).toHaveAttribute("data-tb-state","closed");
  await expect(block.locator('[data-tb="code.copy"]')).toHaveText("Copy code");
  await expect(block.locator('[data-tb="code.copy"]')).toHaveAttribute("data-tb-state","idle");
  // It stays as the reply goes on and ends.
  await playTo(page);
  await expect(block).toHaveAttribute("data-tb-state","closed");
  await expect(block.locator('[data-tb="code.copy"]')).toHaveText("Copy code");
});

// CONV-TEXT-02 b and c: the page's clipboard, which takes what is copied, or refuses it as a browser that blocks the clipboard does.
function stubClipboard(refuse){
  window.__tbCopied=[];
  Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async text=>{if(refuse)throw new Error("The clipboard refused");window.__tbCopied.push(text)}}});
  if(refuse)document.execCommand=()=>false;
}
const CODE="const offset = index - line.start;\nconst column = offset + 1;";
const focused=locator=>locator.evaluate(element=>document.activeElement===element);

test("CONV-TEXT-02 b: Copy copies the code without its fence, reads Copied and keeps the keyboard as 20 more pieces arrive and the turn ends, and reads Copy code again 1.5 s after the press",async({page})=>{
  await page.addInitScript(stubClipboard,false);
  await open(page);
  await load(page,"markdownReply");
  await playTo(page,pieceAt(4,200));
  const copy=text(page).locator('[data-tb="code.copy"]');
  await copy.click();
  const pressedAt=Date.now();
  await expect(copy).toHaveText("Copied");
  await expect(copy).toHaveAttribute("data-tb-state","copied");
  expect(await page.evaluate(()=>window.__tbCopied)).toEqual([CODE]);
  expect(await focused(copy)).toBe(true);
  await playTo(page,pieceAt(24,200));
  await expect(copy).toHaveText("Copied");
  expect(await focused(copy),"the keyboard stays on Copy as 20 more pieces arrive").toBe(true);
  await playTo(page);
  await expect(item(page,REPLY)).toHaveAttribute("data-tb-phase","final");
  expect(await focused(copy),"and as the turn ends").toBe(true);
  await expect(copy).toHaveText("Copy code",{timeout:5_000});
  expect(Date.now()-pressedAt,"Copied reads for 1.5 s").toBeGreaterThanOrEqual(1_500);
  await expect(copy).toHaveAttribute("data-tb-state","idle");
});

test("CONV-TEXT-02 c: when the clipboard refuses, Copy reads Copy failed until the next press, through the end of the stream",async({page})=>{
  await page.addInitScript(stubClipboard,true);
  await open(page);
  await load(page,"markdownReply");
  await playTo(page,pieceAt(4,200));
  const copy=text(page).locator('[data-tb="code.copy"]');
  await copy.click();
  await expect(copy).toHaveText("Copy failed");
  await expect(copy).toHaveAttribute("data-tb-state","refused");
  await playTo(page);
  await expect(item(page,REPLY)).toHaveAttribute("data-tb-phase","final");
  await page.waitForTimeout(1_600);
  await expect(copy).toHaveText("Copy failed");
  await copy.click();
  await expect(copy).toHaveText("Copy failed");
  expect(await focused(copy)).toBe(true);
});

test("CONV-STREAM-01 b and d: as the reply streams each block, once finished, keeps its element until the turn ends, and the open tail's element goes on as the finished block it held; each paragraph and the code block fade in once, as their words first show, and words on screen never show fainter again; the reply's HTML at the end is the HTML it streamed last",async({page})=>{
  await open(page);
  await load(page,"markdownReply");
  await page.evaluate(itemId=>window.__tbReader.watch(itemId),REPLY);
  const pieces=25;
  const kept=new Map();
  let lastHtml="";
  for(let index=0;index<pieces;index+=1){
    // The open tail is marked before each piece: after it, the same element is in the reply, open still or as the finished block the
    // text before the new tail was cut into.
    // Before the first piece the reply has no text, and no tail.
    const tail=await page.evaluate(itemId=>{
      const open=document.querySelector(`[data-tb="turn.item"][data-tb-item-id="${itemId}"] [data-tb-data] [data-tb="md.block"][data-tb-state="open"]`);
      if(!open)return null;
      open.__tbTail=open.__tbTail??Math.random();
      return {mark:open.__tbTail,text:open.textContent};
    },REPLY);
    await playTo(page,pieceAt(index,200));
    if(tail){
      const still=await text(page).evaluate((element,mark)=>[...element.querySelectorAll('[data-tb="md.block"]')].some(block=>block.__tbTail===mark),tail.mark);
      expect(still,`after piece ${index} the open tail that held ${JSON.stringify(tail.text.slice(0,40))} keeps its element`).toBe(true);
    }
    // Each finished block is marked as it first shows; a later look finds the same element.
    const finished=await text(page).evaluate(element=>[...element.querySelectorAll('[data-tb="md.block"][data-tb-state="finished"]')].map(block=>{block.__tbMark=block.__tbMark??Math.random();return {mark:block.__tbMark,text:block.textContent}}));
    for(const block of finished){
      if(!kept.has(block.text))kept.set(block.text,block.mark);
      else expect(block.mark,`the finished block ${JSON.stringify(block.text.slice(0,40))} keeps its element`).toBe(kept.get(block.text));
    }
    lastHtml=await text(page).innerHTML();
  }
  expect(kept.size,"blocks finished while the reply streamed").toBeGreaterThanOrEqual(3);
  await playTo(page);
  await expect(item(page,REPLY)).toHaveAttribute("data-tb-phase","final");
  const ended=await text(page).evaluate(element=>[...element.querySelectorAll('[data-tb="md.block"]')].map(block=>({mark:block.__tbMark??null,text:block.textContent})));
  for(const block of ended)if(kept.has(block.text))expect(block.mark,`${JSON.stringify(block.text.slice(0,40))} at the turn's end`).toBe(kept.get(block.text));
  // The reply's blocks, each by its first eight characters (a code block's by its code's), and what was seen of them while it streamed.
  const blocks=await text(page).evaluate(element=>[...element.querySelectorAll('[data-tb="md.block"] > *')].map(block=>((block.matches('[data-tb="code.block"]')?block.querySelector("pre"):block)?.textContent??"").slice(0,8)));
  expect(blocks).toEqual(["The offs","Here is ","const of","The test","Each err"]);
  const watched=await page.evaluate(()=>window.__tbReader.watched());
  expect(blocks.map(block=>watched.fades[block]??0),`the fades each block ran: ${JSON.stringify(watched.fades)}`).toEqual(blocks.map(()=>1));
  expect(blocks.map(block=>watched.lowest[block]??null),`the lowest opacity each block showed once it was at full opacity: ${JSON.stringify(watched.lowest)}`).toEqual(blocks.map(()=>1));
  expect(watched.added,"the md.block elements added as the reply streamed: one for each it ends with, none drawn anew").toBe(ended.length);
  expect(withoutStates(await text(page).innerHTML())).toBe(withoutStates(lastHtml));
});

test("CONV-STREAM-01 c (the gallery's part: the thread opened again as after a reload, the gallery having one thread): a finished reply drawn again runs no animation on its blocks",async({page})=>{
  await open(page);
  await load(page,"markdownReply");
  await playTo(page);
  await expect(item(page,REPLY)).toHaveAttribute("data-tb-phase","final");
  // The same thread opened again as after a reload: its finished reply is drawn anew, as it stands.
  await page.evaluate(()=>window.__tbConversation.reload());
  await expect.poll(()=>page.evaluate(()=>`${window.__tbConversation.sequence()} ${window.__tbConversation.reopened()}`)).toBe("markdownReply true");
  await playTo(page);
  await expect(text(page).locator("p").first()).toHaveText("The offsets were counted from the start of the file, so every error pointed at the wrong column.");
  await expect(text(page).locator('[data-tb="md.block"]').first()).toBeVisible();
  // The fades run on each md.block element and on every element inside it.
  const fades=await text(page).evaluate(element=>[...element.querySelectorAll('[data-tb="md.block"]')].map(block=>[block,...block.querySelectorAll("*")].reduce((sum,node)=>sum+(node.__tbFades??0),0)));
  expect(fades.length).toBeGreaterThan(0);
  expect(fades).toEqual(fades.map(()=>0));
  expect(await page.evaluate(()=>document.getAnimations().length)).toBe(0);
});

test("CONV-TEXT-01 a (on drawn rows): a reply holding a heading, bold text, a list, a table, a link to https://example.com, a link to src/parser.mjs and a code block shows each as such, the web link opening in a new tab with no opener and the path as text with its target in the tooltip",async({page})=>{
  await open(page);
  await load(page,"markdownKinds");
  await playTo(page);
  await expect(item(page,REPLY)).toHaveAttribute("data-tb-phase","final");
  const reply=text(page);
  await expect(reply.locator("h2")).toHaveText("Where the offsets come from");
  await expect(reply.locator("p strong")).toHaveText("each column");
  await expect(reply.locator("ul > li")).toHaveText(["It finds the line.","It counts the column."]);
  await expect(reply.locator("table thead th")).toHaveText(["Field","Counted from"]);
  await expect(reply.locator("table tbody tr")).toHaveCount(2);
  await expect(reply.locator("table tbody td")).toHaveText(["line","1","column","1"]);
  const link=reply.locator('[data-tb="md.link"]');
  await expect(link).toHaveCount(1);
  await expect(link).toHaveText("the guide");
  expect(await link.evaluate(element=>element.tagName)).toBe("A");
  await expect(link).toHaveAttribute("href","https://example.com/");
  await expect(link).toHaveAttribute("target","_blank");
  await expect(link).toHaveAttribute("rel","noopener noreferrer");
  const path=reply.locator('[data-tb="md.linkText"]');
  await expect(path).toHaveCount(1);
  await expect(path).toHaveText("the parser");
  await expect(path).toHaveAttribute("title","src/parser.mjs");
  expect(await path.evaluate(element=>({tag:element.tagName,href:element.getAttribute("href"),inLink:element.closest("a")!==null}))).toEqual({tag:"SPAN",href:null,inLink:false});
  await expect(reply.locator("a"),"the web link is the reply's one link").toHaveCount(1);
  const code=reply.locator('[data-tb="code.block"]');
  await expect(code).toHaveAttribute("data-tb-state","closed");
  expect(await code.locator("pre").evaluate(pre=>pre.textContent)).toBe("const column = offset + 1;\n");
  expect(await reply.evaluate(element=>element.textContent),"no Markdown source shows").not.toMatch(/##|\*\*|\||```|\]\(/);
});

test("CONV-TEXT-02 d: a code line wider than the lane scrolls sideways inside its block, and neither the lane nor the conversation does",async({page})=>{
  await open(page);
  await load(page,"longReplies");
  await playTo(page);
  // The sixth reply holds ten code lines of more than 200 characters.
  const key=JSON.stringify(["item","th-41","tu-6","segment-tu-6-1"]);
  const index=await page.evaluate(key=>window.__tbConversation.rows().findIndex(row=>row.key===key),key);
  expect(index,"the conversation has the reply with the long lines").toBeGreaterThanOrEqual(0);
  await page.evaluate(index=>window.__tbConversation.scrollToIndex(index),index);
  await settle(page);
  const reply=item(page,"segment-tu-6-1");
  const pre=reply.locator('[data-tb="code.block"] pre');
  await expect(pre).toHaveCount(1);
  const sizes=await reply.evaluate(element=>{
    const code=element.querySelector('[data-tb="code.block"] pre'),block=code.closest('[data-tb="code.block"]').getBoundingClientRect(),lane=element.querySelector("[data-tb-data]");
    const scroller=document.querySelector('[data-tb="conv.scroller"]');
    return {
      longest:Math.max(...code.textContent.split("\n").map(line=>line.length)),
      codeScroll:code.scrollWidth,codeClient:code.clientWidth,overflowX:getComputedStyle(code).overflowX,
      blockLeft:block.left,blockRight:block.right,laneLeft:lane.getBoundingClientRect().left,laneRight:lane.getBoundingClientRect().right,
      laneScroll:lane.scrollWidth,laneClient:lane.clientWidth,scrollerScroll:scroller.scrollWidth,scrollerClient:scroller.clientWidth,
    };
  });
  expect(sizes.longest).toBeGreaterThan(200);
  expect(sizes.codeScroll,`the code is wider than its block: ${JSON.stringify(sizes)}`).toBeGreaterThan(sizes.codeClient);
  expect(sizes.overflowX).toBe("auto");
  expect(sizes.blockLeft,"the block stands inside the lane").toBeGreaterThanOrEqual(sizes.laneLeft-0.5);
  expect(sizes.blockRight,"the block stands inside the lane").toBeLessThanOrEqual(sizes.laneRight+0.5);
  expect(sizes.laneScroll,"the lane does not scroll sideways").toBeLessThanOrEqual(sizes.laneClient);
  expect(sizes.scrollerScroll,"the conversation does not scroll sideways").toBeLessThanOrEqual(sizes.scrollerClient);
  // The block's code scrolls sideways inside it.
  await pre.evaluate(element=>{element.scrollLeft=200});
  expect(await pre.evaluate(element=>element.scrollLeft)).toBeGreaterThan(0);
});

// The list's drawn rows in index order: each row's box and its place as written in its style.
const drawnRows=page=>page.evaluate(()=>{
  const holder=document.querySelector('[data-tb="conv.scroller"] > div');
  const rows=[...holder.children].filter(element=>element.dataset.index!==undefined).map(element=>{const box=element.getBoundingClientRect();return {index:Number(element.dataset.index),top:box.top,bottom:box.bottom,transform:element.style.transform}}).sort((a,b)=>a.index-b.index);
  return {rows,holderBottom:holder.getBoundingClientRect().bottom,holderHeight:holder.style.height};
});

test("U1-8 the list places each drawn row itself, in one form (translateY), with no gap or overlap between rows and its height ending at its last row: at the end, after jumps to rows far away, at a narrower window and back",async({page})=>{
  await open(page);
  await page.evaluate(()=>document.fonts.ready);
  await load(page,"longReplies");
  await playTo(page);
  const count=await page.evaluate(()=>window.__tbConversation.rows().length);
  const look=async label=>{
    const {rows,holderBottom,holderHeight}=await drawnRows(page);
    expect(rows.length,`${label}: rows are drawn`).toBeGreaterThan(0);
    expect(rows.filter(row=>!/^translateY\(-?\d+(\.\d+)?px\)$/.test(row.transform)).map(row=>`row ${row.index}: ${row.transform}`),`${label}: every row is placed by translateY`).toEqual([]);
    const gaps=[];
    for(let at=1;at<rows.length;at+=1)if(rows[at].index===rows[at-1].index+1&&Math.abs(rows[at].top-rows[at-1].bottom)>1)gaps.push({from:rows[at-1].index,to:rows[at].index,gap:rows[at].top-rows[at-1].bottom});
    expect(gaps,`${label}: no gap or overlap between rows`).toEqual([]);
    expect(holderHeight,`${label}: the list writes its height`).toMatch(/^\d+(\.\d+)?px$/);
    const last=rows.find(row=>row.index===count-1);
    if(last)expect(Math.abs(holderBottom-last.bottom),`${label}: the list ends at its last row`).toBeLessThanOrEqual(1);
  };
  await look("at the end");
  for(const index of [0,Math.floor(count/3),Math.floor(count/2),count-3]){
    await page.evaluate(index=>window.__tbConversation.scrollToIndex(index),index);
    await settle(page);
    await look(`at row ${index}`);
  }
  await page.setViewportSize({width:560,height:980});
  await settle(page);
  await look("at a 560 px window");
  await page.evaluate(()=>window.__tbConversation.scrollToIndex(0));
  await settle(page);
  await look("at a 560 px window, at row 0");
  await page.setViewportSize({width:1600,height:980});
  await settle(page);
  await look("back at 1600 px");
});
