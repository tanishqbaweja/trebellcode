// What Trebell knows of this computer's harnesses, at once, with each check behind it (docs/ui-spec/17-harnesses.md HARNESS-LIST-01,
// HARNESS-STATE-01, HARNESS-USE-01, HARNESS-TIME-01; docs/ui-spec/15-wire.md WIRE-HARNESS-01), through the GUI server's own routes and
// socket. The harness programs are stood in for: what each answers, and when, is the test's.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createGuiServer, offlineE2eFetch } from "../src/gui-server.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { ended, harnessPrograms, ranOut, said } from "./fixtures/harness-programs.mjs";
import { nextHello, openWindow, submitOf } from "./fixtures/next-window.mjs";

async function freePort(){const server=createServer();await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));const {port}=server.address();await new Promise(resolve=>server.close(resolve));return port}
// releases: answers what a harness's release channel is asked, by its address, in the place of a computer with no network.
async function world(t,{answers={},settings={},releases=null}={}){
  const root=await mkdtemp(join(tmpdir(),"trebell-harness-known-")),home=join(root,"home"),empty=join(root,"empty");for(const folder of [home,empty,join(root,"parser")])await mkdir(folder,{recursive:true});
  // No harness of the computer the test runs on is on this PATH.
  const env={...Object.fromEntries(Object.entries(process.env).filter(([name])=>name.toUpperCase()!=="PATH")),PATH:empty,TREBELL_HOME:home,TREBELL_HISTORY_DISABLE_CLAUDE:"1",TREBELL_E2E_OFFLINE:releases?"":"1"};delete env.CLAUDE_CONFIG_DIR;
  const {ran,run}=harnessPrograms(answers),closes=[];t.after(async()=>{for(const close of closes.reverse())await close();await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:100})});
  const gui=await createGuiServer({port:await freePort(),appPort:await freePort(),mock:true,mockAgentRelay:true,env,fetchFn:releases?async url=>releases(String(url)):offlineE2eFetch(),harnessRun:run});closes.push(()=>gui.close());
  const api=async(path,body)=>{const response=await fetch(gui.url+path,body===undefined?{}:{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});return response.json()};
  if(Object.keys(settings).length)await api("/api/settings",settings);
  const open=async hello=>{const window=await openWindow(gui.url.replace(/^http/,"ws")+"/api/agent/ws",hello);closes.push(()=>window.close());return window};
  return {root,ran,answers,api,open,known:async(refresh=false)=>{const {definitions,statuses}=await api("/api/agent-runtimes?as=known"+(refresh?"&refresh=1":""));return {definitions,statuses,of:kind=>statuses.find(status=>status.kind===kind)}}};
}
const until=async(check,what)=>{for(const end=Date.now()+15_000;;){const value=await check();if(value)return value;if(Date.now()>end)throw new Error("Still waiting for "+what);await new Promise(resolve=>setTimeout(resolve,20))}};
const settled=(w,...kinds)=>until(async()=>{const all=await w.known();return kinds.every(kind=>all.of(kind).checking===false&&all.of(kind).checkedAtMs!==null)&&all},`${kinds} to be checked`);
const changes=(window,kind)=>window.frames.filter(frame=>frame.method==="trebell/harness/changed"&&frame.params.status?.kind===kind).map(frame=>frame.params.status);

test("HARNESS-LIST-01 a, WIRE-HARNESS-01 a and d: the list answers at once, every window that asked is told of each harness as its check ends, however slow another is, and a classic window of none",async t=>{
  let answerClaude;const slow=new Promise(resolve=>{answerClaude=resolve});
  const w=await world(t,{answers:{"claude --version":()=>slow,"claude auth":said('{"loggedIn":true,"email":"sam@example.com"}'),"cursor-agent --version":ended("Error: Cannot find module 'index.js'\n    at x"),"opencode --version":ranOut}});
  const [one,two,classic]=[await w.open(nextHello()),await w.open(nextHello()),await w.open(null)];
  const first=await w.known();assert.deepEqual(first.definitions.map(item=>item.id),["native","codex","claude","cursor","grok","opencode","antigravity","muse"]);
  assert.deepEqual([first.of("native").state,...first.statuses.filter(status=>status.kind!=="native").map(status=>[status.state,status.checking,status.checkedAtMs])],["ready",...Array(7).fill(["checking",true,null])]);
  const others=await settled(w,"codex","cursor","opencode");
  assert.deepEqual([others.of("claude").state,others.of("codex").state,[others.of("cursor").state,others.of("cursor").why,others.of("cursor").said,others.of("cursor").available],[others.of("opencode").why,others.of("opencode").seconds,others.of("opencode").available]],
    ["checking","not-installed",["not-answering","ended","Error: Cannot find module 'index.js'",true],["timed-out",10,false]]);
  answerClaude(said("2.1.330 (Claude Code)"));const all=await settled(w,"claude");assert.deepEqual([all.of("claude").state,all.of("claude").version],["ready","2.1.330 (Claude Code)"]);
  for(const window of [one,two]){
    await window.waitFor(frame=>frame.method==="trebell/harness/changed"&&frame.params.status?.kind==="claude"&&frame.params.status.state==="ready"&&!frame.params.status.checking);
    assert.equal(changes(window,"cursor").at(-1).why,"ended");for(const frame of window.frames.filter(frame=>frame.method==="trebell/harness/changed"))assert.deepEqual(frameIssues(frame,{from:"server"}),[]);
  }
  assert.equal(classic.frames.some(frame=>frame.method.startsWith("trebell/")),false);
  // What the state is worked out from stays the server's own.
  assert.equal(JSON.stringify(await w.api("/api/agent-runtimes")).includes('"found"'),false);assert.equal(JSON.stringify(all.statuses).includes('"found"'),false);
});

