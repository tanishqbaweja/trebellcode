import { test, expect } from "@playwright/test";
import { agentStandIn, feedRecord, standInFeed, storedThread, WITH_FEED } from "./agent-stand-in.js";
import { hook } from "./helpers.js";

const profile="cursor-default",threadId="review",model="parser-fast",key=`cursor:openai:${model}`;
const active={agentRuntime:"cursor",agentRuntimeInstanceId:profile,agentRuntimeReady:true,provider:"openai",providerReady:true,activeEnvironment:null};
const metadata={id:model,name:"Parser Fast",provider:"cursor",reasoningEfforts:["low","high"],serviceTiers:["fast"],modelOptions:[
  {id:"context",label:"Context",type:"select",choices:[{value:"300k",label:"300K"},{value:"1m",label:"1M"}],defaultValue:"300k"},
  {id:"thinking",label:"Thinking switch",type:"boolean",defaultValue:"true"},
]};
const catalog={agentRuntime:"cursor",ready:true,models:[model,"simple"],defaultModel:model,metadata:{agentRuntime:"cursor",provider:"cursor",models:[metadata,{id:"simple",name:"Simple"}]}};
const reply=page=>page.getByRole("button",{name:"Reply in Cursor",exact:true});
const input=page=>hook(page,"composer.input"),send=page=>hook(page,"composer.send");
const submit="trebell/turn/submit";
const listed=feedRecord(threadId,{harness:"cursor",runtimeInstanceId:profile,title:"Review parser"});
const saved={agentRuntime:"cursor",agentRuntimeInstanceId:profile,modelProvider:"openai",defaultPermissionMode:"full",followUpMode:"steer",
  modelReasoningEfforts:{[key]:"high",[`native:openai:${model}`]:"low"},modelServiceTiers:{[key]:"fast"},modelOptionValues:{[key]:{context:"1m",thinking:"false"}},
};
const record=storedThread(threadId,{runtime:"cursor",runtimeInstanceId:profile,model,providerMeta:{runtimeInstanceId:profile,environmentId:null,permissionProfile:"supervised"}});
const features=[...WITH_FEED,"submit"];

// A submitted turn never reaches a harness. All API and socket answers come from this fixture, including a
// catalog with the same model id under Native. A read on its own never selects anything or sends a prompt.
async function watch(page,{setup=()=>active,grants=()=>["cursor"],models=()=>catalog,read=()=>record,feed=listed,accepts=features,live=null,history=[]}={}){
  const requests=[],writes=[],settings=structuredClone(saved);
  const entries=standInFeed([feed]);
  const socket=await agentStandIn(page,{features:accepts,relayThreads:()=>["cursor"],relaySubmit:grants,answer:async(method,params)=>{
    if(method==="trebell/threads/list")return entries.list(params);
    if(method==="trebell/thread/view")return {thread:await read(),turnsBackwardsCursor:null,itemsBackwardsCursor:null,...(live?{liveTurn:live}:{})};
    if(method==="thread/turns/list")return {data:live?[live,...history]:history,nextCursor:null};
    if(method==="thread/read")return {thread:await read()};
    if(method==="trebell/thread/seen")return {ok:true};
    if(method===submit)return {submissionId:"send-1"};
    if(method==="turn/interrupt")return {ok:true};
    return undefined;
  }});
  await page.route("**/api/**",async route=>{
    const request=route.request(),path=new URL(request.url()).pathname;
    requests.push(`${request.method()} ${path}`);
    if(path==="/api/bootstrap")return route.fulfill({json:await setup()});
    if(path==="/api/state")return route.fulfill({json:{projects:[],settings}});
    if(path==="/api/models")return route.fulfill({json:await models()});
    if(path==="/api/settings"){
      if(request.method()==="POST"){
        const body=request.postDataJSON(),changed=JSON.parse(decodeURIComponent(request.headers()["x-trebell-model-picks"]??"null"));
        writes.push({body,changed});
        const name=Object.keys(body)[0];
        for(const id of changed??[]){
          const source=typeof id==="string"?body[name]:body[name]?.[id.model];
          const target=typeof id==="string"?settings[name]:settings[name][id.model];
          const field=typeof id==="string"?id:id.option;
          if(Object.hasOwn(source??{},field))target[field]=source[field];else delete target[field];
        }
      }
      return route.fulfill({json:settings});
    }
    if(path==="/api/projects")return route.fulfill({json:{projects:[]}});
    if(path==="/api/health")return route.fulfill({json:{ok:true}});
    return route.fulfill({json:{}});
  });
  await page.goto(`/next/thread/${threadId}`);
  await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
  const noSideEffects=()=>{
    expect(requests.filter(req=>req.startsWith("POST ")&&req!=="POST /api/settings")).toEqual([]);
    for(const method of ["thread/resume","thread/start","turn/start","turn/steer","thread/queue/list","thread/queue/add","thread/compact/start"]){
      expect(socket.sent(method),method).toEqual([]);
    }
  };
  return {socket,noSideEffects,writes,settings};
}

