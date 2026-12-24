// The server's own window on the Codex relay (relay.connect), and what the relay settles between the windows that follow one thread: who
// still follows it, and which one of them runs a call of a window's tool.
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { WebSocket, WebSocketServer } from "ws";
import { attachCodexRelay } from "../src/codex-relay.mjs";

const INITIALIZE={clientInfo:{name:"trebell-code",title:"Trebell Code",version:"0"},capabilities:{experimentalApi:true}};
async function until(done,what){const end=Date.now()+5000;while(!done()){assert.ok(Date.now()<end,"timed out: "+what);await new Promise(resolve=>setTimeout(resolve,5))}}

// An app-server that keeps, for each connection, what it got. A thread's messages go to the connections that started or resumed it.
async function appServer(){
  const wss=new WebSocketServer({port:0,host:"127.0.0.1"}),connections=[];await once(wss,"listening");
  wss.on("connection",ws=>{
    const connection={ws,got:[],follows:new Set()};connections.push(connection);
    ws.on("message",data=>{
      const message=JSON.parse(String(data));connection.got.push(message);if(!message.method||message.id==null)return;
      const threadId=message.params?.threadId??"new-thread";
      if(["thread/start","thread/resume"].includes(message.method))connection.follows.add(threadId);
      if(message.method==="thread/unsubscribe")connection.follows.delete(threadId);
      ws.send(JSON.stringify({id:message.id,result:/^thread\/(start|resume)$/.test(message.method)?{thread:{id:threadId}}:{method:message.method}}));
    });
  });
  return {
    url:`ws://127.0.0.1:${wss.address().port}`,connections,
    tell(message){for(const connection of connections)if(connection.follows.has(message.params.threadId)&&connection.ws.readyState===1)connection.ws.send(JSON.stringify(message))},
    close(){for(const {ws} of connections)ws.terminate();return new Promise(resolve=>wss.close(resolve))},
  };
}
async function world(t,hooks={}){
  const server=await appServer(),http=createServer((_req,res)=>res.writeHead(404).end());
  const relay=attachCodexRelay(http,{targetUrl:server.url,resolveTarget:message=>message.params?.threadId?{key:"thread:"+message.params.threadId,url:server.url}:{key:"catalog",url:server.url},...hooks});
  http.listen(0,"127.0.0.1");await once(http,"listening");
  t.after(async()=>{relay.close();await server.close();http.close()});
  return {server,relay,
    own(){
      const got=[],closed=[];let next=1;const window=relay.connect({initialize:INITIALIZE,onMessage:message=>got.push(message),onClose:end=>closed.push(end)});
      return {...window,got,closed,async request(method,params={}){const id="own-"+next++;window.send({id,method,params});await until(()=>got.some(message=>message.id===id&&!message.method),method);return got.find(message=>message.id===id&&!message.method)}};
    },
    async classic(){
      const ws=new WebSocket(`ws://127.0.0.1:${http.address().port}/api/codex/ws`),got=[];let next=1;ws.on("message",data=>got.push(JSON.parse(String(data))));await once(ws,"open");
      const window={ws,got,send:message=>ws.send(JSON.stringify(message)),async request(method,params={}){const id=next++;window.send({id,method,params});await until(()=>got.some(message=>message.id===id&&!message.method),method);return got.find(message=>message.id===id&&!message.method)}};
      await window.request("initialize",{clientInfo:{name:"classic"}});window.send({method:"initialized",params:{}});return window;
    }};
}

test("the server's own window opens each thread's app-server with its own initialize, passes every hook, and hears that thread",async t=>{
  const seen={client:[],server:[]},{server,own}=await world(t,{onClientMessage:message=>seen.client.push(message.method),onServerMessage:(message,route)=>seen.server.push(message.method??route.requestMethod)});
  const window=own();
  assert.deepEqual((await window.request("thread/resume",{threadId:"t1",excludeTurns:true})).result,{thread:{id:"t1"}});
  assert.deepEqual(server.connections.map(connection=>connection.got.map(message=>message.method)),[["initialize","initialized","thread/resume"]],"no catalog connection");
  assert.deepEqual(server.connections[0].got[0].params,INITIALIZE);
  server.tell({method:"item/agentMessage/delta",params:{threadId:"t1",turnId:"u",itemId:"i",delta:"Hello"}});
  await until(()=>window.got.length===2,"the delta");
  assert.deepEqual(window.got[1],{method:"item/agentMessage/delta",params:{threadId:"t1",turnId:"u",itemId:"i",delta:"Hello"}});
  assert.deepEqual(seen,{client:["thread/resume"],server:["thread/resume","item/agentMessage/delta"]});
});

