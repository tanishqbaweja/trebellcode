import { test, expect } from "@playwright/test";
import { agentStandIn, feedRecord, rpcError, standInFeed, storedThread, WITH_FEED } from "./agent-stand-in.js";
import { hook } from "./helpers.js";

// A thread of another harness has the same composer as a Trebell Native one, in its own harness and profile, whichever harness the app has
// active: here that is Codex throughout, on a server that takes no sends for it. All API and socket answers come from this fixture.
const names={claude:"Claude Code",cursor:"Cursor",grok:"Grok Build",opencode:"OpenCode",antigravity:"Antigravity",muse:"Muse Code"};
const harnesses=Object.keys(names),senders=["native",...harnesses];
const threadId="review",model="parser-fast",submit="trebell/turn/submit",features=[...WITH_FEED,"submit"];
const active={agentRuntime:"codex",agentRuntimeInstanceId:"codex-default",agentRuntimeReady:true,provider:"openai",providerReady:true,activeEnvironment:null};
const parser={id:model,name:"Parser Fast",reasoningEfforts:["low","high"],serviceTiers:["fast"],modelOptions:[
  {id:"context",label:"Context",type:"select",choices:[{value:"300k",label:"300K"},{value:"1m",label:"1M"}],defaultValue:"300k"},
  {id:"thinking",label:"Thinking switch",type:"boolean",defaultValue:"true"},
]};
const listOf=(harness,extra={})=>({agentRuntime:harness,ready:true,models:[model,"simple"],defaultModel:model,metadata:{agentRuntime:harness,provider:harness,models:[parser,{id:"simple",name:"Simple"}]},...extra});
const profilesOf=harness=>[{id:harness+"-default",name:names[harness]}];
const input=page=>hook(page,"composer.input"),send=page=>hook(page,"composer.send");
const option=(page,name)=>page.getByRole("menuitemradio",{name,exact:true});
const focusWindow=page=>page.evaluate(()=>window.dispatchEvent(new Event("focus")));

async function watch(page,{harness="cursor",setup=()=>active,grants=()=>senders,readers=()=>harnesses,models=({harness:asked})=>listOf(asked),read=thread=>thread,feed={},accepts=features,
  live=null,history=[],queue=()=>[],settings={},choices=[{harness:"native",profiles:[]},...harnesses.map(kind=>({harness:kind,profiles:profilesOf(kind)}))],answer=()=>undefined,path=`/next/thread/${threadId}`,projects=[],limits=()=>({}),efforts={}}={}){
  const key=`${harness}:openai:${model}`,profile=harness+"-default";
  const saved={modelProvider:"openai",defaultPermissionMode:"full",followUpMode:"steer",modelReasoningEfforts:{[key]:"high",[`native:openai:${model}`]:"low"},modelServiceTiers:{[key]:"fast"},
    modelOptionValues:{[key]:{context:"1m",thinking:"false"}},...settings};
  const requests=[],writes=[],lists=[],record=storedThread(threadId,{runtime:harness,runtimeInstanceId:profile,model,providerMeta:{runtimeInstanceId:profile,environmentId:null,permissionProfile:"supervised"}});
  const entries=standInFeed([feedRecord(threadId,{harness,runtimeInstanceId:profile,title:"Review parser",...feed})]);
  const socket=await agentStandIn(page,{features:accepts,relayThreads:readers,harnessSends:grants,answer:async(method,params)=>{
    const given=await answer(method,params);if(given!==undefined)return given;
    if(method==="trebell/threads/list")return entries.list(params);
    if(method==="trebell/thread/view")return {thread:await read(record),turnsBackwardsCursor:null,itemsBackwardsCursor:null,...(live?{liveTurn:live}:{})};
    if(method==="thread/turns/list")return {data:live?[live,...history]:history,nextCursor:null};
    if(method==="thread/read")return {thread:await read(record)};
    if(method==="thread/queue/list")return {data:queue(),nextCursor:null};
    if(method==="trebell/thread/seen")return {ok:true};
    if(method===submit)return {submissionId:"send-1"};
    if(method==="turn/interrupt")return {ok:true};
    return undefined;
  }});
  await page.route("**/api/**",async route=>{
    const request=route.request(),url=new URL(request.url()),at=url.pathname;
    requests.push(`${request.method()} ${at}`);
    if(at==="/api/bootstrap")return route.fulfill({json:await setup()});
    if(at==="/api/state")return route.fulfill({json:{projects,settings:saved}});
    if(at==="/api/access-limits")return route.fulfill({json:{limits:limits(Object.fromEntries(url.searchParams)),efforts}});
    if(at==="/api/harnesses")return route.fulfill({json:{harnesses:choices}});
    if(at==="/api/models"){const asked=Object.fromEntries(url.searchParams);lists.push(asked);return route.fulfill({json:await models(asked)})}
    if(at==="/api/settings"){
      if(request.method()==="POST"){
        const body=request.postDataJSON(),changed=JSON.parse(decodeURIComponent(request.headers()["x-trebell-model-picks"]??"null"));
        writes.push({body,changed});
        const name=Object.keys(body)[0];
        for(const id of changed??[]){
          const source=typeof id==="string"?body[name]:body[name]?.[id.model];
          const target=typeof id==="string"?saved[name]:saved[name][id.model];
          const field=typeof id==="string"?id:id.option;
          if(Object.hasOwn(source??{},field))target[field]=source[field];else delete target[field];
        }
      }
      return route.fulfill({json:saved});
    }
    if(at==="/api/projects")return route.fulfill({json:{projects}});
    if(at==="/api/health")return route.fulfill({json:{ok:true}});
    return route.fulfill({json:{}});
  });
  await page.goto(path);
  await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
  // Opening, reading and typing start nothing and choose nothing for the app.
  const noSideEffects=()=>{
    expect(requests.filter(req=>req.startsWith("POST ")&&req!=="POST /api/settings")).toEqual([]);
    for(const method of ["thread/resume","thread/start","turn/start","turn/steer","thread/queue/add","thread/compact/start"])expect(socket.sent(method),method).toEqual([]);
  };
  return {socket,noSideEffects,writes,settings:saved,lists,key,profile,entries,requests};
}
const composing=async(page,harness="cursor")=>{
  await expect(input(page)).toBeFocused();
  await expect(hook(page,"composer.model")).toHaveText(`${names[harness]}, Parser Fast`);
};
const sentOnce=async(socket,count=1)=>{await expect.poll(()=>socket.sent(submit).length).toBe(count);return socket.sent(submit).at(-1).params};
const running=(socket,clientId,text,turnId="running")=>{
  const atMs=Date.now();
  socket.frame("turn/started",{threadId,turn:{id:turnId,status:"inProgress",startedAtMs:atMs,startedAt:Math.floor(atMs/1000),model,permissionProfile:"supervised",items:[
    {id:"user-"+turnId,type:"userMessage",clientId,content:[{type:"text",text}]}]}});
  socket.frame("trebell/submission/phase",{submissionId:"send-1",threadId,turnId,step:"turn",state:"done",atMs});
};

