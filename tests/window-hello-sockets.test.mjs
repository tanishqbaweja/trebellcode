import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket, WebSocketServer } from "ws";
import { attachAgentRelay } from "../src/agent-relay.mjs";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { ContextEngine } from "../src/context-engine.mjs";
import { createGuiServer } from "../src/gui-server.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { HELLO_FEATURES, frameIssues } from "../src/ui-protocol/index.mjs";

// The hello on both sockets (docs/ui-spec/15-wire.md WIRE-HELLO-01, WIRE-HELLO-02) and the flag each socket keeps: on the agent socket
// the relay answers it and shapes the window's reads by it (the timeline shape, WIRE-SHAPE-01); on the Codex socket the GUI server
// answers it, with no feature in M1, and no Codex app-server ever gets it. A window that never says hello reads as before.

const NOW_MS=Date.UTC(2030,0,1,12);

async function connect(url){const ws=new WebSocket(url);await new Promise((resolve,reject)=>{ws.once("open",resolve);ws.once("error",reject)});return ws}
// A window on a socket: request() gives the whole answer ({id, result} or {id, error}), notify() sends a notification.
function windowOn(ws){
  let nextId=0;const pending=new Map();
  ws.on("message",raw=>{const message=JSON.parse(String(raw));if(message.method===undefined&&pending.has(message.id)){pending.get(message.id)(message);pending.delete(message.id)}});
  return {
    request:(method,params={})=>new Promise(resolve=>{const id=++nextId;pending.set(id,resolve);ws.send(JSON.stringify({id,method,params}))}),
    notify:(method,params={})=>ws.send(JSON.stringify({method,params})),
  };
}
const withoutId=({id:_id,...answer})=>answer;

// The relay with a clock of the test's own, and its store, in which a test keeps the threads it reads.
async function relayOn(t){
  const root=await mkdtemp(join(tmpdir(),"trebell-window-hello-"));
  const env={...process.env,TREBELL_HOME:join(root,"home")},state=new TrebellStateStore(env);
  state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",modelProvider:"openai",activeEnvironmentId:null});
  const runtimeManager=new AgentRuntimeManager({state,env}),threadStore=new AgentThreadStore(env);
  const httpServer=createServer((_req,res)=>{res.writeHead(404);res.end()});
  const relay=attachAgentRelay(httpServer,{runtimeManager,threadStore,terminals:{},state,contextEngine:new ContextEngine(),version:"hello-test",now:()=>NOW_MS,
    nativeProviderTurn:async()=>{throw new Error("This test starts no turn.")}});
  await new Promise(resolve=>httpServer.listen(0,"127.0.0.1",resolve));
  const sockets=[];
  t.after(async()=>{for(const ws of sockets)ws.terminate();await relay.close();await new Promise(resolve=>httpServer.close(resolve));await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100})});
  const url=`ws://127.0.0.1:${httpServer.address().port}/api/agent/ws`;
  // A window that opens as the new UI's does: initialize, then (when given) its hello, then initialized.
  const open=async(hello=null)=>{
    const ws=await connect(url);sockets.push(ws);const window=windowOn(ws);
    await window.request("initialize",{clientInfo:{name:"trebell-code-next",title:"Trebell Code",version:"9.9.9"},capabilities:{experimentalApi:true}});
    const answer=hello?await window.request("trebell/hello",hello):null;
    window.notify("initialized");
    return {...window,hello:answer};
  };
  return {root,threadStore,open};
}

test("WIRE-HELLO-01 a: the agent socket answers a hello that accepts every feature with version 1, the features the relay has, its version and its clock",async t=>{
  const {open}=await relayOn(t);
  const window=await open({protocol:1,accepts:[...HELLO_FEATURES],answers:[]});
  assert.deepEqual(withoutId(window.hello),{result:{protocol:1,features:["timeline","streamIdentity","segments","phases","submit","threadFeed","itemRead","toolAccess","harnesses","jobs","connections","usage"],server:{version:"hello-test"},serverNowMs:NOW_MS}});
  assert.deepEqual(frameIssues(window.hello,{from:"server",method:"trebell/hello"}),[]);
});

