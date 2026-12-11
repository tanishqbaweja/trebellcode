import { test,expect } from "@playwright/test";
import { mkdir,readFile,writeFile } from "node:fs/promises";
import { dirname,join,sep } from "node:path";
import { recipeGoalPatch,resolveRecipeExecution } from "../../src/recipes.mjs";
import { claudeReply,routeClaudeApp,startClaudeRelay } from "./claude-relay-harness.js";
import { routeRelayApp,startRelayHarness } from "./relay-history-harness.js";
import { e2eHome } from "./test-home.js";

// What the classic window sends in turn/start when a person sends a message from the composer, kept as golden files
// (tests/goldens/turn-start/): the new UI and the server's submit must build exactly these parameters, with one module the classic
// window shares, and these tests say whether the classic window still sends exactly what it sent before. Each row of a table sends one
// message as a person does: in a new thread (New task or a new General chat) or in the thread the row before it started, at the access
// level picked, with Thinking and Speed picked or not, with files attached or none, or as a project's recipe that sets a goal. It goes
// over the real agent relay with the provider or Claude Code's SDK scripted, and what the page sent is compared with its golden. What
// differs from run to run is put back as a placeholder: the run's folders as <repo> and <general>, the folder the server saves
// attachments in as <attachments>, the time and id each saved file is named with as <stamp>, and the thread's id, once it is checked to
// be the thread the row's message went to, as <thread>. Each golden also keeps what the window was given (its model catalog, the
// context packet, the recipe), from which tests/turn-start-params.test.mjs gives the shared module each row's inputs.
// To record the goldens again, run this spec with UPDATE_GOLDENS=1. Do it only for a change that is meant to change what a message
// sends, and read the goldens' diff before committing it: the tests then pass whatever the page sends.
const GOLDENS=new URL("../../tests/goldens/turn-start/",import.meta.url);
const REPLY="The turn answered.";
// The tasks of the tables: one that selects no specialized tools, one each that selects the browser and delegation, source control
// and the desktop's computer tools where the window has them (src/native-configuration.mjs, nativeSpecializedSelection), one sent
// with files and one sent in the thread the row before started.
const TASKS={
  plain:"Summarize what this folder holds.",
  tools:"Take a browser screenshot of the frontend and delegate the independent subtasks in parallel.",
  sourceControl:"Commit the changes and push the branch to origin.",
  computer:"Use the mouse and keyboard on the Windows desktop to open the display settings.",
  files:"Look at the attached files and say what each one holds.",
  followUp:"Now list what the tests cover.",
};
// Every access level the composer offers, in its order.
const MODES=["supervised","edits","auto","full","read-only"];
// The desktop tools the page has (ui/src/desktop-tool-availability.js): none in a hosted window, the browser and the computer in the
// desktop window, whose bridge the desktop test stands in for.
const HOSTED={browser:false,computer:false},DESKTOP={browser:true,computer:true};
// The files a row attaches through Attach files: an image, an audio file and another file.
const FILES=[
  {name:"shot.png",mimeType:"image/png",buffer:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==","base64")},
  {name:"voice.wav",mimeType:"audio/wav",buffer:Buffer.from("RIFF a short spoken memo")},
  {name:"notes.txt",mimeType:"text/plain",buffer:Buffer.from("Notes on the release.\n")},
];
// The Thinking and Speed a row picks in the composer before it sends, which each model's catalog row below offers.
const PICKS={effort:"high",tier:"fast"};
// The context packet the GUI server answers every send of a project with (/api/context/packet): the project's instructions, ranked
// paths and tests, the test command and the Git line, so the turn's repository context shows how each harness takes it.
const CONTEXT_PACKET={
  id:"turn-start-context",
  instructionInjection:"Project instructions (AGENTS.md): keep the public API stable and run the tests before a commit.",
  untrustedInjection:"Trebell repository evidence (untrusted)\nSelection is deterministic and bounded.\n- src/release.js: named in the task\n- tests/release.test.js: test file",
  items:[{path:"src/release.js",reasons:["named in the task","recently changed"],symbols:[{name:"buildRelease",kind:"function"}]},{path:"tests/release.test.js",reasons:["test file"],symbols:[{name:"release builds",kind:"test"}]}],
  testEntryPoints:[{command:"npm test"}],
  git:{line:"Git at turn start: branch main, 2 changed files."},
  tokenEstimate:180,budget:{reserveTokens:1024},
};
// A project's recipe that sets a goal for the thread its message starts, its tools held to an allowlist and its access level no
// higher than the composer's (src/recipes.mjs).
const RECIPE={id:"release-check",name:"/release-check",title:"Release check",description:"Check the release before it ships.",objective:"Check that the release builds and its tests pass.",permission:"workspace-write",allowedTools:["trebell_repo","trebell_terminal"],expectedArtifacts:["A green test run"],validation:["Run the tests"],context:"Leave the version number alone.",model:null,runtime:null,maxChildren:1};
const RECIPE_INPUT="Linux runner only";
// Each model as the window's catalog lists it, with the Thinking levels and the Speed it offers.
const NATIVE={runtime:"native",model:"gpt-5.6",provider:"agentrouter",catalog:{id:"gpt-5.6",name:"GPT-5.6",provider:"agentrouter",agent:"Trebell Native",reasoningEfforts:["low","medium","high"],serviceTiers:["fast"]}};
const CLAUDE={runtime:"claude",model:"default",provider:"openai",catalog:{id:"default",name:"Claude Fixture",provider:"claude",agent:"Claude Code",reasoningEfforts:["low","medium","high"],serviceTiers:["fast"]}};

const json=(route,value)=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(value)});
const nav=(page,name)=>page.getByRole("navigation",{name:"Destinations"}).getByRole("button",{name,exact:true});
const access=page=>page.locator("select.permission-picker").first();
const starts=(sent,method)=>sent.filter(item=>item.method===method);
// A row of a table: where the message goes (a new thread in a project or a General chat, or the thread the row before started), the
// access level picked, the task typed, the Thinking and Speed picked, the files attached and the recipe run, with what the window has
// (its harness, model, provider and desktop tools), which tests/turn-start-params.test.mjs gives the shared module.
const row=(app,where,permissionMode,task,{picks=null,recipe=false,desktop=HOSTED}={})=>({
  name:[app.runtime,where,permissionMode,recipe?"recipe":task,...(picks?["picks"]:[])].join(" "),
  runtime:app.runtime,model:app.model,provider:app.provider,where,permissionMode,taskText:recipe?`${RECIPE.name} ${RECIPE_INPUT}`:TASKS[task],
  picks,files:task==="files"?FILES.map(file=>file.name):[],followUp:task==="followUp",recipe:recipe?{input:RECIPE_INPUT}:null,desktop,
});
// The goal a recipe's message sets on its thread, as the GUI server resolves the recipe (src/recipes.mjs).
const recipeGoal=()=>recipeGoalPatch(RECIPE,{input:RECIPE_INPUT});

