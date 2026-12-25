import { test, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { hook, pageScrolls } from "./helpers.js";
import { agentStandIn, feedRecord, standInFeed, storedThread, WITH_FEED } from "./agent-stand-in.js";
import { bridgeToRelay, gate, NATIVE_CATALOG, readFileCall, routeNativeModels, startScriptedRelay } from "./relay-bridge.js";

const input=page=>hook(page,"composer.input");
const rows=page=>hook(page,"sidebar.row");
const picker=page=>hook(page,"start.projectPicker");
const access=page=>hook(page,"composer.access");
const send=page=>hook(page,"composer.send");
const messages=page=>page.locator('[data-tb="turn.item"][data-tb-kind="userMessage"]');
const project=(path,id="parser",name="Offset tools",level="read-only")=>({id,name,path,environmentId:null,effectiveSettings:{defaultPermissionMode:level}});
const submits=bridge=>bridge.sent("trebell/turn/submit");
const choose=async(page,id)=>{
  await picker(page).click();
  await page.locator(`[data-tb="start.project"][data-tb-project="${id}"]`).click();
};

async function nativePage(page,projects){
  await page.route(/\/api\/bootstrap$/,route=>route.fulfill({json:{agentRuntime:"native",agentRuntimeReady:true,providerReady:true}}));
  await routeNativeModels(page);
  await page.route(/\/api\/settings$/,route=>route.fulfill({json:{defaultPermissionMode:"full",panelAnimationMs:0}}));
  await page.route(/\/api\/projects$/,route=>route.fulfill({json:{projects}}));
}

async function home(page){
  await page.goto("/next/");
  await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
  await expect(hook(page,"start")).toBeVisible();
  await expect(hook(page,"layout.composer")).toHaveAttribute("data-tb-state","centred");
}

async function sendMessage(page,text){
  await input(page).fill(text);
  await expect(send(page)).toHaveAttribute("data-tb-state","ready");
  await input(page).press("Enter");
}

function emptyWorkspace(page){
  const feed=standInFeed([]);
  return agentStandIn(page,{features:[...WITH_FEED,"submit"],answer:(method,params)=>method==="trebell/threads/list"?feed.list(params):{}});
}

test("COMPOSER-SLASH-01 on Home: a new draft offers New but not Compact, and Model opens Settings without a submit",async({page})=>{
  const socket=await emptyWorkspace(page);
  await nativePage(page,[project("H:/work/parser")]);
  await home(page);
  await input(page).fill("/");
  await expect(hook(page,"composer.menu")).toHaveAttribute("data-tb-kind","command");
  await expect(page.locator('[data-tb-command="new"]')).toBeVisible();
  await expect(page.locator('[data-tb-command="compact"]')).toHaveCount(0);
  await input(page).fill("/model");
  await input(page).press("Enter");
  await expect(hook(page,"modal.settings").getByRole("heading",{name:"Models"})).toBeVisible();
  await expect(page.locator('[data-tb="settings.row"][data-tb-setting="models.provider"]')).toHaveAttribute("data-tb-marked","true");
  await page.keyboard.press("Escape");
  await expect(input(page)).toBeFocused();
  await input(page).fill("/new");
  await input(page).press("Enter");
  await expect(input(page)).toHaveValue("");
  await expect(input(page)).toBeFocused();
  expect(submits(socket)).toHaveLength(0);
});

test("COMPOSER-MENTION-01 on Home: file search follows the picked folder and environment, not an earlier project",async({page})=>{
  const path="H:/work/parser",queries=[];
  const socket=await emptyWorkspace(page);
  await nativePage(page,[project(path),{...project(path,"remote","Other environment"),environmentId:"other"}]);
  await page.route("**/api/workspace/search?*",route=>{
    const params=new URL(route.request().url()).searchParams;
    queries.push([params.get("path"),params.get("environmentId"),params.get("q")]);
    // An omitted environment would use the active profile. Only the explicit empty id selects this computer.
    const relativePath=params.get("environmentId")===""?"src/log-local.js":"src/log-other.js";
    return route.fulfill({json:{root:path,items:[{path:`${path}/${relativePath}`,relativePath,isFile:true}]}});
  });
  await home(page);
  await expect(picker(page)).toContainText("Offset tools");
  await input(page).fill("@log");
  await expect(hook(page,"composer.menu.item")).toHaveAttribute("data-tb-path","src/log-local.js");
  // Clicking a suggestion by mistake here would attach a file from the project the person is leaving.
  await picker(page).click({trial:true,timeout:3_000});
  await page.setViewportSize({width:420,height:680});
  await expect(hook(page,"composer.menu.item")).toBeInViewport();
  await choose(page,"remote");
  await expect(picker(page)).toContainText("Other environment");
  await expect(hook(page,"composer.menu.item")).toHaveAttribute("data-tb-path","src/log-other.js");
  expect(queries[0]).toEqual([path,"","log"]);
  expect(queries.every(([,environment])=>environment!==null)).toBe(true);
  expect(queries.at(-1)).toEqual([path,"other","log"]);
  await expect(input(page)).toHaveValue("@log");
  expect(submits(socket)).toHaveLength(0);
});

test("COMPOSER-MENTION-01 on Home: the server's own search finds a file by letters of its name in their order, and picked it is on the draft and goes with the message",async({page},testInfo)=>{
  const folder=testInfo.outputPath("workspace");
  await mkdir(join(folder,"src","components"),{recursive:true});await mkdir(join(folder,"src","utils"),{recursive:true});
  await writeFile(join(folder,"src","components","UserCard.jsx"),"export const UserCard=()=>null;\n");
  await writeFile(join(folder,"src","utils","compareUsers.js"),"export function compareUsers(){}\n");
  const socket=await emptyWorkspace(page);
  await nativePage(page,[project(folder)]);
  await home(page);
  await input(page).fill("Inspect @ucard");
  const option=hook(page,"composer.menu.item");
  await expect(option).toHaveCount(1);
  await expect(option).toHaveAttribute("data-tb-path",/^src[\\/]components[\\/]UserCard\.jsx$/);
  await input(page).press("Enter");
  await expect(input(page)).toHaveValue(/^Inspect @src[\\/]components[\\/]UserCard\.jsx $/);
  await expect(hook(page,"composer.chip")).toHaveAttribute("data-tb-state","attached");
  await expect(hook(page,"composer.chip")).toContainText("UserCard.jsx");
  await expect(send(page)).toHaveAttribute("data-tb-state","ready");
  await input(page).press("Enter");
  await expect.poll(()=>submits(socket).length).toBe(1);
  const {draft}=submits(socket)[0].params;
  expect(draft.contextChips.map(chip=>chip.path.replace(/\\/g,"/"))).toEqual(["src/components/UserCard.jsx"]);
  expect(draft.attachments.map(file=>file.name)).toEqual(["UserCard.jsx"]);
});

// The real relay owns the thread, the checkpoint and the turn. Only the provider and the HTTP catalog are offline fixtures.
test("LAYOUT-START-01 c, SIDEBAR-NEW-01 b: one project submit creates one current row, sending then working, and one message above the focused dock",async({page})=>{
  const checkpoint=gate(),reply=gate();
  const {harness,script}=await startScriptedRelay({submit:{checkpoint:async()=>{await checkpoint.at();return {id:"offsets"}}}});
  try{
    script.push(async request=>{await reply.at(request);return {text:"The offset is three."}});
    const bridge=await bridgeToRelay(page,harness);
    await nativePage(page,[project(harness.repo)]);
    await home(page);
    await expect(picker(page)).toContainText("Offset tools");
    await expect(hook(page,"start.heading")).toHaveText("What do you want to build?");
    await expect(access(page)).toHaveAttribute("data-tb-access","read-only");
    await expect(input(page)).toBeFocused();
    await input(page).press("Enter");
    await expect(rows(page)).toHaveCount(0);
    expect(submits(bridge)).toHaveLength(0);
    const text="Add a test for the offsets";
    await sendMessage(page,text);
    await expect(page).toHaveURL(/\/next\/thread\/[^/]+$/);
    const id=await hook(page,"thread").getAttribute("data-tb-thread-id");
    expect(new URL(page.url()).pathname).toBe(`/next/thread/${encodeURIComponent(id)}`);
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page)).toHaveAttribute("data-tb-thread-id",id);
    await expect(rows(page)).toHaveAttribute("aria-current","page");
    await expect(rows(page)).toHaveAttribute("data-tb-state","sending");
    await expect(rows(page)).toContainText(text);
    await expect(hook(page,"layout.composer")).toHaveAttribute("data-tb-state","docked");
    await expect(input(page)).toBeFocused();
    await expect(messages(page)).toHaveCount(1);
    await expect(messages(page)).toContainText(text);
    await input(page).fill("And the docs");
    checkpoint.go();
    await expect(rows(page)).toHaveAttribute("data-tb-state","working");
    await expect(messages(page)).toHaveAttribute("data-tb-state","sent");
    await expect(hook(page,"turn.working")).toHaveCount(1);
    expect((await messages(page).boundingBox()).y).toBeLessThan((await hook(page,"turn.working").boundingBox()).y);
    reply.go();
    await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-state","ended");
    await expect(input(page)).toHaveValue("And the docs");
    await expect(input(page)).toBeFocused();
    await expect(messages(page)).toHaveCount(1);
    await expect(rows(page)).toHaveCount(1);
    expect(bridge.sent("thread/start")).toEqual([]);
    expect(submits(bridge)).toHaveLength(1);
    expect(submits(bridge)[0].params).toMatchObject({target:{project:{path:harness.repo,environmentId:null}},permissionMode:"read-only",draft:{text},workspaceMode:"current",followUp:null});
    expect(harness.turns({id})).toHaveLength(1);
    expect(harness.turns({id})[0].permissionProfile).toBe("read-only");
  }finally{checkpoint.go();reply.go();await harness.close()}
});

