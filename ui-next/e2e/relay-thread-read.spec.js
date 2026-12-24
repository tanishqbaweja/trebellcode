import { test, expect } from "@playwright/test";
import { agentStandIn, feedRecord, rpcError, standInFeed, storedThread, WITH_FEED } from "./agent-stand-in.js";
import { hook } from "./helpers.js";
import { routeNativeModels } from "./relay-bridge.js";

// SIDEBAR-OPEN-01 and WIRE-RESUME-01. An existing conversation can be watched while a different harness is selected.
// The read-only route must not start a session, change the selection or lend the thread a Native composer.
const names={claude:"Claude Code",cursor:"Cursor",grok:"Grok Build",opencode:"OpenCode",antigravity:"Antigravity",muse:"Muse Code"};
const row=(page,id)=>page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${id}"]`);
const item=(page,id)=>page.locator(`[data-tb="turn.item"][data-tb-item-id="${id}"]`);
const message=(id,text)=>({type:"userMessage",id,content:[{type:"text",text}]});
const before={type:"textSegment",id:"intro",phase:"commentary",text:"Checking the folder.",reply:{itemId:"assistant-run",offset:0},superseded:null};
const question=message("ask","Which files changed?");
const reason={type:"reasoning",id:"why",content:["Check the working tree."],summary:[]};
const firstOutput="parser.js\n",more="tests.js\n";
const words={type:"textSegment",id:"answer",phase:null,text:"Two",reply:null,superseded:null};
const history=id=>({id:"older-"+id,status:"completed",items:[message("previous","What is this project?"),{type:"agentMessage",id:"previous-answer",text:`Project ${id}.`}]});

async function watch(page,{owner="claude",advertised=()=>Object.keys(names),features=WITH_FEED,view,outgoing}={}){
  const records=Object.keys(names).map(harness=>feedRecord(harness,{harness,title:names[harness],run:harness===owner?"working":"idle"}));
  const feed=standInFeed([...records,feedRecord("native"),feedRecord("codex",{harness:"codex"}),feedRecord("newer",{harness:"other"})]);
  const now=Date.now(),clock=now-3500;
  const call={id:"files",type:"commandExecution",command:"git diff --name-only",status:"inProgress",aggregatedOutput:firstOutput,startedAtMs:clock};
  const turn={id:"run",status:"inProgress",startedAtMs:now-4500,model:"demo",permissionProfile:"read-only",items:[question,reason,before,call,words]};
  let current=turn;
  const calls=[];
  page.on("request",request=>{if(request.method()==="POST"&&/\/api\/(agent-runtimes|settings)$/.test(request.url()))calls.push(request.url())});
  const socket=await agentStandIn(page,{features:features.length===1?features:[...features,"submit"],relayThreads:advertised,outgoing,answer:(method,params)=>{
    const id=params.threadId;
    if(method==="trebell/threads/list")return feed.list(params);
    if(method==="thread/list")return {data:records.map(({id,harness})=>storedThread(id,{runtime:harness})),nextCursor:null};
    if(method==="trebell/thread/seen")return {ok:true};
    if(method==="trebell/thread/view"){
      const answer={thread:storedThread(id,{runtime:id}),...(owner===id?{liveTurn:current}:{})};
      return view?view(id,answer):answer;
    }
    if(method==="thread/resume"&&id==="native")return {thread:storedThread(id)};
    if(method==="thread/turns/list")return {data:[...(id===owner?[current]:[]),history(id)],nextCursor:null};
    if(method==="thread/queue/list")return {data:[],nextCursor:null};
  }});
  await routeNativeModels(page);
  await page.goto(`/next/thread/${owner}`);
  await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
  const check=()=>{
    expect(calls).toEqual([]);
    for(const method of ["thread/start","turn/start","trebell/turn/submit","turn/interrupt","thread/queue/list","thread/resume"]){
      expect(socket.sent(method).filter(r=>r.params.threadId!=="native"),method).toEqual([]);
    }
  };
  return {socket,turn,call,clock,check,update:value=>{current=value}};
}

