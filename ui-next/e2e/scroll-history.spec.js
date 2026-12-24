import { test, expect } from "@playwright/test";
import { hook } from "./helpers.js";

// The conversation's scrolling and history (U1-9, docs/ui-spec/03-conversation.md: CONV-SCROLL-01 to CONV-SCROLL-04, CONV-HISTORY-01 and
// CONV-HISTORY-02) on the gallery's threads page (ui-next/src/gallery/threads/ThreadsPage.tsx): many Trebell Native threads in one store,
// read through the timeline adapter from a stand-in for the server in the page (threads-server.ts) and opened in turn from a stand-in for
// the sidebar, each drawn by the conversation with its own view, between a stand-in notices lane and a stand-in draft. th-long holds 45
// turns, th-forty 40 (its newest page tu-21 to tu-40), th-twenty 20, and th-001 to th-110 three each; each stored turn is a message,
// commentary, a read and a reply, folded under its line. Each test is named by the spec item and the check it holds. The page's controls are window.__tbThreads.

const PAGE="/next/gallery/threads";
const SETTLE_MS=8_000;

// Runs in the page: the waits and readings the checks use.
function installReader(settleMs){
  const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve()));
  const scroller=()=>document.querySelector('[data-tb="conv.scroller"]');
  const rowOf=key=>[...document.querySelectorAll('[data-tb="conv.scroller"] [data-tb-row-id]')].find(row=>row.dataset.tbRowId===key)??null;
  // What the conversation shows now: its thread, how many rows it draws, where a row is from the view's top, and the view's follow mark.
  const reading=key=>{
    const el=scroller();
    const conv=document.querySelector('[data-tb="conv"]');
    const row=key?rowOf(key):null;
    const line=key?document.querySelector(`[data-tb="turn.working"][data-tb-key="${CSS.escape(key)}"]`):null;
    return {
      thread:conv?.dataset.tbThreadId??null,
      rows:el?el.querySelectorAll("[data-tb-row-id]").length:0,
      top:row&&el?row.getBoundingClientRect().top-el.getBoundingClientRect().top:null,
      screenTop:row?row.getBoundingClientRect().top:null,
      expanded:line?line.getAttribute("aria-expanded"):null,
      opening:document.querySelector('[data-tb="lane.opening"]')!==null,
      follow:el?.dataset.tbFollow??null,
      fromEnd:el?el.scrollHeight-el.clientHeight-el.scrollTop:null,
    };
  };
  window.__tbReader={
    frame,
    reading,
    // Waits until the conversation's scroll position, its scroll height and the rows it draws have not changed for 10 frames, for at
    // most settleMs. Returns null once settled, or else what kept changing.
    async settle(){
      const started=performance.now();
      let last=null,quiet=0;
      while(quiet<10){
        if(performance.now()-started>settleMs)return `the conversation did not settle in ${settleMs} ms: ${JSON.stringify(last)}`;
        await frame();
        const el=scroller();
        const state=el?[Math.round(el.scrollTop),el.scrollHeight,el.querySelectorAll("[data-tb-row-id]").length].join(" "):"none";
        if(state===last&&el)quiet+=1;else quiet=0;
        last=state;
      }
      return null;
    },
    // In the first animation frame after the next click, what the conversation shows of a row: the click's own frame, as it is painted.
    armFirstFrame(key){
      window.__tbFirstFrame=null;
      document.addEventListener("click",()=>requestAnimationFrame(()=>{window.__tbFirstFrame=reading(key)}),{capture:true,once:true});
    },
    // What the conversation shows of a row at each of these ms after the next click.
    armTimes(key,times){
      window.__tbTimes=[];
      document.addEventListener("click",()=>{for(const ms of times)setTimeout(()=>window.__tbTimes.push({ms,...reading(key)}),ms)},{capture:true,once:true});
    },
    // The line height of the model's text, which a check counts lines of the view in.
    textLine(){
      const text=document.querySelector('[data-tb="turn.item"][data-tb-kind="textSegment"] [data-tb-data]');
      const height=text?parseFloat(getComputedStyle(text).lineHeight):NaN;
      return Number.isFinite(height)?height:24;
    },
    // Opens each thread in turn, as presses on their rows do, waiting for each to draw its rows.
    async openEach(ids){
      for(const id of ids){
        window.__tbThreads.open(id);
        while(document.querySelector('[data-tb="conv"]')?.dataset.tbThreadId!==id||!document.querySelector('[data-tb="conv.scroller"] [data-tb-row-id]'))await frame();
        await frame();
      }
    },
    // Each frame for ms: where a row's top is from the view's top (key), or how far the conversation's last drawn row ends below the
    // view's bottom (no key), with the view's follow mark.
    async sample(ms,key=null){
      const frames=[];
      const started=performance.now();
      while(performance.now()-started<ms){
        await frame();
        const el=scroller();
        if(!el){frames.push(null);continue}
        if(key){frames.push({top:reading(key).top});continue}
        const bottoms=[...el.querySelectorAll("[data-tb-row-id]")].map(row=>row.getBoundingClientRect().bottom);
        frames.push({off:bottoms.length?Math.max(...bottoms)-el.getBoundingClientRect().bottom:null,follow:el.dataset.tbFollow});
      }
      return frames;
    },
    // The drawn rows' keys, top to bottom.
    keys(){
      const rows=[...document.querySelectorAll('[data-tb="conv.scroller"] [data-tb-row-id]')];
      return rows.map(row=>({key:row.dataset.tbRowId,top:row.getBoundingClientRect().top})).sort((a,b)=>a.top-b.top).map(row=>row.key);
    },
  };
}

