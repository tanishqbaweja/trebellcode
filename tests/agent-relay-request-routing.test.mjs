import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { attachAgentRelay } from "../src/agent-relay.mjs";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { ContextEngine } from "../src/context-engine.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { AgentSocket, HELLO_FEATURES } from "../ui-next/src/socket/agent-socket.ts";
import { acpRelay, scriptedAcp, select } from "./fixtures/scripted-acp.mjs";

// Which window the agent relay gives its requests to (docs/ui-spec/15-wire.md WIRE-REQUEST-01, S1-6): a window that says hello is given
// only the requests whose method its hello names, and a classic window, which never says hello, every one, as before. A request no open
// window answers waits, as it does with no window open, for the next window that does. So a window of the new UI, whose hello names no
// request yet, is never given an approval that a classic window held: it would refuse it at once, and the approval would be settled
// instead of asked again of the classic window when it reloads.

const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(check,timeoutMs,what){
  for(const deadline=Date.now()+timeoutMs;;){const value=check();if(value)return value;if(Date.now()>deadline)throw new Error("Timed out waiting for "+what);await sleep(10)}
}

// Trebell Native on its relay, with a scripted model so no provider is reached: it asks to run a command that writes ran.txt, which
// Supervised asks the person about, and then ends its turn with what it was told.
async function nativeRelay(t){
  const root=await mkdtemp(join(tmpdir(),"trebell-request-routing-")),repo=join(root,"repo");await mkdir(repo,{recursive:true});
  const env={...process.env,TREBELL_HOME:join(root,"home")},state=new TrebellStateStore(env);
  state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",modelProvider:"agentrouter",activeEnvironmentId:null});
  const runtimeManager=new AgentRuntimeManager({state,env}),threadStore=new AgentThreadStore(env);let calls=0;
  const nativeProviderTurn=async request=>{
    calls++;
    const reply=(text,toolCalls=[])=>({id:"routing-"+calls,provider:request.provider,model:request.model,text,toolCalls,finishReason:toolCalls.length?"tool_calls":"stop",usage:{}});
    if(request.toolChoice==="none")return reply('{"status":"complete","unresolved":[],"reason":"The command was answered."}');
    if(request.messages.at(-1)?.role==="tool")return reply("The command was answered.");
    return reply("",[{id:"run-"+calls,namespace:"trebell_terminal",name:"run",arguments:JSON.stringify({command:process.execPath,args:["-e","require('fs').writeFileSync('ran.txt','A')"],cwd:".",timeout_ms:30000})}]);
  };
  const httpServer=createServer((_req,res)=>{res.writeHead(404);res.end()});
  const relay=attachAgentRelay(httpServer,{runtimeManager,threadStore,terminals:{},state,contextEngine:new ContextEngine(),nativeProviderTurn,version:"routing-test"});
  await new Promise(resolve=>httpServer.listen(0,"127.0.0.1",resolve));
  t.after(async()=>{await relay.close();await new Promise(resolve=>httpServer.close(resolve));await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100})});
  const status=(threadId,turnId)=>threadStore.get(threadId)?.turns?.find(turn=>turn.id===turnId)?.status;
  return {url:`ws://127.0.0.1:${httpServer.address().port}/api/agent/ws`,repo,status};
}

