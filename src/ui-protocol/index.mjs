import { helloError, helloParams, helloResult } from "./hello.mjs";
import { KNOWN_KIND_MESSAGE } from "./items.mjs";
import { approvalParams, approvalResult, elicitationParams, elicitationResult, serverRequestResolved, toolCallParams, toolCallResult, userInputParams, userInputResult } from "./requests.mjs";
import { initializedParams, initializeParams, initializeResult, notFoundError, rpcAnswer, rpcErrorBody, rpcNotification, rpcRequest } from "./rpc.mjs";
import { agentMessageDelta, commandOutputDelta, forceStopParams, forceStopResult, itemCompleted, itemNotSent, itemReadParams, itemReadResult, itemStarted, reasoningTextDelta, threadCostChanged, threadStatusChanged, tokenUsageUpdated, toolProgress, turnCompleted, turnInterruptParams, turnInterruptResult, turnPhase, turnStarted } from "./stream.mjs";
import { cancelParams, cancelResult, queueChanged, submissionFailed, submissionPhase, submissionReadParams, submissionReadResult, submitParams, submitResult } from "./submit.mjs";
import { itemsListParams, itemsListResult, resumeParams, resumeResult, threadCompacted, threadFeedbackParams, threadFeedbackResult, threadReadParams, threadReadResult, threadSettingsParams, threadSettingsResult, threadSettingsUpdated, threadViewParams, turnChangesUpdated, turnContinueParams, turnContinueResult, turnPlanUpdated, turnRetryUpdated, turnsListParams, turnsListResult } from "./timeline.mjs";
import { harnessChanged } from "./harnesses.mjs";
import { connectionChanged } from "./connections.mjs";
import { jobChangedParams } from "./jobs.mjs";
import { usageChanged } from "./usage.mjs";
import { threadNameSetParams, threadNameSetResult, threadNameUpdated, threadSeenParams, threadSeenResult, threadsChanged, threadsListParams, threadsListResult } from "./feed.mjs";

// The new UI's wire contract, version 1 (docs/ui-spec/15-wire.md): every schema, and each method with the schemas of the messages it
// makes, so a frame can be checked against the contract by its method alone. The new UI's development build checks every frame it gets
// with frameIssues and logs what does not match; its production build loads none of this. The server's tests can check the frames they
// record the same way.

export * from "./about.mjs";
export * from "./coexist.mjs";
export * from "./feed.mjs";
export * from "./harnesses.mjs";
export * from "./connections.mjs";
export * from "./jobs.mjs";
export * from "./hello.mjs";
export * from "./items.mjs";
export * from "./requests.mjs";
export * from "./rpc.mjs";
export * from "./stream.mjs";
export * from "./submit.mjs";
export * from "./timeline.mjs";
export * from "./usage.mjs";

