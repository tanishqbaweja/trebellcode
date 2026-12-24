import {test,expect} from "@playwright/test";
import {agentStandIn,feedRecord,standInFeed,storedThread,rpcError,WITH_FEED} from "./agent-stand-in.js";
import {routeNativeModels} from "./relay-bridge.js";
import {hook} from "./helpers.js";

const row=(page,id)=>page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${id}"]`);
const section=(page,name)=>page.locator(`[data-tb="sidebar.section"][data-tb-section="${name}"]`);
const toast=page=>hook(page,"toast.undo");
const current=page=>hook(page,"thread");
async function pick(page,id,action,double=false){
  await row(page,id).press("Shift+F10");const item=page.locator(`[data-tb="sidebar.menu.item"][data-tb-action="${action}"]`);
  await expect(item).toBeVisible();if(double)await item.dblclick();else await item.click();
}
async function sidebar(page,{refuse=()=>false,hold=null,forkWait=null,harness="native"}={}){
  const now=Date.now();const feed=standInFeed(["a","b","c"].map((id,i)=>feedRecord(id,{activityAtMs:now-i*1000,...(id==="b"?{harness}:{})})));
  const meta=[],events=[];
  const thread=id=>storedThread(id,{name:`Thread ${id}`,...(id==="b"||id==="copy"?{runtime:harness}:{}),model:"gpt-5.6",providerMeta:{permissionProfile:"supervised",modelProvider:"agentrouter"}});
  const change=(id,patch)=>socket.frame("trebell/threads/changed",feed.change(id,patch));
  const others=harness==="native"?{}:{features:[...WITH_FEED,"submit"],relayThreads:()=>[harness],harnessSends:()=>["native",harness]};
  const socket=await agentStandIn(page,{...others,answer:async(method,params)=>{
    events.push(method);if(refuse(method,params))throw rpcError("Thread not found");const {threadId:id,sectionId}=params;
    switch(method){
      case "trebell/threads/list":return feed.list(params);
      case "thread/read":return {thread:thread(id)};
      case "trebell/thread/view":return {thread:{...thread(id),historyMode:"paginated"}};
      case "thread/resume":if(hold)await hold(id);return {thread:thread(id)};
      case "thread/turns/list":return {data:[],nextCursor:null};
      case "thread/section/move":change(id,{section:{kind:sectionId?.toLowerCase()??"active",name:null}});return {thread:thread(id)};
      case "thread/delete":socket.frame("trebell/threads/changed",{threads:[],removed:[id],seq:feed.seq+1});return {ok:true};
      case "thread/archive":change(id,{archived:true});return {thread:{...thread(id),archived:true}};
      case "thread/unarchive":change(id,{archived:false});return {thread:thread(id)};
      case "thread/fork":
        if(forkWait)await forkWait;
        change("copy",feedRecord("copy",{activityAtMs:now+1000,harness}));return {thread:thread("copy")};
    }
  }});
  await page.route(/\/api\/thread-meta$/,async route=>{
    const {threadId,patch}=route.request().postDataJSON();meta.push(patch);events.push("meta");
    if("snoozedUntil" in patch)change(threadId,{snoozedUntil:patch.snoozedUntil});await route.fulfill({json:{ok:true}});
  });
  await routeNativeModels(page);await page.goto("/next/thread/a");await expect(row(page,"a")).toBeVisible();
  return {socket,events,meta};
}

