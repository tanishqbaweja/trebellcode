import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp,rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket,WebSocketServer } from "ws";
import { createGuiServer } from "../src/gui-server.mjs";

// Codex's thread/tokenUsage/updated: total is the thread's running total, last the newest model request's usage.
const FIELDS=["totalTokens","inputTokens","cachedInputTokens","cacheWriteInputTokens","outputTokens","reasoningOutputTokens"];
const request=(input,output,{cached=0,write=0,reasoning=0}={})=>({totalTokens:input+output,inputTokens:input,cachedInputTokens:cached,cacheWriteInputTokens:write,outputTokens:output,reasoningOutputTokens:reasoning});
const add=(...items)=>Object.fromEntries(FIELDS.map(key=>[key,items.reduce((sum,item)=>sum+(item[key]||0),0)]));
const update=(total,last)=>({total,last,modelContextWindow:200_000});
const usageModule=()=>import("../src/codex-turn-usage.mjs");

test("A Codex turn counts the growth of the thread's total over all its model requests",async()=>{
  const {createCodexTurnUsage}=await usageModule(),usage=createCodexTurnUsage();
  const earlier=request(40_000,6_000,{cached:30_000}),r1=request(9_000,400,{cached:8_000}),r2=request(9_600,700,{cached:9_000,reasoning:200}),r3=request(10_200,1_100,{cached:9_500,write:300});
  assert.equal(usage.update({threadId:"t",turnId:"turn-0",tokenUsage:update(earlier,earlier),running:false}),null,"a turn that does not run records nothing");
  usage.update({threadId:"t",turnId:"turn-1",tokenUsage:update(add(earlier,r1),r1),running:true});
  usage.update({threadId:"t",turnId:"turn-1",tokenUsage:update(add(earlier,r1,r2),r2),running:true});
  assert.deepEqual(usage.update({threadId:"t",turnId:"turn-1",tokenUsage:update(add(earlier,r1,r2,r3),r3),running:true}),add(r1,r2,r3),"three requests count as three");
});

test("The first Codex update with no earlier total uses the request's own usage, and so does a total that went down",async()=>{
  const {createCodexTurnUsage}=await usageModule(),usage=createCodexTurnUsage();
  const restored=request(120_000,9_000),r1=request(8_000,500),r2=request(8_400,900);
  assert.deepEqual(usage.update({threadId:"t",turnId:"turn-1",tokenUsage:update(add(restored,r1),r1),running:true}),r1,"after a resume the thread's whole total is not this turn's");
  assert.deepEqual(usage.update({threadId:"t",turnId:"turn-1",tokenUsage:update(add(restored,r1,r2),r2),running:true}),add(r1,r2));
  const compacted=request(3_000,600),r3=request(3_000,600);
  assert.deepEqual(usage.update({threadId:"t",turnId:"turn-1",tokenUsage:update(compacted,r3),running:true}),add(r1,r2,r3),"a smaller total (a compaction) counts its last request");
  const r4=request(3_500,250);
  assert.deepEqual(usage.update({threadId:"t",turnId:"turn-1",tokenUsage:update(add(compacted,r4),r4),running:true}),add(r1,r2,r3,r4),"and the growth from there");
});

test("A late Codex update for a finished turn changes nothing and only moves the thread's total along",async()=>{
  const {createCodexTurnUsage}=await usageModule(),usage=createCodexTurnUsage();
  const r1=request(5_000,300),r2=request(5_500,450),late=request(200,20),next=request(6_000,500);
  usage.update({threadId:"t",turnId:"turn-1",tokenUsage:update(r1,r1),running:true});
  assert.deepEqual(usage.update({threadId:"t",turnId:"turn-1",tokenUsage:update(add(r1,r2),r2),running:true}),add(r1,r2));
  assert.equal(usage.update({threadId:"t",turnId:"turn-1",tokenUsage:update(add(r1,r2,late),late),running:false}),null);
  assert.deepEqual(usage.update({threadId:"t",turnId:"turn-2",tokenUsage:update(add(r1,r2,late,next),next),running:true}),next,"the next turn counts only its own requests");
});

