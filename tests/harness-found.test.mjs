// What the check of each harness hands to its state (docs/ui-spec/17-harnesses.md HARNESS-STATE-01, HARNESS-LIST-01, S3-20, S3-30): the
// runtime manager's own checks, with what the programs answer stood in for, and how long an answer is shown before it is asked for again.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { ended, harnessPrograms, ranOut, said } from "./fixtures/harness-programs.mjs";

const CODEX=fileURLToPath(new URL("./fixtures/codex-app-server.mjs",import.meta.url));
async function manager(t,{answers={},instances=[],settings={},env={}}={}){
  const home=await mkdtemp(join(tmpdir(),"trebell-harness-found-"));t.after(()=>rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:100}));
  let clock=1_800_000_000_000;const {ran,run}=harnessPrograms(answers),all={agentRuntime:"native",harnessesOff:["claude","cursor","grok","antigravity","muse"],agentRuntimeInstances:instances,...settings};
  const made=new AgentRuntimeManager({state:{settings:()=>all},env:{...process.env,PATH:join(home,"empty"),HOME:home,TREBELL_HOME:join(home,"trebell"),...env},runFn:run,now:()=>clock,fetchImpl:async()=>new Response("",{status:503})});
  return {home,ran,answers,settings:all,manager:made,advance:ms=>{clock+=ms},
    /** The state once every check on its way has ended. */
    async known(kind,options){for(const end=Date.now()+20_000;;){const status=made.known(options).statuses.find(item=>item.kind===kind);options=undefined;if(!status.checking&&status.checkedAtMs!==null)return status;if(Date.now()>end)throw new Error("Still checking "+kind);await new Promise(resolve=>setTimeout(resolve,10))}}};
}
const read=status=>[status.state,status.why,...(status.said?[status.said]:[]),...(status.seconds?[status.seconds]:[])];
const catalog=(connected,models)=>({models,metadata:models.map(id=>({id,name:id,provider:"opencode",agent:"OpenCode"})),preferred:models[0]??null,connectedProviders:connected,inventory:{commands:[],skills:[],agents:[]},source:"live-connected"});
const OWN_SERVER=[{id:"opencode-default",kind:"opencode",displayName:"OpenCode",enabled:true,serverUrl:"http://127.0.0.1:4096",environment:{}}];

test("HARNESS-STATE-01 c and LEDGER-HARN-25: OpenCode with no provider reads Signed out, with one that lists no models No models, and Ready once it lists them, each after a refresh",async t=>{
  const w=await manager(t,{answers:{"opencode --version":said("1.18.32")}});let answer=catalog([],["anthropic/claude"]);w.manager.openCodeCatalogReader=async()=>answer;
  assert.deepEqual(read(await w.known("opencode")),["signed-out","no-provider"]);
  answer=catalog(["anthropic"],[]);assert.deepEqual(read(await w.known("opencode",{refresh:true})),["no-models",null]);
  answer=catalog(["anthropic"],["anthropic/claude"]);assert.deepEqual(read(await w.known("opencode",{refresh:true})),["ready",null]);
});

test("HARNESS-STATE-01 d: an OpenCode server of the person's own that refuses the password, is not there, breaks or takes too long says which, for either line of OpenCode",async t=>{
  for(const [version,refused] of [["1.18.32","server-closed"],["2.2.5","server-password"]]){
    const w=await manager(t,{answers:{"opencode --version":said(version)},instances:OWN_SERVER});let failure;w.manager.openCodeCatalogReader=async()=>{throw failure};
    failure=Object.assign(new Error("Unauthorized"),{status:401});assert.deepEqual(read(await w.known("opencode")),["not-answering",refused]);
    failure=Object.assign(new Error("fetch failed"),{cause:Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:4096"),{code:"ECONNREFUSED"})});assert.deepEqual(read(await w.known("opencode",{refresh:true})),["not-answering","server-away"]);
    failure=Object.assign(new Error("OpenCode did not answer within 20 seconds."),{timedOutSeconds:20});assert.deepEqual(read(await w.known("opencode",{refresh:true})),["not-answering","timed-out",20]);
    failure=new Error("database is locked\nat line 4");assert.deepEqual(read(await w.known("opencode",{refresh:true})),["not-answering","models-unread","database is locked"]);
  }
  // Without an address of its own there is no server of the person's to be away.
  const w=await manager(t,{answers:{"opencode --version":said("1.18.32")}});w.manager.openCodeCatalogReader=async()=>{throw Object.assign(new Error("fetch failed"),{code:"ECONNREFUSED"})};assert.deepEqual(read(await w.known("opencode")),["not-answering","models-unread","fetch failed"]);
});

test("HARNESS-STATE-01 e: an OpenCode 2 whose server is not ready to list its models reads Starting, and becomes Ready with nobody asking again",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});const w=await manager(t,{answers:{"opencode --version":said("2.2.5")}}),told=[];let finish;
  w.manager.watchHarnesses(({status})=>{if(status?.kind==="opencode")told.push([status.state,status.checking])});
  const turns=async()=>{for(let turn=0;turn<60;turn++)await new Promise(resolve=>setImmediate(resolve))};
  w.manager.openCodeCatalogReader=({onServerStart,onNotReady})=>{onServerStart(Promise.resolve());onNotReady(true);return new Promise(resolve=>{finish=()=>resolve(catalog(["anthropic"],["anthropic/claude"]))})};
  w.manager.known();await turns();assert.deepEqual(told,[]);
  t.mock.timers.tick(20_000);await turns();t.mock.timers.tick(20_000);await turns();assert.deepEqual(told.at(-1),["starting",true]);
  finish();await turns();assert.deepEqual(told.at(-1),["ready",false]);
});

