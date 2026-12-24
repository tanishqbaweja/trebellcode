// A submit through the GUI server's own relay and services, with its offline Native provider. The home and projects belong to this test.
import test from "node:test";
import assert from "node:assert/strict";
import { access, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CheckpointService } from "../src/checkpoint-service.mjs";
import { EnvironmentManager } from "../src/environment-manager.mjs";
import { createGuiServer } from "../src/gui-server.mjs";
import { NativeAgentSession } from "../src/native-agent-session.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { nextHello, openWindow, submissionEnd, submissionFrames, submitOf } from "./fixtures/next-window.mjs";

async function fixture(t,configure=()=>{}){
  const root=await mkdtemp(join(tmpdir(),"trebell-gui-submit-")),path=join(root,"parser"),blocked=join(root,"blocked");
  const env={...process.env,TREBELL_HOME:join(root,"home"),TREBELL_E2E_OFFLINE:"1",TREBELL_HISTORY_DISABLE_CLAUDE:"1"};
  await mkdir(path);await mkdir(blocked);await writeFile(join(path,"parser.js"),"export const offset=1;\n");
  const state=new TrebellStateStore(env);
  state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",modelProvider:"openai",activeEnvironmentId:null,continueThreadsAfterRestart:false});
  state.touchProject(path,{environmentId:null});state.touchProject(blocked,{environmentId:null});configure(state,path);
  state.setProjectCloneJob(blocked,null,{id:"copy",status:"failed",error:"Could not copy the files."});state.close();
  const windows=[],outbound=[];let gui;
  async function stop(){for(const window of windows.splice(0))await window.close();await gui?.close();gui=null}
  t.after(async()=>{await stop();await rm(root,{recursive:true,force:true,maxRetries:10,retryDelay:100});assert.deepEqual(outbound,[])});
  async function start(){
    gui=await createGuiServer({port:0,mock:true,mockAgentRelay:true,env,fetchFn:async()=>{outbound.push("fetch");throw new Error("No provider network in this test.")}});
    const base=`http://127.0.0.1:${gui.server.address().port}`;
    const open=async()=>{const window=await openWindow(base.replace(/^http/,"ws")+"/api/agent/ws",nextHello());windows.push(window);return window};
    const get=async path=>{const response=await fetch(base+path);assert.equal(response.status,200);return response.json()};
    const window=await open(),classic=await openWindow(base.replace(/^http/,"ws")+"/api/agent/ws");windows.push(classic);
    return {open,get,window,classic};
  }
  const file=async name=>{const path=join(root,name);await writeFile(path,"Notes\n");return {path,name,mime:"text/plain",size:6}};
  return {start,stop,file,project:{project:{path,environmentId:null}},blocked:{project:{path:blocked,environmentId:null}},general:join(env.TREBELL_HOME,"general"),database:join(env.TREBELL_HOME,"trebell.sqlite")};
}
const submit=(window,params)=>window.request("trebell/turn/submit",submitOf({provider:"openai",model:"test/coding-fast",...params}));
async function sent({window,classic},params){
  const {submissionId}=await submit(window,params),end=await submissionEnd(window,submissionId);
  assert.equal(end.params.step,"turn",JSON.stringify(end.params));
  const {threadId,turnId}=end.params;
  const completed=await window.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.id===turnId);
  assert.equal(completed.params.turn.status,"completed");
  // The classic read has the merged reply. The new window negotiated segments, so it gets that reply's final segment instead.
  const {thread}=await classic.request("thread/read",{threadId});
  assert.ok(thread.turns.find(turn=>turn.id===turnId).items.some(item=>item.type==="agentMessage"&&item.text.startsWith("Mock Trebell Native reply:")));
  const next=await window.request("thread/read",{threadId});
  assert.ok(next.thread.turns.find(turn=>turn.id===turnId).items.some(item=>item.type==="textSegment"&&item.phase==="final"&&item.text.startsWith("Mock Trebell Native reply:")));
  return {thread,threadId,turnId,submissionId};
}

