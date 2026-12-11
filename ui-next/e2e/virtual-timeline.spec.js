import { test, expect } from "@playwright/test";
import { hook } from "./helpers.js";

// The gallery's virtual timeline (U1-4, docs/ui-spec/notes/virtual-list.md): 5,000 rows of mixed kinds and heights drawn by the virtual
// list the conversation will use. These checks keep the page working and hold what the list was picked for: only the rows near the
// view are drawn, each under its own key; a page of older rows added at the top leaves the row being read where it was, also when it
// lands right after that row changed size; at the end the view follows the last row as it grows and as rows are added, also when the
// growth and the added row come in two drawings of one frame; a jump far away lands its row at the top and the way back lands at the
// end; a resize leaves the row being read where it was. Each check reads the page once the list has settled, and the wait for that is
// bounded by the clock, not by frames, so slow frames make it longer but cannot use up the test's time. A row a check measures must be
// drawn: a row the list lost fails the check. The page's controls are window.__tbTimeline (ui-next/src/gallery/timeline/TimelinePage.tsx).

const PAGE="/next/gallery/timeline";
// How long one wait for the list to settle may take. A test waits at most five times, so this keeps it well inside its 60 s.
const SETTLE_MS=8_000;

// Runs in the page: what the checks read from it, and the wait for it to settle.
function installReader(settleMs){
  const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve()));
  const driver=()=>window.__tbTimeline;
  const scroller=()=>driver()?.scroller()??null;
  const row=key=>scroller()?.querySelector(`[data-tb-row-id="${CSS.escape(key)}"]`)??null;
  window.__tbReader={
    // Waits until the list's scroll position, its scroll height and the rows it draws have not changed for 20 frames, for at most
    // settleMs. Returns null once the list has settled, or else which of the three was still changing and how.
    async settle(){
      const started=performance.now();
      let last=null,quiet=0,changing=null;
      while(quiet<20){
        if(performance.now()-started>settleMs)return changing?`the list did not settle in ${settleMs} ms: ${changing} kept changing`:`the list's scrolling element was not drawn in ${settleMs} ms`;
        await frame();
        const el=scroller();
        if(!el){last=null;quiet=0;changing=null;continue}
        const state={"scroll position":Math.round(el.scrollTop),"scroll height":el.scrollHeight,"number of rows drawn":el.querySelectorAll("[data-tb-row-id]").length};
        const changed=Object.keys(state).filter(name=>state[name]!==last?.[name]);
        if(changed.length){quiet=0;changing=changed.map(name=>`its ${name} (${last?.[name]??"unknown"} to ${state[name]})`).join(" and ")}
        else quiet+=1;
        last=state;
      }
      return null;
    },
    keys:()=>[...scroller().querySelectorAll("[data-tb-row-id]")].map(element=>element.dataset.tbRowId),
    // A row's top, from the top of the list's view, or null when it is not drawn.
    topOf:key=>{const element=row(key);return element?element.getBoundingClientRect().top-scroller().getBoundingClientRect().top:null},
    // How far the last row's bottom is below the view's bottom, or null when the last row is not drawn.
    endDistance:()=>{const d=driver(),element=row(d.keyAt(d.count()-1));return element?element.getBoundingClientRect().bottom-scroller().getBoundingClientRect().bottom:null},
    // How far the list goes on below the view's bottom, from its scroll range, which is known whether its last row is drawn or not.
    below:()=>{const el=scroller();return el.scrollHeight-el.clientHeight-el.scrollTop},
    // The first row whose top is inside the view: the one a reader is on.
    reading:()=>{
      const view=scroller().getBoundingClientRect();
      return [...scroller().querySelectorAll("[data-tb-row-id]")].map(element=>({key:element.dataset.tbRowId,top:element.getBoundingClientRect().top-view.top})).sort((a,b)=>a.top-b.top).find(item=>item.top>=0)??null;
    },
  };
}

async function open(page){
  await page.addInitScript(installReader,SETTLE_MS);
  await page.goto(PAGE);
  await expect(hook(page,"timeline")).toBeVisible();
  await expect(hook(page,"timeline.scroller")).toBeVisible();
  await expect(hook(page,"timeline.row").first()).toBeVisible();
  await page.evaluate(()=>document.fonts.ready);
  await settled(page,"the page settles once it opens");
}

