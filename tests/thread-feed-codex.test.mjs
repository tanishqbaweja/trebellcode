// The thread feed of a Codex thread on the real GUI server (docs/ui-spec/15-wire.md WIRE-FEED-02, WIRE-FEED-03, PRIN-ATTENTION-01), with a
// Codex CLI stand-in for its app-servers, as tests/gui-codex-catalog.test.mjs runs one: what passes on the Codex socket reaches the feed of
// a window on the agent socket. The thread's record reads working while its turn runs. An approval waits on the person, with an event of
// its own, only once the relay puts it to a window, never when the server answers it itself (Trebell's policy, an "Allow session"
// allowance), which no person ever sees. The turn's failure leaves the record idle with its error and an unseen mark.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { WebSocket } from "ws";
import { createGuiServer, offlineE2eFetch } from "../src/gui-server.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { nextHello, openWindow } from "./fixtures/next-window.mjs";

const require=createRequire(import.meta.url);
const THREAD="codex-th-1",TURN="turn-1";
async function freePort(){const server=createServer();await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));const port=server.address().port;await new Promise(resolve=>server.close(resolve));return port}
async function until(check,what,ms=20_000){const end=Date.now()+ms;for(;;){const value=check();if(value)return value;if(Date.now()>end)throw new Error("Still waiting for "+what);await new Promise(resolve=>setTimeout(resolve,10))}}

// A Codex CLI stand-in. `app-server --listen ws://127.0.0.1:<port>` answers /readyz, and over a WebSocket: thread/start makes codex-th-1 in
// the folder it names; turn/start starts turn-1, which asks three approvals to run `npm test`, each once the one before is answered and
// resolved: A in a folder outside the thread's, which Trebell's policy declines, then B and C in the thread's folder. Once C is answered the
// turn fails. Each answer it gets is written to the log, and every other request gets an empty answer. Anything but app-server exits with
// an error, so the runtime probe finds no Codex to start.
const fakeCodexSource=({wsModule,log,outside})=>`import { createServer } from "node:http";
import { appendFileSync } from "node:fs";
import ws from ${JSON.stringify(wsModule)};
const args=process.argv.slice(2),listen=args[0]==="app-server"?String(args[args.indexOf("--listen")+1]||""):"";
if(!listen.startsWith("ws://"))process.exit(1);
const server=createServer((req,res)=>{res.writeHead(req.url==="/readyz"?200:503);res.end()});
const wss=new ws.WebSocketServer({noServer:true});
let thread=null;
const approval=(id,itemId,cwd)=>({id,method:"item/commandExecution/requestApproval",params:{threadId:thread.id,turnId:${JSON.stringify(TURN)},itemId,command:"npm test",cwd}});
const next={"req-a":()=>approval("req-b","item-b",thread.cwd),"req-b":()=>approval("req-c","item-c",thread.cwd),
  "req-c":()=>({method:"turn/completed",params:{threadId:thread.id,turn:{id:${JSON.stringify(TURN)},status:"failed",error:{message:"Codex lost its connection."},items:[]}}})};
server.on("upgrade",(req,socket,head)=>wss.handleUpgrade(req,socket,head,client=>client.on("message",raw=>{
  const message=JSON.parse(String(raw)),send=value=>client.send(JSON.stringify(value));
  if(message.id!=null&&!message.method){
    if(!next[message.id])return;
    appendFileSync(${JSON.stringify(log)},JSON.stringify({id:message.id,result:message.result??null,error:message.error??null})+"\\n");
    send({method:"serverRequest/resolved",params:{threadId:thread.id,requestId:message.id}});
    return send(next[message.id]());
  }
  if(message.id==null||!message.method)return;
  if(message.method==="initialize")return send({id:message.id,result:{userAgent:"fake-codex"}});
  if(message.method==="thread/start"){
    const at=Math.floor(Date.now()/1000);
    thread={id:${JSON.stringify(THREAD)},cwd:message.params?.cwd,preview:"Port the tests",modelProvider:"openai",createdAt:at,updatedAt:at,status:{type:"idle"},turns:[]};
    send({id:message.id,result:{thread}});return send({method:"thread/started",params:{thread}});
  }
  if(message.method==="turn/start"){
    const turn={id:${JSON.stringify(TURN)},status:"inProgress",items:[]};
    send({id:message.id,result:{turn}});send({method:"turn/started",params:{threadId:thread.id,turn}});
    return send(approval("req-a","item-a",${JSON.stringify(outside)}));
  }
  send({id:message.id,result:{data:[]}});
})));
server.listen(Number(new URL(listen).port),"127.0.0.1");
`;

