import { mkdir, utimes, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test, expect } from "@playwright/test";
import { AgentThreadStore } from "../../src/agent-thread-store.mjs";
import { codexWorld } from "../../tests/fixtures/codex-world.mjs";
import { hook } from "./helpers.js";

// Storage in Settings, the slow actions and what a section reads itself (09-settings SETTINGS-STORAGE-01, SETTINGS-JOB-01, SETTINGS-ERROR-01), on
// the page the GUI server gives. What takes long, fails or needs a database of over 1 GB is answered by the test itself.
const row=(page,id)=>page.locator(`[data-tb="settings.row"][data-tb-setting="${id}"]`),control=(page,id)=>row(page,id).locator('[data-tb="settings.control"]'),job=(page,kind)=>page.locator(`[data-tb="job"][data-tb-job="${kind}"]`);
const kept=(page,what)=>page.locator(`[data-tb="storage.held"][data-tb-what="${what}"]`),input=page=>hook(page,"composer.input"),ROUTE=/\/api\/storage-cleanup/;
const FIGURES={settings:{},attachments:{count:1240,bytes:50_541_363},terminalHistory:{count:3},worktrees:{managed:2},database:{bytes:2_469_606_195,emptyBytes:712_376_320,threads:1840},usage:{records:4211,firstAtMs:Date.UTC(2025,6,1,12)},ruled:true,stepsWait:false};
const aJob=(id,more={})=>({id,kind:"storage.shrink",target:null,state:"running",step:"Giving back empty space",percent:null,startedAtMs:Date.now(),endedAtMs:null,canCancel:true,needs:null,result:null,error:null,...more});

/** settings: Trebell's. seed: puts something into the home of the server before it runs. frames: a function the page's socket hands a frame of the test's own to. */
async function app(page,run,{settings={},seed}={}){
  const closes=[],posts=[],frames=[];
  try{
    const w=await codexWorld(close=>closes.push(close),{},{settings});if(seed){await seed(w);await w.restart()}
    page.on("request",request=>{if(request.method()==="POST"&&/\/api\/(settings|storage-cleanup|jobs)$/.test(request.url()))posts.push([new URL(request.url()).pathname,request.postDataJSON()])});
    await page.routeWebSocket(/\/api\/agent\/ws$/,ws=>{const server=ws.connectToServer();ws.onMessage(message=>server.send(message));server.onMessage(message=>ws.send(message));frames.push(message=>ws.send(JSON.stringify(message)))});
    await page.goto(w.url()+"/next/");await expect(input(page)).toBeVisible();
    await run({...w,posts,tell:told=>frames.at(-1)({method:"trebell/job/changed",params:{job:told}}),saved:async()=>(await w.api("/api/settings")).storageCleanup});
  }finally{for(const close of closes.reverse())await close()}
}
const openStorage=async page=>{await page.keyboard.press("Control+,");await expect(hook(page,"modal.settings")).toHaveAttribute("data-tb-state","open");await page.locator('[data-tb="settings.section"][data-tb-section="storage"]').click()};