test("SIDEBAR-DELETE-01, KEYS-RETURN-01: Delete is safe on a double press, Cancel and Escape return focus, confirmation removes one row and gives focus to its successor",async({page})=>{
  const {socket}=await sidebar(page);await hook(page,"composer.input").fill("Keep");
  const cancel=hook(page,"dialog.cancel"),confirm=hook(page,"dialog.confirm");
  for(const key of ["Escape","Enter","Tab"]){
    await pick(page,"b","delete",true);await expect(hook(page,"dialog.delete")).toContainText("Delete “Thread b”? This cannot be undone.");
    await expect(cancel).toBeFocused();await page.keyboard.type("z");await expect(hook(page,"composer.input")).toHaveValue("Keep");
    await page.keyboard.press("Control+n");await expect(current(page)).toBeVisible();await page.keyboard.press(key);
    if(key!=="Tab"){await expect(row(page,"b")).toBeFocused();expect(socket.sent("thread/delete")).toEqual([])}
  }
  await expect(confirm).toBeFocused();await page.keyboard.press("Enter");await expect(row(page,"b")).toHaveCount(0);
  await expect(row(page,"c"),await page.evaluate(()=>document.activeElement.outerHTML.slice(0,240))).toBeFocused();expect(socket.sent("thread/delete").map(x=>x.params)).toEqual([{threadId:"b"}]);await expect(toast(page)).toHaveCount(0);
});

test("SIDEBAR-ARCHIVE-01: archiving the shown thread leaves its pending open, Undo puts the row back in place and the draft stays",async({page})=>{
  let release;const wait=new Promise(resolve=>{release=resolve});const {socket}=await sidebar(page,{hold:()=>wait});
  await expect.poll(()=>socket.sent("thread/resume").length).toBe(1);await pick(page,"a","archive");await expect(hook(page,"home")).toBeVisible();
  await expect(row(page,"a")).toHaveCount(0);await expect(row(page,"b")).toBeFocused();await expect(toast(page)).toContainText("Thread archived");
  release();await hook(page,"toast.undoButton").click();await expect(row(page,"a")).toBeVisible();await expect(hook(page,"sidebar.row").first()).toHaveAttribute("data-tb-thread-id","a");
  expect(socket.sent("thread/archive")).toHaveLength(1);expect(socket.sent("thread/unarchive")).toHaveLength(1);await expect(hook(page,"home")).toBeVisible();
});

for(const action of ["archive","delete"])test(`SIDEBAR-ARCHIVE-01, SIDEBAR-DELETE-01: ${action} of the shown thread keeps its project and the next row's keyboard focus`,async({page})=>{
  // The same folder in a different environment was opened last. It must not be the new draft's destination.
  const projects=[
    {id:"other",name:"Other environment",path:"H:/work/parser",environmentId:"other",effectiveSettings:{defaultPermissionMode:"full"}},
    {id:"parser",name:"Local parser",path:"H:/work/parser",environmentId:null,effectiveSettings:{defaultPermissionMode:"read-only"}},
  ];
  await page.route(/\/api\/projects$/,route=>route.fulfill({json:{projects}}));
  const {socket}=await sidebar(page);
  await expect(current(page)).toHaveAttribute("data-tb-thread-id","a");
  await pick(page,"a",action);
  if(action==="delete")await hook(page,"dialog.confirm").click();
  await expect(row(page,"a")).toHaveCount(0);
  await expect(hook(page,"start.projectPicker")).toContainText("Local parser");
  await expect(hook(page,"composer.access")).toHaveAttribute("data-tb-access","read-only");
  await expect(row(page,"b")).toBeFocused();
  expect(socket.sent(`thread/${action}`)).toHaveLength(1);
  expect(socket.sent("trebell/turn/submit")).toHaveLength(0);
});

test("SIDEBAR-MOVE-01, SIDEBAR-UNDO-01: settle targets the thread opening now, Undo works outside a field, another action replaces the countdown and a refusal explains itself",async({page})=>{
  let release,fail=false;const wait=new Promise(resolve=>{release=resolve});
  const {socket}=await sidebar(page,{hold:id=>id==="b"?wait:null,refuse:method=>fail&&method==="thread/section/move"});
  await row(page,"b").press("Enter");await expect(current(page)).toHaveAttribute("data-tb-thread-id","b");await page.keyboard.press("Control+Shift+s");
  await expect(toast(page)).toContainText("Thread settled");expect(socket.sent("thread/section/move")[0].params).toMatchObject({sectionId:"Settled",threadId:"b"});
  await row(page,"a").focus();await page.keyboard.press("Control+z");await expect(row(page,"b")).toBeVisible();await expect(toast(page)).toHaveCount(0);
  await pick(page,"a","archive");await expect(current(page)).toHaveAttribute("data-tb-thread-id","b");await expect(toast(page)).toContainText("Thread archived");release();
  await pick(page,"c","pin");await expect(toast(page)).toContainText("Thread pinned");await expect(toast(page)).toHaveAttribute("data-tb-remaining","5");
  fail=true;await hook(page,"toast.undoButton").click();await expect(page.getByText(/Could not put back “Thread c”/).first()).toBeVisible();
  await expect(hook(page,"sidebar.failure")).toContainText("Thread not found");await expect(section(page,"pinned")).toBeVisible();
});

