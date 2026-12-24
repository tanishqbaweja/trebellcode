import { posix, win32 } from "node:path";
import { shownChanges } from "./changed-lines.mjs";
import { evaluatePolicy, policyPathInside, POLICY_ALLOW, POLICY_CONFIRM, POLICY_REJECT } from "./policy-engine.mjs";

const APPROVAL_METHODS=new Set([
  "item/commandExecution/requestApproval",
  "item/fileChange/requestApproval",
  "item/permissions/requestApproval",
  "applyPatchApproval",
  "execCommandApproval",
]);

function commandText(value){
  if(Array.isArray(value))return value.map(String).join(" ");
  return String(value||"").trim();
}
function approvalKind(method,params={}){
  if(method==="item/fileChange/requestApproval"||method==="applyPatchApproval")return "edit";
  if(method==="item/commandExecution/requestApproval"||method==="execCommandApproval")return params.networkApprovalContext?"network":"execute";
  return "other";
}
function approvalAction(message){
  const params=message?.params||{},method=message?.method||"";
  return commandText(params.command)||String(params.reason||params.path||params.networkApprovalContext?.host||method);
}
function requestedPath(params={}){
  return params.path||params.filePath||params.file_path||params.cwd||null;
}
function networkTarget(params={}){
  const net=params.networkApprovalContext;if(!net)return params.url||null;
  return net.host?(String(net.protocol||"https")+"://"+String(net.host)):null;
}

export function isCodexApprovalRequest(message){return Boolean(message?.method&&Object.prototype.hasOwnProperty.call(message,"id")&&APPROVAL_METHODS.has(message.method))}

// The files a Codex file change touches, each {path, kind (add, delete or update), movePath}: a fileChange item's changes
// ([{path, kind:{type, move_path}, diff}], from its item/started) or a legacy applyPatchApproval's fileChanges ({path: {type, move_path,
// unified_diff or content}}), with the lines it changes as a card shows them (shownChanges). Codex's v2 approval request names no file.
export function codexFileChanges(changes){
  const entries=Array.isArray(changes)?changes.map(change=>[change?.path,change?.kind,change?.diff]):changes&&typeof changes==="object"?Object.entries(changes).map(([path,change])=>[path,change,change?.unified_diff??change?.content]):[];
  const files=entries.filter(([path])=>typeof path==="string"&&path.trim()).map(([path,kind,diff])=>({
    path,kind:String((typeof kind==="string"?kind:kind?.type)||"update").toLowerCase(),movePath:kind&&typeof kind==="object"&&kind.move_path?String(kind.move_path):null,...(typeof diff==="string"&&diff.trim()?{diff}:{}),
  }));
  // Every file goes to the policy; only the first ones have their lines.
  const shown=shownChanges(files);
  return files.map(({diff,...file},index)=>shown[index]??file);
}

// A file as a person knows it: from the workspace when it is inside it, else as Codex named it.
export function workspaceFilePath(workspace,path){
  const root=String(workspace||"").trim(),file=String(path||"");if(!root||!file||!policyPathInside(root,file))return file;
  const api=/^[a-z]:[\\/]/i.test(root)?win32:posix,base=api.resolve(root);
  return api.relative(base,api.resolve(base,file))||file;
}

// files: the files a file change touches (codexFileChanges), each decided on its own, a move's new path too (evaluatePolicy's
// requestedPaths).
export function codexApprovalPolicyDecision(message,{profile="supervised",workspace=null,rules=[],provenance="unknown",files=[]}={}){
  if(!isCodexApprovalRequest(message))return null;
  const params=message.params||{},permissionEscalation=message.method==="item/permissions/requestApproval";
  return evaluatePolicy({
    profile,runtime:"codex",workspace,
    action:approvalAction(message),kind:approvalKind(message.method,params),rawInput:params,
    requestedPath:requestedPath(params),requestedPaths:(Array.isArray(files)?files:[]).flatMap(file=>[file?.path,file?.movePath]),networkTarget:networkTarget(params),
    requestedPermissionEscalation:permissionEscalation,
    provenance:params?._meta?.provenance||params.provenance||provenance,
    externalSideEffect:params?._meta?.externalSideEffect,
    riskLevel:params?._meta?.riskLevel,reversibility:params?._meta?.reversibility,idempotent:params?._meta?.idempotent,
    rules,
  });
}