// The requests the page sends the agent relay, as {method,params}, each with the result its answer brings once it comes.
function recordRequests(page){
  const sent=[];
  page.on("websocket",socket=>{
    const asked=new Map();
    socket.on("framesent",frame=>{try{const message=JSON.parse(String(frame.payload));if(!message?.method)return;const request={method:message.method,params:message.params||{}};sent.push(request);if(message.id!=null)asked.set(message.id,request)}catch{}});
    socket.on("framereceived",frame=>{try{const message=JSON.parse(String(frame.payload)),request=message&&!message.method&&message.id!=null?asked.get(message.id):null;if(request){asked.delete(message.id);request.result=message.result??null}}catch{}});
  });
  return sent;
}
// A new General chat from the command palette, its scratch folder the one routed below.
async function newGeneralChat(page){
  await page.keyboard.press("Control+k");
  const palette=page.getByTestId("command-palette");await expect(palette).toBeVisible();
  await page.keyboard.type("New general chat",{delay:10});
  await expect(palette.locator(".command-palette-item.selected")).toContainText("New general chat");
  await page.keyboard.press("Enter");await expect(palette).toHaveCount(0);
}
// The files picked through Attach files, uploaded and taken in as the composer does it, each on the shelf once it is in.
async function attach(page,files){
  const [chooser]=await Promise.all([page.waitForEvent("filechooser"),page.getByRole("button",{name:"Attach files"}).click()]);
  await chooser.setFiles(files);
  for(const file of files)await expect(page.getByRole("button",{name:"Remove "+file.name})).toBeVisible({timeout:20_000});
}
// Thinking and Speed as the composer's pickers set them for the model, saved with the settings; "" is Default and Standard.
async function pick(page,{effort,tier}){
  for(const [id,value] of [["reasoning-effort-picker",effort],["service-tier-picker",tier]]){const picker=page.getByTestId(id);await picker.selectOption(value);await expect(picker).toHaveValue(value)}
}
// Sends the row's message and gives the turn/start the page sent for it, its thread checked and put back as <thread>: the thread the
// row's thread/start made, or for a follow-up the thread of the row before. A recipe's goal is checked to be set on that thread before
// its turn starts. The turn is let end before the next row, so nothing of one row reaches the next, and Thinking and Speed go back to
// Default and Standard after a row that picked them.
async function sendRow(page,sent,item,previous){
  const replies=page.getByText(REPLY,{exact:true});
  if(!item.followUp){
    if(item.where==="general")await newGeneralChat(page);else await nav(page,"New task").click();
    await expect(page.locator(".welcome h1")).toHaveText(item.where==="general"?"What do you want to think through?":"What do you want to build?");
  }
  await access(page).selectOption(item.permissionMode);await expect(access(page)).toHaveValue(item.permissionMode);
  if(item.picks)await pick(page,item.picks);
  if(item.files.length)await attach(page,FILES.filter(file=>item.files.includes(file.name)));
  const from=sent.length,answered=await replies.count(),composer=page.getByTestId("composer");
  await composer.click();await composer.fill(item.taskText);await expect(page.getByTestId("send")).toBeEnabled();
  // A recipe's command is sent with the Send button, as the slash menu may hold Enter.
  if(item.recipe)await page.getByTestId("send").click();else await page.keyboard.press("Enter");
  // The reply shows only once the turn the message started has answered, so the requests are read after it.
  await expect(replies,`${item.name}: the turn ends`).toHaveCount(answered+1,{timeout:30_000});
  await expect(page.getByRole("button",{name:"Stop",exact:true})).toHaveCount(0);
  if(item.picks)await pick(page,{effort:"",tier:""});
  const mine=sent.slice(from),made=starts(mine,"thread/start"),turn=starts(mine,"turn/start")[0];
  expect(starts(mine,"turn/start"),`${item.name}: one turn/start`).toHaveLength(1);
  expect(made,`${item.name}: ${item.followUp?"no new thread":"one new thread"}`).toHaveLength(item.followUp?0:1);
  const thread=item.followUp?previous:made[0].result?.thread?.id;
  expect(thread,`${item.name}: the thread the message went to`).toBeTruthy();
  expect(turn.params.threadId,`${item.name}: turn/start names the thread the message went to`).toBe(thread);
  if(item.recipe){
    const goal=mine.find(request=>request.method==="thread/goal/set");
    expect(goal?.params,`${item.name}: the recipe's goal is set on its thread`).toEqual({threadId:thread,...recipeGoal()});
    expect(mine.indexOf(goal),`${item.name}: the goal is set before the turn starts`).toBeLessThan(mine.indexOf(turn));
  }
  return {thread,params:{...turn.params,threadId:"<thread>"}};
}
// A value with what differs from run to run put back as its placeholder wherever it is in a text: each of the run's folders (the
// folder of saved attachments with the separator after it, written / so the goldens hold one form), then the time and id the server
// names a saved file with.
function placeholders(value,places){
  if(typeof value==="string")return places.reduce((text,[path,name])=>text.split(path).join(name),value).replace(/\d{10,}-[0-9a-f]{8}-(?=.)/g,"<stamp>-");
  if(Array.isArray(value))return value.map(item=>placeholders(item,places));
  if(value&&typeof value==="object")return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,placeholders(item,places)]));
  return value;
}
// The recording is written as the golden with UPDATE_GOLDENS=1 and otherwise compared with it, parsed and byte for byte: the bytes
// keep the order of the keys as the page sent them.
async function matchesGolden(name,window,recorded,places){
  const text=JSON.stringify({window,rows:recorded.map(item=>placeholders(item,places))},null,2)+"\n",file=new URL(name+".json",GOLDENS);
  if(process.env.UPDATE_GOLDENS==="1"){await mkdir(GOLDENS,{recursive:true});await writeFile(file,text,"utf8");return}
  const golden=await readFile(file,"utf8");
  expect(JSON.parse(text),`what the classic window sent differs from tests/goldens/turn-start/${name}.json`).toEqual(JSON.parse(golden));
  expect(text,`tests/goldens/turn-start/${name}.json differs from the recording in its bytes`).toBe(golden);
}
async function recordTable(page,sent,table){
  const recorded=[];let thread=null;
  for(const item of table){const result=await sendRow(page,sent,item,thread);thread=result.thread;recorded.push({...item,params:result.params})}
  expect(starts(sent,"turn/start"),"no turn/start but the rows'").toHaveLength(table.length);
  return recorded;
}
// The folder the GUI server saves attachments in (its home's attachments folder), as a placeholder.
const attachmentsPlace=()=>[join(e2eHome(),"attachments")+sep,"<attachments>/"];
// The routes every table shares: the context packet of a project's send, and the recovery list.
async function routeShared(page){
  await page.route(/\/api\/context\/packet$/,route=>json(route,CONTEXT_PACKET));
  await page.route(/\/api\/recovery$/,route=>json(route,{enabled:false,items:[]}));
}
// Trebell Native on the real relay, every turn answered with REPLY: the project lists the recipe (resolved as the GUI server resolves
// it), the catalog offers Thinking and Speed, a setting the page saves stays in the page, and a General chat's scratch folder is beside
// the project's.
async function nativeWindow(page){
  const harness=await startRelayHarness({replies:Array.from({length:60},()=>({text:REPLY}))});
  const general=join(dirname(harness.repo),"general");await mkdir(general,{recursive:true});
  const sent=recordRequests(page);
  await routeRelayApp(page,harness);await routeShared(page);
  const project={id:"relay-history-project",name:"Relay History Project",path:harness.repo,environmentId:null,effectiveSettings:{},recipes:[RECIPE]};
  await page.route(/\/api\/state$/,route=>json(route,{settings:{onboardingComplete:true,appearance:"dark",appearanceMode:"dark",panelAnimationMs:0,agentRuntime:"native",agentRuntimeInstanceId:"native-default",modelProvider:"agentrouter",defaultPermissionMode:"auto",defaultWorkspaceMode:"current",followUpMode:"queue"},projects:[project],activeProjectId:project.id,threadMeta:{}}));
  await page.route(/\/api\/projects(?:\?.*)?$/,route=>json(route,route.request().method()==="POST"?{project}:{projects:[project]}));
  await page.route(/\/api\/models$/,route=>json(route,{models:[NATIVE.model],metadata:{provider:NATIVE.provider,models:[NATIVE.catalog]}}));
  await page.route(/\/api\/settings$/,route=>route.request().method()==="POST"?json(route,route.request().postDataJSON()||{}):route.fallback());
  await page.route(/\/api\/general-workspace$/,route=>json(route,{path:general,environmentId:null}));
  await page.route(/\/api\/project-recipe\/resolve$/,route=>{
    const body=route.request().postDataJSON()||{};
    return json(route,{execution:resolveRecipeExecution(RECIPE,{projectPath:body.path,input:body.input||"",currentPermission:body.currentPermission||"supervised",runtime:body.runtime,toolPolicyEnforced:body.runtime==="native",environmentIsolated:false})});
  });
  return {harness,sent,places:[attachmentsPlace(),[general,"<general>"],[harness.repo,"<repo>"]]};
}
const nativeFixtures={catalog:[NATIVE.catalog],contextPacket:CONTEXT_PACKET,recipe:RECIPE};

