// Installing and updating the harnesses of a computer as jobs (docs/ui-spec/17-harnesses.md HARNESS-INSTALL-01, HARNESS-UPDATE-01, S3-22, S3-24): what each
// job says, how it ends and why, one at a time where two write to the same place, and a program changed only while nothing runs it. The computer
// is the test's own (fixtures/harness-computer.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { failed, harnessComputer, missing, said, until } from "./fixtures/harness-computer.mjs";
import { ACP_REGISTRY_URL, antigravityListed, antigravityRegistryTarget } from "../src/antigravity-runtime-installer.mjs";
import { entry, HARNESS_RELEASES } from "../src/harness-releases.mjs";
import { frameIssues, harnessStatus, job as jobSchema } from "../src/ui-protocol/index.mjs";

const slow={timeout:60_000},ends=job=>[job.state,job.error?.code??null,job.result?.version??null];
const held=()=>Promise.withResolvers();

test("HARNESS-INSTALL-01 a: without npm an install says that Node.js is missing and changes nothing, and once Node.js is there the next press installs, with no restart",slow,async t=>{
  const w=await harnessComputer(t,{npm:false,newest:{codex:"0.183.0"}});await w.checked("codex");assert.equal(w.status("codex").state,"not-installed");
  const none=await w.end(w.press("codex"));assert.deepEqual([none.kind,...ends(none)],["harness.install","failed","no-npm",null]);assert.deepEqual([w.installed(),w.status("codex").state],[[],"not-installed"]);
  // The next look at PATH finds the folder that Node.js came in.
  w.path=async()=>{if(w.npm)return [];w.npm=true;return [join(w.root,"nodejs")]};
  const done=await w.end(w.press("codex"));assert.deepEqual(ends(done),["done",null,"0.183.0"]);assert.deepEqual(w.installed(),["@openai/codex"]);assert.equal(w.status("codex").version.trim(),"0.183.0");
});

test("HARNESS-INSTALL-01 e, SETTINGS-JOB-01 d: a second press gives the job that runs, every profile on the program reads Installing meanwhile, and each frame is what the contract says",slow,async t=>{
  const w=await harnessComputer(t,{newest:{grok:"1.0.41"},instances:[{id:"grok-work",kind:"grok",displayName:"Work",enabled:true,environment:{}}]}),gate=held(),states=[];w.npmFails=()=>gate.promise;
  w.manager.watchHarnesses(({status})=>{if(status?.kind==="grok")states.push([status.id,status.state,status.work])});await w.checked("grok");states.length=0;
  const first=w.press("grok");assert.deepEqual([first.kind,first.target,first.state,first.step,first.canCancel],["harness.install",{harness:"grok",profile:"grok-default"},"running","Installing with npm",true]);assert.equal(w.press("grok").id,first.id);
  assert.deepEqual(states,[["grok-work","installing","install"],["grok-default","installing","install"]].sort((a,b)=>states.findIndex(([id])=>id===a[0])-states.findIndex(([id])=>id===b[0])));
  await until(()=>w.installed().length,"npm");assert.equal(w.job(first.id).canCancel,false,"npm runs to its end");assert.throws(()=>w.jobs.cancel(first.id),error=>error.code==="cannot-cancel");
  gate.resolve();const done=await w.end(first);assert.deepEqual(ends(done),["done",null,"1.0.41"]);assert.deepEqual(w.installed(),["@xai-official/grok"],"a first Grok Build comes from npm");
  for(const id of ["grok-default","grok-work"]){const status=w.manager.knownStatus(w.manager.instances().find(item=>item.id===id));assert.deepEqual([status.state,status.work,status.version.trim()],["ready",undefined,"1.0.41"]);assert.equal(harnessStatus.safeParse(status).success,true)}
  for(const job of w.told){assert.equal(jobSchema.safeParse(job).success,true,JSON.stringify(job));assert.deepEqual(frameIssues({method:"trebell/job/changed",params:{job}},{from:"server"}),[])}
});