test("HARNESS-LIST-01 g: the list is answered before the harnesses are asked, and each is asked in a turn of its own, so that whoever comes meanwhile is answered between two of them",async t=>{
  // The start of a program holds the server up. Here each takes a tenth of a second of it.
  const holds=()=>{for(const end=performance.now()+100;performance.now()<end;);},programs=["codex","claude","cursor-agent","grok","opencode","muse"];
  const w=await world(t,{answers:Object.fromEntries(programs.map(name=>[`${name} --version`,()=>{holds();return said("1.0.0")}]))});
  const asked=()=>w.ran.filter(([what])=>what.endsWith("--version")).length,{statuses}=await w.known(),begun=asked();
  assert.equal(statuses.filter(status=>status.checking).length,7);assert.ok(begun<=2,`${begun} had been asked by the time the list came`);
  await w.api("/api/settings");assert.ok(asked()<programs.length,"another request does not wait for all of them");
  await settled(w,"codex","claude","cursor","grok","opencode","muse");
});

test("HARNESS-LIST-01 b and c, HARNESS-STATE-01: what is known stands while it is fresh, a refresh asks each harness again, and one alone can be asked",async t=>{
  const w=await world(t,{answers:{"claude --version":said("2.1.330 (Claude Code)"),"claude auth":said('{"loggedIn":false}')}});
  await w.known();assert.equal((await settled(w,"codex","claude","cursor","grok","opencode","antigravity","muse")).of("claude").state,"signed-out");
  w.ran.length=0;await w.known();await w.known();await new Promise(resolve=>setTimeout(resolve,100));assert.deepEqual(w.ran,[],"nothing is asked twice in ten seconds");
  w.answers["claude auth"]=said('{"loggedIn":true}');w.answers["grok --version"]=said("grok 1.0.41");w.answers["grok models"]=said("You are logged in with grok.com.\nAvailable models:\n");
  const {status}=await w.api("/api/agent-runtimes",{action:"probe",instanceId:"claude-default",refresh:true});assert.deepEqual([status.state,status.checking],["ready",false]);
  assert.equal((await w.known()).of("grok").state,"not-installed");await w.known(true);await until(async()=>(await w.known()).of("grok").state!=="not-installed","Grok Build to be found");
});

test("HARNESS-USE-01 a and b, SETTINGS-SOURCE-01: a harness that is switched off is not checked nor offered, a project can let it in, its threads stay, and asked by name it is checked",async t=>{
  const w=await world(t,{answers:{"claude --version":said("2.1.330 (Claude Code)"),"claude auth":said('{"loggedIn":true}'),"cursor-agent --version":said("2026.12.15")},settings:{harnessesOff:["cursor","native","nonsense","cursor"]}});
  assert.deepEqual((await w.api("/api/settings")).harnessesOff,["cursor"]);const window=await w.open({...nextHello(),harnessSends:["claude"]});
  const {of,definitions}=await w.known();assert.deepEqual([of("cursor").state,of("cursor").checking,definitions.find(item=>item.id==="cursor").off,definitions.find(item=>item.id==="claude").off],["off",false,true,false]);
  await settled(w,"claude");assert.equal(w.ran.some(([asked])=>asked.startsWith("cursor-agent")),false);
  const path=join(w.root,"parser"),{project}=await w.api("/api/projects",{path,environmentId:null}),offered=async query=>(await w.api("/api/harnesses"+query)).harnesses.map(item=>item.harness);
  assert.equal((await offered("")).includes("cursor"),false);await w.api("/api/scoped-settings",{projectId:project.id,patch:{harnessesOff:["claude"]}});
  const inParser=await offered("?path="+encodeURIComponent(path));assert.deepEqual([inParser.includes("cursor"),inParser.includes("claude")],[true,false]);assert.equal((await offered("")).includes("claude"),true);
  assert.deepEqual((await w.api("/api/harnesses")).known.find(item=>item.harness==="cursor"),{id:"cursor-default",harness:"cursor",name:"Cursor",off:true});
  // A message for a harness that is off there starts no thread, and says where it is switched on.
  const refused=await window.request("trebell/turn/submit",submitOf({clientMessageId:"m-1",target:{project:{path,environmentId:null}},harness:"claude",model:"claude-opus-5-6",provider:null,permissionMode:"supervised",text:"Hello"}));
  const {params}=await window.waitFor(frame=>frame.method==="trebell/submission/failed"&&frame.params.submissionId===refused.submissionId);assert.deepEqual([params.error.code,params.error.message],["profile-unavailable","Claude Code is switched off for new threads of this project. Pick another harness, or switch it on in Settings."]);
  await window.waitFor(frame=>frame.method==="trebell/harness/changed"&&frame.params.list===true);
  const {status}=await w.api("/api/agent-runtimes",{action:"probe",instanceId:"cursor-default",refresh:true});assert.deepEqual([status.state,status.version],["off","2026.12.15"]);
  await w.api("/api/settings",{harnessesOff:[]});assert.equal((await w.known()).of("cursor").state==="off",false);
});

