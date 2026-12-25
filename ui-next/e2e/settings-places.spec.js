import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { test, expect } from "@playwright/test";
import { codexWorld } from "../../tests/fixtures/codex-world.mjs";
import { hook } from "./helpers.js";

// What is not as it came, where a value comes from, and what one project does its own way (09-settings), with Git's and Access's settings,
// which a project can have for itself. The page and its settings are the GUI server's own.
const row=(page,id)=>page.locator(`[data-tb="settings.row"][data-tb-setting="${id}"]`),modal=page=>hook(page,"modal.settings"),input=page=>hook(page,"composer.input");
const control=(page,id)=>row(page,id).locator('[data-tb="settings.control"]'),source=(page,id)=>hook(row(page,id),"settings.source");
const section=(page,id)=>page.locator(`[data-tb="settings.section"][data-tb-section="${id}"]`);
const groups=page=>page.locator('[data-tb="projects.group"],[data-tb-page="projects"] [data-tb="settings.row"]').evaluateAll(all=>all.map(el=>el.dataset.tbGroup??el.dataset.tbSetting));

async function app(page,run,{settings={}}={}){
  const closes=[],posts=[];
  try{
    const w=await codexWorld(close=>closes.push(close),{},{settings});
    // parser is there. docs was opened before it, and a system is linked that has no project.
    const docs=join(w.root,"docs");await mkdir(docs);const add=async path=>(await w.api("/api/projects",{path,environmentId:null})).project;
    const ids={docs:(await add(docs)).id,parser:(await add(w.cwd)).id};await w.api("/api/environments",{id:"wsl-ubuntu",name:"Ubuntu",type:"wsl",distro:"Ubuntu"});
    page.on("request",request=>{if(request.method()==="POST"&&/\/api\/(scoped-)?settings$/.test(request.url()))posts.push(request.postDataJSON())});
    const own=(place,patch)=>w.api("/api/scoped-settings",{...place,patch}),sources=()=>w.api("/api/settings/sources");
    const start=async()=>{await page.goto(w.url()+"/next/");await expect(input(page)).toBeVisible()};
    await run({...w,posts,ids,own,sources,start,saved:()=>w.api("/api/settings")});
  }finally{for(const close of closes.reverse())await close()}
}
const openSection=async(page,id)=>{await page.keyboard.press("Control+,");await expect(modal(page)).toHaveAttribute("data-tb-state","open");await section(page,id).click();await expect(hook(page,"settings.row").first()).toBeVisible()};
const pick=async(page,id,name)=>{await control(page,id).click();await page.getByRole("menuitemradio",{name}).click()};

