// Signing in and out on the whole server (docs/ui-spec/17-harnesses.md HARNESS-SIGNIN-01, HARNESS-KEPT-01, S3-26), with a window that hears of it.
// Codex, Claude Code and Antigravity are stood in for, nothing is signed in to anywhere, and no page is opened.
import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { antigravityGui, until as untilTrue } from "./fixtures/antigravity-gui.mjs";
import { clean, codexWorld, until } from "./fixtures/codex-world.mjs";
import { npmBin } from "./fixtures/harness-computer.mjs";
import { onCleanup } from "./fixtures/scripted-acp.mjs";
import { signInPrograms } from "./fixtures/sign-in-programs.mjs";

const AUTH="/api/agent-runtime-auth";
/** Every file the server wrote under a folder, as text. */
async function filesUnder(folder){
  const texts=[];for(const entry of await readdir(folder,{withFileTypes:true,recursive:true}).catch(()=>[]))if(entry.isFile())texts.push(await readFile(join(entry.parentPath,entry.name),"latin1").catch(()=>""));
  return texts.join("\n");
}
/** What the server says in its own log while a test runs. */
function logged(t){
  const lines=[],kept={};for(const stream of ["log","info","warn","error"]){kept[stream]=console[stream];console[stream]=(...words)=>{lines.push(words.map(String).join(" "));kept[stream](...words)}}
  t.after(()=>Object.assign(console,kept));return lines;
}
async function world(t,scenario,npm=["claude","grok"]){
  const w=await codexWorld(step=>onCleanup(t,step),scenario,{npm}),programs=await signInPrograms({bin:npmBin(join(w.root,"npm")),root:w.root});Object.assign(w.programs.answers,programs.answers);
  const post=async(path,body)=>{const response=await fetch(w.url()+path,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});return {status:response.status,...await response.json()}};
  const known=async()=>w.api("/api/agent-runtimes?as=known"),status=async kind=>(await known()).statuses.find(({id})=>id===kind+"-default"),job=async id=>(await w.api("/api/jobs")).jobs.find(item=>item.id===id);
  return Object.assign(w,{signs:programs,post,known,status,job,settled:kind=>until(async()=>{const now=await status(kind);return !now.checking&&now.state!=="checking"&&now},kind+"'s check"),ended:async id=>until(async()=>{const now=await job(id);return now.endedAtMs&&now},"the end of the sign-in"),turnEnds:w.ended});
}

test("HARNESS-SIGNIN-01 a, g, P-181 and WIRE-JOB-01 d: Claude Code is signed in over the route without a terminal the windows know of, every window hears how it goes, and no log, file or later frame holds the page or the code",{timeout:120_000},async t=>{
  const lines=logged(t),w=await world(t),window=await w.open();await w.known();assert.equal((await w.settled("claude")).state,"signed-out");
  const instance=(await w.known()).instances.find(({id})=>id==="claude-default");assert.equal(instance.signInCommand,"claude auth login");
  const {status,job}=await w.post(AUTH,{action:"login",instanceId:"claude-default",environmentId:null,job:true});assert.equal(status,202);assert.deepEqual([job.kind,job.target],["harness.signIn",{harness:"claude",profile:"claude-default"}]);
  const asked=await until(async()=>{const now=await w.job(job.id);return now.needs?.paste&&now},"the question for a code");assert.match(asked.needs.open,/^https:\/\/claude\.example\/oauth\/authorize\?.*state=page-secret-1$/);assert.equal((await w.status("claude")).state,"signing-in");
  assert.deepEqual((await w.api("/api/terminals")).sessions??[],[]);await w.post("/api/jobs",{action:"answer",id:job.id,value:"good-code#page-secret-1"});assert.equal((await w.ended(job.id)).state,"done");
  const {state,account}=await w.status("claude");assert.deepEqual([state,account.by,account.label,account.address],["ready","sign-in","Claude Max","new-claude@example.com"]);
  await window.waitFor(frame=>frame.method==="trebell/job/changed"&&frame.params.job.id===job.id&&frame.params.job.state==="done");await window.waitFor(frame=>frame.method==="trebell/harness/changed"&&frame.params.status?.id==="claude-default"&&frame.params.status.state==="ready");
  const waiting=frame=>frame.method==="trebell/job/changed"&&frame.params.job.state==="needs-you";for(const text of [JSON.stringify(window.frames.filter(frame=>!waiting(frame))),lines.join("\n"),await filesUnder(w.home),JSON.stringify(await w.api("/api/about/health"))])assert.doesNotMatch(text,/page-secret|good-code/);clean(window,frameIssues);
});