export function codexApprovalResponse(message,decision){
  const allow=decision===POLICY_ALLOW||decision==="ALLOW"||decision===true;
  const method=message?.method,params=message?.params||{};
  if(method==="item/permissions/requestApproval")return {permissions:allow?(params.permissions||{}):{},scope:"turn"};
  if(method==="applyPatchApproval"||method==="execCommandApproval")return {decision:allow?"approved":{denied:{rejection:"rejected by Trebell policy"}}};
  return {decision:allow?"accept":"decline"};
}

export function resolveCodexApprovalByPolicy(message,context={}){
  const policy=codexApprovalPolicyDecision(message,context);if(!policy||policy.decision===POLICY_CONFIRM)return {handled:false,policy};
  return {handled:true,policy,result:codexApprovalResponse(message,policy.decision)};
}

// Codex's approval policy for Full access. Its "never" also has Codex refuse, before Trebell ever sees them, the prompts that an app,
// an MCP server or Codex's browser puts to the person (MCP elicitations): the browser could not ask to use a new site, and nothing
// said why. This one asks for nothing that "never" does not ask for, and lets those prompts through.
const ASKS_OTHER_THAN_PROMPTS=["sandbox_approval","rules","request_permissions","skill_approval"];
export const CODEX_FULL_ACCESS_APPROVAL_POLICY=Object.freeze({granular:Object.freeze({...Object.fromEntries(ASKS_OTHER_THAN_PROMPTS.map(key=>[key,false])),mcp_elicitations:true})});

// A request to Codex as it goes to Codex: the window and Trebell's own requests (verification, delegation) name Full access by
// "never", which goes as CODEX_FULL_ACCESS_APPROVAL_POLICY.
export function withCodexFullAccessPolicy(message){
  const params=message?.params;
  if(!params||typeof params!=="object"||params.approvalPolicy!=="never")return message;
  return {...message,params:{...params,approvalPolicy:CODEX_FULL_ACCESS_APPROVAL_POLICY}};
}

// Supervised asks before each edit and each command, and Auto-accept edits before each command. Codex's "on-request" does neither: it edits
// the workspace's files and runs commands in its sandbox without a word, and asks only for what the sandbox refuses. Its "untrusted" asks
// for everything but commands it knows only to read, and Trebell then allows the edits Auto-accept edits lets pass
// (codexApprovalPolicyDecision). level: the message's access level. It goes along as Trebell's own param, since "untrusted" alone reads as
// Auto, whose requests Trebell answers by itself.
export function withCodexSupervision(message,level){
  const params=message?.params;
  if(!params||params.approvalPolicy!=="on-request"||!["supervised","edits"].includes(level)||/read/i.test(params.sandboxPolicy?.type||params.sandbox||""))return message;
  return {...message,params:{...params,approvalPolicy:"untrusted",_trebellPermissionMode:level}};
}

// Who answers what Codex asks before a step. Codex can give that to a reviewer model of its own, and does so by itself for some accounts:
// then nobody asks the person, whatever their access level says. So each request that sets how a thread's turns run names who it is, unless
// it names one itself: Codex's reviewer in Auto, whose doubtful steps come to the person (codexDenial), and in every other level the
// person, who is this app. level: the message's access level.
const SETS_REVIEWER=new Set(["thread/start","thread/resume","thread/fork","turn/start"]);
export const codexReviewerFor=level=>level==="auto"?"auto_review":"user";
export function withCodexReviewer(message,level=null){
  if(!SETS_REVIEWER.has(message?.method)||message.params?.approvalsReviewer)return message;
  return {...message,params:{...message.params,approvalsReviewer:codexReviewerFor(level)}};
}
// Auto lets Codex work in the project's folder by itself, as OpenAI has its reviewer work: "on-request" asks for what the sandbox refuses,
// and the sandbox has no network, so that a push, an install or a download is a step that is judged.
export function withCodexAuto(message,level){
  const params=message?.params;if(level!=="auto"||params?.approvalPolicy!=="untrusted")return message;
  return {...message,params:{...params,approvalPolicy:"on-request",...(params.sandboxPolicy?.type==="workspaceWrite"?{sandboxPolicy:{...params.sandboxPolicy,networkAccess:false}}:{}),_trebellPermissionMode:"auto"}};
}

