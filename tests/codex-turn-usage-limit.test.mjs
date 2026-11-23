import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket, WebSocketServer } from "ws";
import { createGuiServer } from "../src/gui-server.mjs";

async function freePort(){
  const server=createServer();await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));const port=server.address().port;await new Promise(resolve=>server.close(resolve));return port;
}

// A Codex turn that a usage limit ended says so to the window (its error's usageLimit), as the agent relay's turns do, so the window
// holds the follow-ups queued behind it instead of sending each into the same limit; a turn that failed otherwise says nothing of it.
test("a Codex turn a usage limit ended reaches the window saying so, and one that failed otherwise does not",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-codex-usage-limit-"));const env={...process.env,TREBELL_HOME:home,TREBELL_HISTORY_DISABLE_CLAUDE:"1"};
  const [port,appPort]=await Promise.all([freePort(),freePort()]);
  const standIn=new WebSocketServer({port:appPort,host:"127.0.0.1"});let upstream=null;
  standIn.on("connection",socket=>{upstream=socket;socket.on("message",raw=>{const message=JSON.parse(String(raw));if(message.id!=null)socket.send(JSON.stringify({id:message.id,result:{}}))})});
  const gui=await createGuiServer({port,appPort,mock:true,env});
  const ws=new WebSocket(gui.url.replace(/^http/,"ws")+"/api/codex/ws"),seen=[];
  try{
    await new Promise((resolve,reject)=>{ws.once("open",resolve);ws.once("error",reject)});
    ws.on("message",raw=>seen.push(JSON.parse(String(raw))));
    ws.send(JSON.stringify({id:1,method:"initialize",params:{clientInfo:{name:"test",version:"0"}}}));
    for(let wait=0;wait<200&&!seen.some(message=>message.id===1);wait++)await new Promise(resolve=>setTimeout(resolve,25));
    const end=(turnId,codexErrorInfo)=>upstream.send(JSON.stringify({method:"turn/completed",params:{threadId:"thread-limit",turn:{id:turnId,status:"failed",items:[],error:{message:"failed",codexErrorInfo}}}}));
    end("turn-usage","usageLimitExceeded");end("turn-rate",{responseTooManyFailedAttempts:{httpStatusCode:429}});end("turn-other",{httpConnectionFailed:{httpStatusCode:502}});
    for(let wait=0;wait<200&&seen.filter(message=>message.method==="turn/completed").length<3;wait++)await new Promise(resolve=>setTimeout(resolve,25));
    const flags=Object.fromEntries(seen.filter(message=>message.method==="turn/completed").map(message=>[message.params.turn.id,message.params.turn.error.usageLimit??null]));
    assert.deepEqual(flags,{"turn-usage":true,"turn-rate":true,"turn-other":null});
  }finally{try{ws.terminate()}catch{}await gui.close();standIn.close();await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:100})}
});