test("HARNESS-LIST-01 b and LEDGER-HARN-24: OpenCode's answer is shown again within ten seconds with nothing started, and an hour later it is asked once more",async t=>{
  const w=await manager(t,{answers:{"opencode --version":said("1.18.32")}});let reads=0;w.manager.openCodeCatalogReader=async()=>{reads++;return catalog(["anthropic"],["anthropic/claude"])};
  await w.known("opencode");w.advance(9_000);await w.known("opencode");assert.equal(reads,1);
  w.advance(60*60_000);const first=w.manager.known().statuses.find(item=>item.kind==="opencode");assert.deepEqual([first.state,first.checking],["ready",true],"what was known stands while it is asked");
  await w.known("opencode");assert.equal(reads,2);
});

test("HARNESS-STATE-01 b and h, LEDGER-HARN-17: a Codex whose version check ran out of time goes by its account, one that ended with an error shows what it printed with no token in it, and one whose account cannot be read says that",async t=>{
  const bin=async w=>{const path=join(w.home,process.platform==="win32"?"codex.cmd":"codex");await writeFile(join(w.home,"scenario.json"),"{}");await writeFile(path,process.platform==="win32"?`@"${process.execPath}" "${CODEX}" "${w.home}" %*\r\n`:`#!/bin/sh\nexec "${process.execPath}" "${CODEX}" "${w.home}" "$@"\n`,{mode:0o755});return path};
  const codex=async(answers,account)=>{const w=await manager(t,{answers});w.settings.agentRuntimeInstances=[{id:"codex-default",kind:"codex",displayName:"Codex",enabled:true,binaryPath:await bin(w),homePath:join(w.home,"codex-home")}];if(account)await writeFile(join(w.home,"scenario.json"),JSON.stringify({account}));return w.known("codex")};
  const late=await codex({"codex --version":ranOut});assert.deepEqual([...read(late),late.version],["ready",null,"0.179.0"],"its account's answer names the version");
  assert.deepEqual(read(await codex({"codex --version":ranOut},{account:null,requiresOpenaiAuth:true})),["signed-out",null]);
  assert.deepEqual([read(await codex({"codex --version":said("codex-cli 0.179.0")},{account:null,requiresOpenaiAuth:false}))[0],(await codex({"codex --version":said("codex-cli 0.179.0")},{account:null,requiresOpenaiAuth:false})).note],["ready","own-provider"]);
  const token="sk-proj-"+"a1B2".repeat(20),broken=await codex({"codex --version":ended(`error: bad key ${token}`)});assert.deepEqual(broken.state==="not-answering"&&broken.why,"ended");assert.match(broken.said,/^error: bad key /);assert.equal(JSON.stringify(broken).includes(token),false);
  assert.equal(read(await codex({"codex --version":said("codex-cli 0.179.0")},{fails:"config is broken"}))[1],"account-unread");
});

test("HARNESS-STATE-01: a harness on a key that is not saved, a profile's folder under a user that is not here and an unknown sign-in are told as they are",async t=>{
  const w=await manager(t,{answers:{"claude --version":said("2.1.330 (Claude Code)"),"claude auth":ranOut},settings:{harnessesOff:["cursor","grok","antigravity","muse","codex","opencode"]}}),claude=async instance=>{w.settings.agentRuntimeInstances=[{id:"claude-default",kind:"claude",displayName:"Claude Code",enabled:true,...instance}];const {state,why,note}=await w.known("claude",{refresh:true});return [state,why,note]};
  assert.deepEqual(await claude({}),["ready",null,"sign-in-unchecked"]);
  assert.deepEqual(await claude({auth:"api-key"}),["no-key",null,null]);
  assert.deepEqual(await claude({homePath:"~nobody-here/claude"}),["not-answering","no-folder",null]);
});