for(const harness of harnesses)test(`COMPOSER-HARNESS-01: a ${names[harness]} thread opens with its own composer, starts nothing, and its message goes in its own harness while Codex is the app's`,async({page})=>{
  const {socket,noSideEffects,lists,profile}=await watch(page,{harness});
  await composing(page,harness);
  expect(lists.filter(asked=>asked.harness!=="native")).toEqual([{harness,profile}]);
  await expect(hook(page,"composer.access")).toHaveAttribute("data-tb-access","supervised");
  await expect(hook(page,"composer.mode")).toHaveCount(["claude","cursor"].includes(harness)?1:0);
  await expect(hook(page,"composer.agent")).toHaveCount(0);
  expect(socket.sent(submit)).toHaveLength(0);
  await input(page).fill("Check the parser");await expect(send(page)).toHaveAttribute("data-tb-state","ready");
  await input(page).press("Enter");
  const params=await sentOnce(socket);
  expect(params).toMatchObject({target:{threadId},draft:{text:"Check the parser",attachments:[],contextChips:[]},harness,model,provider:null,
    permissionMode:"supervised",workspaceMode:"current",providerAgent:null,goal:null,followUp:null,startupProgress:true});
  expect(params.clientMessageId).toBeTruthy();expect(Object.hasOwn(params,"profile")).toBe(false);
  // The working line names what the harness really does as it starts, and a refusal gives the message back.
  const step=(state,startup)=>socket.frame("trebell/submission/phase",{submissionId:"send-1",threadId,step:"turn",state,atMs:Date.now(),...(startup?{detail:{startup}}:{})});
  step("running","launch");await expect(hook(page,"turn.working")).toContainText(`Starting ${names[harness]}`);
  step("running","load");await expect(hook(page,"turn.working")).toContainText("Loading the conversation");
  socket.frame("trebell/submission/failed",{submissionId:"send-1",threadId,reason:"refused",error:{code:"model-not-offered",message:"The model changed."},draft:params.draft});
  await expect(input(page)).toHaveValue("Check the parser");await expect(hook(page,"composer.note")).toContainText("The model changed.");
  expect(socket.sent("trebell/thread/view").map(call=>call.params)).toEqual([{threadId}]);
  expect(socket.sent(submit)).toHaveLength(1);noSideEffects();
});

test("COMPOSER-SEND-01, LEDGER-COMP-121: a Cursor message goes with Cursor's own saved options, and another model leaves them behind",async({page})=>{
  const {socket,noSideEffects,writes}=await watch(page);
  await composing(page);
  await expect(hook(page,"composer.thinking")).toHaveAttribute("data-tb-level","high");
  await expect(hook(page,"composer.speed")).toHaveAttribute("data-tb-speed","fast");
  await input(page).fill("Check the parser");await input(page).press("Enter");
  expect(await sentOnce(socket)).toMatchObject({harness:"cursor",model,thinking:"high",speed:"fast",modelOptions:{context:"1m",thinking:"false"},collaborationMode:"default"});
  socket.frame("trebell/submission/failed",{submissionId:"send-1",threadId,reason:"refused",error:{code:"error",message:"Try again."},draft:socket.sent(submit)[0].params.draft});
  await hook(page,"composer.model").click();
  await page.locator('[data-tb="composer.model.option"][data-tb-model="simple"]').click();
  await expect(hook(page,"composer.thinking")).toHaveCount(0);
  await expect(hook(page,"composer.speed")).toHaveCount(0);
  await expect(send(page)).toHaveAttribute("data-tb-state","ready");await input(page).press("Enter");
  expect(await sentOnce(socket,2)).toMatchObject({harness:"cursor",model:"simple",thinking:null,speed:null,modelOptions:{},provider:null});
  expect(writes).toEqual([]);noSideEffects();
});

test("WIRE-COEXIST-02: changing Cursor's effort leaves the identically named Native model alone",async({page})=>{
  const {settings,writes,noSideEffects,key}=await watch(page);
  await composing(page);
  await expect(hook(page,"composer.thinking")).toHaveAttribute("data-tb-level","high");
  await hook(page,"composer.thinking").click();
  await page.locator('[data-tb="composer.thinking.option"][data-tb-level="low"]').click();
  await expect.poll(()=>writes.length).toBe(1);
  expect(writes[0].changed).toEqual([key]);
  expect(writes[0].body.modelReasoningEfforts[key]).toBe("low");
  expect(settings.modelReasoningEfforts[`native:openai:${model}`]).toBe("low");
  noSideEffects();
});

const away={project:{path:"H:/work/parser",environmentId:"away"}};
for(const [name,options] of [
  ["no send grant",{grants:()=>undefined}],
  ["a malformed grant",{grants:()=>"cursor"}],
  ["a grant with a harness this window does not know",{grants:()=>["cursor","other"]}],
  ["a repeated harness",{grants:()=>["cursor","cursor"]}],
  ["a grant for other harnesses",{grants:()=>["native","claude"]}],
  ["a grant without the read of that harness",{grants:()=>["cursor","claude"],readers:()=>["cursor"]}],
  ["a hello without submit",{accepts:WITH_FEED}],
  ["a thread in another environment",{feed:away,read:thread=>({...thread,providerMeta:{...thread.providerMeta,environmentId:"away"}})}],
  ["a thread that never recorded where it runs while the app works elsewhere",{setup:()=>({...active,activeEnvironment:{id:"away",type:"ssh"}}),read:thread=>({...thread,providerMeta:{permissionProfile:"supervised"}})}],
  ["an archived thread",{feed:{archived:true},read:thread=>({...thread,archived:true})}],
])test(`WIRE-HELLO-01: ${name} leaves the thread open for reading only`,async({page})=>{
  const {socket,noSideEffects}=await watch(page,options);
  await expect.poll(()=>socket.sent("thread/turns/list").length).toBe(1);
  await expect(hook(page,"harness.relayThread")).toContainText("Cursor");
  await expect(hook(page,"empty.backToClassic")).toHaveAttribute("href","/");
  await expect(input(page)).toHaveCount(0);
  expect(socket.sent(submit)).toEqual([]);expect(socket.sent("turn/interrupt")).toEqual([]);noSideEffects();
});

test("COMPOSER-HARNESS-01: a thread from before Trebell kept its folder's environment is on this computer while the app is",async({page})=>{
  await watch(page,{read:thread=>({...thread,providerMeta:{permissionProfile:"supervised"}})});
  await composing(page);
});