test("CONV-FOLD-01, CONV-LIVE-01: a new thread's first turn, closed by the person, keeps its own line and its step as they send a follow-up, whose line is open in every frame from the press on and never the first turn's",async({page})=>{
  const {harness,script}=await startScriptedRelay(),again=gate();
  try{
    script.push(()=>({toolCalls:[readFileCall("call-read","parser.mjs")]}),()=>({text:"The offset is three."}),async request=>{await again.at(request);return {toolCalls:[readFileCall("call-again","parser.mjs")]}},()=>({text:"Still three."}));
    await writeFile(join(harness.repo,"parser.mjs"),"export const offset=3;\n","utf8");
    await bridgeToRelay(page,harness);
    await nativePage(page,[project(harness.repo)]);
    await home(page);
    await sendMessage(page,"What is the offset?");
    const lines=hook(page,"turn.working"),line=lines.first();
    await expect(lines).toHaveAttribute("data-tb-state","ended");
    const first=await lines.getAttribute("data-tb-turn-id");
    for(const open of ["true","false"]){await line.click();await expect(line).toHaveAttribute("aria-expanded",open)}
    // Every frame of the send, from before the press: each line by its own key.
    await page.evaluate(()=>{
      const seen=window.__tbLines=[];
      const frame=()=>{
        seen.push([...document.querySelectorAll('[data-tb="turn.working"]')].map(line=>({key:line.dataset.tbKey,turn:line.dataset.tbTurnId??null,state:line.dataset.tbState,open:line.getAttribute("aria-expanded")})));
        window.__tbNextFrame=requestAnimationFrame(frame);
      };
      frame();
    });
    await sendMessage(page,"Look once more");await again.reached;
    await expect(lines.last()).toHaveAttribute("data-tb-state","working");
    again.go();
    await expect(lines).toHaveCount(2);
    await expect(lines.last()).toHaveAttribute("data-tb-state","ended");
    const second=await lines.last().getAttribute("data-tb-turn-id");
    const frames=await page.evaluate(()=>{cancelAnimationFrame(window.__tbNextFrame);return window.__tbLines});
    const firstKey=frames[0][0].key,own=frames.flat().filter(seen=>seen.key!==firstKey);
    expect(new Set(own.map(seen=>seen.key)).size,"the follow-up has one line").toBe(1);
    expect(new Set(own.map(seen=>seen.turn)),"with no turn until its own exists").toEqual(new Set([null,second]));
    expect(own.filter(seen=>seen.state!=="ended"&&seen.open!=="true"),"open while it is sent and runs").toEqual([]);
    expect(frames.flat().filter(seen=>seen.key===firstKey&&(seen.turn!==first||seen.open!=="false")),"the first turn's stays closed").toEqual([]);
    await expect(line).toHaveAttribute("data-tb-turn-id",first);
    await expect(line).toHaveAttribute("aria-expanded","false");
    await expect(line).toHaveAttribute("data-tb-steps","1");
    const items=()=>hook(page,"turn.item").evaluateAll(rows=>rows.map(row=>[row.dataset.tbTurnId===rows[0].dataset.tbTurnId,row.dataset.tbItemId.startsWith("call-")?row.dataset.tbItemId:row.dataset.tbKind]));
    expect(await items()).toEqual([[true,"userMessage"],[true,"textSegment"],[false,"userMessage"],[false,"textSegment"]]);
    // Opened, the first turn's work is its own step alone, between its message and its reply.
    await line.click();
    await expect.poll(items).toEqual([[true,"userMessage"],[true,"call-read"],[true,"textSegment"],[false,"userMessage"],[false,"textSegment"]]);
  }finally{again.go();await harness.close()}
});

test("LAYOUT-START-01 b: General chat sends once, without asking for a folder, and shows its one row and message with focus docked",async({page})=>{
  const {harness,script}=await startScriptedRelay();
  try{
    script.push(()=>({text:"Three steps."}));
    const bridge=await bridgeToRelay(page,harness),created=[];
    await nativePage(page,[project(harness.repo)]);
    page.on("request",request=>{if(request.method()==="POST")created.push(new URL(request.url()).pathname)});
    await home(page);
    await picker(page).press("ArrowDown");
    await expect(hook(page,"start.project")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(picker(page)).toBeFocused();
    await picker(page).press("Enter");
    await page.keyboard.press("End");
    await expect(hook(page,"start.general")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(hook(page,"start.heading")).toHaveText("What do you want to think through?");
    await expect(hook(page,"composer.workspace")).toHaveCount(0);
    await expect(input(page)).toBeFocused();
    await sendMessage(page,"Plan a walk");
    await expect(hook(page,"layout.composer")).toHaveAttribute("data-tb-state","docked");
    await expect(input(page)).toBeFocused();
    await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-state","ended");
    await expect(messages(page)).toHaveCount(1);
    await expect(messages(page)).toContainText("Plan a walk");
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page)).toContainText("Plan a walk");
    await expect(rows(page)).toHaveAttribute("aria-current","page");
    await expect(hook(page,"sidebar.section")).toHaveAttribute("data-tb-section","general");
    await expect(hook(page,"composer.workspace")).toHaveCount(0);
    expect(submits(bridge)).toHaveLength(1);
    expect(submits(bridge)[0].params.target).toEqual({general:true});
    expect(bridge.sent("thread/start")).toEqual([]);
    expect(created).not.toContain("/api/general-workspace");
    expect(created).not.toContain("/api/projects");
  }finally{await harness.close()}
});

