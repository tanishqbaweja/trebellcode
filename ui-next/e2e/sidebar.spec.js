import { test, expect } from "@playwright/test";
import { hook } from "./helpers.js";
import { agentStandIn, feedRecord, rpcError, standInFeed, storedThread, WITH_FEED, WITHOUT_FEED } from "./agent-stand-in.js";

// The new UI's sidebar, part 1 (U1-12a), checked on the app at /next/ with a stand-in for the agent socket (agent-stand-in.js): its
// sections and rows from the feed (02-sidebar, WIRE-FEED-01 to WIRE-FEED-04), and until S1-11 from thread/list and the status events;
// the rows' marks, the top's Hide and New thread, the row menu, opening a thread from its row, and the sidebar's width, handle and hiding
// (LAYOUT-SIZE-01, LAYOUT-RESIZE-01). Rows are found by their hooks and their threads' ids, never by their words.

const row=(page,id)=>page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${id}"]`);
const menuButton=(page,id)=>page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${id}"] + [data-tb="sidebar.row.menuButton"]`);
const menuItems=page=>hook(page,"sidebar.menu").locator('[data-tb="sidebar.menu.item"]').evaluateAll(items=>items.map(item=>item.getAttribute("data-tb-action")));
const menuItem=(page,action)=>hook(page,"sidebar.menu").locator(`[data-tb="sidebar.menu.item"][data-tb-action="${action}"]`);
const section=(page,kind)=>page.locator(`[data-tb="sidebar.section"][data-tb-section="${kind}"]`);
const sectionsOf=page=>hook(page,"sidebar.section").evaluateAll(headings=>headings.map(heading=>({
  kind:heading.getAttribute("data-tb-section"),name:heading.getAttribute("data-tb-section-name"),count:heading.lastElementChild?.textContent,open:heading.getAttribute("aria-expanded")==="true",
})));
/** The thread ids of a section's drawn rows, in order: the rows after its heading up to the next heading. */
const sectionRows=(page,kind)=>page.evaluate(kind=>{
  const ids=[];let inside=false;
  for(const entry of document.querySelectorAll('[data-tb="sidebar.list"] [data-tb="sidebar.section"], [data-tb="sidebar.list"] [data-tb="sidebar.row"]')){
    if(entry.getAttribute("data-tb")==="sidebar.section"){inside=entry.getAttribute("data-tb-section")===kind;continue}
    if(inside)ids.push(entry.getAttribute("data-tb-thread-id"));
  }
  return ids;
},kind);
const tooltipLines=page=>hook(page,"tooltip").locator(":scope > *").allTextContents();

/** The stand-in's answers for a window with the feed: the feed's pages, a thread's resume and its newest page, and the seen mark. */
function feedAnswers(feed,more={}){
  return (method,params,sent)=>{
    if(more[method])return more[method](params,sent);
    if(method==="trebell/threads/list")return feed.list(params);
    if(method==="thread/resume")return {thread:{id:params.threadId,runtime:"native",cwd:"H:/work/parser",name:null,status:{type:"idle"},turns:[]}};
    if(method==="thread/turns/list")return {data:[],nextCursor:null};
    return undefined;
  };
}

test("SIDEBAR-LIST-01 a, g: the sections read Pinned, General, Active, a named section, Snoozed and Settled with their counts, and every harness's threads show once while Codex is the active harness",async({page})=>{
  const now=Date.now();
  const feed=standInFeed([
    feedRecord("pin-1",{section:{kind:"pinned",name:null},activityAtMs:now-1_000}),
    feedRecord("gen-1",{section:{kind:"general",name:null},project:null,activityAtMs:now-2_000}),
    feedRecord("act-native",{activityAtMs:now-3_000}),
    feedRecord("act-claude",{harness:"claude",activityAtMs:now-4_000}),
    feedRecord("act-codex",{harness:"codex",activityAtMs:now-5_000}),
    feedRecord("rel-1",{section:{kind:"named",name:"Release"},activityAtMs:now-6_000}),
    feedRecord("rel-2",{section:{kind:"named",name:"Release"},activityAtMs:now-6_500}),
    feedRecord("snz-1",{section:{kind:"snoozed",name:null},snoozedUntil:now+86_400_000,activityAtMs:now-7_000}),
    feedRecord("set-1",{section:{kind:"settled",name:null},activityAtMs:now-8_000}),
  ]);
  await agentStandIn(page,{answer:feedAnswers(feed)});
  await page.goto("/next/");
  // The mock server's fresh home has Codex as its active harness (src/trebell-state.mjs:53): the list shows every harness's threads.
  expect(await page.evaluate(async()=>(await (await fetch("/api/bootstrap")).json()).agentRuntime)).toBe("codex");
  await expect(hook(page,"sidebar.count")).toHaveText("9");
  expect(await sectionsOf(page)).toEqual([
    {kind:"pinned",name:null,count:"1",open:true},
    {kind:"general",name:null,count:"1",open:true},
    {kind:"active",name:null,count:"3",open:true},
    {kind:"named",name:"Release",count:"2",open:true},
    {kind:"snoozed",name:null,count:"1",open:false},
    {kind:"settled",name:null,count:"1",open:false},
  ]);
  const ids=await hook(page,"sidebar.row").evaluateAll(rows=>rows.map(item=>item.getAttribute("data-tb-thread-id")));
  expect(ids).toEqual(["pin-1","gen-1","act-native","act-claude","act-codex","rel-1","rel-2"]);
  await section(page,"snoozed").click();
  await section(page,"settled").click();
  expect(await hook(page,"sidebar.row").count()).toBe(9);
  for(const id of ["act-native","act-claude","act-codex"])await expect(row(page,id)).toHaveCount(1);
  // PRIN-DENSITY-01 a: each row is 32 px tall.
  expect((await row(page,"act-native").boundingBox()).height).toBe(32);
});

