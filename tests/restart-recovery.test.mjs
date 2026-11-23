import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { createGuiServer } from "../src/gui-server.mjs";
import { RESTART_CONTINUATION_PROMPT, RESTART_LOOP_MESSAGE } from "../src/restart-continuation.mjs";
import { WebSocket, WebSocketServer } from "ws";

async function freePort(){
  const server=createServer();await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));const port=server.address().port;await new Promise(resolve=>server.close(resolve));return port;
}

test("Codex stale active markers become recoverable only when restart continuation is enabled",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-codex-recovery-"));const env={...process.env,TREBELL_HOME:home};
  const state=new TrebellStateStore(env);state.updateSettings({continueThreadsAfterRestart:true});state.updateThreadMeta("thread-old",{restartRecovery:{runtime:"codex",bootId:"previous-boot",threadId:"thread-old",turnId:"turn-old",status:"active",startedAt:123}});
  const gui=await createGuiServer({port:await freePort(),appPort:await freePort(),mock:true,env});
  try{
    const pending=await fetch(gui.url+"/api/recovery").then(r=>r.json());assert.equal(pending.enabled,true);assert.deepEqual(pending.items.map(item=>({threadId:item.threadId,turnId:item.turnId})),[{threadId:"thread-old",turnId:"turn-old"}]);
    const cleared=await fetch(gui.url+"/api/recovery",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({threadId:"thread-old",action:"clear"})}).then(r=>r.json());assert.deepEqual(cleared.items,[]);
  }finally{await gui.close();await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:100})}
});

test("Codex stale active markers are not auto-recoverable when continuation is disabled",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-codex-no-recovery-"));const env={...process.env,TREBELL_HOME:home};
  const state=new TrebellStateStore(env);state.updateSettings({continueThreadsAfterRestart:false});state.updateThreadMeta("thread-old",{restartRecovery:{runtime:"codex",bootId:"previous-boot",threadId:"thread-old",turnId:"turn-old",status:"active"}});
  const gui=await createGuiServer({port:await freePort(),appPort:await freePort(),mock:true,env});
  try{
    const pending=await fetch(gui.url+"/api/recovery").then(r=>r.json());assert.equal(pending.enabled,false);assert.deepEqual(pending.items,[]);
    const persisted=new TrebellStateStore(env).threadMeta("thread-old").restartRecovery;assert.equal(persisted.status,"interrupted");assert.match(persisted.message,/interrupted by a Trebell restart/i);
  }finally{await gui.close();await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:100})}
});

test("Codex stale active markers with unresolved tool actions are blocked instead of auto-continued",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-codex-uncertain-recovery-"));const env={...process.env,TREBELL_HOME:home};
  const state=new TrebellStateStore(env);state.updateSettings({continueThreadsAfterRestart:true});state.updateThreadMeta("thread-old",{restartRecovery:{runtime:"codex",bootId:"previous-boot",threadId:"thread-old",turnId:"turn-old",status:"active",startedAt:123,uncertainTools:[{id:"cmd-1",type:"commandExecution",turnId:"turn-old",status:"inProgress"}]}});
  const gui=await createGuiServer({port:await freePort(),appPort:await freePort(),mock:true,env});
  try{
    const recovery=await fetch(gui.url+"/api/recovery").then(r=>r.json());assert.equal(recovery.enabled,true);assert.deepEqual(recovery.items,[]);assert.equal(recovery.blocked.length,1);assert.equal(recovery.blocked[0].threadId,"thread-old");assert.equal(recovery.blocked[0].uncertainTools[0].id,"cmd-1");
    const persisted=new TrebellStateStore(env).threadMeta("thread-old").restartRecovery;assert.equal(persisted.status,"blocked");assert.equal(persisted.reason,"uncertain_tool_action");
  }finally{await gui.close();await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:100})}
});