test("the GUI's submit uses its own project services and General folder, and links a project capture to the turn",{timeout:60_000},async t=>{
  const f=await fixture(t),gui=await f.start(),{window,get}=gui,captures=[];
  // The folder has no repository. Stand in for the file capture only, leaving the GUI's trace, state and link in place.
  t.mock.method(CheckpointService.prototype,"create",async function(body){captures.push(body);return this.state.addCheckpoint({...body,id:"capture",root:body.cwd})});
  const text="Check parser.js for offsets",file=await f.file("notes.txt");
  const project=await sent(gui,{target:f.project,clientMessageId:"project",text,attachments:[file],contextChips:[{type:"mention",path:"parser.js"}]});
  const general=await sent(gui,{target:{general:true},clientMessageId:"general",text:"Hello there"});
  assert.equal(project.thread.cwd,f.project.project.path);assert.equal(general.thread.cwd,f.general);
  assert.deepEqual(captures,[{cwd:f.project.project.path,threadId:project.threadId,label:text,environmentId:null}]);
  const {checkpoints}=await get("/api/checkpoints?threadId="+project.threadId);
  assert.deepEqual(checkpoints.map(item=>[item.id,item.turnId]),[["capture",project.turnId]]);
  const record=await get("/api/thread-meta?threadId="+project.threadId);
  assert.equal(record.projectless,false);assert.equal(record.trebellContext?.userTask,text);
  assert.equal((await get("/api/thread-meta?threadId="+general.threadId)).projectless,true);
  const steps=async({submissionId})=>(await window.request("trebell/submission/read",{submissionId})).steps.map(({step,state})=>[step,state]);
  assert.deepEqual(await steps(general),[["thread","done"],["turn","done"]]);
  assert.deepEqual(await steps(project),[["files","done"],["thread","done"],["checkpoint","done"],["context","done"],["turn","done"]]);
});

test("the GUI checkpoint service skips a folder without Git and the project context still reaches the mock turn",{timeout:60_000},async t=>{
  const f=await fixture(t),gui=await f.start();
  const {threadId,submissionId}=await sent(gui,{target:f.project,clientMessageId:"folder",text:"Check parser.js",attachments:[await f.file("task.txt")]});
  const read=await gui.window.request("trebell/submission/read",{submissionId});
  assert.deepEqual(read.steps.map(item=>[item.step,item.state]),[["files","done"],["thread","done"],["checkpoint","skipped"],["context","done"],["turn","done"]]);
  assert.equal((await gui.get("/api/thread-meta?threadId="+threadId)).trebellContext.userTask,"Check parser.js");
  assert.deepEqual((await gui.get("/api/checkpoints?threadId="+threadId)).checkpoints,[]);
});

test("the first sidebar record in another window has the first message during a held checkpoint, but Stop leaves no title on the empty thread",{timeout:60_000},async t=>{
  const f=await fixture(t),{window,open}=await f.start(),other=await open();
  let release;const hold=new Promise(resolve=>{release=resolve});
  t.mock.method(CheckpointService.prototype,"create",async()=>{await hold;return {supported:false}});
  try{
    const {submissionId}=await submit(window,{target:f.project,clientMessageId:"first",text:"  Check   the\n offsets  "});
    const started=await window.waitFor(frame=>frame.params?.submissionId===submissionId&&frame.params.step==="checkpoint");
    const {threadId}=started.params;
    const record=frame=>frame.method==="trebell/threads/changed"&&frame.params.threads.find(item=>item.id===threadId);
    const first=record(await other.waitFor(record));
    assert.deepEqual([first.title,first.run],["Check the offsets","starting"]);
    const listed=async()=>(await other.request("trebell/threads/list",{})).threads.find(item=>item.id===threadId);
    assert.equal((await listed()).title,first.title);assert.deepEqual(submissionFrames(other,submissionId),[]);
    assert.deepEqual(await window.request("trebell/submission/cancel",{submissionId}),{cancelled:true});
    const idle=record(await other.waitFor(frame=>record(frame)?.run==="idle"));
    assert.equal(idle.title,null);assert.equal((await listed()).title,null);
    assert.deepEqual((await other.request("thread/read",{threadId})).thread.turns,[]);
  }finally{release()}
});

