import { test, expect } from "@playwright/test";
import { agentStandIn, feedRecord, standInFeed, storedThread, WITH_FEED } from "./agent-stand-in.js";
import { gate, NATIVE_CATALOG } from "./relay-bridge.js";
import { hook } from "./helpers.js";

const reason="Trebell Code could not read H:/fixture/ui-state.json (it is not valid JSON). Fix the file and start Trebell Code again.";
const unreadable={status:503,json:{code:"STATE_FILE_UNREADABLE",error:reason,unreadable:{detail:"private-field"}}};
const project={id:"parser",name:"Parser tools",path:"H:/work/parser",environmentId:null,effectiveSettings:{}};
const answers={
  bootstrap:{agentRuntime:"native",agentRuntimeReady:true,providerReady:true,version:"1.0"},
  state:{projects:[],settings:{},threadMeta:{sample:"private-field"}},
  settings:{appearanceMode:"light"},projects:{projects:[project]},models:NATIVE_CATALOG,health:{ok:true},
};
const workspaceReads=(n=1)=>({bootstrap:n,state:n,settings:n,projects:n,models:n});
const failure=page=>hook(page,"startup.failure");
const retry=page=>hook(page,"startup.retry");
const back=page=>failure(page).locator('[data-tb-action="backToClassic"]');
const shell=page=>hook(page,"layout.shell");

// The page can read only these fixtures. No real state, model catalog, agent or desktop is involved.
async function offline(page,reply){
  const feed=standInFeed([feedRecord("saved",{title:"Saved thread"})]);
  const socket=await agentStandIn(page,{features:[...WITH_FEED,"submit"],answer:(method,params)=>{
    if(method==="trebell/threads/list")return feed.list(params);
    if(method==="thread/resume")return {thread:storedThread("saved")};
    if(method==="thread/turns/list")return {data:[],nextCursor:null};
  }});
  const reads={},unexpected=[],leaks=[];
  page.on("console",message=>{if(message.text().includes("private-field"))leaks.push(message.type())});
  await page.route("**/api/**",async route=>{
    const request=route.request(),name=new URL(request.url()).pathname.slice(5);
    // The start screen asks for its harnesses once it shows, after these reads. It never holds up the workspace.
    if(name==="harnesses"&&await page.evaluate(()=>window.workspaceSeen).catch(()=>false))return route.fulfill({json:{harnesses:[]}});
    if(request.method()!=="GET"||!Object.hasOwn(answers,name)){unexpected.push(name);return route.abort()}
    reads[name]=(reads[name]??0)+1;
    const response=await reply(name,reads[name]);
    return response==="down"?route.abort():route.fulfill(response??{json:answers[name]});
  });
  // A shell drawn for one frame and taken down before an assertion is also a failure.
  await page.addInitScript(()=>{
    window.workspaceSeen=false;
    const workspace='[data-tb="layout.shell"],[data-tb="layout.sidebar"],[data-tb="layout.composer"],[data-tb="composer.input"]';
    new MutationObserver(changes=>{
      for(const change of changes)for(const node of change.addedNodes){
        if(node instanceof Element&&(node.matches(workspace)||node.querySelector(workspace)))window.workspaceSeen=true;
      }
    }).observe(document,{childList:true,subtree:true});
  });
  return {reads,socket,unexpected,leaks};
}

async function blocked(page,kind){
  await expect(failure(page).or(shell(page))).toBeVisible();
  await expect(failure(page)).toHaveAttribute("data-tb-kind",kind);
  await expect(failure(page).locator("h1")).toHaveText(kind==="state"?"Trebell Code could not load its local state":"Trebell's server is not answering");
  await expect(failure(page)).not.toContainText("private-field");
  await expect(retry(page)).toHaveText("Retry");
  await expect(retry(page)).toBeFocused();
  expect(await page.evaluate(()=>window.workspaceSeen)).toBe(false);
}