test("WIRE-RESYNC-02: the composer keeps its draft and the keyboard through a drop, waits without a grant, and goes on when it is back",async({page})=>{
  let enabled=true;
  const {socket,noSideEffects}=await watch(page,{grants:()=>enabled?senders:undefined});
  await composing(page);await input(page).fill("Do not lose this");
  const field=await input(page).elementHandle();
  await socket.sockets.at(-1).close();
  await expect.poll(()=>socket.sent("trebell/thread/view").length).toBe(2);
  await expect(send(page)).toHaveAttribute("data-tb-state","ready");
  expect(await field.evaluate(node=>node===document.activeElement&&node.value)).toBe("Do not lose this");
  enabled=false;await socket.sockets.at(-1).close();
  await expect(hook(page,"harness.relayThread")).toContainText("Cursor");await expect(input(page)).toHaveCount(0);
  enabled=true;await socket.sockets.at(-1).close();
  await expect(input(page)).toHaveValue("Do not lose this");
  expect(socket.sent(submit)).toEqual([]);expect(socket.sent("turn/interrupt")).toEqual([]);noSideEffects();
});

test("COMPOSER-ACCESS-01: a level the harness will not run at says why and cannot be picked, and a thread left on it sends only once another one is",async({page})=>{
  const asked=[],full="Your organization's Claude Code settings turn Full access off.",auto="This project's Claude Code settings turn Auto off.";let given={full,auto};
  const {socket}=await watch(page,{harness:"claude",read:thread=>({...thread,providerMeta:{...thread.providerMeta,permissionProfile:"full"}}),limits:query=>{asked.push(query);return given}});
  const access=hook(page,"composer.access"),level=name=>page.locator(`[data-tb="composer.access.option"][data-tb-access="${name}"]`),note=page.locator('[data-tb="composer.note"][data-tb-kind="level-off"]');
  await expect(access).toHaveAttribute("data-tb-access","full");await expect(note).toHaveText(`${full} Pick another access level to send.`);expect(asked[0]).toEqual({harness:"claude",profile:"claude-default",cwd:"H:/work/parser"});
  await input(page).fill("Go on");await expect(send(page)).toHaveAttribute("data-tb-state","off");await input(page).press("Enter");expect(socket.sent(submit)).toEqual([]);
  // The setting is changed in an editor, and the person comes back.
  given={};await focusWindow(page);await expect(note).toHaveCount(0);await expect(send(page)).toHaveAttribute("data-tb-state","ready");given={full,auto};await focusWindow(page);await expect(note).toHaveCount(1);
  await access.click();await expect(hook(page,"composer.access.why")).toHaveText([auto,full]);await expect(level("auto")).toHaveAttribute("aria-disabled","true");for(const press of [()=>level("auto").click({force:true}),()=>level("auto").press("Enter")])await press();await expect(level("auto")).toBeVisible();await expect(access).toHaveAttribute("data-tb-access","full");
  await level("supervised").click();await expect(note).toHaveCount(0);await expect(send(page)).toHaveAttribute("data-tb-state","ready");await input(page).press("Enter");
  await expect.poll(()=>socket.sent(submit).map(({params})=>params.permissionMode)).toEqual(["supervised"]);
});

test("PRIN-NATIVE-01: what the app's own harness does holds up no other thread: a check that waits, fails or names another one leaves Send as it was",async({page})=>{
  let refresh=null;
  const {socket,noSideEffects,lists}=await watch(page,{setup:()=>refresh?.promise??active});
  await composing(page);await input(page).fill("Read again");
  refresh=Promise.withResolvers();
  const request=page.waitForRequest("**/api/bootstrap");await focusWindow(page);await request;
  try{
    await expect(send(page)).toHaveAttribute("data-tb-state","ready");
    await input(page).press("Enter");expect(await sentOnce(socket)).toMatchObject({harness:"cursor",target:{threadId}});
  }finally{refresh.resolve({...active,agentRuntime:"cursor",agentRuntimeInstanceId:"another"})}
  await expect(hook(page,"sidebar.harness")).toContainText("Cursor");
  expect(lists.filter(asked=>asked.harness==="cursor").every(asked=>asked.profile==="cursor-default")).toBe(true);
  noSideEffects();
});

test("COMPOSER-PICKS-01, LEDGER-COMP-126: Cursor's Plan mode and options are picked and sent as Cursor's own",async({page})=>{
  const {socket,writes,settings,noSideEffects,key}=await watch(page);
  await composing(page);
  const pick=id=>page.locator(`[data-tb="composer.modelOption"][data-tb-option="${id}"]`);
  await expect(pick("context")).toContainText("1M");
  await expect(pick("thinking")).toContainText("Off");
  await hook(page,"composer.mode").click();
  await option(page,"Plan").click();
  await pick("context").click();await option(page,"300K").click();
  await expect.poll(()=>writes.length).toBe(1);
  expect(writes[0]).toEqual({body:{modelOptionValues:{[key]:{context:"300k"}}},changed:[{model:key,option:"context"}]});
  await pick("thinking").click();await option(page,"Default").click();
  await expect.poll(()=>writes.length).toBe(2);
  expect(writes[1]).toEqual({body:{modelOptionValues:{}},changed:[{model:key,option:"thinking"}]});
  expect(settings.modelOptionValues[key]).toEqual({context:"300k"});
  await input(page).fill("Plan the parser changes");await input(page).press("Enter");
  const params=await sentOnce(socket);
  expect(params).toMatchObject({target:{threadId},harness:"cursor",model,provider:null,collaborationMode:"plan",draft:{text:"Plan the parser changes"}});
  expect(params.modelOptions).toEqual({context:"300k"});noSideEffects();
});

test("COMPOSER-PICKS-01: a thread keeps its own Plan mode and agent across a reload, and an agent that is gone is not sent",async({page})=>{
  let agents=["reviewer","writer"];
  const read=thread=>({...thread,agent:"reviewer",settings:{collaborationMode:{mode:"plan",settings:{model}}}});
  const {socket,noSideEffects}=await watch(page,{harness:"claude",read,models:({harness})=>listOf(harness,{inventory:{agents}})});
  await composing(page,"claude");
  await expect(hook(page,"composer.mode")).toHaveText("Mode Plan");await expect(hook(page,"composer.agent")).toHaveText("Agent reviewer");
  await page.reload();
  await expect(hook(page,"composer.mode")).toHaveText("Mode Plan");await expect(hook(page,"composer.agent")).toHaveText("Agent reviewer");
  await hook(page,"composer.mode").click();await option(page,"Default").click();
  await hook(page,"composer.agent").click();await option(page,"writer").click();
  await input(page).fill("Go on");await input(page).press("Enter");
  expect(await sentOnce(socket)).toMatchObject({harness:"claude",collaborationMode:"default",providerAgent:"writer"});
  agents=["writer"];await page.reload();
  await expect(hook(page,"composer.agent")).toHaveText("Agent Default");
  await input(page).fill("Once more");await expect(send(page)).toHaveAttribute("data-tb-state","ready");await input(page).press("Enter");
  expect(await sentOnce(socket,2)).toMatchObject({collaborationMode:"plan",providerAgent:null});noSideEffects();
});

