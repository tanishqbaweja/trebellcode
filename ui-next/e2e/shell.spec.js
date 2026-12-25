import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { hook, overlapping, pageScrolls } from "./helpers.js";

// The new UI's empty shell at /next/ (U1-1): the regions of 01-layout with their hooks and the tokens' sizes, Home's empty state,
// its own router, the gallery loaded only when opened, and the agent socket opened on the page's own origin.

const { version }=JSON.parse(readFileSync(new URL("../../package.json",import.meta.url),"utf8"));
const box=async locator=>{const value=await locator.boundingBox();expect(value,"the element has a box").not.toBeNull();return value};
const LANE_REM=44;

test("LAYOUT-SHELL-01 a, LAYOUT-SIZE-01 a, LAYOUT-LANE-01 a, LAYOUT-TERMINAL-01 a: /next/ shows the shell's regions at the tokens' sizes with the start screen in the middle, and an empty page keeps the composer's place docked",async({page})=>{
  await page.goto("/next/");
  for(const name of ["layout.shell","layout.sidebar","layout.header","layout.lane","home"])await expect(hook(page,name)).toBeVisible();
  await expect(hook(page,"layout.notices")).toBeAttached();
  await expect(hook(page,"start.projectPicker")).toBeVisible();
  await expect(hook(page,"layout.composer")).toHaveAttribute("data-tb-state","centred");
  await expect(hook(page,"layout.sidebar")).toHaveAttribute("data-tb-state","docked");
  await expect(hook(page,"layout.lane")).toHaveAttribute("data-tb-width","reading");
  await expect(hook(page,"layout.panel")).toHaveAttribute("data-tb-state","closed");
  await expect(hook(page,"layout.panel")).toBeHidden();
  // LAYOUT-TERMINAL-01 a: M1 shows no terminal drawer and no terminal button; the drawer's place is there, closed and hidden.
  await expect(hook(page,"layout.terminal")).toHaveAttribute("data-tb-state","closed");
  await expect(hook(page,"layout.terminal")).toBeHidden();
  await expect(hook(page,"header.terminalToggle")).toHaveCount(0);
  for(const [name,area] of [["layout.sidebar","sidebar"],["composer","composer"],["layout.panel","panel"],["layout.terminal","terminal"]])await expect(hook(page,name)).toHaveAttribute("data-tb-area",area);
  await expect(page.locator("html")).toHaveAttribute("data-tb-theme",/^(dark|light)$/);
  await expect(page.locator("html")).toHaveAttribute("data-tb-density","comfortable");

  const [sidebar,header,notices,lane,composer]=await Promise.all(["layout.sidebar","layout.header","layout.notices","layout.lane","layout.composer"].map(name=>box(hook(page,name))));
  const rem=await page.evaluate(()=>parseFloat(getComputedStyle(document.documentElement).fontSize));
  expect(sidebar.width).toBe(264);
  expect(sidebar.height).toBe(980);
  expect(header.height).toBe(48);
  expect(notices.height,"the notices lane takes no room while it has no notice").toBe(0);
  // The lane is a reading width, centred in the main column (the window less the sidebar's 264 px).
  expect(lane.width).toBeCloseTo(LANE_REM*rem,0);
  expect(lane.x+lane.width/2).toBeCloseTo(264+(1600-264)/2,0);
  expect(lane.y).toBeGreaterThanOrEqual(header.y+header.height);
  // The composer shares the lane's middle and stands under it, and the two are centred together in the main column.
  expect(composer.x+composer.width/2).toBeCloseTo(lane.x+lane.width/2,0);
  expect(composer.y).toBeGreaterThanOrEqual(lane.y+lane.height-0.5);
  expect(Math.abs((lane.y+composer.y+composer.height)/2-(48+980)/2)).toBeLessThanOrEqual(24);
  expect(overlapping({sidebar,header,notices,lane,composer})).toEqual([]);
  expect(await pageScrolls(page)).toBe(false);
  // On an empty page the composer's place shares the lane's edges, docked under it, 12 px above the window's foot.
  await page.goto("/next/gallery/shell");
  await expect(hook(page,"layout.composer")).toHaveAttribute("data-tb-state","docked");
  await expect(hook(page,"layout.composer")).toHaveAttribute("data-tb-area","composer");
  await expect(page.locator('[data-tb-area="conversation"]')).toHaveCount(1);
  const [above,docked]=[await box(hook(page,"layout.lane")),await box(hook(page,"layout.composer"))];
  expect(docked.x).toBeCloseTo(above.x,0);
  expect(docked.width).toBeCloseTo(above.width,0);
  expect(docked.y).toBeGreaterThanOrEqual(above.y+above.height-0.5);
  expect(980-(docked.y+docked.height)).toBeCloseTo(12,0);
  expect(await pageScrolls(page)).toBe(false);
  await expect(page).toHaveTitle("Trebell Code");
});

