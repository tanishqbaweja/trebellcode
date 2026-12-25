// The slow actions the server runs (docs/ui-spec/09-settings.md SETTINGS-JOB-01, 15-wire.md WIRE-JOB-01): what a job says of itself from its start
// to its end, one at a time where two touch the same thing, its answer and its cancel, and what a window that asks gets.
import test from "node:test";
import assert from "node:assert/strict";
import { JobFailure, Jobs, answerJobs } from "../src/jobs.mjs";
import { job as schema, jobsResult } from "../src/ui-protocol/index.mjs";

const tick=()=>new Promise(resolve=>setImmediate(resolve)),settle=async()=>{for(let n=0;n<8;n++)await tick()};
function world(t,start=1_766_550_000_000){
  t.mock.timers.enable({apis:["setTimeout","Date"],now:start});const told=[],jobs=new Jobs({changed:job=>told.push(job),env:{SECRET_TOKEN:"sk-ant-api03-verysecretvalue1234567890"}});
  t.after(()=>{void jobs.close();t.mock.timers.reset()});
  return {jobs,told,start,pass:async ms=>{t.mock.timers.tick(ms);await settle()},line:()=>told.map(({state,step,percent})=>[state,step,percent])};
}
const held=()=>{const gate=Promise.withResolvers();return {...gate,run:()=>gate.promise}};

test("WIRE-JOB-01 a: a job is told as it starts, at most once a second while it goes on, and at its end, with a share that never goes back",async t=>{
  const w=world(t),work=held();let act=null;
  const first=w.jobs.start({kind:"storage.shrink",step:"Giving back empty space",canCancel:true,run:given=>{act=given;return work.promise}});await settle();
  assert.deepEqual([first.state,first.percent,first.startedAtMs,first.endedAtMs,first.canCancel],["running",null,w.start,null,true]);
  for(const share of [10,20,15,30]){act.percent(share);await w.pass(200)}assert.deepEqual(w.line(),[["running","Giving back empty space",null]]);
  await w.pass(200);assert.deepEqual(w.line().at(-1),["running","Giving back empty space",30]);act.percent(42);act.step("Almost there");await w.pass(999);assert.equal(w.told.length,2);await w.pass(1);assert.deepEqual(w.line().at(-1),["running","Almost there",42]);
  act.percent(90);work.resolve({bytes:712});await settle();const last=w.told.at(-1);
  assert.deepEqual([last.state,last.step,last.percent,last.result,last.error,last.canCancel,last.endedAtMs],["done",null,100,{bytes:712},null,false,w.start+2_000]);
  await w.pass(5_000);assert.equal(w.told.length,4,"nothing follows an end");assert.equal(new Set(w.told.map(job=>job.id)).size,1);for(const job of w.told)assert.equal(schema.safeParse(job).success,true,JSON.stringify(job));
});

test("SETTINGS-JOB-01 a, d: a kind that runs for a target is given again and not started twice, another target has a job of its own, and one that ended starts anew",async t=>{
  const w=world(t),runs=[],start=(target,work=held())=>w.jobs.start({kind:"harness.install",target,run:()=>{runs.push(target);return work.promise}}),work=held();
  const one=start({harness:"grok",profile:"a"},work);assert.equal(start({profile:"a",harness:"grok"}).id,one.id);assert.notEqual(start({harness:"grok",profile:"b"}).id,one.id);await settle();assert.equal(runs.length,2);
  work.resolve(null);await settle();const again=start({harness:"grok",profile:"a"});assert.notEqual(again.id,one.id);assert.deepEqual(w.jobs.list().map(job=>job.id).includes(one.id),false);assert.equal(w.jobs.list().length,2);
  assert.throws(()=>w.jobs.start({kind:"harness.dance",run:()=>{}}),/No such job/);
});