for(const [harness,mode] of [["claude","steer"],["muse","steer"],["grok","steer"],["antigravity","steer"],["cursor","queue"]])test(`COMPOSER-FOLLOW-01: during a ${names[harness]} turn a message is ${mode==="steer"?"steered, as the setting says":"queued, since the harness cannot take it into the turn, and its Send now is off and says why"}`,async({page})=>{
  const rows=[],row=text=>({id:"row-"+text,clientMessageId:"queued-"+text,input:[{type:"text",text,textElements:[]}]});
  const {socket,noSideEffects}=await watch(page,{harness,queue:()=>rows});
  await composing(page,harness);await input(page).fill("First");await input(page).press("Enter");
  const {clientMessageId}=await sentOnce(socket);running(socket,clientMessageId,"First");
  await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-turn-id","running");
  await expect(hook(page,"turn.meta")).toContainText(names[harness]);
  await input(page).fill("And the docs");
  await expect(send(page)).toHaveAttribute("data-tb-mode",mode);await expect(send(page)).toHaveAttribute("data-tb-state","ready");
  await input(page).press("Enter");
  expect(await sentOnce(socket,2)).toMatchObject({harness,target:{threadId},followUp:mode,draft:{text:"And the docs"}});
  // Queued messages of any harness show in the same list. Only one that can join a running turn goes now.
  rows.push(row("docs"));socket.frame("thread/queue/changed",{threadId});
  const queued=hook(page,"queue.item");await expect(queued).toContainText("docs");
  const sendNow=hook(queued,"queue.sendNow");
  if(mode==="steer"){await expect(sendNow).toBeEnabled();await expect(sendNow).not.toHaveAttribute("title")}
  else{
    // Off, it says why, and neither a click nor its key sends anything.
    await expect(sendNow).toBeDisabled();
    await expect(sendNow).toHaveAttribute("title",`${names[harness]} cannot take a message into its running turn. Send now works once the turn ends.`);
    await sendNow.click({force:true});await input(page).press("Control+Shift+Enter");
    for(const method of ["turn/steer","thread/queue/start","thread/queue/delete"])expect(socket.sent(method),method).toEqual([]);
  }
  await expect(hook(queued,"queue.edit")).toBeEnabled();
  expect(socket.sent("turn/interrupt")).toEqual([]);noSideEffects();
});

test("COMPOSER-HARNESS-01, WIRE-CLAUDE-01: a model, level or speed picked while Claude Code works goes to the turn that runs, as the note line and the turn's own line say, and one picked at rest goes with the next message alone",async({page})=>{
  let changed=true;const {socket}=await watch(page,{harness:"claude",answer:method=>method==="thread/settings/update"?{thread:{id:threadId},changed}:undefined}),told=()=>socket.sent("thread/settings/update").map(({params})=>params),note=hook(page,"composer.note");
  const pick=async(picker,choice)=>{await hook(page,"composer."+picker).click();await page.locator(`[data-tb="composer.${picker}.option"]`).filter({hasText:choice}).first().click()};
  await composing(page,"claude");await pick("thinking","Low");await expect(hook(page,"composer.thinking")).toHaveAttribute("data-tb-level","low");expect(told()).toEqual([]);await expect(note).toHaveCount(0);
  await input(page).fill("First");await input(page).press("Enter");const {clientMessageId}=await sentOnce(socket);running(socket,clientMessageId,"First");await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-turn-id","running");
  await pick("thinking","High");await expect(note).toHaveText("Claude Code has it, and uses it with your next message at the latest.");await pick("speed","Standard");await pick("model","Simple");await expect(note).toHaveText("Claude Code goes on with it from its next step.");
  await expect.poll(told).toEqual([{threadId,effort:"high"},{threadId,serviceTier:null},{threadId,model:"simple",modelLabel:"Simple",effort:null,serviceTier:null}]);
  socket.frame("trebell/turn/phase",{threadId,turnId:"running",phase:{kind:"working",startedAtMs:Date.now()},model:"simple",modelLabel:"Simple"});await expect(hook(page,"turn.meta")).toContainText("Claude Code, Simple");
  // One it does not take waits for the next message.
  changed=false;await pick("model","Parser Fast");await expect(note).toHaveText("This turn goes on as it is. Your next message uses it.");await input(page).fill("And the docs");await input(page).press("Enter");expect(await sentOnce(socket,2)).toMatchObject({followUp:"steer"});
});

for(const phase of ["waiting","failed"])test(`CONV-STOP-01: Stop ends exactly the running turn, once, while the setup check is ${phase}`,async({page})=>{
  let refresh=null;
  const {socket,noSideEffects}=await watch(page,{setup:()=>refresh?.promise??active});
  await composing(page);await input(page).fill("Read this");await input(page).press("Enter");
  const {clientMessageId}=await sentOnce(socket);running(socket,clientMessageId,"Read this","mine");
  await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-turn-id","mine");
  refresh=Promise.withResolvers();const requested=page.waitForRequest("**/api/bootstrap");
  await focusWindow(page);await requested;
  try{
    if(phase==="failed"){
      const response=page.waitForResponse("**/api/bootstrap");refresh.resolve({});await response;
      await expect(hook(page,"turn.stop")).toBeVisible();
    }
    const stop=hook(page,"turn.stop");await expect(stop).toBeEnabled();await stop.dblclick();
    await expect.poll(()=>socket.sent("turn/interrupt").map(call=>call.params)).toEqual([{threadId,turnId:"mine"}]);
    expect(socket.sent("trebell/submission/cancel")).toEqual([]);expect(socket.sent(submit)).toHaveLength(1);noSideEffects();
  }finally{refresh.resolve(active)}
});

for(const gesture of ["Space","mouse"])test(`COMPONENT-PRESS-01: releasing ${gesture} over a refused message cannot send it without its file`,async({page})=>{
  const {socket}=await watch(page);
  const file={name:"review.txt",path:"H:/fixture/review.txt",size:4,mime:"text/plain"};
  await page.route("**/api/attachments/blob",route=>route.fulfill({json:file}));
  await composing(page);
  await page.locator('[data-tb="composer"] input[type="file"]').setInputFiles({name:file.name,mimeType:file.mime,buffer:Buffer.from("data")});
  await expect(hook(page,"composer.chip")).toHaveAttribute("data-tb-state","attached");
  const text="Read the attached review";
  await input(page).fill(text);await expect(send(page)).toHaveAttribute("data-tb-state","ready");
  await input(page).press("Enter");
  const {draft}=await sentOnce(socket);expect(draft.attachments).toEqual([file]);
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
  await send(page).press("Space");
  expect((await sentOnce(socket,2)).draft).toEqual({...draft,attachments:[]});
});