test("LAYOUT-HOME-01 a, c, SIDEBAR-NEW-01 a: New thread uses the current project by folder and environment, not its basename, without creating anything",async({page})=>{
  const {harness}=await startScriptedRelay();
  try{
    const old=harness.seedThread("Review the offsets");
    const bridge=await bridgeToRelay(page,harness);
    const writes=[];
    page.on("request",request=>{if(request.method()==="POST")writes.push(new URL(request.url()).pathname)});
    await nativePage(page,[{...project(harness.repo,"other","Other environment","full"),environmentId:"another"},project(harness.repo)]);
    await home(page);
    await expect(picker(page)).toContainText("Other environment");
    await expect(rows(page)).toHaveCount(1);
    await rows(page).hover();
    await expect(hook(page,"tooltip")).toContainText("Offset tools");
    await rows(page).click();
    await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id",old.id);
    await input(page).fill("For the old thread");
    await page.keyboard.press("Control+n");
    await expect(picker(page)).toContainText("Offset tools");
    await expect(input(page)).toBeFocused();
    await expect(input(page)).toHaveValue("");
    await expect(access(page)).toHaveAttribute("data-tb-access","read-only");
    await input(page).fill("For the new draft");
    await page.route(/\/api\/attachments\/blob$/,route=>route.fulfill({json:{path:"H:/fixtures/report.txt",name:"report.txt",mime:"text/plain",size:5}}));
    await page.locator('input[type="file"]').setInputFiles({name:"report.txt",mimeType:"text/plain",buffer:Buffer.from("notes")});
    await expect(hook(page,"composer.chip")).toHaveAttribute("data-tb-state","attached");
    await rows(page).click();
    await expect(input(page)).toHaveValue("For the old thread");
    await expect(hook(page,"composer.chip")).toHaveCount(0);
    await hook(page,"sidebar.newThread").click();
    await expect(input(page)).toHaveValue("For the new draft");
    await expect(hook(page,"composer.chip")).toContainText("report.txt");
    await page.reload();
    await expect(input(page)).toHaveValue("For the new draft");
    await expect(hook(page,"composer.chip")).toContainText("report.txt");
    await expect(picker(page)).toContainText("Offset tools");
    await expect(rows(page)).toHaveCount(1);
    expect(submits(bridge)).toHaveLength(0);
    expect(bridge.sent("thread/start")).toHaveLength(0);
    expect(writes).toEqual(["/api/attachments/blob"]);
  }finally{await harness.close()}
});

test("LAYOUT-START-01 e: wait for the list, show a failed read and Retry, and keep Send off until it is safe",async({page})=>{
  const first=gate(),retry=gate();
  const {harness}=await startScriptedRelay();
  try{
    const bridge=await bridgeToRelay(page,harness);
    await nativePage(page,[]);
    let reads=0;
    await page.route(/\/api\/projects$/,async route=>{
      reads++;
      if(reads===1){await first.at();return route.fulfill({status:503,json:{error:"Could not read this disk."}})}
      if(reads===2)return route.fulfill({status:503,json:{error:"The disk is still away."}});
      await retry.at();
      return route.fulfill({json:{projects:[project(harness.repo)]}});
    });
    await home(page);
    await expect(hook(page,"start.projectsLoading")).toHaveText("Loading projects");
    await expect(hook(page,"start.general")).toHaveCount(0);
    await input(page).fill("Never send to the wrong project");
    await input(page).press("Enter");
    first.go();
    await expect(hook(page,"start.projectsFailed")).toContainText("Could not load the projects.");
    await expect(hook(page,"start.projectsFailed")).toContainText("Could not read this disk.");
    await expect(hook(page,"start.openFolder")).toHaveCount(0);
    await input(page).press("Enter");
    // A Retry that fails too says so again, with its own reason.
    await hook(page,"start.projectsRetry").click();
    await expect(hook(page,"start.projectsFailed")).toContainText("Could not load the projects. The disk is still away.");
    await hook(page,"start.projectsRetry").click();
    await expect(hook(page,"start.projectsLoading")).toBeVisible();
    await input(page).press("Enter");
    retry.go();
    await expect(picker(page)).toContainText("Offset tools");
    await expect(access(page)).toHaveAttribute("data-tb-access","read-only");
    await expect(send(page)).toHaveAttribute("data-tb-state","ready");
    await expect(input(page)).toHaveValue("Never send to the wrong project");
    expect(reads).toBe(3);
    expect(submits(bridge)).toEqual([]);
  }finally{first.go();retry.go();await harness.close()}
});

for(const desktop of [true,false])test(`LAYOUT-HOME-01 b, LAYOUT-START-01 d: Open a folder from ${desktop?"a stub desktop dialog":"the browser path field"} selects its returned project`,async({page})=>{
  const {harness}=await startScriptedRelay();
  try{
    const bridge=await bridgeToRelay(page,harness),writes=[];
    await nativePage(page,[]);
    await page.route(/\/api\/projects$/,route=>{
      if(route.request().method()==="GET")return route.fallback();
      writes.push(route.request().postDataJSON());
      return route.fulfill({json:{project:project(harness.repo)}});
    });
    if(desktop)await page.addInitScript(path=>{window.trebellDesktop={pickDirectory:async()=>path}},harness.repo);
    await home(page);
    await expect(hook(page,"start.general")).toBeVisible();
    await expect(hook(page,"start.openFolder")).toBeVisible();
    await input(page).fill("Keep this");
    await hook(page,"start.openFolder").click();
    if(!desktop){
      const field=page.getByLabel("Folder path");
      await expect(field).toBeFocused();
      await field.press("Escape");
      await expect(hook(page,"start.openFolder")).toBeFocused();
      await hook(page,"start.openFolder").click();
      await field.fill(harness.repo);
      await field.press("Enter");
    }
    await expect(picker(page)).toContainText("Offset tools");
    await expect(access(page)).toHaveAttribute("data-tb-access","read-only");
    await expect(input(page)).toHaveValue("Keep this");
    await expect(input(page)).toBeFocused();
    expect(writes).toEqual([{path:harness.repo}]);
    expect(bridge.sent("thread/start")).toEqual([]);
    expect(submits(bridge)).toEqual([]);
  }finally{await harness.close()}
});

test("COMPOSER-PICKS-01: switch from Full access to Read only under a broad global default, send while an old scope read is still outstanding",async({page})=>{
  const older=gate(),answer=gate();
  const {harness,script}=await startScriptedRelay();
  try{
    script.push(async request=>{await answer.at(request);return {text:"Done."}});
    const bridge=await bridgeToRelay(page,harness);
    const pending={id:"old",path:"H:/fixtures/old",environmentId:null,name:"Waiting"};
    await nativePage(page,[pending,project("H:/fixtures/wide","wide","Broad project","full"),project(harness.repo)]);
    let asked=false;
    await page.route(/\/api\/scoped-settings\?projectId=old$/,async route=>{
      asked=true;
      await older.at();
      await route.fulfill({json:{effective:{defaultPermissionMode:"full"}}});
    });
    await home(page);
    await expect.poll(()=>asked).toBe(true);
    await input(page).fill("List the files");
    await input(page).press("Enter");
    expect(submits(bridge)).toEqual([]);
    await choose(page,"wide");
    await expect(access(page)).toHaveAttribute("data-tb-access","full");
    await choose(page,"parser");
    await expect(access(page)).toHaveAttribute("data-tb-access","read-only");
    await expect(input(page)).toHaveValue("List the files");
    await input(page).press("Enter");
    await expect.poll(()=>submits(bridge).length).toBe(1);
    expect(submits(bridge)[0].params).toMatchObject({target:{project:{path:harness.repo,environmentId:null}},permissionMode:"read-only"});
    older.go();
    await expect(messages(page)).toHaveAttribute("data-tb-state","sent");
    await expect(access(page)).toHaveAttribute("data-tb-access","read-only");
    answer.go();
    await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-state","ended");
  }finally{older.go();answer.go();await harness.close()}
});

test("COMPOSER-PICKS-01: a late project list and global settings cannot replace a person's own pick; a new target gets its own access",async({page})=>{
  const projects=gate(),settings=gate();
  const {harness}=await startScriptedRelay();
  try{
    await bridgeToRelay(page,harness);
    await nativePage(page,[project(harness.repo,"one","First","supervised"),project("H:/fixtures/two","two","Second")]);
    await page.route(/\/api\/projects$/,async route=>{await projects.at();await route.fallback()});
    await page.route(/\/api\/settings$/,async route=>{await settings.at();await route.fallback()});
    await home(page);
    await access(page).click();
    await page.locator('[role="menuitemradio"][data-tb-access="full"]').click();
    await input(page).fill("Look here");
    projects.go();
    await expect(picker(page)).toContainText("First");
    await expect(send(page)).toHaveAttribute("data-tb-reason","models-loading");
    settings.go();
    await expect(send(page)).toHaveAttribute("data-tb-state","ready");
    await expect(access(page)).toHaveAttribute("data-tb-access","full");
    await choose(page,"two");
    await expect(access(page)).toHaveAttribute("data-tb-access","read-only");
  }finally{projects.go();settings.go();await harness.close()}
});

