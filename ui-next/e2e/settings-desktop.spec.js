import { test, expect } from "@playwright/test";
import { codexWorld } from "../../tests/fixtures/codex-world.mjs";
import { desktopApp } from "./desktop-bridge.js";
import { hook } from "./helpers.js";

// Desktop, Notifications and how busy Trebell is by itself (09-settings), on the GUI server's own settings with a stand-in for the desktop app's
// side. What the desktop app does with them is in tests/desktop-settings.test.mjs, and in desktop-window.spec.js in the real one.
const row=(page,id)=>page.locator(`[data-tb="settings.row"][data-tb-setting="${id}"]`),control=(page,id)=>row(page,id).locator('[data-tb="settings.control"]');
const section=(page,id)=>page.locator(`[data-tb="settings.section"][data-tb-section="${id}"]`),rows=page=>hook(page,"settings.row").evaluateAll(all=>all.map(each=>each.dataset.tbSetting));
const calls=(page,...names)=>page.evaluate(names=>window.calls.filter(([name])=>names.includes(name)),names);

async function app(page,run,{desktop={},settings={},open="desktop"}={}){
  const closes=[];
  try{
    const w=await codexWorld(close=>closes.push(close),{},{settings}),posts=[];if(desktop)await desktopApp(page,desktop);
    page.on("request",request=>{if(request.method()==="POST"&&/\/api\/settings$/.test(request.url()))posts.push(request.postDataJSON())});
    await page.goto(w.url()+"/next/");await expect(hook(page,"composer.input")).toBeVisible();await page.keyboard.press("Control+,");await expect(hook(page,"modal.settings")).toBeVisible();
    if(open){await section(page,open).click();await expect(hook(page,"settings.row").first()).toBeVisible()}
    await run({...w,posts,saved:()=>w.api("/api/settings")});
  }finally{for(const close of closes.reverse())await close()}
}

test("SETTINGS-DESKTOP-01 a, LEDGER-DESK-7: running on with the window closed is the desktop app's first and the shared setting's after, both go back when the second cannot be saved, and the row says what each state means",async({page})=>{
  await app(page,async({posts,saved})=>{
    const keep=control(page,"desktop.keep");await expect(keep).toHaveAttribute("aria-checked","false");await expect(hook(page,"desktop.whileOff")).toHaveText("While this is off, closing the window ends what runs.");
    await page.route(/\/api\/settings$/,route=>route.request().method()==="POST"?route.fulfill({status:500,json:{error:"The disk is full."}}):route.continue());
    await keep.click();await expect(hook(row(page,"desktop.keep"),"settings.error")).toContainText("The disk is full.");await expect(keep).toHaveAttribute("aria-checked","false");expect(await calls(page,"keep")).toEqual([["keep",true],["keep",false]]);
    await page.unroute(/\/api\/settings$/);await hook(row(page,"desktop.keep"),"settings.retry").click();await expect(keep).toHaveAttribute("aria-checked","true");await expect(hook(page,"settings.error")).toHaveCount(0);
    expect((await saved()).backgroundMode).toBe(true);expect(posts.at(-1)).toEqual({backgroundMode:true});await expect(hook(page,"desktop.whileOff")).toHaveCount(0);await expect(hook(page,"desktop.startIsOff")).toHaveText("Windows does not start it: its entry is off in Task Manager.");
  },{desktop:{startIsOff:true}});
});