test("SIDEBAR-SNOOZE-01: Until in the past stays off, For two hours writes before moving and Wake and Undo keep the time",async({page})=>{
  const {meta,events}=await sidebar(page);await pick(page,"b","snooze");await expect(hook(page,"dialog.snooze")).toBeVisible();
  await hook(page,"snooze.until").click();await page.getByLabel("Date and time").fill("2000-01-01T09:00");
  await expect(hook(page,"dialog.confirm")).toBeDisabled();await expect(hook(page,"dialog.snooze")).toContainText("Pick a time in the future.");
  await page.keyboard.press("Escape");await expect(row(page,"b")).toBeFocused();expect(meta).toEqual([]);
  await pick(page,"b","snooze");await page.getByLabel("How long").fill("2");await expect(hook(page,"snooze.wakes")).toContainText("Wakes");
  await hook(page,"dialog.confirm").click();await expect(toast(page)).toContainText("Thread snoozed");const wake=meta[0].snoozedUntil;
  expect(Math.abs(wake-Date.now()-7200000)).toBeLessThan(10000);expect(events.indexOf("meta")).toBeLessThan(events.indexOf("thread/section/move"));
  await section(page,"snoozed").click();await expect(row(page,"b")).toContainText("Wakes");await pick(page,"b","wake");
  await expect(toast(page)).toContainText("Thread woken");expect(meta.at(-1).snoozedUntil).toBeNull();await hook(page,"toast.undoButton").click();
  await expect(row(page,"b")).toContainText("Wakes");await expect.poll(()=>meta.at(-1).snoozedUntil).toBe(wake);
});

test("SIDEBAR-FAIL-01: refused moves and clipboard writes leave the row, a failed snooze restores its time and the next success clears the line",async({page})=>{
  await page.addInitScript(()=>{Object.defineProperty(navigator,"clipboard",{value:{writeText:async()=>{throw Error("Refused")}}});document.execCommand=()=>false});
  let refuse=true;const {meta}=await sidebar(page,{refuse:method=>refuse&&method==="thread/section/move"});const failure=hook(page,"sidebar.failure");
  await pick(page,"b","pin");await expect(failure).toContainText("Could not pin “Thread b”.");await expect(failure).toContainText("Thread not found");
  await expect(row(page,"b")).toBeVisible();await expect(section(page,"pinned")).toHaveCount(0);
  await pick(page,"b","copyId");await expect(failure).toContainText("Could not copy the ID of “Thread b”.");
  await pick(page,"b","snooze");await hook(page,"dialog.confirm").click();await expect(failure).toContainText("Could not snooze");expect(meta.at(-1).snoozedUntil).toBeNull();
  refuse=false;await pick(page,"a","pin");await expect(toast(page)).toContainText("Thread pinned");await expect(failure).toHaveCount(0);
});