test("Copies of a Codex update that other windows get count once, in any order, and parts never exceed their whole",async()=>{
  const {createCodexTurnUsage}=await usageModule(),usage=createCodexTurnUsage();
  const r1=request(5_000,300),r2=request(5_500,450),first=update(r1,r1),second=update(add(r1,r2),r2);
  for(const item of [first,first,second,first,second])usage.update({threadId:"t",turnId:"turn-1",tokenUsage:item,running:true});
  assert.deepEqual(usage.update({threadId:"t",turnId:"turn-1",tokenUsage:second,running:true}),null,"a copy records nothing new");
  const r3=request(6_000,500);
  assert.deepEqual(usage.update({threadId:"t",turnId:"turn-1",tokenUsage:update(add(r1,r2,r3),r3),running:true}),add(r1,r2,r3));
  const odd=createCodexTurnUsage(),bad={totalTokens:150,inputTokens:100,cachedInputTokens:180,cacheWriteInputTokens:120,outputTokens:50,reasoningOutputTokens:70};
  assert.deepEqual(odd.update({threadId:"t",turnId:"turn-1",tokenUsage:update(bad,bad),running:true}),{totalTokens:150,inputTokens:100,cachedInputTokens:100,cacheWriteInputTokens:100,outputTokens:50,reasoningOutputTokens:50});
});

test("Codex updates with no thread, no turn or no total are passed over and leave nothing behind",async()=>{
  const {createCodexTurnUsage}=await usageModule(),usage=createCodexTurnUsage(),r1=request(4_000,200),r2=request(4_400,350);
  for(const message of [undefined,{},{threadId:"t",turnId:"turn-1",running:true},{threadId:"t",turnId:"turn-1",tokenUsage:{last:r1},running:true},{threadId:"",turnId:"turn-1",tokenUsage:update(r1,r1),running:true},{threadId:"t",turnId:0,tokenUsage:update(r1,r1),running:true},{threadId:"t",turnId:"turn-1",tokenUsage:null,running:true}])
    assert.equal(usage.update(message),null);
  assert.deepEqual(usage.update({threadId:"t",turnId:"turn-1",tokenUsage:update(r1,r1),running:true}),r1,"the turn's first total is no copy of one passed over, and counts its request");
  assert.deepEqual(usage.update({threadId:"t",turnId:"turn-1",tokenUsage:update(add(r1,r2),r2),running:true}),add(r1,r2));
});

test("Codex counters given as text count, odd ones read as zero, and a first update with no request usage leaves the growth to the next",async()=>{
  const {createCodexTurnUsage}=await usageModule(),usage=createCodexTurnUsage();
  const text={totalTokens:"1200",inputTokens:"1000",cachedInputTokens:"600",cacheWriteInputTokens:"0",outputTokens:"200",reasoningOutputTokens:"50"};
  assert.deepEqual(usage.update({threadId:"text",turnId:"turn-1",tokenUsage:update(text,text),running:true}),request(1_000,200,{cached:600,reasoning:50}));
  const odd={totalTokens:-5,inputTokens:"many",cachedInputTokens:null,outputTokens:Number.NaN,reasoningOutputTokens:{}};
  assert.equal(usage.update({threadId:"odd",turnId:"turn-1",tokenUsage:update(odd,odd),running:true}),null,"every counter reads 0: nothing to record yet");
  const r1=request(3_000,100),r2=request(3_200,150),stray=request(10,1);
  assert.equal(usage.update({threadId:"t",turnId:"turn-1",tokenUsage:{total:r1},running:true}),null,"no request usage: nothing yet");
  assert.deepEqual(usage.update({threadId:"t",turnId:"turn-1",tokenUsage:update(add(r1,r2),stray),running:true}),r2,"the growth from the turn's first total, not the request usage given");
});