test("COMPOSER-ACCESS-01: the last turn's read-only level wins over both saved defaults and a broader thread record",async({page})=>{
  const previous={id:"review-start",status:"completed",model,permissionProfile:"read-only",items:[
    {id:"user-review-start",type:"userMessage",content:[{type:"text",text:"Explain"}]},
    {id:"assistant-review-start",type:"agentMessage",text:"Ready."},
  ]};
  const {socket,noSideEffects}=await watch(page,{history:[previous]});
  await composing(page);await expect(hook(page,"composer.access")).toHaveAttribute("data-tb-access","read-only");
  await input(page).fill("Review that again");await expect(send(page)).toHaveAttribute("data-tb-state","ready");await input(page).press("Enter");
  expect(await sentOnce(socket)).toMatchObject({target:{threadId},harness:"cursor",permissionMode:"read-only",followUp:null});noSideEffects();
});

const commands=[{name:"review",description:"Review the changes\n on this branch"},{name:"compact",description:"Claude's own"},{name:"release-notes",description:null}];
test("COMPOSER-SLASH-01, LEDGER-COMP-66, LEDGER-COMP-71: Claude Code's / menu offers Trebell's commands, then its own once each, and each does what it says",async({page})=>{
  const {socket}=await watch(page,{harness:"claude",models:({harness})=>listOf(harness,{inventory:{commands}}),answer:method=>method==="thread/compact/start"?{}:undefined});
  const item=name=>page.locator(`[data-tb="composer.menu.item"][data-tb-command="${name}"]`),items=()=>hook(page,"composer.menu.item").evaluateAll(all=>all.map(one=>one.dataset.tbCommand));
  await composing(page,"claude");await page.keyboard.type("/");
  await expect.poll(items).toEqual(["compact","plan","model","palette","new","usage","review","release-notes"]);
  await expect(item("review")).toContainText("Review the changes on this branch");
  await expect(item("compact")).toContainText("Compact the thread's context");
  await expect(item("model")).toContainText("Choose the model");
  await page.keyboard.type("rev");await expect.poll(items).toEqual(["review"]);
  // Enter completes the word, the rest is its argument, and the next Enter sends it as it stands.
  await page.keyboard.press("Enter");await expect(input(page)).toHaveValue("/review ");await expect(hook(page,"composer.menu")).toHaveCount(0);
  await page.keyboard.type("the parser");expect(socket.sent(submit)).toEqual([]);await page.keyboard.press("Enter");
  expect(await sentOnce(socket)).toMatchObject({harness:"claude",draft:{text:"/review the parser"}});
  socket.frame("trebell/submission/failed",{submissionId:"send-1",threadId,reason:"cancelled",error:{code:"cancelled",message:""},draft:{text:"",attachments:[],contextChips:[]}});
  await input(page).fill("");await page.keyboard.type("/release-notes");await page.keyboard.press("Enter");
  expect(await sentOnce(socket,2)).toMatchObject({draft:{text:"/release-notes"}});
  socket.frame("trebell/submission/failed",{submissionId:"send-1",threadId,reason:"cancelled",error:{code:"cancelled",message:""},draft:{text:"",attachments:[],contextChips:[]}});
  await input(page).fill("");await page.keyboard.type("/plan add tests");await page.keyboard.press("Enter");
  await expect(hook(page,"composer.mode")).toHaveText("Mode Plan");await expect(input(page)).toHaveValue("add tests");
  await input(page).fill("");await page.keyboard.type("/model");await page.keyboard.press("Enter");
  await expect(page.locator('[data-tb="composer.model.option"][aria-checked="true"]')).toBeFocused();await page.keyboard.press("Escape");
  await input(page).fill("");await input(page).focus();await page.keyboard.type("/compact");await page.keyboard.press("Enter");
  await expect.poll(()=>socket.sent("thread/compact/start").map(call=>call.params.threadId)).toEqual([threadId]);
  expect(socket.sent(submit)).toHaveLength(2);
});

test("COMPOSER-FOLLOW-01 f: a command of the agent's typed during a turn is queued, to run as a turn of its own, though other messages go into the turn, and its Send now says so",async({page})=>{
  const rows=[],row=text=>({id:"row-"+text.length,clientMessageId:"queued-"+text.length,input:[{type:"text",text,textElements:[]}]});
  const {socket}=await watch(page,{harness:"claude",queue:()=>rows,models:({harness})=>listOf(harness,{inventory:{commands:["review"]}})});
  await composing(page,"claude");await input(page).fill("First");await input(page).press("Enter");const {clientMessageId}=await sentOnce(socket);running(socket,clientMessageId,"First");
  await input(page).fill("Look at the docs");await expect(send(page)).toHaveAttribute("data-tb-mode","steer");
  await input(page).fill("/review the parser");await expect(send(page)).toHaveAttribute("data-tb-mode","queue");await expect(send(page)).toHaveText("Queue");
  await input(page).press("Escape");await send(page).click();expect(await sentOnce(socket,2)).toMatchObject({followUp:"queue",draft:{text:"/review the parser"}});
  rows.push(row("/review the parser"),row("And the docs"));socket.frame("thread/queue/changed",{threadId});
  const queued=hook(page,"queue.item");await expect(queued).toHaveCount(2);const [command,words]=[hook(queued.first(),"queue.sendNow"),hook(queued.last(),"queue.sendNow")];
  await expect(command).toHaveAttribute("title","/review runs as a turn of its own, once this one ends.");await expect(command).toBeDisabled();await expect(words).toBeEnabled();await expect(words).not.toHaveAttribute("title");
  await input(page).press("Control+Shift+Enter");expect(socket.sent("thread/queue/delete")).toEqual([]);
});

test("COMPOSER-SLASH-01, LEDGER-COMP-79: a session's own commands take the place of the harness's list as they come, and Compact is there in a Cursor thread too",async({page})=>{
  const {socket}=await watch(page,{models:({harness})=>listOf(harness,{inventory:{commands:["old"]}}),answer:method=>method==="thread/compact/start"?{}:undefined});
  const items=()=>hook(page,"composer.menu.item").evaluateAll(all=>all.map(one=>one.dataset.tbCommand));
  await composing(page);await page.keyboard.type("/");
  await expect.poll(items).toEqual(["compact","plan","model","palette","new","usage","old"]);
  socket.frame("thread/providerMetadata/updated",{threadId,type:"available_commands_update",update:{commands:[{name:"deploy",description:"Ship it"}]}});
  await expect.poll(items).toEqual(["compact","plan","model","palette","new","usage","deploy"]);
  await page.keyboard.type("compact");await page.keyboard.press("Enter");
  await expect.poll(()=>socket.sent("thread/compact/start").map(call=>call.params.threadId)).toEqual([threadId]);expect(socket.sent(submit)).toEqual([]);
});

