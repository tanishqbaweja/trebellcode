import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse } from "@babel/parser";
import { WebSocketServer } from "ws";
import { attachAgentRelay } from "../src/agent-relay.mjs";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { ContextEngine } from "../src/context-engine.mjs";
import { HARNESS_SENDERS, RELAY_THREAD_OWNERS } from "../src/relay-thread-view.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { AgentSocket, ANSWERED_REQUESTS, CLIENT_NAME, HELLO_FEATURES, OPEN_TIMEOUT_MS, reconnectDelayMs, requestTimeoutMs } from "../ui-next/src/socket/agent-socket.ts";
import { INITIAL_CONNECTION } from "../ui-next/src/store/store.ts";

// The new UI's client of the agent socket (ui-next/src/socket/agent-socket.ts, WIRE-SOCKET-01): its first messages on a connection
// are initialize (the classic's params under the new UI's own name), trebell/hello and initialized, each after the answer before it.
// A server older than the hello (S1-6) answers it -32601, which the window takes as an older server's answer, not a failure. The hello
// names the server's requests the window answers; each request is answered on the socket it came on, and the window refuses at once each
// one it does not take (WIRE-REQUEST-01, WW-REQ-10), so none waits on it.

// What the window says when it refuses a request: the turn that asked reads it, so it says nothing was done and names no method.
const REFUSED={code:-32601,message:"This Trebell Code window does not answer this request, so nothing was done."};

// The classic client (ui/src/rpc.js), read as source and never imported: a test file that imports ui/src is one of the tests that pin
// the classic UI, which the carry-over ledger has to cite (scripts/ui-ledger.mjs --check), and these tests are the new UI's. It gives the
// initialize params the classic sends for a version, and how long the classic waits for a method's answer.
async function classicRpc(){
  const program=parse(await readFile(new URL("../ui/src/rpc.js",import.meta.url),"utf8"),{sourceType:"module"}).program,nodes=[];
  const walk=node=>{if(!node||typeof node.type!=="string")return;nodes.push(node);for(const value of Object.values(node))for(const child of [value].flat())if(child&&typeof child==="object")walk(child)};
  walk(program);
  // The value of an expression made of literals, as the classic's source writes it; this.<name> is read from self.
  const value=(node,self={})=>{
    switch(node?.type){
      case "StringLiteral":case "NumericLiteral":case "BooleanLiteral":return node.value;
      case "ObjectExpression":return Object.fromEntries(node.properties.map(property=>[property.key.name??property.key.value,value(property.value,self)]));
      case "ArrayExpression":return node.elements.map(element=>value(element,self));
      case "BinaryExpression":if(node.operator==="*")return value(node.left,self)*value(node.right,self);break;
      case "NewExpression":if(node.callee.name==="Set")return new Set(value(node.arguments[0],self));break;
      case "MemberExpression":if(node.object.type==="ThisExpression"&&Object.hasOwn(self,node.property.name))return self[node.property.name];break;
    }
    throw new Error("ui/src/rpc.js has an expression this test cannot read: "+node?.type);
  };
  const declared=name=>nodes.find(node=>node.type==="VariableDeclarator"&&node.id.name===name)?.init;
  const harnessStart=value(declared("HARNESS_START_METHODS")),wait=declared("requestTimeoutMs")?.body;
  assert.equal(wait?.type,"ConditionalExpression","the classic's requestTimeoutMs chooses between two waits");
  assert.deepEqual([wait.test.callee?.object?.name,wait.test.callee?.property?.name],["HARNESS_START_METHODS","has"],"by whether the method may start the harness");
  const initialize=nodes.find(node=>node.type==="CallExpression"&&node.callee.type==="MemberExpression"&&node.callee.object.type==="ThisExpression"&&node.callee.property.name==="request"&&node.arguments[0]?.value==="initialize");
  assert.ok(initialize,"the classic sends initialize");
  return {
    harnessStart,
    timeoutMs:method=>value(harnessStart.has(method)?wait.consequent:wait.alternate),
    initializeParams:clientVersion=>value(initialize.arguments[1],{clientVersion}),
  };
}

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
// A relay older than the hello (before S1-6): initialize answered as src/agent-relay.mjs answers it, every other method unknown
// (-32601), the hello among them.
const relayBeforeHello=message=>message.method==="initialize"
  ?{result:{userAgent:"trebell-agent-relay",capabilities:{experimentalApi:true}}}
  :{error:{code:-32601,message:`Unsupported external-agent RPC method: ${message.method}`}};

