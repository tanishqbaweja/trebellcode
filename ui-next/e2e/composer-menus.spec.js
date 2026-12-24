import { test, expect } from "@playwright/test";
import { hook } from "./helpers.js";

// The gallery runs the same composer and timeline adapter for its threads and its new draft. Only the two file routes are stood in
// here, so a test can hold an answer or refuse a request without reading a real folder.
const box=page=>hook(page,"composer.input");
const menu=page=>hook(page,"composer.menu");
const options=page=>hook(page,"composer.menu.item");
const chips=page=>hook(page,"composer.chip");
const send=page=>hook(page,"composer.send");
const driver=(page,call,...args)=>page.evaluate(([call,args])=>window.__tbComposer[call](...args),[call,args]);
const sends=page=>driver(page,"sends");
const root="H:/work/parser";
const file=relativePath=>({relativePath,name:relativePath.split("/").at(-1),path:`${root}/${relativePath}`,isFile:true});
const login=file("src/login.js"),logout=file("src/logout.js"),parser=file("src/parser.mjs");
const search="**/api/workspace/search?*",attach="**/api/attachments/import";
const answer=(route,items)=>route.fulfill({json:{root,items}});
const imported=route=>route.fulfill({json:{files:[{path:route.request().postDataJSON().paths[0],size:72}]}});
const chosen=page=>page.locator('[data-tb="composer.menu.item"][aria-selected="true"]');
const commandList=page=>options(page).evaluateAll(rows=>rows.map(row=>row.dataset.tbCommand));
const hold=()=>{let release;const done=new Promise(resolve=>{release=resolve});return {done,release}};

async function visit(page,place){
  await page.locator(`[data-tb="gallery.composer.place"][data-tb-place="${place}"]`).click();
  await expect(hook(page,"composer")).toHaveAttribute("data-tb-draft",place==="new"?place:`thread:${place}`);
}
async function open(page,place="th-forty"){
  await page.goto("/next/gallery/composer");
  await expect(page.locator('[data-tb="conv.scroller"] [data-tb-row-id]').first()).toBeVisible();
  if(place!=="th-forty")await visit(page,place);
  await box(page).focus();
}
async function heldEnter(page){
  await page.keyboard.down("Enter");
  for(let i=0;i<5;i++)await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
}
async function caret(page,index){
  await box(page).evaluate((node,at)=>node.setSelectionRange(at,at),index);
}

test("COMPOSER-SLASH-01 a, b, c: commands on a thread and a new draft, held Enter completes once, then runs once without sending",async({page})=>{
  await open(page);
  await box(page).fill("/");
  await expect(menu(page)).toHaveAttribute("data-tb-kind","command");
  expect(await commandList(page)).toEqual(["compact","plan","model","palette","new"]);
  await page.keyboard.press("ArrowDown");
  await expect(chosen(page)).toHaveAttribute("data-tb-command","plan");
  await page.keyboard.press("Tab");
  await expect(box(page)).toHaveValue("/plan");
  await box(page).fill("/pl");
  await heldEnter(page);
  await expect(box(page)).toHaveValue("/plan");
  await heldEnter(page);
  const plan="Create a clear execution plan, then carry it out.";
  await expect(box(page)).toHaveValue(plan);
  await box(page).fill("/plan add tests");
  await page.keyboard.press("Enter");
  await expect(box(page)).toHaveValue(`${plan} add tests`);
  await box(page).fill("/new");
  await page.keyboard.press("Enter");
  await expect(hook(page,"composer")).toHaveAttribute("data-tb-draft","new");
  await box(page).fill("/");
  expect(await commandList(page)).toEqual(["plan","model","palette","new"]);
  await box(page).fill("/compact");
  await page.keyboard.press("Enter");
  await expect(box(page)).toHaveValue("/compact");
  await expect(hook(page,"composer.note")).toContainText("Could not run /compact.");
  expect(await sends(page)).toEqual([]);
});