test("SIDEBAR-LIST-01 b, c: a section reads by activity; opening a thread, pinning and unpinning move nothing, and a rename or a turn's end takes its thread to the top",async({page})=>{
  const now=Date.now();
  const feed=standInFeed([feedRecord("th-a",{activityAtMs:now-30_000}),feedRecord("th-b",{activityAtMs:now-20_000}),feedRecord("th-c",{activityAtMs:now-10_000})]);
  let socket=null;
  socket=await agentStandIn(page,{answer:feedAnswers(feed,{"thread/section/move":params=>{
    socket.frame("trebell/threads/changed",feed.change(params.threadId,{section:{kind:params.sectionId==="Pinned"?"pinned":"active",name:null}}));
    return {thread:storedThread(params.threadId)};
  }})});
  await page.goto("/next/");
  await expect.poll(()=>sectionRows(page,"active")).toEqual(["th-c","th-b","th-a"]);
  await row(page,"th-a").click();
  await expect(page).toHaveURL(/\/next\/thread\/th-a$/);
  expect(await sectionRows(page,"active")).toEqual(["th-c","th-b","th-a"]);
  await row(page,"th-c").click({button:"right"});
  await menuItem(page,"pin").click();
  await expect.poll(()=>sectionRows(page,"pinned")).toEqual(["th-c"]);
  expect(await sectionRows(page,"active")).toEqual(["th-b","th-a"]);
  await row(page,"th-c").click({button:"right"});
  await menuItem(page,"unpin").click();
  await expect.poll(()=>sectionRows(page,"active")).toEqual(["th-c","th-b","th-a"]);
  expect(socket.sent("thread/section/move").map(request=>request.params)).toEqual([
    {threadId:"th-c",sectionId:"Pinned",beforeThreadId:null},
    {threadId:"th-c",sectionId:null,beforeThreadId:null},
  ]);
  // A rename moves the thread's activity: B goes to the top of Active in the frame its changed record comes in.
  socket.frame("trebell/threads/changed",feed.change("th-b",{title:"Fix the offsets",activityAtMs:Date.now()}));
  await expect.poll(()=>sectionRows(page,"active")).toEqual(["th-b","th-c","th-a"]);
  await expect(row(page,"th-b")).toContainText("Fix the offsets");
  // A turn of A ends.
  socket.frame("trebell/threads/changed",feed.change("th-a",{activityAtMs:Date.now()+1_000}));
  await expect.poll(()=>sectionRows(page,"active")).toEqual(["th-a","th-b","th-c"]);
});

test("SIDEBAR-LIST-01 d: of 1,000 threads in Active at most 100 rows are drawn, and End from the keyboard shows the last thread at the list's bottom in one press, in dark and in light",async({page})=>{
  const now=Date.now();
  const feed=standInFeed(Array.from({length:1000},(_,index)=>feedRecord(`th-${String(index).padStart(4,"0")}`,{activityAtMs:now-index*1_000})));
  await agentStandIn(page,{answer:feedAnswers(feed)});
  await page.goto("/next/");
  let appearanceMode;
  await page.route(/\/api\/settings$/,route=>route.fulfill({json:{appearanceMode}}));
  for(const mode of ["dark","light"]){
    appearanceMode=mode;
    await page.evaluate(mode=>localStorage.setItem("trebell-next:appearance",JSON.stringify({mode,theme:"default"})),mode);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-tb-theme",mode);
    await expect(hook(page,"sidebar.count")).toHaveText("1,000");
    expect(await hook(page,"sidebar.row").count()).toBeLessThanOrEqual(100);
    await row(page,"th-0000").focus();
    await page.keyboard.press("End");
    const last=row(page,"th-0999");
    await expect(last).toBeFocused();
    const list=await hook(page,"sidebar.list").boundingBox(),box=await last.boundingBox();
    expect(Math.abs(box.y+box.height-(list.y+list.height)),"the last row sits at the bottom of the list's view").toBeLessThanOrEqual(1);
    expect(await hook(page,"sidebar.row").count()).toBeLessThanOrEqual(100);
    // Home goes back to the first.
    await page.keyboard.press("Home");
    await expect(hook(page,"sidebar.section").first()).toBeFocused();
  }
});

test("SIDEBAR-LIST-01 e: 450 threads read in pages of 200 are each listed once, and the heading reads 450",async({page})=>{
  const now=Date.now();
  const feed=standInFeed(Array.from({length:450},(_,index)=>feedRecord(`th-${String(index).padStart(3,"0")}`,{activityAtMs:now-index*1_000})));
  const socket=await agentStandIn(page,{answer:feedAnswers(feed)});
  await page.goto("/next/");
  await expect(hook(page,"sidebar.count")).toHaveText("450");
  expect(socket.sent("trebell/threads/list").map(request=>request.params)).toEqual([{limit:200},{limit:200,cursor:"page:200"},{limit:200,cursor:"page:400"}]);
  expect(await sectionsOf(page)).toEqual([{kind:"active",name:null,count:"450",open:true}]);
});

test("SIDEBAR-LIST-01 f: Settled starts folded, a press on its heading opens it, and it is still open after a reload",async({page})=>{
  const feed=standInFeed([feedRecord("th-a"),feedRecord("set-1",{section:{kind:"settled",name:null}})]);
  await agentStandIn(page,{answer:feedAnswers(feed)});
  await page.goto("/next/");
  await expect(section(page,"settled")).toHaveAttribute("aria-expanded","false");
  await expect(row(page,"set-1")).toHaveCount(0);
  await section(page,"settled").click();
  await expect(row(page,"set-1")).toBeVisible();
  await page.reload();
  await expect(section(page,"settled")).toHaveAttribute("aria-expanded","true");
  await expect(row(page,"set-1")).toBeVisible();
  // Folded from the keyboard too, its heading keeping the keyboard (SIDEBAR-KEYS-01 b).
  await section(page,"settled").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(section(page,"settled")).toHaveAttribute("aria-expanded","false");
  await page.keyboard.press("ArrowRight");
  await expect(section(page,"settled")).toHaveAttribute("aria-expanded","true");
  await expect(section(page,"settled")).toBeFocused();
});