test("LAYOUT-PANEL-01, LAYOUT-EMPTY-01 a, LAYOUT-LANE-01 b: the right panel opens docked at its width with its empty text, and no region overlaps another",async({page})=>{
  await page.goto("/next/");
  const toggle=hook(page,"header.panelToggle");
  await expect(toggle).toHaveAttribute("aria-expanded","false");
  await toggle.click();
  const panel=hook(page,"layout.panel");
  await expect(panel).toHaveAttribute("data-tb-state","docked");
  await expect(panel).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-expanded","true");
  await expect(panel.locator('[data-tb="empty"][data-tb-kind="panel-no-thread"]')).toBeVisible();
  // The panel can open before the projects answer. Measure the finished start screen.
  await expect(hook(page,"start.projectPicker")).toBeVisible();
  const [sidebar,header,notices,lane,composer,docked]=await Promise.all(["layout.sidebar","layout.header","layout.notices","layout.lane","layout.composer","layout.panel"].map(name=>box(hook(page,name))));
  const rem=await page.evaluate(()=>parseFloat(getComputedStyle(document.documentElement).fontSize));
  expect(docked.width).toBe(440);
  expect(docked.x+docked.width).toBe(1600);
  expect(lane.width).toBeCloseTo(LANE_REM*rem,0);
  expect(lane.x+lane.width/2).toBeCloseTo(264+(1600-264-440)/2,0);
  expect(overlapping({sidebar,header,notices,lane,composer,panel:docked})).toEqual([]);
  expect(await pageScrolls(page)).toBe(false);
  // Whether the panel is open is kept per window, so a reload shows it again; closed, it stays in the page, hidden.
  await page.reload();
  await expect(hook(page,"layout.panel")).toHaveAttribute("data-tb-state","docked");
  await hook(page,"header.panelToggle").click();
  await expect(hook(page,"layout.panel")).toHaveAttribute("data-tb-state","closed");
  await expect(hook(page,"layout.panel")).toBeHidden();
});

test("LAYOUT-SHELL-01 d: a thread's address shows the same screen after a reload, and an address that names no screen shows Home under Home's address",async({page})=>{
  await page.goto("/next/thread/th-41");
  await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id","th-41");
  await expect(hook(page,"home")).toHaveCount(0);
  await page.reload();
  await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id","th-41");
  await page.goto("/next/no-such-screen/here");
  await expect(hook(page,"home")).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/next/");
  await page.goto("/next");
  await expect(hook(page,"home")).toBeVisible();
});

// The longest transition on the page, in seconds (a browser gives 0.01 ms as 1e-05s).
const longestTransition=page=>page.evaluate(()=>Math.max(...[...document.querySelectorAll("*")].flatMap(element=>getComputedStyle(element).transitionDuration.split(",").map(value=>{value=value.trim();return value.endsWith("ms")?parseFloat(value)/1000:parseFloat(value)}))));

test("PRIN-MOTION-01 a, c: the shell at rest runs no endless animation, and with reduced motion no transition lasts longer than 0.01 ms",async({page})=>{
  await page.goto("/next/");
  await expect(hook(page,"home")).toBeVisible();
  await page.mouse.move(0,0);
  await page.waitForTimeout(1_500);
  expect(await page.evaluate(()=>document.getAnimations().filter(animation=>animation.playState==="running"&&animation.effect?.getTiming().iterations===Infinity).length)).toBe(0);
  // The UI's own transitions last 120 to 160 ms (the header's panel button has one) until the person asks for reduced motion.
  expect(await longestTransition(page)).toBeGreaterThanOrEqual(0.12);
  await page.emulateMedia({reducedMotion:"reduce"});
  await expect.poll(()=>longestTransition(page)).toBeLessThanOrEqual(0.00001);
});