test("A late Codex update of another turn moves the thread's total along, and a turn found running again counts from its own late update",async()=>{
  const {createCodexTurnUsage}=await usageModule(),usage=createCodexTurnUsage();
  const r1=request(5_000,300),late=request(900,90),r2=request(5_600,420);
  assert.deepEqual(usage.update({threadId:"t",turnId:"turn-2",tokenUsage:update(r1,r1),running:true}),r1);
  assert.equal(usage.update({threadId:"t",turnId:"turn-1",tokenUsage:update(add(r1,late),late),running:false}),null);
  assert.deepEqual(usage.update({threadId:"t",turnId:"turn-2",tokenUsage:update(add(r1,late,r2),r2),running:true}),add(r1,r2),"turn-1's late request is not turn-2's");
  // The relay ended turn-2 (a read found the thread idle), and then finds it running again: its count starts over.
  const again=createCodexTurnUsage(),q1=request(4_000,200),lateOwn=request(700,60),q2=request(4_300,380);
  again.update({threadId:"t",turnId:"turn-2",tokenUsage:update(q1,q1),running:true});
  assert.equal(again.update({threadId:"t",turnId:"turn-2",tokenUsage:update(add(q1,lateOwn),lateOwn),running:false}),null);
  assert.deepEqual(again.update({threadId:"t",turnId:"turn-2",tokenUsage:update(add(q1,lateOwn,q2),q2),running:true}),q2);
});

test("A Codex turn's parts are held to their wholes in the usage given back, while its sum keeps them as counted",async()=>{
  const {createCodexTurnUsage}=await usageModule(),usage=createCodexTurnUsage();
  const first={totalTokens:150,inputTokens:100,cachedInputTokens:180,cacheWriteInputTokens:0,outputTokens:50,reasoningOutputTokens:70},more=request(300,40);
  assert.deepEqual(usage.update({threadId:"t",turnId:"turn-1",tokenUsage:update(first,first),running:true}),{totalTokens:150,inputTokens:100,cachedInputTokens:100,cacheWriteInputTokens:0,outputTokens:50,reasoningOutputTokens:50});
  assert.deepEqual(usage.update({threadId:"t",turnId:"turn-1",tokenUsage:update(add(first,more),more),running:true}),{totalTokens:490,inputTokens:400,cachedInputTokens:180,cacheWriteInputTokens:0,outputTokens:90,reasoningOutputTokens:70});
});

test("Codex usage keeps the 500 threads updated most lately, and a thread forgotten starts over",async()=>{
  const {createCodexTurnUsage}=await usageModule(),usage=createCodexTurnUsage(),r1=request(2_000,100),r2=request(2_300,140);
  for(let index=0;index<500;index++)usage.update({threadId:"thread-"+index,turnId:"turn-1",tokenUsage:update(r1,r1),running:true});
  // A copy still makes thread-0 the most lately updated, so thread-1 is the one a 501st thread pushes out.
  assert.equal(usage.update({threadId:"thread-0",turnId:"turn-1",tokenUsage:update(r1,r1),running:true}),null);
  usage.update({threadId:"thread-500",turnId:"turn-1",tokenUsage:update(r1,r1),running:true});
  assert.deepEqual(usage.update({threadId:"thread-0",turnId:"turn-1",tokenUsage:update(add(r1,r2),r2),running:true}),add(r1,r2),"kept: its sum goes on");
  assert.deepEqual(usage.update({threadId:"thread-1",turnId:"turn-1",tokenUsage:update(add(r1,r2),r2),running:true}),r2,"forgotten: it counts its newest request only");
});

test("A Codex turn's first update counts its own request, though the thread's total moved by turns the server never saw",async()=>{
  const {createCodexTurnUsage}=await usageModule(),usage=createCodexTurnUsage();
  const r1=request(6_000,300),unseen=request(20_000,2_500,{cached:15_000}),q1=request(7_000,450),q2=request(7_400,500);
  assert.deepEqual(usage.update({threadId:"t",turnId:"turn-1",tokenUsage:update(r1,r1),running:true}),r1);
  // Every window closed: turn-1's other requests and its end reached no one. Then turn-2 starts with a window open again.
  assert.deepEqual(usage.update({threadId:"t",turnId:"turn-2",tokenUsage:update(add(r1,unseen,q1),q1),running:true}),q1,"not the requests of the turn before");
  assert.deepEqual(usage.update({threadId:"t",turnId:"turn-2",tokenUsage:update(add(r1,unseen,q1,q2),q2),running:true}),add(q1,q2));
});

