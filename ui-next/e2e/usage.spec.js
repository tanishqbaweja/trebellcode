import { test, expect } from "@playwright/test";
import { nextHello, openWindow } from "../../tests/fixtures/next-window.mjs";
import { hook } from "./helpers.js";
import { bars, chartName, DAY, figure, modal, part, pick, RAN, says, turn, usageApp, usd, used } from "./usage-page.js";

// Usage, its window and what the turns used and cost (10-usage USAGE-WINDOW-01, USAGE-USED-01, USAGE-SAVED-01, 01-layout LAYOUT-MODAL-01). The page and its
// records are the GUI server's own. The chart and the lists have specs of their own.
const name=page=>modal(page).locator("h2"),refresh=page=>hook(page,"settings.refresh"),input=page=>hook(page,"composer.input"),state=(page,id)=>expect(part(page,id)),offered=page=>page.getByRole("menuitemradio");
const SUMS="**/api/usage/summary*",TURNS="**/api/usage/turns*";
// A Claude Code turn that a plan covers, one of Trebell Native at a public price, and one no price is known of.
const THREE=[{...RAN.claude,usage:used(6,800,30_000,2000),cost:usd(9.1)},{...RAN.native,usage:used(8_000_000,5_000_000)},{...RAN.glm,usage:used(1000,100)}];

test("USAGE-WINDOW-01, LAYOUT-MODAL-01 a, SIDEBAR-FOOTER-01 c, PALETTE-RUN-01: the sidebar, the palette and /usage open Usage with the keyboard on its name, Tab goes to Refresh, and Escape, the close button and a press outside give it back",async({page})=>{
  await usageApp(page,async({start})=>{
    await start();const closed=async()=>{await expect(modal(page)).toHaveCount(0)};
    await hook(page,"sidebar.usage").click();await expect(name(page)).toBeFocused();await expect(name(page)).toHaveText("Usage");await expect(modal(page)).toHaveAttribute("data-tb-state","open");await state(page,"used").toHaveAttribute("data-tb-state","read");
    expect(await modal(page).getByRole("heading",{level:3}).allTextContents()).toEqual(["What is left","What you used","The latest turns","Records"]);await page.keyboard.press("Tab");await expect(refresh(page)).toBeFocused();await page.keyboard.press("Escape");await closed();await expect(hook(page,"sidebar.usage")).toBeFocused();
    // Page Down scrolls from the window's name.
    await page.keyboard.press("Enter");await expect(name(page)).toBeFocused();await state(page,"used").toHaveAttribute("data-tb-state","read");await page.keyboard.press("PageDown");await expect.poll(()=>name(page).evaluate(each=>each.closest("header").parentElement.scrollTop)).toBeGreaterThan(200);await expect(refresh(page)).toBeInViewport();await hook(page,"modal.close").click();await closed();
    await input(page).fill("Leave me here");await page.keyboard.press("Control+k");await hook(page,"palette.field").fill("usage");await page.keyboard.press("Enter");await expect(name(page)).toBeFocused();await page.mouse.click(6,6);await closed();await expect(input(page)).toBeFocused();await expect(input(page)).toHaveValue("Leave me here");
    await input(page).fill("/usa");await page.keyboard.press("Tab");await expect(input(page)).toHaveValue("/usage");await page.keyboard.press("Enter");await expect(name(page)).toBeFocused();await page.keyboard.press("Escape");await closed();await expect(input(page)).toBeFocused();await expect(input(page)).toHaveValue("");
    // Settings and Usage are never open together.
    await page.keyboard.press("Control+,");await expect(hook(page,"modal.settings")).toBeVisible();await page.locator('[data-tb="settings.section"][data-tb-section="storage"]').click();await page.locator('[data-tb="storage.held"][data-tb-what="usage"]').getByRole("button",{name:"Usage"}).click();
    await expect(hook(page,"modal.settings")).toHaveCount(0);await expect(part(page,"records")).toBeInViewport();await expect(part(page,"records")).toHaveAttribute("data-tb-marked","true");await expect(part(page,"records").getByRole("heading")).toBeFocused();await expect(part(page,"records")).not.toHaveAttribute("data-tb-marked",/./,{timeout:4000});
  },{records:THREE});
});

