import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test, expect } from "@playwright/test";
import { codexWorld } from "../../tests/fixtures/codex-world.mjs";
import { agentStandIn, feedRecord, standInFeed, storedThread } from "./agent-stand-in.js";
import { hook } from "./helpers.js";

// Appearance in Settings (09-settings SETTINGS-LOOK-01, SETTINGS-THEMES-01, SETTINGS-LIBRARY-01, SETTINGS-TYPE-01, SETTINGS-MOTION-01). The
// server is the GUI server's own, so what is picked is read back from it. The library is the test's, and so are the threads of a test that
// needs some.
const modal=page=>hook(page,"modal.settings"),input=page=>hook(page,"composer.input"),root=page=>page.locator("html");
const row=(page,id)=>page.locator(`[data-tb="settings.row"][data-tb-setting="${id}"]`),place=(page,id)=>page.locator(`[data-tb="settings.section"][data-tb-section="${id}"]`);
const picker=(page,id)=>row(page,id).locator('[data-tb="settings.control"]'),option=(page,value)=>page.locator(`[data-tb="settings.option"][data-tb-value="${value}"]`);
const segment=(page,id,value)=>row(page,id).locator(`[role="radio"][data-tb-value="${value}"]`);
const entry=(page,name)=>hook(page,"settings.entry").filter({has:page.getByText(name,{exact:true})}),entries=page=>hook(page,"settings.entry").locator("[data-tb-data]");
const token=(page,name)=>page.evaluate(name=>getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim().toLowerCase(),name);
const colour=(page,role)=>page.locator(`[data-tb="settings.themeColour"][data-tb-role="${role}"]`),field=(page,role)=>hook(colour(page,role),"settings.themeField");

async function app(page,run,{settings={},folder={},path="/next/",before=async()=>{}}={}){
  const closes=[],posts=[];
  try{
    const w=await codexWorld(close=>closes.push(close),{},{settings}),themes=join(w.home,"themes");
    const write=async files=>{await mkdir(themes,{recursive:true});for(const [name,text] of Object.entries(files))await writeFile(join(themes,name),text)};await write(folder);
    page.on("request",request=>{if(request.method()==="POST"&&request.url().endsWith("/api/settings"))posts.push(request.postDataJSON())});
    await before(w);await page.goto(w.url()+path);await expect(input(page)).toBeVisible();
    await run({...w,posts,themes,write,saved:()=>w.api("/api/settings")});
  }finally{for(const close of closes.reverse())await close()}
}
const openAppearance=async page=>{await page.keyboard.press("Control+,");await expect(modal(page)).toHaveAttribute("data-tb-state","open");await place(page,"appearance").click();await expect(row(page,"look.mode")).toBeVisible()};
const pick=async(page,id,value)=>{await picker(page,id).click();await option(page,value).click()};
const theme=(id,name,more={})=>({id,name,appearance:"dark",canvas:"#1d2021",colors:{foreground:"#ebdbb2"},...more});

