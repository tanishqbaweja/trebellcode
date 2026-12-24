// An update of a harness on the whole server while its threads work (docs/ui-spec/17-harnesses.md HARNESS-UPDATE-01, HARNESS-KEPT-01, S3-22, S3-24): Codex and
// npm are stood in for (fixtures/codex-world.mjs), and nothing outside the test's folder is installed or changed.
import test from "node:test";
import assert from "node:assert/strict";
import { clean, codexWorld, until } from "./fixtures/codex-world.mjs";
import { said } from "./fixtures/harness-programs.mjs";
import { harnessWorld } from "./fixtures/harness-world.mjs";
import { onCleanup } from "./fixtures/scripted-acp.mjs";
import { claudeResult } from "./fixtures/scripted-claude-sdk.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";

test("HARNESS-UPDATE-01 c, i, HARNESS-KEPT-01 a, LEDGER-HARN-36, LEDGER-PERF-28 and P-293: an update of Codex leaves the turn that runs to its end, the next message goes to the new version in the same conversation, and no other harness is asked again",{timeout:120_000},async t=>{
  const scenario={scripts:{"Check parser.js":[{say:"Reading it."},{wait:"go"},{say:"Checked."}]}},windows=process.platform==="win32";let installs=0,newest="0.183.0";
  const programs={"npm --version":said("11.6.0"),"npm config":said(""),"npm view":()=>said(JSON.stringify(newest)),"npm install":async()=>{installs++;await w.script({...scenario,version:newest});return said("changed 1 package in 4s")}};
  const w=await codexWorld(step=>onCleanup(t,step),scenario,{npm:true,programs}),window=await w.open(),codex=async()=>(await w.api("/api/agent-runtimes?as=known")).statuses.find(item=>item.id==="codex-default"),job=async id=>(await w.api("/api/jobs")).jobs.find(item=>item.id===id);
  const say=async(id,target,text)=>{const sent=await w.send(window,w.draft(id,target,{text}));assert.equal(sent.error,undefined,JSON.stringify(sent.error));return sent},runs=async()=>(await w.requests("turn/start")).map(({pid})=>pid);
  const rests=await say("one",w.project,"Say hello");await w.ended(window,rests.turnId);const works=await say("two",w.project,"Check parser.js");
  const before=await until(async()=>{const now=await codex();return now.update?.newer&&now},"the newer version");assert.deepEqual([before.state,before.update.current,before.update.latest,before.update.canUpdate],["ready","0.179.0","0.183.0",true]);
  const asked=()=>w.programs.ran.map(([line])=>line).filter(line=>!line.startsWith("npm ")),others=asked().length;
  const pressed=(await w.api("/api/agent-runtimes",{action:"install",runtime:"codex",instanceId:"codex-default",environmentId:null,job:true})).job;assert.deepEqual([pressed.kind,pressed.target],["harness.update",{harness:"codex",profile:"codex-default"}]);
  if(windows){
    await until(async()=>(await job(pressed.id)).step==="Waiting for 1 turn to end","the wait for the turn");assert.deepEqual([(await codex()).state,(await codex()).work,installs],["installing","update",0]);
    // A message sent meanwhile goes to the version that is there.
    const meanwhile=await say("three",{threadId:rests.threadId},"And meanwhile?");assert.equal((await w.ended(window,meanwhile.turnId)).status,"completed");assert.equal(installs,0);
  }else await until(async()=>(await job(pressed.id)).endedAtMs,"the update beside the turn");
  await w.release("go");assert.equal((await w.ended(window,works.turnId)).status,"completed","it ends as it began");
  const done=await until(async()=>{const now=await job(pressed.id);return now.endedAtMs&&now},"the update");assert.deepEqual([done.state,done.error,done.result,installs],["done",null,{version:"0.183.0"},1]);
  const after=await codex();assert.deepEqual([after.state,after.version.trim(),after.work],["ready","codex-cli 0.183.0",undefined]);assert.equal(asked().length,others,"only Codex was asked again");
  const old=await runs();for(const [id,thread] of [["four",works.threadId],["five",rests.threadId]]){const next=await say(id,{threadId:thread},"And now?");assert.equal((await w.ended(window,next.turnId)).status,"completed");assert.equal(next.threadId,thread)}
  for(const pid of (await runs()).slice(old.length))assert.equal(old.includes(pid),false,"the next message goes to a Codex that started after the update");
  await window.waitFor(frame=>frame.method==="agentRuntime/models/updated"&&frame.params.runtime==="codex");
  const told=window.frames.filter(frame=>frame.method==="trebell/job/changed"&&frame.params.job.id===pressed.id).map(frame=>frame.params.job.state);assert.equal(told.at(-1),"done");clean(window,frameIssues);
});

