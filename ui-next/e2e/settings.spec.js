import { test, expect } from "@playwright/test";
import { codexWorld } from "../../tests/fixtures/codex-world.mjs";
import { hook } from "./helpers.js";

// The Settings window (09-settings): the page the GUI server gives, whose settings are the server's own, so what a press saves is read back
// from the server. A test that needs a save to be slow or to fail answers that request itself.
const row=(page,id)=>page.locator(`[data-tb="settings.row"][data-tb-setting="${id}"]`);
const modal=page=>hook(page,"modal.settings"),search=page=>hook(page,"settings.search"),input=page=>hook(page,"composer.input");
const option=(within,value)=>within.locator(`[role="radio"][data-tb-value="${value}"],[role="switch"][data-tb-value="${value}"],[data-tb="settings.option"][data-tb-value="${value}"]`);
const place=(page,id)=>page.locator(`[data-tb="settings.section"][data-tb-section="${id}"]`);
const control=(page,id)=>row(page,id).locator('[data-tb="settings.control"]');

async function app(page,run,{scenario={},settings={}}={}){
  const closes=[],posts=[];
  try{
    const w=await codexWorld(close=>closes.push(close),scenario,{settings});
    page.on("request",request=>{if(request.method()==="POST"&&request.url().endsWith("/api/settings"))posts.push(request.postDataJSON())});
    await page.goto(w.url()+"/next/");await expect(input(page)).toBeVisible();
    await run({...w,posts,saved:async()=>w.api("/api/settings")});
  }finally{for(const close of closes.reverse())await close()}
}
const openSettings=async page=>{await page.keyboard.press("Control+,");await expect(modal(page)).toHaveAttribute("data-tb-state","open")};
const openGeneral=async page=>{await openSettings(page);await place(page,"general").click();await expect(row(page,"general.clock")).toBeVisible()};

test("SETTINGS-WINDOW-01 a and b, LAYOUT-MODAL-01 a: Ctrl+, opens Settings over the view with the keyboard in its search, Escape goes back to where the person was, and the section open last shows again after a reload",async({page})=>{
  await app(page,async({posts})=>{
    await input(page).fill("Half a thought");await input(page).evaluate(el=>el.setSelectionRange(4,4));
    await openSettings(page);await expect(search(page)).toBeFocused();
    await expect(hook(page,"settings.section")).toHaveText(["Harnesses","Models","Connections","Git","Access","General","Appearance","Shortcuts","Projects","Storage","About"]);await expect(place(page,"harnesses")).toHaveAttribute("aria-current","true");await expect(modal(page).getByRole("heading",{level:3})).toHaveText(["Agents","The app","Your work"]);
    await expect(modal(page).getByRole("heading",{name:"Harnesses"})).toBeVisible();await expect(hook(page,"harness.row").first()).toContainText("Trebell Native");
    // Nothing behind it takes a key: neither a command of the window nor a letter for the draft.
    await page.keyboard.press("Control+b");await expect(hook(page,"layout.sidebar")).toBeVisible();
    await page.keyboard.press("Escape");await expect(modal(page)).toHaveCount(0);await expect(input(page)).toBeFocused();
    expect(await input(page).evaluate(el=>[el.value,el.selectionStart])).toEqual(["Half a thought",4]);
    await openSettings(page);await place(page,"access").click();await page.keyboard.press("Escape");await openSettings(page);await expect(modal(page).getByRole("heading",{name:"Access"})).toBeVisible();
    await page.reload();await expect(input(page)).toBeVisible();await openSettings(page);await expect(modal(page).getByRole("heading",{name:"Access"})).toBeVisible();await expect(search(page)).toBeFocused();await place(page,"general").click();
    await hook(page,"modal.close").click();await expect(modal(page)).toHaveCount(0);
    // A press beside the window closes it. A selection that only ends there does not.
    await openSettings(page);const box=await modal(page).boundingBox();
    await page.mouse.move(box.x+box.width/2,box.y+30);await page.mouse.down();await page.mouse.move(box.x-10,box.y-10);await page.mouse.up();await expect(modal(page)).toBeVisible();
    await page.mouse.click(box.x-10,box.y-10);await expect(modal(page)).toHaveCount(0);expect(posts).toEqual([]);
  });
});