async function openComposer(page){
  await expect(input(page)).toHaveCount(0);
  await reply(page).click();
  await expect(input(page)).toBeFocused();
  await expect(hook(page,"composer.model")).toHaveAttribute("data-tb-model",model);
}

test("COMPOSER-SEND-01: a deliberate reply to an existing Cursor thread uses only Cursor's scoped options and its actual access",async({page})=>{
  const {socket,noSideEffects,writes}=await watch(page);
  await openComposer(page);
  await expect(hook(page,"composer.access")).toHaveAttribute("data-tb-access","supervised");
  await expect(hook(page,"composer.thinking")).toHaveAttribute("data-tb-level","high");
  await expect(hook(page,"composer.speed")).toHaveAttribute("data-tb-speed","fast");
  expect(socket.sent(submit)).toHaveLength(0);
  await input(page).fill("Check the parser");await expect(send(page)).toHaveAttribute("data-tb-state","ready");
  await input(page).press("Enter");
  await expect.poll(()=>socket.sent(submit).length).toBe(1);
  const params=socket.sent(submit)[0].params;
  expect(params).toMatchObject({target:{threadId},draft:{text:"Check the parser",attachments:[],contextChips:[]},harness:"cursor",model,provider:null,
    thinking:"high",speed:"fast",modelOptions:{context:"1m",thinking:"false"},permissionMode:"supervised",workspaceMode:"current",providerAgent:null,goal:null,followUp:null});
  expect(params.clientMessageId).toBeTruthy();expect(writes).toEqual([]);
  socket.frame("trebell/submission/failed",{submissionId:"send-1",threadId,reason:"refused",error:{code:"model-not-offered",message:"The model changed."},draft:params.draft});
  await expect(input(page)).toHaveValue("Check the parser");
  expect(socket.sent("trebell/thread/view").map(call=>call.params)).toEqual([{threadId}]);
  expect(socket.sent(submit)).toHaveLength(1);noSideEffects();
});

test("COMPOSER-PICKS-01: a relay model switch removes the old model's levels, speed and additional options from the send",async({page})=>{
  const {socket,noSideEffects}=await watch(page);
  await openComposer(page);
  await hook(page,"composer.model").click();
  await page.locator('[data-tb="composer.model.option"][data-tb-model="simple"]').click();
  await expect(hook(page,"composer.thinking")).toHaveCount(0);
  await expect(hook(page,"composer.speed")).toHaveCount(0);
  await input(page).fill("Check this one");await input(page).press("Enter");
  await expect.poll(()=>socket.sent(submit).length).toBe(1);
  expect(socket.sent(submit)[0].params).toMatchObject({harness:"cursor",model:"simple",thinking:null,speed:null,modelOptions:{},provider:null});
  noSideEffects();
});