for(const [owner,name] of Object.entries(names))test(`SIDEBAR-OPEN-01: ${name} shows its live work in order without starting the harness`,async({page})=>{
  const {socket,turn,call,clock,check}=await watch(page,{owner});
  const viewer=hook(page,"thread");
  await expect(viewer).toHaveAttribute("data-tb-thread-id",owner);
  await expect(item(page,"previous-answer")).toHaveText(`Project ${owner}.`);
  await expect(hook(page,"composer.input")).toHaveCount(0);
  await expect(hook(page,"turn.meta").last()).toContainText(name);
  await expect(hook(page,"turn.meta").last()).toContainText("Read only");
  await expect(hook(viewer,"harness.relayThread")).toContainText(name);
  await expect(hook(viewer,"empty.backToClassic")).toHaveText("Back to classic");
  await expect(hook(viewer,"empty.backToClassic")).toHaveAttribute("href","/");
  await expect(hook(viewer,"harness.switchNative")).toHaveCount(0);
  await expect(hook(page,"reasoning.line")).toHaveText(reason.content[0]);
  await expect(item(page,"intro")).toHaveText(before.text);
  await expect(hook(page,"step.clock")).toHaveAttribute("data-tb-clock",String(clock));
  await expect(hook(page,"step.tail")).toHaveText("parser.js");
  await expect(item(page,"answer")).toHaveText(words.text);
  const live=hook(page,"turn.live");
  await expect(live).toHaveAttribute("data-tb-step-id",call.id);
  await expect(live).toContainText(call.command);
  const ids=()=>page.locator('[data-tb="turn.item"][data-tb-turn-id="run"]').evaluateAll(rows=>rows.map(row=>row.dataset.tbItemId));
  expect(await ids()).toEqual(["ask","why","intro","files","answer"]);
  const shape={threadId:owner,turnId:turn.id};
  socket.frame("item/commandExecution/outputDelta",{...shape,itemId:call.id,offset:firstOutput.length,delta:more});
  socket.frame("item/agentMessage/delta",{...shape,itemId:words.id,offset:words.text.length,delta:" files changed."});
  await expect(hook(page,"step.tail")).toHaveJSProperty("textContent","parser.js\ntests.js");
  await expect(item(page,"answer")).toHaveText("Two files changed.");
  expect(await ids()).toEqual(["ask","why","intro","files","answer"]);
  const second={id:"check",type:"commandExecution",command:"npm test",status:"inProgress",aggregatedOutput:""};
  socket.frame("item/started",{...shape,item:second,startedAtMs:Date.now()});
  await expect(live).toHaveAttribute("data-tb-step-id",second.id);
  await expect(live).toHaveAttribute("data-tb-more","1");
  socket.frame("item/completed",{...shape,item:{...second,status:"completed"},completedAtMs:Date.now()});
  await expect(live).toHaveAttribute("data-tb-step-id",call.id);
  await expect(live).toHaveAttribute("data-tb-more","0");
  expect(socket.sent("trebell/thread/view").map(r=>r.params)).toEqual([{threadId:owner}]);
  check();
});