test("SETTINGS-ROW-01 d, SETTINGS-SAVE-01, SETTINGS-TIME-01: a choice is saved when it is picked and never when the keyboard passes it, alone in its request, and shows everywhere at once and after a reload",async({page})=>{
  await app(page,async({posts,saved})=>{
    await openGeneral(page);const times=row(page,"general.clock"),sample=hook(times,"settings.sample");
    await expect(times).toHaveAttribute("data-tb-state","as-came");await control(page,"general.clock").focus();
    for(const key of ["ArrowRight","ArrowRight"])await page.keyboard.press(key);
    await expect(option(times,"24h")).toBeFocused();await expect(option(times,"computer")).toHaveAttribute("aria-checked","true");expect(posts).toEqual([]);
    await page.keyboard.press("Space");await expect(option(times,"24h")).toHaveAttribute("aria-checked","true");await expect(times).toHaveAttribute("data-tb-state","changed");
    await expect(sample).toHaveText(/^Like this: ([01]\d|2[0-3]):\d\d, \w{3},? /);await expect.poll(async()=>(await saved()).nextUi).toEqual({clock:"24h"});
    await option(times,"12h").click();await expect(sample).toHaveText(/^Like this: \d{1,2}:\d\d [AP]M, /i);
    await expect.poll(async()=>(await saved()).nextUi).toEqual({clock:"12h"});expect(posts).toEqual([{nextUi:{clock:"24h"}},{nextUi:{clock:"12h"}}]);
    await page.reload();await expect(input(page)).toBeVisible();await openGeneral(page);await expect(option(times,"12h")).toHaveAttribute("aria-checked","true");
    await option(times,"computer").click();await expect.poll(async()=>(await saved()).nextUi).toEqual({});await expect(times).toHaveAttribute("data-tb-state","as-came");
  });
});

test("SETTINGS-SAVE-01 b and d: a save that fails puts the value back and says why with Retry, and out of sight a notice names the setting and leads to it",async({page})=>{
  await app(page,async({posts,saved})=>{
    let refuse=true;await page.route(/\/api\/settings$/,route=>refuse&&route.request().method()==="POST"?route.fulfill({status:500,json:{error:"disk is full",code:"setting-not-saved"}}):route.continue());
    await openGeneral(page);const restart=row(page,"general.continue"),toggle=control(page,"general.continue");
    await toggle.click();await expect(hook(restart,"settings.error")).toContainText("Could not save this. disk is full");await expect(toggle).toHaveAttribute("aria-checked","false");
    await expect(restart).toHaveAttribute("data-tb-state","failed");await expect(hook(page,"notice").filter({hasText:"Could not save"})).toHaveCount(0);
    await page.keyboard.press("Escape");const notice=page.locator('[data-tb="notice"][data-tb-kind="save-failed"]');
    await expect(notice).toContainText("Could not save “Continue threads after a restart”.");await expect(notice).toContainText("disk is full");
    await notice.getByRole("button",{name:"Open"}).click();await expect(toggle).toBeFocused();await expect(restart).toHaveAttribute("data-tb-marked","true");
    refuse=false;await hook(restart,"settings.retry").click();await expect(toggle).toHaveAttribute("aria-checked","true");await expect(hook(restart,"settings.error")).toHaveCount(0);
    await expect.poll(async()=>(await saved()).continueThreadsAfterRestart).toBe(true);await expect(notice).toHaveCount(0);
    expect(posts).toEqual([{continueThreadsAfterRestart:true},{continueThreadsAfterRestart:true}]);
  });
});