test("LAYOUT-ERROR-02 a,b: Retry waits for both reads, then opens the saved workspace once with the first input focused",async({page})=>{
  const waiting=gate();
  const {reads,socket,unexpected,leaks}=await offline(page,async(name,n)=>{
    if(name==="state"&&n===1)return unreadable;
    if(name==="bootstrap"&&n===2)await waiting.at();
    if(name==="bootstrap"&&n>2)return "down";
  });
  try{
    await page.goto("/next/");
    await blocked(page,"state");
    await expect(failure(page)).toContainText(reason);
    expect(reads).toEqual(workspaceReads());
    expect(socket.sockets).toHaveLength(0);
    await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
    await retry(page).press("Enter");
    await waiting.reached;
    await expect(retry(page)).toBeDisabled();
    await page.keyboard.press("Enter");
    await expect(back(page)).toBeVisible();
    expect(await page.evaluate(()=>window.workspaceSeen)).toBe(false);
    expect(socket.sockets).toHaveLength(0);
    waiting.go();
    await expect(shell(page)).toHaveAttribute("data-tb-connection","ready");
    await expect(failure(page)).toHaveCount(0);
    await expect(hook(page,"sidebar.row")).toContainText("Saved thread");
    await expect(hook(page,"start.projectPicker")).toContainText("Parser tools");
    await expect(hook(page,"composer.input")).toBeFocused();
    await page.keyboard.type("First draft");
    await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-state","ready");
    await expect(page.locator("html")).toHaveAttribute("data-tb-theme","light");
    expect(reads).toEqual(workspaceReads(2));
    expect(socket.sockets).toHaveLength(1);
    // A focus refresh or reconnect that cannot refresh setup must not send the draft or replace the live shell.
    await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
    await expect.poll(()=>reads.bootstrap).toBe(3);
    await socket.sockets[0].close();
    await expect.poll(()=>socket.sent("trebell/threads/list").length).toBe(2);
    await expect(hook(page,"composer.input")).toHaveValue("First draft");
    expect(reads.bootstrap).toBe(4);
    expect(reads.state).toBe(2);
    expect(socket.sent("trebell/turn/submit")).toEqual([]);
    expect(unexpected).toEqual([]);
    expect(leaks).toEqual([]);
  }finally{waiting.go()}
});

for(const desktop of [true,false])test(`LAYOUT-ERROR-02 a, DESKTOP-BACK-01: a state error beats a stalled bootstrap and returns via ${desktop?"the desktop bridge":"the browser"}`,async({page})=>{
  const waiting=gate();
  const {reads,socket}=await offline(page,async name=>{
    if(name==="bootstrap")await waiting.at();
    if(name==="state")return unreadable;
  });
  if(desktop)await page.addInitScript(()=>{
    window.framesDrawn=[];window.returns=0;
    window.trebellDesktop={ui:{drawn:()=>window.framesDrawn.push(document.querySelector("#root > *")?.dataset.tb),useClassic:()=>window.returns++}};
  });
  await page.route("/",route=>route.fulfill({contentType:"text/html",body:"<main>Classic</main>"}));
  try{
    await page.goto("/next/");
    await blocked(page,"state");
    await expect(failure(page)).toContainText(reason);
    await expect(back(page)).toHaveText("Back to classic");
    await page.keyboard.press("Tab");
    await expect(back(page)).toBeFocused();
    if(desktop)await expect.poll(()=>page.evaluate(()=>window.framesDrawn)).toEqual(["startup.failure"]);
    await page.keyboard.press("Enter");
    if(desktop){
      expect(await page.evaluate(()=>window.returns)).toBe(1);
      expect(new URL(page.url()).pathname).toBe("/next/");
    }else await expect(page).toHaveURL("/");
    expect(reads).toEqual(workspaceReads());
    expect(socket.sockets).toHaveLength(0);
  }finally{waiting.go()}
});

for(const [name,response] of [["bootstrap","down"],["state","down"],["state",{status:503,json:{error:"private-field"}}],["state",{body:"not JSON: private-field"}]]){
  test(`LAYOUT-ERROR-02 c: ${name} ${response==="down"?"down":response.status??"invalid JSON"} offers Retry without exposing the reply`,async({page})=>{
    const {reads,socket,leaks}=await offline(page,key=>key===name?response:undefined);
    await page.goto("/next/");
    await blocked(page,"no-server");
    expect(reads).toEqual(workspaceReads());
    expect(socket.sockets).toHaveLength(0);
    expect(leaks).toEqual([]);
  });
}

