import { browserVerificationReceipt } from "./browser-verification-evidence.mjs";
import { buildPullRequestLink, normalizePullRequestIdentity } from "./pr-link-utils.mjs";
import { sharedRuntimeCapabilities } from "./runtime-capabilities.mjs";

// The two thread tools use the same services as their manual actions. Their answers keep the JSON text the classic window
// returned, but neither the current project nor the thread open in any window participates in the call.
const answer=value=>({contentItems:[{type:"inputText",text:JSON.stringify(value)}],success:true});

export async function answerThreadTool(call,{thread,pullRequests,models,linked,delegate}){
  const args=call.arguments||{};
  if(call.namespace==="trebell_source_control"){
    const url=String(args.url||"").trim();if(!url)throw new Error("Pull request URL is required.");
    const identity=normalizePullRequestIdentity({url});if(!identity)throw new Error("Not a pull request URL");
    if(!pullRequests)throw new Error("This Trebell host cannot link pull requests.");
    const workspace={path:thread.cwd,environmentId:thread.providerMeta?.environmentId??null};
    const {detail}=await pullRequests.resolve(identity,{workspace});
    const link=buildPullRequestLink(detail.item,{source:"agent"});
    call.signal?.throwIfAborted();
    const stored=await pullRequests.store(thread.id,link);
    if(stored?.key)linked(stored.key);
    return answer({linked:true,number:link.number,url:link.url});
  }
  const capabilities=sharedRuntimeCapabilities(thread.runtime);
  if(call.name!=="delegate")throw new Error("Unknown Trebell delegation tool: "+call.name);
  if(!capabilities.delegation||!capabilities.dynamicTools)throw new Error("The active runtime cannot invoke Trebell delegation tools.");
  if(args.model){
    const catalog=await models?.(thread.providerMeta?.modelProvider);
    if(!Array.isArray(catalog?.models)||!catalog.models.includes(args.model))throw new Error("Delegation model is not available in the active runtime: "+args.model);
  }
  call.signal?.throwIfAborted();
  const result=await delegate({...args,threadId:thread.id});
  return answer({
    started:true,parentThreadId:result.parentThreadId,threadId:result.thread?.id||null,turnId:result.turnId||null,
    cwd:result.workspace?.cwd||null,branch:result.workspace?.branch||null,isolation:result.spec?.isolation||null,
    permissions:result.spec?.permissions||null,model:result.spec?.model||null,budget:result.spec?.budget||null,
  });
}

// A screenshot has an image and its dimensions, and untrusted browser output has a provenance line. Only the last text
// item carries the result. The receipt, unlike the result the model reads, contains no page content.
export function browserAnswerReceipt(params,answer){
  const success=answer?.success===true;
  let result=null;
  if(success&&Array.isArray(answer.contentItems)){
    const text=answer.contentItems.findLast(item=>item?.type==="inputText")?.text;
    if(text)try{result=JSON.parse(text)}catch{}
  }
  return browserVerificationReceipt({tool:params.tool,callId:params.callId,success,result});
}