test("SETTINGS-SAVE-01 c: a slow save says so after a moment, shows the new value at once, and what is pressed meanwhile goes after it, the last only",async({page})=>{
  await app(page,async({posts,saved})=>{
    let go;const held=new Promise(resolve=>{go=resolve});await page.route(/\/api\/settings$/,async route=>{if(route.request().method()==="POST")await held;await route.continue()});
    await openGeneral(page);const restart=row(page,"general.continue"),toggle=control(page,"general.continue");
    await toggle.click();await expect(toggle).toHaveAttribute("aria-checked","true");await expect(hook(restart,"settings.saving")).toHaveText("Saving");
    await toggle.click();await toggle.click();await toggle.click();await expect(toggle).toHaveAttribute("aria-checked","false");expect(posts).toHaveLength(1);go();
    await expect(hook(restart,"settings.saving")).toHaveCount(0,{timeout:10_000});expect(posts).toEqual([{continueThreadsAfterRestart:true},{continueThreadsAfterRestart:false}]);
    expect((await saved()).continueThreadsAfterRestart).toBe(false);await expect(toggle).toHaveAttribute("aria-checked","false");
  });
});

test("SETTINGS-SEARCH-01, SETTINGS-FOLD-01: the search shows a setting while the keyboard stays in the field, opens the fold it is in, goes into it on Enter, and Escape takes one thing away at a time",async({page})=>{
  await app(page,async()=>{
    await openGeneral(page);await expect(row(page,"general.compact")).toHaveCount(0);await expect(hook(page,"settings.more")).toHaveText("More");
    await search(page).fill("c");await expect(hook(page,"settings.section")).toHaveCount(11);await search(page).fill("compact");
    const result=hook(page,"settings.result");await expect(result.first()).toContainText("Compact long threads");await expect(result.first()).toHaveAttribute("aria-selected","true");
    await expect(row(page,"general.compact")).toBeInViewport();await expect(row(page,"general.compact")).toHaveAttribute("data-tb-marked","true");await expect(search(page)).toBeFocused();
    await expect(row(page,"general.compact")).not.toHaveAttribute("data-tb-marked","true",{timeout:4_000});await page.keyboard.press("Enter");await expect(control(page,"general.compact")).toBeFocused();
    await page.keyboard.press("Control+f");await expect(search(page)).toBeFocused();expect(await search(page).evaluate(el=>[el.value,el.selectionStart,el.selectionEnd])).toEqual(["compact",0,7]);
    await search(page).fill("hours");await expect(result).toHaveCount(1);await search(page).fill("thread");await expect.poll(()=>result.count()).toBeGreaterThan(2);
    await page.keyboard.press("ArrowDown");await expect(result.nth(1)).toHaveAttribute("aria-selected","true");await expect(result.first()).toHaveAttribute("aria-selected","false");
    await search(page).fill("zzz");await expect(hook(page,"settings.noResult")).toHaveText("No setting matches “zzz”.");
    await page.keyboard.press("Escape");await expect(search(page)).toHaveValue("");await expect(search(page)).toBeFocused();await expect(hook(page,"settings.section")).toHaveCount(11);
    await page.keyboard.press("ArrowDown");await expect(place(page,"harnesses")).toBeFocused();await page.keyboard.press("Escape");await expect(modal(page)).toHaveCount(0);
  });
});