const settle=async page=>expect(await page.evaluate(()=>window.__tbReader.settle())).toBeNull();
const reading=(page,key=null)=>page.evaluate(key=>window.__tbReader.reading(key),key);
const rowKey=(...parts)=>JSON.stringify(parts);
const threadRow=(page,threadId)=>page.locator(`[data-tb="gallery.threads.row"][data-tb-thread-id="${threadId}"]`);
const scrollerOf=page=>hook(page,"conv.scroller");
const sent=page=>page.evaluate(()=>window.__tbThreads.sent());
/** The key of a stored turn's line (its message has no client id, so the line takes the turn's id, CONV-ROWS-01). */
const lineKey=(threadId,turnId)=>rowKey("turn",threadId,"turn",turnId);
/** The turns of the shown thread, by their lines, oldest first. */
const turnLines=async page=>(await page.evaluate(()=>window.__tbThreads.rows())).filter(row=>row.kind==="turnLine").map(row=>row.turnId);

async function openPage(page){
  await page.addInitScript(installReader,SETTLE_MS);
  await page.goto(PAGE);
  await expect(hook(page,"gallery.threads")).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>window.__tbThreads?.shown()===null)).toBe(true);
}

/** Opens a thread by a press on its row in the stand-in sidebar, and waits for its conversation to draw and settle. */
async function openThread(page,threadId){
  await threadRow(page,threadId).click();
  await expect(hook(page,"conv")).toHaveAttribute("data-tb-thread-id",threadId);
  await expect.poll(async()=>(await reading(page)).rows,{message:`${threadId} draws its rows`}).toBeGreaterThan(0);
  await settle(page);
}

/** Shows the row with this key at the top of the view, which stops following the end. */
async function show(page,key){
  const index=await page.evaluate(key=>window.__tbThreads.rows().findIndex(row=>row.key===key),key);
  expect(index,`the conversation has the row ${key}`).toBeGreaterThanOrEqual(0);
  await page.evaluate(index=>window.__tbThreads.scrollToIndex(index),index);
  await settle(page);
}

/** The pointer over the conversation's view, for the wheel. */
async function pointAtConversation(page){
  const box=await scrollerOf(page).boundingBox();
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
}

test("CONV-HISTORY-02 a: a thread opened before and kept in the cache shows its rows in the first frame after the click",async({page})=>{
  await openPage(page);
  await openThread(page,"th-001");
  await openThread(page,"th-002");
  await page.evaluate(key=>window.__tbReader.armFirstFrame(key),lineKey("th-001","tu-1"));
  await threadRow(page,"th-001").click();
  await expect.poll(()=>page.evaluate(()=>window.__tbFirstFrame)).not.toBeNull();
  const first=await page.evaluate(()=>window.__tbFirstFrame);
  expect(first.thread).toBe("th-001");
  expect(first.rows,"its rows in the first frame").toBeGreaterThan(0);
  expect(first.top,"its first turn's line is drawn").not.toBeNull();
  expect(first.opening).toBe(false);
});

test("CONV-SCROLL-01 b and c: a wheel turned up 200 px stops following, and the view stays where the person left it as the reply grows; scrolled back to the end, it follows again",async({page})=>{
  await openPage(page);
  await openThread(page,"th-forty");
  await expect(scrollerOf(page)).toHaveAttribute("data-tb-follow","true");
  await page.evaluate(()=>window.__tbThreads.stream("th-forty",12));
  await page.waitForTimeout(1500);
  await pointAtConversation(page);
  await page.mouse.wheel(0,-200);
  await expect(scrollerOf(page)).toHaveAttribute("data-tb-follow","false");
  await page.waitForTimeout(400);
  const read=await page.evaluate(()=>window.__tbReader.keys()[1]);
  const frames=await page.evaluate(key=>window.__tbReader.sample(2000,key),read);
  const tops=frames.map(frame=>frame?.top).filter(top=>top!==null&&top!==undefined);
  expect(tops.length).toBeGreaterThan(30);
  expect(Math.max(...tops)-Math.min(...tops),"the row being read stays where it was as the reply grows").toBeLessThanOrEqual(1);
  expect((await reading(page)).fromEnd,"the reply grew below the view").toBeGreaterThan(200);
  // Back to the end by the wheel, which starts following again: the reply grows at the end and the view stays there.
  await page.mouse.wheel(0,100_000);
  await expect(scrollerOf(page)).toHaveAttribute("data-tb-follow","true");
  const after=await page.evaluate(()=>window.__tbReader.sample(1500));
  const ends=after.filter(frame=>frame&&frame.off!==null).map(frame=>frame.off);
  expect(ends.filter(off=>off>1).length,"the last row stays in view as the reply grows").toBeLessThanOrEqual(3);
});

