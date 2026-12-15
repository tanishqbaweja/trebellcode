import { nativeProviderNetworkFailure } from "./native-agent-loop.mjs";
import { providerFailureKind } from "./provider-failure-words.mjs";

// Trebell Native's turn phases (docs/ui-spec/15-wire.md WIRE-PHASE-01) and its usage after each model call (WIRE-USAGE-01), from what
// its loop reports: each model call it asks for (native.model.requested), each wait before it sends a call again (native.model.retrying)
// and each call's answer (native.model.completed). The relay keeps each running turn's phase and sends the phases and the usage only to
// the windows whose hello switched phases on; a compaction's call is no part of the turn's work.

/**
 * Why Native waits to send a model call again (a retry-wait phase's reason), from its loop's retry event: the provider limiting
 * requests (rate-limit), the network (network), the provider's servers failing (server), or the provider busy, out of reach or
 * answering in any other way the loop sends the call again for (provider). The provider's answer is read as the words a turn ends with
 * read it (providerFailureKind), so a 529 is busy and a 500 a server error.
 */
export function nativeRetryReason(data={}){
  if(data?.rateLimited===true)return "rate-limit";
  if(data?.networkRetry!=null||data?.waitingForNetwork===true)return "network";
  const status=Number(data?.status)||0,kind=providerFailureKind(status,{code:data?.code});
  if(kind==="limited")return "rate-limit";
  if(!status&&nativeProviderNetworkFailure({code:data?.code,message:data?.message}))return "network";
  return kind==="server"?"server":"provider";
}

/**
 * The phase a loop event makes, or null: a model call as the loop asks for it ({kind:"model-call", model, provider, call}, call counting
 * the turn's model calls) or a wait before the loop sends the call again ({kind:"retry-wait", reason, attempt, maxAttempts, retryAtMs}),
 * each starting now. provider: the thread's, for an event that names none.
 */
export function nativeLoopPhase(event,{now,provider=null}={}){
  const data=event?.data||{};
  if(event?.name==="native.model.requested"&&data.compaction!==true){
    const model=String(event.model||""),from=String(event.provider||provider||""),call=Math.trunc(Number(data.modelTurn)||0);
    return model&&from&&call>0?{kind:"model-call",model,provider:from,call,startedAtMs:now}:null;
  }
  if(event?.name==="native.model.retrying"){
    const attempt=Math.trunc(Number(data.attempt)||0),maxAttempts=Math.trunc(Number(data.maxAttempts)||0),delay=Math.max(0,Number(data.delayMs)||0);
    return attempt>0&&maxAttempts>0?{kind:"retry-wait",reason:nativeRetryReason(data),attempt,maxAttempts,retryAtMs:now+delay,startedAtMs:now}:null;
  }
  return null;
}

const COUNTS=Object.freeze(["inputTokens","outputTokens","totalTokens","cachedInputTokens","cacheWriteInputTokens","reasoningOutputTokens"]);
/** The turn's usage so far once one more call answered: each count added as the loop adds a call's usage to its turn's. */
export function addNativeUsage(total,usage={}){
  return Object.fromEntries(COUNTS.map(key=>[key,(Number(total?.[key])||0)+(Number(usage?.[key])||0)]));
}