test("COMPOSER-KEYS-01 d and SLASH-01 e: Escape keeps the menu shut across moves, a click and a thread visit, until an edit, and Enter then sends the draft as typed; unknown commands are text",async({page})=>{
  await open(page);
  await box(page).fill("/pl");
  await expect(menu(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(box(page)).toHaveValue("/pl");
  await page.keyboard.press("Home");
  await page.keyboard.press("End");
  await expect(menu(page)).toHaveCount(0);
  await visit(page,"new");
  await visit(page,"th-forty");
  await box(page).click();
  await expect(menu(page)).toHaveCount(0);
  await page.keyboard.type("a");
  await expect(menu(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Enter");
  await expect(box(page)).toHaveValue("");
  await box(page).fill("/unlisted");
  await expect(send(page)).toHaveAttribute("data-tb-state","ready");
  await page.keyboard.press("Enter");
  expect(await sends(page)).toMatchObject([{text:"/pla"},{text:"/unlisted"}]);
});

test("COMPOSER-SLASH-01: replacing a dismissed slash with the same text reopens the menu",async({page})=>{
  await open(page);
  await page.keyboard.type("/");
  for(const paste of [false,true]){
    await expect(menu(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu(page)).toHaveCount(0);
    await page.keyboard.press("Control+a");
    if(paste)await page.keyboard.insertText("/");
    else await page.keyboard.type("/");
    await expect(menu(page)).toHaveAttribute("data-tb-kind","command");
  }
  expect(await sends(page)).toEqual([]);
});

test("COMPOSER-SLASH-01: a partial command still completes with text after it once a mention is picked",async({page})=>{
  await page.route(search,route=>answer(route,[login]));
  await page.route(attach,imported);
  await open(page,"new");
  await box(page).fill("/pl check @log");
  await expect(chosen(page)).toHaveAttribute("data-tb-path",login.relativePath);
  await heldEnter(page);
  await expect(chips(page)).toHaveAttribute("data-tb-state","attached");
  await heldEnter(page);
  await expect(box(page)).toHaveValue("/plan check @src/login.js ");
  await heldEnter(page);
  await expect(box(page)).toHaveValue("Create a clear execution plan, then carry it out. check @src/login.js ");
  expect(await sends(page)).toEqual([]);
});

test("COMPOSER-SLASH-01 d: a full command runs while Send waits. The Settings dialog holds the keyboard and gives it back",async({page})=>{
  await open(page,"new");
  await driver(page,"models","loading","");
  await driver(page,"connect",false);
  await box(page).fill("/palette");
  await heldEnter(page);
  expect(await driver(page,"palettes")).toBe(1);
  await expect(box(page)).toHaveValue("");
  await box(page).fill("/model");
  await heldEnter(page);
  await expect(hook(page,"dialog.classicSettings")).toBeVisible();
  await expect(hook(page,"dialog.cancel")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(hook(page,"dialog.confirm")).toBeFocused();
  await expect(hook(page,"dialog.confirm")).toHaveAttribute("href","/");
  await page.keyboard.press("Tab");
  await expect(hook(page,"dialog.cancel")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(box(page)).toBeFocused();
  await expect(box(page)).toHaveValue("");
  expect(await sends(page)).toEqual([]);
});

test("COMPOSER-CONTEXT-01: Compact and the meter share a press. Refusal keeps the command with the server's reason and it can run again",async({page})=>{
  await open(page);
  await driver(page,"failCompact","th-forty","The thread is busy.");
  await driver(page,"holdReads","th-forty");
  await box(page).fill("/compact");
  await heldEnter(page);
  const meter=hook(page,"composer.context");
  await expect(meter).toHaveAttribute("data-tb-state","compacting");
  await meter.dispatchEvent("click");
  await box(page).press("Enter");
  const requests=async()=> (await driver(page,"sent")).filter(req=>req.method==="thread/compact/start");
  expect(await requests()).toHaveLength(1);
  await driver(page,"releaseReads");
  await expect(hook(page,"composer.note")).toContainText("Could not run /compact. The thread is busy.");
  await expect(box(page)).toHaveValue("/compact");
  await box(page).press("Enter");
  await expect(box(page)).toHaveValue("");
  await expect(hook(page,"composer.note")).toHaveCount(0);
  expect(await requests()).toHaveLength(2);
  expect(await sends(page)).toEqual([]);
});

test("COMPOSER-MENTION-01 a, b: only the word at the caret changes. Tab keeps punctuation and picks the highlight across a narrower search",async({page})=>{
  await page.route(search,route=>answer(route,[login,logout]));
  await page.route(attach,imported);
  await open(page);
  await box(page).fill("(see @log)");
  await caret(page,8);
  await expect(menu(page)).toHaveAttribute("data-tb-kind","mention");
  await expect(chosen(page)).toHaveAttribute("data-tb-path",login.relativePath);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.type("g");
  await expect(chosen(page)).toHaveAttribute("data-tb-path",logout.relativePath);
  await page.keyboard.press("Tab");
  await expect(box(page)).toHaveValue("(see @src/logout.js)");
  await expect(box(page)).toBeFocused();
  await expect(chips(page)).toHaveAttribute("data-tb-state","attached");
  await expect(menu(page)).toHaveCount(0);
  await page.keyboard.press("ArrowLeft");
  await expect(menu(page)).toHaveCount(0);
  await page.keyboard.press("Enter");
  expect(await sends(page)).toMatchObject([{text:"(see @src/logout.js)",chips:[{type:"mention",path:logout.relativePath}],attachments:[{path:logout.path,name:logout.name}]}]);
});

test("COMPOSER-MENTION-01 b: once a letter typed on leaves the highlighted file out the highlight is on the first, and Tab picks that one while the new search is still out",async({page})=>{
  const late=hold();
  await page.route(search,async route=>{
    if(new URL(route.request().url()).searchParams.get("q")==="logi")await late.done;
    await answer(route,[login,logout]);
  });
  await page.route(attach,imported);
  await open(page);
  await box(page).fill("Check @log");
  await expect(chosen(page)).toHaveAttribute("data-tb-path",login.relativePath);
  await page.keyboard.press("ArrowDown");
  await expect(chosen(page)).toHaveAttribute("data-tb-path",logout.relativePath);
  await page.keyboard.type("i");
  await expect(options(page)).toHaveCount(1);
  await expect(chosen(page)).toHaveAttribute("data-tb-path",login.relativePath);
  await page.keyboard.press("Tab");
  await expect(box(page)).toHaveValue("Check @src/login.js ");
  await expect(chips(page)).toHaveAttribute("data-tb-state","attached");
  late.release();
  await expect(menu(page)).toHaveCount(0);
  await expect(chips(page)).toHaveCount(1);
});

test("COMPOSER-MENTION-01 d, e: a thread left while a picked file attaches takes it in all the same: opened again before or after the file is in, the draft reads as typed, a press waits for the file and the message goes with it",async({page})=>{
  let gate=hold();
  await page.route(search,route=>answer(route,[login]));
  await page.route(attach,async route=>{await gate.done;await imported(route)});
  await open(page);
  for(const [place,lands] of [["th-forty","after"],["th-twenty","before"]]){
    gate=hold();
    await visit(page,place);
    await box(page).fill("Check @log");
    await expect(chosen(page)).toHaveAttribute("data-tb-path",login.relativePath);
    await page.keyboard.press("Enter");
    await page.keyboard.type("now");
    // The new draft shows nothing of it, and what is typed there can go.
    await visit(page,"new");
    await expect(chips(page)).toHaveCount(0);
    await box(page).fill("Start on the login page");
    await expect(send(page)).toHaveAttribute("data-tb-state","ready");
    if(lands==="before"){
      const landed=page.waitForResponse(attach);
      gate.release();
      await (await landed).finished();
    }
    await visit(page,place);
    await expect(box(page)).toHaveValue("Check @src/login.js now");
    await expect(menu(page)).toHaveCount(0);
    await box(page).focus();
    await page.keyboard.press("End");
    if(lands==="after"){
      await expect(chips(page)).toHaveAttribute("data-tb-state","attaching");
      await expect(send(page)).toHaveAttribute("title",`Sends once ${login.relativePath} is attached`);
      await page.keyboard.type("!");
      await page.keyboard.press("Enter");
      await expect(send(page)).toHaveAttribute("data-tb-state","waiting");
      expect(await sends(page)).toEqual([]);
      gate.release();
    }else{
      await expect(chips(page)).toHaveAttribute("data-tb-state","attached");
      await page.keyboard.press("Enter");
    }
    await expect.poll(async()=>(await sends(page)).filter(sent=>sent.place===place)).toHaveLength(1);
    expect((await sends(page)).at(-1)).toMatchObject({place,text:lands==="after"?"Check @src/login.js now!":"Check @src/login.js now",attachments:[{path:login.path,size:72}],chips:[{type:"mention",path:login.relativePath}]});
  }
  await visit(page,"new");
  await expect(box(page)).toHaveValue("Start on the login page");
  await expect(chips(page)).toHaveCount(0);
});

for(const away of [false,true])test(`COMPOSER-MENTION-01 c: Escape on the menu of a second word typed while the first file attaches keeps it shut once that file is in${away?", back from another thread,":""} and Enter sends the message with the first file alone`,async({page})=>{
  const gate=hold();
  await page.route(search,route=>answer(route,new URL(route.request().url()).searchParams.get("q")==="log"?[login]:[logout]));
  await page.route(attach,async route=>{await gate.done;await imported(route)});
  await open(page);
  await box(page).fill("Check @log");
  await expect(chosen(page)).toHaveAttribute("data-tb-path",login.relativePath);
  await page.keyboard.press("Enter");
  await page.keyboard.type("and @logout");
  await expect(chosen(page)).toHaveAttribute("data-tb-path",logout.relativePath);
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);
  if(away)await visit(page,"new");
  const landed=page.waitForResponse(attach);
  gate.release();
  await (await landed).finished();
  if(away){await visit(page,"th-forty");await box(page).click();await page.keyboard.press("End")}
  await expect(chips(page)).toHaveAttribute("data-tb-state","attached");
  await expect(menu(page)).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect.poll(()=>sends(page)).toHaveLength(1);
  expect(await sends(page)).toMatchObject([{text:"Check @src/login.js and @logout",attachments:[{path:login.path}],chips:[{type:"mention",path:login.relativePath}]}]);
});

test("COMPOSER-MENTION-01: a later word owns the menu even in text that starts with a slash",async({page})=>{
  await page.route(search,route=>answer(route,[login]));
  await page.route(attach,imported);
  await open(page,"new");
  await box(page).fill("/unknown compare @log");
  await expect(chosen(page)).toHaveAttribute("data-tb-path",login.relativePath);
  await heldEnter(page);
  await expect(box(page)).toHaveValue("/unknown compare @src/login.js ");
  await expect(chips(page)).toHaveAttribute("data-tb-state","attached");
  await expect(menu(page)).toHaveCount(0);
  await page.keyboard.press("Enter");
  expect(await sends(page)).toMatchObject([{text:"/unknown compare @src/login.js ",attachments:[{path:login.path}]}]);
});

test("COMPOSER-MENTION-01: picking a file in a plan keeps its import when the command expands",async({page})=>{
  const gate=hold();
  await page.route(search,route=>answer(route,[login]));
  await page.route(attach,async route=>{await gate.done;await imported(route)});
  await open(page);
  await box(page).fill("/plan check @log");
  await expect(chosen(page)).toHaveAttribute("data-tb-path",login.relativePath);
  await heldEnter(page);
  await expect(chips(page)).toHaveAttribute("data-tb-state","attaching");
  await heldEnter(page);
  await expect(box(page)).toHaveValue("Create a clear execution plan, then carry it out. check @src/login.js ");
  gate.release();
  await expect(chips(page)).toHaveAttribute("data-tb-state","attached");
  expect(await sends(page)).toEqual([]);
});

test("COMPOSER-MENTION-01 c: Escape sends plain text and General never searches",async({page})=>{
  const queries=[];
  await page.route(search,route=>{queries.push(new URL(route.request().url()).searchParams.get("q"));return answer(route,[login])});
  await open(page);
  await box(page).fill("@log");
  await expect(options(page)).toHaveCount(1);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Home");
  await page.keyboard.press("End");
  await expect(menu(page)).toHaveCount(0);
  await page.keyboard.press("Enter");
  await visit(page,"th-general");
  await box(page).fill("@par");
  await expect(send(page)).toHaveAttribute("data-tb-state","ready");
  await expect(menu(page)).toHaveCount(0);
  await page.keyboard.press("Enter");
  expect(queries).toEqual(["log"]);
  expect(await sends(page)).toMatchObject([{text:"@log",chips:[],attachments:[]},{text:"@par",chips:[],attachments:[]}]);
});

test("COMPOSER-MENTION-01 d, e: the new draft keeps typing on both sides of an attaching file. Send waits and goes once",async({page})=>{
  const gate=hold(),imports=[];
  await page.route(search,route=>answer(route,[login]));
  await page.route(attach,async route=>{imports.push(route.request().postDataJSON());await gate.done;await imported(route)});
  await open(page,"new");
  await box(page).fill("See @log");
  await expect(options(page)).toHaveCount(1);
  await heldEnter(page);
  await expect(chips(page)).toHaveAttribute("data-tb-state","attaching");
  await expect(chips(page)).toContainText("Attaching");
  await page.keyboard.type("now");
  await page.keyboard.press("Home");
  await page.keyboard.type("Please ");
  await expect(box(page)).toHaveValue("Please See @src/login.js now");
  await expect(send(page)).toHaveAttribute("title",`Sends once ${login.relativePath} is attached`);
  await heldEnter(page);
  await expect(send(page)).toHaveAttribute("data-tb-state","waiting");
  await send(page).dispatchEvent("click");
  expect(await sends(page)).toEqual([]);
  gate.release();
  await expect.poll(()=>sends(page)).toHaveLength(1);
  expect(imports).toEqual([{paths:[login.path]}]);
  expect(await sends(page)).toMatchObject([{place:"new",text:"Please See @src/login.js now",attachments:[{path:login.path,size:72}],chips:[{type:"mention",path:login.relativePath}]}]);
  await expect(chips(page)).toHaveCount(0);
});

test("COMPOSER-MENTION-01: a late search cannot offer another word's files. Erasing the pick cancels its import and its waiting send",async({page})=>{
  const slow=hold(),waiting=hold(),seen=[];
  await page.route(search,async route=>{
    const params=new URL(route.request().url()).searchParams;
    seen.push([params.get("path"),params.get("q")]);
    if(params.get("q")==="log"){await slow.done;return answer(route,[login])}
    return answer(route,[parser]);
  });
  await page.route(attach,async route=>{await waiting.done;await imported(route)});
  await open(page);
  await box(page).fill("@log");
  await expect.poll(()=>seen).toEqual([[root,"log"]]);
  await box(page).fill("@par");
  await expect(chosen(page)).toHaveAttribute("data-tb-path",parser.relativePath);
  slow.release();
  await options(page).click();
  await expect(chips(page)).toHaveAttribute("data-tb-state","attaching");
  await box(page).press("Enter");
  await expect(send(page)).toHaveAttribute("data-tb-state","waiting");
  await box(page).fill("Skip this file");
  await expect(chips(page)).toHaveCount(0);
  await expect(send(page)).toHaveAttribute("data-tb-state","ready");
  await visit(page,"new");
  await box(page).fill("Keep me");
  waiting.release();
  await expect(box(page)).toHaveValue("Keep me");
  await visit(page,"th-forty");
  await expect(box(page)).toHaveValue("Skip this file");
  await expect(chips(page)).toHaveCount(0);
  expect(await sends(page)).toEqual([]);
});

test("COMPOSER-MENTION-01: a change of project cancels a selected file in the same new draft. Its answer never attaches or sends",async({page})=>{
  const gate=hold(),requested=[];
  await page.route(search,route=>{
    const params=new URL(route.request().url()).searchParams;
    requested.push([params.get("path"),params.get("q")]);
    return answer(route,[login]);
  });
  await page.route(attach,async route=>{await gate.done;await imported(route)});
  await open(page,"new");
  await box(page).fill("@log");
  await expect(chosen(page)).toHaveAttribute("data-tb-path",login.relativePath);
  await page.keyboard.press("Enter");
  await expect(chips(page)).toHaveAttribute("data-tb-state","attaching");
  await send(page).click();
  await expect(send(page)).toHaveAttribute("data-tb-state","waiting");
  await driver(page,"newProject","H:/work/next");
  await expect(chips(page)).toHaveCount(0);
  await expect(send(page)).toHaveAttribute("data-tb-state","ready");
  gate.release();
  await box(page).fill("@lo");
  await expect(chosen(page)).toHaveAttribute("data-tb-path",login.relativePath);
  expect(requested).toEqual([[root,"log"],["H:/work/next","lo"]]);
  await expect(chips(page)).toHaveCount(0);
  expect(await sends(page)).toEqual([]);
});

test("COMPOSER-MENTION-01: a second word keeps its own menu while the first import finishes. Removing a chip also removes its context",async({page})=>{
  const gate=hold();
  await page.route(search,route=>answer(route,new URL(route.request().url()).searchParams.get("q")==="log"?[login]:[parser]));
  await page.route(attach,async route=>{await gate.done;await imported(route)});
  await open(page);
  await box(page).fill("@log");
  await expect(options(page)).toHaveCount(1);
  await page.keyboard.press("Enter");
  await page.keyboard.type("@par");
  await expect(chosen(page)).toHaveAttribute("data-tb-path",parser.relativePath);
  gate.release();
  await expect(chips(page)).toHaveAttribute("data-tb-state","attached");
  await expect(chosen(page)).toHaveAttribute("data-tb-path",parser.relativePath);
  await page.keyboard.press("Enter");
  await expect(chips(page)).toHaveCount(2);
  await expect(chips(page).last()).toHaveAttribute("data-tb-state","attached");
  await hook(page,"composer.chipRemove").first().click();
  await box(page).press("Enter");
  expect(await sends(page)).toMatchObject([{text:"@src/login.js @src/parser.mjs ",chips:[{type:"mention",path:parser.relativePath}],attachments:[{path:parser.path}]}]);
});

test("COMPOSER-MENTION-01: a waiting press survives a successful merge with a desktop file but not a removal",async({page})=>{
  const gate=hold();
  const alias={...login,path:`${root}/./${login.relativePath}`};
  await page.route(search,route=>answer(route,[alias]));
  await page.route(attach,async route=>{
    if(route.request().postDataJSON().paths[0]===alias.path)await gate.done;
    await route.fulfill({json:{files:[{path:login.path,size:72}]}});
  });
  await open(page,"new");
  await page.evaluate(path=>{window.trebellDesktop={pickFiles:async()=>[path]}},login.path);
  await hook(page,"composer.attach").click();
  await expect(chips(page)).toHaveAttribute("data-tb-state","attached");
  for(const cancel of [true,false]){
    await box(page).fill("@log");
    await expect(chosen(page)).toHaveAttribute("data-tb-path",login.relativePath);
    await page.keyboard.press("Enter");
    await expect(chips(page)).toHaveCount(2);
    await heldEnter(page);
    await expect(send(page)).toHaveAttribute("data-tb-state","waiting");
    if(cancel){
      await hook(page,"composer.chipRemove").last().click();
      await expect(send(page)).toHaveAttribute("data-tb-state","ready");
      await expect(chips(page)).toHaveCount(1);
      expect(await sends(page)).toEqual([]);
    }
  }
  gate.release();
  await expect.poll(()=>sends(page)).toHaveLength(1);
  expect(await sends(page)).toMatchObject([{text:"@src/login.js ",chips:[{type:"mention",path:login.relativePath}],attachments:[{path:login.path}]}]);
});

test("COMPOSER-MENTION-01: picking the next word leaves Retry for the earlier failure",async({page})=>{
  const gate=hold(),imports=[];
  await page.route(search,route=>answer(route,[login,parser]));
  await page.route(attach,async route=>{
    imports.push(route.request().postDataJSON().paths[0]);
    if(imports.length>1)return imported(route);
    await gate.done;
    await route.fulfill({status:400,json:{error:"Moved first file"}});
  });
  await open(page);
  await box(page).fill("@log");
  await expect(chosen(page)).toHaveAttribute("data-tb-path",login.relativePath);
  await page.keyboard.press("Enter");
  await page.keyboard.type("@par");
  await expect(chosen(page)).toHaveAttribute("data-tb-path",parser.relativePath);
  gate.release();
  await expect(chips(page)).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(chips(page)).toHaveAttribute("data-tb-state","attached");
  await expect(menu(page)).toContainText("Could not attach src/login.js. Moved first file");
  await menu(page).getByRole("button",{name:"Retry"}).click();
  await expect(chips(page)).toHaveCount(2);
  await expect(chips(page).last()).toHaveAttribute("data-tb-state","attached");
  expect(imports).toEqual([login.path,parser.path,login.path]);
  expect(await sends(page)).toEqual([]);
});

test("COMPOSER-MENTION-01 f: Retry repeats only the failed operation and keeps typing during import",async({page})=>{
  let searches=0,imports=0;
  const first=hold();
  await page.route(search,route=>++searches===1?route.fulfill({status:400,json:{error:"No index"}}):answer(route,[parser]));
  await page.route(attach,async route=>{
    if(++imports>1)return imported(route);
    await first.done;
    await route.fulfill({status:400,json:{error:"File moved"}});
  });
  await open(page);
  await box(page).fill("See (@par");
  await expect(menu(page)).toContainText("Could not search the project's files. No index");
  await menu(page).getByRole("button",{name:"Retry"}).click();
  await expect(options(page)).toHaveCount(1);
  await page.keyboard.press("Enter");
  await page.keyboard.type("again");
  await send(page).click();
  await expect(send(page)).toHaveAttribute("data-tb-state","waiting");
  first.release();
  await expect(menu(page)).toContainText("Could not attach src/parser.mjs. File moved");
  await expect(chips(page)).toHaveCount(0);
  await menu(page).getByRole("button",{name:"Retry"}).click();
  await expect(chips(page)).toHaveAttribute("data-tb-state","attached");
  await expect(box(page)).toHaveValue("See (@src/parser.mjs again");
  expect([searches,imports]).toEqual([2,2]);
  expect(await sends(page)).toEqual([]);
});

test("COMPOSER-KEYS-01: a composing Enter, Tab and Escape never pick, close, complete or send",async({page})=>{
  await page.route(search,route=>answer(route,[login]));
  await open(page);
  for(const text of ["/pl","@log"]){
    await box(page).fill(text);
    await expect(options(page)).toHaveCount(1);
    await box(page).evaluate(node=>{
      node.dispatchEvent(new CompositionEvent("compositionstart",{bubbles:true}));
      for(const key of ["Enter","Escape","Tab"])node.dispatchEvent(new KeyboardEvent("keydown",{key,bubbles:true,cancelable:true}));
      node.dispatchEvent(new CompositionEvent("compositionend",{bubbles:true}));
      node.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",isComposing:true,bubbles:true}));
      node.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",keyCode:229,bubbles:true}));
    });
    await expect(box(page)).toHaveValue(text);
    await expect(options(page)).toHaveCount(1);
    await expect(chips(page)).toHaveCount(0);
  }
  expect(await sends(page)).toEqual([]);
});

test("COMPOSER-HISTORY-01: newest first within this thread only, back to blank. Edits, an inner line and a chip keep their arrows",async({page})=>{
  await open(page);
  await box(page).fill("one\ntwo\nthree");
  await page.keyboard.press("Enter");
  await expect(hook(page,"turn.stop")).toBeVisible();
  // Stop is visible even before the submission starts its turn. History reads only the messages of turns the window holds.
  const last=page.locator('[data-tb="turn.item"][data-tb-kind="userMessage"]').last();
  await expect(last).toHaveAttribute("data-tb-turn-id","tu-101");
  await page.keyboard.press("ArrowUp");
  await expect(box(page)).toHaveValue("one\ntwo\nthree");
  await expect(box(page)).toHaveAttribute("data-tb-history","0");
  await caret(page,5);
  await page.keyboard.press("ArrowUp");
  await expect(box(page)).toHaveValue("one\ntwo\nthree");
  await page.keyboard.press("ArrowUp");
  await expect(box(page)).toHaveValue(/step 40$/);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Control+End");
  await page.keyboard.press("ArrowDown");
  await expect(box(page)).toHaveValue("");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.type("!");
  await page.keyboard.press("Control+Home");
  await page.keyboard.press("ArrowUp");
  await expect(box(page)).toHaveAttribute("data-tb-history","-1");
  await expect(box(page)).toHaveValue(/!/);
  await visit(page,"th-twenty");
  await expect(last).toHaveAttribute("data-tb-turn-id","tu-20");
  await box(page).press("ArrowUp");
  await expect(box(page)).toHaveValue(/step 20$/);
  await box(page).fill("");
  await page.locator('input[type="file"]').setInputFiles({name:"notes.txt",mimeType:"text/plain",buffer:Buffer.from("example")});
  await expect(chips(page)).toHaveAttribute("data-tb-state","attached");
  await box(page).press("ArrowUp");
  await expect(box(page)).toHaveValue("");
});