test("SETTINGS-CHANGED-01: what is not as it came is counted and listed with both values, and is put back alone or all at once, which leaves a project's own values",async({page})=>{
  await app(page,async({posts,ids,own,sources,saved,start})=>{
    await own({projectId:ids.parser},{autoPull:true});await start();await openSection(page,"general");const foot=hook(page,"settings.changed"),items=hook(page,"settings.changedItem");
    await expect(foot).toHaveText("What you changed");await expect(foot).toHaveAttribute("data-tb-count","0");
    await row(page,"general.clock").getByRole("radio",{name:"24 hours"}).click();await pick(page,"general.steps","Replies only");await expect(foot).toHaveText("What you changed2");
    await expect(hook(row(page,"general.clock"),"settings.putBack")).toHaveAttribute("title","Put back: As this computer");await foot.click();await expect(items).toHaveCount(2);
    await expect(items.nth(0)).toContainText("Steps shown");await expect(items.nth(0)).toContainText("Now: Replies only");await expect(items.nth(0)).toContainText("Came as: All steps");
    await hook(items.nth(0),"settings.putBack").click();await expect(items).toHaveCount(1);await expect(hook(items.nth(0),"settings.putBack")).toBeFocused();await expect(items.nth(0)).toContainText("Now: 24 hours");
    // The name leads to the setting. Set by hand to how it came, it is no change any more, and the keyboard stays in its row.
    await items.nth(0).getByRole("button",{name:"Times"}).click();await expect(row(page,"general.clock").getByRole("radio",{name:"24 hours"})).toBeFocused();
    await row(page,"general.clock").getByRole("radio",{name:"As this computer"}).click();await expect(hook(row(page,"general.clock"),"settings.putBack")).toHaveCount(0);await expect(foot).toHaveAttribute("data-tb-count","0");
    await foot.click();await expect(hook(page,"settings.changedNone")).toHaveText("Everything is as it came.");await expect.poll(async()=>(await saved()).nextUi).toEqual({});
    // All at once, with one request, once the person said so.
    await section(page,"general").click();await row(page,"general.clock").getByRole("radio",{name:"12 hours"}).click();await control(page,"general.continue").click();await section(page,"git").click();await row(page,"git.merge").getByRole("radio",{name:"Rebase"}).click();
    await expect(foot).toHaveAttribute("data-tb-count","3");await foot.click();await expect.poll(()=>posts.length).toBe(7);posts.length=0;await hook(page,"settings.putAllBack").click();
    const ask=hook(page,"dialog.putAllBack");await expect(ask).toContainText("Put 3 settings back?");await expect(ask).toContainText("your projects' own values stay");await expect(hook(ask,"dialog.cancel")).toBeFocused();await hook(ask,"dialog.confirm").click();
    await expect(hook(page,"settings.changedNone")).toBeVisible();await expect.poll(()=>posts).toEqual([{nextUi:{clock:null},continueThreadsAfterRestart:false,sourceControlMergeMethod:"squash"}]);
    expect((await sources()).projects.map(({name,overrides})=>[name,overrides])).toEqual([["parser",{autoPull:true}]]);
  });
});

test("SETTINGS-SOURCE-01 a, b and c, SETTINGS-ACCESS-01: a setting a project can have for itself says where its value comes from, which places differ, and takes their own value away, one or all",async({page})=>{
  await app(page,async({posts,ids,own,sources,start})=>{
    await start();await openSection(page,"access");await expect(source(page,"access.level")).toHaveText("As Trebell Code comes");await expect(hook(row(page,"access.level"),"settings.takesEffect")).toHaveText("From the next thread");
    await control(page,"access.level").click();await expect(page.getByRole("menuitemradio",{name:/^Auto(?!-)/})).toContainText("Works by itself. Asks before what is risky or cannot be undone.");await page.getByRole("menuitemradio",{name:/^Auto(?!-)/}).click();await expect(source(page,"access.level")).toHaveText("Set for this computer");
    await page.keyboard.press("Escape");await own({projectId:ids.parser},{defaultPermissionMode:"full"});await own({environmentId:"wsl-ubuntu"},{defaultPermissionMode:"read-only"});
    await openSection(page,"access");const differ=hook(row(page,"access.level"),"settings.differ"),items=hook(page,"settings.differItem");await expect(differ).toHaveText("1 project has its own1 system has its own");await differ.click();
    await expect(items.nth(1)).toContainText("parserFull access");await expect(items.nth(0)).toContainText("UbuntuRead only");posts.length=0;
    await hook(items.nth(1),"settings.useGeneral").click();await expect(items).toHaveCount(1);await expect(differ).toBeFocused();await expect.poll(()=>posts).toEqual([{projectId:ids.parser,patch:{},resetKeys:["defaultPermissionMode"]}]);await expect(differ).toHaveText("1 system has its own");
    await page.keyboard.press("Escape");await own({projectId:ids.parser},{defaultPermissionMode:"full"});await own({projectId:ids.docs},{defaultPermissionMode:"auto"});await openSection(page,"access");await expect(differ).toHaveAttribute("data-tb-count","3");
    // The name leads to the place, where the value is said to be its own.
    await differ.click();await items.filter({hasText:"docs"}).getByRole("button",{name:"docs"}).click();await expect(hook(page,"projects.pick")).toHaveAttribute("data-tb-project",ids.docs);await expect(control(page,"access.level")).toBeFocused();await expect(source(page,"access.level")).toHaveText("Set for docs");
    await section(page,"access").click();await differ.click();await hook(page,"settings.useGeneralAll").click();const ask=hook(page,"dialog.useGeneralAll");await expect(ask).toContainText("Let every project follow “New threads start at” again?");await expect(ask).toContainText("3 projects and systems lose their own values.");await hook(ask,"dialog.confirm").click();
    await expect(differ).toHaveCount(0);await expect(control(page,"access.level")).toBeFocused();await expect.poll(async()=>{const {environments,projects}=await sources();return [...environments,...projects]}).toEqual([]);
  });
});

