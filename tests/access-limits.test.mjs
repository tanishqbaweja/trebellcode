import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { claudeAccessLimits, codexAccessLimits, readClaudeAccessLimits } from "../src/access-limits.mjs";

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