test("HARNESS-INSTALL-01: what runs npm waits for the npm before it and says for which harness, and one that waits can be cancelled at once",slow,async t=>{
  const w=await harnessComputer(t,{here:{claude:"2.1.330"},newest:{codex:"0.183.0",claude:"2.1.331",grok:"1.0.41"}}),gate=held();await w.checked("codex","claude","grok");w.npmFails=kind=>kind==="codex"?gate.promise:null;
  const codex=w.press("codex"),claude=w.press("claude"),grok=w.press("grok");assert.deepEqual([claude,grok].map(job=>[job.kind,job.state,job.step]),[["harness.update","waiting","Waiting for Codex"],["harness.install","waiting","Waiting for Claude Code"]]);
  await until(()=>w.installed().length,"npm");w.jobs.cancel(claude.id);assert.deepEqual(ends(await w.end(claude)),["cancelled",null,null]);assert.equal(w.job(codex.id).endedAtMs,null);assert.equal(w.status("claude").state,"ready");
  gate.resolve();assert.deepEqual(ends(await w.end(codex)),["done",null,"0.183.0"]);assert.deepEqual(ends(await w.end(grok)),["done",null,"1.0.41"]);assert.deepEqual(w.installed(),["@openai/codex","@xai-official/grok"]);assert.equal(await w.version("claude"),"2.1.330");
});

test("HARNESS-INSTALL-01 f: an npm that fails says so with its own words, and neither the job nor a status holds the sign-in it printed",slow,async t=>{
  const w=await harnessComputer(t,{newest:{codex:"0.183.0"}}),token="npm_abcdefghijklmnopqrstuvwxyz0123456789";await w.checked("codex");
  const cases=[["npm error code E401\nnpm error 401 Unauthorized - GET https://ada:hunter2secret@npm.example.com/"+token+"/@openai%2fcodex\nnpm error //npm.example.com/:_authToken="+token,"tool-failed",/^401 Unauthorized - GET https:\/\/npm\.example\.com /],
    ["npm error code ENOTFOUND\nnpm error network request to https://registry.npmjs.org/@openai%2fcodex failed, reason: getaddrinfo ENOTFOUND registry.npmjs.org","offline",/^network request to https:\/\/registry\.npmjs\.org\/@openai%2fcodex/],
    ["npm error code EBADPLATFORM\nnpm error notsup Unsupported platform","not-for-here",/Unsupported platform/],["npm error code EBUSY\nnpm error EBUSY: resource busy or locked, rename","in-use",/busy or locked/]];
  for(const [text,code,words] of cases){w.npmFails=()=>failed(text);const job=await w.end(w.press("codex"));assert.deepEqual([job.state,job.error.code,job.error.facts],["failed",code,{tool:"npm"}]);assert.match(job.error.message,words)}
  assert.doesNotMatch(JSON.stringify([w.told,w.status("codex"),w.manager.installs()]),new RegExp(token+"|hunter2secret"));
  w.npmFails=()=>({ok:false,code:null,error:"probe timed out",stdout:"",stderr:""});assert.deepEqual((({code,facts})=>[code,facts])((await w.end(w.press("codex"))).error),["too-long",{minutes:10}]);
});

test("HARNESS-INSTALL-01 c and LEDGER-HARN-7: a Claude Code whose install never finished is put there again at the release npm recorded and reads Ready, and a Grok Build that fails on its settings is no install's to mend",slow,async t=>{
  let broken=true;const w=await harnessComputer(t,{here:{claude:"2.1.308",grok:"1.0.41"},newest:{claude:"2.1.330"},answers:{claude:args=>args[0]==="--version"&&broken?failed("Error: claude native binary not installed.\n"):null,grok:args=>args[0]==="--version"?failed("Error: ~/.grok/config.toml: expected `=` at line 3\n"):null}});
  await w.checked("claude","grok");assert.deepEqual([w.status("claude").state,w.status("claude").why],["not-installed","unfinished"]);assert.deepEqual([w.status("grok").state,w.status("grok").why,w.status("grok").said],["not-answering","ended","Error: ~/.grok/config.toml: expected `=` at line 3"]);
  w.npmFails=()=>{broken=false;return null};const job=w.press("claude");assert.equal(job.kind,"harness.install");assert.deepEqual(ends(await w.end(job)),["done",null,"2.1.308"]);assert.deepEqual(w.installed(),["@anthropic-ai/claude-code@2.1.308"]);assert.equal(w.status("claude").state,"ready");
  broken=true;w.npmFails=()=>null;const still=await w.end(w.press("claude"));assert.deepEqual([still.state,still.error.code],["failed","did-not-start"]);assert.match(still.error.message,/claude native binary not installed/);
});

