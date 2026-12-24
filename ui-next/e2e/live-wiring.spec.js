import { test, expect } from "@playwright/test";
import { hook } from "./helpers.js";
import { agentStandIn, feedRecord, rpcError, standInFeed, storedThread, WITH_FEED } from "./agent-stand-in.js";
import { NATIVE_CATALOG, routeNativeModels } from "./relay-bridge.js";

// The app's own socket and a thread's sends on it (U1-11): the agent socket of the app's page opens on the e2e server's own relay
// (DECISIONS, U1-8 repair question); and on the app's thread route, with a stand-in for the agent socket (agent-stand-in.js), a thread of
// another harness whose address the page loaded, or Back brought, for which the window shows and reads no thread (PRIN-NATIVE-01); a
// thread's address, of which nothing is read until the list, or the thread's own record read without its turns, names its harness
// (DECISIONS, U1-11 review); Trebell Native's model list, read again as another thread opens while it failed (COMPOSER-SEND-01); and
// what a send does that the real relay cannot be made to do on cue: each send's client id is new across page loads (WIRE-SUBMIT-01;
// DECISIONS, S1-10a repair question), a submit the drop left unanswered is sent again after the reconnect (WIRE-SUBMIT-01 j), and a
// submission the reconnect reads back as unknown takes its message away and gives its draft back with the note that its turn may still
// start (WIRE-SUBMIT-05; DECISIONS, U1-9 and R1-5 repair questions). The live turns on the real relay are live-turn.spec.js's.

const THREAD="th-41";
const SUBMIT_FEATURES=[...WITH_FEED,"submit"];
const input=page=>hook(page,"composer.input");
const sendButton=page=>hook(page,"composer.send");
const sending=page=>page.locator('[data-tb="turn.item"][data-tb-kind="userMessage"][data-tb-state="sending"]');
const CLIENT_ID=/^c-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** A stored turn of the thread, as a page of whole turns gives it: the person's message and a reply. */
const storedTurn=(id,at)=>({
  id,status:"completed",startedAt:Math.floor(at/1000),startedAtMs:at,completedAt:Math.floor(at/1000)+4,durationMs:4_000,error:null,model:"gpt-5.6",permissionProfile:"supervised",itemsView:"full",
  items:[{type:"userMessage",id:`user-${id}`,clientId:null,content:[{type:"text",text:`Question ${id}`}]},{type:"agentMessage",id:`assistant-${id}`,text:`Answer ${id}.`}],
});
const TURNS=[storedTurn("tu-3",Date.now()-60_000),storedTurn("tu-2",Date.now()-120_000),storedTurn("tu-1",Date.now()-180_000)];

/** The stand-in's answers for the app's thread route: the feed, the thread's resume and its newest turns, and what a test adds. */
function threadAnswers(more={}){
  const feed=standInFeed([feedRecord(THREAD,{title:"Fix the parser's offsets"})]);
  const thread=storedThread(THREAD,{name:"Fix the parser's offsets",model:"gpt-5.6",providerMeta:{modelProvider:"agentrouter",permissionProfile:"supervised",projectless:false}});
  return (method,params,sent)=>{
    if(more[method])return more[method](params,sent);
    if(method==="trebell/threads/list")return feed.list(params);
    if(method==="thread/resume")return {thread,turnsBackwardsCursor:null,itemsBackwardsCursor:null};
    if(method==="thread/turns/list")return {data:TURNS,nextCursor:null};
    return undefined;
  };
}

async function openThread(page,answer){
  const socket=await agentStandIn(page,{features:SUBMIT_FEATURES,answer});
  await routeNativeModels(page);
  await page.goto(`/next/thread/${THREAD}`);
  await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
  await expect(page.locator('[data-tb="turn.item"][data-tb-kind="userMessage"]')).toHaveCount(3);
  return socket;
}
async function send(page,text){
  await input(page).fill(text);
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","ready");
  await input(page).press("Enter");
}
/** Sends a frame on the page's newest socket. */
const frame=(socket,method,params)=>socket.sockets.at(-1).send(JSON.stringify({method,params}));