test("CONV-HISTORY-01 a: a thread of 45 turns opens on its newest 20, and scrolled to its start loads three pages in all, each turn once and in order, and the line goes",async({page})=>{
  await openPage(page);
  await openThread(page,"th-long");
  await expect(hook(page,"history.more")).toHaveAttribute("data-tb-state","idle");
  await expect(hook(page,"history.loadEarlier")).toHaveText("Load earlier messages");
  await pointAtConversation(page);
  for(let turn=0;turn<30&&(await hook(page,"history.more").count())>0;turn+=1){
    await page.mouse.wheel(0,-4000);
    await settle(page);
  }
  await expect(hook(page,"history.more")).toHaveCount(0);
  const pages=(await sent(page)).filter(request=>request.method==="thread/turns/list"&&request.params.threadId==="th-long");
  expect(pages.length,"three pages: the newest on open, then two earlier ones").toBe(3);
  expect(pages.map(request=>request.params.cursor??null)).toEqual([null,"turn:tu-25","turn:tu-5"]);
  const lines=(await page.evaluate(()=>window.__tbThreads.rows())).filter(row=>row.kind==="turnLine").map(row=>row.turnId);
  expect(lines).toEqual(Array.from({length:45},(_,index)=>`tu-${index+1}`));
});

test("CONV-SCROLL-03 a and b: a send while the view follows the end puts the message 16 px below the lane's top within a frame, with its working line under it, and the view follows the end once the turn's rows pass the view's bottom",async({page})=>{
  await openPage(page);
  await openThread(page,"th-forty");
  const key=rowKey("message","th-forty","c-page-1");
  await page.evaluate(()=>window.__tbThreads.send("th-forty","Explain the columns"));
  const first=await page.evaluate(async key=>{await window.__tbReader.frame();return window.__tbReader.reading(key)},key);
  expect(first.top,"the message's top sits 16 px below the lane's top").toBeCloseTo(16,0);
  expect(first.follow).toBe("anchored");
  const line=await page.locator(`[data-tb="turn.working"][data-tb-key="${rowKey("turn","th-forty","message","c-page-1").replace(/"/g,'\\"')}"]`).boundingBox();
  const message=await page.locator(`[data-tb="conv.scroller"] [data-tb-row-id="${key.replace(/"/g,'\\"')}"]`).boundingBox();
  expect(Math.abs(line.y-(message.y+message.height)),"the working line under the message").toBeLessThanOrEqual(1);
  await expect(scrollerOf(page)).toHaveAttribute("data-tb-follow","true",{timeout:10_000});
  await settle(page);
  expect((await reading(page)).fromEnd).toBeLessThanOrEqual(1);
});

const short=index=>`th-${String(index).padStart(3,"0")}`;
const range=(from,to)=>Array.from({length:to-from+1},(_,index)=>short(from+index));

test("CONV-SCROLL-01 a: at the end, a reply streaming for 30 s keeps the last row in view above the draft in every frame but at most 30 single frames, each off by at most 3 lines, and at the end once the stream stops",async({page})=>{
  await openPage(page);
  await openThread(page,"th-forty");
  await expect(scrollerOf(page)).toHaveAttribute("data-tb-follow","true");
  await page.evaluate(()=>window.__tbThreads.stream("th-forty",30));
  const frames=await page.evaluate(()=>window.__tbReader.sample(30_500));
  const line=await page.evaluate(()=>window.__tbReader.textLine());
  const drawn=frames.filter(frame=>frame&&frame.off!==null);
  expect(drawn.length,"about 30 s of frames").toBeGreaterThan(600);
  const off=drawn.map((frame,index)=>({index,off:frame.off})).filter(frame=>frame.off>1);
  expect(off.length,`frames with the last row below the view: ${JSON.stringify(off.slice(0,10))}`).toBeLessThanOrEqual(30);
  for(const [at,frame] of off.entries())expect(off[at+1]?.index,"each a single frame").not.toBe(frame.index+1);
  for(const frame of off)expect(frame.off,"each off by at most 3 lines").toBeLessThanOrEqual(3*line);
  expect(drawn.every(frame=>frame.follow==="true"),"the view follows the end throughout").toBe(true);
  // The stream's own clock runs a little late under load: the check waits for its last piece.
  await expect.poll(()=>page.evaluate(()=>window.__tbThreads.streaming("th-forty")),{timeout:20_000}).toBe(false);
  await settle(page);
  expect((await reading(page)).fromEnd,"at the end once the stream stops").toBeLessThanOrEqual(1);
});

test("CONV-SCROLL-01 d: a view following the end keeps the last row wholly in view as the draft grows from 1 line to 6",async({page})=>{
  await openPage(page);
  await openThread(page,"th-forty");
  const draft=hook(page,"gallery.threads.draft");
  const before=await draft.boundingBox();
  await draft.click();
  await page.keyboard.type("Fix the columns");
  for(let line=2;line<=6;line+=1){await page.keyboard.press("Shift+Enter");await page.keyboard.type(`line ${line}`)}
  await settle(page);
  const after=await draft.boundingBox();
  expect(after.height-before.height,"the draft grew by five lines").toBeGreaterThan(60);
  const last=await page.evaluate(()=>{
    const el=document.querySelector('[data-tb="conv.scroller"]');
    const rows=[...el.querySelectorAll("[data-tb-row-id]")].map(row=>row.getBoundingClientRect());
    const lastRow=rows.reduce((best,row)=>(row.bottom>best.bottom?row:best));
    const view=el.getBoundingClientRect();
    return {top:lastRow.top-view.top,bottom:lastRow.bottom-view.bottom};
  });
  expect(last.bottom,"the last row ends above the view's bottom").toBeLessThanOrEqual(1);
  expect(last.top,"and starts inside the view").toBeGreaterThanOrEqual(0);
  await expect(scrollerOf(page)).toHaveAttribute("data-tb-follow","true");
});

