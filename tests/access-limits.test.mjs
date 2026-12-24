import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { claudeAccessLimits, claudeEffortLimits, claudeLimits, codexAccessLimits, readClaudeSettings } from "../src/access-limits.mjs";

const readClaudeAccessLimits=async options=>claudeAccessLimits(await readClaudeSettings(options));

const source=(name,settings)=>({source:name,settings}),off={permissions:{disableBypassPermissionsMode:"disable"}},noAuto={disableAutoMode:"disable"};

test("COMPOSER-ACCESS-01: Claude Code's settings turn Full access or Auto off wherever they say so, and the reason names whose settings they are",()=>{
  assert.deepEqual(claudeAccessLimits({effective:{},sources:[source("user",{permissions:{allow:["Read"]}})]}),{});
  assert.deepEqual(claudeAccessLimits({effective:off,sources:[source("user",off)]}),{full:"Your Claude Code settings turn Full access off."});
  assert.deepEqual(claudeAccessLimits({effective:{...off,...noAuto},sources:[source("project",noAuto),source("managed",off)]}),{full:"Your organization's Claude Code settings turn Full access off.",auto:"This project's Claude Code settings turn Auto off."});
  // What an administrator set is named before what the person could change.
  assert.deepEqual(claudeAccessLimits({effective:noAuto,sources:[source("user",noAuto),source("managed",noAuto)]}),{auto:"Your organization's Claude Code settings turn Auto off."});
  assert.deepEqual(claudeAccessLimits({effective:off}),{full:"Claude Code's settings turn Full access off."});
  // Claude Code takes the word for Auto in two places.
  assert.deepEqual(claudeAccessLimits({sources:[source("local",{permissions:noAuto})]}),{auto:"This project's Claude Code settings turn Auto off."});
  for(const nothing of [null,undefined,{},{effective:{permissions:{disableBypassPermissionsMode:"allow"}},sources:[null]}])assert.deepEqual(claudeAccessLimits(nothing),{});
});

