import { test, expect } from "@playwright/test";
import { hook } from "./helpers.js";
import { bars, chartName, DAY, figure, HOUR, modal, pick, RAN, usageApp, usd, used } from "./usage-page.js";

// The chart of Usage and its numbers (10-usage USAGE-CHART-01): what each bar holds, who is in it, how it reads by the pointer, the keyboard and as a
// table, and the colours of the harnesses. The page and its records are the GUI server's own.
const chart=page=>hook(page,"usage.chart"),tip=page=>hook(page,"tooltip"),numbers=page=>hook(page,"usage.numbers"),line=(page,what)=>page.locator(`[data-tb="usage.chartLine"][data-tb-says="${what}"]`);
const partsOf=bar=>bar.locator('[data-tb="usage.barPart"]').evaluateAll(all=>all.map(each=>each.dataset.tbHarness).reverse()),drawn=page=>bars(page).evaluateAll(all=>all.filter(each=>each.children.length>0).length);
const cells=page=>modal(page).locator("table").first().locator("tr").evaluateAll(rows=>rows.map(row=>[...row.children].map(cell=>cell.textContent)));
// Three harnesses today: $2.00 by the harness's word, $1.00 and $0.50 by prices, and one turn with none.
const LUNA=dollars=>used(dollars*10_000_000),TODAY=[{...RAN.claude,usage:used(10,20),cost:usd(2)},{...RAN.native,usage:LUNA(.5)},{...RAN.codex,usage:LUNA(1)},{...RAN.glm,usage:used(4000)}];

test("USAGE-CHART-01 a, P-221, P-313: a bar has a part for each harness in their usual order from its foot, and its tooltip and its row in the table name the day, the sum and each harness with the same amounts",async({page})=>{
  await usageApp(page,async({start,open})=>{
    await start();await open();await expect(chart(page)).toHaveAttribute("data-tb-by","day");await expect(bars(page)).toHaveCount(30);await expect(modal(page).getByRole("heading",{name:"By the day"})).toBeVisible();await expect(hook(page,"usage.chartName")).toHaveText(["Trebell Native","Codex","Claude Code"]);
    const today=bars(page).last();expect(await partsOf(today)).toEqual(["native","codex","claude"]);const boxes=await today.locator("i").evaluateAll(all=>all.map(each=>{const {top,bottom,height,width}=each.getBoundingClientRect();return {top,bottom,height,width}}));
    // Claude's 2 dollars at the top, 2 px over Codex's 1, and that over Native's half. The scale ends at $4.00.
    expect(new Set(boxes.map(({width})=>width)).size).toBe(1);expect(boxes[0].width).toBeGreaterThan(20);expect(boxes[0].width).toBeLessThanOrEqual(24);expect([boxes[1].top-boxes[0].bottom,boxes[2].top-boxes[1].bottom]).toEqual([2,2]);expect(boxes[2].bottom-boxes[0].top).toBe(140);expect(boxes.map(({height})=>height)).toEqual([78,39,19]);await expect(hook(page,"usage.mark")).toHaveText(["$0.00","$2.00","$4.00"]);
    await today.hover();const day=await today.getAttribute("aria-label");await expect(tip(page)).toHaveText(`${day}About $3.50$2.00Claude CodeAbout $1.00CodexAbout $0.50Trebell Native`);await expect(line(page,"noPrice")).toHaveText("1 turn without a price is not in the bars.");
    await page.mouse.move(3,3);await expect(tip(page)).toHaveCount(0);await numbers(page).click();await expect(numbers(page)).toHaveAttribute("aria-expanded","true");expect(await cells(page)).toEqual([["When","Trebell Native","Codex","Claude Code","Together"],[day,"About $0.50","About $1.00","$2.00","About $3.50"]]);
    // By tokens every turn is in it.
    await pick(page,"unit","tokens");await expect(line(page,"noPrice")).toHaveCount(0);await expect(chart(page)).toHaveAttribute("data-tb-unit","tokens");expect((await cells(page))[1].slice(1)).toEqual(["5.0M","10.0M","30","15.0M"]);await today.hover();await expect(tip(page)).toContainText("15.0M");
  },{records:TODAY});
});