// Waits for the list to settle; a list that does not fails the check, saying what kept changing.
async function settled(page,check="the list settles"){
  expect(await page.evaluate(()=>window.__tbReader.settle()),check).toBeNull();
}

// Checks that a row is drawn and that its top is this many pixels below the top of the list's view, within a pixel. Returns its top.
async function expectRowTop(page,key,want,check){
  const top=await page.evaluate(key=>window.__tbReader.topOf(key),key);
  expect(top,`${check}: row ${key} is drawn`).not.toBeNull();
  expect(Math.abs(top-want),`${check}: row ${key} is ${top} px below the view's top, where ${want} px was wanted`).toBeLessThanOrEqual(1);
  return top;
}

// Checks that the last row is drawn and that it ends at the view's bottom, within a pixel.
async function expectAtEnd(page,check){
  const distance=await page.evaluate(()=>window.__tbReader.endDistance());
  expect(distance,`${check}: the last row is drawn`).not.toBeNull();
  expect(Math.abs(distance),`${check}: the last row ends ${distance} px below the view's bottom`).toBeLessThanOrEqual(1);
}

// Shows the row at this index at the top of the view and checks that it landed there. Returns the row's key and its top.
async function jumpTo(page,index,check){
  await page.evaluate(index=>window.__tbTimeline.scrollToIndex(index),index);
  await settled(page);
  const key=await page.evaluate(index=>window.__tbTimeline.keyAt(index),index);
  return {key,top:await expectRowTop(page,key,0,check)};
}

test("U1-4 the virtual timeline opens at its end and draws only the rows near the view, each under its own key",async({page})=>{
  await open(page);
  expect(await page.evaluate(()=>window.__tbTimeline.count())).toBe(5_000);
  const keys=await page.evaluate(()=>window.__tbReader.keys());
  expect(keys.length,"only the rows near the view are drawn").toBeGreaterThan(3);
  expect(keys.length).toBeLessThan(100);
  expect(new Set(keys).size,"each row is drawn once").toBe(keys.length);
  expect(keys).toContain("r4999");
  await expectAtEnd(page,"the timeline opens at its end");
});

test("U1-4 a page of older rows added at the top leaves the row being read where it was",async({page})=>{
  await open(page);
  const reading=await jumpTo(page,2_500,"a jump to row 2,500 lands it at the top");
  await page.evaluate(()=>window.__tbTimeline.prepend(200));
  await settled(page);
  expect(await page.evaluate(()=>window.__tbTimeline.count())).toBe(5_200);
  expect(await page.evaluate(key=>window.__tbTimeline.indexOf(key),reading.key)).toBe(2_700);
  await expectRowTop(page,reading.key,reading.top,"the row being read has not moved");
});

test("U1-4 a page of older rows that lands right after the row being read changed size leaves that row where it was",async({page})=>{
  await open(page);
  const reading=await jumpTo(page,2_500,"a jump to row 2,500 lands it at the top");
  // The row being read grows at its bottom, and the page of older rows is added in the same frame, right after the list has measured
  // the growth and before it has drawn it: a resize observer made after the list's own is told of the change right after the list's.
  const landed=await page.evaluate(async key=>{
    const d=window.__tbTimeline,row=d.scroller().querySelector(`[data-tb-row-id="${CSS.escape(key)}"]`);
    const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve()));
    let armed=false,prepended=false;
    const observer=new ResizeObserver(()=>{if(armed&&!prepended){prepended=true;d.prepend(200)}});
    // The row grows by its padding, which moves its border box and not its content box, so this observer watches the border box, as
    // the list's own does.
    observer.observe(row,{box:"border-box"});
    // The observer's first call reports the size the row has now, before the change.
    await frame();await frame();
    armed=true;
    row.style.paddingBottom="48px";
    for(let n=0;n<4;n++)await frame();
    observer.disconnect();
    return prepended;
  },reading.key);
  expect(landed,"the page of older rows was added in the frame the growth was measured in").toBe(true);
  await settled(page);
  expect(await page.evaluate(()=>window.__tbTimeline.count())).toBe(5_200);
  await expectRowTop(page,reading.key,reading.top,"the row being read has not moved");
});