test("CONV-HISTORY-01: a long thread of another harness opens on its newest page of turns and loads the older ones as the person scrolls up, starting no session",async({page})=>{
  const turns=Array.from({length:45},(_,index)=>({id:`turn-${index+1}`,status:"completed",itemsView:"full",items:[message(`ask-${index+1}`,`Question ${index+1}`),{type:"agentMessage",id:`answer-${index+1}`,text:`Answer ${index+1}`}]}));
  const feed=standInFeed([feedRecord("long",{harness:"opencode",title:"A long thread"})]);
  const socket=await agentStandIn(page,{relayThreads:()=>["opencode"],answer:(method,params)=>{
    if(method==="trebell/threads/list")return feed.list(params);
    if(method==="trebell/thread/view")return {thread:storedThread("long",{runtime:"opencode"})};
    if(method==="thread/turns/list"){
      const end=params.cursor?Number(params.cursor):turns.length,start=Math.max(0,end-params.limit);
      return {data:turns.slice(start,end).reverse(),nextCursor:start?String(start):null};
    }
    if(method==="trebell/thread/seen")return {ok:true};
  }});
  await routeNativeModels(page);
  await page.goto("/next/thread/long");
  await expect(item(page,"answer-45")).toBeInViewport();
  const pages=()=>socket.sent("thread/turns/list").map(request=>request.params);
  expect(pages()).toEqual([{threadId:"long",limit:20,sortDirection:"desc",itemsView:"full"}]);
  await expect(hook(page,"history.loadEarlier")).toHaveText("Load earlier messages");
  await hook(page,"conv.scroller").hover();
  await expect(async()=>{await page.mouse.wheel(0,-4000);await expect(item(page,"ask-1")).toBeInViewport({timeout:300})}).toPass({timeout:20_000});
  await expect(hook(page,"history.more")).toHaveCount(0);
  expect(pages().map(params=>params.cursor??null)).toEqual([null,"25","5"]);
  for(const method of ["thread/resume","thread/start","turn/start"])expect(socket.sent(method),method).toEqual([]);
});

for(const force of [false,true])test(`CONV-MSG-01: ${force?"Force stop":"Stop"} replaces only the steer marker with the relay's words, folded and after reload`,async({page})=>{
  const drafts=force?{"thread:claude":{text:"My own draft",files:[],chips:[]}}:{};
  await page.addInitScript(drafts=>{
    if(!localStorage.getItem("trebell-next:drafts"))localStorage.setItem("trebell-next:drafts",JSON.stringify({drafts}));
  },drafts);
  const {socket,turn,call,check,update}=await watch(page,{view:(_id,answer)=>answer.liveTurn?.status==="cancelled"?{thread:answer.thread}:answer});
  await expect(item(page,call.id)).toBeVisible();
  const file={type:"mention",path:"H:/attachments/1-log.txt",name:"log.txt"};
  const steer={...message("steer-7","Also run the tests"),clientId:force?"another-window":null};
  steer.content.push(file);
  const path={threadId:"claude",turnId:turn.id};
  const notSent=force?"Not sent: the follow-up was still waiting behind a command.":"Not sent: Claude Code had not taken this message in when the turn was stopped.";
  const notify=()=>socket.frame("item/notSent",{...path,itemId:steer.id,notSent});
  socket.frame("item/completed",{...path,item:steer,completedAtMs:Date.now()});
  const bubble=item(page,steer.id),line=page.locator(`[data-tb="turn.working"][data-tb-turn-id="${turn.id}"]`);
  await expect(bubble).toHaveAttribute("data-tb-state","steered");
  await expect(hook(bubble,"message.steered")).toHaveText("Sent during the turn");
  const key=await bubble.getAttribute("data-tb-row-id");
  const marked=async()=>{
    await expect(bubble).toHaveAttribute("data-tb-state","notSent");
    await expect(bubble).toHaveAttribute("data-tb-row-id",key);
    await expect(hook(bubble,"message.notSent")).toBeVisible();
    await expect(hook(bubble,"message.notSent")).toHaveJSProperty("textContent",notSent);
    await expect(hook(bubble,"message.steered")).toHaveCount(0);
    await expect(bubble).toContainText("Also run the tests");
    await expect(hook(bubble,"message.file").locator("[title]")).toHaveAttribute("title",file.path);
    await expect(item(page,question.id)).toHaveAttribute("data-tb-state","sent");
    await expect(hook(page,"composer.input")).toHaveCount(0);
  };
  const items=[question,reason,before,{...call,status:"completed"},{...words,phase:"commentary"}];
  const stopped={...turn,status:"cancelled",durationMs:5000,items:[...items,steer]};
  const saved={...stopped,items:[...items,{...steer,notSent}]};
  if(!force){notify();await marked()}
  socket.frame("turn/completed",{threadId:path.threadId,turn:force?stopped:saved});
  await expect(line).toHaveAttribute("data-tb-outcome","stopped");
  await line.click();
  await expect(line).toHaveAttribute("aria-expanded","false");
  if(force){
    await expect(bubble).toHaveAttribute("data-tb-state","steered");
    notify();
  }
  await marked();
  update(saved);
  await page.reload();
  await marked();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem("trebell-next:drafts")).drafts)).toEqual(drafts);
  check();
});