test("SETTINGS-LOOK-01 a, LEDGER-KEY-11: dark and light each have a theme of their own, which shows at once as the computer goes from one to the other, and Ctrl+Alt+Shift+A switches and saves the mode",async({page})=>{
  await page.emulateMedia({colorScheme:"dark"});
  await app(page,async({posts,saved})=>{
    await openAppearance(page);await expect(root(page)).toHaveAttribute("data-tb-theme-id","trebell");await expect(hook(row(page,"look.light"),"settings.shownIn")).toHaveText("Shows in light mode.");await expect(hook(row(page,"look.dark"),"settings.shownIn")).toHaveCount(0);
    await segment(page,"look.mode","system").click();await picker(page,"look.dark").click();await expect(option(page,"trebell")).toHaveAttribute("aria-checked","true");await expect(option(page,"trebell")).toContainText("In use");await expect(option(page,"midnight").locator('[data-tb="settings.themeSample"]')).toBeVisible();
    await option(page,"midnight").click();await expect(root(page)).toHaveAttribute("data-tb-theme-id","midnight");expect(await token(page,"canvas")).toBe("#06070d");await expect(picker(page,"look.dark")).toContainText("Midnight");await expect(picker(page,"look.dark")).toBeFocused();
    await picker(page,"look.light").click();await expect(page.locator('[data-tb-layer="picker"]')).toContainText("Cool grey");await option(page,"black").click();await expect(picker(page,"look.light")).toContainText("White");expect(await token(page,"canvas")).toBe("#06070d");
    // Every colour changes in one frame: nothing of the page is on its way from one to the other.
    await page.emulateMedia({colorScheme:"light"});await expect(root(page)).toHaveAttribute("data-theme","light");expect(await token(page,"canvas")).toBe("#ffffff");expect(await page.evaluate(()=>document.getAnimations().length)).toBe(0);
    await expect(hook(row(page,"look.light"),"settings.shownIn")).toHaveCount(0);await expect(hook(row(page,"look.dark"),"settings.shownIn")).toHaveText("Shows in dark mode.");
    await expect.poll(async()=>(await saved()).nextUi).toEqual({themes:{dark:"midnight",light:"black"}});expect(posts).toEqual([{appearanceMode:"system"},{nextUi:{themes:{dark:"midnight"}}},{nextUi:{themes:{dark:"midnight",light:"black"}}}]);
    // What was changed is counted and named, and putting it back brings what shows without a pick.
    await expect(hook(page,"settings.changed")).toHaveAttribute("data-tb-count","3");await hook(page,"settings.changed").click();const item=page.locator('[data-tb="settings.changedItem"][data-tb-id="look.dark"]');await expect(item).toContainText("Now: Midnight");await expect(item).toContainText("Came as: Trebell");
    await hook(item,"settings.putBack").click();await expect.poll(async()=>(await saved()).nextUi).toEqual({themes:{light:"black"}});await page.keyboard.press("Escape");await expect(modal(page)).toHaveCount(0);
    await page.keyboard.press("Control+Alt+Shift+a");await expect(root(page)).toHaveAttribute("data-theme","dark");await expect(root(page)).toHaveAttribute("data-tb-theme-id","trebell");await expect.poll(async()=>(await saved()).appearanceMode).toBe("dark");
  });
});

test("SETTINGS-LOOK-01 e, SETTINGS-TYPE-01 f: the first painted frame after a reload has the picked theme, the font's size and the spacing",async({page})=>{
  await app(page,async()=>{
    await openAppearance(page);await segment(page,"look.mode","light").click();await pick(page,"look.light","black");await segment(page,"look.spacing","compact").click();
    await hook(page.locator('[data-tb="settings.font"][data-tb-font="interface"]'),"settings.fontSize").click();await option(page,"16").click();await expect.poll(()=>token(page,"fs-ui")).toBe("16px");
    await page.addInitScript(()=>requestAnimationFrame(()=>{const style=getComputedStyle(document.documentElement);window.__first=["--canvas","--fs-ui","--row-h"].map(name=>style.getPropertyValue(name).trim())}));
    await page.reload();expect((await page.waitForFunction(()=>window.__first).then(handle=>handle.jsonValue()))).toEqual(["#ffffff","16px","28px"]);
  });
});

test("SETTINGS-LOOK-01 b and f, SETTINGS-THEMES-01 g: a theme of the folder the classic UI follows shows until one is picked, changes with its file at Refresh, and one that is gone shows as Trebell and is named",async({page})=>{
  const evening=canvas=>`{"name":"Evening","canvas":"${canvas}","accent":"#83a598"}`;
  await app(page,async({write,themes,saved})=>{
    await openAppearance(page);await expect(picker(page,"look.dark")).toContainText("Evening");await expect(picker(page,"look.light")).toContainText("Evening");await expect.poll(()=>token(page,"canvas")).toBe("#1d2021");
    await picker(page,"look.dark").click();await expect(option(page,"folder:evening")).toHaveAttribute("aria-checked","true");await expect(option(page,"trebell")).toHaveAttribute("aria-checked","false");await option(page,"trebell").click();
    await expect.poll(()=>token(page,"canvas")).toBe("#131312");await expect(picker(page,"look.light")).toContainText("Evening");expect((await saved()).environmentThemeSelections).toEqual({local:"evening"});
    await hook(row(page,"look.dark"),"settings.putBack").click();await expect.poll(()=>token(page,"canvas")).toBe("#1d2021");
    // The folder is named with what it takes, and with each file that gave no theme.
    await hook(page,"settings.more").click();const own=row(page,"look.folder");await expect(hook(own,"settings.themeFolder")).toContainText(themes);await expect(own).toContainText("It takes 24 files of up to 96 KB each, 512 KB in all.");
    await expect(hook(own,"settings.themeFolderFile")).toHaveText(["draft.json It names no background colour.",/^midnight\.json Its name cannot be used\./]);await expect(own).not.toContainText("notes.txt");
    await write({"evening.json":evening("#202a30")});await hook(own,"settings.refresh").click();await expect.poll(()=>token(page,"canvas")).toBe("#202a30");
    await hook(own,"settings.themeCopy").click();await expect(entries(page)).toHaveText(["Evening"]);
    await rm(join(themes,"evening.json"));await hook(own,"settings.refresh").click();await expect(hook(row(page,"look.dark"),"settings.themeGone")).toHaveText("The theme “Evening” is not there any more, so Trebell shows.");expect(await token(page,"canvas")).toBe("#131312");
    // A Refresh that fails keeps the last list and says why.
    await page.route("**/api/environment/themes?id=",route=>route.fulfill({status:400,json:{error:"The folder cannot be read"}}));await hook(own,"settings.refresh").click();await expect(hook(own,"settings.readFailed")).toContainText("Could not read the themes folder. The folder cannot be read");await expect(hook(own,"settings.themeFolderFile")).toHaveCount(2);
  },{settings:{environmentThemeSelections:{local:"evening"}},folder:{"evening.json":"\uFEFF"+evening("#1d2021"),"midnight.json":evening("#000000"),"draft.json":'{"name":"Draft"}',"notes.txt":"{"}});
});