test("CONV-SCROLL-01 e: a view reading mid-thread keeps the row being read where it was on screen when a notice arrives above it",async({page})=>{
  await openPage(page);
  await openThread(page,"th-forty");
  const key=lineKey("th-forty","tu-30");
  await show(page,key);
  const before=await reading(page,key);
  const viewBefore=await scrollerOf(page).boundingBox();
  await page.evaluate(()=>window.__tbThreads.notice(true));
  await expect(hook(page,"gallery.threads.notice")).toBeVisible();
  await settle(page);
  const viewAfter=await scrollerOf(page).boundingBox();
  expect(viewAfter.y-viewBefore.y,"the notice pushed the view's top down").toBeGreaterThan(10);
  const after=await reading(page,key);
  expect(Math.abs(after.screenTop-before.screenTop),"the row being read stays where it was on screen").toBeLessThanOrEqual(1);
  await expect(scrollerOf(page)).toHaveAttribute("data-tb-follow","false");
});

test("CONV-SCROLL-01 f: a turn's line pressed while the person reads earlier rows stays where it was on screen as its work opens and folds; pressed at the thread's end, the view goes on following the end",async({page})=>{
  await openPage(page);
  await openThread(page,"th-forty");
  const lineOf=key=>page.locator(`[data-tb="turn.working"][data-tb-key="${key.replace(/"/g,'\\"')}"]`);
  const earlier=lineKey("th-forty","tu-30");
  await show(page,earlier);
  await pointAtConversation(page);
  await page.mouse.wheel(0,-200);
  await settle(page);
  const before=await reading(page,earlier);
  expect(before.top,"the line is in mid view").toBeGreaterThan(100);
  for(const open of ["true","false"]){
    await lineOf(earlier).click();
    const frames=await page.evaluate(key=>window.__tbReader.sample(500,key),earlier);
    for(const frame of frames)expect(Math.abs(frame.top-before.top),`the line's place as its work ${open==="true"?"opens":"folds"}`).toBeLessThanOrEqual(1);
    const after=await reading(page,earlier);
    expect(after.expanded).toBe(open);
    expect(after.follow).toBe("false");
  }
  // At the end: the newest turn's work opens and folds with the end in view.
  await page.evaluate(()=>window.__tbThreads.scrollToEnd());
  await settle(page);
  const newest=lineKey("th-forty","tu-40");
  for(const open of ["true","false"]){
    await lineOf(newest).click();
    await settle(page);
    const after=await reading(page,newest);
    expect(after.expanded).toBe(open);
    expect(after.follow,"the view still follows").toBe("true");
    expect(after.fromEnd,"with the end in view").toBeLessThanOrEqual(1);
  }
});

test("CONV-SCROLL-01 g: while the view follows the end, a step that starts in the running turn leaves the live tool line in view in the same frame",async({page})=>{
  await openPage(page);
  await openThread(page,"th-forty");
  await page.evaluate(()=>window.__tbThreads.turn("th-forty"));
  await settle(page);
  const live=hook(page,"turn.live");
  await expect(live).toBeInViewport({ratio:1});
  const steps=page.locator('[data-tb="conv.scroller"] [data-tb="step.toggle"]'),before=await steps.count();
  const frames=await page.evaluate(async()=>{
    window.__tbThreads.steps("th-forty",1);
    return window.__tbReader.sample(400);
  });
  await expect(steps,"the step has its row").toHaveCount(before+1);
  for(const frame of frames)expect(frame.off,"the last row ends in the view").toBeLessThanOrEqual(1);
  await expect(live).toBeInViewport({ratio:1});
  await expect(scrollerOf(page)).toHaveAttribute("data-tb-follow","true");
});

test("CONV-SCROLL-02 a: with following stopped, three steps that start below the view make the button read 3 new; pressed with Enter it shows the end, following starts again and the button goes",async({page})=>{
  await openPage(page);
  await openThread(page,"th-forty");
  await page.evaluate(()=>window.__tbThreads.turn("th-forty"));
  await settle(page);
  await pointAtConversation(page);
  await page.mouse.wheel(0,-600);
  await expect(scrollerOf(page)).toHaveAttribute("data-tb-follow","false");
  const button=hook(page,"conv.toEnd");
  await expect(button).toHaveAttribute("data-tb-count","0");
  await page.evaluate(()=>window.__tbThreads.steps("th-forty",3));
  await expect(button).toHaveAttribute("data-tb-count","3");
  await expect(button).toHaveText("3 new");
  await expect(button).toHaveAttribute("aria-label","Go to the end of the thread, 3 new");
  const view=await scrollerOf(page).boundingBox();
  const corner=await button.boundingBox();
  expect(corner.y+corner.height,"over the lane's bottom, above the draft").toBeLessThanOrEqual(view.y+view.height);
  expect(corner.x+corner.width,"at its right").toBeGreaterThan(view.x+view.width/2);
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(scrollerOf(page)).toHaveAttribute("data-tb-follow","true");
  await expect(button).toHaveCount(0);
  await settle(page);
  expect((await reading(page)).fromEnd).toBeLessThanOrEqual(1);
});

test("CONV-SCROLL-02 b: a finished thread scrolled up shows the button with no count",async({page})=>{
  await openPage(page);
  await openThread(page,"th-forty");
  await expect(hook(page,"conv.toEnd")).toHaveCount(0);
  await pointAtConversation(page);
  await page.mouse.wheel(0,-600);
  const button=hook(page,"conv.toEnd");
  await expect(button).toBeVisible();
  await expect(button).toHaveAttribute("data-tb-count","0");
  await expect(button).toHaveText("");
  await expect(button).toHaveAttribute("aria-label","Go to the end of the thread");
});

