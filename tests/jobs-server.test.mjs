// The slow actions of Storage on the whole server (docs/ui-spec/09-settings.md SETTINGS-JOB-01, SETTINGS-STORAGE-01, 15-wire.md WIRE-JOB-01): the
// routes that start, read, answer and cancel a job, what each window is told of it, and the route as the classic UI calls it.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, utimes, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket } from "ws";
import { createGuiServer } from "../src/gui-server.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { frameIssues, job as schema, jobsResult, usageKeepResult, usageRecord } from "../src/ui-protocol/index.mjs";

const freePort=async()=>{const server=createServer();await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));const {port}=server.address();await new Promise(resolve=>server.close(resolve));return port};
async function until(check,what){for(let tries=0;tries<800;tries++){const found=await check();if(found)return found;await new Promise(resolve=>setTimeout(resolve,10))}assert.fail(`${what} did not come`)}
async function world(t){
  const home=await mkdtemp(join(tmpdir(),"trebell-jobs-")),[port,appPort]=await Promise.all([freePort(),freePort()]),env={...process.env,TREBELL_HOME:join(home,"trebell"),TREBELL_HISTORY_DISABLE_CLAUDE:"1",TREBELL_GUI_MOCK_AGENT_RELAY:"1"};
  const gui=await createGuiServer({port,appPort,mock:true,fetchFn:async input=>{throw new Error("This test reaches no network: "+String(input?.url||input))},env}),url=`http://127.0.0.1:${port}`,sockets=[];
  t.after(async()=>{for(const socket of sockets)socket.terminate();await gui.close();await rm(home,{recursive:true,force:true,maxRetries:30,retryDelay:100})});
  const ask=async(path,body)=>{const answer=await fetch(url+path,body===undefined?{}:{method:"POST",headers:{"content-type":"application/json",origin:url},body:JSON.stringify(body)});return {status:answer.status,value:await answer.json()}};
  /** A window: accepts names the features it takes, or null for a classic one. */
  async function window(accepts){
    const socket=new WebSocket(`ws://127.0.0.1:${port}/api/agent/ws`,{headers:{origin:url}}),frames=[],waiting=new Map();let next=0;sockets.push(socket);
    socket.on("message",raw=>{const message=JSON.parse(String(raw));if(message.id!=null&&!message.method){waiting.get(message.id)?.(message);waiting.delete(message.id)}else frames.push(message)});await new Promise((resolve,reject)=>{socket.once("open",resolve);socket.once("error",reject)});
    const send=(method,params)=>new Promise(resolve=>{waiting.set(++next,resolve);socket.send(JSON.stringify({id:next,method,params}))});
    await send("initialize",{clientInfo:{name:"window",version:"0"},capabilities:{experimentalApi:true}});if(accepts)await send("trebell/hello",{protocol:1,accepts,answers:[]});socket.send(JSON.stringify({method:"initialized",params:{}}));
    return {frames,jobs:()=>frames.filter(frame=>frame.method==="trebell/job/changed").map(frame=>frame.params.job)};
  }
  return {home:join(home,"trebell"),ask,window};
}