test("WIRE-HELLO-01: the hello answers the highest version both speak, switches on only the features the window names that the relay has, and refuses with the versions the relay speaks a hello it cannot serve",async t=>{
  const {open}=await relayOn(t);
  // A window of a later version names its highest version and features this one does not know.
  const later=await open({protocol:3,accepts:["timeline","telepathy"]});
  assert.deepEqual(later.hello.result.protocol,1);
  assert.deepEqual(later.hello.result.features,["timeline"]);
  // Unknown features stay off. The calling thread access level is independent of the other features.
  assert.deepEqual((await open({protocol:1,accepts:["telepathy"]})).hello.result.features,[]);
  assert.deepEqual((await open({protocol:1,accepts:["toolAccess"]})).hello.result.features,["toolAccess"]);
  assert.deepEqual((await open({protocol:1,accepts:["toolAccess","phases"]})).hello.result.features,["phases","toolAccess"]);
  assert.deepEqual((await open({protocol:1,accepts:["toolAccess","submit"]})).hello.result.features,["submit","toolAccess"],"the submit since S1-10a");
  assert.deepEqual((await open({protocol:1,accepts:["toolAccess","threadFeed"]})).hello.result.features,["threadFeed","toolAccess"],"the thread feed since S1-11");
  assert.deepEqual((await open({protocol:1,accepts:[]})).hello.result.features,[]);
  // A hello the relay cannot serve: one that names no version it speaks, and one it cannot read.
  for(const params of [{protocol:0,accepts:["timeline"]},{protocol:1},{accepts:["timeline"]}]){
    const refused=(await open(params)).hello;
    assert.equal(refused.error?.code,-32602,JSON.stringify(params));
    assert.deepEqual(refused.error.data,{protocols:[1]});
    assert.deepEqual(frameIssues(refused,{from:"server",method:"trebell/hello"}),[],JSON.stringify(params));
  }
});

// A thread whose newer turn a Trebell restart cut off (stored interrupted, with its error and its command still running then) after a
// completed turn: a harness that starts with its next turn (OpenCode), so opening the thread starts nothing.
function cutOffThread(threadStore,cwd){
  const created=threadStore.create({runtime:"opencode",cwd,providerSessionId:"ses_hello",model:"anthropic/claude-sonnet-4-5"});
  const startedAt=Math.floor(NOW_MS/1000)-600;
  const turns=[
    {id:"turn-1",status:"completed",startedAt,startedAtMs:startedAt*1000,completedAt:startedAt+5,durationMs:5000,error:null,items:[
      {type:"userMessage",id:"user-turn-1",clientId:null,content:[{type:"text",text:"List the files"}]},
      {type:"commandExecution",id:"call-1",command:"ls",cwd,status:"completed",aggregatedOutput:"a.js\n",exitCode:0,durationMs:12},
      {type:"agentMessage",id:"assistant-turn-1",text:"One file: a.js.",phase:null},
    ]},
    {id:"turn-2",status:"interrupted",startedAt:startedAt+60,startedAtMs:(startedAt+60)*1000,completedAt:startedAt+70,durationMs:10000,
      error:{message:"Trebell restarted while this turn was running. Recovery is queued."},items:[
        {type:"userMessage",id:"user-turn-2",clientId:null,content:[{type:"text",text:"Run the tests"}]},
        {type:"commandExecution",id:"call-2",command:"npm test",cwd,status:"inProgress",aggregatedOutput:"",exitCode:null},
      ]},
  ];
  return threadStore.update(created.id,{turns,status:{type:"idle"}}).id;
}
// The reads a window makes of a thread (WIRE-SHAPE-01, WIRE-HISTORY-01, WIRE-RESUME-01), with and without its turns.
const READS=threadId=>[
  ["thread/read",{threadId,includeTurns:false}],
  ["thread/read",{threadId}],
  ["thread/turns/list",{threadId,limit:20,sortDirection:"desc",itemsView:"full"}],
  ["thread/turns/list",{threadId,limit:1,sortDirection:"desc",itemsView:"notLoaded"}],
  ["thread/items/list",{threadId,sortDirection:"asc"}],
  ["thread/resume",{threadId,excludeTurns:true}],
  ["thread/resume",{threadId,excludeTurns:false}],
];
// The turns a read answers with: the thread's (thread/read, thread/resume) or the page's (thread/turns/list); a page of items has none.
const turnsOf=(method,answer)=>method==="thread/turns/list"?answer.result.data:method==="thread/items/list"?null:answer.result.thread?.turns??null;
const statusesOf=(method,answer)=>turnsOf(method,answer)?.map(turn=>turn.status)??null;
// An answer with its turns' statuses left out: what the two shapes have alike.
const besidesStatus=(method,answer)=>{
  const turns=turnsOf(method,answer);if(!turns)return answer.result;
  const plain=turns.map(({status:_status,...turn})=>turn);
  return method==="thread/turns/list"?{...answer.result,data:plain}:{...answer.result,thread:{...answer.result.thread,turns:plain}};
};