test("CONV-SCROLL-03 c: a send while the person reads earlier rows does not move the view, and the new-content button counts 1 new",async({page})=>{
  await openPage(page);
  await openThread(page,"th-forty");
  const key=lineKey("th-forty","tu-30");
  await show(page,key);
  const before=await reading(page,key);
  await page.evaluate(()=>window.__tbThreads.send("th-forty","Explain the columns"));
  await expect(hook(page,"conv.toEnd")).toHaveAttribute("data-tb-count","1");
  const after=await reading(page,key);
  expect(after.screenTop).toBeCloseTo(before.screenTop,0);
  expect(after.follow).toBe("false");
});

test("CONV-SCROLL-03 d: in a thread shorter than the view, a sent message goes to the top, and the wheel or Page Up brings the earlier messages back and leaves them in view as the answer comes",async({page})=>{
  await openPage(page);
  for(const [threadId,up] of [["th-001",async()=>{await pointAtConversation(page);await page.mouse.wheel(0,-2000)}],["th-002",async()=>{await scrollerOf(page).focus();await page.keyboard.press("PageUp")}]]){
    await openThread(page,threadId);
    const first=page.locator('[data-tb="conv.scroller"] [data-tb-row-id]').first(),earliest=await first.getAttribute("data-tb-row-id");
    await page.evaluate(id=>window.__tbThreads.send(id,"Explain the columns"),threadId);await settle(page);
    expect((await reading(page)).follow).toBe("anchored");
    const top=()=>page.locator(`[data-tb="conv.scroller"] [data-tb-row-id="${earliest.replace(/"/g,'\\"')}"]`);
    await expect(top()).not.toBeInViewport({ratio:1});
    await up();await expect(top()).toBeInViewport({ratio:1});
    // The answer goes on below: the row the person came for stays.
    await page.waitForTimeout(600);await expect(top()).toBeInViewport({ratio:1});await settle(page);await expect(top()).toBeInViewport({ratio:1});
  }
});

test("CONV-SCROLL-03: a message held near the top whose send the server refuses, or whose submission fails before its turn, leaves the rows, and the view follows the end again with no room below them",async({page})=>{
  await openPage(page);
  await openThread(page,"th-forty");
  // Where the conversation's last drawn row ends against the view's bottom (blank: the room below it), and how far the view is from the end.
  const view=()=>page.evaluate(()=>{
    const el=document.querySelector('[data-tb="conv.scroller"]');
    const bottoms=[...el.querySelectorAll("[data-tb-row-id]")].map(row=>row.getBoundingClientRect().bottom);
    return {follow:el.dataset.tbFollow,blank:el.getBoundingClientRect().bottom-Math.max(...bottoms),fromEnd:el.scrollHeight-el.clientHeight-el.scrollTop};
  });
  // A send's message whose turn has not started has no turn of its own.
  const waiting=async()=>(await page.evaluate(()=>window.__tbThreads.rows())).filter(row=>row.kind==="message"&&row.turnId===null).length;
  for(const way of ["refuseNextSend","failNextSend"]){
    await page.evaluate(way=>window.__tbThreads[way]("th-forty","The model is not offered.",1000),way);
    const held=await page.evaluate(async()=>{
      window.__tbThreads.send("th-forty","Explain the columns");
      await window.__tbReader.frame();
      return window.__tbReader.reading(null).follow;
    });
    expect(held,`${way}: the message is held near the top`).toBe("anchored");
    await expect.poll(waiting,{message:`${way}: the send's rows go`}).toBe(0);
    await settle(page);
    const after=await view();
    expect(after.follow,`${way}: the view follows the end again`).toBe("true");
    expect(after.blank,`${way}: with no room below the rows`).toBeLessThanOrEqual(1);
    expect(after.fromEnd,`${way}: at the end`).toBeLessThanOrEqual(1);
  }
  // A reply another window's turn streams after that is followed to its end.
  await page.evaluate(()=>window.__tbThreads.stream("th-forty",2));
  await expect.poll(()=>page.evaluate(()=>window.__tbThreads.streaming("th-forty")),{timeout:20_000}).toBe(false);
  await settle(page);
  const streamed=await view();
  expect(streamed.follow).toBe("true");
  expect(streamed.blank,"the reply's end is in view").toBeLessThanOrEqual(1);
  expect(streamed.fromEnd).toBeLessThanOrEqual(1);
});

test("CONV-SCROLL-04 a: a thread read at its tenth turn with that turn's fold opened shows its tenth turn at the same place, the fold open, in its first frame when it opens again after another thread",async({page})=>{
  await openPage(page);
  await openThread(page,"th-twenty");
  const key=lineKey("th-twenty","tu-10");
  await show(page,key);
  await page.locator(`[data-tb="turn.working"][data-tb-key="${key.replace(/"/g,'\\"')}"]`).click();
  await settle(page);
  const before=await reading(page,key);
  expect(before.expanded).toBe("true");
  await openThread(page,"th-001");
  await page.evaluate(key=>window.__tbReader.armFirstFrame(key),key);
  await threadRow(page,"th-twenty").click();
  await expect.poll(()=>page.evaluate(()=>window.__tbFirstFrame)).not.toBeNull();
  const first=await page.evaluate(()=>window.__tbFirstFrame);
  expect(first.thread).toBe("th-twenty");
  expect(first.top,"the tenth turn at the same place in the first frame").toBeCloseTo(before.top,0);
  expect(first.expanded,"with its fold open").toBe("true");
});

