// The rows of a turn tell the truth (tour NAN-A1-9, CL-A1-9, NAN-A1-22, CL-A1-F-7): a fan-out worktree is named after the whole model
// id; a Claude Code turn is filed under the model that ran it; and the rate-limit row and the context row say what happened.
import test from "node:test";
import assert from "node:assert/strict";
import { worktreeNames } from "../ui/src/turn-support.js";
import { nativeRateLimitWaitMessage, trebellContextItem, turnModelFromUsage } from "../src/agent-relay.mjs";

test("a fan-out worktree is named after the whole model id",()=>{
  const names=worktreeNames("C:/repo","claude-haiku-4-5-20251001","mvzkias3hc8");
  assert.equal(names.branch,"trebell/claude-haiku-4-5-20251001-mvzkias3hc8");
  assert.equal(names.path,"C:/repo-trebell-claude-haiku-4-5-20251001-mvzkias3hc8");
  assert.equal(worktreeNames("C:/repo","claude-haiku-5-5","s").branch,"trebell/claude-haiku-5-5-s");
  assert.equal(worktreeNames("C:/repo","accounts/fireworks/models/llama-v3p1-405b-instruct","s").branch,"trebell/llama-v3p1-405b-instruct-s","an id with a path is named by its model");
  assert.equal(worktreeNames("C:/repo","m".repeat(60),"s").branch,"trebell/"+"m".repeat(48)+"-s","a very long id is cut from its end");
  assert.equal(worktreeNames("C:/repo","","s").branch,"trebell/model-s");
});

test("a Claude Code turn is filed under the model that ran it, counted from its process's running totals",()=>{
  const session={};
  const usage=(sonnet,haiku)=>({...(sonnet?{"claude-sonnet-5-5":{inputTokens:sonnet,outputTokens:sonnet/10,cacheReadInputTokens:0,cacheCreationInputTokens:0,costUSD:sonnet/1000}}:{}),...(haiku?{"claude-haiku-5-5":{inputTokens:haiku,outputTokens:haiku/10,cacheReadInputTokens:0,cacheCreationInputTokens:0,costUSD:haiku/5000}}:{})});
  // Plan mode with Haiku picked: Claude Code ran Sonnet.
  assert.equal(turnModelFromUsage(session,usage(3000,0)),"claude-sonnet-5-5");
  // The next turns ran Haiku: Sonnet's total did not grow, so they are Haiku's, though Sonnet's total is larger.
  assert.equal(turnModelFromUsage(session,usage(3000,500)),"claude-haiku-5-5");
  assert.equal(turnModelFromUsage(session,usage(3000,900)),"claude-haiku-5-5");
  // A new process counts from zero.
  assert.equal(turnModelFromUsage(session,usage(200,0)),"claude-sonnet-5-5");
  assert.equal(turnModelFromUsage(session,null),null);assert.equal(turnModelFromUsage(session,usage(200,0)),null,"nothing grew");
});

test("the rate-limit row and the context row say what happened in Trebell's words",()=>{
  assert.equal(nativeRateLimitWaitMessage({delayMs:15_000},"anthropic"),"Waiting on Anthropic API, which is limiting requests right now. Trying again in 15 s.");
  assert.equal(nativeRateLimitWaitMessage({delayMs:200},"unknown"),"Waiting on the model provider, which is limiting requests right now. Trying again in 1 s.");
  const evidence={"trebell.repo_evidence":{kind:"untrusted",value:"x"}};
  assert.deepEqual(trebellContextItem(evidence,{id:"p1",items:[{}],tokenEstimate:42}),{type:"context",id:"context-p1",status:"completed",title:"Trebell context · 1 file · ~42 tokens",files:1,tokens:42});
  assert.equal(trebellContextItem(evidence,{id:"p2",items:[],tokenEstimate:0}),null,"nothing added, no row");
  assert.equal(trebellContextItem({},{id:"p3",items:[{}],tokenEstimate:9}),null,"a message sent without it has none");
});
