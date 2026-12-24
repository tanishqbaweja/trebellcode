// A model, level or speed picked while a Claude Code turn runs, through the relay (docs/ui-spec/15-wire.md WIRE-CLAUDE-01): what the
// windows are told, what the thread and its turn keep, and that no other harness is told anything.
import test from "node:test";
import assert from "node:assert/strict";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { until } from "./fixtures/codex-world.mjs";
import { asking, harnessWorld } from "./fixtures/harness-world.mjs";

const slow={timeout:60_000},read=async(window,threadId)=>(await window.request("thread/turns/list",{threadId,limit:5,itemsView:"full"})).data[0];
const pick={model:"claude-sonnet-5",modelLabel:"Claude Sonnet 5",effort:"high",serviceTier:null},listed=["claude-test",pick.model];
const services={models:()=>({agentRuntime:"claude",ready:true,models:listed,metadata:{agentRuntime:"claude",provider:"claude",models:listed.map(id=>({id,name:id,provider:"claude",reasoningEfforts:["low","high"]}))}})};

test("WIRE-CLAUDE-01, COMPOSER-HARNESS-01: a model picked while Claude Code works is the turn's and the thread's from there on, in every window, and the next message goes to the same Claude Code",slow,async t=>{
  const w=await harnessWorld(t,"claude",{hold:true,services}),window=await w.open(asking([w.kind])),other=await w.open(asking([w.kind])),{threadId,turnId}=await w.send(window,w.draft("m-1",w.project)),say=params=>window.request("thread/settings/update",{threadId,...params});
  await until(()=>w.stand.calls[0]?.inputs.length===1,"Claude Code to have the message");const {thread,changed}=await say(pick);assert.deepEqual([changed,thread.id,thread.model],[true,threadId,pick.model]);
  for(const seen of [window,other]){
    const {params}=await seen.waitFor(frame=>frame.method==="trebell/turn/phase"&&frame.params.model);assert.deepEqual([params.turnId,params.phase.kind,params.model,params.modelLabel],[turnId,"working",pick.model,pick.modelLabel]);
    await seen.waitFor(frame=>frame.params?.item?.title==="From here on Claude Code works with Claude Sonnet 5.");
  }
  assert.equal((await say({effort:"low"})).changed,true);assert.equal(new Set(window.frames.flatMap(({params})=>params?.item?.type==="notice"?[params.item.id]:[])).size,1,"a level has no line of its own in the turn");
  w.stand.release();await w.ended(window,turnId);const turn=await read(window,threadId);assert.deepEqual([turn.model,turn.modelLabel,turn.items.filter(item=>item.type==="notice").length],[pick.model,pick.modelLabel,1]);
  assert.equal((await say({model:"claude-haiku-4-5"})).changed,false,"at rest the next message says it");assert.equal(w.store.get(threadId).model,pick.model);
  const next=await w.send(window,w.draft("m-2",{threadId},{model:pick.model,reasoningEffort:"low"}));await w.ended(window,next.turnId);
  assert.deepEqual([w.stand.calls.length,w.stand.calls[0].log.filter(([name])=>name==="setModel")],[1,[["setModel",pick.model]]]);
  for(const frame of [...window.frames,...other.frames])assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame).slice(0,600));
});

test("CONV-NOTICE-01, WIRE-CLAUDE-01: while a Claude Code turn waits for its servers its phase names them, and it goes on with a notice of the one that did not start",slow,async t=>{
  const gate=Promise.withResolvers(),servers=["docs","jira"].map(name=>({id:name,name,runtime:"claude",enabled:true,environmentId:null,command:process.execPath,args:["-v"],env:[]}));
  const w=await harnessWorld(t,"claude",{settings:{mcpServers:servers},control:{setMcpServers:()=>gate.promise}}),window=await w.open(asking([w.kind])),sent=w.send(window,w.draft("m-1",w.project)),named=await window.waitFor(frame=>frame.method==="trebell/turn/phase"&&frame.params.phase.servers);
  assert.deepEqual([named.params.phase.kind,named.params.phase.servers],["working",["docs","jira"]]);gate.resolve({added:["docs","jira"],removed:[],errors:{docs:"MCP server \"docs\" connection timed out after 15000ms"}});
  const {turnId}=await sent,turn=await w.ended(window,turnId);assert.equal(turn.status,"completed");const phases=window.frames.filter(frame=>frame.method==="trebell/turn/phase").map(({params})=>params.phase);
  assert.deepEqual(phases.map(phase=>phase.servers).filter(Boolean),[["docs","jira"]]);assert.equal(phases.at(-1).servers,undefined);
  assert.deepEqual(turn.items.filter(item=>item.type==="notice").map(item=>item.title),[`The MCP server "docs" did not start: it took longer than 15 seconds. MCP_TIMEOUT in the profile's environment variables gives a slow server longer. Its tools are not available in this thread.`]);
  for(const frame of window.frames)assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame).slice(0,600));
});