test("HARNESS-SIGNIN-01 c, e, HARNESS-KEPT-01 c: over the route Codex takes the address its page ended on and no other, and signing out asks first while a thread works, ends its turn once agreed, and keeps the thread, which then needs a sign-in",{timeout:120_000},async t=>{
  const lines=logged(t),w=await world(t,{account:{account:null,requiresOpenaiAuth:true},scripts:{"Check parser.js":[{say:"Reading it."},{wait:"go"},{say:"Checked."}]}},["grok"]),window=await w.open();await w.known();assert.equal((await w.settled("codex")).state,"signed-out");
  const {job}=await w.post(AUTH,{action:"login",instanceId:"codex-default",environmentId:null,job:true}),{needs}=await until(async()=>{const now=await w.job(job.id);return now.needs&&now},"Codex's page"),page=new URL(needs.open),back=new URL(page.searchParams.get("redirect_uri"));
  back.search=new URLSearchParams({code:"one-time-secret",state:page.searchParams.get("state")});const elsewhere=new URL(back);elsewhere.hostname="example.com";
  const refused=await w.post("/api/jobs",{action:"answer",id:job.id,value:elsewhere.href});assert.deepEqual([refused.status,refused.code],[400,"wrong-address"]);assert.equal((await w.job(job.id)).state,"needs-you");
  await w.post("/api/jobs",{action:"answer",id:job.id,value:back.href});assert.equal((await w.ended(job.id)).state,"done");assert.equal((await w.status("codex")).account.address,"new@example.com");
  const sent=await w.send(window,w.draft("one",w.project));assert.equal(sent.error,undefined,JSON.stringify(sent.error));const out=more=>w.post(AUTH,{action:"logout",instanceId:"codex-default",environmentId:null,...more});
  assert.deepEqual(await out(),{status:409,error:"1 thread is working in Codex.",code:"ask",count:1,everywhere:true});assert.equal((await w.status("codex")).state,"ready");
  assert.deepEqual(await out({agreed:true}),{status:200,ok:true,stopped:1});const turn=await w.turnEnds(window,sent.turnId);assert.notEqual(turn.status,"completed");assert.equal((await w.status("codex")).state,"signed-out");
  const next=await w.send(window,w.draft("two",{threadId:sent.threadId},{text:"And now?"}));assert.match(JSON.stringify(next.error),/sign/i);
  for(const text of [lines.join("\n"),await filesUnder(w.home)])assert.doesNotMatch(text,/one-time-secret/);clean(window,frameIssues);
});

test("HARNESS-SIGNIN-01, HARNESS-KEPT-01: once another account is signed in the models of that account are listed, not those kept of the one before",{timeout:120_000},async t=>{
  const w=await world(t,{}),window=await w.open(),models=async()=>(await w.api("/api/models?harness=grok")).models;await w.signs.inTerminal("grok",{email:"first@example.com",model:"grok-first"});await w.known();assert.equal((await w.settled("grok")).state,"ready");assert.deepEqual(await models(),["grok-first"]);
  await w.signs.set({grok:{account:{email:"second@example.com",model:"grok-second"}}});const {job}=await w.post(AUTH,{action:"login",instanceId:"grok-default",environmentId:null,job:true,agreed:true});await w.signs.browser("grok");assert.equal((await w.ended(job.id)).state,"done");
  await window.waitFor(frame=>frame.method==="agentRuntime/models/updated"&&frame.params.runtime==="grok");assert.deepEqual(await models(),["grok-second"]);
});

test("HARNESS-SIGNIN-01 i, LEDGER-HARN-13: Antigravity opens its own page, so its sign-in waits with nothing but Cancel, goes through however long its start took, and says in the server's codes why it did not",{timeout:180_000},async t=>{
  const fx=await antigravityGui(t,{startDelayMs:2_500,authenticateDelayMs:2_500}),api=async path=>(await fetch(fx.gui.url+path)).json(),job=async id=>(await api("/api/jobs")).jobs.find(item=>item.id===id);
  const start=async()=>{const {status,body}=await fx.post({action:"login",job:true,environmentId:null});assert.equal(status,202,JSON.stringify(body));return body.job},end=async id=>{let now;await untilTrue(async()=>(now=await job(id)).endedAtMs,"the sign-in's end");return now};
  const first=await start();await untilTrue(async()=>(await job(first.id)).state==="needs-you","the wait for the browser");assert.deepEqual((await job(first.id)).needs,{open:null,paste:false,show:null,opened:true});assert.equal((await job(first.id)).canCancel,true);
  assert.equal((await fx.post({action:"login"})).status,400,"a classic window's press waits for its end");const done=await end(first.id);assert.deepEqual([done.state,done.error],["done",null]);
  for(const [scenario,code,message,facts] of [[{authenticate:{code:-32000,message:"SUBSCRIPTION_REQUIRED: this plan has no access"}},"no-plan",/this plan has no access/],[{sessionNew:{code:-32603,message:"Internal error: no models"}},"no-start",/no models/],[{authenticate:{code:-32000,message:"Login was cancelled"}},"refused",/^Login was cancelled$/],
    [{exitAt:"authenticate",stderr:"OSError: [Errno 97] Address family not supported by protocol (AF_INET6)",exitCode:1},"no-ipv6",/./]]){
    await fx.scenario(scenario);const {state,error}=await end((await start()).id);assert.deepEqual([state,error.code],["failed",code],JSON.stringify(error));assert.match(error.message,message);
  }
  await fx.scenario({authenticate:"hang"});const held=await start();await untilTrue(async()=>(await job(held.id)).state==="needs-you","the wait for the browser");await fetch(fx.gui.url+"/api/jobs",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"cancel",id:held.id})});assert.equal((await end(held.id)).state,"cancelled");
});