test("SETTINGS-STORAGE-01 a and f, SETTINGS-ERROR-01 a, b and c, LEDGER-SET-28: what is kept says nothing until it is read, a read that fails says why with Retry, and one that fails later leaves the figures with when they were read",async({page})=>{
  await app(page,async()=>{
    const answers=[];await page.route(ROUTE,route=>new Promise(done=>answers.push(async answer=>{await route.fulfill(answer);done()})));const next=async answer=>{await expect.poll(()=>answers.length).toBeGreaterThan(0);await answers.shift()(answer)};
    await openStorage(page);await expect(hook(page,"settings.reading")).toHaveText("Reading what is kept");await expect(hook(page,"storage.held")).toHaveCount(0);await expect(hook(page,"settings.refresh")).toHaveCount(0);
    const stood=await row(page,"storage.shrink").boundingBox();await expect(row(page,"storage.shrink")).toHaveAttribute("data-tb-state","as-came");
    const failed=hook(page,"settings.readFailed"),retry=failed.locator('[data-tb="settings.retry"]'),refused={status:500,json:{error:"The database is locked."}};
    await next(refused);await expect(failed).toContainText("Could not read what is kept. The database is locked.");await expect(hook(page,"settings.reading")).toHaveCount(0);
    await retry.focus();await page.keyboard.press("Enter");await expect(retry).toHaveAttribute("aria-disabled","true");await page.keyboard.press("Enter");await expect(retry).toBeFocused();await next(refused);
    await expect(failed).toContainText("Still could not read this. The database is locked.");await expect(retry).toBeFocused();await expect(hook(page,"storage.held")).toHaveCount(0);expect(answers).toEqual([]);
    await page.keyboard.press("Enter");await next({json:FIGURES});await expect(failed).toHaveCount(0);const refresh=hook(page,"settings.refresh");await expect(refresh).toBeFocused();
    await expect(kept(page,"database")).toHaveText("Threads: 1,840 (2.3 GB)679.4 MB of it is empty");await expect(kept(page,"files")).toHaveText("Attached files: 1,240 (48.2 MB)");await expect(kept(page,"terminals")).toHaveText("Text of closed terminals: 3");
    await expect(kept(page,"worktrees")).toHaveText("Worktrees: 2Git");await expect(kept(page,"usage")).toHaveText(/^Usage records: 4,211 since (1 Jul|Jul 1,?) 2025Usage$/);await expect(hook(page,"storage.held")).toHaveCount(5);
    expect((await row(page,"storage.shrink").boundingBox()).y).toBe(stood.y);
    // A read that fails with figures on screen.
    await page.keyboard.press("Enter");await expect(hook(page,"settings.refreshing")).toHaveText("Refreshing");await expect(kept(page,"database")).toHaveAttribute("data-tb-state","reading");await next(refused);
    await expect(failed).toContainText("The database is locked.");await expect(refresh).toBeFocused();await expect(refresh).toHaveText("Refresh");await expect(hook(page,"settings.readAt")).toHaveText(/^Read at \d{1,2}:\d\d/);
    await expect(kept(page,"files")).toContainText("48.2 MB");await expect(kept(page,"files")).toHaveAttribute("data-tb-state","failed");
    // Nothing reads by itself, and coming back to the window reads what was read over a minute ago.
    const back=()=>page.evaluate(()=>window.dispatchEvent(new Event("focus")));await refresh.click();await next({json:FIGURES});await expect(failed).toHaveCount(0);await back();await page.waitForTimeout(400);expect(answers).toEqual([]);
    await page.clock.setSystemTime(Date.now()+61_000);await page.waitForTimeout(400);expect(answers).toEqual([]);await back();await next({json:{...FIGURES,terminalHistory:{count:4}}});await expect(kept(page,"terminals")).toHaveText("Text of closed terminals: 4");
  });
});

test("SETTINGS-STORAGE-01: with nothing empty the row says why it is off, or right after giving back only what that came to, and a list at the edge of Settings stays over it",async({page})=>{
  await app(page,async({tell})=>{
    await page.route(ROUTE,route=>route.fulfill({json:{...FIGURES,database:{...FIGURES.database,emptyBytes:0}}}));await openStorage(page);const shrink=row(page,"storage.shrink");await expect(hook(shrink,"settings.offReason")).toHaveText("There is no empty space to give back.");await expect(kept(page,"database")).toHaveText("Threads: 1,840 (2.3 GB)");
    tell(aJob("job-1",{state:"done",canCancel:false,endedAtMs:Date.now(),result:{bytes:712_376_320}}));await expect(job(page,"storage.shrink")).toHaveText("Gave back 679.4 MB.");await expect(hook(shrink,"settings.offReason")).toHaveCount(0);await expect(control(page,"storage.shrink")).toHaveAttribute("aria-disabled","true");
    const steps=control(page,"storage.steps");await steps.click();const list=page.getByRole("menu"),[box,button,edge]=await Promise.all([list.boundingBox(),steps.boundingBox(),hook(page,"modal.settings").boundingBox()]);expect(box.x+box.width).toBeLessThanOrEqual(edge.x+edge.width);expect(Math.abs(box.x+box.width-button.x-button.width),"it ends where its button ends").toBeLessThanOrEqual(1);
  });
});