// A window on the relay as a plain socket: every message the server sends it that is not the answer to one of its own requests, its
// requests and notifications, and its answers to the server's requests. A classic window (ui/src/rpc.js) opens with initialize and,
// once that is answered, initialized.
async function plainWindow(url){
  const socket=new WebSocket(url);await new Promise((resolve,reject)=>{socket.addEventListener("open",resolve,{once:true});socket.addEventListener("error",reject,{once:true})});
  const messages=[],pending=new Map();let nextId=0;
  socket.addEventListener("message",event=>{
    const message=JSON.parse(String(event.data));
    if(message.method===undefined&&pending.has(message.id)){const settle=pending.get(message.id);pending.delete(message.id);if(message.error)settle.reject(Object.assign(new Error(message.error.message),{code:message.error.code}));else settle.resolve(message.result);return}
    messages.push(message);
  });
  return {messages,
    request:(method,params={})=>new Promise((resolve,reject)=>{const id=++nextId;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))}),
    notify:(method,params={})=>socket.send(JSON.stringify({method,params})),
    answer:(id,result)=>socket.send(JSON.stringify({id,result})),
    requests:()=>messages.filter(message=>message.method!==undefined&&message.id!==undefined),
    close:()=>new Promise(resolve=>{if(socket.readyState===socket.CLOSED)return resolve();socket.addEventListener("close",resolve,{once:true});socket.close()})};
}
async function classicWindow(url){
  const window=await plainWindow(url);
  await window.request("initialize",{clientInfo:{name:"trebell-code",title:"Trebell Code",version:"9.9.9"},capabilities:{experimentalApi:true}});
  window.notify("initialized");
  return window;
}
// A page of the new UI, its socket started as ui-next/src/socket/connection.ts starts it: its hello accepts every feature and names the
// requests the window answers, none, and every request the server gives it anyway is recorded and refused at once.
async function newUiPage(t,url){
  const given=[],state={};
  const socket=new AgentSocket({url,clientVersion:"9.9.9",accepts:HELLO_FEATURES,onChange:patch=>Object.assign(state,patch),onServerRequest:request=>{given.push(request);return false}});
  t.after(()=>socket.stop());socket.start();
  await until(()=>state.status==="ready",15_000,"the new UI page's socket ready");
  return {given,state};
}

const START={model:"model-a",modelProvider:"agentrouter",permissionProfile:"supervised"};
async function startTurn(window,repo){
  const thread=(await window.request("thread/start",{...START,cwd:repo,projectless:false,dynamicTools:[]})).thread;
  const turn=(await window.request("turn/start",{...START,threadId:thread.id,input:[{type:"text",text:"Write ran.txt"}]})).turn;
  return {threadId:thread.id,turnId:turn.id};
}
const approvalOf=window=>window.messages.find(message=>message.method==="item/tool/requestApproval");

test("an approval a classic window holds is asked again of that window when it reloads while a new UI page is connected, and never of the page, whose hello names no request",{timeout:60_000},async t=>{
  const {url,repo,status}=await nativeRelay(t);
  const classic=await classicWindow(url);t.after(()=>classic.close());
  const {threadId,turnId}=await startTurn(classic,repo);
  const asked=await until(()=>approvalOf(classic),15_000,"the classic window's approval");
  const page=await newUiPage(t,url);
  // The classic window reloads: its socket closes while the card waits, and the next one opens with its handshake.
  await classic.close();
  const reloaded=await classicWindow(url);t.after(()=>reloaded.close());
  const again=await until(()=>approvalOf(reloaded),10_000,"the approval asked again of the reloaded classic window (the page was given "+page.given.map(request=>request.method+" "+request.id).join(", ")+")");
  assert.deepEqual({id:again.id,params:again.params},{id:asked.id,params:asked.params},"the same request, under its own id");
  assert.deepEqual(page.given,[],"the page is given no request");
  // The approval still waits for the person: the reloaded window's accept runs the command, and the turn ends.
  assert.equal(status(threadId,turnId),"inProgress");
  reloaded.answer(again.id,{decision:"accept"});
  await until(()=>status(threadId,turnId)!=="inProgress",15_000,"the end of the turn");
  assert.equal(status(threadId,turnId),"completed");
  assert.equal(await readFile(join(repo,"ran.txt"),"utf8"),"A","the approved command ran");
  assert.deepEqual(page.given,[]);
});