test("CONV-SCROLL-04 b: a thread left at its end, whose turn ended while another thread showed, opens at its new end",async({page})=>{
  await openPage(page);
  await openThread(page,"th-forty");
  await openThread(page,"th-001");
  await page.evaluate(()=>window.__tbThreads.shortTurn("th-forty"));
  await openThread(page,"th-forty");
  const line=lineKey("th-forty","tu-101");
  const shown=await reading(page,line);
  expect(shown.top,"the new turn is drawn").not.toBeNull();
  expect(shown.fromEnd,"at the new end").toBeLessThanOrEqual(1);
  expect(shown.follow).toBe("true");
});

test("CONV-SCROLL-04 c: a thread read mid-thread opens there while it is among the 100 threads read last, and at its end once 101 have been read",async({page})=>{
  await openPage(page);
  await openThread(page,"th-forty");
  const key=lineKey("th-forty","tu-30");
  await show(page,key);
  const place=await reading(page,key);
  // 100 threads read: th-forty and 99 others; it comes back at its place.
  await page.evaluate(ids=>window.__tbReader.openEach(ids),range(1,99));
  await openThread(page,"th-forty");
  const back=await reading(page,key);
  expect(back.top,"among the 100 read last, it opens where it was").toBeCloseTo(place.top,0);
  expect(back.follow).toBe("false");
  // 101 threads read: th-forty and 100 others; it opens at its end.
  await page.evaluate(ids=>window.__tbReader.openEach(ids),range(1,100));
  await openThread(page,"th-forty");
  const reopened=await reading(page);
  expect(reopened.fromEnd,"read longest ago of 101, it opens at its end").toBeLessThanOrEqual(1);
  expect(reopened.follow).toBe("true");
});

test("CONV-SCROLL-04: a thread read at a turn of an earlier page, then dropped from the cache by ten other opens, opens again at the row being read, its earlier pages read until that turn is in",async({page})=>{
  await openPage(page);
  await openThread(page,"th-long");
  await hook(page,"history.loadEarlier").click();
  await expect.poll(async()=>(await turnLines(page))[0]).toBe("tu-6");
  await settle(page);
  const key=lineKey("th-long","tu-15");
  await show(page,key);
  const before=await reading(page,key);
  await page.evaluate(ids=>window.__tbReader.openEach(ids),range(1,10));
  expect((await page.evaluate(()=>window.__tbThreads.cache())).opened,"th-long left the cache").not.toContain("th-long");
  await page.evaluate(()=>window.__tbThreads.clearSent());
  await openThread(page,"th-long");
  await expect.poll(async()=>(await reading(page,key)).top,{message:"the row being read is drawn"}).not.toBeNull();
  await settle(page);
  const after=await reading(page,key);
  expect(after.top,"at the same place").toBeCloseTo(before.top,0);
  expect(after.follow).toBe("false");
  const pages=(await sent(page)).filter(request=>request.method==="thread/turns/list").map(request=>request.params.cursor??null);
  expect(pages,"its newest page, then the earlier page that holds the turn, and no more").toEqual([null,"turn:tu-25"]);
});

test("CONV-SCROLL-04: a thread read at a step of its running turn, whose turn ends and folds that step away while another thread shows, opens again with that turn's line at the view's top",async({page})=>{
  await openPage(page);
  await openThread(page,"th-forty");
  await page.evaluate(()=>window.__tbThreads.turn("th-forty"));
  // Enough steps that the third can sit at the view's top.
  await page.evaluate(()=>window.__tbThreads.steps("th-forty",40,20));
  await expect.poll(async()=>(await page.evaluate(()=>window.__tbThreads.rows())).filter(row=>row.kind==="step").length).toBe(40);
  await settle(page);
  const step=rowKey("item","th-forty","tu-101","call-tu-101-3");
  await show(page,step);
  expect((await reading(page,step)).follow).toBe("false");
  await openThread(page,"th-001");
  // While th-001 shows, th-forty's turn ends, which folds its steps away, and another turn's long reply comes after it, so the turn's
  // line can sit at the view's top.
  await page.evaluate(()=>window.__tbThreads.finishTurn("th-forty"));
  await page.evaluate(()=>window.__tbThreads.stream("th-forty",8));
  await expect.poll(()=>page.evaluate(()=>window.__tbThreads.streaming("th-forty")),{timeout:30_000}).toBe(false);
  await page.evaluate(()=>window.__tbThreads.finishTurn("th-forty"));
  await openThread(page,"th-forty");
  expect((await reading(page,step)).top,"the step is folded away").toBeNull();
  const line=await reading(page,lineKey("th-forty","tu-101"));
  expect(line.top,"the turn's line is drawn").not.toBeNull();
  expect(line.top,"the turn's line stands for the step, at the view's top").toBeCloseTo(0,0);
  expect(line.follow).toBe("false");
});