// A Codex turn whose restart continuations keep ending in another restart was continued at every start. Three continuations within
// five minutes block the next one; ones older than that no longer count.
test("a Codex turn whose restart continuations keep ending in another restart is blocked, not continued again",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-codex-restart-loop-"));const env={...process.env,TREBELL_HOME:home};
  const state=new TrebellStateStore(env),now=Date.now(),old=now-6*60_000;state.updateSettings({continueThreadsAfterRestart:true});
  const marker=(threadId,turnId)=>({runtime:"codex",bootId:"previous-boot",threadId,turnId,status:"active",startedAt:now-500});
  state.updateThreadMeta("thread-loop",{restartRecovery:marker("thread-loop","turn-loop"),restartContinuations:[now-3000,now-2000,now-1000]});
  state.updateThreadMeta("thread-earlier",{restartRecovery:marker("thread-earlier","turn-earlier"),restartContinuations:[old,old+1000,old+2000]});
  const gui=await createGuiServer({port:await freePort(),appPort:await freePort(),mock:true,env});
  try{
    const recovery=await fetch(gui.url+"/api/recovery").then(r=>r.json());
    assert.deepEqual(recovery.items.map(item=>item.threadId),["thread-earlier"],"continuations past the window do not count");
    assert.deepEqual(recovery.blocked.map(item=>[item.threadId,item.message]),[["thread-loop",RESTART_LOOP_MESSAGE]]);
    const persisted=new TrebellStateStore(env).threadMeta("thread-loop").restartRecovery;assert.equal(persisted.status,"blocked");assert.equal(persisted.reason,"restart_loop");
  }finally{await gui.close();await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:100})}
});

// Codex's restart continuation is a turn with no message, which goes on from where the cut-off turn stopped. It is told, as its
// context, that the turn was cut off and to check what its commands did, and each one is counted with the thread until a turn ends.
test("Codex's restart continuation turn is told the turn was cut off, and is counted with the thread until a turn ends",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-codex-continuation-"));const env={...process.env,TREBELL_HOME:home,TREBELL_HISTORY_DISABLE_CLAUDE:"1"};
  const [port,appPort]=await Promise.all([freePort(),freePort()]),received=[];
  const standIn=new WebSocketServer({port:appPort,host:"127.0.0.1"});let upstream=null;
  standIn.on("connection",socket=>{upstream=socket;socket.on("message",raw=>{
    const message=JSON.parse(String(raw));received.push(message);if(message.id==null)return;
    socket.send(JSON.stringify({id:message.id,result:message.method==="turn/start"?{turn:{id:"turn-continued",status:"inProgress",items:[]}}:{}}));
  })});
  const gui=await createGuiServer({port,appPort,mock:true,env});
  const ws=new WebSocket(gui.url.replace(/^http/,"ws")+"/api/codex/ws");
  try{
    await new Promise((resolve,reject)=>{ws.once("open",resolve);ws.once("error",reject)});
    const answers=new Map();ws.on("message",raw=>{const message=JSON.parse(String(raw));if(message.id!=null&&!message.method)answers.set(message.id,message)});
    const ask=async(id,method,params)=>{ws.send(JSON.stringify({id,method,params}));for(let wait=0;wait<400&&!answers.has(id);wait++)await new Promise(resolve=>setTimeout(resolve,25));return answers.get(id)};
    await ask(1,"initialize",{clientInfo:{name:"test",version:"0"}});ws.send(JSON.stringify({method:"initialized",params:{}}));
    assert.ok(!(await ask(2,"turn/start",{threadId:"thread-cut",input:[],turnTrigger:"trebell-restart-continuation"})).error);
    const sent=received.find(message=>message.method==="turn/start");
    assert.deepEqual(sent.params.additionalContext["trebell.restart_continuation"],{kind:"application",value:RESTART_CONTINUATION_PROMPT});
    const counted=()=>new TrebellStateStore(env).threadMeta("thread-cut").restartContinuations;
    assert.equal(counted()?.length,1,"the continuation is counted");
    assert.ok(!(await ask(3,"turn/start",{threadId:"thread-other",input:[{type:"text",text:"Go on",textElements:[]}]})).error);
    assert.equal(received.filter(message=>message.method==="turn/start")[1].params.additionalContext["trebell.restart_continuation"],undefined,"an ordinary turn is not told");
    upstream.send(JSON.stringify({method:"turn/completed",params:{threadId:"thread-cut",turn:{id:"turn-continued",status:"completed",items:[]}}}));
    for(let wait=0;wait<200&&counted();wait++)await new Promise(resolve=>setTimeout(resolve,25));
    assert.equal(counted(),undefined,"a turn that ends clears the count");
  }finally{try{ws.terminate()}catch{}await gui.close();standIn.close();await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:100})}
});