test("a request no open window answers waits, as with no window open, and goes to the first classic window that opens",{timeout:60_000},async t=>{
  const {url,repo,status}=await nativeRelay(t);
  // A window of the new UI sends the turn: its hello names no request, so the turn's approval is not given to it, and no other window is
  // open to take it.
  const sender=await plainWindow(url);t.after(()=>sender.close());
  await sender.request("initialize",{clientInfo:{name:"trebell-code-next",title:"Trebell Code",version:"9.9.9"},capabilities:{experimentalApi:true}});
  // A server without the hello refuses it, as the new UI's socket takes in its stride; the window says initialized either way.
  await sender.request("trebell/hello",{protocol:1,accepts:[...HELLO_FEATURES],answers:[]}).catch(()=>{});
  sender.notify("initialized");
  const {threadId,turnId}=await startTurn(sender,repo);
  const page=await newUiPage(t,url);
  await sleep(1_000);
  assert.deepEqual(sender.requests(),[],"the window that sent the turn is given no request");
  assert.deepEqual(page.given,[],"nor is another window of the new UI");
  assert.equal(status(threadId,turnId),"inProgress","the turn waits on its approval");
  // A classic window opens: the approval waiting reaches it with its handshake, and its answer is the approval's.
  const classic=await classicWindow(url);t.after(()=>classic.close());
  const asked=await until(()=>approvalOf(classic),10_000,"the approval given to the classic window");
  assert.equal(asked.params.threadId,threadId);
  classic.answer(asked.id,{decision:"decline"});
  await until(()=>status(threadId,turnId)!=="inProgress",15_000,"the end of the turn");
  assert.equal(await readFile(join(repo,"ran.txt"),"utf8").then(()=>true,()=>false),false,"the declined command did not run");
  assert.deepEqual([...sender.requests(),...page.given],[],"no window of the new UI was given it");
});

// WIRE-REQUEST-01 with 05-requests REQUEST-ANSWER-01: a window is asked every request that waits for it as its initialized comes,
// before the server answers anything the window asks after that. The new UI relies on this order: a card whose request has not come
// again by the answer to its first read went to another window, or was settled.
test("a request that waits reaches a window with its initialized, before the answer to the read the window sends right after it",{timeout:60_000},async t=>{
  const {url,repo,status}=await nativeRelay(t);
  const first=await classicWindow(url);
  const {threadId,turnId}=await startTurn(first,repo);
  const asked=await until(()=>approvalOf(first),15_000,"the first window's approval");
  // The window that held the approval goes, and no other is open: the approval waits.
  await first.close();
  await sleep(300);
  // A window of the new UI connects, its hello naming approvals, and reads the thread the moment it has said initialized.
  const socket=new WebSocket(url),order=[];
  await new Promise((resolve,reject)=>{socket.addEventListener("open",resolve,{once:true});socket.addEventListener("error",reject,{once:true})});
  t.after(()=>socket.close());
  socket.addEventListener("message",event=>order.push(JSON.parse(String(event.data))));
  const answerTo=id=>until(()=>order.find(message=>message.method===undefined&&message.id===id),10_000,"the answer to request "+id);
  socket.send(JSON.stringify({id:1,method:"initialize",params:{clientInfo:{name:"trebell-code-next",title:"Trebell Code",version:"9.9.9"},capabilities:{experimentalApi:true}}}));
  await answerTo(1);
  socket.send(JSON.stringify({id:2,method:"trebell/hello",params:{protocol:1,accepts:[...HELLO_FEATURES],answers:["item/tool/requestApproval"]}}));
  await answerTo(2);
  assert.deepEqual(order.filter(message=>message.method!==undefined&&message.id!==undefined),[],"no request before the window is initialized");
  socket.send(JSON.stringify({method:"initialized",params:{}}));
  socket.send(JSON.stringify({id:3,method:"thread/resume",params:{threadId,excludeTurns:true}}));
  await answerTo(3);
  const seen=order.map(message=>message.method??"answer "+message.id).join(", ");
  const again=order.findIndex(message=>message.method==="item/tool/requestApproval"),read=order.findIndex(message=>message.method===undefined&&message.id===3);
  assert.ok(again>=0,"the approval is asked again of the window: "+seen);
  assert.ok(again<read,"the approval comes before the answer to the read sent right after initialized: "+seen);
  assert.deepEqual({id:order[again].id,params:order[again].params},{id:asked.id,params:asked.params},"the same request, under its own id");
  socket.send(JSON.stringify({id:order[again].id,result:{decision:"decline"}}));
  await until(()=>status(threadId,turnId)!=="inProgress",15_000,"the end of the turn");
});