test("CONV-HISTORY-01 b: reading the top turn of the loaded turns, the turn stays at the same place on screen in every frame as the next page lands above it",async({page})=>{
  await openPage(page);
  await openThread(page,"th-long");
  await page.evaluate(()=>window.__tbThreads.delay("th-long",1500));
  const key=rowKey("item","th-long","tu-26","user-tu-26");
  await show(page,key);
  await expect(hook(page,"history.more")).toHaveAttribute("data-tb-state","loading");
  const frames=await page.evaluate(key=>window.__tbReader.sample(2500,key),key);
  const tops=frames.map(frame=>frame?.top);
  expect(tops.every(top=>top!==null&&top!==undefined),"the turn is drawn in every frame").toBe(true);
  expect(Math.max(...tops)-Math.min(...tops),"and stays in place").toBeLessThanOrEqual(1);
  const lines=(await page.evaluate(()=>window.__tbThreads.rows())).filter(row=>row.kind==="turnLine").map(row=>row.turnId);
  expect(lines[0],"the page landed during the frames").toBe("tu-6");
});

test("CONV-HISTORY-01 b (a turn running below): while a reply streams at the thread's end, the turn being read stays at the same place on screen in every frame as the next page lands above it",async({page})=>{
  await openPage(page);
  await openThread(page,"th-long");
  await page.evaluate(()=>window.__tbThreads.delay("th-long",2500));
  const key=rowKey("item","th-long","tu-26","user-tu-26");
  await show(page,key);
  await expect(hook(page,"history.more")).toHaveAttribute("data-tb-state","loading");
  await page.evaluate(()=>window.__tbThreads.stream("th-long",8));
  const frames=await page.evaluate(key=>window.__tbReader.sample(4500,key),key);
  const tops=frames.map(frame=>frame?.top);
  expect(tops.every(top=>top!==null&&top!==undefined),"the turn is drawn in every frame").toBe(true);
  expect(Math.max(...tops)-Math.min(...tops),"and stays in place").toBeLessThanOrEqual(1);
  expect((await turnLines(page))[0],"the page landed during the frames").toBe("tu-6");
  expect(await page.evaluate(()=>window.__tbThreads.streaming("th-long")),"while the reply streamed").toBe(true);
});

test("CONV-HISTORY-01: a scroll made right as a page lands is kept: the row being read ends up that much higher and stays there",async({page})=>{
  await openPage(page);
  await openThread(page,"th-long");
  await page.evaluate(()=>window.__tbThreads.delay("th-long",1000));
  await show(page,rowKey("item","th-long","tu-26","user-tu-26"));
  const key=lineKey("th-long","tu-28");
  // In the frame that first holds the page's turns, the person scrolls 200 px down.
  const before=await page.evaluate(async key=>{
    const reader=window.__tbReader,driver=window.__tbThreads;
    while(driver.rows().find(row=>row.kind==="turnLine")?.turnId!=="tu-6")await reader.frame();
    const top=reader.reading(key).top;
    driver.scroller().scrollTop+=200;
    return top;
  },key);
  expect(before,"the row being read was in view").toBeGreaterThan(200);
  await page.evaluate(()=>window.__tbReader.frame());
  const frames=await page.evaluate(key=>window.__tbReader.sample(1000,key),key);
  for(const frame of frames)expect(Math.abs(frame.top-(before-200)),`200 px higher in every frame, from ${before} to ${frame.top}`).toBeLessThanOrEqual(1);
});

test("CONV-HISTORY-01 c: a page that fails says so on the line with the reason and Retry, in view, and Retry loads it",async({page})=>{
  await openPage(page);
  await openThread(page,"th-long");
  const reason="The thread's turns could not be read.";
  await page.evaluate(reason=>window.__tbThreads.failNextPage("th-long",reason),reason);
  await pointAtConversation(page);
  await page.mouse.wheel(0,-100_000);
  const line=hook(page,"history.more");
  await expect(line).toHaveAttribute("data-tb-state","failed");
  await expect(line).toContainText("Could not load earlier messages.");
  await expect(line).toContainText(reason);
  const retry=hook(page,"history.retry");
  await expect(retry).toHaveText("Retry");
  await expect(retry).toBeInViewport();
  const keys=await page.evaluate(()=>window.__tbThreads.rows().map(row=>row.key));
  await retry.click();
  await expect(line).toHaveAttribute("data-tb-state","idle");
  const lines=(await page.evaluate(()=>window.__tbThreads.rows())).filter(row=>row.kind==="turnLine").map(row=>row.turnId);
  expect(lines[0],"Retry loaded the page").toBe("tu-6");
  expect((await page.evaluate(()=>window.__tbThreads.rows().map(row=>row.key))).slice(-keys.length),"the conversation stayed as it was below it").toEqual(keys);
});

test("CONV-HISTORY-01 d: with the keyboard on Load earlier messages, Enter loads the page and the keyboard is still on the line once it lands, now above the page",async({page})=>{
  await openPage(page);
  await openThread(page,"th-long");
  const load=hook(page,"history.loadEarlier");
  await load.evaluate(element=>element.focus({preventScroll:true}));
  await page.keyboard.press("Enter");
  await expect.poll(async()=>(await page.evaluate(()=>window.__tbThreads.rows())).filter(row=>row.kind==="turnLine")[0]?.turnId).toBe("tu-6");
  await expect(hook(page,"history.more")).toHaveAttribute("data-tb-state","idle");
  expect(await load.evaluate(element=>element===document.activeElement),"the keyboard is still on the line").toBe(true);
  const pages=(await sent(page)).filter(request=>request.method==="thread/turns/list");
  expect(pages.map(request=>request.params.cursor??null)).toEqual([null,"turn:tu-25"]);
  // The page that landed is shown from its first row, the thread's next page held back so the line stays: the line ends above that row.
  await page.evaluate(()=>window.__tbThreads.delay("th-long",60_000));
  const first=rowKey("item","th-long","tu-6","user-tu-6");
  await show(page,first);
  const order=await page.evaluate(key=>{
    const line=document.querySelector('[data-tb="history.loadEarlier"]').getBoundingClientRect().bottom;
    const row=[...document.querySelectorAll("[data-tb-row-id]")].find(element=>element.dataset.tbRowId===key);
    return {line,row:row?row.getBoundingClientRect().top:null};
  },first);
  expect(order.row,"the page's first row is drawn").not.toBeNull();
  expect(order.line,"the line is above the page").toBeLessThanOrEqual(order.row+1);
});