test("SIDEBAR-FAIL-01 b: with the connection down an Archive and a Pin say so and send nothing, and Delete says so before it asks; the row and the shown thread stay",async({page})=>{
  const {socket}=await sidebar(page);const failure=hook(page,"sidebar.failure");
  await expect(hook(page,"composer.input")).toBeVisible();
  // The next socket opens and gets no answer, so the window stays without a connection.
  await page.routeWebSocket(/\/api\/agent\/ws$/,ws=>{ws.onMessage(()=>{})});
  await socket.sockets[0].close();
  await expect(hook(page,"layout.shell")).not.toHaveAttribute("data-tb-connection","ready");
  for(const action of ["archive","pin","delete"]){
    await pick(page,"b",action);
    await expect(failure).toHaveAttribute("data-tb-action",action);
    await expect(failure).toHaveText("The connection to Trebell's server is down, so nothing was changed.");
    await expect(hook(page,"dialog.delete")).toHaveCount(0);
    await expect(row(page,"b")).toBeVisible();
  }
  await expect(toast(page)).toHaveCount(0);
  await expect(current(page)).toHaveAttribute("data-tb-thread-id","a");
  for(const method of ["thread/archive","thread/section/move","thread/delete"])expect(socket.sent(method),method).toEqual([]);
});

test("SIDEBAR-FAIL-01, SIDEBAR-DELETE-01: a Delete the server refuses names the thread with the reason, from the mouse and from the keyboard, keeps it listed and writes nothing in the shown thread",async({page})=>{
  const {socket}=await sidebar(page,{refuse:method=>method==="thread/delete"});
  await expect(hook(page,"composer.input")).toBeVisible();
  // The composer names its model once the list has come.
  await expect(hook(page,"composer.model")).toContainText("GPT");
  const shown=()=>current(page).innerText();const before=await shown();
  for(const press of [()=>hook(page,"dialog.confirm").click(),async()=>{await hook(page,"dialog.confirm").focus();await page.keyboard.press("Enter")}]){
    await pick(page,"b","delete");await press();
    await expect(hook(page,"sidebar.failure")).toContainText("Could not delete “Thread b”.");
    await expect(hook(page,"sidebar.failure")).toContainText("Thread not found");
    await expect(hook(page,"dialog.delete")).toHaveCount(0);
    await expect(row(page,"b")).toBeVisible();
    await expect(row(page,"b")).toBeFocused();
  }
  expect(socket.sent("thread/delete")).toHaveLength(2);
  expect(await shown(),"nothing written in the shown thread").toBe(before);
});

test("SIDEBAR-UNDO-01: an Undo toast counts down from 5, and one that takes another's place starts at 5 again",async({page})=>{
  await sidebar(page);
  await pick(page,"b","pin");
  await expect(toast(page)).toHaveAttribute("data-tb-remaining","5");
  await expect(toast(page)).toHaveAttribute("data-tb-remaining","3",{timeout:4000});
  await pick(page,"c","archive");
  await expect(toast(page)).toContainText("Thread archived");
  await expect(toast(page)).toHaveAttribute("data-tb-remaining","5");
  await expect(toast(page)).toHaveAttribute("data-tb-remaining","4",{timeout:2000});
  await expect(toast(page)).toHaveCount(0,{timeout:8000});
});

test("SIDEBAR-FORK-01: a double press forks once with the source model, provider, folder and access and opens the copy",async({page})=>{
  const {socket}=await sidebar(page);await pick(page,"b","fork",true);
  await expect(row(page,"copy")).toHaveAttribute("aria-current","page");await expect(hook(page,"sidebar.row").first()).toHaveAttribute("data-tb-thread-id","copy");
  expect(socket.sent("thread/fork")).toHaveLength(1);expect(socket.sent("thread/fork")[0].params).toMatchObject({threadId:"b",model:"gpt-5.6",modelProvider:"agentrouter",cwd:"H:/work/parser",permissionProfile:"supervised",sandbox:"workspace-write",approvalPolicy:"on-request"});
  await expect(row(page,"b")).toBeVisible();await expect(current(page)).toHaveAttribute("data-tb-thread-id","copy");
});