for(const next of ["draft","thread"])test(`SIDEBAR-NEW-01 c: the ${next} opened while sending stays shown when the earlier send creates its thread`,async({page})=>{
  const wait=gate();
  const {harness,script}=await startScriptedRelay({submit:{models:async()=>{await wait.at();return NATIVE_CATALOG}}});
  try{
    const other=harness.seedThread("The earlier thread");
    script.push(()=>({text:"Created."}));
    const bridge=await bridgeToRelay(page,harness);
    await nativePage(page,[project(harness.repo)]);
    await home(page);
    await sendMessage(page,"The first message");
    await expect(hook(page,"turn.stop")).toBeVisible();
    await input(page).fill("A follow-up for the first");
    if(next==="draft")await hook(page,"sidebar.newThread").click();
    else await rows(page).click();
    await expect(input(page)).toHaveValue("");
    await input(page).fill("This belongs to the next one");
    await expect(send(page)).toHaveAttribute("data-tb-state","ready");
    wait.go();
    await expect(rows(page)).toHaveCount(2);
    await expect(rows(page).first()).toContainText("The first message");
    await expect(rows(page).first()).not.toHaveAttribute("aria-current");
    expect(new URL(page.url()).pathname).toBe(next==="draft"?"/next/":`/next/thread/${other.id}`);
    await expect(input(page)).toHaveValue("This belongs to the next one");
    await expect(input(page)).toBeFocused();
    expect(submits(bridge)).toHaveLength(1);
    await rows(page).first().click();
    await expect(input(page)).toHaveValue("A follow-up for the first");
  }finally{wait.go();await harness.close()}
});

test("SIDEBAR-NEW-01, COMPOSER-DRAFT-01: a new thread opened while another's turn runs is idle and its message starts a thread of its own, and the one left reads working in the list and runs on when it is opened again",async({page})=>{
  const running=gate();
  const {harness,script}=await startScriptedRelay();
  try{
    const slow=harness.seedThread("Count slowly");
    script.push(async request=>{await running.at(request);return {text:"Done counting."}},()=>({text:"The second task answered."}));
    await bridgeToRelay(page,harness);
    await nativePage(page,[project(harness.repo)]);
    await page.goto(`/next/thread/${slow.id}`);
    await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
    await sendMessage(page,"Count to twenty");await running.reached;
    await expect(hook(page,"turn.stop")).toBeVisible();
    await hook(page,"sidebar.newThread").click();
    await expect(hook(page,"start")).toBeVisible();
    // Idle: a Send of its own, no Stop, no queue.
    await expect(hook(page,"turn.stop")).toHaveCount(0);
    await expect(send(page)).toHaveAttribute("data-tb-reason","empty");
    const left=page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${slow.id}"]`);
    await expect(left).toHaveAttribute("data-tb-state","working");
    await sendMessage(page,"One short sentence");
    await expect(page.locator('[data-tb="turn.item"][data-tb-phase="final"]')).toHaveText("The second task answered.");
    await expect(hook(page,"thread")).not.toHaveAttribute("data-tb-thread-id",slow.id);
    await expect(hook(page,"queue")).toHaveCount(0);
    await expect(rows(page)).toHaveCount(2);
    await expect(left).toHaveAttribute("data-tb-state","working");
    await left.click();
    await expect(hook(page,"turn.stop")).toBeVisible();
    await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-state","working");
    running.go();
    await expect(page.locator('[data-tb="turn.item"][data-tb-phase="final"]')).toHaveText("Done counting.");
    await expect(hook(page,"turn.stop")).toHaveCount(0);
    expect(harness.turns(slow)).toHaveLength(1);
  }finally{running.go();await harness.close()}
});

for(const action of ["archive","delete"])test(`SIDEBAR-ARCHIVE-01, SIDEBAR-DELETE-01: ${action} of the shown thread while its turn runs leaves an idle new draft, also once that turn would have ended, whose message starts a thread`,async({page})=>{
  const running=gate();
  const {harness,script}=await startScriptedRelay();
  try{
    const thread=harness.seedThread("Fix the redirect");harness.seedThread("Keep this one");
    // The provider answers only once the test lets it, also when its call is aborted, as a slow one does.
    script.push(async()=>{await running.at(null);return {text:"The cookie is dropped."}},()=>({text:"The new one answered."}));
    await bridgeToRelay(page,harness);
    await nativePage(page,[project(harness.repo)]);
    await page.goto(`/next/thread/${thread.id}`);
    await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
    await sendMessage(page,"Find why it loops");await running.reached;
    await expect(hook(page,"turn.stop")).toBeVisible();
    const row=page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${thread.id}"]`);
    await row.click({button:"right"});
    await page.locator(`[data-tb="sidebar.menu.item"][data-tb-action="${action}"]`).click();
    if(action==="delete")await hook(page,"dialog.confirm").click();
    const idle=async()=>{
      await expect(hook(page,"start")).toBeVisible();
      await expect(hook(page,"turn.stop")).toHaveCount(0);
      await expect(input(page)).toHaveValue("");
      await expect(send(page)).toHaveAttribute("data-tb-reason","empty");
    };
    await expect(row).toHaveCount(0);
    await idle();
    running.go();await page.waitForTimeout(400);
    await idle();
    await sendMessage(page,"A task after it");
    await expect(page.locator('[data-tb="turn.item"][data-tb-phase="final"]')).toHaveText("The new one answered.");
    await expect(hook(page,"queue")).toHaveCount(0);
    await expect(rows(page)).toHaveCount(2);
  }finally{running.go();await harness.close()}
});

test("COMPOSER-SENT-01: a refusal before creation gives back the draft with its reason before newer text; a retry docks that newer typing",async({page})=>{
  const held=gate(),retry=gate();
  let attempts=0;
  const {harness}=await startScriptedRelay({submit:{models:async()=>{
    if(++attempts===1){await held.at();throw new Error("Catalog out of date")}
    await retry.at();return NATIVE_CATALOG;
  }}});
  try{
    const bridge=await bridgeToRelay(page,harness);
    await nativePage(page,[project(harness.repo)]);
    await home(page);
    await sendMessage(page,"Try this");
    await input(page).fill("And this");
    held.go();
    await expect(hook(page,"composer.note")).toContainText("Catalog out of date");
    await expect(input(page)).toHaveValue("Try this\n\nAnd this");
    await expect(hook(page,"start")).toBeVisible();
    await expect(rows(page)).toHaveCount(0);
    await input(page).press("Enter");
    await input(page).fill("The next task");
    retry.go();
    await expect(hook(page,"thread")).toBeVisible();
    await expect(input(page)).toHaveValue("The next task");
    await expect(input(page)).toBeFocused();
    await expect(messages(page)).toHaveCount(1);
    expect(submits(bridge)).toHaveLength(2);
  }finally{held.go();retry.go();await harness.close()}
});