test("HARNESS-UPDATE-01 b and P-196: Update all updates every harness with a newer version one after the other, a failure of one stops no other, and one that is switched off or up to date is left alone",slow,async t=>{
  const w=await harnessComputer(t,{here:{codex:"0.181.0",claude:"2.1.330",grok:"1.0.41",opencode:"1.18.32"},newest:{codex:"0.183.0",claude:"2.1.331",grok:"1.0.42",opencode:"1.18.32"}});await w.checked("codex","claude","grok","opencode");
  let running=0,most=0;w.npmFails=async kind=>{running++;most=Math.max(most,running);await new Promise(resolve=>setTimeout(resolve,20));running--;return kind==="claude"?failed("npm error Cannot read properties of null"):null};
  const {jobs}=w.harnesses.start({action:"update-all"});assert.deepEqual(jobs.map(job=>[job.target.harness,job.state,job.step,job.batch.number,job.batch.all]),[["codex","running","Updating with npm",1,3],["claude","waiting","Waiting for Codex",2,3],["grok","waiting","Waiting for Claude Code",3,3]]);
  assert.equal(new Set(jobs.map(({batch})=>batch.id)).size,1);const over=[];for(const job of jobs)over.push(ends(await w.end(job)));assert.deepEqual(over,[["done",null,"0.183.0"],["failed","tool-failed",null],["done",null,"1.0.42"]]);
  assert.deepEqual([most,w.installed()],[1,["@openai/codex@0.183.0","@anthropic-ai/claude-code@2.1.331","@xai-official/grok@1.0.42"]]);assert.deepEqual(w.harnesses.start({action:"update-all"}).jobs.map(job=>job.target.harness),["claude"]);
  w.settings.harnessesOff=[...w.settings.harnessesOff,"claude"];await until(()=>w.jobs.list().every(job=>job.endedAtMs),"the last");assert.deepEqual(w.harnesses.start({action:"update-all"}),{jobs:[]});
});

test("HARNESS-UPDATE-01 e: an update that leaves the version where it was says so with the program's path, and Update stays",slow,async t=>{
  const w=await harnessComputer(t,{here:{claude:"2.1.330"},newest:{claude:"2.1.331"},answers:{claude:args=>args[0]==="--version"?said("2.1.330 (Claude Code)\n"):null}});await w.checked("claude");
  const job=await w.end(w.press("claude"));assert.deepEqual([job.state,job.error.code,job.error.facts.version],["failed","unmoved","2.1.330"]);assert.ok(job.error.facts.path.startsWith(w.prefix)||job.error.facts.path.includes("claude"),job.error.facts.path);assert.equal(w.status("claude").update.canUpdate,true);
});

test("HARNESS-UPDATE-01 c, P-293: where a program that runs cannot be replaced the update waits for the turns and says for how many, a turn that begins at the last moment is waited for too, and a cancelled one changes nothing",slow,async t=>{
  const w=await harnessComputer(t,{quiet:true,here:{claude:"2.1.330"},newest:{claude:"2.1.331"}});await w.checked("claude");w.working=2;
  const job=w.press("claude");await until(()=>w.job(job.id).state==="waiting","the wait");assert.deepEqual([w.job(job.id).step,w.job(job.id).canCancel,w.installed()],["Waiting for 2 turns to end",true,[]]);
  // A message sent meanwhile still starts the program that is there.
  (await w.manager.harnessStart("claude"))();w.working=1;await until(()=>w.job(job.id).step==="Waiting for 1 turn to end","the second wait");
  let looked=0;const free=w.used.push.bind(w.used);w.used.push=entry=>{if(entry[0]==="close"&&looked++===0)w.working=1;return free(entry)};w.working=0;
  await until(()=>looked===1&&w.job(job.id).state==="waiting","a turn that began at the last moment");assert.deepEqual(w.installed(),[]);w.working=0;assert.deepEqual(ends(await w.end(job)),["done",null,"2.1.331"]);
  assert.deepEqual(w.used.filter(([what])=>what==="changed"),[["changed","claude-default"]]);w.newest.claude="2.1.332";await w.manager.checkAgain("claude-default");w.working=1;
  const other=w.press("claude");await until(()=>w.job(other.id).state==="waiting","the wait");w.jobs.cancel(other.id);assert.equal((await w.end(other)).state,"cancelled");assert.equal(await w.version("claude"),"2.1.331");
});