test("a window between its initialize and its hello or initialized is given no request: a classic one gets what waits with its initialized, and one whose hello names no request never does",{timeout:60_000},async t=>{
  const {url,repo,status}=await nativeRelay(t);
  const first=await classicWindow(url);t.after(()=>first.close());
  const {threadId,turnId}=await startTurn(first,repo);
  const asked=await until(()=>approvalOf(first),15_000,"the first window's approval");
  // Two windows open and send initialize, and the window holding the approval closes before either says more.
  const next=await plainWindow(url),opening=await plainWindow(url);t.after(()=>next.close());t.after(()=>opening.close());
  for(const window of [next,opening])await window.request("initialize",{clientInfo:{name:"trebell-code",version:"9.9.9"}});
  await first.close();
  await sleep(500);
  assert.deepEqual([...next.requests(),...opening.requests()],[],"no window is given the approval while it may yet say hello");
  // One says hello naming no request, then initialized: it is never given the approval.
  await next.request("trebell/hello",{protocol:1,accepts:["timeline"],answers:[]}).catch(()=>{});next.notify("initialized");
  await sleep(500);
  assert.deepEqual(next.requests(),[]);
  // The other is a classic window: its initialized brings it the approval, which it answers.
  opening.notify("initialized");
  const again=await until(()=>approvalOf(opening),10_000,"the approval asked again of the classic window");
  assert.deepEqual({id:again.id,params:again.params},{id:asked.id,params:asked.params});
  opening.answer(again.id,{decision:"decline"});
  await until(()=>status(threadId,turnId)!=="inProgress",15_000,"the end of the turn");
  assert.deepEqual(next.requests(),[]);
});

const approval="item/tool/requestApproval";
const initialize=window=>window.request("initialize",{clientInfo:{name:"trebell-code",version:"9.9.9"}});
const hello=(window,answers)=>window.request("trebell/hello",{protocol:1,accepts:["timeline"],answers});
const askedIn=(...windows)=>until(()=>windows.flatMap(window=>window.requests()).find(message=>message.method===approval),5000,"the approval in one window");

test("a reused session asks the current turn's sender, then hands its card to the newest eligible window just once",async t=>{
  const {url,repo,status}=await nativeRelay(t);
  const first=await classicWindow(url),sender=await classicWindow(url),other=await classicWindow(url);
  for(const window of [first,sender,other])t.after(()=>window.close());
  const {threadId,turnId}=await startTurn(first,repo);
  const original=await askedIn(first,sender,other);
  assert.deepEqual(first.requests(),[original]);
  first.answer(original.id,{decision:"decline"});
  await until(()=>status(threadId,turnId)==="completed",5000,"the first turn");
  const next=(await sender.request("turn/start",{...START,threadId,input:[{type:"text",text:"Write ran.txt again"}]})).turn;
  const card=await until(()=>[...first.requests().slice(1),...sender.requests(),...other.requests()][0],5000,"the next approval");
  assert.deepEqual(sender.requests(),[card],"neither the session opener nor the newest window overrides the sender");
  const declined=await plainWindow(url);t.after(()=>declined.close());
  await initialize(declined);await hello(declined,[]);declined.notify("initialized");
  other.answer(card.id,{decision:"accept"});
  await other.request("thread/read",{threadId});
  assert.equal(status(threadId,next.id),"inProgress","a different socket cannot settle this card");
  await sender.close();
  await askedIn(other,declined);
  other.notify("initialized");await other.request("thread/read",{threadId});
  assert.deepEqual(other.requests(),[card],"the same id and params, once");
  assert.deepEqual(declined.requests(),[]);
  other.answer(card.id,{decision:"decline"});other.answer(card.id,{decision:"accept"});
  await until(()=>status(threadId,next.id)==="completed",5000,"the second turn");
  assert.deepEqual(first.requests(),[original]);
  await assert.rejects(readFile(join(repo,"ran.txt")),{code:"ENOENT"});
});

test("a reload in its handshake gets the waiting card before an older eligible window, but only after initialized",async t=>{
  const {url,repo,status}=await nativeRelay(t);
  const older=await classicWindow(url),sender=await classicWindow(url),reload=await plainWindow(url);
  for(const window of [older,sender,reload])t.after(()=>window.close());
  const {threadId,turnId}=await startTurn(sender,repo);
  const card=await askedIn(sender,older,reload);
  assert.deepEqual(sender.requests(),[card]);
  await initialize(reload);await sender.close();
  await hello(reload,[approval]);
  await older.request("thread/read",{threadId});
  assert.deepEqual([...older.requests(),...reload.requests()],[],"no handover before the new window is ready");
  reload.notify("initialized");await reload.request("thread/resume",{threadId,excludeTurns:true});
  assert.deepEqual(reload.requests(),[card]);
  reload.answer(card.id,{decision:"decline"});
  await until(()=>status(threadId,turnId)==="completed",5000,"the answer after reload");
  assert.deepEqual(older.requests(),[]);
});