test("COMPOSER-SENT-01: a cancelled checkpoint puts the draft and reason in the newly created thread, not on Home",async({page},testInfo)=>{
  const wait=gate();
  const {harness,script}=await startScriptedRelay({submit:{checkpoint:async()=>{await wait.at();return null}}});
  try{
    script.push(async()=>({text:"Ready now."}));
    const bridge=await bridgeToRelay(page,harness);
    await nativePage(page,[project(harness.repo)]);
    await home(page);
    await sendMessage(page,"Before the turn");
    await expect(hook(page,"thread")).toBeVisible();
    await hook(page,"turn.stop").click();
    await expect(input(page)).toHaveValue("Before the turn");
    await expect(hook(page,"composer.note")).toHaveAttribute("data-tb-kind","not-sent");
    await expect(hook(page,"composer.note")).toContainText("Stop");
    await expect(hook(page,"composer.note")).toHaveText("Your message was not sent. Stop was pressed before the turn started.");
    await expect(messages(page)).toHaveCount(0);
    await expect(rows(page)).toHaveCount(1);
    expect(bridge.sent("trebell/submission/cancel")).toHaveLength(1);
    const id=await rows(page).getAttribute("data-tb-thread-id");
    await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id",id);
    await expect(page.locator('[data-tb="empty"][data-tb-kind="no-turns"]')).toContainText("What do you want to build?");
    await expect(hook(page,"layout.composer")).toHaveAttribute("data-tb-state","centred");
    await expect(input(page)).toHaveValue("Before the turn");
    await expect(picker(page)).toHaveCount(0);
    await page.evaluate(()=>document.fonts.ready);
    const lane=await hook(page,"thread").boundingBox(),heading=await hook(page,"start.heading").boundingBox(),card=await hook(page,"composer").boundingBox();
    expect(heading.y+heading.height).toBeLessThan(card.y);
    expect(Math.abs((heading.y+card.y+card.height)/2-(lane.y+lane.height/2))).toBeLessThan(2);
    await page.screenshot({path:testInfo.outputPath("empty-thread.png")});
    expect(submits(bridge)).toHaveLength(1);
    await page.keyboard.press("Control+n");
    await expect(input(page)).toHaveValue("");
    await rows(page).click();
    await expect(input(page)).toHaveValue("Before the turn");
    await expect(hook(page,"layout.composer")).toHaveAttribute("data-tb-state","centred");
    await expect(send(page)).toHaveAttribute("data-tb-state","ready");
    wait.go();
    await input(page).press("Enter");
    await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-state","ended");
    await expect(hook(page,"layout.composer")).toHaveAttribute("data-tb-state","docked");
    await expect(input(page)).toBeFocused();
    await expect(messages(page)).toHaveCount(1);
    await expect(rows(page)).toHaveCount(1);
    expect(submits(bridge)).toHaveLength(2);
    expect(submits(bridge)[1].params).toMatchObject({target:{threadId:id},draft:{text:"Before the turn"},permissionMode:"read-only"});
    expect(harness.turns({id})).toHaveLength(1);
  }finally{wait.go();await harness.close()}
});

for(const early of ["record","submission"])test(`SIDEBAR-NEW-01 b: the ${early} comes first, followed by one current sending row at the top of Active and one message`,async({page})=>{
  const before=feedRecord("before"),feed=standInFeed([before]),id="new",text="Add a test for the offsets";
  const socket=await agentStandIn(page,{features:[...WITH_FEED,"submit"],answer:(method,params)=>{
    if(method==="trebell/threads/list")return feed.list(params);
    if(method==="trebell/turn/submit")return {submissionId:"s-1"};
    if(method==="thread/read"||method==="thread/resume")return {thread:storedThread(id)};
    if(method==="thread/turns/list")return {data:[],nextCursor:null};
    return {};
  }});
  await nativePage(page,[project(before.project.path)]);
  await home(page);
  await sendMessage(page,text);
  await expect(hook(page,"turn.stop")).toBeVisible();
  const record=()=>socket.frame("trebell/threads/changed",feed.change(id,feedRecord(id,{title:text,run:"starting",activityAtMs:Date.now()})));
  const submission=()=>socket.frame("trebell/submission/phase",{submissionId:"s-1",threadId:id,atMs:Date.now(),step:"thread",state:"done"});
  if(early==="record"){
    record();
    await expect(rows(page)).toHaveCount(2);
    await expect(hook(page,"start")).toBeVisible();
    submission();
  }else{
    submission();
    await expect(page).toHaveURL(/\/thread\/new$/);
    await expect(rows(page)).toHaveCount(1);
    record();
  }
  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).first()).toHaveAttribute("aria-current","page");
  await expect(rows(page).first()).toHaveAttribute("data-tb-state","sending");
  await expect(rows(page).first()).toContainText(text);
  await expect(hook(page,"sidebar.section")).toHaveAttribute("data-tb-section","active");
  await expect(messages(page)).toHaveCount(1);
  await expect(messages(page)).toContainText(text);
  await expect(input(page)).toBeFocused();
  socket.frame("trebell/threads/changed",feed.change(id,{run:"working"}));
  await expect(rows(page).first()).toHaveAttribute("data-tb-state","working");
  expect(submits(socket)).toHaveLength(1);
});

test("LAYOUT-START-01: the heading and the composer with files fit a wide and a narrow main column",async({page},testInfo)=>{
  const {harness}=await startScriptedRelay();
  try{
    await bridgeToRelay(page,harness);
    await nativePage(page,[project(harness.repo)]);
    await home(page);
    await expect(picker(page)).toContainText("Offset tools");
    await page.route(/\/api\/attachments\/blob$/,route=>{
      const {name}=route.request().postDataJSON();
      return route.fulfill({json:{name,path:"H:/fixtures/"+name,size:4,mime:"text/plain"}});
    });
    await page.locator('input[type="file"]').setInputFiles(Array.from({length:12},(_,i)=>({name:`notes-on-the-offsets-${i}.txt`,mimeType:"text/plain",buffer:Buffer.from("test")})));
    await expect(page.locator('[data-tb="composer.chip"][data-tb-state="attached"]')).toHaveCount(12);
    await input(page).fill("Add a test for the offsets");
    for(const [width,height,name] of [[1600,980,"wide"],[420,680,"narrow"]]){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>document.fonts.ready);
      const heading=await hook(page,"start.heading").boundingBox(),box=await hook(page,"composer").boundingBox();
      expect(heading.y).toBeGreaterThan(0);
      expect(heading.y+heading.height).toBeLessThan(box.y);
      expect(box.x).toBeGreaterThan(0);
      expect(box.x+box.width).toBeLessThan(width);
      expect(box.y+box.height).toBeLessThan(height);
      expect(box.height).toBeLessThanOrEqual(height*0.4);
      expect(await hook(page,"composer.chip").first().evaluate(chip=>chip.parentElement.clientHeight)).toBeLessThanOrEqual(height/10);
      expect(await pageScrolls(page)).toBe(false);
      await page.screenshot({path:testInfo.outputPath(`start-${name}.png`)});
    }
  }finally{await harness.close()}
});

test("SIDEBAR-NEW-01 a: Ctrl+N while a thread address waits for the feed cannot send from a different project",async({page})=>{
  const reading=gate(),feed=standInFeed([feedRecord("opening")]);
  const socket=await agentStandIn(page,{features:[...WITH_FEED,"submit"],answer:async(method,params)=>{
    if(method==="trebell/threads/list"){await reading.at();return feed.list(params)}
    return {};
  }});
  try{
    await nativePage(page,[project("H:/fixtures/wide","broad","Broad project","full"),project("H:/work/parser")]);
    await page.goto("/next/thread/opening");
    await expect(hook(page,"thread")).toBeVisible();
    await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
    await page.keyboard.press("Control+n");
    await expect(hook(page,"start.projectsLoading")).toBeVisible();
    await input(page).fill("Await my folder");
    await input(page).press("Enter");
    await expect(send(page)).toHaveAttribute("aria-disabled","true");
    reading.go();
    await expect(picker(page)).toContainText("Offset tools");
    await expect(access(page)).toHaveAttribute("data-tb-access","read-only");
    await expect(send(page)).toHaveAttribute("data-tb-state","ready");
    expect(submits(socket)).toEqual([]);
    expect(socket.sent("thread/start")).toEqual([]);
  }finally{reading.go()}
});

const pickAccess=async(page,level)=>{
  await access(page).click();
  await page.locator(`[role="menuitemradio"][data-tb-access="${level}"]`).click();
};
const broad=project("H:/fixtures/wide","broad","Broad project","full");
const restricted=project("H:/work/parser");

// The record can arrive before or after Home opens. Nothing else, including a different row, identifies the target of this draft.
async function draftSocket(page,records,answer){
  const feed=standInFeed(records);
  const socket=await agentStandIn(page,{features:[...WITH_FEED,"submit"],answer:async(method,params)=>{
    const result=await answer?.(method,params);
    if(result!==undefined)return result;
    if(method==="trebell/threads/list")return feed.list(params);
    if(method==="trebell/turn/submit")return {submissionId:"s-1"};
    if(method==="thread/read"||method==="thread/resume")return {thread:storedThread(params.threadId)};
    if(method==="thread/turns/list")return {data:[],nextCursor:null};
    return {};
  }});
  return {socket,feed};
}

