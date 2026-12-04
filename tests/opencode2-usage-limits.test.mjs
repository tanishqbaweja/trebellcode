import test from "node:test";
import assert from "node:assert/strict";
import { OpenCode2AgentSession } from "../src/opencode2-agent-session.mjs";
import { eventually, fakeOpenCode2Client } from "./fixtures/fake-opencode2-client.mjs";

// How an OpenCode 2 turn that OpenCode failed ends: a provider's usage window or budget
// (provider.quota with HTTP 429, or provider.rate-limit) is a usage limit, whose failure says where to check it; an empty balance
// (provider.quota with HTTP 402) never resets, so it keeps OpenCode's own message, as does any other failure.
async function failedWith(error){
  const fake=fakeOpenCode2Client(),session=new OpenCode2AgentSession({cwd:"/repo",serverUrl:"http://127.0.0.1:9",loadClient:fake.loadClient,onUpdate:()=>{}});
  await session.start({});
  try{
    const turn=session.prompt([{type:"text",text:"Hello"}]);
    await eventually(()=>fake.called("session.prompt").length===1);
    fake.emit({type:"session.execution.failed",data:{sessionID:"ses_main",error}});
    return await turn.then(()=>assert.fail("the turn should have failed"),failure=>failure);
  }finally{await session.close()}
}

test("an OpenCode 2 quota stop or rate limit fails the turn as a usage limit that says to see Usage",async()=>{
  const quota=await failedWith({type:"provider.quota",status:429,message:"You have reached your OpenCode Go usage limit for this 5-hour window."});
  assert.equal(quota.message,"You have reached your OpenCode Go usage limit for this 5-hour window. See Usage for your OpenCode limits.");
  assert.equal(quota.usageLimit,true);
  // A quota stop OpenCode sent without a status is one too.
  const unstated=await failedWith({type:"provider.quota",message:"Monthly budget exhausted"});
  assert.equal(unstated.message,"Monthly budget exhausted. See Usage for your OpenCode limits.");assert.equal(unstated.usageLimit,true);
  const limited=await failedWith({type:"provider.rate-limit",status:429,message:"429 Too Many Requests"});
  assert.equal(limited.message,"429 Too Many Requests. See Usage for your OpenCode limits.");assert.equal(limited.usageLimit,true);
});

test("an OpenCode 2 empty balance (HTTP 402) and other failures keep OpenCode's own message, with no usage limit",async()=>{
  const balance=await failedWith({type:"provider.quota",status:402,message:"Insufficient balance. Add credits at https://opencode.ai/workspace/billing to keep going."});
  assert.equal(balance.message,"Insufficient balance. Add credits at https://opencode.ai/workspace/billing to keep going.");
  assert.equal(balance.usageLimit,undefined);
  const auth=await failedWith({type:"provider.auth",status:401,message:"Invalid API key"});
  assert.equal(auth.message,"Invalid API key");assert.equal(auth.usageLimit,undefined);
});

// OpenCode 2's claude-agent provider reports a Claude plan that ran out as provider.unknown, in Claude's own words, with the time the
// limit resets at their end.
const local=iso=>new Date(iso).toLocaleString(undefined,{weekday:"short",year:"numeric",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});
test("a Claude plan's limit that OpenCode 2 reports as an unknown provider error fails the turn as a usage limit, saying when it resets",async()=>{
  const weekly=await failedWith({type:"provider.unknown",message:"You've hit your weekly limit. Resets at 2026-11-03T05:00:00.000Z."});
  assert.equal(weekly.message,`You've hit your weekly limit. Try the message again once Claude's limit resets, on ${local("2026-11-03T05:00:00.000Z")}.`);
  assert.equal(weekly.usageLimit,true);assert.equal(weekly.resetAt,"2026-11-03T05:00:00.000Z");
  // Without a reset time Claude's words stand as they are.
  const unstated=await failedWith({type:"provider.unknown",message:"You\u2019ve hit your Opus limit"});
  assert.equal(unstated.message,"You\u2019ve hit your Opus limit. Try the message again once Claude's limit resets.");
  assert.equal(unstated.usageLimit,true);assert.equal(unstated.resetAt,undefined);
  // Any other unknown error is no usage limit.
  const other=await failedWith({type:"provider.unknown",message:"You've hit a snag: the model is unavailable"});
  assert.equal(other.message,"You've hit a snag: the model is unavailable");assert.equal(other.usageLimit,undefined);
});

// A retry OpenCode 2 schedules, by its own count (attempt 2 is the first retry), at a time from when it was scheduled. waited: whether
// Trebell waits for it, so its run goes on to succeed once its retry row shows.
async function retriedWith(error,waitMs,{attempt=2,waited=waitMs<=60_000}={}){
  const fake=fakeOpenCode2Client(),updates=[],session=new OpenCode2AgentSession({cwd:"/repo",serverUrl:"http://127.0.0.1:9",loadClient:fake.loadClient,onUpdate:params=>updates.push(params.update)});
  await session.start({});
  try{
    const turn=session.prompt([{type:"text",text:"Hello"}]);
    await eventually(()=>fake.called("session.prompt").length===1);
    const created=Date.now();
    fake.emit({type:"session.retry.scheduled",created,data:{sessionID:"ses_main",assistantMessageID:"msg_a1",attempt,at:created+waitMs,error}});
    if(waited){await eventually(()=>updates.some(update=>update.sessionUpdate==="runtime_error"));fake.emit({type:"session.execution.succeeded",data:{sessionID:"ses_main"}})}
    const ended=await turn.then(result=>result,failure=>failure);
    return {ended,notices:updates.filter(update=>update.sessionUpdate==="runtime_error").map(update=>update.message)};
  }finally{await session.close()}
}