test("CONV-MSG-01: a wake turn keeps its first steer after the command, with the relay's note live, folded and after reload",async({page})=>{
  const {socket,turn,call,check,update}=await watch(page,{view:(_id,answer)=>answer.liveTurn?.status==="cancelled"?{thread:answer.thread}:answer});
  await expect(item(page,call.id)).toBeVisible();
  const threadId="claude",wake={id:"wake",status:"inProgress",startedAtMs:Date.now(),items:[]};
  const path={threadId,turnId:wake.id};
  const tool={...call,id:"wake-command",startedAtMs:wake.startedAtMs};
  const steer={...message("steer-wake","Check the log too"),clientId:"other-window"};
  const notSent="Not sent: the harness stopped before it read the follow-up.";
  socket.frame("turn/completed",{threadId,turn:{...turn,status:"completed",items:[question,reason,before,{...call,status:"completed"},{...words,phase:"final"}]}});
  socket.frame("turn/started",{threadId,turn:wake});
  socket.frame("item/started",{...path,item:tool,startedAtMs:tool.startedAtMs});
  await expect(item(page,tool.id)).toBeVisible();
  const line=page.locator('[data-tb="turn.working"][data-tb-turn-id="wake"]'),bubble=item(page,steer.id);
  const lineKey=await line.getAttribute("data-tb-row-id");
  const order=()=>page.locator('[data-tb-turn-id="wake"]:is([data-tb="turn.working"],[data-tb="turn.item"])').evaluateAll(rows=>rows.map(row=>row.dataset.tbItemId??row.dataset.tb));
  socket.frame("item/completed",{...path,item:steer,completedAtMs:Date.now()});
  await expect(bubble).toBeVisible();
  expect(await order()).toEqual(["turn.working",tool.id,steer.id]);
  await expect(bubble).toHaveAttribute("data-tb-state","steered");
  await expect(hook(bubble,"message.steered")).toHaveText("Sent during the turn");
  const marked=async folded=>{
    await expect(bubble).toHaveAttribute("data-tb-state","notSent");
    await expect(hook(bubble,"message.notSent")).toHaveJSProperty("textContent",notSent);
    await expect(hook(bubble,"message.steered")).toHaveCount(0);
    await expect(line).toHaveAttribute("data-tb-row-id",lineKey);
    expect(await order()).toEqual(folded?["turn.working",steer.id]:["turn.working",tool.id,steer.id]);
    await expect(hook(page,"composer.input")).toHaveCount(0);
  };
  socket.frame("item/notSent",{...path,itemId:steer.id,notSent});
  await marked(false);
  const saved={...wake,status:"cancelled",durationMs:3000,items:[{...tool,status:"completed"},{...steer,notSent}]};
  socket.frame("turn/completed",{threadId,turn:saved});
  await expect(line).toHaveAttribute("data-tb-outcome","stopped");
  await line.click();
  await expect(line).toHaveAttribute("aria-expanded","false");
  await marked(true);
  update(saved);
  await page.reload();
  await marked(false);
  check();
});

test("WIRE-RESYNC-02: a relay thread catches up after a drop, and a second server without that view gets no session start",async({page})=>{
  let allowed=["claude"];
  const {socket,turn,call,check,update}=await watch(page,{advertised:()=>allowed});
  await expect(item(page,"answer")).toHaveText("Two");
  const open={...words,text:"Two files"};
  update({...turn,items:[question,reason,before,{...call,aggregatedOutput:firstOutput+more},open]});
  await socket.sockets[0].close();
  await expect(item(page,"answer")).toHaveText(open.text);
  await expect(hook(page,"step.tail")).toHaveJSProperty("textContent","parser.js\ntests.js");
  expect(socket.sent("trebell/thread/view")).toHaveLength(2);
  socket.frame("item/agentMessage/delta",{threadId:"claude",turnId:"run",itemId:"answer",offset:open.text.length,delta:" changed."});
  await expect(item(page,"answer")).toHaveText("Two files changed.");
  allowed=[];
  await socket.sockets.at(-1).close();
  await expect.poll(()=>socket.sent("trebell/threads/list").length).toBe(3);
  await expect(hook(page,"harness.otherThread")).toContainText("Claude Code");
  await expect(hook(page,"conv")).toHaveCount(0);
  expect(socket.sent("trebell/thread/view")).toHaveLength(2);
  check();
});