test("SETTINGS-STORAGE-01 c, SETTINGS-SAVE-01, LEDGER-SET-12: a number of days is whole and at most 3650, none is never, and each rule is saved alone",async({page})=>{
  await app(page,async({posts,saved})=>{
    await openStorage(page);const files=control(page,"storage.files"),terminals=control(page,"storage.terminals");await expect(files).toHaveAttribute("placeholder","Never");await expect(row(page,"storage.files")).toContainText("Days");
    await expect(row(page,"storage.now")).toHaveAttribute("data-tb-state","off");await expect(hook(row(page,"storage.now"),"settings.offReason")).toHaveText("Set a rule first.");await control(page,"storage.now").focus();await page.keyboard.press("Enter");
    for(const [typed,shown] of [["2.7","2"],["0",""],["99999","3650"],["-5",""],["30","30"]]){await files.fill(typed);await files.press("Enter");await expect(files).toHaveValue(shown);await expect.poll(async()=>(await saved()).attachmentsAfterDays).toBe(shown===""?null:Number(shown))}
    // A rule that is set lets the cleaning go.
    await expect(row(page,"storage.now")).toHaveAttribute("data-tb-state","as-came");await terminals.fill("7");await page.keyboard.press("Tab");await expect.poll(saved).toEqual({attachmentsAfterDays:30,terminalHistoryAfterDays:7});
    await terminals.fill("soon");await expect(hook(row(page,"storage.terminals"),"settings.wrong")).toHaveText("Write a number of days, or nothing for never.");await terminals.press("Escape");await expect(terminals).toHaveValue("7");
    expect(posts.map(([,body])=>body.storageCleanup)).toEqual([2,null,3650,null,30].map(attachmentsAfterDays=>({attachmentsAfterDays})).concat({terminalHistoryAfterDays:7}));
  });
});

test("SETTINGS-STORAGE-01 b, SETTINGS-JOB-01, WIRE-JOB-01: empty space is given back and old files go as jobs, each says what it did in its row, and the figures follow",async({page})=>{
  const seed=async w=>{
    const folder=join(w.home,"attachments"),old=join(folder,"old.png");await mkdir(folder,{recursive:true});await writeFile(old,Buffer.alloc(300_000));await utimes(old,new Date(Date.now()-9*86_400_000),new Date(Date.now()-9*86_400_000));await writeFile(join(folder,"new.png"),"new");
    const store=new AgentThreadStore(w.env),big=Array.from({length:40},(_,n)=>({type:"commandExecution",id:"c"+n,command:"npm test",status:"completed",aggregatedOutput:`${n}`.repeat(150_000)}));
    const {id}=store.create({runtime:"claude",cwd:w.cwd,name:"Long"});store.update(id,{turns:[{id:"t",status:"completed",startedAt:1,completedAt:2,durationMs:1,error:null,items:big}]});store.delete(id);store.close();
  };
  await app(page,async({posts,home})=>{
    // A rule cleans as Trebell Code starts and every hour after, so it is set only now.
    await openStorage(page);await expect(kept(page,"files")).toHaveText("Attached files: 2 (293 KB)");await expect(kept(page,"database")).not.toContainText("KB of it is empty");await expect(kept(page,"usage")).toContainText("Usage records: none yet");
    await control(page,"storage.files").fill("7");await page.keyboard.press("Enter");await expect(row(page,"storage.now")).toHaveAttribute("data-tb-state","as-came");await control(page,"storage.now").click();await expect(job(page,"storage.clean")).toHaveText("Deleted 1 attached file (293 KB).");await expect(job(page,"storage.clean")).toHaveAttribute("data-tb-state","done");await expect(kept(page,"files")).toHaveText("Attached files: 1 (1 KB)");
    const shrink=control(page,"storage.shrink");await shrink.focus();await page.keyboard.press("Enter");await expect(job(page,"storage.shrink")).toHaveText(/^Gave back \d+\.\d MB\.$/,{timeout:30_000});await expect(shrink).toBeFocused();
    await expect(kept(page,"database")).toHaveText(/^Threads: 0 \(\d+ KB\)(\d+ KB of it is empty)?$/);await control(page,"storage.now").click();await expect(job(page,"storage.clean")).toHaveText("There was nothing to delete.");
    expect(posts.filter(([path])=>path!=="/api/settings")).toEqual([["/api/storage-cleanup",{job:true,do:"clean"}],["/api/storage-cleanup",{job:true,do:"shrink"}],["/api/storage-cleanup",{job:true,do:"clean"}]]);
    const db=new DatabaseSync(join(home,"trebell.sqlite"),{readOnly:true});try{expect(Object.values(db.prepare("PRAGMA freelist_count").get())[0]).toBeLessThan(20)}finally{db.close()}
  },{seed});
});