test("the server's own window closes once when its app-server goes, and a failed app-server fails the request alone",async t=>{
  const {server,relay,own}=await world(t),window=own();
  await window.request("thread/resume",{threadId:"t1"});
  server.connections[0].ws.terminate();await until(()=>window.closed.length,"the close");
  assert.equal(window.closed.length,1);window.close();assert.equal(window.closed.length,1);assert.equal(relay.followers("t1"),0);
  const gone=createServer();gone.listen(0,"127.0.0.1");await once(gone,"listening");const url=`ws://127.0.0.1:${gone.address().port}`;await new Promise(resolve=>gone.close(resolve));
  const other=attachCodexRelay(createServer(),{targetUrl:url,resolveTarget:()=>({key:"thread:t2",url})});t.after(()=>other.close());
  const got=[],closed=[],alone=other.connect({initialize:INITIALIZE,onMessage:message=>got.push(message),onClose:()=>closed.push(1)});
  alone.send({id:"a",method:"thread/resume",params:{threadId:"t2"}});await until(()=>got.length,"the refusal");
  assert.ok(got[0].error.message);assert.deepEqual(closed,[]);
});

test("Trebell's own params reach the hooks and never Codex",async t=>{
  const hooked=[],{server,own}=await world(t,{onClientMessage:message=>hooked.push(message.params),transformClientMessage:message=>message});
  await own().request("turn/start",{threadId:"t1",input:[],_trebellPermissionMode:"edits",_trebellThreadId:"t1"});
  assert.equal(hooked[0]._trebellPermissionMode,"edits");
  assert.deepEqual(server.connections[0].got.at(-1).params,{threadId:"t1",input:[]});
});

test("a thread counts as left only once no window follows it: another that lets it go, or closes, leaves the server's own, and the other way round",async t=>{
  const left=[],{relay,own,classic}=await world(t,{onUnfollowed:id=>left.push(id)});
  const window=own(),other=await classic();
  await window.request("thread/resume",{threadId:"t1"});await other.request("thread/resume",{threadId:"t1"});
  assert.deepEqual([relay.followers("t1"),relay.followers("t1",{own:true}),relay.followers("t1",{own:false}),relay.followers("t2")],[2,1,1,0]);
  await other.request("thread/unsubscribe",{threadId:"t1"});assert.equal(relay.followers("t1"),1);
  await other.request("thread/resume",{threadId:"t1"});window.close();
  assert.deepEqual([relay.followers("t1"),left],[1,[]],"the other window still shows it");
  const next=own();await next.request("thread/start",{});assert.equal(relay.followers("new-thread"),1);
  next.close();assert.deepEqual(left,["new-thread"]);
  other.ws.close();await until(()=>relay.followers("t1")===0,"the socket's close");assert.deepEqual(left,["new-thread"],"a window's own close stops nothing, as before");
});

test("a call of a window's tool runs in one window: the one that sent the thread's turn, else the first it reaches",async t=>{
  const answered=[],{server,own,classic}=await world(t,{handleServerRequest:message=>{if(message.params.namespace==="trebell_repo"){answered.push(message.id);return {handled:true,result:{success:true}}}}});
  const window=own(),other=await classic();
  await window.request("thread/resume",{threadId:"t1"});await other.request("thread/resume",{threadId:"t1"});
  const calls=who=>who.got.filter(message=>message.method==="item/tool/call").map(message=>message.params.callId);
  const call=(id,namespace="trebell_browser")=>server.tell({id,method:"item/tool/call",params:{threadId:"t1",turnId:"u",callId:"call-"+id,namespace,tool:"click",arguments:{}}});
  await other.request("turn/start",{threadId:"t1",input:[]});call(1);await until(()=>calls(other).length===1,"the sender's call");
  await window.request("turn/start",{threadId:"t1",input:[]});call(2);await until(()=>calls(window).length===1,"the next sender's call");
  call(3,"trebell_repo");await until(()=>answered.length===1,"the server's own answer");
  window.close();call(4);await until(()=>calls(other).length===2,"the call once its sender has gone");
  await new Promise(resolve=>setTimeout(resolve,50));
  assert.deepEqual([calls(other),calls(window),answered],[["call-1","call-4"],["call-2"],[3]]);
  // Approvals still go to every window that follows the thread: whichever the person is at answers.
  const third=own();await third.request("thread/resume",{threadId:"t1"});
  server.tell({id:5,method:"item/commandExecution/requestApproval",params:{threadId:"t1",turnId:"u",itemId:"i",command:"npm test"}});
  await until(()=>[third,other].every(who=>who.got.some(message=>message.method==="item/commandExecution/requestApproval")),"both approvals");
});
