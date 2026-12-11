import { test,expect } from "@playwright/test";
import { mkdir,readFile,writeFile } from "node:fs/promises";
import { dirname,join } from "node:path";
import { claudeReply,routeClaudeApp,startClaudeRelay } from "./claude-relay-harness.js";
import { routeRelayApp,startRelayHarness } from "./relay-history-harness.js";

// What the classic window sends in thread/start when a person starts a new thread from the composer, kept as golden files
// (tests/goldens/thread-start/): the new UI and the server's submit must build exactly these parameters, with one module the
// classic window shares, and these tests say whether the classic window still sends exactly what it sent before. Each test starts
// one new thread per row of its table, as a person does (New task or a new General chat, the access level picked, the task typed and
// sent), over the real agent relay with the provider or Claude Code's SDK scripted, and compares what the page sent with its golden,
// the run's folders put back as <repo> and <general>. tests/thread-start-params.test.mjs gives the shared module the same rows.
// To record the goldens again, run this spec with UPDATE_GOLDENS=1. Do it only for a change that is meant to change what a new thread
// sends, and read the goldens' diff before committing it: the tests then pass whatever the page sends.
const GOLDENS=new URL("../../tests/goldens/thread-start/",import.meta.url);
const REPLY="The new thread answered.";
// The tasks of the tables: one that selects no specialized tools, and one each that selects the browser and delegation, source control
// and the desktop's computer tools where the window has them (src/native-configuration.mjs, nativeSpecializedSelection).
const TASKS={
  plain:"Summarize what this folder holds.",
  tools:"Take a browser screenshot of the frontend and delegate the independent subtasks in parallel.",
  sourceControl:"Commit the changes and push the branch to origin.",
  computer:"Use the mouse and keyboard on the Windows desktop to open the display settings.",
};
// Every access level the composer offers, in its order.
const MODES=["supervised","edits","auto","full","read-only"];
// The desktop tools the page has (ui/src/desktop-tool-availability.js): none in a hosted window, the browser and the computer in the
// desktop window, whose bridge the second test stands in for.
const HOSTED={browser:false,computer:false},DESKTOP={browser:true,computer:true};

const json=(route,value)=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(value)});
const nav=(page,name)=>page.getByRole("navigation",{name:"Destinations"}).getByRole("button",{name,exact:true});
const access=page=>page.locator("select.permission-picker").first();
const starts=sent=>sent.filter(item=>item.method==="thread/start").map(item=>item.params);
// A row of a table: where the thread starts (a project, or a General chat), the access level and the task, with what the window has
// (its harness, model, provider and desktop tools), which tests/thread-start-params.test.mjs gives the shared module.
const row=(app,where,permissionMode,task,desktop=HOSTED)=>({name:`${app.runtime} ${where} ${permissionMode} ${task}`,runtime:app.runtime,model:app.model,provider:app.provider,where,permissionMode,taskText:TASKS[task],desktop});
const NATIVE={runtime:"native",model:"gpt-5.6",provider:"agentrouter"},CLAUDE={runtime:"claude",model:"default",provider:"openai"};

