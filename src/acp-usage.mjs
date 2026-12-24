import { withRequest } from "./turn-cost.mjs";

// The tokens a harness that speaks the Agent Client Protocol counted for a turn. It says them of each model call as the call ends (ACP's
// token_usage update), or once with the answer to the prompt (ACP's unstable usage, and Grok Build's own _meta.usage). Both count alike: the
// input holds what was read from and written to the cache, and the output the thinking, as Trebell Native's own counts do.

const COUNTS=Object.freeze({
  totalTokens:["totalTokens"],inputTokens:["inputTokens"],outputTokens:["outputTokens"],
  cachedInputTokens:["cachedReadTokens","cacheReadInputTokens"],cacheWriteInputTokens:["cachedWriteTokens","cacheCreationInputTokens"],
  reasoningOutputTokens:["thoughtTokens","reasoningTokens"],
});
const countOf=(usage,names)=>names.map(name=>Number(usage[name])).find(value=>Number.isFinite(value)&&value>0)??0;

/** One count of a harness's in the shape Trebell keeps usage, or null when it counts nothing. */
export function acpTokens(usage){
  if(usage===null||typeof usage!=="object"||Array.isArray(usage))return null;
  const counted=Object.fromEntries(Object.entries(COUNTS).map(([name,names])=>[name,countOf(usage,names)]));
  counted.totalTokens||=counted.inputTokens+counted.outputTokens;
  if(!counted.totalTokens)return null;
  counted.inputTokens||=Math.max(0,counted.totalTokens-counted.outputTokens);
  return counted;
}

const said=answer=>[answer?.usage,answer?._meta?.usage,answer?._meta?.antigravity?.usage,answer?._meta?.antigravity?.turnUsage].find(acpTokens)??null;
/** What a turn took: its model calls together, else what came with its answer; null when the harness said neither. */
export function acpTurnTokens(calls,answer){
  if(calls?.length)return calls.reduce((sum,call)=>Object.fromEntries(Object.keys(COUNTS).map(name=>[name,sum[name]+call[name]])));
  return acpTokens(said(answer));
}
/** Whether a count of a harness's tells what went in from what came out. One number for both does not say what it cost (USAGE-COUNT-01). */
export const acpSplit=usage=>countOf(usage??{},COUNTS.inputTokens)>0||countOf(usage??{},COUNTS.outputTokens)>0;
/** How a turn's tokens tell their price: {split, parts}, its model calls apart by the length of their prompts (withRequest), or null for none. */
export function acpTurnParts(calls,answer){
  if(calls?.length)return {split:calls.every(call=>call.split!==false),parts:calls.reduce((parts,call)=>withRequest(parts,call),null)};
  return {split:acpSplit(said(answer)),parts:null};
}
