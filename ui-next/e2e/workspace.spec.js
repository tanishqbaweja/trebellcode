import {test,expect} from "@playwright/test";
import {agentStandIn,feedRecord,standInFeed,storedThread,rpcError,WITH_FEED} from "./agent-stand-in.js";
import {hook} from "./helpers.js";
import {routeNativeModels} from "./relay-bridge.js";

// The shell runs on the page's own socket. Hold individual replies so a second open, a changed record and a refused read can arrive
// in either order, without asking a harness to start a session.
const row=(page,id)=>page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${id}"]`);
const input=page=>hook(page,"composer.input");
const panel=page=>hook(page,"layout.panel");
const area=page=>page.evaluate(()=>document.activeElement.closest("[data-tb-area]")?.dataset.tbArea);
const thread=id=>storedThread(id,{model:"gpt-5.6",providerMeta:{permissionProfile:"supervised",modelProvider:"agentrouter"}});
const turn=i=>({id:`turn-${i}`,status:"completed",startedAtMs:Date.now()-i*20_000,durationMs:2_000,model:"gpt-5.6",permissionProfile:"supervised",itemsView:"full",
  items:[{type:"userMessage",id:`msg-${i}`,content:[{type:"text",text:`Question ${i}`}]},{type:"agentMessage",id:`reply-${i}`,text:`Answer ${i}.`}]});
const pageOfTurns={data:Array.from({length:20},(_,i)=>turn(i)),nextCursor:null};
function hold(){let release;const promise=new Promise(resolve=>{release=resolve});return {promise,release}}
async function workspace(page,{overrides={},count=4,path="/next/thread/a",settings={}}={}){
  const now=Date.now();
  const feed=standInFeed(Array.from({length:count},(_,i)=>feedRecord(i<4?"abcd"[i]:`extra-${i}`,{activityAtMs:now-i*1000,...(i===0?{title:"Fix the parser"}:{})})));
  const socket=await agentStandIn(page,{features:[...WITH_FEED,"submit"],answer:(method,params)=>{
    if(overrides[method])return overrides[method](params,feed);
    if(method==="trebell/threads/list")return feed.list(params);
    if(method==="thread/resume"||method==="thread/read")return {thread:thread(params.threadId)};
    if(method==="thread/turns/list")return pageOfTurns;
    if(method==="thread/name/set")return {thread:thread(params.threadId)};
    if(method==="thread/section/move"){
      socket.frame("trebell/threads/changed",feed.change(params.threadId,{section:{kind:params.sectionId?.toLowerCase()??"active",name:null}}));
      return {thread:thread(params.threadId)};
    }
  }});
  await page.route(/\/api\/settings$/,route=>route.fulfill({json:{defaultPermissionMode:"full",...settings}}));
  await routeNativeModels(page);
  await page.goto(path);
  await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
  return {socket,change:(id,patch)=>socket.frame("trebell/threads/changed",feed.change(id,patch))};
}

test("LAYOUT-HEADER-01, KEYS-LAYER-01: the feed names the project and title, rename saves once and only the feed changes the title",async({page})=>{
  const {socket,change}=await workspace(page);
  const title=hook(page,"header.title"),edit=hook(page,"header.titleEdit");
  await expect(hook(page,"header.project")).toHaveText("parser");
  await expect(title).toHaveText("Fix the parser");
  await expect(hook(page,"header.window")).toHaveCount(0);
  for(const [value,key] of [["Dropped","Escape"],["   ","Enter"],["Fix offsets","Enter"]]){
    await title.click();await expect(edit).toBeFocused();await edit.fill(value);
    await page.keyboard.press("Control+n");await expect(edit).toBeFocused();
    await edit.press(key);await expect(title).toBeFocused();await expect(title).toHaveText("Fix the parser");
  }
  await expect.poll(()=>socket.sent("thread/name/set").map(x=>x.params)).toEqual([{threadId:"a",name:"Fix offsets"}]);
  change("a",{title:"Fix offsets",project:null,run:"working"});
  await expect(title).toHaveText("Fix offsets");await expect(hook(page,"header.project")).toHaveText("General chat");
  await expect(row(page,"a")).toHaveAttribute("data-tb-state","working");
  change("a",{title:"Many words ".repeat(60),pending:"form"});
  await expect(row(page,"a")).toHaveAttribute("data-tb-state","form");
  expect(await title.evaluate(el=>el.scrollWidth>el.clientWidth&&getComputedStyle(el).textOverflow==="ellipsis")).toBe(true);
  await page.keyboard.press("Control+n");await expect(title).toHaveText("New thread");
});