test("USAGE-WINDOW-01, LAYOUT-ERROR-03, PERF-BUDGET-02: the window and its headings are there before its code, which says so in its place when it cannot be had",async({page})=>{
  await usageApp(page,async({start})=>{
    let release;await page.route(/\/assets\/UsageBody-[^/]*\.js$/,route=>{release=how=>how==="fail"?route.abort("failed"):route.continue()});await start();await hook(page,"sidebar.usage").click();
    await expect(modal(page)).toHaveAttribute("data-tb-state","opening");await expect(name(page)).toBeFocused();expect(await modal(page).getByRole("heading",{level:3}).allTextContents()).toEqual(["What is left","What you used","The latest turns","Records"]);await expect(hook(page,"modal.close")).toBeVisible();
    await expect.poll(()=>typeof release).toBe("function");release("fail");await expect(modal(page)).toHaveAttribute("data-tb-state","failed");await expect(hook(modal(page),"part.failed")).toContainText("This part of Trebell could not load.");await page.keyboard.press("Escape");await expect(modal(page)).toHaveCount(0);
  });
});

test("USAGE-USED-01 a, LEDGER-USAGE-13, LEDGER-USAGE-16: until the first answer no figure stands there and nothing says that there is none, before the first turn ever the part says so, and with none in the time picked all of it reads 0",async({page})=>{
  await usageApp(page,async({start})=>{
    let release;await page.route(SUMS,route=>{release=()=>route.continue()});await start();await hook(page,"sidebar.usage").click();await state(page,"used").toHaveAttribute("data-tb-state","reading");await expect(hook(part(page,"used"),"settings.reading")).toHaveText("Reading what you used");
    await state(page,"turns").toHaveAttribute("data-tb-state","read");await expect(hook(page,"usage.figure")).toHaveCount(0);await expect(hook(part(page,"used"),"usage.none")).toHaveCount(0);await expect(hook(page,"settings.readAt")).toHaveCount(0);release();await page.unroute(SUMS);
    await expect(hook(part(page,"used"),"usage.none")).toHaveText("What your agents use stands here after their first turn.");await expect(hook(page,"usage.time")).toHaveCount(0);await expect(part(page,"records")).toContainText("There are no records yet.");await expect(hook(page,"usage.clear")).toHaveCount(0);await expect(hook(page,"settings.readAt")).toBeVisible();
  });
  await usageApp(page,async({start,open})=>{
    await start();await open();await expect(hook(page,"usage.figure").locator("dd:first-of-type")).toHaveText(["$0.00","0","0","0","0","0"]);await expect(hook(page,"usage.none")).toHaveText(["No turns in this time.","No turns in this time.","No turns in this time."]);await expect(hook(page,"usage.figureLine")).toHaveCount(0);
    await pick(page,"time","90d");await expect(figure(page,"turns").locator("dd").first()).toHaveText("1");await expect(hook(page,"usage.none")).toHaveCount(0);
  },{records:[{...RAN.codex,usage:used(1000),at:Date.now()-40*DAY}]});
});

test("USAGE-USED-01 c, d and e, USAGE-SAVED-01, P-191, P-263, LEDGER-USAGE-11: the six figures say what was used and what it cost, with what plans cover, what stored input saved and who has no price, and Set a price leads there",async({page})=>{
  await usageApp(page,async({start,open})=>{
    await start();await open();const reads=async id=>figure(page,id).locator("dt,dd").allTextContents();
    expect(await reads("cost")).toEqual(["Cost","About $12.40","Your plans cover $9.10 of it.","1 turn has no price: glm-5.3 Set a price"]);expect(await reads("tokens")).toEqual(["Tokens","13.0M"]);expect(await reads("newInput")).toEqual(["New input","8.0M","2.0k of it kept for later requests"]);
    expect(await reads("stored")).toEqual(["Stored input","30.0k","It saved about $0.11."]);await expect(says(page,"saved")).toHaveAttribute("data-tb-state","saved");expect(await reads("output")).toEqual(["Output","5.0M","Claude Code does not say how much of it was thinking."]);expect(await reads("turns")).toEqual(["Turns","3"]);
    await hook(says(page,"noPrice"),"models.setPrice").click();await expect(modal(page)).toHaveCount(0);const glm=page.locator('[data-tb="settings.entry"][data-tb-entry="native:hcnsec:glm-5.3"]');await expect(glm.locator('[data-tb="models.priceField"][data-tb-field="newInput"]')).toBeFocused();
    await page.keyboard.type("0.6");await page.keyboard.press("Enter");await expect(glm).toHaveAttribute("data-tb-state","yours");await page.keyboard.press("Escape");await expect(hook(page,"modal.settings")).toHaveCount(0);await open();await expect(says(page,"noPrice")).toHaveCount(0);await expect(says(page,"plans")).toBeVisible();
  },{records:THREE});
});

