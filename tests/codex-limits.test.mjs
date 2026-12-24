import test from "node:test";
import assert from "node:assert/strict";
import { codexLimitReached, codexPause } from "../src/codex-limits.mjs";

test("WIRE-LIMIT-01: a used-up allowance, a short pause and a model with no room are told apart, and a limit on money is none of them",()=>{
  const of=info=>codexPause({message:"No",codexErrorInfo:info});
  assert.deepEqual(["usageLimitExceeded",{responseTooManyFailedAttempts:{httpStatusCode:429}}].map(of),["plan","plan"]);
  assert.deepEqual([of("rateLimitExceeded"),of("serverOverloaded")],["rate","busy"]);
  for(const other of ["apiKeySpendLimitExceeded","projectSpendLimitExceeded","contextWindowExceeded","other",{responseTooManyFailedAttempts:{httpStatusCode:500}},{httpConnectionFailed:{httpStatusCode:503}},null])assert.equal(of(other),null,JSON.stringify(other));
  assert.equal(codexPause(null),null);
});

test("WIRE-LIMIT-01: the allowance that is used up is named by its window and the time it comes back, the later one of two, and who could add credits",()=>{
  const now=1_800_000_000_000,at=minutes=>now/1000+minutes*60,window=(usedPercent,windowDurationMins,minutes)=>({usedPercent,windowDurationMins,resetsAt:at(minutes)});
  const limits=(primary,secondary,more={})=>({limitId:"codex",primary,secondary,...more}),of=(...given)=>codexLimitReached({rateLimits:given[0],rateLimitsByLimitId:Object.fromEntries(given.map((entry,index)=>["l"+index,entry]))},{now});
  assert.deepEqual(of(limits(window(100,300,90),window(60,10080,4000))),{windowMins:300,resetsAtMs:now+90*60_000,more:null});
  assert.deepEqual(of(limits(window(100,300,90),window(100,10080,4000),{credits:{hasCredits:false,unlimited:false,balance:"0"}})),{windowMins:10080,resetsAtMs:now+4000*60_000,more:"self"});
  // Another model's allowance can be the one that is used up. One whose time has come is back.
  assert.deepEqual(of(limits(window(20,300,90),null),limits(window(100,1440,600),null,{credits:{hasCredits:true,unlimited:false,balance:"12"}})),{windowMins:1440,resetsAtMs:now+600*60_000,more:null});
  assert.equal(of(limits(window(100,300,-1),null)),null);
  assert.deepEqual(of(limits(window(40,300,90),null,{rateLimitReachedType:"workspace_member_credits_depleted"})),{windowMins:null,resetsAtMs:null,more:"owner"});
  assert.deepEqual(of(limits(null,null,{rateLimitReachedType:"workspace_owner_credits_depleted"})),{windowMins:null,resetsAtMs:null,more:"self"});
  for(const none of [null,{},{rateLimits:null},{rateLimits:limits(window(99,300,5),null)}])assert.equal(codexLimitReached(none,{now}),null);
});
