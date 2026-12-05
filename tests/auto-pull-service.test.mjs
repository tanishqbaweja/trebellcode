import test from "node:test";
import assert from "node:assert/strict";
import { sweepAutoPullProjects } from "../src/auto-pull-service.mjs";

test("auto-pull sweep runs only enabled projects and distinguishes skips from failures",async()=>{
  const projects=[
    {id:"a",path:"/a",environmentId:null},
    {id:"b",path:"/b",environmentId:"ssh-a"},
    {id:"c",path:"/c",environmentId:null},
    {id:"d",path:"/d",environmentId:null},
  ];
  const enabled=new Set(["/a","/b","/d"]);const calls=[],logs=[];
  const state={
    projects:()=>projects,
    projectSettings:path=>({effective:{autoPull:enabled.has(path)}}),
  };
  const summary=await sweepAutoPullProjects({
    state,
    pullProject:async project=>{
      calls.push(project.path);
      if(project.path==="/a")return {ok:true,changed:true,defaultBranch:"main"};
      if(project.path==="/b")return {ok:false,reason:"not_default_branch"};
      throw new Error("network down");
    },
    log:message=>logs.push(message),
  });
  assert.deepEqual(calls,["/a","/b","/d"]);
  assert.equal(summary.eligible,3);
  assert.equal(summary.updated,1);
  assert.equal(summary.skipped,1);
  assert.equal(summary.failed,1);
  assert.equal(logs.some(line=>line.includes("Updated /a")),true);
  assert.equal(logs.some(line=>line.includes("network down")),true);
  assert.equal(logs.some(line=>line.includes("not_default_branch")),false);
});

// A project's pull can be held (a fast-forward whose checkout waits on a filter, as Git LFS's download does on a stalled network): the
// sweep waits for it only so long, goes on to the next project, and does not pull it again while it still runs, so one project never
// holds the sweep, nor every sweep after it. Once it ends it is pulled again.
test("a project's pull that does not end holds neither the sweep nor the next sweeps, and is not pulled again while it runs",async()=>{
  const projects=[{id:"held",path:"/held",environmentId:null},{id:"next",path:"/next",environmentId:null}];
  const state={projects:()=>projects,projectSettings:()=>({effective:{autoPull:true}})};
  const calls=[],logs=[],running=new Map();let release=null;
  const pullProject=async project=>{
    calls.push(project.path);
    if(project.path==="/held"&&!release)return new Promise(resolve=>{release=()=>resolve({ok:true,changed:true,defaultBranch:"main"})});
    return {ok:true,changed:false,defaultBranch:"main"};
  };
  const sweep=()=>sweepAutoPullProjects({state,pullProject,log:message=>logs.push(message),running,waitMs:50});
  const first=await sweep();
  assert.deepEqual(calls,["/held","/next"],"the next project is pulled while the first one's pull is held");
  assert.deepEqual(first.results.map(result=>[result.path,result.reason||"done"]),[["/held","still_running"],["/next","done"]]);
  assert.ok(logs.some(line=>line.startsWith("Still pulling /held after ")),logs.join("\n"));
  const second=await sweep();
  assert.deepEqual(calls,["/held","/next","/next"],"a project whose pull still runs is not pulled again");
  assert.equal(second.results.find(result=>result.path==="/held").reason,"still_running");
  release();await new Promise(resolve=>setImmediate(resolve));
  assert.ok(logs.includes("Updated /held from main"),"the held pull's end is logged");
  await sweep();
  assert.deepEqual(calls,["/held","/next","/next","/held","/next"],"once it ended it is pulled again");
});