test("HARNESS-INSTALL-01: a first Muse Code comes from Meta's own installer, then runs once with its updates on, and one its launcher never fetched is fetched by the launcher",slow,async t=>{
  const w=await harnessComputer(t,{settings:{harnessesOff:[]}});let asked=null;const installer=args=>{asked=args.join(" ");return failed("curl: (6) Could not resolve host: dev.meta.ai\nThe remote name could not be resolved")};w.answers.powershell=installer;w.answers.sh=installer;w.answers.muse=()=>missing("muse");
  await w.checked("muse");const job=w.press("muse");assert.deepEqual([job.kind,job.step],["harness.install","Installing with Meta's installer"]);const end=await w.end(job);assert.deepEqual([end.state,end.error.code],["failed","offline"]);assert.match(asked,/https:\/\/dev\.meta\.ai\/install\.(?:ps1|sh)/);
  w.answers.powershell=w.answers.sh=()=>said("Installed.\n");assert.deepEqual(ends(await w.end(w.press("muse"))),["failed","did-not-start",null]);
});

test("HARNESS-INSTALL-01: a harness that is not there by its name, one in another environment and another action are refused, and an install a classic window started is waited for",slow,async t=>{
  const w=await harnessComputer(t,{here:{claude:"2.1.330"},newest:{claude:"2.1.331"}}),gate=held();await w.checked("claude");
  assert.throws(()=>w.harnesses.start({action:"install",runtime:"claude",instanceId:"nobody"}),/no such harness/);assert.throws(()=>w.harnesses.start({action:"install",runtime:"native"}),/no such harness/);
  assert.throws(()=>w.harnesses.start({action:"install",runtime:"claude",environmentId:"wsl"}),/on this computer alone/);assert.throws(()=>w.harnesses.start({action:"dance"}),/installed, updated or removed/);
  // A classic window that finds a job's update under way waits for it, and gets the answer it knows.
  const own=held();w.npmFails=()=>own.promise;const mine=w.press("claude");await until(()=>w.installed().length,"npm");const heard=w.manager.waitForInstall("claude");own.resolve();const answer=await heard;assert.deepEqual([answer.ok,answer.runtime,answer.targetVersion,(await w.end(mine)).state],[true,"claude","2.1.331","done"]);
  await w.put("claude","2.1.330");await w.manager.checkAgain("claude-default");w.ran.length=0;
  w.npmFails=()=>gate.promise;const classic=w.manager.install("claude",{environmentId:null,id:"window-1"});await until(()=>w.installed().length,"npm");const job=w.press("claude");await until(()=>w.job(job.id).step==="Waiting for Claude Code","the wait");
  gate.resolve();await classic;assert.deepEqual(ends(await w.end(job)),["done",null,"2.1.331"]);assert.equal(w.installed().length,1,"the newest is there already");
});

test("HARNESS-VERSION-01 a and P-204: a Codex with a known fault reads so before anything of it is started, names the release to install, installs it with one press and reads Ready",slow,async t=>{
  const releases={...HARNESS_RELEASES,codex:entry("Codex",[0,117,0],{older:"broken",faults:{"0.176.0":"0.176.1"}})},w=await harnessComputer(t,{here:{codex:"0.176.0"},newest:{codex:"0.176.0"},releases});await w.checked("codex");
  const status=w.status("codex");assert.deepEqual([status.state,status.why,status.install,status.available],["wrong-version","fault","0.176.1",false]);assert.equal(harnessStatus.safeParse(status).success,true);
  const job=await w.end(w.press("codex",{version:status.install}));assert.deepEqual(ends(job),["done",null,"0.176.1"]);assert.deepEqual(w.installed(),["@openai/codex@0.176.1"]);assert.deepEqual([w.status("codex").state,w.status("codex").install],["ready",undefined]);
  await w.put("codex","0.110.0");await w.manager.checkAgain("codex-default");assert.deepEqual([w.status("codex").state,w.status("codex").why],["wrong-version","too-old"]);
});