test("COMPOSER-MODEL-01, LEDGER-COMP-75: a list that comes late reaches the open composer, which keeps its model and what was typed, and only that harness is asked again",async({page})=>{
  let listed=listOf("antigravity",{models:["stand-in"],defaultModel:"stand-in",metadata:{agentRuntime:"antigravity",provider:"antigravity",models:[{id:"stand-in",name:"Stand-in"}]}});
  const {socket,lists}=await watch(page,{harness:"antigravity",models:()=>listed});
  await expect(hook(page,"composer.note")).toContainText(`${model} is no longer offered`);
  await input(page).fill("Keep this");
  listed=listOf("antigravity");
  const asked=()=>lists.filter(item=>item.harness==="antigravity").length,before=asked();
  socket.frame("agentRuntime/models/updated",{runtime:"claude"});
  socket.frame("agentRuntime/models/updated",{runtime:"antigravity"});
  await expect(hook(page,"composer.model")).toHaveText("Antigravity, Parser Fast");
  await expect(hook(page,"composer.note")).toHaveCount(0);await expect(input(page)).toHaveValue("Keep this");
  expect(asked()).toBe(before+1);
});

const accounts=[{id:"claude-default",name:"Personal",continues:["work"]},{id:"work",name:"Work",continues:["claude-default"]},{id:"client",name:"Client folder"}];
test("COMPOSER-HARNESS-03: a switch that would end Claude Code's background work asks first, with the keyboard on the no, and only a yes switches",async({page})=>{
  const work=["npm run dev"],{socket}=await watch(page,{harness:"claude",choices:[{harness:"native",profiles:[]},{harness:"claude",profiles:accounts}],answer:(method,params)=>{
    if(method!=="thread/runtimeInstance/set")return undefined;if(!params.endWork)throw rpcError("Claude Code still runs npm run dev in the background. Switching the profile ends it.",-31001,{backgroundWork:work});return {thread:storedThread(threadId)};
  }}),asked=hook(page,"dialog.endsWork"),sent=()=>socket.sent("thread/runtimeInstance/set").map(call=>call.params);
  await composing(page,"claude");await input(page).fill("Keep my words");const pick=async()=>{await hook(page,"composer.profile").click();await option(page,"Work").click();await expect(asked).toBeVisible()};
  await pick();await expect(asked).toContainText("Claude Code still runs npm run dev in the background. Switching to Work ends it.");await expect(asked.getByRole("button")).toHaveText(["Keep it running","Switch and end it"]);await expect(hook(asked,"dialog.cancel")).toBeFocused();
  await page.keyboard.press("Escape");await expect(asked).toHaveCount(0);await expect(input(page)).toHaveValue("Keep my words");await expect(hook(page,"composer.note")).toHaveCount(0);expect(sent()).toEqual([{threadId,instanceId:"work"}]);
  work.push("Review the parser");await pick();await expect(asked).toContainText("Claude Code still runs 2 things in the background: npm run dev, Review the parser. Switching to Work ends them.");await hook(asked,"dialog.cancel").click();await expect(asked).toHaveCount(0);
  await pick();await hook(asked,"dialog.confirm").click();await expect(asked).toHaveCount(0);await expect.poll(sent).toEqual([{threadId,instanceId:"work"},{threadId,instanceId:"work"},{threadId,instanceId:"work"},{threadId,instanceId:"work",endWork:true}]);
});
test("COMPOSER-HARNESS-03, LEDGER-COMP-91: a Claude Code thread goes on in another account that shares its folder, and a refusal keeps the thread, the draft and the reason",async({page})=>{
  let refuse=true;
  const {socket,lists}=await watch(page,{harness:"claude",choices:[{harness:"native",profiles:[]},{harness:"claude",profiles:accounts}],answer:method=>{
    if(method!=="thread/runtimeInstance/set")return undefined;
    if(refuse)throw rpcError("Sign in to the selected Claude profile before switching this thread.");
    return {thread:storedThread(threadId)};
  }});
  await composing(page,"claude");await input(page).fill("Keep my words");
  const account=hook(page,"composer.profile");await expect(account).toContainText("Personal");
  await account.click();await expect(page.getByRole("menuitemradio")).toHaveText(["Personal","Work"]);
  await option(page,"Work").click();
  await expect(hook(page,"composer.note")).toHaveText("Could not switch to Work. Sign in to the selected Claude profile before switching this thread.");
  await expect(account).toContainText("Personal");await expect(input(page)).toHaveValue("Keep my words");
  refuse=false;await account.click();await option(page,"Work").click();
  socket.frame("thread/runtimeInstance/updated",{threadId,runtimeInstanceId:"work",thread:{}});
  await expect(account).toContainText("Work");await expect(hook(page,"composer.note")).toHaveCount(0);
  expect(socket.sent("thread/runtimeInstance/set").map(call=>call.params)).toEqual([{threadId,instanceId:"work"},{threadId,instanceId:"work"}]);
  await expect.poll(()=>lists.filter(asked=>asked.harness==="claude").map(asked=>asked.profile)).toEqual(["claude-default","work"]);
});

// ---- A new thread
const home={path:"/next/",projects:[{id:"parser",name:"Parser tools",path:"H:/work/parser",environmentId:null,effectiveSettings:{}}]};
const picker=page=>hook(page,"start.harnessPicker"),starts=(page,harness,profile)=>page.locator(`[data-tb="start.harness"][data-tb-harness="${harness}"]${profile?`[data-tb-profile="${profile}"]`:""}`);
test("COMPOSER-EFFORT-01 e, f, g, COMPOSER-ACCESS-01 f: Claude Code's levels over a limit say whose it is, None and Ultracode go with the message, and Auto says that the model asks for every step and is sent all the same",async({page})=>{
  const why="Your organization's Claude Code settings stop at High.",row={id:model,name:"Parser Fast",reasoningEfforts:["none","high","xhigh","max"],asksInAuto:true,modelOptions:[{id:"ultracode",label:"Ultracode",type:"boolean",defaultValue:"false"}]};
  const {socket}=await watch(page,{harness:"claude",efforts:{[model]:{max:"high",why}},settings:{modelReasoningEfforts:{[`claude:openai:${model}`]:"max"},modelOptionValues:{[`claude:openai:${model}`]:{}},modelServiceTiers:{}},models:({harness})=>listOf(harness,{metadata:{agentRuntime:harness,provider:harness,models:[row,{id:"simple",name:"Simple",reasoningEfforts:["high"]}]}})});
  await composing(page,"claude");const thinking=hook(page,"composer.thinking"),level=name=>page.locator(`[data-tb="composer.thinking.option"][data-tb-level="${name}"]`);await expect(thinking).toHaveAttribute("data-tb-level","high");
  await thinking.click();await expect(hook(page,"composer.thinking.why")).toHaveText([why,why]);for(const [name,off] of [["none",null],["high",null],["xhigh","true"],["max","true"]])off?await expect(level(name)).toHaveAttribute("aria-disabled",off):await expect(level(name)).not.toHaveAttribute("aria-disabled");
  await level("max").click({force:true});await expect(thinking).toHaveAttribute("data-tb-level","high");await level("none").click();await expect(thinking).toHaveText("Thinking None");
  await page.locator('[data-tb="composer.modelOption"][data-tb-option="ultracode"]').click();await option(page,"On").click();
  await hook(page,"composer.access").click();await expect(hook(page,"composer.access.autoNote")).toHaveText("Claude Code asks for every step with this model.");await page.locator('[data-tb="composer.access.option"][data-tb-access="auto"]').click();await expect(hook(page,"composer.note")).toHaveCount(0);
  await input(page).fill("Which year is it?");await expect(send(page)).toHaveAttribute("data-tb-state","ready");await input(page).press("Enter");expect(await sentOnce(socket)).toMatchObject({thinking:"none",modelOptions:{ultracode:"true"},permissionMode:"auto"});
  await hook(page,"composer.model").click();await page.locator('[data-tb="composer.model.option"][data-tb-model="simple"]').click();await hook(page,"composer.access").click();await expect(hook(page,"composer.access.option").first()).toBeVisible();await expect(hook(page,"composer.access.autoNote")).toHaveCount(0);
});