function client(url,extra={}){
  const changes=[],state={};
  const socket=new AgentSocket({url,clientVersion:"9.9.9",onChange:patch=>{changes.push(patch);Object.assign(state,patch)},...extra});
  return {socket,changes,state};
}

test("a fresh connection sends initialize, trebell/hello and initialized, each after the answer before it, and a server without the hello leaves it ready",async t=>{
  const server=await standIn({answer:relayBeforeHello,answerDelayMs:80});t.after(()=>server.close());
  const {socket,changes,state}=client(server.url);t.after(()=>socket.stop());
  socket.start();
  await until(()=>state.status==="ready",10_000,"ready");
  const [connection]=server.connections;
  assert.deepEqual(connection.messages.map(message=>message.method),["initialize","trebell/hello","initialized"]);
  const [initialize,hello,initialized]=connection.messages;
  assert.ok(hello.at>=connection.answeredAt.get(initialize.id),"the hello waits for initialize's answer");
  assert.ok(initialized.at>=connection.answeredAt.get(hello.id),"initialized waits for the hello's answer");
  assert.equal(initialized.id,undefined,"initialized is a notification");
  // A bare socket without the app's handlers still advertises nothing. The app names the four requests it can answer.
  // It asks to send in every harness this build can drive. The server's answer decides, socket by socket.
  assert.deepEqual(hello.params,{protocol:1,accepts:[...HELLO_FEATURES],answers:[],harnessSends:[...HARNESS_SENDERS]});
  assert.deepEqual(HELLO_FEATURES,["timeline","streamIdentity","segments","phases","submit","threadFeed","itemRead","toolAccess","harnesses","jobs","connections","usage"]);
  assert.deepEqual(ANSWERED_REQUESTS,["item/tool/requestApproval","item/tool/requestUserInput","mcpServer/elicitation/request","item/tool/call"]);
  assert.deepEqual(changes.map(change=>change.status).filter(Boolean),["connecting","initializing","hello","ready"]);
  assert.deepEqual({hello:state.hello,protocol:state.protocol,features:state.features,attempt:state.attempt,error:state.error},{hello:"noHello",protocol:null,features:[],attempt:0,error:null});
  assert.equal(socket.ready,true);
});

