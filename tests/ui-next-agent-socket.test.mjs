import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocketServer } from "ws";
import { attachAgentRelay } from "../src/agent-relay.mjs";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { ContextEngine } from "../src/context-engine.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { CodexRpcClient, requestTimeoutMs as classicTimeoutMs } from "../ui/src/rpc.js";
import { AgentSocket, CLIENT_NAME, HELLO_FEATURES, OPEN_TIMEOUT_MS, reconnectDelayMs, requestTimeoutMs } from "../ui-next/src/socket/agent-socket.ts";

// The new UI's client of the agent socket (ui-next/src/socket/agent-socket.ts, WIRE-SOCKET-01): its first messages on a connection
// are initialize (the classic's params under the new UI's own name), trebell/hello and initialized, each after the answer before it.
// Until the server answers the hello (S1-6), it answers -32601, which the window takes as an older server's answer, not a failure.

const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(check,timeoutMs=10_000,what="the condition"){
  for(const deadline=Date.now()+timeoutMs;;){const value=check();if(value)return value;if(Date.now()>deadline)throw new Error("Timed out waiting for "+what);await sleep(10)}
}

// A stand-in for the agent socket that records every message a window sends, with the time, and answers each request with answer(),
// after answerDelayMs. Its connections are in order, each with its messages.
async function standIn({answer,answerDelayMs=0}={}){
  const server=createServer();const sockets=new WebSocketServer({server,path:"/api/agent/ws"});
  const connections=[];
  sockets.on("connection",socket=>{
    const connection={socket,messages:[],answeredAt:new Map(),openedAt:Date.now()};connections.push(connection);
    socket.on("message",raw=>{
      const message=JSON.parse(String(raw));connection.messages.push({...message,at:Date.now()});
      if(message.id===undefined||!message.method)return;
      setTimeout(()=>{
        const reply=answer?answer(message,connection):{result:{}};if(!reply||socket.readyState!==socket.OPEN)return;
        connection.answeredAt.set(message.id,Date.now());socket.send(JSON.stringify({id:message.id,...reply}));
      },answerDelayMs);
    });
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const url=`ws://127.0.0.1:${server.address().port}/api/agent/ws`;
  return {url,connections,async close(){for(const client of sockets.clients)client.terminate();sockets.close();await new Promise(resolve=>server.close(resolve))}};
}
// Today's relay: initialize answered as src/agent-relay.mjs answers it, every other method unknown (-32601).
const todaysRelay=message=>message.method==="initialize"
  ?{result:{userAgent:"trebell-agent-relay",capabilities:{experimentalApi:true}}}
  :{error:{code:-32601,message:`Unsupported external-agent RPC method: ${message.method}`}};

function client(url,extra={}){
  const changes=[],state={};
  const socket=new AgentSocket({url,clientVersion:"9.9.9",onChange:patch=>{changes.push(patch);Object.assign(state,patch)},...extra});
  return {socket,changes,state};
}

test("a fresh connection sends initialize, trebell/hello and initialized, each after the answer before it, and a server without the hello leaves it ready",async t=>{
  const server=await standIn({answer:todaysRelay,answerDelayMs:80});t.after(()=>server.close());
  const {socket,changes,state}=client(server.url);t.after(()=>socket.stop());
  socket.start();
  await until(()=>state.status==="ready",10_000,"ready");
  const [connection]=server.connections;
  assert.deepEqual(connection.messages.map(message=>message.method),["initialize","trebell/hello","initialized"]);
  const [initialize,hello,initialized]=connection.messages;
  assert.ok(hello.at>=connection.answeredAt.get(initialize.id),"the hello waits for initialize's answer");
  assert.ok(initialized.at>=connection.answeredAt.get(hello.id),"initialized waits for the hello's answer");
  assert.equal(initialized.id,undefined,"initialized is a notification");
  assert.deepEqual(hello.params,{protocol:1,accepts:[...HELLO_FEATURES]});
  assert.deepEqual(HELLO_FEATURES,["timeline","streamIdentity","segments","phases","submit","threadFeed","itemRead","toolAccess"]);
  assert.deepEqual(changes.map(change=>change.status).filter(Boolean),["connecting","initializing","hello","ready"]);
  assert.deepEqual({hello:state.hello,protocol:state.protocol,features:state.features,attempt:state.attempt,error:state.error},{hello:"noHello",protocol:null,features:[],attempt:0,error:null});
  assert.equal(socket.ready,true);
});

test("initialize carries the classic client's params under the new UI's own client name",async t=>{
  const server=await standIn({answer:todaysRelay});t.after(()=>server.close());
  // The classic client (ui/src/rpc.js) on the same stand-in, then the new UI's.
  const classic=new CodexRpcClient(server.url,{clientVersion:"9.9.9"});await classic.connect();classic.close();
  const {socket,state}=client(server.url);t.after(()=>socket.stop());socket.start();
  await until(()=>state.status==="ready");
  const [classicInit,nextInit]=server.connections.map(connection=>connection.messages.find(message=>message.method==="initialize").params);
  assert.equal(nextInit.clientInfo.name,CLIENT_NAME);
  assert.equal(CLIENT_NAME,"trebell-code-next");
  assert.notEqual(classicInit.clientInfo.name,nextInit.clientInfo.name);
  assert.deepEqual({...nextInit,clientInfo:{...nextInit.clientInfo,name:classicInit.clientInfo.name}},classicInit,"everything else is as the classic sends it");
});

test("a hello the server answers switches on only the features the window accepted, and keeps the server's version and clock",async t=>{
  const server=await standIn({answer:message=>message.method==="trebell/hello"
    ?{result:{protocol:1,features:["timeline","threadFeed","notAFeatureOfVersion1"],server:{version:"2.1.6"},serverNowMs:Date.now()+5_000}}
    :{result:{}}});
  t.after(()=>server.close());
  const {socket,state}=client(server.url,{accepts:["timeline","threadFeed","submit"]});t.after(()=>socket.stop());socket.start();
  await until(()=>state.status==="ready");
  assert.deepEqual({hello:state.hello,protocol:state.protocol,features:state.features,serverVersion:state.serverVersion},{hello:"answered",protocol:1,features:["timeline","threadFeed"],serverVersion:"2.1.6"});
  assert.ok(Math.abs(state.clockOffsetMs-5_000)<1_000,"the clock offset is the server's lead: "+state.clockOffsetMs);
});

test("a server that speaks none of the window's versions (-32602) is an answer too: the window is ready, with no features, and knows the versions the server speaks",async t=>{
  const server=await standIn({answer:message=>message.method==="trebell/hello"
    ?{error:{code:-32602,message:"This server speaks versions 2 and 3 of the new UI's protocol.",data:{protocols:[2,3]}}}
    :{result:{}}});
  t.after(()=>server.close());
  const {socket,state}=client(server.url);t.after(()=>socket.stop());socket.start();
  await until(()=>state.status==="ready");
  assert.deepEqual({hello:state.hello,protocol:state.protocol,features:state.features,serverProtocols:state.serverProtocols},{hello:"otherVersion",protocol:null,features:[],serverProtocols:[2,3]});
  assert.deepEqual(server.connections[0].messages.map(message=>message.method),["initialize","trebell/hello","initialized"]);
});

test("Trebell's own relay answers the window's handshake, and the window is ready on it",async t=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-next-socket-relay-"));
  const env={...process.env,TREBELL_HOME:join(root,"home")},state=new TrebellStateStore(env);
  state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",modelProvider:"openai"});
  const runtimeManager=new AgentRuntimeManager({state,env}),threadStore=new AgentThreadStore(env);
  const httpServer=createServer((_req,res)=>{res.writeHead(404);res.end()});
  const relay=attachAgentRelay(httpServer,{runtimeManager,threadStore,terminals:{},state,contextEngine:new ContextEngine(),version:"socket-test",
    nativeProviderTurn:async()=>{throw new Error("This test starts no turn.")}});
  await new Promise(resolve=>httpServer.listen(0,"127.0.0.1",resolve));
  t.after(async()=>{await relay.close();await new Promise(resolve=>httpServer.close(resolve));await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100})});
  const {socket,state:connection}=client(`ws://127.0.0.1:${httpServer.address().port}/api/agent/ws`);t.after(()=>socket.stop());
  socket.start();
  await until(()=>connection.status==="ready",15_000,"ready on the relay");
  // Today's relay has no hello and answers -32601; once it has one (S1-6) it answers with its features.
  assert.ok(["noHello","answered"].includes(connection.hello),connection.hello);
  // The connection carries requests: one the relay knows is answered.
  assert.ok(await socket.request("thread/list",{limit:1}));
});

