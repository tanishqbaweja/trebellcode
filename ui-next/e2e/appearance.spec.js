import { test, expect } from "@playwright/test";
import { hook } from "./helpers.js";

// The first frame's appearance (PRIN-LOOK-01 c, LAYOUT-LOADING-01 a) and the browser storage the new UI shares with the classic UI
// (WIRE-COEXIST-01): the new UI keeps its appearance in its own key, seeds it once from the classic's trebell-appearance-v1 while it
// has none, and never writes a key of the classic's.

const OWN="trebell-next:appearance",CLASSIC="trebell-appearance-v1";
const CANVAS={dark:"#131312",light:"#F7F5F1"};

// Sets the storage from a page of the same origin that runs no app (the server's health answer), before /next/ loads.
async function withStorage(page,local,session={}){
  await page.goto("/api/health");
  await page.evaluate(([local,session])=>{
    localStorage.clear();sessionStorage.clear();
    for(const [key,value] of Object.entries(local))localStorage.setItem(key,value);
    for(const [key,value] of Object.entries(session))sessionStorage.setItem(key,value);
  },[local,session]);
}
// Records the theme and the canvas colour as the page draws its first frame, before any script of the app has run.
async function recordFirstFrame(page){
  await page.addInitScript(()=>{
    requestAnimationFrame(()=>{
      const root=document.documentElement;
      window.__firstFrame={theme:root.getAttribute("data-tb-theme"),canvas:getComputedStyle(root).getPropertyValue("--canvas").trim()};
    });
  });
}
const firstFrame=page=>page.waitForFunction(()=>window.__firstFrame).then(handle=>handle.jsonValue());
const storage=page=>page.evaluate(()=>({
  local:Object.fromEntries(Object.keys(localStorage).map(key=>[key,localStorage.getItem(key)])),
  session:Object.fromEntries(Object.keys(sessionStorage).map(key=>[key,sessionStorage.getItem(key)])),
}));