// ---- What an app-server does not take
// OpenAI keeps "untrusted" for projects marked untrusted, so a Codex may refuse it on the wire one day, and an organization's rules can
// leave out that policy or the sandbox that goes with it. What OpenAI names in its place is "on-request" in the read-only sandbox: each edit
// and each command that writes or needs the network still asks, and only commands that read run without a word.
function withoutUntrusted(message){
  const params=message?.params;if(params?.approvalPolicy!=="untrusted")return message;
  return {...message,params:{...params,approvalPolicy:"on-request",...(params.sandbox?{sandbox:"read-only"}:{}),...(params.sandboxPolicy?{sandboxPolicy:{type:"readOnly"}}:{})}};
}
const withoutReviewer=message=>message?.params?.approvalsReviewer==="auto_review"?{...message,params:{...message.params,approvalsReviewer:"user"}}:message;
/**
 * The two settings a Codex can turn down, by app-server (its address). forTarget: a request as that app-server takes it. again: how to ask
 * once more when its answer says that it does not take the request as it was, or null; an answer that names another setting than the one
 * asked for says so too, for the requests after it. reviews: whether Codex's own reviewer judges there in Auto.
 */
export function createCodexRequestForms(){
  const turnedDown={untrusted:new Set(),reviewer:new Set()},note=(kind,url)=>{const known=turnedDown[kind];known.delete(url);known.add(url);if(known.size>200)known.delete(known.values().next().value)};
  const forTarget=(message,{targetUrl})=>{
    const plain=turnedDown.untrusted.has(targetUrl)?withoutUntrusted(message):message;return turnedDown.reviewer.has(targetUrl)?withoutReviewer(plain):plain;
  };
  return {
    forTarget,reviews:targetUrl=>!turnedDown.reviewer.has(targetUrl),
    again(request,answer,{targetUrl}){
      const {approvalPolicy,approvalsReviewer}=request?.params??{},error=answer?.error,result=answer?.result,said=error?`${error.message??""} ${JSON.stringify(error.data??"")}`:"";
      const starts=["thread/start","thread/resume","thread/fork"].includes(request?.method)&&result;
      // It can name the policy by a word of its own, so the setting it speaks of counts too: the other form only asks more.
      if(approvalPolicy==="untrusted"&&(/untrusted|approval[_ ]?polic|sandbox[_ ]?(?:mode|polic)/i.test(said)||starts&&result.approvalPolicy!==undefined&&result.approvalPolicy!=="untrusted"))note("untrusted",targetUrl);
      if(approvalsReviewer==="auto_review"&&(/auto_review|approvals?_?\s?reviewer/i.test(said)||starts&&result.approvalsReviewer!=="auto_review"))note("reviewer",targetUrl);
      if(!error)return null;
      const next=forTarget(request,{targetUrl});return next===request?null:next;
    },
  };
}

// Codex's approval policy by the name Trebell reads an access level from (agentPermissionModeFromStart): a granular policy that asks
// for nothing but those prompts is Full access's "never", and one that asks for more asks as "on-request" does.
export function codexApprovalPolicyName(policy){
  const granular=policy&&typeof policy==="object"?policy.granular:null;
  if(!granular||typeof granular!=="object")return policy;
  return ASKS_OTHER_THAN_PROMPTS.some(key=>granular[key]===true)?"on-request":"never";
}

// Codex asking whether to run one call of an app's or MCP server's tool (a form whose metadata names it an MCP tool call), which
// Full access answers for the person as any other approval: it allows that call once.
export function isCodexToolCallApproval(message){
  const params=message?.params;
  return message?.method==="mcpServer/elicitation/request"&&["form","openai/form","openaiForm"].includes(String(params?.mode||""))&&params?._meta?.codex_approval_kind==="mcp_tool_call";
}
export const CODEX_TOOL_CALL_ALLOWED_ONCE=Object.freeze({action:"accept",content:null,_meta:null});

export { POLICY_ALLOW, POLICY_CONFIRM, POLICY_REJECT };