for(const restored of [true,false])test(`WIRE-RESYNC-02: selecting the shown row offline keeps its place while the next hello is held, support ${restored?"restored":"omitted"}`,async({page})=>{
  const now=Date.now(),hello=Promise.withResolvers(),id="muse";
  await page.clock.install({time:now});
  const feed=standInFeed([feedRecord(id,{harness:id})]);
  const data=Array.from({length:20},(_,i)=>({id:`saved-${i}`,status:"completed",items:[
    message(`ask-${i}`,`Question ${i}`),{type:"agentMessage",id:`reply-${i}`,text:`Answer ${i}.`},
  ]}));
  let first=true;
  const socket=await agentStandIn(page,{relayThreads:()=>first?[id]:hello.promise,answer:(method,params)=>{
    if(method==="trebell/threads/list")return feed.list(params);
    if(method==="trebell/thread/view")return {thread:storedThread(id,{runtime:id})};
    if(method==="thread/turns/list")return {data,nextCursor:null};
  }});
  await routeNativeModels(page);
  await page.goto(`/next/thread/${id}`);
  const shell=hook(page,"layout.shell"),scroller=hook(page,"conv.scroller"),mark=item(page,"ask-6");
  await expect(item(page,"reply-0")).toHaveText("Answer 0.");
  await scroller.hover();await page.mouse.wheel(0,-700);
  await expect.poll(()=>scroller.evaluate(el=>el.scrollHeight-el.scrollTop-el.clientHeight)).toBeGreaterThan(650);
  await expect(mark).toBeInViewport();
  const at=await mark.boundingBox(),original=await scroller.elementHandle();
  const stillReading=async()=>{
    expect(await original.evaluate(el=>el.isConnected),"the same conversation stays mounted").toBe(true);
    await expect.poll(async()=>Math.abs((await mark.boundingBox()).y-at.y)).toBeLessThanOrEqual(1);
  };
  first=false;feed.change(id,{title:"List refreshed"});
  // Pause the reconnect timer so this is a press during the drop, not a race against the next connection.
  await page.clock.pauseAt(new Date(now+60000));
  try{
    await socket.sockets[0].close();
    await expect(shell).toHaveAttribute("data-tb-connection","dropped");
    await row(page,id).press("Enter");
    await page.clock.runFor(550);
    await expect(shell).toHaveAttribute("data-tb-connection","hello");
    await page.clock.resume();
    await stillReading();
    expect(socket.sent("trebell/thread/view")).toHaveLength(1);
    expect(socket.sent("thread/turns/list")).toHaveLength(1);
  }finally{hello.resolve(restored?[id]:undefined)}
  await expect(hook(page,"header.title")).toHaveText("List refreshed");
  if(restored)await stillReading();
  else{
    await expect(hook(page,"harness.otherThread")).toContainText("Muse Code");
    await expect(hook(page,"conv")).toHaveCount(0);
  }
  expect(socket.sent("trebell/thread/view")).toHaveLength(restored?2:1);
  expect(socket.sent("thread/turns/list")).toHaveLength(restored?2:1);
  for(const method of ["thread/read","thread/resume","thread/start","turn/start"])expect(socket.sent(method),method).toEqual([]);
});