test("LAYOUT-HEADER-01 d: the desktop bridge changes Maximize to Restore and each press goes to the window once",async({page})=>{
  await page.addInitScript(()=>{
    window.calls=[];window.trebellDesktop={maximized:async()=>true,onMaximized:fn=>{window.changed=fn;return ()=>{}},
      minimize:()=>window.calls.push("min"),maximize:()=>window.calls.push("max"),close:()=>window.calls.push("close")};
  });
  await workspace(page);
  const buttons=hook(page,"header.window");await expect(buttons).toHaveCount(3);
  await expect(buttons.nth(1)).toHaveAccessibleName("Restore");
  await buttons.first().click();await buttons.nth(1).click();await page.evaluate(()=>window.changed(false));
  await expect(buttons.nth(1)).toHaveAccessibleName("Maximize");await buttons.last().click();
  expect(await page.evaluate(()=>window.calls)).toEqual(["min","max","close"]);
  await page.keyboard.press("Control+Alt+b");await expect(hook(page,"panel.tab")).toBeFocused();
  await page.keyboard.press("Control+w");await expect(panel(page)).toBeHidden();
});

test("PERF-P3, PRIN-KEYS-01: typing in the composer does not search the page for command or focus targets even with a plain shortcut",async({page})=>{
  await workspace(page,{settings:{keybindingRules:[{command:"rightPanelToggle",key:"x"}]}});
  await expect(input(page)).toBeFocused();
  // Count document-wide lookups made synchronously by the window's key handlers, not the browser's own editing or painting.
  await page.evaluate(()=>{
    const queries=window.keyQueries=[];
    const lookup=document.querySelector;
    window.addEventListener("keydown",()=>{
      document.querySelector=function(selector){queries.push(selector);return lookup.call(this,selector)};
      window.addEventListener("keydown",()=>{document.querySelector=lookup},{once:true});
    },{capture:true,once:true});
  });
  await page.keyboard.press("x");
  await expect(input(page)).toHaveValue("x");
  await expect(panel(page)).toBeHidden();
  expect(await page.evaluate(()=>window.keyQueries)).toEqual([]);
  await row(page,"a").focus();
  await page.keyboard.press("x");
  await expect(panel(page)).toBeVisible();
  await expect(input(page)).toHaveValue("x");
});

test("LAYOUT-PANEL-01, LAYOUT-FOCUS-01: one Overview tab, restore without losing the reading place, F6 remembers each area and close returns focus",async({page})=>{
  await workspace(page);
  await expect(input(page)).toBeFocused();
  const list=hook(page,"conv.scroller");await expect(hook(page,"turn.item").first()).toBeVisible();
  await list.hover();await page.mouse.wheel(0,-670);await expect.poll(()=>list.evaluate(el=>el.scrollHeight-el.clientHeight-el.scrollTop)).toBeGreaterThan(600);
  const place=await list.evaluate(el=>el.scrollTop);
  await page.keyboard.press("Control+Alt+Shift+b");await expect(panel(page)).toBeHidden();
  await page.keyboard.press("Control+Alt+b");await expect(panel(page)).toHaveAttribute("data-tb-state","docked");
  await expect(hook(page,"panel.tab")).toBeFocused();await expect(panel(page).getByRole("tab")).toHaveText(["Overview"]);
  await expect(panel(page).getByRole("tabpanel")).toBeEmpty();
  await hook(page,"panel.maximize").click();await expect(panel(page)).toHaveAttribute("data-tb-state","maximized");
  await expect(hook(page,"panel.maximize")).toHaveAccessibleName("Restore");expect((await panel(page).boundingBox()).width).toBe(1336);
  await hook(page,"panel.maximize").click();await expect(panel(page)).toHaveAttribute("data-tb-state","docked");
  expect(Math.abs(await list.evaluate(el=>el.scrollTop)-place)).toBeLessThanOrEqual(1);
  await row(page,"c").focus();
  for(const next of ["conversation","composer","panel","sidebar"]){await page.keyboard.press("F6");await expect.poll(()=>area(page)).toBe(next)}
  await expect(row(page,"c")).toBeFocused();await page.keyboard.press("F6");await page.keyboard.press("Shift+F6");await expect(row(page,"c")).toBeFocused();
  await input(page).focus();await page.keyboard.press("Shift+F6");await expect.poll(()=>area(page)).toBe("conversation");
  await page.keyboard.press("Control+Alt+b");await expect(panel(page)).toBeHidden();await expect(input(page)).toBeFocused();
});