test("WIRE-COEXIST-02: changing Cursor's effort leaves the identically named Native model alone",async({page})=>{
  const {settings,writes,noSideEffects}=await watch(page);
  await openComposer(page);
  await expect(hook(page,"composer.thinking")).toHaveAttribute("data-tb-level","high");
  await hook(page,"composer.thinking").click();
  await page.locator('[data-tb="composer.thinking.option"][data-tb-level="low"]').click();
  await expect.poll(()=>writes.length).toBe(1);
  expect(writes[0].changed).toEqual([key]);
  expect(writes[0].body.modelReasoningEfforts[key]).toBe("low");
  expect(settings.modelReasoningEfforts[`native:openai:${model}`]).toBe("low");
  noSideEffects();
});

for(const [name,options] of [
  ["missing send support",{grants:()=>undefined}],
  ["malformed send support",{grants:()=>"cursor"}],
  ["a mixed owner list",{grants:()=>["cursor","native"]}],
  ["a repeated owner",{grants:()=>["cursor","cursor"]}],
  ["a hello without submit",{accepts:WITH_FEED}],
  ["an unconfirmed profile",{setup:()=>({...active,agentRuntimeInstanceId:null})}],
  ["a different profile",{setup:()=>({...active,agentRuntimeInstanceId:"work"})}],
  ["a different environment",{setup:()=>({...active,activeEnvironment:{id:"away",type:"ssh"}})}],
  ["a Native selection",{setup:()=>({...active,agentRuntime:"native",agentRuntimeInstanceId:"native-default"})}],
  ["a conflicting owner in the saved thread",{read:()=>({...record,providerMeta:{...record.providerMeta,runtimeInstanceId:"other"}})}],
])test(`WIRE-HELLO-01: ${name} keeps a Cursor viewer passive`,async({page})=>{
  const {socket,noSideEffects}=await watch(page,options);
  await expect.poll(()=>socket.sent("thread/turns/list").length).toBe(1);
  await expect(hook(page,"harness.relayThread")).toContainText("Cursor");
  await expect(reply(page)).toHaveCount(0);await expect(input(page)).toHaveCount(0);
  expect(socket.sent(submit)).toEqual([]);expect(socket.sent("turn/interrupt")).toEqual([]);noSideEffects();
});

test("WIRE-RESYNC-02: losing the send grant leaves the viewer open and keeps the parked draft for a deliberate later press",async({page})=>{
  let enabled=true;
  const {socket,noSideEffects}=await watch(page,{grants:()=>enabled?["cursor"]:undefined});
  await openComposer(page);await input(page).fill("Do not lose this");
  enabled=false;await socket.sockets.at(-1).close();
  await expect.poll(()=>socket.sent("trebell/thread/view").length).toBe(2);
  await expect(input(page)).toHaveCount(0);await expect(reply(page)).toHaveCount(0);
  enabled=true;await socket.sockets.at(-1).close();
  await expect.poll(()=>socket.sent("trebell/thread/view").length).toBe(3);
  await openComposer(page);await expect(input(page)).toHaveValue("Do not lose this");
  expect(socket.sent(submit)).toEqual([]);expect(socket.sent("turn/interrupt")).toEqual([]);noSideEffects();
});

test("COMPOSER-SEND-01: a stale Cursor profile cannot send while the window is checking setup",async({page})=>{
  let refresh=null;
  const {socket,noSideEffects}=await watch(page,{setup:()=>refresh?.promise??active});
  await openComposer(page);await input(page).fill("Read again");
  refresh=Promise.withResolvers();
  const request=page.waitForRequest("**/api/bootstrap");
  await page.evaluate(()=>window.dispatchEvent(new Event("focus")));await request;
  try{
    await input(page).press("Enter");
    await expect(input(page)).toHaveValue("Read again");expect(socket.sent(submit)).toEqual([]);
  }finally{refresh.resolve({...active,agentRuntimeInstanceId:"other"})}
  await expect(input(page)).toHaveCount(0);await expect(reply(page)).toHaveCount(0);
  expect(socket.sent(submit)).toEqual([]);noSideEffects();
});