test("COMPOSER-ACCESS-01: an organization's Codex rules turn off each level whose sandbox, policy or reviewer they leave out, and no other",()=>{
  const every={allowedSandboxModes:["read-only","workspace-write","danger-full-access"],allowedApprovalPolicies:["untrusted","on-request","never"],allowedApprovalsReviewers:["user","auto_review"]};
  const offs=change=>{const limits=codexAccessLimits({...every,...change});for(const [level,why] of Object.entries(limits))assert.match(why,/^Your organization's Codex rules turn (Read only|Supervised|Auto-accept edits|Auto|Full access) off\.$/,level);return Object.keys(limits)};
  for(const free of [null,undefined,{},{allowedSandboxModes:null,allowedApprovalPolicies:null},every])assert.deepEqual(codexAccessLimits(free),{});
  assert.deepEqual(codexAccessLimits({...every,allowedSandboxModes:["read-only","workspace-write"]}),{full:"Your organization's Codex rules turn Full access off."});
  assert.deepEqual(offs({allowedApprovalPolicies:["untrusted","on-request"]}),["full"]);
  // Full access's own policy, which lets the prompts of apps through, is "never" in all else.
  assert.deepEqual(offs({allowedApprovalPolicies:["on-request",{granular:{sandbox_approval:false,rules:false,mcp_elicitations:true}}]}),[]);
  // Where the person has to be asked, a reviewer model may not answer for them, and where it must review, the person's levels are gone.
  assert.deepEqual(offs({allowedApprovalsReviewers:["user"]}),["auto"]);assert.deepEqual(offs({allowedApprovalsReviewers:["auto_review"]}),["read-only","supervised","edits","full"]);
  // Supervised goes on without "untrusted", and without a sandbox that writes, in the read-only one that asks.
  assert.deepEqual(offs({allowedApprovalPolicies:["on-request"]}),["full"]);assert.deepEqual(offs({allowedSandboxModes:["read-only"]}),["auto","full"]);
  assert.deepEqual(offs({allowedApprovalPolicies:["never"]}),["read-only","supervised","edits","auto"]);
});

test("COMPOSER-ACCESS-01: Claude Code's settings are read by its own SDK for the project the thread works in, and from the profile's own home where it has one",async t=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-access-limits-"));t.after(()=>rm(root,{recursive:true,force:true}));
  const project=join(root,"repo"),home=join(root,"claude-home");await mkdir(join(project,".claude"),{recursive:true});await mkdir(home);
  await writeFile(join(project,".claude","settings.json"),JSON.stringify(off));await writeFile(join(home,"settings.json"),JSON.stringify(noAuto));
  const full="This project's Claude Code settings turn Full access off.",auto="Your Claude Code settings turn Auto off.",{CLAUDE_CONFIG_DIR:_,...env}=process.env;
  assert.deepEqual(await readClaudeAccessLimits({cwd:project,env}),{full});assert.deepEqual(await readClaudeAccessLimits({cwd:null,env}),{},"no folder has no project settings");
  assert.deepEqual(await readClaudeAccessLimits({cwd:project,env:{...env,CLAUDE_CONFIG_DIR:home}}),{full,auto});
  const asked=[];await readClaudeAccessLimits({cwd:project,env:{...env,CLAUDE_CONFIG_DIR:home},resolveSettings:async options=>{asked.push(options);return {effective:{},sources:[]}}});
  assert.deepEqual(asked,[{cwd:project,settingSources:["project","local"]}],"another profile's home is never read for this one");
});

test("COMPOSER-EFFORT-01 e: Claude Code's settings limit a model's level, a model's own limit before the general one in one place and the lowest of all places, and the reason names whose it is",async()=>{
  const models=[{id:"opus",resolvedModel:"claude-opus-5-5"},{id:"claude-sonnet-5"},{id:"haiku",resolvedModel:"us.anthropic.claude-haiku-4-5-20251001-v1:0"}],limited=(...sources)=>claudeEffortLimits({sources},models);
  assert.deepEqual(limited(source("managed",{maxEffortLevel:"high"})),Object.fromEntries(models.map(({id})=>[id,{max:"high",why:"Your organization's Claude Code settings stop at High."}])));
  // In one place a model's own word goes first, and "max" lifts the general one. Of two places the lower counts, the harder to change named.
  assert.deepEqual(limited(source("user",{maxEffortLevel:"medium",modelSettings:{"claude-opus-5-5":{maxEffortLevel:"max"},"claude-haiku-4-5":{maxEffortLevel:"low"}}})),{"claude-sonnet-5":{max:"medium",why:"Your Claude Code settings stop at Medium."},haiku:{max:"low",why:"Your Claude Code settings stop at Low."}});
  assert.deepEqual(limited(source("user",{maxEffortLevel:"xhigh"}),source("managed",{maxEffortLevel:"xhigh"}),source("project",{modelSettings:{"claude-opus-5-5":{maxEffortLevel:"high"}}}))["opus"],{max:"high",why:"This project's Claude Code settings stop at High."});
  assert.equal(limited(source("user",{maxEffortLevel:"xhigh"}),source("managed",{maxEffortLevel:"xhigh"})).opus.why,"Your organization's Claude Code settings stop at Extra high.");
  for(const nothing of [{},{sources:[source("user",{effortLevel:"low"}),source("user",{maxEffortLevel:"max"}),source("user",{maxEffortLevel:"ultra"})]}])assert.deepEqual(claudeEffortLimits(nothing,models),{});
  // The models are read only where a level is limited, and a list that cannot be read limits none.
  let reads=0;const list=async()=>{reads++;return models},capped={sources:[source("user",{maxEffortLevel:"low",...off})]};
  assert.deepEqual([await claudeLimits({sources:[source("user",off)]},list),reads],[{limits:{full:"Your Claude Code settings turn Full access off."}},0]);
  const both=await claudeLimits(capped,list);assert.deepEqual([Object.keys(both.limits),Object.keys(both.efforts),reads],[["full"],["opus","claude-sonnet-5","haiku"],1]);assert.deepEqual((await claudeLimits(capped,async()=>{throw new Error("no list")})).efforts,{});
});