test("SETTINGS-THEMES-01 a, b and c: a theme is made beside the view it changes, a value that is no colour is refused, a part of the window that is pointed at leads to its colour, and nothing is saved before Save",async({page})=>{
  await app(page,async({posts,saved})=>{
    await openAppearance(page);await pick(page,"look.dark","midnight");await expect.poll(()=>posts.length).toBe(1);await expect(hook(page,"settings.empty").first()).toHaveText("No themes of your own yet. Make one, or bring in a file made for VS Code.");
    await hook(page,"settings.add").click();const card=hook(page,"settings.themeEditor");await expect(card).toBeVisible();await expect(modal(page)).toHaveAttribute("data-tb-state","aside");await expect(hook(card,"settings.themeName")).toBeFocused();expect(await hook(card,"settings.themeName").inputValue()).toBe("My theme");await expect(hook(card,"settings.themeFrom")).toContainText("Midnight");
    const box=await modal(page).boundingBox(),view=page.viewportSize();expect([box.width,Math.round(view.width-box.x-box.width)]).toEqual([360,16]);
    await field(page,"canvas").fill("#102030");expect(await token(page,"canvas")).toBe("#102030");await field(page,"accent").fill("#ff8800");expect(await token(page,"accent")).toBe("#ff8800");
    await field(page,"accent").fill("blue-ish");await expect(hook(colour(page,"accent"),"settings.wrong")).toHaveText("Write it like #1B1A17.");expect(await token(page,"accent")).toBe("#ff8800");await expect(hook(card,"settings.formSave")).toHaveAttribute("aria-disabled","true");await field(page,"accent").fill("ff9900");expect(await token(page,"accent")).toBe("#ff9900");
    // One that could not be read is moved, and says to what.
    await hook(card,"settings.themeMore").click();await expect(field(page,"text-2")).toHaveAttribute("placeholder","Worked out");await field(page,"text").fill("#223344");await expect(hook(colour(page,"text"),"settings.themeMoved")).toHaveText(/^Shows as #[0-9a-f]{6}, so that it can be read\.$/);await field(page,"text").fill("#e9eaf0");
    // Pointing: the part is outlined and named, the press goes to its field and to nothing else, and Escape ends it first.
    const point=hook(card,"settings.themePoint"),sidebar=await hook(page,"sidebar.newThread").first().boundingBox().catch(()=>null),side=await hook(page,"layout.sidebar").boundingBox();
    await point.click();await expect(point).toHaveAttribute("aria-pressed","true");await page.mouse.move(side.x+side.width/2,side.y+side.height*0.7);await expect(hook(page,"settings.themeSeen")).toHaveAttribute("data-tb-role","sidebar");await expect(hook(page,"settings.themeSeen")).toHaveText("Sidebar");
    await page.keyboard.press("Escape");await expect(point).toHaveAttribute("aria-pressed","false");await expect(card).toBeVisible();const before=page.url();
    await point.click();if(sidebar){await page.mouse.move(sidebar.x+4,sidebar.y+4)}await page.mouse.click(side.x+side.width/2,side.y+side.height*0.7);await expect(field(page,"sidebar")).toBeFocused();await expect(hook(page,"settings.themeSheet")).toHaveCount(0);expect(page.url()).toBe(before);
    await page.keyboard.type("#203040");expect(await token(page,"sidebar")).toBe("#203040");expect(posts.length).toBe(1);
    // Leaving with changes asks, Keep editing stays, and Cancel brings back the look from before.
    await page.keyboard.press("Escape");await expect(hook(page,"dialog.leave")).toBeVisible();await hook(page,"dialog.cancel").click();await expect(card).toBeVisible();expect(await token(page,"canvas")).toBe("#102030");
    await hook(card,"settings.formCancel").click();await expect(modal(page)).toHaveAttribute("data-tb-state","open");expect([await token(page,"canvas"),posts.length]).toEqual(["#06070d",1]);
    await hook(page,"settings.add").click();await field(page,"canvas").fill("#102030");await hook(card,"settings.themeName").fill("Harbour");await hook(card,"settings.formSave").click();await expect(modal(page)).toHaveAttribute("data-tb-state","open");
    await expect(entries(page)).toHaveText(["Harbour"]);await expect(entry(page,"Harbour")).toHaveAttribute("data-tb-state","used");await expect(entry(page,"Harbour").locator('[aria-expanded="true"]')).toBeFocused();await expect(picker(page,"look.dark")).toContainText("Harbour");expect(await token(page,"canvas")).toBe("#102030");
    await expect.poll(()=>posts.length).toBe(2);const {customThemes,nextUi}=await saved();expect(posts[1]).toEqual({customThemes,nextUi});expect([customThemes.length,customThemes[0].name,customThemes[0].canvas,nextUi.themes.dark]).toEqual([1,"Harbour","#102030",customThemes[0].id]);
  });
});

test("SETTINGS-THEMES-01 d, e and h, LEDGER-SET-17, LEDGER-SET-20, LEDGER-SET-21: files are brought in with a line each, a taken name asks, and a deleted theme comes back to its place while what was picked meanwhile stays",async({page})=>{
  const file=(name,text)=>({name,mimeType:"application/json",buffer:Buffer.from(text)});
  await app(page,async({saved})=>{
    await openAppearance(page);const own=row(page,"look.own"),files=hook(own,"settings.themeFile"),choose=picked=>own.locator('input[type="file"]').setInputFiles(picked);
    await choose([file("Dusk.json",'// made for an editor\n{"name":"Dusk","colors":{"editor.background":"#101820",},"tokenColors":[{"scope":"comment","settings":{"foreground":"#667788"}}]}'),file("Big.json","x".repeat(2*1024*1024)),file("notes.txt","nothing")]);
    await expect(files).toHaveText([/^Brought in “Dusk”\. Use it$/,"Big.json It is larger than 1.0 MB.","notes.txt It is not a theme file."]);await expect(entries(page)).toHaveText(["Afternoon","Evening","Dusk"]);await expect(picker(page,"look.dark")).toContainText("Evening");expect((await saved()).customThemes[2].code).toEqual({comment:"#667788"});
    await hook(files.first(),"settings.themeUse").click();await expect(picker(page,"look.dark")).toContainText("Dusk");await expect(files.first()).toHaveText("Brought in “Dusk”.");await pick(page,"look.dark","b");
    const evening=canvas=>file("evening.json",`{"name":"Evening","canvas":"${canvas}"}`);
    await choose([evening("#000033"),evening("#000044")]);await expect(files).toHaveCount(2);await expect(files.first()).toContainText("You already have “Evening”.");await hook(files.first(),"settings.themeFileAnswer").nth(0).click();await expect.poll(()=>token(page,"canvas")).toBe("#000033");await expect(files.first()).toHaveText("Brought in “Evening”.");
    await hook(files.nth(1),"settings.themeFileAnswer").nth(1).click();await expect(entries(page)).toHaveText(["Afternoon","Evening","Dusk","Evening 2"]);
    // One dropped on the list comes in too.
    await own.locator('[data-tb="settings.list"]').evaluate(list=>{const data=new DataTransfer();data.items.add(new File(['{"name":"Dropped","canvas":"#0a0a0a"}'],"Dropped.json"));for(const type of ["dragover","drop"])list.dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:data}))});await expect(entries(page)).toHaveCount(5);
    // Deleted from the keyboard: the next theme takes it, and Undo brings the theme back between the others.
    await entry(page,"Evening").getByRole("button").first().focus();await page.keyboard.press("Enter");const remove=hook(entry(page,"Evening"),"settings.remove");await remove.focus();await page.keyboard.press("Enter");
    await expect(entries(page)).toHaveText(["Afternoon","Dusk","Evening 2","Dropped"]);await expect(entry(page,"Dusk").getByRole("button").first()).toBeFocused();await expect(hook(page,"toast.undo")).toContainText("Theme “Evening” deleted");await expect(hook(row(page,"look.dark"),"settings.themeGone")).toContainText("Evening");expect(await token(page,"canvas")).toBe("#131312");
    await pick(page,"look.dark","black");await hook(page,"toast.undoButton").click();await expect(entries(page)).toHaveText(["Afternoon","Evening","Dusk","Evening 2","Dropped"]);await expect(picker(page,"look.dark")).toContainText("Black");await expect(hook(page,"toast.undo")).toHaveCount(0);
    // The arrows move among the themes, and Tab goes on to what the opened one offers.
    await entry(page,"Afternoon").getByRole("button").first().focus();for(const key of ["ArrowDown","ArrowDown","End","Home"])await page.keyboard.press(key);await expect(entry(page,"Afternoon").getByRole("button").first()).toBeFocused();await page.keyboard.press("Enter");await page.keyboard.press("Tab");await expect(hook(entry(page,"Afternoon"),"settings.themeUse")).toBeFocused();
    const [download]=await Promise.all([page.waitForEvent("download"),hook(entry(page,"Afternoon"),"settings.themeSave").click()]);expect(download.suggestedFilename()).toBe("Afternoon.json");const chunks=[];for await(const chunk of await download.createReadStream())chunks.push(chunk);
    const written=JSON.parse(Buffer.concat(chunks).toString("utf8"));expect([written.id,written.name,written.canvas]).toEqual([undefined,"Afternoon","#1d2021"]);
  },{settings:{customThemes:[theme("a","Afternoon"),theme("b","Evening",{canvas:"#202020"})],nextUi:{themes:{dark:"b"}}}});
});