// The server grants replies only on this computer. A window can retain its earlier hello across an in-place selection change.
for(const [name,options] of [
  ["a named workspace even with matching ids",{
    setup:()=>({...active,activeEnvironment:{id:"same",type:"ssh"}}),
    read:()=>({...record,providerMeta:{...record.providerMeta,environmentId:"same"}}),
    feed:{...listed,project:{...listed.project,environmentId:"same"}},
  }],
  ["a thread that never recorded where it runs",{read:()=>({...record,providerMeta:{runtimeInstanceId:profile,permissionProfile:"supervised"}})}],
  ["a saved turn still awaiting restart recovery",{read:()=>({...record,recovery:{pending:true}})}],
  ["a stored profile without an active setup",{setup:()=>({...active,agentRuntimeReady:false})}],
  ["a message already starting in another window",{feed:{...listed,run:"starting"}}],
  ["a model catalog with no confirmed settings provider",{setup:()=>({...active,provider:null})}],
])test(`COMPOSER-SEND-01: no Cursor press for ${name}`,async({page})=>{
  const {socket,noSideEffects}=await watch(page,options);
  await expect.poll(()=>socket.sent("thread/turns/list").length).toBe(1);
  await expect(hook(page,"harness.relayThread")).toContainText("Cursor");
  await expect(reply(page)).toHaveCount(0);await expect(input(page)).toHaveCount(0);
  expect(socket.sent(submit)).toEqual([]);noSideEffects();
});

test("WIRE-COEXIST-02: a Cursor reply asks for a catalog on its own profile, never a list from another window",async({page})=>{
  const {socket,noSideEffects}=await watch(page);
  const scopes=[];
  page.on("request",request=>{
    const url=new URL(request.url());
    if(url.pathname==="/api/models")scopes.push(JSON.parse(url.searchParams.get("replyTo")??"null"));
  });
  await openComposer(page);await expect(hook(page,"composer.thinking")).toHaveAttribute("data-tb-level","high");
  expect(scopes).toEqual([{agentRuntime:"cursor",agentRuntimeInstanceId:profile,environmentId:null,provider:"openai"}]);
  expect(socket.sent(submit)).toEqual([]);noSideEffects();
});

test("COMPOSER-PICKS-01: Cursor Plan, option changes and reset use the displayed modes, not a Native text template",async({page})=>{
  const {socket,writes,settings,noSideEffects}=await watch(page);
  await openComposer(page);
  const option=id=>page.locator(`[data-tb="composer.modelOption"][data-tb-option="${id}"]`);
  await expect(option("context")).toContainText("1M");
  await expect(option("thinking")).toContainText("Off");
  await hook(page,"composer.mode").click();
  await page.getByRole("menuitemradio",{name:"Plan",exact:true}).click();
  await option("context").click();await page.getByRole("menuitemradio",{name:"300K",exact:true}).click();
  await expect.poll(()=>writes.length).toBe(1);
  expect(writes[0]).toEqual({body:{modelOptionValues:{[key]:{context:"300k"}}},changed:[{model:key,option:"context"}]});
  await option("thinking").click();await page.getByRole("menuitemradio",{name:"Default",exact:true}).click();
  await expect.poll(()=>writes.length).toBe(2);
  expect(writes[1]).toEqual({body:{modelOptionValues:{}},changed:[{model:key,option:"thinking"}]});
  expect(settings.modelOptionValues[key]).toEqual({context:"300k"});
  await input(page).fill("Plan the parser changes");await input(page).press("Enter");
  await expect.poll(()=>socket.sent(submit).length).toBe(1);
  expect(socket.sent(submit)[0].params).toMatchObject({target:{threadId},harness:"cursor",model,provider:null,collaborationMode:"plan",draft:{text:"Plan the parser changes"}});
  expect(socket.sent(submit)[0].params.modelOptions).toEqual({context:"300k"});noSideEffects();
});

