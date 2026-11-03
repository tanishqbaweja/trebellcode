import { test,expect } from "@playwright/test";
import { existsSync,mkdirSync,readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { routeRelayApp,runCall,startRelayHarness,writeFileCall } from "./relay-history-harness.js";
import { routeClaudeApp,startClaudeRelay } from "./claude-relay-harness.js";

// The composer does what the person picked (the person tour's composer findings): an access level, model and workspace mode
// picked while a project opens stay when it answers, Auto-accept edits on Trebell Native edits without a card, New task pressed
// again keeps the person on New task while an earlier new thread is still being made, a model's own description shows in the
// picker, /model on a harness opens the picker, Native's Anthropic models come newest first one family per model, the sidebar
// of a phone-width window covers the page and closes after a pick, and New task from a thread in a task's worktree starts on its
// project. Screenshots go to COMPOSER_SHOTS (or visual-audit/composer-picks).
const shots=process.env.COMPOSER_SHOTS||fileURLToPath(new URL("../../visual-audit/composer-picks/",import.meta.url));mkdirSync(shots,{recursive:true});
const json=(route,value)=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(value)});
const gate=()=>{let open;const promise=new Promise(resolve=>{open=resolve});return {promise,open}};
async function switchMode(page,mode){
  const html=page.locator("html");if(await html.getAttribute("data-mode")===mode)return;
  await page.getByTestId("appearance-toggle").first().click();await expect(html).toHaveAttribute("data-mode",mode);
}
// show: what is shown again after each mode is set (the theme button's press closes an open menu).
async function shoot(page,name,{widths=[1280],show=null}={}){
  const size=page.viewportSize();
  for(const mode of ["dark","light"]){
    await switchMode(page,mode);if(show)await show();
    for(const width of widths){await page.setViewportSize({width,height:800});await page.screenshot({animations:"disabled",path:join(shots,`${name}-${width}-${mode}.png`)})}
  }
  await switchMode(page,"dark");await page.setViewportSize(size);
}
const nav=(page,name)=>page.getByRole("navigation",{name:"Destinations"}).getByRole("button",{name,exact:true});
// The relay's app routes, with a setting the page saves (the light and dark toggle) kept in the page, so later specs on the shared
// server keep theirs and no first-run setup opens over the screenshots.
async function relayApp(page,harness){
  const routed=await routeRelayApp(page,harness);
  await page.route(/\/api\/settings$/,route=>route.request().method()==="POST"?json(route,route.request().postDataJSON()||{}):route.fallback());
  return routed;
}
const access=page=>page.locator("select.permission-picker").first();
const crumb=page=>page.locator('button.project-crumb[title$="· Projects and workspaces"]');

test("an access level, a workspace mode and a model picked while a project opens stay when the project answers with its own defaults",async({page})=>{
  test.setTimeout(120_000);
  const harness=await startRelayHarness();
  try{
    await relayApp(page,harness);
    const project={id:"relay-history-project",name:"Relay History Project",path:harness.repo,environmentId:null,effectiveSettings:{defaultPermissionMode:"supervised",defaultWorkspaceMode:"current",defaultModel:"gpt-5.6"}};
    await page.route(/\/api\/models$/,route=>json(route,{models:["gpt-5.6","gpt-5.7"],defaultModel:"gpt-5.6",metadata:{provider:"agentrouter",models:[{id:"gpt-5.6",name:"GPT-5.6",provider:"agentrouter"},{id:"gpt-5.7",name:"GPT-5.7",provider:"agentrouter"}]}}));
    // The project's open (POST /api/projects) answers 2.5 s after it is asked, as a slow server does, with the project's defaults.
    let answered=0;const opens=[];
    await page.route(/\/api\/projects(?:\?.*)?$/,async route=>{
      if(route.request().method()!=="POST")return json(route,{projects:[project]});
      opens.push(Date.now());await new Promise(resolve=>setTimeout(resolve,2500));answered++;return json(route,{project});
    });
    await page.setViewportSize({width:1280,height:800});await page.goto("/");
    await expect(page.getByTestId("composer")).toBeVisible();
    await expect(access(page)).toHaveValue("supervised");
    // The person opens the project from Projects, goes to New task at once and picks Full access, New worktree and GPT-5.7 while it opens.
    await nav(page,"Projects").click();
    await page.locator(".project-open").filter({hasText:"Relay History Project"}).first().click();
    await nav(page,"New task").click();
    await access(page).selectOption("full");
    await page.locator("select.workspace-mode").selectOption("worktree");
    await page.getByTestId("model-picker").click();await page.locator(".model-picker-menu > button").filter({hasText:"GPT-5.7"}).click();
    expect(answered,"the picks were made while the project was still opening").toBe(0);
    await expect.poll(()=>answered,{timeout:15_000}).toBeGreaterThan(0);
    await page.waitForTimeout(600);
    await expect(access(page),"the access level picked stays").toHaveValue("full");
    await expect(page.locator("select.workspace-mode"),"the workspace mode picked stays").toHaveValue("worktree");
    await expect(page.getByTestId("model-picker"),"the model picked stays").toContainText("GPT-5.7");
    await shoot(page,"d214-1-picks-kept-after-the-project-answers");
    // Opened again with nothing picked meanwhile, the project's defaults fill the composer as before.
    await nav(page,"Projects").click();
    const before=answered;await page.locator(".project-open").filter({hasText:"Relay History Project"}).first().click();
    await expect.poll(()=>answered,{timeout:15_000}).toBeGreaterThan(before);
    await nav(page,"New task").click();
    await expect(access(page),"a project opened with nothing picked meanwhile takes its default").toHaveValue("supervised");
    await expect(page.locator("select.workspace-mode")).toHaveValue("current");
  }finally{await harness.close()}
});