const remoteFolder={...restricted,environmentId:"other"};
const localFolder={...broad,path:restricted.path};
const report={name:"report.txt",kind:"file",path:"H:/fixtures/report.txt",mime:"text/plain",size:5};
const savedHome=page=>page.evaluate(()=>JSON.parse(localStorage.getItem("trebell-next:drafts")??"{}").drafts?.new);

async function openDraft(page){
  const {socket}=await draftSocket(page,[]);
  await nativePage(page,[localFolder,remoteFolder]);
  await home(page);
  return socket;
}

test("COMPOSER-DRAFT-01: New thread before StartScreen loads parks the saved draft in its original environment",async({page})=>{
  const socket=await openDraft(page),chunk=gate();
  await choose(page,remoteFolder.id);
  await input(page).fill("Check this file");
  await pickAccess(page,"full");
  await page.route(/\/api\/attachments\/blob$/,route=>route.fulfill({json:report}));
  await page.locator('input[type="file"]').setInputFiles({name:report.name,mimeType:report.mime,buffer:Buffer.from("notes")});
  await expect.poll(()=>savedHome(page).then(draft=>draft?.files[0]?.path)).toBe(report.path);
  await page.route(/\/StartScreen-[^/]+\.js$/,async route=>{await chunk.at();await route.continue()});
  try{
    await page.reload({waitUntil:"domcontentloaded"});
    await chunk.reached;
    await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
    await expect(hook(page,"start")).toHaveCount(0);
    await hook(page,"sidebar.newThread").click();
    chunk.go();
    await expect(picker(page)).toContainText(localFolder.name);
    await expect(input(page)).toHaveValue("");
    await expect(hook(page,"composer.chip")).toHaveCount(0);
    await hook(page,"start.restore").click();
    await expect(input(page)).toHaveValue("Check this file");
    await expect(hook(page,"composer.chip")).toContainText(report.name);
    await expect(picker(page)).toContainText(remoteFolder.name);
    await expect(access(page)).toHaveAttribute("data-tb-access","read-only");
    await input(page).press("Enter");
    await expect.poll(()=>submits(socket).length).toBe(1);
    expect(submits(socket)[0].params).toMatchObject({target:{project:{path:remoteFolder.path,environmentId:"other"}},permissionMode:"read-only",draft:{attachments:[{path:report.path}]}});
  }finally{chunk.go()}
});

for(const general of [false,true])test(`COMPOSER-DRAFT-01: a second Home cannot redirect ${general?"a General attachment":"a draft and file across environments"} on reload`,async({page,context})=>{
  const other=await context.newPage();
  const socket=await openDraft(page);
  await openDraft(other);
  if(general){
    await picker(page).click();
    await hook(page,"start.general").click();
  }else{
    await choose(page,remoteFolder.id);
    await input(page).fill("Check this file");
  }
  await pickAccess(page,"edits");
  await page.route(/\/api\/attachments\/blob$/,route=>route.fulfill({json:report}));
  await page.locator('input[type="file"]').setInputFiles({name:report.name,mimeType:report.mime,buffer:Buffer.from("notes")});
  await expect.poll(()=>savedHome(page).then(draft=>draft?.files[0]?.path)).toBe(report.path);
  await expect(input(other)).toHaveValue("");
  await choose(other,remoteFolder.id);
  await choose(other,localFolder.id);
  await expect(picker(other)).toContainText(localFolder.name);
  await page.reload();
  await expect(hook(page,"composer.chip")).toContainText(report.name);
  await expect(input(page)).toHaveValue(general?"":"Check this file");
  await expect(picker(page)).toContainText(general?"General chat":remoteFolder.name);
  await expect(access(page)).toHaveAttribute("data-tb-access",general?"full":"read-only");
  if(general)await input(page).fill("See attachment");
  await input(page).press("Enter");
  await expect.poll(()=>submits(socket).length).toBe(1);
  expect(submits(socket)[0].params).toMatchObject({target:general?{general:true}:{project:{path:remoteFolder.path,environmentId:"other"}},permissionMode:general?"full":"read-only",draft:{attachments:[{path:report.path}]}});
});

test("LAYOUT-START-01, WIRE-SUBMIT-04: a General chat that cannot start stays on Home with its draft and why, and a folder that cannot be opened says why and leaves the project that was picked",async({page})=>{
  const socket=await openDraft(page);
  await picker(page).click();await hook(page,"start.general").click();
  await sendMessage(page,"Think this through");
  await expect.poll(()=>submits(socket).length).toBe(1);
  expect(submits(socket)[0].params.target).toEqual({general:true});
  socket.frame("trebell/submission/failed",{submissionId:"s-1",threadId:null,reason:"error",error:{code:"error",message:"The General folder could not be made."},draft:submits(socket)[0].params.draft});
  await expect(hook(page,"composer.note")).toContainText("The General folder could not be made.");
  await expect(input(page)).toHaveValue("Think this through");
  await expect(hook(page,"start")).toBeVisible();await expect(picker(page)).toContainText("General chat");
  await expect(rows(page)).toHaveCount(0);
  await choose(page,remoteFolder.id);
  await page.route(/\/api\/projects$/,route=>route.request().method()==="POST"?route.fulfill({status:400,json:{error:"That folder does not exist."}}):route.fallback());
  await picker(page).click();await hook(page,"start.openFolder").click();
  const field=page.getByLabel("Folder path");
  await field.fill("H:/gone");await field.press("Enter");
  await expect(hook(page,"start").getByRole("alert").filter({hasText:"That folder does not exist."})).toBeVisible();
  await field.press("Escape");
  await expect(picker(page)).toContainText(remoteFolder.name);
  await expect(input(page)).toHaveValue("Think this through");
  expect(submits(socket)).toHaveLength(1);
});

test("COMPOSER-DRAFT-01: two windows that read an old draft keep their own folder changes with its files",async({page,context})=>{
  await page.addInitScript(({path,environmentId,file})=>{
    if(localStorage.getItem("trebell-next:drafts"))return;
    localStorage.setItem("trebell-next:drafts",JSON.stringify({drafts:{new:{text:"Old draft",files:[file],chips:[]}}}));
    localStorage.setItem("trebell-next:composer",JSON.stringify({draftFolder:{path,environmentId}}));
  },{path:remoteFolder.path,environmentId:remoteFolder.environmentId,file:report});
  await openDraft(page);
  await expect(picker(page)).toContainText(remoteFolder.name);
  const other=await context.newPage();
  await openDraft(other);
  await expect(input(other)).toHaveValue("Old draft");
  await choose(other,localFolder.id);
  await other.reload();
  await expect(picker(other)).toContainText(localFolder.name);
  await expect(hook(other,"composer.chip")).toContainText(report.name);
  await page.reload();
  await expect(picker(page)).toContainText(remoteFolder.name);
  await expect(input(page)).toHaveValue("Old draft");
  await expect(hook(page,"composer.chip")).toContainText(report.name);
});

test("COMPOSER-SENT-01: a held failure keeps its environment through restore and reload, but not a session access pick",async({page,context})=>{
  const socket=await openDraft(page);
  const other=await context.newPage();
  await openDraft(other);
  await choose(page,remoteFolder.id);
  await pickAccess(page,"full");
  await sendMessage(page,"Restore this one");
  await expect.poll(()=>submits(socket).length).toBe(1);
  await page.keyboard.press("Control+n");
  await expect(picker(page)).toContainText(localFolder.name);
  await input(page).fill("Keep this too");
  socket.frame("trebell/submission/failed",{submissionId:"s-1",threadId:null,reason:"error",error:{code:"error",message:"Retry later"},draft:submits(socket)[0].params.draft});
  await hook(page,"start.restore").click();
  await expect(input(page)).toHaveValue("Restore this one");
  await expect(access(page)).toHaveAttribute("data-tb-access","full");
  await expect.poll(()=>savedHome(page).then(draft=>draft?.text)).toBe("Restore this one");
  await choose(other,remoteFolder.id);
  await choose(other,localFolder.id);
  await page.reload();
  await expect(picker(page)).toContainText(remoteFolder.name);
  await expect(access(page)).toHaveAttribute("data-tb-access","read-only");
  await expect(input(page)).toHaveValue("Restore this one");
  await hook(page,"start.restore").click();
  await expect(input(page)).toHaveValue("Keep this too");
  await expect(picker(page)).toContainText(localFolder.name);
});