test("COMPOSER-ACCESS-01: a new thread asks for the levels of the harness, the account and the folder it would start in",async({page})=>{
  const asked=[],full="This project's Claude Code settings turn Full access off.",note=page.locator('[data-tb="composer.note"][data-tb-kind="level-off"]');
  await watch(page,{...home,harness:"claude",choices:[{harness:"native",profiles:[]},{harness:"claude",profiles:accounts}],limits:query=>{asked.push(query);return {full}}});
  await expect(picker(page)).toContainText("Trebell Native");await expect(hook(page,"composer.access")).toHaveAttribute("data-tb-access","full");await expect(note).toHaveCount(0);expect(asked).toEqual([]);
  await picker(page).click();await starts(page,"claude","work").click();await expect(note).toHaveText(`${full} Pick another access level to send.`);expect(asked).toEqual([{harness:"claude",profile:"work",cwd:"H:/work/parser"}]);
});
test("COMPOSER-HARNESS-02, PRIN-NATIVE-01: a new thread starts in the harness and account picked for it, which the next one remembers, and the app's own harness stays as it was",async({page})=>{
  const choices=[{harness:"native",profiles:[]},{harness:"claude",profiles:accounts},{harness:"opencode",profiles:profilesOf("opencode")}];
  const {socket,lists,requests,noSideEffects}=await watch(page,{...home,harness:"claude",choices});
  await expect(picker(page)).toContainText("Trebell Native");await expect(input(page)).toBeFocused();
  await input(page).fill("Fix the offsets");
  await picker(page).click();
  await expect(hook(page,"start.harness")).toHaveText(["Trebell Native","Claude CodePersonal","Claude CodeWork","Claude CodeClient folder","OpenCode"]);
  await starts(page,"claude","work").click();
  await expect(picker(page)).toContainText("Claude Code, Work");await expect(input(page)).toBeFocused();await expect(input(page)).toHaveValue("Fix the offsets");
  await expect(hook(page,"composer.model")).toHaveText("Claude Code, Parser Fast");
  expect(lists.filter(asked=>asked.harness==="claude")).toEqual([{harness:"claude",profile:"work"}]);
  await hook(page,"composer.mode").click();await option(page,"Plan").click();
  await input(page).press("Enter");
  const params=await sentOnce(socket);
  expect(params).toMatchObject({target:{project:{path:"H:/work/parser",environmentId:null}},harness:"claude",profile:"work",model,provider:null,permissionMode:"full",collaborationMode:"plan",startupProgress:true,draft:{text:"Fix the offsets"}});
  // Until the thread exists the start screen shows the message and what the harness does with it.
  const waiting=hook(page,"start.sending"),line=hook(waiting,"turn.working"),step=(name,state,startup)=>socket.frame("trebell/submission/phase",{submissionId:"send-1",threadId:null,step:name,state,atMs:Date.now(),...(startup?{detail:{startup}}:{})});
  step("thread","running","launch");await expect(line).toContainText("Starting Claude Code");
  await expect(line).toContainText("Claude Code, Parser Fast, Full access");await expect(waiting.locator('[data-tb-kind="userMessage"]')).toContainText("Fix the offsets");
  step("thread","running","create");await expect(line).toContainText("Starting a new session");
  await expect(picker(page)).toHaveCount(0);
  socket.frame("trebell/submission/failed",{submissionId:"send-1",threadId:null,reason:"refused",error:{code:"thread-not-started",message:"Claude Code is not signed in."},draft:params.draft});
  await expect(input(page)).toHaveValue("Fix the offsets");await expect(hook(page,"composer.note")).toContainText("Claude Code is not signed in.");await expect(waiting).toHaveCount(0);
  await expect(picker(page)).toContainText("Claude Code, Work");
  const before=lists.length;await page.reload();await expect(picker(page)).toContainText("Claude Code, Work");await expect(hook(page,"composer.model")).toHaveText("Claude Code, Parser Fast");
  expect(lists.slice(before),"only the remembered account's list is read, not Native's nor another account's").toEqual([{harness:"claude",profile:"work"}]);
  await picker(page).click();await starts(page,"native").click();await expect(hook(page,"composer.mode")).toHaveCount(0);
  expect(requests.filter(req=>req.includes("agent-runtimes"))).toEqual([]);noSideEffects();
});

test("COMPOSER-HARNESS-02: a first new thread takes the app's own harness, and a harness that cannot run says why and keeps the draft",async({page})=>{
  const {socket}=await watch(page,{...home,setup:()=>({...active,agentRuntime:"opencode",agentRuntimeInstanceId:"opencode-default"}),
    models:({harness})=>harness==="muse"?{agentRuntime:"muse",ready:false,models:[],error:"Muse Code is not installed."}:listOf(harness,{inventory:{agents:["build","plan"]}})});
  await expect(picker(page)).toContainText("OpenCode");await expect(hook(page,"composer.agent")).toHaveText("Agent Default");
  await input(page).fill("Read this");await hook(page,"composer.agent").click();await option(page,"plan").click();
  await picker(page).click();await starts(page,"muse").click();
  await expect(hook(page,"composer.note")).toContainText("Could not load the models of Muse Code. Muse Code is not installed.");
  await expect(send(page)).toHaveAttribute("data-tb-state","off");await input(page).press("Enter");await expect(input(page)).toHaveValue("Read this");
  expect(socket.sent(submit)).toEqual([]);
  // The agent picked for OpenCode was OpenCode's.
  await picker(page).click();await starts(page,"opencode").click();await expect(hook(page,"composer.agent")).toHaveText("Agent Default");
  await input(page).press("Enter");expect(await sentOnce(socket)).toMatchObject({harness:"opencode",providerAgent:null,draft:{text:"Read this"}});
});