test("a dropped socket connects again 500 ms after the drop and says hello again",async t=>{
  const server=await standIn({answer:todaysRelay});t.after(()=>server.close());
  const {socket,changes,state}=client(server.url);t.after(()=>socket.stop());socket.start();
  await until(()=>state.status==="ready");
  const droppedAt=Date.now();server.connections[0].socket.close();
  await until(()=>server.connections.length===2&&state.status==="ready",10_000,"the second connection");
  const reopenedAfter=server.connections[1].openedAt-droppedAt;
  assert.ok(reopenedAfter>=400&&reopenedAfter<2_000,"reconnected after "+reopenedAfter+" ms");
  assert.ok(changes.some(change=>change.status==="dropped"&&change.attempt===1),"the drop is reported as the first failed attempt");
  assert.deepEqual(server.connections[1].messages.map(message=>message.method),["initialize","trebell/hello","initialized"]);
  assert.equal(state.attempt,0);
});

// Fake timers and sockets: the client's waits and its sockets are its options, so the attempts can be followed without waiting.
function fakeTimers(){
  const timers=new Set();
  return {timers,setTimer:(run,ms)=>{const timer={run,ms};timers.add(timer);return timer},clearTimer:timer=>timers.delete(timer),
    fire(ms){const timer=[...timers].find(item=>item.ms===ms);assert.ok(timer,"a timer of "+ms+" ms is set");timers.delete(timer);timer.run()}};
}
function fakeSocket(){
  const listeners={};const socket={readyState:0,sent:[],closed:false,send(data){socket.sent.push(JSON.parse(data))},
    close(){if(socket.closed)return;socket.closed=true;socket.readyState=3;for(const listener of listeners.close||[])listener()},
    addEventListener(type,listener){(listeners[type]??=[]).push(listener)},
    emit(type,event){for(const listener of listeners[type]||[])listener(event)}};
  return socket;
}