test("SETTINGS-JOB-01: jobs that touch the same thing run one after the other, the later one says what it waits for, and one cancelled while it waits never runs",async t=>{
  const w=world(t),first=held(),order=[],shared={together:"database",waiting:job=>`Waiting for ${job.step}`},add=(kind,run,more)=>w.jobs.start({...shared,kind,step:kind,run,...more});
  add("storage.shrink",()=>{order.push("shrink");return first.promise});const second=add("storage.clean",()=>{order.push("clean")},{canCancel:true}),third=add("worktrees.clean",()=>{order.push("worktrees");return {removed:1}});await settle();
  assert.deepEqual([second.state,second.step,third.step],["waiting","Waiting for storage.shrink","Waiting for Waiting for storage.shrink"]);w.jobs.cancel(second.id);first.reject(new Error("The disk is full"));await settle();
  assert.deepEqual([order,w.jobs.list().map(job=>[job.kind,job.state])],[["shrink","worktrees"],[["storage.shrink","failed"],["storage.clean","cancelled"],["worktrees.clean","done"]]]);
});

test("SETTINGS-JOB-01, HARNESS-INSTALL-01: a job that uses several things waits for every job on one of them, one cancelled while it waits ends at once, and one that comes too far says that it can no longer be stopped",async t=>{
  const w=world(t),npm=held(),muse=held(),order=[],over=[],started={};
  const add=(harness,together,run,more)=>started[harness]=w.jobs.start({kind:"harness.update",target:{harness,profile:harness},together,step:"Updating",waiting:job=>`Waiting for ${job.target.harness}`,canCancel:true,over:()=>over.push(harness),run:act=>{order.push(harness);return run(act)},...more});
  add("codex",["harness:codex","npm"],npm.run);add("opencode",["harness:opencode"],()=>null);add("claude",["harness:claude","npm"],()=>null);add("muse",["harness:muse"],muse.run);add("grok",["harness:grok","npm","harness:muse"],()=>null,{batch:{id:"b",number:2,all:3}});await settle();
  assert.deepEqual(Object.values(started).map(job=>[job.target.harness,job.state,job.step]),[["codex","running","Updating"],["opencode","running","Updating"],["claude","waiting","Waiting for codex"],["muse","running","Updating"],["grok","waiting","Waiting for muse"]]);
  assert.deepEqual([order,over],[["codex","opencode","muse"],["opencode"]]);w.jobs.cancel(started.claude.id);await settle();assert.deepEqual([w.jobs.list().find(job=>job.id===started.claude.id).state,over],["cancelled",["opencode","claude"]]);
  npm.resolve(null);await settle();assert.equal(order.includes("grok"),false,"muse still runs");muse.resolve(null);await settle();assert.deepEqual([order,over],[["codex","opencode","muse","grok"],["opencode","claude","codex","muse","grok"]]);
  assert.deepEqual(w.jobs.list().find(job=>job.id===started.grok.id).batch,{id:"b",number:2,all:3});for(const job of w.told)assert.equal(schema.safeParse(job).success,true,JSON.stringify(job));
  const far=held();let act;const last=w.jobs.start({kind:"harness.install",canCancel:true,run:given=>{act=given;return far.promise}});await settle();act.stoppable(false);assert.equal(w.jobs.list().find(job=>job.id===last.id).canCancel,false);assert.throws(()=>w.jobs.cancel(last.id),error=>error.code==="cannot-cancel");far.resolve(null);await settle();
});

test("WIRE-JOB-01 d: a job that waits for the person says for what, takes one code, and shows neither the code nor the page once it goes on",async t=>{
  const w=world(t),codes=[];
  const {id}=w.jobs.start({kind:"harness.signIn",target:{harness:"claude",profile:"claude-work"},step:"Starting Claude Code",canCancel:true,run:async act=>{codes.push(await act.ask({open:"https://example.com/sign-in?state=page-secret",paste:true}));codes.push(await act.ask({open:"file:///C:/x",show:"AB-12"}));return {signedIn:true}}});await settle();
  assert.throws(()=>w.jobs.answer("job-none","x"),error=>error.code==="no-job"&&error.status===404);assert.deepEqual(w.told.at(-1).needs,{open:"https://example.com/sign-in?state=page-secret",paste:true,show:null});
  assert.equal(w.jobs.answer(id,"pasted-code").id,id);await settle();assert.deepEqual([w.told.at(-1).state,w.told.at(-1).needs],["needs-you",{open:null,paste:false,show:"AB-12"}]);
  assert.equal(JSON.stringify(w.told.slice(2)).includes("page-secret"),false);w.jobs.answer(id,"");await settle();assert.deepEqual([w.told.at(-1).state,w.told.at(-1).result,codes],["done",{signedIn:true},["pasted-code",""]]);
  assert.equal(JSON.stringify([w.told,w.jobs.list()]).includes("pasted-code"),false);assert.throws(()=>w.jobs.answer(id,"late"),error=>error.code==="not-waiting"&&error.status===409);
  for(const job of w.told)assert.equal(schema.safeParse(job).success,true,JSON.stringify(job));
});