test("SETTINGS-DESKTOP-01 b, c and d, LEDGER-DESK-5, SETTINGS-KEYS-01: the key of a picture is recorded with the key let go meanwhile, says which command has it too in both places, and a key it cannot have leaves the one before",async({page})=>{
  await app(page,async()=>{
    expect(await rows(page)).toEqual(["desktop.keep","desktop.pictures"]);await control(page,"desktop.pictures").click();const key=control(page,"desktop.pictureKey"),same=hook(page,"desktop.sameKey");
    await expect(key).toHaveText("Ctrl+Shift+S");await expect(same).toHaveText(/^Settle or un-settle the thread has this key too\. While window pictures are on, the picture takes it\. Shortcuts$/);
    await same.getByRole("button",{name:"Shortcuts"}).click();const command=page.locator('[data-tb="shortcuts.row"][data-tb-command="threadSettle"]');await expect(command).toHaveAttribute("data-tb-marked","true");await expect(hook(command,"shortcuts.picture")).toContainText("the picture takes it.");
    await section(page,"desktop").click();await key.click();await expect(hook(page,"shortcuts.recording")).toBeFocused();await expect.poll(()=>calls(page,"hold")).toEqual([["hold",true]]);
    await page.keyboard.press("s");await expect(hook(page,"shortcuts.problem")).toHaveText("It is taken in every program, so it needs Ctrl, Alt or the Windows key, or F1 to F24 or Print Screen.");
    await page.keyboard.press("Control+Alt+t");await expect(hook(row(page,"desktop.pictureKey"),"settings.error")).toContainText("Another program has this key.");await expect(key).toHaveText("Ctrl+Shift+S");await expect(key).toBeFocused();await expect.poll(()=>calls(page,"hold")).toEqual([["hold",true],["hold",false]]);
    await key.click();await page.keyboard.press("Control+Alt+s");await expect(key).toHaveText("Ctrl+Alt+S");await expect(same).toHaveCount(0);await expect(hook(page,"settings.error")).toHaveCount(0);
    // Two changes one right after the other are sent apart, and both count.
    await hook(page,"settings.more").click();await page.evaluate(()=>{window.calls.length=0});const sound=control(page,"desktop.pictureSound"),flash=control(page,"desktop.pictureFlash");await row(page,"desktop.pictureSound").getByRole("radio",{name:"Camera shutter"}).click();await flash.click();
    await expect.poll(()=>calls(page,"change")).toEqual([["change",{playSound:true,sound:"camera-shutter"}],["change",{flash:false,animations:false}]]);await expect(sound).toHaveText("Camera shutter");await expect(flash).toHaveAttribute("aria-checked","false");
    await expect(hook(page,"settings.changed")).toHaveAttribute("data-tb-count","4");await hook(row(page,"desktop.pictureKey"),"settings.putBack").click();await expect(key).toHaveText("Ctrl+Shift+S");
  });
});

test("SETTINGS-DESKTOP-01 f: Take one now takes one picture however it is pressed, says that it waits for a draft, and says why when it could not",async({page})=>{
  await app(page,async()=>{
    const take=hook(page,"desktop.takeOne");await take.dblclick();await expect(take).toHaveAttribute("data-tb-state","taking");await expect(take).toHaveText("Taking a picture");await take.press("Enter");expect(await calls(page,"capture")).toHaveLength(1);
    await page.evaluate(()=>window.shotDone());await expect(take).toHaveAttribute("data-tb-state","idle");await expect(take).toBeFocused();await expect(hook(page,"desktop.pending")).toHaveText("2 pictures wait to go into a draft. The classic UI puts them into the draft for now.");
    await page.waitForTimeout(400);await take.click();await expect(take).toHaveAttribute("data-tb-state","taking");await page.evaluate(()=>window.shotDone("Could not match the active window to a capturable source."));await expect(hook(page,"desktop.takeOneFailed")).toHaveText("Could not take a picture. Could not match the active window to a capturable source.");
  },{desktop:{pictures:{enabled:true},pending:1}});
});

test("SETTINGS-DESKTOP-01, LEDGER-DESK-7: what the desktop app could not read shows as nothing it is not, with the reason and Retry, and the search finds it once it is read",async({page})=>{
  await app(page,async()=>{
    await section(page,"desktop").click();await expect(hook(page,"settings.readFailed")).toHaveText(/^Could not read this from the desktop app\. desktop-prefs\.json could not be read Retry$/);await expect(hook(page,"settings.row")).toHaveCount(0);
    await page.evaluate(()=>{window.unreadable=false});await hook(page,"settings.retry").click();await expect(control(page,"desktop.keep")).toBeFocused();
    await page.keyboard.press("Control+f");await hook(page,"settings.search").fill("tray");await expect(hook(page,"settings.result").first()).toHaveAttribute("data-tb-setting","desktop.keep");
  },{desktop:{unreadable:true},open:null});
});

test("SETTINGS-DESKTOP-01 e, SETTINGS-ALERTS-01 e, LEDGER-SET-52: Linux has no pictures of windows, and a browser tab neither Desktop nor Notifications, nor anything of theirs in its search",async({page,context})=>{
  await app(page,async()=>{expect(await rows(page)).toEqual(["desktop.keep"])},{desktop:{platform:"linux"}});
  const tab=await context.newPage();await app(tab,async()=>{expect(await hook(tab,"settings.section").evaluateAll(all=>all.map(each=>each.dataset.tbSection))).toEqual(["harnesses","models","connections","git","access","general","appearance","shortcuts","projects","storage","about"]);await hook(tab,"settings.search").fill("window pictures");await expect(hook(tab,"settings.result")).toHaveCount(0);await hook(tab,"settings.search").fill("times");await expect(hook(tab,"settings.result").first()).toBeVisible()},{desktop:null,open:null});
});