test("A Codex thread knows copies among its 64 newest totals, and takes a copy of an older one in again",async()=>{
  const {createCodexTurnUsage}=await usageModule(),usage=createCodexTurnUsage(),step=request(1_000,50),totals=[];
  for(let index=0;index<65;index++){totals.push(add(...Array(index+1).fill(step)));usage.update({threadId:"t",turnId:"turn-1",tokenUsage:update(totals[index],step),running:true})}
  assert.equal(usage.update({threadId:"t",turnId:"turn-1",tokenUsage:update(totals[1],step),running:true}),null,"the 64th newest total is still a copy");
  assert.deepEqual(usage.update({threadId:"t",turnId:"turn-1",tokenUsage:update(totals[0],step),running:true}),add(...Array(66).fill(step)),"the 65th newest is forgotten: a total lower than the newest, so its request counts");
});

test("Two Codex threads' updates, interleaved, each count their own requests, and one thread's total is no copy for another",async()=>{
  const {createCodexTurnUsage}=await usageModule(),usage=createCodexTurnUsage(),a1=request(3_000,100),a2=request(3_300,160),b2=request(7_400,280);
  assert.deepEqual(usage.update({threadId:"a",turnId:"turn-1",tokenUsage:update(a1,a1),running:true}),a1);
  assert.deepEqual(usage.update({threadId:"b",turnId:"turn-1",tokenUsage:update(a1,a1),running:true}),a1);
  assert.deepEqual(usage.update({threadId:"a",turnId:"turn-1",tokenUsage:update(add(a1,a2),a2),running:true}),add(a1,a2));
  assert.deepEqual(usage.update({threadId:"b",turnId:"turn-1",tokenUsage:update(add(a1,b2),b2),running:true}),add(a1,b2));
});

async function freePort(){const server=createServer();await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));const port=server.address().port;await new Promise(resolve=>server.close(resolve));return port}
async function connect(url){const ws=new WebSocket(url);await new Promise((resolve,reject)=>{ws.once("open",resolve);ws.once("error",reject)});return ws}
function rpcClient(ws){
  let id=0;
  return (method,params={})=>new Promise((resolve,reject)=>{
    const requestId=++id,onMessage=raw=>{const message=JSON.parse(String(raw));if(message.id!==requestId)return;ws.off("message",onMessage);if(message.error)reject(Object.assign(new Error(message.error.message),{code:message.error.code}));else resolve(message.result)};
    ws.on("message",onMessage);ws.send(JSON.stringify({id:requestId,method,params}));
  });
}
// A Codex app-server whose notifications the test sends: notify() to every connection, as Codex sends a thread's events to each window
// that shows it; a resume gets the thread's last token usage replayed on its own connection, as Codex does (token_usage_replay.rs).
async function fakeCodexAppServer(port,{replay}){
  const http=createServer(),wss=new WebSocketServer({noServer:true}),sockets=new Set();let turns=0;
  http.on("upgrade",(req,socket,head)=>wss.handleUpgrade(req,socket,head,ws=>wss.emit("connection",ws,req)));
  wss.on("connection",ws=>{
    sockets.add(ws);ws.on("close",()=>sockets.delete(ws));
    ws.on("message",raw=>{
      const message=JSON.parse(String(raw));if(message.id==null||!message.method)return;
      const params=message.params||{},reply=result=>ws.send(JSON.stringify({id:message.id,result}));
      if(message.method==="turn/start")return reply({turn:{id:"usage-turn-"+(++turns),status:"inProgress",items:[]}});
      if(message.method==="thread/resume"){reply({thread:{id:params.threadId,status:{type:"idle"},turns:[]}});const last=replay();if(last)ws.send(JSON.stringify({method:"thread/tokenUsage/updated",params:last}));return}
      if(message.method==="thread/read")return reply({thread:{id:params.threadId,status:{type:"idle"},turns:[]}});
      reply({});
    });
  });
  await new Promise((resolve,reject)=>http.listen(port,"127.0.0.1",resolve).once("error",reject));
  return {connections:()=>sockets.size,notify(method,params){for(const ws of sockets)ws.send(JSON.stringify({method,params}))},async close(){for(const ws of sockets)try{ws.terminate()}catch{}wss.close();await new Promise(resolve=>http.close(resolve))}};
}