test("LAYOUT-RESIZE-01, LAYOUT-NARROW-01: the panel keeps its stored width across clamps and an overlay closes by Escape or its scrim",async({page})=>{
  await workspace(page);await hook(page,"header.panelToggle").click();
  const handle=page.locator('[data-tb="layout.resizer"][data-tb-pane="panel"]');await expect(handle).toHaveAttribute("aria-valuenow","440");
  await handle.press("End");await expect(handle).toHaveAttribute("aria-valuenow","820");
  await handle.press("Shift+ArrowRight");await expect(handle).toHaveAttribute("aria-valuenow","756");await handle.press("End");
  for(const [width,expected] of [[1280,616],[940,340],[901,340],[1600,820]]){
    await page.setViewportSize({width,height:900});await expect.poll(async()=>(await panel(page).boundingBox()).width).toBe(expected);
    await handle.press("End");expect(await page.evaluate(()=>JSON.parse(localStorage.getItem("trebell-next:layout")).rightPanelWidth)).toBe(820);
  }
  await page.setViewportSize({width:900,height:900});await expect(panel(page)).toHaveAttribute("data-tb-state","overlay");
  await expect(handle).toHaveCount(0);await expect(hook(page,"panel.tab")).toBeFocused();expect((await panel(page).boundingBox()).width).toBe(520);
  await page.keyboard.press("Escape");await expect(panel(page)).toBeHidden();await expect(hook(page,"header.panelToggle")).toBeFocused();
  await page.keyboard.press("Control+Alt+b");await hook(page,"layout.scrim").click({position:{x:8,y:90}});await expect(panel(page)).toBeHidden();
});

test("SIDEBAR-KEYS-01, KEYS-TYPE-01: one Tab stop, a page of rows, the opened thread takes focus and typing continues its draft",async({page})=>{
  await workspace(page,{count:130});await expect(row(page,"a")).toBeVisible();
  await expect(input(page)).toBeFocused();
  await hook(page,"sidebar.newThread").focus();await page.keyboard.press("Tab");
  await expect(row(page,"a"),await page.evaluate(()=>document.activeElement.outerHTML.slice(0,240))).toBeFocused();
  await page.keyboard.press("Tab");expect(await page.evaluate(()=>!!document.activeElement.closest('[data-tb="sidebar.list"]'))).toBe(false);
  await row(page,"a").focus();await page.keyboard.press("PageDown");
  await expect.poll(()=>page.evaluate(()=>Number(document.activeElement.dataset.tbEntry))).toBeGreaterThan(15);
  await page.keyboard.press("PageUp");
  await expect(row(page,"a"),await page.evaluate(()=>document.activeElement.outerHTML.slice(0,240))).toBeFocused();
  await page.keyboard.press("ArrowDown");await page.keyboard.press("Enter");await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id","b");
  await expect(input(page)).toBeFocused();await input(page).fill("Fix");await row(page,"c").focus();await page.keyboard.type("e");
  await expect(input(page)).toBeFocused();await expect(input(page)).toHaveValue("Fixe");
  await page.keyboard.press("Control+Shift+]");await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id","b");
  await row(page,"b").focus();await page.keyboard.press("Control+Shift+]");await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id","c");
  await expect(input(page)).toBeFocused();
});