test("WIRE-SHAPE-01: a window whose hello switched the timeline on reads a turn a restart cut off as cancelled, in the contract's shape, and every other part of each read as a classic window does",async t=>{
  const {root,threadStore,open}=await relayOn(t);
  const threadId=cutOffThread(threadStore,root);
  const classic=await open(),timeline=await open({protocol:1,accepts:["timeline"],answers:[]});
  assert.deepEqual(timeline.hello.result.features,["timeline"]);
  for(const [method,params] of READS(threadId)){
    const label=method+" "+JSON.stringify(params);
    const shaped=await timeline.request(method,params),stored=await classic.request(method,params);
    assert.ok(shaped.result&&stored.result,label+": "+JSON.stringify(shaped.error||stored.error));
    assert.deepEqual(frameIssues(shaped,{from:"server",method}),[],label);
    assert.deepEqual(besidesStatus(method,shaped),besidesStatus(method,stored),label);
    const statuses=statusesOf(method,stored);
    if(!statuses?.length){assert.deepEqual(shaped.result,stored.result,label);continue}
    // The classic window reads the turns as stored, the cut-off one interrupted, which the timeline's four statuses do not name.
    assert.ok(statuses.includes("interrupted"),label);
    assert.ok(frameIssues(stored,{from:"server",method}).some(line=>/status/.test(line)),label);
    assert.deepEqual(statusesOf(method,shaped),statuses.map(status=>status==="interrupted"?"cancelled":status),label);
  }
  // The read leaves the stored turn as it was.
  assert.equal(threadStore.get(threadId).turns[1].status,"interrupted");
  // The cut-off turn keeps its error, and its command that was still running reads stopped for both.
  const turns=(await timeline.request("thread/turns/list",{threadId,limit:20,sortDirection:"desc",itemsView:"full"})).result.data;
  assert.deepEqual({status:turns[0].status,error:turns[0].error,command:turns[0].items[1].status},{status:"cancelled",error:{message:"Trebell restarted while this turn was running. Recovery is queued."},command:"stopped"});
});

test("WIRE-SHAPE-01, WIRE-FEED-02: a window whose hello switched the timeline on gets the thread its rename answers with in the contract's shape, a turn a restart cut off cancelled, and a classic window the stored thread as before",async t=>{
  const {root,threadStore,open}=await relayOn(t);
  const threadId=cutOffThread(threadStore,root);
  const classic=await open(),timeline=await open({protocol:1,accepts:["timeline"],answers:[]});
  // A rename answers with the stored thread, turns and all, which the contract reads as a timeline thread.
  const shaped=await timeline.request("thread/name/set",{threadId,name:"Run the tests"});
  assert.deepEqual(frameIssues(shaped,{from:"server",method:"thread/name/set"}),[]);
  assert.deepEqual({name:shaped.result.thread.name,statuses:shaped.result.thread.turns.map(turn=>turn.status)},{name:"Run the tests",statuses:["completed","cancelled"]});
  const stored=await classic.request("thread/name/set",{threadId,name:"Run the tests again"});
  assert.deepEqual({name:stored.result.thread.name,statuses:stored.result.thread.turns.map(turn=>turn.status)},{name:"Run the tests again",statuses:["completed","interrupted"]});
  // The rename leaves the stored turn as it was.
  assert.equal(threadStore.get(threadId).turns[1].status,"interrupted");
});

test("WIRE-HELLO-01: the flag lives with the socket: a second hello gets the first one's answer and changes nothing, and a new socket starts classic",async t=>{
  const {root,threadStore,open}=await relayOn(t);
  const threadId=cutOffThread(threadStore,root),read=["thread/turns/list",{threadId,limit:20,sortDirection:"desc",itemsView:"full"}];
  const statuses=answer=>statusesOf(read[0],answer);
  // The first hello takes no feature; a second on the same socket that asks for the timeline gets the first answer, clock and all.
  const window=await open({protocol:1,accepts:[]});
  const second=await window.request("trebell/hello",{protocol:1,accepts:["timeline"],answers:["item/tool/requestApproval"]});
  assert.deepEqual(withoutId(second),withoutId(window.hello));
  assert.deepEqual(statuses(await window.request(...read)),["interrupted","completed"],"the window still reads as a classic one");
  // A socket whose hello switched the timeline on reads in its shape; a new socket of the same page starts classic until it says hello.
  const timeline=await open({protocol:1,accepts:["timeline"]});
  assert.deepEqual(statuses(await timeline.request(...read)),["cancelled","completed"]);
  const reopened=await open();
  assert.deepEqual(statuses(await reopened.request(...read)),["interrupted","completed"]);
});