test("SETTINGS-PROJECTS-01 a to d, SETTINGS-ACCESS-01 d: Projects opens on the project used last, what it has for itself stands first, a system's value counts in its projects, and the start screen follows at once",async({page})=>{
  await app(page,async({posts,ids,sources,start})=>{
    await start();const access=hook(page,"composer.access");await expect(access).toHaveText(/Supervised/);await openSection(page,"projects");
    await expect(hook(page,"projects.pick")).toHaveAttribute("data-tb-project",ids.parser);const all=["harness.use","models.start","models.shortTexts","access.level","git.style","git.templates","git.merge","git.pull"];expect((await groups(page)).slice(1).sort()).toEqual([...all,"general"].sort());
    await expect(source(page,"access.level")).toHaveText("As Trebell Code comes");await pick(page,"access.level",/^Auto(?!-)/);await expect(source(page,"access.level")).toHaveText("Set for parser");await expect(control(page,"access.level")).toBeFocused();
    expect((await groups(page)).slice(1,4)).toEqual(["own","access.level","general"]);await expect.poll(()=>posts).toEqual([{projectId:ids.parser,patch:{defaultPermissionMode:"auto"},resetKeys:[]}]);
    await page.keyboard.press("Escape");await expect(access).toHaveText(/Auto/);await expect(access).not.toHaveText(/Auto-accept/);await openSection(page,"projects");
    await hook(row(page,"access.level"),"settings.useGeneral").click();await expect(source(page,"access.level")).toHaveText("As Trebell Code comes");await expect(control(page,"access.level")).toBeFocused();expect((await groups(page))[1]).toBe("general");
    // A level picked in the composer stays, whatever the default does.
    await page.keyboard.press("Escape");await expect(access).toHaveText(/Supervised/);await access.click();await page.getByRole("menuitemradio",{name:/^Read only/}).click();await openSection(page,"projects");await pick(page,"access.level",/^Full access/);await expect(source(page,"access.level")).toHaveText("Set for parser");await page.keyboard.press("Escape");await expect(access).toHaveText(/Read only/);
    await openSection(page,"projects");await hook(page,"projects.pick").click();await expect(page.getByRole("menuitemradio")).toHaveText([/^parser/,/^docs/,"All projects on Ubuntu"]);await page.getByRole("menuitemradio",{name:"All projects on Ubuntu"}).click();posts.length=0;
    await control(page,"git.pull").click();await expect(source(page,"git.pull")).toHaveText("Set for Ubuntu");await expect.poll(()=>posts).toEqual([{environmentId:"wsl-ubuntu",patch:{autoPull:true},resetKeys:[]}]);
    await expect.poll(async()=>(await sources()).environments).toEqual([{id:"wsl-ubuntu",name:"Ubuntu",overrides:{autoPull:true}}]);
  });
});