test("COMPOSER-HARNESS-03, WIRE-CLAUDE-01: a switch of profile that would end Claude Code's background work is refused with the name of each thing until the person says so, and one that ends nothing goes through",slow,async t=>{
  const w=await harnessWorld(t,"claude",{shares:true}),window=await w.open(asking([w.kind])),{threadId,turnId}=await w.send(window,w.draft("m-1",w.project));await w.ended(window,turnId);
  const tasks=[{task_id:"bg-1",description:"npm run dev"},{task_id:"bg-2",description:"Review the parser"}],set=(instanceId,more={})=>window.request("thread/runtimeInstance/set",{threadId,instanceId,...more}),own=()=>w.store.get(threadId).runtimeInstanceId;
  w.stand.calls[0].emit({type:"system",subtype:"background_tasks_changed",tasks});await window.waitFor(frame=>frame.params?.item?.id==="bg-2");
  await assert.rejects(set("claude-other"),error=>{assert.deepEqual([error.code,error.data],[-31001,{backgroundWork:["npm run dev","Review the parser"]}]);assert.equal(error.message,"Claude Code still runs 2 things in the background: npm run dev, Review the parser. Switching the profile ends them.");return true});
  assert.deepEqual([own(),w.stand.calls[0].closed],[w.profile,false]);w.stand.calls[0].emit({type:"system",subtype:"background_tasks_changed",tasks:tasks.slice(0,1)});await window.waitFor(frame=>frame.params?.item?.id==="bg-2"&&frame.params.item.status==="completed");
  await assert.rejects(set("claude-other"),/^Error: Claude Code still runs npm run dev in the background\. Switching the profile ends it\.$/);
  await set("claude-other",{endWork:true});assert.deepEqual([own(),w.stand.calls[0].closed],["claude-other",true]);await set(w.profile);assert.equal(own(),w.profile,"with nothing running it asks nothing");
});

test("COMPOSER-HARNESS-03: a classic window is told what a switch of profile would end, and the same pick again is its yes, a double click's second press is not",slow,async t=>{
  const w=await harnessWorld(t,"claude",{shares:true}),window=await w.open(asking([w.kind])),classic=await w.open(null),{threadId,turnId}=await w.send(window,w.draft("m-1",w.project));await w.ended(window,turnId);
  w.stand.calls[0].emit({type:"system",subtype:"background_tasks_changed",tasks:[{task_id:"bg-1",description:"npm run dev"}]});await window.waitFor(frame=>frame.params?.item?.id==="bg-1");
  const set=(from,more={})=>from.request("thread/runtimeInstance/set",{threadId,instanceId:"claude-other",...more}),own=()=>w.store.get(threadId).runtimeInstanceId,said=/^Error: Claude Code still runs npm run dev in the background\. Switching the profile ends it\. Pick it again to switch all the same\.$/;
  await assert.rejects(set(classic),said);await assert.rejects(set(classic),said);assert.equal(own(),w.profile);await new Promise(resolve=>setTimeout(resolve,1_100));
  // Picking it again is the classic's way alone: a window that asks says so itself.
  await assert.rejects(set(window),/Switching the profile ends it\.$/);assert.equal(own(),w.profile);await set(classic);assert.deepEqual([own(),w.stand.calls[0].closed],["claude-other",true]);
});

test("COMPOSER-EFFORT-01 f, g: a message sent with None and Ultracode runs so in Claude Code, and the next one without them runs without",slow,async t=>{
  const options=[{id:"ultracode",label:"Ultracode",type:"boolean",defaultValue:"false"}],w=await harnessWorld(t,"claude",{services:{models:()=>({agentRuntime:"claude",ready:true,models:["claude-test"],metadata:{agentRuntime:"claude",provider:"claude",models:[{id:"claude-test",name:"Test",provider:"claude",supportedReasoningEfforts:["none","high"],modelOptions:options}]}})}});
  const window=await w.open(asking([w.kind])),first=await w.send(window,w.draft("m-1",w.project,{thinking:"none",modelOptions:{ultracode:"true"}}));await w.ended(window,first.turnId);const {options:launched}=w.stand.calls[0];assert.deepEqual([launched.thinking,launched.settings.ultracode],[{type:"disabled"},true]);
  const next=await w.send(window,w.draft("m-2",{threadId:first.threadId},{thinking:"high",modelOptions:{}}));await w.ended(window,next.turnId);
  assert.deepEqual([w.stand.calls.length,w.stand.calls[0].log.filter(([name])=>["setMaxThinkingTokens","applyFlagSettings"].includes(name))],[1,[["setMaxThinkingTokens",null,"summarized"],["applyFlagSettings",{effortLevel:"high",ultracode:null}]]]);
});

test("WIRE-CLAUDE-01: a harness that takes no pick on its way answers that the turn goes on as it is, and its thread keeps its model",slow,async t=>{
  const w=await harnessWorld(t,"opencode",{hold:true}),window=await w.open(asking([w.kind])),{threadId,turnId}=await w.send(window,w.draft("m-1",w.project)),before=w.store.get(threadId).model;
  const answer=await window.request("thread/settings/update",{threadId,...pick});assert.equal(answer.changed,false);assert.equal(w.store.get(threadId).model,before);w.stand.release();await w.ended(window,turnId);
});