test("another window sees the file name alone through the first checkpoint and after the send, but not after Stop",{timeout:20_000},async t=>{
  const f=await fixture(t),{window,open}=await f.start(),other=await open();
  const file={...await f.file("1765350400123-4f2a9c1e-notes.txt"),name:"notes.txt"};
  let hold;
  t.mock.method(CheckpointService.prototype,"create",async()=>{await hold.promise;return {supported:false}});
  for(const clientMessageId of ["sent","stopped"]){
    hold=Promise.withResolvers();
    try{
      const {submissionId}=await submit(window,{target:f.project,clientMessageId,text:"",attachments:[file]});
      const {params:{threadId}}=await window.waitFor(frame=>frame.params?.submissionId===submissionId&&frame.params.step==="checkpoint");
      const record=frame=>frame.method==="trebell/threads/changed"&&frame.params.threads.find(item=>item.id===threadId);
      const first=record(await other.waitFor(record));
      const listed=async()=>(await other.request("trebell/threads/list",{})).threads.find(item=>item.id===threadId);
      assert.deepEqual([first.run,first.title,(await listed()).title],["starting","File: notes.txt","File: notes.txt"]);
      assert.deepEqual(submissionFrames(other,submissionId),[]);
      if(clientMessageId==="stopped")assert.deepEqual(await window.request("trebell/submission/cancel",{submissionId}),{cancelled:true});
      hold.resolve();const end=await submissionEnd(window,submissionId);
      if(clientMessageId==="sent")await window.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.id===end.params.turnId);
      const {thread}=await other.request("thread/read",{threadId});
      assert.deepEqual(thread.turns.flatMap(turn=>turn.items.filter(item=>item.type==="userMessage").map(item=>item.clientId)),clientMessageId==="sent"?[clientMessageId]:[]);
      assert.equal((await listed()).title,clientMessageId==="sent"?"File: notes.txt":null);
    }finally{hold.resolve()}
  }
});

test("an unavailable profile cannot use a local attachment or create a thread, and clones belong to their own environment",{timeout:20_000},async t=>{
  const f=await fixture(t,(state,path)=>{
    state.upsertEnvironment({id:"disabled",name:"Disabled",type:"ssh",enabled:false});
    state.upsertEnvironment({id:"local-copy",name:"Local copy",type:"local",enabled:true});
    state.upsertEnvironment({id:"other",name:"Other",type:"local",enabled:true});
    state.touchProject(path,{environmentId:"disabled"});state.touchProject(path,{environmentId:"local-copy"});
    state.touchProject(path,{environmentId:"other",cloneJob:{id:"failed-copy",status:"failed"}});
  });
  const gui=await f.start(),{window}=gui,file=await f.file("local.txt"),project=environmentId=>({project:{...f.project.project,environmentId}});
  const checks=t.mock.method(EnvironmentManager.prototype,"attachmentInfo");
  for(const environmentId of ["disabled","missing"])for(const attachments of [[file],[]]){
    const accepted=await submit(window,{target:project(environmentId),clientMessageId:environmentId+attachments.length,attachments});
    const {params}=await submissionEnd(window,accepted.submissionId);
    assert.equal(params.reason,"refused");assert.match(params.error.message,/environment/i);
    assert.deepEqual(params.draft.attachments,attachments);assert.equal(params.threadId,null);
  }
  const clone=await submit(window,{target:project("other"),clientMessageId:"clone",attachments:[file]});
  assert.equal((await submissionEnd(window,clone.submissionId)).params.error.code,"clone-failed");
  assert.equal(checks.mock.callCount(),0);assert.deepEqual((await window.request("thread/list",{limit:20})).data,[]);
  const local=await sent(gui,{target:project("local-copy"),clientMessageId:"local",attachments:[file]});
  assert.equal(local.thread.providerMeta.environmentId,"local-copy");
});