test("HARNESS-UPDATE-01 d and P-259: an npm that waits seven days is asked for the newest release it takes, and Update installs that one",slow,async t=>{
  const now=Date.now(),ago=days=>new Date(now-days*86_400_000).toISOString(),w=await harnessComputer(t,{here:{claude:"2.1.330"},newest:{claude:"2.1.333"}});w.npmSettings="before=null\nmin-release-age=7\nmin-release-age-exclude=";
  w.releases={claude:{versions:["2.1.330","2.1.331","2.1.333"],time:{"2.1.330":ago(20),"2.1.331":ago(8),"2.1.333":ago(2)}}};await w.checked("claude");const {update}=w.status("claude");assert.deepEqual([update.latest,update.newer,update.held.version],["2.1.331",true,"2.1.333"]);assert.ok(Math.abs(update.held.fromMs-(now+5*86_400_000))<2000);
  assert.deepEqual(ends(await w.end(w.press("claude"))),["done",null,"2.1.331"]);await until(()=>w.status("claude").update?.newer===false,"no Update for the one it holds back");assert.deepEqual([w.status("claude").update.latest,w.status("claude").update.held.version],["2.1.331","2.1.333"]);
});

test("HARNESS-UPDATE-01 j, P-203 and P-289: an OpenCode that bun put there is updated with bun to the newest of its line, one job at a time for bun, and a Grok Build of its own script in the home it lives in, whatever home the profile names",slow,async t=>{
  const exe=process.platform==="win32"?".exe":"",w=await harnessComputer(t,{newest:{opencode:"1.18.40",grok:"1.0.42"},fetch:async url=>String(url).includes("opencode-ai")?Response.json({version:"1.18.40"}):String(url).includes("grok")?Response.json({version:"1.0.42"}):new Response("",{status:503})});
  const opencode=await w.place("1.18.32","home",".bun","bin","opencode"+exe),grok=await w.place("1.0.41","home","own-grok","bin","grok"+exe);await w.place("1.0.41","home","own-grok","downloads","grok-1.0.41");await w.place("1","home",".bun","bin","bun"+exe);
  w.settings.agentRuntimeInstances=[{id:"opencode-default",kind:"opencode",displayName:"OpenCode",enabled:true,binaryPath:opencode,environment:{}},{id:"grok-default",kind:"grok",displayName:"Grok Build",enabled:true,binaryPath:grok,environment:{GROK_HOME:join(w.root,"another-home")}}];w.env.PATH=join(w.root,"home",".bun","bin");
  w.answers.bun=args=>{if(args[0]==="add")w.placed.set(opencode.toLowerCase(),args.at(-1).split("@").at(-1));return said("")};let home=null;w.answers.grok=(args,{env})=>{if(args[0]!=="update")return null;home=env.GROK_HOME;w.placed.set(grok.toLowerCase(),"1.0.42");return said("Updated\n")};
  await w.checked("opencode","grok");const update=kind=>{const {by,tool,command,newer,canUpdate}=w.status(kind).update;return [by,tool,newer,canUpdate,command]};assert.deepEqual(update("opencode"),["bun","bun",true,true,"bun add -g opencode-ai@1.18.40"]);assert.deepEqual(update("grok").slice(0,4),["own","Grok Build",true,true]);
  const job=w.press("opencode");assert.equal(job.step,"Updating with bun");assert.deepEqual(ends(await w.end(job)),["done",null,"1.18.40"]);assert.ok(w.ran.includes("bun add -g opencode-ai@1.18.40"));assert.equal(w.ran.some(line=>line.startsWith("npm install")),false);
  assert.deepEqual(ends(await w.end(w.press("grok"))),["done",null,"1.0.42"]);assert.equal(home.toLowerCase(),join(w.root,"home","own-grok").toLowerCase());
});

test("HARNESS-UPDATE-01 a: a WinGet that has nothing newer yet ends the update with that, Update goes until the next release, and one whose program is in use says so",{...slow,skip:process.platform!=="win32"&&"WinGet is a tool of Windows"},async t=>{
  let latest="1.0.42";const w=await harnessComputer(t,{newest:{grok:latest},fetch:async url=>String(url).includes("grok")?Response.json({version:latest}):new Response("",{status:503})}),grok=await w.place("1.0.41","AppData","Local","Microsoft","WinGet","Packages","xAI.GrokBuild_Microsoft.Winget.Source_8wekyb3d8bbwe","grok.exe");await w.place("1","AppData","Local","Microsoft","WindowsApps","winget.exe");
  w.env.PATH=join(w.root,"AppData","Local","Microsoft","WindowsApps");w.settings.agentRuntimeInstances=[{id:"grok-default",kind:"grok",displayName:"Grok Build",enabled:true,binaryPath:grok,environment:{}}];let code=0x8A15002B;w.answers.winget=()=>({ok:false,code,error:null,stdout:"No available upgrade found.\r\n",stderr:""});
  await w.checked("grok");assert.deepEqual([w.status("grok").update.by,w.status("grok").update.command],["winget","winget upgrade --id xAI.GrokBuild --exact"]);const job=await w.end(w.press("grok"));assert.deepEqual([job.state,job.error.code,job.error.facts],["failed","tool-behind",{tool:"WinGet"}]);
  await until(()=>w.status("grok").update.toolBehind,"no Update until the next release");assert.deepEqual([w.status("grok").update.newer,w.status("grok").update.canUpdate],[true,false]);assert.deepEqual(w.harnesses.start({action:"update-all"}),{jobs:[]});
  code=0x8A150101;const used=await w.end(w.press("grok"));assert.equal(used.error.code,"in-use");
});