test("CONNECT-GIT-01 a and b: the person's own words for commit texts are saved when their box is left, stay kept under another style, and a project has the style and the words for itself or neither",async({page})=>{
  await app(page,async({posts,ids,sources,saved,start})=>{
    await start();await openSection(page,"git");const style=row(page,"git.style"),words=hook(page,"git.instructions");await expect(style).toContainText("Follows the last commits and the guidance files of the project.");await expect(words).toHaveCount(0);
    await pick(page,"git.style","Your own words");await expect(style).toContainText("Until you write some, the texts describe the change in plain words.");await words.fill("Short titles.");await words.press("Enter");await page.keyboard.type("No emoji.");expect(posts).toEqual([{sourceControlTextStyle:"custom"}]);
    await page.keyboard.press("Tab");await expect.poll(()=>posts).toEqual([{sourceControlTextStyle:"custom"},{sourceControlCustomInstructions:"Short titles.\nNo emoji."}]);
    await pick(page,"git.style","Conventional Commits");await expect(style).toContainText("Commits read like “feat: add a search”.");await expect(words).toHaveCount(0);await pick(page,"git.style","Your own words");await expect(words).toHaveValue("Short titles.\nNo emoji.");
    await section(page,"projects").click();posts.length=0;await expect(words).toHaveValue("Short titles.\nNo emoji.");await words.fill("Say why.");await section(page,"git").click();
    await expect.poll(()=>posts).toEqual([{projectId:ids.parser,patch:{sourceControlTextStyle:"custom",sourceControlCustomInstructions:"Say why."},resetKeys:[]}]);await expect(words).toHaveValue("Short titles.\nNo emoji.");await expect(hook(style,"settings.differ")).toHaveText("1 project has its own");
    await section(page,"projects").click();await hook(style,"settings.useGeneral").click();await expect(words).toHaveValue("Short titles.\nNo emoji.");await expect.poll(async()=>(await sources()).projects).toEqual([]);expect((await saved()).sourceControlTextStyle).toBe("custom");
  });
});

test("SETTINGS-PROJECTS-01 e, SETTINGS-SAVE-01 d: what could not be read or saved for a project says so and is tried again, in the section and from a notice",async({page})=>{
  await app(page,async({ids,start})=>{
    let deny=true;for(const path of ["settings/sources","scoped-settings"])await page.route(new RegExp(`/api/${path}$`),route=>deny?route.fulfill({status:500,json:{error:"disk is full"}}):route.continue());
    await start();await openSection(page,"projects");const failed=page.locator('[data-tb-page="projects"] > [data-tb="settings.error"]');await expect(failed).toContainText("Could not read what your projects do their own way. disk is full");await expect(row(page,"git.pull")).toHaveAttribute("data-tb-state","unread");
    deny=false;await hook(failed,"settings.retry").click();await expect(failed).toHaveCount(0);await expect(row(page,"git.pull")).toHaveAttribute("data-tb-state","as-came");deny=true;
    await control(page,"git.pull").click();await expect(hook(row(page,"git.pull"),"settings.error")).toContainText("disk is full");await expect(control(page,"git.pull")).toHaveAttribute("aria-checked","false");await page.keyboard.press("Escape");
    const notice=page.locator('[data-tb="notice"][data-tb-kind="save-failed"]');await expect(notice).toContainText("Could not save “Pull projects by themselves”.");deny=false;await notice.getByRole("button",{name:"Open"}).click();
    await expect(hook(page,"projects.pick")).toHaveAttribute("data-tb-project",ids.parser);await expect(control(page,"git.pull")).toBeFocused();await hook(row(page,"git.pull"),"settings.retry").click();await expect(control(page,"git.pull")).toHaveAttribute("aria-checked","true");await expect(source(page,"git.pull")).toHaveText("Set for parser");
  });
});

test("COMPONENT-MENU-01 in a dialog: a press beside an open list in Settings closes the list and nothing else",async({page})=>{
  await app(page,async({posts,start})=>{
    await start();await openSection(page,"git");await control(page,"git.style").click();const list=page.getByRole("menu");await expect(list).toBeVisible();await modal(page).getByRole("heading",{name:"Git"}).click();await expect(list).toHaveCount(0);await expect(modal(page)).toBeVisible();expect(posts).toEqual([]);
  });
});
