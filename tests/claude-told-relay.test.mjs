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

test("WIRE-CLAUDE-01: a harness that takes no pick on its way answers that the turn goes on as it is, and its thread keeps its model",slow,async t=>{
  const w=await harnessWorld(t,"opencode",{hold:true}),window=await w.open(asking([w.kind])),{threadId,turnId}=await w.send(window,w.draft("m-1",w.project)),before=w.store.get(threadId).model;
  const answer=await window.request("thread/settings/update",{threadId,...pick});assert.equal(answer.changed,false);assert.equal(w.store.get(threadId).model,before);w.stand.release();await w.ended(window,turnId);
});