test("HARNESS-TIME-01: a check gets as many times its limit as the person gives it, and says the limit it ran out of; any other number is refused",async t=>{
  const w=await world(t,{answers:{"cursor-agent --version":ms=>ms>=10_000?said("2026.12.15"):ranOut,"cursor-agent about":said('{"userEmail":"sam@example.com"}'),"opencode --version":ranOut}});
  await w.known();const before=await settled(w,"cursor","opencode");assert.deepEqual([before.of("cursor").why,before.of("cursor").seconds],["timed-out",6]);
  assert.deepEqual(await w.api("/api/settings",{harnessCheckTime:3}),{error:"harnessCheckTime takes 1, 2 or 4.",code:"setting-refused",setting:"harnessCheckTime"});
  await w.api("/api/settings",{harnessCheckTime:4});w.ran.length=0;await w.known(true);const after=await until(async()=>{const all=await w.known();return all.of("cursor").state==="ready"&&all.of("opencode").seconds===40&&all},"both to be asked again");
  assert.match(after.of("opencode").detail,/within 40 seconds/);assert.deepEqual(w.ran.filter(([asked])=>asked==="cursor-agent about").map(([,ms])=>ms),[32_000]);
});

test("HARNESS-LIST-01: what was known of a profile is not shown for it once its settings changed, and the windows are told that the list did",async t=>{
  const w=await world(t,{answers:{"claude --version":said("2.1.330 (Claude Code)"),"claude auth":said('{"loggedIn":true}')}}),window=await w.open(nextHello());
  await w.known();await settled(w,"claude");let release;const held=new Promise(resolve=>{release=resolve});w.answers["claude --version"]=()=>held;
  // The save answers with a check of every harness, which this one holds back. The windows are told before that.
  window.frames.length=0;const saved=w.api("/api/agent-runtimes",{action:"upsert",instance:{id:"claude-work",kind:"claude",displayName:"Work"}});
  await window.waitFor(frame=>frame.params?.list===true);release(said("2.1.330 (Claude Code)"));await saved;
  const all=await settled(w,"claude");assert.deepEqual(all.statuses.filter(status=>status.kind==="claude").map(status=>[status.id,status.state]),[["claude-default","ready"],["claude-work","ready"]],"the profile it runs in by itself stands first");
});

test("SETTINGS-BACKGROUND-01 c: with the look for new versions switched off a harness's release channel is asked by Refresh alone, and with it on once the list is",async t=>{
  const asked=[],latest=()=>asked.filter(url=>url.includes("claude-code")).length;
  const w=await world(t,{answers:{"claude --version":said("2.1.330 (Claude Code)"),"claude auth":said('{"loggedIn":true}')},settings:{backgroundChecks:{harnessVersions:false}},
    releases:async url=>{asked.push(url);if(!url.includes("claude-code"))throw new Error("not here");return new Response(JSON.stringify({version:"2.1.340","dist-tags":{latest:"2.1.340"}}),{headers:{"content-type":"application/json"}})}});
  const all=await settled(w,"claude");assert.equal(all.of("claude").version,"2.1.330 (Claude Code)");await new Promise(resolve=>setTimeout(resolve,300));assert.equal(latest(),0);assert.equal((await w.known()).of("claude").update?.latest??null,null);
  await w.known(true);await until(async()=>(await w.known()).of("claude").update?.latest==="2.1.340","the newest release");assert.equal(latest(),1);
  const on=await world(t,{answers:{"claude --version":said("2.1.330 (Claude Code)"),"claude auth":said('{"loggedIn":true}')},releases:async url=>{asked.push(url);if(!url.includes("claude-code"))throw new Error("not here");return new Response(JSON.stringify({version:"2.1.340"}),{headers:{"content-type":"application/json"}})}});
  await until(async()=>(await on.known()).of("claude").update?.latest==="2.1.340","the newest release with nobody asking");assert.equal(latest(),2);
});