test("WIRE-COEXIST-01 b, LAYOUT-LOADING-01 a: on a first run the classic's light seeds the new UI's own key, its first frame is light, and the classic's key is read once and never written",async({page})=>{
  const classic=JSON.stringify({mode:"light",theme:"dark"});
  await withStorage(page,{[CLASSIC]:classic});
  await page.route(/\/api\/settings$/,route=>route.fulfill({json:{}}));
  await recordFirstFrame(page);
  await page.goto("/next/");
  expect(await firstFrame(page)).toEqual({theme:"light",canvas:CANVAS.light});
  await expect(hook(page,"layout.shell")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-tb-theme","light");
  let held=await storage(page);
  expect(JSON.parse(held.local[OWN])).toEqual({mode:"light"});
  expect(held.local[CLASSIC]).toBe(classic);
  // The classic UI turns dark later: the new UI has its own key now, so it keeps light until the settings say otherwise.
  const darker=JSON.stringify({mode:"dark",theme:"midnight"});
  await page.evaluate(([key,value])=>localStorage.setItem(key,value),[CLASSIC,darker]);
  await page.reload();
  expect(await firstFrame(page)).toEqual({theme:"light",canvas:CANVAS.light});
  held=await storage(page);
  expect(held.local[CLASSIC]).toBe(darker);
  expect(JSON.parse(held.local[OWN])).toEqual({mode:"light"});
});

test("PRIN-LOOK-01 c: the new UI's own key wins over the classic's for the first frame",async({page})=>{
  await withStorage(page,{[OWN]:JSON.stringify({mode:"dark",theme:"default"}),[CLASSIC]:JSON.stringify({mode:"light",theme:"dark"})});
  await page.emulateMedia({colorScheme:"light"});
  await page.route(/\/api\/settings$/,route=>route.fulfill({json:{}}));
  await recordFirstFrame(page);
  await page.goto("/next/");
  expect(await firstFrame(page)).toEqual({theme:"dark",canvas:CANVAS.dark});
  await expect(hook(page,"layout.shell")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
});

test("U1-1 appearance: with neither key the first frame follows the browser's light or dark preference, and nothing is written",async({page})=>{
  for(const colorScheme of ["light","dark"]){
    await withStorage(page,{});
    await page.emulateMedia({colorScheme});
    await page.route(/\/api\/settings$/,route=>route.fulfill({json:{}}));
    await recordFirstFrame(page);
    await page.goto("/next/");
    expect(await firstFrame(page)).toEqual({theme:colorScheme,canvas:CANVAS[colorScheme]});
    await expect(hook(page,"layout.shell")).toBeVisible();
    const held=await storage(page);
    expect(held.local,"nothing is cached before the person's appearance is known").toEqual({});
  }
  // While the mode is the system's, the page follows a change of the browser's preference.
  await page.emulateMedia({colorScheme:"light"});
  await expect(page.locator("html")).toHaveAttribute("data-tb-theme","light");
  await page.emulateMedia({colorScheme:"dark"});
  await expect(page.locator("html")).toHaveAttribute("data-tb-theme","dark");
});

test("WIRE-COEXIST-01 a: a session of the new UI leaves every key that is not its own as it was, and every key it writes is its own",async({page})=>{
  const local={
    [CLASSIC]:JSON.stringify({mode:"light",theme:"dark"}),
    "trebell-layout-v1":JSON.stringify({sidebarWidth:258,rightPanelWidth:460,terminalHeight:330}),
    "trebell-last-model:native":"gpt-5.6",
    "trebell:browser-history:v1:project-1":JSON.stringify(["http://127.0.0.1:5173/"]),
  };
  const session={"trebell-window-key":"window-7","trebell-navigation-v1":JSON.stringify({back:[],forward:[]})};
  await withStorage(page,local,session);
  await page.goto("/next/");
  await expect(hook(page,"home")).toBeVisible();
  await hook(page,"header.panelToggle").click();
  await expect(hook(page,"layout.panel")).toHaveAttribute("data-tb-state","docked");
  await page.goto("/next/thread/th-41");
  await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id","th-41");
  await page.goto("/next/gallery");
  await expect(hook(page,"gallery")).toBeVisible();
  await page.emulateMedia({colorScheme:"light"});
  await page.reload();
  await expect(hook(page,"gallery")).toBeVisible();
  const held=await storage(page);
  for(const [key,value] of Object.entries(local))expect(held.local[key],key).toBe(value);
  for(const [key,value] of Object.entries(session))expect(held.session[key],key).toBe(value);
  const written=[...Object.keys(held.local).filter(key=>!(key in local)),...Object.keys(held.session).filter(key=>!(key in session))];
  expect(written.length).toBeGreaterThan(0);
  for(const key of written)expect(key).toMatch(/^trebell-next:/);
});

test("PRIN-LOOK-01 c, WIRE-COEXIST-02 c: first paint uses the cache, then settings win, and switching mode sends only the shared key the classic reads",async({page})=>{
  const before=await (await page.request.get("/api/settings")).json();
  const patches=[];let release;
  const waiting=new Promise(resolve=>{release=resolve});
  try{
    await page.request.post("/api/settings",{data:{appearanceMode:"dark"}});
    await withStorage(page,{[OWN]:JSON.stringify({mode:"light",theme:"default"}),[CLASSIC]:"{}"});await recordFirstFrame(page);
    await page.route(/\/api\/settings$/,async route=>{
      if(route.request().method()==="GET")await waiting;else patches.push(route.request().postDataJSON());
      await route.fallback();
    });
    await page.goto("/next/");expect(await firstFrame(page)).toEqual({theme:"light",canvas:CANVAS.light});
    await expect(hook(page,"layout.shell")).toBeVisible();release();
    await expect(page.locator("html")).toHaveAttribute("data-tb-theme","dark");expect(JSON.parse((await storage(page)).local[OWN]).mode).toBe("dark");
    await page.keyboard.press("Control+Alt+Shift+a");await expect(page.locator("html")).toHaveAttribute("data-tb-theme","light");
    await expect.poll(async()=> (await (await page.request.get("/api/settings")).json()).appearanceMode).toBe("light");
    expect(patches).toEqual([{appearanceMode:"light"}]);expect((await storage(page)).local[CLASSIC]).toBe("{}");
    await page.goto("/");await expect(page.locator("html")).toHaveAttribute("data-mode","light");
  }finally{release();await page.request.post("/api/settings",{data:{appearanceMode:before.appearanceMode}})}
});

test("PRIN-LOOK-01 c: a mode the person switches to while Trebell is still starting stays once the settings answer with another, and is saved",async({page})=>{
  const before=await (await page.request.get("/api/settings")).json(),answer=Promise.withResolvers();
  try{
    await withStorage(page,{[OWN]:JSON.stringify({mode:"dark",theme:"default"}),[CLASSIC]:"{}"});await recordFirstFrame(page);
    await page.route(/\/api\/settings$/,async route=>{
      if(route.request().method()!=="GET")return route.fallback();
      await answer.promise;await route.fulfill({json:{...before,appearanceMode:"dark"}});
    });
    await page.goto("/next/");expect(await firstFrame(page)).toEqual({theme:"dark",canvas:CANVAS.dark});
    await expect(hook(page,"layout.shell")).toBeVisible();
    await page.keyboard.press("Control+Alt+Shift+a");await expect(page.locator("html")).toHaveAttribute("data-tb-theme","light");
    const answered=page.waitForResponse(response=>response.url().endsWith("/api/settings")&&response.request().method()==="GET");
    answer.resolve();await (await answered).finished();await page.waitForTimeout(200);
    await expect(page.locator("html")).toHaveAttribute("data-tb-theme","light");
    expect(JSON.parse((await storage(page)).local[OWN]).mode).toBe("light");
    await expect.poll(async()=>(await (await page.request.get("/api/settings")).json()).appearanceMode).toBe("light");
  }finally{answer.resolve();await page.request.post("/api/settings",{data:{appearanceMode:before.appearanceMode}})}
});

test("WIRE-COEXIST-01 a: opening, sending, resizing and switching mode preserve all other local and session keys byte for byte",async({page})=>{
  const {agentStandIn,feedRecord,storedThread,WITH_FEED}=await import("./agent-stand-in.js");
  const {routeNativeModels}=await import("./relay-bridge.js");
  const local={[CLASSIC]:'{ "mode" : "light" }',"trebell-layout-v1":"{ }","trebell-last-model:native":"saved","unrelated":"other app"};
  const session={"trebell-window-key":"first","trebell-navigation-v1":"[]"};
  await withStorage(page,local,session);await routeNativeModels(page);
  // A save is answered with what was saved, as the server answers it.
  let appearanceMode="dark";await page.route(/\/api\/settings$/,route=>{appearanceMode=route.request().postDataJSON()?.appearanceMode??appearanceMode;return route.fulfill({json:{appearanceMode}})});
  const socket=await agentStandIn(page,{features:[...WITH_FEED,"submit"],answer:method=>{
    if(method==="trebell/threads/list")return {threads:[feedRecord("test")],seq:1,nextCursor:null};
    if(method==="thread/resume")return {thread:storedThread("test",{model:"gpt-5.6",providerMeta:{permissionProfile:"supervised",modelProvider:"agentrouter"}})};
    if(method==="thread/turns/list")return {data:[],nextCursor:null};
    if(method==="trebell/turn/submit")return {submissionId:"one"};
  }});
  await page.goto("/next/thread/test");await hook(page,"composer.input").fill("Draft");await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-state","ready");
  await hook(page,"composer.input").press("Enter");await expect.poll(()=>socket.sent("trebell/turn/submit").length).toBe(1);
  await page.locator('[data-tb-pane="sidebar"]').press("ArrowRight");await hook(page,"header.panelToggle").click();
  await page.keyboard.press("Control+Alt+Shift+a");await expect(page.locator("html")).toHaveAttribute("data-tb-theme","light");
  const after=await storage(page);const rest=entries=>Object.fromEntries(Object.entries(entries).filter(([key])=>!key.startsWith("trebell-next:")));
  expect(rest(after.local)).toEqual(local);expect(rest(after.session)).toEqual(session);expect(JSON.parse(after.local[OWN])).toEqual({mode:"light"});
  expect(JSON.parse(after.local["trebell-next:layout"]).sidebarWidth).toBe(280);expect(JSON.parse(after.session["trebell-next:panel"])).toMatchObject({state:"docked",tab:"overview"});
});