// A GUI server that is not in mock mode, so the agent relay is attached, on a fresh home with Codex active and the stand-in as its CLI
// (TREBELL_CODEX_BIN); repo is the thread's folder.
async function guiOn(t){
  const root=await mkdtemp(join(tmpdir(),"trebell-feed-codex-")),repo=join(root,"repo"),log=join(root,"answers.log"),script=join(root,"fake-codex.mjs");
  await mkdir(join(root,"codex-home"),{recursive:true});await mkdir(repo,{recursive:true});await writeFile(log,"");
  await writeFile(script,fakeCodexSource({wsModule:pathToFileURL(require.resolve("ws")).href,log,outside:join(root,"elsewhere")}));
  const bin=join(root,process.platform==="win32"?"fake-codex.cmd":"fake-codex");
  await writeFile(bin,process.platform==="win32"?`@"${process.execPath}" "${script}" %*\r\n`:`#!/bin/sh\nexec "${process.execPath}" "${script}" "$@"\n`,{mode:0o755});
  const env={...process.env,TREBELL_HOME:join(root,"home"),CODEX_HOME:join(root,"codex-home"),TREBELL_CODEX_BIN:bin,TREBELL_GUI_MOCK:"",TREBELL_E2E_OFFLINE:"",TREBELL_HISTORY_DISABLE_CLAUDE:"1"};
  const state=new TrebellStateStore(env);state.updateSettings({agentRuntime:"codex",agentRuntimeInstanceId:"codex-default",onboardingComplete:true});state.close();
  const [port,appPort]=await Promise.all([freePort(),freePort()]);
  const gui=await createGuiServer({port,appPort,mock:false,env,fetchFn:offlineE2eFetch()}),closes=[];
  t.after(async()=>{for(const close of closes)await close().catch(()=>{});await gui.close();await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:100})});
  const base=gui.url.replace(/^http/,"ws");
  return {
    repo,closes,
    answers:async()=>(await readFile(log,"utf8")).split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line)),
    feedWindow:async()=>{const window=await openWindow(base+"/api/agent/ws",nextHello());closes.push(()=>window.close());return window},
    // A classic window on the Codex socket: rpc(method, params) answers with Codex's answer, and asked holds the requests it is put.
    codexWindow:async()=>{
      const ws=new WebSocket(base+"/api/codex/ws");await new Promise((resolve,reject)=>{ws.once("open",resolve);ws.once("error",reject)});
      closes.push(()=>new Promise(resolve=>{if(ws.readyState===ws.CLOSED)return resolve();ws.once("close",resolve);ws.close()}));
      let nextId=1;const waiting=new Map(),asked=[];
      ws.on("message",raw=>{
        const message=JSON.parse(String(raw));
        if(message.id!=null&&!message.method){const done=waiting.get(message.id);if(done){waiting.delete(message.id);done(message)}return}
        if(message.id!=null&&message.method)asked.push(message);
      });
      return {
        asked,
        rpc:(method,params={})=>new Promise(resolve=>{const id=nextId++;waiting.set(id,resolve);ws.send(JSON.stringify({id,method,params}))}),
        reply:(id,result)=>ws.send(JSON.stringify({id,result})),
      };
    },
  };
}
const recordIn=frame=>frame.method==="trebell/threads/changed"?frame.params.threads.find(record=>record.id===THREAD):undefined;
const live=record=>({run:record.run,pending:record.pending,unseen:record.unseen,lastError:record.lastError?.message??null,attention:record.attention?[record.attention.id,record.attention.kind]:null});

test("WIRE-FEED-03, PRIN-ATTENTION-01: a Codex approval the server answers itself, by Trebell's policy or an \"Allow session\" allowance, never waits on the person and is no event; the one the window is asked does and is, and the turn's failure leaves the thread idle with its error",{timeout:90_000},async t=>{
  const gui=await guiOn(t),feed=await gui.feedWindow();
  assert.ok(feed.hello.features.includes("threadFeed"),JSON.stringify(feed.hello));
  await feed.request("trebell/threads/list",{});
  const codex=await gui.codexWindow();
  await codex.rpc("initialize",{clientInfo:{name:"feed-test",version:"1"},capabilities:{experimentalApi:true}});
  assert.equal((await codex.rpc("thread/start",{cwd:gui.repo})).result?.thread?.id,THREAD);
  assert.equal((await codex.rpc("turn/start",{threadId:THREAD,cwd:gui.repo,input:[{type:"text",text:"Port the tests"}]})).result?.turn?.id,TURN);
  const listed=async()=>live((await feed.request("trebell/threads/list",{})).threads.find(record=>record.id===THREAD));
  // A, outside the thread's folder, was declined by the server; B is the one approval the window is put. While it waits, the thread's record
  // says so, with the turn's first event.
  const asked=await until(()=>codex.asked[0],"the approval the window is asked");
  assert.equal(asked.params.itemId,"item-b");
  const waiting={run:"working",pending:"approval",unseen:null,lastError:null,attention:[`${THREAD}:${TURN}:approval:1`,"needs-you"]};
  assert.deepEqual(await listed(),waiting);
  // A changed frame brings the window the same record, which stands as long as B waits.
  const records=()=>feed.frames.map(recordIn).filter(Boolean);
  await until(()=>records().at(-1)?.pending==="approval","the changed frame of the approval that waits");
  assert.deepEqual(live(records().at(-1)),waiting);
  // The person allows it for the session: C, of the same kind, is answered by the server, and the turn then fails.
  codex.reply(asked.id,{decision:"acceptForSession"});
  await until(()=>records().at(-1)?.unseen==="failed","the record of the failed turn");
  const failed={run:"idle",pending:null,unseen:"failed",lastError:"Codex lost its connection.",attention:[`${THREAD}:${TURN}:failed:1`,"failed"]};
  assert.deepEqual(live(records().at(-1)),failed);
  assert.deepEqual(await listed(),failed);
  // The window was put B alone, and Codex had each answer: A's and C's from the server, B's from the window.
  assert.deepEqual(codex.asked.map(message=>message.params.itemId),["item-b"]);
  assert.deepEqual((await gui.answers()).map(answer=>[answer.id,answer.result?.decision]),[["req-a","decline"],["req-b","acceptForSession"],["req-c","acceptForSession"]]);
  // In the changed frames too, the window's approval was the only event that called the person.
  assert.deepEqual([...new Set(records().filter(record=>record.attention?.kind==="needs-you").map(record=>record.attention.id))],[`${THREAD}:${TURN}:approval:1`]);
  for(const frame of feed.frames)assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame));
});