test("SIDEBAR-ROW-01 a to e: a row reads its title, its harness's chip, its pull request and its age, or when it wakes, and its tooltip names the title, the project, the harness and the time",async({page})=>{
  const now=Date.now();
  const activity=now-5*60_000-2_000;
  const monday=new Date(now);monday.setDate(monday.getDate()+((8-monday.getDay())%7||7));monday.setHours(9,0,0,0);
  const feed=standInFeed([
    feedRecord("th-parser",{title:"Fix the parser's offsets",pullRequests:[{number:42,url:"https://example.test/pull/42",state:"open"}],activityAtMs:activity}),
    feedRecord("th-more",{title:"Release notes",pullRequests:[{number:42,url:"https://example.test/pull/42",state:"open"},{number:43,url:"https://example.test/pull/43",state:"open"}],activityAtMs:now-2*86_400_000}),
    feedRecord("th-claude",{harness:"claude",title:"A Claude Code thread",activityAtMs:now-3*3_600_000}),
    feedRecord("th-general",{section:{kind:"general",name:null},project:null,title:"A General chat",activityAtMs:now-10_000}),
    feedRecord("th-untitled",{title:null,activityAtMs:now-20_000}),
    feedRecord("th-snoozed",{section:{kind:"snoozed",name:null},snoozedUntil:monday.getTime(),activityAtMs:now-30_000}),
    feedRecord("th-due",{section:{kind:"snoozed",name:null},snoozedUntil:now-60_000,activityAtMs:now-40_000}),
  ]);
  await agentStandIn(page,{answer:feedAnswers(feed)});
  await page.goto("/next/");
  const parser=row(page,"th-parser");
  await expect(parser.locator('[data-tb="sidebar.row.pr"]')).toHaveText("#42");
  await expect(parser.locator('[data-tb="sidebar.row.age"]')).toHaveText("5m");
  await expect(parser).toContainText("Fix the parser's offsets");
  await expect(parser.locator('[data-tb="sidebar.row.harness"]')).toHaveCount(0);
  await expect(row(page,"th-more").locator('[data-tb="sidebar.row.pr"]')).toHaveText("#42 +1");
  await expect(row(page,"th-more").locator('[data-tb="sidebar.row.age"]')).toHaveText("2d");
  await expect(row(page,"th-claude").locator('[data-tb="sidebar.row.harness"]')).toHaveText("Claude Code");
  await expect(row(page,"th-claude").locator('[data-tb="sidebar.row.age"]')).toHaveText("3h");
  await expect(row(page,"th-general").locator('[data-tb="sidebar.row.age"]')).toHaveText("Now");
  await expect(row(page,"th-untitled")).toContainText("Untitled thread");
  // One line: the title gives way, and the row keeps its height.
  expect((await parser.boundingBox()).height).toBe(32);

  await parser.hover();
  await expect(hook(page,"tooltip")).toBeVisible();
  const when=await page.evaluate(at=>new Intl.DateTimeFormat(undefined,{dateStyle:"medium",timeStyle:"short"}).format(new Date(at)),activity);
  expect(await tooltipLines(page)).toEqual(["Fix the parser's offsets","parser","Trebell Native",`Last activity ${when}`]);
  await row(page,"th-general").hover();
  await expect.poll(()=>tooltipLines(page)).toEqual(["A General chat","General chat","Trebell Native",expect.stringMatching(/^Last activity /)]);
  await row(page,"th-claude").hover();
  await expect.poll(()=>tooltipLines(page)).toEqual(["A Claude Code thread","parser","Claude Code",expect.stringMatching(/^Last activity /)]);

  await section(page,"snoozed").click();
  const wakes=await page.evaluate(at=>{
    const options=at-Date.now()<6*86_400_000?{weekday:"short",hour:"numeric",minute:"2-digit"}:{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"};
    return new Intl.DateTimeFormat(undefined,options).format(new Date(at));
  },monday.getTime());
  await expect(row(page,"th-snoozed").locator('[data-tb="sidebar.row.age"]')).toHaveText(`Wakes ${wakes}`);
  await expect(row(page,"th-due").locator('[data-tb="sidebar.row.age"]')).toHaveText("Due to wake");
});

test("SIDEBAR-STATUS-01 a to c, e: a row's mark says what its record says, with its word first in its tooltip; a failed mark goes once the person opens the thread, and reduced motion stills the working mark",async({page})=>{
  const now=Date.now();
  const feed=standInFeed([
    feedRecord("th-approval",{run:"working",pending:"approval",activityAtMs:now-1_000}),
    feedRecord("th-failed",{unseen:"failed",lastError:{message:"The provider refused the key.",atMs:now-2_000},activityAtMs:now-2_000}),
    feedRecord("th-finished",{unseen:"finished",activityAtMs:now-3_000}),
    feedRecord("th-stopped",{activityAtMs:now-4_000}),
    feedRecord("th-working",{run:"working",activityAtMs:now-5_000}),
    feedRecord("th-stopping",{run:"stopping",activityAtMs:now-6_000}),
    feedRecord("th-sending",{run:"starting",activityAtMs:now-7_000}),
    feedRecord("th-question",{run:"working",pending:"question",activityAtMs:now-8_000}),
  ]);
  let socket=null;
  socket=await agentStandIn(page,{answer:feedAnswers(feed,{"trebell/thread/seen":params=>{
    socket.frame("trebell/threads/changed",feed.change(params.threadId,{unseen:null}));
    return {ok:true};
  }})});
  await page.goto("/next/");
  const states={"th-approval":"approval","th-failed":"failed","th-finished":"finished","th-stopped":"idle","th-working":"working","th-stopping":"stopping","th-sending":"sending","th-question":"question"};
  for(const [id,state] of Object.entries(states))await expect(row(page,id)).toHaveAttribute("data-tb-state",state);
  // The mark's word is part of the row's name for a screen reader.
  await expect(row(page,"th-approval")).toHaveAccessibleName(/^Waiting for your approval /);
  await expect(row(page,"th-stopped")).toHaveAccessibleName(/^Thread th-stopped/);
  await row(page,"th-approval").hover();
  await expect.poll(async()=>(await tooltipLines(page))[0]).toBe("Waiting for your approval");
  // Once the approval is answered, the mark is working again.
  socket.frame("trebell/threads/changed",feed.change("th-approval",{pending:null}));
  await expect(row(page,"th-approval")).toHaveAttribute("data-tb-state","working");
  await row(page,"th-failed").hover();
  await expect.poll(async()=>(await tooltipLines(page)).slice(0,2)).toEqual(["Failed","The provider refused the key."]);
  // Only the working mark pulses, while the window shows it.
  for(const id of ["th-working","th-sending","th-approval"])await expect(row(page,id).locator('[data-tb="sidebar.row.mark"]')).toHaveAttribute("data-tb-loop","");
  for(const id of ["th-stopping","th-failed","th-finished","th-stopped"])await expect(row(page,id).locator('[data-tb="sidebar.row.mark"]')).not.toHaveAttribute("data-tb-loop");
  await page.emulateMedia({reducedMotion:"reduce"});
  await expect(row(page,"th-working").locator('[data-tb="sidebar.row.mark"]')).not.toHaveAttribute("data-tb-loop");
  expect(await page.evaluate(()=>document.getAnimations().filter(animation=>animation.playState==="running"&&animation.effect?.getTiming().iterations===Infinity).length)).toBe(0);
  await page.emulateMedia({reducedMotion:"no-preference"});
  await expect(row(page,"th-working").locator('[data-tb="sidebar.row.mark"]')).toHaveAttribute("data-tb-loop","");
  // b: the person opens the failed thread in a visible, focused window: one seen mark, and the mark goes.
  await page.bringToFront();
  await row(page,"th-failed").click();
  await expect(row(page,"th-failed")).toHaveAttribute("data-tb-state","idle");
  expect(socket.sent("trebell/thread/seen").map(request=>request.params)).toEqual([{threadId:"th-failed"}]);
  // A thread with no unseen mark is not reported.
  await row(page,"th-stopped").click();
  await expect(page).toHaveURL(/\/next\/thread\/th-stopped$/);
  await row(page,"th-finished").click();
  await expect(row(page,"th-finished")).toHaveAttribute("data-tb-state","idle");
  expect(socket.sent("trebell/thread/seen").map(request=>request.params.threadId)).toEqual(["th-failed","th-finished"]);
});

test("SIDEBAR-ROW-01 f, PERF-P1: while a reply streams into the shown thread for 4 s across a minute's change no row of the sidebar draws, and the ages move on once the turn ends",async({page})=>{
  const start=new Date(2026,11,16,12,0,0).getTime();
  await page.clock.install({time:start});
  const feed=standInFeed([feedRecord("th-shown",{activityAtMs:start-10*60_000}),feedRecord("th-other",{activityAtMs:start-30_000})]);
  const socket=await agentStandIn(page,{serverNowMs:()=>start,answer:feedAnswers(feed)});
  await page.goto("/next/");
  await expect(row(page,"th-other").locator('[data-tb="sidebar.row.age"]')).toHaveText("Now");
  await row(page,"th-shown").click();
  await expect(page).toHaveURL(/\/next\/thread\/th-shown$/);
  await page.mouse.move(900,500);
  // The rows' minute comes 2 s into the stream.
  await page.clock.runFor(58_000);
  socket.frame("trebell/threads/changed",feed.change("th-shown",{run:"working",activityAtMs:start+58_000}));
  const turn={id:"tu-1",status:"inProgress",startedAt:Math.floor((start+58_000)/1000),startedAtMs:start+58_000,completedAt:null,durationMs:null,error:null,items:[]};
  socket.frame("turn/started",{threadId:"th-shown",turn});
  await expect(row(page,"th-shown")).toHaveAttribute("data-tb-state","working");
  await page.evaluate(()=>{
    window.__sidebarDraws=0;
    new MutationObserver(records=>{window.__sidebarDraws+=records.length}).observe(document.querySelector('[data-tb="layout.sidebar"]'),{subtree:true,childList:true,attributes:true,characterData:true});
  });
  const item={type:"textSegment",id:"segment-1",phase:null,text:"",reply:null,superseded:null};
  socket.frame("item/started",{threadId:"th-shown",turnId:"tu-1",item,startedAtMs:start+58_000});
  let offset=0;
  for(let piece=0;piece<32;piece+=1){
    const delta="The parser counts columns. ";
    socket.frame("item/agentMessage/delta",{threadId:"th-shown",turnId:"tu-1",itemId:"segment-1",offset,delta});
    offset+=delta.length;
    await page.clock.runFor(125);
  }
  expect(await page.evaluate(()=>window.__sidebarDraws),"nothing in the sidebar drew while the reply streamed").toBe(0);
  await expect(row(page,"th-other").locator('[data-tb="sidebar.row.age"]')).toHaveText("Now");
  // The turn ends, as the server says it to a timeline window: its row draws, and the ages move on at once.
  socket.frame("turn/completed",{threadId:"th-shown",turn:{...turn,status:"completed",completedAt:Math.floor((start+62_000)/1000),durationMs:4_000,items:[{...item,phase:"final",text:"The parser counts columns."}]}});
  socket.frame("trebell/threads/changed",feed.change("th-shown",{run:"idle",activityAtMs:start+62_000}));
  await expect(row(page,"th-shown")).toHaveAttribute("data-tb-state","idle");
  await expect(row(page,"th-other").locator('[data-tb="sidebar.row.age"]')).toHaveText("1m");
});

test("SIDEBAR-MENU-01 a, b, e, g, LEDGER-THREAD-98: a row's menu offers the items of the thread's section, the same in every harness the window can send to, and Copy ID alone in one it cannot",async({page})=>{
  const feed=standInFeed([
    feedRecord("th-pinned",{section:{kind:"pinned",name:null}}),
    feedRecord("th-a"),
    feedRecord("th-snoozed",{section:{kind:"snoozed",name:null}}),
    feedRecord("th-settled",{section:{kind:"settled",name:null}}),
    feedRecord("th-claude",{harness:"claude"}),
    feedRecord("th-codex",{harness:"codex",section:{kind:"pinned",name:null}}),
    feedRecord("th-cursor",{harness:"cursor"}),
    feedRecord("th-muse",{harness:"muse"}),
  ]);
  await agentStandIn(page,{answer:feedAnswers(feed),features:[...WITH_FEED,"submit"],relayThreads:()=>["codex","claude","cursor","muse"],harnessSends:()=>["native","codex","claude","cursor"]});
  await page.goto("/next/");
  await section(page,"snoozed").click();
  await section(page,"settled").click();
  const itemsOf=async id=>{
    await row(page,id).click({button:"right"});
    await expect(hook(page,"sidebar.menu")).toHaveAttribute("data-tb-thread-id",id);
    const items=await menuItems(page);
    await page.keyboard.press("Escape");
    await expect(hook(page,"sidebar.menu")).toHaveCount(0);
    return items;
  };
  // Native offers all seven actions, with the reverse action for the thread's own section.
  expect(await itemsOf("th-pinned")).toEqual(["unpin","snooze","settle","fork","copyId","archive","delete"]);
  expect(await itemsOf("th-a")).toEqual(["pin","snooze","settle","fork","copyId","archive","delete"]);
  expect(await itemsOf("th-snoozed")).toEqual(["pin","wake","settle","fork","copyId","archive","delete"]);
  expect(await itemsOf("th-settled")).toEqual(["pin","snooze","unsettle","fork","copyId","archive","delete"]);
  expect(await itemsOf("th-claude")).toEqual(["pin","snooze","settle","fork","copyId","archive","delete"]);
  expect(await itemsOf("th-codex")).toEqual(["unpin","snooze","settle","fork","copyId","archive","delete"]);
  // Cursor's session says whether it can fork, and this one has not been read.
  expect(await itemsOf("th-cursor")).toEqual(["pin","snooze","settle","copyId","archive","delete"]);
  expect(await itemsOf("th-muse")).toEqual(["copyId"]);
  // COMPONENT-MENU-01 a: one row's menu is open at a time.
  await row(page,"th-a").click({button:"right"});
  await row(page,"th-pinned").click({button:"right"});
  await expect(hook(page,"sidebar.menu")).toHaveCount(1);
  await expect(hook(page,"sidebar.menu")).toHaveAttribute("data-tb-thread-id","th-pinned");
  // A press outside closes it with nothing done.
  await hook(page,"layout.lane").click({position:{x:20,y:20}});
  await expect(hook(page,"sidebar.menu")).toHaveCount(0);
});

test("SIDEBAR-MENU-01 c, d, f, SIDEBAR-KEYS-01 c: a double click and a held Enter run an item once and nothing under the menu, and Escape gives the keyboard back to the row",async({page,context})=>{
  const now=Date.now();
  const feed=standInFeed([feedRecord("th-a",{activityAtMs:now-1_000}),feedRecord("th-b",{activityAtMs:now-2_000}),feedRecord("th-c",{activityAtMs:now-3_000})]);
  let socket=null;
  socket=await agentStandIn(page,{answer:feedAnswers(feed,{"thread/section/move":params=>{
    const kind=params.sectionId==="Pinned"?"pinned":params.sectionId==="Settled"?"settled":"active";
    socket.frame("trebell/threads/changed",feed.change(params.threadId,{section:{kind,name:null}}));
    return {thread:storedThread(params.threadId)};
  }})});
  await context.grantPermissions(["clipboard-read","clipboard-write"]);
  await page.goto("/next/");
  // f: the menu key opens the menu with the keyboard on its first item; Escape closes it and the keyboard is on its row.
  await row(page,"th-a").focus();
  await page.keyboard.press("Shift+F10");
  await expect(menuItem(page,"pin")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(menuItem(page,"snooze")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(menuItem(page,"settle")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(hook(page,"sidebar.menu")).toHaveCount(0);
  await expect(row(page,"th-a")).toBeFocused();
  expect(socket.sent("thread/section/move")).toEqual([]);
  // c: a double click on Pin pins the thread once, and its second click opens nothing under the menu.
  await row(page,"th-a").hover();
  await menuButton(page,"th-a").click();
  await expect(hook(page,"sidebar.menu")).toBeVisible();
  await menuItem(page,"pin").dblclick();
  await expect.poll(()=>sectionRows(page,"pinned")).toEqual(["th-a"]);
  expect(socket.sent("thread/section/move").map(request=>request.params)).toEqual([{threadId:"th-a",sectionId:"Pinned",beforeThreadId:null}]);
  expect(new URL(page.url()).pathname).toBe("/next/");
  expect(socket.sent("thread/resume")).toEqual([]);
  // d: with the keyboard on Settle, Enter held settles the thread once, and nothing that takes the keyboard after it runs.
  await row(page,"th-b").focus();
  await page.keyboard.press("Shift+F10");
  await page.keyboard.press("ArrowDown");
  await expect(menuItem(page,"snooze")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(menuItem(page,"settle")).toBeFocused();
  await page.keyboard.down("Enter");
  for(let repeat=0;repeat<8;repeat+=1)await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await expect.poll(()=>socket.sent("thread/section/move").length).toBe(2);
  await page.waitForTimeout(200);
  expect(socket.sent("thread/section/move").map(request=>request.params)).toEqual([
    {threadId:"th-a",sectionId:"Pinned",beforeThreadId:null},
    {threadId:"th-b",sectionId:"Settled",beforeThreadId:null},
  ]);
  expect(socket.sent("thread/resume")).toEqual([]);
  expect(new URL(page.url()).pathname).toBe("/next/");
  // Copy ID puts the thread's id on the clipboard.
  await row(page,"th-c").click({button:"right"});
  await menuItem(page,"copyId").click();
  await expect.poll(()=>page.evaluate(()=>navigator.clipboard.readText())).toBe("th-c");
});

test("SIDEBAR-NEW-01 a, SIDEBAR-TOP-01 b, KEYS-TABLE-01 d: New thread and Ctrl+N open a draft on Home and send nothing that creates, held Ctrl+N opens one, and Hide hides the sidebar as Ctrl+B does",async({page})=>{
  const feed=standInFeed([feedRecord("th-a")]);
  const socket=await agentStandIn(page,{answer:feedAnswers(feed)});
  await page.goto("/next/");
  await expect(hook(page,"sidebar.newThread")).toHaveAttribute("data-tb-shortcut","newChat");
  await expect(hook(page,"sidebar.hide")).toHaveAttribute("data-tb-shortcut","sidebarToggle");
  // COMPONENT-TIP-01 a: New thread's tooltip names it with its key.
  await hook(page,"sidebar.newThread").hover();
  await expect.poll(()=>tooltipLines(page)).toEqual(["New thread","Ctrl+N"]);
  await row(page,"th-a").click();
  await expect(page).toHaveURL(/\/next\/thread\/th-a$/);
  socket.clear();
  await hook(page,"sidebar.newThread").click();
  await expect(page).toHaveURL(/\/next\/$/);
  await expect(hook(page,"home")).toBeVisible();
  await expect(row(page,"th-a")).not.toHaveAttribute("aria-current");
  await row(page,"th-a").click();
  await expect(page).toHaveURL(/\/next\/thread\/th-a$/);
  const before=await page.evaluate(()=>history.length);
  await page.keyboard.down("Control");
  for(let repeat=0;repeat<6;repeat+=1)await page.keyboard.down("n");
  await page.keyboard.up("n");
  await page.keyboard.up("Control");
  await expect(page).toHaveURL(/\/next\/$/);
  expect(await page.evaluate(()=>history.length),"one new draft").toBe(before+1);
  expect(socket.sent().filter(request=>/start|submit|create|fork/.test(request.method)),"New thread creates nothing on the server").toEqual([]);
  // b: Hide the sidebar hides it, as Ctrl+B does, and the header's sidebar button shows; it shows the sidebar again.
  await hook(page,"sidebar.hide").click();
  await expect(hook(page,"layout.sidebar")).toHaveAttribute("data-tb-state","hidden");
  await expect(hook(page,"layout.sidebar")).toBeHidden();
  await expect(hook(page,"header.sidebarToggle")).toBeVisible();
  await expect(hook(page,"header.sidebarToggle")).toBeFocused();
  await page.keyboard.press("Control+b");
  await expect(hook(page,"layout.sidebar")).toHaveAttribute("data-tb-state","docked");
  await expect(hook(page,"header.sidebarToggle")).toHaveCount(0);
  await page.keyboard.press("Control+b");
  await expect(hook(page,"layout.sidebar")).toHaveAttribute("data-tb-state","hidden");
  await hook(page,"header.sidebarToggle").click();
  await expect(hook(page,"layout.sidebar")).toHaveAttribute("data-tb-state","docked");
  await expect(hook(page,"sidebar.hide")).toBeFocused();
});

/** The sidebar's hooks and its stored sizes in a page whose agent socket is the stand-in's. */
async function sizesPage(page){
  const feed=standInFeed([feedRecord("th-a")]);
  await agentStandIn(page,{answer:feedAnswers(feed)});
  const sidebar=hook(page,"layout.sidebar"),handle=hook(page,"layout.resizer");
  return {
    sidebar,handle,
    width:async()=>(await sidebar.boundingBox()).width,
    stored:()=>page.evaluate(()=>JSON.parse(localStorage.getItem("trebell-next:layout")||"null")),
    storeWidth:async value=>{
      await page.evaluate(value=>localStorage.setItem("trebell-next:layout",JSON.stringify({sidebarWidth:value})),value);
      await page.reload();
      await expect(sidebar).toBeVisible();
    },
  };
}

test("LAYOUT-SIZE-01 a, LAYOUT-RESIZE-01 a: the sidebar starts 264 px wide, its handle is a separator with its limits, and a pull of 40 px right makes it 304 px, stored when the pull ends",async({page})=>{
  const {handle,width,stored}=await sizesPage(page);
  await page.goto("/next/");
  expect(await width()).toBe(264);
  expect(await stored()).toBeNull();
  await expect(handle).toHaveAttribute("data-tb-pane","sidebar");
  await expect(handle).toHaveAttribute("role","separator");
  await expect(handle).toHaveAttribute("aria-valuemin","210");
  await expect(handle).toHaveAttribute("aria-valuemax","420");
  await expect(handle).toHaveAttribute("aria-valuenow","264");
  const box=await handle.boundingBox(),y=box.y+300;
  await page.mouse.move(box.x+box.width/2,y);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width/2+20,y,{steps:4});
  await page.mouse.move(box.x+box.width/2+40,y,{steps:4});
  expect(await width()).toBe(304);
  expect(await stored(),"nothing is stored while the pull moves").toBeNull();
  // No text is selected while the handle is pulled.
  expect(await page.evaluate(()=>getComputedStyle(document.documentElement).userSelect)).toBe("none");
  await page.mouse.up();
  expect(await width()).toBe(304);
  expect((await stored()).sidebarWidth).toBe(304);
  await expect(handle).toHaveAttribute("aria-valuenow","304");
  // No key of the classic's was written.
  expect(await page.evaluate(()=>Object.keys(localStorage).filter(key=>!key.startsWith("trebell-next:")))).toEqual([]);
});

test("LAYOUT-RESIZE-01 b, LAYOUT-SIZE-01 b, d: from the keyboard the handle moves 16 px, 64 px with Shift, and Home and End go to 210 and 420; a stored 500 shows 420 and a stored word 264",async({page})=>{
  const {handle,width,stored,storeWidth}=await sizesPage(page);
  await page.goto("/next/");
  await handle.focus();
  await page.keyboard.press("ArrowRight");
  expect(await width()).toBe(280);
  await page.keyboard.press("Shift+ArrowRight");
  expect(await width()).toBe(344);
  expect((await stored()).sidebarWidth).toBe(344);
  await page.keyboard.press("End");
  expect(await width()).toBe(420);
  await page.keyboard.press("Home");
  expect(await width()).toBe(210);
  await storeWidth(500);
  expect(await width()).toBe(420);
  await storeWidth("wide");
  expect(await width()).toBe(264);
});

test("LAYOUT-RESIZE-01 d, e: at 210 px a pull let go 90 px from the sidebar's left edge hides it and Ctrl+B shows it at 210 px; a 1000 px window gives it a 224 px column and no handle",async({page})=>{
  const {sidebar,handle,width,stored,storeWidth}=await sizesPage(page);
  await page.goto("/next/");
  await storeWidth(210);
  const box=await handle.boundingBox(),y=box.y+300,left=(await sidebar.boundingBox()).x;
  await page.mouse.move(box.x+box.width/2,y);
  await page.mouse.down();
  await page.mouse.move(left+150,y,{steps:4});
  await page.mouse.move(left+90,y,{steps:4});
  await page.mouse.up();
  await expect(sidebar).toHaveAttribute("data-tb-state","hidden");
  expect((await stored()).sidebarWidth,"a hidden sidebar keeps the width it had before the pull").toBe(210);
  await page.keyboard.press("Control+b");
  await expect(sidebar).toHaveAttribute("data-tb-state","docked");
  expect(await width()).toBe(210);
  await page.setViewportSize({width:1000,height:800});
  await expect(handle).toHaveCount(0);
  expect(await width()).toBe(224);
  await page.setViewportSize({width:1600,height:980});
  await expect(handle).toHaveCount(1);
  expect(await width()).toBe(210);
});

test("SIDEBAR-OPEN-01 a, d, CONV-HISTORY-02: a press on a Native row opens its thread with its resume and its newest page, the pointer resting on a row reads it ahead, and another harness's thread opens to the lane's note with nothing read",async({page})=>{
  const now=Date.now();
  const feed=standInFeed([feedRecord("th-a",{activityAtMs:now-1_000}),feedRecord("th-b",{activityAtMs:now-2_000}),feedRecord("th-claude",{harness:"claude",activityAtMs:now-3_000})]);
  const socket=await agentStandIn(page,{answer:feedAnswers(feed)});
  await page.goto("/next/");
  await row(page,"th-a").click();
  await expect(page).toHaveURL(/\/next\/thread\/th-a$/);
  await expect(row(page,"th-a")).toHaveAttribute("aria-current","page");
  // The open is the thread's resume and then its newest page, which the thread's screen draws (SIDEBAR-OPEN-01's data, PERF-P5).
  await expect.poll(()=>socket.sent("thread/resume").map(request=>request.params)).toEqual([{threadId:"th-a",excludeTurns:true}]);
  await expect.poll(()=>socket.sent("thread/turns/list").map(request=>request.params.threadId)).toEqual(["th-a"]);
  // A press on the row of the thread shown reads nothing again.
  await row(page,"th-a").click();
  await page.waitForTimeout(300);
  expect(socket.sent("thread/resume")).toHaveLength(1);
  expect(socket.sent("thread/turns/list")).toHaveLength(1);
  // The pointer resting on B reads its newest page ahead of its open, never its resume; a click then opens it with its resume all the
  // same.
  await row(page,"th-b").hover();
  await expect.poll(()=>socket.sent("thread/turns/list").map(request=>request.params.threadId)).toEqual(["th-a","th-b"]);
  expect(socket.sent("thread/resume")).toHaveLength(1);
  await row(page,"th-b").click();
  await expect.poll(()=>socket.sent("thread/resume").map(request=>request.params.threadId)).toEqual(["th-a","th-b"]);
  await expect(row(page,"th-a")).not.toHaveAttribute("aria-current");
  // d: a Claude Code thread opens to the lane's note naming Claude Code, with Back to classic, and nothing is read for it.
  socket.clear();
  await row(page,"th-claude").hover();
  await page.waitForTimeout(400);
  await row(page,"th-claude").click();
  await expect(page).toHaveURL(/\/next\/thread\/th-claude$/);
  await expect(page.locator('[data-tb="empty"][data-tb-kind="other-harness"]')).toContainText("Claude Code");
  await expect(hook(page,"empty.backToClassic")).toBeVisible();
  expect(socket.sent("thread/resume")).toEqual([]);
  expect(socket.sent("thread/turns/list")).toEqual([]);
});

test("Until S1-11 gives the feed, the list comes from thread/list and the status events: sections by the classic's rule, a turn's mark and place, a new thread once and a rename",async({page})=>{
  const seconds=Math.floor(Date.now()/1000);
  const threads=[
    storedThread("th-old",{name:"Older thread",updatedAt:seconds-300}),
    storedThread("th-new",{name:"Newer thread",updatedAt:seconds-100}),
    storedThread("th-general",{providerMeta:{projectless:true},updatedAt:seconds-200}),
    storedThread("th-pinned",{section:{id:"Pinned",name:"Pinned"},updatedAt:seconds-400}),
    storedThread("th-claude",{runtime:"claude",updatedAt:seconds-500}),
  ];
  const socket=await agentStandIn(page,{features:WITHOUT_FEED,answer:(method,params)=>{
    if(method==="thread/list")return {data:threads,nextCursor:null};
    return undefined;
  }});
  await page.goto("/next/");
  await expect(hook(page,"sidebar.count")).toHaveText("5");
  expect(socket.sent("trebell/threads/list")).toEqual([]);
  expect(socket.sent("thread/list").map(request=>request.params)).toEqual([{limit:200,sortKey:"updated_at",sortDirection:"desc"}]);
  expect(await sectionRows(page,"pinned")).toEqual(["th-pinned"]);
  expect(await sectionRows(page,"general")).toEqual(["th-general"]);
  expect(await sectionRows(page,"active")).toEqual(["th-new","th-old","th-claude"]);
  await expect(row(page,"th-general")).toContainText("First message of th-general");
  // A turn starts in the older thread: working, at the top of Active; it fails, and its mark is at rest again.
  const started=Date.now()-10_000;
  socket.frame("turn/started",{threadId:"th-old",turn:{id:"tu-1",status:"inProgress",startedAt:Math.floor(started/1000),startedAtMs:started,items:[]}});
  socket.frame("thread/status/changed",{threadId:"th-old",status:{type:"active",activeFlags:[]}});
  await expect(row(page,"th-old")).toHaveAttribute("data-tb-state","working");
  await expect.poll(()=>sectionRows(page,"active")).toEqual(["th-old","th-new","th-claude"]);
  socket.frame("turn/completed",{threadId:"th-old",turn:{id:"tu-1",status:"failed",startedAt:Math.floor(started/1000),startedAtMs:started,durationMs:2_000,error:{message:"The provider refused the key."},items:[]}});
  socket.frame("thread/status/changed",{threadId:"th-old",status:{type:"idle"}});
  await expect(row(page,"th-old")).toHaveAttribute("data-tb-state","idle");
  // A new thread, announced twice as its start notice and its answer can be, is listed once, at the top.
  const fresh=storedThread("th-fresh",{name:"A fresh thread",updatedAt:Math.floor(Date.now()/1000)-5});
  socket.frame("thread/started",{thread:fresh});
  socket.frame("thread/started",{thread:fresh});
  await expect.poll(()=>sectionRows(page,"active")).toEqual(["th-fresh","th-old","th-new","th-claude"]);
  await expect(hook(page,"sidebar.count")).toHaveText("6");
  // A rename names the row and takes it to the top.
  socket.frame("thread/name/updated",{threadId:"th-claude",name:"Renamed in another window"});
  await expect(row(page,"th-claude")).toContainText("Renamed in another window");
  await expect.poll(()=>sectionRows(page,"active")).toEqual(["th-claude","th-fresh","th-old","th-new"]);
  // An archived thread leaves the list.
  socket.frame("thread/archived",{threadId:"th-new"});
  await expect(row(page,"th-new")).toHaveCount(0);
});

test("SIDEBAR-EMPTY-01 a to c: the still placeholder shows until the list answers, an empty list says how to start a thread, and a first read that fails says so with Retry, which reads once a press",async({page})=>{
  let mode="slow";
  const socket=await agentStandIn(page,{answer:async(method,params)=>{
    if(method!=="trebell/threads/list")return undefined;
    if(mode==="slow"){await new Promise(resolve=>setTimeout(resolve,2_000));return {threads:[],nextCursor:null,seq:1}}
    if(mode==="fail")throw rpcError("database is locked");
    return {threads:[feedRecord("th-a")],nextCursor:null,seq:2};
  }});
  await page.goto("/next/");
  await expect(hook(page,"sidebar.placeholder")).toBeVisible();
  await expect(hook(page,"sidebar.placeholder")).toHaveText("Loading threads");
  await expect(hook(page,"sidebar.empty")).toHaveText("No threads yet. Send a message to start one.");
  await expect(hook(page,"sidebar.placeholder")).toHaveCount(0);
  mode="fail";
  await page.reload();
  await expect(hook(page,"sidebar.listFailed")).toHaveAttribute("data-tb-kind","load");
  await expect(hook(page,"sidebar.listFailed")).toContainText("Could not load threads.");
  await expect(hook(page,"sidebar.listFailed")).toContainText("database is locked");
  await expect(hook(page,"sidebar.empty")).toHaveCount(0);
  mode="list";
  socket.clear();
  await hook(page,"sidebar.retry").dblclick();
  await expect(row(page,"th-a")).toBeVisible();
  await page.waitForTimeout(200);
  expect(socket.sent("trebell/threads/list"),"a double click on Retry reads the list once").toHaveLength(1);
  await expect(hook(page,"sidebar.listFailed")).toHaveCount(0);
});

test("SIDEBAR-EMPTY-01: Retry reads Retrying and takes no press while the list is read again, and is Retry again when that read fails too",async({page})=>{
  const reading=Promise.withResolvers();
  let reads=0;
  await agentStandIn(page,{answer:async method=>{
    if(method!=="trebell/threads/list")return undefined;
    if(++reads>1)await reading.promise;
    throw rpcError("database is locked");
  }});
  await page.goto("/next/");
  const retry=hook(page,"sidebar.retry");
  await expect(retry).toHaveText("Retry");
  await retry.click();
  await expect(retry).toHaveText("Retrying");
  await expect(retry).toBeDisabled();
  reading.resolve();
  await expect(retry).toHaveText("Retry");
  await expect(retry).toBeEnabled();
  await expect(hook(page,"sidebar.listFailed")).toContainText("database is locked");
  expect(reads).toBe(2);
});

test("SIDEBAR-LIST-01 h: the row of a thread opened from its address, from a search then cleared, from the palette and by a key is in view each time, and a list the person scrolled away stays there",async({page})=>{
  const now=Date.now(),id=index=>`th-${String(index).padStart(4,"0")}`;
  const feed=standInFeed(Array.from({length:1000},(_,index)=>feedRecord(id(index),{activityAtMs:now-index*1_000})));
  const socket=await agentStandIn(page,{answer:feedAnswers(feed)});
  const current=async index=>{
    await expect(row(page,id(index))).toHaveAttribute("aria-current","page");
    const list=await hook(page,"sidebar.list").boundingBox(),box=await row(page,id(index)).boundingBox();
    expect(box.y).toBeGreaterThanOrEqual(list.y-1);expect(box.y+box.height).toBeLessThanOrEqual(list.y+list.height+1);
  };
  await page.goto(`/next/thread/${id(500)}`);
  await current(500);
  const search=hook(page,"sidebar.search");
  await search.fill(id(800));await row(page,id(800)).click();
  await hook(page,"sidebar.searchClear").click();
  await current(800);
  await page.keyboard.press("Control+k");await page.keyboard.type(id(200));
  await page.locator(`[data-tb="palette.item"]`).filter({hasText:id(200)}).first().click();
  await current(200);
  await row(page,id(200)).focus();
  for(const index of [199,198,197]){await page.keyboard.press("Control+Shift+[");await current(index);await row(page,id(index)).focus()}
  // From here on the list is the person's.
  const box=await hook(page,"sidebar.list").boundingBox();
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.wheel(0,100_000);
  await expect(row(page,id(999))).toBeVisible();
  const top=()=>hook(page,"sidebar.list").evaluate(list=>list.scrollTop),before=await top();
  socket.frame("trebell/threads/changed",feed.change(id(998),{title:"Renamed far below"}));
  await expect(row(page,id(998))).toContainText("Renamed far below");
  expect(await top()).toBe(before);
});

test("SIDEBAR-MENU-01, COMPONENT-MENU-01: a second press on the row's menu button closes its menu and gives the keyboard to the row; a press on another row's button moves the menu there",async({page})=>{
  const now=Date.now();
  const feed=standInFeed([feedRecord("th-a",{activityAtMs:now-1_000}),feedRecord("th-b",{activityAtMs:now-2_000})]);
  await agentStandIn(page,{answer:feedAnswers(feed)});
  await page.goto("/next/");
  await row(page,"th-a").hover();
  await menuButton(page,"th-a").click();
  await expect(hook(page,"sidebar.menu")).toHaveAttribute("data-tb-thread-id","th-a");
  await expect(menuButton(page,"th-a")).toHaveAttribute("aria-expanded","true");
  await menuButton(page,"th-a").click();
  await expect(hook(page,"sidebar.menu")).toHaveCount(0);
  await page.waitForTimeout(300);
  await expect(hook(page,"sidebar.menu"),"the press that closed the menu did not open it again").toHaveCount(0);
  await expect(row(page,"th-a")).toBeFocused();
  await expect(menuButton(page,"th-a")).toHaveAttribute("aria-expanded","false");
  // Open for the second row, whose menu lies below it, a press on the first row's menu button moves the menu to the first row.
  await row(page,"th-b").hover();
  await menuButton(page,"th-b").click();
  await expect(hook(page,"sidebar.menu")).toHaveAttribute("data-tb-thread-id","th-b");
  await row(page,"th-a").hover();
  await menuButton(page,"th-a").click();
  await expect(hook(page,"sidebar.menu")).toHaveCount(1);
  await expect(hook(page,"sidebar.menu")).toHaveAttribute("data-tb-thread-id","th-a");
});

test("COMPONENT-MENU-01: Tab and Shift+Tab in the open menu close it with nothing picked and give the keyboard back to its row",async({page})=>{
  const now=Date.now();
  const feed=standInFeed([feedRecord("th-a",{activityAtMs:now-1_000}),feedRecord("th-b",{activityAtMs:now-2_000})]);
  const socket=await agentStandIn(page,{answer:feedAnswers(feed)});
  await page.goto("/next/");
  for(const key of ["Tab","Shift+Tab"]){
    await row(page,"th-a").focus();
    await page.keyboard.press("Shift+F10");
    await expect(menuItem(page,"pin")).toBeFocused();
    await page.keyboard.press(key);
    await expect(hook(page,"sidebar.menu")).toHaveCount(0);
    await expect(row(page,"th-a"),`after ${key}`).toBeFocused();
  }
  expect(socket.sent("thread/section/move")).toEqual([]);
});

test("SIDEBAR-MENU-01: the menu key on a row opens its menu once, and the context menu event it sends is the app's, never left to the browser",async({page})=>{
  const now=Date.now();
  const feed=standInFeed([feedRecord("th-a",{activityAtMs:now-1_000}),feedRecord("th-b",{activityAtMs:now-2_000})]);
  await agentStandIn(page,{answer:feedAnswers(feed)});
  await page.goto("/next/");
  await page.evaluate(()=>{
    window.__menus=[];
    document.addEventListener("contextmenu",event=>{setTimeout(()=>window.__menus.push({on:event.target?.getAttribute?.("data-tb")||event.target?.tagName,prevented:event.defaultPrevented}),0)},true);
  });
  for(const key of ["ContextMenu","Shift+F10"]){
    await row(page,"th-a").focus();
    await page.keyboard.press(key);
    await expect(hook(page,"sidebar.menu")).toHaveCount(1);
    await expect(menuItem(page,"pin")).toBeFocused();
    await page.waitForTimeout(300);
    await expect(hook(page,"sidebar.menu")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(hook(page,"sidebar.menu")).toHaveCount(0);
  }
  const events=await page.evaluate(()=>window.__menus);
  expect(events.filter(event=>!event.prevented),`the context menu events: ${JSON.stringify(events)}`).toEqual([]);
});

test("SIDEBAR-MOVE-01: a move the server took writes the thread's section to its meta as the classic's does, which the server's pull request sweep reads, and a move back clears the wake time",async({page})=>{
  const now=Date.now();
  const feed=standInFeed([feedRecord("th-a",{activityAtMs:now-1_000}),feedRecord("th-s",{activityAtMs:now-2_000,section:{kind:"snoozed",name:null},snoozedUntil:now+86_400_000})]);
  let socket=null;
  socket=await agentStandIn(page,{answer:feedAnswers(feed,{"thread/section/move":params=>{
    const kind=params.sectionId==="Pinned"?"pinned":params.sectionId==="Settled"?"settled":"active";
    socket.frame("trebell/threads/changed",feed.change(params.threadId,{section:{kind,name:null},snoozedUntil:null}));
    return {thread:storedThread(params.threadId)};
  }})});
  const meta=id=>page.evaluate(async id=>(await (await fetch(`/api/thread-meta?threadId=${encodeURIComponent(id)}`)).json())??{},id);
  await page.goto("/next/");
  // The snoozed thread's meta as the classic's Snooze wrote it.
  await page.evaluate(async until=>{await fetch("/api/thread-meta",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({threadId:"th-s",patch:{sectionName:"Snoozed",snoozedUntil:until}})})},now+86_400_000);
  const pick=async(id,action)=>{
    await row(page,id).click({button:"right"});
    await menuItem(page,action).click();
  };
  await pick("th-a","settle");
  await expect.poll(async()=>(await meta("th-a")).sectionName).toBe("Settled");
  await section(page,"settled").click();
  await pick("th-a","unsettle");
  await expect.poll(async()=>(await meta("th-a")).sectionName).toBe("Active");
  await pick("th-a","pin");
  await expect.poll(async()=>(await meta("th-a")).sectionName).toBe("Pinned");
  await section(page,"snoozed").click();
  await pick("th-s","wake");
  await expect.poll(async()=>{const held=await meta("th-s");return [held.sectionName,held.snoozedUntil]}).toEqual(["Active",null]);
});

test("SIDEBAR-EMPTY-01 d: with 30 threads listed, a read after a reconnect that fails keeps the 30 threads and reads Could not refresh threads. with the reason and Retry",async({page})=>{
  const now=Date.now();
  const feed=standInFeed(Array.from({length:30},(_,index)=>feedRecord(`th-${String(index).padStart(2,"0")}`,{activityAtMs:now-index*1_000})));
  let fail=false;
  const socket=await agentStandIn(page,{answer:(method,params)=>{
    if(method!=="trebell/threads/list")return undefined;
    if(fail)throw rpcError("database is locked");
    return feed.list(params);
  }});
  await page.goto("/next/");
  await expect(hook(page,"sidebar.count")).toHaveText("30");
  fail=true;
  await socket.sockets[0].close();
  await expect.poll(()=>socket.sockets.length,{timeout:10_000}).toBe(2);
  await expect(hook(page,"sidebar.listFailed")).toHaveAttribute("data-tb-kind","refresh");
  await expect(hook(page,"sidebar.listFailed")).toContainText("Could not refresh threads.");
  await expect(hook(page,"sidebar.listFailed")).toContainText("database is locked");
  await expect(hook(page,"sidebar.retry")).toBeVisible();
  await expect(hook(page,"sidebar.count")).toHaveText("30");
  expect(await sectionsOf(page)).toEqual([{kind:"active",name:null,count:"30",open:true}]);
  await expect(row(page,"th-00")).toBeVisible();
  // Retry reads the list again, and the line goes once it answers.
  fail=false;
  await hook(page,"sidebar.retry").click();
  await expect(hook(page,"sidebar.listFailed")).toHaveCount(0);
  await expect(hook(page,"sidebar.count")).toHaveText("30");
});