test("SETTINGS-LIBRARY-01 a to d: the library is asked once its search is open, adds one theme or those that are ticked, renews one in its place, and says when it does not answer",async({page})=>{
  const asked=[],item=(id,name,more={})=>({id,name,by:"ada",about:"A calm theme",downloads:120455,licence:"MIT",version:"1.4.0",...more}),from=(id,version)=>({library:"open-vsx",id,version,licence:"MIT"});let away=false;
  const packages={"ada.pair":[theme("p1","Pair Dark",{from:from("ada.pair","1.4.0")}),theme("p2","Pair Light",{appearance:"light",canvas:"#fafafa",from:from("ada.pair","1.4.0")})],"ada.old":[theme("o1","Old",{canvas:"#303030",from:from("ada.old","1.4.0")})]};
  await page.route("**/api/themes/library**",route=>{
    const request=route.request(),url=new URL(request.url());
    if(request.method()==="POST"){const {id}=request.postDataJSON();asked.push(id);return packages[id]?route.fulfill({json:{themes:packages[id]}}):route.fulfill({status:502,json:{error:"",code:"too-many"}})}
    asked.push(`${url.searchParams.get("q")}@${url.searchParams.get("from")}`);if(away)return route.fulfill({status:502,json:{error:"The library did not answer in time.",code:"away"}});
    const q=url.searchParams.get("q");return route.fulfill({json:{themes:q==="zzz"?[]:[item("ada.pair","Pair"),item("ada.old","Old"),item("ada.many","Many",{licence:null,downloads:1})],total:3,next:q===""&&url.searchParams.get("from")==="0"?24:null}});
  });
  await app(page,async({saved})=>{
    await openAppearance(page);await expect(entries(page)).toHaveText(["Old"]);expect(asked).toEqual([]);
    await hook(page,"settings.libraryOpen").click();const search=hook(page,"settings.library"),of=id=>page.locator(`[data-tb="settings.libraryItem"][data-tb-theme-id="${id}"]`);await expect(search).toHaveAttribute("data-tb-state","popular");expect(asked).toEqual(["@0"]);await expect(hook(page,"settings.libraryField")).toBeFocused();
    await expect(search).toContainText("From Open VSX, a public library of free extensions. What you type here is sent there.");await expect(of("ada.pair")).toContainText("By ada");await expect(of("ada.pair")).toContainText("120,455 downloads");await expect(of("ada.many")).toContainText("No licence named");await expect(of("ada.many")).toContainText("1 download");
    await hook(of("ada.pair"),"settings.libraryAdd").click();const ticks=hook(of("ada.pair"),"settings.libraryTheme");await expect(ticks).toHaveCount(2);await hook(of("ada.pair"),"settings.libraryAddThese").click();await expect(of("ada.pair")).toHaveAttribute("data-tb-state","added");await expect(of("ada.pair")).toContainText("Added");
    // The library has a newer one of the theme in use: it is renewed in its place and stays in use.
    await expect(of("ada.old")).toHaveAttribute("data-tb-state","older");await hook(of("ada.old"),"settings.libraryRenew").click();await expect(of("ada.old")).toHaveAttribute("data-tb-state","added");await expect.poll(()=>token(page,"canvas")).toBe("#303030");expect((await saved()).customThemes[0].id).toBe("old-1");
    await hook(of("ada.many"),"settings.libraryAdd").click();await expect(hook(of("ada.many"),"settings.error")).toHaveText("Could not add “Many”. It holds more than 30 themes.");
    await hook(page,"settings.libraryField").fill("zzz");await expect(search).toHaveAttribute("data-tb-state","none");await expect(search).toContainText("No theme matches “zzz”.");expect(asked.filter(each=>each.startsWith("z"))).toEqual(["zzz@0"]);
    away=true;await hook(page,"settings.libraryField").fill("dusk");await expect(hook(search,"settings.readFailed")).toContainText("Open VSX does not answer. The library did not answer in time.");away=false;await hook(search,"settings.retry").click();await expect(search).toHaveAttribute("data-tb-state","results");
    await hook(page,"settings.libraryBack").click();await expect(hook(page,"settings.libraryOpen")).toBeFocused();await expect(entries(page)).toHaveText(["Old","Pair Dark","Pair Light"]);
    for(const [id,name] of [["look.dark","Pair Dark"],["look.light","Pair Light"]]){await picker(page,id).click();await expect(page.locator('[data-tb-layer="picker"] [role="group"]').filter({hasText:"Your themes"})).toContainText(name);await page.keyboard.press("Escape")}
  },{settings:{customThemes:[theme("old-1","Old",{from:from("ada.old","1.3.0")})],nextUi:{themes:{dark:"old-1"}}}});
});