test("attachment validation never falls back to a local file for an unknown profile",async t=>{
  const f=await fixture(t),file=await f.file("local.txt");
  const environments=new EnvironmentManager({state:{environments:()=>[]}});
  await assert.rejects(environments.validateAttachments("missing",[file.path]),/environment profile/i);
  assert.equal((await environments.validateAttachments(null,[file.path])).count,1);
});

test("the GUI refuses a failed clone, deleted attachment and non-file before starting any thread",{timeout:60_000},async t=>{
  const f=await fixture(t),{window}=await f.start(),missing=await f.file("removed.txt"),present=await f.file("present.txt");
  await rm(missing.path);
  for(const [target,attachments,code,names] of [
    [f.blocked,[],"clone-failed",undefined],
    [f.project,[present,missing],"files-missing",[missing.name]],
    [{general:true},[present,{...missing,path:f.project.project.path,name:"parser"}],"files-unreadable",["parser"]],
  ]){
    const {submissionId}=await submit(window,{target,clientMessageId:code,attachments});
    const {params}=await submissionEnd(window,submissionId);
    assert.deepEqual([params.reason,params.error?.code,params.error?.files],["refused",code,names]);
    assert.deepEqual(params.draft.attachments,attachments);assert.equal(params.threadId,null);
  }
  assert.deepEqual((await window.request("thread/list",{limit:20})).data,[]);
});

for(const where of ["project","General"])test(`after a GUI restart a lost ${where} assignment comes back without preparing another send`,{timeout:60_000},async t=>{
  const f=await fixture(t),before=await f.start(),project=where==="project";
  const prompt=t.mock.method(NativeAgentSession.prototype,"prompt"),capture=t.mock.method(CheckpointService.prototype,"create");
  const params={target:project?f.project:{general:true},clientMessageId:"lost-first",text:"Check parser.js",attachments:project?[await f.file("lost.txt")]:[]};
  // Ignore the sender's answer and all its events. Observe the one take from a classic window instead.
  void submit(before.window,params);
  const {params:{threadId,turn}}=await before.classic.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.items.some(item=>item.clientId===params.clientMessageId));
  assert.equal(turn.status,"completed");await f.stop();
  if(project)await rm(params.attachments[0].path);else await rm(f.general,{recursive:true});
  const {window,classic}=await f.start();
  const [accepted,again]=await Promise.all([submit(window,params),submit(window,params)]);
  assert.deepEqual(again,accepted);
  const end=await submissionEnd(window,accepted.submissionId);
  assert.deepEqual([end.params.step,end.params.state,end.params.threadId,end.params.turnId],["turn","done",threadId,turn.id]);
  assert.deepEqual(await window.request("trebell/submission/read",accepted),{...accepted,state:"done",threadId,turnId:turn.id,steps:[{step:"turn",state:"done"}]});
  assert.deepEqual(await window.request("trebell/submission/cancel",accepted),{cancelled:false,turnId:turn.id});
  assert.deepEqual((await classic.request("thread/list",{limit:10})).data.map(row=>row.id),[threadId]);
  assert.deepEqual((await window.request("thread/read",{threadId})).thread.turns.map(row=>row.id),[turn.id]);
  assert.deepEqual((await window.request("thread/queue/list",{threadId})).data,[]);
  assert.equal(classic.frames.some(frame=>["thread/started","turn/started","thread/queue/changed"].includes(frame.method)),false);
  assert.equal(prompt.mock.callCount(),1);assert.equal(capture.mock.callCount(),project?1:0);
  if(!project)await assert.rejects(access(f.general),{code:"ENOENT"});
});