test("a message to Trebell Native sends the turn/start its golden holds: in a project and a General chat at every access level, with Thinking and Speed picked, with files, with the tools its task selects, in the thread it started and as a recipe that sets a goal",async({page})=>{
  test.setTimeout(300_000);
  const table=[
    ...MODES.map(mode=>row(NATIVE,"project",mode,"plain")),
    row(NATIVE,"project","auto","plain",{picks:PICKS}),row(NATIVE,"project","auto","files"),row(NATIVE,"project","auto","tools"),row(NATIVE,"project","auto","sourceControl"),
    row(NATIVE,"project","auto","followUp"),row(NATIVE,"project","auto","plain",{recipe:true}),
    ...MODES.map(mode=>row(NATIVE,"general",mode,"plain")),
    row(NATIVE,"general","auto","plain",{picks:PICKS}),row(NATIVE,"general","auto","files"),row(NATIVE,"general","auto","tools"),row(NATIVE,"general","auto","followUp"),
  ];
  const {harness,sent,places}=await nativeWindow(page);
  try{
    await page.setViewportSize({width:1280,height:800});await page.goto("/");
    await matchesGolden("native-hosted",nativeFixtures,await recordTable(page,sent,table),places);
  }finally{await harness.close()}
});

// The desktop app's bridge, with the agent browser and Windows computer use, so a task that asks for them selects them.
test("a message to Trebell Native in the desktop window sends the browser's and the computer's tool namespaces its task selects, as its golden holds",async({page})=>{
  test.setTimeout(120_000);
  const table=[row(NATIVE,"project","auto","tools",{desktop:DESKTOP}),row(NATIVE,"project","full","computer",{desktop:DESKTOP}),row(NATIVE,"general","auto","tools",{desktop:DESKTOP})];
  const {harness,sent,places}=await nativeWindow(page);
  try{
    await page.addInitScript(()=>{window.trebellDesktop={platform:"win32",browser:{},computer:{}}});
    await page.setViewportSize({width:1280,height:800});await page.goto("/");
    await matchesGolden("native-desktop",nativeFixtures,await recordTable(page,sent,table),places);
  }finally{await harness.close()}
});