for(const held of ["state","bootstrap"])test(`LAYOUT-ERROR-02 c: a held ${held} gives no first draw until the bounded failure, and Retry keeps the thread address`,async({page})=>{
  const waiting=gate();
  const {reads,socket}=await offline(page,async(name,n)=>{
    if(name===held&&n===1){await waiting.at();return unreadable}
    if(name==="health")return "down";
  });
  await page.clock.install();
  await page.addInitScript(()=>{
    window.draws=0;window.trebellDesktop={ui:{drawn:()=>window.draws++}};
  });
  try{
    await page.goto("/next/thread/saved");
    await expect.poll(()=>reads).toEqual(workspaceReads());
    await page.clock.fastForward(500);
    expect(await page.evaluate(()=>[window.workspaceSeen,window.draws])).toEqual([false,0]);
    await page.clock.fastForward(12_000);
    await blocked(page,"no-server");
    await expect.poll(()=>page.evaluate(()=>window.draws)).toBe(1);
    await retry(page).click();
    await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id","saved");
    await expect(hook(page,"composer.input")).toBeFocused();
    waiting.go();
    await expect.poll(()=>socket.sent("thread/resume").length).toBe(1);
    await expect(failure(page)).toHaveCount(0);
    expect(await page.evaluate(()=>window.draws)).toBe(1);
    expect([reads.bootstrap,reads.state]).toEqual([2,2]);
    expect(reads).toEqual(held==="bootstrap"?{...workspaceReads(2),health:1}:workspaceReads(2));
    expect(socket.sockets).toHaveLength(1);
    expect(socket.sent("trebell/turn/submit")).toEqual([]);
  }finally{waiting.go()}
});


test("LEDGER-PERF-25: launch the independent reads with the core pair, but use only the successful attempt's answers",async({page})=>{
  const first=gate(),second=gate();
  const {reads,socket,leaks,unexpected}=await offline(page,async(name,n)=>{
    if(name==="state"&&n===1){await first.at();return unreadable}
    if(name==="bootstrap"&&n===1)await first.at();
    if(name==="bootstrap"&&n===2)await second.at();
    if(name==="settings"&&n===1)return {json:{appearanceMode:"dark"}};
    if(name==="projects"&&n===1)return {json:{projects:[{...project,name:"private-field"}]}};
    if(name==="models"&&n===1)return {json:{...NATIVE_CATALOG,models:["private-field"],defaultModel:null}};
  });
  await page.emulateMedia({colorScheme:"light"});
  try{
    await page.goto("/next/");
    await first.reached;
    await expect.poll(()=>reads).toEqual(workspaceReads());
    expect(await page.evaluate(()=>[window.workspaceSeen,localStorage.getItem("trebell-next:appearance")])).toEqual([false,null]);
    first.go();
    await blocked(page,"state");
    await expect(page.locator("html")).toHaveAttribute("data-tb-theme","light");
    await retry(page).click();
    await second.reached;
    await expect.poll(()=>reads).toEqual(workspaceReads(2));
    expect(await page.evaluate(()=>[window.workspaceSeen,localStorage.getItem("trebell-next:appearance")])).toEqual([false,null]);
    expect(socket.sockets).toHaveLength(0);
    second.go();
    await expect(shell(page)).toHaveAttribute("data-tb-connection","ready");
    await expect(hook(page,"start.projectPicker")).toContainText("Parser tools");
    await expect(hook(page,"composer.input")).toBeFocused();
    await page.keyboard.type("A new draft");
    await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-state","ready");
    expect(await page.evaluate(()=>JSON.parse(localStorage.getItem("trebell-next:appearance")).mode)).toBe("light");
    expect(reads).toEqual(workspaceReads(2));
    expect(socket.sockets).toHaveLength(1);
    expect(leaks).toEqual([]);
    expect(unexpected).toEqual([]);
  }finally{first.go();second.go()}
});

