import { test, expect } from "@playwright/test";
import { codexWorld } from "../../tests/fixtures/codex-world.mjs";
import { hook } from "./helpers.js";

// Shortcuts in Settings (09-settings SETTINGS-KEYS-01): every command with its keys, which are recorded by pressing them and saved one command at a
// time. The server is the GUI server's own, so what is saved is read back from it, and each shortcut is tried where it works.
const modal=page=>hook(page,"modal.settings"),input=page=>hook(page,"composer.input"),place=(page,id)=>page.locator(`[data-tb="settings.section"][data-tb-section="${id}"]`);
const command=(page,id)=>page.locator(`[data-tb="shortcuts.row"][data-tb-command="${id}"]`),keys=row=>hook(row,"shortcuts.key"),change=(row,at=0)=>keys(row).nth(at).getByRole("button").first();
const LATER={command:"fromLater",key:"F7",when:""},ACTION={command:"script.gone.run",key:"Ctrl+Alt+R",when:"projectOpen && !modalOpen"};

async function app(page,run,{settings={}}={}){
  const closes=[],posts=[];
  try{
    const w=await codexWorld(close=>closes.push(close),{},{settings});
    page.on("request",request=>{if(request.method()==="POST"&&/\/api\/(settings|shortcuts)$/.test(request.url()))posts.push([new URL(request.url()).pathname,request.postDataJSON()])});
    await page.goto(w.url()+"/next/");await expect(input(page)).toBeVisible();
    await run({...w,posts,rules:async()=>(await w.api("/api/settings")).keybindingRules});
  }finally{for(const close of closes.reverse())await close()}
}
const openShortcuts=async page=>{await page.keyboard.press("Control+,");await expect(modal(page)).toHaveAttribute("data-tb-state","open");await place(page,"shortcuts").click();await expect(command(page,"newChat")).toBeVisible()};
const leave=async page=>{await page.keyboard.press("Escape");await expect(modal(page)).toHaveCount(0)};

test("SETTINGS-KEYS-01 a and i: a key is recorded by pressing it and saved for its command alone, nothing else runs or changes meanwhile, and Escape leaves it as it was",async({page})=>{
  await app(page,async({posts,rules})=>{
    await openShortcuts(page);const pin=command(page,"threadPin"),recording=hook(page,"shortcuts.recording");await expect(pin).toContainText("Pin or unpin the thread");await expect(pin).toContainText("No key");await expect(pin).toHaveAttribute("data-tb-state","none");
    await hook(pin,"shortcuts.add").click();await expect(recording).toBeFocused();await expect(recording).toHaveText("Press the keys");await page.keyboard.down("Control");await page.keyboard.down("Alt");await expect(recording).toHaveText("Ctrl+Alt");await page.keyboard.up("Alt");await page.keyboard.up("Control");
    await page.keyboard.press("Escape");await expect(recording).toHaveCount(0);await expect(modal(page)).toBeVisible();await expect(hook(pin,"shortcuts.add")).toBeFocused();expect(posts).toEqual([]);
    // A press elsewhere ends it too.
    await hook(pin,"shortcuts.add").click();await hook(page,"shortcuts.find").click();await expect(recording).toHaveCount(0);await expect(hook(page,"shortcuts.find")).toBeFocused();expect(posts).toEqual([]);
    await hook(pin,"shortcuts.add").click();await page.keyboard.press("Control+Alt+p");await expect(keys(pin)).toHaveText(["Ctrl+Alt+P"]);await expect(pin).toHaveAttribute("data-tb-state","changed");await expect(change(pin)).toBeFocused();
    await expect.poll(()=>posts).toEqual([["/api/shortcuts",{command:"threadPin",rules:[{key:"Mod+Alt+P",when:null}]}]]);await expect.poll(rules).toEqual([LATER,ACTION,{command:"threadPin",key:"Mod+Alt+P"}]);
    await expect(hook(page,"shortcuts.kept")).toHaveText("2 shortcuts are kept for commands that are not here.");
    // It counts as changed, and is put back alone.
    await expect(hook(page,"settings.changed")).toHaveAttribute("data-tb-count","1");await hook(page,"settings.changed").click();const item=page.locator('[data-tb="settings.changedItem"][data-tb-id="shortcuts.threadPin"]');await expect(item).toContainText("Now: Ctrl+Alt+P");await expect(item).toContainText("Came as: No key");
    await hook(item,"settings.putBack").click();await expect.poll(rules).toEqual([LATER,ACTION]);expect(posts.at(-1)).toEqual(["/api/shortcuts",{command:"threadPin",rules:null}]);
  },{settings:{keybindingRules:[LATER,ACTION]}});
});