// The requests the page sends the agent relay, as {method,params}.
function recordSent(page){
  const sent=[];
  page.on("websocket",socket=>socket.on("framesent",frame=>{try{const message=JSON.parse(String(frame.payload));if(message?.method)sent.push({method:message.method,params:message.params||{}})}catch{}}));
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
// Starts the row's thread and gives the thread/start the page sent for it. The turn that follows is let end before the next row, so
// nothing of one row's thread reaches the next.
async function startRow(page,sent,item){
  if(item.where==="general")await newGeneralChat(page);else await nav(page,"New task").click();
  await expect(page.locator(".welcome h1")).toHaveText(item.where==="general"?"What do you want to think through?":"What do you want to build?");
  await access(page).selectOption(item.permissionMode);await expect(access(page)).toHaveValue(item.permissionMode);
  const before=starts(sent).length,composer=page.getByTestId("composer");
  await composer.click();await composer.fill(item.taskText);await expect(page.getByTestId("send")).toBeEnabled();await page.keyboard.press("Enter");
  await expect.poll(()=>starts(sent).length,{message:`${item.name}: one thread/start`}).toBe(before+1);
  await expect(page.getByText(REPLY,{exact:true}),`${item.name}: the new thread's turn ends`).toBeVisible({timeout:30_000});
  await expect(page.getByRole("button",{name:"Stop",exact:true})).toHaveCount(0);
  return starts(sent)[before];
}
// A value with each of the run's folders, which differ from run to run, put back as its placeholder wherever it is in a text.
function placeholders(value,places){
  if(typeof value==="string")return places.reduce((text,[path,name])=>text.split(path).join(name),value);
  if(Array.isArray(value))return value.map(item=>placeholders(item,places));
  if(value&&typeof value==="object")return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,placeholders(item,places)]));
  return value;
}
// The recording is written as the golden with UPDATE_GOLDENS=1 and otherwise compared with it, parsed and byte for byte: the bytes
// keep the order of the keys as the page sent them.
async function matchesGolden(name,recorded,places){
  const text=JSON.stringify({rows:recorded.map(item=>placeholders(item,places))},null,2)+"\n",file=new URL(name+".json",GOLDENS);
  if(process.env.UPDATE_GOLDENS==="1"){await mkdir(GOLDENS,{recursive:true});await writeFile(file,text,"utf8");return}
  const golden=await readFile(file,"utf8");
  expect(JSON.parse(text),`what the classic window sent differs from tests/goldens/thread-start/${name}.json`).toEqual(JSON.parse(golden));
  expect(text,`tests/goldens/thread-start/${name}.json differs from the recording in its bytes`).toBe(golden);
}
// Trebell Native on the real relay, every turn answered with REPLY, and a General chat's scratch folder beside the project's.
async function nativeWindow(page){
  const harness=await startRelayHarness({replies:Array.from({length:40},()=>({text:REPLY}))});
  const general=join(dirname(harness.repo),"general");await mkdir(general,{recursive:true});
  const {sent}=await routeRelayApp(page,harness);
  await page.route(/\/api\/general-workspace$/,route=>json(route,{path:general,environmentId:null}));
  await page.route(/\/api\/recovery$/,route=>json(route,{enabled:false,items:[]}));
  return {harness,sent,places:[[general,"<general>"],[harness.repo,"<repo>"]]};
}
async function recordTable(page,sent,table){
  const recorded=[];
  for(const item of table)recorded.push({...item,params:await startRow(page,sent,item)});
  expect(starts(sent),"no thread/start but the rows'").toHaveLength(table.length);
  return recorded;
}

test("a new Trebell Native thread in a project and in a General chat sends the thread/start its golden holds, at every access level and with tools selected or none",async({page})=>{
  test.setTimeout(240_000);
  const table=[
    ...MODES.map(mode=>row(NATIVE,"project",mode,"plain")),row(NATIVE,"project","auto","tools"),row(NATIVE,"project","auto","sourceControl"),
    ...MODES.map(mode=>row(NATIVE,"general",mode,"plain")),row(NATIVE,"general","auto","tools"),row(NATIVE,"general","auto","sourceControl"),
  ];
  const {harness,sent,places}=await nativeWindow(page);
  try{
    await page.setViewportSize({width:1280,height:800});await page.goto("/");
    await matchesGolden("native-hosted",await recordTable(page,sent,table),places);
  }finally{await harness.close()}
});

// The desktop app's bridge, with the agent browser and Windows computer use, so a task that asks for them selects them.
test("a new Trebell Native thread in the desktop window sends the browser's and the computer's tools its task selects, as its golden holds",async({page})=>{
  test.setTimeout(120_000);
  const table=[row(NATIVE,"project","auto","tools",DESKTOP),row(NATIVE,"project","full","computer",DESKTOP),row(NATIVE,"general","auto","tools",DESKTOP)];
  const {harness,sent,places}=await nativeWindow(page);
  try{
    await page.addInitScript(()=>{window.trebellDesktop={platform:"win32",browser:{},computer:{}}});
    await page.setViewportSize({width:1280,height:800});await page.goto("/");
    await matchesGolden("native-desktop",await recordTable(page,sent,table),places);
  }finally{await harness.close()}
});

// Claude Code on the relay, a harness with no dynamic tools of Trebell's: the window still sends the namespaces the task selects where
// it has them (source control in a project) and the developer text with its web-research sentence.
test("a new Claude Code thread on the relay sends the thread/start its golden holds, at every access level",async({page})=>{
  test.setTimeout(180_000);
  const table=[row(CLAUDE,"project","supervised","plain"),row(CLAUDE,"project","edits","plain"),row(CLAUDE,"project","auto","sourceControl"),row(CLAUDE,"project","full","tools"),row(CLAUDE,"project","read-only","plain")];
  const harness=await startClaudeRelay({turn:async({message,emit})=>{for(const item of claudeReply(message,REPLY))emit(item)}});
  try{
    const sent=recordSent(page);
    await routeClaudeApp(page,harness,{permissionMode:"supervised"});
    await page.route(/\/api\/recovery$/,route=>json(route,{enabled:false,items:[]}));
    await page.setViewportSize({width:1280,height:800});await page.goto("/");
    await matchesGolden("claude-code",await recordTable(page,sent,table),[[harness.repo,"<repo>"]]);
  }finally{await harness.close()}
});
