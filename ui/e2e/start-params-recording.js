import { expect } from "@playwright/test";
import { mkdir,readFile,writeFile } from "node:fs/promises";
import { dirname,join } from "node:path";
import { routeRelayApp,startRelayHarness } from "./relay-history-harness.js";

// What the specs that record the classic window's start parameters share (thread-start-params.spec.js records thread/start,
// turn-start-params.spec.js turn/start): the tasks and access levels of their rows, the steps to a new thread, the requests the page
// sends, Trebell Native's window on the real agent relay, and the golden files a recording is compared with. Each spec says what it
// records and how to record its goldens again.

// The tasks of the rows: one that selects no specialized tools, and one each that selects the browser and delegation, source control
// and the desktop's computer tools where the window has them (src/native-configuration.mjs, nativeSpecializedSelection).
export const TASKS={
  plain:"Summarize what this folder holds.",
  tools:"Take a browser screenshot of the frontend and delegate the independent subtasks in parallel.",
  sourceControl:"Commit the changes and push the branch to origin.",
  computer:"Use the mouse and keyboard on the Windows desktop to open the display settings.",
};
// Every access level the composer offers, in its order.
export const MODES=["supervised","edits","auto","full","read-only"];
// The desktop tools the page has (ui/src/desktop-tool-availability.js): none in a hosted window, the browser and the computer in the
// desktop window, whose bridge a desktop test stands in for.
export const HOSTED={browser:false,computer:false},DESKTOP={browser:true,computer:true};

export const json=(route,value)=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(value)});
const nav=(page,name)=>page.getByRole("navigation",{name:"Destinations"}).getByRole("button",{name,exact:true});
export const access=page=>page.locator("select.permission-picker").first();
// The recovery list the page asks for as it starts: empty, so no turn of an earlier run is offered again.
export const noRecovery=page=>page.route(/\/api\/recovery$/,route=>json(route,{enabled:false,items:[]}));

// The requests the page sends the agent relay, as {method,params}, each with the result its answer brings once it comes.
export function recordRequests(page){
  const sent=[];
  page.on("websocket",socket=>{
    const asked=new Map();
    socket.on("framesent",frame=>{try{const message=JSON.parse(String(frame.payload));if(!message?.method)return;const request={method:message.method,params:message.params||{}};sent.push(request);if(message.id!=null)asked.set(message.id,request)}catch{}});
    socket.on("framereceived",frame=>{try{const message=JSON.parse(String(frame.payload)),request=message&&!message.method&&message.id!=null?asked.get(message.id):null;if(request){asked.delete(message.id);request.result=message.result??null}}catch{}});
  });
  return sent;
}

// A new thread's empty composer, as a person opens it: New task in a project, or a new General chat from the command palette (its
// scratch folder the one nativeRelay routes).
export async function openNewThread(page,where){
  if(where==="general"){
    await page.keyboard.press("Control+k");
    const palette=page.getByTestId("command-palette");await expect(palette).toBeVisible();
    await page.keyboard.type("New general chat",{delay:10});
    await expect(palette.locator(".command-palette-item.selected")).toContainText("New general chat");
    await page.keyboard.press("Enter");await expect(palette).toHaveCount(0);
  }else await nav(page,"New task").click();
  await expect(page.locator(".welcome h1")).toHaveText(where==="general"?"What do you want to think through?":"What do you want to build?");
}

// Trebell Native on the real agent relay (relay-history-harness.js), its first turns answered with reply, and a General chat's
// scratch folder beside the project's, as the GUI server's General workspace names it. sent: the requests routeRelayApp records.
export async function nativeRelay(page,reply,turns){
  const harness=await startRelayHarness({replies:Array.from({length:turns},()=>({text:reply}))});
  const general=join(dirname(harness.repo),"general");await mkdir(general,{recursive:true});
  const {sent}=await routeRelayApp(page,harness);
  await page.route(/\/api\/general-workspace$/,route=>json(route,{path:general,environmentId:null}));
  await noRecovery(page);
  return {harness,general,sent};
}

// A value with what differs from run to run put back as its placeholder wherever it is in a text: each of the run's folders, as
// places lists them ([folder, placeholder], the folder of saved attachments with the separator after it, written / so the goldens
// hold one form), then the time and id the GUI server names a saved file with, as <stamp>.
export function placeholders(value,places){
  if(typeof value==="string")return places.reduce((text,[path,name])=>text.split(path).join(name),value).replace(/\d{10,}-[0-9a-f]{8}-(?=.)/g,"<stamp>-");
  if(Array.isArray(value))return value.map(item=>placeholders(item,places));
  if(value&&typeof value==="object")return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,placeholders(item,places)]));
  return value;
}

// The rows recorded (with window, what the window was given, when the golden keeps it) are written as the golden with UPDATE_GOLDENS=1
// and otherwise compared with it, parsed and byte for byte: the bytes keep the order of the keys as the page sent them.
export async function matchesGolden(goldens,name,recorded,places,window=null){
  const text=JSON.stringify({...(window?{window}:{}),rows:recorded.map(item=>placeholders(item,places))},null,2)+"\n",file=new URL(name+".json",goldens);
  const shown="tests/"+file.pathname.split("/tests/").pop();
  if(process.env.UPDATE_GOLDENS==="1"){await mkdir(goldens,{recursive:true});await writeFile(file,text,"utf8");return}
  const golden=await readFile(file,"utf8");
  expect(JSON.parse(text),`what the classic window sent differs from ${shown}`).toEqual(JSON.parse(golden));
  expect(text,`${shown} differs from the recording in its bytes`).toBe(golden);
}