test("SETTINGS-KEYS-01 b and d, LEDGER-KEY-1: a command runs on each of its keys at once, a key another command has is told in both rows and can be taken from it, and Put back brings the command's own",async({page})=>{
  await app(page,async({rules})=>{
    await openShortcuts(page);const fresh=command(page,"newChat"),palette=command(page,"commandPalette");await expect(keys(fresh)).toHaveText(["Ctrl+N"]);await expect(hook(fresh,"shortcuts.browserKeeps")).toHaveText("Your browser keeps this key. It works in the desktop app.");
    await hook(fresh,"shortcuts.add").click();await page.keyboard.press("Control+n");await expect(hook(fresh,"shortcuts.problem")).toHaveText("This command has Ctrl+N already.");await page.keyboard.press("F2");await expect(keys(fresh)).toHaveText(["Ctrl+N","F2"]);await expect(hook(fresh,"shortcuts.plain")).toHaveText("Works outside text fields only.");
    await leave(page);for(const key of ["F2","Control+n"]){await page.goto(new URL("/next/thread/none",page.url()).href);await hook(page,"sidebar.settings").focus();await page.keyboard.press(key);await expect(page).toHaveURL(/\/next\/$/);await expect(input(page)).toBeVisible()}
    await openShortcuts(page);await change(fresh,1).click();await page.keyboard.press("Control+k");await expect(keys(fresh)).toHaveText(["Ctrl+N","Ctrl+K"]);await expect(fresh).toHaveAttribute("data-tb-state","taken");
    await expect(hook(fresh,"shortcuts.taken")).toContainText("Command palette has Ctrl+K too and runs in its place.");await expect(hook(palette,"shortcuts.takes")).toHaveText("Takes Ctrl+K from New thread.");
    await hook(fresh,"shortcuts.take").click();await expect(hook(palette,"shortcuts.key")).toHaveCount(0);await expect(palette).toContainText("No key");await expect(hook(fresh,"shortcuts.taken")).toHaveCount(0);
    await expect.poll(rules).toEqual([{command:"newChat",key:"Ctrl+N"},{command:"newChat",key:"Mod+K"},{command:"commandPalette",key:""}]);
    await hook(palette,"settings.putBack").click();await expect(keys(palette)).toHaveText(["Ctrl+K"]);await hook(fresh,"settings.putBack").click();await expect(keys(fresh)).toHaveText(["Ctrl+N"]);await expect.poll(rules).toEqual([]);
    // Its cross takes a key away, and the last one leaves the command with none.
    await hook(fresh,"shortcuts.remove").click();await expect(fresh).toContainText("No key");await expect.poll(rules).toEqual([{command:"newChat",key:""}]);await leave(page);await page.keyboard.press("Control+n");await expect(page).toHaveURL(/\/next\/$/);
  });
});