// A thread of many turns, each with prose, code and a table wider than a reading column. One of them is longer than the view is high.
const START=Date.now()-3_600_000;
const reply=at=>`Turn ${at}. ${"The offsets now count from the start of the line, so a quote inside a quote closes where it should. ".repeat(4)}${"\n\nEvery offset after a line break was one too high, and each place that reads one was looked at. ".repeat(at===8?90:0)}\n\n\`\`\`js\nreturn index - start${at};\n\`\`\`\n\n| One | Two | Three | Four | Five |\n|---|---|---|---|---|\n| ${"offsets_from_the_line_start | ".repeat(5)}`;
const turns=Array.from({length:24},(_,at)=>({id:`tu-${at}`,status:"completed",startedAt:START/1000+at*60,startedAtMs:START+at*60_000,completedAt:START/1000+at*60+10,durationMs:10_000,error:null,model:"gpt-5.6",itemsView:"full",items:[
  {type:"userMessage",id:`user-${at}`,clientId:null,content:[{type:"text",text:`Question ${at}`}]},{type:"textSegment",id:`text-${at}`,text:reply(at),phase:"final",superseded:null,reply:{itemId:`text-${at}`,offset:0}}]}));
const withThread=async page=>{
  const feed=standInFeed(Array.from({length:1000},(_,at)=>feedRecord(at===0?"test":`th-${at}`,{activityAtMs:START-at*1000})));
  await agentStandIn(page,{answer:(method,params)=>{
    if(method==="trebell/threads/list")return feed.list(params);
    if(method==="thread/resume")return {thread:storedThread(params.threadId,{model:"gpt-5.6"}),turnsBackwardsCursor:null,itemsBackwardsCursor:null};
    if(method==="thread/turns/list")return {data:[...turns].reverse(),nextCursor:null};
    if(method==="trebell/thread/seen")return {};
  }});
};