test("WIRE-SOCKET-01 a (DECISIONS, U1-8 repair question): in the e2e environment the app's own agent socket opens on the server's relay, says hello and is ready",async({page})=>{
  const answers=[];
  page.on("websocket",socket=>{
    if(!socket.url().endsWith("/api/agent/ws"))return;
    socket.on("framereceived",frame=>{try{const message=JSON.parse(String(frame.payload));if(message.result?.protocol!==undefined)answers.push(message.result)}catch{}});
  });
  await page.goto("/next/");
  await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready",{timeout:15_000});
  expect(answers,"the relay answered the hello").toHaveLength(1);
  expect(answers[0].protocol).toBe(1);
  expect(answers[0].features).toEqual(expect.arrayContaining(["timeline","streamIdentity","segments","phases","submit","itemRead"]));
  // The sidebar's list is the relay's: an empty Trebell home has no thread.
  await expect(hook(page,"sidebar.empty")).toBeVisible();
});

test("PRIN-NATIVE-01, SIDEBAR-OPEN-01: a Claude Code thread's address shows the lane's note and the window shows no thread, whether the page loaded the address before the list named its harness or Back brought it after a Native thread, so a reconnect reads nothing",async({page})=>{
  const feed=standInFeed([feedRecord("th-claude",{harness:"claude",title:"Port the parser"}),feedRecord("th-native",{title:"Fix the offsets"})]);
  // The first list answers once the thread's screen has drawn, so the screen draws before the window knows the thread's harness.
  let lists=0;
  const socket=await agentStandIn(page,{features:SUBMIT_FEATURES,answer:(method,params)=>{
    if(method==="trebell/threads/list")return new Promise(resolve=>setTimeout(()=>resolve(feed.list(params)),lists++===0?1_500:0));
    if(method==="thread/resume")return {thread:storedThread(params.threadId,{runtime:params.threadId==="th-claude"?"claude":"native"}),turnsBackwardsCursor:null,itemsBackwardsCursor:null};
    if(method==="thread/turns/list")return {data:[],nextCursor:null};
    return undefined;
  }});
  const note=page.locator('[data-tb="empty"][data-tb-kind="other-harness"]');
  /** Drops the page's socket and waits for the reconnect to read the list again: it reads no thread. */
  const reconnectReadsNoThread=async()=>{
    socket.clear();
    const opened=socket.sockets.length;
    await socket.sockets.at(-1).close();
    await expect.poll(()=>socket.sockets.length,{timeout:15_000}).toBe(opened+1);
    await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
    await expect.poll(()=>socket.sent("trebell/threads/list").length,{message:"the reconnect reads the list again"}).toBeGreaterThan(0);
    await page.waitForTimeout(500);
    expect(socket.sent("thread/resume")).toEqual([]);
    expect(socket.sent("thread/turns/list")).toEqual([]);
  };
  await page.goto("/next/thread/th-claude");
  await expect(note).toContainText("Claude Code");
  await expect(hook(page,"composer.input")).toHaveCount(0);
  // Nothing was read for the address, as the window waited for the list to name the thread's harness (DECISIONS, U1-11 review), and
  // from the note on nothing is read for it.
  expect(socket.sent("thread/resume")).toEqual([]);
  expect(socket.sent("thread/turns/list")).toEqual([]);
  await reconnectReadsNoThread();
  await expect(note).toContainText("Claude Code");
  // A Native thread opened from the list, then Back to the note: the window shows no thread again.
  await page.locator('[data-tb="sidebar.row"][data-tb-thread-id="th-native"]').click();
  await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id","th-native");
  await expect.poll(()=>socket.sent("thread/resume").map(request=>request.params.threadId)).toEqual(["th-native"]);
  await page.goBack();
  await expect(note).toContainText("Claude Code");
  await reconnectReadsNoThread();
});