test("after restart a taken id cannot change draft, project, environment, General or existing thread",{timeout:60_000},async t=>{
  const f=await fixture(t),before=await f.start(),file=await f.file("notes.txt");
  const params={target:f.project,clientMessageId:"opening",text:"Look here",attachments:[file],contextChips:[{type:"mention",path:"parser.js"}]};
  const {threadId,turnId}=await sent(before,params),later={...params,target:{threadId},clientMessageId:"later"};
  await sent(before,later);
  const other=await sent(before,{target:{general:true},clientMessageId:"different"});
  await before.window.request("thread/archive",{threadId});await f.stop();
  const {window}=await f.start();
  for(const patch of [
    {text:"Look there"},{attachments:[{...file,name:"another.txt"}]},{contextChips:[]},
    {target:f.blocked},{target:{project:{...f.project.project,environmentId:"elsewhere"}}},{target:{general:true}},
    {target:{threadId}},{target:{threadId:other.threadId}},{clientMessageId:later.clientMessageId},
  ])await assert.rejects(submit(window,{...params,...patch}),{code:-32602},JSON.stringify(patch));
  const accepted=await submit(window,params),end=await submissionEnd(window,accepted.submissionId);
  assert.deepEqual([end.params.threadId,end.params.turnId],[threadId,turnId]);
  assert.equal((await window.request("thread/read",{threadId})).thread.archived,true);
  assert.deepEqual(window.frames.filter(frame=>frame.method==="turn/started"),[]);
});

test("the private submit receipt holds only hashes and assigned ids, never part of a thread, frame or prompt",{timeout:20_000},async t=>{
  const f=await fixture(t),gui=await f.start(),prompt=t.mock.method(NativeAgentSession.prototype,"prompt");
  const first=await sent(gui,{target:f.project,clientMessageId:"private-id",text:"Private text",attachments:[await f.file("private-file.txt")],contextChips:[{type:"mention",path:"private-path"}]});
  const meta=await gui.get("/api/thread-meta?threadId="+first.threadId);
  const db=new DatabaseSync(f.database,{readOnly:true});
  try{
    const rows=db.prepare("SELECT * FROM agent_submit_receipts").all();assert.equal(rows.length,1);
    const {client_hash,send_hash,...ids}=rows[0];assert.deepEqual(ids,{thread_id:first.threadId,turn_id:first.turnId});
    const exposed=JSON.stringify([first.thread,meta,gui.window.order,gui.classic.order,prompt.mock.calls.map(call=>call.arguments)]);
    for(const hash of [client_hash,send_hash]){assert.match(hash,/^[a-f0-9]{64}$/);assert.equal(exposed.includes(hash),false)}
  }finally{db.close()}
});

test("a restart distinguishes two opening ids with the same redacted form and stores neither raw id",{timeout:20_000},async t=>{
  const f=await fixture(t),before=await f.start(),saved=[];
  for(const suffix of ["one","two"]){
    const params={target:{general:true},clientMessageId:"secret=synthetic-message-"+suffix};
    const {thread,threadId,turnId}=await sent(before,params);
    assert.equal(thread.turns[0].items[0].clientId,"secret=[redacted]");saved.push({params,threadId,turnId});
  }
  await f.stop();const db=new DatabaseSync(f.database,{readOnly:true});
  try{
    const rows=[...db.prepare("SELECT * FROM agent_submit_receipts").all(),...db.prepare("SELECT payload_json FROM agent_turns").all()];
    for(const {params} of saved)assert.equal(JSON.stringify(rows).includes(params.clientMessageId),false);
  }finally{db.close()}
  const {window}=await f.start();
  for(const {params,threadId,turnId} of saved){
    const end=await submissionEnd(window,(await submit(window,params)).submissionId);
    assert.deepEqual([end.params.threadId,end.params.turnId],[threadId,turnId]);
  }
  assert.deepEqual(window.frames.filter(frame=>frame.method==="turn/started"),[]);
});

