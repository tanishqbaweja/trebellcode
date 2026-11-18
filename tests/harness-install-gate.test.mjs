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

// A machine with no Codex, whose npm install of it the test can hold (hold) and whose npm and codex calls are listed (ran).
async function codexMachine(t){
  const home=await mkdtemp(join(tmpdir(),"trebell-install-gate-codex-"));t.after(()=>rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250}));
  const ran=[],hold=deferred();
  const runFn=async(command,args)=>{
    ran.push([command,...args].join(" "));
    if(command==="npm"&&args[0]==="--version")return answered("11.0.0\n");
    if(command==="npm"&&args[0]==="install"){await hold.promise;return answered("added 1 package\n")}
    return {ok:false,code:null,error:`spawn ${command} ENOENT`,stdout:"",stderr:""};
  };
  const settings={agentRuntime:"codex",agentRuntimeInstances:[]};
  const manager=new AgentRuntimeManager({state:{settings:()=>settings,updateSettings:patch=>Object.assign(settings,patch)},env:{PATH:"",HOME:home,TREBELL_HOME:join(home,"trebell")},platform:"linux",runFn,fetchImpl:async()=>new Response("{}",{status:404})});
  return {manager,ran,hold};
}
// What a start resolves to within a second: "started" (its release called at once, unless keep is given, which gets the release),
// else "waiting".
const startedSoon=(start,keep=null)=>Promise.race([start.then(release=>{if(keep)keep(release);else release();return "started"}),new Promise(resolve=>setTimeout(()=>resolve("waiting"),1000))]);

// A start made within one its caller holds (harnessStart's within, as Codex's Git text starts its app-server) does not wait for an
// install that began after the start it is part of: that install waits for the outer start, which ends only after the inner one.
test("a start made within a start of the same harness that is still held does not wait for an install begun since, which waits for both",async t=>{
  const {manager,ran,hold}=await codexMachine(t);
  const outer=await manager.harnessStart("codex");
  const install=manager.install("codex").then(()=>"installed",error=>"ended: "+error.message);
  await settle();
  assert.deepEqual(ran,[],"the install waits for the start on its way");
  let inner=null;
  assert.equal(await startedSoon(manager.harnessStart("codex",{within:outer}),release=>{inner=release}),"started","the start made within it does not wait");
  await settle();
  assert.deepEqual(ran,[],"the install waits for it too");
  inner();await settle();
  assert.deepEqual(ran,[],"and still for the outer start");
  outer();await settle();
  assert.ok(npmInstalls(ran).length===1,"once both ended, npm installs");
  // A start made within one already released, or within a start of another harness, waits for the install as any start does.
  assert.equal(await startedSoon(manager.harnessStart("codex",{within:outer})),"waiting","within a released start");
  const claude=await manager.harnessStart("claude");
  assert.equal(await startedSoon(manager.harnessStart("codex",{within:claude})),"waiting","within another harness's start");
  claude();
  hold.resolve();
  assert.match(await install,/^ended: |^installed$/);
  // Settled: both starts that waited got the start once the install ended.
  await settle();
  assert.deepEqual(manager.installs().running,[]);
});

// Codex's Git text starts Codex for the text and, inside that start, its own app-server, which starts Codex too. An update pressed in
// Settings between the two waits for the Git text, and the app-server's start does not wait for that update: neither is held until
// the update gives up waiting two minutes later. The update runs once the text has ended.
test("Codex's Git text starts its own app-server within its start, so an update pressed between the two waits for the text and holds neither",async t=>{
  const {manager,ran,hold}=await codexMachine(t);
  let install=null,appServerStart=null,ranBeforeIt=null;
  const writing=generateTextWithHarness({runtimeManager:manager,instance:{id:"codex-default",kind:"codex"},prompt:"PROMPT",cwd:tmpdir(),
    codexAppServer:async options=>{
      install=manager.install("codex").then(()=>"installed",error=>"ended: "+error.message);
      await settle();
      appServerStart=await startedSoon(manager.harnessStart("codex",options));ranBeforeIt=[...ran];
      // A stand-in app-server that never listened: the text fails here, which is not what this test is about.
      return {url:null,release:()=>{}};
    }});
  await assert.rejects(writing,/did not report a connection URL/);
  assert.equal(appServerStart,"started","the app-server's start, part of the Git text's, did not wait for the update");
  assert.deepEqual(ranBeforeIt,[],"the update waited for the Git text");
  await settle();
  assert.equal(npmInstalls(ran).length,1,"and ran once the text had ended");
  hold.resolve();
  assert.match(await install,/^ended: |^installed$/);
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