test("USAGE-USED-01 f, LEDGER-USAGE-6, LEDGER-USAGE-21: the places come with the sums, one that was removed goes by its last name, and a read that fails keeps them all",async({page})=>{
  await usageApp(page,async({start,open})=>{
    await start();await open();const place=hook(page,"usage.place"),turns=figure(page,"turns").locator("dd").first();await expect(place).toHaveText("Everywhere");await expect(turns).toHaveText("4");await place.click();await expect(offered(page)).toHaveText(["Everywhere","This computer","Ubuntu"]);
    await page.locator('[data-tb="settings.option"][data-tb-value="wsl-1"]').click();await expect(place).toBeFocused();await expect(place).toHaveText("Ubuntu");await expect(turns).toHaveText("1");await expect(turn(page,"there")).toContainText("Ubuntu");await expect(hook(page,"usage.turn")).toHaveCount(1);
    await page.route(SUMS,route=>route.fulfill({status:500,json:{error:"The database is locked."}}));await pick(page,"place","local");await expect(hook(part(page,"used"),"settings.readFailed")).toContainText("Could not read what you used. The database is locked.");await place.click();await expect(offered(page)).toHaveText(["Everywhere","This computer","Ubuntu"]);await page.keyboard.press("Escape");await expect(place).toBeFocused();
    await page.unroute(SUMS);await hook(part(page,"used"),"settings.retry").click();await expect(turns).toHaveText("3");await expect(hook(part(page,"used"),"settings.readFailed")).toHaveCount(0);
  },{records:THREE,prepare(store){store.collections.keepNote("placeName:wsl-1","Ubuntu");store.recordUsage({...RAN.codex,turnId:"there",environmentId:"wsl-1",usage:used(1000)})}});
  // With every turn on this computer there is nothing to pick from.
  await usageApp(page,async({start,open})=>{await start();await open();await expect(hook(page,"usage.place")).toHaveCount(0);await expect(hook(page,"usage.time")).toBeVisible()},{records:THREE});
});

test("USAGE-WINDOW-01 a, P-221: Usage opens as it was left, after a close and after a reload, with the time, tokens in the place of cost and the harness that was taken out",async({page})=>{
  await usageApp(page,async({start,open})=>{
    await start();await open();await expect(hook(page,"usage.time")).toHaveAttribute("data-tb-value","30d");await expect(hook(page,"usage.unit")).toHaveAttribute("data-tb-value","cost");await pick(page,"time","7d");await pick(page,"unit","tokens");await chartName(page,"cursor").click();
    const left=async()=>{await expect(hook(page,"usage.time")).toHaveText("7 days");await expect(hook(page,"usage.unit").getByRole("radio",{name:"Tokens"})).toBeChecked();await expect(chartName(page,"cursor")).toHaveAttribute("aria-pressed","false");await expect(chartName(page,"claude")).toHaveAttribute("aria-pressed","true");expect(await name(page).evaluate(each=>each.closest("header").parentElement.scrollTop)).toBe(0)};
    await page.keyboard.press("Escape");await expect(modal(page)).toHaveCount(0);await open();await left();await page.reload();await expect(input(page)).toBeVisible();await open();await left();
    expect(await page.evaluate(()=>JSON.parse(localStorage.getItem("trebell-next:usage")))).toEqual({time:"7d",place:null,unit:"tokens",hidden:["cursor"],table:false});
  },{records:[...THREE,{...RAN.cursor,usage:used(12_000)}]});
});

test("USAGE-WINDOW-01 b and e, LEDGER-USAGE-16: each read stands and fails for itself, a failure says so once with its reason and Retry, and what was read before stays",async({page})=>{
  await usageApp(page,async({start,open})=>{
    await start();await open();await page.route(SUMS,route=>route.fulfill({status:500,json:{error:"The usage file is read-only."}}));await refresh(page).click();const failed=hook(modal(page),"settings.readFailed");await expect(failed).toHaveText("Could not read what you used. The usage file is read-only. Retry");await expect(failed).toHaveCount(1);
    await state(page,"used").toHaveAttribute("data-tb-state","failed");await state(page,"turns").toHaveAttribute("data-tb-state","read");await expect(figure(page,"cost")).toContainText("About $12.40");await expect(hook(page,"usage.turn")).toHaveCount(3);
    await page.unroute(SUMS);await page.route(TURNS,route=>route.fulfill({status:500,json:{error:"The usage file is read-only."}}));await hook(failed,"settings.retry").click();await expect(failed).toHaveCount(0);await refresh(page).click();await expect(failed).toHaveText("Could not read the latest turns. The usage file is read-only. Retry");await expect(hook(part(page,"turns"),"settings.readFailed")).toHaveCount(1);await expect(hook(page,"usage.turn")).toHaveCount(3);
  },{records:THREE});
});