test("KEYS-MATCH-01: later applicable rules win, unreadable conditions do not run and Stop uses the feed's running thread",async({page})=>{
  const settings={keyboardShortcuts:{sidebarToggle:"Ctrl+Alt+Y"},keybindingRules:[{command:"rightPanelToggle",key:"Ctrl+Alt+Y",when:"threadOpen && !rightPanelOpen"},
    {command:"newChat",key:"Ctrl+Alt+X",when:"!madeUp"},{command:"threadStop",key:"Ctrl+Alt+X"}]};
  const {socket,change}=await workspace(page,{settings});await expect(row(page,"a")).toBeVisible();
  await page.keyboard.press("Control+Alt+y");await expect(panel(page)).toBeVisible();await expect(hook(page,"layout.sidebar")).toBeVisible();
  await page.keyboard.press("Control+Alt+y");await expect(hook(page,"layout.sidebar")).toBeHidden();
  await page.keyboard.press("Control+Alt+x");await expect(hook(page,"thread")).toBeVisible();expect(socket.sent("turn/interrupt")).toEqual([]);
  change("a",{run:"working"});socket.frame("turn/started",{threadId:"a",turn:{...turn(25),id:"running",status:"inProgress",items:[]}});
  await expect(hook(page,"turn.stop")).toBeVisible();await page.keyboard.press("Control+Alt+x");
  await expect.poll(()=>socket.sent("turn/interrupt").map(x=>x.params)).toEqual([{threadId:"a",turnId:"running"}]);
});

test("LAYOUT-LOADING-01 d, SIDEBAR-OPEN-01 c: failed resume and newest page keep the row, give their own reason and share one Retry with the composer",async({page})=>{
  let opens=0;
  const {socket}=await workspace(page,{overrides:{"thread/resume":()=>{if(++opens===1)throw rpcError("Store unavailable");return {thread:thread("a")}},
    "thread/turns/list":()=>{if(opens===2)throw rpcError("Page could not load");return pageOfTurns}}});
  const failure=hook(page,"lane.openFailed");await expect(failure).toContainText("Could not open this thread. Store unavailable");
  await expect(hook(page,"lane.opening")).toHaveCount(0);await expect(hook(page,"sidebar.row").first()).toHaveAttribute("data-tb-thread-id","a");
  await input(page).fill("Keep my work");await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-reason","open-failed");
  await hook(page,"composer.retry").click();await expect(failure).toContainText("Page could not load");expect(opens).toBe(2);
  await hook(page,"lane.retry").dblclick();await expect(hook(page,"turn.item").first()).toBeVisible();await expect(failure).toHaveCount(0);
  expect(socket.sent("thread/resume")).toHaveLength(3);await expect(input(page)).toHaveValue("Keep my work");
  await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-state","ready");
});

test("SIDEBAR-OPEN-01 b: a late failure after a switch cannot replace the current reason or its retry",async({page})=>{
  const wait=hold();let b=0;
  const {socket}=await workspace(page,{overrides:{"thread/resume":async({threadId})=>{
    if(threadId==="a"){await wait.promise;throw rpcError("Left behind")}
    if(!b++)throw rpcError("Current thread failed");return {thread:thread(threadId)};
  }}});
  await expect.poll(()=>socket.sent("thread/resume").length).toBe(1);await row(page,"b").press("Enter");await expect(hook(page,"lane.openFailed")).toContainText("Current thread failed");
  wait.release();await page.waitForTimeout(250);await expect(hook(page,"lane.openFailed")).toContainText("Current thread failed");
  await expect(hook(page,"lane.openFailed")).not.toContainText("Left behind");await hook(page,"lane.retry").click();
  await expect(hook(page,"turn.item").first()).toBeVisible();expect(socket.sent("thread/resume").map(x=>x.params.threadId)).toEqual(["a","b","b"]);
});