test("HARNESS-UPDATE-01 g, h: a Muse Code that Meta's launcher does not run is the person's to update, and an OpenCode server of the person's own that still runs the old version is named with it",slow,async t=>{
  const exe=process.platform==="win32"?".exe":"",answers={"http://127.0.0.1:4096/global/health":{healthy:true,version:"1.18.30"}},w=await harnessComputer(t,{here:{opencode:"1.18.32"},newest:{opencode:"1.18.32"},settings:{harnessesOff:[]},fetch:async url=>{const {href}=new URL(url);if(answers[href])return Response.json(answers[href]);return href.includes("muse")?Response.json({latest:"1.4.20-R9000",version:"1.4.20-R9000",channel:"muse-stable"}):new Response("",{status:503})}});
  const muse=await w.place("1.4.14-R7309.1","tools","muse"+exe);w.answers.muse=args=>args[0]==="--version"?said("Muse Code 1.4.14 (1.4.14-R7309.1)\n"):missing("muse");
  w.settings.agentRuntimeInstances=[{id:"muse-default",kind:"muse",displayName:"Muse Code",enabled:true,binaryPath:muse,environment:{}},{id:"opencode-default",kind:"opencode",displayName:"OpenCode",enabled:true,serverUrl:"http://127.0.0.1:4096",environment:{}}];await w.checked("opencode");await w.manager.checkAgain("muse-default");
  await until(()=>w.status("muse").update,"what is known of Muse Code's releases");const {by,canUpdate,binary,message}=w.status("muse").update;assert.deepEqual([by,canUpdate,binary.toLowerCase(),message],[null,false,muse.toLowerCase(),undefined]);
  await until(()=>w.status("opencode").update?.serverVersion,"the server's version");assert.deepEqual([w.status("opencode").update.serverVersion,w.status("opencode").update.serverAddress],["1.18.30","http://127.0.0.1:4096"]);
});

test("HARNESS-UPDATE-01, LEDGER-HARN-23: a Muse Code that Meta's launcher runs is updated by the launcher itself, with its update on, and one that stays where it was says so with its path",slow,async t=>{
  const windows=process.platform==="win32",latest="1.4.20-R9000.1",w=await harnessComputer(t,{settings:{harnessesOff:[]},fetch:async url=>String(url).includes("muse")?Response.json({version:latest,tag:latest,latest}):new Response("",{status:503})});let version="1.4.14-R7309.1",moves=true,env=null;
  const script="# muse-code/launcher-7\n# MUSE_SYNC_UPDATE\n",muse=await w.place("","tools",windows?"muse.cmd":"muse");await writeFile(muse,windows?"@powershell -File \"%~dp0.muse-launcher.ps1\" %*\r\n":"#!/bin/sh\n"+script);if(windows)await writeFile(join(dirname(muse),".muse-launcher.ps1"),script);
  w.answers.muse=(args,options)=>{if(args[0]!=="--version")return missing("muse");if(options.env?.MUSE_SYNC_UPDATE==="1"){env=options.env;if(moves)version=latest}return said(`Muse Code ${version.split("-")[0]} (${version})\n`)};
  w.settings.agentRuntimeInstances=[{id:"muse-default",kind:"muse",displayName:"Muse Code",enabled:true,binaryPath:muse,environment:{}}];await w.manager.checkAgain("muse-default");const update=()=>w.status("muse").update;await until(()=>update()?.newer,"the newer release");
  assert.deepEqual([update().by,update().tool,update().latest,update().canUpdate],["launcher","Meta's launcher",latest,true]);moves=false;const still=await w.end(w.press("muse"));assert.deepEqual([still.kind,still.state,still.error.code,still.error.facts.version],["harness.update","failed","unmoved",version]);assert.equal(still.error.facts.path.toLowerCase(),muse.toLowerCase());assert.equal(env.MUSE_NO_AUTO_UPDATE,"0");
  moves=true;assert.deepEqual(ends(await w.end(w.press("muse"))),["done",null,latest]);
});