test("KEYS-RETURN-01: Retry takes the keyboard when a second failure removes the focused Back button",async({page})=>{
  const waiting=gate();
  const {reads,socket}=await offline(page,async(name,n)=>{
    if(name==="state"&&n===1)return unreadable;
    if(name==="state"&&n===2){await waiting.at();return "down"}
  });
  try{
    await page.goto("/next/");
    await blocked(page,"state");
    await page.keyboard.press("Enter");
    await waiting.reached;
    await page.keyboard.press("Tab");
    await expect(back(page)).toBeFocused();
    waiting.go();
    await blocked(page,"no-server");
    await expect(back(page)).toHaveCount(0);
    await page.keyboard.press("Enter");
    await expect(hook(page,"composer.input")).toBeFocused();
    expect([reads.state,reads.bootstrap]).toEqual([3,3]);
    expect(socket.sockets).toHaveLength(1);
  }finally{waiting.go()}
});

test("LAYOUT-ERROR-01: the gallery crash report knows the server version even before a failed state check finishes",async({page})=>{
  const waiting=gate();
  const {reads,socket,leaks}=await offline(page,async name=>{
    if(name==="state"){await waiting.at();return unreadable}
    if(name==="bootstrap")return {json:{...answers.bootstrap,version:"2.1.8",agentRuntimeStatus:{message:"private-field"}}};
  });
  try{
    await page.goto("/next/gallery/crash");
    await waiting.reached;
    const report=hook(page,"error.report");
    await expect(report).toContainText("Server version: 2.1.8");
    const state=page.waitForResponse("**/api/state");
    waiting.go();
    expect((await state).status()).toBe(503);
    await expect(report).toContainText("Server version: 2.1.8");
    await expect(report).not.toContainText("private-field");
    await expect(hook(page,"error.backToClassic")).toBeFocused();
    expect(reads).toEqual({bootstrap:1,state:1});
    expect(socket.sockets).toHaveLength(0);
    expect(leaks).toEqual([]);
  }finally{waiting.go()}
});

for(const restart of [false,true])test(`LAYOUT-ERROR-02: a slow harness with a responsive server ${restart?"can be retried without accepting the old answer":"opens automatically after the desktop's first frame"}`,async({page})=>{
  const waiting=gate();
  const {reads,socket,unexpected}=await offline(page,async(name,n)=>{
    if(name==="bootstrap"&&n===1){
      await waiting.at();
      if(restart)return {json:{...answers.bootstrap,agentRuntimeReady:false,agentRuntimeStatus:{message:"old answer"}}};
    }
  });
  await page.clock.install();
  await page.addInitScript(()=>{
    window.draws=[];window.trebellDesktop={ui:{drawn:()=>window.draws.push(document.querySelector("#root > *")?.dataset.tb)}};
  });
  try{
    const state=page.waitForResponse("**/api/state");
    await page.goto("/next/thread/saved");
    await waiting.reached;
    await (await state).finished();
    await page.clock.fastForward(9_000);
    await expect(hook(page,"startup.waiting")).toBeVisible();
    await expect(failure(page)).toHaveCount(0);
    await expect.poll(()=>page.evaluate(()=>window.draws)).toEqual(["startup.waiting"]);
    expect(await page.evaluate(()=>window.workspaceSeen)).toBe(false);
    expect(socket.sockets).toHaveLength(0);
    await expect.poll(()=>reads).toEqual({...workspaceReads(),health:1});
    await expect(hook(page,"startup.waiting").locator('[data-tb-action="backToClassic"]')).toHaveText("Back to classic");
    if(restart)await retry(page).press("Enter");
    else{
      await page.clock.fastForward(22_000);
      await expect(hook(page,"startup.waiting")).toBeVisible();
      waiting.go();
    }
    await expect(shell(page)).toHaveAttribute("data-tb-connection","ready");
    await expect(hook(page,"composer.input")).toBeFocused();
    await page.keyboard.type("Keep this draft");
    waiting.go();
    await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-state","ready");
    await expect(hook(page,"composer.input")).toHaveValue("Keep this draft");
    await expect(shell(page)).not.toContainText("old answer");
    expect(await page.evaluate(()=>window.draws)).toEqual(["startup.waiting"]);
    const n=restart?2:1;
    expect(reads).toEqual({...workspaceReads(n),health:1});
    expect(socket.sockets).toHaveLength(1);
    expect(socket.sent("thread/resume")).toHaveLength(1);
    expect(unexpected).toEqual([]);
  }finally{waiting.go()}
});
