import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { plainModelId } from "./claude-notes.mjs";
import { codexApprovalPolicyName } from "./codex-policy-adapter.mjs";

// The access levels a harness will not run at, each with why, in the person's words (docs/ui-spec/04-composer.md COMPOSER-ACCESS-01). The
// person's own settings, a project's or an administrator's can turn a level off, and a turn sent at such a level fails, or runs with fewer
// rights than the picker says.

const NAMES={"read-only":"Read only",supervised:"Supervised",edits:"Auto-accept edits",auto:"Auto",full:"Full access"};

// ---- Claude Code: its settings, as its own SDK reads them (resolveSettings), from every place it takes them
const TURNED_OFF={
  auto:settings=>settings?.disableAutoMode==="disable"||settings?.permissions?.disableAutoMode==="disable",
  full:settings=>settings?.permissions?.disableBypassPermissionsMode==="disable",
};
// Whose settings each place holds, the hardest to change first, which is the one that is named.
const WHOSE={managed:"Your organization's Claude Code settings",flag:"Trebell's own Claude Code settings",project:"This project's Claude Code settings",local:"This project's Claude Code settings",user:"Your Claude Code settings"};
/** resolved: the SDK's answer, {effective, sources: [{source, settings}]}. */
export function claudeAccessLimits(resolved){
  const sources=Array.isArray(resolved?.sources)?resolved.sources:[],limits={};
  for(const [level,off] of Object.entries(TURNED_OFF)){
    const places=sources.filter(entry=>off(entry?.settings)).map(entry=>entry.source),place=Object.keys(WHOSE).find(name=>places.includes(name));
    if(place||off(resolved?.effective))limits[level]=`${WHOSE[place]??"Claude Code's settings"} turn ${NAMES[level]} off.`;
  }
  return limits;
}

const EFFORTS=["low","medium","high","xhigh","max"],EFFORT_NAMES={low:"Low",medium:"Medium",high:"High",xhigh:"Extra high"};
// Whether these settings limit any model's level (maxEffortLevel), which Claude Code would run at the limit without a word.
const limitsEfforts=resolved=>(Array.isArray(resolved?.sources)?resolved.sources:[]).some(({settings})=>settings?.maxEffortLevel||Object.values(settings?.modelSettings??{}).some(model=>model?.maxEffortLevel));
/**
 * The highest level each model runs at, with why, for the models that have a limit: {[id]: {max, why}}. models: the list's rows, {id,
 * resolvedModel}. In one place's settings a model's own limit goes before the general one ("max" lifts it), and of all places the lowest counts.
 */
export function claudeEffortLimits(resolved,models=[]){
  const limits={},places=Object.keys(WHOSE);
  for(const {id,resolvedModel} of models){
    let limit=null;const own=plainModelId(resolvedModel||id);
    for(const {source,settings} of Array.isArray(resolved?.sources)?resolved.sources:[]){
      const named=Object.entries(settings?.modelSettings??{}).find(([name,model])=>model?.maxEffortLevel&&plainModelId(name)===own)?.[1],at=EFFORTS.indexOf(named?.maxEffortLevel??settings?.maxEffortLevel);
      if(at<0||at===EFFORTS.length-1)continue;
      if(!limit||at<limit.at||at===limit.at&&places.indexOf(source)<places.indexOf(limit.source))limit={at,source};
    }
    if(limit)limits[id]={max:EFFORTS[limit.at],why:`${WHOSE[limit.source]??"Claude Code's settings"} stop at ${EFFORT_NAMES[EFFORTS[limit.at]]}.`};
  }
  return limits;
}
/** Both, as a window asks for them. models: reads the list of the profile's models, which only a limit on their levels needs. */
export async function claudeLimits(resolved,models){
  const limits=claudeAccessLimits(resolved);if(!limitsEfforts(resolved))return {limits};
  return {limits,efforts:claudeEffortLimits(resolved,await Promise.resolve().then(models).catch(()=>[]))};
}

// ---- Codex: the rules an organization sets for it (configRequirements/read), where a list names all that is allowed and none allows everything
// What Codex is asked for at each level: a sandbox, an approval policy and who answers (src/codex-policy-adapter.mjs). Supervised and
// Auto-accept edits have a second form, for a Codex that takes no "untrusted". Auto has none without Codex's own reviewer: Trebell's word
// rules would then answer for the person those rules want asked.
const ASKS=[["workspace-write","untrusted","user"],["read-only","on-request","user"]];
const CODEX_FORMS={"read-only":[["read-only","on-request","user"]],supervised:ASKS,edits:ASKS,auto:[["workspace-write","on-request","auto_review"]],full:[["danger-full-access","never","user"]]};
const allows=(list,wanted,nameOf=item=>item)=>!Array.isArray(list)||list.some(item=>nameOf(item)===wanted);
export function codexAccessLimits(requirements){
  const {allowedSandboxModes:sandboxes,allowedApprovalPolicies:policies,allowedApprovalsReviewers:reviewers}=requirements??{};
  const runs=([sandbox,policy,reviewer])=>allows(sandboxes,sandbox)&&allows(policies,policy,codexApprovalPolicyName)&&allows(reviewers,reviewer);
  return Object.fromEntries(Object.entries(CODEX_FORMS).filter(([,forms])=>!forms.some(runs)).map(([level])=>[level,`Your organization's Codex rules turn ${NAMES[level]} off.`]));
}

/**
 * Claude Code's settings for a profile's environment (env) in a folder, as claudeAccessLimits and claudeEffortLimits read them. The SDK reads them where Claude Code does, for the
 * home this server's own environment names; a profile with a home of its own has that home's settings read here instead.
 */
export async function readClaudeSettings({cwd=null,env=process.env,resolveSettings=null}={}){
  const resolve=resolveSettings??(await import("@anthropic-ai/claude-agent-sdk")).resolveSettings,home=String(env.CLAUDE_CONFIG_DIR||""),shares=home===String(process.env.CLAUDE_CONFIG_DIR||"");
  const resolved=await resolve({...(cwd?{cwd}:{}),settingSources:[...(shares?["user"]:[]),...(cwd?["project","local"]:[])]});
  if(shares)return resolved;
  const settings=await readFile(join(home||join(homedir(),".claude"),"settings.json"),"utf8").then(JSON.parse).catch(()=>null);
  return {...resolved,sources:[...(resolved?.sources??[]),{source:"user",settings}]};
}
