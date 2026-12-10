import { test, expect } from "@playwright/test";
import { hook } from "./helpers.js";

// The gallery's virtual timeline (U1-4, docs/ui-spec/notes/virtual-list.md): 5,000 rows of mixed kinds and heights drawn by the virtual
// list the conversation will use. These checks keep the page working and hold what the list was picked for: only the rows near the
// view are drawn, each under its own key; a page of older rows added at the top leaves the row being read where it was; at the end the
// view follows the last row as it grows and as rows are added; a jump far away lands its row at the top and the way back lands at the
// end; a resize leaves the row being read where it was. Each check reads the page once it has settled, never a single frame, so a slow
// machine cannot fail it. The page's controls are window.__tbTimeline (ui-next/src/gallery/timeline/TimelinePage.tsx).

const PAGE="/next/gallery/timeline";

// Runs in the page: what the checks read from it, and a wait for it to settle (its scroll position, scroll height and rows drawn
// unchanged for 20 frames).
function installReader(){
  const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve()));
  const driver=()=>window.__tbTimeline;
  const scroller=()=>driver()?.scroller()??null;
  const row=key=>scroller()?.querySelector(`[data-tb-row-id="${CSS.escape(key)}"]`)??null;
  window.__tbReader={
    async settle(){
      let last=null,quiet=0;
      for(let n=0;n<600&&quiet<20;n++){
        await frame();
        const el=scroller();
        const state=el?`${Math.round(el.scrollTop)}:${el.scrollHeight}:${el.querySelectorAll("[data-tb-row-id]").length}`:"none";
        quiet=state===last?quiet+1:0;last=state;
      }
      return quiet>=20;
    },
    keys:()=>[...scroller().querySelectorAll("[data-tb-row-id]")].map(element=>element.dataset.tbRowId),
    // A row's top, from the top of the list's view, or null when it is not drawn.
    topOf:key=>{const element=row(key);return element?element.getBoundingClientRect().top-scroller().getBoundingClientRect().top:null},
    // How far the last row's bottom is below the view's bottom, or null when the last row is not drawn.
    endDistance:()=>{const d=driver(),element=row(d.keyAt(d.count()-1));return element?element.getBoundingClientRect().bottom-scroller().getBoundingClientRect().bottom:null},
    // The first row whose top is inside the view: the one a reader is on.
    reading:()=>{
      const view=scroller().getBoundingClientRect();
      return [...scroller().querySelectorAll("[data-tb-row-id]")].map(element=>({key:element.dataset.tbRowId,top:element.getBoundingClientRect().top-view.top})).sort((a,b)=>a.top-b.top).find(item=>item.top>=0)??null;
    },
  };
}

async function open(page){
  await page.addInitScript(installReader);
  await page.goto(PAGE);
  await expect(hook(page,"timeline")).toBeVisible();
  await expect(hook(page,"timeline.scroller")).toBeVisible();
  await expect(hook(page,"timeline.row").first()).toBeVisible();
  await page.evaluate(()=>document.fonts.ready);
  expect(await page.evaluate(()=>window.__tbReader.settle()),"the page settles").toBe(true);
}
const settle=page=>page.evaluate(()=>window.__tbReader.settle());

test("U1-4 the virtual timeline opens at its end and draws only the rows near the view, each under its own key",async({page})=>{
  await open(page);
  expect(await page.evaluate(()=>window.__tbTimeline.count())).toBe(5_000);
  const keys=await page.evaluate(()=>window.__tbReader.keys());
  expect(keys.length,"only the rows near the view are drawn").toBeGreaterThan(3);
  expect(keys.length).toBeLessThan(100);
  expect(new Set(keys).size,"each row is drawn once").toBe(keys.length);
  expect(keys).toContain("r4999");
  expect(Math.abs(await page.evaluate(()=>window.__tbReader.endDistance())),"the last row ends at the view's bottom").toBeLessThanOrEqual(1);
});

test("U1-4 a page of older rows added at the top leaves the row being read where it was",async({page})=>{
  await open(page);
  await page.evaluate(()=>window.__tbTimeline.scrollToIndex(2_500));
  await settle(page);
  const reading=await page.evaluate(()=>window.__tbReader.reading());
  expect(reading).not.toBeNull();
  await page.evaluate(()=>window.__tbTimeline.prepend(200));
  await settle(page);
  expect(await page.evaluate(()=>window.__tbTimeline.count())).toBe(5_200);
  expect(await page.evaluate(key=>window.__tbTimeline.indexOf(key),reading.key)).toBeGreaterThanOrEqual(2_700);
  const top=await page.evaluate(key=>window.__tbReader.topOf(key),reading.key);
  expect(top,"the row being read is still drawn").not.toBeNull();
  expect(Math.abs(top-reading.top),"and has not moved").toBeLessThanOrEqual(1);
});

test("U1-4 at the end the view follows the last row as it grows and as rows are added, and a gesture away stops it",async({page})=>{
  await open(page);
  await page.evaluate(()=>window.__tbTimeline.append("paragraph"));
  await settle(page);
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
  await settle(page);
  expect(await page.evaluate(()=>window.__tbTimeline.count())).toBe(5_007);
  expect(Math.abs(await page.evaluate(()=>window.__tbReader.endDistance())),"the grown last row ends at the view's bottom").toBeLessThanOrEqual(1);
  // A wheel gesture up leaves the end, and the stream no longer moves the view.
  await hook(page,"timeline.scroller").hover();
  await page.mouse.wheel(0,-2_000);
  await settle(page);
  const reading=await page.evaluate(()=>window.__tbReader.reading());
  expect(reading,"a row starts inside the view").not.toBeNull();
  await page.evaluate(()=>{const d=window.__tbTimeline;for(let n=0;n<20;n++)d.stream(100)});
  await settle(page);
  expect(Math.abs(await page.evaluate(key=>window.__tbReader.topOf(key),reading.key)-reading.top),"the row being read stays").toBeLessThanOrEqual(1);
  expect(await page.evaluate(()=>window.__tbReader.endDistance()),"the end is below the view").toBeGreaterThan(300);
});

test("U1-4 a jump to a row far away lands it at the top of the view, and the way back lands at the end",async({page})=>{
  await open(page);
  await page.evaluate(()=>window.__tbTimeline.scrollToIndex(100));
  await settle(page);
  expect(Math.abs(await page.evaluate(()=>window.__tbReader.topOf("r100"))),"row 100 is at the top").toBeLessThanOrEqual(1);
  await page.evaluate(()=>window.__tbTimeline.scrollToEnd());
  await settle(page);
  expect(Math.abs(await page.evaluate(()=>window.__tbReader.endDistance())),"the last row ends at the view's bottom").toBeLessThanOrEqual(1);
});

test("U1-4 a window resize leaves the row being read where it was",async({page})=>{
  await open(page);
  await page.evaluate(()=>window.__tbTimeline.scrollToIndex(2_500));
  await settle(page);
  const reading=await page.evaluate(()=>window.__tbReader.reading());
  for(const width of [600,1600]){
    await page.setViewportSize({width,height:980});
    await settle(page);
    expect(Math.abs(await page.evaluate(key=>window.__tbReader.topOf(key),reading.key)-reading.top),`at ${width} px wide`).toBeLessThanOrEqual(1);
  }
});