test("SIDEBAR-OPEN-01: an older list without a runtime gains Native controls only after a safe record read",async({page})=>{
  const id="unconfirmed",held=Promise.withResolvers(),saved=storedThread(id,{name:"Check ownership"});
  const socket=await agentStandIn(page,{features:["timeline"],answer:async(method,params)=>{
    if(method==="thread/list")return {data:[{...saved,runtime:undefined},storedThread("explicit")],nextCursor:null};
    if(method==="thread/read"){await held.promise;return {thread:saved}}
    if(method==="thread/resume")return {thread:saved};
    if(method==="thread/turns/list")return {data:[history(id)],nextCursor:null};
    if(method==="thread/section/move")return {thread:{...saved,runtime:undefined,section:{id:params.sectionId}}};
  }});
  await page.route(/\/api\/thread-meta$/,route=>route.fulfill({json:{ok:true}}));
  await routeNativeModels(page);
  await page.goto(`/next/thread/${id}`);
  const title=hook(page,"header.title");
  const actions=async thread=>{
    await row(page,thread).press("Shift+F10");
    await expect(hook(page,"sidebar.menu")).toHaveAttribute("data-tb-thread-id",thread);
    const items=await hook(page,"sidebar.menu.item").evaluateAll(rows=>rows.map(el=>el.dataset.tbAction));
    await page.keyboard.press("Escape");return items;
  };
  try{
    await expect.poll(()=>socket.sent("thread/read").map(r=>r.params)).toEqual([{threadId:id,includeTurns:false}]);
    await expect(title).toBeDisabled();
    expect(await actions(id)).toEqual(["copyId"]);
    await page.keyboard.press("Control+Shift+s");
    for(const method of ["thread/section/move","thread/resume","thread/turns/list"])expect(socket.sent(method),method).toEqual([]);
  }finally{held.resolve()}
  await expect(item(page,"previous-answer")).toHaveText(`Project ${id}.`);
  await expect(title).toBeEnabled();
  await title.click();await expect(hook(page,"header.titleEdit")).toBeFocused();await page.keyboard.press("Escape");
  const native=await actions("explicit");
  expect(native).toContain("settle");expect(await actions(id)).toEqual(native);
  await page.keyboard.press("Control+Shift+s");
  await expect.poll(()=>socket.sent("thread/section/move").map(r=>r.params)).toEqual([{threadId:id,sectionId:"Settled",beforeThreadId:null}]);
  await expect(title).toBeEnabled();
  expect(socket.sent("thread/read")).toHaveLength(1);
  expect(socket.sent("thread/resume").map(r=>r.params)).toEqual([{threadId:id,excludeTurns:true}]);
  expect(socket.sent("trebell/thread/view")).toEqual([]);
});

test("SIDEBAR-OPEN-01 b,c: a refused view retries the right thread and a delayed view cannot replace a Native draft",async({page})=>{
  const held=Promise.withResolvers();let attempts=0;
  const {socket,check}=await watch(page,{view:(id,answer)=>{
    if(id==="claude"&&!attempts++)throw rpcError("The transcript could not be read");
    return id==="muse"?held.promise.then(()=>answer):answer;
  }});
  try{
    await expect(hook(page,"lane.openFailed")).toContainText("The transcript could not be read");
    await hook(page,"lane.retry").click();await expect(item(page,"intro")).toHaveText(before.text);
    await row(page,"native").click();await hook(page,"composer.input").fill("Check the parser later");
    await row(page,"muse").click();await expect.poll(()=>socket.sent("trebell/thread/view").length).toBe(3);
    await row(page,"native").click();await expect(hook(page,"composer.input")).toHaveValue("Check the parser later");
  }finally{held.resolve()}
  await expect.poll(()=>socket.sent("thread/turns/list").some(r=>r.params.threadId==="muse")).toBe(true);
  await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id","native");
  await expect(hook(page,"composer.input")).toHaveValue("Check the parser later");
  check();
});