for(const action of ["archive","pin"])test(`SIDEBAR-UNDO-01: a failed metadata write after ${action} keeps the change and its Undo`,async({page})=>{
  const {socket}=await sidebar(page);
  await page.route(/\/api\/thread-meta$/,route=>route.fulfill({status:400,json:{error:"Metadata unavailable"}}));
  await pick(page,"a",action);
  if(action==="archive")await expect(hook(page,"home")).toBeVisible();
  else await expect(section(page,"pinned")).toBeVisible();
  await expect(toast(page)).toContainText(action==="archive"?"Thread archived":"Thread pinned");
  const warning=hook(page,"sidebar.metaFailed");
  await expect(warning).toContainText("Thread a");await expect(warning).toContainText("Metadata unavailable");
  await expect(hook(page,"sidebar.failure")).toHaveCount(0);
  await hook(page,"toast.undoButton").click();
  if(action==="archive")await expect.poll(()=>socket.sent("thread/unarchive").length).toBe(1);
  else await expect(section(page,"pinned")).toHaveCount(0);
  await expect(row(page,"a")).toBeVisible();await expect(hook(page,"sidebar.failure")).toHaveCount(0);
});

test("SIDEBAR-MENU-01 e, SIDEBAR-FORK-01: a Codex thread is pinned, renamed, settled from the keyboard and forked as a Native one, and its fork names nothing of the composer's",async({page})=>{
  const {socket,meta}=await sidebar(page,{harness:"codex"});
  await pick(page,"b","pin");await expect(section(page,"pinned")).toBeVisible();await expect(toast(page)).toContainText("Thread pinned");
  expect(socket.sent("thread/section/move").map(x=>x.params)).toEqual([{threadId:"b",sectionId:"Pinned",beforeThreadId:null}]);await expect.poll(()=>meta).toEqual([{sectionName:"Pinned"}]);
  await row(page,"b").click();await hook(page,"header.title").click();await hook(page,"header.titleEdit").fill("Offsets");await page.keyboard.press("Enter");
  await expect.poll(()=>socket.sent("thread/name/set").map(x=>x.params)).toEqual([{threadId:"b",name:"Offsets"}]);
  await row(page,"b").focus();await page.keyboard.press("Control+Shift+S");await expect.poll(()=>socket.sent("thread/section/move").at(-1).params.sectionId).toBe("Settled");
  await section(page,"settled").click();await pick(page,"b","fork",true);await expect(page).toHaveURL(/\/next\/thread\/copy$/);
  expect(socket.sent("thread/fork").map(x=>x.params)).toEqual([{threadId:"b",cwd:"H:/work/parser",threadSource:"trebell-code",excludeTurns:true}]);
});

test("SIDEBAR-UNDO-01: an older Pin answering late cannot take Undo away from a newer Archive",async({page})=>{
  const {socket}=await sidebar(page);
  const hold=Promise.withResolvers();
  await page.route(/\/api\/thread-meta$/,async route=>{
    if(route.request().postDataJSON().threadId==="a")await hold.promise;
    await route.fulfill({json:{ok:true}});
  });
  const pin=page.waitForResponse(response=>response.url().endsWith("/api/thread-meta")&&response.request().postDataJSON().threadId==="a");
  await pick(page,"a","pin");await expect(section(page,"pinned")).toBeVisible();
  await pick(page,"b","archive");await expect(toast(page)).toContainText("Thread archived");
  hold.resolve();await (await pin).finished();
  await hook(page,"toast.undoButton").click();
  await expect.poll(()=>socket.sent("thread/unarchive").map(x=>x.params.threadId)).toEqual(["b"]);
  await expect(section(page,"pinned")).toBeVisible();await expect(row(page,"b")).toBeVisible();
});

test("SIDEBAR-FORK-01: a delayed fork joins the list without taking over a newer open",async({page})=>{
  const hold=Promise.withResolvers();const {socket}=await sidebar(page,{forkWait:hold.promise});
  await pick(page,"a","fork");await expect.poll(()=>socket.sent("thread/fork").length).toBe(1);
  await row(page,"b").press("Enter");await expect(current(page)).toHaveAttribute("data-tb-thread-id","b");
  hold.resolve();await expect(row(page,"copy")).toBeVisible();
  await expect(row(page,"b")).toHaveAttribute("aria-current","page");
  await expect(current(page)).toHaveAttribute("data-tb-thread-id","b");
  expect(socket.sent("thread/resume").map(x=>x.params.threadId)).not.toContain("copy");
});