test("an OpenCode 2 retry of a request a usage limit refused, which Trebell will not wait for, ends the turn as a usage limit; a Claude plan's in Claude's words",async()=>{
  const claude=await retriedWith({type:"provider.unknown",message:"You've hit your weekly limit. Resets at 2026-11-03T05:00:00.000Z."},5*3_600_000);
  assert.equal(claude.ended.message,"You've hit your weekly limit. OpenCode would retry opencode/big-pickle only in about 5 hours, so Trebell stopped the turn. Try again later or choose another model.");
  assert.equal(claude.ended.usageLimit,true);assert.equal(claude.ended.resetAt,"2026-11-03T05:00:00.000Z");
  const quota=await retriedWith({type:"provider.quota",status:429,message:"Monthly budget exhausted"},3*3_600_000);
  assert.equal(quota.ended.usageLimit,true);assert.match(quota.ended.message,/^Monthly budget exhausted\. OpenCode would retry opencode\/big-pickle only in about 3 hours/);
  // A retry far away for any other reason ends the turn as before, with no usage limit.
  const overloaded=await retriedWith({type:"provider.unknown",status:529,message:"Overloaded"},3*3_600_000);
  assert.equal(overloaded.ended.usageLimit,undefined);assert.match(overloaded.ended.message,/^Overloaded\. OpenCode would retry/);
  // A retry Trebell waits for says Claude's words too, and the turn goes on.
  const soon=await retriedWith({type:"provider.unknown",message:"You've hit your weekly limit. Resets at 2026-11-03T05:00:00.000Z."},30_000);
  assert.equal(soon.ended.stopReason,"end_turn");
  assert.match(soon.notices[0],/^You've hit your weekly limit\. OpenCode sends the request to opencode\/big-pickle again in \d+ s, as retry 1\.$/);
});

// OpenCode types an ordinary rate limit (HTTP 429) as provider.rate-limit, which Trebell counts as a usage limit, as it counts an
// OpenCode 2 turn that one failed, a Grok Build rate limit and Codex's rateLimitExceeded: so does a retry of one that Trebell stops,
// for the retries' number as for their wait.
test("a retry of an ordinary rate limit that Trebell stops, for the retries' number or their wait, ends the turn as a usage limit",async()=>{
  const rateLimit={type:"provider.rate-limit",status:429,message:"Rate limit exceeded: 60 requests per minute"};
  const tries=await retriedWith(rateLimit,20_000,{attempt:7,waited:false});
  assert.equal(tries.ended.message,"Rate limit exceeded: 60 requests per minute. OpenCode kept retrying opencode/big-pickle (attempt 6), so Trebell stopped the turn. Try again later or choose another model.");
  assert.equal(tries.ended.usageLimit,true);
  const far=await retriedWith(rateLimit,3*60_000);
  assert.match(far.ended.message,/^Rate limit exceeded: 60 requests per minute\. OpenCode would retry opencode\/big-pickle only in about 3 minutes, so Trebell stopped the turn\./);
  assert.equal(far.ended.usageLimit,true);
});

// Claude Code opens its words for a usage limit as the Claude Agent SDK lists them, and OpenCode 2 passes them on as they are; one Claude
// Code gave no words for, OpenCode calls a subscription limit. Each fails the turn as a usage limit: one that resets says when, and the
// organization's usage, which funds or its admin bring back, keeps Claude's words alone.
test("Claude's other words for a usage limit that OpenCode 2 reports fail the turn as a usage limit too, as does a retry of one that Trebell stops",async()=>{
  const reset="2026-11-03T05:00:00.000Z";
  const reached=await failedWith({type:"provider.unknown",message:`You've reached your Opus limit. Resets at ${reset}.`});
  assert.deepEqual([reached.message,reached.usageLimit,reached.resetAt],[`You've reached your Opus limit. Try the message again once Claude's limit resets, on ${local(reset)}.`,true,reset]);
  const extra=await failedWith({type:"provider.unknown",message:"You’re out of extra usage"});
  assert.deepEqual([extra.message,extra.usageLimit],["You’re out of extra usage. Try the message again once Claude's limit resets.",true]);
  const unworded=await failedWith({type:"provider.unknown",message:`Claude Code subscription limit reached (seven day). Resets at ${reset}.`});
  assert.deepEqual([unworded.message,unworded.usageLimit,unworded.resetAt],[`Claude Code subscription limit reached (seven day). Try the message again once Claude's limit resets, on ${local(reset)}.`,true,reset]);
  const org=await failedWith({type:"provider.unknown",message:"Your org is out of usage · add funds to continue"});
  assert.deepEqual([org.message,org.usageLimit,org.resetAt],["Your org is out of usage · add funds to continue.",true,undefined]);
  const retried=await retriedWith({type:"provider.unknown",message:"Your org is out of usage · contact your admin"},5*3_600_000);
  assert.deepEqual([retried.ended.message,retried.ended.usageLimit],["Your org is out of usage · contact your admin. OpenCode would retry opencode/big-pickle only in about 5 hours, so Trebell stopped the turn. Try again later or choose another model.",true]);
});