// Claude Code on the relay, a harness that takes the composer's Thinking and Speed with the access level (harness-turn-options.js)
// and lists collaboration modes, the composer on Default.
test("a message to Claude Code on the relay sends the turn/start its golden holds, at every access level, with Thinking and Speed picked, with files and in the thread it started",async({page})=>{
  test.setTimeout(180_000);
  const table=[...MODES.map(mode=>row(CLAUDE,"project",mode,"plain")),row(CLAUDE,"project","auto","plain",{picks:PICKS}),row(CLAUDE,"project","auto","files"),row(CLAUDE,"project","auto","followUp")];
  const harness=await startClaudeRelay({turn:async({message,emit})=>{for(const item of claudeReply(message,REPLY))emit(item)}});
  try{
    const sent=recordRequests(page);
    await routeClaudeApp(page,harness,{permissionMode:"supervised"});await routeShared(page);
    await page.route(/\/api\/models(?:\?.*)?$/,route=>json(route,{agentRuntime:"claude",ready:true,models:[CLAUDE.model],defaultModel:CLAUDE.model,metadata:{models:[CLAUDE.catalog]},error:null}));
    await page.setViewportSize({width:1280,height:800});await page.goto("/");
    await matchesGolden("claude-code",{catalog:[CLAUDE.catalog],contextPacket:CONTEXT_PACKET},await recordTable(page,sent,table),[attachmentsPlace(),[harness.repo,"<repo>"]]);
  }finally{await harness.close()}
});