test("CONV-HISTORY-01 c and d: a page asked for from the keyboard that fails leaves the keyboard on the line, now Retry, and Enter again loads it with the keyboard still there",async({page})=>{
  await openPage(page);
  await openThread(page,"th-long");
  await page.evaluate(()=>window.__tbThreads.failNextPage("th-long","The thread's turns could not be read."));
  const line=hook(page,"history.more"),load=hook(page,"history.loadEarlier"),retry=hook(page,"history.retry");
  const focused=button=>button.evaluate(element=>element===document.activeElement);
  await load.evaluate(element=>element.focus({preventScroll:true}));
  await page.keyboard.press("Enter");
  await expect(line).toHaveAttribute("data-tb-state","failed");
  expect(await focused(retry),"the keyboard is on Retry").toBe(true);
  expect((await turnLines(page))[0]).toBe("tu-26");
  await page.keyboard.press("Enter");
  await expect(line).toHaveAttribute("data-tb-state","idle");
  expect((await turnLines(page))[0],"the page loaded").toBe("tu-6");
  expect(await focused(load),"the keyboard is still on the line").toBe(true);
});

test("CONV-HISTORY-02 b: after 11 threads opened in turn, the first opens as a thread not cached: nothing at 100 ms, Opening thread at 300 ms, then its rows",async({page})=>{
  await openPage(page);
  await page.evaluate(ids=>window.__tbReader.openEach(ids),range(1,11));
  const cache=await page.evaluate(()=>window.__tbThreads.cache());
  expect(cache.opened).toEqual(range(2,11));
  await page.evaluate(()=>window.__tbThreads.delay("th-001",700));
  await page.evaluate(()=>window.__tbReader.armTimes(null,[100,300]));
  await threadRow(page,"th-001").click();
  await expect.poll(()=>page.evaluate(()=>window.__tbTimes.length)).toBe(2);
  const [at100,at300]=await page.evaluate(()=>window.__tbTimes);
  expect({rows:at100.rows,opening:at100.opening},"nothing new at 100 ms").toEqual({rows:0,opening:false});
  expect({rows:at300.rows,opening:at300.opening},"Opening thread at 300 ms").toEqual({rows:0,opening:true});
  await expect(hook(page,"lane.opening")).toHaveText("Opening thread");
  await expect.poll(async()=>(await reading(page)).rows).toBeGreaterThan(0);
  await expect(hook(page,"lane.opening")).toHaveCount(0);
});

test("CONV-HISTORY-02 c: the pointer resting 150 ms on a short thread's row reads one page of it and no resume or seen mark; a click then shows its newest turns in the first frame, and the open sends at most 5 requests",async({page})=>{
  await openPage(page);
  await openThread(page,"th-001");
  await page.evaluate(()=>window.__tbThreads.clearSent());
  await threadRow(page,"th-050").hover();
  await page.waitForTimeout(400);
  const ahead=await sent(page);
  expect(ahead.map(request=>request.method)).toEqual(["thread/turns/list"]);
  expect(ahead[0].params).toEqual({threadId:"th-050",limit:20,sortDirection:"desc",itemsView:"full"});
  await page.evaluate(()=>window.__tbThreads.clearSent());
  await page.evaluate(key=>window.__tbReader.armFirstFrame(key),lineKey("th-050","tu-3"));
  await threadRow(page,"th-050").click();
  await expect.poll(()=>page.evaluate(()=>window.__tbFirstFrame)).not.toBeNull();
  const first=await page.evaluate(()=>window.__tbFirstFrame);
  expect(first.thread).toBe("th-050");
  expect(first.top,"its newest turn in the first frame").not.toBeNull();
  await page.waitForTimeout(1500);
  const opened=await sent(page);
  expect(opened.length,`the open's requests: ${JSON.stringify(opened.map(request=>request.method))}`).toBeLessThanOrEqual(5);
  expect(opened.map(request=>request.method)).toEqual(["thread/resume","thread/turns/list"]);
});

test("CONV-HISTORY-02 d: the pointer moved across ten rows without resting 150 ms on any sends no request",async({page})=>{
  await openPage(page);
  await openThread(page,"th-001");
  await page.evaluate(()=>window.__tbThreads.clearSent());
  const first=await threadRow(page,"th-060").boundingBox();
  const last=await threadRow(page,"th-069").boundingBox();
  await page.mouse.move(first.x+20,first.y+first.height/2);
  await page.mouse.move(last.x+20,last.y+last.height/2,{steps:10});
  await pointAtConversation(page);
  await page.waitForTimeout(500);
  expect(await sent(page)).toEqual([]);
});