test("initialize carries the classic client's params under the new UI's own client name",async t=>{
  const server=await standIn({answer:relayBeforeHello});t.after(()=>server.close());
  const {socket,state}=client(server.url);t.after(()=>socket.stop());socket.start();
  await until(()=>state.status==="ready");
  const nextInit=server.connections[0].messages.find(message=>message.method==="initialize").params;
  // What the classic client (ui/src/rpc.js) sends for the same version, as its source writes it.
  const classicInit=(await classicRpc()).initializeParams("9.9.9");
  assert.deepEqual([classicInit.clientInfo.name,classicInit.clientInfo.version],["trebell-code","9.9.9"]);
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

test("WIRE-HELLO-01: a window can send only in the harnesses its own socket granted whole, and a drop takes the grant with it",async t=>{
  const reads=["timeline","streamIdentity","segments","itemRead"],every=[...reads,"submit"],relays=RELAY_THREAD_OWNERS;
  const given=(features,relayThreads,harnessSends)=>({result:{protocol:1,features,relayThreads,harnessSends,server:{version:"2.1.6"},serverNowMs:Date.now()}});
  const answers=[
    given(every,relays,[...HARNESS_SENDERS]),given(every,["claude"],["claude"]),given(every,relays,["native"]),
    // Without the submit, without the read of a harness it names, with a harness this window does not know, twice the same, or no list.
    given(reads,relays,["claude"]),given(every,["claude"],["claude","cursor"]),given(every,relays,["claude","other"]),
    given(every,relays,["claude","claude"]),given(every,relays,"claude"),given(every,relays,undefined),
  ];
  const server=await standIn({answer:(message,connection)=>message.method==="trebell/hello"?answers[server.connections.indexOf(connection)]:{result:{}}});
  t.after(()=>server.close());
  const expected=[[...HARNESS_SENDERS],["claude"],["native"],[],[],[],[],[],[]];
  for(const answer of answers){
    const {socket,changes,state}=client(server.url),at=answers.indexOf(answer);socket.start();
    await until(()=>state.status==="ready",10_000,"answer "+at);
    assert.deepEqual(state.harnessSends,expected[at],"answer "+at);
    if(at===0){
      server.connections[0].socket.close();await until(()=>changes.some(change=>change.status==="dropped"));
      assert.deepEqual(changes.find(change=>change.status==="dropped").harnessSends,[]);
    }
    socket.stop();await until(()=>state.status==="stopped");assert.deepEqual(state.harnessSends,[]);
  }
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
  // The relay answers the hello (S1-6): version 1, with the features of the window's it has, the timeline reads, Native's text as
  // segments (S1-7a), its turn's phases (S1-7b), the submit (S1-10a) and the thread feed (S1-11).
  assert.deepEqual({hello:connection.hello,protocol:connection.protocol,features:connection.features,serverVersion:connection.serverVersion},
    {hello:"answered",protocol:1,features:["timeline","streamIdentity","segments","phases","submit","threadFeed","itemRead","toolAccess","harnesses","jobs","connections","usage"],serverVersion:"socket-test"});
  // The connection carries requests: one the relay knows is answered.
  assert.ok(await socket.request("thread/list",{limit:1}));
});

test("a dropped socket connects again 500 ms after the drop and says hello again, starting classic: the dropped socket's hello answer is gone until the new one's comes",async t=>{
  // The first socket's hello is answered with version 1's timeline, the second's by a server that speaks only versions 2 and 3, and
  // the third's as a relay older than the hello answers it.
  const hellos=[
    {result:{protocol:1,features:["timeline"],server:{version:"2.1.6"},serverNowMs:Date.now()}},
    {error:{code:-32602,message:"This server speaks versions 2 and 3 of the new UI's protocol.",data:{protocols:[2,3]}}},
  ];
  const server=await standIn({answer:(message,connection)=>{const hello=hellos[server.connections.indexOf(connection)];return message.method==="trebell/hello"&&hello?hello:relayBeforeHello(message)},answerDelayMs:30});
  t.after(()=>server.close());
  const {socket,changes,state}=client(server.url);t.after(()=>socket.stop());socket.start();
  await until(()=>state.status==="ready");
  assert.deepEqual({hello:state.hello,protocol:state.protocol,features:state.features},{hello:"answered",protocol:1,features:["timeline"]});
  const droppedAt=Date.now();server.connections[0].socket.close();
  await until(()=>server.connections.length===2&&state.status==="ready",10_000,"the second connection");
  const reopenedAfter=server.connections[1].openedAt-droppedAt;
  assert.ok(reopenedAfter>=400&&reopenedAfter<2_000,"reconnected after "+reopenedAfter+" ms");
  assert.ok(changes.some(change=>change.status==="dropped"&&change.attempt===1),"the drop is reported as the first failed attempt");
  assert.deepEqual(server.connections[1].messages.map(message=>message.method),["initialize","trebell/hello","initialized"]);
  assert.equal(state.attempt,0);
  assert.deepEqual({hello:state.hello,protocol:state.protocol,features:state.features,serverProtocols:state.serverProtocols},{hello:"otherVersion",protocol:null,features:[],serverProtocols:[2,3]});
  server.connections[1].socket.close();
  await until(()=>server.connections.length===3&&state.status==="ready",10_000,"the third connection");
  assert.deepEqual({hello:state.hello,serverProtocols:state.serverProtocols},{hello:"noHello",serverProtocols:[]});
  // The store's connection after each change, from its first state: from each socket's connecting until it is ready, the window keeps
  // no hello answer of a socket before it (WIRE-HELLO-01: the flag lives with the socket).
  const states=[];changes.reduce((before,change)=>{const after={...before,...change};states.push(after);return after},INITIAL_CONNECTION);
  const connecting=states.flatMap((item,index)=>item.status==="connecting"?[index]:[]);
  assert.equal(connecting.length,3);
  for(const start of connecting){
    const end=states.findIndex((item,index)=>index>start&&item.status==="ready");
    assert.ok(end>start,"each socket gets ready");
    for(const item of states.slice(start,end))assert.deepEqual({hello:item.hello,protocol:item.protocol,features:item.features,serverProtocols:item.serverProtocols},
      {hello:"waiting",protocol:null,features:[],serverProtocols:[]},"while "+item.status+" after connecting");
  }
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
  const classic=await classicRpc();
  assert.ok(classic.harnessStart.has("turn/start")&&classic.harnessStart.has("thread/start"),"the classic's methods that may start the harness");
  for(const method of [...classic.harnessStart,"thread/list","thread/read","trebell/hello","initialize"])assert.equal(requestTimeoutMs(method),classic.timeoutMs(method),method);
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

// The relay gives each of its requests to one window, takes an answer only from that window, and asks another only once that window
// closes (src/agent-relay.mjs, serverRequest and the socket's close): a request a window keeps unanswered waits there, so the window
// refuses at once every request it does not take.
test("a request of the server's that the app does not take is refused at once with -32601 on the socket it came on, and notifications go to the app",async t=>{
  const server=await standIn({answer:relayBeforeHello});t.after(()=>server.close());
  const notifications=[],offered=[];
  // As the app starts its socket (ui-next/src/socket/connection.ts), with no handler for requests, and with one that takes none.
  const plain=client(server.url,{onNotification:message=>notifications.push(message)});t.after(()=>plain.socket.stop());
  const declining=client(server.url,{onServerRequest:request=>{offered.push(request.id);return false}});t.after(()=>declining.socket.stop());
  plain.socket.start();await until(()=>plain.state.status==="ready");
  declining.socket.start();await until(()=>declining.state.status==="ready");
  const [first,second]=server.connections,sentAt=Date.now();
  first.socket.send(JSON.stringify({id:"agent-7",method:"item/tool/requestApproval",params:{threadId:"th-1"}}));
  first.socket.send(JSON.stringify({id:"agent-8",method:"item/tool/call",params:{threadId:"th-1",namespace:"trebell_browser",tool:"snapshot",arguments:{}}}));
  first.socket.send(JSON.stringify({method:"thread/status/changed",params:{threadId:"th-1"}}));
  second.socket.send(JSON.stringify({id:"agent-9",method:"item/tool/requestUserInput",params:{threadId:"th-1"}}));
  const answered=connection=>connection.messages.filter(message=>message.method===undefined&&message.id!==undefined);
  await until(()=>answered(first).length===2&&answered(second).length===1,5_000,"the refusals");
  assert.deepEqual(answered(first).map(({at,...message})=>message),[{id:"agent-7",error:REFUSED},{id:"agent-8",error:REFUSED}]);
  assert.deepEqual(answered(second).map(({at,...message})=>message),[{id:"agent-9",error:REFUSED}]);
  assert.deepEqual(offered,["agent-9"],"the app's handler is offered the request first");
  for(const message of [...answered(first),...answered(second)])assert.ok(message.at-sentAt<1_000,"refused at once: "+(message.at-sentAt)+" ms");
  await until(()=>notifications.length,5_000,"the notification");
  assert.deepEqual(notifications,[{method:"thread/status/changed",params:{threadId:"th-1"}}]);
});

test("a request the app takes waits for the app's answer, which goes once, on the socket the request came on and never on a later one",async t=>{
  const server=await standIn({answer:relayBeforeHello});t.after(()=>server.close());
  const requests=[];
  const {socket,state}=client(server.url,{onServerRequest:request=>{requests.push(request);return true}});t.after(()=>socket.stop());
  socket.start();await until(()=>state.status==="ready");
  const [first]=server.connections;
  first.socket.send(JSON.stringify({id:"agent-1",method:"item/tool/requestUserInput",params:{threadId:"th-1",questions:[]}}));
  first.socket.send(JSON.stringify({id:"agent-2",method:"item/tool/requestApproval",params:{threadId:"th-1"}}));
  await until(()=>requests.length===2,5_000,"both requests");
  assert.deepEqual(requests.map(({id,method,params})=>({id,method,params})),[
    {id:"agent-1",method:"item/tool/requestUserInput",params:{threadId:"th-1",questions:[]}},
    {id:"agent-2",method:"item/tool/requestApproval",params:{threadId:"th-1"}},
  ]);
  await sleep(200);
  assert.equal(first.messages.some(message=>message.id==="agent-1"||message.id==="agent-2"),false,"a request the app takes waits for its answer");
  assert.equal(socket.answer(requests[0],{answers:{q1:{answers:["node --test"]}}}),true);
  await until(()=>first.messages.some(message=>message.id==="agent-1"),5_000,"the answer");
  assert.equal(socket.answer(requests[0],{answers:{}}),false,"a request is answered once");
  assert.equal(socket.refuse(requests[0],-32601,"Refused."),false);
  // The socket drops before the approval is answered, and the next one is ready: the dropped socket's request has gone with it.
  first.socket.close();
  await until(()=>server.connections.length===2&&state.status==="ready",10_000,"the second connection");
  assert.equal(socket.answer(requests[1],{decision:"accept"}),false,"an answer whose socket has closed is not sent");
  assert.equal(socket.refuse(requests[1],-32601,"Refused."),false);
  await sleep(200);
  assert.deepEqual(first.messages.filter(message=>message.id==="agent-1").map(({at,...message})=>message),[{id:"agent-1",result:{answers:{q1:{answers:["node --test"]}}}}]);
  assert.equal(server.connections.some(connection=>connection.messages.some(message=>message.id==="agent-2")),false,"nor on the new socket");
});

// A window of the classic UI, as a plain socket: its requests, and the messages the server sends it.
async function plainWindow(url){
  const socket=new WebSocket(url);await new Promise((resolve,reject)=>{socket.addEventListener("open",resolve,{once:true});socket.addEventListener("error",reject,{once:true})});
  const messages=[],pending=new Map();let nextId=0;
  socket.addEventListener("message",event=>{
    const message=JSON.parse(String(event.data));
    if(message.method===undefined&&pending.has(message.id)){const settle=pending.get(message.id);pending.delete(message.id);if(message.error)settle.reject(new Error(message.error.message));else settle.resolve(message.result);return}
    messages.push(message);
  });
  return {socket,messages,
    request:(method,params={})=>new Promise((resolve,reject)=>{const id=++nextId;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))}),
    close:()=>new Promise(resolve=>{if(socket.readyState===socket.CLOSED)return resolve();socket.addEventListener("close",resolve,{once:true});socket.close()})};
}

// The relay gives a request only to a window whose hello names its method (S1-6), and the app names none yet, so here the new UI's
// window names approvals in its hello while its app takes none: the refusal is the socket's own guard for a request it is given anyway.
test("on Trebell's own relay, a classic window's approval asked again of a new UI window whose hello names approvals, when the classic window closes, is refused at once by a window whose app does not take it, and the turn goes on instead of waiting there",{timeout:60_000},async t=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-next-socket-refuse-")),repo=join(root,"repo");await mkdir(repo,{recursive:true});
  const env={...process.env,TREBELL_HOME:join(root,"home")},state=new TrebellStateStore(env);
  state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",modelProvider:"agentrouter",activeEnvironmentId:null});
  const runtimeManager=new AgentRuntimeManager({state,env}),threadStore=new AgentThreadStore(env),toolResults=[];let calls=0;
  // A scripted model, so no provider is reached: it asks to run a command that writes ran.txt, which Supervised asks the person about,
  // then ends its turn with what it was told.
  const nativeProviderTurn=async request=>{
    calls++;
    const reply=(text,toolCalls=[])=>({id:"refused-"+calls,provider:request.provider,model:request.model,text,toolCalls,finishReason:toolCalls.length?"tool_calls":"stop",usage:{}});
    if(request.toolChoice==="none")return reply('{"status":"complete","unresolved":[],"reason":"The command was not run."}');
    if(request.messages.at(-1)?.role==="tool"){toolResults.push(JSON.stringify(request.messages.at(-1).content));return reply("The command was not run.")}
    return reply("",[{id:"run-"+calls,namespace:"trebell_terminal",name:"run",arguments:JSON.stringify({command:process.execPath,args:["-e","require('fs').writeFileSync('ran.txt','A')"],cwd:".",timeout_ms:30000})}]);
  };
  const httpServer=createServer((_req,res)=>{res.writeHead(404);res.end()});
  const relay=attachAgentRelay(httpServer,{runtimeManager,threadStore,terminals:{},state,contextEngine:new ContextEngine(),nativeProviderTurn,version:"socket-test"});
  await new Promise(resolve=>httpServer.listen(0,"127.0.0.1",resolve));
  const url=`ws://127.0.0.1:${httpServer.address().port}/api/agent/ws`;
  let classic=null,next=null;
  t.after(async()=>{next?.stop();await classic?.close();await relay.close();await new Promise(resolve=>httpServer.close(resolve));await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100})});
  classic=await plainWindow(url);
  await classic.request("initialize",{clientInfo:{name:"trebell-code",version:"9.9.9"}});
  classic.socket.send(JSON.stringify({method:"initialized",params:{}}));
  const thread=(await classic.request("thread/start",{model:"model-a",modelProvider:"agentrouter",cwd:repo,projectless:false,permissionProfile:"supervised",dynamicTools:[]})).thread;
  const turn=(await classic.request("turn/start",{threadId:thread.id,model:"model-a",modelProvider:"agentrouter",permissionProfile:"supervised",input:[{type:"text",text:"Write ran.txt"}]})).turn;
  const asked=await until(()=>classic.messages.find(message=>message.method==="item/tool/requestApproval"),15_000,"the classic window's approval");
  // A page of the new UI opens on the same server, its socket started as ui-next/src/socket/connection.ts starts it but with a hello
  // that names approvals, with every frame it gets and sends recorded.
  const frames=[],nextState={};
  next=new AgentSocket({url,clientVersion:"9.9.9",accepts:HELLO_FEATURES,answers:["item/tool/requestApproval"],onChange:patch=>Object.assign(nextState,patch),createSocket:address=>{
    const socket=new WebSocket(address),send=socket.send.bind(socket);
    socket.send=data=>{frames.push({way:"sent",message:JSON.parse(data),at:Date.now()});send(data)};
    socket.addEventListener("message",event=>frames.push({way:"got",message:JSON.parse(String(event.data)),at:Date.now()}));
    return socket;
  }});
  next.start();await until(()=>nextState.status==="ready",15_000,"the new UI's socket ready");
  // The classic window closes (a reload, say) while its approval waits: the relay asks it again of the newest window open.
  await classic.close();
  const given=await until(()=>frames.find(frame=>frame.way==="got"&&frame.message.id===asked.id),10_000,"the approval asked again of the new UI");
  assert.equal(given.message.method,"item/tool/requestApproval");
  const refusal=await until(()=>frames.find(frame=>frame.way==="sent"&&frame.message.id===asked.id),5_000,"the new UI's refusal");
  assert.deepEqual(refusal.message,{id:asked.id,error:REFUSED});
  assert.ok(refusal.at-given.at<1_000,"refused at once: "+(refusal.at-given.at)+" ms");
  // The approval's wait ends with the refusal: the command does not run, the model is told so, and the turn goes on to its end.
  const status=()=>threadStore.get(thread.id).turns.find(item=>item.id===turn.id)?.status;
  await until(()=>status()!=="inProgress",15_000,"the end of the turn");
  assert.equal(status(),"completed");
  assert.equal(await readFile(join(repo,"ran.txt"),"utf8").then(()=>true,()=>false),false,"the command did not run");
  assert.equal(toolResults.length,1,"the model gets one answer for its call");
  assert.match(toolResults[0],/Not run/);
});