test("HARNESS-UPDATE-01 c, LEDGER-HARN-37: a page that asks later learns of the update with its real start and how it ended, and what is not there by its name is refused with a reason",{timeout:90_000},async t=>{
  const gate=Promise.withResolvers(),w=await codexWorld(step=>onCleanup(t,step),{},{npm:true,programs:{"npm --version":said("11.6.0"),"npm config":said(""),"npm view":said('"0.183.0"'),"npm install":async()=>{await gate.promise;return {ok:false,code:1,error:null,stdout:"",stderr:"npm error 503 Service Unavailable"}}}});
  await w.api("/api/agent-runtimes?as=known");const codex=async()=>(await w.api("/api/agent-runtimes?as=known")).statuses.find(item=>item.id==="codex-default");await until(async()=>(await codex()).update?.newer,"the newer version");
  const {jobs}=await w.api("/api/agent-runtimes",{action:"update-all",job:true}),[job]=jobs;assert.equal(jobs.length,1);const read=async()=>(await w.api("/api/jobs")).jobs;await until(async()=>(await read())[0].step==="Updating with npm","npm");
  assert.deepEqual((await read()).map(({id,startedAtMs,endedAtMs})=>[id,startedAtMs,endedAtMs]),[[job.id,job.startedAtMs,null]]);gate.resolve();const end=await until(async()=>(await read()).find(({endedAtMs})=>endedAtMs),"its end");assert.deepEqual([end.id,end.startedAtMs,end.state,end.error.code],[job.id,job.startedAtMs,"failed","tool-failed"]);
  const wrong=await w.api("/api/agent-runtimes",{action:"install",runtime:"codex",instanceId:"nobody",environmentId:null,job:true});assert.match(wrong.error,/no such harness/);assert.equal((await codex()).state,"ready");
});

test("HARNESS-VERSION-01 c, HARNESS-UPDATE-01 c, P-202 and P-205: a model that needs a newer Codex is named beside Codex's list with that version, and once Codex is updated its own list has it, with nobody asking for a refresh",{timeout:90_000},async t=>{
  const row=id=>[id,["low","high"],"low"],old={version:"0.150.0",models:[row("gpt-5.6-sol")]},w=await codexWorld(step=>onCleanup(t,step),old,{npm:true,programs:{"npm --version":said("11.6.0"),"npm config":said(""),"npm view":said('"0.159.1"'),"npm install":async()=>{await w.script({version:"0.159.1",models:[row("gpt-5.6-sol"),row("gpt-6.1-terra")]});return said("changed 1 package")}}});
  const window=await w.open(),read=async()=>{const {models,needsUpdate}=await w.api("/api/models?harness=codex&profile=codex-default");return [models,needsUpdate]};assert.deepEqual(await read(),[["gpt-5.6-sol"],[{id:"gpt-6.1-terra",name:"GPT-6.1 Terra",from:"0.159.0"}]]);
  const {job}=await w.api("/api/agent-runtimes",{action:"install",runtime:"codex",instanceId:"codex-default",environmentId:null,job:true});await until(async()=>(await w.api("/api/jobs")).jobs.find(({id})=>id===job.id).state==="done","the update");
  await window.waitFor(frame=>frame.method==="agentRuntime/models/updated"&&frame.params.runtime==="codex");assert.deepEqual(await read(),[["gpt-5.6-sol","gpt-6.1-terra"],undefined]);
});

test("HARNESS-UPDATE-01, S3-24: a session with work left in the background counts as working until that ends, and is closed for a change only then",{timeout:60_000},async t=>{
  let emit;const w=await harnessWorld(t,"claude",{turn:({message,emit:send})=>{emit=send;send({type:"system",subtype:"background_tasks_changed",tasks:[{task_id:"bg-1",description:"npm run dev"}]});send(claudeResult(message))}}),window=await w.open(),sent=await w.send(window,w.draft("one",w.project));
  assert.equal(sent.error,undefined,JSON.stringify(sent.error));assert.equal((await w.ended(window,sent.turnId)).status,"completed");const {relay}=w.relay;
  assert.deepEqual([relay.atWorkIn([w.profile]),relay.atWorkIn(["claude-other"])],[[sent.threadId],[]]);assert.equal(await relay.closeRuntimeSessions(null,{instanceIds:[w.profile],working:"goes-on"}),0);
  emit({type:"system",subtype:"background_tasks_changed",tasks:[]});await until(()=>relay.atWorkIn([w.profile]).length===0,"the end of the background work");
  // What waited for it now starts again for the next message, in the same conversation.
  const started=w.launched.length,next=await w.send(window,w.draft("two",{threadId:sent.threadId},{text:"And now?"}));assert.equal(next.error,undefined,JSON.stringify(next.error));assert.equal(w.launched.length,started+1);
});