test("The Usage record of a Codex turn holds all its model requests, once, whatever a resume replays or a late update says",async()=>{
  const threadId="codex-usage-thread";let lastUpdate=null;
  const home=await mkdtemp(join(tmpdir(),"trebell-codex-usage-")),[port,appPort]=await Promise.all([freePort(),freePort()]),upstream=await fakeCodexAppServer(appPort,{replay:()=>lastUpdate});
  const gui=await createGuiServer({port,appPort,mock:true,env:{...process.env,TREBELL_HOME:home}});let first,second;
  const tokenUsage=(turnId,total,last)=>{lastUpdate={threadId,turnId,tokenUsage:update(total,last)};upstream.notify("thread/tokenUsage/updated",lastUpdate)};
  const record=async turnId=>(await fetch(gui.url+"/api/usage?days=1").then(response=>response.json())).records.find(item=>item.turnId===turnId)||null;
  try{
    await fetch(gui.url+"/api/thread-meta",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({threadId,patch:{runtime:"codex",runtimeInstanceId:"codex-default",environmentId:null,cwd:home,active:false}})});
    first=await connect(gui.url.replace(/^http/,"ws")+"/api/codex/ws");second=await connect(gui.url.replace(/^http/,"ws")+"/api/codex/ws");
    const window1=rpcClient(first),window2=rpcClient(second);
    // Both windows show the thread, so each update reaches the server twice. A request each that Codex answers after them makes sure
    // the server has read every update sent before.
    await Promise.all([window1("thread/read",{threadId}),window2("thread/read",{threadId})]);assert.equal(upstream.connections(),2);
    const settle=()=>Promise.all([window1("config/read",{}),window2("config/read",{})]);
    const earlier=request(60_000,7_000,{cached:50_000}),r1=request(12_000,500,{cached:11_000}),r2=request(12_600,900,{cached:12_000,reasoning:300}),r3=request(13_300,1_400,{cached:12_500,write:400});
    const turn1=(await window1("turn/start",{threadId,input:[{type:"text",text:"Fix the parser"}]})).turn.id;
    upstream.notify("turn/started",{threadId,turn:{id:turn1,status:"inProgress",items:[]}});
    tokenUsage(turn1,add(earlier,r1),r1);tokenUsage(turn1,add(earlier,r1,r2),r2);tokenUsage(turn1,add(earlier,r1,r2,r3),r3);
    upstream.notify("turn/completed",{threadId,turn:{id:turn1,status:"completed",items:[]}});await settle();
    assert.deepEqual((await record(turn1))?.usage,add(r1,r2,r3),"the turn's record is its three requests, not the last one, the thread's total or twice the windows' copies");
    await window2("thread/resume",{threadId});await settle();
    assert.deepEqual((await record(turn1))?.usage,add(r1,r2,r3),"a window that resumes the thread gets the last usage replayed, and the record stays");

    const r4=request(14_000,800),compacted=request(4_000,700),r5=request(4_000,700),late=request(300,40);
    const turn2=(await window1("turn/start",{threadId,input:[{type:"text",text:"Now the tests"}]})).turn.id;
    upstream.notify("turn/started",{threadId,turn:{id:turn2,status:"inProgress",items:[]}});
    tokenUsage(turn2,add(earlier,r1,r2,r3,r4),r4);tokenUsage(turn2,compacted,r5);
    upstream.notify("turn/completed",{threadId,turn:{id:turn2,status:"completed",items:[]}});tokenUsage(turn2,add(compacted,late),late);await settle();
    assert.deepEqual((await record(turn2))?.usage,add(r4,r5),"a compaction's smaller total counts its request, and a late update after the turn changes nothing");
    const usage=await fetch(gui.url+"/api/usage?days=1").then(response=>response.json());
    assert.equal(usage.records.filter(item=>item.runtime==="codex").length,2);
    assert.equal(usage.total.totalTokens,add(r1,r2,r3,r4,r5).totalTokens,"the Usage page's total counts every request once");
  }finally{
    try{first?.close()}catch{}try{second?.close()}catch{}await gui.close();await upstream.close();await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250});
  }
});