test("SETTINGS-KEYS-01 c, e and f, LEDGER-SET-24, LEDGER-KEY-8: what cannot be a shortcut or a condition is refused where it was given with what would work, and what was saved goes on",async({page})=>{
  await app(page,async({posts})=>{
    await openShortcuts(page);const side=command(page,"sidebarToggle"),settle=command(page,"threadSettle"),wrong=row=>hook(row,"settings.wrong");
    await change(side).click();await hook(page,"shortcuts.recording").evaluate(field=>field.dispatchEvent(new KeyboardEvent("keydown",{key:"@",code:"KeyQ",modifierAltGraph:true,bubbles:true,cancelable:true})));await expect(hook(side,"shortcuts.problem")).toHaveText("This types “@” on your keyboard, so it cannot be a shortcut.");await page.keyboard.press("Escape");
    await hook(side,"shortcuts.fold").click();const text=hook(side,"shortcuts.asText"),when=hook(side,"shortcuts.when");await expect(text).toHaveValue("Ctrl+B");await expect(when).toHaveValue("!modalOpen");await expect(side.locator("dl")).toContainText("threadOpen");await expect(side.locator("dl")).toContainText("A thread shows");
    await text.fill("Ctrl+Up");await text.press("Enter");await expect(wrong(side)).toHaveText("There is no key named “Up”. Use ArrowUp. Until then Ctrl+B goes on working.");await text.press("Escape");await expect(text).toHaveValue("Ctrl+B");
    await when.fill("threadOpn");await when.press("Enter");await expect(wrong(side)).toHaveText("There is no condition named “threadOpn”. Use threadOpen. Until then the saved condition is used.");await when.press("Tab");await expect(when).toHaveValue("!modalOpen");expect(posts).toEqual([]);
    await leave(page);await page.keyboard.press("Control+b");await expect(hook(page,"layout.sidebar")).toBeHidden();await page.keyboard.press("Control+b");await expect(hook(page,"layout.sidebar")).toBeVisible();
    // Written as text and with a condition of its own, it is saved once each.
    await openShortcuts(page);await hook(settle,"shortcuts.fold").click();await hook(settle,"shortcuts.asText").fill("ctrl+alt+x");await hook(settle,"shortcuts.asText").press("Enter");await expect(keys(settle)).toHaveText(["Ctrl+Alt+X"]);
    await hook(settle,"shortcuts.when").fill("threadOpen");await hook(settle,"shortcuts.when").press("Enter");await expect.poll(()=>posts.map(([,body])=>body.rules)).toEqual([[{key:"ctrl+alt+x",when:null}],[{key:"ctrl+alt+x",when:"threadOpen"}]]);
  });
});

test("SETTINGS-KEYS-01 g and h, LEDGER-SET-25, SETTINGS-SEARCH-01: a saved shortcut that cannot be used names its faults and runs nothing, and a command is found by its name, by its keys and by pressing them",async({page})=>{
  await app(page,async()=>{
    const search=hook(page,"sidebar.palette");await page.keyboard.press("Control+ArrowUp");await expect(page.locator('[data-tb-layer="palette"]')).toHaveCount(0);if(await search.count())await expect(search).not.toContainText("Ctrl+");
    await openShortcuts(page);const palette=command(page,"commandPalette");await expect(palette).toHaveAttribute("data-tb-state","broken");await expect(hook(palette,"shortcuts.problem")).toHaveText(["There is no key named “Up”. Use ArrowUp. It does not work until this is put right.","Leave the field empty to use the shortcut everywhere. It does not work until this is put right."]);
    const find=hook(page,"shortcuts.find"),shown=()=>hook(page,"shortcuts.row").evaluateAll(rows=>rows.map(row=>row.dataset.tbCommand));
    await find.fill("pin or");expect(await shown()).toEqual(["threadPin"]);await find.fill("ctrl+shift+s");expect(await shown()).toEqual(["threadSettle"]);await find.fill("zzz");await expect(hook(page,"shortcuts.none")).toHaveText("No command matches.");
    await hook(page,"shortcuts.findByKeys").click();await page.keyboard.press("Control+Shift+S");await expect(find).toHaveValue("Ctrl+Shift+S");expect(await shown()).toEqual(["threadSettle"]);await expect(hook(page,"shortcuts.findByKeys")).toBeFocused();await find.fill("");
    await expect(command(page,"terminalNew")).toContainText("In the classic UI for now.");
    // The search of Settings leads to a command's row, with the keyboard on its first key.
    await hook(page,"settings.search").fill("next thread");const result=hook(page,"settings.result").first();await expect(result).toContainText("Next thread");await expect(result).toContainText("Ctrl+Shift+]");await page.keyboard.press("Enter");await expect(change(command(page,"threadNext"))).toBeFocused();
  },{settings:{keybindingRules:[{command:"commandPalette",key:"Ctrl+Up",when:"Always"}]}});
});
