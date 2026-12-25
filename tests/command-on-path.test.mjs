// Where a program is found on PATH (src/command-on-path.mjs), with folders and files made for the test. On Windows the names of a folder are read once for
// many looks: docs/ui-spec/17-harnesses.md HARNESS-LIST-01 and docs/ui-spec/16-performance.md PERF-P12 say why.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { runHarnessProgram } from "../src/agent-runtime-manager.mjs";
import { commandOnPath, forgetPathFolders, nowhereOnPath, placedCommand, readPathFolders } from "../src/command-on-path.mjs";

const windows=process.platform==="win32",program=name=>windows?name+".CMD":name;
async function folders(t,...names){
  const root=await mkdtemp(join(tmpdir(),"trebell-path-"));t.after(async()=>{forgetPathFolders();await rm(root,{recursive:true,force:true,maxRetries:10,retryDelay:50})});
  const made=names.map(name=>join(root,name));for(const folder of made)await mkdir(folder);
  forgetPathFolders();return {root,made,env:{PATH:made.join(delimiter),PATHEXT:".COM;.EXE;.BAT;.CMD"}};
}
/** Counts the questions to the disk that hold the server up while work runs. */
async function questions(t,work){
  const counted={existsSync:0,readdirSync:0,statSync:0},was={};for(const name of Object.keys(counted)){was[name]=fs[name];fs[name]=(...args)=>{counted[name]++;return was[name](...args)}}
  syncBuiltinESMExports();
  try{await work()}finally{Object.assign(fs,was);syncBuiltinESMExports()}
  return counted;
}

test("a program is found in the first folder of PATH that has it, whichever way the variable and its entries are written, and a path stands for itself",async t=>{
  const {root,made:[one,two],env}=await folders(t,"one","two with space");await writeFile(join(two,program("agent")),"");
  assert.equal(commandOnPath("agent",{env}),join(two,program("agent")));await writeFile(join(one,program("agent")),"");forgetPathFolders();assert.equal(commandOnPath("agent",{env}),join(one,program("agent")));
  assert.equal(commandOnPath("other",{env}),null);assert.equal(commandOnPath("",{env}),null);assert.equal(commandOnPath("agent",{env:{}}),null);
  assert.equal(commandOnPath(join(two,"agent"),{env:{PATHEXT:".CMD"}}),join(two,program("agent")));assert.equal(commandOnPath(join(root,"none","agent"),{env}),null);
  if(!windows)return;
  assert.equal(commandOnPath("AGENT.cmd",{env:{Path:`"${two}";`}}),join(two,"AGENT.cmd"));assert.equal(placedCommand("agent",env),join(one,"agent.CMD"));assert.equal(placedCommand("other",env),"other");assert.equal(placedCommand("C:\\x\\agent",env),"C:\\x\\agent");
});

test("what was put into a folder or taken out of it is known at the next look, and what a job put into an earlier folder once the job says so",async t=>{
  const {made:[one,two],env}=await folders(t,"one","two");await writeFile(join(two,program("agent")),"");
  assert.equal(commandOnPath("agent",{env}),join(two,program("agent")));assert.equal(commandOnPath("late",{env}),null);
  await rename(join(two,program("agent")),join(two,"gone.txt"));assert.equal(commandOnPath("agent",{env}),null);
  await writeFile(join(two,program("late")),"");assert.equal(commandOnPath("late",{env}),join(two,program("late")));
  await writeFile(join(one,program("late")),"");forgetPathFolders();assert.equal(commandOnPath("late",{env}),join(one,program("late")));
});

test("HARNESS-LIST-01, PERF-P12: looking for many programs on a long PATH asks for each folder's names once, and only whether they changed once they were read ahead",{skip:windows?false:"Only Windows has a dozen endings for each name."},async t=>{
  const {made,env}=await folders(t,...Array.from({length:40},(_,index)=>`folder-${index}`));await writeFile(join(made[39],"agent.CMD"),"");
  const names=["claude","codex","cursor-agent","grok","opencode","muse","agy","npm"];
  const first=await questions(t,()=>{for(const name of names)assert.equal(commandOnPath(name,{env}),null);assert.equal(commandOnPath("agent",{env}),join(made[39],"agent.CMD"))});
  assert.deepEqual(first,{existsSync:1,readdirSync:40,statSync:40},"asked one by one these were over a thousand questions");
  forgetPathFolders();const ahead=await questions(t,async()=>{await Promise.all([readPathFolders({env}),readPathFolders({env})]);for(const name of names)commandOnPath(name,{env})});
  assert.equal(ahead.readdirSync+ahead.existsSync,0);assert.ok(ahead.statSync<=40,`${ahead.statSync} folders were asked whether they had changed`);
});

test("HARNESS-LIST-01: a harness that is not on this computer is said to be missing with nothing started for it, and one behind a launcher starts by its place",{skip:windows?false:"Only Windows starts cmd.exe for a name it does not know."},async t=>{
  const {root,made:[one],env}=await folders(t,"one with space"),here={...process.env,...env,PATH:`${one};${join(process.env.SystemRoot,"System32")}`};
  assert.equal(nowhereOnPath("no-such-agent",{env:here}),true);assert.equal(nowhereOnPath("cmd",{env:here}),false);
  const started=await questions(t,async()=>assert.deepEqual(await runHarnessProgram("no-such-agent",["--version"],{env:here}),{ok:false,code:null,error:"spawn no-such-agent ENOENT",stdout:"",stderr:""}));assert.equal(started.statSync,0);
  await writeFile(join(one,"agent.cmd"),"@echo off\r\necho one %~1\r\n");forgetPathFolders();
  // A file of that name in the folder it runs in is not taken for it.
  await writeFile(join(root,"agent.cmd"),"@echo off\r\necho the project's own\r\n");
  const answer=await runHarnessProgram("agent",["--version"],{env:here,cwd:root,timeoutMs:20_000});assert.deepEqual([answer.ok,answer.stdout.trim()],[true,"one --version"]);
});