test("COMPOSER-DRAFT-01 e: an unsent new draft is still there, with its file and its access level, back from a thread and as New thread is pressed again, by the button and by its key; one for another project waits behind Restore unsent draft",async({page})=>{
  const {socket}=await draftSocket(page,[feedRecord("old")]);
  await nativePage(page,[restricted,broad]);
  await page.route(/\/api\/attachments\/blob$/,route=>route.fulfill({json:report}));
  await home(page);
  await input(page).fill("A task I have not sent yet");
  await pickAccess(page,"edits");
  await page.locator('input[type="file"]').setInputFiles({name:report.name,mimeType:report.mime,buffer:Buffer.from("notes")});
  const kept=async()=>{
    await expect(input(page)).toHaveValue("A task I have not sent yet");
    await expect(input(page)).toBeFocused();
    await expect(hook(page,"composer.chip")).toHaveAttribute("data-tb-state","attached");
    await expect(access(page)).toHaveAttribute("data-tb-access","edits");
    await expect(picker(page)).toContainText(restricted.name);
    await expect(hook(page,"start.restore")).toHaveCount(0);
  };
  await rows(page).click();
  await expect(hook(page,"thread")).toBeVisible();
  await expect(input(page)).toHaveValue("");
  await hook(page,"sidebar.newThread").click();
  await kept();
  await hook(page,"sidebar.newThread").click();
  await kept();
  await page.keyboard.press("Control+n");
  await kept();
  // New thread goes to the project used last. A draft for another one is set aside, not thrown away.
  await choose(page,broad.id);
  await expect(input(page)).toHaveValue("A task I have not sent yet");
  await page.keyboard.press("Control+n");
  await expect(picker(page)).toContainText(restricted.name);
  await expect(input(page)).toHaveValue("");
  await expect(hook(page,"composer.chip")).toHaveCount(0);
  await hook(page,"start.restore").click();
  await expect(input(page)).toHaveValue("A task I have not sent yet");
  await expect(hook(page,"composer.chip")).toContainText(report.name);
  await expect(picker(page)).toContainText(broad.name);
  expect(submits(socket)).toEqual([]);
});

test("COMPOSER-DRAFT-01: Back keeps the chosen environment and its own picks rather than replaying New thread",async({page})=>{
  const {socket}=await draftSocket(page,[feedRecord("old")]);
  await nativePage(page,[restricted,{...broad,path:restricted.path,environmentId:"remote"}]);
  await home(page);
  await rows(page).click();
  await expect(hook(page,"thread")).toBeVisible();
  await page.keyboard.press("Control+n");
  await expect(picker(page)).toContainText(restricted.name);
  await choose(page,broad.id);
  await pickAccess(page,"full");
  await input(page).fill("For the remote folder");
  await rows(page).click();
  await expect(hook(page,"thread")).toBeVisible();
  await page.goBack();
  await expect(input(page)).toHaveValue("For the remote folder");
  await input(page).press("Enter");
  await expect.poll(()=>submits(socket).length).toBe(1);
  expect(submits(socket)[0].params).toMatchObject({target:{project:{path:restricted.path,environmentId:"remote"}},permissionMode:"full"});
});

for(const failed of [false,true])test(`SIDEBAR-NEW-01: the origin stays unresolved when the list ${failed?"fails":"omits it"}, until the record answers`,async({page})=>{
  const listing=gate(),reading=gate();
  let reads=0;
  const {socket}=await draftSocket(page,[],async method=>{
    if(method==="trebell/threads/list"&&failed){await listing.at();throw new Error("List unavailable")}
    if(method==="thread/read"){
      if(failed&&++reads===1)throw new Error("No record yet");
      await reading.at();
      return {thread:storedThread("unlisted",{providerMeta:{permissionProfile:"read-only"}})};
    }
  });
  try{
    await nativePage(page,[broad,restricted]);
    await page.goto("/next/thread/unlisted");
    await expect(hook(page,"thread")).toBeVisible();
    await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
    if(!failed)await expect.poll(()=>socket.sent("thread/read").length).toBe(1);
    await page.keyboard.press("Control+n");
    await input(page).fill("Inspect this project");
    if(failed){
      listing.go();
      await expect(hook(page,"start.projectsFailed")).toBeVisible();
      await input(page).press("Enter");
      await hook(page,"start.projectsRetry").click();
    }
    await expect.poll(()=>socket.sent("thread/read").length).toBe(failed?2:1);
    await input(page).press("Enter");
    await expect(send(page)).toHaveAttribute("aria-disabled","true");
    expect(submits(socket)).toEqual([]);
    expect(socket.sent("thread/resume")).toEqual([]);
    reading.go();
    await expect(picker(page)).toContainText(restricted.name);
    await expect(access(page)).toHaveAttribute("data-tb-access","read-only");
    await input(page).press("Enter");
    await expect.poll(()=>submits(socket).length).toBe(1);
    expect(submits(socket)[0].params).toMatchObject({target:{project:{path:restricted.path,environmentId:null}},permissionMode:"read-only"});
  }finally{listing.go();reading.go()}
});

test("SIDEBAR-NEW-01: the projects a new thread waits for, answering late, leave alone a thread the person opened meanwhile, and the draft starts in its project when it is asked for again",async({page})=>{
  const projects=gate();
  await draftSocket(page,[feedRecord("old")]);
  await nativePage(page,[broad]);
  await page.route(/\/api\/projects$/,async route=>{await projects.at();await route.fulfill({json:{projects:[restricted]}})});
  try{
    await page.goto("/next/");
    await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
    await page.keyboard.press("Control+n");
    await expect(hook(page,"start.projectsLoading")).toBeVisible();
    await rows(page).click();
    await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id","old");
    await input(page).fill("For this thread");
    projects.go();await page.waitForTimeout(300);
    await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id","old");
    await expect(hook(page,"start")).toHaveCount(0);
    await expect(input(page)).toHaveValue("For this thread");await expect(input(page)).toBeFocused();
    await page.keyboard.press("Control+n");
    await expect(picker(page)).toContainText(restricted.name);
    await expect(input(page)).toHaveValue("");
  }finally{projects.go()}
});

test("SIDEBAR-NEW-01: a failed read already in flight offers a project choice that a late row cannot undo",async({page})=>{
  const reading=gate();
  const {socket,feed}=await draftSocket(page,[],async method=>{
    if(method==="thread/read"){await reading.at();throw new Error("No record yet")}
  });
  try{
    await nativePage(page,[broad,restricted]);
    await page.goto("/next/thread/unlisted");
    await expect.poll(()=>socket.sent("thread/read").length).toBe(1);
    await page.keyboard.press("Control+n");
    await input(page).fill("Inspect only");
    reading.go();
    await expect(hook(page,"start.projectsFailed")).toContainText("No record yet");
    await input(page).press("Enter");
    expect(submits(socket)).toEqual([]);
    await choose(page,restricted.id);
    socket.frame("trebell/threads/changed",feed.change("unlisted",feedRecord("unlisted",{project:{path:broad.path,environmentId:null}})));
    await expect(rows(page)).toHaveCount(1);
    await expect(access(page)).toHaveAttribute("data-tb-access","read-only");
    await input(page).press("Enter");
    await expect.poll(()=>submits(socket).length).toBe(1);
    expect(submits(socket)[0].params).toMatchObject({target:{project:{path:restricted.path}},permissionMode:"read-only",draft:{text:"Inspect only"}});
    expect(socket.sent("thread/read")).toHaveLength(1);
    expect(socket.sent("thread/resume")).toEqual([]);
  }finally{reading.go()}
});