test("SETTINGS-JOB-01 a, b and c, LAYOUT-NOTICES-01, KEYS-RETURN-01: one press starts one job, its line has a share and from ten seconds on a clock from its true start, also after a reload, and a failure out of sight is a notice that leads to its row",async({page})=>{
  await app(page,async({posts,tell})=>{
    let known=[];await page.route(/\/api\/jobs$/,route=>route.request().method()==="POST"?route.fulfill({json:{job:known[0]}}):route.fulfill({json:{jobs:known}}));
    await page.route(ROUTE,route=>route.request().method()==="POST"?route.fulfill({status:202,json:{job:known[0]}}):route.fulfill({json:FIGURES}));await openStorage(page);await expect(hook(page,"job")).toHaveCount(0);
    const shrink=control(page,"storage.shrink"),line=job(page,"storage.shrink"),clock=hook(line,"job.clock");await expect(shrink).toHaveText("Give back empty space");known=[aJob("job-1",{startedAtMs:Date.now()-7_000,percent:3})];
    await shrink.dblclick();await expect(shrink).toHaveText("Giving back empty space");await expect(shrink).toHaveAttribute("aria-disabled","true");await expect(shrink).toBeFocused();await page.keyboard.press("Enter");await expect(line).toContainText("Giving back empty space3%");await expect(clock).toHaveCount(0);
    await expect(clock).toHaveText("0:10",{timeout:10_000});known=[{...known[0],percent:41.6}];tell(known[0]);await expect(hook(line,"job.percent")).toHaveText("42%");expect(posts.filter(([path])=>path==="/api/storage-cleanup")).toHaveLength(1);
    // Another window, or this one later, shows the same.
    known=[{...known[0],startedAtMs:known[0].startedAtMs-60_000}];await page.reload();await expect(input(page)).toBeVisible();await openStorage(page);await expect(clock).toHaveText(/^1:[12]\d$/);await expect(shrink).toHaveAttribute("aria-disabled","true");
    // Cancel goes with the job and hands the keyboard to its button.
    await hook(line,"job.cancel").focus();await page.keyboard.press("Enter");await expect.poll(()=>posts.at(-1)).toEqual(["/api/jobs",{action:"cancel",id:"job-1"}]);tell({...known[0],state:"cancelled",endedAtMs:Date.now(),canCancel:false});
    await expect(line).toHaveText("Cancelled");await expect(shrink).toBeFocused();await expect(shrink).toHaveText("Give back empty space");
    known=[aJob("job-2",{state:"waiting",step:"Waiting until the cleaning is done",startedAtMs:Date.now()+1})];await shrink.click();await expect(line).toHaveAttribute("data-tb-state","waiting");await expect(line).toContainText("Waiting until the cleaning is done");
    await page.keyboard.press("Escape");await expect(hook(page,"modal.settings")).toHaveCount(0);const notice=page.locator('[data-tb="notice"][data-tb-kind="job-failed"]');
    tell({...known[0],state:"failed",step:null,endedAtMs:Date.now(),canCancel:false,error:{code:null,message:"The disk is full."}});await expect(notice).toContainText("Not finished: Giving back empty space. The disk is full.");await expect(notice).toHaveCount(1);
    await notice.getByRole("button",{name:"Open"}).click();await expect(line).toHaveText("The disk is full.");await expect(line).toHaveAttribute("data-tb-state","failed");await expect(shrink).toBeFocused();await expect(notice).toHaveCount(0);
    // One that could not even start says why in the same place.
    await page.route(ROUTE,route=>route.request().method()==="POST"?route.fulfill({status:400,json:{error:"Trebell Code is closing."}}):route.fulfill({json:FIGURES}));await shrink.click();await expect(line).toHaveText("Trebell Code is closing.");await expect(shrink).toHaveText("Give back empty space");
  });
});