test("PRIN-NATIVE-01 d (DECISIONS, U1-11 review): a Claude Code thread's address loaded while the list is slow, and again after a reload, sends no thread/resume and no page read for it, which would start its session: the thread's screen waits for the list to name its harness",async({page})=>{
  const feed=standInFeed([feedRecord("th-claude",{harness:"claude",title:"Port the parser"})]);
  // Each read of the list waits until the test lets it answer, so the thread's screen draws on a ready socket before its harness is known.
  const lists=[];
  const socket=await agentStandIn(page,{features:SUBMIT_FEATURES,answer:(method,params)=>{
    if(method==="trebell/threads/list")return new Promise(resolve=>lists.push(()=>resolve(feed.list(params))));
    if(method==="thread/resume")return {thread:storedThread(params.threadId,{runtime:"claude"}),turnsBackwardsCursor:null,itemsBackwardsCursor:null};
    if(method==="thread/turns/list")return {data:[],nextCursor:null};
    return undefined;
  }});
  const note=page.locator('[data-tb="empty"][data-tb-kind="other-harness"]');
  for(const load of ["the address","a reload on its note"]){
    if(load==="the address")await page.goto("/next/thread/th-claude");
    else await page.reload();
    await expect(hook(page,"layout.shell"),load).toHaveAttribute("data-tb-connection","ready");
    await expect.poll(()=>lists.length,{message:`${load}: the list is asked for`}).toBe(1);
    // The socket is ready and the list is held, so a read of the address would have gone out by now.
    await page.waitForTimeout(500);
    expect(socket.sent("thread/resume"),`${load}: no resume while the list is held`).toEqual([]);
    expect(socket.sent("thread/turns/list"),`${load}: no page while the list is held`).toEqual([]);
    await expect(hook(page,"thread"),`${load}: the thread's screen, opening`).toHaveAttribute("data-tb-thread-id","th-claude");
    lists.shift()();
    await expect(note,load).toContainText("Claude Code");
    await page.waitForTimeout(500);
  }
  expect(socket.sent("thread/resume"),"no resume of the Claude Code thread").toEqual([]);
  expect(socket.sent("thread/turns/list"),"no page of it").toEqual([]);
  expect(socket.sent("thread/read"),"the list named its harness, so its record was not read").toEqual([]);
  expect(socket.sent("trebell/threads/list")).toHaveLength(2);
});

test("PRIN-NATIVE-01 (DECISIONS, U1-11 review): a thread the list leaves out is known by its own record, read without its turns: a Claude Code one shows the lane's note with nothing more read, and a Native one opens with its resume and its newest page once its record names it",async({page})=>{
  const feed=standInFeed([feedRecord("th-listed",{title:"Fix the offsets"})]);
  const runtimes={"th-claude":"claude","th-archived":"native"};
  const socket=await agentStandIn(page,{features:SUBMIT_FEATURES,answer:(method,params)=>{
    if(method==="trebell/threads/list")return feed.list(params);
    if(method==="thread/read")return {thread:storedThread(params.threadId,{runtime:runtimes[params.threadId]})};
    if(method==="thread/resume")return {thread:storedThread(params.threadId,{runtime:runtimes[params.threadId]}),turnsBackwardsCursor:null,itemsBackwardsCursor:null};
    if(method==="thread/turns/list")return {data:TURNS,nextCursor:null};
    return undefined;
  }});
  await routeNativeModels(page);
  const note=page.locator('[data-tb="empty"][data-tb-kind="other-harness"]');
  await page.goto("/next/thread/th-claude");
  await expect(note).toContainText("Claude Code");
  await page.waitForTimeout(500);
  expect(socket.sent("thread/read").map(request=>request.params)).toEqual([{threadId:"th-claude",includeTurns:false}]);
  expect(socket.sent("thread/resume")).toEqual([]);
  expect(socket.sent("thread/turns/list")).toEqual([]);
  await page.goto("/next/thread/th-archived");
  await expect(page.locator('[data-tb="turn.item"][data-tb-kind="userMessage"]')).toHaveCount(3);
  expect(socket.sent().filter(request=>request.params.threadId==="th-archived").map(request=>request.method)).toEqual(["thread/read","thread/resume","thread/turns/list"]);
  expect(socket.sent("thread/resume").map(request=>request.params.threadId)).toEqual(["th-archived"]);
});

