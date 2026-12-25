// The real GUI server with the stand-in Codex as its CLI (codex-app-server.mjs), so a test drives a Codex thread the whole way: a window's
// request, the server that follows the thread, the relay with its rules, the pool of app-servers, and a process that answers as Codex does.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocket } from "ws";
import { commandOnPath } from "../../src/command-on-path.mjs";
import { createGuiServer, offlineE2eFetch } from "../../src/gui-server.mjs";
import { TrebellStateStore } from "../../src/trebell-state.mjs";
import { npmBin, npmPackage } from "./harness-computer.mjs";
import { harnessPrograms } from "./harness-programs.mjs";
import { nextHello, openWindow, submissionEnd, submitOf } from "./next-window.mjs";

const SERVER=fileURLToPath(new URL("./codex-app-server.mjs",import.meta.url));
export const SUBMIT="trebell/turn/submit";
export const PERSON=["item/tool/requestApproval","item/tool/requestUserInput","mcpServer/elicitation/request","item/tool/call"];
async function freePort(){const server=createServer();await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));const {port}=server.address();await new Promise(resolve=>server.close(resolve));return port}
export async function until(check,what,ms=20_000){const end=Date.now()+ms;for(;;){const value=await check();if(value)return value;if(Date.now()>end)throw new Error("Still waiting for "+what);await new Promise(resolve=>setTimeout(resolve,10))}}
const lines=async path=>(existsSync(path)?await readFile(path,"utf8"):"").split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line));

/**
 * scenario: scripts ({words: steps}: the steps of a turn whose message holds the words; steps: any other's), models, pace (ms between two
 * pieces of text), configWarning (what it warns of in its settings) and the ways the stand-in can misbehave. A step is one of {say, phase}, {think: [parts]}, {run: command, output, ask},
 * {edit: path, ask}, {plan: [[words, status]]}, {propose: a plan in words}, {refuse: a command its own reviewer refuses, why}, {mcp: server, tool, progress: [words], output, hold}, {request, params, then}, {retry}, {fail}, {usage}, {tell, params}, {wait: name}, {stopped: true: the turn ends as one a hook stopped does}, {die}.
 * settings: Trebell's. programs: what the other harnesses' programs answer (harness-programs.mjs); none of them is there. options: more of createGuiServer's. cleanup: runs a function once the test ends.
 * npm: the stand-in lies where npm puts Codex; its version is scenario.version (0.179.0 without one). A list names the other harnesses that npm put beside
 * it, whose programs answer for them, and nothing else of this computer is on PATH then but Git and what the system has.
 */