test("a failed receipt write leaves no saved message and sends no prompt",{timeout:20_000},async t=>{
  const f=await fixture(t),{window}=await f.start(),prompt=t.mock.method(NativeAgentSession.prototype,"prompt");
  const db=new DatabaseSync(f.database);
  try{db.exec("CREATE TRIGGER refuse_receipt BEFORE INSERT ON agent_submit_receipts BEGIN SELECT RAISE(ABORT,'Write failed'); END")}finally{db.close()}
  const accepted=await submit(window,{target:{general:true},clientMessageId:"not-saved"});
  const {params}=await submissionEnd(window,accepted.submissionId);
  assert.equal(params.error?.code,"turn-not-started");assert.equal(prompt.mock.callCount(),0);
  assert.deepEqual((await window.request("thread/read",{threadId:params.threadId})).thread.turns,[]);
});

test("after restart a resend of a stopped thread's queued message leaves its one entry for Send now",{timeout:20_000},async t=>{
  const f=await fixture(t),before=await f.start(),hold=Promise.withResolvers();
  const prompt=NativeAgentSession.prototype.prompt;let calls=0;
  t.mock.method(NativeAgentSession.prototype,"prompt",function(...args){return ++calls===1?hold.promise:prompt.apply(this,args)});
  const send=async(window,params)=>(await submissionEnd(window,(await submit(window,params)).submissionId)).params;
  let params,queued;
  try{
    const first=await send(before.window,{target:{general:true},clientMessageId:"original"});
    params={target:{threadId:first.threadId},clientMessageId:"queued",followUp:"queue"};
    queued=await send(before.window,params);assert.equal(queued.step,"queue");
  }finally{hold.resolve({stopReason:"cancelled"})}
  await before.window.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.status==="cancelled");
  await f.stop();const {window}=await f.start(),{queuedSubmissionId}=queued.detail;
  const pending=async()=>(await window.request("thread/queue/list",params.target)).data.map(item=>item.id);
  assert.deepEqual(await pending(),[queuedSubmissionId]);
  await assert.rejects(submit(window,{...params,target:{general:true}}),{code:-32602});
  const again=await send(window,params);
  assert.deepEqual([again.step,again.state,again.detail?.queuedSubmissionId],["queue","done",queuedSubmissionId]);
  assert.deepEqual(await pending(),[queuedSubmissionId]);assert.equal(calls,1);
  const {turn}=await window.request("thread/queue/start",{...params.target,queuedSubmissionId});
  await window.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.id===turn.id);
  assert.equal(calls,2);assert.deepEqual(await pending(),[]);
  const {thread}=await window.request("thread/read",params.target);
  assert.deepEqual(thread.turns.map(item=>item.items.find(message=>message.type==="userMessage").clientId),["original","queued"]);
});

test("after a GUI server restart the stored user message takes a resend to that thread, even after a later turn",{timeout:60_000},async t=>{
  const f=await fixture(t),before=await f.start();
  const {threadId}=await sent(before,{target:{general:true},clientMessageId:"first"});
  const target={threadId},params={target,clientMessageId:"second",text:"Keep the offsets"};
  const second=await sent(before,params);
  await sent(before,{target,clientMessageId:"third",text:"Also check the line numbers"});
  await f.stop();
  const {window}=await f.start();
  const {submissionId}=await submit(window,params);
  const end=await submissionEnd(window,submissionId);
  assert.deepEqual([end.params.step,end.params.state,end.params.threadId,end.params.turnId],["turn","done",threadId,second.turnId]);
  const read=await window.request("trebell/submission/read",{submissionId});
  assert.deepEqual([read.state,read.threadId,read.turnId],["done",threadId,second.turnId]);
  assert.deepEqual(await submit(window,params),{submissionId});
  assert.deepEqual(window.frames.filter(frame=>frame.method==="turn/started"),[]);
  const {thread}=await window.request("thread/read",{threadId});
  assert.deepEqual(thread.turns.map(turn=>turn.items.find(item=>item.type==="userMessage").clientId),["first","second","third"]);
});