test("SETTINGS-SEARCH-01 d and e, LEDGER-SET-14: a setting the search shows keeps its place while something above it is still read, until the person scrolls, and the second click of a double click presses nothing",async({page})=>{
  await page.setViewportSize({width:1000,height:420});let land;const held=new Promise(resolve=>{land=resolve});
  await page.route(/\/api\/harnesses$/,async route=>{await held;await route.fulfill({json:{harnesses:["native","cursor"].map(harness=>({harness,profiles:harness==="native"?[]:[{id:"cursor-default",name:"Cursor"}]}))}})});
  await app(page,async({posts})=>{
    await openSettings(page);await search(page).fill("restart");const restart=row(page,"general.continue"),above=hook(row(page,"general.followUps"),"settings.without");await expect(restart).toHaveAttribute("data-tb-marked","true");await expect(restart).toBeInViewport({ratio:1});
    const top=async()=>Math.round((await restart.boundingBox()).y),stood=await top();await expect(above).toHaveCount(0);land();await expect(above).toHaveText("Always waits in Cursor");await page.waitForTimeout(100);expect(Math.abs(await top()-stood)).toBeLessThanOrEqual(1);
    await search(page).fill("times");const sample=row(page,"general.clock");await expect(sample).toHaveAttribute("data-tb-marked","true");await hook(page,"settings.result").first().dblclick();await expect(option(sample,"computer")).toBeFocused();await page.waitForTimeout(150);expect(posts).toEqual([]);
  });
});

test("SETTINGS-WINDOW-01 f and i, LEDGER-PERF-27: General asks the server for nothing of the sections it does not show, and once it stands no request goes out and nothing moves",async({page})=>{
  await app(page,async()=>{
    await openGeneral(page);await page.keyboard.press("Escape");await expect(modal(page)).toHaveCount(0);
    await page.waitForTimeout(500);const asked=[];page.on("request",request=>asked.push(new URL(request.url()).pathname));await openSettings(page);await expect(hook(page,"settings.row")).toHaveCount(7);
    expect(asked.filter(path=>/^\/api\/(agent-runtimes|providers|models)/.test(path))).toEqual([]);await page.waitForTimeout(400);asked.length=0;await page.waitForTimeout(3_000);
    expect(asked).toEqual([]);expect(await page.evaluate(()=>document.getAnimations().length)).toBe(0);
  });
});

test("SETTINGS-GENERAL-01 a, d and f: which harnesses always wait and which cannot compact comes from what each can do, and compacting is one choice saved as both of its keys",async({page})=>{
  await page.route(/\/api\/harnesses$/,route=>route.fulfill({json:{harnesses:["native","claude","cursor","grok"].map(harness=>({harness,profiles:harness==="native"?[]:[{id:harness+"-default",name:harness}]}))}}));
  await app(page,async({posts,saved})=>{
    await openGeneral(page);await expect(hook(row(page,"general.followUps"),"settings.without")).toHaveText("Always waits in Cursor");
    await hook(page,"settings.more").click();const compact=row(page,"general.compact");await expect(hook(compact,"settings.without")).toHaveText("Not in Cursor");
    await expect(hook(compact,"settings.takesEffect")).toHaveText("From the next message");await expect(hook(row(page,"general.clock"),"settings.takesEffect")).toHaveCount(0);
    await expect(control(page,"general.compact")).toHaveText("At 85%");const pick=async name=>{await control(page,"general.compact").click();await page.getByRole("menuitemradio",{name,exact:true}).click()};
    await pick("Off");await expect(control(page,"general.compact")).toHaveText("Off");await pick("At 90%");await expect(hook(page,"settings.more")).toHaveText("More, 1 changed");
    await expect.poll(async()=>{const {autoCompactContext,autoCompactThresholdPercent}=await saved();return [autoCompactContext,autoCompactThresholdPercent]}).toEqual([true,90]);
    expect(posts).toEqual([{autoCompactContext:false},{autoCompactContext:true,autoCompactThresholdPercent:90}]);
    // Escape closes the open list and nothing under it.
    await control(page,"general.compact").click();await expect(page.getByRole("menu")).toBeVisible();await page.keyboard.press("Escape");await expect(page.getByRole("menu")).toHaveCount(0);await expect(modal(page)).toBeVisible();
  });
});