test("USAGE-WINDOW-01 c, LEDGER-USAGE-18: Refresh reads each part once however it is pressed, keeps the keyboard and reads Refreshing until both have ended",async({page})=>{
  await usageApp(page,async({start,open,of})=>{
    await start();await open();const count=()=>[of("GET /api/usage/summary"),of("GET /api/usage/turns")],before=count(),more=by=>before.map(each=>each+by);let release;
    await page.route(SUMS,route=>{release=()=>route.continue()});await refresh(page).focus();await page.keyboard.press("Enter");await expect(hook(page,"settings.refreshing")).toHaveText("Refreshing");await expect(refresh(page)).toBeFocused();await expect(refresh(page)).toHaveAttribute("aria-disabled","true");await page.keyboard.press("Enter");await refresh(page).click({force:true});expect(count()).toEqual(more(1));
    release();await page.unroute(SUMS);await expect(refresh(page)).toHaveText("Refresh");await expect(refresh(page)).toBeFocused();expect(count()).toEqual(more(1));await refresh(page).dblclick();await expect(refresh(page)).not.toHaveAttribute("aria-disabled",/./);expect(count()).toEqual(more(2));
    // Enter held for a second.
    await refresh(page).focus();for(let at=0;at<20;at++){await page.keyboard.down("Enter");await page.waitForTimeout(50)}await page.keyboard.up("Enter");await expect(refresh(page)).not.toHaveAttribute("aria-disabled",/./);expect(count()).toEqual(more(3));
  },{records:THREE});
});

test("USAGE-WINDOW-01 d: of two times picked one after the other only the last one's answer lands, and until then what stands there is dimmed",async({page})=>{
  await usageApp(page,async({start,open})=>{
    await start();await open();const held=[];await page.route(SUMS,route=>{const time=new URL(route.request().url()).searchParams.get("time");held.push({time,go:()=>route.continue().catch(()=>{})})});
    await pick(page,"time","90d");await expect.poll(()=>held.length).toBe(1);await state(page,"used").toHaveAttribute("aria-busy","true");await expect(figure(page,"turns")).toContainText("3");await pick(page,"time","7d");await expect.poll(()=>held.length).toBe(2);
    held[1].go();const turns=figure(page,"turns").locator("dd").first();await expect(turns).toHaveText("2");await expect(part(page,"used")).not.toHaveAttribute("aria-busy",/./);held[0].go();await page.waitForTimeout(400);await expect(turns).toHaveText("2");expect(held.map(({time})=>time)).toEqual(["90d","7d"]);
  },{records:[...THREE.slice(0,2),{...THREE[2],at:Date.now()-12*DAY},{...THREE[1],at:Date.now()-50*DAY}]});
});

test("USAGE-WINDOW-01 f, PERF-P6, WIRE-USAGE-02: with Usage open nothing moves and no request goes out, and a turn that ends behind it stands in the figures and the latest turns by itself",async({page})=>{
  test.setTimeout(90_000);
  await usageApp(page,async({start,open,reads,send,ended,project,url})=>{
    await start();await open();await page.mouse.move(3,3);await page.waitForTimeout(1500);expect(await page.evaluate(()=>document.getAnimations().filter(each=>each.playState==="running"&&each.effect.getComputedTiming().iterations===Infinity).length)).toBe(0);
    const before=reads.length;await page.waitForTimeout(10_000);expect(reads.slice(before)).toEqual([]);
    const other=await openWindow(url.replace(/^http/,"ws")+"/api/agent/ws",nextHello());try{const {turnId}=await send(other,"m1",project,{model:"claude-opus-5-5",provider:"anthropic"});await ended(other,turnId);await expect(turn(page,turnId)).toBeVisible({timeout:3000});await expect(figure(page,"turns").locator("dd").first()).toHaveText("4")}finally{await other.close()}
  },{records:THREE,settings:{modelProvider:"anthropic"},secrets:{anthropic:"anthropic-good"}});
});

test.describe("in Nepal",()=>{
  test.use({timezoneId:"Asia/Kathmandu"});
  test("USAGE-USED-01 i, USAGE-CHART-01 d, LEDGER-USAGE-22: a turn just after midnight stands on the day the person's own clock shows, where a day begins at 18:15 in UTC",async({page})=>{
    const ahead=5.75*3_600_000,today=Math.floor((Date.now()+ahead)/DAY)*DAY-ahead,midnight=today+600_000>Date.now()?today-DAY:today;
    await usageApp(page,async({start,open})=>{
      await start();await open();await expect(bars(page)).toHaveCount(30);const all=await bars(page).evaluateAll(each=>each.map(bar=>[Number(bar.dataset.tbStart),bar.children.length]));expect(all.filter(([,parts])=>parts>0).map(([at])=>at)).toEqual([midnight]);expect(all.at(-1)[0]).toBe(today);
    },{records:[{...RAN.codex,usage:used(1_000_000),at:midnight+600_000}]});
  });
});
