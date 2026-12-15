// What Trebell Native's loop reports, read as the turn's phases and its usage after each model call (src/native-turn-phases.mjs;
// docs/ui-spec/15-wire.md WIRE-PHASE-01, WIRE-USAGE-01). The relay's side, the windows each phase and each usage frame goes to, is
// tests/native-turn-phases-relay.test.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { addNativeUsage, nativeLoopPhase, nativeRetryReason } from "../src/native-turn-phases.mjs";
import { RETRY_REASONS, turnPhaseValue } from "../src/ui-protocol/index.mjs";

test("a wait's reason comes from the loop's retry: a rate limit, the network, the provider's servers failing, or the provider busy or out of reach",()=>{
  const cases=[
    [{rateLimited:true,status:429},"rate-limit"],
    [{status:429},"rate-limit"],
    [{code:"rate_limit_error"},"rate-limit"],
    [{networkRetry:2,waitingForNetwork:false,message:"fetch failed"},"network"],
    [{message:"fetch failed"},"network"],
    [{code:"ECONNRESET",message:"read ECONNRESET"},"network"],
    [{status:500,message:"OpenAI HTTP 500: The server had an error while processing your request."},"server"],
    [{code:"api_error"},"server"],
    [{status:529,serverRetry:1,waitingForProvider:true},"provider"],
    [{code:"overloaded_error"},"provider"],
    [{status:503},"provider"],
    [{status:408},"provider"],
    [{message:"The operation timed out."},"provider"],
  ];
  for(const [data,reason] of cases)assert.equal(nativeRetryReason(data),reason,JSON.stringify(data));
  assert.deepEqual([...new Set(cases.map(([,reason])=>reason))].sort(),[...RETRY_REASONS].sort(),"every reason of the wire contract, and no other");
});

test("a model call the loop asks for is a model-call phase counting the turn's calls, a wait is a retry-wait phase ending its delay later, and a compaction's call or any other event makes none",()=>{
  const now=1_765_350_305_400;
  const call=nativeLoopPhase({name:"native.model.requested",model:"gpt-5.6",provider:"openai",data:{modelTurn:2}},{now});
  assert.deepEqual(call,{kind:"model-call",model:"gpt-5.6",provider:"openai",call:2,startedAtMs:now});
  assert.equal(nativeLoopPhase({name:"native.model.requested",model:"claude-opus-5-5",provider:null,data:{modelTurn:1}},{now,provider:"anthropic"}).provider,"anthropic","the thread's provider when the event names none");
  const wait=nativeLoopPhase({name:"native.model.retrying",data:{modelTurn:2,attempt:1,nextAttempt:2,maxAttempts:4,delayMs:4000,rateLimited:true,retryAfterMs:4000,status:429}},{now});
  assert.deepEqual(wait,{kind:"retry-wait",reason:"rate-limit",attempt:1,maxAttempts:4,retryAtMs:now+4000,startedAtMs:now});
  for(const phase of [call,wait])assert.deepEqual(turnPhaseValue.parse(phase),phase);
  assert.equal(nativeLoopPhase({name:"native.model.requested",model:"gpt-5.6",provider:"openai",data:{modelTurn:1,compaction:true}},{now}),null);
  for(const name of ["native.model.completed","native.tool.requested","native.turn.started"])assert.equal(nativeLoopPhase({name,model:"gpt-5.6",provider:"openai",data:{modelTurn:1}},{now}),null,name);
});

test("the turn's usage so far adds each count of a call's usage as the loop does, one the call does not give as 0",()=>{
  const first=addNativeUsage(null,{inputTokens:1000,outputTokens:50,totalTokens:1050,cachedInputTokens:800,reasoningOutputTokens:10});
  assert.deepEqual(first,{inputTokens:1000,outputTokens:50,totalTokens:1050,cachedInputTokens:800,cacheWriteInputTokens:0,reasoningOutputTokens:10});
  assert.deepEqual(addNativeUsage(first,{inputTokens:1200,outputTokens:60,totalTokens:1260,cacheWriteInputTokens:30}),{inputTokens:2200,outputTokens:110,totalTokens:2310,cachedInputTokens:800,cacheWriteInputTokens:30,reasoningOutputTokens:10});
  assert.deepEqual(addNativeUsage(first,{}),first);
});