test("COMPOSER-SEND-01 (DECISIONS, U1-11 review): Trebell Native's model list that failed to load is read again as another thread opens from the sidebar, and Send is ready once the list names a model; a list that is ready is not read again",async({page})=>{
  let reads=0;
  await routeNativeModels(page);
  await page.route(/\/api\/models(\?|$)/,route=>{
    reads+=1;
    if(reads>1)return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(NATIVE_CATALOG)});
    return route.fulfill({status:503,contentType:"application/json",body:JSON.stringify({provider:"agentrouter",agentRuntime:"native",ready:false,models:[],defaultModel:null,error:"The provider did not answer."})});
  });
  const now=Date.now();
  const feed=standInFeed([feedRecord("th-a",{title:"Fix the offsets",activityAtMs:now-1_000}),feedRecord("th-b",{title:"Fix the tabs",activityAtMs:now-2_000})]);
  await agentStandIn(page,{features:SUBMIT_FEATURES,answer:(method,params)=>{
    if(method==="trebell/threads/list")return feed.list(params);
    if(method==="thread/resume")return {thread:storedThread(params.threadId),turnsBackwardsCursor:null,itemsBackwardsCursor:null};
    if(method==="thread/turns/list")return {data:[],nextCursor:null};
    return undefined;
  }});
  const modelsNote=page.locator('[data-tb="composer.note"][data-tb-kind="models"]');
  const row=id=>page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${id}"]`);
  await page.goto("/next/thread/th-a");
  await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
  await expect(modelsNote).toBeVisible();
  await input(page).fill("Fix the offsets");
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","off");
  expect(reads).toBe(1);
  await row("th-b").click();
  await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id","th-b");
  await expect.poll(()=>reads,{message:"the list is read again as the thread opens"}).toBe(2);
  await expect(modelsNote).toHaveCount(0);
  await input(page).fill("Fix the tabs");
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","ready");
  await row("th-a").click();
  await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id","th-a");
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","ready");
  expect(reads).toBe(2);
});

test("WIRE-SUBMIT-01 (DECISIONS, S1-10a repair question): each send's client id is c- and a random UUID, so two page loads never send one id twice",async({page})=>{
  let submits=0;
  const socket=await openThread(page,threadAnswers({"trebell/turn/submit":()=>({submissionId:`sub-${++submits}`})}));
  await send(page,"Fix the offsets");
  await expect.poll(()=>socket.sent("trebell/turn/submit").length).toBe(1);
  await page.reload();
  await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
  await send(page,"Fix the tabs");
  await expect.poll(()=>socket.sent("trebell/turn/submit").length).toBe(2);
  const ids=socket.sent("trebell/turn/submit").map(request=>request.params.clientMessageId);
  for(const id of ids)expect(id).toMatch(CLIENT_ID);
  expect(ids[0]).not.toBe(ids[1]);
  expect(socket.sent("trebell/turn/submit").map(request=>request.params.draft.text)).toEqual(["Fix the offsets","Fix the tabs"]);
});

test("WIRE-SUBMIT-01: a page that is no secure context, as on another computer's http address, opens with nothing failing, and its message goes once under an id of the same form",async({page})=>{
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.addInitScript(()=>{delete Crypto.prototype.randomUUID;Object.defineProperty(navigator,"clipboard",{value:undefined})});
  const socket=await openThread(page,threadAnswers({"trebell/turn/submit":()=>({submissionId:"sub-1"})}));
  expect(await page.evaluate(()=>[typeof crypto.randomUUID,typeof navigator.clipboard])).toEqual(["undefined","undefined"]);
  await send(page,"Fix the offsets");
  await expect(sending(page)).toHaveText("Fix the offsets");
  await expect.poll(()=>socket.sent("trebell/turn/submit").length).toBe(1);
  expect(socket.sent("trebell/turn/submit")[0].params.clientMessageId).toMatch(CLIENT_ID);
  expect(errors).toEqual([]);
});