test("a sender that has not started its handshake cannot get a card, and a hello alone cannot take it",async t=>{
  const {url,repo,status}=await nativeRelay(t),sender=await plainWindow(url);t.after(()=>sender.close());
  const {threadId,turnId}=await startTurn(sender,repo);
  await until(()=>sender.messages.some(message=>message.method==="item/started"&&message.params.item?.type==="dynamicToolCall"),5000,"the tool to start");
  await initialize(sender);await hello(sender,[approval]);
  await sender.request("thread/read",{threadId});
  assert.deepEqual(sender.requests(),[]);
  sender.notify("initialized");await sender.request("thread/read",{threadId});
  assert.equal(sender.requests().length,1);
  sender.answer(approvalOf(sender).id,{decision:"decline"});
  await until(()=>status(threadId,turnId)==="completed",5000,"the answer after initialized");
});

test("an unfinished newest handshake cannot hold up an older eligible window or take its card later",async t=>{
  const {url,repo,status}=await nativeRelay(t);
  const older=await classicWindow(url),sender=await classicWindow(url),opening=await plainWindow(url);
  for(const window of [older,sender,opening])t.after(()=>window.close());
  await initialize(opening);await hello(opening,[approval]);
  const {threadId,turnId}=await startTurn(sender,repo);
  const card=await askedIn(sender,older,opening);
  assert.deepEqual(sender.requests(),[card]);
  await sender.close();
  await askedIn(older,opening);
  assert.deepEqual(older.requests(),[card]);
  opening.notify("initialized");await opening.request("thread/read",{threadId});
  assert.deepEqual(opening.requests(),[],"a late initialized does not move a held request");
  older.answer(card.id,{decision:"decline"});
  await until(()=>status(threadId,turnId)==="completed",5000,"the older window's answer");
});

test("a reconnect gets its waiting card before its first read answer even when a newer classic handshake stalls",async t=>{
  const {url,repo,status}=await nativeRelay(t),first=await classicWindow(url);
  const {threadId,turnId}=await startTurn(first,repo),card=await askedIn(first);
  await first.close();
  const back=await plainWindow(url),later=await plainWindow(url);
  for(const window of [back,later])t.after(()=>window.close());
  await initialize(back);await hello(back,[approval]);await initialize(later);
  back.notify("initialized");
  await back.request("thread/resume",{threadId,excludeTurns:true});
  const atRead=back.requests();
  const again=await askedIn(back,later);
  assert.deepEqual(again,card);assert.deepEqual(later.requests(),[]);
  back.answer(again.id,{decision:"decline"});
  await until(()=>status(threadId,turnId)==="completed",5000,"the answer after reconnect");
  assert.deepEqual(atRead,[card],"without the card at the first read the window would think it went elsewhere");
});

test("a refused ACP start does not divert the live turn's next question to the session opener",async t=>{
  const method="item/tool/requestUserInput";
  const question=id=>({request:{method:"cursor/ask_question",params:{toolCallId:id,title:"Setup",questions:[{id,prompt:"Language?",options:[{id:"js",label:"JavaScript"}]}]}}});
  const configOptions=[select("mode","mode","agent",["agent","plan","ask"]),select("model","model","default",[["default","Auto"]])];
  const fx=await scriptedAcp(t,{initialize:{protocolVersion:1,agentCapabilities:{loadSession:true}},sessionNew:{sessionId:"cursor-session",configOptions},prompts:[
    {steps:[question("first"),question("next")]},{error:{code:-32000,message:"Already running"}},
  ]});
  const {url,threadStore}=await acpRelay(t,"cursor",fx);
  const opener=await classicWindow(url),sender=await plainWindow(url),other=await classicWindow(url);
  const windows=[opener,sender,other];for(const window of windows)t.after(()=>window.close());
  await initialize(sender);await hello(sender,[method]);sender.notify("initialized");
  const threadId=(await opener.request("thread/start",{cwd:fx.root})).thread.id;
  const start={threadId,input:[{type:"text",text:"Set up"}]},live=(await sender.request("turn/start",start)).turn.id;
  const first=await until(()=>sender.requests()[0],5000,"the first question");
  assert.equal(first.method,method);assert.deepEqual(frameIssues(first,{from:"server"}),[]);
  const competing=await other.request("turn/start",start).catch(error=>{assert.match(error.message,/running|active/i)});
  const ended=(id,status)=>threadStore.get(threadId).turns.some(turn=>turn.id===id&&turn.status===status);
  if(competing)await until(()=>ended(competing.turn.id,"failed"),5000,"the competing refusal");
  sender.answer(first.id,{answers:{first:{answers:["JavaScript"]}}});
  const holder=await until(()=>windows.find(window=>window.requests().some(frame=>frame.id!==first.id)),5000,"the next question");
  const next=holder.requests().at(-1);
  assert.equal(next.method,method);assert.deepEqual(frameIssues(next,{from:"server"}),[]);assert.equal(next.params.threadId,threadId);
  holder.answer(next.id,{answers:{next:{answers:["JavaScript"]}}});
  await until(()=>ended(live,"completed"),5000,"the live turn's end");
  assert.deepEqual(sender.requests(),[first,next]);assert.deepEqual([...opener.requests(),...other.requests()],[]);
});