export async function codexWorld(cleanup,scenario={},{settings={},programs={},options={},npm=false}={}){
  const root=await mkdtemp(join(tmpdir(),"trebell-codex-world-")),cwd=join(root,"parser"),home=join(root,"home");
  for(const folder of [cwd,join(root,"codex-home")])await mkdir(folder,{recursive:true});
  await writeFile(join(cwd,"parser.js"),"export const offset=1;\n");
  const script=next=>writeFile(join(root,"scenario.json"),JSON.stringify(next));await script(scenario);
  const windows=process.platform==="win32",bin=npm?join(root,"npm",...(windows?["codex.cmd"]:["lib","node_modules","@openai","codex","bin","codex"])):join(root,windows?"fake-codex.cmd":"fake-codex");
  if(npm){const folder=join(root,"npm",...(windows?[]:["lib"]),"node_modules","@openai","codex");await mkdir(join(folder,"bin"),{recursive:true});await writeFile(join(folder,"package.json"),JSON.stringify({name:"@openai/codex",version:"0.179.0"}))}
  await writeFile(bin,process.platform==="win32"?`@"${process.execPath}" "${SERVER}" "${root}" %*\r\n`:`#!/bin/sh\nexec "${process.execPath}" "${SERVER}" "${root}" "$@"\n`,{mode:0o755});
  for(const kind of Array.isArray(npm)?npm:[])if(kind!=="codex")await npmPackage(join(root,"npm"),kind,"0.0.1");
  const git=commandOnPath("git",{env:process.env}),PATH=[npmBin(join(root,"npm")),...(windows?[join(process.env.SystemRoot,"System32")]:["/usr/bin","/bin"]),...(git?[dirname(git)]:[])].join(delimiter);
  const others=harnessPrograms(programs,[bin]);
  const env={...process.env,TREBELL_HOME:home,CODEX_HOME:join(root,"codex-home"),TREBELL_CODEX_BIN:bin,TREBELL_GUI_MOCK:"",TREBELL_E2E_OFFLINE:"",TREBELL_HISTORY_DISABLE_CLAUDE:"1"};
  delete env.CLAUDE_CONFIG_DIR;if(Array.isArray(npm)){for(const name of Object.keys(env))if(name.toUpperCase()==="PATH")delete env[name];env.PATH=PATH}
  const state=new TrebellStateStore(env);
  // Trebell Native is the app's harness throughout: a Codex thread runs in Codex all the same.
  state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",activeEnvironmentId:null,onboardingComplete:true,...settings});state.touchProject(cwd,{environmentId:null});state.close();
  const closes=[];let gui=null;
  async function start(){const [port,appPort]=await Promise.all([freePort(),freePort()]);gui=await createGuiServer({port,appPort,mock:false,env,fetchFn:offlineE2eFetch(),harnessRun:others.run,...options});return gui}
  await start();
  cleanup(async()=>{for(const close of closes)await close().catch(()=>{});await gui.close();await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:100})});
  const socket=path=>gui.url.replace(/^http/,"ws")+path;
  const open=async({hello={...nextHello(PERSON),harnessSends:["codex"]},...more}={})=>{const window=await openWindow(socket("/api/agent/ws"),hello,more);closes.push(()=>window.close());return window};
  const draft=(id,target,patch={})=>submitOf({clientMessageId:id,target,harness:"codex",model:"gpt-6-astra",provider:null,permissionMode:"supervised",text:"Check parser.js",...patch});
  return {
    root,cwd,home,env,script,open,draft,programs:others,url:()=>gui.url,gui:()=>gui,project:{project:{path:cwd,environmentId:null}},
    release:name=>writeFile(join(root,"release-"+name),""),
    requests:async method=>(await lines(join(root,"requests.log"))).filter(entry=>!method||entry.method===method),
    answers:()=>lines(join(root,"answers.log")),
    /** How many of the stand-in's processes were asked something so far. */
    processes:async()=>new Set((await lines(join(root,"requests.log"))).map(entry=>entry.pid)).size,
    api:async(path,body)=>{const response=await fetch(gui.url+path,body===undefined?{}:{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});return response.json()},
    /** Sends as the composer does and gives the submission's end. */
    send:async(window,params)=>{const {submissionId}=await window.request(SUBMIT,params);return (await submissionEnd(window,submissionId)).params},
    ended:(window,turnId)=>window.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.id===turnId).then(frame=>frame.params.turn),
    /** Trebell stops and starts again on the same home. */
    async restart(){for(const close of closes.splice(0))await close().catch(()=>{});await gui.close();return start()},
    /** A classic window on the Codex socket. */
    async classic(){
      const ws=new WebSocket(socket("/api/codex/ws")),got=[],asked=[],waiting=new Map();let next=1;await new Promise((resolve,reject)=>{ws.once("open",resolve);ws.once("error",reject)});
      closes.push(()=>new Promise(resolve=>{if(ws.readyState===ws.CLOSED)return resolve();ws.once("close",resolve);ws.close()}));
      ws.on("message",raw=>{const message=JSON.parse(String(raw));if(message.id!=null&&!message.method){waiting.get(message.id)?.(message);waiting.delete(message.id);return}(message.id==null?got:asked).push(message)});
      const window={ws,got,asked,rpc:(method,params={})=>new Promise(resolve=>{const id=next++;waiting.set(id,resolve);ws.send(JSON.stringify({id,method,params}))}),reply:(id,result)=>ws.send(JSON.stringify({id,result}))};
      await window.rpc("initialize",{clientInfo:{name:"trebell-code",version:"classic"},capabilities:{experimentalApi:true}});ws.send(JSON.stringify({method:"initialized",params:{}}));
      return window;
    },
  };
}
export const texts=turn=>turn.items.filter(item=>item.type==="textSegment").map(item=>[item.phase,item.text]);
export function clean(window,frameIssues){for(const frame of window.frames)assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame).slice(0,900))}
