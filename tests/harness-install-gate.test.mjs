// A harness's binary is never started while an install or update of that harness replaces it, nor replaced while a start of it is
// on its way (AgentRuntimeManager harnessStart): on Windows an update cannot replace a binary a starting process holds open, and a
// start in the middle of an update runs a half-replaced binary or none. Chats' sessions, Git text and Codex's app-server start that
// way. Stubbed process runners and a stand-in Claude Code query: no harness is installed, started or signed in.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { generateTextWithHarness } from "../src/harness-text-generation.mjs";

const answered=stdout=>({ok:true,code:0,error:null,stdout,stderr:""});
const NOT_THERE=Object.freeze({ok:false,code:null,error:"spawn claude ENOENT",stdout:"",stderr:""});
// Lets every promise that can settle now settle.
const settle=async()=>{for(let round=0;round<20;round++)await new Promise(resolve=>setImmediate(resolve))};
function deferred(){let resolve;const promise=new Promise(done=>{resolve=done});return {promise,resolve}}

// A machine with no Claude Code until npm's install of it, which waits for the test (hold) before it puts the binary in place.
async function machine(t){
  const home=await mkdtemp(join(tmpdir(),"trebell-install-gate-"));t.after(()=>rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250}));
  const ran=[],hold=deferred();let installed=false;
  const runFn=async(command,args)=>{
    ran.push([command,...args].join(" "));
    if(command==="npm"&&args[0]==="--version")return answered("11.0.0\n");
    if(command==="npm"&&args[0]==="install"){await hold.promise;installed=true;return answered("added 1 package\n")}
    if(command==="claude")return !installed?NOT_THERE:args[0]==="--version"?answered("2.1.320 (Claude Code)\n"):answered(JSON.stringify({loggedIn:true}));
    return {ok:false,code:1,error:null,stdout:"",stderr:"unexpected "+command};
  };
  const settings={agentRuntime:"claude",agentRuntimeInstances:[]};
  const manager=new AgentRuntimeManager({state:{settings:()=>settings,updateSettings:patch=>Object.assign(settings,patch)},env:{PATH:"",HOME:home,TREBELL_HOME:join(home,"trebell")},platform:"linux",runFn});
  return {manager,ran,hold};
}
const npmInstalls=ran=>ran.filter(line=>line.startsWith("npm install"));

test("an install waits for a start of its harness already on its way, and a start waits for an install on its way",async t=>{
  const {manager,ran,hold}=await machine(t);
  // A chat's session is starting: the install waits for it before it reads or replaces anything.
  const release=await manager.harnessStart("claude");
  const install=manager.install("claude");
  await settle();
  assert.deepEqual(ran,[],"nothing of the install ran while the start was on its way");
  assert.deepEqual(manager.installs().running.map(item=>item.runtime),["claude"],"Settings says it is installing");
  release();release();
  await settle();
  assert.equal(npmInstalls(ran).length,1,"once the start ended, npm installs");
  // npm is replacing the binary: a new start (another chat, Git text, an app-server) waits for it to end.
  let started=null;const next=manager.harnessStart("claude").then(done=>{started=done;return done});
  const waiting=manager.untilInstalled("claude").then(()=>"ended");
  await settle();
  assert.equal(started,null,"no start while the install runs");
  hold.resolve();
  assert.equal((await install).ok,true);
  assert.equal(await waiting,"ended");
  (await next)();
  assert.equal(typeof started,"function");
  // Another harness's starts never wait on this one's install, and a harness Trebell never installs has nothing to wait for.
  const cursor=await manager.harnessStart("cursor");cursor();
});

test("an install waits at most two minutes for a start that does not end",async t=>{
  const {manager,ran,hold}=await machine(t);
  t.mock.timers.enable({apis:["setTimeout"]});
  await manager.harnessStart("claude");
  const install=manager.install("claude");
  await settle();
  assert.deepEqual(ran,[]);
  t.mock.timers.tick(2*60_000-1);await settle();
  assert.deepEqual(ran,[],"still waiting just before two minutes");
  t.mock.timers.tick(1);await settle();
  t.mock.timers.reset();
  await settle();
  assert.equal(npmInstalls(ran).length,1,"then it goes on");
  hold.resolve();
  assert.equal((await install).ok,true);
});

// Git text starts its harness through the same gate, before it checks the harness, and ends its start once the text is written.
test("Git text starts its harness only once an install of it has ended, and an install waits for the Git text",async()=>{
  const gate=deferred(),events=[];
  const manager={
    definitions:()=>[{id:"claude",name:"Claude Code",protocol:"claude"}],
    activeInstance:()=>({id:"claude-default",kind:"claude"}),
    harnessStart:async kind=>{events.push("wait "+kind);await gate.promise;events.push("started");return ()=>events.push("released")},
    probe:async()=>{events.push("probe");return {available:true}},
    executable:()=>"claude",childEnv:()=>({}),processSpawner:()=>null,remoteIo:()=>null,runtimeCwd:cwd=>cwd,
  };
  const claudeQuery=()=>{events.push("query");return (async function*(){
    yield {type:"system",subtype:"init",model:"claude-opus-4-8",session_id:"session-1"};
    yield {type:"result",subtype:"success",is_error:false,result:"fix: wait for the update"};
  })()};
  const writing=generateTextWithHarness({runtimeManager:manager,prompt:"PROMPT",cwd:tmpdir(),deps:{claudeQuery,claudeManagedMcpExists:()=>false}});
  await settle();
  assert.deepEqual(events,["wait claude"],"nothing of Claude Code runs while it is being updated");
  gate.resolve();
  assert.equal((await writing).text,"fix: wait for the update");
  assert.deepEqual(events,["wait claude","started","probe","query","released"]);
});
