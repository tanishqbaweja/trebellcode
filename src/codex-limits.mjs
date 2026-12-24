import { codexErrorVariant } from "./codex-messages.mjs";

// What stands in the way of a Codex turn that failed for want of room or allowance (docs/ui-spec/15-wire.md WIRE-LIMIT-01).

/**
 * What a failed turn's error waits for. "plan": an allowance of the account's plan, which comes back by itself; retries that ran out on HTTP
 * 429 count as one, as Codex says no more of them. "rate" and "busy": too many requests in a short time, or a model with no room, which are
 * over in a moment. null: anything else, a limit on money too (a key's, a project's), which comes back only when somebody raises it.
 */
export function codexPause(error){
  const info=error?.codexErrorInfo,variant=codexErrorVariant(info);
  if(variant==="usageLimitExceeded"||info?.responseTooManyFailedAttempts?.httpStatusCode===429)return "plan";
  return variant==="rateLimitExceeded"?"rate":variant==="serverOverloaded"?"busy":null;
}

/**
 * The allowance that is used up, from Codex's own account of them (account/rateLimits/read): how long its window is, when it comes back,
 * and who could go on sooner by adding credits: the person ("self") or the owner of their workspace ("owner"). Null where Codex names none.
 */
export function codexLimitReached(answer,{now=Date.now()}={}){
  const all=[...Object.values(answer?.rateLimitsByLimitId||{}),...(answer?.rateLimits?[answer.rateLimits]:[])];
  const windows=all.flatMap(limits=>[limits.primary,limits.secondary].filter(Boolean).map(window=>({
    limits,used:Number(window.usedPercent)>=100,windowMins:Number(window.windowDurationMins)||null,resetsAtMs:Number(window.resetsAt)*1000||null,
  })));
  // With two used up, Codex works again once the later one is back.
  const reached=windows.filter(window=>window.used&&!(window.resetsAtMs!==null&&window.resetsAtMs<=now)).sort((a,b)=>(b.resetsAtMs??0)-(a.resetsAtMs??0))[0];
  const limits=reached?.limits??all.find(entry=>entry.rateLimitReachedType);if(!limits)return null;
  const kind=String(limits.rateLimitReachedType||""),{credits}=limits;
  const more=kind.startsWith("workspace_member_")?"owner":kind.startsWith("workspace_owner_")||(credits&&!credits.unlimited&&!credits.hasCredits)?"self":null;
  return {windowMins:reached?.windowMins??null,resetsAtMs:reached?.resetsAtMs??null,more};
}