test("USAGE-CHART-01 b: a harness that is taken out leaves its parts and its column, the others keep their colours and the figures count it on, also after a reload, and with none left the chart says so",async({page})=>{
  await usageApp(page,async({start,open})=>{
    await start();await open();const colour=harness=>bars(page).last().locator(`[data-tb-harness="${harness}"]`).evaluate(each=>getComputedStyle(each).backgroundColor),before=[await colour("native"),await colour("claude")],turns=figure(page,"turns").locator("dd").first();await numbers(page).click();
    await chartName(page,"codex").click();const gone=async()=>{await expect(chartName(page,"codex")).toHaveAttribute("aria-pressed","false");expect(await partsOf(bars(page).last())).toEqual(["native","claude"]);expect((await cells(page))[0]).toEqual(["When","Trebell Native","Claude Code","Together"]);await expect(line(page,"hidden")).toHaveText("Hidden here: Codex. The figures above count them too.")};
    await gone();expect([await colour("native"),await colour("claude")]).toEqual(before);await expect(turns).toHaveText("4");await page.reload();await expect(hook(page,"composer.input")).toBeVisible();await open();await gone();
    for(const harness of ["native","claude"])await chartName(page,harness).click();await expect(chart(page)).toHaveText("Every harness is hidden here.");await expect(numbers(page)).toHaveCount(0);await expect(line(page,"hidden")).toHaveText("Hidden here: Trebell Native, Codex, Claude Code. The figures above count them too.");
    await chartName(page,"codex").click();expect(await partsOf(bars(page).last())).toEqual(["codex"]);
  },{records:TODAY});
});

test("USAGE-CHART-01 c: the last 24 hours are bars of whole hours, the running one last",async({page})=>{
  await usageApp(page,async({start,open})=>{
    await start();await open();await pick(page,"time","24h");await expect(chart(page)).toHaveAttribute("data-tb-by","hour");await expect(modal(page).getByRole("heading",{name:"By the hour"})).toBeVisible();const hour=await page.evaluate(()=>new Date().setMinutes(0,0,0)),starts=await bars(page).evaluateAll(all=>all.map(each=>Number(each.dataset.tbStart)));
    expect([starts.length,starts[0],starts.at(-1)]).toEqual([24,hour-23*HOUR,hour]);expect(await drawn(page)).toBe(1);await bars(page).last().hover();await expect(tip(page)).toContainText(await page.evaluate(at=>new Intl.DateTimeFormat("en-US",{timeStyle:"short"}).format(at),hour));
  },{records:TODAY});
});

test("USAGE-CHART-01 e: a year is 365 bars of 2 px in the window at its widest, and in a window of 700 px it is added up by the week, in the table too",async({page})=>{
  await usageApp(page,async({start,open})=>{
    await start();await open();await pick(page,"time","1y");await expect(bars(page)).toHaveCount(365);await expect(chart(page)).toHaveAttribute("data-tb-by","day");expect(await bars(page).last().locator("i").evaluate(each=>each.getBoundingClientRect().width)).toBe(2);const plot=await chart(page).boundingBox(),first=await bars(page).first().boundingBox();expect(first.x).toBeGreaterThan(plot.x+50);
    await page.setViewportSize({width:700,height:900});await expect(chart(page)).toHaveAttribute("data-tb-by","week");await expect(bars(page)).toHaveCount(53);await expect(modal(page).getByRole("heading",{name:"By the week"})).toBeVisible();expect(await bars(page).last().locator("i").evaluate(each=>each.getBoundingClientRect().width)).toBeGreaterThanOrEqual(6);
    await numbers(page).click();const rows=await cells(page);expect(rows).toHaveLength(4);expect(rows.slice(1).map(row=>row.at(-1))).toEqual(["About $1.00","About $2.00","About $1.00"]);expect(rows[2][0]).toMatch(/^\w+ \d+\s?–\s?(\w+ )?\d+/);
  },{records:[0,100,100,300].map(back=>({...RAN.codex,usage:LUNA(1),at:Date.now()-back*DAY}))});
});