test("SETTINGS-ASK-01 a and b, SIDEBAR-ARCHIVE-01, SIDEBAR-DELETE-01: what asks before it happens is the person's choice, from the next press on",async({page})=>{
  await app(page,async w=>{
    const say=async text=>{await input(page).fill(text);await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-state","ready");await input(page).press("Enter");await expect(page.locator('[data-tb="turn.item"][data-tb-phase="final"]').last()).toHaveText("Checked.")};
    const menu=async name=>{await hook(page,"sidebar.row").first().hover();await hook(page,"sidebar.row").first().click({button:"right"});await page.getByRole("menuitem",{name,exact:true}).click()};
    const thread=async text=>{await hook(page,"sidebar.newThread").click();await hook(page,"start.harnessPicker").click();await page.locator('[data-tb="start.harness"][data-tb-harness="codex"]').click();await say(text)};
    await thread("Fix the parser");await openGeneral(page);const ask=row(page,"general.askFirst");
    await expect(option(ask,"delete")).toHaveAttribute("aria-checked","true");await expect(ask).toContainText("A deleted thread cannot be brought back.");
    await option(ask,"archive").click();await option(ask,"delete").click();await expect.poll(async()=>(await w.saved()).nextUi).toEqual({askFirst:{unpin:false,archive:true,delete:false}});await page.keyboard.press("Escape");
    await menu("Archive");const dialog=hook(page,"dialog.archive");await expect(dialog).toContainText("Archive “Fix the parser”?");await expect(hook(dialog,"dialog.cancel")).toBeFocused();
    await page.keyboard.press("Enter");await expect(dialog).toHaveCount(0);await expect(hook(page,"sidebar.row")).toHaveCount(1);
    await menu("Archive");await hook(dialog,"dialog.confirm").click();await expect(hook(page,"sidebar.row")).toHaveCount(0);await hook(page,"toast.undoButton").click();await expect(hook(page,"sidebar.row")).toHaveCount(1);
    await menu("Delete");await expect(hook(page,"dialog.delete")).toHaveCount(0);await expect(hook(page,"sidebar.row")).toHaveCount(0);await expect(hook(page,"toast.deleted")).toHaveText("Thread deleted");await expect(hook(page,"toast.undo")).toHaveCount(0);
  });
});

test("SETTINGS-GENERAL-01 b and c, CONV-VIS-01, CONV-SCROLL-04 d: a message in a turn, how much of the work shows and where a thread opens follow Settings at once",async({page})=>{
  const long=Array.from({length:50},(_,index)=>`Line ${index+1} of a long answer.`).join("\n\n");
  await app(page,async w=>{
    await hook(page,"start.harnessPicker").click();await page.locator('[data-tb="start.harness"][data-tb-harness="codex"]').click();await expect(hook(page,"composer.model")).toHaveText("Codex, GPT-6-ASTRA");
    await input(page).fill("Check the parser");await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-state","ready");await input(page).press("Enter");
    const step=page.locator('[data-tb="turn.item"][data-tb-kind="commandExecution"]'),line=hook(page,"turn.working").first();await expect(step).toHaveCount(2);
    await input(page).fill("And the docs");await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-mode","queue");
    await openGeneral(page);await control(page,"general.followUps").click();await page.getByRole("menuitemradio",{name:"Goes into the turn"}).click();
    await control(page,"general.steps").click();await page.getByRole("menuitemradio",{name:"Hide finished steps"}).click();await expect(step).toHaveCount(1);
    await page.keyboard.press("Escape");await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-mode","steer");expect((await w.saved()).followUpMode).toBe("steer");await input(page).fill("");
    await w.release("tests");await expect(line).toHaveAttribute("data-tb-outcome","finished");await expect(step).toHaveCount(0);
    await openGeneral(page);await control(page,"general.steps").click();await page.getByRole("menuitemradio",{name:"Replies only"}).click();await expect(line).toHaveCount(0);
    await control(page,"general.openAt").click();await page.getByRole("menuitemradio",{name:"At your last message"}).click();await expect.poll(async()=>(await w.saved()).nextUi).toEqual({stepVisibility:"repliesOnly",openAt:"lastMessage"});await page.keyboard.press("Escape");
    // The long answer leaves the view at its end. Opened again, the thread shows the message it answers, a little under the top.
    await input(page).fill("Explain it all");await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-state","ready");await input(page).press("Enter");await expect(page.getByText("Line 50 of a long answer.")).toBeVisible();
    const asked=page.locator('[data-tb="turn.item"][data-tb-kind="userMessage"]').last(),top=async()=>Math.round((await asked.boundingBox()).y-(await hook(page,"conv.scroller").boundingBox()).y);
    await page.reload();await expect(asked).toContainText("Explain it all");await expect.poll(top).toBe(16);await expect(page.getByText("Line 1 of a long answer.",{exact:true})).toBeInViewport();
    await page.waitForTimeout(400);expect(await top()).toBe(16);
  },{scenario:{scripts:{"Explain it all":[{say:long}]},steps:[{run:"cat parser.js",ask:false,output:"ok\n"},{run:"npm test",ask:false,output:"ok\n",hold:"tests"},{say:"Checked."}]}});
});

test("SETTINGS-WINDOW-01 h: a narrow window shows the rail alone, then the section alone, and Back gives the keyboard to the section it came from",async({page})=>{
  await page.setViewportSize({width:860,height:700});
  await app(page,async()=>{
    await openSettingsNarrow(page);const box=await modal(page).boundingBox();expect([box.x,box.y,box.width,box.height]).toEqual([0,0,860,700]);
    await expect(hook(page,"settings.row")).toHaveCount(0);await place(page,"general").click();await expect(row(page,"general.clock")).toBeVisible();await expect(search(page)).toBeHidden();
    await hook(page,"settings.back").click();await expect(place(page,"general")).toBeFocused();await expect(hook(page,"settings.row")).toHaveCount(0);
    await search(page).fill("clock");await page.keyboard.press("Enter");await expect(control(page,"general.clock")).toBeFocused();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth)).toBe(false);
  });
});
const openSettingsNarrow=async page=>{await page.keyboard.press("Control+,");await expect(modal(page)).toBeVisible();await expect(search(page)).toBeFocused()};

