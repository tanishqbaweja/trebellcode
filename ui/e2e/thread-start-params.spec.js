import { test,expect } from "@playwright/test";
import { claudeReply,routeClaudeApp,startClaudeRelay } from "./claude-relay-harness.js";
import { DESKTOP,HOSTED,MODES,TASKS,access,matchesGolden,nativeRelay,noRecovery,openNewThread,recordRequests } from "./start-params-recording.js";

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

const starts=sent=>sent.filter(item=>item.method==="thread/start").map(item=>item.params);
// A row of a table: where the thread starts (a project, or a General chat), the access level and the task, with what the window has
// (its harness, model, provider and desktop tools), which tests/thread-start-params.test.mjs gives the shared module.
const row=(app,where,permissionMode,task,desktop=HOSTED)=>({name:`${app.runtime} ${where} ${permissionMode} ${task}`,runtime:app.runtime,model:app.model,provider:app.provider,where,permissionMode,taskText:TASKS[task],desktop});
const NATIVE={runtime:"native",model:"gpt-5.6",provider:"agentrouter"},CLAUDE={runtime:"claude",model:"default",provider:"openai"};

// Starts the row's thread and gives the thread/start the page sent for it. The turn that follows is let end before the next row, so
// nothing of one row's thread reaches the next.
async function startRow(page,sent,item){
  await openNewThread(page,item.where);
  await access(page).selectOption(item.permissionMode);await expect(access(page)).toHaveValue(item.permissionMode);
  const before=starts(sent).length,composer=page.getByTestId("composer");
  await composer.click();await composer.fill(item.taskText);await expect(page.getByTestId("send")).toBeEnabled();await page.keyboard.press("Enter");
  await expect.poll(()=>starts(sent).length,{message:`${item.name}: one thread/start`}).toBe(before+1);
  await expect(page.getByText(REPLY,{exact:true}),`${item.name}: the new thread's turn ends`).toBeVisible({timeout:30_000});
  await expect(page.getByRole("button",{name:"Stop",exact:true})).toHaveCount(0);
  return starts(sent)[before];
}
// Trebell Native on the real relay, every turn answered with REPLY, and a General chat's scratch folder beside the project's.
async function nativeWindow(page){
  const {harness,general,sent}=await nativeRelay(page,REPLY,40);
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
    await matchesGolden(GOLDENS,"native-hosted",await recordTable(page,sent,table),places);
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
    await matchesGolden(GOLDENS,"native-desktop",await recordTable(page,sent,table),places);
  }finally{await harness.close()}
});

// Claude Code on the relay, a harness with no dynamic tools of Trebell's: the window still sends the namespaces the task selects where
// it has them (source control in a project) and the developer text with its web-research sentence.
test("a new Claude Code thread on the relay sends the thread/start its golden holds, at every access level",async({page})=>{
  test.setTimeout(180_000);
  const table=[row(CLAUDE,"project","supervised","plain"),row(CLAUDE,"project","edits","plain"),row(CLAUDE,"project","auto","sourceControl"),row(CLAUDE,"project","full","tools"),row(CLAUDE,"project","read-only","plain")];
  const harness=await startClaudeRelay({turn:async({message,emit})=>{for(const item of claudeReply(message,REPLY))emit(item)}});
  try{
    const sent=recordRequests(page);
    await routeClaudeApp(page,harness,{permissionMode:"supervised"});
    await noRecovery(page);
    await page.setViewportSize({width:1280,height:800});await page.goto("/");
    await matchesGolden(GOLDENS,"claude-code",await recordTable(page,sent,table),[[harness.repo,"<repo>"]]);
  }finally{await harness.close()}
});
