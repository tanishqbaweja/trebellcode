import { test, expect } from "@playwright/test";
import { hook } from "./helpers.js";
import { bars, DAY, figure, modal, model, part, pick, RAN, turn, usageApp, usd, used } from "./usage-page.js";

// How far the records of Usage go back and clearing them (10-usage USAGE-HISTORY-01), and the list in Settings of the models that count as another (19-providers
// PROVIDER-SAME-01). The page, its settings and its records are the GUI server's own.
const clear=page=>hook(page,"usage.clear"),ask=page=>hook(page,"dialog.clearUsage"),records=page=>part(page,"records");
const OLD=[{...RAN.codex,usage:used(1000),at:Date.now()-20*DAY},{...RAN.claude,usage:used(10,20),cost:usd(2),at:Date.now()-400*DAY}];

test("USAGE-HISTORY-01 b, P-184, LEDGER-USAGE-14: Records says since when there are some and how long they stay, and Clear records, which is there also when the time picked has none, asks with their number and takes them all",async({page})=>{
  await usageApp(page,async({start,open,of,ask:asks})=>{
    await start();await open();await pick(page,"time","7d");await expect(figure(page,"turns").locator("dd").first()).toHaveText("0");const since=await page.evaluate(at=>new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",year:"numeric"}).format(at),OLD[1].at);await expect(records(page)).toContainText(`Trebell Code has records since ${since}. They are kept for good.`);await expect(hook(page,"usage.records")).toHaveAttribute("data-tb-count","2");
    await clear(page).click();await expect(ask(page)).toContainText("Clear all 2 usage records?");await expect(ask(page)).toContainText("They go for every time and every place, and cannot be brought back. What your accounts say of their limits stays.");await expect(hook(ask(page),"dialog.cancel")).toBeFocused();await page.keyboard.press("Escape");await expect(ask(page)).toHaveCount(0);await expect(modal(page)).toBeVisible();await expect(clear(page)).toBeFocused();expect(of("DELETE /api/usage")).toBe(0);
    await page.keyboard.press("Enter");await hook(ask(page),"dialog.confirm").click();await expect(records(page)).toContainText("There are no records yet.");await expect(clear(page)).toHaveCount(0);await expect(hook(part(page,"used"),"usage.none")).toHaveText("What your agents use stands here after their first turn.");expect((await asks("/api/usage")).body.records??[]).toEqual([]);expect(of("DELETE /api/usage")).toBe(1);
  },{records:OLD});
  // How long they are kept is Storage's, which opens in the place of Usage.
  await usageApp(page,async({start,open})=>{
    await start();await open();await expect(records(page)).toContainText("They are kept for 90 days.");await hook(page,"usage.keepChange").click();await expect(modal(page)).toHaveCount(0);const keep=page.locator('[data-tb="settings.row"][data-tb-setting="storage.usage"]');await expect(keep).toHaveAttribute("data-tb-marked","true");await expect(keep.getByRole("radio",{name:"90 days"})).toBeFocused();
  },{records:OLD.slice(0,1),settings:{usageKeepDays:90}});
});

test("USAGE-HISTORY-01 c and d, LEDGER-USAGE-14, LEDGER-USAGE-21: once the server says they are cleared nothing of before stands there, also when the read after it fails, and a clearing that fails changes nothing and says why",async({page})=>{
  await usageApp(page,async({start,open})=>{
    await start();await open();await page.route("**/api/usage",route=>route.request().method()==="DELETE"?route.fulfill({status:500,json:{error:"the usage file is read-only"}}):route.continue());await clear(page).click();await hook(ask(page),"dialog.confirm").click();
    const failed=hook(records(page),"settings.error");await expect(failed).toHaveText("Could not clear the records. the usage file is read-only");await expect(clear(page)).toHaveAttribute("data-tb-state","failed");await expect(figure(page,"turns").locator("dd").first()).toHaveText("2");await expect(hook(page,"usage.turn")).toHaveCount(2);await page.unroute("**/api/usage");
    for(const path of ["**/api/usage/summary*","**/api/usage/turns*"])await page.route(path,route=>route.fulfill({status:500,json:{error:"The database is locked."}}));await clear(page).click();await hook(ask(page),"dialog.confirm").click();await expect(hook(page,"usage.turn")).toHaveCount(0);await expect(hook(page,"usage.model")).toHaveCount(0);await expect(bars(page)).toHaveCount(0);await expect(failed).toHaveCount(0);
    await expect(hook(modal(page),"settings.readFailed")).toHaveCount(2);await expect(hook(part(page,"used"),"settings.readFailed")).toContainText("Could not read what you used. The database is locked.");await expect(modal(page)).not.toContainText("$2.00");
  },{records:[OLD[0],{...OLD[1],at:Date.now()-2*DAY}]});
});

test("PROVIDER-SAME-01, SETTINGS-LIST-01 c, P-264: Settings adds a model that counts as another or as nothing, changes and removes it with Undo, and offers no chain",async({page})=>{
  const row=page.locator('[data-tb="settings.row"][data-tb-setting="models.countAs"]'),entry=key=>row.locator(`[data-tb="settings.entry"][data-tb-entry="${key}"]`),field=name=>row.locator(`[data-tb="models.countAsPick"][data-tb-field="${name}"]`),option=value=>page.locator(`[data-tb="settings.option"][data-tb-value="${value}"]`),options=()=>hook(page,"settings.option").evaluateAll(all=>all.map(each=>each.dataset.tbValue));
  const PREVIEW="codex::gpt-6-luna-preview",LUNA="codex::gpt-6-luna",TEST="native:openai:test-model";
  await usageApp(page,async({start,open,settings})=>{
    const held=async()=>((await settings()).modelsCountAs??[]).map(({model:id,as})=>[id,as]);await start();await page.keyboard.press("Control+,");await page.locator('[data-tb="settings.section"][data-tb-section="models"]').click();await hook(page,"settings.more").click();
    await expect(row).toContainText("What ran on a preview or under another name is added to the model you know it by. A model can also be left out of the totals.");await expect(hook(row,"settings.empty")).toHaveText("Every model counts for itself.");await hook(row,"settings.add").click();await expect(field("model")).toBeFocused();await expect(field("as")).toHaveCount(0);await expect(hook(row,"settings.formSave")).toHaveAttribute("aria-disabled","true");
    await page.keyboard.press("Enter");expect((await options()).sort()).toEqual([LUNA,PREVIEW,TEST].sort());await option(PREVIEW).click();await field("as").click();const offered=await options();expect(offered[0]).toBe("gpt-6-luna");expect(offered.at(-1)).toBe("");expect(offered).not.toContain("test-model");await option("gpt-6-luna").click();await hook(row,"settings.formSave").click();
    await expect(entry(PREVIEW)).toHaveAttribute("data-tb-state","counts-as");await expect(entry(PREVIEW).locator("> button").first()).toHaveText("gpt-6-luna-previewCodexCounts as GPT-6 Luna");expect(await held()).toEqual([["gpt-6-luna-preview","gpt-6-luna"]]);
    // The one others count as cannot count as another itself, and says who does.
    await hook(row,"settings.add").click();await field("model").click();expect(await options()).not.toContain(PREVIEW);await option(LUNA).click();await expect(field("as")).toHaveCount(0);await expect(hook(row,"settings.fieldError")).toHaveText("gpt-6-luna-preview counts as this model already.");await expect(hook(row,"settings.formSave")).toHaveAttribute("aria-disabled","true");
    await field("model").click();await option(TEST).click();await field("as").click();await option("").click();await hook(row,"settings.formSave").click();await expect(entry(TEST)).toContainText("Not counted");await expect(entry(TEST)).toHaveAttribute("data-tb-state","left-out");
    // A press opens an entry to change it, and Remove takes one away with Undo.
    await entry(TEST).locator("> button").first().click();await expect(field("model")).toHaveCount(0);await field("as").click();await option("gpt-6-luna").click();await hook(row,"settings.formSave").click();await expect(entry(TEST)).toContainText("Counts as GPT-6 Luna");await hook(entry(PREVIEW),"settings.remove").focus();await page.keyboard.press("Enter");await expect(entry(PREVIEW)).toHaveCount(0);await expect(entry(TEST).locator("> button").first()).toBeFocused();
    const toast=hook(page,"toast.undo");await expect(toast).toContainText("It counts for itself again");await hook(toast,"toast.undoButton").click();await expect(entry(PREVIEW)).toBeVisible();expect((await held()).sort()).toEqual([["gpt-6-luna-preview","gpt-6-luna"],["test-model","gpt-6-luna"]]);
    await page.keyboard.press("Escape");await expect(hook(page,"modal.settings")).toHaveCount(0);await open();await expect(model(page,PREVIEW)).toHaveCount(0);await expect(model(page,LUNA)).toContainText("2 turns");await expect(turn(page,"t2")).toBeVisible();
  },{records:[{...RAN.codex,usage:used(1000)},{...RAN.codex,model:"gpt-6-luna-preview",usage:used(1000)},{...RAN.native,model:"test-model",usage:used(1000)}]});
});