test("Auto-accept edits on Trebell Native writes the file without a card, and its thread and turn go in that level",async({page})=>{
  test.setTimeout(120_000);
  const harness=await startRelayHarness({replies:[{toolCalls:[writeFileCall("call-two","two.txt","two\n")]},{text:"Wrote two.txt."}]});
  try{
    const {sent}=await relayApp(page,harness);
    await page.setViewportSize({width:1280,height:800});await page.goto("/");
    await nav(page,"New task").click();
    await access(page).selectOption("edits");
    const composer=page.getByTestId("composer");await composer.click();await composer.fill("Create a file two.txt in this project containing the word two.");
    await page.keyboard.press("Enter");
    await expect(page.getByText("Wrote two.txt.",{exact:true})).toBeVisible({timeout:30_000});
    await expect(page.locator(".inline-approval .approval-card"),"no card asks for the edit").toHaveCount(0);
    expect(existsSync(join(harness.repo,"two.txt"))&&readFileSync(join(harness.repo,"two.txt"),"utf8")).toBe("two\n");
    const start=sent.find(item=>item.method==="thread/start"),turn=sent.find(item=>item.method==="turn/start");
    expect(start?.params?.permissionProfile,"thread/start names Auto-accept edits").toBe("edits");
    expect(turn?.params?.permissionProfile,"turn/start names Auto-accept edits").toBe("edits");
    await shoot(page,"nan-a1-1-auto-accept-edits-no-card");
  }finally{await harness.close()}
});

test("New task pressed again while an earlier new task's thread is still being made keeps the person on New task, and the next task goes at once",async({page})=>{
  test.setTimeout(120_000);
  const reply=request=>({text:JSON.stringify(request.messages||request.input||"").includes("First task")?"First task done.":"Second task done."});
  const harness=await startRelayHarness({replies:[reply,reply]});
  try{
    await relayApp(page,harness);
    // The first thread/start waits until held.open(), as a harness slow to make a thread; the rest go at once.
    const held=gate();let starts=0,turns=0;
    await page.routeWebSocket(harness.wsUrl,ws=>{
      const server=ws.connectToServer();
      ws.onMessage(async message=>{let parsed=null;try{parsed=JSON.parse(String(message))}catch{}if(parsed?.method==="turn/start")turns++;if(parsed?.method==="thread/start"&&++starts===1)await held.promise;server.send(message)});
    });
    await page.setViewportSize({width:1280,height:800});await page.goto("/");
    await nav(page,"New task").click();
    const composer=page.getByTestId("composer");
    await composer.click();await composer.fill("First task: list the files");await page.keyboard.press("Enter");
    await expect.poll(()=>starts).toBe(1);
    await nav(page,"New task").click();
    await composer.click();await composer.fill("Second task: count the files");
    await expect(page.getByTestId("composer-sending"),"the new task's composer is not held by the earlier send").toHaveCount(0);
    await page.keyboard.press("Enter");
    await expect(page.getByText("Second task done.",{exact:true})).toBeVisible({timeout:30_000});
    expect(turns).toBe(1);
    // The earlier thread is made now: the view stays where the person is, and that thread runs on its own in the sidebar.
    held.open();
    await expect.poll(()=>turns,{timeout:15_000}).toBe(2);
    await page.waitForTimeout(800);
    await expect(page.getByText("Second task done.",{exact:true})).toBeVisible();
    await expect(page.locator(".user-bubble").filter({hasText:"First task"})).toHaveCount(0);
    await expect(page.getByTestId("composer")).toHaveValue("");
    await expect(page.locator(".tool-event").filter({hasText:"Trebell context"}),"the earlier send adds no row to the view shown").toHaveCount(1);
    await expect(page.locator(".thread-row")).toHaveCount(2,{timeout:15_000});
    await shoot(page,"nan-a1-f-2-new-task-kept");
  }finally{await harness.close()}
});