test("SIDEBAR-OPEN-01: the keyboard opens a viewer, not a send target, and an approval stays with its step",async({page})=>{
  const replies=[],held=Promise.withResolvers();let opens=0;
  const {socket,check}=await watch(page,{
    outgoing:frame=>{if(!frame.method)replies.push(frame)},
    view:async(id,answer)=>{if(id==="claude"&&opens++)await held.promise;return answer},
  });
  await expect(item(page,"answer")).toHaveText("Two");
  await row(page,"native").press("Enter");
  const input=hook(page,"composer.input");
  await input.fill("Leave this alone");
  try{
    await row(page,"claude").press("Enter");
    await expect.poll(()=>socket.sent("trebell/thread/view").length).toBe(2);
    await expect(page.locator('[data-tb-area="conversation"]')).toBeFocused();
    await expect(input).toHaveCount(0);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Enter");
    socket.sockets[0].send(JSON.stringify({id:"review",method:"item/tool/requestApproval",params:{threadId:"claude",itemId:"files",command:"git diff --name-only"}}));
    await expect(hook(page,"turn.request")).toHaveCount(1);
  }finally{held.resolve()}
  const card=hook(hook(page,"conv"),"turn.request");
  await expect(card).toHaveAttribute("data-tb-turn-id","run");
  await expect(hook(page,"request.waitingIn")).toHaveCount(0);
  await card.locator('[data-tb-decision="decline"]').press("Enter");
  await expect.poll(()=>replies).toEqual([{id:"review",result:{decision:"decline"}}]);
  await expect(card).toHaveAttribute("data-tb-state","answered");
  await page.goBack();await expect(input).toHaveValue("Leave this alone");
  check();
});

test("WIRE-RESUME-01: an unlisted owner comes from a safe record, then a held stretch and an item gap share the same row",async({page})=>{
  const threadId="archived",runtime="cursor",thread=storedThread(threadId,{runtime}),empty={...words,text:""};
  const turn={id:"reading",status:"inProgress",items:[question,empty]};
  const socket=await agentStandIn(page,{relayThreads:()=>[runtime],answer:(method,params)=>{
    if(method==="trebell/threads/list")return {threads:[],seq:1,nextCursor:null};
    if(method==="thread/read")return {thread};
    if(method==="trebell/thread/view")return {thread,liveTurn:turn};
    if(method==="thread/turns/list")return {data:[turn],nextCursor:null};
    if(method==="trebell/item/read")return {item:{...words,text:"Two files"},open:true,turnStatus:"inProgress"};
  }});
  await routeNativeModels(page);
  await page.goto(`/next/thread/${threadId}`);
  await expect(hook(page,"turn.meta")).toHaveText("Cursor");
  expect(socket.sent("thread/read").map(r=>r.params)).toEqual([{threadId,includeTurns:false}]);
  await socket.sockets[0].close();
  await expect.poll(()=>socket.sent("thread/turns/list").length).toBe(2);
  await expect(item(page,"answer")).toHaveCount(0);
  const ids={threadId,turnId:turn.id,itemId:words.id};
  socket.frame("item/agentMessage/delta",{...ids,offset:4,delta:"files"});
  await expect(item(page,"answer")).toHaveText("Two files");
  expect(socket.sent("trebell/item/read").map(r=>r.params)).toEqual([ids]);
  expect(socket.sent("trebell/thread/view")).toHaveLength(2);
  expect(socket.sent("thread/resume")).toEqual([]);
});

for(const [label,owner,advertised,features] of [
  ["a malformed list","claude","claude",WITH_FEED],
  ["a mixed list","claude",["claude","other"],WITH_FEED],
  ["a different relay owner","claude",["muse"],WITH_FEED],
  ["an older timeline-only hello","claude",undefined,["timeline"]],
  ["a server without stream identity","claude",["claude"],WITH_FEED.filter(f=>f!=="streamIdentity")],
  ["a Codex record of a server that runs no Codex","codex",["claude"],WITH_FEED],
  ["an unknown harness","newer",["other"],WITH_FEED],
])test(`WIRE-HELLO-01: ${label} never opens a relay session`,async({page})=>{
  const {socket,check}=await watch(page,{owner,features,advertised:()=>advertised});
  await expect(hook(page,"harness.otherThread")).toBeVisible();
  expect(socket.sent("trebell/thread/view")).toEqual([]);
  expect(socket.sent("thread/turns/list")).toEqual([]);
  check();
});