test("attempts that keep failing back off from 500 ms to 5 s, and a socket that does not open in 12 s is given up",()=>{
  assert.deepEqual([1,2,3,4,5,6,9].map(reconnectDelayMs),[500,1000,2000,4000,5000,5000,5000]);
  const clock=fakeTimers(),sockets=[];
  const {socket,changes}=client("ws://127.0.0.1:1/api/agent/ws",{setTimer:clock.setTimer,clearTimer:clock.clearTimer,createSocket:()=>{const made=fakeSocket();sockets.push(made);return made}});
  socket.start();
  assert.equal(OPEN_TIMEOUT_MS,12_000);
  for(const delay of [500,1000,2000,4000,5000,5000]){
    clock.fire(OPEN_TIMEOUT_MS);
    assert.equal(sockets.at(-1).closed,true,"the socket that did not open is closed");
    clock.fire(delay);
  }
  assert.equal(sockets.length,7);
  assert.deepEqual(changes.filter(change=>change.status==="dropped").map(change=>change.attempt),[1,2,3,4,5,6]);
  socket.stop();
  assert.equal(changes.at(-1).status,"stopped");
  assert.equal(clock.timers.size,0,"nothing is left to run once stopped");
});

test("a request waits 60 s for its answer, or 10 minutes for a method that may start the harness, as the classic's do",async()=>{
  const source=await readFile(new URL("../ui/src/rpc.js",import.meta.url),"utf8");
  const listed=JSON.parse(/HARNESS_START_METHODS\s*=\s*new Set\((\[[^\]]*\])\)/.exec(source)[1]);
  for(const method of [...listed,"thread/list","thread/read","trebell/hello","initialize"])assert.equal(requestTimeoutMs(method),classicTimeoutMs(method),method);
  assert.equal(requestTimeoutMs("turn/start"),600_000);
  assert.equal(requestTimeoutMs("thread/list"),60_000);
  // A request the server never answers fails once its time is up.
  const clock=fakeTimers(),made=fakeSocket();
  const {socket,state}=client("ws://127.0.0.1:1/api/agent/ws",{setTimer:clock.setTimer,clearTimer:clock.clearTimer,createSocket:()=>made});
  socket.start();made.readyState=1;made.emit("open");
  assert.equal(made.sent[0].method,"initialize");
  clock.fire(60_000);
  await until(()=>made.closed,2_000,"the socket closed after initialize went unanswered");
  assert.match(state.error,/initialize got no answer in time/);
  socket.stop();
});

test("the server's own requests and notifications go to the app, and the client answers neither by itself",async t=>{
  const server=await standIn({answer:todaysRelay});t.after(()=>server.close());
  const requests=[],notifications=[];
  const {socket,state}=client(server.url,{onServerRequest:message=>requests.push(message),onNotification:message=>notifications.push(message)});t.after(()=>socket.stop());
  socket.start();await until(()=>state.status==="ready");
  const [connection]=server.connections;
  connection.socket.send(JSON.stringify({id:"agent-7",method:"item/tool/requestApproval",params:{threadId:"th-1"}}));
  connection.socket.send(JSON.stringify({method:"thread/status/changed",params:{threadId:"th-1"}}));
  await until(()=>requests.length&&notifications.length,5_000,"the request and the notification");
  assert.deepEqual(requests,[{id:"agent-7",method:"item/tool/requestApproval",params:{threadId:"th-1"}}]);
  assert.deepEqual(notifications,[{method:"thread/status/changed",params:{threadId:"th-1"}}]);
  await sleep(200);
  assert.equal(connection.messages.some(message=>message.id==="agent-7"),false,"the approval waits on the server for a window that can answer it");
});
