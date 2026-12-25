// Harnesses that keep themselves up to date (docs/ui-spec/17-harnesses.md HARNESS-AUTO-01, S3-25; src/harness-auto-updates.mjs): when a newer release comes by
// itself, what it waits for, and that it stops trying. The computer is the test's own (fixtures/harness-computer.mjs), and so is its clock.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { failed, harnessComputer, until } from "./fixtures/harness-computer.mjs";
import { codexWorld } from "./fixtures/codex-world.mjs";
import { said } from "./fixtures/harness-programs.mjs";
import { onCleanup } from "./fixtures/scripted-acp.mjs";
import { createHarnessAutoUpdates } from "../src/harness-auto-updates.mjs";
import { harnessStatus } from "../src/ui-protocol/index.mjs";

const DAY=86_400_000,slow={timeout:60_000};
/** The computer with the switch on. out: how many days ago each release came out, by its version. pass(ms) moves the clock and runs what is due. */
async function world(t,options={},{out={}}={}){
  const start=Date.now();let clock=start,timer=null;const w=await harnessComputer(t,{settings:{harnessAutoUpdate:true},...options,now:()=>clock});w.releases={};
  /** These releases are out, the last of them npm's newest. */
  w.out=(kind,days)=>{const {versions=[],time={}}=w.releases[kind]??{};w.releases[kind]={versions:[...versions,...Object.keys(days)],time:{...time,...Object.fromEntries(Object.entries(days).map(([version,ago])=>[version,new Date(clock-ago*DAY).toISOString()]))}};w.newest[kind]=Object.keys(days).at(-1)};
  for(const [kind,days] of Object.entries(out))w.out(kind,days);
  const make=()=>{const auto=createHarnessAutoUpdates({runtimes:w.manager,env:w.env,update:instance=>w.jobs.end(w.harnesses.install(instance,{self:true}).id),atWork:()=>w.working,wanted:()=>w.settings.harnessAutoUpdate,resting:()=>w.resting===true,now:()=>clock,
    later:(run,ms)=>timer={run,at:clock+ms},forget:held=>{if(timer===held)timer=null}});w.manager.updatedOf=auto.updatedOf;return auto};
  const quiet=()=>until(()=>w.jobs.list().every(job=>job.endedAtMs),"the updates' end");
  return Object.assign(w,{start,make,auto:make(),quiet,next:()=>timer?timer.at-start:null,
    async pass(ms){const end=clock+ms;while(timer&&timer.at<=end){const {run,at}=timer;timer=null;clock=Math.max(clock,at);run();await quiet();await new Promise(resolve=>setImmediate(resolve))}clock=end},
    says:kind=>w.status(kind).update?.auto??null});
}

test("HARNESS-AUTO-01 a and P-213: a release of yesterday is not installed, its row names the day, and on that day it comes with no press, after which the row says so",slow,async t=>{
  const w=await world(t,{here:{claude:"2.1.330"}},{out:{claude:{"2.1.330":30,"2.1.331":1}}});await w.checked("claude");w.auto.look();
  const {fromMs}=w.says("claude");assert.ok(Math.abs(fromMs-(w.start+2*DAY))<1500,String(fromMs-w.start));assert.equal(harnessStatus.safeParse(w.status("claude")).success,true);assert.deepEqual([w.installed(),w.jobs.list()],[[],[]]);
  await w.pass(2*DAY-60_000);assert.deepEqual(w.installed(),[]);await w.pass(120_000);await until(()=>w.status("claude").update?.updatedBy,"what the row says afterwards");
  assert.deepEqual(w.installed(),["@anthropic-ai/claude-code@2.1.331"]);const [job]=w.jobs.list();assert.deepEqual([job.kind,job.state,job.self],["harness.update","done",true]);
  const {update}=w.status("claude");assert.deepEqual([update.current,update.newer,update.updatedBy,update.auto],["2.1.331",false,"self",undefined]);assert.ok(update.updatedAtMs>=w.start+2*DAY-1500);
});

test("HARNESS-AUTO-01 b: a release that is due waits while an agent of any harness is at work and while Trebell Code rests, and comes once that has ended",slow,async t=>{
  const w=await world(t,{here:{claude:"2.1.330",grok:"1.0.41"}},{out:{claude:{"2.1.330":30,"2.1.331":9},grok:{"1.0.41":30,"1.0.42":9}}});await w.checked("claude","grok");w.working=1;w.auto.look();
  assert.deepEqual([w.says("claude"),w.says("grok")],[{waits:"work"},{waits:"work"}]);await w.pass(10*60_000);assert.deepEqual(w.installed(),[]);w.working=0;w.resting=true;await w.pass(10*60_000);assert.deepEqual(w.installed(),[]);
  w.resting=false;await w.pass(10*60_000);assert.deepEqual(w.installed(),["@anthropic-ai/claude-code@2.1.331","@xai-official/grok@1.0.42"],"one after the other");assert.deepEqual([w.says("claude"),w.says("grok")],[null,null]);
});