test("SETTINGS-STORAGE-01 e and g: a time that takes steps at once asks first with the number of threads, one that takes none is saved, and what cannot be counted sets no rule",async({page})=>{
  await app(page,async({posts,saved})=>{
    await openStorage(page);const steps=control(page,"storage.steps"),pick=async name=>{await steps.click();await page.getByRole("menuitemradio",{name,exact:true}).click()},question=hook(page,"dialog.deleteSteps");
    // The database of this test is small: nothing is asked, and the row says that the rule waits.
    await expect(hook(page,"storage.stepsWait")).toHaveText(/^It waits until the database is over 1 GB\. It is \d+(\.\d)? (KB|MB) now\.$/);await pick("After 8 weeks");await expect.poll(async()=>(await saved()).stepsAfterDays).toBe(56);await expect(question).toHaveCount(0);await pick("Never");await expect.poll(async()=>"stepsAfterDays" in await saved()).toBe(false);
    let count=()=>({json:{steps:{threads:31}}});await page.route(ROUTE,route=>route.request().url().includes("stepsAfterDays")?route.fulfill(count()):route.request().method()==="POST"?route.continue():route.fulfill({json:FIGURES}));
    await hook(page,"settings.refresh").click();await expect(hook(page,"storage.stepsWait")).toHaveCount(0);posts.length=0;await pick("After 4 weeks");await expect(question).toContainText("Delete the old steps of 31 threads?");await expect(question).toContainText("They cannot be brought back. From then on others go once nobody used them for that long.");
    await expect(hook(question,"dialog.cancel")).toBeFocused();await page.keyboard.press("Enter");await expect(question).toHaveCount(0);await expect(steps).toHaveText("Never");await expect(steps).toBeFocused();expect(posts).toEqual([]);
    count=()=>({status:500,json:{error:"The database is locked."}});await pick("After 4 weeks");const why=hook(row(page,"storage.steps"),"settings.readFailed");await expect(why).toContainText("Could not read what is kept. The database is locked.");await expect(steps).toHaveText("Never");expect(posts).toEqual([]);
    await hook(why,"settings.retry").focus();await page.keyboard.press("Enter");await expect(why).toContainText("Still could not read this. The database is locked.");await expect(steps).toBeFocused();expect(posts).toEqual([]);
    count=()=>({json:{steps:{threads:1}}});await hook(why,"settings.retry").click();await expect(question).toContainText("Delete the old steps of 1 thread?");await hook(question,"dialog.confirm").click();
    await expect.poll(saved).toEqual({attachmentsAfterDays:null,terminalHistoryAfterDays:null,stepsAfterDays:28});await expect(steps).toHaveText("After 4 weeks");await expect(job(page,"storage.clean")).toHaveText("There was nothing to delete.");
    expect(posts).toEqual([["/api/settings",{storageCleanup:{stepsAfterDays:28}}],["/api/storage-cleanup",{job:true,do:"clean"}]]);await row(page,"storage.steps").getByRole("button",{name:"Put back"}).click();await expect.poll(async()=>"stepsAfterDays" in await saved()).toBe(false);
  });
});

test("SETTINGS-STORAGE-01, SETTINGS-WINDOW-01: Storage leads to the worktree rules in Git and to Usage, is found by the words people use, and ends with what is never touched",async({page})=>{
  await app(page,async()=>{
    await openStorage(page);await expect(hook(page,"settings.row")).toHaveCount(5);await expect(page.locator('[data-tb-page="storage"] > :last-child')).toHaveText("Project files and Git branches are never touched.");
    await kept(page,"usage").getByRole("button",{name:"Usage"}).click();await expect(hook(page,"modal.settings")).toHaveCount(0);await expect(page.locator('[data-tb="usage.part"][data-tb-part="records"]')).toHaveAttribute("data-tb-marked","true");await page.keyboard.press("Escape");await expect(hook(page,"modal.usage")).toHaveCount(0);await openStorage(page);
    await kept(page,"worktrees").getByRole("button",{name:"Git"}).focus();await page.keyboard.press("Enter");await expect(page.locator('[data-tb="settings.section"][data-tb-section="git"]')).toBeFocused();await expect(page.locator('[data-tb="settings.section"][data-tb-section="git"]')).toHaveAttribute("aria-current","true");
    for(const [words,id] of [["vacuum","storage.shrink"],["tidy up","storage.now"],["uploads","storage.files"],["tool output","storage.steps"]]){await hook(page,"settings.search").fill(words);await expect(hook(page,"settings.result").first()).toHaveAttribute("data-tb-setting",id)}
  });
});

