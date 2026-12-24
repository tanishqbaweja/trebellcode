import { test, expect } from "@playwright/test";
import { hook } from "./helpers.js";

// The parts every section of Settings is made of (09-settings), on the gallery's page of them, where a sample setting stands for each kind of
// control. The page's settings are this test's own: a save is answered as the server answers one, with every setting.
const row=(page,name)=>page.locator(`[data-tb="settings.row"][data-tb-setting="sample.${name}"]`),control=(page,name)=>hook(row(page,name),"settings.control").first();

async function open(page,settings={}){
  let saved=settings;const posts=[];
  await page.route(/\/api\/settings$/,route=>{if(route.request().method()==="POST"){const patch=route.request().postDataJSON();posts.push(patch);saved={...saved,...patch}}return route.fulfill({json:saved})});
  await page.goto("/next/gallery/settings");await expect(row(page,"days")).toHaveAttribute("data-tb-state",/^(as-came|changed)$/);
  return {posts,saved:()=>saved};
}

test("SETTINGS-SAVE-01, SETTINGS-ROW-01: a number is saved on Enter or as its field is left, never at a key, whole and within its limits, and an empty field means none",async({page})=>{
  const {posts}=await open(page,{sampleDays:30});const days=control(page,"days"),count=control(page,"count");await expect(days).toHaveValue("30");await expect(row(page,"days")).toHaveAttribute("data-tb-state","changed");
  await days.fill("99999");await page.waitForTimeout(150);expect(posts).toEqual([]);await days.press("Enter");await expect(days).toHaveValue("3650");await expect(days).toBeFocused();
  await days.fill("2.7");await page.keyboard.press("Tab");await expect(days).toHaveValue("2");
  for(const none of ["-5","0",""]){await days.fill("7");await days.press("Enter");await expect(days).toHaveValue("7");await days.fill(none);await days.press("Enter");await expect(days).toHaveValue("")}
  await expect(days).toHaveAttribute("placeholder","Never");await expect(row(page,"days")).toHaveAttribute("data-tb-state","as-came");
  expect(posts.map(post=>post.sampleDays)).toEqual([3650,2,7,null,7,null,7,null]);
  // A field that may not be empty takes its least number for one below it, and no number for none.
  await count.fill("1");await count.press("Enter");await expect(count).toHaveValue("3");await count.fill("");await expect(hook(row(page,"count"),"settings.wrong")).toHaveText("Write a number.");expect(posts.at(-1)).toEqual({sampleCount:3});
});

test("SETTINGS-SAVE-01, SETTINGS-WINDOW-01 d: what cannot be used stays in its field with what is wrong until the field is left, and Escape brings the saved value back",async({page})=>{
  const {posts}=await open(page,{sampleDays:30});const days=control(page,"days"),wrong=hook(row(page,"days"),"settings.wrong");
  await days.fill("3x");await expect(wrong).toHaveText("Write a number.");await expect(days).toHaveAttribute("aria-invalid","true");expect(await days.evaluate(el=>el.getAttribute("aria-describedby").split(" ").map(id=>document.getElementById(id)?.textContent))).toEqual(["What this sample setting does.","Write a number."]);
  await days.press("Enter");await expect(days).toHaveValue("3x");await days.press("Escape");await expect(days).toHaveValue("30");await expect(wrong).toHaveCount(0);await expect(days).toBeFocused();
  await days.fill("3x");await page.keyboard.press("Tab");await expect(days).toHaveValue("30");expect(posts).toEqual([]);
});

test("SETTINGS-SAVE-01: a text is saved without the spaces around it, one of several lines keeps Enter for itself, and one finished as its page goes is saved too",async({page})=>{
  const {posts,saved}=await open(page);const line=control(page,"line"),lines=control(page,"lines");
  await line.fill("  Say what changed  ");await line.press("Enter");await expect(line).toHaveValue("Say what changed");
  await lines.fill("First");await lines.press("Enter");await page.keyboard.type("Second");expect(posts).toHaveLength(1);
  await page.evaluate(()=>{history.pushState(null,"","/next/gallery");window.dispatchEvent(new PopStateEvent("popstate"))});await expect(hook(page,"gallery")).toBeVisible();
  await expect.poll(()=>saved()).toEqual({sampleLine:"Say what changed",sampleLines:"First\nSecond"});
});

test("SETTINGS-ROW-01 a: a setting something else rules out stays in its place with the reason as its description, the keyboard reaches it and a press changes nothing, until what ruled it out is gone",async({page})=>{
  const {posts}=await open(page);const off=row(page,"off"),picked=control(page,"off");await expect(off).toHaveAttribute("data-tb-state","off");await expect(hook(off,"settings.offReason")).toHaveText("Switch on A switch first.");await expect(row(page,"with")).toHaveCount(0);
  await control(page,"switch").focus();await page.keyboard.press("Tab");await expect(picked).toBeFocused();await expect(picked).toHaveAttribute("aria-disabled","true");
  expect(await off.getByRole("radiogroup").evaluate(el=>el.getAttribute("aria-describedby").split(" ").map(id=>document.getElementById(id)?.textContent))).toEqual(["What this sample setting does.","Switch on A switch first."]);
  await page.keyboard.press("ArrowRight");await page.keyboard.press("Enter");await page.waitForTimeout(100);expect(posts).toEqual([]);
  await control(page,"switch").click();await expect(off).toHaveAttribute("data-tb-state","as-came");await expect(row(page,"with")).toBeVisible();await expect(hook(off,"settings.offReason")).toHaveCount(0);
  await off.getByRole("radio",{name:"At 90%"}).click();await expect(off).toHaveAttribute("data-tb-state","changed");expect(posts).toEqual([{sampleSwitch:true},{sampleOff:"90"}]);
});

test("SETTINGS-ROW-01: a control of its own is named by its row, and what it changed counts in the fold",async({page})=>{
  await open(page);const more=hook(page,"settings.more").first();await expect(more).toHaveText("More");await more.click();
  await page.getByRole("button",{name:"A control of its own"}).click();await expect(more).toHaveText("More, 1 changed");await expect(row(page,"own")).toHaveAttribute("data-tb-state","changed");
});