test("a question skips the form-only sender and waits through a reload, but the following form goes to that sender",async t=>{
  const question="item/tool/requestUserInput",form="mcpServer/elicitation/request";
  const configOptions=[select("mode","mode","agent",["agent","plan","ask"]),select("model","model","default",[["default","Auto"]])];
  const fx=await scriptedAcp(t,{initialize:{protocolVersion:1,agentCapabilities:{loadSession:true}},sessionNew:{sessionId:"cursor-session",configOptions},prompts:[{steps:[
    {request:{method:"cursor/ask_question",params:{toolCallId:"q",title:"Setup",questions:[{id:"lang",prompt:"Language?",options:[{id:"js",label:"JavaScript"}]}]}}},
    {request:{method:"elicitation/create",params:{mode:"form",message:"Confirm?",requestedSchema:{type:"object"}}}},
  ]}]});
  const {url,rpc,ws}=await acpRelay(t,"cursor",fx),original=[];
  ws.on("message",raw=>{const frame=JSON.parse(String(raw));if(frame.id&&frame.method)original.push(frame)});
  const {thread}=await rpc("thread/start",{cwd:fx.root});
  const sender=await plainWindow(url);t.after(()=>sender.close());
  await initialize(sender);await hello(sender,[form]);sender.notify("initialized");
  const newest=await classicWindow(url);t.after(()=>newest.close());
  await newest.request("thread/read",{threadId:thread.id});
  const {turn}=await sender.request("turn/start",{threadId:thread.id,input:[{type:"text",text:"Set up"}]});
  const card=await until(()=>newest.requests()[0]||original[0]||sender.requests()[0],5000,"a question");
  assert.equal(card.method,question);assert.deepEqual(newest.requests(),[card],"the session opener is not preferred over a newer eligible window");
  await newest.close();await until(()=>original[0],5000,"the original window's question");
  assert.deepEqual(original,[card]);
  await new Promise(resolve=>{ws.once("close",resolve);ws.close()});
  const back=await plainWindow(url);t.after(()=>back.close());
  await initialize(back);assert.deepEqual(back.requests(),[]);
  back.notify("initialized");await back.request("thread/read",{threadId:thread.id});
  assert.deepEqual(back.requests(),[card]);assert.deepEqual(sender.requests(),[]);
  back.answer(card.id,{answers:{lang:{answers:["JavaScript"]}}});
  const ask=await until(()=>sender.requests()[0]||back.requests()[1],5000,"a form");
  assert.equal(ask.method,form);assert.deepEqual(sender.requests(),[ask]);
  sender.answer(ask.id,{action:"accept",content:{}});
  assert.deepEqual(frameIssues(ask,{from:"server"}),[]);assert.equal(ask.params.threadId,thread.id);
  const end=await until(()=>sender.messages.find(frame=>frame.method==="turn/completed"&&frame.params.turn.id===turn.id),5000,"the turn to finish");
  assert.equal(end.params.turn.status,"completed");assert.deepEqual(back.requests(),[card]);
});