// Claude Code's model list as its initialize answer gives it on an API key (the tour's words): each model with its own description.
const DESCRIBED=[
  {id:"default",name:"Default (recommended)",description:"Use the default model (currently Opus 5.5) · $4/$20 per Mtok"},
  {id:"haiku",name:"Haiku",description:"Haiku 5.5 · Fastest for quick answers · $0.10/$0.50 per Mtok"},
];
// A Claude Code window on the relay, on New task, its model list as Claude Code gives it: each model with its own description.
async function claudeWindow(page){
  const harness=await startClaudeRelay({turn:async()=>{}});
  await routeClaudeApp(page,harness);
  const described=DESCRIBED;
  await page.route(/\/api\/models(?:\?.*)?$/,route=>json(route,{agentRuntime:"claude",ready:true,models:described.map(row=>row.id),defaultModel:"default",metadata:{models:described.map(row=>({...row,provider:"claude",agent:"Claude Code"}))},error:null}));
  await page.setViewportSize({width:1280,height:800});await page.goto("/");
  await nav(page,"New task").click();
  return harness;
}

test("the model picker shows each Claude Code model's own description whole, so Default's price is there to read",async({page})=>{
  test.setTimeout(120_000);
  const harness=await claudeWindow(page);
  try{
    const described=DESCRIBED;
    await page.getByTestId("model-picker").click();
    const rows=page.locator(".model-picker-menu > button");
    await expect(rows).toHaveCount(2);
    for(const [index,row] of described.entries()){
      const small=rows.nth(index).locator("small");
      await expect(small).toHaveText(row.description);
      expect(await small.evaluate(node=>node.scrollWidth<=node.clientWidth+1),"the description is not cut: "+row.description).toBe(true);
    }
    const openPicker=async()=>{if(!await page.locator(".model-picker-menu").isVisible())await page.getByTestId("model-picker").click();await expect(rows).toHaveCount(2)};
    await shoot(page,"cl-a1-1-claude-model-descriptions",{show:openPicker});
  }finally{await harness.close()}
});

test("/model on Claude Code opens the composer's model picker, and the / menu says it chooses the model",async({page})=>{
  test.setTimeout(120_000);
  const harness=await claudeWindow(page);
  try{
    // /model opens the picker in the composer, not Settings (whose provider card is Trebell Native's only), and the / menu says so.
    const composer=page.getByTestId("composer");await composer.click();
    await page.keyboard.type("/model",{delay:15});await page.keyboard.press("Enter");
    // An Enter with the / menu open may complete the command first; the next one runs it.
    await page.waitForTimeout(700);if(!await page.locator(".model-picker-menu").isVisible())await page.keyboard.press("Enter");
    await expect(page.locator(".model-picker-menu")).toBeVisible();
    await expect(page.getByTestId("composer"),"the composer stays, with no Settings page over it").toBeVisible();
    await page.keyboard.press("Escape");await expect(page.locator(".model-picker-menu")).toHaveCount(0);
    await composer.click();await composer.fill("/mod");
    await expect(page.locator(".slash-menu")).toContainText("Choose the model");
    await composer.fill("");
    await shoot(page,"cl-a1-f-3-slash-model-opens-the-picker",{show:async()=>{if(await page.locator(".model-picker-menu").isVisible())return;await composer.click();await page.keyboard.type("/model",{delay:15});await page.keyboard.press("Enter");await page.waitForTimeout(700);if(!await page.locator(".model-picker-menu").isVisible())await page.keyboard.press("Enter");await expect(page.locator(".model-picker-menu")).toBeVisible()}});
  }finally{await harness.close()}
});

