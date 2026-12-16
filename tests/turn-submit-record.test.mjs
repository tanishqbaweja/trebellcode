// What the server's submit writes and asks for as the classic window does (docs/ui-spec/15-wire.md WIRE-SUBMIT-01; window-work.md
// WW-NEW-8, WW-SEND-11): a new thread's Trebell record (src/thread-record.mjs) and the task its repository context is asked for
// (src/context-task.mjs). The classic window builds both in its own modules (ui/src/thread-catalog.js, ui/src/context-task.js, and
// App's persistThreadWorkspaceContext), which these tests hold the server's to, case by case.
import test from "node:test";
import assert from "node:assert/strict";
import { contextTaskAnchor, contextTaskText } from "../src/context-task.mjs";
import { newThreadRecord, threadCatalogPatch } from "../src/thread-record.mjs";
import * as classicTask from "../ui/src/context-task.js";
import { catalogMetaPatch, threadCatalogRuntime } from "../ui/src/thread-catalog.js";

// Threads as thread/start answers them, and as other windows hold them: a new Native thread, one named with a section and seconds or
// milliseconds for its times, one running, one whose status is only its type, and one whose harness the record names alone.
const THREADS=[
  {id:"th-52",runtime:"native",providerSessionId:"native_1",cwd:"H:/work/parser",model:"gpt-5.6",agent:null,name:null,preview:null,providerMeta:{runtimeInstanceId:"native-default",environmentId:null,permissionProfile:"auto",modelProvider:"agentrouter"},createdAt:1765350400,updatedAt:1765350400,status:{type:"idle"},turns:[],archived:false,section:null,runtimeInstanceId:"native-default"},
  {id:"th-53",runtime:"native",cwd:" H:/work/docs ",model:"gpt-6-luna",name:"Fix the docs",preview:"Fix the docs' links",createdAt:1765350400123,updatedAt:1765350500123,status:{type:"active",activeFlags:[]},section:{id:"later",name:"Later"},projectId:"project-9"},
  {id:"th-54",runtime:"native",cwd:"H:/work/api",model:null,status:"systemError",section:{name:"Waiting"},updatedAt:1765350600,providerMeta:{runtimeInstanceId:"native-work"}},
  {id:"th-55",runtime:"unknown",trebellRuntime:"native",cwd:"",updatedAt:1765350700,createdAt:0,status:{type:"idle",flag:true}},
];

test("the catalog's patch of a thread is the classic window's (catalogMetaPatch), for every shape a thread comes in",()=>{
  for(const thread of THREADS)for(const options of [{runtime:"native",provider:"agentrouter",runtimeInstanceId:null},{runtime:null,provider:null,runtimeInstanceId:"native-other"},{}]){
    assert.deepEqual(threadCatalogPatch(thread,options),catalogMetaPatch(thread,options),`${thread.id} ${JSON.stringify(options)}`);
  }
  assert.deepEqual(threadCatalogPatch(null),catalogMetaPatch(null));assert.deepEqual(threadCatalogPatch({}),{});
});

test("a thread with no time of its own is listed as of now, as the classic window lists it",t=>{
  t.mock.method(Date,"now",()=>1_765_350_999_000);
  const thread={id:"th-56",runtime:"native",cwd:"H:/work/x"};
  assert.deepEqual(threadCatalogPatch(thread,{runtime:"native",provider:"openai"}),catalogMetaPatch(thread,{runtime:"native",provider:"openai"}));
  assert.equal(threadCatalogPatch(thread).threadSnapshot.updatedAt,1_765_350_999);
});

// App's persistThreadWorkspaceContext for a thread its send just started (createThreadFor): no record of its own yet, the Active
// section, not archived, the General chat flag the send gives, and the branch from the folder's Git.
function classicRecord(thread,{cwd,branch,projectless,agentRuntime,provider}){
  const existing={},environmentId=existing.environmentId??thread.providerMeta?.environmentId??null;
  const catalog=catalogMetaPatch(thread,{runtime:threadCatalogRuntime(thread,existing,agentRuntime),provider:existing.provider||provider,runtimeInstanceId:existing.runtimeInstanceId||thread.runtimeInstanceId||thread.providerMeta?.runtimeInstanceId||null});
  const extra={sectionName:"Active",archived:false,projectless};
  return {cwd:String(cwd),environmentId,branch:existing.branch||branch||null,projectless,sectionName:thread.section?.name||"Active",archived:Boolean(thread.archived),...catalog,...extra};
}

test("a new thread's record is the one the classic window writes for the thread its send started, in a project with or without Git and in a General chat",()=>{
  const thread=THREADS[0];
  for(const where of [{cwd:"H:/work/parser",branch:"main",projectless:false},{cwd:"H:/work/parser",branch:null,projectless:false},{cwd:"H:/home/general",branch:null,projectless:true}]){
    const record=newThreadRecord(thread,{cwd:where.cwd,environmentId:thread.providerMeta.environmentId,branch:where.branch,projectless:where.projectless,runtime:"native",provider:"agentrouter"});
    const classic=classicRecord(thread,{...where,agentRuntime:"native",provider:"agentrouter"});
    assert.deepEqual(record,classic,JSON.stringify(where));
    assert.equal(JSON.stringify(record),JSON.stringify(classic),"the keys in the classic window's order");
  }
  // A thread in an environment names it.
  const remote={...thread,providerMeta:{...thread.providerMeta,environmentId:"wsl-1"}};
  assert.equal(newThreadRecord(remote,{cwd:"/home/me/parser",environmentId:"wsl-1",runtime:"native",provider:"agentrouter"}).environmentId,"wsl-1");
});

test("the task a send's repository context is asked for is the classic window's, for a new task, a continuation and an empty message",()=>{
  const previous=["","Fix the parser's offsets","  Rename the API  "];
  const current=["Add a test for the offsets","continue","fix it now","yes please","OK","Keep going with the docs","retry","","   ","next step","Do it","Same for the lexer","okay then"];
  for(const before of previous)for(const now of current){
    assert.equal(contextTaskText(now,before),classicTask.contextTaskText(now,before),JSON.stringify([now,before]));
    assert.equal(contextTaskAnchor(now,before),classicTask.contextTaskAnchor(now,before),JSON.stringify([now,before]));
  }
  assert.equal(contextTaskText("continue","Fix the parser's offsets"),"Previous task: Fix the parser's offsets\nCurrent follow-up: continue");
  assert.equal(contextTaskAnchor("continue","Fix the parser's offsets"),"Fix the parser's offsets");
});