test("WIRE-SUBMIT-01 j, WIRE-RESYNC-02: a submit the drop left unanswered is sent again after the reconnect under the same client id, and the conversation shows the one turn it started",async({page})=>{
  let submits=0;
  const socket=await openThread(page,threadAnswers({
    "trebell/turn/submit":()=>(++submits===1?new Promise(()=>{}):{submissionId:"sub-9"}),
    "trebell/submission/read":({submissionId})=>({submissionId,threadId:THREAD,state:"running",steps:[]}),
  }));
  await send(page,"Fix the offsets");
  await expect.poll(()=>socket.sent("trebell/turn/submit").length).toBe(1);
  await expect(sending(page)).toHaveCount(1);
  await socket.sockets[0].close();
  await expect.poll(()=>socket.sent("trebell/turn/submit").length,{timeout:15_000}).toBe(2);
  const [first,second]=socket.sent("trebell/turn/submit");
  expect(second.params).toEqual(first.params);
  // The reconnect read the thread again before it sent the submit again.
  const methods=socket.sent().map(request=>request.method);
  expect(methods.lastIndexOf("thread/resume")).toBeLessThan(methods.lastIndexOf("trebell/turn/submit"));
  await expect.poll(()=>socket.sent("trebell/submission/read").map(request=>request.params)).toEqual([{submissionId:"sub-9"}]);
  await expect(sending(page),"the message waits through the drop").toHaveCount(1);
  const clientId=first.params.clientMessageId,at=Date.now();
  const message={type:"userMessage",id:"user-tu-9",clientId,content:[{type:"text",text:"Fix the offsets"}]};
  frame(socket,"trebell/submission/phase",{submissionId:"sub-9",step:"turn",state:"running",atMs:at,threadId:THREAD});
  frame(socket,"turn/started",{threadId:THREAD,turn:{id:"tu-9",status:"inProgress",startedAt:Math.floor(at/1000),startedAtMs:at,model:"gpt-5.6",permissionProfile:"supervised",items:[message]}});
  frame(socket,"trebell/submission/phase",{submissionId:"sub-9",step:"turn",state:"done",atMs:at,threadId:THREAD,turnId:"tu-9"});
  frame(socket,"turn/completed",{threadId:THREAD,turn:{id:"tu-9",status:"completed",startedAt:Math.floor(at/1000),startedAtMs:at,completedAt:Math.floor(at/1000)+1,durationMs:900,error:null,model:"gpt-5.6",permissionProfile:"supervised",items:[message,{type:"agentMessage",id:"assistant-tu-9",text:"The offsets are fixed."}]}});
  await expect(page.locator('[data-tb="turn.working"][data-tb-turn-id="tu-9"]')).toHaveAttribute("data-tb-state","ended");
  // The one turn's message, under the key its send had from the press: one row, the server's copy, and no message still sending. The
  // list draws the rows near the view, so the thread's earlier messages are not counted.
  const messageRow=page.locator(`[data-tb-row-id='${JSON.stringify(["message",THREAD,clientId])}']`);
  await expect(messageRow).toHaveCount(1);
  await expect(messageRow).toHaveAttribute("data-tb-state","sent");
  await expect(messageRow).toHaveAttribute("data-tb-turn-id","tu-9");
  await expect(page.locator('[data-tb="turn.item"][data-tb-kind="userMessage"]').filter({hasText:"Fix the offsets"})).toHaveCount(1);
  await expect(sending(page)).toHaveCount(0);
  await expect(input(page)).toHaveValue("");
});

test("WIRE-SUBMIT-05, CONV-SCROLL-03 (DECISIONS, U1-9 and R1-5 repair questions): a send whose submission the reconnect reads back as unknown leaves the conversation, the view held for it follows the end again, and its draft is back with the note that its turn may still start",async({page})=>{
  const socket=await openThread(page,threadAnswers({
    "trebell/turn/submit":()=>({submissionId:"sub-9"}),
    "trebell/submission/read":params=>{throw rpcError(`This server has no submission ${params.submissionId}.`,-32602,{reason:"no-submission"})},
  }));
  await send(page,"Fix the offsets");
  await expect(sending(page)).toHaveCount(1);
  const scroller=hook(page,"conv.scroller");
  await expect(scroller).toHaveAttribute("data-tb-follow","anchored");
  await input(page).fill("and the docs");
  await socket.sockets[0].close();
  await expect.poll(()=>socket.sent("trebell/submission/read").map(request=>request.params),{timeout:15_000}).toEqual([{submissionId:"sub-9"}]);
  await expect(sending(page)).toHaveCount(0);
  await expect(scroller).toHaveAttribute("data-tb-follow","true");
  // The draft is back in front of what was typed since, and the note says the turn may still start.
  await expect(input(page)).toHaveValue("Fix the offsets\n\nand the docs");
  const note=page.locator('[data-tb="composer.note"][data-tb-kind="unanswered"]');
  await expect(note).toHaveText("Trebell's server did not say whether this message went through, so its turn may still start. Your draft is kept. Check the conversation before you send it again.");
  expect(socket.sent("trebell/turn/submit"),"the answered send is not sent again").toHaveLength(1);
});