test("COMPOSER-SEND-01: the harness is unknown while the list waits, Send says Opening the thread and sends no submit",async({page})=>{
  const wait=hold();const {socket}=await workspace(page,{overrides:{"trebell/threads/list":async(params,feed)=>{await wait.promise;return feed.list(params)}}});
  await input(page).fill("Keep this draft");const send=hook(page,"composer.send");await send.click({force:true});
  await expect(send).toHaveAccessibleName("Opening the thread");await expect(send).toHaveAttribute("title","Opening the thread");
  await input(page).press("Enter");expect(socket.sent("trebell/turn/submit")).toEqual([]);expect(socket.sent("thread/resume")).toEqual([]);
  wait.release();await expect(send).toHaveAttribute("data-tb-state","ready");await expect(input(page)).toHaveValue("Keep this draft");
  expect(socket.sent("trebell/turn/submit")).toEqual([]);await expect(hook(page,"header.title")).toHaveText("Fix the parser");
});

test("LAYOUT-LOADING-01: a failed harness lookup retries the safe record read, never a resume of another harness",async({page})=>{
  let attempts=0;const {socket}=await workspace(page,{path:"/next/thread/outside",overrides:{"thread/read":()=>{
    if(!attempts++)throw rpcError("Catalog unavailable");return {thread:storedThread("outside",{runtime:"claude"})};
  }}});
  await expect(hook(page,"lane.openFailed")).toContainText("Catalog unavailable");await hook(page,"lane.retry").click();
  await expect(hook(page,"harness.otherThread")).toBeVisible();expect(attempts).toBe(2);expect(socket.sent("thread/resume")).toEqual([]);
});

test("LAYOUT-NOTICES-01: a lost connection pushes down the lane without moving a row being read and clears on reconnect",async({page})=>{
  const wait=hold();let reads=0;
  const {socket}=await workspace(page,{overrides:{"trebell/threads/list":async(params,feed)=>{if(reads++)await wait.promise;return feed.list(params)}}});
  await expect(hook(page,"turn.item").first()).toBeVisible();const scroller=hook(page,"conv.scroller");
  await scroller.hover();await page.mouse.wheel(0,-700);await expect.poll(()=>scroller.evaluate(el=>el.scrollHeight-el.clientHeight-el.scrollTop)).toBeGreaterThan(650);
  const mark=hook(page,"turn.item").filter({hasText:"Question 6"}).first();await expect(mark).toBeVisible();const before=await mark.boundingBox();
  await socket.sockets[0].close();const notice=page.locator('[data-tb="notice"][data-tb-kind="connection"]');
  await expect(notice).toContainText(/Reconnecting|Catching up/,{timeout:1000});await expect(notice).toContainText("Catching up");
  await expect.poll(async()=>Math.abs((await mark.boundingBox()).y-before.y)).toBeLessThanOrEqual(1);
  wait.release();await expect(notice).toHaveCount(0);await expect.poll(async()=>Math.abs((await mark.boundingBox()).y-before.y)).toBeLessThanOrEqual(1);
});

for(const source of ["settings","usage","version"])test(`DESKTOP-BACK-01: ${source} asks the desktop to keep classic once, without relying on browser navigation`,async({page})=>{
  await page.addInitScript(()=>{
    window.classicCalls=0;
    window.trebellDesktop={ui:{useClassic:()=>{window.classicCalls++}}};
  });
  let back;
  if(source==="version"){
    await page.routeWebSocket(/\/api\/agent\/ws$/,ws=>ws.onMessage(raw=>{
      const {method,id}=JSON.parse(String(raw));if(id===undefined)return;
      ws.send(JSON.stringify(method==="trebell/hello"?{id,error:{code:-32602,message:"Version mismatch",data:{protocols:[2]}}}:{id,result:{}}));
    }));
    await page.goto("/next/");
    back=hook(page,"notice").getByRole("link",{name:"Back to classic",exact:true});
  }else{
    await workspace(page);
    await hook(page,`sidebar.${source}`).click();
    await expect(hook(page,"dialog.classicSettings")).toBeVisible();
    back=hook(page,"dialog.confirm");
  }
  const before=page.url();
  await expect(back).toBeVisible();
  await back.click();
  expect(page.url()).toBe(before);
  expect(await page.evaluate(()=>window.classicCalls)).toBe(1);
  await expect(back).toHaveAttribute("data-tb-action","backToClassic");
});