test("SETTINGS-ALERTS-01, LEDGER-SET-47: the alerts and the sounds are each a switch, what neither can do says so, and a sound is heard before it is picked, once for a press",async({page})=>{
  await app(page,async({posts,saved})=>{
    const show=control(page,"alerts.show"),finished=control(page,"alerts.finished"),sounds=control(page,"alerts.sounds");for(const [each,on] of [[show,"true"],[finished,"true"],[sounds,"false"]])await expect(each).toHaveAttribute("aria-checked",on);
    await show.click();await expect(hook(row(page,"alerts.finished"),"settings.offReason")).toHaveText("Switch on Alerts or Sounds first.");await finished.press("Enter");await expect.poll(()=>posts).toEqual([{notifications:false}]);
    await hook(page,"settings.more").click();await expect(hook(row(page,"alerts.soundDone"),"settings.offReason")).toHaveText("Switch on Sounds first.");
    // Play works before that, and takes no second press while it plays.
    const play=hook(row(page,"alerts.soundDone"),"settings.play");await page.evaluate(()=>{window.holdSound=true});await play.dblclick();await play.press("Enter");await expect(play).toHaveAttribute("data-tb-state","playing");expect(await page.evaluate(()=>window.played)).toEqual(["chime.ogg"]);await page.evaluate(()=>window.endSound());await expect(play).toHaveAttribute("data-tb-state","idle");
    await sounds.click();const done=control(page,"alerts.soundDone"),waits=control(page,"alerts.soundWaits");await expect(waits).toHaveText("Two notes");await done.click();await page.getByRole("menuitemradio",{name:"Bell"}).click();await waits.click();await page.getByRole("menuitemradio",{name:"None"}).click();await expect(hook(row(page,"alerts.soundWaits"),"settings.play")).toHaveCount(0);
    await expect.poll(async()=>(await saved()).nextUi).toEqual({sounds:{done:"bell",waits:"none"}});await page.evaluate(()=>{window.mute="NotSupportedError: no device"});await page.waitForTimeout(400);await play.click();await expect(hook(page,"settings.cannotPlay")).toHaveText("Could not play this sound. NotSupportedError: no device");
  },{open:"notifications"});
});

test("SETTINGS-BACKGROUND-01 d, SETTINGS-GENERAL-01: how often Trebell looks at things by itself, when it rests and whether it looks for new versions of harnesses are each saved alone",async({page,context})=>{
  await app(page,async({posts,saved})=>{
    await hook(page,"settings.more").click();await control(page,"general.background").click();await page.getByRole("menuitemradio",{name:"Sparing"}).or(page.getByRole("radio",{name:"Sparing"})).click();
    const rest=row(page,"general.rest").locator('[data-tb="settings.option"]');await rest.nth(0).click();await expect(rest.nth(0)).toHaveAttribute("aria-checked","true");await control(page,"general.versions").click();
    await expect.poll(()=>posts).toEqual([{backgroundChecks:{pace:"sparing"}},{backgroundChecks:{rest:{battery:true,locked:false}}},{backgroundChecks:{harnessVersions:false}}]);
    await expect.poll(async()=>(await saved()).backgroundChecks).toEqual({pace:"sparing",rest:{battery:true,locked:false},harnessVersions:false});await expect(rest.nth(0)).toHaveAttribute("aria-checked","true");await expect(hook(page,"settings.more")).toHaveAttribute("data-tb-changed","3");
  },{open:"general"});
  const tab=await context.newPage();await app(tab,async()=>{await hook(tab,"settings.more").click();await expect(hook(row(tab,"general.rest"),"settings.offReason")).toHaveText("Only the desktop app knows when this computer is on battery or locked.")},{desktop:null,open:"general"});
});

test("SETTINGS-TIME-01 a and b: the times on screen read as the region set on this computer writes them, and change with it at once",async({page})=>{
  await app(page,async()=>{
    const sample=hook(page,"settings.sample");await expect(sample).toHaveText(/^Like this: \d\d:\d\d, /);await page.evaluate(()=>window.changeRegion({locale:"en-IN",hour12:true}));await expect(sample).toHaveText(/^Like this: \d{1,2}:\d\d [ap]m, /i);
    await row(page,"general.clock").getByRole("radio",{name:"24 hours"}).click();await expect(sample).toHaveText(/^Like this: \d\d:\d\d, /);
  },{desktop:{region:{locale:"en-IN",hour12:false}},open:"general"});
});