test("SETTINGS-WINDOW-01: a section opens at its top, however far down the one before it was read",async({page})=>{
  await page.setViewportSize({width:1100,height:600});
  await app(page,async()=>{
    await openGeneral(page);await hook(page,"settings.more").click();const scrolled=()=>page.locator("[data-tb-page]").evaluate(list=>{for(let box=list.parentElement;box;box=box.parentElement)if(box.scrollHeight>box.clientHeight+1&&getComputedStyle(box).overflowY!=="visible")return Math.round(box.scrollTop);return 0});
    await page.locator("[data-tb-page]").hover();await page.mouse.wheel(0,400);await expect.poll(scrolled).toBeGreaterThan(200);await page.locator('[data-tb="settings.section"][data-tb-section="shortcuts"]').click();await expect(page.locator('[data-tb-page="shortcuts"]')).toBeVisible();expect(await scrolled()).toBe(0);
  });
});

test("SETTINGS-WINDOW-01: Settings shows at once while its code loads, and says so in its place when that code cannot be had",async({page})=>{
  await app(page,async()=>{
    let hold=true;const waits=[];await page.route(/\/assets\/SettingsBody-[^/]*\.js$/,route=>hold?waits.push(route):route.abort("failed"));
    await page.keyboard.press("Control+,");await expect(modal(page)).toHaveAttribute("data-tb-state","opening");await expect(search(page)).toBeFocused();await page.keyboard.type("clo");await expect(search(page)).toHaveValue("clo");
    hold=false;for(const route of waits)await route.abort("failed");await expect(hook(modal(page),"part.failed").first()).toBeVisible();await expect(modal(page)).toHaveAttribute("data-tb-state","failed");await expect(hook(page,"error.screen")).toHaveCount(0);
    await page.keyboard.press("Escape");await page.keyboard.press("Escape");await expect(modal(page)).toHaveCount(0);await expect(input(page)).toBeFocused();
  });
});