test("CONV-FOLD-01, SETTINGS-STORAGE-01: a turn whose steps the rule deleted keeps its line with its count, and opened says when they went, with what was said left",async({page})=>{
  let id;const at=Math.floor(Date.now()/1000)-40*86_400,said=[{type:"userMessage",id:"u",content:[{type:"text",text:"Check the parser"}]},{type:"reasoning",id:"r",summary:["Hm"],content:[]}],answer={type:"agentMessage",id:"a",text:"It reads every line."};
  const seed=async w=>{
    const store=new AgentThreadStore(w.env),steps=Array.from({length:9},(_,n)=>({type:"commandExecution",id:"c"+n,command:"npm test",status:n===8?"failed":"completed",exitCode:n===8?1:0,aggregatedOutput:"ok"}));id=store.create({runtime:"claude",cwd:w.cwd,name:"Review"}).id;
    store.update(id,{turns:[{id:"t",status:"completed",startedAt:at,completedAt:at+184,durationMs:184_310,error:null,items:[...said,...steps,answer]}],updatedAt:at},{touch:false});store.takeSteps(id,{atMs:Date.now()});store.close();
  };
  await app(page,async w=>{
    await page.goto(`${w.url()}/next/thread/${id}`);const line=hook(page,"turn.working"),gone=hook(page,"turn.stepsRemoved");await expect(line).toContainText("Finished in 3m 4s, 9 steps");await expect(line).toHaveAttribute("data-tb-steps","9");await expect(gone).toHaveCount(0);await expect(page.getByText("It reads every line.")).toBeVisible();
    await line.click();await expect(gone).toHaveText(/^Its 9 steps were deleted on (\d{1,2} \w{3}|\w{3} \d{1,2}) to save space\.$/);await expect(gone).toHaveAttribute("data-tb-count","9");await expect(page.getByText("It reads every line.")).toBeVisible();
  },{seed});
});

test("SETTINGS-JOB-01, KEYS-RETURN-01: a job that waits for the person names what it waits for, opens its page again, takes the code from it once and never as its field is left, and hands the keyboard on as it goes",async({page})=>{
  const posts=[];let answer={job:null};await page.route(/\/api\/jobs$/,route=>{if(route.request().method()==="POST")posts.push(route.request().postDataJSON());return route.fulfill({json:answer})});await page.route(/\/api\/settings$/,route=>route.fulfill({json:{}}));
  await page.addInitScript(()=>Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async text=>{window.copiedText=text}}}));
  await page.goto("/next/gallery/settings");const lines=hook(page,"gallery.jobs").locator('[data-tb="job"]'),asking=lines.nth(2),typing=lines.nth(3);
  await expect(lines).toHaveCount(7);expect(await lines.evaluateAll(all=>all.map(line=>line.dataset.tbState))).toEqual(["waiting","running","needs-you","needs-you","done","failed","cancelled"]);await expect(lines.nth(5)).toHaveText("The program stopped with an error: disk is full.");await expect(lines.nth(6)).toHaveText("Cancelled");
  await expect(asking).toContainText("Finish signing in in your browser");await expect(hook(asking,"job.open")).toHaveAttribute("href","https://example.com/sign-in");await expect(hook(asking,"job.open")).toHaveAttribute("target","_blank");
  const code=hook(asking,"job.code"),send=asking.getByRole("button",{name:"Send the code"});await expect(send).toHaveAttribute("aria-disabled","true");await send.focus();await page.keyboard.press("Enter");await code.fill(" AB-12 ");await page.keyboard.press("Tab");await expect(send).toBeFocused();expect(posts).toEqual([]);
  await page.keyboard.press("Enter");await page.keyboard.press("Enter");await code.press("Enter");await expect.poll(()=>posts).toEqual([{action:"answer",id:"job-page",value:"AB-12"}]);
  await expect(hook(typing,"job.show")).toHaveText("Type this code on the page: WDJB-MJHT");await expect(hook(typing,"job.code")).toHaveCount(0);await hook(typing,"job.copy").click();await expect(hook(typing,"job.copy")).toHaveAttribute("data-tb-state","copied");expect(await page.evaluate(()=>window.copiedText)).toBe("WDJB-MJHT");
  answer={job:{id:"job-code",kind:"storage.shrink",target:"code",state:"cancelled",step:null,percent:null,startedAtMs:Date.now(),endedAtMs:Date.now(),canCancel:false,needs:null,result:null,error:null}};
  await hook(typing,"job.cancel").click();await expect(typing).toHaveText("Cancelled");expect(posts.at(-1)).toEqual({action:"cancel",id:"job-code"});
});
