// How often Trebell Code looks at things by itself and when it rests (docs/ui-spec/09-settings.md SETTINGS-BACKGROUND-01), on a clock these
// tests turn themselves.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { branchReviewEvery, createBackgroundChecks, linkedPullRequestsDue } from "../src/background-checks.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";

const SECOND=1000,MINUTE=60*SECOND,HOUR=60*MINUTE;
function clocked(given={}){
  let at=0,timer=null;const settings={backgroundChecks:given},ran=[];
  const checks=createBackgroundChecks({settings:()=>settings,now:()=>at,later:(run,ms)=>timer={run,at:at+ms},forget:held=>{if(held===timer)timer=null},log:(name,error)=>ran.push(`${name} failed: ${error.message}`)});
  // Runs what falls due until so much time has passed. pass(ms, asleep): the timers stand still, as while the computer sleeps.
  const pass=async(ms,asleep=false)=>{
    const end=at+ms;while(!asleep&&timer&&timer.at<=end){const {run}=timer;at=Math.max(at,timer.at);timer=null;run();await null;await null}
    at=end;
  };
  const add=(name,first=0,run=()=>{ran.push([name,at/SECOND])})=>checks.add(name,run,{firstMs:first});
  return {checks,ran,add,pass,settings,set:next=>{settings.backgroundChecks=next;checks.look()},times:name=>ran.filter(([each])=>each===name).map(([,when])=>when)};
}

test("SETTINGS-BACKGROUND-01 a: an open pull request is read every 10 minutes, every minute or every 30 seconds, and a change of the pace counts at once",async()=>{
  const read={};
  for(const pace of ["sparing","normal","full"]){const w=clocked({pace});w.add("openPullRequests",5*SECOND);await w.pass(HOUR);read[pace]=w.times("openPullRequests").length}
  assert.deepEqual(read,{sparing:6,normal:60,full:120});
  const w=clocked();w.add("openPullRequests");w.add("projects",7*SECOND);await w.pass(4*MINUTE);assert.deepEqual([w.times("openPullRequests"),w.times("projects")],[[0,60,120,180,240],[7]]);
  w.set({pace:"sparing"});await w.pass(10*MINUTE);assert.deepEqual([w.times("openPullRequests").slice(5),w.times("projects").slice(1)],[[840],[]]);
  w.set({pace:"full"});await w.pass(30*SECOND);assert.deepEqual([w.times("openPullRequests").slice(6),w.times("projects").slice(1)],[[870],[842]],"what is long due runs, not in the same second as the other");
});

test("SETTINGS-BACKGROUND-01 b: while the computer is on battery or locked nothing is looked at where the person wants that, and afterwards each runs once, one after the other",async()=>{
  const w=clocked({rest:{battery:true}});w.add("openPullRequests");w.add("projects");await w.pass(MINUTE);const before=w.ran.length;
  w.checks.power({battery:true});assert.equal(w.checks.resting(),true);assert.equal(w.checks.age("ownVersion"),null);await w.pass(15*MINUTE);assert.equal(w.ran.length,before);
  w.checks.power({battery:false});await w.pass(5*SECOND);assert.deepEqual(w.ran.slice(before),[["openPullRequests",960],["projects",962]]);
  w.checks.power({locked:true});assert.equal(w.checks.resting(),false,"locked alone is no rest here");
  w.set({rest:{locked:true}});assert.equal(w.checks.resting(),true);w.set({rest:{battery:true}});assert.equal(w.checks.resting(),false);
  // A computer that slept runs what fell due meanwhile as it wakes, though no timer went off.
  const slept=clocked();slept.add("projects");await slept.pass(SECOND);await slept.pass(HOUR,true);slept.checks.power({woke:true});await slept.pass(SECOND);assert.deepEqual(slept.times("projects"),[0,3601]);
});

test("SETTINGS-BACKGROUND-01 c: with new versions of harnesses switched off they are not looked for, and Trebell Code's own still are",async()=>{
  const w=clocked({harnessVersions:false});w.add("harnessVersions");await w.pass(30*24*HOUR);assert.deepEqual(w.ran,[]);
  assert.deepEqual([w.checks.age("harnessVersions"),w.checks.age("ownVersion")],[null,4*HOUR]);
  w.set({harnessVersions:true,pace:"sparing"});await w.pass(8*24*HOUR);assert.equal(w.times("harnessVersions").length,2);
  assert.deepEqual([w.checks.age("harnessVersions"),w.checks.age("ownVersion")],[7*24*HOUR,24*HOUR]);
  w.checks.close();const count=w.ran.length;await w.pass(30*24*HOUR);assert.equal(w.ran.length,count);
});

test("SETTINGS-BACKGROUND-01: a check that fails is run again in its time, with what it failed with in the log",async()=>{
  const w=clocked();w.add("projects",0,()=>{throw new Error("no Git")});await w.pass(6*MINUTE);assert.deepEqual(w.ran,["projects failed: no Git","projects failed: no Git"]);
});

test("SETTINGS-BACKGROUND-01 d: a patch changes the fields it names and leaves the others, and what is no pace or no switch is refused with nothing saved",async t=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-background-")),state=new TrebellStateStore({...process.env,TREBELL_HOME:home}),kept=()=>state.settings().backgroundChecks;
  t.after(async()=>{state.close?.();await rm(home,{recursive:true,force:true,maxRetries:8,retryDelay:100})});
  state.updateSettings({backgroundChecks:{rest:{battery:true},harnessVersions:false}});state.updateSettings({backgroundChecks:{pace:"full"}});
  assert.deepEqual(kept(),{pace:"full",rest:{battery:true,locked:false},harnessVersions:false});
  state.updateSettings({backgroundChecks:{rest:{locked:true}}});assert.deepEqual(kept().rest,{battery:true,locked:true});
  for(const wrong of [{pace:"fast"},{rest:{battery:1}},{rest:{asleep:true}},{rest:null},{harnessVersions:null},{every:5},"full",null])assert.throws(()=>state.updateSettings({backgroundChecks:wrong}),{code:"setting-refused"},JSON.stringify(wrong));
  assert.equal(kept().pace,"full");
});

test("SETTINGS-BACKGROUND-01: linked pull requests are read again by how they stand, a merged one never, and one at the same pace as the sweep is not passed over",()=>{
  const every=name=>({openPullRequests:MINUTE,closedPullRequests:10*MINUTE})[name],thread=(ago,...states)=>({lastPullRequestSyncAt:HOUR-ago,attachments:states.map(state=>({attachmentType:"pull_request",payload:{snapshot:{state}}}))});
  const threads={none:{},open:thread(59*SECOND,"OPEN"),fresh:thread(20*SECOND,"OPEN"),unread:{attachments:[{attachmentType:"pull_request",payload:{}}]},closed:thread(5*MINUTE,"CLOSED"),old:thread(11*MINUTE,"CLOSED","MERGED"),merged:thread(HOUR,"MERGED"),mixed:thread(2*MINUTE,"MERGED","open")};
  assert.deepEqual(linkedPullRequestsDue(threads,{now:HOUR,every}),["open","unread","old","mixed"]);
  assert.deepEqual([{},{branchPullRequest:{state:"OPEN"}},{branchPullRequest:{state:"MERGED"}},{branchPullRequest:null}].map(meta=>branchReviewEvery(meta,every)>MINUTE),[false,false,true,false]);
});