test("Trebell Native lists Anthropic's models newest first, one family per model",async({page})=>{
  test.setTimeout(90_000);
  const harness=await startRelayHarness();
  try{
    await relayApp(page,harness);
    const dated=[["claude-haiku-5-5","2026-10-01T00:00:00Z"],["claude-sonnet-5-5","2026-09-20T00:00:00Z"],["claude-opus-5-5","2026-09-10T00:00:00Z"],["claude-fable-5-1","2026-08-01T00:00:00Z"],["claude-opus-5","2026-06-01T00:00:00Z"],["claude-sonnet-5","2026-06-01T00:00:00Z"],["claude-fable-5","2026-05-01T00:00:00Z"],["claude-opus-4-8","2026-03-01T00:00:00Z"],["claude-opus-4-7","2026-01-01T00:00:00Z"],["claude-sonnet-4-6","2025-12-01T00:00:00Z"],["claude-opus-4-6","2025-12-01T00:00:00Z"],["claude-opus-4-5-20251101","2025-11-01T00:00:00Z"],["claude-haiku-4-5-20251001","2025-10-01T00:00:00Z"]];
    await page.route(/\/api\/models$/,route=>json(route,{agentRuntime:"native",models:dated.map(([id])=>id).sort(),metadata:{provider:"anthropic",models:dated.map(([id,created_at])=>({type:"model",id,display_name:id,created_at,provider:"anthropic"}))}}));
    await page.setViewportSize({width:1280,height:800});await page.goto("/");
    await nav(page,"New task").click();
    await page.getByTestId("model-picker").click();
    await expect.poll(()=>page.locator(".model-picker-menu > button strong").allInnerTexts()).toEqual([
      "claude-haiku-5-5","claude-haiku-4-5-20251001","claude-sonnet-5-5","claude-sonnet-5","claude-sonnet-4-6",
      "claude-opus-5-5","claude-opus-5","claude-opus-4-8","claude-opus-4-7","claude-opus-4-6","claude-opus-4-5-20251101","claude-fable-5-1","claude-fable-5",
    ]);
    await shoot(page,"nan-a1-3-anthropic-models-newest-first",{show:async()=>{if(!await page.locator(".model-picker-menu").isVisible())await page.getByTestId("model-picker").click();await expect(page.locator(".model-picker-menu")).toBeVisible()}});
  }finally{await harness.close()}
});

// The person tour's Send now: a follow-up queued while a command of the turn runs, then steered into the turn. The command started
// before the follow-up, so its card reads above the follow-up, which reads where it was sent; the card moved below the follow-up.
test("a message steered into a running Native turn reads below the turn's card, after the command that ran before it",async({page})=>{
  test.setTimeout(120_000);
  const harness=await startRelayHarness({replies:[{toolCalls:[runCall("call-slow","setTimeout(()=>console.log('slow done'),5000)")]},{text:"Counted the files too."}]});
  try{
    await relayApp(page,harness);
    await page.setViewportSize({width:1280,height:800});await page.goto("/");
    await nav(page,"New task").click();
    await access(page).selectOption("full");
    const composer=page.getByTestId("composer"),card=page.getByTestId("activity-card").last();
    await composer.click();await composer.fill("Run the slow script");await page.keyboard.press("Enter");
    await expect(card.locator(".tool-event").filter({hasNotText:"Trebell context"}).first(),"the command runs").toBeVisible({timeout:20_000});
    await composer.click();await composer.fill("Also count the files");await page.keyboard.press("Enter");
    await page.getByRole("button",{name:"Send now",exact:true}).first().click();
    await expect(page.getByText("Counted the files too.",{exact:true})).toBeVisible({timeout:40_000});
    const top=async locator=>(await locator.boundingBox()).y;
    const request=page.locator(".user-bubble").filter({hasText:"Run the slow script"}),steer=page.locator(".user-bubble").filter({hasText:"Also count the files"});
    await expect(steer).toHaveCount(1);
    expect(await top(request),"the request reads first").toBeLessThan(await top(card));
    expect(await top(card),"the card with the command that ran before the steer reads above the steered message").toBeLessThan(await top(steer));
    await shoot(page,"cl-a1-f-6-steer-below-the-card");
  }finally{await harness.close()}
});