// The window's requests: their params, their answer's result and, where the spec gives one, the error a read answers with.
export const WINDOW_REQUESTS=Object.freeze({
  "initialize":{params:initializeParams,result:initializeResult},
  "trebell/hello":{params:helloParams,result:helloResult,error:helloError},
  "thread/read":{params:threadReadParams,result:threadReadResult},
  "thread/resume":{params:resumeParams,result:resumeResult},
  "trebell/thread/view":{params:threadViewParams,result:resumeResult},
  "thread/turns/list":{params:turnsListParams,result:turnsListResult},
  "thread/items/list":{params:itemsListParams,result:itemsListResult},
  "thread/name/set":{params:threadNameSetParams,result:threadNameSetResult},
  "thread/settings/update":{params:threadSettingsParams,result:threadSettingsResult},
  "trebell/thread/feedback":{params:threadFeedbackParams,result:threadFeedbackResult},
  "trebell/item/read":{params:itemReadParams,result:itemReadResult,error:notFoundError("no-item")},
  "trebell/turn/continue":{params:turnContinueParams,result:turnContinueResult},
  "turn/interrupt":{params:turnInterruptParams,result:turnInterruptResult},
  "turn/forceStop":{params:forceStopParams,result:forceStopResult},
  "trebell/turn/submit":{params:submitParams,result:submitResult},
  "trebell/submission/cancel":{params:cancelParams,result:cancelResult},
  "trebell/submission/read":{params:submissionReadParams,result:submissionReadResult,error:notFoundError("no-submission")},
  "trebell/threads/list":{params:threadsListParams,result:threadsListResult},
  "trebell/thread/seen":{params:threadSeenParams,result:threadSeenResult,error:notFoundError("no-thread")},
});
export const WINDOW_NOTIFICATIONS=Object.freeze({"initialized":initializedParams});
export const SERVER_NOTIFICATIONS=Object.freeze({
  "item/started":itemStarted,
  "item/completed":itemCompleted,
  "item/notSent":itemNotSent,
  "item/agentMessage/delta":agentMessageDelta,
  "item/reasoning/textDelta":reasoningTextDelta,
  "item/commandExecution/outputDelta":commandOutputDelta,
  "item/tool/progress":toolProgress,
  "turn/started":turnStarted,
  "turn/completed":turnCompleted,
  "thread/status/changed":threadStatusChanged,
  "thread/tokenUsage/updated":tokenUsageUpdated,
  "thread/name/updated":threadNameUpdated,
  "thread/settings/updated":threadSettingsUpdated,
  "thread/queue/changed":queueChanged,
  "trebell/turn/phase":turnPhase,
  "trebell/thread/cost":threadCostChanged,
  "trebell/turn/plan":turnPlanUpdated,
  "trebell/turn/retry":turnRetryUpdated,
  "trebell/turn/changes":turnChangesUpdated,
  "thread/compacted":threadCompacted,
  "trebell/submission/phase":submissionPhase,
  "trebell/submission/failed":submissionFailed,
  "trebell/threads/changed":threadsChanged,
  "trebell/harness/changed":harnessChanged,
  "trebell/job/changed":jobChangedParams,
  "trebell/connection/changed":connectionChanged,
  "trebell/usage/changed":usageChanged,
  "serverRequest/resolved":serverRequestResolved,
});
// The server's requests to a window and the window's answers.
export const SERVER_REQUESTS=Object.freeze({
  "item/tool/requestApproval":{params:approvalParams,result:approvalResult},
  "item/tool/requestUserInput":{params:userInputParams,result:userInputResult},
  "mcpServer/elicitation/request":{params:elicitationParams,result:elicitationResult},
  "item/tool/call":{params:toolCallParams,result:toolCallResult},
});

// A union's issue holds each option's issues. The options that say a known kind is checked by its own schema are the unknown-kind
// option refusing a known kind, so the item's own kind's issues are the ones that say what is wrong.
function lines(issues,base){
  const out=[];
  for(const issue of issues){
    const path=[...base,...issue.path];
    if(issue.code==="invalid_union"&&Array.isArray(issue.errors)&&issue.errors.length){
      const options=issue.errors.map(errors=>lines(errors,path)).filter(option=>!option.some(line=>line.endsWith(": "+KNOWN_KIND_MESSAGE)));
      if(options.length){out.push(...options.flat());continue}
    }
    out.push(`${path.join(".")}: ${issue.message}`);
  }
  return out;
}
const issuesOf=(schema,value,at)=>{
  const checked=schema.safeParse(value);
  return checked.success?[]:lines(checked.error.issues,[at]);
};

/**
 * What in one JSON-RPC message does not match the contract, as lines naming the field and the mismatch; none when it matches.
 * from: who sent it, "server" or "window". An answer names no method, so method names the request it answers. A method the contract
 * does not name (a classic frame the new UI does not read) is checked only as a message, as the window ignores it.
 */
export function frameIssues(message,{from,method=null}={}){
  if(from!=="server"&&from!=="window")throw new Error('frameIssues needs from: "server" or "window"');
  if(message===null||typeof message!=="object"||Array.isArray(message))return ["message: a JSON-RPC message is an object"];
  const requests=from==="server"?SERVER_REQUESTS:WINDOW_REQUESTS,answered=from==="server"?WINDOW_REQUESTS:SERVER_REQUESTS;
  const notifications=from==="server"?SERVER_NOTIFICATIONS:WINDOW_NOTIFICATIONS;
  const hasId=Object.hasOwn(message,"id");
  if(typeof message.method==="string"){
    if(hasId){
      const envelope=issuesOf(rpcRequest,message,"message");
      return envelope.length?envelope:requests[message.method]?issuesOf(requests[message.method].params,message.params,"params"):[];
    }
    const envelope=issuesOf(rpcNotification,message,"message");
    return envelope.length?envelope:notifications[message.method]?issuesOf(notifications[message.method],message.params,"params"):[];
  }
  const envelope=issuesOf(rpcAnswer,message,"message");
  if(envelope.length)return envelope;
  const schemas=method?answered[method]:null;
  if(Object.hasOwn(message,"error"))return schemas?.error?issuesOf(schemas.error,message.error,"error"):issuesOf(rpcErrorBody,message.error,"error");
  return schemas?.result?issuesOf(schemas.result,message.result,"result"):[];
}