test("U1-4 at the end the view follows the last row as it grows and as rows are added, and a gesture away stops it",async({page})=>{
  await open(page);
  await page.evaluate(()=>window.__tbTimeline.append("paragraph"));
  await settled(page);
  // Two seconds of a fast stream, 100 characters every 16 ms, with a tool line and a new reply added every half second.
  await page.evaluate(()=>new Promise(resolve=>{
    const d=window.__tbTimeline,started=performance.now();let slots=0,appends=0;
    const timer=setInterval(()=>{
      const elapsed=performance.now()-started,due=Math.min(Math.floor(elapsed/16),125);
      if(due>slots){d.stream((due-slots)*100);slots=due}
      const appendsDue=Math.min(Math.floor(elapsed/500),3);
      if(appendsDue>appends){d.append("tool");d.append("paragraph");appends=appendsDue}
      if(elapsed>=2_000){clearInterval(timer);resolve()}
    },16);
  }));
  await settled(page);
  expect(await page.evaluate(()=>window.__tbTimeline.count())).toBe(5_007);
  await expectAtEnd(page,"the view follows the last row as it grows and the rows added after it");
  // A wheel gesture up leaves the end, and the stream no longer moves the view.
  await hook(page,"timeline.scroller").hover();
  await page.mouse.wheel(0,-2_000);
  await settled(page);
  const reading=await page.evaluate(()=>window.__tbReader.reading());
  expect(reading,"a row starts inside the view").not.toBeNull();
  await page.evaluate(()=>{const d=window.__tbTimeline;for(let n=0;n<20;n++)d.stream(100)});
  await settled(page);
  await expectRowTop(page,reading.key,reading.top,"the row being read stays while the last row grows below the view");
  expect(await page.evaluate(()=>window.__tbReader.below()),"the end is below the view").toBeGreaterThan(300);
});

test("U1-4 at the end the view follows a row added in the drawing after the last row grew, before the list measured the growth",async({page})=>{
  await open(page);
  await page.evaluate(()=>window.__tbTimeline.append("paragraph"));
  await settled(page);
  await page.evaluate(()=>{const d=window.__tbTimeline;for(let n=0;n<4;n++)d.stream(100)});
  await settled(page);
  await expectAtEnd(page,"the view follows the reply as it grows");
  // In one frame the reply grows by a few lines in one drawing and a tool line is added after it in the next, both before the frame's
  // resize observers tell the list of the growth, as two messages handled one after the other between two frames are.
  const grownBelow=await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>{
    const d=window.__tbTimeline,el=d.scroller();
    d.drawNow(()=>d.stream(400));
    const reply=el.querySelector(`[data-tb-row-id="${CSS.escape(d.keyAt(d.count()-1))}"]`);
    const below=reply.getBoundingClientRect().bottom-el.getBoundingClientRect().bottom;
    d.drawNow(()=>d.append("tool"));
    resolve(below);
  })));
  expect(grownBelow,"the reply's growth was drawn below the view, not yet followed, when the tool line was added").toBeGreaterThan(50);
  await settled(page);
  expect(await page.evaluate(()=>window.__tbTimeline.count())).toBe(5_002);
  await expectAtEnd(page,"the view follows the tool line added after the grown reply");
});

test("U1-4 a jump to a row far away lands it at the top of the view, and the way back lands at the end",async({page})=>{
  await open(page);
  await jumpTo(page,100,"a jump to row 100 lands it at the top");
  await page.evaluate(()=>window.__tbTimeline.scrollToEnd());
  await settled(page);
  await expectAtEnd(page,"the way back lands at the end");
});

test("U1-4 a window resize leaves the row being read where it was",async({page})=>{
  await open(page);
  const reading=await jumpTo(page,2_500,"a jump to row 2,500 lands it at the top");
  for(const width of [600,1600]){
    await page.setViewportSize({width,height:980});
    await settled(page);
    await expectRowTop(page,reading.key,reading.top,`at ${width} px wide the row being read has not moved`);
  }
});