test("WIRE-JOB-01 a, b, c, SETTINGS-JOB-01 b, e: Give back empty space and Clean up now run as jobs that every window with the feature is told of, a later one reads, and a classic one hears nothing of",{timeout:90_000},async t=>{
  const w=await world(t),one=await w.window(["threadFeed","jobs"]),two=await w.window(["jobs"]),without=await w.window(["threadFeed"]),classic=await w.window(null);
  const old=join(w.home,"attachments","old.png");await mkdir(join(w.home,"attachments"),{recursive:true});await writeFile(old,"picture");await utimes(old,new Date(Date.now()-9*86_400_000),new Date(Date.now()-9*86_400_000));
  assert.deepEqual((await w.ask("/api/jobs")).value,{jobs:[]});await w.ask("/api/settings",{storageCleanup:{attachmentsAfterDays:7}});
  const held=(await w.ask("/api/storage-cleanup")).value;assert.ok(held.database.bytes>0&&Number.isInteger(held.database.emptyBytes)&&held.database.threads===0,JSON.stringify(held));assert.deepEqual([held.attachments,held.usage],[{count:1,bytes:7},{records:0,firstAtMs:null}]);
  const shrink=await w.ask("/api/storage-cleanup",{job:true,do:"shrink"});assert.deepEqual([shrink.status,shrink.value.job.kind,shrink.value.job.state,shrink.value.job.step],[202,"storage.shrink","running","Giving back empty space"]);
  const clean=await w.ask("/api/storage-cleanup",{job:true,do:"clean"});assert.equal(clean.status,202);const ends=await until(async()=>{const {jobs}=(await w.ask("/api/jobs")).value;return jobs.length===2&&jobs.every(job=>job.endedAtMs)&&jobs},"both ends");
  assert.deepEqual(ends.map(job=>[job.kind,job.state,job.error]),[["storage.shrink","done",null],["storage.clean","done",null]]);assert.deepEqual(ends[1].result,{files:1,bytes:7,terminals:0,worktrees:0,steps:0,usage:0,failed:[]});assert.equal(typeof ends[0].result.bytes,"number");
  await until(()=>[one,two].every(window=>window.jobs().filter(job=>job.endedAtMs).length===2),"the ends in both windows");
  for(const window of [one,two]){const own=window.jobs().filter(job=>job.id===clean.value.job.id);assert.equal(own.at(-1).state,"done");for(const frame of window.frames)assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame).slice(0,400))}
  assert.deepEqual([without.jobs(),classic.jobs()],[[],[]]);assert.equal(jobsResult.safeParse((await w.ask("/api/jobs")).value).success,true);assert.equal(schema.safeParse(clean.value.job).success,true);
});

test("SETTINGS-JOB-01, SETTINGS-STORAGE-01: an answer or a cancel of a job the server does not know is refused, so is another action of Storage, and the classic's cleaning answers as before",{timeout:90_000},async t=>{
  const w=await world(t);
  for(const action of ["answer","cancel"]){const {status,value}=await w.ask("/api/jobs",{action,id:"job-0",value:"x"});assert.deepEqual([status,value.code],[404,"no-job"])}
  assert.equal((await w.ask("/api/jobs",{action:"dance",id:"x"})).status,400);const wrong=await w.ask("/api/storage-cleanup",{job:true,do:"burn"});assert.deepEqual([wrong.status,wrong.value.error],[400,"Storage takes clean or shrink."]);
  const {status,value}=await w.ask("/api/storage-cleanup",{});assert.deepEqual([status,Object.keys(value).sort()],[200,["at","attachments","settings","terminalHistory","worktrees"]]);
  assert.deepEqual((await w.ask("/api/storage-cleanup?stepsAfterDays=28")).value,{steps:{threads:0}});assert.deepEqual((await w.ask("/api/jobs")).value,{jobs:[]});
});

test("USAGE-HISTORY-01, SETTINGS-JOB-01: the server says how many usage records are older than a time, and the time once saved deletes them as a job every window sees, while a longer one deletes nothing",{timeout:90_000},async t=>{
  const w=await world(t),window=await w.window(["jobs"]),DAY=86_400_000,records=new TrebellStateStore({...process.env,TREBELL_HOME:w.home});t.after(()=>records.close());
  for(const [index,days] of [400,100,91,10].entries())records.recordUsage({runtime:"native",provider:"openai",model:"gpt-6-luna",threadId:"th",turnId:`t${index}`,at:Date.now()-days*DAY,usage:{inputTokens:10,totalTokens:10}});
  const older=async days=>(await w.ask(`/api/usage/keep?days=${days}`)).value,held=async()=>(await w.ask("/api/storage-cleanup")).value.usage.records;
  assert.deepEqual([await older(365),await older(90),await older("always"),await older(30)],[{records:1},{records:3},{records:0},{records:0}]);
  usageKeepResult.parse(await older(90));for(const record of (await w.ask("/api/usage?days=3650")).value.records)usageRecord.parse(record);
  assert.equal((await w.ask("/api/settings",{usageKeepDays:90})).status,200);
  const ended=await until(()=>window.jobs().find(job=>job.kind==="storage.clean"&&job.endedAtMs),"the cleaning's end");assert.deepEqual([ended.state,ended.result.usage],["done",3]);assert.equal(await held(),1);
  for(const usageKeepDays of [365,null]){assert.equal((await w.ask("/api/settings",{usageKeepDays})).status,200);assert.equal((await w.ask("/api/jobs")).value.jobs.length,1)}
  assert.equal(await held(),1);const wrong=await w.ask("/api/settings",{usageKeepDays:30});assert.deepEqual([wrong.status,wrong.value.setting],[400,"usageKeepDays"]);
});