test("A turn Codex rerouted to another model is filed under the model that ran it, and the thread's next turn under the one it asked for",async()=>{
  const threadId="codex-reroute-thread";
  const home=await mkdtemp(join(tmpdir(),"trebell-codex-reroute-")),[port,appPort]=await Promise.all([freePort(),freePort()]),upstream=await fakeCodexAppServer(appPort,{replay:()=>null});
  const gui=await createGuiServer({port,appPort,mock:true,env:{...process.env,TREBELL_HOME:home}});let socket;
  const record=async turnId=>(await fetch(gui.url+"/api/usage?days=1").then(response=>response.json())).records.find(item=>item.turnId===turnId)||null;
  try{
    await fetch(gui.url+"/api/thread-meta",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({threadId,patch:{runtime:"codex",runtimeInstanceId:"codex-default",environmentId:null,cwd:home,active:false}})});
    socket=await connect(gui.url.replace(/^http/,"ws")+"/api/codex/ws");const window=rpcClient(socket);
    await window("thread/read",{threadId});
    const r1=request(9_000,400),r2=request(9_600,700),r3=request(10_400,300);
    // The person picked gpt-6-luna; Codex ran the turn on gpt-6-astra, and says so as the turn starts.
    const turn1=(await window("turn/start",{threadId,model:"gpt-6-luna",input:[{type:"text",text:"Audit the login flow"}]})).turn.id;
    upstream.notify("turn/started",{threadId,turn:{id:turn1,status:"inProgress",items:[]}});
    upstream.notify("model/rerouted",{threadId,turnId:turn1,fromModel:"gpt-6-luna",toModel:"gpt-6-astra",reason:"highRiskCyberActivity"});
    upstream.notify("thread/tokenUsage/updated",{threadId,turnId:turn1,tokenUsage:update(r1,r1)});
    upstream.notify("thread/tokenUsage/updated",{threadId,turnId:turn1,tokenUsage:update(add(r1,r2),r2)});
    upstream.notify("turn/completed",{threadId,turn:{id:turn1,status:"completed",items:[]}});await window("config/read",{});
    assert.equal((await record(turn1))?.model,"gpt-6-astra","the rerouted turn is counted under the model that ran it");
    assert.deepEqual((await record(turn1))?.usage,add(r1,r2));
    // Codex says nothing of a reroute for the next turn: it ran on the model it asked for.
    const turn2=(await window("turn/start",{threadId,model:"gpt-6-luna",input:[{type:"text",text:"Now the tests"}]})).turn.id;
    upstream.notify("turn/started",{threadId,turn:{id:turn2,status:"inProgress",items:[]}});
    upstream.notify("thread/tokenUsage/updated",{threadId,turnId:turn2,tokenUsage:update(add(r1,r2,r3),r3)});
    upstream.notify("turn/completed",{threadId,turn:{id:turn2,status:"completed",items:[]}});await window("config/read",{});
    assert.equal((await record(turn2))?.model,"gpt-6-luna");
    const usage=await fetch(gui.url+"/api/usage?days=1").then(response=>response.json());
    assert.deepEqual(Object.keys(usage.models).sort(),["gpt-6-astra","gpt-6-luna"],"the Usage page groups each turn under its own model");
  }finally{
    try{socket?.close()}catch{}await gui.close();await upstream.close();await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250});
  }
});