// The development build checks every answer the window gets against the wire contract (ui-next/src/protocol/dev-check.ts). The socket's
// own answers decide which features are on, so the socket hands them to the check itself: initialize's and the hello's, with their
// methods, an error answer as it came. Answers to the app's own requests are the timeline adapter's to check, not the socket's.
test("the socket hands its own answers, initialize's and the hello's (a result or an error), to the contract check with their methods, and no other",async t=>{
  const helloAnswer={protocol:1,features:["timeline"],server:{version:"2.1.6"},serverNowMs:Date.now()};
  const older=await standIn({answer:relayBeforeHello});t.after(()=>older.close());
  const newer=await standIn({answer:message=>message.method==="trebell/hello"?{result:helloAnswer}:relayBeforeHello(message)});t.after(()=>newer.close());
  const seen=[];
  for(const server of [older,newer]){
    const checked=[];
    const {socket,state}=client(server.url,{check:(message,method)=>checked.push({method,message})});t.after(()=>socket.stop());
    socket.start();await until(()=>state.status==="ready");
    await socket.request("thread/list",{limit:1}).catch(()=>{});
    seen.push(checked.map(({method,message})=>({method,...message})));
  }
  const relayError={code:-32601,message:"Unsupported external-agent RPC method: trebell/hello"};
  assert.deepEqual(seen,[
    [{method:"initialize",id:1,result:{userAgent:"trebell-agent-relay",capabilities:{experimentalApi:true}}},{method:"trebell/hello",id:2,error:relayError}],
    [{method:"initialize",id:1,result:{userAgent:"trebell-agent-relay",capabilities:{experimentalApi:true}}},{method:"trebell/hello",id:2,result:helloAnswer}],
  ]);
});