test("at phone width the sidebar covers the page while it is open and closes after a pick",async({page})=>{
  test.setTimeout(120_000);
  const harness=await startRelayHarness();harness.seedThread("Phone thread",[{user:"Look at the phone layout",items:[{type:"agentMessage",id:"phone-reply",text:"The phone layout renders."}]}]);
  try{
    await relayApp(page,harness);
    await page.setViewportSize({width:1280,height:800});await page.goto("/");
    const shell=page.locator(".app-shell");
    // The theme button is in the header of a wide window: each mode is set there, then the window is made phone-width.
    for(const mode of ["dark","light"]){
      await page.setViewportSize({width:1280,height:800});await expect(shell).not.toHaveClass(/sidebar-collapsed/);await switchMode(page,mode);
      await page.setViewportSize({width:390,height:800});
      await expect(shell).toHaveClass(/sidebar-collapsed/);
      await page.getByRole("button",{name:"Open sidebar"}).first().click();
      await expect(shell).not.toHaveClass(/sidebar-collapsed/);
      const sidebar=await page.locator(".app-shell > .sidebar").boundingBox(),workspace=await page.locator(".workspace-shell").boundingBox();
      expect(sidebar.width,"the sidebar takes its own width over the page").toBeGreaterThanOrEqual(290);
      expect(Math.round(workspace.width),"the page keeps the whole window under it").toBe(390);
      await page.screenshot({animations:"disabled",path:join(shots,`nan-a1-23-sidebar-open-390-${mode}.png`)});
      await nav(page,"New task").click();
      await expect(shell,"a pick closes it").toHaveClass(/sidebar-collapsed/);
      await expect(page.getByTestId("model-picker")).toBeVisible();
      await page.screenshot({animations:"disabled",path:join(shots,`nan-a1-23-after-new-task-390-${mode}.png`)});
      await page.getByRole("button",{name:"Open sidebar"}).first().click();
      await page.locator(".thread-row .thread-main").filter({hasText:"Phone thread"}).click();
      await expect(page.getByText("The phone layout renders.",{exact:true})).toBeVisible();
      await expect(shell,"opening a thread closes it").toHaveClass(/sidebar-collapsed/);
      await page.screenshot({animations:"disabled",path:join(shots,`nan-a1-23-after-thread-390-${mode}.png`)});
    }
    // Wide again, it comes back beside the page.
    await page.setViewportSize({width:1280,height:800});
    await expect(shell).not.toHaveClass(/sidebar-collapsed/);
  }finally{await harness.close()}
});

test("New task from a thread in a worktree Trebell made for a task starts on the project the worktree was made from",async({page})=>{
  test.setTimeout(90_000);
  const harness=await startRelayHarness();
  try{
    const worktree=harness.repo+"-trebell-claude-haiku-5-5-mvzkia1";await mkdir(worktree,{recursive:true});
    const thread=harness.threadStore.create({runtime:"native",cwd:worktree,providerSessionId:"fanout-child",model:"gpt-5.6",name:"Fan-out child",preview:"Fan-out child",providerMeta:{runtimeInstanceId:"native-default",modelProvider:"agentrouter",permissionProfile:"auto",projectless:false,environmentId:null}});
    const turn=harness.threadStore.addTurn(thread.id,{inputText:"Fix the parser",items:[{type:"agentMessage",id:"fanout-reply",text:"Fixed in the worktree."}]});harness.threadStore.finishTurn(thread.id,turn.id,{status:"completed"});
    harness.threads.push(thread);
    await relayApp(page,harness);
    const base={id:"relay-history-project",name:"Relay History Project",path:harness.repo,environmentId:null,effectiveSettings:{}};
    const made={id:"fanout-worktree",name:"repo-trebell-claude-haiku-5-5-mvzkia1",path:worktree,environmentId:null,effectiveSettings:{},managedWorktree:{root:harness.repo,branch:"trebell/claude-haiku-5-5-mvzkia1",baseBranch:"main",createdAt:Date.now(),cleanedAt:null}};
    await page.route(/\/api\/projects(?:\?.*)?$/,route=>{
      if(route.request().method()!=="POST")return json(route,{projects:[base,made]});
      const body=route.request().postDataJSON()||{};return json(route,{project:String(body.path)===worktree?made:base});
    });
    await page.route(/\/api\/thread-meta(?:\?.*)?$/,route=>{
      const id=new URL(route.request().url()).searchParams.get("threadId");
      return json(route,{projectless:false,environmentId:null,cwd:id===thread.id?worktree:harness.repo,runtime:"native",runtimeInstanceId:"native-default"});
    });
    await page.setViewportSize({width:1280,height:800});await page.goto("/");
    await page.locator(".thread-row .thread-main").filter({hasText:"Fan-out child"}).click();
    await expect(page.getByText("Fixed in the worktree.",{exact:true})).toBeVisible();
    await expect(crumb(page)).toContainText("repo-trebell-claude-haiku-5-5-mvzkia1");
    await nav(page,"New task").click();
    await expect(crumb(page),"New task starts on the project").toContainText("Relay History Project");
    await shoot(page,"nan-a1-f-4-new-task-on-the-project");
  }finally{await harness.close()}
});
