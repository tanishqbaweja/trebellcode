import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { Jobs } from "../src/jobs.mjs";
import { job as schema } from "../src/ui-protocol/jobs.mjs";
import { signInWithProgram } from "../src/sign-in-program.mjs";
import { signInPrograms } from "./fixtures/sign-in-programs.mjs";
import { until } from "./fixtures/harness-computer.mjs";

// A program's own sign-in as a job, in a terminal that nobody sees, against stand-ins of the programs.
const slow={timeout:60_000};
async function world(t,scenario={}){
  const root=await mkdtemp(join(tmpdir(),"trebell-sign-in-")),bin=join(root,"bin");t.after(()=>rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:100}));
  const programs=await signInPrograms({bin,root,scenario}),told=[],jobs=new Jobs({changed:job=>told.push(job)});t.after(()=>jobs.close());
  // The system's own folders are on PATH, for the shell that starts a launcher.
  const env={...process.env};for(const name of Object.keys(env))if(name.toUpperCase()==="PATH"||/_API_KEY$|_TOKEN$|^CLAUDE_/i.test(name))delete env[name];
  env.PATH=[bin,...(process.platform==="win32"?[join(process.env.SystemRoot,"System32")]:["/usr/bin","/bin",dirname(process.execPath)])].join(delimiter);
  const start=(command,args,options={})=>jobs.start({kind:"harness.signIn",target:{harness:command,profile:command},step:"Starting",canCancel:true,run:act=>signInWithProgram(act,{command,args,env,cwd:root,...options})}).id;
  const now=id=>jobs.list().find(job=>job.id===id),waits=(id,what="what it asks for")=>until(()=>{const job=now(id);if(job.endedAtMs)throw new Error(JSON.stringify(job));return job.needs?job:null},what);
  t.after(()=>{for(const job of told)assert.equal(schema.safeParse(job).success,true,JSON.stringify(job))});
  return {root,programs,told,jobs,start,now,waits};
}
const alive=pid=>{try{process.kill(pid,0);return true}catch{return false}};

test("HARNESS-SIGNIN-01 a, g: a program that shows its page and takes a code from there gives the window both, the pasted code goes to it alone, and nothing told later holds the page or the code",slow,async t=>{
  const w=await world(t),id=w.start("claude",["auth","login"]);
  const asked=await until(()=>w.now(id).needs?.paste?w.now(id):null,"the question for a code");
  assert.deepEqual([asked.state,asked.step,asked.needs],["needs-you","Waiting for the browser",{open:"https://claude.example/oauth/authorize?code=true&client_id=9d1c250a&response_type=code&scope=user%3Aprofile+user%3Ainference&code_challenge=mJ3kq0C-1hR9q7sYd2wUeXoTzVbNaLpKfGiHsEcQrPu&code_challenge_method=S256&state=page-secret-1",paste:true,show:null,opened:true}]);
  const before=w.told.length;w.jobs.answer(id,"  good-code#page-secret-1\r\n");const end=await w.jobs.end(id);
  assert.deepEqual([end.state,end.result],["done",{ok:true,asked:true,said:"Login successful."}]);assert.deepEqual(await w.programs.account("claude"),{email:"new-claude@example.com",plan:"max"});
  assert.doesNotMatch(JSON.stringify(w.told.slice(before)),/page-secret|good-code/);
  const [started]=await w.programs.started();assert.deepEqual([started.args,started.terminal,started.keys,started.entrypoint],[["auth","login"],true,[],null]);
});

test("HARNESS-SIGNIN-01: a code the maker refuses ends it with the program's own words, which hold neither the code nor the page, and a browser that comes back by itself needs no code",slow,async t=>{
  const w=await world(t),refused=w.start("claude",["auth","login"]);await until(()=>w.now(refused).needs?.paste,"the question for a code");
  w.jobs.answer(refused,"wrong-code#page-secret-1");const {result}=await w.jobs.end(refused);assert.deepEqual([result.ok,result.said],[false,"Login failed: Invalid authorization code"]);
  const back=w.start("claude",["auth","login"]);await w.waits(back);await w.programs.browser("claude");assert.equal((await w.jobs.end(back)).result.ok,true);
});

test("HARNESS-SIGNIN-01: a code to type on the page is told with the page, and a program that gives only its page waits for the browser alone",slow,async t=>{
  const w=await world(t),muse=w.start("muse",["login"]),cursor=w.start("cursor-agent",["login"]);
  assert.deepEqual((await w.waits(muse)).needs,{open:"https://auth.meta.example/device",paste:false,show:"K7PQ-2MXD",opened:true});
  assert.deepEqual((await w.waits(cursor)).needs,{open:"https://cursor.example/loginDeepControl?challenge=page-secret-2&uuid=5f1c&mode=login&redirectTarget=cli",paste:false,show:null,opened:true});
  await Promise.all(["muse","cursor-agent"].map(w.programs.browser));for(const id of [muse,cursor])assert.deepEqual((await w.jobs.end(id)).result.ok,true);
});

test("HARNESS-SIGNIN-01: a program that gives no page and no code is stopped with that, one nobody finishes with its minutes, and a cancelled one is gone with everything it started",slow,async t=>{
  const w=await world(t,{grok:{hangs:true}}),silent=w.start("grok",["login"],{pageMs:1_500});
  const none=await w.jobs.end(silent);assert.deepEqual([none.state,none.error.code],["failed","no-page"]);
  const long=w.start("cursor-agent",["login"],{allMs:4_000});await w.waits(long);const over=await w.jobs.end(long);assert.deepEqual([over.state,over.error.code,over.error.facts],["failed","not-finished",{minutes:1}]);
  const cancelled=w.start("muse",["login"]);await w.waits(cancelled);w.jobs.cancel(cancelled);assert.equal((await w.jobs.end(cancelled)).state,"cancelled");
  const pids=(await w.programs.started()).map(({pid})=>pid);assert.equal(pids.length,3);await until(()=>!pids.some(alive),"every program to be gone");
});

test("HARNESS-SIGNIN-01: a program that ends without asking for anything says so, with what it said",slow,async t=>{
  const w=await world(t,{grok:{says:"You are signed in already.",ends:0},muse:{says:"Error: this terminal is not supported",ends:3}});
  assert.deepEqual((await w.jobs.end(w.start("grok",["login"]))).result,{ok:true,asked:false,said:"You are signed in already."});
  assert.deepEqual((await w.jobs.end(w.start("muse",["login"]))).result,{ok:false,asked:false,said:"Error: this terminal is not supported"});
});