test("SETTINGS-TYPE-01 a, c and e, CONV-WIDTH-01, LAYOUT-LANE-01: code takes its font and size and prose does not, Tight lowers the rows of a long list, and a wider conversation keeps the row being read in its place",async({page})=>{
  await page.setViewportSize({width:1500,height:900});
  await app(page,async()=>{
    const code=page.locator('[data-tb="conv.scroller"] pre code').last(),prose=page.locator('[data-tb="conv.scroller"] [data-tb-data] p').last(),style=(target,name)=>target.evaluate((element,name)=>getComputedStyle(element)[name],name);await expect(code).toBeVisible();
    const face=await style(prose,"fontFamily");await openAppearance(page);const own=page.locator('[data-tb="settings.font"][data-tb-font="code"]');
    await hook(own,"settings.fontPick").click();await hook(page,"settings.fontField").fill("Consolas");await page.keyboard.press("Enter");await expect(hook(own,"settings.fontPick")).toContainText("Consolas");await expect(hook(own,"settings.fontPick")).toBeFocused();await hook(own,"settings.fontSize").click();await option(page,"14").click();
    await expect.poll(async()=>[await style(code,"fontFamily"),await style(code,"fontSize")]).toEqual([expect.stringMatching(/^"?Consolas/),"14px"]);expect([await style(prose,"fontFamily"),await style(prose,"fontSize")]).toEqual([face,"15px"]);
    await segment(page,"look.spacing","compact").click();await page.keyboard.press("Escape");const first=hook(page,"sidebar.row").first();await expect.poll(async()=>Math.round((await first.boundingBox()).height)).toBe(28);await first.focus();await page.keyboard.press("End");await expect(page.locator('[data-tb="sidebar.row"][data-tb-thread-id="th-999"]')).toBeVisible();
    // Read halfway through the thread, where a row begins in the upper half of the view, then make the conversation as wide as the window: that row stays where it is.
    const scroller=hook(page,"conv.scroller");await scroller.hover();await page.mouse.wheel(0,-6000);await page.waitForTimeout(400);
    const reading=()=>scroller.evaluate(view=>{const top=view.getBoundingClientRect().top,row=[...view.querySelectorAll("[data-tb-row-id]")].find(each=>{const at=each.getBoundingClientRect().top-top;return at>=0&&at<view.clientHeight/2});return row?[row.dataset.tbRowId,row.getBoundingClientRect().top-top]:null});
    for(let step=0;step<100&&!await reading();step++){await page.mouse.wheel(0,-120);await page.waitForTimeout(50)}
    // And of a long one that fills the view the same share stays above it, so the line at the view's top is the one that was.
    const share=()=>scroller.evaluate(view=>{const top=view.getBoundingClientRect().top,row=[...view.querySelectorAll("[data-tb-row-id]")].find(each=>each.getBoundingClientRect().bottom>top+1).getBoundingClientRect();return row.height>1300?Math.max(0,(top-row.top)/row.height):0});
    const table=page.locator('[data-tb="conv.scroller"] table').first(),cut=()=>table.evaluate(element=>{let box=element;while(box&&box.scrollWidth<=box.clientWidth+1&&!box.matches("[data-tb-row-id]"))box=box.parentElement;return !box.matches("[data-tb-row-id]")});
    const [key,at]=await reading(),was=await cut();await openAppearance(page);await segment(page,"look.width","full").click();await expect.poll(()=>token(page,"conv-w")).toBe("100%");await page.keyboard.press("Escape");await page.waitForTimeout(400);
    const now=await scroller.evaluate((view,key)=>view.querySelector(`[data-tb-row-id="${CSS.escape(key)}"]`).getBoundingClientRect().top-view.getBoundingClientRect().top,key);expect(Math.abs(now-at)).toBeLessThanOrEqual(2);expect([was,await cut()]).toEqual([true,false]);expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBe(0);
    for(let step=0;step<100&&!(await share()>0.3&&await share()<0.7);step++){await scroller.hover();await page.mouse.wheel(0,-120);await page.waitForTimeout(50)}
    const above=await share();expect(above).toBeGreaterThan(0.3);await openAppearance(page);await segment(page,"look.width","reading").click();await hook(page.locator('[data-tb="settings.font"][data-tb-font="conversation"]'),"settings.fontSize").click();await option(page,"20").click();
    await expect.poll(()=>style(prose,"fontSize")).toBe("20px");await page.keyboard.press("Escape");await page.waitForTimeout(400);expect(Math.abs(await share()-above)).toBeLessThan(0.05);
  },{path:"/next/thread/test",before:()=>withThread(page)});
});

test("SETTINGS-TYPE-01 b: a font that is not here or whose letters differ is refused where it was written, and nothing is posted; one that went away is named",async({page})=>{
  await app(page,async({posts})=>{
    await openAppearance(page);const own=use=>page.locator(`[data-tb="settings.font"][data-tb-font="${use}"]`),wrong=hook(page,"settings.wrong"),written=async(use,name)=>{await hook(own(use),"settings.fontPick").click();await hook(page,"settings.fontField").fill(name);await page.keyboard.press("Enter")};
    await expect(hook(own("conversation"),"settings.fontGone")).toHaveText("The font “Gone Sans” is not on this computer any more, so Inter shows.");await expect(own("terminal")).toHaveCount(0);
    await written("code","Fira Codee");await expect(wrong).toHaveText("The font “Fira Codee” is not on this computer.");await expect(hook(page,"settings.fontField")).toHaveAttribute("aria-invalid","true");await page.keyboard.press("Escape");await expect(hook(own("code"),"settings.fontPick")).toBeFocused();
    await written("code","Georgia");await expect(wrong).toHaveText("The letters of “Georgia” are not equally wide.");expect(posts).toEqual([]);await page.keyboard.press("Escape");
    await written("interface","Georgia");await expect(hook(own("interface"),"settings.fontPick")).toContainText("Georgia");expect(await token(page,"font-ui")).toMatch(/^"georgia", /);await expect.poll(()=>posts).toEqual([{nextUi:{fonts:{conversation:{family:"Gone Sans"},interface:{family:"Georgia"}}}}]);
    await hook(row(page,"look.fonts"),"settings.putBack").click();await expect.poll(()=>posts.at(-1)).toEqual({nextUi:{fonts:null}});await expect(hook(own("interface"),"settings.fontPick")).toContainText("Inter, the look's own");
  },{settings:{nextUi:{fonts:{conversation:{family:"Gone Sans"}}}}});
});

test("SETTINGS-MOTION-01 a to c, SETTINGS-TYPE-01 d: a slider moves with the hand and saves once, also when Settings closes meanwhile, contrast shows at every step, and with less motion asked for the row says that panels open at once",async({page})=>{
  await app(page,async({posts,saved})=>{
    await openAppearance(page);const contrast=picker(page,"look.contrast"),value=id=>hook(row(page,id),"settings.sliderValue");await expect(value("look.contrast")).toHaveText("As it came");const line=await token(page,"border");
    await contrast.focus();for(let step=0;step<3;step++)await page.keyboard.press("ArrowRight");await expect(value("look.contrast")).toHaveText("60% stronger");await expect.poll(()=>token(page,"border")).not.toBe(line);await expect.poll(()=>posts).toEqual([{nextUi:{contrast:80}}]);
    await hook(row(page,"look.contrast"),"settings.putBack").click();await expect.poll(()=>token(page,"border")).toBe(line);await hook(page,"settings.more").click();const panels=picker(page,"look.panels");await expect(value("look.panels")).toHaveText("At once");await expect(hook(page,"settings.still")).toHaveCount(0);posts.length=0;
    await panels.scrollIntoViewIfNeeded();const box=await panels.boundingBox(),x=ms=>box.x+8+(box.width-16)*ms/400;await page.mouse.move(x(0),box.y+box.height/2);await page.mouse.down();for(let ms=25;ms<=200;ms+=25)await page.mouse.move(x(ms),box.y+box.height/2);await expect(value("look.panels")).toHaveText("200 ms");expect(posts).toEqual([]);await page.mouse.up();
    await expect.poll(()=>posts).toEqual([{panelAnimationMs:200}]);expect(await token(page,"panel-animation-ms")).toBe("200ms");
    await panels.focus();await page.keyboard.press("End");await page.keyboard.press("Escape");await expect(modal(page)).toHaveCount(0);await expect.poll(async()=>(await saved()).panelAnimationMs).toBe(400);
    await page.emulateMedia({reducedMotion:"reduce"});await openAppearance(page);await hook(page,"settings.more").click();await expect(hook(page,"settings.still")).toHaveText("This computer asks for less motion, so panels open at once.");expect(await token(page,"panel-animation-ms")).toBe("0ms");
  });
});