test("COMPOSER-PICKS-01: reselecting a scoped project cannot reuse its earlier Full answer while the next read waits",async({page})=>{
  const held=gate();
  const {socket}=await draftSocket(page,[]);
  await nativePage(page,[{...broad,effectiveSettings:undefined},restricted]);
  let reads=0;
  await page.route(/\/api\/scoped-settings\?projectId=broad$/,async route=>{
    if(++reads===1)return route.fulfill({json:{effective:broad.effectiveSettings}});
    await held.at();
    await route.fulfill({json:{effective:restricted.effectiveSettings}});
  });
  try{
    await home(page);
    await expect(access(page)).toHaveAttribute("data-tb-access","full");
    await choose(page,restricted.id);
    await expect(access(page)).toHaveAttribute("data-tb-access","read-only");
    await choose(page,broad.id);
    await expect.poll(()=>reads).toBe(2);
    await input(page).fill("Inspect only");
    await input(page).press("Enter");
    await expect(send(page)).toHaveAttribute("aria-disabled","true");
    expect(submits(socket)).toEqual([]);
    held.go();
    await expect(access(page)).toHaveAttribute("data-tb-access","read-only");
    await input(page).press("Enter");
    await expect.poll(()=>submits(socket).length).toBe(1);
    expect(submits(socket)[0].params.permissionMode).toBe("read-only");
  }finally{held.go()}
});

for(const before of [true,false])test(`COMPOSER-SENT-01: a failure ${before?"before":"after"} New thread keeps the original folder and explicit level for Retry`,async({page})=>{
  const old=feedRecord("old",{project:{path:broad.path,environmentId:null}});
  const {socket,feed}=await draftSocket(page,[old]);
  const original=project("H:/fixtures/other","other","Other folder","full");
  await nativePage(page,[original,broad]);
  await home(page);
  await pickAccess(page,"read-only");
  await sendMessage(page,"Inspect this folder");
  await expect.poll(()=>submits(socket).length).toBe(1);
  await rows(page).click();
  await expect(hook(page,"thread")).toBeVisible();
  const fail=()=>socket.frame("trebell/submission/failed",{submissionId:"s-1",threadId:null,reason:"error",error:{code:"error",message:"Catalog out of date"},draft:submits(socket)[0].params.draft});
  if(before){
    fail();
    socket.frame("trebell/threads/changed",feed.change(old.id,{title:"Still here"}));
    await expect(rows(page)).toContainText("Still here");
  }
  await page.keyboard.press("Control+n");
  await expect(picker(page)).toContainText(broad.name);
  if(!before)fail();
  await expect(input(page)).toHaveValue("");
  await input(page).fill("Another task");
  await pickAccess(page,"supervised");
  await hook(page,"start.restore").click();
  await expect(input(page)).toHaveValue("Inspect this folder");
  await expect(hook(page,"composer.note")).toContainText("Catalog out of date");
  await expect(picker(page)).toContainText(original.name);
  await expect(access(page)).toHaveAttribute("data-tb-access","read-only");
  await hook(page,"start.restore").click();
  await expect(input(page)).toHaveValue("Another task");
  await expect(access(page)).toHaveAttribute("data-tb-access","supervised");
  await hook(page,"start.restore").click();
  await input(page).press("Enter");
  await expect.poll(()=>submits(socket).length).toBe(2);
  expect(submits(socket)[1].params).toMatchObject({target:{project:{path:original.path,environmentId:null}},permissionMode:"read-only",draft:{text:"Inspect this folder"}});
});

test("COMPOSER-DRAFT-01: a desktop picker still open at handoff attaches to the docked follow-up",async({page})=>{
  const {socket}=await draftSocket(page,[]);
  await nativePage(page,[restricted]);
  await page.addInitScript(()=>{window.trebellDesktop={pickFiles:()=>new Promise(resolve=>{window.finishPicking=resolve})}});
  await page.route(/\/api\/attachments\/import$/,route=>route.fulfill({json:{files:[{name:"kept.md",path:"H:/fixtures/kept.md",size:6,mime:"text/plain"}]}}));
  await home(page);
  await sendMessage(page,"Make a start");
  await expect.poll(()=>submits(socket).length).toBe(1);
  await input(page).fill("See file");
  await hook(page,"composer.attach").click();
  socket.frame("trebell/submission/phase",{submissionId:"s-1",threadId:"made",atMs:Date.now(),step:"thread",state:"done"});
  await expect(hook(page,"thread")).toBeVisible();
  await expect(input(page)).toHaveValue("See file");
  await expect(input(page)).toBeFocused();
  await page.evaluate(()=>window.finishPicking(["H:/fixtures/kept.md"]));
  await expect(hook(page,"composer.chip")).toHaveAttribute("data-tb-state","attached");
  await expect(hook(page,"composer.chip")).toContainText("kept.md");
  await page.goBack();
  await expect(hook(page,"start")).toBeVisible();
  await expect(hook(page,"composer.chip")).toHaveCount(0);
});

test("COMPOSER-DRAFT-01: a picker opened in an empty draft follows it through parking and restoration",async({page})=>{
  const {socket}=await draftSocket(page,[feedRecord("old",{project:{path:broad.path,environmentId:null}})]);
  await nativePage(page,[restricted,broad]);
  await page.addInitScript(()=>{window.trebellDesktop={pickFiles:()=>new Promise(resolve=>{window.finishPicking=resolve})}});
  await page.route(/\/api\/attachments\/import$/,route=>route.fulfill({json:{files:[{name:"old.md",path:"H:/fixtures/old.md",size:6,mime:"text/plain"}]}}));
  await home(page);
  await expect(picker(page)).toContainText(restricted.name);
  await hook(page,"composer.attach").click();
  await rows(page).click();
  await expect(hook(page,"thread")).toBeVisible();
  await page.keyboard.press("Control+n");
  await expect(picker(page)).toContainText(broad.name);
  await input(page).fill("Other work");
  await page.evaluate(()=>window.finishPicking(["H:/fixtures/old.md"]));
  await expect(hook(page,"start.restore")).toBeVisible();
  await expect(hook(page,"composer.chip")).toHaveCount(0);
  await hook(page,"start.restore").click();
  await expect(picker(page)).toContainText(restricted.name);
  await expect(input(page)).toHaveValue("");
  await expect(hook(page,"composer.chip")).toHaveAttribute("data-tb-state","attached");
  await expect(hook(page,"composer.chip")).toContainText("old.md");
  await hook(page,"start.restore").click();
  await expect(input(page)).toHaveValue("Other work");
  await expect(hook(page,"composer.chip")).toHaveCount(0);
  expect(submits(socket)).toEqual([]);
});

test("COMPOSER-PICKS-01: a failed project scope stays closed to sends until Retry and the explicit pick beats the late model default",async({page})=>{
  const recovered=gate();
  const {harness}=await startScriptedRelay();
  try{
    const bridge=await bridgeToRelay(page,harness);
    await nativePage(page,[{id:"safe",name:"Inspection",environmentId:null,path:harness.repo}]);
    await page.route(/\/api\/models(\?|$)/,route=>route.fulfill({json:{...NATIVE_CATALOG,models:["gpt-5.6","gpt-6-luna"]}}));
    let reads=0;
    await page.route(/\/api\/scoped-settings\?projectId=safe$/,async route=>{
      if(++reads===1)return route.fulfill({status:400,json:{error:"Project unavailable"}});
      await recovered.at();
      await route.fulfill({json:{effective:{newThread:{harness:"native",profile:null,provider:null,model:"gpt-6-luna"},defaultPermissionMode:"read-only"}}});
    });
    await home(page);
    await expect(hook(page,"start.projectsFailed")).toContainText("Project unavailable");
    await input(page).fill("Inspect");
    await input(page).press("Enter");
    await hook(page,"start.projectsRetry").click();
    await expect(hook(page,"start.projectsLoading")).toBeVisible();
    await hook(page,"composer.model").click();
    await page.locator('[data-tb="composer.model.option"][data-tb-model="gpt-5.6"]').click();
    await input(page).press("Enter");
    recovered.go();
    await expect(send(page)).toHaveAttribute("data-tb-state","ready");
    await expect(access(page)).toHaveAttribute("data-tb-access","read-only");
    await expect(hook(page,"composer.model")).toHaveAttribute("data-tb-model","gpt-5.6");
    expect(submits(bridge)).toEqual([]);
  }finally{recovered.go();await harness.close()}
});