test("LAYOUT-NOTICES-01: both version answers, setup notices folded in order, Settings opens in a dialog and a new bootstrap clears setup",async({page})=>{
  let code=-32601,ready=false;
  await page.route(/\/api\/bootstrap$/,route=>route.fulfill({json:{agentRuntime:"native",agentRuntimeReady:ready,agentRuntimeStatus:"Needs setup",providerReady:ready}}));
  await page.routeWebSocket(/\/api\/agent\/ws$/,ws=>ws.onMessage(raw=>{
    const {method,id}=JSON.parse(String(raw));if(id===undefined)return;
    ws.send(JSON.stringify(method==="trebell/hello"?{id,error:{code,message:"Version mismatch",data:{protocols:[2]}}}:{id,result:{}}));
  }));
  await page.goto("/next/");const notices=hook(page,"notice");await expect(notices).toHaveCount(2);
  await expect(notices.first()).toContainText("older");await expect(notices.nth(1)).toContainText("Trebell Native has no API key");
  await expect(hook(page,"notices.more")).toHaveText("1 more");await hook(page,"notices.more").click();await expect(notices).toHaveCount(3);
  await expect(notices.last()).toContainText("Needs setup");await notices.nth(1).getByRole("button",{name:"Settings",exact:true}).click();
  await expect(hook(page,"dialog.classicSettings")).toBeVisible();await page.keyboard.press("Escape");await expect(hook(page,"dialog.classicSettings")).toHaveCount(0);
  ready=true;await page.evaluate(()=>window.dispatchEvent(new Event("focus")));await expect(notices).toHaveCount(1);
  code=-32602;await page.reload();await expect(notices.first()).toContainText("newer");await expect(notices.getByRole("button",{name:"Reload",exact:true})).toBeVisible();
  await expect(notices.getByRole("link",{name:"Back to classic",exact:true})).toHaveAttribute("href","/");
});

test("LAYOUT-HEADER-01: a record-only General chat never shows its backing folder as a project",async({page})=>{
  const outside=storedThread("outside",{name:"Scratch",cwd:"H:/work/backing",providerMeta:{projectless:true,permissionProfile:"supervised"}});
  await workspace(page,{path:"/next/thread/outside",overrides:{"thread/read":()=>({thread:outside}),"thread/resume":()=>({thread:outside})}});
  await expect(hook(page,"turn.item").first()).toBeVisible();
  await expect(hook(page,"header.title")).toHaveText("Scratch");
  await expect(hook(page,"header.project")).toHaveText("General chat");
  await expect(hook(page,"header.project")).not.toHaveAttribute("title",outside.cwd);
});

test("KEYS-TABLE-01: held Next and Previous keep stepping after the composer takes focus, fresh presses there do not",async({page})=>{
  await workspace(page);await expect(input(page)).toBeFocused();
  for(const [key,from,steps] of [["]","a","bcd"],["[","d","cba"]]){
    await row(page,from).focus();await page.keyboard.down("Control");await page.keyboard.down("Shift");
    for(const id of steps){
      await page.keyboard.down(key);
      await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id",id);
      await expect(input(page)).toBeFocused();
    }
    await page.keyboard.up(key);await page.keyboard.up("Shift");await page.keyboard.up("Control");
    await page.keyboard.press(`Control+Shift+${key==="]"?"[":"]"}`);
    await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id",steps.at(-1));
  }
});