// A Codex app-server that records every message it gets and answers each request with an empty result.
async function recordingCodex(port){
  const http=createServer(),wss=new WebSocketServer({noServer:true}),messages=[];
  http.on("upgrade",(req,socket,head)=>wss.handleUpgrade(req,socket,head,ws=>wss.emit("connection",ws,req)));
  wss.on("connection",ws=>ws.on("message",raw=>{
    const message=JSON.parse(String(raw));messages.push(message);
    if(message.id!=null&&message.method)ws.send(JSON.stringify({id:message.id,result:message.method==="initialize"?{userAgent:"codex_cli_rs/0.0.0 (stand-in)"}:{}}));
  }));
  await new Promise((resolve,reject)=>http.listen(port,"127.0.0.1",resolve).once("error",reject));
  return {messages,async close(){for(const client of wss.clients)try{client.terminate()}catch{}wss.close();await new Promise(resolve=>http.close(resolve))}};
}
async function freePort(){const server=createServer();await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));const port=server.address().port;await new Promise(resolve=>server.close(resolve));return port}

test("WIRE-HELLO-02 a, b: on the Codex socket the server answers the hello with version 1 and no feature, and the Codex app-server gets initialize and initialized and no method of the new UI's protocol",{timeout:60_000},async t=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-codex-hello-")),[port,appPort]=await Promise.all([freePort(),freePort()]);
  const codex=await recordingCodex(appPort);
  const gui=await createGuiServer({port,appPort,mock:true,env:{...process.env,TREBELL_HOME:join(root,"home")}});
  const sockets=[];
  t.after(async()=>{for(const ws of sockets)ws.terminate();await gui.close();await codex.close();await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100})});
  const ws=await connect(gui.url.replace(/^http/,"ws")+"/api/codex/ws");sockets.push(ws);const window=windowOn(ws);
  const initialize={clientInfo:{name:"trebell-code-next",title:"Trebell Code",version:"9.9.9"},capabilities:{experimentalApi:true}};
  assert.ok((await window.request("initialize",initialize)).result,"Codex answers initialize");
  const hello=await window.request("trebell/hello",{protocol:1,accepts:["timeline","streamIdentity","threadFeed"],answers:["item/commandExecution/requestApproval"]});
  assert.deepEqual(hello.result.protocol,1);
  assert.deepEqual(hello.result.features,[],"no feature of the new UI's protocol on the Codex socket in M1, the thread feed never");
  assert.equal(typeof hello.result.server.version,"string");
  assert.ok(Math.abs(hello.result.serverNowMs-Date.now())<60_000,"the server's clock as it answers");
  assert.deepEqual(frameIssues(hello,{from:"server",method:"trebell/hello"}),[]);
  window.notify("initialized");
  // A second hello on the socket gets the first one's answer; another socket keeps its own.
  assert.deepEqual(withoutId(await window.request("trebell/hello",{protocol:1,accepts:["timeline"]})),withoutId(hello));
  const other=await connect(gui.url.replace(/^http/,"ws")+"/api/codex/ws");sockets.push(other);
  const refused=await windowOn(other).request("trebell/hello",{protocol:0,accepts:[]});
  assert.deepEqual({code:refused.error?.code,data:refused.error?.data},{code:-32602,data:{protocols:[1]}});
  // Any other method of the new UI's protocol stops at the server too: a request of one is refused, a notification of one dropped.
  const unknown=await window.request("trebell/threads/list",{limit:1});
  assert.equal(unknown.error?.code,-32601);
  window.notify("trebell/thread/seen",{threadId:"thread-1"});
  // A request of Codex's after them reaches the app-server, which has by then had all that went before it.
  assert.ok((await window.request("thread/list",{limit:1})).result);
  const methods=codex.messages.map(message=>message.method);
  assert.deepEqual(methods.filter(method=>String(method).startsWith("trebell/")),[],"no Codex app-server gets a trebell/ method: "+methods.join(", "));
  assert.deepEqual(methods.filter(method=>method==="initialize"||method==="initialized"),["initialize","initialized"]);
  assert.deepEqual(codex.messages.find(message=>message.method==="initialize").params,initialize,"Codex gets the window's initialize as it was sent");
  assert.ok(methods.includes("thread/list"));
});