test("HARNESS-AUTO-01 c: a release that fails is tried again after a day, three times at most and also after a restart, its row says why, and the next release is tried anew",slow,async t=>{
  const w=await world(t,{here:{claude:"2.1.330"}},{out:{claude:{"2.1.330":30,"2.1.331":9}}});w.npmFails=()=>failed("npm error 503 Service Unavailable");await w.checked("claude");
  w.auto.look();await w.quiet();await until(()=>w.says("claude")?.failed,"why");assert.deepEqual([w.says("claude").code,w.says("claude").facts,w.installed().length],["tool-failed",{tool:"npm"},1]);assert.match(w.says("claude").failed,/503/);
  await w.pass(DAY-60_000);assert.equal(w.installed().length,1);await w.pass(120_000);assert.equal(w.installed().length,2);w.auto.close();w.auto=w.make();w.auto.look();await w.quiet();assert.equal(w.installed().length,2,"a restart tries nothing before its day");
  await w.pass(3*DAY);assert.equal(w.installed().length,3);await w.pass(9*DAY);assert.equal(w.installed().length,3);assert.match(w.says("claude").failed,/503/);
  // The next release comes on its own day.
  w.npmFails=()=>null;w.out("claude",{"2.1.332":2});await w.manager.checkAgain("claude-default");await until(()=>w.status("claude").update.latest==="2.1.332","the next release");w.auto.look();assert.ok(w.says("claude").fromMs);
  await w.pass(DAY+60_000);assert.equal(await w.version("claude"),"2.1.332");
});

test("HARNESS-AUTO-01: one that the person cancels while it waits comes a day later, and one they install themselves has nothing to come at once",slow,async t=>{
  const gate=Promise.withResolvers(),w=await world(t,{here:{claude:"2.1.330",grok:"1.0.41"}},{out:{claude:{"2.1.330":30,"2.1.331":9},grok:{"1.0.41":30,"1.0.42":1}}});await w.checked("claude","grok");
  // npm is busy with what the person pressed.
  w.npmFails=()=>gate.promise;const pressed=w.press("grok");w.auto.look();const mine=await until(()=>w.jobs.list().find(job=>job.self),"its own update");assert.equal(mine.state,"waiting");w.jobs.cancel(mine.id);await until(()=>w.says("claude")?.fromMs,"the day after");
  assert.ok(Math.abs(w.says("claude").fromMs-(w.start+DAY))<2000);assert.ok(w.says("grok").fromMs);gate.resolve(null);await w.end(pressed);assert.equal(w.says("grok"),null);assert.deepEqual(w.installed(),["@xai-official/grok@1.0.42"]);
  w.npmFails=()=>null;await w.pass(DAY+60_000);assert.equal(await w.version("claude"),"2.1.331");
});

test("HARNESS-AUTO-01: nothing comes by itself for a harness that is switched off, while the switch is off, or from a tool that can ask for a permission, and what was seen first counts where no day is known",slow,async t=>{
  const w=await world(t,{here:{claude:"2.1.330",codex:"0.181.0"},settings:{harnessAutoUpdate:false}},{out:{claude:{"2.1.330":30,"2.1.331":9},codex:{"0.181.0":30,"0.183.0":9}}});await w.checked("claude","codex");
  w.auto.look();assert.deepEqual([w.says("claude"),w.next(),w.jobs.list()],[null,null,[]]);
  // Without the switch no day was read of a release, so the three days begin as it is first seen.
  w.settings.harnessAutoUpdate=true;w.settings.harnessesOff=[...w.settings.harnessesOff,"codex"];w.auto.look();assert.deepEqual([w.says("claude"),w.says("codex")],[{fromMs:w.start+3*DAY},null]);
  w.manager.releaseOf=()=>({outAtMs:w.start-9*DAY,asks:true});w.auto.look();assert.deepEqual([w.says("claude"),w.jobs.list()],[{waits:"press"},[]]);w.settings.harnessAutoUpdate=false;w.auto.look();assert.equal(w.says("claude"),null);
});

test("HARNESS-AUTO-01: a memory file that cannot be read is left as it is",slow,async t=>{
  const w=await harnessComputer(t),path=join(w.env.TREBELL_HOME,"harness-updates.json");await import("node:fs/promises").then(({mkdir})=>mkdir(w.env.TREBELL_HOME,{recursive:true}));await writeFile(path,"{ not json");
  const program={id:"claude-default"};let auto;createHarnessAutoUpdates({env:w.env,wanted:()=>true,atWork:()=>1,update:async()=>null,later:()=>null,forget(){},runtimes:{toUpdate:()=>[program],knownStatus:()=>({update:{latest:"2.0.0"}}),programOf:()=>"claude",releaseOf:()=>({}),setAuto:all=>{auto=all}}}).look();
  assert.ok(auto[0].auto.fromMs);assert.equal(await readFile(path,"utf8"),"{ not json");
});

test("HARNESS-AUTO-01, SETTINGS-SAVE-01: the switch is off as it comes, takes yes or no alone, and once it is on the server says when the newer release comes, and says nothing more once it is off",{timeout:90_000},async t=>{
  const w=await codexWorld(step=>onCleanup(t,step),{},{npm:true,programs:{"npm --version":said("11.6.0"),"npm config":said(""),"npm view":said('"0.183.0"')}}),codex=async()=>(await w.api("/api/agent-runtimes?as=known")).statuses.find(item=>item.id==="codex-default");
  assert.equal((await w.api("/api/settings")).harnessAutoUpdate??false,false);assert.match((await w.api("/api/settings",{harnessAutoUpdate:"often"})).error,/takes true or false/);await until(async()=>(await codex()).update?.newer,"the newer version");
  await w.api("/api/settings",{harnessAutoUpdate:true});const from=await until(async()=>(await codex()).update.auto?.fromMs,"the day");assert.ok(Math.abs(from-(Date.now()+3*DAY))<60_000);
  await w.api("/api/settings",{harnessAutoUpdate:false});assert.equal((await codex()).update.auto,undefined);
});
