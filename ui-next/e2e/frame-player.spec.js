import { test, expect } from "@playwright/test";
import { hook } from "./helpers.js";

// The gallery's frame player (U1-5, ui-next/src/gallery/player/PlayerPage.tsx) on the new UI's production build, where the gallery is a
// chunk of its own. It plays the hand-written Native turn of 15-wire's examples (ui-next/src/player/sequences.ts) into a store of the
// page's own, and each item's row reads its own item from the store, as a conversation row will. The page counts each row's drawings
// (window.__tbPlayer.renders()): a delta draws its own item's row once and no other row (PERF-P1), and deltas that come within one frame
// are drawn in that frame's one drawing (PERF-P9).

const PAGE="/next/gallery/player";

// Runs in the page: waits for two animation frames, by which the adapter's flush has run and React has committed what it wrote.
function installWaits(){
  const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve()));
  window.__tbWaits={settle:async()=>{await frame();await frame()}};
}

async function open(page){
  await page.addInitScript(installWaits);
  await page.goto(PAGE);
  await expect(hook(page,"player")).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>window.__tbPlayer?.sequence()??null)).toBe("nativeTurn");
}

test("U1-5 the frame player draws each delta of a Native turn in its own item's row, once, and in no other row",async({page})=>{
  await open(page);
  const deltas=await page.evaluate(async()=>{
    const driver=window.__tbPlayer,checks=[];
    for(let step=driver.next();step;step=driver.next()){
      const before=driver.renders();
      driver.step();
      await window.__tbWaits.settle();
      const method=step.frame?.method??"";
      if(!/delta$/i.test(method))continue;
      const {threadId,turnId,itemId}=step.frame.params;
      checks.push({at:step.at,method,own:driver.itemKey(threadId,turnId,itemId),before,after:driver.renders()});
    }
    return checks;
  });
  expect(deltas.length,"the turn's deltas: three segments and a command's output").toBe(10);
  for(const {at,method,own,before,after} of deltas){
    expect(after[own]-(before[own]??0),`${method} at ${at} ms drew its own item's row once`).toBe(1);
    for(const key of Object.keys(after))if(key!==own)expect(after[key]-(before[key]??0),`${method} at ${at} ms drew ${key}`).toBe(0);
  }
  // The rows show the turn as its frames built it: the person's message, three segments, a tool and a command.
  await expect(hook(page,"player.item")).toHaveCount(6);
  await expect(page.locator('[data-tb="player.item"][data-tb-kind="textSegment"]')).toHaveCount(3);
  const reply=await page.evaluate(()=>window.__tbPlayer.item("th-41","tu-8","segment-tu-8-3"));
  expect(reply).toMatchObject({phase:"final",text:"Tests pass 🎉 on the parser, 14 of 14.",reply:{itemId:"assistant-tu-8",offset:0}});
  // Each row's count shows on it.
  const shown=await page.evaluate(key=>document.querySelector(`[data-tb-row-id="${CSS.escape(key)}"]`)?.getAttribute("data-tb-draws"),deltas[0].own);
  expect(Number(shown)).toBeGreaterThan(0);
});

test("U1-5 deltas that come within one frame are drawn in that frame's one drawing of their row",async({page})=>{
  await open(page);
  const counts=await page.evaluate(async()=>{
    const driver=window.__tbPlayer;
    // Up to the first segment's two deltas.
    while(driver.next()&&driver.next().frame?.method!=="item/agentMessage/delta"){driver.step();await window.__tbWaits.settle()}
    const key=driver.itemKey("th-41","tu-8","segment-tu-8-1"),before=driver.renders()[key];
    driver.step();
    driver.step();
    await window.__tbWaits.settle();
    return {before,after:driver.renders()[key],text:driver.item("th-41","tu-8","segment-tu-8-1").text};
  });
  expect(counts.text).toBe("I'll read the parser first.");
  expect(counts.after-counts.before,"two deltas, one drawing").toBe(1);
});

test("U1-5 the frame player plays a sequence faster than its pace to its end, and another sequence starts in a store of its own",async({page})=>{
  await open(page);
  await hook(page,"player.faster").click();
  await expect.poll(()=>page.evaluate(()=>window.__tbPlayer.done()),{timeout:10_000}).toBe(true);
  await expect(hook(page,"player.item")).toHaveCount(6);
  await expect(hook(page,"player.pause")).toBeDisabled();
  await page.locator('[data-tb="player.sequence"][data-tb-sequence="reconnectGap"]').click();
  await expect.poll(()=>page.evaluate(()=>window.__tbPlayer.sequence())).toBe("reconnectGap");
  await expect(hook(page,"player.item")).toHaveCount(0);
  await hook(page,"player.faster").click();
  await expect.poll(()=>page.evaluate(()=>window.__tbPlayer.done()),{timeout:10_000}).toBe(true);
  const segment=await page.evaluate(()=>window.__tbPlayer.item("th-41","tu-8","segment-tu-8-2"));
  expect(segment.text).toBe("The offsets are counted from the start of the file, not the line, so a tab counts as one column.");
  // The window's requests: the feed and the thread, read again after the reconnect, and the one item read the gap made.
  await expect(hook(page,"player.sent")).toContainText("trebell/item/read");
});