test("U1-1 router: a link to a route shows it in place, and Back shows the screen before",async({page})=>{
  await page.goto("/next/gallery");
  await expect(hook(page,"gallery")).toBeVisible();
  await page.evaluate(()=>{window.__samePage=true});
  await page.locator('[data-tb="gallery.entry"][data-tb-entry="thread"]').click();
  await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id","th-41");
  expect(new URL(page.url()).pathname).toBe("/next/gallery/thread");
  await page.goBack();
  await expect(hook(page,"gallery")).toBeVisible();
  expect(await page.evaluate(()=>window.__samePage),"the page was not loaded again").toBe(true);
});

test("U1-1 gallery: the gallery's code loads only when the gallery opens, never with the app",async({page})=>{
  const scripts=[];
  const pending=new Set();
  page.on("request",request=>{
    if(request.resourceType()==="script")scripts.push(new URL(request.url()).pathname);
    if(request.resourceType()==="fetch")pending.add(request);
  });
  for(const event of ["requestfinished","requestfailed"])page.on(event,request=>pending.delete(request));
  await page.goto("/next/");
  await expect(hook(page,"home")).toBeVisible();
  await expect.poll(()=>Array.from(pending,request=>new URL(request.url()).pathname)).toEqual([]);
  await page.waitForLoadState("networkidle");
  expect(scripts.length).toBeGreaterThan(0);
  expect(scripts.filter(path=>/gallery/i.test(path)),"no gallery code with the app").toEqual([]);
  const html=await (await page.request.get("/next/")).text();
  expect(html).not.toMatch(/gallery/i);
  await page.goto("/next/gallery");
  await expect(hook(page,"gallery")).toBeVisible();
  expect(scripts.some(path=>/\/next\/assets\/Gallery-[^/]+\.js$/.test(path)),"the gallery's own chunk loads with it: "+scripts.join(", ")).toBe(true);
});

test("WIRE-SOCKET-01 b: the page opens the agent socket on its own origin, sends initialize, trebell/hello and initialized, is ready on a server without the hello, and connects again after a drop",async({page,baseURL})=>{
  const connections=[];
  await page.routeWebSocket(/\/api\/agent\/ws$/,ws=>{
    const connection={ws,url:ws.url(),messages:[]};connections.push(connection);
    // A relay older than the hello (src/agent-relay.mjs before S1-6): initialize answered, trebell/hello unknown.
    ws.onMessage(raw=>{
      const message=JSON.parse(String(raw));connection.messages.push(message);
      if(message.method==="initialize")ws.send(JSON.stringify({id:message.id,result:{userAgent:"trebell-agent-relay",capabilities:{experimentalApi:true}}}));
      else if(message.id!==undefined)ws.send(JSON.stringify({id:message.id,error:{code:-32601,message:`Unsupported external-agent RPC method: ${message.method}`}}));
    });
  });
  await page.goto("/next/");
  const shell=hook(page,"layout.shell");
  await expect(shell).toHaveAttribute("data-tb-connection","ready");
  const [first]=connections;
  expect(first.url).toBe(baseURL.replace(/^http/,"ws")+"/api/agent/ws");
  expect(first.messages.map(message=>message.method)).toEqual(["initialize","trebell/hello","initialized"]);
  expect(first.messages[0].params.clientInfo).toEqual({name:"trebell-code-next",title:"Trebell Code",version});
  // The app handles approvals, questions and tool calls, gives a form an explicit refusal, and can send in each of these harnesses.
  expect(first.messages[1].params).toEqual({protocol:1,accepts:["timeline","streamIdentity","segments","phases","submit","threadFeed","itemRead","toolAccess","harnesses","jobs","connections","usage"],answers:["item/tool/requestApproval","item/tool/requestUserInput","mcpServer/elicitation/request","item/tool/call"],
    harnessSends:["native","codex","claude","cursor","grok","opencode","antigravity","muse"]});
  // A drop is seen in the store, and the page connects again and says hello again.
  await page.evaluate(()=>{
    window.__connection=[];const shellElement=document.querySelector('[data-tb="layout.shell"]');
    new MutationObserver(()=>window.__connection.push(shellElement.getAttribute("data-tb-connection"))).observe(shellElement,{attributes:true,attributeFilter:["data-tb-connection"]});
  });
  await first.ws.close();
  await expect.poll(()=>connections.length,{timeout:10_000}).toBe(2);
  await expect(shell).toHaveAttribute("data-tb-connection","ready");
  expect(await page.evaluate(()=>window.__connection)).toContain("dropped");
  expect(connections[1].messages.map(message=>message.method)).toEqual(["initialize","trebell/hello","initialized"]);
});