test("HARNESS-UPDATE-01 and P-276: a Claude Code of its own installer is offered what its own release channel names, not what npm has, and is updated by itself",slow,async t=>{
  const exe=process.platform==="win32"?".exe":"",w=await harnessComputer(t,{newest:{claude:"2.1.340"},fetch:async url=>String(url).includes("claude-code-releases/latest")?new Response("2.1.331\n"):String(url).includes("registry.npmjs.org")?Response.json({version:"2.1.340"}):new Response("",{status:503})});
  const claude=await w.place("2.1.330","home",".local","bin","claude"+exe);w.env.PATH=dirname(claude);w.answers.claude=args=>{if(args[0]!=="update")return null;w.placed.set(claude.toLowerCase(),"2.1.331");return said("Successfully updated\n")};
  await w.checked("claude");const {by,latest,canUpdate,command}=w.status("claude").update;assert.deepEqual([by,latest,canUpdate],["own","2.1.331",true]);assert.match(command,/claude(?:\.exe)?"? update$/);assert.deepEqual(ends(await w.end(w.press("claude"))),["done",null,"2.1.331"]);assert.deepEqual(w.installed(),[]);
});

test("HARNESS-UPDATE-01: Trebell Code's own copy of Antigravity has Update once the list names a newer one that Google itself serves, says its size, and is gone from its row once it is removed",slow,async t=>{
  const target=antigravityRegistryTarget(),name=process.platform==="win32"?"agy_acp_server.exe":"agy_acp_server.par";let host="dl.google.com";
  const w=await harnessComputer(t,{settings:{harnessesOff:[]},fetch:async url=>String(url)===ACP_REGISTRY_URL?Response.json({agents:[{id:"antigravity-acp",version:"1.4.4",distribution:{binary:{[target]:{archive:`https://${host}/agy-extensions/releases/agy-acp-server.zip`,cmd:"./"+name,sha256:"0".repeat(64)}}}}]}):new Response("",{status:503})});
  const current=join(w.env.TREBELL_HOME,"agent-runtimes","antigravity","current"),install=JSON.stringify({runtime:"antigravity",version:"1.4.3"});await mkdir(current,{recursive:true});await writeFile(join(current,name),"x".repeat(1000));await writeFile(join(current,"install.json"),install);
  await w.manager.checkAgain("antigravity-default");const status=()=>w.status("antigravity");await until(()=>status().update?.latest,"the listed version");
  const {by,tool,latest,newer,canUpdate}=status().update;assert.deepEqual([by,tool,latest,newer,canUpdate,status().copy],["download","Trebell Code","1.4.4",true,true,{version:"1.4.3",bytes:1000+install.length}]);
  const job=await w.end(w.harnesses.start({action:"remove",runtime:"antigravity"}).job);assert.deepEqual([job.kind,job.state,job.result],["harness.remove","done",{bytes:1000+install.length}]);assert.deepEqual([status().state,status().copy],["not-installed",undefined]);
  // The row says what goes on now, also for one that waited for another on the same harness.
  await mkdir(current,{recursive:true});await writeFile(join(current,name),"x");await writeFile(join(current,"install.json"),install);await w.manager.checkAgain("antigravity-default");const works=[];w.manager.watchHarnesses(({status})=>{if(status?.kind==="antigravity"&&status.work!==works.at(-1))works.push(status.work)});
  const first=w.press("antigravity"),second=w.harnesses.start({action:"remove",runtime:"antigravity"}).job;assert.deepEqual([first.kind,second.state,second.step],["harness.update","waiting","Waiting for Antigravity"]);await w.end(second);assert.equal((await w.end(first)).error.code,"offline");assert.deepEqual(works,["update","remove",undefined]);
  // What the list names from anywhere else is not offered at all.
  assert.equal(await antigravityListed({fetchImpl:w.manager.fetchImpl}),"1.4.4");host="example.com";assert.equal(await antigravityListed({fetchImpl:w.manager.fetchImpl}),null);
});