test("COMPOSER-FOLLOW-01: an open Cursor composer keeps a new draft during the turn and stops only its exact running id",async({page})=>{
  const {socket,noSideEffects}=await watch(page);
  await openComposer(page);await input(page).fill("First");await expect(send(page)).toHaveAttribute("data-tb-state","ready");
  await input(page).press("Enter");await expect.poll(()=>socket.sent(submit).length).toBe(1);
  const {clientMessageId}=socket.sent(submit)[0].params,turnId="running",atMs=Date.now();
  const turn={id:turnId,status:"inProgress",startedAtMs:atMs,startedAt:Math.floor(atMs/1000),model,permissionProfile:"supervised",items:[
    {id:"user-"+turnId,type:"userMessage",clientId:clientMessageId,content:[{type:"text",text:"First"}]},
  ]};
  socket.frame("turn/started",{threadId,turn});
  socket.frame("trebell/submission/phase",{submissionId:"send-1",threadId,turnId,step:"turn",state:"done",atMs});
  await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-turn-id",turnId);
  await input(page).fill("Not a follow-up");await expect(send(page)).toHaveAttribute("data-tb-mode","send");
  await expect(send(page)).toHaveAttribute("data-tb-reason","turn-running");
  await input(page).press("Enter");await expect(input(page)).toHaveValue("Not a follow-up");
  expect(socket.sent(submit)).toHaveLength(1);expect(socket.sent("turn/interrupt")).toEqual([]);
  await input(page).fill("");await hook(page,"turn.stop").dblclick();
  await expect.poll(()=>socket.sent("turn/interrupt").map(call=>call.params)).toEqual([{threadId,turnId}]);
  expect(socket.sent("trebell/submission/cancel")).toEqual([]);noSideEffects();
});

for(const phase of ["waiting","failed"])test(`CONV-STOP-01: an exact Cursor Stop works while the setup refresh is ${phase}`,async({page})=>{
  let refresh=null;
  const {socket,noSideEffects}=await watch(page,{setup:()=>refresh?.promise??active});
  await openComposer(page);await input(page).fill("Read this");await expect(send(page)).toHaveAttribute("data-tb-state","ready");
  await input(page).press("Enter");await expect.poll(()=>socket.sent(submit).length).toBe(1);
  const {clientMessageId}=socket.sent(submit)[0].params,turnId="mine",atMs=Date.now();
  socket.frame("turn/started",{threadId,turn:{id:turnId,status:"inProgress",startedAt:Math.floor(atMs/1000),startedAtMs:atMs,model,
    items:[{id:"user-"+turnId,type:"userMessage",clientId:clientMessageId,content:[{type:"text",text:"Read this"}]}]}});
  socket.frame("trebell/submission/phase",{submissionId:"send-1",threadId,turnId,step:"turn",state:"done",atMs});
  await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-turn-id",turnId);
  refresh=Promise.withResolvers();const requested=page.waitForRequest("**/api/bootstrap");
  await page.evaluate(()=>window.dispatchEvent(new Event("focus")));await requested;
  try{
    if(phase==="failed"){
      const response=page.waitForResponse("**/api/bootstrap");refresh.resolve({});await response;
      await expect(hook(page,"turn.stop")).toBeVisible();
    }
    const stop=hook(page,"turn.stop");await expect(stop).toBeEnabled();await stop.dblclick();
    await expect.poll(()=>socket.sent("turn/interrupt").map(call=>call.params)).toEqual([{threadId,turnId}]);
    expect(socket.sent("trebell/submission/cancel")).toEqual([]);expect(socket.sent(submit)).toHaveLength(1);noSideEffects();
  }finally{refresh.resolve(active)}
});

