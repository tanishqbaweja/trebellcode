// The tokens a harness that speaks the Agent Client Protocol counts (WIRE-ACP-01, WIRE-USAGE-01): of each model call as it ends, or of the
// whole turn with its answer.
import test from "node:test";
import assert from "node:assert/strict";
import { acpTokens, acpTurnTokens } from "../src/acp-usage.mjs";
import { AGY_PROGRAM, harnessWorld } from "./fixtures/harness-world.mjs";

const counts=(inputTokens,outputTokens,rest={})=>({totalTokens:inputTokens+outputTokens,inputTokens,outputTokens,...rest});
const say=text=>({update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text}}}),used=(count,size=1_048_576)=>({update:{sessionUpdate:"usage_update",used:count,size}});
test("WIRE-ACP-01: a harness's counts read alike whatever it calls them, and none it left out is made up",()=>{
  assert.deepEqual(acpTokens(counts(900,100,{cachedReadTokens:600,cachedWriteTokens:50,thoughtTokens:40})),{totalTokens:1000,inputTokens:900,outputTokens:100,cachedInputTokens:600,cacheWriteInputTokens:50,reasoningOutputTokens:40});
  assert.deepEqual(acpTokens({totalTokens:500}),{totalTokens:500,inputTokens:500,outputTokens:0,cachedInputTokens:0,cacheWriteInputTokens:0,reasoningOutputTokens:0});
  for(const nothing of [null,undefined,[],{},{totalTokens:0},{totalTokens:-4},"900"])assert.equal(acpTokens(nothing),null);
  assert.equal(acpTurnTokens([acpTokens(counts(10,1)),acpTokens(counts(20,2))],{usage:counts(999,9)}).totalTokens,33,"the calls themselves count before a total that may be of the last one alone");
  assert.equal(acpTurnTokens([],{_meta:{usage:{inputTokens:70,outputTokens:7}}}).totalTokens,77);assert.equal(acpTurnTokens(undefined,{stopReason:"end_turn"}),null);
});

const recorded=world=>world.state.usage({days:1}).records.map(({runtime,model,usage})=>[runtime,model,usage.totalTokens,usage.inputTokens,usage.cachedInputTokens,usage.outputTokens]);
test("WIRE-ACP-01, WIRE-USAGE-01: a Grok Build turn's tokens come with its answer and count on the Usage page, and its context stays unknown",{timeout:60_000},async t=>{
  const world=await harnessWorld(t,"grok",{prompts:[{steps:[say("Checked.")],result:{_meta:{usage:{inputTokens:4200,cachedReadTokens:3000,outputTokens:300}}}}]}),window=await world.open();
  const {threadId,turnId}=await world.send(window,world.draft("one",world.project));await world.ended(window,turnId);
  assert.deepEqual(recorded(world),[["grok","grok-4.7",4500,4200,3000,300]]);assert.equal(window.frames.some(frame=>frame.method==="thread/tokenUsage/updated"),false);assert.equal(world.store.get(threadId).tokenUsage??null,null);
});
test("WIRE-ACP-01, WIRE-USAGE-01: an Antigravity turn's context is read after each model call, and its tokens are those calls' together, not the context",{timeout:60_000},async t=>{
  const call=usage=>({update:{sessionUpdate:"token_usage",usage}});
  const world=await harnessWorld(t,"antigravity",{acp:{initialize:AGY_PROGRAM},prompts:[{steps:[call(counts(12_000,200)),used(12_200),say("Checked."),call(counts(12_500,50,{cachedReadTokens:12_000})),used(12_550)]}]}),window=await world.open();
  const {threadId,turnId}=await world.send(window,world.draft("one",world.project));await world.ended(window,turnId);
  assert.deepEqual(window.frames.filter(frame=>frame.method==="thread/tokenUsage/updated").map(frame=>[frame.params.tokenUsage.last.inputTokens,frame.params.tokenUsage.modelContextWindow]),[[12_200,1_048_576],[12_550,1_048_576]]);
  assert.deepEqual(recorded(world),[["antigravity","gemini-3.8-flash-high",24_750,24_500,12_000,250]]);assert.equal(world.store.get(threadId).tokenUsage.last.inputTokens,12_550);
  const asked=(await world.stand.fx.log()).find(entry=>entry.method==="initialize").params.clientCapabilities;assert.deepEqual(asked.session.tokenUsage,{},"the harness is asked for them as the protocol says");
});