test("USAGE-CHART-01 f: a day whose turns have no price has no bar by cost and a line that counts them, and one by tokens",async({page})=>{
  await usageApp(page,async({start,open})=>{
    await start();await open();expect(await drawn(page)).toBe(1);await expect(line(page,"noPrice")).toHaveText("2 turns without a price are not in the bars.");await numbers(page).click();expect((await cells(page)).slice(1).map(row=>row.slice(1))).toEqual([["About $1.00","","About $1.00"],["","No price","No price"]]);
    await pick(page,"unit","tokens");expect(await drawn(page)).toBe(2);await expect(line(page,"noPrice")).toHaveCount(0);
  },{records:[{...RAN.codex,usage:LUNA(1)},...[0,1].map(at=>({...RAN.cursor,usage:used(9000),turnId:`c${at}`,at:Date.now()-3*DAY}))]});
});

test("USAGE-CHART-01 g, COMPONENT-TIP-01: the chart is one stop for Tab at its newest bar, the arrows, Home and End go through it with the tooltip, and Escape takes that away before it closes Usage",async({page})=>{
  await usageApp(page,async({start,open})=>{
    await start();await open();await chartName(page,"claude").focus();await page.keyboard.press("Tab");await expect(bars(page).last()).toBeFocused();await expect(tip(page)).toContainText("$2.00");const at=()=>bars(page).evaluateAll(all=>all.findIndex(each=>each===document.activeElement));
    await page.keyboard.press("ArrowLeft");await page.keyboard.press("ArrowLeft");expect(await at()).toBe(27);await expect(tip(page)).toBeVisible();const bar=bars(page).nth(27);expect(await bar.getAttribute("aria-describedby")).toBe(await tip(page).getAttribute("id"));expect(await tip(page).textContent()).toContain(await bar.getAttribute("aria-label"));
    for(const [press,to] of [["Home",0],["ArrowLeft",0],["ArrowRight",1],["End",29]]){await page.keyboard.press(press);expect(await at()).toBe(to)}await page.keyboard.press("Home");await page.keyboard.press("Escape");await expect(tip(page)).toHaveCount(0);await expect(modal(page)).toBeVisible();
    // The next stop is after the chart, and coming back leads to the newest bar again.
    await page.keyboard.press("Tab");await expect(numbers(page)).toBeFocused();await page.keyboard.press("Shift+Tab");expect(await at()).toBe(29);await page.keyboard.press("Escape");await page.keyboard.press("Escape");await expect(modal(page)).toHaveCount(0);
  },{records:TODAY});
});

test("USAGE-WINDOW-01, SETTINGS-PRIVATE-01: while private details are covered every sum of money in Usage has its bar, on the chart's scale too",async({page})=>{
  await usageApp(page,async({start,open})=>{
    await start();await open();await numbers(page).click();await expect(page.locator("html")).toHaveAttribute("data-tb-private","true");
    const bare=()=>page.evaluate(()=>{
      const covered=[...CSS.highlights.get("tb-cover")??[]],within=(node,at)=>covered.some(range=>{const each=document.createRange();each.setStart(range.startContainer,range.startOffset);each.setEnd(range.endContainer,range.endOffset);return each.isPointInRange(node,at)}),found=[];
      const texts=document.createTreeWalker(document.querySelector('[data-tb="modal.usage"]'),NodeFilter.SHOW_TEXT);for(let node=texts.nextNode();node;node=texts.nextNode())for(const {index,0:sum} of node.data.matchAll(/\$[\d.,]+/g))if(!within(node,index+1))found.push(sum);return found;
    });
    await expect.poll(bare).toEqual([]);expect(await modal(page).getByText(/\$\d/).count()).toBeGreaterThan(10);await bars(page).last().hover();await expect(tip(page)).toBeVisible();await expect.poll(bare).toEqual([]);
  },{records:TODAY,settings:{nextUi:{coverPrivate:true}}});
});