for(const gesture of ["Space","mouse"])test(`COMPONENT-PRESS-01: releasing ${gesture} over a refused Cursor message cannot send it without its file`,async({page})=>{
  const {socket,noSideEffects}=await watch(page);
  const file={name:"review.txt",path:"H:/fixture/review.txt",size:4,mime:"text/plain"};
  await page.route("**/api/attachments/blob",route=>route.fulfill({json:file}));
  await openComposer(page);
  await page.locator('[data-tb="composer"] input[type="file"]').setInputFiles({name:file.name,mimeType:file.mime,buffer:Buffer.from("data")});
  await expect(hook(page,"composer.chip")).toHaveAttribute("data-tb-state","attached");
  const text="Read the attached review";
  await input(page).fill(text);await expect(send(page)).toHaveAttribute("data-tb-state","ready");
  await input(page).press("Enter");await expect.poll(()=>socket.sent(submit).length).toBe(1);
  const draft=socket.sent(submit)[0].params.draft;expect(draft.attachments).toEqual([file]);
  const stop=hook(page,"turn.stop");await expect(stop).toBeEnabled();
  if(gesture==="Space"){await stop.focus();await page.keyboard.down("Space")}
  else{await stop.hover();await page.mouse.down()}
  try{
    socket.frame("trebell/submission/failed",{submissionId:"send-1",threadId,reason:"refused",error:{code:"files-missing",files:[file.name],message:"The file is gone."},draft});
    await expect(hook(page,"composer.chip")).toHaveCount(0);await expect(input(page)).toHaveValue(text);
    await expect(send(page)).toHaveAttribute("data-tb-state","ready");
    if(gesture==="mouse")await send(page).hover();
  }finally{
    if(gesture==="Space")await page.keyboard.up("Space");else await page.mouse.up();
  }
  await expect(input(page)).toHaveValue(text);expect(socket.sent(submit)).toHaveLength(1);
  expect(socket.sent("trebell/submission/cancel")).toEqual([]);expect(socket.sent("turn/interrupt")).toEqual([]);
  // A new, deliberate press is a new action. It may use the restored text after the person reviews it.
  await send(page).press("Space");await expect.poll(()=>socket.sent(submit).length).toBe(2);
  expect(socket.sent(submit)[1].params.draft).toEqual({...draft,attachments:[]});noSideEffects();
});

test("COMPOSER-PICKS-01: the thread's stored Plan choice survives a fresh page without rewriting slash text",async({page})=>{
  const read=()=>({...record,settings:{collaborationMode:{mode:"plan",settings:{model}}}});
  const {socket,noSideEffects}=await watch(page,{read});
  await openComposer(page);await expect(hook(page,"composer.mode")).toHaveText("Plan");
  await page.reload();await expect(reply(page)).toBeVisible();await expect(input(page)).toHaveCount(0);
  await openComposer(page);await expect(hook(page,"composer.mode")).toHaveText("Plan");
  await hook(page,"composer.mode").click();await page.getByRole("menuitemradio",{name:"Agent",exact:true}).click();
  const text="/plan review only";await input(page).fill(text);await expect(send(page)).toHaveAttribute("data-tb-state","ready");
  await input(page).press("Enter");await expect.poll(()=>socket.sent(submit).length).toBe(1);
  expect(socket.sent(submit)[0].params).toMatchObject({target:{threadId},harness:"cursor",draft:{text},collaborationMode:"default",provider:null});
  noSideEffects();
});

test("COMPOSER-ACCESS-01: the last Cursor turn's read-only level wins over both saved defaults and a broader thread record",async({page})=>{
  const previous={id:"review-start",status:"completed",model,permissionProfile:"read-only",items:[
    {id:"user-review-start",type:"userMessage",content:[{type:"text",text:"Explain"}]},
    {id:"assistant-review-start",type:"agentMessage",text:"Ready."},
  ]};
  const {socket,noSideEffects}=await watch(page,{history:[previous]});
  await openComposer(page);await expect(hook(page,"composer.access")).toHaveAttribute("data-tb-access","read-only");
  await input(page).fill("Review that again");await expect(send(page)).toHaveAttribute("data-tb-state","ready");await input(page).press("Enter");
  await expect.poll(()=>socket.sent(submit).length).toBe(1);
  expect(socket.sent(submit)[0].params).toMatchObject({target:{threadId},harness:"cursor",permissionMode:"read-only",followUp:null});noSideEffects();
});