const rowOf=(page,id)=>page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${id}"]`);
test("COMPOSER-HARNESS-02, COMPOSER-SLASH-01, LEDGER-COMP-63, LEDGER-COMP-66: a new chat in Claude Code offers the commands and agents Claude Code reported, each command on one line with its whole description in its tooltip, also after a reload, and so does a thread opened then",async({page})=>{
  const long="Use this skill whenever you are about to create any chart, graph, plot, dashboard or data visualization, in any output medium. Read it before you write the first line of it.";
  await watch(page,{...home,harness:"claude",setup:()=>({...active,agentRuntime:"claude",agentRuntimeInstanceId:"claude-default"}),
    models:({harness})=>listOf(harness,harness==="claude"?{inventory:{commands:[{name:"dataviz",description:long},{name:"review",description:"Review the changes on this branch"}],agents:["reviewer"]}}:{})});
  const items=hook(page,"composer.menu.item"),dataviz=page.locator('[data-tb="composer.menu.item"][data-tb-command="dataviz"]');
  const offers=async()=>{
    await expect(hook(page,"composer.model")).toHaveText("Claude Code, Parser Fast");await input(page).focus();await page.keyboard.type("/");
    await expect(dataviz).toContainText("Use this skill whenever");await expect(dataviz.locator("[title]")).toHaveAttribute("title",long);
    expect(new Set(await items.evaluateAll(all=>all.map(item=>item.offsetHeight))).size,"every command's row is as high as the next").toBe(1);
    await input(page).fill("");await hook(page,"composer.agent").click();await expect(page.getByRole("menuitemradio")).toHaveText(["Default","reviewer"]);await page.keyboard.press("Escape");
  };
  await offers();await page.reload();await offers();
  await rowOf(page,threadId).click();await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id",threadId);await offers();
});

test("COMPOSER-PICKS-01, LEDGER-COMP-75: a thread shows the model it runs on and goes on with it, not with the one its harness was last sent",async({page})=>{
  const {socket}=await watch(page,{...home,setup:()=>({...active,agentRuntime:"cursor",agentRuntimeInstanceId:"cursor-default"}),read:thread=>({...thread,model:"simple"})});
  await expect(hook(page,"composer.model")).toHaveText("Cursor, Parser Fast");await input(page).fill("Start here");await input(page).press("Enter");
  const first=await sentOnce(socket);expect(first.model).toBe(model);
  socket.frame("trebell/submission/failed",{submissionId:"send-1",threadId:null,reason:"error",error:{code:"error",message:"Try again."},draft:first.draft});await expect(input(page)).toHaveValue("Start here");
  await rowOf(page,threadId).click();await expect(hook(page,"composer.model")).toHaveText("Cursor, Simple");
  await input(page).fill("Go on");await expect(send(page)).toHaveAttribute("data-tb-state","ready");await input(page).press("Enter");
  expect(await sentOnce(socket,2)).toMatchObject({target:{threadId},harness:"cursor",model:"simple"});
});

test("COMPOSER-DRAFT-01, PRIN-NATIVE-01, LEDGER-COMP-86: a draft and its file stay in the thread or the new chat they were typed in while another harness's thread opens, and are there on the way back",async({page})=>{
  const port=storedThread("port",{runtime:"claude",runtimeInstanceId:"claude-default",model,providerMeta:{runtimeInstanceId:"claude-default",environmentId:null,permissionProfile:"supervised"}});
  const list=standInFeed([feedRecord(threadId,{harness:"cursor",runtimeInstanceId:"cursor-default",title:"Review parser"}),feedRecord("port",{harness:"claude",runtimeInstanceId:"claude-default",title:"Port parser"})]);
  const {requests}=await watch(page,{...home,answer:(method,params)=>method==="trebell/threads/list"?list.list(params):method==="trebell/thread/view"&&params.threadId==="port"?{thread:port,turnsBackwardsCursor:null,itemsBackwardsCursor:null}:undefined});
  await page.route(/\/api\/attachments\/blob$/,route=>route.fulfill({json:{path:"H:/home/attachments/1761500000000-ab12cd34-log.txt",name:"log.txt",size:3,mime:"text/plain"}}));
  const shows=async(text,files=[])=>{await expect(input(page)).toHaveValue(text);await expect(hook(page,"composer.chip")).toHaveCount(files.length);for(const name of files)await expect(hook(page,"composer.chip")).toContainText(name)};
  await input(page).fill("A new chat's draft");await rowOf(page,threadId).click();await composing(page);await shows("");
  await input(page).fill("Check the offsets");await page.locator('[data-tb="composer"] input[type="file"]').setInputFiles([{name:"log.txt",mimeType:"text/plain",buffer:Buffer.from("log")}]);await expect(hook(page,"composer.chip")).toHaveAttribute("data-tb-state","attached");
  await rowOf(page,"port").click();await expect(hook(page,"composer.model")).toHaveText("Claude Code, Parser Fast");await shows("");await input(page).fill("Port it");
  await rowOf(page,threadId).click();await expect(hook(page,"composer.model")).toHaveText("Cursor, Parser Fast");await shows("Check the offsets",["log.txt"]);
  await hook(page,"sidebar.newThread").click();await shows("A new chat's draft");await rowOf(page,"port").click();await shows("Port it");
  // Nothing of it chose a harness for the app.
  expect(requests.filter(request=>request.includes("agent-runtimes"))).toEqual([]);expect(requests.filter(request=>request.startsWith("POST ")&&!/settings|attachments/.test(request))).toEqual([]);
});

test("COMPOSER-HARNESS-02: a harness picked while another one's models still load shows its own alone, also once the late list lands, and the message goes with its model",async({page})=>{
  const late=Promise.withResolvers();
  const {socket,lists}=await watch(page,{...home,setup:()=>({...active,agentRuntime:"opencode",agentRuntimeInstanceId:"opencode-default"}),models:async({harness})=>{
    if(harness!=="opencode")return listOf(harness);
    await late.promise;
    return listOf("opencode",{models:["late-model"],defaultModel:"late-model",metadata:{agentRuntime:"opencode",provider:"opencode",models:[{id:"late-model",name:"Late Model"}]}});
  }});
  try{
    await expect(picker(page)).toContainText("OpenCode");
    await expect.poll(()=>lists.some(asked=>asked.harness==="opencode")).toBe(true);
    await input(page).fill("Read this");
    await picker(page).click();await starts(page,"claude").click();
    await expect(hook(page,"composer.model")).toHaveText("Claude Code, Parser Fast");
  }finally{late.resolve()}
  await page.waitForTimeout(300);
  await expect(hook(page,"composer.model")).toHaveText("Claude Code, Parser Fast");
  await expect(send(page)).toHaveAttribute("data-tb-state","ready");await input(page).press("Enter");
  expect(await sentOnce(socket)).toMatchObject({harness:"claude",model,draft:{text:"Read this"}});
});