test("SETTINGS-JOB-01: cancelling ends a job at once also while it waits for the person, one that cannot be stopped says so, and a failure says why without a secret",async t=>{
  const w=world(t),stopped=[];const {id}=w.jobs.start({kind:"mcp.signIn",target:"linear",canCancel:true,run:async act=>{act.signal.addEventListener("abort",()=>stopped.push(true));await act.ask({open:"https://example.com"})}});await settle();
  w.jobs.cancel(id);await settle();assert.deepEqual([w.told.at(-1).state,w.told.at(-1).error,stopped],["cancelled",null,[true]]);assert.equal(w.jobs.cancel(id).state,"cancelled");
  const work=held(),fixed=w.jobs.start({kind:"harness.remove",target:"x",run:work.run});assert.throws(()=>w.jobs.cancel(fixed.id),error=>error.code==="cannot-cancel"&&error.status===409);work.reject(new Error("Refused: sk-ant-api03-verysecretvalue1234567890"));await settle();
  const {error,state}=w.told.at(-1);assert.deepEqual([state,error.code],["failed",null]);assert.doesNotMatch(error.message,/verysecret/);
  w.jobs.start({kind:"storage.shrink",run:()=>{throw new JobFailure("The disk has too little room.",{code:"no-space",facts:{needed:3_000}})}});await settle();assert.deepEqual(w.told.at(-1).error,{code:"no-space",message:"The disk has too little room.",facts:{needed:3_000}});
  // It can wait for something else than the person, and goes on where it was.
  const turns=held();w.jobs.start({kind:"storage.clean",step:"Cleaning up",run:async act=>{await act.wait("Waiting until no turn runs",turns.promise);return {}}});await settle();assert.deepEqual([w.told.at(-1).state,w.told.at(-1).step],["waiting","Waiting until no turn runs"]);turns.resolve();await settle();assert.deepEqual(w.told.slice(-2).map(job=>[job.state,job.step]),[["running","Cleaning up"],["done",null]]);
});

test("WIRE-JOB-01 b: a read gives the jobs that run and the last end of each kind and target, and an answer or a cancel the job, or why not",async t=>{
  const w=world(t),work=held(),ask=(method,body)=>answerJobs(w.jobs,method,async()=>body);w.jobs.start({kind:"storage.clean",run:()=>({files:0})});await settle();const {id}=w.jobs.start({kind:"chats.scan",canCancel:true,run:work.run});await settle();
  const read=await ask("GET");assert.equal(jobsResult.safeParse(read.value).success,true);assert.deepEqual([read.status,read.value.jobs.map(job=>[job.kind,job.state])],[200,[["storage.clean","done"],["chats.scan","running"]]]);
  assert.deepEqual([(await ask("POST",{action:"answer",id,value:"x"})),(await ask("POST",{action:"cancel",id:"job-gone"})),(await ask("POST",{id})).status].map(answer=>answer.status?[answer.status,answer.value.code]:answer),[[409,"not-waiting"],[404,"no-job"],400]);
  // Work that does not end when it is told to does not keep its job.
  assert.equal((await ask("POST",{action:"cancel",id})).value.job.id,id);await w.pass(4_999);assert.equal((await ask("GET")).value.jobs.at(-1).state,"running");await w.pass(1);assert.equal((await ask("GET")).value.jobs.at(-1).state,"cancelled");
});
