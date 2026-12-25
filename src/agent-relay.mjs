import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { open, readFile, stat } from "node:fs/promises";
import { basename, extname } from "node:path";
import { WebSocketServer } from "ws";
import { AcpAgentSession } from "./acp-agent-session.mjs";
import { acpRuntimeTempRoot } from "./acp-runtime-temp.mjs";
import { withProbeAdvice } from "./agent-runtime-manager.mjs";
import { fileUri } from "./file-uri.mjs";
import { isHarnessSessionLost } from "./harness-session-lost.mjs";
import { isSessionRefusal } from "./session-refusal.mjs";
import { threadHistoryHandoff } from "./thread-history-handoff.mjs";
import { TEXT_SEGMENT, classicAnswer, classicFrame, isFinalTextSegment, isNativeReasoning, lastNativeReasoningNumber, lastTextSegmentNumber, nativeReasoningId, replyHeldBySegment, segmentsAnswer, segmentsFrame, storedTextSegment, textSegmentId, threadWithSegments, threadWithoutTextSegments, turnWithSegments, turnWithoutTextSegments } from "./text-segments.mjs";
import { compactionsOfTurns, createThreadCompactions } from "./thread-compactions.mjs";
import { diffChanges } from "./turn-changes.mjs";
import { stepChanges } from "./step-changes.mjs";
import { createPictureStore, picturesOf } from "./tool-pictures.mjs";
import { runtimeHarnessLabel } from "./runtime-instructions.mjs";
import { OpenCodeAgentSession, remapOpenCodeTurns } from "./opencode-agent-session.mjs";
import { OpenCode2AgentSession } from "./opencode2-agent-session.mjs";
import { remoteEnvironmentImage, unreadableAttachment, withPromptAudioPath, withPromptImagePath, withPromptTextPath } from "./prompt-attachments.mjs";
import { attachmentLine, attachmentName } from "./attachment-line.mjs";
import { extractedDocumentText } from "./document-text.mjs";
import { NativeAttachedFiles } from "./native-attached-files.mjs";
import { ClaudeAgentSession, claudeTurnUsageRows } from "./claude-agent-session.mjs";
import { MUSE_COMPACTION_STOPPED, MuseAgentSession } from "./muse-agent-session.mjs";
import { NOT_APPROVED_TEXT } from "./muse-rows.mjs";
import { NativeAgentSession, nativeCompactionMessage, nativeContextReading, nativeMessagesFromThread } from "./native-agent-session.mjs";
import { addNativeUsage, nativeLoopPhase } from "./native-turn-phases.mjs";
import { harnessBilling } from "./harness-auth.mjs";
import { createThreadCosts } from "./thread-costs.mjs";
import { partsOf, withRequest } from "./turn-cost.mjs";
import { createNativeBuiltins, safeWorkspacePath } from "./native-builtins.mjs";
import { LIVE_TOOL_OUTPUT_LIMIT, nativeRun, withoutNativeCommandOutput } from "./native-command-output.mjs";
import { nativeProjectReadNeedsNoApproval, nativeReadTool } from "./native-read-approval.mjs";
import { NativeBackgroundProcessManager, highestProcessHandle } from "./native-background-processes.mjs";
import { createNativeSourceControl } from "./native-source-control.mjs";
import { NativeMcpBroker } from "./native-mcp-broker.mjs";
import { createNativeToolExecutor } from "./native-tool-executor.mjs";
import { nativeSystemPrompt } from "./native-system-prompt.mjs";
import { attachNativePromptProvenance } from "./native-request-metrics.mjs";
import { NATIVE_COMPACTION, nativeModelSettings, nativePolicyContext, nativePromptBudgets, nativeSessionSettings, nativeToolNamespaceOptions } from "./native-configuration.mjs";
import { configuredReasoningEffort } from "./model-reasoning-effort.mjs";
import { plainProviderFailure, providerWaitNotice, providerWaitWords } from "./provider-failure-words.mjs";
import { configuredModelServiceTier } from "./model-service-tier.mjs";
import { discoverRepositoryCapabilities, exposedToolNamed, platformDynamicToolNamespaces } from "./platform-tool-catalog.mjs";
import { acpMcpServersForSession, claudeMcpServersForSession, nativeMcpServersForSession } from "./mcp-registry.mjs";
import { createRemoteContextIo } from "./context-engine.mjs";
import { withWorkingContext } from "./working-context-envelope.mjs";
import { createClaudeRepositoryMcp } from "./claude-repository-tools.mjs";
import { mergeAcpMcpServers, repositoryMcpProcessConfig } from "./repository-mcp-process.mjs";
import { addressElsewhere, withoutItem } from "./session-servers.mjs";
import { enrichGoal, goalAdditionalContext, goalBudgetGate, normalizeGoal } from "./goal-state.mjs";
import { continuityAdditionalContext, continuityContextValue, continuitySnapshot, normalizeContinuityNotes } from "./continuity-state.mjs";
import { verificationRepairAttempt, verificationRepairChainState, verificationRepairContext, verificationRepairPrompt, verificationRepairState } from "./verification-repair.mjs";
import { verificationContinuationAttempt, verificationContinuationChainState, verificationContinuationContext, verificationContinuationPrompt, verificationContinuationRefusal, verificationContinuationState } from "./verification-continuation.mjs";
import { verificationAutomationAttempt, verificationAutomationChainState } from "./verification-automation.mjs";
import { normalizeBrowserVerificationReceipt } from "./browser-verification-evidence.mjs";
import { delegationContextValue, delegationGoalPatch, delegationPolicies } from "./delegation-state.mjs";
import { executeDelegation } from "./delegation-executor.mjs";
import { normalizePermissionMode, notAllowedWords } from "./permission-policy.mjs";
import { evaluatePolicy, normalizePolicyProfile, POLICY_ALLOW, POLICY_CONFIRM, POLICY_REJECT } from "./policy-engine.mjs";
import { changesOfCall, filesOfCall } from "./tool-subject.mjs";
import { approvalCard, withPresentText } from "./approval-card.mjs";
import { refusalOf } from "./refusal-note.mjs";
import { sharedRuntimeCapabilities } from "./runtime-capabilities.mjs";
import { redactReplyText, redactSecretText, stableReplyPrefix } from "./secret-redactor.mjs";
import { answerNotTaken, askedQuestions, storedQuestion } from "./asked-questions.mjs";
import { ClaudeRecordMarks } from "./claude-record-marks.mjs";
import { claudeOutside, claudeSessions } from "./claude-sessions.mjs";
import { distinctNames } from "./choice-names.mjs";
import { pictureType } from "./picture-type.mjs";
import { SETTLED_ITEM_STATUSES } from "./item-status.mjs";
import { keptPlanSteps } from "./turn-plan.mjs";
import { providerFeatureEnabled } from "./provider-capabilities.mjs";
import { MODEL_PROVIDERS, normalizeProviderId } from "./provider-manager.mjs";
import { isRetiredModelProvider, isRetiredProviderModel, migrateLegacyNativeThread } from "./legacy-provider-migration.mjs";
import { NativeToolOutputStore } from "./native-tool-output-store.mjs";
// APPROVAL_CUT_OFF: what a call waiting on its approval is answered when the relay closes (Trebell stops or restarts): it never ran,
// and its row says so.
import { APPROVAL_CUT_OFF, APPROVAL_SESSION_CLOSED, APPROVAL_STOPPED, approvalHarnessEnded, cutOffCall, cutOffTurn, notRunCall, threadTitleFromText, turnWithCutOffCallsStopped } from "./agent-thread-store.mjs";
import { compareSectionOrder, sectionMovePlacement, sectionRanks, threadSectionId, withSectionPlace } from "./thread-section-order.mjs";
import { trebellHome } from "./paths.mjs";
import { userResponseTimeout } from "./user-response-timeout.mjs";
import { CARRY_ON_PROMPT, RESTART_CONTINUATION_PROMPT } from "./restart-continuation.mjs";
import { developerTextWithout, threadStartWithout } from "./tool-switches.mjs";
import { AGENT_SOCKET_FEATURES, answerHello, timelineRead, timelineTurnStatus, windowFrame } from "./window-hello.mjs";
import { windowRequests } from "./window-requests.mjs";
import { threadViewParams } from "./ui-protocol/timeline.mjs";
import { answerThreadTool, browserAnswerReceipt } from "./native-thread-tools.mjs";
import { harnessSendList } from "./relay-thread-view.mjs";
import { harnessProfile } from "./harness-profile.mjs";
import { SUBMISSION_KEEP_MS, createTurnSubmissions, harnessSendCheck, isSubmitMethod, threadEnvironmentId as resolveThreadEnvironment } from "./turn-submit.mjs";
import { PENDING_ORDER, createThreadFeed } from "./thread-feed.mjs";
import { ThreadFeedMarks } from "./thread-feed-marks.mjs";
import { dirname, join, resolve as resolvePath } from "node:path";

const IMAGE_MIME={".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".gif":"image/gif",".webp":"image/webp",".bmp":"image/bmp"};
const TOOL_WRITE_MS=500;
// How many harness turns the relay remembers the Trebell turn of (harnessTurnId).
const HARNESS_TURN_LIMIT=1000;
// The code of a message the relay refuses before it reaches the harness, which the window says was not sent, keeping its draft, as
// for a send that failed: a steer in a mode Muse Code's host cannot take while Muse writes its report there. It is Trebell's own,
// outside the JSON-RPC range of the harnesses' codes, which the relay passes on (Muse Code's own run from -32001 to -32057).
const MESSAGE_NOT_SENT=-31000;
// A request that would end what a harness still does in the background waits for the person's word: the same request with endWork. The
// error's data names the work (backgroundWork).
const ENDS_BACKGROUND_WORK=-31001;
const EXPANDABLE_NATIVE_TOOL_NAMESPACES=new Set(["trebell_process","trebell_browser","trebell_computer","trebell_source_control","trebell_delegate"]);
const RETIRED_NATIVE_TOOL_NAMESPACES=new Set(["trebell_device"]);
// ACP harnesses, OpenCode and Muse Code run processes per thread; reopening one of their threads does not start them (see
// thread/resume).
const LAZY_SESSION_RUNTIMES=new Set(["cursor","grok","antigravity","opencode","muse"]);
// The GUI opts in only the relay sessions whose live and resumed views have been checked together. Native supplies
// its own segments, and Codex uses its own socket. A bare relay keeps its original stream unless its caller opts in.
export { RELAY_THREAD_OWNERS as GUI_RELAY_TEXT_SEGMENTS } from "./relay-thread-view.mjs";
// The tool kinds whose work ends with the call. A harness that ran any other (a command, a subagent, an MCP tool, a call of no kind)
// may have left it running past its turn: a dev server or a watcher, or a Grok background task that answers in a wake turn of its own.
const SETTLED_TOOL_KINDS=new Set(["read","edit","delete","move","search","fetch","switch_mode"]);
function expandableNativeToolNamespaces(values=[]){
  const requested=[...new Set((Array.isArray(values)?values:[]).map(value=>String(value||"").trim()).filter(Boolean))];
  const active=requested.filter(name=>!RETIRED_NATIVE_TOOL_NAMESPACES.has(name));
  const unsupported=active.find(name=>!EXPANDABLE_NATIVE_TOOL_NAMESPACES.has(name));if(unsupported)throw new Error("Unsupported dynamic tool namespace: "+unsupported);
  return active;
}
function agentProviderIdentity(thread){return thread?.runtime==="native"?(thread?.providerMeta?.modelProvider||null):(thread?.providerMeta?.runtimeInstanceId||thread?.runtimeInstanceId||null)}

function textOfInput(input=[]){return input.filter(item=>item?.type==="text").map(item=>item.text||"").join("\n")}
// The files a message went with (an image, audio, a file), which its stored message keeps after its text as Codex keeps a message's
// input: a thread opened again names them under the message, as its bubble did when it was sent. Only text reaches the model from
// a stored message (native-agent-session itemText), so what the model reads of a thread is as before.
const FILE_INPUTS=new Set(["localImage","localAudio","mention"]);
// The view a turn's plan takes its place from: that of a window that reads segments, the only one that shows it (WIRE-PLAN-01).
const PLAN_READER=Object.freeze({hello:{features:new Set(["timeline","segments"])}});
// The updates of a harness at work on a turn (its reply, its thinking, its tool calls, its plan), unlike those about its session.
const TURN_WORK_UPDATES=new Set(["agent_message_chunk","agent_thought_chunk","tool_call","tool_call_update","plan"]);
// A Native session's text segments (NativeAgentSession streamSegments): only windows whose hello switched segments on get them.
const NATIVE_SEGMENT_UPDATES=new Set(["agent_message_segment_delta","agent_message_segment_end","agent_message_segment_superseded"]);
// A Native session's reasoning (NativeAgentSession streamReasoning): only windows whose hello switched segments on get it too.
const NATIVE_REASONING_UPDATES=new Set(["agent_reasoning_delta","agent_reasoning_end"]);
// What a window whose hello switched phases on is not sent: the rows of Native's waits and of a Stop the turn has not answered, which
// the turn's phases stand in for (WIRE-PHASE-01, WIRE-PHASE-02).
const notToPhaseWindows=hello=>hello.features.has("phases")?null:undefined;
// The phases of a Stop: once the server takes one, the turn reads stopping until it ends.
const STOP_PHASES=new Set(["stopping","stop-unanswered"]);
// What a window whose hello switched segments on is not sent: the draft and reset frames and the reply item a Native turn's segments
// stand in for (windowFrame's shape).
const notToSegmentWindows=hello=>hello.features.has("segments")?null:undefined;
// A delta in the form a window whose hello switched streamIdentity on gets it: with its item's id and the offset its text starts at
// (WIRE-STREAM-01, WIRE-STREAM-02), made once for every such window. Every other window gets the delta as it is (windowFrame's shape),
// so a classic window and a window that takes the timeline alone get no offset they did not get before (WIRE-HELLO-01 c).
function toIdentityWindows(method,params){let frame=null;return hello=>hello.features.has("streamIdentity")?(frame??={method,params}):undefined}
// A command's output delta in that form: it starts where the output it follows on from ends (agentToolLifecycle's outputOffset).
const outputIdentity=(threadId,turnId,itemId,{outputDelta,outputOffset})=>toIdentityWindows("item/commandExecution/outputDelta",{threadId,turnId,itemId,offset:outputOffset,delta:outputDelta});
// The requests that wait on the person (an approval card, a question, a form), unlike an app tool call the window runs for the harness.
const PERSON_REQUESTS=new Set(["item/tool/requestApproval","item/tool/requestUserInput","mcpServer/elicitation/request"]);
// What each of those waits on the person for, as the thread feed's record says it (docs/ui-spec/15-wire.md WIRE-FEED-03's pending).
const PENDING_KINDS=Object.freeze({"item/tool/requestApproval":"approval","item/tool/requestUserInput":"question","mcpServer/elicitation/request":"form"});
// The frames whose news changes a thread's record in the thread feed (WIRE-FEED-02): its turn's start and end, its status, its start, its
// name, its profile, its archive and return from it, its delete, a rewind, which takes turns away and so can change its last turn, and a
// compaction or more tools for Trebell Native, whose writes move the thread's activity as the classic's list shows it.
const FEED_FRAMES=new Set(["turn/started","turn/completed","thread/status/changed","thread/started","thread/name/updated","thread/runtimeInstance/updated","thread/archived","thread/unarchived","thread/deleted","thread/reverted","thread/compacted","thread/tools/updated"]);
function fileInputs(input=[]){return (Array.isArray(input)?input:[]).filter(item=>FILE_INPUTS.has(item?.type)&&item.path).map(item=>({type:item.type,...(item.name?{name:String(item.name)}:{}),path:String(item.path)}))}
// The first message names the thread. An attachment alone shows its display name, never its saved folder or upload prefix.
export function agentThreadTitleSeed(input=[],text=textOfInput(Array.isArray(input)?input:[])){
  const message=threadTitleFromText(text);if(message)return message;
  const items=Array.isArray(input)?input:[],image=items.find(item=>item?.type==="localImage"||item?.type==="image");
  const file=image||items.find(item=>FILE_INPUTS.has(item?.type)&&item.path),path=file?.path||file?.name;
  if(!path)return null;
  const name=redactSecretText(attachmentName(path)).trim();
  return name?threadTitleFromText((image?"Image: ":"File: ")+name):null;
}
// Text a harness writes after a tool call starts a new paragraph; without the
// break a turn's text ran together (the live tour's Cursor reply "…report the output.```" met the command output's code fence).
export function agentTextAfterToolCall(session,text){
  if(!text||!session)return text;
  const before=String(session.__assistant||""),resumes=Boolean(session.__assistantBreak)&&Boolean(before.trim())&&!/\n\s*$/.test(before)&&!/^\s*\n/.test(text);
  session.__assistantBreak=false;
  return resumes?"\n\n"+text:text;
}
export function agentPermissionModeFromStart(params={}){
  if(params.permissionProfile)return normalizePermissionMode(params.permissionProfile);
  const sandboxType=String(params.sandboxPolicy?.type||params.sandbox||"").toLowerCase();
  if(sandboxType==="readonly"||sandboxType==="read-only")return "read-only";
  if(sandboxType==="dangerfullaccess"||sandboxType==="danger-full-access"){
    if(params.approvalPolicy==="never")return "full";
    if(params.approvalPolicy==="untrusted")return "auto";
    return "supervised";
  }
  if(sandboxType==="workspacewrite"||sandboxType==="workspace-write"){
    if(params.approvalPolicy==="untrusted"||params.approvalPolicy==="never")return "auto";
    return "supervised";
  }
  if(params.approvalPolicy==="never"||params.approvalPolicy==="untrusted")return "auto";
  return "supervised";
}
export function agentPermissionProfilePatch(params={}){
  const hasPolicy=Object.prototype.hasOwnProperty.call(params,"permissionProfile")
    ||Object.prototype.hasOwnProperty.call(params,"approvalPolicy")
    ||Object.prototype.hasOwnProperty.call(params,"sandbox")
    ||Object.prototype.hasOwnProperty.call(params,"sandboxPolicy");
  return hasPolicy?{permissionProfile:agentPermissionModeFromStart(params)}:{};
}
// The approval card's text: the harness's own prompt for the request (Claude's), else its tool title.
export function agentApprovalReason(params={}){
  return String(params?.prompt||"").trim()||String(params?.toolCall?.title||"").trim()||"Agent requests permission";
}
function stableJson(value){
  if(Array.isArray(value))return "["+value.map(stableJson).join(",")+"]";
  if(value&&typeof value==="object")return "{"+Object.keys(value).filter(key=>value[key]!==undefined).sort().map(key=>JSON.stringify(key)+":"+stableJson(value[key])).join(",")+"}";
  return JSON.stringify(value??null);
}
function nativeToolArguments(call={},authorization={}){
  const source=authorization?.arguments&&typeof authorization.arguments==="object"?authorization.arguments:call?.arguments;
  if(source&&typeof source==="object"&&!Array.isArray(source))return source;
  if(typeof source==="string"){try{const parsed=JSON.parse(source);if(parsed&&typeof parsed==="object"&&!Array.isArray(parsed))return parsed}catch{}}
  return {};
}
const PRESENT_TEXT_BYTES=512*1024;
const NATIVE_GRANT_BOUNDS=new Set(["timeout_ms","max_output_bytes"]);
// "Allow session" approves a Trebell Native action and the same action again for the rest of its session, as Codex's
// approved_for_session remembers the exact command: the tool and its arguments, without the output and time bounds.
export function nativeApprovalGrantKey(call={},authorization={}){
  const args=Object.fromEntries(Object.entries(nativeToolArguments(call,authorization)).filter(([key])=>!NATIVE_GRANT_BOUNDS.has(key)));
  return `${call?.namespace||""}/${call?.name||""} ${stableJson(args)}`;
}
// Why a Trebell Native call's access level asks before it runs, in the person's words: a rule of theirs by its own reason, else the
// access level by its name (the composer's) and what it asks about.
const NATIVE_ASKS={
  supervised:"Supervised asks before each step other than reading this project's files.",
  "workspace-write":"Auto-accept edits asks before each step other than reading or editing this project's files.",
};
// Why Auto stopped at a step it did not take for a routine one (evaluatePolicy's why, a sentence of its own).
const autoAsks=why=>`Auto asks first. ${why}`;
function nativeApprovalWhy(authorization={}){
  if(authorization?.rule)return String(authorization.rule.reason||"").trim()&&authorization.reason!=="Matched an explicit user policy rule."?String(authorization.rule.reason).trim():"A rule in your settings asks before this.";
  if(authorization?.reason==="Permission escalation requires explicit confirmation.")return "It asks for more access than this task has.";
  return authorization?.why?autoAsks(authorization.why):NATIVE_ASKS[normalizePolicyProfile(authorization?.profile)]||"This access level asks before this.";
}
const cut=(value,limit=400)=>{const line=String(value??"").trim();return line.length>limit?line.slice(0,limit-3)+"...":line};
const typed=(args,where)=>typeof args.text==="string"&&args.text?`Type "${cut(args.text,160)}" ${where}`:`Type ${where}`;
// An MCP server's name as the person gave it, else its namespace without Trebell's mcp_ prefix.
const mcpServer=(namespace,definition=null)=>cut(definition?.rawDefinition?.serverName||String(namespace||"").replace(/^mcp_/,"")||"an MCP server",80);
// Each Trebell Native tool a card can ask about: its card's title and the action it names, from the call's arguments. A command
// is shown under the line as it runs. A tool not listed here (an app's or another server's) is named by its own name.
const NATIVE_CARD_TOOLS={
  "trebell_output/inspect":["Output read needs approval",args=>args.query?`Search an earlier step's output for ${cut(args.query,160)}`:"Read more of an earlier step's output"],
  "trebell_process/status":["Command needs approval",()=>"Check on a command running in the background"],
  "trebell_browser/back":["Browser action needs approval",()=>"Go back a page in the browser"],
  "trebell_browser/forward":["Browser action needs approval",()=>"Go forward a page in the browser"],
  "trebell_browser/snapshot":["Browser read needs approval",()=>"Read the page open in the browser"],
  "trebell_browser/screenshot":["Browser read needs approval",()=>"Take a screenshot of the page open in the browser"],
  "trebell_browser/runtime":["Browser read needs approval",()=>"Read the errors of the page open in the browser"],
  "trebell_browser/set_viewport":["Browser action needs approval",args=>Number.isInteger(args.width)&&Number.isInteger(args.height)?`Resize the page in the browser to ${args.width} by ${args.height}`:"Resize the page in the browser"],
  "trebell_computer/screenshot":["Screen capture needs approval",()=>"Take a screenshot of your screen"],
  "trebell_computer/move":["Computer control needs approval",()=>"Move the mouse pointer"],
  "trebell_computer/click":["Computer control needs approval",()=>"Click on your screen"],
  "trebell_computer/scroll":["Computer control needs approval",()=>"Scroll on your screen"],
  "trebell_computer/type":["Computer control needs approval",args=>typed(args,"on your computer")],
  "trebell_computer/key":["Computer control needs approval",args=>args.key?`Press ${cut(args.key,60)} on your computer`:"Press a key on your computer"],
  "trebell_source_control/status":["Git read needs approval",()=>"Read the project's Git status"],
  "trebell_mcp/discover":["Tool search needs approval",args=>args.query?`Search your MCP servers for a tool: ${cut(args.query,160)}`:"Search your MCP servers for a tool"],
  "trebell_mcp/discover_resources":["Tool search needs approval",args=>args.query?`Search your MCP servers for: ${cut(args.query,160)}`:"List what your MCP servers offer"],
  "trebell_mcp/read_resource":["Tool needs approval",args=>`Read ${cut(args.uri)} from ${mcpServer(args.namespace)}`],
  "trebell_workspace/write_file":["File write needs approval",args=>`Write ${cut(args.path)}`],
  "trebell_workspace/replace_text":["File edit needs approval",args=>`Edit ${cut(args.path)}`],
  "trebell_workspace/read_file":["File read needs approval",args=>`Read ${cut(args.path)}`],
  "trebell_workspace/list":["File read needs approval",args=>`List ${["",".","./"].includes(cut(args.path))?"the project folder":cut(args.path)}`],
  "trebell_repo/read_source":["File read needs approval",args=>`Read ${cut(args.path)}`],
  "trebell_terminal/run":["Command needs approval",()=>"Run this command"],
  "trebell_process/start":["Command needs approval",()=>"Start this command in the background"],
  "trebell_process/stop":["Command needs approval",()=>"Stop a command running in the background"],
  "trebell_browser/open":["Browser action needs approval",args=>`Open ${cut(args.url)} in the browser`],
  "trebell_browser/click":["Browser action needs approval",()=>"Click on the page in the browser"],
  "trebell_browser/type":["Browser action needs approval",args=>typed(args,"into the page in the browser")],
  "trebell_browser/reload":["Browser action needs approval",()=>"Reload the page in the browser"],
  "trebell_source_control/init":["Git change needs approval",()=>"Set up Git in this project"],
  "trebell_source_control/branch_create":["Git change needs approval",args=>`Create the branch ${cut(args.name)}`],
  "trebell_source_control/branch_switch":["Git change needs approval",args=>`Switch to the branch ${cut(args.name)}`],
  "trebell_source_control/commit_all":["Git change needs approval",args=>`Commit all changes: ${cut(String(args.message||"").split(/\r?\n/)[0],160)}`],
  "trebell_source_control/fetch":["Git change needs approval",()=>"Fetch from the remote"],
  "trebell_source_control/pull_ff":["Git change needs approval",()=>"Bring in the new commits of this branch's upstream"],
  "trebell_source_control/push":["Git change needs approval",()=>"Push the current branch"],
  "trebell_source_control/link_pull_request":["Git change needs approval",args=>`Link the pull request ${cut(args.url)}`],
  "trebell_delegate/delegate":["Delegated task needs approval",args=>`Start a delegated task: ${cut(String(args.task||"").split(/\r?\n/)[0],160)}`],
};
// The approval card of a Trebell Native call: its title, the line under it (the action and what it acts on, then why it asks), the
// command it would run, and what the desktop notification says is asked. A tool's or a policy's own names are never shown.
export function nativeApprovalCard(call={},authorization={}){
  const args=nativeToolArguments(call,authorization),why=nativeApprovalWhy(authorization);
  const quote=part=>/[\s"]/.test(part)||!part?JSON.stringify(part):part;
  const commandLine=typeof args.command==="string"&&args.command.trim()?[args.command.trim(),...(Array.isArray(args.args)?args.args.map(String):[])].map(quote).join(" "):"";
  const namespace=String(call?.namespace||""),known=NATIVE_CARD_TOOLS[`${namespace}/${call?.name||""}`],definition=authorization?.definition||null;
  let command=commandLine,action;
  const sent=value=>{if(command)return;let shown="";try{shown=JSON.stringify(value??{},null,2)??""}catch{}if(shown&&shown!=="{}")command=shown};
  const words=name=>String(name||"tool").replace(/_/g," ");
  if(known)action=known[1](args);
  else if(namespace==="trebell_mcp"&&call?.name==="call"){
    // An MCP server's tool called through Trebell's MCP tools: by its name and its server's, with what it is sent shown as sent.
    action=`Use ${cut(words(args.name),80)} from ${mcpServer(args.namespace)}`;sent(args.arguments);
  }else if(namespace==="trebell_repo"){
    // One of Trebell's own looks at the project's code (its map, its tests, its Git history): what it looks at, not its name.
    const target=typeof args.path==="string"&&args.path.trim()?` in ${cut(args.path)}`:typeof args.query==="string"&&args.query.trim()?` for ${cut(args.query,160)}`:"";
    action=`Look through this project's code${target}`;
  }else{
    // An app's or another server's tool: by its name, and its server's, with what it is sent shown as sent.
    const name=definition?.rawDefinition?.toolName||call?.name,server=namespace.startsWith("trebell_")?"":mcpServer(namespace,definition);
    action=`Use ${cut(words(name),80)}${server?` from ${server}`:""}`;sent(args);
  }
  const title=known?.[0]||(namespace==="trebell_repo"?"Project read needs approval":"Tool needs approval");
  // A plain run's command under the line is what it asks; any other command tool says what it does with it (in the background).
  const plainRun=command&&known&&`${namespace}/${call?.name||""}`==="trebell_terminal/run";
  return {title,reason:plainRun?why:`${action}. ${why}`,...(command?{command}:{}),notice:command&&known?`${action}: ${commandLine?cut(commandLine,160):""}`.replace(/: $/,""):action};
}
// A turn the person sends continues a thread only on the harness that owns it. A client that still shows another harness's thread
// after a switch sends this harness's model with it, which the owning harness cannot run and must not save as the thread's model
// (a started thread stays locked to its harness, and the server's record of it stays authoritative).
export function agentTurnOwnerError(thread,activeRuntime){
  const owner=String(thread?.runtime||""),active=String(activeRuntime||"");
  if(!owner||!active||owner===active)return null;
  const label=runtimeHarnessLabel(owner);
  return Object.assign(new Error(`This chat belongs to ${label}, not ${runtimeHarnessLabel(active)}. Open it from the sidebar to continue it in ${label}.`),{code:-32602});
}
export function agentPermissionPolicyDecision(thread,request={},settings={}){
  const params=request?.params||{},toolCall=params.toolCall||{},policy=params.policy||toolCall.policy||{};
  return evaluatePolicy({
    profile:thread?.providerMeta?.permissionProfile||"supervised",
    runtime:thread?.runtime||null,workspace:thread?.cwd||null,
    action:toolCall.title||params.title||request?.method||"Agent tool",
    kind:toolCall.kind||params.kind||params.permissionType||"other",asks:policy.asks||null,
    rawInput:toolCall.rawInput||params.rawInput||{},
    requestedPath:policy.requestedPath||params.path||null,requestedPaths:filesOfCall(toolCall),networkTarget:policy.networkTarget||params.url||null,
    externalSideEffect:policy.externalSideEffect??policy.externalSideEffects,
    riskLevel:policy.riskLevel||policy.risk,reversibility:policy.reversibility,idempotent:policy.idempotent,
    provenance:policy.provenance||params.provenance||"unknown",
    requestedPermissionEscalation:Boolean(policy.requestedPermissionEscalation),
    environmentType:thread?.providerMeta?.environmentType||null,environmentIsolated:Boolean(thread?.providerMeta?.environmentIsolated),
    rules:Array.isArray(settings?.policyRules)?settings.policyRules:[],
  });
}

// The type of a picture that is saved under another one's ending, or null for any other file.
const PICTURE_HEAD=32;
async function wronglyNamedPicture(path){
  const named=IMAGE_MIME[extname(String(path||"")).toLowerCase()];if(!named)return null;
  const file=await open(path).catch(()=>null);if(!file)return null;
  try{const {buffer,bytesRead}=await file.read(Buffer.alloc(PICTURE_HEAD),0,PICTURE_HEAD,0),type=pictureType(buffer.subarray(0,bytesRead));return type!==named?type:null}
  catch{return null}finally{await file.close()}
}
// remote: the thread runs in a remote environment, where the composer keeps its attachments. home: Trebell's home, whose attachments
// folder keeps the text extracted from an attached document. native: for Trebell Native, which names a picture by its ending; every other
// harness is given what it is.
async function acpPrompt(input=[],{remote=false,home=null,native=false}={}){
  const out=[];
  for(const item of input){
    if(item?.type==="text")out.push({type:"text",text:String(item.text||"")});
    else if(item?.type==="localImage"){
      const mime=IMAGE_MIME[extname(String(item.path||"")).toLowerCase()]||"image/png";
      // An image of a thread in a remote environment is on the remote host, which this machine cannot read; one whose saved file is gone
      // is refused by its name, not with Node's bare error.
      if(remote)throw remoteEnvironmentImage(item.path);
      const data=await readFile(item.path).catch(error=>{throw unreadableAttachment("image",item.path,error)});
      // OpenCode 2 reads an attached image from its saved file, which the part keeps out of what the other harnesses are sent.
      out.push(withPromptImagePath({type:"image",mimeType:native?mime:pictureType(data)||mime,data:data.toString("base64")},item.path));
    }else if(item?.type==="mention"){
      // A Word, Excel or other document's link keeps the file its text was extracted to, for each harness to name with it. Attaching
      // the file and the composer's check of the message before it goes extract it,
      // so the relay only looks for that text, and the turn never waits on a second extraction (Trebell
      // Native's prompt names none). A remote environment's file is on its host.
      const type=remote||native?null:await wronglyNamedPicture(item.path),link={type:"resource_link",uri:fileUri(item.path),name:String(item.name||item.path||"file"),...(type?{mimeType:type}:{})};
      out.push(remote?link:withPromptTextPath(link,await extractedDocumentText(item.path,{home})));
    }else if(item?.type==="localAudio"){
      // Audio is named by its path in a line of its own (attachment-line.mjs), and the harness opens it with its own tools. The line
      // keeps the file for Antigravity's session, which adds the audio after it when Antigravity takes audio.
      const path=String(item.path||"");
      out.push(withPromptAudioPath({type:"text",text:attachmentLine("audio",basename(path),path)},path));
    }
  }
  return out;
}

// Every harness gets its working context fenced the same way (working-context-envelope.mjs), Trebell Native on every provider.
// parts: the message's own parts when they are built already (turn/start reads a message's files before its turn exists).
export async function contextualAgentPrompt(input=[],additionalContext={},{parts=null,remote=false,home=null,native=false}={}){
  const prompt=parts||await acpPrompt(input,{remote,home,native});
  for(const item of prompt)attachNativePromptProvenance(item,{kind:"user_input"});
  return withWorkingContext(prompt,Object.entries(additionalContext||{}));
}

// A tool's locations and a plan's entries are lists of objects; an entry that is not one (null, a string) is left out, not the update.
const acpEntries=list=>(Array.isArray(list)?list:[]).filter(entry=>entry&&typeof entry==="object"&&!Array.isArray(entry));
// pictures: those of the call's answer, as the thread keeps them (tool-pictures.mjs).
function acpToolItem(update,newId=randomUUID){
  const item=callItem(update,newId);return update.pictures?.length?{...item,pictures:update.pictures}:item;
}
function callItem(update,newId){
  const id=String(update.toolCallId||newId()),locations=acpEntries(update.locations);
  // A call ACP calls pending has not started yet (its input still streams, it waits on its approval, or a Muse Code workflow's agent is
  // only scheduled): its row reads pending, as a plan's step that has not started does. One still pending when its turn completed did
  // not run; one its turn was stopped or failed with ends stopped (the relay's finishTurn), as a harness may run a call it calls pending.
  const status=update.status==="completed"?"completed":update.status==="failed"?"failed":update.status==="pending"?"pending":"inProgress";
  if(update.namespace)return {type:"dynamicToolCall",id,namespace:String(update.namespace),tool:String(update.tool||update.title||update.kind||"tool"),arguments:update.rawInput??{},status,contentItems:update.content||null,success:update.status==="completed"?true:update.status==="failed"?false:null,durationMs:null,locations,rawOutput:update.rawOutput};
  // ACP sessions merge each tool update into the tool's last state and normalize its output (acp-tool-state.mjs): aggregatedOutput and
  // exitCode for commands, changes with paths and text for diffs.
  if(update.kind==="execute")return {type:"commandExecution",id,command:update.title||"Command",cwd:"",processId:null,source:"agent",status,commandActions:[],aggregatedOutput:typeof update.rawOutput==="string"?update.rawOutput:typeof update.aggregatedOutput==="string"?update.aggregatedOutput:null,exitCode:Number.isInteger(update.exitCode)?update.exitCode:null,durationMs:null,rawInput:update.rawInput,locations,
    // The harness shortened what the command printed, and this file holds all of it.
    ...(update.outputCut===true?{outputCut:true}:{}),...(typeof update.logPath==="string"&&update.logPath?{logPath:update.logPath}:{})};
  if(update.kind==="edit"||update.kind==="delete"||update.kind==="move"){
    const changes=Array.isArray(update.changes)&&update.changes.length?update.changes:locations.map(location=>({path:location.path||location.uri||"",kind:update.kind}));
    // A file change whose locations were all left out names no file: it shows as the call it is, by its title.
    if(changes.length||update.locations==null||(Array.isArray(update.locations)&&!update.locations.length))return {type:"fileChange",id,status,changes,rawInput:update.rawInput,rawOutput:update.rawOutput};
  }
  return {type:"dynamicToolCall",id,namespace:"agent",tool:update.title||update.kind||"tool",arguments:update.rawInput??{},status,contentItems:update.content||null,success:update.status==="completed"?true:update.status==="failed"?false:null,durationMs:null,locations,rawOutput:update.rawOutput};
}

// A Native call a rule of the person's refused: its result gives the rule's own reason, which its row then says (notAllowed), as
// it says the access level's. Only a refused call whose reason Trebell does not word itself looks the rules up (rules: a function).
export function nativeRuleRefusal(update={},rules=()=>[]){
  const output=update?.rawOutput&&typeof update.rawOutput==="object"?update.rawOutput:null,namespace=String(update?.namespace||"");
  if(!namespace||namespace==="agent"||update.status!=="failed"||output?.success!==false||output.decision!=="REJECT"||notAllowedWords(output.error))return update;
  const said=String(output.error||"").trim(),list=said?rules():null;
  const refused=Array.isArray(list)&&list.some(rule=>String(rule?.reason||"").trim()===said&&/^(?:reject|deny)$/i.test(String(rule?.effect||rule?.decision||"").trim()));
  return refused?{...update,notAllowed:said}:update;
}
// The ids a refused request's call goes by: its call (toolCallId) and, where the harness's rows go by another id, its item (itemId:
// Muse Code's). The refusal is kept under each, for the call's row to find it.
export function refusalCallIds(toolCall={}){
  return [...new Set([toolCall?.toolCallId,toolCall?.itemId].filter(Boolean).map(String))];
}
// The name an ACP harness goes by in what Trebell says of it, or "" for a runtime that is none of them.
const ACP_HARNESS_NAMES={opencode:"OpenCode",cursor:"Cursor",grok:"Grok Build",antigravity:"Antigravity",muse:"Muse Code"};
const acpHarnessName=runtime=>Object.prototype.hasOwnProperty.call(ACP_HARNESS_NAMES,runtime)?ACP_HARNESS_NAMES[runtime]:"";
// Why Trebell's policy refused an ACP harness's request, in the person's words: a rule of theirs by its own reason, else the access
// level's (notAllowedWords).
export function policyRefusalWords(policy={}){
  if(policy?.rule){const own=String(policy.rule.reason||"").trim();return own||"a rule in your settings does not allow it."}
  return notAllowedWords(policy?.reason);
}
// A harness's call that did not run because it was not allowed (refusal: declined or notAllowed, with what its row says), or null.
// Declined: Muse Code's call whose approval Trebell declined (its row says declined), and a Native call whose card was declined or
// left unanswered (its result says confirmationRequired). Not allowed: a call its access level refused unasked (notAllowedWords): a
// Native call of any tool (an MCP server's too: its update names its namespace) by the reason in its result, an ACP harness's by
// the refusal its session or the relay gave its request (notAllowed: why, in the person's words). A Native refusal for any other
// reason (input the tool does not take, a tool this thread does not have) is a failure of the call, and keeps failing. Either reads
// so on its row, not as a failed step, and its turn's card does not count it as failed.
const declinedText=note=>note?`${NOT_APPROVED_TEXT} You said: ${note}`:NOT_APPROVED_TEXT;
export function agentToolRefusal(update={},item={}){
  if(item.status!=="failed")return null;
  const output=update.rawOutput&&typeof update.rawOutput==="object"?update.rawOutput:null;
  if(typeof update.notAllowed==="string"&&update.notAllowed)return {status:"notAllowed",text:"Not run: "+update.notAllowed};
  if(update.declined===true)return {status:"declined",text:declinedText(update.refusalNote)};
  const namespace=String(update.namespace||"");
  if(!namespace||namespace==="agent"||output?.success!==false)return null;
  if(output.confirmationRequired===true)return {status:"declined",text:NOT_APPROVED_TEXT};
  const plain=output.decision==="REJECT"?notAllowedWords(output.error):null;
  return plain?{status:"notAllowed",text:"Not run: "+plain}:null;
}

export function agentToolLifecycle(update,previousOutput="",{newId=randomUUID}={}){
  const item=acpToolItem(update,newId);
  // A call that was not allowed says so (agentToolRefusal), from its item on, live and in the thread's history.
  const refusal=agentToolRefusal(update,item);if(refusal)item.refusal=refusal;
  // Work its harness follows past the end of the turn that started it (a Muse Code workflow, subagent or command in the background)
  // says so on its item: the window keeps its row as it is when that turn ends, for the work's own later updates to settle.
  if(update.runsPastTurn===true)item.runsPastTurn=true;
  // A harness's tool whose output is text to read as it is (an OpenCode read's lines, a question's answers) says so on its item, whose
  // row then opens to that text instead of the item's JSON.
  if(update.textOutput===true&&item.type==="dynamicToolCall")item.textOutput=true;
  const terminal=item.status==="completed"||item.status==="failed";
  const text=item.type==="commandExecution"&&typeof item.aggregatedOutput==="string"?item.aggregatedOutput:"";
  return {item,terminal,...commandOutputChange(text,previousOutput)};
}

// An append starts where the last display ended, in UTF-16 code units. A replacement has no delta: progress gives the
// window the new output whole and the next piece counts from it (WIRE-STREAM-02).
function commandOutputChange(text,previousOutput){
  const output=text.slice(0,LIVE_TOOL_OUTPUT_LIMIT),previous=String(previousOutput||"").slice(0,LIVE_TOOL_OUTPUT_LIMIT);
  const outputDelta=output.startsWith(previous)?output.slice(previous.length):"";
  return {output,outputDelta,outputOffset:output.length-outputDelta.length};
}

function planSteps(update){return acpEntries(update.entries||update.plan).map(entry=>({step:entry.content||entry.step||entry.text||"Plan step",status:entry.status==="in_progress"?"inProgress":entry.status||"pending",priority:entry.priority||null}))}
export function acpPlanEvent(update={}){
  const type=String(update.sessionUpdate||"");
  if(type==="plan_removed")return {planId:update.planId||null,plan:[]};
  if(type==="plan")return {planId:update.planId||null,plan:planSteps(update)};
  if(type==="plan_update"){
    const content=update.plan||{};
    if(content.type==="items")return {planId:content.planId||null,plan:planSteps(content)};
    if(content.type==="markdown")return {planId:content.planId||null,plan:[{step:String(content.content||"Plan updated"),status:"pending",format:"markdown"}]};
    if(content.type==="file")return {planId:content.planId||null,plan:[{step:"Plan file · "+String(content.uri||"unknown"),status:"pending",format:"file",uri:content.uri||null}]};
    return {planId:content.planId||update.planId||null,plan:planSteps(content)};
  }
  return null;
}

// How many retries of its requests a turn keeps (WIRE-RETRY-01), the latest ones.
const TURN_RETRIES=50;

function usageFromPromptResult(result,fallback=null,now=()=>Date.now()){
  const openCode=result?.raw?.info?.tokens;
  if(openCode){
    const input=Number(openCode.input||0),output=Number(openCode.output||0),reasoning=Number(openCode.reasoning||0),cached=Number(openCode.cache?.read||0),cacheWrite=Number(openCode.cache?.write||0);
    return {usage:{totalTokens:Number(openCode.total)||(input+output+reasoning+cached+cacheWrite),inputTokens:input,cachedInputTokens:cached,cacheWriteInputTokens:cacheWrite,outputTokens:output,reasoningOutputTokens:reasoning},cost:result.raw?.info?.cost!=null?{amount:Number(result.raw.info.cost),currency:"USD"}:null,at:now()};
  }
  const native=result?.raw?.usage;
  if(native&&(Object.prototype.hasOwnProperty.call(native,"inputTokens")||Object.prototype.hasOwnProperty.call(native,"outputTokens")||Object.prototype.hasOwnProperty.call(native,"totalTokens"))){
    const input=Number(native.inputTokens||0),output=Number(native.outputTokens||0),cached=Number(native.cachedInputTokens||0),cacheWrite=Number(native.cacheWriteInputTokens||0),reasoning=Number(native.reasoningOutputTokens||0);
    // A harness that speaks the protocol names a cost in an update of its own, never with its answer's tokens.
    return {usage:{totalTokens:Number(native.totalTokens)||(input+output+reasoning),inputTokens:input,cachedInputTokens:cached,cacheWriteInputTokens:cacheWrite,outputTokens:output,reasoningOutputTokens:reasoning},cost:fallback?.cost??null,at:now(),parts:result.raw.parts??null,split:result.raw.split!==false};
  }
  const claude=result?.raw?.usage;
  if(claude){
    const input=Number(claude.input_tokens||0),output=Number(claude.output_tokens||0),cached=Number(claude.cache_read_input_tokens||0),cacheWrite=Number(claude.cache_creation_input_tokens||0);
    return {usage:{totalTokens:input+output+cached+cacheWrite,inputTokens:input,cachedInputTokens:cached,cacheWriteInputTokens:cacheWrite,outputTokens:output,reasoningOutputTokens:0},cost:result.raw?.total_cost_usd!=null?{amount:Number(result.raw.total_cost_usd),currency:"USD"}:null,at:now()};
  }
  return fallback;
}

// The step a turn's repository context makes (the window's "Trebell context" row, by the same id and words): only when the message
// went with it (its additionalContext holds the repository's evidence or instructions) and it added something. packet: the one the
// window put on the thread for the message (thread meta trebellContext).
export function trebellContextItem(additionalContext,packet){
  const sent=additionalContext&&typeof additionalContext==="object"&&(additionalContext["trebell.repo_evidence"]||additionalContext["trebell.repo_instructions"]);
  if(!sent||!packet?.id)return null;
  const files=Array.isArray(packet.items)?packet.items.length:0,tokens=Math.max(0,Number(packet.tokenEstimate)||0);
  if(!files&&!tokens)return null;
  return {type:"context",id:"context-"+packet.id,status:"completed",title:`Trebell context · ${files} file${files===1?"":"s"} · ~${tokens} tokens`,files,tokens};
}

// The model a turn ran on, from a result's per-model totals (Claude Code's modelUsage), which count from the start of the harness's
// process: the model whose cost, else tokens, grew most since the session's last result (session.__modelUsage). A process that started
// over (a total went down, or a model is gone) counts from zero. Null when the result has none, or nothing grew.
export function turnModelFromUsage(session,modelUsage){
  if(!session||!modelUsage||typeof modelUsage!=="object"||Array.isArray(modelUsage))return null;
  const before=session.__modelUsage||{},now={};
  for(const [model,entry] of Object.entries(modelUsage))now[model]={cost:Number(entry?.costUSD)||0,tokens:["inputTokens","outputTokens","cacheReadInputTokens","cacheCreationInputTokens"].reduce((sum,key)=>sum+(Number(entry?.[key])||0),0)};
  const restarted=Object.keys(before).some(model=>!now[model]||now[model].cost<before[model].cost||now[model].tokens<before[model].tokens);
  session.__modelUsage=now;
  let best=null;
  for(const [model,{cost,tokens}] of Object.entries(now)){
    const was=restarted?{cost:0,tokens:0}:before[model]||{cost:0,tokens:0},grew={model,cost:cost-was.cost,tokens:tokens-was.tokens};
    if((grew.cost>0||grew.tokens>0)&&(!best||grew.cost>best.cost||(grew.cost===best.cost&&grew.tokens>best.tokens)))best=grew;
  }
  return best?.model||null;
}

function threadItemEntries(thread,turnId=null){
  const data=[];
  for(const turn of thread?.turns||[]){
    if(turnId&&turn.id!==turnId)continue;
    for(const item of turn.items||[])data.push({turnId:turn.id,item});
  }
  return data;
}

function turnCursor(turn){
  if(!turn?.id)return null;
  return "agent-turn-v1:"+Buffer.from(String(turn.id),"utf8").toString("base64url");
}

function parseTurnCursor(cursor){
  const raw=String(cursor||"");if(!raw.startsWith("agent-turn-v1:"))return null;
  try{const id=Buffer.from(raw.slice("agent-turn-v1:".length),"base64url").toString("utf8");return id||null}catch{return null}
}

function turnWithItemsView(turn,itemsView="summary"){
  const view=String(itemsView||"summary");
  if(view==="full")return {...turn,items:[...(turn.items||[])],itemsView:"full"};
  if(view==="notLoaded")return {...turn,items:[],itemsView:"notLoaded"};
  // The turn's last answer: its reply item, or, for a window that reads segments, the final segment that holds the reply in its place.
  const items=turn.items||[];const users=items.filter(item=>item?.type==="userMessage");const agents=items.filter(item=>item?.type==="agentMessage"||isFinalTextSegment(item));
  return {...turn,items:[...users,...(agents.length?[agents.at(-1)]:[])],itemsView:"summary"};
}

function agentSearchText(item){
  if(item?.type==="userMessage"){
    if(typeof item.text==="string")return item.text;
    return (item.content||[]).filter(part=>part?.type==="text"&&typeof part.text==="string").map(part=>part.text).join("");
  }
  if(item?.type==="agentMessage"&&typeof item.text==="string")return item.text.replace(/\s+/g," ").trim();
  return "";
}

function literalRanges(text,needle){
  const lowerNeedle=String(needle||"").toLowerCase();if(!lowerNeedle)return [];
  let lowered="";const spans=[];let originalOffset=0;
  for(const character of String(text||"")){
    const lower=character.toLowerCase(),lowerStart=lowered.length;lowered+=lower;
    spans.push({lowerStart,lowerEnd:lowered.length,originalStart:originalOffset,originalEnd:originalOffset+character.length});
    originalOffset+=character.length;
  }
  const ranges=[];let from=0;
  while(from<=lowered.length-lowerNeedle.length){
    const start=lowered.indexOf(lowerNeedle,from);if(start<0)break;const end=start+lowerNeedle.length;
    const first=spans.find(span=>span.lowerEnd>start),last=[...spans].reverse().find(span=>span.lowerStart<end);
    if(first&&last)ranges.push({start:first.originalStart,end:last.originalEnd});
    from=start+Math.max(1,lowerNeedle.length);
  }
  return ranges;
}

function snippetForRange(text,range){
  const before=48,after=96;let start=Math.max(0,range.start-before),end=Math.min(text.length,range.end+after);
  if(start>0&&/[\uDC00-\uDFFF]/.test(text[start]))start--;
  if(end<text.length&&/[\uD800-\uDBFF]/.test(text[end-1]))end++;
  const leading=start>0,trailing=end<text.length,prefix=leading?"... ":"",suffix=trailing?" ...":"";
  return {snippet:prefix+text.slice(start,end)+suffix,snippetMatchRange:{start:prefix.length+range.start-start,end:prefix.length+range.end-start}};
}

function searchCursor({threadId,searchTerm,turnId,itemId,matchStart}){
  const payload={threadId:String(threadId),searchTerm:String(searchTerm),turnId:String(turnId),itemId:String(itemId),matchStart:Number(matchStart)||0};
  return "agent-search-v1:"+Buffer.from(JSON.stringify(payload),"utf8").toString("base64url");
}

function parseSearchCursor(cursor){
  const raw=String(cursor||"");if(!raw.startsWith("agent-search-v1:"))return null;
  try{return JSON.parse(Buffer.from(raw.slice("agent-search-v1:".length),"base64url").toString("utf8"))}catch{return null}
}

function threadListSignature(params={}){
  const cwd=Array.isArray(params.cwd)?params.cwd.map(String):params.cwd==null?null:String(params.cwd);
  return JSON.stringify({
    archived:params.archived===true,
    cwd,
    section:Object.prototype.hasOwnProperty.call(params,"sectionId")?(params.sectionId??null):"__all__",
    searchTerm:String(params.searchTerm||""),
    sortKey:String(params.sortKey||"created_at"),
    sortDirection:String(params.sortDirection||"desc"),
  });
}

function threadListCursor(thread,signature){
  if(!thread?.id)return null;
  return "agent-thread-v1:"+Buffer.from(JSON.stringify({id:String(thread.id),signature}),"utf8").toString("base64url");
}

function parseThreadListCursor(cursor){
  const raw=String(cursor||"");if(!raw.startsWith("agent-thread-v1:"))return null;
  try{return JSON.parse(Buffer.from(raw.slice("agent-thread-v1:".length),"base64url").toString("utf8"))}catch{return null}
}

export function paginateAgentThreads(threads=[],params={}){
  const archived=params.archived===true;let data=(threads||[]).filter(thread=>Boolean(thread?.archived)===archived);
  const cwdFilters=(Array.isArray(params.cwd)?params.cwd:[params.cwd]).filter(value=>value!=null&&String(value)!=="").map(String);
  if(cwdFilters.length)data=data.filter(thread=>cwdFilters.includes(String(thread?.cwd||"")));
  if(Object.prototype.hasOwnProperty.call(params,"sectionId")){
    const sectionId=params.sectionId==null||params.sectionId===""?null:String(params.sectionId);
    data=data.filter(thread=>threadSectionId(thread)===sectionId);
  }
  const term=String(params.searchTerm||"").trim().toLowerCase();
  if(term)data=data.filter(thread=>String(thread?.name||thread?.preview||"").toLowerCase().includes(term));
  const sortKey=String(params.sortKey||"created_at"),direction=String(params.sortDirection||"desc").toLowerCase()==="asc"?1:-1;
  const sortValue=thread=>sortKey==="created_at"?Number(thread?.createdAt||0):Number(thread?.updatedAt||thread?.createdAt||0);
  // section_position ascending is a section's order from the top, as Codex sorts it.
  if(sortKey==="section_position")data.sort((left,right)=>compareSectionOrder(left,right)*direction);
  else data.sort((left,right)=>{const delta=sortValue(left)-sortValue(right);if(delta)return delta*direction;return String(left?.id||"").localeCompare(String(right?.id||""))*direction});
  const signature=threadListSignature(params);let start=0;
  if(params.cursor){
    const anchor=parseThreadListCursor(params.cursor);
    if(!anchor||anchor.signature!==signature)throw Object.assign(new Error("Invalid thread list cursor"),{code:-32602});
    start=data.findIndex(thread=>String(thread.id)===String(anchor.id));if(start<0)throw Object.assign(new Error("Thread list cursor no longer exists"),{code:-32602});
  }
  const pageSize=Math.max(1,Math.min(200,Number(params.limit)||100)),next=data[start+pageSize]||null;let selected=data.slice(start,start+pageSize);
  // Every listed thread says where it sits in its section and whether a person put it there (Codex's listing says neither).
  if(!archived){const ranks=sectionRanks(threads);selected=selected.map(thread=>withSectionPlace(thread,ranks))}
  return {data:selected,nextCursor:next?threadListCursor(next,signature):null,backwardsCursor:selected.length?threadListCursor(selected[0],signature):null};
}

function searchThreadSnippet(thread,term){
  const title=String(thread?.name||thread?.preview||"");const titleRanges=literalRanges(title,term);
  if(titleRanges.length)return snippetForRange(title,titleRanges[0]).snippet;
  for(const turn of thread?.turns||[]){
    const items=turn.items||[],finalAgent=[...items].reverse().find(item=>item?.type==="agentMessage")||null;
    for(const item of items){
      if(item?.type!=="userMessage"&&item!==finalAgent)continue;
      const text=agentSearchText(item),ranges=literalRanges(text,term);if(ranges.length)return snippetForRange(text,ranges[0]).snippet;
    }
  }
  return null;
}

function threadSearchPageCursor(thread,signature){
  if(!thread?.id)return null;
  return "agent-thread-search-v1:"+Buffer.from(JSON.stringify({id:String(thread.id),signature}),"utf8").toString("base64url");
}

function parseThreadSearchPageCursor(cursor){
  const raw=String(cursor||"");if(!raw.startsWith("agent-thread-search-v1:"))return null;
  try{return JSON.parse(Buffer.from(raw.slice("agent-thread-search-v1:".length),"base64url").toString("utf8"))}catch{return null}
}

// ranks: every listed thread's place in its section (sectionRanks over all the runtime's threads), which a found thread carries as
// thread/list gives it, so a thread found beyond the sidebar's first page can still be moved.
export function searchAgentThreads(threads=[],params={},{ranks=null}={}){
  const term=String(params.searchTerm||"").trim();if(!term)throw Object.assign(new Error("thread/search requires a non-empty searchTerm"),{code:-32602});
  const archived=params.archived===true,sortKey=String(params.sortKey||"created_at"),direction=String(params.sortDirection||"desc").toLowerCase()==="asc"?1:-1;
  const matches=(threads||[]).filter(thread=>Boolean(thread?.archived)===archived).map(thread=>({thread,snippet:searchThreadSnippet(thread,term)})).filter(item=>item.snippet);
  const sortValue=item=>sortKey==="created_at"?Number(item.thread?.createdAt||0):Number(item.thread?.updatedAt||item.thread?.createdAt||0);
  matches.sort((left,right)=>{const delta=sortValue(left)-sortValue(right);if(delta)return delta*direction;return String(left.thread?.id||"").localeCompare(String(right.thread?.id||""))*direction});
  const signature=JSON.stringify({term,archived,sortKey,sortDirection:String(params.sortDirection||"desc")});let start=0;
  if(params.cursor){
    const anchor=parseThreadSearchPageCursor(params.cursor);
    if(!anchor||anchor.signature!==signature)throw Object.assign(new Error("Invalid thread search cursor"),{code:-32602});
    start=matches.findIndex(item=>String(item.thread.id)===String(anchor.id));if(start<0)throw Object.assign(new Error("Thread search cursor no longer exists"),{code:-32602});
  }
  const pageSize=Math.max(1,Math.min(200,Number(params.limit)||50)),selected=matches.slice(start,start+pageSize),next=matches[start+pageSize]||null;
  return {
    data:selected.map(item=>({thread:{...(ranks&&!archived?withSectionPlace(item.thread,ranks):item.thread),turns:[],historyMode:"paginated"},snippet:item.snippet})),
    nextCursor:next?threadSearchPageCursor(next.thread,signature):null,
    backwardsCursor:selected.length?threadSearchPageCursor(selected[0].thread,signature):null,
  };
}

export function searchAgentThreadOccurrences(thread,{threadId=thread?.id,searchTerm="",cursor=null,limit=50}={}){
  const term=String(searchTerm||"");if(!term.trim())throw Object.assign(new Error("thread/searchOccurrences requires a non-empty searchTerm"),{code:-32602});
  const occurrences=[];
  for(const turn of thread?.turns||[]){
    const items=turn.items||[],finalAgent=[...items].reverse().find(item=>item?.type==="agentMessage")||null;
    for(const item of items){
      if(item?.type!=="userMessage"&&item!==finalAgent)continue;
      const text=agentSearchText(item);if(!text)continue;
      for(const range of literalRanges(text,term)){
        const snippet=snippetForRange(text,range);
        occurrences.push({
          turnId:turn.id,itemId:item.id,snippet:snippet.snippet,snippetMatchRange:snippet.snippetMatchRange,
          turnCursor:turnCursor(turn),__matchStart:range.start,
        });
      }
    }
  }
  let start=0;
  if(cursor){
    const anchor=parseSearchCursor(cursor);
    if(!anchor||String(anchor.threadId)!==String(threadId)||String(anchor.searchTerm)!==term)throw Object.assign(new Error("Invalid thread search cursor"),{code:-32602});
    start=occurrences.findIndex(item=>String(item.turnId)===String(anchor.turnId)&&String(item.itemId)===String(anchor.itemId)&&item.__matchStart===Number(anchor.matchStart));
    if(start<0)throw Object.assign(new Error("Thread search cursor no longer exists"),{code:-32602});
  }
  const pageSize=Math.max(1,Math.min(200,Number(limit)||50)),selected=occurrences.slice(start,start+pageSize),next=occurrences[start+pageSize]||null;
  return {
    data:selected.map(({__matchStart,...item})=>item),
    nextCursor:next?searchCursor({threadId,searchTerm:term,turnId:next.turnId,itemId:next.itemId,matchStart:next.__matchStart}):null,
  };
}

export function paginateAgentThreadTurns(thread,{cursor=null,limit=40,sortDirection="desc",itemsView="summary"}={}){
  const turns=thread?.turns||[];const descending=String(sortDirection||"desc").toLowerCase()!=="asc";
  const pageSize=Math.max(1,Math.min(200,Number(limit)||40));let start=descending?turns.length-1:0;
  if(cursor){
    const anchor=parseTurnCursor(cursor);if(!anchor)throw Object.assign(new Error("Invalid thread turn cursor"),{code:-32602});
    start=turns.findIndex(turn=>String(turn.id||"")===anchor);if(start<0)throw Object.assign(new Error("Thread turn cursor no longer exists"),{code:-32602});
  }
  if(start<0||start>=turns.length)return {data:[],nextCursor:null,backwardsCursor:null};
  const indexes=[];for(let index=start;index>=0&&index<turns.length&&indexes.length<pageSize;index+=descending?-1:1)indexes.push(index);
  const data=indexes.map(index=>turnWithItemsView(turns[index],itemsView));
  const nextIndex=indexes.length?(indexes.at(-1)+(descending?-1:1)):null;
  return {
    data,
    nextCursor:nextIndex!=null&&nextIndex>=0&&nextIndex<turns.length?turnCursor(turns[nextIndex]):null,
    backwardsCursor:data.length?turnCursor(data[0]):null,
  };
}

function itemCursor(entry){
  if(!entry?.turnId||!entry?.item?.id)return null;
  return "agent-item-v1:"+Buffer.from(JSON.stringify([String(entry.turnId),String(entry.item.id)]),"utf8").toString("base64url");
}

function parseItemCursor(cursor){
  const raw=String(cursor||"");if(!raw.startsWith("agent-item-v1:"))return null;
  try{
    const value=JSON.parse(Buffer.from(raw.slice("agent-item-v1:".length),"base64url").toString("utf8"));
    return Array.isArray(value)&&value.length===2?value.map(String):null;
  }catch{return null}
}

export function paginateAgentThreadItems(thread,{turnId=null,cursor=null,limit=150,sortDirection="asc"}={}){
  const entries=threadItemEntries(thread,turnId||null);
  const descending=String(sortDirection||"asc").toLowerCase()==="desc";
  const pageSize=Math.max(1,Math.min(500,Number(limit)||150));
  let start=descending?entries.length-1:0;
  if(cursor){
    const anchor=parseItemCursor(cursor);
    if(!anchor)throw Object.assign(new Error("Invalid thread item cursor"),{code:-32602});
    start=entries.findIndex(entry=>entry.turnId===anchor[0]&&String(entry.item?.id||"")===anchor[1]);
    if(start<0)throw Object.assign(new Error("Thread item cursor no longer exists"),{code:-32602});
  }
  if(start<0||start>=entries.length)return {data:[],nextCursor:null,backwardsCursor:null};
  const indexes=[];for(let index=start;index>=0&&index<entries.length&&indexes.length<pageSize;index+=descending?-1:1)indexes.push(index);
  const data=indexes.map(index=>entries[index]);
  const nextIndex=indexes.length?(indexes.at(-1)+(descending?-1:1)):null;
  return {
    data,
    nextCursor:nextIndex!=null&&nextIndex>=0&&nextIndex<entries.length?itemCursor(entries[nextIndex]):null,
    backwardsCursor:data.length?itemCursor(data[0]):null,
  };
}

export function agentThreadResumePayload(thread,{excludeTurns=false}={}){
  if(!thread)return null;
  if(!excludeTurns)return {thread};
  const entries=threadItemEntries(thread);
  return {
    thread:{...thread,turns:[],historyMode:"paginated"},
    itemsBackwardsCursor:entries.length?itemCursor(entries.at(-1)):null,
    turnsBackwardsCursor:thread.turns?.length?turnCursor(thread.turns.at(-1)):null,
  };
}

// freshSession: the fork has no harness session yet, and its next message starts a fresh one (Muse Code) on the source's profile.
export function materializeAgentFork(threadStore,source,{runtime,providerSessionId,providerMeta=null,excludeTurns=false,freshSession=false}={}){
  if(!threadStore||!source?.id||!providerSessionId&&!freshSession)throw new Error("Fork materialization requires a source thread and provider session");
  const created=threadStore.create({
    runtime:runtime||source.runtime,
    cwd:source.cwd,
    providerSessionId,
    model:source.model||null,
    agent:source.agent||null,
    name:source.name?source.name+" (fork)":null,
    preview:source.preview||null,
    providerMeta:providerMeta||source.providerMeta||null,
  });
  const stored=threadStore.update(created.id,{turns:source.turns||[],forkedFromId:source.id,status:{type:"idle"},archived:false,...(freshSession&&source.runtimeInstanceId?{runtimeInstanceId:source.runtimeInstanceId}:{})});
  return {stored,thread:excludeTurns?{...stored,turns:[],historyMode:"paginated"}:stored};
}

function agentQueue(state,threadId){
  const queue=state?.threadMeta?.(threadId)?.queuedSubmissions;
  return Array.isArray(queue)?queue.map(item=>({...item,input:[...(item.input||[])]})):[];
}

function saveAgentQueue(state,threadId,queue,submitReceipt=null){
  state?.updateThreadMeta?.(threadId,{queuedSubmissions:queue},submitReceipt);
  return queue;
}

export function paginateAgentQueue(queue=[],{cursor=null,limit=100}={}){
  let offset=0;
  if(cursor!=null){
    offset=Number(cursor);
    if(!Number.isInteger(offset)||offset<0)throw Object.assign(new Error("Invalid queue cursor"),{code:-32602});
  }
  const pageSize=Math.max(1,Math.min(200,Number(limit)||100)),data=(queue||[]).slice(offset,offset+pageSize);
  const next=offset+data.length;
  return {data,nextCursor:next<(queue||[]).length?String(next):null};
}

function agentAttachments(state,threadId,{now=()=>Date.now(),newId=randomUUID}={}){
  const current=state?.threadMeta?.(threadId)?.attachments;
  const source=Array.isArray(current)?current:[];let changed=false;
  const attachments=source.map(item=>{
    const next={...item};
    if(!next.id){next.id=newId();changed=true}
    if(!Number.isFinite(Number(next.createdAt))){next.createdAt=Math.floor(now()/1000);changed=true}
    return next;
  });
  if(changed)state?.updateThreadMeta?.(threadId,{attachments});
  return attachments;
}

export function paginateAgentAttachments(attachments=[],{cursor=null,limit=100}={}){
  let offset=0;
  if(cursor!=null){
    offset=Number(cursor);
    if(!Number.isInteger(offset)||offset<0)throw Object.assign(new Error("Invalid attachment cursor"),{code:-32602});
  }
  const pageSize=Math.max(1,Math.min(200,Number(limit)||100)),data=(attachments||[]).slice(offset,offset+pageSize),next=offset+data.length;
  return {data,nextCursor:next<(attachments||[]).length?String(next):null};
}

export function agentPermissionTraceData({toolCall=null,options=[]}={}){
  const kinds=[...new Set((Array.isArray(options)?options:[]).map(option=>String(option?.kind||"").trim()).filter(Boolean))].slice(0,20);
  return {
    toolCallId:toolCall?.toolCallId||toolCall?.id||null,
    title:String(toolCall?.title||"Agent tool").slice(0,300),
    kind:String(toolCall?.kind||"other").slice(0,80),
    optionKinds:kinds,
  };
}

export function restoreClaudeRejectedRewind(threadStore,threadId,error){
  const current=threadStore.get(threadId);if(!current)return null;
  const backup=current.providerMeta?.claudeRewindBackup;
  if(!backup||!Array.isArray(backup.removedTurns))return null;
  const providerMeta={...(current.providerMeta||{})};delete providerMeta.claudeFork;delete providerMeta.claudeRewindBackup;
  // A rewind made before an earlier fork ran puts that fork back as well.
  if(backup.claudeFork)providerMeta.claudeFork=backup.claudeFork;
  const retained=(current.turns||[]).slice(0,Math.max(0,Number(backup.retainedCount)||0));
  return threadStore.update(threadId,{
    providerSessionId:backup.sourceSessionId||error?.claudeFork?.sourceSessionId||current.providerSessionId,
    turns:[...retained,...backup.removedTurns],
    providerMeta,
  });
}

// Edit from here keeps the turns before the target. Claude Code resumes at the newest kept turn that reached its transcript
// (that turn's last assistant message, the rollback cursor); with none, the thread starts a fresh Claude Code session
// (a rollback to the thread's start). A turn from before the conversation Claude Code holds now (heldConversationStart)
// reached only a transcript it lost, so it is no cursor.
export function claudeRewindCheckpoint(thread,beforeTurnId){
  const turns=Array.isArray(thread?.turns)?thread.turns:[],index=turns.findIndex(item=>item.id===beforeTurnId);
  if(index<0)throw new Error("Claude rewind target turn was not found.");
  const kept=turns.slice(heldConversationStart(thread),index).findLast(turn=>turn?.providerMessageId)||null;
  return {index,providerMessageId:kept?.providerMessageId||null};
}

// Where the conversation the harness holds now starts in the thread (an index into its turns): the first turn, or, after a fresh
// session took over a conversation the harness had lost, the turn whose prompt handed the earlier messages over (no turn while
// they wait to go over). The harness has the turns before it only as that handoff, and their messages only in the lost conversation.
export function heldConversationStart(thread){
  const turns=Array.isArray(thread?.turns)?thread.turns:[],handoff=thread?.providerMeta?.historyHandoff;
  if(!handoff)return 0;
  const index=handoff.status==="delivered"?turns.findIndex(turn=>turn?.id===handoff.turnId):-1;
  return index<0?turns.length:index;
}

// The handoff after Edit from here keeps `retained`. The conversation the thread goes on in (sessionId) holds the earlier messages
// only when it continues from the turn that handed them over or a later one (holdsHandoff; by default, that turn is kept). Else
// (a fork from before that turn, or a fresh conversation) they wait again for the next prompt, which hands the kept turns over;
// with no turn kept, nothing is left to hand over.
export function revertedHistoryHandoff(providerMeta,retained,{sessionId=null,holdsHandoff=null}={}){
  const meta={...(providerMeta||{})},handoff=meta.historyHandoff,kept=Array.isArray(retained)?retained:[];
  if(!handoff||(handoff.status==="delivered"&&(holdsHandoff??kept.some(turn=>turn?.id===handoff.turnId))))return meta;
  delete meta.historyHandoff;
  if(kept.length){const {turnId,deliveredAt,included,omitted,...waiting}=handoff;meta.historyHandoff={...waiting,status:"pending",sessionId:sessionId||null}}
  return meta;
}

// Provider metadata after a rewind: the fork the next prompt runs, and a backup of the thread's previous provider state and
// removed turns that restoreClaudeRejectedRewind puts back if Claude Code rejects that fork. A fresh session needs neither.
export function claudeRewindProviderMeta(thread,index,rewind,now=Date.now()){
  const previous=thread?.providerMeta||{},meta={...previous};delete meta.claudeFork;delete meta.claudeRewindBackup;
  if(!rewind?.lazyFork)return meta;
  meta.claudeFork=rewind.lazyFork;
  meta.claudeRewindBackup={sourceSessionId:thread.providerSessionId,...(previous.claudeFork?{claudeFork:previous.claudeFork}:{}),retainedCount:index,removedTurns:(thread.turns||[]).slice(index),createdAt:now};
  return meta;
}

// Whether Claude Code recorded turns of the thread's current conversation (ClaudeAgentSession persistedTurns). After a fresh
// session took over a lost one, the turns before the one that handed the earlier messages over were in the lost transcript.
export function claudePersistedTurns(thread){
  return (Array.isArray(thread?.turns)?thread.turns:[]).slice(heldConversationStart(thread)).some(turn=>turn?.providerMessageId||turn?.providerUserMessageId);
}

function formQuestions(params){
  const schema=params?.requestedSchema||params?.schema||params?.form||{};
  const properties=schema.properties||{};
  const required=new Set(schema.required||[]);
  return Object.entries(properties).map(([id,def])=>({
    id,header:def.title||id,question:def.description||def.title||id,required:required.has(id),allowMultiple:Array.isArray(def.items?.enum),
    options:(def.enum||def.items?.enum||def.oneOf?.map(item=>item.const).filter(Boolean)||[]).map(value=>({label:String(value),description:""})),
  }));
}

// Why a turn its ACP harness ended early failed, in plain words: cut at the model's output limit (max_tokens), at the harness's limit
// of model requests for one turn (max_turn_requests), or refused (refusal, after which ACP leaves the message out of the agent's next
// turn). Such a turn read as completed, and a reply cut short read as a whole answer. Null for any other stop reason.
export function earlyStopFailure(stopReason,label="The agent"){
  if(stopReason==="max_tokens")return `${label} stopped writing at the model's output token limit, so the reply is cut off.`;
  if(stopReason==="max_turn_requests")return `${label} stopped the turn at its limit of model requests for one turn, so the work may be unfinished.`;
  if(stopReason==="refusal")return `${label} refused this message, so its next turn will not include it.`;
  return null;
}

// The turn's row when a harness has not ended a turn it was asked to stop (turn/interrupt's unanswered): what Force stop does.
export function stopUnansweredMessage(label="The agent",waitedMs=15_000){
  const seconds=Math.max(1,Math.round(Number(waitedMs)/1000));
  return `${label} has not stopped this turn ${seconds} second${seconds===1?"":"s"} after Stop. Force stop ends the turn and closes ${label}'s session; your next message starts it again.`;
}

// Why a turn the retry watch stopped failed: its harness announced a retry of its request and then sent nothing for the watch's limit.
export function retryStallMessage(label="The agent",retry="",stallMs=15*60_000){
  const minutes=Math.max(1,Math.round(Number(stallMs)/60_000)),last=String(retry||"").replace(/\s+/g," ").trim();
  return `${label} said it would send its request again and then sent nothing for ${minutes} minute${minutes===1?"":"s"}, so Trebell stopped the turn.${last?` Its last retry: ${last}`:""}`;
}

// The turn's retry row while a Native request waits for the network to come back: what failed, and when it is sent again.
export function nativeNetworkWaitMessage(data={}){
  const seconds=Math.max(1,Math.round(Number(data?.delayMs||0)/1000)),detail=String(data?.detail||data?.message||"").replace(/\s+/g," ").trim();
  return `Waiting for the network${detail?` (${detail})`:""}. Trying again in ${seconds} s.`;
}
// The retry row of a request an overloaded or failing provider answered, while the loop waits it out (its waitingForProvider retry),
// in the words the turn ends with if the waits run out (providerWaitWords, plainProviderFailure).
export function nativeProviderBusyWaitMessage(providerName,data={}){
  const seconds=Math.max(1,Math.round(Number(data?.delayMs||0)/1000)),status=Number(data?.status)||null;
  return `${providerName||"The model provider"} ${providerWaitWords(status,{code:data?.code})}${status?` (HTTP ${status})`:""}. Trying again in ${seconds} s.`;
}
// The same row while a provider limits requests (a 429): who Trebell waits on, and when it asks again.
export function nativeRateLimitWaitMessage(data={},providerId=null){
  const id=String(providerId||""),seconds=Math.max(1,Math.round(Number(data?.delayMs||0)/1000));
  return `Waiting on ${Object.hasOwn(MODEL_PROVIDERS,id)?MODEL_PROVIDERS[id].name:"the model provider"}, which is limiting requests right now. Trying again in ${seconds} s.`;
}

// A harness's usage update as the turn's usage frame gives it (thread/tokenUsage/updated): the turn's totals (total), what the context
// holds (last), the model's context window and the turn's cost. A harness that reports what its context holds apart from the turn's
// tokens sends it: Claude Code and Trebell Native their latest request's prompt (context, by kind of token), Muse Code what its context
// holds (contextTokens, from session/contextUsage). The context meter, automatic compaction and the next message's context budget read
// it as the last request's input, as they read Codex's, and the turn keeps its own totals.
function tokenUsageOf(update){
  const usage=update.usage||{};
  const input=Number(usage.input_tokens??usage.inputTokens??0)||0;
  const output=Number(usage.output_tokens??usage.outputTokens??0)||0;
  const cached=Number(usage.cache_read_input_tokens??usage.cacheReadInputTokens??0)||0;
  const cacheWrite=Number(usage.cache_write_input_tokens??usage.cache_creation_input_tokens??usage.cacheWriteInputTokens??0)||0;
  const reasoning=Number(usage.reasoning_tokens??usage.reasoningOutputTokens??0)||0;
  const used=Number(update.used)||(input+output+cached+cacheWrite+reasoning),size=Number(update.size)||0;
  const snapshot={totalTokens:used,inputTokens:input||Math.max(0,used-output-reasoning),cachedInputTokens:cached,cacheWriteInputTokens:cacheWrite,outputTokens:output,reasoningOutputTokens:reasoning};
  const context=update.context&&typeof update.context==="object"?update.context:null,contextTokens=Number(update.contextTokens)>0?Number(update.contextTokens):0;
  const last=context?{totalTokens:Number(context.totalTokens)||0,inputTokens:Number(context.inputTokens)||0,cachedInputTokens:Number(context.cachedInputTokens)||0,cacheWriteInputTokens:Number(context.cacheWriteInputTokens)||0,outputTokens:Number(context.outputTokens)||0,reasoningOutputTokens:Number(context.reasoningOutputTokens)||0}
    :contextTokens?{totalTokens:contextTokens,inputTokens:contextTokens,cachedInputTokens:0,cacheWriteInputTokens:0,outputTokens:0,reasoningOutputTokens:0}:snapshot;
  return {total:snapshot,last,modelContextWindow:size||null,cost:update.cost||null};
}

// claudeSdk: the Claude Agent SDK the relay's Claude Code sessions drive, when not the installed one (tests pass a scripted one).
// now and newId: the relay's clock and id source. Every time it stamps on a frame or a stored item, and every id it makes for one,
// comes from them, so a test can run a turn on a clock and ids of its own and compare what the windows receive byte for byte
// (tests/relay-goldens.test.mjs). The default clock reads Date.now at each call, so a test that mocks Date still reaches the relay.
// nativeThreadTools: the GUI server resolves and stores pull request links and lists the parent provider's models for delegation.
// submitServices: what the server's submit asks the GUI server for as it sends (src/turn-submit.mjs, createTurnSubmissions's
// services), the GUI server's own; submissionKeepMs: how long a submission's outcome is kept after it ends (WIRE-SUBMIT-05).
// codexThreads: what the GUI server saw of Codex's threads on the Codex socket (src/codex-feed-status.mjs), for the thread feed's records
// of the threads Codex keeps, which the relay does not hold (WIRE-FEED-03); null where no Codex runs.
// codexHost: makes the host of the Codex threads the new UI reads and sends to (src/codex-threads.mjs), given what it asks of the relay:
// send, ask, touch and turnEnded. Without one no window is given Codex.
export function attachAgentRelay(server,{runtimeManager,threadStore,state,environments=null,contextEngine=null,repositoryKnowledge=null,nativeProviderTurn=null,nativeModelContextWindow=null,version="0.0.0",path="/api/agent/ws",log=()=>{},onThreadDeleted=null,journal=null,checkpoints=null,nativeThreadTools={},prepareDelegationWorkspace=null,cleanupDelegationWorkspace=null,claudeSdk=null,nativeProviderWaitNoticeMs=30_000,liveReplySaveMs=3000,stopConfirmMs=15_000,retryStallMs=15*60_000,now=()=>Date.now(),newId=randomUUID,submitServices={},submissionKeepMs=SUBMISSION_KEEP_MS,codexThreads=null,codexHost=null,harnessTextSegments=[],harnessSends=[],windowsChanged=()=>{},threadOpened=()=>{},connections=null}={}){
  // The person's MCP servers as sessions take them: from their list, each variable in its place and those that lack one left out (CONNECT-KEYS-01).
  // Trebell Native's servers, those of the list that it can use now, as its own client takes them.
  const nativeServers=environmentId=>{
    if(!connections)return nativeMcpServersForSession(state?.settings?.().mcpServers||[],{environmentId});
    const held=new Set(connections.standing("native",{environmentId}).without.map(({id})=>id));
    return nativeMcpServersForSession(connections.sessionEntries(),{environmentId,whole:true}).filter(({id})=>!held.has(id));
  };
  const wss=new WebSocketServer({noServer:true});
  // Each change to sessions arms or stops the idle sweep below (armSessionSweep), as does a session the sweep comes to keep (keepSession).
  const sessions=new (class extends Map{set(key,value){super.set(key,value);armSessionSweep();return this}delete(key){const had=super.delete(key);if(had)armSessionSweep();return had}clear(){super.clear();armSessionSweep()}})();
  // A harness session idle for SESSION_IDLE_MS (no turn running, no approval, question or form waiting) is closed by a sweep every
  // SESSION_SWEEP_MS: each held its harness's processes (Grok 4 processes and 141 MB, Cursor 5 and 307 MB, OpenCode 4 and 499 MB),
  // none of them released before the server stopped. The thread's next turn starts the harness again and resumes its conversation
  // through ensureSession, as a reopened lazy thread does. Trebell Native's session runs in this process, and Claude Code releases its
  // own after 30 minutes (CLAUDE_IDLE_RELEASE_MS), so neither is swept. TREBELL_AGENT_SESSION_IDLE_MS and
  // TREBELL_AGENT_SESSION_SWEEP_MS shorten both for a test.
  // A session whose harness ran a tool that can outlive its turn (sessionLeftWork, see SETTLED_TOOL_KINDS) is kept until its thread
  // closes, as every session was: closing it stops the harness's whole process tree, and with it what the harness left running, and
  // nothing in ACP says when that work ends. So is one whose harness can neither load nor resume a conversation, whose thread could
  // not go on in a new one. threadRequests counts the requests about each thread still being answered (see request).
  const sessionEnv=runtimeManager?.env||process.env,sessionUsed=new WeakMap(),sessionLeftWork=new WeakSet(),threadRequests=new Map();
  // The home whose attachments folder keeps an attached document's extracted text: the GUI server's, whose process the relay runs in.
  const documentHome=trebellHome(sessionEnv);
  const SESSION_IDLE_MS=Number(sessionEnv.TREBELL_AGENT_SESSION_IDLE_MS)>0?Number(sessionEnv.TREBELL_AGENT_SESSION_IDLE_MS):10*60_000;
  const SESSION_SWEEP_MS=Number(sessionEnv.TREBELL_AGENT_SESSION_SWEEP_MS)>0?Number(sessionEnv.TREBELL_AGENT_SESSION_SWEEP_MS):60_000;
  let sessionSweep=null;
  const socketContexts=new Set();
  // The approvals, questions, forms and app tool calls a harness asked of the person, until they are answered. They wait here, not with
  // the socket that showed them: a window that reloads or loses its socket leaves them waiting, and they are asked again, under the same
  // id, of another window still open or of the next one to connect (a pending approval stays with its thread for the next window). An
  // app tool call waits that way only until a window has been given it (see the socket's close). Each wait of a turn on the person
  // (personWait) that goes (answered, withdrawn or ended with its turn) starts the retry watch's clock again (waitEnded). Each approval,
  // question or form that goes changes what its thread's record in the thread feed says waits on the person (threadFeed).
  function releaseRequest(pending){
    endGrace(pending);clearTimeout(pending.timer);
    pending.signal?.removeEventListener?.("abort",pending.abort);
  }
  const pendingServer=new (class extends Map{
    delete(key){
      const pending=super.get(key);if(!super.delete(key))return false;
      releaseRequest(pending);
      if(personWait(pending))waitEnded(pending.threadId);
      if(PERSON_REQUESTS.has(pending.method))threadFeed?.touch(pending.threadId);
      return true;
    }
  })();let nextServerId=1;
  // The thread feed (src/thread-feed.mjs), made once the submissions it reads exist; the hooks above and below reach it through this.
  let threadFeed=null;
  // The host of the Codex threads (codexHost), made with it. A thread is Codex's when the relay's own store does not hold it.
  let codex=null;
  const codexOwns=id=>Boolean(id)&&codex!==null&&codex.owns(String(id));
  const isOpen=context=>Boolean(context)&&context.ws.readyState===context.ws.OPEN;
  const {offer,askAgain,endGrace}=windowRequests(socketContexts,pendingServer,isOpen);
  // A session may outlive the window that created it. Only the current turn chooses whose window gets first refusal, even when
  // the sender has since closed: the fallback is the newest eligible window, not necessarily the session's original window.
  const turnWindows=new Map();
  // An answer in the window's own shape: for a window whose hello switched the timeline on, a read, and the thread a rename answers with,
  // in the timeline shape (WIRE-SHAPE-01), and every other answer as it is.
  const windowAnswer=(context,method,result)=>context.hello?.features.has("timeline")?withUnread(context.hello,timelineRead(method,result)):result;
  // The messages sent into a running turn that their harness has and has not read yet, by their item's id, each with its thread and turn. Claude
  // Code and Trebell Native say when they read one, and until then the item waits in the timeline's form of it (WIRE-SHAPE-02's waits). The
  // stored item and what a classic window gets say nothing of it, nor does a turn that ended.
  const unread=new Map(),inWaiting=item=>unread.has(item?.id)?{...item,waits:true}:item;
  const turnInWaiting=turn=>Array.isArray(turn?.items)&&turn.items.some(item=>unread.has(item?.id))?{...turn,items:turn.items.map(inWaiting)}:turn;
  function withUnread(hello,result){
    if(!unread.size||!result||typeof result!=="object"||!hello.features.has("segments"))return result;
    return {...result,...(Array.isArray(result.data)?{data:result.data.map(entry=>entry?.item?{...entry,item:inWaiting(entry.item)}:turnInWaiting(entry))}:{}),
      ...(Array.isArray(result.thread?.turns)?{thread:{...result.thread,turns:result.thread.turns.map(turnInWaiting)}}:{}),...(result.liveTurn?{liveTurn:turnInWaiting(result.liveTurn)}:{})};
  }
  /** Tells the windows of a message sent into a turn. */
  function saySentIn(threadId,turnId,item){
    const params={threadId,turnId,item,completedAtMs:now()};let waits=null;
    emit("item/completed",params,unread.has(item.id)?hello=>hello.features.has("segments")?(waits??={method:"item/completed",params:{...params,item:inWaiting(item)}}):undefined:null);
  }
  /** Its harness has read the message, or, without an id, each one sent into the thread's turn so far. */
  function messageRead(threadId,itemId=null){
    for(const [id,sent] of unread){
      if(sent.threadId!==threadId||itemId!==null&&id!==itemId)continue;
      unread.delete(id);const {turnId}=sent,item=peekThread(threadId)?.turns?.find(turn=>turn.id===turnId)?.items?.find(entry=>entry.id===id);
      if(item)emitSegment("item/completed",segmentsFrame("item/completed",{threadId,turnId,item,completedAtMs:now()}));
    }
  }
  // Whether an approval, a question or a form of the thread waits on the person (the idle sweep keeps its session).
  const waitsOn=threadId=>[...pendingServer.values()].some(pending=>pending.threadId===String(threadId||""));
  // Stop, an ACP process that died, or a session the relay closes (closeSession) answers the thread's open approvals, questions and form
  // requests as cancelled and takes them off the screen, and refuses the app tool calls it waits on (Native's browser and computer
  // tools, which the app runs), so none is asked again of a window that opens later (a session's pending
  // approvals and user input end with its turn when it is interrupted or the process exits).
  // stop: a Stop, which leaves a request no turn owns (runless: a Muse Code workflow child's approval) waiting for the person.
  // closed: why a close answered a card, in the words the call's row then says (APPROVAL_SESSION_CLOSED, approvalHarnessEnded).
  function cancelThreadRequests(threadId,{stop=false,closed=APPROVAL_SESSION_CLOSED}={}){
    const owner=String(threadId||""),cancelled={"item/tool/requestApproval":{decision:"cancel"},"item/tool/requestUserInput":{answers:{}},"mcpServer/elicitation/request":{action:"cancel"}};
    if(!owner)return;
    for(const [id,pending] of [...pendingServer]){
      const answer=Object.prototype.hasOwnProperty.call(cancelled,pending.method)?cancelled[pending.method]:null;
      if(pending.threadId!==owner||(!answer&&pending.method!=="item/tool/call")||(stop&&pending.runless))continue;
      // A call whose card a Stop or a close answered never ran, and nobody declined it (finishTurn, stoppedUpdate, Native's confirm).
      if(pending.method==="item/tool/requestApproval")for(const callId of refusalCallIds(pending.params?.toolCall))keepBounded(stop?stoppedCards:closedCards,owner+":"+callId,stop||closed);
      pendingServer.delete(id);
      if(answer)pending.resolve(answer);else pending.reject(new Error("The turn ended before the app answered this tool call."));
      if(isOpen(pending.holder))pending.holder.ws.send(JSON.stringify({method:"serverRequest/resolved",params:{requestId:id,threadId:owner}}));
    }
  }
  // The person's answer to an approval (REQUEST-REFUSE-01). A refusal that ends the turn is its Stop, which takes this card down as it takes
  // down every other of the turn, so nothing goes on in between. A note goes to the harness with the refusal where it takes one there
  // (takesNote). For any other it follows, once the refusal is on its way, as the person's message: into the running turn where the harness
  // takes one there, else as the next one.
  async function answerApproval(context,id,pending,result){
    const {threadId,takesNote}=pending,{note,stop}=refusalOf(result),running=()=>{const last=threadId?lastTurnOf(threadId):null;return last?.status==="inProgress"?String(last.id):null};
    if(stop&&running()&&!pending.runless){
      pendingServer.set(id,pending);
      try{await request(context,"turn/interrupt",{threadId,turnId:running()})}
      finally{if(pendingServer.get(id)===pending){pendingServer.delete(id);pending.resolve(result)}}
      return;
    }
    pending.resolve(result);if(!threadId||!note||takesNote)return;
    await delay(0);await tellAgent(context,threadId,note);
  }
  // The person's words from a card, as their message to the agent: into the running turn where the harness takes one there, else as the
  // thread's next one.
  async function tellAgent(context,threadId,words){
    const last=lastTurnOf(threadId),turnId=last?.status==="inProgress"?String(last.id):null,input=[{type:"text",text:words}],clientId=newId();
    if(turnId&&sharedRuntimeCapabilities(threadMetadata(threadId)?.runtime).steering)try{return await request(context,"turn/steer",{threadId,expectedTurnId:turnId,input},{clientId})}
    catch(error){log("The person's words could not go into their turn, so they are queued: "+(error?.message||error))}
    await request(context,"thread/queue/add",{threadId,input,clientUserMessageId:"trebell-queue-"+newId()},{clientMessageId:clientId});
    if(turnId)return;
    // A thread can still count as at work for a moment after its turn ended. A turn that starts meanwhile starts the queue as it ends.
    for(let left=50;left>0&&!closing&&(threadMetadata(threadId)?.status?.type==="active"||submissions.underWay(threadId));left--)await delay(100);
    await autoStartNextQueued(threadId,context);
  }
  // One approval, question or form its harness withdrew, having settled it itself (Muse Code's approval/resolved, its reviewer's
  // decision among them, and userInput/settled; Claude Code's cancel of a request a hook answered): answered as cancelled and taken off
  // the screen, as cancelThreadRequests takes a thread's. An approval's answer says it was withdrawn (withdrawn): nobody declined its
  // call, which the harness settled itself and may well have run (permission).
  const WITHDRAWN_ANSWERS={"item/tool/requestUserInput":{answers:{}},"mcpServer/elicitation/request":{action:"cancel"}};
  function withdrawServerRequest(id){
    const pending=pendingServer.get(id);if(!pending)return;
    pendingServer.delete(id);
    if(pending.method==="item/tool/call")pending.reject(new Error("The turn ended before the app answered this tool call."));
    else pending.resolve(Object.prototype.hasOwnProperty.call(WITHDRAWN_ANSWERS,pending.method)?{...WITHDRAWN_ANSWERS[pending.method]}:{decision:"cancel",withdrawn:true});
    if(isOpen(pending.holder))pending.holder.ws.send(JSON.stringify({method:"serverRequest/resolved",params:{requestId:id,threadId:pending.threadId}}));
  }
  const recoveryInFlight=new Set();
  const liveToolOutput=new Map();
  // The tool calls whose approval was declined (the person's Deny or Reject, an unanswered card, or the policy's refusal), per thread
  // and call, with why the access level refused one unasked (notAllowedWords) and what the person said to it (note): a harness's call
  // among them that then failed did not run, and its row says it was declined or not allowed (agentToolRefusal). The oldest go past 500.
  const declinedToolCalls=new Map();
  // The calls whose approval card a Stop answered, per thread and call (cancelThreadRequests): they never ran. The oldest go past 500.
  const stoppedCards=new Map(),keepBounded=(map,key,value=true)=>{map.set(key,value);if(map.size>500)map.delete(map.keys().next().value)};
  // The calls whose approval card a close of their session answered, with the words their rows say (cancelThreadRequests's closed).
  const closedCards=new Map();
  const declineToolCall=(threadId,toolCallId,{notAllowed="",note=""}={})=>{if(!toolCallId)return;keepBounded(declinedToolCalls,threadId+":"+String(toolCallId),{notAllowed:notAllowed||"",note})};
  const declineCallIds=(threadId,toolCall,why)=>{for(const id of refusalCallIds(toolCall))declineToolCall(threadId,id,why)};
  // What an agent asks the person stays in its turn with their answer (REQUEST-KEPT-01): on the harness's own call of its question tool where
  // the harness shows one, else on an item of its own. A harness can ask before the relay has heard of its call, so the item of a call it
  // named waits for the call's own words, which leave the question on it (askedCalls, the last 500).
  // The call has no other row in the new UI, so an answer it failed with says why there (update.questionNote, or the call's own words).
  const askedCalls=new Map(),withAsked=(key,item,update)=>{
    const held=askedCalls.get(key);if(!held)return item;held.own=false;
    if(item.status==="failed")held.asked=answerNotTaken(held.asked,update.questionNote||(typeof update.rawOutput==="string"?update.rawOutput:""));
    return Object.assign(item,{asked:held.asked});
  };
  function keepQuestions(threadId,toolCallId,questions){
    const turn=peekThread(threadId)?.turns?.at(-1);if(!turn)return null;
    const turnId=turn.id,itemId=toolCallId||"question-"+newId(),held={asked:null,own:!turn.items?.some(item=>item?.id===itemId)};keepBounded(askedCalls,threadId+":"+itemId,held);
    const put=asked=>{
      held.asked=asked;if(!held.own)flushToolItem(threadId,itemId);
      const item=threadStore.addItem(threadId,turnId,held.own?storedQuestion(itemId,asked):{id:itemId,asked});if(!item)return;
      if(held.own&&asked.state==="waiting")emit("item/started",{threadId,turnId,item,startedAtMs:now()});
      else if(SETTLED_ITEM_STATUSES.has(item.status))emit("item/completed",{threadId,turnId,item,completedAtMs:now()});
      else emit("item/tool/progress",{threadId,turnId,item});
    };
    put(askedQuestions(questions));
    return {turnId,itemId,settle:answers=>put(askedQuestions(questions,answers??null))};
  }
  const refusedUpdate=(key,update)=>{const refused=declinedToolCalls.get(key);return refused===undefined?nativeRuleRefusal(update,()=>state?.settings?.()?.policyRules):refused.notAllowed?{...update,notAllowed:refused.notAllowed}:{...update,declined:true,...(refused.note?{refusalNote:refused.note}:{})}};
  // A call of a turn the person stopped that its harness then reports failed was cut off by the Stop: it reads stopped, or not run when
  // the Stop answered its card (Native ends both as failed: "This operation was aborted", "Tool execution was not approved.").
  // One whose card a close answered, which its harness then reports failed or rejected, did not run either (closedCards). One its harness
  // says a message sent into the turn cut off (Claude Code's steer: update.stopped) reads stopped as well, while its turn runs on.
  const stoppedUpdate=(threadId,turnId,item,session,update=null)=>{
    const closed=item.status==="failed"?closedCards.get(threadId+":"+String(item.id)):undefined;if(closed)return notRunCall(item,closed);
    if(item.status==="failed"&&update?.stopped===true)return {...item,status:"stopped",refusal:undefined};
    if(item.status!=="failed"||!turnId||stoppedTurns.get(session)!==turnId)return item;
    return stoppedCards.has(threadId+":"+String(item.id))?notRunCall(item,APPROVAL_STOPPED):{...item,status:"stopped",refusal:undefined};
  };
  // A running tool's latest item waiting to be stored, per thread and tool call: {turnId,at,item,timer}.
  const toolWrites=new Map();
  // The reasoning segment each thread's harness is thinking in: {id,turnId,messageId,text}.
  const liveReasoning=new Map();
  const pendingDelegations=new Map();
  const promptSettlements=new Set();
  // Antigravity sessions report the account's model list to the runtime manager when they start and when their model option changes.
  const sessionModelReports=new WeakMap();
  let closing=false;
  // A harness's model list that changed after the app read it (Antigravity's first session) reaches every open window, whose
  // composer then takes it.
  const stopModelUpdates=typeof runtimeManager?.onModelsChanged==="function"?runtimeManager.onModelsChanged(change=>{if(!closing)emit("agentRuntime/models/updated",change)}):()=>{};
  const storedMetadata=id=>typeof threadStore.getMetadata==="function"?threadStore.getMetadata(id):threadStore.get(id);
  const threadMetadata=id=>storedMetadata(id)??(codexOwns(id)?codex.record(String(id)):null);
  // A stored null means this computer. Only threads without a recorded environment inherit the current selection.
  const readSettings=()=>state?.settings?.()||{};
  const threadEnvironmentId=thread=>resolveThreadEnvironment(thread,readSettings);
  // The groups of Trebell's own tools the person keeps from agents where a thread works (SETTINGS-ACCESS-01).
  const toolsOffFor=thread=>state?.toolsOffIn?.({path:thread.cwd??null,environmentId:threadEnvironmentId(thread)??null})??[];
  // The text a file of a thread's project holds now, for the card of a write that gives only the new one (withPresentText): null when the
  // file is not there, undefined when that cannot be told (a remote environment's, a large or a binary file).
  const presentText=thread=>async path=>{
    if(!thread?.cwd||threadRunsRemote(thread))return undefined;
    try{
      const file=resolvePath(thread.cwd,path);if((await stat(file)).size>PRESENT_TEXT_BYTES)return undefined;
      const bytes=await readFile(file);return bytes.includes(0)?undefined:bytes.toString("utf8");
    }catch(error){return error?.code==="ENOENT"?null:undefined}
  };
  // The profile's default folder must not replace a delegate's prepared workspace, including when its session reopens.
  const threadRuntimeCwd=(thread,environmentId)=>thread.providerMeta?.threadSource==="trebell-delegate"?thread.cwd:runtimeManager.runtimeCwd?.(thread.cwd,environmentId)??thread.cwd;
  // The store's shared copy of a thread (AgentThreadStore.peek), for a handler that only reads it: no sqlite read, no parse and no
  // copy of its history. It must not be changed, nor kept past the handler.
  const peekThread=id=>typeof threadStore.peek==="function"?threadStore.peek(id):threadStore.get(id);
  // The id and status of a thread's last turn (AgentThreadStore.lastTurn), or null for no such thread.
  const storedLastTurn=id=>{if(typeof threadStore.lastTurn==="function")return threadStore.lastTurn(id);const thread=peekThread(id),turn=thread?.turns?.at(-1);return thread?{id:turn?.id??null,status:turn?.status??null}:null};
  const lastTurnOf=id=>storedLastTurn(id)??(codexOwns(id)?codex.lastTurn(String(id))??{id:null,status:null}:null);
  async function createVerificationCheckpoint(thread,label){
    if(!checkpoints?.create||!thread?.cwd)return null;
    try{
      const checkpoint=await checkpoints.create({cwd:thread.cwd,threadId:thread.id,label,environmentId:thread.providerMeta?.environmentId??null});
      journal?.record?.({runtime:thread.runtime||runtimeManager.activeRuntime(),provider:thread.providerMeta?.modelProvider||thread.providerMeta?.runtimeInstanceId||null,environmentId:thread.providerMeta?.environmentId??null,threadId:thread.id,category:"checkpoint",name:checkpoint?.supported===false?"checkpoint.skipped":"checkpoint.created",status:checkpoint?.supported===false?"unsupported":"completed",data:{checkpointId:checkpoint?.id||null,root:checkpoint?.root||null,label:checkpoint?.label||null,reason:checkpoint?.reason||null}});
      return checkpoint?.supported===false?null:checkpoint;
    }catch(error){journal?.record?.({runtime:thread.runtime||runtimeManager.activeRuntime(),provider:thread.providerMeta?.modelProvider||thread.providerMeta?.runtimeInstanceId||null,environmentId:thread.providerMeta?.environmentId??null,threadId:thread.id,category:"checkpoint",name:"checkpoint.create_failed",status:"error",data:{message:redactSecretText(error?.message||String(error),{environment:runtimeManager.env||process.env})}});return null}
  }
  function linkVerificationCheckpoint(thread,checkpoint,turnId){
    if(!checkpoints?.link||!checkpoint?.id||!turnId)return null;
    try{const linked=checkpoints.link(checkpoint.id,{turnId});journal?.record?.({runtime:thread.runtime||runtimeManager.activeRuntime(),provider:thread.providerMeta?.modelProvider||thread.providerMeta?.runtimeInstanceId||null,environmentId:thread.providerMeta?.environmentId??null,threadId:thread.id,turnId,category:"checkpoint",name:"checkpoint.linked",status:"completed",data:{checkpointId:checkpoint.id}});return linked}
    catch(error){journal?.record?.({runtime:thread.runtime||runtimeManager.activeRuntime(),provider:thread.providerMeta?.modelProvider||thread.providerMeta?.runtimeInstanceId||null,environmentId:thread.providerMeta?.environmentId??null,threadId:thread.id,turnId,category:"checkpoint",name:"checkpoint.link_failed",status:"error",data:{checkpointId:checkpoint.id,message:redactSecretText(error?.message||String(error),{environment:runtimeManager.env||process.env})}});return null}
  }
  // A queued turn owns its row before the first await, including while the session and model metadata are loading.
  const nativeQueueStarting=new Map();
  // Why a queued message did not start, by its row, until it is tried again, edited or gone. The row stays as it was queued: every window
  // of the new UI reads the reason with the list, one opened later too, and after a restart the queue is tried again.
  const queueNotStarted=new Map();
  function notStarted(threadId,rowId,error){
    queueNotStarted.set(rowId,redactSecretText(String(error?.message||error),{environment:threadStore.env||process.env}).slice(0,500));
    emitFeature("submit","thread/queue/changed",{threadId});
    return error;
  }
  function checkQueueRow(params,row){
    if(!row)return;
    if(nativeQueueStarting.get(params.threadId)===row.id)throw Object.assign(new Error("This queued message is already starting."),{code:-32602});
    // A press can cross another window's change on the wire, before the changed notification reaches this window.
    if(params.expectedInput!==undefined&&JSON.stringify(row.input)!==JSON.stringify(params.expectedInput))throw Object.assign(new Error("This queued message changed in another window."),{code:-32602});
  }
  const nativeBackgroundProcesses=new NativeBackgroundProcessManager({
    environments,environment:runtimeManager?.env||process.env,platform:runtimeManager?.platform||process.platform,
    onEvent:event=>{const thread=threadMetadata(event.threadId);journal?.record?.({runtime:"native",provider:agentProviderIdentity(thread),environmentId:thread?.providerMeta?.environmentId??null,threadId:event.threadId,category:"process",name:event.name,status:event.status,data:event.data||{}})},
  });
  // A command's output comes as one tool_call_update per piece of output. Each update still goes to the windows at once, but the
  // thread stores a running tool's item at most every TOOL_WRITE_MS, with a trailing write of the last one: each update rewrote the
  // whole turn in a write transaction of its own. A crash loses at most that much of a running command's output, and the restart
  // marks the turn interrupted. The tool's start, its end and the turn's end write at once, and a request about the thread first
  // writes what waits, so a read never serves an older item than the windows were sent.
  function writeToolItem(threadId,toolCallId,turnId,item,{done=false}={}){
    const entry=toolWrites.get(threadId)?.get(toolCallId);
    if(entry){if(entry.item&&entry.turnId===turnId){clearTimeout(entry.timer);entry.timer=null;item={...entry.item,...item};entry.item=null}else flushToolItem(threadId,toolCallId)}
    threadStore.addItem(threadId,turnId,item);
    if(done)return forgetToolItem(threadId,toolCallId);
    let calls=toolWrites.get(threadId);if(!calls)toolWrites.set(threadId,calls=new Map());
    const pending={turnId,at:now(),item:null,timer:null,start:entry?.turnId===turnId?entry.start:null};
    calls.set(toolCallId,pending);return pending;
  }
  // The turn a tool update goes to: the one that holds its call. An update that comes after the call's turn ended (a run its harness let
  // go on, a stop or a restart that cut it off) goes to that earlier turn, so a thread stores each call once, and one for a call its
  // harness already settled is left out: the first result is the one kept (null). A call only its turn's end settled (stopped: no
  // harness reports that, finishTurn gives it to a call cut off pending, which may have run) takes its harness's own result there. A
  // call no turn holds yet starts in the turn running.
  function toolUpdateTurn(threadId,toolCallId,turnId){
    if(toolWrites.get(threadId)?.has(toolCallId))return toolWrites.get(threadId).get(toolCallId).turnId;
    const turns=peekThread(threadId)?.turns||[];
    for(let index=turns.length-1;index>=0;index--){
      const item=(turns[index].items||[]).find(entry=>entry?.id===toolCallId);if(!item)continue;
      if(turns[index].id===turnId||item.runsPastTurn===true||item.status==="stopped")return turns[index].id;
      return SETTLED_ITEM_STATUSES.has(item.status)?null:turns[index].id;
    }
    return turnId;
  }
  // Keeps on a stored call whether its approval card waits (awaitingApproval), in the turn that holds it, and tells the open window, whose
  // row then says the call waits for approval (activity-item.js), not that it runs or ran.
  function markAwaitingApproval(threadId,toolCallId,waiting){
    if(!toolCallId)return;
    flushToolItem(threadId,toolCallId);
    const turns=peekThread(threadId)?.turns||[];
    for(let index=turns.length-1;index>=0;index--){
      const item=(turns[index].items||[]).find(entry=>entry?.id===toolCallId);if(!item)continue;
      if(Boolean(item.awaitingApproval)===waiting)return;
      const marked=threadStore.addItem(threadId,turns[index].id,{id:toolCallId,awaitingApproval:waiting});
      if(marked&&!SETTLED_ITEM_STATUSES.has(marked.status))emit("item/tool/progress",{threadId,turnId:turns[index].id,item:marked});
      return;
    }
  }
  function deferToolItem(threadId,toolCallId,turnId,item){
    const entry=toolWrites.get(threadId)?.get(toolCallId),nowMs=now();
    if(!entry||entry.turnId!==turnId||(!entry.item&&nowMs-entry.at>=TOOL_WRITE_MS))return writeToolItem(threadId,toolCallId,turnId,item);
    // Each update is the item merged over the stored one, so the waiting updates merged in order store as the last of them would.
    entry.item=entry.item?{...entry.item,...item}:item;
    if(!entry.timer){entry.timer=setTimeout(()=>flushToolItem(threadId,toolCallId),Math.max(0,entry.at+TOOL_WRITE_MS-nowMs));entry.timer.unref?.()}
  }
  function flushToolItem(threadId,toolCallId){
    const entry=toolWrites.get(threadId)?.get(toolCallId);if(!entry)return;
    clearTimeout(entry.timer);entry.timer=null;if(!entry.item)return;
    const item=entry.item;entry.item=null;entry.at=now();
    try{threadStore.addItem(threadId,entry.turnId,item)}catch(error){log("Could not store a tool's output: "+(error?.message||String(error)))}
  }
  function forgetToolItem(threadId,toolCallId){
    const calls=toolWrites.get(threadId),entry=calls?.get(toolCallId);if(!entry)return;
    clearTimeout(entry.timer);calls.delete(toolCallId);if(!calls.size)toolWrites.delete(threadId);
  }
  function flushToolWrites(threadId){for(const toolCallId of [...(toolWrites.get(threadId)?.keys()||[])])flushToolItem(threadId,toolCallId)}
  // At a turn's end what waits is written and the thread's tool calls are let go; a deleted thread's are dropped unwritten.
  function settleToolWrites(threadId,{write=true}={}){
    if(write)flushToolWrites(threadId);
    for(const toolCallId of [...(toolWrites.get(threadId)?.keys()||[])])forgetToolItem(threadId,toolCallId);
  }
  function clearLiveToolOutput(threadId){
    const prefix=String(threadId||"")+":";
    for(const key of liveToolOutput.keys())if(key.startsWith(prefix))liveToolOutput.delete(key);
  }
  function toolStart(threadId,turnId,itemId){
    const entry=toolWrites.get(threadId)?.get(itemId);
    return entry?.turnId===turnId?entry?.start:null;
  }
  // A watchdog can settle the call before the child closes, and a force-stopped prompt can finish during the next
  // command. Keep both the reader and its previous display on the exact call start, outside thread-wide cleanup.
  function observeNativeCommand(threadId,session,call){
    const itemId=String(call.id),turnId=session.__liveTurnId,start=toolStart(threadId,turnId,itemId);
    if(!nativeRun(start?.item))return null;
    return text=>{
      if(toolStart(threadId,turnId,itemId)!==start||session.__liveTurnId!==turnId)return;
      const previous=start.output||"";if(text===previous)return;
      const {output,outputDelta,outputOffset}=commandOutputChange(text,previous);
      start.output=output;
      deferToolItem(threadId,itemId,turnId,{id:itemId,aggregatedOutput:output});
      saveLiveReply(threadId,turnId,session);
      if(outputDelta)emitFeature("streamIdentity","item/commandExecution/outputDelta",{threadId,turnId,itemId,offset:outputOffset,delta:outputDelta});
      else emitFeature("streamIdentity","item/tool/progress",{threadId,turnId,item:{...start.item,aggregatedOutput:output}});
    };
  }
  // The last context reading of each thread whose turn runs, kept on the thread when the turn ends (finishTurn).
  const tokenReadings=new Map();
  const pictures=createPictureStore(threadStore.path?dirname(threadStore.path):null);
  // The pictures a call's answer holds are kept as files of its thread, once it has ended, and its item names them.
  function withPictures(threadId,update){
    if(update.status!=="completed"&&update.status!=="failed")return update;
    const found=[...(update.pictures??[]),...picturesOf(update.content)];return found.length?{...update,pictures:pictures.keep(threadId,found)}:update;
  }
  // A fork has its source's pictures as its own, whatever becomes of that thread.
  function forkThread(source,options){const made=materializeAgentFork(threadStore,source,options);pictures.copy(source.id,made.stored.id);return made}
  const threadCompactions=createThreadCompactions({threadStore,peek:peekThread,emit,emitSegment,now,newId});
  // Each running turn's phase and its usage so far, by thread, which its end lets go (sendPhase and nativeTurnWork below).
  const turnPhases=new Map(),turnUsage=new Map();
  // A turn that was stopped or failed ends the calls it still had pending or running as stopped, in the thread and in the open window
  // before its turn/completed: a harness may run a call it calls pending (Antigravity's commands and Cursor's edits go from pending to
  // completed with nothing between), so one cut off with its turn may have run, and the ACP client marks a turn's unfinished calls
  // cancelled; a command the Stop cut off did not finish (Claude Code sends nothing more for it). One whose approval card the Stop answered,
  // or that still waited on its card, never ran: it reads not run, saying why (APPROVAL_STOPPED). A call still pending once its turn
  // completed did not run, which the window says (activity-item.js settledRow). Work that runs on past its turn (runsPastTurn) is left to
  // its own updates (cutOffCall). A turn a Trebell restart ends gets the same (reconcileRestart), and a read of a thread a build before
  // them stored gives such calls stopped too (withCutOffCalls).
  function finishTurn(threadId,turnId,{status="completed",error=null}={}){
    if(turnWindows.get(threadId)?.turnId===turnId)turnWindows.delete(threadId);
    for(const [id,sent] of unread)if(sent.threadId===threadId&&sent.turnId===turnId)unread.delete(id);
    // The thread keeps its context reading as its turn ended, which the composer shows when the thread is opened again.
    const reading=tokenReadings.get(threadId);if(reading){tokenReadings.delete(threadId);threadStore.update(threadId,{tokenUsage:reading},{touch:false})}
    if(status!=="completed"){
      flushToolWrites(threadId);
      const cut=(peekThread(threadId)?.turns?.find(turn=>turn.id===turnId)?.items||[]).filter(cutOffCall);
      for(const item of cut){
        const key=threadId+":"+String(item.id);
        const ended=stoppedCards.has(key)?notRunCall(item,APPROVAL_STOPPED):closedCards.has(key)?notRunCall(item,closedCards.get(key)):item.awaitingApproval===true?notRunCall(item,"The turn ended before this was approved, so it did not run."):{...item,status:"stopped"};
        const stopped=threadStore.addItem(threadId,turnId,ended);if(stopped)emit("item/completed",{threadId,turnId,item:stopped,completedAtMs:now()});
      }
    }
    if(retrying.get(String(threadId))?.turnId===turnId)endRetry(threadId,status==="completed"?"recovered":"stopped");
    const finished=threadStore.finishTurn(threadId,turnId,{status,error,unsent:undelivered.get(String(threadId))===turnId});clearRetryWatch(threadId);endTurnPhases(threadId,turnId);
    if(threadMetadata(threadId)?.runtime==="claude")outside.ended(threadId);
    const waits=turnEndWaits.get(String(threadId));if(waits){turnEndWaits.delete(String(threadId));for(const ended of waits)ended(true)}
    return finished;
  }
  // The waits for a thread's turn to end (turnEnds), by thread: finishTurn ends them.
  const turnEndWaits=new Map();
  // True once the thread's running turn has ended, false if it has not within ms.
  function turnEnds(threadId,ms){
    return new Promise(resolve=>{
      const id=String(threadId);let waits=turnEndWaits.get(id);if(!waits)turnEndWaits.set(id,waits=new Set());
      const timer=setTimeout(()=>{waits.delete(done);if(!waits.size&&turnEndWaits.get(id)===waits)turnEndWaits.delete(id);resolve(false)},ms);timer.unref?.();
      const done=ended=>{clearTimeout(timer);resolve(ended)};waits.add(done);
    });
  }
  // A harness's thinking streams as one reasoning item per run of thought chunks. A run ends at the reply's text, a tool call, a thought
  // of another message or the turn's end. Store it then, even inside a stretch: a classic window can reopen the thread at once. The
  // stretch remembers where it started (startSegment). A window with streamIdentity gets each chunk with the offset it starts at.
  const reasoningItem=live=>({type:"reasoning",id:live.id,summary:[],content:[live.text]});
  function appendReasoning(threadId,turnId,text,messageId){
    let live=liveReasoning.get(threadId);
    if(live&&(live.turnId!==turnId||(messageId&&live.messageId&&messageId!==live.messageId))){endReasoning(threadId);live=null}
    if(!live){live={id:"reasoning-"+newId(),turnId,messageId:messageId||null,text:"",startedAtMs:now()};liveReasoning.set(threadId,live);emit("item/started",{threadId,turnId,item:reasoningItem(live),startedAtMs:live.startedAtMs})}
    const offset=live.text.length;live.text+=text;live.messageId||=messageId||null;
    emit("item/reasoning/textDelta",{threadId,turnId,itemId:live.id,delta:text,contentIndex:0},toIdentityWindows("item/reasoning/textDelta",{threadId,turnId,itemId:live.id,contentIndex:0,offset,delta:text}));
  }
  function endReasoning(threadId,turnId=null){
    const live=liveReasoning.get(threadId);if(!live||(turnId&&live.turnId!==turnId))return;liveReasoning.delete(threadId);
    const item=reasoningItem(live);
    threadStore.addItem(threadId,live.turnId,item);
    emit("item/completed",{threadId,turnId:live.turnId,item,completedAtMs:now()});
  }
  // The goal and the continuity read only the thread's turn times, ids and statuses and its recovery state, and return objects of
  // their own, so they read the store's shared copy (each took a full copy of the thread, on every open and every turn start).
  function durableGoal(threadId){
    const raw=state?.threadMeta?.(threadId)?.goal;if(!raw)return null;
    const thread=peekThread(threadId),createdAt=Number(raw.createdAt)||(Number(thread?.createdAt)||Math.floor(now()/1000))*1000;
    const goal=normalizeGoal({threadId,previous:{...raw,createdAt},patch:{},now:Number(raw.updatedAt)||now()});
    const childAgentsUsed=threadStore.list().filter(item=>item?.parentThreadId===threadId).length;
    return enrichGoal(goal,{usage:state?.threadUsage?.(threadId,{since:goal.createdAt}),turns:thread?.turns||[],childAgentsUsed,childAgentTelemetryComplete:true,now:now()});
  }
  function durableContinuity(threadId){
    const thread=peekThread(threadId),meta=state?.threadMeta?.(threadId)||{};
    return continuitySnapshot({
      threadId,thread,meta,goal:durableGoal(threadId),
      verificationRecords:state?.verificationRecords?.({threadId,limit:10})||[],
      traces:journal?.list?.({threadId,limit:80})||[],
    });
  }
  async function withDurableContext(threadId,additionalContext={},query=""){
    const withGoal=goalAdditionalContext(additionalContext,durableGoal(threadId));
    const withContinuity=continuityAdditionalContext(withGoal,durableContinuity(threadId));
    if(!repositoryKnowledge)return withContinuity;
    const thread=threadMetadata(threadId),projectPath=thread?.cwd;if(!projectPath)return withContinuity;
    try{
      const environmentId=thread.runtime==="native"?sessionEnvironment(thread):thread.providerMeta?.environmentId??null;
      const knowledge=await repositoryKnowledge.context({projectPath,environmentId,query,limit:12,refresh:true});
      if(!knowledge?.context)return withContinuity;
      return {...withContinuity,"trebell.repository_knowledge":{kind:"application",value:knowledge.context}};
    }catch(error){
      log("Repository knowledge context unavailable: "+(error?.message||String(error)));
      return withContinuity;
    }
  }
  function assertGoalBudget(threadId){
    const goal=durableGoal(threadId),gate=goalBudgetGate(goal,{includeChildAgents:false});if(gate.allowed)return goal;
    const thread=threadMetadata(threadId),meta=thread?.providerMeta||{};
    journal?.record?.({runtime:thread?.runtime||runtimeManager.activeRuntime(),provider:meta.runtimeInstanceId||null,environmentId:threadEnvironmentId(thread),threadId,category:"budget",name:"goal.budget_blocked",status:"blocked",data:{goalStatus:goal?.status||null,tokenBudget:goal?.tokenBudget??null,tokensUsed:goal?.tokensUsed??0,timeBudgetMinutes:goal?.timeBudgetMinutes??null,timeUsedSeconds:goal?.timeUsedSeconds??0,turnBudget:goal?.turnBudget??null,turnsUsed:goal?.turnsUsed??0,toolCallBudget:goal?.toolCallBudget??null,toolCallsUsed:goal?.toolCallsUsed??0,toolCallTelemetryComplete:goal?.toolCallTelemetryComplete??true,childAgentBudget:goal?.childAgentBudget??null,childAgentsUsed:goal?.childAgentsUsed??null,childAgentTelemetryComplete:goal?.childAgentTelemetryComplete??false,costBudgetUsd:goal?.costBudgetUsd??null,costUsedUsd:goal?.costUsedUsd??null,costTelemetryComplete:goal?.costTelemetryComplete??true,tokenExhausted:gate.tokenExhausted,timeExhausted:gate.timeExhausted,turnExhausted:gate.turnExhausted,toolCallExhausted:gate.toolCallExhausted,childAgentExhausted:gate.childAgentExhausted,costExhausted:gate.costExhausted}});
    throw Object.assign(new Error(gate.reason),{code:-32001});
  }
  function reserveDelegation(threadId){
    const goal=durableGoal(threadId),pending=Math.max(0,Number(pendingDelegations.get(threadId))||0);
    if(goal?.childAgentBudget!=null&&Number(goal.childAgentsUsed||0)+pending>=Number(goal.childAgentBudget)){
      throw Object.assign(new Error(`Goal budget exhausted: child-agent budget exhausted (${Number(goal.childAgentsUsed||0)+pending}/${goal.childAgentBudget}). Increase the exhausted budget before delegating more work.`),{code:-32001});
    }
    assertGoalBudget(threadId);
    pendingDelegations.set(threadId,pending+1);
    return ()=>{const next=Math.max(0,(Number(pendingDelegations.get(threadId))||1)-1);if(next)pendingDelegations.set(threadId,next);else pendingDelegations.delete(threadId)};
  }

  // Native threads persisted under a retired model provider are re-pointed at the selected provider and
  // lose their model, so resuming one never ships its transcript to a different vendor unattended.
  function migrateRetiredNativeThread(thread){
    if(thread?.runtime!=="native")return {thread,retiredProvider:false};
    const retiredProvider=isRetiredModelProvider(thread.providerMeta?.modelProvider),legacy=migrateLegacyNativeThread(thread,{provider:normalizeProviderId(state?.settings?.().modelProvider)});
    if(!legacy.changed)return {thread,retiredProvider};
    return {thread:threadStore.update(thread.id,{model:legacy.thread.model,providerMeta:legacy.thread.providerMeta},{touch:false})||legacy.thread,retiredProvider};
  }

  // Whether a revert starts the thread's harness conversation over: Grok and Antigravity, and
  // OpenCode where it runs on its ACP server (a remote environment; the local OpenCode server forks at the turn instead).
  // Cursor offers no rollback.
  function acpRestartsOnRevert(thread){
    if(["grok","antigravity","cursor","muse"].includes(thread?.runtime))return true;
    if(thread?.runtime!=="opencode")return false;
    const live=sessions.get(thread.id);if(live)return live instanceof AcpAgentSession;
    return threadRunsRemote(thread);
  }

  function sessionEnvironment(thread){
    const id=threadEnvironmentId(thread);
    if(id&&thread.runtime==="native"&&environments&&!environments.get(id))throw new Error("The thread's environment is unavailable. Enable it before sending.");
    return id;
  }
  // Whether a thread runs in a remote environment (an SSH or WSL profile), whose attachments the composer keeps on the remote host.
  function threadRunsRemote(thread){
    const environmentId=sessionEnvironment(thread);
    return Boolean(runtimeManager.remoteIo?.(threadRuntimeCwd(thread,environmentId),environmentId));
  }

  // A harness thread's session starts once at a time: a call while it starts (a second window sending, restart recovery racing a
  // send) waits for that start and then goes on as a later call would, so the thread never runs two harness processes or two
  // fresh sessions for a conversation the harness lost. A cancelled Native compaction lets the next start through immediately;
  // its own start checks the signal before it can publish anything. Each call counts as use of the session it returns.
  const sessionStarts=new Map();
  const usedSession=session=>{sessionUsed.set(session,now());return session};
  async function ensureSession(thread,context,options={}){
    const signal=options.compactSignal;signal?.throwIfAborted();
    const starting=sessionStarts.get(thread?.id);
    if(starting){
      // A close or reset while this call waited ended the start it waited on: the call fails as that start's own did, instead of
      // starting the harness again after the relay closed or in the environment it left.
      const generation=sessionGeneration;await starting.catch(()=>{});
      if(generation!==sessionGeneration)throw restartedWhileStarting();
      // A fork joining a submitted ACP start uses the session just as a fork arriving after startup does.
      // Reopening it from the old thread record here could turn Read only back into Auto-accept edits.
      if(relaySends(thread.runtime)&&!options.freshIfLost&&submissions.underWay(thread.id)&&sessions.has(thread.id))return usedSession(sessions.get(thread.id));
      return ensureSession(threadStore.get(thread.id)||thread,context,options);
    }
    const run=startSession(thread,context,options);sessionStarts.set(thread.id,run);
    const release=()=>{if(sessionStarts.get(thread.id)===run)sessionStarts.delete(thread.id)};
    signal?.addEventListener("abort",release,{once:true});
    try{return usedSession(await run)}finally{signal?.removeEventListener("abort",release);release()}
  }
  // A Muse Code compaction whose thread's host has to start first (Muse Code starts it only when needed: the first compaction since
  // Trebell started, one after the idle sweep let the host go or after a Stop ended it), which takes its time. A Stop meanwhile
  // (turn/interrupt) ends the compaction there with Muse Code's own words, before Muse is asked to compact, and the host that starts
  // stays the thread's, for its next message.
  const museCompactionStarts=new Map();
  async function museCompactionHost(thread,context){
    let stop;const stopped=new Promise((_resolve,reject)=>{stop=reject});
    const waiting={stopped:false,stop:()=>{waiting.stopped=true;stop(new Error(MUSE_COMPACTION_STOPPED))}},start=ensureSession(thread,context,{});start.catch(()=>{});
    museCompactionStarts.set(thread.id,waiting);
    try{const session=await Promise.race([start,stopped]);if(waiting.stopped)throw new Error(MUSE_COMPACTION_STOPPED);return session}
    finally{if(museCompactionStarts.get(thread.id)===waiting)museCompactionStarts.delete(thread.id)}
  }
  // The work a thread's live Muse Code session still follows past its turn (MuseAgentSession.followsWork), or its Claude Code still
  // runs in the background (ClaudeAgentSession.followsWork): a read of the thread says so on copies of those stored items
  // (stillRunning), so a window that opens the thread again, reloads or reconnects keeps their rows running until the work's own rows
  // settle them. Once the session is gone nothing says so, and their stored rows settle.
  function liveWorkSession(threadId){const session=sessions.get(String(threadId||""));return session instanceof MuseAgentSession&&session.observed.size||session instanceof ClaudeAgentSession&&session.live?.backgroundTasks.size||session instanceof OpenCodeAgentSession&&session.background.size?session:null}
  // OpenCode's subagents and commands that go on in the background are told the same way (OpenCodeAgentSession.followsWork).
  const liveWorkItem=(session,item)=>item?.runsPastTurn===true&&(item.status==="inProgress"||item.status==="pending")&&session.followsWork(item.id)?{...item,stillRunning:true}:item;
  function withLiveWork(threadId,turns){
    const session=liveWorkSession(threadId);if(!session||!Array.isArray(turns))return turns;
    return turns.map(turn=>{const items=Array.isArray(turn?.items)?turn.items.map(item=>liveWorkItem(session,item)):null;return items?.some((item,index)=>item!==turn.items[index])?{...turn,items}:turn});
  }
  function withLiveWorkEntries(threadId,page){
    const session=liveWorkSession(threadId);if(!session||!Array.isArray(page?.data))return page;
    return {...page,data:page.data.map(entry=>{const item=liveWorkItem(session,entry?.item);return item===entry?.item?entry:{...entry,item}})};
  }
  // A read of the thread gives the calls a turn that was stopped, failed or ended by a restart still had pending stopped, as finishTurn
  // ends them now: a build before it stored them pending, and the window would read them as calls that never ran (not run). The stored
  // thread is left as it is; the same list or page when no call changed.
  function withCutOffCalls(turns){
    if(!Array.isArray(turns))return turns;
    const read=turns.map(turnWithCutOffCallsStopped);return read.some((turn,index)=>turn!==turns[index])?read:turns;
  }
  function withCutOffCallEntries(thread,page){
    if(!Array.isArray(page?.data)||!page.data.some(entry=>cutOffCall(entry?.item)))return page;
    const cut=new Set((thread?.turns||[]).filter(cutOffTurn).map(turn=>turn.id));let changed=false;
    const data=page.data.map(entry=>{if(!cut.has(entry?.turnId)||!cutOffCall(entry.item))return entry;changed=true;return {...entry,item:{...entry.item,status:"stopped"}}});
    return changed?{...page,data}:page;
  }
  // The sessions the sweep may let go: an ACP or OpenCode harness's, but not one it keeps until its thread closes (see sessionLeftWork
  // above), whose harness ran a tool that can outlive its turn or can neither load nor resume a conversation, and a Muse Code one that
  // can resume its conversation. An ACP session's capabilities are known from its start, before it enters sessions.
  const sweptSession=session=>(session instanceof OpenCodeAgentSession||(session instanceof AcpAgentSession||session instanceof MuseAgentSession)&&session.resumable)&&!sessionLeftWork.has(session);
  // Muse Code says itself while work outlives its turn (MuseAgentSession.pendingBackgroundWork), so no tool keeps its session for good.
  function keepSession(session){if(sessionLeftWork.has(session)||session instanceof MuseAgentSession)return;sessionLeftWork.add(session);armSessionSweep()}
  function sweepIdleSessions(){
    const nowMs=now();
    for(const [threadId,session] of sessions){
      // A Muse Code session whose workflows, subagents or background commands still run is kept: they run in its host. Its idle
      // time runs from its last use or the last word from that work, its end too, after which Muse reports on it in a turn of its own.
      if(!sweptSession(session)||session.busy||session.activePrompt||session.pendingBackgroundWork||threadRequests.has(threadId))continue;
      if(nowMs-Math.max(sessionUsed.get(session)||0,Number(session.workHeardAt)||0)<SESSION_IDLE_MS||threadMetadata(threadId)?.status?.type==="active")continue;
      if(waitsOn(threadId))continue;
      sessions.delete(threadId);releaseSession(session,error=>log("Could not close an idle harness session: "+(error?.message||String(error))));
      // The windows hear it as Codex tells them of a thread it unloads: what they keep of the thread's turns (the Stops they sent,
      // thread-turn-notes.js) goes.
      emit("thread/closed",{threadId});
    }
  }
  // The sweep runs only while sessions holds a session it may let go: the first such session arms it, and the last one to leave, or
  // to become one it keeps (keepSession), stops it. Armed for good, it fired every minute on an idle server with no harness session at
  // all, and armed by any harness session, every minute for one it keeps, as for most harness chats, whose turns run a command (B22).
  function armSessionSweep(){
    const held=!closing&&[...sessions.values()].some(sweptSession);
    if(held&&!sessionSweep){sessionSweep=setInterval(sweepIdleSessions,SESSION_SWEEP_MS);sessionSweep.unref?.()}
    else if(!held&&sessionSweep){clearInterval(sessionSweep);sessionSweep=null}
  }
  // A session the relay lets go on its own (the idle sweep, a harness that died, a rewind that starts the conversation over) leaves
  // sessions at once and closes after: an ACP harness gets up to 5 s to answer session/close before its process tree is stopped. A
  // close or reset of the relay waits for those closes too (closeSessions), so no harness outlives the relay.
  const sessionReleases=new Set();
  function releaseSession(session,onError=()=>{}){
    const release=(async()=>session.close())().catch(onError).finally(()=>sessionReleases.delete(release));
    sessionReleases.add(release);return release;
  }
  // A close or reset of the relay (shutdown, another environment) ends the sessions still starting as well as the ones that run:
  // the harness processes they started stop, and a start that returns afterwards is closed, never kept, so the turn waiting on it
  // fails instead of running in a session of the harness as it was. A start that has not launched its harness by then never does,
  // and once the relay closes no start begins.
  const startingSessions=new Set(),outdated=new WeakSet();let sessionGeneration=0;
  // The starts closeRuntimeSessions ended (a harness's key changed while they started), refused as a reset refuses its own.
  const endedStarts=new WeakSet();
  const restartedWhileStarting=()=>new Error("The harness was restarted while this conversation was starting.");
  // harness: the runtime profile and environment the start is for (startingHarnesses), which closeRuntimeSessions goes by.
  const startingHarnesses=new WeakMap();
  // A harness's start waits for an install or update of that harness on its way, and an install waits for this start
  // (AgentRuntimeManager harnessStart): on Windows neither can replace or start a binary the other holds. The start is tracked from
  // before that wait, which can last as long as the install: a reset, or a close of its harness's sessions (a profile's sign-in method
  // or key changed) meanwhile, ends it as it ends one already starting, so it never starts the harness with the sign-in and
  // environment it was made with.
  async function startTracked(runtime,options,generation,harness=null){
    if(generation!==sessionGeneration)throw restartedWhileStarting();
    startingSessions.add(runtime);if(harness)startingHarnesses.set(runtime,harness);
    try{
      const release=harness?await runtimeManager.harnessStart?.(harness.instance?.kind):null;
      try{
        if(generation!==sessionGeneration||endedStarts.has(runtime))throw restartedWhileStarting();
        return await runtime.start(options);
      }finally{release?.()}
    }finally{startingSessions.delete(runtime)}
  }
  // A harness that failed where it runs (its session did not start, or a turn ended in its error) is asked again, once
  // (AgentRuntimeManager.recheck): the probe answer it started on is kept for a minute and may be one it no longer gives, as after a
  // `claude auth logout` in the person's own terminal. That check's answer replaces the kept one, so the next poll and the next
  // session start read it. harness: the runtime profile and environment a session runs in (sessionHarnesses); Trebell Native has
  // none. Only an error from the harness counts: a conversation the harness lost is no such failure (the harness ran to say so), nor
  // is a prompt that Trebell's own session refused (SessionRefusalError), nor a turn that the relay ended by closing its session
  // (closeThreadSession) or by a close or reset of the relay, and closeSessions stops waiting for a check still running (resetWaits).
  const sessionHarnesses=new WeakMap(),resetWaits=new Set(),closedSessions=new WeakSet();
  // The relay harnesses whose reply text the relay itself cuts into stretches at their tool calls, as textSegment items for the windows
  // that read segments (relaySegmentText). The GUI names the harnesses to segment. Native reports its own segments.
  // Track the session, not the selected profile: the person can switch while a turn is still running.
  const segmentedHarnesses=new Set((Array.isArray(harnessTextSegments)?harnessTextSegments:[]).filter(owner=>owner!=="codex"||typeof codexHost==="function")),segmentedSessions=new WeakSet();
  // The GUI opts into sends separately from reads, and names the harnesses. A relay without the model and profile checks takes none.
  const canCheckSends=typeof submitServices?.models==="function"&&typeof runtimeManager.instances==="function"&&typeof state?.settings==="function";
  const sendsTo=canCheckSends?harnessSendList(harnessSends).filter(owner=>owner==="native"||segmentedHarnesses.has(owner)):[];
  const relaySends=runtime=>runtime!=="native"&&sendsTo.includes(runtime);
  const failedWhereItRuns=(harness,error,generation,session=null)=>Boolean(harness)&&typeof runtimeManager.recheck==="function"&&!isHarnessSessionLost(error)&&!isSessionRefusal(error)&&!(session&&closedSessions.has(session))&&!closing&&generation===sessionGeneration;
  // The relay closes a thread's session whose turn may still run (an archive, a delete, a profile switch): whatever error the harness
  // ends that prompt with, the relay caused it. What that session still asked of the person goes with it (closeSession).
  function closeThreadSession(session,threadId){closedSessions.add(session);return closeSession(session,threadId)}
  // What Native's model is told of a call whose approval wait ended with no answer: the relay's close says it in its own words
  // (APPROVAL_CUT_OFF, which its row reads too), and any other end of the wait says the call did not run and may be tried again, with no
  // method name for the model to repeat.
  function unansweredApproval(error){
    if(error?.message===APPROVAL_CUT_OFF)throw error;
    throw new Error("Not run: the approval card was not answered, so nothing was done. It is safe to try again.",{cause:error});
  }
  // The addresses a session was given for the person's servers are good until it ends (CONNECT-REACH-01), whoever closes it.
  function withGiven(session,given){
    const close=session.close.bind(session);session.__given=given;
    session.close=async(...how)=>{try{return await close(...how)}finally{given.close()}};return session;
  }
  // The person's servers a message goes without stand in its turn, each once for its reason. It is Trebell's own word: the harness has not begun.
  function sayWithout(thread,turn,session){
    if(!connections)return;
    const {without}=session instanceof NativeAgentSession?connections.standing("native",{environmentId:sessionEnvironment(thread)}):session.__given??{};
    for(const gone of without?connections.goesWithout(thread.id,without):[]){
      const item=withoutItem(gone,runtimeHarnessLabel(thread.runtime));
      if(threadStore.addItem(thread.id,turn.id,item))emit("item/completed",{threadId:thread.id,turnId:turn.id,item,completedAtMs:now()});
    }
  }
  const alsoWithout=(context,threadId,answer)=>connections&&context?.hello?.features.has("connections")?{...answer,without:connections.withoutOf(threadId)}:answer;
  // A session the relay closes takes its thread's waiting approvals, questions and forms with it: they are answered as cancelled and
  // leave every window, so the next window to open is not asked them. They go
  // once the close has begun, so the harness already knows its turn is ending when their answers reach it.
  function closeSession(session,threadId){const closed=session.close();cancelThreadRequests(threadId);return closed}
  // The message a harness failure shows: the harness's own, and after it the advice of an answer that the harness cannot run or is
  // not signed in (withProbeAdvice); a check that still finds it ready leaves the message as it was, and so does a failure that says
  // itself the harness is signed out and how to sign in (signedOut, Muse Code's), whose check still runs for the next poll.
  async function harnessFailureMessage(harness,error){
    let wake,status=null;const reset=new Promise(resolve=>{wake=resolve});resetWaits.add(wake);
    try{status=await Promise.race([runtimeManager.recheck(harness.instance,{environmentId:harness.environmentId}),reset])}catch{}
    finally{resetWaits.delete(wake)}
    return error?.signedOut===true?error.message:withProbeAdvice(error?.message,status);
  }
  // The same failure with another message: its code and the rest of what it carries go with it.
  function withMessage(error,message){
    if(message===error?.message)return error;
    const next=Object.assign(new Error(message,{cause:error}),error&&typeof error==="object"?error:{});next.message=message;return next;
  }
  // freshIfLost: a turn is about to run, so a conversation the harness lost continues in a fresh session (see below); opening,
  // forking, compacting and rewinding a thread keep the lost-session error.
  async function startSession(thread,context,{permissionMode=null,model=null,freshIfLost=false,compactSignal=null,checkSelection=null,onStartup=null}={}){
    if(closing)throw new Error("The relay closed before the harness started.");
    checkSelection?.();
    const generation=sessionGeneration;
    if(thread?.runtime==="native"){
      const storedNamespaces=Array.isArray(thread.providerMeta?.dynamicToolNamespaces)?thread.providerMeta.dynamicToolNamespaces:[],activeNamespaces=expandableNativeToolNamespaces(storedNamespaces);
      if(activeNamespaces.length!==storedNamespaces.length){
        thread=threadStore.update(thread.id,{providerMeta:{...(thread.providerMeta||{}),dynamicToolNamespaces:activeNamespaces}},{touch:false});
      }
      const legacy=migrateRetiredNativeThread(thread);thread=legacy.thread;
      if(legacy.retiredProvider||isRetiredProviderModel(model))model=null;
    }
    let session=sessions.get(thread.id);
    // The groups of Trebell's own tools the person keeps from agents where the thread works. The thread goes on keeping its own.
    const keptFrom=thread?.runtime==="native"?toolsOffFor(thread):[],without=keptFrom.filter(name=>(thread.providerMeta?.dynamicToolNamespaces||[]).includes(name)).join(" ");
    if(session instanceof NativeAgentSession&&session.__trebellWithout!==without&&!session.turnActive){await session.close().catch(()=>{});sessions.delete(thread.id);session=null}
    if(session instanceof NativeAgentSession){
      const environmentId=sessionEnvironment(thread);
      const currentServers=nativeServers(environmentId),currentFingerprint=JSON.stringify(currentServers);
      if(session.__trebellMcpFingerprint!==currentFingerprint&&!session.turnActive){
        await session.close().catch(()=>{});sessions.delete(thread.id);session=null;
        journal?.record?.({runtime:"native",provider:thread.providerMeta?.modelProvider||null,environmentId,threadId:thread.id,category:"mcp",name:"native.mcp.reloaded",status:"completed",data:{serverCount:currentServers.length}});
      }
    }
    // An ACP harness whose process exited or was stopped starts again and resumes its conversation; one launched with another
    // permission mode (Cursor's and Grok's are launch arguments) is relaunched the same way. So is a
    // Muse Code session whose host died between turns, or whose mode is another host's launch flags or another session profile.
    if(session instanceof AcpAgentSession||session instanceof MuseAgentSession){
      const accessLevel=normalizePermissionMode(permissionMode||thread.providerMeta?.permissionProfile||"supervised");
      if(session.dead||(!session.busy&&session.needsRelaunch(accessLevel))){await session.close().catch(()=>{});sessions.delete(thread.id);session=null}
      else session.setPermissionMode(accessLevel);
    }
    // The person's servers may be others since it began. It takes them on its way where its harness can, and starts again for the message where not.
    if(session?.__given&&!session.busy&&session.__given.due()){
      if(session.takeServers)await session.takeServers(session.__given.renew().servers);
      else{await session.close().catch(()=>{});sessions.delete(thread.id);session=null}
    }
    // One that began before a change its next message takes (closeRuntimeSessions) starts again for that message.
    if(session&&outdated.has(session)&&!session.busy){await session.close().catch(()=>{});sessions.delete(thread.id);session=null}
    if(session)return session;
    // A session keeps the thread it starts from (its history, and the handlers that answer its requests), so it is built from a copy
    // of its own, never the store's shared one.
    if(threadStore.isShared?.(thread))thread=threadStore.get(thread.id)||thread;
    const effectivePermissionMode=normalizePermissionMode(permissionMode||thread.providerMeta?.permissionProfile||"supervised");
    checkSelection?.();
    const instances=runtimeManager.instances();
    const instance=checkSelection?instances.find(item=>item.id===(thread.runtimeInstanceId??thread.providerMeta?.runtimeInstanceId)&&item.kind===thread.runtime&&item.enabled!==false)
      :instances.find(item=>item.id===thread.runtimeInstanceId)||instances.find(item=>item.kind===thread.runtime)||runtimeManager.activeInstance();
    if(!instance)throw new Error("The selected profile is no longer available.");
    if(instance.kind==="codex")throw new Error("Codex uses the native Codex relay");
    const environmentId=sessionEnvironment(thread);
    // The start checks again a Muse Code whose model list failed (starting), and a harness that cannot run refuses it in the words
    // of its check's reason, when it has one, not those for Settings (its Refresh). An install of it on its way ends first, so the
    // check reads the binary the session will start.
    await runtimeManager.untilInstalled?.(instance.kind);compactSignal?.throwIfAborted();checkSelection?.();
    if(onStartup&&generation===sessionGeneration&&!closing)onStartup("check");
    const status=await runtimeManager.probe(instance,{environmentId,starting:true});compactSignal?.throwIfAborted();checkSelection?.();
    if(!status.available)throw new Error(status.reason||status.message||`${status.name} is unavailable`);
    // A profile on an API key starts only with its key, whatever status was kept from before the key went (keyRefusal): without it the
    // harness would run on a login of its own.
    const keyRefused=runtimeManager.keyRefusal?.(instance,environmentId);if(keyRefused)throw new Error(keyRefused.message);
    const runtimeCwd=threadRuntimeCwd(thread,environmentId);const spawnProcess=runtimeManager.processSpawner(instance,environmentId);const remoteIo=runtimeManager.remoteIo(runtimeCwd,environmentId);
    // The environment of the version the status read: OpenCode on its API keys leaves its stored sign-ins out by its line (childEnv).
    const common={cwd:runtimeCwd,env:runtimeManager.childEnv(instance,{version:status.version||null}),authMethod:runtimeManager.authMethod?.(instance)||"sign-in",permissionMode:effectivePermissionMode,onPermission:request=>context.permission(thread,request),onQuestion:request=>context.userQuestion(thread,request),onUpdate:params=>handleUpdate(thread.id,params),version};
    if(instance.kind==="native"){
      if(typeof nativeProviderTurn!=="function")throw new Error("Trebell Native provider transport is unavailable");
      const namespaceNames=new Set((thread.providerMeta?.dynamicToolNamespaces||[]).filter(name=>!keptFrom.includes(name))),developerText=developerTextWithout(thread.providerMeta?.developerInstructions,keptFrom),projectless=Boolean(thread.providerMeta?.projectless);
      const nativeProviderId=thread.providerMeta?.modelProvider||state?.settings?.().modelProvider||null;
      const stableOutputTools=providerFeatureEnabled(nativeProviderId,"promptCaching")||providerFeatureEnabled(nativeProviderId,"explicitCacheControl");
      // Native's tools (native-configuration.mjs): background processes always, the specialized namespaces the thread's messages chose.
      const platformTools=platformDynamicToolNamespaces(nativeToolNamespaceOptions({projectless,stableOutputTools,selected:{
        browser:namespaceNames.has("trebell_browser"),computer:namespaceNames.has("trebell_computer"),
        sourceControl:namespaceNames.has("trebell_source_control"),delegation:namespaceNames.has("trebell_delegate"),
      }}));
      const repoIo=remoteIo?createRemoteContextIo({environments,environmentId,root:runtimeCwd}):null;
      const environmentProfile=environmentId&&environments?environments.get(environmentId):null;
      const mcpServers=nativeServers(environmentId);
      const tools=[...platformTools];
      const exposeToolNamespaces=namespaces=>{
        for(const namespace of Array.isArray(namespaces)?namespaces:[]){
          if(!namespace?.name)continue;
          const index=tools.findIndex(item=>item?.name===namespace.name);
          if(index<0){tools.push(namespace);continue}
          const current=tools[index],byName=new Map((current.tools||[]).map(item=>[item.name,item]));for(const item of namespace.tools||[])byName.set(item.name,item);
          tools[index]={...current,...namespace,tools:[...byName.values()]};
        }
      };
      // The outputs this session stored from a read of the project or of an attachment (nativeReadTool), which open without asking as
      // that read did (nativeProjectReadNeedsNoApproval's storedRead).
      const storedReads=new Set();
      const outputStore=new NativeToolOutputStore({
        directory:join(trebellHome(runtimeManager.env||process.env),"tool-outputs",String(thread.id).replace(/[^a-zA-Z0-9._-]/g,"_")),
        onVirtualized:info=>{
          if(info?.handle&&nativeReadTool(info.namespace,info.name))storedReads.add(info.handle);
          if(!stableOutputTools)exposeToolNamespaces(platformDynamicToolNamespaces({repository:false,output:true,workspaceTools:false,terminal:false,browser:false,computer:false,sourceControl:false,delegation:false}));
          journal?.record?.({runtime:"native",provider:thread.providerMeta?.modelProvider||null,environmentId,threadId:thread.id,category:"tool",name:info.archived?"native.tool_output.archived":"native.tool_output.virtualized",status:"completed",data:{handle:info.handle,totalBytes:info.totalBytes,namespace:info.namespace||null,name:info.name||null}});
        },
      });
      const mcpBroker=new NativeMcpBroker({
        servers:mcpServers,cwd:runtimeCwd,environments,environmentId,localEnvironment:runtimeManager.childEnv(instance),remoteEnvironmentNames:runtimeManager.childEnvironmentKeys(instance),version,
        // What this session learns of a server on this computer is what is known of it (CONNECT-SERVERS-01).
        ...(connections?{cover:text=>connections.cover(text),onServer:environmentId?null:(server,told)=>void connections.learnedFrom(server,told)}:{}),
        onElicitation:async({server,params})=>context.serverRequest("mcpServer/elicitation/request",{
          ...params,threadId:thread.id,serverName:server.name,_meta:{...(params?._meta||{}),trebell_source:"native",mcp_server_id:server.id},
        }),
        onEvent:event=>journal?.record?.({runtime:"native",provider:thread.providerMeta?.modelProvider||null,environmentId,threadId:thread.id,category:"mcp",name:event.name,status:event.status,data:event.data||{}}),
      });
      const mcpTools=await mcpBroker.connect();
      if(compactSignal?.aborted){await mcpBroker.close();compactSignal.throwIfAborted()}
      const mcpDiscovery=mcpBroker.discoveryNamespace();if(mcpDiscovery)tools.push(mcpDiscovery);
      // The thread's history may name process handles from before a restart; the processes it starts now get later ones.
      nativeBackgroundProcesses.reserveHandles(thread.id,highestProcessHandle(thread));
      // The thread's attachments on this machine and their extracted text, which its reads (read_file, and read_source for a range of
      // lines) open where they are at every access level (native-attached-files.mjs): those its earlier messages carried, and each new
      // message's as it goes (turn/start, steer).
      // A thread in a remote environment keeps its attachments on that host, inside its workspace, so it has none of these.
      const attachedFiles=remoteIo?null:new NativeAttachedFiles({platform:runtimeManager.platform||process.platform,root:runtimeCwd});
      attachedFiles?.addThread(threadStore.get(thread.id)||thread,{home:documentHome});
      const attachedFile=attachedFiles?path=>attachedFiles.find(path):null;
      const nativeBuiltins=createNativeBuiltins({
        root:runtimeCwd,environments,environmentId,environment:runtimeManager.env||process.env,platform:runtimeManager.platform||process.platform,
        backgroundProcesses:nativeBackgroundProcesses,threadId:thread.id,environmentNames:runtimeManager.childEnvironmentKeys(instance),attachedFile,
        observeCommand:call=>observeNativeCommand(thread.id,runtime,call),
      });
      const nativeSourceControl=!projectless&&namespaceNames.has("trebell_source_control")?createNativeSourceControl({
        root:runtimeCwd,environments,environmentId,environment:runtimeManager.env||process.env,platform:runtimeManager.platform||process.platform,environmentNames:runtimeManager.childEnvironmentKeys(instance),
      }):null;
      const discoverRepositoryTools=!projectless?({query,limit=8}={})=>{
        const result=discoverRepositoryCapabilities(tools,{query,limit});
        journal?.record?.({runtime:"native",provider:thread.providerMeta?.modelProvider||null,environmentId,threadId:thread.id,category:"tool",name:"native.repository.discovered",status:"completed",data:{query:result.query.slice(0,300),count:result.capabilities.length,tools:result.capabilities.map(item=>item.name)}});
        return result;
      }:null;
      const nativeSessionGrants=new Set();
      const executeTool=createNativeToolExecutor({
        contextEngine,root:runtimeCwd,repository:!projectless,io:repoIo,knowledgeService:repositoryKnowledge,environmentId,mcpBroker,
        discoverRepositoryTools,directTool:requested=>exposedToolNamed(tools,requested),outputStore,
        projectAvailable:!projectless,attachedSource:attachedFiles?(name,args)=>name==="search_code"?attachedFiles.searchCode(args):attachedFiles.readSource(args):null,
        policyContext:()=>({...nativePolicyContext({
          permissionProfile:normalizePermissionMode((threadMetadata(thread.id)||thread)?.providerMeta?.permissionProfile||effectivePermissionMode),workspace:runtimeCwd,projectAvailable:!projectless,
          desktopAvailable:namespaceNames.has("trebell_browser")||namespaceNames.has("trebell_computer"),delegationAvailable:namespaceNames.has("trebell_delegate"),
          environmentType:environmentProfile?.type||"local",
        }),...(attachedFile?{attachedFile}:{})}),
        executeShared:async call=>{
          if(["trebell_workspace","trebell_terminal","trebell_process"].includes(call.namespace))return nativeBuiltins(call);
          if(call.namespace==="trebell_source_control"&&call.name!=="link_pull_request"){
            if(!nativeSourceControl)throw new Error("Native source control is unavailable for this thread");
            const startedAt=now();journal?.record?.({runtime:"native",provider:thread.providerMeta?.modelProvider||null,environmentId,threadId:thread.id,category:"source-control",name:`source_control.${call.name}`,status:"running",data:{tool:call.name}});
            try{
              const result=await nativeSourceControl(call),gitInfo=result?.info||result;
              journal?.record?.({runtime:"native",provider:thread.providerMeta?.modelProvider||null,environmentId,threadId:thread.id,category:"source-control",name:`source_control.${call.name}`,status:"completed",data:{tool:call.name,durationMs:now()-startedAt}});
              emit("thread/sourceControl/updated",{threadId:thread.id,tool:call.name,gitInfo:gitInfo&&typeof gitInfo==="object"?gitInfo:null});
              return result;
            }
            catch(error){journal?.record?.({runtime:"native",provider:thread.providerMeta?.modelProvider||null,environmentId,threadId:thread.id,category:"source-control",name:`source_control.${call.name}`,status:"failed",data:{tool:call.name,durationMs:now()-startedAt,message:redactSecretText(error?.message||String(error),{environment:runtimeManager.env||process.env})}});throw error}
          }
          const current=turnWindows.get(thread.id);
          if(call.namespace==="trebell_source_control"||call.namespace==="trebell_delegate"){
            if(call.namespace==="trebell_source_control"&&!nativeSourceControl)throw new Error("Native source control is unavailable for this thread");
            return answerThreadTool(call,{
              ...nativeThreadTools,thread:threadMetadata(thread.id)||thread,
              linked:key=>{
                const attachment=agentAttachments(state,thread.id,{now,newId}).find(item=>item.attachmentType==="pull_request"&&item.identityKey===key);
                if(attachment)emit("thread/attachment/updated",{threadId:thread.id,attachmentType:attachment.attachmentType,attachmentId:attachment.id,operation:"created"});
              },
              delegate:params=>request(current?.sender||context,"thread/delegate",params,{delegatedRuntime:thread.runtime,signal:call.signal}),
            });
          }
          // Capture the access the gateway authorized, not the permission the session first started with or the answering
          // window's pick. A call waiting for a window keeps that level until it is offered.
          const params={threadId:thread.id,turnId:current?.turnId||lastTurnOf(thread.id)?.id||null,callId:call.id||newId(),namespace:call.namespace,tool:call.name,arguments:call.arguments};
          return context.serverRequest("item/tool/call",params,thread.id,call.signal,{permissionMode:normalizePermissionMode(call.context.permissionProfile)});
        },
        confirm:async({call,authorization})=>{
          // A session grant lives as long as this Native session: a new thread, or a restarted server, asks again.
          const grant=nativeApprovalGrantKey(call,authorization);if(nativeSessionGrants.has(grant))return "accept";
          // A read, listing or search inside the project runs without asking in Supervised and Auto-accept edits, as in the other
          // harnesses; its path is placed as the workspace tools place it, so one that leads out of the project still asks.
          // An attached file is the person's own, so its read runs without asking too.
          const inside=path=>attachedFile?.(path)?Promise.resolve(true):safeWorkspacePath(runtimeCwd,path,{environments,environmentId,mustExist:false}).then(()=>true);
          if(await nativeProjectReadNeedsNoApproval(call,authorization,{inside,storedRead:handle=>storedReads.has(handle)}))return "accept";
          // The card says what the call does and why its access level asks, in the person's words (nativeApprovalCard).
          const card=nativeApprovalCard(call,authorization);
          // The call's row says its card waits until the card is answered, so a restart after Trebell was killed with it waiting,
          // when no close answered it, still shows it did not run (the thread store's reconcileRestart).
          const waiting=call.id?String(call.id):"",cardId=call.id||newId();markAwaitingApproval(thread.id,waiting,true);
          const kind=authorization.action?.kind||"other",changes=await withPresentText(changesOfCall({kind,rawInput:nativeToolArguments(call,authorization)}),{workspace:thread.cwd,read:presentText(thread)});
          const result=await context.serverRequest("item/tool/requestApproval",approvalCard({threadId:thread.id,trebellRefusal:["note","stop"],reason:card.reason,trebellTitle:card.title,...(card.command?{command:card.command}:{}),trebellNotice:card.notice,toolCall:{toolCallId:cardId,title:`${call.namespace}/${call.name}`,kind,rawInput:call.arguments,policy:{riskLevel:authorization.action?.riskLevel,reversibility:authorization.action?.reversibility,externalSideEffect:authorization.action?.externalSideEffect}}},{workspace:thread.cwd,changes}),thread.id,null,{takesNote:true}).catch(unansweredApproval).finally(()=>markAwaitingApproval(thread.id,waiting,false));
          // A card a close of the session answered was declined by nobody: the call did not run, which the gateway then reports (notRun).
          const closed=closedCards.get(thread.id+":"+String(cardId));if(closed)throw new Error(closed);
          const {decision,note}=refusalOf(result);
          // A declined call of any tool (an app's too) reads as declined on its row (agentToolRefusal).
          if(/^(?:decline|cancel)/.test(decision))declineToolCall(thread.id,call.id,{note});
          if(decision==="acceptForSession"){nativeSessionGrants.add(grant);return "accept"}
          return note?{decision,note}:decision;
        },
        onEvent:event=>journal?.record?.({runtime:"native",provider:thread.providerMeta?.modelProvider||null,environmentId,threadId:thread.id,category:"tool",name:event.name,status:event.status,data:event.data||{}}),
      });
      const storedCompaction=thread.providerMeta?.nativeCompaction||null;
      const compactionBoundary=storedCompaction?.throughTurnId&&thread.turns?.some(turn=>String(turn.id)===String(storedCompaction.throughTurnId))?storedCompaction:null;
      const compactedMessage=compactionBoundary?nativeCompactionMessage(compactionBoundary.summary):null;
      // Native updates name the session that sent them, so a draft's frames, a text segment and a run of reasoning belong to the turn that
      // session is running. A segment's text and a run of reasoning say nothing a classic window sees (the provider's answer was already
      // coming), so neither ends the wait for the provider, which classic windows read as before.
      const runtime=new NativeAgentSession({
        ...common,streamDrafts:true,streamSegments:true,streamReasoning:true,onUpdate:params=>{const type=params?.update?.sessionUpdate;if(!NATIVE_SEGMENT_UPDATES.has(type)&&!NATIVE_REASONING_UPDATES.has(type))endProviderWait(thread.id);handleUpdate(thread.id,params,runtime)},provider:thread.providerMeta?.modelProvider||state?.settings?.().modelProvider||null,model:model||thread.model||null,reasoningEffort:configuredReasoningEffort(state?.settings?.()||{},"native",thread.providerMeta?.modelProvider||state?.settings?.().modelProvider||null,model||thread.model||null),serviceTier:configuredModelServiceTier(state?.settings?.()||{},"native",thread.providerMeta?.modelProvider||state?.settings?.().modelProvider||null,model||thread.model||null),
        // The shared configuration's gate, window and server compaction threshold (native-configuration.mjs); turn/start applies the
        // window and threshold again for the model each message runs.
        ...nativeSessionSettings({provider:thread.providerMeta?.modelProvider||state?.settings?.().modelProvider||null,model:model||thread.model||null}),
        tools,executeTool,toolOutputStore:outputStore,
        onClose:()=>mcpBroker.close(),mcpFailures:()=>mcpBroker.failures(),
        // Each call the loop sends ends a wait to send it again: the call's phase comes back (callSentAgain).
        providerTurn:request=>{callSentAgain(thread.id);return nativeProviderTurn(request)},initialMessages:[
          {role:"system",content:nativeSystemPrompt({tools,permissionMode:effectivePermissionMode,projectless})},
          ...(developerText?[{role:"developer",content:developerText}]:[]),
          ...(compactedMessage?[compactedMessage]:[]),
          ...nativeMessagesFromThread(thread,{afterTurnId:compactionBoundary?.throughTurnId||null}),
        ],onEvent:event=>{
          const current=threadStore.get(thread.id)||thread,providerId=current?.providerMeta?.modelProvider||state?.settings?.().modelProvider||null;
          const category=String(event?.name||"").startsWith("native.model.")?"model":String(event?.name||"").startsWith("native.tool.")?"tool":"turn";
          const active=[...(current?.turns||[])].reverse().find(item=>item?.status==="inProgress"),activeTurnId=active?.id||null;
          // A request the provider has not answered yet says so after a while (providerWaits), and so does each time the loop sends it
          // again: a retry, after its delay, or at once without an image the provider refused. Any other model event, or an update, ends that wait.
          if(event?.name==="native.model.requested")awaitProvider(thread.id,activeTurnId,providerId);
          else if(event?.name==="native.model.retrying"||event?.name==="native.model.image_rejected")awaitProvider(thread.id,activeTurnId,providerId,event.data?.delayMs);
          else if(category==="model")endProviderWait(thread.id);
          if(event?.name==="native.model.requested"){
            const count=Math.max(0,Math.floor(Number(event?.data?.modelTurn)||0));
            if(active&&count>Number(active.modelTurns||0))threadStore.updateTurn(thread.id,active.id,{modelTurns:count});
          }
          // The turn goes on while the request waits for the network, and its retry row says so, as Codex's does. A window whose hello
          // switched phases on gets the wait as a phase instead (nativeTurnWork), so it gets none of these rows.
          if(event?.name==="native.model.retrying"&&event.data?.waitingForNetwork===true&&activeTurnId)emit("error",{threadId:thread.id,turnId:activeTurnId,willRetry:true,error:{message:nativeNetworkWaitMessage(event.data)}},notToPhaseWindows);
          // So does a wait for an overloaded or failing provider.
          else if(event?.name==="native.model.retrying"&&event.data?.waitingForProvider===true&&activeTurnId)emit("error",{threadId:thread.id,turnId:activeTurnId,willRetry:true,error:{message:nativeProviderBusyWaitMessage(MODEL_PROVIDERS[providerId]?.name,event.data)}},notToPhaseWindows);
          // So does a wait for a provider that limits requests: up to 6 waits of up to a minute each were silent.
          else if(event?.name==="native.model.retrying"&&event.data?.rateLimited===true&&activeTurnId)emit("error",{threadId:thread.id,turnId:activeTurnId,willRetry:true,error:{message:nativeRateLimitWaitMessage(event.data,providerId)}},notToPhaseWindows);
          if(event?.name==="native.model.completed"&&event.data?.compaction===true)runtime.__compactionSpeed=nativeSpeed(event.data);
          nativeTurnWork(thread.id,activeTurnId,event,{providerId,session:runtime});
          // Native's loop takes in all that was sent into its turn at once.
          if(event?.name==="native.steering.applied")messageRead(thread.id);
          journal?.record?.({runtime:"native",provider:providerId,environmentId:current?.providerMeta?.environmentId??null,threadId:thread.id,turnId:activeTurnId,category,name:event.name,status:event.status,data:event.data||{}});
        },
      });
      runtime.__trebellMcpFingerprint=JSON.stringify(mcpServers);runtime.__trebellWithout=without;runtime.__attachedFiles=attachedFiles;
      const started=await runtime.start({providerSessionId:thread.providerSessionId||null,model:model||thread.model||null});
      if(compactSignal?.aborted||generation!==sessionGeneration||sessions.has(thread.id)){
        await runtime.close().catch(()=>{});compactSignal?.throwIfAborted();throw restartedWhileStarting();
      }
      const discoveredMeta=threadMetadata(thread.id)?.providerMeta||{};
      // A started session is not activity: opening a thread starts it, and the thread keeps its place in the list.
      threadStore.update(thread.id,{providerSessionId:started.session.sessionId,providerMeta:{...discoveredMeta,initialize:started.initialize,setup:started.session,nativeMcp:{namespaces:mcpTools.map(item=>item.name),failures:mcpBroker.failures()}},model:model||started.session.models?.currentModelId||thread.model||null},{touch:false});
      sessions.set(thread.id,runtime);return runtime;
    }
    const projectless=Boolean(thread.providerMeta?.projectless),repositoryMcp=!projectless&&!remoteIo&&contextEngine?repositoryMcpProcessConfig({root:runtimeCwd,env:runtimeManager.env||process.env}):null;
    // OpenCode on another computer speaks the open protocol, as Cursor does.
    const settled=state?.settings?.().mcpServers||[],overAcp=!["claude","opencode"].includes(instance.kind)||Boolean(remoteIo)&&instance.kind==="opencode",ownServers={};
    if(instance.kind==="claude"&&contextEngine){
      const repoIo=remoteIo?createRemoteContextIo({environments,environmentId,root:runtimeCwd}):null;
      ownServers.trebell_repository=await createClaudeRepositoryMcp({contextEngine,root:runtimeCwd,io:repoIo,knowledgeService:repositoryKnowledge,environmentId,version});
    }
    // What a session gets of the person's servers and goes without (CONNECT-REACH-01), each in the form its harness takes.
    const givenTo=()=>connections?.forSession(instance.kind,{environmentId,elsewhere:instance.kind==="opencode"&&!remoteIo?addressElsewhere(instance.serverUrl):null,...(overAcp&&instance.kind==="opencode"?{as:"acp"}:{})})??null;
    const overAcpServers=given=>mergeAcpMcpServers(given?given.servers:acpMcpServersForSession(settled,{runtime:instance.kind,environmentId}),repositoryMcp);
    const claudeServers=given=>({...(given?given.servers:claudeMcpServersForSession(settled,{environmentId})),...ownServers});
    // A Claude Code thread on this machine reads the files its earlier messages carried, and their extracted text, at every access level
    // as it reads a new message's (ClaudeAgentSession.addThread), also in a session that starts after a restart, a reopen or a fork. A
    // thread in a remote environment keeps its attachments on that host, inside its workspace.
    // An MCP server's question Claude Code hands on goes to the window's card for MCP requests under the server's own name. One that asks
    // only to go on offers Allow session (persist), which the session itself remembers; the card leaves the window when Claude Code
    // withdraws the question (signal).
    const claudeElicitation=({serverName,params,sessionGrant=false,signal=null})=>context.serverRequest("mcpServer/elicitation/request",{
      ...params,threadId:thread.id,serverName,_meta:{trebell_source:"claude",...(sessionGrant?{persist:["session"]}:{})},
    },thread.id,signal);
    const claudeSession=given=>{
      const session=new ClaudeAgentSession({...common,command:runtimeManager.executable(instance),spawnProcess,launchGate:runtimeManager.harnessStart?()=>runtimeManager.harnessStart(instance.kind):null,onSent:id=>outside.sent(thread.id,id),capabilityScope:environmentId||"",autoCompactWindow:instance.autoCompactWindow||null,forkFromSessionId:thread.providerMeta?.claudeFork?.sourceSessionId||null,resumeSessionAt:thread.providerMeta?.claudeFork?.resumeSessionAt||null,persistedTurns:claudePersistedTurns(threadStore.get(thread.id)||thread),totals:state?.claudeTotals?.(thread.id)??null,onWakeTurn:promise=>startWakeTurn(thread.id,promise,context),onElicitation:claudeElicitation,mcpServers:claudeServers(given),...(claudeSdk?{sdk:claudeSdk}:{})});
      if(!remoteIo)session.addThread(threadStore.get(thread.id)||thread,{home:documentHome});
      return session;
    };
    const sessionWith=given=>instance.kind==="claude"
      ?claudeSession(given)
      :instance.kind==="opencode"
      ?(remoteIo
        ?new AcpAgentSession({...common,runtime:"opencode",command:runtimeManager.executable(instance),args:["acp"],spawnProcess,remoteIo,version,onElicitation:request=>context.elicitation(thread,request),mcpServers:overAcpServers(given)})
        :(/(?:^|\s)v?2\./i.test(String(status.version||""))
          ?new OpenCode2AgentSession({...common,onWakeTurn:promise=>startWakeTurn(thread.id,promise,context),version:status.version,command:runtimeManager.executable(instance),serverUrl:instance.serverUrl||null,repositoryMcp,servers:given?.servers??[]})
          :new OpenCodeAgentSession({...common,onWakeTurn:promise=>startWakeTurn(thread.id,promise,context),command:runtimeManager.executable(instance),serverUrl:instance.serverUrl||null,repositoryMcp,servers:given?.servers??[]})))
      // Muse Code through Meta's SDK on a `muse serve` of Trebell's own, the thread's model and Thinking level resolved against the
      // list its status check read, with the MCP servers the ACP harnesses get and the report turns Muse starts itself as wake turns.
      :instance.kind==="muse"
      ?new MuseAgentSession({...common,command:runtimeManager.executable(instance),modelCatalog:()=>runtimeManager.museModelCatalog?.(instance)||null,mcpServers:overAcpServers(given),onWakeTurn:promise=>startWakeTurn(thread.id,promise,context)})
      :new AcpAgentSession({...common,runtime:instance.kind,command:runtimeManager.executable(instance),args:runtimeManager.acpArgs(instance,effectivePermissionMode,runtimeCwd,{version:status.version}),argsForPermission:mode=>runtimeManager.acpArgs(instance,mode,runtimeCwd,{version:status.version}),processCwd:instance.kind==="antigravity"&&!remoteIo?dirname(runtimeManager.executable(instance)):null,runTempRoot:instance.kind==="antigravity"&&!remoteIo?acpRuntimeTempRoot(runtimeManager.childEnv(instance),"antigravity"):null,attachmentsDir:instance.kind==="antigravity"&&!remoteIo?join(trebellHome(runtimeManager.env||process.env),"attachments"):null,onWakeTurn:promise=>startWakeTurn(thread.id,promise,context),spawnProcess,remoteIo,version,onElicitation:request=>context.elicitation(thread,request),mcpServers:overAcpServers(given)});
    const create=()=>{const given=givenTo();return given?withGiven(sessionWith(given),given):sessionWith(null)};
    let runtime=create(),started,lost=null;
    // A Cursor thread runs in the Plan mode it last ran in until a turn names another (also after a restart).
    const prepare=()=>{if(runtime instanceof AcpAgentSession&&instance.kind==="cursor")runtime.setCollaborationMode((threadMetadata(thread.id)||thread)?.settings?.collaborationMode?.mode||"default")};
    prepare();
    // Antigravity's model list is the one its sessions report, also when the thread's model turns out not to be offered.
    const reportModels=()=>{if(runtime instanceof AcpAgentSession&&instance.kind==="antigravity"&&runtime.sessionSetup)runtimeManager.rememberAcpSessionModels?.(instance,runtime.sessionSetup,{environmentId})};
    const savedSessionId=thread.providerSessionId||null,requestedModel=model||thread.model||null;
    // A start that failed asks the harness again once (harnessFailureMessage), also after the fresh session a lost conversation
    // took, and fails with that check's advice beside the harness's own message.
    const harness={instance,environmentId};
    const startFailure=async error=>failedWhereItRuns(harness,error,generation)?withMessage(error,await harnessFailureMessage(harness,error)):error;
    // A start that a close or reset of the relay, or of this harness's sessions, ended is refused, never kept or failed as the harness's.
    const ended=()=>generation!==sessionGeneration||endedStarts.has(runtime);
    // This callback is scoped to this attempt. It is never installed on the reusable session or sent in ACP params.
    const start=providerSessionId=>{
      const starting=runtime;
      const report=onStartup?step=>{if(!closing&&runtime===starting&&!ended())onStartup(step)}:null;
      return startTracked(starting,{providerSessionId,model:requestedModel,...(report?{onStartup:report}:{})},generation,harness);
    };
    try{started=await start(savedSessionId)}
    catch(error){
      reportModels();await runtime.close().catch(()=>{});
      if(ended())throw restartedWhileStarting();
      checkSelection?.();
      // A harness that no longer has the thread's conversation continues it in one fresh session, whose first prompt hands the
      // earlier messages over. A harness that cannot run at all fails as it is, and so does the
      // fresh session's start: a lost conversation never loops.
      if(!freshIfLost||!savedSessionId||!isHarnessSessionLost(error))throw await startFailure(error);
      lost={previousSessionId:String(savedSessionId),reason:error.message};
      runtime=create();prepare();
      try{started=await start(null)}
      catch(freshError){reportModels();await runtime.close().catch(()=>{});if(ended())throw restartedWhileStarting();recordResumeFallback(thread,{...lost,sessionId:null,error:freshError});throw await startFailure(freshError)}
    }
    if(ended()){await runtime.close().catch(()=>{});throw restartedWhileStarting()}
    // A stale cold start must not publish its session or overwrite this thread's saved model.
    try{checkSelection?.()}catch(error){await runtime.close().catch(()=>{});throw error}
    runtime.__billed=harnessBilling(instance,status.account);
    sessionHarnesses.set(runtime,harness);if(segmentedHarnesses.has(instance.kind))segmentedSessions.add(runtime);
    reportModels();sessionModelReports.set(runtime,reportModels);
    const discoveredMeta=threadMetadata(thread.id)?.providerMeta||{};
    // A resumed session keeps the thread's id; an ACP session reports the model it actually runs (an alias resolves to the real id).
    // The start is not activity either: opening a Claude Code thread starts its session and keeps the thread's place in the list.
    threadStore.update(thread.id,{providerSessionId:started.session.sessionId||(lost?"":thread.providerSessionId)||"",providerMeta:{...discoveredMeta,initialize:started.initialize,setup:started.session},model:(runtime instanceof AcpAgentSession?runtime.model:null)||model||started.session.models?.currentModelId||thread.model||null},{touch:false});
    if(lost)beginHistoryHandoff(thread,{...lost,sessionId:started.session.sessionId||""});
    sessions.set(thread.id,runtime);return runtime;
  }

  function diagnosticText(value){return redactSecretText(String(value||""),{environment:runtimeManager.env||process.env}).slice(0,500)}
  function recordResumeFallback(thread,{previousSessionId,sessionId,reason,error=null}){
    journal?.record?.({runtime:thread.runtime,provider:agentProviderIdentity(thread),environmentId:thread.providerMeta?.environmentId??null,threadId:thread.id,category:"turn",name:"agent.session.resume_fallback",status:error?"error":"completed",data:{lostSessionId:previousSessionId||null,sessionId:sessionId||null,reason:diagnosticText(reason),...(error?{error:diagnosticText(error?.message||error)}:{})}});
  }
  // A fresh session took over a conversation its harness lost. The thread's earlier messages wait on the thread (a restart keeps
  // them waiting) for the first prompt that reaches the new session; a turn that fails before then leaves them waiting.
  function beginHistoryHandoff(thread,{previousSessionId,sessionId,reason,tooBig=false}){
    const meta=threadMetadata(thread.id)?.providerMeta||{};
    threadStore.update(thread.id,{providerMeta:{...meta,historyHandoff:{status:"pending",runtime:thread.runtime,previousSessionId,sessionId,reason:diagnosticText(reason),...(tooBig?{tooBig}:{}),at:now()}}});
    recordResumeFallback(thread,{previousSessionId,sessionId,reason});
  }
  // The waiting handoff as the prompt's trebell.thread_history entry for turnId's prompt: the thread's earlier conversation, without
  // the turn's own message (excludeTurnId), or null when nothing waits. One turn at a time carries it (handoffTurns): a turn started
  // while that one still runs (a second window, restart recovery racing a send) sends without it, so it goes over once.
  const handoffTurns=new Map();
  function pendingHistoryHandoff(threadId,turnId,{excludeTurnId=null}={}){
    const meta=threadMetadata(threadId);if(!meta||meta.runtime==="native"||meta.providerMeta?.historyHandoff?.status!=="pending")return null;
    const thread=threadStore.get(threadId);if(!thread)return null;
    const carrier=handoffTurns.get(threadId);if(carrier!==turnId&&thread.turns.some(turn=>turn?.id===carrier&&turn.status==="inProgress"))return null;
    handoffTurns.set(threadId,turnId);
    const waiting=meta.providerMeta.historyHandoff,history=threadHistoryHandoff(thread.turns,{harness:runtimeHarnessLabel(thread.runtime),excludeTurnId,fork:Boolean(waiting.fork),revert:Boolean(waiting.revert),compact:Boolean(waiting.compact),tooBig:Boolean(waiting.tooBig)});
    return {history,context:history?{"trebell.thread_history":{kind:"application",value:history.text}}:{}};
  }
  // The prompt options that tell when the prompt carrying a waiting handoff reached the harness.
  function handoffDelivery(threadId,turnId,pending){return pending?{onDelivered:()=>deliverHistoryHandoff(threadId,turnId,pending.history)}:{}}
  // A prompt's onDelivered: the history handoff's (handoffDelivery), and delivered, the turn's own (awaitDelivery), when it has one.
  function deliveryOptions(handoff,delivered){
    if(typeof delivered!=="function")return handoff;
    const told=handoff?.onDelivered;return {...handoff,onDelivered:()=>{delivered();told?.()}};
  }
  // The row a turn keeps when its prompt handed a thread's earlier messages to a fresh session, live and after a reload: what
  // happened, in Trebell's words. It is not a failure.
  function sessionHandoffItem(turnId,handoff,history){
    const harness=runtimeHarnessLabel(handoff.runtime),included=history?.included||0,omitted=history?.omitted||0;
    // A fork that starts a session of its own (thread/fork for Muse Code) is no lost conversation.
    const title=(handoff.fork?`This fork continues in a new ${harness} session`:handoff.revert?`This thread went back to an earlier message, so it continues in a new ${harness} session`:handoff.compact?`This conversation was compacted, so it continues in a new ${harness} session`:handoff.tooBig?`This conversation had grown too big for ${harness} to send, so it continues in a new session`:`${harness} no longer had this conversation, so it continues in a new session`)+(included?` with the earlier messages handed over${omitted?`, except ${omitted} that did not fit`:""}.`:omitted?"; the earlier messages were too long to hand over.":".");
    return {type:"sessionHandoff",id:`session-handoff-${turnId}`,status:"completed",title,runtime:handoff.runtime,harness,previousSessionId:handoff.previousSessionId||null,sessionId:handoff.sessionId||null,reason:handoff.reason||null,handedOver:{included,omitted}};
  }
  function deliverHistoryHandoff(threadId,turnId,history){
    const meta=threadMetadata(threadId)?.providerMeta||{},handoff=meta.historyHandoff;if(handoff?.status!=="pending")return;
    handoffTurns.delete(threadId);
    threadStore.update(threadId,{providerMeta:{...meta,historyHandoff:{...handoff,status:"delivered",turnId,deliveredAt:now(),included:history?.included||0,omitted:history?.omitted||0}}});
    const item=sessionHandoffItem(turnId,handoff,history);
    if(threadStore.addItem(threadId,turnId,item))emit("item/completed",{threadId,turnId,item,completedAtMs:now()});
  }
  // Claude Code says it has no conversation under the thread's id only when the turn's query opens, before any output, and Antigravity that
  // the conversation is too big for its model only as the prompt goes: the same session starts a fresh conversation and the turn goes there
  // once more, with the earlier messages handed over and whatever was steered into the turn meanwhile after its own message (the error's
  // steered). The thread keeps each user message once, and the second send never sends again.
  function lostSessionResend({thread,turn,session,input,durable,promptOptions,excludeTurnId=null,delivered=null}){
    if(!(session instanceof ClaudeAgentSession||(session instanceof AcpAgentSession&&thread.runtime==="antigravity")))return null;
    return async error=>{
      const previousSessionId=error?.sessionId||session.sessionId||thread.providerSessionId||"",started=await session.startFresh(),sessionId=started.session.sessionId;
      const meta=threadMetadata(thread.id)?.providerMeta||{};
      threadStore.update(thread.id,{providerSessionId:sessionId,providerMeta:{...meta,setup:started.session}});
      beginHistoryHandoff(thread,{previousSessionId,sessionId,reason:error?.message,tooBig:error?.tooBig===true});
      const pending=pendingHistoryHandoff(thread.id,turn.id,{excludeTurnId});
      const prompt=await contextualAgentPrompt(input,{...durable,...pending?.context},{home:documentHome});
      return session.prompt([...prompt,...(Array.isArray(error?.steered)?error.steered:[]).flat()],{...promptOptions,messageId:newId(),...deliveryOptions(handoffDelivery(thread.id,turn.id,pending),delivered)});
    };
  }

  // A Native model request that its provider has not answered within nativeProviderWaitNoticeMs says the turn is still waiting for
  // that provider, in the turn's retry row (waiting), which settles once the turn goes on; nothing shows for a quick answer. One sent
  // again after a delay (afterMs, the retry's) is counted from when it goes out. A window whose hello switched phases on has the call's
  // phase, which says the same from the moment the call goes, so it gets no such row (WIRE-PHASE-01).
  const providerWaits=new Map();
  function endProviderWait(threadId){const timer=providerWaits.get(String(threadId));if(timer){clearTimeout(timer);providerWaits.delete(String(threadId))}}
  function awaitProvider(threadId,turnId,providerId,afterMs=0){
    endProviderWait(threadId);if(!turnId)return;
    const timer=setTimeout(()=>{
      providerWaits.delete(String(threadId));
      if(threadStore.get(threadId)?.turns?.some(item=>String(item?.id)===String(turnId)&&item.status==="inProgress"))emit("error",{threadId,turnId,willRetry:true,waiting:true,error:{message:providerWaitNotice(providerId)}},notToPhaseWindows);
    },nativeProviderWaitNoticeMs+Math.max(0,Math.min(60_000,Number(afterMs)||0)));
    timer.unref?.();providerWaits.set(String(threadId),timer);
  }

  // Every open window gets the frame, each in its own shape (windowFrame): a classic window as it is, and a window that said hello what
  // shape gives for its features, so a frame meant for the new UI's windows reaches no classic one (WIRE-COEXIST-05). Each form of the
  // frame is written out once for every window that gets it.
  function emit(method,params,shape=null){
    const thread=params?.threadId?threadMetadata(params.threadId):null;
    // A window reads the model's text as segments only once its hello switched them on (WIRE-HELLO-01's segments): every other window,
    // classic or not, gets a frame as a classic window does (WIRE-COEXIST-05), a turn or a thread without segments and no frame at all
    // for a segment's own start and end (classicFrame). The journal keeps that form, as it did before segments were stored.
    const ordinary=withoutNativeCommandOutput(method,params);
    const classic=ordinary?classicFrame(method,ordinary):ordinary;
    if(classic!==null)journal?.recordProtocol?.({
      runtime:thread?.runtime||runtimeManager.activeRuntime(),
      provider:agentProviderIdentity(thread),
      environmentId:thread?.providerMeta?.environmentId??null,
      direction:"runtime",
      method,params:classic,
    });
    // A window that reads segments gets a turn or a thread with them in their places, without the reply item a final segment holds
    // (segmentsFrame, WIRE-SEGMENT-03).
    const plain=classic===null?null:{method,params:classic};let segmented,identified,identifiedSegments,plainText=null,segmentedText=null,shapedTexts=null;
    // A form a shape gives (a delta with its offset, toIdentityWindows) is the same object for each window that gets it.
    const shapedText=frame=>{shapedTexts??=new Map();let text=shapedTexts.get(frame);if(text===undefined)shapedTexts.set(frame,text=JSON.stringify(frame));return text};
    for(const context of socketContexts){
      if(context.ws.readyState!==context.ws.OPEN)continue;
      const segments=context.hello?.features.has("segments");
      let frame=plain;
      if(ordinary!==params&&context.hello?.features.has("streamIdentity")){
        frame=segments?(identifiedSegments??={method,params:segmentsFrame(method,params)}):(identified??={method,params:classicFrame(method,params)});
      }else if(segments)frame=segmented??={method,params:ordinary?segmentsFrame(method,ordinary):ordinary};
      if(!frame)continue;
      const sent=windowFrame(context.hello,frame,shape);if(!sent)continue;
      context.ws.send(sent===plain?(plainText??=JSON.stringify(plain)):sent===segmented?(segmentedText??=JSON.stringify(segmented)):shapedText(sent));
    }
    // A frame that says a thread's turn started or ended, or that it was started, renamed, compacted, archived, brought back or deleted,
    // changes its record in the thread feed; streamed text and items change none (WIRE-FEED-02). A turn that only answered the progress of
    // work still running (progressWake) ends none the record shows, and a deleted thread's own marks go with it, whether or not a window
    // takes the feed. Whether the frame is a deletion is kept in a constant of its own: tests/rpc-client.test.mjs reads every line of this
    // file whose if tests method alone as the start of a request's handler, and this method is a frame's, not a request's.
    if(!FEED_FRAMES.has(method)||!threadFeed)return;
    const feedThreadId=params?.threadId??params?.thread?.id,deleted=method==="thread/deleted";
    if(method==="turn/completed"&&params?.progressWake===true)threadFeed.wake(feedThreadId,params.turn?.id);
    if(deleted)threadFeed.forget(feedThreadId);else threadFeed.touch(feedThreadId);
  }
  // A harness's word on a compaction of its own. What the model writes after one starts anew, as after a step (cutSegments).
  function compactionStep(threadId,turnId,update,source){
    const writer=source||sessions.get(threadId);
    // Trebell Native ends its own segments, each with its model call.
    if(turnId&&!(writer instanceof NativeAgentSession)){if(writer)writer.__assistantBreak=true;cutSegments(writer,threadId,turnId,`compaction-${update.compactionId}`)}
    threadCompactions.step(threadId,turnId,update);
  }
  // A frame of the model's text as segments (an item/started, a delta or an item/completed of a textSegment) or of Native's reasoning:
  // only the windows whose hello switched segments on get it. The journal keeps no such frame: what it kept of a turn stays what classic
  // windows get.
  function emitSegment(method,params){
    let text=null;
    for(const context of socketContexts)if(context.ws.readyState===context.ws.OPEN&&context.hello?.features.has("segments"))context.ws.send(text??=JSON.stringify({method,params}));
  }
  // An edit that goes through once its turn has ended, as a harness's last word on the turn or in work that goes on past it, changes what
  // the turn did to files: a window that has the turn is told again (WIRE-CHANGES-01).
  function tellLateChanges(threadId,turnId,item){
    if(!turnId||item.status!=="completed"||!stepChanges(item))return;
    const turn=threadStore.get(threadId)?.turns?.find(entry=>entry.id===turnId),changes=turn&&turn.status!=="inProgress"?turnWithSegments(turn).changes:null;
    if(changes)emitSegment("trebell/turn/changes",{threadId,turnId,changes});
  }
  // A frame for the windows whose hello switched feature on, and no other: the turn's phases and its usage after each model call
  // (phases). The journal keeps none of them either.
  function emitFeature(feature,method,params){
    let text=null;
    for(const context of socketContexts){
      if(context.ws.readyState!==context.ws.OPEN||!context.hello?.features.has(feature))continue;
      const sent=windowFrame(context.hello,{method,params});if(sent)context.ws.send(text??=JSON.stringify(sent));
    }
  }

  // What each running turn is doing (docs/ui-spec/15-wire.md WIRE-PHASE-01, WIRE-PHASE-02), by thread: {turnId, phase, call}, call being
  // the phase of the turn's latest model call, which a wait sends again. Only the windows whose hello switched phases on get the phases
  // (trebell/turn/phase), each replacing the one before; the turn's end ends its phase (finishTurn). Trebell Native's phases come from what
  // its loop reports (nativeTurnWork), never from a timer; the one a timer makes is stop-unanswered, a Stop the turn has not answered. Once
  // a Stop is taken, the turn reads stopping until it ends, whatever its loop reports meanwhile.
  function sendPhase(threadId,turnId,phase){
    const id=String(threadId),own=turnPhases.get(id)?.turnId===turnId?turnPhases.get(id):null;
    if(STOP_PHASES.has(own?.phase.kind)&&!STOP_PHASES.has(phase.kind))return;
    turnPhases.set(id,{turnId,phase,call:phase.kind==="model-call"?phase:own?.call||null});
    emitFeature("phases","trebell/turn/phase",{threadId:id,turnId,phase});
    // A taken Stop makes the thread's record in the feed read stopping (WIRE-FEED-03's run).
    if(STOP_PHASES.has(phase.kind))threadFeed?.touch(id);
  }
  const phaseOf=(threadId,turnId)=>{const own=turnPhases.get(String(threadId));return own?.turnId===turnId?own.phase:null};
  // A Claude Code thread on this computer in step with what the person did to its conversation outside Trebell Code (WIRE-CLAUDE-02). A classic
  // window reads the thread anew for it, and every other one is told the turns.
  const outside=claudeOutside({
    threads:threadStore,marks:new ClaudeRecordMarks(threadStore?.path||null),metadata:threadMetadata,log,
    recordOf(thread){
      if(thread?.runtime!=="claude"||!thread.providerSessionId||threadRunsRemote(thread))return null;
      const profiles=runtimeManager.instances(),profile=profiles.find(item=>item.id===(thread.runtimeInstanceId??thread.providerMeta?.runtimeInstanceId)&&item.kind==="claude")??profiles.find(item=>item.kind==="claude");
      return profile?{sessions:claudeSessions(async()=>claudeSdk??import("@anthropic-ai/claude-agent-sdk"),runtimeManager.childEnv(profile)?.CLAUDE_CONFIG_DIR),id:thread.providerSessionId,dir:threadRuntimeCwd(thread,threadEnvironmentId(thread))}:null;
    },
    atRest:(thread,sending)=>Boolean(thread)&&thread.status?.type!=="active"&&(sending||!waitingSends.has(thread.id)),
    letGo:async threadId=>{const session=sessions.get(threadId);return !(session instanceof ClaudeAgentSession)||session.letGo()},
    renamed:(threadId,name)=>emit("thread/name/updated",{threadId,name}),
    // What the turns made there took is in Claude Code's totals of the conversation, and nobody knows how much of them (P-182).
    added(threadId,turns){state?.keepClaudeTotals?.(threadId,null);for(const turn of turns)emitSegment("turn/completed",segmentsFrame("turn/completed",{threadId,turn}));emit("thread/reverted",{threadId},()=>null)},
  });
  // A thread opens, and its next message goes, once what was done to it outside is read. When that takes long it comes as it is read.
  const OUTSIDE_LOOK_MS=2_500,OUTSIDE_SEND_MS=10_000;
  async function outsideLook(threadId,sending=false){
    if(threadMetadata(threadId)?.runtime!=="claude")return;
    let timer=null;const late=new Promise(resolve=>{timer=setTimeout(resolve,sending?OUTSIDE_SEND_MS:OUTSIDE_LOOK_MS);timer.unref?.()});
    await Promise.race([outside.look(threadId,{sending}),late]).finally(()=>clearTimeout(timer));
  }
  // A classic window cannot ask before a switch of profile ends background work (thread/runtimeInstance/set). It shows the refusal, which
  // says what would end, and the same pick again is the person's yes: not one that carries on from the first press, nor one of later on.
  const saidEnds=new Map();
  function pickedAgain(threadId,instanceId,work){
    const what=JSON.stringify([instanceId,...work]),told=saidEnds.get(threadId),since=told?.what===what?now()-told.atMs:0;
    if(since>=1_000&&since<=120_000)return saidEnds.delete(threadId);
    keepBounded(saidEnds,threadId,{what,atMs:now()});return false;
  }
  // The model, the effort and the speed the person picked while a turn runs, where its harness takes them on the way (Claude Code): a model
  // it goes on with is the turn's and the thread's from here, and each window that has the turn is told. Says whether the turn took them.
  async function goOnWith(threadId,{model,modelLabel=null,effort,serviceTier}){
    const session=sessions.get(threadId),turn=lastTurnOf(threadId);if(!(session instanceof ClaudeAgentSession)||turn?.status!=="inProgress")return false;
    const changed=await session.goOnWith({modelLabel,...(model!==undefined?{model}:{}),...(effort!==undefined?{effort}:{}),...(serviceTier!==undefined?{serviceTier}:{})});
    if(!model||session.model!==model)return changed;
    threadStore.update(threadId,{model});const running=lastTurnOf(threadId);
    const goesOn=running?.id===turn.id&&running.status==="inProgress"?threadStore.updateTurn(threadId,turn.id,{model,modelLabel}):null;
    if(goesOn)emitFeature("phases","trebell/turn/phase",{threadId,turnId:turn.id,phase:phaseOf(threadId,turn.id)??{kind:"working",startedAtMs:goesOn.startedAtMs??now()},model,modelLabel});
    return changed;
  }
  // A wait ends when the loop sends its call again: the call's phase comes back, from that moment (the provider call starts).
  function callSentAgain(threadId){
    const own=turnPhases.get(String(threadId));if(own?.phase.kind!=="retry-wait"||!own.call)return;
    const running=lastTurnOf(String(threadId));if(running?.id!==own.turnId||running.status!=="inProgress")return;
    sendPhase(threadId,own.turnId,{...own.call,startedAtMs:now()});
  }
  // The turn's usage so far, by thread, for the usage a window whose hello switched phases on gets after each model call
  // (WIRE-USAGE-01): {turnId, total, reading, gate}, the totals as the loop adds them up, the latest call's prompt that is not a check of
  // the turn's answer (the reading the turn ends with, nativeContextReading), and whether the call under way is such a check.
  function endTurnPhases(threadId,turnId){
    const id=String(threadId);
    if(turnPhases.get(id)?.turnId===turnId)turnPhases.delete(id);
    if(turnUsage.get(id)?.turnId===turnId)turnUsage.delete(id);
  }
  // What each thread's turns came to, said beside their tokens to the windows that take phases (WIRE-USAGE-01), and by a frame of its own where
  // it changes with no word on the tokens.
  const threadCosts=typeof state?.threadParts==="function"?createThreadCosts({parts:id=>state.threadParts(id),version:()=>state.usageVersion,prices:()=>state.turnPrices(),
    tell:(threadId,cost)=>emitFeature("phases","trebell/thread/cost",{threadId,cost})}):null;
  // The cost once the turn that runs used so much, as its record will hold it (keepUse), or null while nothing was counted.
  function costSoFar(threadId,turnId,use){
    if(!threadCosts)return null;
    const thread=threadMetadata(threadId),identity=agentProviderIdentity(thread),native=thread?.runtime==="native";
    threadCosts.runs(threadId,turnId,{runtime:thread?.runtime,provider:identity,model:thread?.model||null,environmentId:thread?.providerMeta?.environmentId??null,billed:native?"use":sessions.get(threadId)?.__billed??null,profile:native?null:identity,at:now(),cost:null,...use});
    return threadCosts.of(threadId);
  }
  // The speed a model call of Native's ran at, as its provider reported it: fast, or null for any other.
  const nativeSpeed=data=>[data.providerTelemetry?.serviceTier,data.usage?.speed].includes("fast")?"fast":null;
  // What a Native turn's loop reports, for the windows whose hello switched phases on: each model call and each wait before one is sent
  // again (nativeLoopPhase), the turn running its tools (working, as its first tool of the call starts) and its usage after each model
  // call. A compaction's call is no work of the turn's.
  function nativeTurnWork(threadId,turnId,event,{providerId=null,session=null}={}){
    if(!turnId)return;
    const name=String(event?.name||""),data=event?.data||{},id=String(threadId);
    if(name==="native.model.requested"||name==="native.model.retrying"){
      const phase=nativeLoopPhase(event,{now:now(),provider:providerId});if(phase)sendPhase(threadId,turnId,phase);
      if(name==="native.model.requested"&&data.compaction!==true){
        const own=turnUsage.get(id)?.turnId===turnId?turnUsage.get(id):{turnId,total:null,reading:null,parts:null};
        turnUsage.set(id,{...own,gate:data.completionGate===true||data.abstractionRepairVerificationGate===true});
      }
    }else if(name==="native.tool.requested"){
      if(phaseOf(threadId,turnId)?.kind!=="working")sendPhase(threadId,turnId,{kind:"working",startedAtMs:now()});
    }else if(name==="native.model.completed"&&data.compaction!==true){
      const own=turnUsage.get(id)?.turnId===turnId?turnUsage.get(id):{turnId,total:null,reading:null,parts:null,gate:false},usage=data.usage;
      const counted=usage&&typeof usage==="object"&&Object.keys(usage).length>0;
      // What the turn used stays with its session too, for a record that is kept once the turn's phases have ended (a forced Stop).
      const next={...own,total:addNativeUsage(own.total,usage),parts:counted?withRequest(own.parts,usage,nativeSpeed(data)):own.parts,reading:counted&&!own.gate?nativeContextReading(usage).context:own.reading};turnUsage.set(id,next);
      if(session&&counted)session.__calls={turnId,total:next.total,parts:next.parts};
      // The update a turn's end sends (NativeAgentSession's usage_update), read the same way, so the last call's frame is the end's.
      const tokenUsage=tokenUsageOf({usage:{input_tokens:next.total.inputTokens,output_tokens:next.total.outputTokens,reasoning_tokens:next.total.reasoningOutputTokens,cache_read_input_tokens:next.total.cachedInputTokens,cache_write_input_tokens:next.total.cacheWriteInputTokens},used:next.total.totalTokens,size:session?.contextWindow||0,...(next.reading?{context:next.reading}:{})});
      const cost=counted?costSoFar(id,turnId,{usage:next.total,parts:next.parts}):threadCosts?.of(id)??null;
      next.tokenUsage=tokenUsage;emitFeature("phases","thread/tokenUsage/updated",{threadId:id,turnId,tokenUsage,...(cost?{cost}:{})});threadCompactions.read(id,tokenUsage);
    }
  }

  async function autoStartNextQueued(threadId,context){
    const id=String(threadId||"");if(closing||!id||!context||nativeQueueStarting.has(id))return false;
    const current=threadMetadata(id),native=current?.runtime==="native";if(!current||!(native||relaySends(current.runtime))||current.status?.type==="active")return false;
    // A message on its way goes first (the one a harness's own compaction made room for), and its turn's end starts the queue.
    if(!native&&submissions.underWay(id))return false;
    const queue=agentQueue(state,id);if(!queue.length)return false;
    try{
      await request(context,"thread/queue/start",{threadId:id,queuedSubmissionId:queue[0].id});return true;
    }catch(error){
      journal?.record?.({runtime:current.runtime,provider:agentProviderIdentity(current),environmentId:current.providerMeta?.environmentId??null,threadId:id,category:"queue",name:"queue.auto_start_failed",status:"error",data:{queuedSubmissionId:queue[0].id,message:String(error?.message||error).slice(0,500)}});
      emit("error",{threadId:id,message:`Could not start queued ${native?"Native":runtimeHarnessLabel(current.runtime)} follow-up: `+(error?.message||String(error))});return false;
    }
  }

  // The messages steered into a stopped turn that its harness never took in (a Claude Code turn's notTaken: Stop came while they waited
  // in its queue behind a command): each one's item says so, kept and after a reload, and the window is told (item/notSent), which
  // gives the message back to send again.
  function markNotTaken(thread,turn,notTaken){
    if(!Array.isArray(notTaken)||!notTaken.length)return;
    const label=runtimeHarnessLabel(thread.runtime),stored=threadStore.get(thread.id)?.turns?.find(entry=>entry.id===turn.id);
    for(const {messageId} of notTaken){
      const itemId=`steer-${messageId}`,item=stored?.items?.find(entry=>entry.id===itemId);if(!item)continue;
      const notSent=`Not sent: ${label} had not taken this message in when the turn was stopped.`;
      threadStore.addItem(thread.id,turn.id,{...item,notSent});
      emit("item/notSent",{threadId:thread.id,turnId:turn.id,itemId,notSent});
    }
  }
  // A turn's reply, stored with it and sent to the open window as the turn ends. A window that reads segments gets its text as the turn's
  // segments, stored before its reply: Trebell Native's final segment, or the stretches the relay cut a harness's reply into, each turn's
  // end closing the one left open first. So it is not sent the reply item they hold (WIRE-SEGMENT-03).
  function keepTurnReply(threadId,turnId,text){
    const assistant=String(text||"").trim();if(!assistant)return;
    const item={type:"agentMessage",id:`assistant-${turnId}`,text:assistant,phase:null,memoryCitation:null,delivery:null,questions:null};
    threadStore.addItem(threadId,turnId,item);
    const stored=peekThread(threadId)?.turns?.find(turn=>turn.id===turnId);
    const held=replyHeldBySegment(stored,item.id),completedAtMs=now();
    const saved=held?stored.items.find(entry=>entry.id===item.id):null;
    const identified=saved&&saved.text!==item.text?toIdentityWindows("item/completed",{threadId,turnId,item:saved,completedAtMs}):null;
    emit("item/completed",{threadId,turnId,item,completedAtMs},held?hello=>hello.features.has("segments")?null:identified?.(hello):null);
  }
  // The turns Force stop ended (turn/forceStop), by id: what their prompts settle with later is not theirs to say.
  const forceEnded=new Set();
  // Ends a running turn here, whatever its harness does: the session closes, as archiving the thread closes it (its harness process ends,
  // with whatever it still ran, and the next message starts the harness again), and the turn ends with what it wrote so far as its
  // reply: stopped (Force stop), or failed with message.
  function forceEndTurn(threadId,turnId,{status="cancelled",message=null}={}){
    forceEnded.add(turnId);stalledTurns.delete(turnId);endFailureWait(threadId);
    const session=sessions.get(threadId);if(session){sessions.delete(threadId);void closeThreadSession(session,threadId).catch(()=>{})}
    cancelThreadRequests(threadId,{stop:true});
    settleToolWrites(threadId);endNativeDraft(session,threadId,turnId);endSegments(session,threadId,{turnId});endReasoning(threadId,turnId);endLiveReply(threadId,turnId);
    keepTurnReply(threadId,turnId,session?.__assistant);if(session)session.__assistant="";
    const completed=finishTurn(threadId,turnId,{status,error:message?{message}:null});
    if(message)emit("error",{threadId,turnId,message});
    emit("turn/completed",{threadId,turn:completed});emit("thread/status/changed",{threadId,status:threadMetadata(threadId)?.status||{type:"idle"}});
  }
  // The retry watch: a harness can announce a retry of its turn's request (its retry row, a runtime_error with willRetry) and then never
  // go on, and the turn read Retrying until the person pressed Stop. A turn that hears nothing more of its harness for retryStallMs past
  // the retry's own wait is stopped as Stop stops it and fails with the retry's reason (retryStallMessage); one the harness does not end
  // within stopConfirmMs then ends here (forceEndTurn). The harness's first sign of work after the retry (TURN_WORK_UPDATES, or a
  // request of the person) says the request got through and ends the watch: the watch stayed on for the rest of the turn, and stopped a
  // turn that went on to wait for the person's approval past the limit. While the turn waits on the person (an approval, a question or
  // a form: turnWaits), the clock stands still, and it starts again once that wait ends. A call of the turn's that is still open does
  // not hold it: the clock stood still for as long as any call was open, with no limit, so a turn that showed a retry while its
  // subagent's call ran (OpenCode shows a subagent's retry on its parent's turn, whose call stays open) and then heard nothing was never
  // stopped. Work on the call ends the watch, as the first work after a retry does. Each new retry starts the watch again, and the
  // turn's end ends it. Trebell Native's waits for the network and its provider are its own and have no end by design: they are no
  // harness retry.
  const retryWatches=new Map(),stalledTurns=new Map();
  function watchRetry(threadId,turnId,retry,delayMs=0){
    const id=String(threadId);clearRetryWatch(id);
    const watch={turnId,retry,limit:retryStallMs+Math.max(0,Number(delayMs)||0),heardAt:now(),timer:null};
    const check=()=>{
      if(retryWatches.get(id)!==watch)return;
      if(turnWaits(id))watch.heardAt=now();
      const quiet=now()-watch.heardAt;
      if(quiet<watch.limit){watch.timer=setTimeout(check,watch.limit-quiet);watch.timer.unref?.();return}
      retryWatches.delete(id);void stopStalledRetry(id,watch).catch(error=>log(error?.stack||String(error)));
    };
    watch.timer=setTimeout(check,watch.limit);watch.timer.unref?.();retryWatches.set(id,watch);
  }
  function clearRetryWatch(threadId){const watch=retryWatches.get(String(threadId));if(watch){clearTimeout(watch.timer);retryWatches.delete(String(threadId))}}
  // The harness at work on the turn after its retry: the request got through, and the watch ends.
  function heardFrom(threadId){clearRetryWatch(threadId);endRetry(threadId,"recovered")}
  // The retries of a running turn's request, each kept with its turn (WIRE-RETRY-01) in the place it came, for the windows that read
  // segments: a harness that says again that it sends the same request again changes the one still running, and one that comes after the
  // turn went on is another. retrying: the one still running, by thread, so a chunk of a reply looks nothing up. What a classic window gets
  // of them stays the error frame alone (its live retry row).
  const retrying=new Map();
  function keepRetry(threadId,turnId,{message,retryAtMs=null,connection=false}){
    const id=String(threadId),turn=peekThread(id)?.turns?.find(entry=>entry?.id===turnId);if(!turn)return;
    const at=now(),kept=Array.isArray(turn.retries)?turn.retries:[],held=retrying.get(id),running=held?.turnId===turnId?kept.find(entry=>entry.id===held.id):null;
    const retry={id:running?.id??`retry-${kept.length?Number(kept.at(-1).id.slice("retry-".length))+1:1}`,message,state:"running",
      afterItemId:running?running.afterItemId:liveTurnFor(PLAN_READER,id,turnId)?.items.at(-1)?.id??null,startedAtMs:running?.startedAtMs??at,updatedAtMs:at,retryAtMs:Number.isFinite(retryAtMs)&&retryAtMs>at?Math.round(retryAtMs):null,...(connection?{connection:true}:{})};
    writeRetry(id,turnId,kept,retry);retrying.set(id,{turnId,id:retry.id});
  }
  // One that got through is recovered, and one its turn ended with stopped, or recovered where the turn completed.
  function endRetry(threadId,state){
    const id=String(threadId),held=retrying.get(id);if(!held)return;retrying.delete(id);
    const kept=peekThread(id)?.turns?.find(entry=>entry?.id===held.turnId)?.retries,running=kept?.find(entry=>entry.id===held.id);
    if(running)writeRetry(id,held.turnId,kept,{...running,state,updatedAtMs:now(),retryAtMs:null});
  }
  function writeRetry(threadId,turnId,kept,retry){
    const at=kept.findIndex(entry=>entry.id===retry.id),retries=at<0?[...kept,retry].slice(-TURN_RETRIES):kept.map((entry,index)=>index===at?retry:entry);
    threadStore.updateTurn(threadId,turnId,{retries});emitSegment("trebell/turn/retry",{threadId,turnId,retry});
  }
  // A wait of the thread's turn on the person that ended: the watch's clock starts again from here.
  function waitEnded(threadId){const watch=retryWatches.get(String(threadId));if(watch)watch.heardAt=now()}
  // Whether the thread's turn waits on the person: an approval, a question or a form of its own not answered yet (personWait).
  function turnWaits(threadId){const id=String(threadId||"");return [...pendingServer.values()].some(pending=>pending.threadId===id&&personWait(pending))}
  // A request of a thread's turn that waits on the person (PERSON_REQUESTS), unlike an app tool call the window runs, which is a call.
  // One no turn owns (runless: a Muse Code workflow child's approval, which outlives its turn and which Stop leaves waiting) is no wait
  // of the turn's: it stood the clock still for as long as its card waited, so a turn that showed a retry meanwhile and then heard
  // nothing was never stopped.
  function personWait(pending){return Boolean(pending?.threadId)&&!pending.runless&&PERSON_REQUESTS.has(pending.method)}
  async function stopStalledRetry(threadId,watch){
    const running=lastTurnOf(threadId);if(running?.id!==watch.turnId||running.status!=="inProgress")return;
    const message=retryStallMessage(runtimeHarnessLabel(peekThread(threadId)?.runtime),watch.retry,retryStallMs);
    stalledTurns.set(watch.turnId,message);
    sessions.get(threadId)?.cancel();cancelThreadRequests(threadId,{stop:true});
    if(await turnEnds(threadId,stopConfirmMs))return;
    const still=lastTurnOf(threadId);if(still?.id===watch.turnId&&still.status==="inProgress")forceEndTurn(threadId,watch.turnId,{status:"failed",message});
  }
  // The reply a running turn has written so far goes into its live record as it streams, at most every liveReplySaveMs (the thread
  // store's keepLiveTurn): it lived only here until the turn ended, so a Trebell that stopped meanwhile lost it. The next start keeps
  // it in the turn (reconcileRestart), and the turn's own end stores its reply in its place. So do the segment and the run of reasoning
  // Trebell Native has open, as they stream (openTurnItems).
  const liveReplySaves=new Map();
  function saveLiveReply(threadId,turnId,session){
    let save=liveReplySaves.get(threadId);
    if(save?.turnId!==turnId){endLiveReply(threadId);save={turnId,session,timer:null};liveReplySaves.set(threadId,save)}
    save.session=session;if(save.timer)return;
    save.timer=setTimeout(()=>{
      save.timer=null;if(liveReplySaves.get(threadId)!==save)return;
      keepLiveTurn(threadId,turnId,save.session);
    },liveReplySaveMs);
    save.timer.unref?.();
  }
  function endLiveReply(threadId,turnId=null){
    const save=liveReplySaves.get(threadId);if(!save||(turnId&&save.turnId!==turnId))return;
    clearTimeout(save.timer);liveReplySaves.delete(threadId);
  }
  // The turns whose message the harness has not taken in yet, by thread (the turn's delivered): a restart continuation sends such a
  // message again, as the thread keeps it. The harness's own word that it has it (a prompt's onDelivered) or its first work on the turn
  // says it took it, which the turn's live record keeps from then on (keepLiveTurn).
  const undelivered=new Map();
  function awaitDelivery(threadId,turnId){undelivered.set(String(threadId),turnId);return ()=>markDelivered(threadId,turnId)}
  function markDelivered(threadId,turnId){
    const id=String(threadId);if(undelivered.get(id)!==turnId)return;undelivered.delete(id);
    keepLiveTurn(id,turnId,sessions.get(id));
  }
  // The turn's live record as it stands: its reply so far, whether its message reached the harness, and the items open that the next
  // start puts in the turn (reconcileRestart): the segment open (Trebell Native's, or a stretch the relay cut a harness's reply into), the
  // items waiting for it and Native's run of reasoning. A harness's open run of thought is not kept: a classic window reads a harness's
  // reasoning, and would find a new item after a restart.
  function keepLiveTurn(threadId,turnId,session){
    // A tool's start already has a place in the thread. Keep its time with the live items, not on its stored answer.
    const items=[];
    for(const [id,entry] of toolWrites.get(threadId)||[]){
      if(entry.turnId!==turnId||!entry.start)continue;
      // Restart keeps the stored call when its id occurs in both places. Do not write a live snapshot ahead of it.
      if(entry.item&&nativeRun(entry.start.item))flushToolItem(threadId,id);
      items.push(withLiveTool(threadId,turnId,entry.start.item));
    }
    // Mask the whole reply before the record bounds it. The open stretch uses the same mask, even across an earlier call.
    const turn=session?.__segments,relay=turn?.turnId===turnId&&turn.reply!=null?syncStretches(turn,{snapshot:true}):null;
    for(const {kept,item} of openTurnItems(session,threadId,turnId,{whole:true})){
      if(!kept)continue;
      // When a header spans tools, more than one stretch may still need its original position after a crash.
      const waiting=relay?.pending.find(part=>part.id===item.id);
      if(waiting)items.push({...item,text:waiting.text,position:{at:waiting.at,offset:waiting.offset}});
      else items.push(relay?.open&&item.id===turn.open.id?{...item,text:relay.open.text}:item);
    }
    // A clean quit closes the stretches before saving. Still mask the merged text first: a bound inside a long value
    // separates the tail from the header that tells the store to mask it.
    const reply=relay?.reply??(segmentedSessions.has(session)?redactSecretText(session.__assistant,{environment:threadStore.env}):session?.__assistant);
    const stretch=relay?.open?{at:turn.open.at,offset:relay.open.offset}:null;
    if(!threadStore.keepLiveTurn?.(threadId,turnId,{reply,stretch,delivered:undelivered.get(String(threadId))!==turnId,...(items.length?{items}:{})}))log("Could not keep a running turn's record for a restart");
  }
  // The messages a harness is just taking into its running turn (turn/steer), by the turn. A turn that ends by itself waits for them, so one
  // whose end comes in the same breath as the harness's yes still has the message in it. A call that never answers holds no turn for long.
  const joining=new Map(),JOINING_WAIT_MS=1000;
  function joinsTurn(turnId){
    const under=joining.get(turnId)??joining.set(turnId,new Set()).get(turnId);let stands;const joined=new Promise(resolve=>{stands=resolve});under.add(joined);
    return()=>{under.delete(joined);if(!under.size)joining.delete(turnId);stands()};
  }
  function onceJoined(turnId){
    const under=joining.get(turnId);if(!under)return null;
    let timer;return Promise.race([Promise.all(under),new Promise(resolve=>{timer=setTimeout(resolve,JOINING_WAIT_MS)})]).finally(()=>clearTimeout(timer));
  }
  // resend: what sends the turn once more when the harness turned out not to have the conversation (lostSessionResend);
  // that second send settles without one. generation: the relay's sessions the turn began in (a close or reset ends them).
  // Keeps what a turn, or one model of it, used (USAGE-COUNT-01), under the harness, its profile and what that is billed by. part: what tells it
  // from the other records of its thread, the turn's id for the turn's own.
  function keepUse(thread,session,{part,...fields}){
    const current=threadMetadata(thread.id)||thread,runtime=current.runtime||runtimeManager.activeRuntime(),identity=agentProviderIdentity(current),native=runtime==="native";
    state?.recordUsage?.({...(part===fields.turnId?{}:{id:`${runtime}:${thread.id}:${part}`}),runtime,provider:identity,environmentId:current.providerMeta?.environmentId??null,threadId:thread.id,at:now(),billed:native?"use":session?.__billed??null,profile:native?null:identity,...fields});
  }
  // A compaction the person asked for between two turns, where the harness says what it took. It is no turn.
  function keepCompactionUse(thread,session,rows){
    const id=newId();for(const [index,row] of (rows??[]).entries())keepUse(thread,session,{kind:"compaction",turnId:`compaction:${id}`,part:`compaction:${id}${index?`:${row.model}`:""}`,model:row.model||(threadMetadata(thread.id)||thread).model||null,usage:row.usage,cost:row.cost});
    if(rows?.length)threadCosts?.ended(thread.id);
  }
  function settlePrompt({thread,turn,session,promptPromise,model=null,context=null,resend=null,generation=sessionGeneration}){
    // A turn is filed under the model that ran it where its result says (Claude Code's modelUsage: Plan mode with Haiku picked runs
    // Sonnet), else under the model the thread asked for. A Claude Code turn that says what it used of each model (usageByModel: its
    // subagents', its compaction's and its other calls' models beside the main loop's, which its result's own usage leaves out) gets a
    // record for each, the one it used most under the turn's own record, so each model's tokens and cost are on the Usage page. A turn
    // that failed is recorded from what its failure carries.
    // An OpenCode turn is its steps (takeTurnUse), its subagents' among them. What a forced Stop or the retry watch ended used counts as well.
    // half: the turn goes on after a restart, whose record is another, so what it used until then is kept beside that.
    const persistUsage=(...of)=>{keepTurnUse(...of);threadCosts?.ended(thread.id,turn.id)};
    const keepTurnUse=(result,failure=null,{half=false}={})=>{
      const current=threadMetadata(thread.id)||thread,raw=result?.raw||failure?.raw||null,own=turn.id+(half?`:until-${now()}`:"");
      const ran=turnModelFromUsage(session,raw?.modelUsage),asked=current.model||model||null;
      const rows=session.takeTurnUse?.()??result?.usageRows??failure?.usageRows??claudeTurnUsageRows(result?.usageByModel||failure?.usageByModel,raw?.total_cost_usd);
      if(rows.length)return rows.forEach((row,index)=>keepUse(thread,session,{turnId:turn.id,part:own+(index?`:${row.model}`:""),model:row.model||asked,usage:row.usage,cost:row.cost}));
      const calls=session.__calls?.turnId===turn.id?session.__calls:null,said=session.__usage?.turnId===turn.id?session.__usage:calls?{usage:calls.total,cost:null,at:now()}:null;
      const usage=usageFromPromptResult(result,said,now);if(!usage)return;
      keepUse(thread,session,{turnId:turn.id,part:own,model:ran||asked,usage:usage.usage,cost:usage.cost,at:usage.at||now(),parts:partsOf(calls?.parts??usage.parts,usage.usage),split:usage.split});
    };
    const persistModelTurns=value=>{
      if(thread.runtime!=="native")return;const count=Number(value);if(!Number.isFinite(count)||count<0)return;
      threadStore.updateTurn(thread.id,turn.id,{modelTurns:Math.max(0,Math.floor(count))});
    };
    // The turn's reply, stored with it and sent to the open window as it ended.
    const keepReply=text=>keepTurnReply(thread.id,turn.id,text);
    // A turn that Trebell's quit cut off (the relay closing its session while the turn ran) stays in progress with its reply so far
    // when restart continuation is on, as a crash leaves it, so the next start continues it (the thread store's reconcileRestart).
    // Ending it as its closed session ended it, stopped or failed, left continuation to follow a crash alone. A turn the person
    // stopped, and one that ended by itself as Trebell quit, end as they did.
    const leftForRestart=(cut,result=null,failure=null)=>{
      if(!closing||!cut||stoppedTurns.get(session)===turn.id||!state?.settings?.().continueThreadsAfterRestart)return false;
      const stored=lastTurnOf(thread.id);if(stored?.id!==turn.id||stored.status!=="inProgress")return false;
      // Native closes each reasoning run in its provider call's finally, including on abort. A harness can still have
      // an open stretch here: close it before the restart record is written.
      endLiveReply(thread.id,turn.id);endSegments(session,thread.id,{turnId:turn.id});keepLiveTurn(thread.id,turn.id,session);
      // What went on is counted anew by the next start. Only where each request was counted by itself is it sure that this part is not in that.
      if(session instanceof NativeAgentSession||session.takeTurnUse)persistUsage(result,failure,{half:true});
      return true;
    };
    // A turn the retry watch stopped fails with why (stopStalledRetry), whatever its harness ended it with.
    // notTaken: the messages steered into the turn that its harness never took in (a stopped prompt's), marked not sent first.
    const endStalled=(notTaken=null)=>{
      const message=stalledTurns.get(turn.id);if(message===undefined)return false;stalledTurns.delete(turn.id);
      endLiveReply(thread.id,turn.id);settleToolWrites(thread.id);endNativeDraft(session,thread.id,turn.id);endSegments(session,thread.id,{turnId:turn.id});endReasoning(thread.id,turn.id);
      keepReply(session.__assistant);session.__assistant="";markNotTaken(thread,turn,notTaken);
      const completed=finishTurn(thread.id,turn.id,{status:"failed",error:{message}});
      emit("error",{threadId:thread.id,turnId:turn.id,message});emit("turn/completed",{threadId:thread.id,turn:completed});
      return true;
    };
    const settlement=promptPromise.then(result=>(result?.stopReason==="cancelled"?null:onceJoined(turn.id)?.then(()=>result))??result).then(result=>{
      // A message steered into the turn that its harness never took in is marked not sent whatever ended the turn: a turn Force stop
      // ended before its prompt settled (Claude Code's own Stop can take longer than the wait before Force stop is offered) lost it
      // without a word, as did one the retry watch stopped.
      const notTaken=result?.stopReason==="cancelled"?result.notTaken:null;
      if(forceEnded.delete(turn.id)){persistUsage(result);markNotTaken(thread,turn,notTaken);return}
      if(leftForRestart(result?.stopReason==="cancelled",result))return;
      if(endStalled(notTaken)){persistUsage(result);return}
      endLiveReply(thread.id,turn.id);
      const early=result?.stopReason==="cancelled"?null:earlyStopFailure(result?.stopReason,runtimeHarnessLabel(thread.runtime));
      const status=result?.stopReason==="cancelled"?"cancelled":early?"failed":"completed";
      // The last stretch of a harness's reply is the turn's answer only when the turn completed: text a Stop or a limit cut off stays
      // commentary (03-conversation CONV-STOP-01).
      settleToolWrites(thread.id);endNativeDraft(session,thread.id,turn.id);endSegments(session,thread.id,{turnId:turn.id,completed:status==="completed"});
      endReasoning(thread.id,turn.id);persistUsage(result);persistModelTurns(result?.raw?.modelTurns);
      const providerMessageId=result?.providerMessageId||result?.userMessageId||null;
      const providerUserMessageId=result?.userMessageId||null;
      if(providerMessageId||providerUserMessageId)threadStore.updateTurn(thread.id,turn.id,{...(providerMessageId?{providerMessageId}:{}),...(providerUserMessageId?{providerUserMessageId}:{})});
      keepReply(session.__assistant);
      if(result?.stopReason==="cancelled")markNotTaken(thread,turn,result.notTaken);
      const completed=finishTurn(thread.id,turn.id,{status,error:early?{message:early}:null});
      // A turn that only answered the progress of background work still running (a Claude Code Monitor's line wakes Claude, each one) is
      // no finish the window announces (progressWake).
      emit("turn/completed",{threadId:thread.id,turn:completed,...(result?.progressWake===true?{progressWake:true}:{})});emit("thread/status/changed",{threadId:thread.id,status:threadMetadata(thread.id)?.status||{type:"idle"}});
      if(status==="completed"&&(thread.runtime==="native"||relaySends(thread.runtime)))queueMicrotask(()=>void autoStartNextQueued(thread.id,context));
    }).catch(error=>{
      if(forceEnded.delete(turn.id)){persistUsage(null,error);return}
      if(leftForRestart(true,null,error))return;
      if(endStalled()){persistUsage(null,error);return}
      if(resend&&isHarnessSessionLost(error))return settlePrompt({thread,turn,session,promptPromise:resend(error),model,context,generation});
      endLiveReply(thread.id,turn.id);
      // Resolve Cursor's last diagnostic before closing a stretch. It can share a stretch with earlier commentary.
      const said=String(session.__assistant||""),dump=error?.code==="CURSOR_TRANSPORT_FAILURE"?String(error.dump||""):null;
      const reply=dump==null?said:dump&&said.endsWith(dump)?said.slice(0,said.length-dump.length):"";
      settleToolWrites(thread.id);endNativeDraft(session,thread.id,turn.id);endSegments(session,thread.id,{turnId:turn.id,reply});
      endReasoning(thread.id,turn.id);
      if(error?.code==="CLAUDE_REWIND_REJECTED"){
        // The next turn rebuilds the Claude session from the thread's restored provider state.
        if(sessions.get(thread.id)===session){sessions.delete(thread.id);releaseSession(session)}
        const restored=restoreClaudeRejectedRewind(threadStore,thread.id,error);
        if(restored){
          emit("error",{threadId:thread.id,turnId:turn.id,message:"Claude could not safely rewind because the provider transcript changed. The original conversation was restored."});
          emit("thread/reverted",{threadId:thread.id,thread:restored,recovered:true});
          emit("thread/status/changed",{threadId:thread.id,status:restored?.status||{type:"idle"}});
          return;
        }
        // A fork of another thread that Claude Code cannot continue: this thread goes on in a conversation of its own.
        const current=threadMetadata(thread.id)?.providerMeta||{};
        if(current.claudeFork){const next={...current};delete next.claudeFork;threadStore.update(thread.id,{providerMeta:next})}
      }
      // A Claude Code turn that failed after its prompt reached the transcript keeps its ids, so a later turn can be edited.
      if(error?.providerMessageId||error?.userMessageId)threadStore.updateTurn(thread.id,turn.id,{...(error.providerMessageId?{providerMessageId:error.providerMessageId}:{}),...(error.userMessageId?{providerUserMessageId:error.userMessageId}:{})});
      persistUsage(null,error);persistModelTurns(error?.nativeModelTurns);
      // A turn that failed keeps what its harness wrote before the failure as its reply, as a turn that completes keeps its reply, so the
      // thread shows it under the failed pill after the next message and opened again; a window that opens the thread while the turn
      // waits to end has it there, not as the turn's reply so far as well (trebellLiveReply). A Cursor turn that ended in Cursor's
      // lost-connection dump keeps what Cursor wrote before it: the dump (the failure's last message) is the turn's error, not its answer
      // (cursor-transport-failure.mjs), so a turn that wrote nothing before it keeps no reply and ends with that error alone.
      session.__assistant="";keepReply(reply);
      // A provider that refused a Native turn is said in plain words with its reason, never its raw body (plainProviderFailure). One it
      // reported inside its stream has no HTTP status, so its type (code) says what happened, and the thread's provider is named.
      const streamed=session instanceof NativeAgentSession&&error&&!Number(error.status)?{provider:MODEL_PROVIDERS[threadMetadata(thread.id)?.providerMeta?.modelProvider||state?.settings?.().modelProvider]?.name||null,code:error.code,serverFailure:error.serverFailure}:null;
      // A turn a usage limit ended says so (usageLimit), kept with it and sent with its error, so the window holds the follow-ups queued
      // behind it instead of sending each into the same limit. The turn also keeps when the limit resets (WIRE-LIMIT-01), where it is known.
      const limit=error?.usageLimit===true?{usageLimit:true}:{},reset=limit.usageLimit&&error.limit?{limit:error.limit}:{};
      const fail=said=>{const message=plainProviderFailure(said,said===error?.message?streamed:null),completed=finishTurn(thread.id,turn.id,{status:"failed",error:{message,...limit,...reset}});emit("error",{threadId:thread.id,turnId:turn.id,message,...limit});emit("turn/completed",{threadId:thread.id,turn:completed})};
      // A turn its harness failed asks the harness again before it ends (harnessFailureMessage); one the person stopped did not fail.
      const harness=sessionHarnesses.get(session);
      if(stoppedTurns.get(session)===turn.id||!failedWhereItRuns(harness,error,generation,session))return fail(error.message);
      // Stop, the thread's next turn, an archive or a delete ends that wait at once with the harness's own message (failureWaits), so
      // no turn of the thread ends under a later one; the check goes on, and the next poll and session start read what it finds.
      const threadId=String(thread.id);let settle,refuse;const ended=new Promise((resolve,reject)=>{settle=resolve;refuse=reject});
      const wait={end:(message=error.message)=>{if(failureWaits.get(threadId)!==wait)return;failureWaits.delete(threadId);try{fail(message);settle()}catch(failure){refuse(failure)}}};
      endFailureWait(threadId);failureWaits.set(threadId,wait);
      void harnessFailureMessage(harness,error).then(message=>wait.end(message),()=>wait.end());
      return ended;
    }).finally(()=>{clearLiveToolOutput(thread.id);recoveryInFlight.delete(thread.id);if(undelivered.get(String(thread.id))===turn.id)undelivered.delete(String(thread.id));if(sessions.get(thread.id)===session)sessionUsed.set(session,now())});
    promptSettlements.add(settlement);
    void settlement.finally(()=>promptSettlements.delete(settlement)).catch(error=>log(error?.stack||String(error)));
    return settlement;
  }

  // A Plan-capable harness (Claude Code, Cursor) runs the turn in the composer's collaboration mode, else the one the thread last
  // ran in; the thread remembers a changed mode, so reopening it shows that mode.
  function applyCollaborationMode(thread,session,params){
    const current=threadMetadata(thread.id)||thread,requested=params.collaborationMode?.mode?params.collaborationMode:null;
    session.setCollaborationMode(requested?.mode||current?.settings?.collaborationMode?.mode||"default");
    if(requested&&requested.mode!==current?.settings?.collaborationMode?.mode)threadStore.update(thread.id,{settings:{...(current?.settings||{}),collaborationMode:requested}});
  }

  // A harness answers on its own when background work it started finishes: that answer is a turn of its own, with no user message.
  // Its settlement is kept by session (wakeSettlements): a message that takes a Muse Code report turn over waits for it (turn/start).
  const wakeSettlements=new WeakMap();
  function startWakeTurn(threadId,promptPromise,context){
    const thread=threadStore.get(threadId),session=sessions.get(threadId);
    if(!thread||!session){promptPromise.catch(()=>{});return}
    endFailureWait(thread.id);
    const turn=threadStore.addTurn(thread.id,{inputText:"",status:"inProgress"});session.__assistant="";session.__usage=null;
    emit("turn/started",{threadId:thread.id,turn});emit("thread/status/changed",{threadId:thread.id,status:{type:"active",activeFlags:[]}});
    wakeSettlements.set(session,settlePrompt({thread,turn,session,promptPromise,model:thread.model||null,context}));
  }

  // Runs a turn again from where it was cut off, by a restart or by its end. words: what the harness is told; reopen(): opens the turn again.
  async function runAgain(thread,context,{words,reopen,checkSelection=null}){
    checkSelection?.();
    const goal=assertGoalBudget(thread.id),session=await ensureSession(thread,context,{model:thread.model||null,freshIfLost:true,checkSelection});
    checkSelection?.();
    const turn=reopen(session);
    if(!turn)throw new Error("Interrupted turn was not found");
    if(session instanceof NativeAgentSession)session.__liveTurnId=turn.id;
    session.__assistant="";session.__usage=null;emit("turn/started",{threadId:thread.id,turn});emit("thread/status/changed",{threadId:thread.id,status:{type:"active",activeFlags:[]}});
    sayWithout(thread,turn,session);
    // A message the harness never took in (the turn's delivered) is sent again: asked to continue, the harness would go on from the
    // message before it. It goes as the thread keeps it, not quite as it was sent: its text with any secret in it redacted, the files
    // it went with and the thread's own context, but not the context the window sent with it. Nothing keeps that past a restart: the
    // stored thread holds no secret, and the turn's live record holds only its reply so far. Any other turn is continued with words
    // that say it was cut off part way (words). A conversation the harness lost goes on in a fresh session that is handed the interrupted
    // turn's message too, unless that message is the request.
    const unsent=turn.delivered===false?turn.items?.find(item=>item?.type==="userMessage"&&Array.isArray(item.content)&&item.content.length):null;
    const input=unsent?unsent.content.map(part=>({...part})):[{type:"text",text:words}];
    const durable=await withDurableContext(thread.id,{},textOfInput(input)),pending=pendingHistoryHandoff(thread.id,turn.id,unsent?{excludeTurnId:turn.id}:{});
    const prompt=await contextualAgentPrompt(input,{...durable,...pending?.context},{remote:threadRunsRemote(thread),home:documentHome,native:thread.runtime==="native"});
    const delivered=unsent?awaitDelivery(thread.id,turn.id):null;
    const promptOptions={messageId:newId(),agent:thread.agent||null,...(thread.runtime==="native"?nativePromptBudgets(goal):{}),...deliveryOptions(handoffDelivery(thread.id,turn.id,pending),delivered)};
    if(checkSelection)promptOptions.checkSelection=checkSelection;
    settlePrompt({thread,turn,session,promptPromise:session.prompt(prompt,promptOptions),model:thread.model||null,context,resend:lostSessionResend({thread,turn,session,input,durable,promptOptions,excludeTurnId:unsent?turn.id:null,delivered})});
    return turn;
  }
  /**
   * trebell/turn/continue: the person carries the thread's last turn on, which they stopped or which failed. It is the same turn, with no
   * message added (WIRE-CONTINUE-01). A window presses it once, and nothing else may start in the thread meanwhile.
   */
  async function carryOn(context,params={}){
    const threadId=String(params.threadId??""),thread=threadMetadata(threadId),last=thread&&lastTurnOf(threadId);
    if(!last||String(last.id)!==String(params.turnId))throw Object.assign(new Error("This is not the thread's last turn, so it cannot go on."),{code:-32602});
    if(!["cancelled","failed","interrupted"].includes(last.status))throw Object.assign(new Error("Only a turn that was stopped or failed can go on."),{code:-32602});
    if(recoveryInFlight.has(threadId)||nativeQueueStarting.has(threadId)||submissions.underWay(threadId))throw new Error("Something of this thread is already on its way.");
    recoveryInFlight.add(threadId);let turn=null;
    try{
      return {turn:{id:(await runAgain(thread,context,{words:CARRY_ON_PROMPT,checkSelection:thread.runtime!=="native"&&context?.hello?harnessSendCheck(thread,harnessReady):null,reopen(session){
        // Nothing of the run before counts for this one: its Stop, its last phase and how far its text had come.
        stoppedTurns.delete(session);forceEnded.delete(last.id);turnPhases.delete(threadId);session.__segments=null;
        return turn=threadStore.reopenTurn(threadId,last.id);
      }})).id,status:"inProgress"}};
    }catch(error){
      recoveryInFlight.delete(threadId);
      // Opened again and not begun, it ends once more with why.
      if(turn){const failed=finishTurn(threadId,last.id,{status:"failed",error:{message:error.message}});if(failed)emit("turn/completed",{threadId,turn:failed})}
      throw error;
    }
  }

  async function recoverPending(context){
    if(!state?.settings?.().continueThreadsAfterRestart)return;
    for(const thread of threadStore.list()){
      const recovery=thread.recovery;if(!recovery?.pending||!thread.providerSessionId||recoveryInFlight.has(thread.id))continue;
      recoveryInFlight.add(thread.id);
      try{
        // A restart can resend the saved draft. Its private receipt distinguishes this work from a classic turn,
        // including on a fork whose only stored profile is in providerMeta.
        const submitted=thread.runtime!=="native"&&threadStore.hasSubmittedTurn?.(thread.id,recovery.turnId);
        const checkSelection=submitted?harnessSendCheck(thread,harnessReady):null;
        await runAgain(thread,context,{words:RESTART_CONTINUATION_PROMPT,checkSelection,reopen:()=>threadStore.restartTurn(thread.id,recovery.turnId)});
      }catch(error){
        // The open window says what the turn stores, so the error reads the same live and after a reload.
        const message=`Could not continue after restart: ${error.message}`;
        const failed=finishTurn(thread.id,recovery.turnId,{status:"failed",error:{message}});emit("error",{threadId:thread.id,turnId:recovery.turnId,message});if(failed)emit("turn/completed",{threadId:thread.id,turn:failed});recoveryInFlight.delete(thread.id);
      }
    }
    for(const thread of threadStore.list()){
      if(!(thread.runtime==="native"||relaySends(thread.runtime))||thread.status?.type!=="idle"||thread.recovery?.pending||!agentQueue(state,thread.id).length)continue;
      await autoStartNextQueued(thread.id,context);
    }
  }

  // A Native draft is the reply of one provider call shown while it streams, as deltas of the turn's assistant item with the
  // offset each one starts at. The first piece goes out at once and later ones at most every 50 ms; a draft the session
  // withdraws after showing anything is cleared with a reset frame, which carries no text. Drafts are checked against the
  // turn the emitting session runs, so they never read the stored thread.
  function handleNativeDraft(threadId,update,source){
    const turnId=source?.__liveTurnId;if(!turnId)return;
    if(update.sessionUpdate==="agent_message_draft_reset"){if(source.__nativeDraft&&source.__nativeDraft.draftId===update.draftId)dropNativeDraft(source,threadId,String(update.reason||"withdrawn"));return}
    const text=update.content?.type==="text"?String(update.content.text||""):"";if(!text||!update.draftId)return;
    let state=source.__nativeDraft;
    if(state&&(state.draftId!==update.draftId||state.turnId!==turnId)){dropNativeDraft(source,threadId,"replaced");state=null}
    if(!state)state=source.__nativeDraft={draftId:update.draftId,turnId,itemId:"assistant-"+turnId,emitted:"",pending:"",timer:null};
    state.pending+=text;
    if(!state.emitted){endReasoning(threadId);flushNativeDraft(source,threadId);return}
    if(!state.timer){state.timer=setTimeout(()=>{if(source.__nativeDraft===state){state.timer=null;flushNativeDraft(source,threadId)}},50);state.timer.unref?.()}
  }
  function flushNativeDraft(source,threadId){
    const state=source?.__nativeDraft;if(!state)return;if(state.timer){clearTimeout(state.timer);state.timer=null}if(!state.pending)return;
    emit("item/agentMessage/delta",{threadId,turnId:state.turnId,itemId:state.itemId,delta:state.pending,offset:state.emitted.length},textShape(source));state.emitted+=state.pending;state.pending="";
  }
  function dropNativeDraft(source,threadId,reason){
    const state=source?.__nativeDraft;if(!state)return;if(state.timer)clearTimeout(state.timer);delete source.__nativeDraft;
    if(state.emitted)emit("item/agentMessage/reset",{threadId,turnId:state.turnId,itemId:state.itemId,reason,chars:state.emitted.length},textShape(source));
  }
  // A session whose text comes as segments gives windows that read segments its text that way: they are not sent its drafts, its
  // resets or its reply's deltas, which every other window gets as before (WIRE-SEGMENT-02, WIRE-SEGMENT-03). Trebell Native's session
  // reports its segments (streamSegments); the relay cuts the reply of a harness it is told to into stretches itself (segmentedSessions).
  function textShape(source){return source?.streamSegments===true||segmentedSessions.has(source)?notToSegmentWindows:null}
  // Only a window reading identities without stretches uses this batch. Classic windows still get the harness's
  // pieces as they arrive. A pending batch is never part of an item read or a reconnect's starting offset.
  function offerMergedReply(turn){
    if(!turn.mergedShown)return publishMergedReply(turn);
    if(turn.mergedTimer)return;
    turn.mergedTimer=setTimeout(()=>publishMergedReply(turn),50);turn.mergedTimer.unref?.();
  }
  function publishMergedReply(turn,ending=false){
    if(turn.mergedTimer){clearTimeout(turn.mergedTimer);turn.mergedTimer=null}
    const {threadId,turnId}=turn,shown=turn.mergedShown??"",offset=shown.length;
    const environment=threadStore.env,whole=redactSecretText(turn.reply,{environment});
    const text=ending?whole:stableReplyPrefix(whole,{environment});
    if(text.length<=offset||!text.startsWith(shown))return;
    turn.mergedShown=text;
    let wire=null;
    for(const context of socketContexts){
      if(!isOpen(context)||!context.hello?.features.has("streamIdentity")||readsSegments(context))continue;
      wire??=JSON.stringify({method:"item/agentMessage/delta",params:{threadId,turnId,itemId:`assistant-${turnId}`,offset,delta:text.slice(offset)}});
      context.ws.send(wire);
    }
  }
  function replyShape(shape,params){
    const identity=toIdentityWindows("item/agentMessage/delta",params);
    return hello=>{const own=typeof shape==="function"?shape(hello):undefined;return own===undefined?identity(hello):own};
  }
  // The turn's last draft ends with it, and so does any segment or run of reasoning its session left open (a Force stop, a stalled
  // retry); a session that already runs a later turn keeps that turn's draft, segments and reasoning.
  function endNativeDraft(session,threadId,turnId){
    if(!session||session.__liveTurnId!==turnId)return;dropNativeDraft(session,threadId,"turn_end");endSegments(session,threadId);endNativeReasoning(session,threadId);delete session.__liveTurnId;
  }

  // The model's text as textSegment items (docs/ui-spec/15-wire.md WIRE-SEGMENT-01 to WIRE-SEGMENT-03), for the windows whose hello
  // switched segments on and no other (emitSegment). Two writers give their text that way, through the one mechanism below. Trebell
  // Native's session reports its segments: each model call's text is one, which the session names by an id of its own, closes with its
  // phase and marks when it is replaced (handleNativeSegment). The relay cuts a relay harness's reply into stretches itself, each the text
  // between two tool calls (relaySegmentText), for the harnesses harnessTextSegments names. Either way a tool call's start breaks the
  // text (cutSegments) unless a call first heard of in an update falls inside a word. A segment gets its item id here,
  // segment-<turnId>-<n>, numbered from 1 in its turn after the segments the turn stores already (a turn a restart continued). It starts
  // with its first text and streams as deltas of its own id with the offset each starts at, the first piece at once and later ones at
  // most every 50 ms, as a draft's do. It is stored as it closes, with its phase and the reply it is part of. A replaced
  // one with its mark, and one closed already that is then replaced is stored again with its mark and sent again, the stored copy, in a
  // second item/completed (WIRE-SEGMENT-02). The state lives with the session that writes the text (__segments): its turn, the segment
  // open, Native's closed segments by key, and the relay's stretches with their positions in the merged reply.
  function segmentsOfTurn(source,threadId,turnId){
    let turn=source.__segments;
    if(turn?.turnId!==turnId){endSegments(source,threadId);turn=source.__segments={turnId,threadId,count:lastTextSegmentNumber(peekThread(threadId)?.turns?.find(entry=>entry.id===turnId)),open:null,closed:new Map(),waiting:null,reply:null,stretches:[]}}
    return turn;
  }
  // One segment is open at a time: one the writer left open closes as commentary before the next starts. key: the writer's name for it
  // (Native's segment id), else its item id. A relay stretch remembers where it began in the reply (start) and among the turn's
  // items (at), so a thought, a steer or a running call stored before it closes cannot overtake it. Native's thoughts wait in later.
  // plan: a plan the harness proposes.
  function startSegment(turn,key=null,start=null,plan=false){
    if(turn.open)closeSegment(turn,turn.open,{phase:"commentary"});
    turn.count++;const id=textSegmentId(turn.turnId,turn.count);
    // A header before a tool may still be waiting for its value. It already owns a position in the live turn.
    const at=start==null?null:(peekThread(turn.threadId)?.turns?.find(entry=>entry.id===turn.turnId)?.items?.length??0)+turn.stretches.filter(part=>!part.item).length;
    const segment=turn.open={key:key??id,number:turn.count,id,text:"",shown:"",pending:false,timer:null,later:[],stored:false,start,at,plan,startedAtMs:now()};
    emitSegment("item/started",{threadId:turn.threadId,turnId:turn.turnId,item:{type:TEXT_SEGMENT,id,phase:null,text:"",reply:null,superseded:null,...(plan?{plan:true}:{})},startedAtMs:segment.startedAtMs});
    return segment;
  }
  // A segment's text only grows while it is open, and the turn's live record keeps it as it grows (openTurnItems).
  function growSegment(turn,segment,text,source){
    segment.text+=text;segment.pending=true;if(source)saveLiveReply(turn.threadId,turn.turnId,source);
    if(!segment.shown){flushSegment(turn,segment);return}
    if(!segment.timer){segment.timer=setTimeout(()=>{segment.timer=null;if(turn.open===segment)flushSegment(turn,segment)},50);segment.timer.unref?.()}
  }
  function flushSegment(turn,segment){
    if(segment.timer){clearTimeout(segment.timer);segment.timer=null}if(!segment.pending)return;
    segment.pending=false;
    const shown=segment.start==null?segment.text:syncStretches(turn).open.text;
    advanceSegment(turn,segment,shown);
  }
  // Each offset counts the characters this window has, not the raw words that the display masked out.
  function advanceSegment(turn,segment,shown){
    const offset=segment.shown.length;
    if(shown.length<=offset||!shown.startsWith(segment.shown))return;
    segment.shown=shown;
    emitSegment("item/agentMessage/delta",{threadId:turn.threadId,turnId:turn.turnId,itemId:segment.id,offset,delta:shown.slice(offset)});
  }
  function writeSegment(turn,item,at){
    threadStore.addItem(turn.threadId,turn.turnId,item,{at});
    emitSegment("item/completed",{threadId:turn.threadId,turnId:turn.turnId,item,completedAtMs:now()});
  }
  // A tool can stand between a credential's header and its value. Mask the merged text as the store does (keepTurnReply trims
  // first), then take each stretch from that result. Keep the outer blanks in the stretches, not in the reply offsets. This runs
  // at a batch flush, close or live save. A tool ends the stretch, not necessarily the header. Keep its unfinished
  // spelling open at the original position until the next word or the end of the turn settles the text.
  function syncStretches(turn,{ending=false,snapshot=false}={}){
    const raw=turn.reply,trimmed=raw.trim(),lead=raw.length-raw.trimStart().length,tail=lead+trimmed.length;
    const parts=turn.open?[...turn.stretches,turn.open]:turn.stretches;
    const positions=parts.flatMap(part=>[part.start,part.end??raw.length]).map(pos=>Math.min(trimmed.length,Math.max(0,pos-lead)));
    const environment=threadStore.env;
    const {text,offsets}=redactReplyText(trimmed,positions,{environment});
    const whole=raw.slice(0,lead)+text+raw.slice(tail);
    const prefix=ending?whole:stableReplyPrefix(whole,{environment,snapshot});
    const pending=[];
    let open=null;
    for(const [index,part] of parts.entries()){
      const offset=offsets[2*index],end=part.end??raw.length;
      const slice=raw.slice(part.start,Math.min(lead,end))+text.slice(offset,offsets[2*index+1])+raw.slice(Math.max(tail,part.start),end);
      const from=part.start<lead?part.start:lead+offset;
      const available=slice.slice(0,Math.max(0,prefix.length-from));
      if(part===turn.open){open={text:available,offset};continue}
      if(!part.item){
        if(snapshot){pending.push({id:part.id,at:part.at,text:available,offset});continue}
        advanceSegment(turn,part,available);
        if(available.length<slice.length)continue;
      }
      const reply=part.reason?null:{itemId:`assistant-${turn.turnId}`,offset};
      const previous=part.item;
      if(previous&&previous.text===slice&&previous.phase===part.phase&&previous.reply?.offset===reply?.offset)continue;
      part.item=storedTextSegment({turnId:turn.turnId,number:part.number,phase:part.phase,text:slice,reply,superseded:part.reason?{reason:part.reason}:null,plan:part.plan});
      writeSegment(turn,part.item,part.at);
    }
    return {reply:prefix,open,pending};
  }
  function closeSegment(turn,segment,{phase,reason=null,ending=false}){
    if(segment.start!=null){
      if(segment.timer)clearTimeout(segment.timer);
      turn.open=null;
      const {id,number,start,at,shown,plan,startedAtMs}=segment;
      turn.stretches.push({id,number,start,end:start+segment.text.length,at,phase,reason,shown,plan,startedAtMs});
      syncStretches(turn,{ending});
    }else{
      flushSegment(turn,segment);if(turn.open===segment)turn.open=null;
      const reply=!reason&&phase==="final"?{itemId:`assistant-${turn.turnId}`,offset:0}:null;
      const item=storedTextSegment({turnId:turn.turnId,number:segment.number,phase,text:segment.text,reply,superseded:reason?{reason}:null});
      turn.closed.set(segment.key,{id:segment.id,number:segment.number,superseded:Boolean(reason)});
      writeSegment(turn,item);
    }
    keepLaterItems(segment);
  }
  // A Native run of thought can end before the model call closes its segment. Store it right after that segment, in start order.
  function keepLaterItems(segment){
    segment.stored=true;const later=segment.later.splice(0);
    for(const {threadId,turnId,item} of later)threadStore.addItem(threadId,turnId,item);
  }
  // The harness diagnosed its last message as a transport error. What streamed stays as a replaced attempt, with no link to
  // the shortened reply. If that same stretch began with real commentary, give just that prefix a stretch of its own.
  function replaceDiagnostic(turn,reply){
    if(turn.open)closeSegment(turn,turn.open,{phase:"commentary",reason:"replaced"});
    const first=turn.stretches.find(part=>part.end>reply.length);if(!first)return;
    for(const part of turn.stretches)if(part.end>reply.length)part.reason="replaced";
    syncStretches(turn);
    turn.stretches=turn.stretches.filter(part=>!part.reason);turn.reply=reply;
    const kept=reply.slice(first.start);
    if(kept.trim())growSegment(turn,startSegment(turn,null,first.start),kept,null);
  }
  // Only a successful relay turn makes its last stretch final. If the last call closed it already, revise the same item in place
  // rather than send the text again. A Stop, failure, retry stall or quit leaves commentary, as does moving on from an old turn.
  function endSegments(source,threadId,{turnId=null,completed=false,reply=null}={}){
    const turn=source?.__segments;if(!turn||(turnId&&turn.turnId!==turnId))return;delete source.__segments;
    if(turn.mergedTimer)clearTimeout(turn.mergedTimer);
    if(turn.threadId!==threadId){if(turn.open)keepLaterItems(turn.open);return}
    if(reply!=null&&turn.reply!=null&&reply.length<turn.reply.length)replaceDiagnostic(turn,reply);
    if(turn.open)closeSegment(turn,turn.open,{phase:completed&&turn.open.start!=null?"final":"commentary",ending:true});
    else if(turn.stretches.length){
      if(completed)turn.stretches.at(-1).phase="final";
      syncStretches(turn,{ending:true});
    }
    if(turn.reply!=null)publishMergedReply(turn,true);
  }
  // The segment of the turn its session has open now, if any.
  function openSegment(source,turnId){const turn=source?.__segments;return turn?.turnId===turnId?turn.open:null}
  // Pending revisions and updates of the same call must not cut a second time. Look only in the call's turn: a harness
  // may reuse an id on its next turn. A late update of an older turn never closes this turn's stretch.
  function cutSegments(source,threadId,turnId,toolCallId,inferred=false){
    const turn=source?.__segments;
    if(!turn||turn.turnId!==turnId||turn.threadId!==threadId||(!turn.open&&!turn.waiting))return;
    if(toolWrites.get(threadId)?.get(toolCallId)?.turnId===turnId)return;
    if(peekThread(threadId)?.turns?.find(entry=>entry.id===turnId)?.items?.some(item=>item.id===toolCallId))return;
    turn.waiting=null;
    if(!turn.open)return;
    // An explicit start guarantees a paragraph break (agentTextAfterToolCall). An inferred one does not: the same text part
    // can continue in the middle of a word. In that case only the next character can tell us whether there is a boundary.
    // Nulls disappear in storage, so neither a trailing one nor a chunk made of them supplies a break.
    if(inferred&&/[\p{L}\p{N}\p{M}\p{Pc}\u200d\ud800-\udbff]\0*$/u.test(turn.open.text))turn.open.pendingCut=true;
    else closeSegment(turn,turn.open,{phase:"commentary"});
  }
  // A relay harness's reply as stretches (WIRE-SEGMENT-01: the text between two tool calls), for the harnesses harnessTextSegments names.
  // The reply is merged and stored as it always was (handleUpdate, keepTurnReply); each piece the harness writes also grows the stretch
  // open, and the first word after a tool call starts the next. White space before the first word waits with it and goes in the stretch,
  // as Native's segments keep theirs, so white space alone between two tool calls makes no stretch. said: the piece as the harness wrote
  // it; text: as the merged reply took it, after the blank line the relay puts before the first piece after a tool call
  // (agentTextAfterToolCall), which starts no stretch's text; at: where said starts in the turn's merged reply (the session's
  // __assistant). A piece that goes on with text no tool call cut (another turn's call set the blank line) keeps the line. The turn's end
  // closes the last stretch, final when the turn completed (endSegments). plan: the piece is a plan the harness proposes, which is a stretch
  // of its own whatever stands beside it.
  function relaySegmentText(session,threadId,turnId,said,text,at,plan=false){
    const turn=segmentsOfTurn(session,threadId,turnId);
    if(turn.open?.pendingCut&&/[^\0]/.test(text)){
      turn.open.pendingCut=false;
      if(!/^\0*[\p{L}\p{N}\p{M}\p{Pc}\u200d\udc00-\udfff]/u.test(text))closeSegment(turn,turn.open,{phase:"commentary"});
    }
    if(turn.open&&turn.open.plan!==plan)closeSegment(turn,turn.open,{phase:"commentary"});
    turn.reply=session.__assistant;
    offerMergedReply(turn);
    if(turn.open)return growSegment(turn,turn.open,text,session);
    let waiting=turn.waiting;if(waiting)waiting.text+=text;else waiting=turn.waiting={text:said,at};
    if(!waiting.text.trim())return;
    turn.waiting=null;
    growSegment(turn,startSegment(turn,null,waiting.at,plan),waiting.text,session);
  }

  // Trebell Native's model-call text (NativeAgentSession streamSegments): the session names each segment, which opens with its first text,
  // closes with the phase the session gives it (agent_message_segment_end) and may be marked replaced once closed
  // (agent_message_segment_superseded). No other window gets any of it (emitSegment).
  function handleNativeSegment(threadId,update,source){
    const turnId=source?.__liveTurnId,key=String(update?.segmentId||"");if(!turnId||!key)return;
    const turn=segmentsOfTurn(source,threadId,turnId);
    if(update.sessionUpdate==="agent_message_segment_delta"){
      const text=update.content?.type==="text"?String(update.content.text||""):"";if(!text||turn.closed.has(key))return;
      growSegment(turn,turn.open?.key===key?turn.open:startSegment(turn,key),text,source);
    }else if(update.sessionUpdate==="agent_message_segment_end"){
      if(turn.open?.key===key)closeSegment(turn,turn.open,{phase:update.phase==="final"?"final":"commentary",reason:update.superseded?.reason||null});
    }else if(update.sessionUpdate==="agent_message_segment_superseded"){
      const closed=turn.closed.get(key);if(!closed||closed.superseded)return;
      const stored=peekThread(threadId)?.turns?.find(entry=>entry.id===turnId)?.items?.find(item=>item?.id===closed.id);if(!stored)return;
      const item=storedTextSegment({turnId,number:closed.number,phase:stored.phase,text:String(stored.text??""),superseded:{reason:update.reason}});
      closed.superseded=true;threadStore.addItem(threadId,turnId,item);emitSegment("item/completed",{threadId,turnId,item,completedAtMs:now()});
    }
  }

  // Trebell Native's reasoning as reasoning items of its turn (03-conversation CONV-REASON-01, WIRE-STREAM-02), for the windows whose
  // hello switched segments on, which read the model's work as items. The session names each run of a call's thinking by an id of its
  // own; here it gets its item id, reasoning-<turnId>-<n>, numbered from 1 in its turn after those the turn stores already. It starts
  // with its first words and streams as deltas of its one content part, each with the offset it starts at, the first piece at once and
  // later ones at most every 50 ms, as a segment's do; it is stored as it ends, or, when it started while a segment of the turn was open
  // (after), once that segment is (keepLaterItems). No other window gets any of it (emitSegment), and their reads leave it out
  // (text-segments.mjs).
  function handleNativeReasoning(threadId,update,source){
    const turnId=source?.__liveTurnId,key=String(update?.reasoningId||"");if(!turnId||!key)return;
    let turn=source.__nativeReasoning;
    if(turn?.turnId!==turnId){endNativeReasoning(source,threadId);turn=source.__nativeReasoning={turnId,threadId,count:lastNativeReasoningNumber(peekThread(threadId)?.turns?.find(entry=>entry.id===turnId)),open:null,ended:new Set()}}
    if(update.sessionUpdate==="agent_reasoning_delta"){
      const text=update.content?.type==="text"?String(update.content.text||""):"";if(!text||turn.ended.has(key))return;
      let run=turn.open?.key===key?turn.open:null;
      if(!run){
        // One run is open at a time: one the session left open ends before the next starts.
        if(turn.open)closeNativeReasoning(turn,turn.open);
        turn.count++;run=turn.open={key,id:nativeReasoningId(turnId,turn.count),text:"",emitted:0,pending:"",timer:null,after:openSegment(source,turnId),startedAtMs:now()};
        emitSegment("item/started",{threadId,turnId,item:{type:"reasoning",id:run.id,summary:[],content:[""]},startedAtMs:run.startedAtMs});
      }
      run.text+=text;run.pending+=text;saveLiveReply(threadId,turnId,source);
      if(!run.emitted){flushNativeReasoning(turn,run);return}
      if(!run.timer){run.timer=setTimeout(()=>{run.timer=null;if(turn.open===run)flushNativeReasoning(turn,run)},50);run.timer.unref?.()}
    }else if(update.sessionUpdate==="agent_reasoning_end"&&turn.open?.key===key){
      // A run that waits for its segment to be stored is the live record's until then.
      const run=turn.open;closeNativeReasoning(turn,run);if(run.after&&!run.after.stored)saveLiveReply(threadId,turnId,source);
    }
  }
  function flushNativeReasoning(turn,run){
    if(run.timer){clearTimeout(run.timer);run.timer=null}if(!run.pending)return;
    emitSegment("item/reasoning/textDelta",{threadId:turn.threadId,turnId:turn.turnId,itemId:run.id,contentIndex:0,offset:run.emitted,delta:run.pending});
    run.emitted+=run.pending.length;run.pending="";
  }
  function closeNativeReasoning(turn,run){
    flushNativeReasoning(turn,run);if(turn.open===run)turn.open=null;turn.ended.add(run.key);
    const item={type:"reasoning",id:run.id,summary:[],content:[run.text]};
    if(run.after&&!run.after.stored)run.after.later.push({threadId:turn.threadId,turnId:turn.turnId,item});
    else threadStore.addItem(turn.threadId,turn.turnId,item);
    emitSegment("item/completed",{threadId:turn.threadId,turnId:turn.turnId,item,completedAtMs:now()});
  }
  // A turn's end ends the run of reasoning its session left open: what streamed stays.
  function endNativeReasoning(source,threadId){
    const turn=source?.__nativeReasoning;if(!turn)return;delete source.__nativeReasoning;
    if(turn.open&&turn.threadId===threadId)closeNativeReasoning(turn,turn.open);
  }

  // The running turn's live record (docs/ui-spec/15-wire.md WIRE-SEGMENT-01, WIRE-RESUME-01, WIRE-READ-01): the items it has open that the
  // thread store does not hold yet, in the order they started: its open segment (Trebell Native's, or a stretch the relay cut a harness's
  // reply into), the items that ended while that segment was open and wait to be stored right after it (keepLaterItems), Native's open
  // run of reasoning and a harness's open run of thought. segmentsOnly: an item only a window that reads segments reads (a segment, Native's
  // reasoning); kept: one the record a Trebell that stops keeps (keepLiveTurn), all but a harness's open run of thought. A window is given
  // each open item's text as far as its deltas have carried it, so every delta after the answer goes on from it; whole gives the text so
  // far, the piece still waiting for its 50 ms batch included, for the record a Trebell that stops keeps.
  function openTurnItems(session,threadId,turnId,{whole=false}={}){
    const id=String(threadId),items=[],own=state=>state?.turnId===turnId&&String(state.threadId)===id;
    const turn=own(session?.__segments)?session.__segments:null,segment=turn?.open;
    for(const part of turn?.stretches??[]){
      if(part.item)continue;
      items.push({at:part.at,item:{type:TEXT_SEGMENT,id:part.id,startedAtMs:part.startedAtMs,phase:null,text:part.shown,reply:null,superseded:null,...(part.plan?{plan:true}:{})},open:true,kept:true,segmentsOnly:true});
    }
    if(segment){
      items.push({at:segment.at,item:{type:TEXT_SEGMENT,id:segment.id,startedAtMs:segment.startedAtMs,phase:null,text:whole?segment.text:segment.shown,reply:null,superseded:null,...(segment.plan?{plan:true}:{})},open:true,kept:true,segmentsOnly:true});
      for(const later of segment.later)items.push({item:later.item,open:false,kept:true,segmentsOnly:isNativeReasoning(later.item,turnId)});
    }
    const run=own(session?.__nativeReasoning)?session.__nativeReasoning.open:null;
    if(run)items.push({item:{type:"reasoning",id:run.id,startedAtMs:run.startedAtMs,summary:[],content:[whole?run.text:run.text.slice(0,run.emitted)]},open:true,kept:true,segmentsOnly:true});
    const thought=liveReasoning.get(id);
    if(thought?.turnId===turnId)items.push({item:{...reasoningItem(thought),startedAtMs:thought.startedAtMs},open:true,kept:false,segmentsOnly:false});
    return items;
  }
  // The reply a running turn has written so far, as a classic window's draft shows it: the Native draft on show, else the reply's text.
  function replySoFar(context,session,turnId){
    if(segmentedSessions.has(session)&&context?.hello?.features.has("streamIdentity")){
      return session.__segments?.turnId===turnId?session.__segments.mergedShown??"":"";
    }
    const draft=session?.__nativeDraft?.turnId===turnId?session.__nativeDraft:null;
    return session?(draft?draft.emitted:String(session.__assistant||"")):"";
  }
  // The running turn's open items as one window reads them: a segment and Native's reasoning only for a window that reads segments, and
  // the reply so far as an open reply item for a window that does not get this turn's text as segments (one without segments, or a relay
  // harness's turn whose reply the relay does not cut into stretches), as its text frames build that item.
  function liveTurnItems(context,threadId,turnId){
    const session=sessions.get(String(threadId)),segments=readsSegments(context);
    const entries=openTurnItems(session,threadId,turnId).filter(entry=>segments||!entry.segmentsOnly);
    const reply=segments&&(session?.streamSegments===true||segmentedSessions.has(session))?"":replySoFar(context,session,turnId);
    if(reply)entries.push({item:{type:"agentMessage",id:`assistant-${turnId}`,text:reply,phase:null,memoryCitation:null,delivery:null,questions:null},open:true,kept:false,segmentsOnly:false});
    return entries;
  }
  // Open calls are already in the stored turn. Add their actual item/started time there, never a second item or a
  // guessed start. A command's output goes as far as the deltas the window can have, so the next offset fits the read.
  function withLiveTool(threadId,turnId,item){
    if(!item||SETTLED_ITEM_STATUSES.has(item.status))return item;
    const start=toolStart(threadId,turnId,item.id);
    if(start)item={...item,startedAtMs:start.startedAtMs};
    const live=item.type==="commandExecution"?liveToolOutput.get(String(threadId)+":"+String(item.id)):start?.output;
    return typeof live==="string"?{...item,aggregatedOutput:live}:item;
  }
  /**
   * The running turn as a timeline window's resume gives it (WIRE-RESUME-01): the turn as stored, in the window's view, with every item so
   * far in start order, open ones with their text so far, and, for a window whose hello switched phases on, its phase.
   * It stands in for trebellLiveReply, the reply so far, for a window that reads segments.
   */
  function liveTurnFor(context,threadId,turnId){
    const stored=peekThread(threadId)?.turns?.find(turn=>turn?.id===turnId);if(!stored)return null;
    const [{items,...turn}]=withLiveWork(threadId,[stored]),ordered=(Array.isArray(items)?items:[]).map(item=>withLiveTool(threadId,turnId,item));
    // A stretch's position counts stored items, including any numbered reply the window will hide after a restart.
    for(const entry of liveTurnItems(context,threadId,turnId))ordered.splice(entry.at??ordered.length,0,entry.item);
    const live={...turn,status:"inProgress",items:ordered,...(context?.hello?.features.has("phases")?{phase:phaseOf(threadId,turnId)}:{})};
    return readsSegments(context)?turnWithSegments(live):turnWithoutTextSegments(live);
  }
  /**
   * Keeps the plan a harness gave with its turn (WIRE-PLAN-01): each one replaces the turn's last, in the place where the turn's first
   * came, after the item that had started last by then. It is kept beside the turn's items, never among them, so what a classic window,
   * the search or a model reads of the turn stays as it was.
   */
  function keepPlan(threadId,turnId,{planId,plan}){
    const turn=peekThread(threadId)?.turns?.find(entry=>entry?.id===turnId);if(!turn)return null;
    const at=now(),before=turn.plan,steps=keptPlanSteps(plan,threadStore.env||process.env);
    if(!before&&!steps.length)return null;
    const kept={id:planId?String(planId):null,steps,afterItemId:before?before.afterItemId:liveTurnFor(PLAN_READER,threadId,turnId)?.items.at(-1)?.id??null,startedAtMs:before?.startedAtMs??at,updatedAtMs:at};
    threadStore.updateTurn(threadId,turnId,{plan:kept});return kept;
  }
  // Whether a stored item can still change: a call that has not settled, in a turn that runs or as work its harness follows past its
  // turn (stillRunning).
  const storedItemOpen=(item,running)=>typeof item?.status==="string"&&!SETTLED_ITEM_STATUSES.has(item.status)&&(running||item.stillRunning===true);
  // An item the server does not have: -32602, with the reason no-item (WIRE-READ-01).
  const noItem=message=>Object.assign(new Error(message),{code:-32602,rpcData:{reason:"no-item"}});
  /**
   * trebell/item/read (WIRE-READ-01): one item as it stands, for a window whose offsets do not match the deltas it gets (WIRE-RESYNC-01).
   * An open one comes from the turn's live record with its text so far, any other as stored, in the window's view; open says whether it
   * can still change, and turnStatus is its turn's in the timeline shape. Built and answered in one step, so every delta sent after the
   * answer goes on from it.
   */
  function readItem(context,params){
    const threadId=String(params?.threadId??""),turnId=String(params?.turnId??""),itemId=String(params?.itemId??"");
    const thread=threadId?peekThread(threadId):null;if(!thread)throw noItem(threadId?`This server has no thread ${threadId}.`:"The read names no thread.");
    const turn=windowThread(context,thread)?.turns?.find(entry=>String(entry?.id)===turnId);if(!turn)throw noItem(turnId?`This thread has no turn ${turnId}.`:"The read names no turn.");
    const running=turn.status==="inProgress",open=running?liveTurnItems(context,threadId,turnId).find(entry=>entry.item.id===itemId):null;
    if(open)return {item:open.item,open:open.open,turnStatus:"inProgress"};
    const [read]=withLiveWork(threadId,withCutOffCalls([turn])),stored=read?.items?.find(item=>String(item?.id)===itemId);
    if(!stored)throw noItem(itemId?`This turn has no item ${itemId}.`:"The read names no item.");
    const item=running?withLiveTool(threadId,turnId,stored):stored;
    return {item,open:storedItemOpen(item,running),turnStatus:timelineTurnStatus(turn.status)};
  }

  // The Trebell turn a harness's own turn came with, from the first update that named it (params.turnKey): a Muse Code workflow or
  // subagent runs on past its turn, and its later rows go to that turn, not the thread's last one.
  const harnessTurns=new Map();
  function harnessTurnId(threadId,key,turnId){
    const id=threadId+"\0"+key,known=harnessTurns.get(id);if(known)return known;
    harnessTurns.set(id,turnId);if(harnessTurns.size>HARNESS_TURN_LIMIT)harnessTurns.delete(harnessTurns.keys().next().value);
    return turnId;
  }
  // A message an ACP harness's connection dropped as one Trebell could not handle (acp-client.mjs, told once for each kind) goes to the
  // thread's trace and the server's log by its method and reason only; the turn goes on without it.
  function droppedAcpMessage(threadId,warning){
    if(warning?.dropped!==true)return;
    const thread=threadMetadata(threadId),turn=lastTurnOf(threadId);
    journal?.record?.({runtime:thread?.runtime||null,provider:agentProviderIdentity(thread),environmentId:thread?.providerMeta?.environmentId??null,threadId,turnId:turn?.status==="inProgress"?turn.id:null,category:"protocol",name:"acp.message.dropped",status:"warning",data:{method:warning.method||null,reason:String(warning.reason||"")}});
    log(`${runtimeHarnessLabel(thread?.runtime)}: ${warning.message}`);
  }

  function handleUpdate(threadId,params,source=null){
    const draftType=params?.update?.sessionUpdate;
    if(draftType==="agent_message_draft_delta"||draftType==="agent_message_draft_reset")return handleNativeDraft(threadId,params.update,source);
    // A segment is no sign of the turn's work a classic window sees (TURN_WORK_UPDATES): its text came as a draft or comes as the reply.
    if(NATIVE_SEGMENT_UPDATES.has(draftType))return handleNativeSegment(threadId,params.update,source);
    // Nor is a run of Native's reasoning, which no classic window gets.
    if(NATIVE_REASONING_UPDATES.has(draftType))return handleNativeReasoning(threadId,params.update,source);
    // Also before the thread's first turn, as during a session's start.
    if(draftType==="protocol_warning")return droppedAcpMessage(threadId,params.update);
    if(draftType==="user_message_read")return messageRead(threadId,`steer-${params.update.messageId}`);
    // A chunk needs only the last turn's id and status; reading the stored thread for each one read and parsed all of its history.
    const update=params?.update||{};const lastTurn=lastTurnOf(threadId);if(!lastTurn)return;
    const type=update.sessionUpdate;
    // A harness that names its own turn (params.turnKey, Muse Code's) keeps a tool row of a turn that ended in that turn (harnessTurnId).
    const keyedTurn=params?.turnKey&&lastTurn.id?harnessTurnId(threadId,String(params.turnKey),lastTurn.id):null;
    const turnId=keyedTurn&&(type==="tool_call"||type==="tool_call_update")?keyedTurn:lastTurn.id||null;
    // The harness at work on the turn has its message, and a retry it announced got through (the retry watch ends).
    if(turnId&&lastTurn.status==="inProgress"&&TURN_WORK_UPDATES.has(type)){markDelivered(threadId,turnId);heardFrom(threadId)}
    if(type==="tool_call"||type==="tool_call_update"){endReasoning(threadId);if(!SETTLED_TOOL_KINDS.has(update.kind)){const live=sessions.get(threadId);if(live)keepSession(live)}}
    if(type==="agent_message_chunk"){
      const session=sessions.get(threadId),said=update.content?.type==="text"?update.content.text||"":"",text=agentTextAfterToolCall(session,said);
      if(text)endReasoning(threadId);
      // The final reply after a shown draft sends only what the draft did not show, or clears the draft and sends it whole.
      const holder=source||session,draft=holder?.__nativeDraft?holder.__nativeDraft:null,shape=textShape(holder);
      if(draft){flushNativeDraft(holder,threadId);delete holder.__nativeDraft}
      if(draft?.emitted&&text.startsWith(draft.emitted)){const rest=text.slice(draft.emitted.length);if(rest)emit("item/agentMessage/delta",{threadId,turnId:draft.turnId,itemId:draft.itemId,delta:rest,offset:draft.emitted.length},shape)}
      else{
        if(draft?.emitted)emit("item/agentMessage/reset",{threadId,turnId:draft.turnId,itemId:draft.itemId,reason:"replaced",chars:draft.emitted.length},shape);
        // A negotiated relay reply goes through the masked batch below. Leave the original pieces for classic windows only.
        if(text&&turnId){
          const forWindow=segmentedSessions.has(holder)?hello=>hello.features.has("streamIdentity")?null:shape(hello)
            :holder instanceof NativeAgentSession?replyShape(shape,{threadId,turnId,itemId:`assistant-${turnId}`,offset:String(session?.__assistant||"").length,delta:text}):shape;
          emit("item/agentMessage/delta",{threadId,turnId,delta:text},forWindow);
        }
      }
      // Where the harness's own text starts in the merged reply: after the break the relay put before it, if any.
      const at=String(session?.__assistant||"").length+String(text).length-String(said).length;
      if(session)session.__assistant=(session.__assistant||"")+text;
      if(session&&text&&turnId&&lastTurn.status==="inProgress"){saveLiveReply(threadId,turnId,session);if(segmentedSessions.has(session))relaySegmentText(session,threadId,turnId,String(said),String(text),at,update.plan===true)}
    }else if(type==="agent_thought_chunk"){
      const text=update.content?.type==="text"?String(update.content.text||""):"";
      if(text&&turnId&&lastTurn.status==="inProgress")appendReasoning(threadId,turnId,text,update.messageId?String(update.messageId):null);
    }else if(type==="tool_call"){
      const toolSession=sessions.get(threadId);if(toolSession)toolSession.__assistantBreak=true;
      // The text before the call is a segment of its own, stored before the call's item (cutSegments).
      if(turnId)cutSegments(source||toolSession,threadId,turnId,String(update.toolCallId||""));
      const key=threadId+":"+String(update.toolCallId||"");
      const lifecycle=agentToolLifecycle(withPictures(threadId,refusedUpdate(key,update)),liveToolOutput.get(key)||"",{newId}),item=withAsked(key,lifecycle.item,update);
      const start=toolStart(threadId,turnId,item.id);
      const pending=turnId&&writeToolItem(threadId,String(update.toolCallId||""),turnId,item,{done:lifecycle.terminal});
      const startedAtMs=now();
      if(pending){
        // A revision changes the call, not its clock or the start object its output reader follows.
        if(start)start.item=item;else pending.start={item,startedAtMs};
        if(lastTurn.status==="inProgress"&&lastTurn.id===turnId)saveLiveReply(threadId,turnId,source||toolSession);
      }
      emit("item/started",{threadId,turnId,item,startedAtMs},start?toIdentityWindows("item/tool/progress",{threadId,turnId,item}):null);
      if(lifecycle.outputDelta)emit("item/commandExecution/outputDelta",{threadId,turnId,itemId:item.id,delta:lifecycle.outputDelta},outputIdentity(threadId,turnId,item.id,lifecycle));
      if(lifecycle.terminal){liveToolOutput.delete(key);emit("item/completed",{threadId,turnId,item,completedAtMs:now()});tellLateChanges(threadId,turnId,item)}
      else if(lifecycle.output)liveToolOutput.set(key,lifecycle.output);
    }else if(type==="tool_call_update"){
      const key=threadId+":"+String(update.toolCallId||"");
      const lifecycle=agentToolLifecycle(withPictures(threadId,refusedUpdate(key,update)),liveToolOutput.get(key)||"",{newId}),item=withAsked(key,lifecycle.item,update);
      // A Native call that failed only because the close cut off its approval did not run: its row reads not run and says why.
      if(item.type==="dynamicToolCall"&&item.status==="failed"&&item.rawOutput?.error===APPROVAL_CUT_OFF){item.status="notRun";item.rawOutput=APPROVAL_CUT_OFF}
      const callTurnId=turnId&&toolUpdateTurn(threadId,String(update.toolCallId||""),turnId);if(turnId&&!callTurnId)return;
      // A running call first heard of here has no explicit start and no guaranteed break in the text.
      const writer=source||sessions.get(threadId);if(callTurnId)cutSegments(writer,threadId,callTurnId,String(update.toolCallId||""),true);
      Object.assign(item,stoppedUpdate(threadId,callTurnId,item,writer,update));
      // The builtin already streamed this output. Complete the same item with its display intact, not a second delta
      // reconstructed from the provider's answer (a preview, or an error on Stop).
      const display=nativeRun(item)?toolStart(threadId,callTurnId,item.id)?.output:null;
      if(typeof display==="string")item.aggregatedOutput=display;
      if(callTurnId){if(lifecycle.terminal)writeToolItem(threadId,String(update.toolCallId||""),callTurnId,item,{done:true});else deferToolItem(threadId,String(update.toolCallId||""),callTurnId,item)}
      // A call that did not run printed nothing: its harness's words for the refusal are no output of it (notRunCall).
      if(lifecycle.outputDelta&&item.status!=="notRun")emit("item/commandExecution/outputDelta",{threadId,turnId:callTurnId,itemId:item.id,delta:lifecycle.outputDelta},outputIdentity(threadId,callTurnId,item.id,lifecycle));
      if(lifecycle.terminal){liveToolOutput.delete(key);emit("item/completed",{threadId,turnId:callTurnId,item,completedAtMs:now()});tellLateChanges(threadId,callTurnId,item)}
      else{if(lifecycle.output)liveToolOutput.set(key,lifecycle.output);emit("item/tool/progress",{threadId,turnId:callTurnId,item})}
    }else if(type==="user_message"){
      // A message another window of the harness wrote into the conversation, in the turn that answers it.
      const item={type:"userMessage",id:`user-${update.messageId}`,clientId:null,content:[{type:"text",text:redactSecretText(String(update.content?.text||""),{environment:threadStore.env})}]};
      if(turnId&&threadStore.addItem(threadId,turnId,item))emit("item/completed",{threadId,turnId,item,completedAtMs:now()});
    }else if(type==="plan"||type==="plan_update"||type==="plan_removed"){
      const planEvent=acpPlanEvent(update);
      if(turnId&&planEvent){
        emit("turn/plan/updated",{threadId,turnId,...planEvent});
        // A window that reads segments also gets the plan as its turn keeps it. A plan of work a harness goes on with past its turn (Muse
        // Code's agents) is that turn's, not the newest one's.
        const owner=keyedTurn||turnId,kept=keepPlan(threadId,owner,planEvent);
        if(kept)emitSegment("trebell/turn/plan",{threadId,turnId:owner,plan:kept});
      }
    }else if(type==="usage_update"){
      const tokenUsage=tokenUsageOf(update),snapshot=tokenUsage.total;
      // Tokens carried from an earlier turn (Claude Code's meter before this turn's first request) show, but are not this turn's
      // usage: only a cost of its own that comes with them is. A Native session names itself (source): its last update can come as a
      // close takes it out of the list, and the turn it ends still records what its provider answered.
      const runtimeSession=source||sessions.get(threadId),own=update.carried?(update.cost?Object.fromEntries(Object.keys(snapshot).map(key=>[key,0])):null):snapshot;
      // A harness that gives one number for what its context holds (used) does not say what of it was new, stored or written.
      if(runtimeSession&&own)runtimeSession.__usage={turnId,usage:own,cost:update.cost||null,at:now(),split:Boolean(update.usage)};
      tokenReadings.set(threadId,tokenUsage);
      const use=own&&{usage:own,cost:update.cost||null,split:Boolean(update.usage),parts:partsOf(runtimeSession?.__calls?.turnId===turnId?runtimeSession.__calls.parts:update.parts,own)};
      const cost=use&&turnId&&lastTurn.status==="inProgress"?costSoFar(threadId,turnId,use):threadCosts?.of(threadId)??null;
      const said={threadId,turnId,tokenUsage},priced=cost?{method:"thread/tokenUsage/updated",params:{...said,cost}}:undefined;
      emit("thread/tokenUsage/updated",said,hello=>hello.features.has("phases")?priced:undefined);threadCompactions.read(threadId,tokenUsage);
    }else if(type==="startup"){
      // What a harness that starts with the turn's message does meanwhile, and the MCP servers it says are still starting (WIRE-PHASE-01).
      const phase=phaseOf(threadId,turnId),same=phase?.kind==="working"&&(phase.startup??null)===(update.startup??null)&&String(phase.servers??"")===String(update.servers??"");
      if(turnId&&!same&&(phase||update.startup||update.servers?.length))sendPhase(threadId,turnId,{kind:"working",startedAtMs:now(),...(update.startup?{startup:update.startup}:{}),...(update.servers?.length?{servers:update.servers}:{})});
    }else if(type==="context_compaction"){
      compactionStep(threadId,turnId,update,source);
    }else if(type==="compaction_usage"){
      const compacted=threadMetadata(threadId);if(compacted)keepCompactionUse(compacted,source||sessions.get(threadId),update.rows);
    }else if(type==="turn_changes"){
      // The harness's own word on what the turn did to files, which can come after the turn's end. The turn keeps it.
      const changes=turnId?diffChanges(update.diff):null;
      if(changes){threadStore.updateTurn(threadId,turnId,{changes});emitSegment("trebell/turn/changes",{threadId,turnId,changes})}
    }else if(type==="diff"){
      emit("turn/diff/updated",{threadId,turnId,diff:update.diff||[]});
    }else if(type==="claude_session_renewed"){
      // A new Claude Code conversation whose first start stalled opened again under an id of its own: the thread goes by that id, which
      // the next session of it resumes.
      if(update.sessionId)threadStore.update(threadId,{providerSessionId:String(update.sessionId)},{touch:false});
    }else if(type==="claude_totals"){
      state?.keepClaudeTotals?.(threadId,update.totals);
    }else if(type==="claude_fork_materialized"){
      const current=threadMetadata(threadId)?.providerMeta||{};const next={...current};delete next.claudeFork;delete next.claudeRewindBackup;
      threadStore.update(threadId,{providerMeta:next});
      emit("thread/providerMetadata/updated",{threadId,type,update});
    }else if(type==="compaction_update"||type==="compaction_summary_chunk"){
      const current=threadMetadata(threadId)?.providerMeta||{};
      const key=String(update.compactionId||"current");
      const previous=current.compactions?.[key]||{};
      const summaryChunk=type==="compaction_summary_chunk"&&update.content?.type==="text"?String(update.content.text||""):"";
      const nextEntry=type==="compaction_update"
        ?{...previous,...update,summaryText:Array.isArray(update.summary)?update.summary.filter(item=>item?.type==="text").map(item=>item.text||"").join(""):(update.summary===null?"":previous.summaryText||"")}
        :{...previous,compactionId:update.compactionId,summaryText:String(previous.summaryText||"")+summaryChunk};
      const compactions={...(current.compactions||{}),[key]:nextEntry};
      threadStore.update(threadId,{providerMeta:{...current,compactions,compaction_update:nextEntry}});
      emit("thread/providerMetadata/updated",{threadId,type:"compaction_update",update:nextEntry});
      if(type==="compaction_update")compactionStep(threadId,turnId,update,source);
    }else if(type==="elicitation_complete"){
      emit("thread/elicitation/completed",{threadId,turnId,elicitationId:update.elicitationId||null});
    }else if(type==="available_commands_update"||type==="config_option_update"||type==="current_mode_update"||type==="session_info_update"){
      // What a harness says of its session (its commands, options, mode and info, which Claude Code sends as its session opens with the
      // thread) is no activity: the thread keeps its time and its place in the list.
      const current=threadMetadata(threadId)?.providerMeta||{};
      threadStore.update(threadId,{providerMeta:{...current,[type]:update}},{touch:false});
      emit("thread/providerMetadata/updated",{threadId,type,update});
      // A changed model option carries the account's current model list.
      if(type==="config_option_update"){const live=sessions.get(threadId);if(live)sessionModelReports.get(live)?.()}
    }else if(type==="runtime_error"&&update.willRetry===true){
      // A harness retrying the turn's request itself (Muse Code's turn/retryScheduled) has not stopped: the turn goes on, and its retry
      // row says so, as Native's wait for the network does.
      // The provider's own words can repeat a key they refused.
      const message=redactSecretText(String(update.message||"Retrying the turn's request."),{environment:threadStore.env});
      emit("error",{threadId,turnId,willRetry:true,message});
      if(turnId&&lastTurn.status==="inProgress"){
        // A turn that waits for its harness's connection waits as long as the harness runs, which the harness's session watches.
        const connection=update.connection===true;if(!connection)watchRetry(threadId,turnId,update.message,update.retryDelayMs);
        // When it goes again: the harness's own time for it (beside the update, retryAtMs), or its delay from now.
        keepRetry(threadId,turnId,{message,retryAtMs:Number(params.retryAtMs)||(Number(update.retryDelayMs)>0?now()+Number(update.retryDelayMs):null),connection});
      }
    }else if(type==="runtime_error"){
      // A dead ACP process leaves the thread: the next turn starts the harness again and resumes the conversation, and its open
      // approval or question cards are withdrawn.
      const runtimeSession=sessions.get(threadId);
      if(runtimeSession instanceof AcpAgentSession&&runtimeSession.dead){sessions.delete(threadId);releaseSession(runtimeSession);cancelThreadRequests(threadId,{closed:approvalHarnessEnded(acpHarnessName(peekThread(threadId)?.runtime))})}
      // A harness retrying its turn's request itself (OpenCode's provider retries) goes on: the window shows the turn's retry row. One
      // lost between turns (turnless, a Muse Code host's) failed no turn: it names none, so the window shows it after the last reply.
      emit("error",{threadId,turnId:update.turnless===true?null:turnId,message:update.message||"Agent runtime stopped",...(update.willRetry===true?{willRetry:true}:{})});
    }
  }

  async function ensureNativeToolNamespaces(thread,requestedNamespaces=[]){
    if(!thread)return {supported:false,reason:"thread_missing",thread:null,added:[],namespaces:[]};
    if(thread.runtime!=="native")return {supported:false,reason:"runtime_does_not_support_dynamic_tool_expansion",thread,added:[],namespaces:[]};
    if(thread.status?.type==="active")throw new Error("Stop the running turn before expanding thread tools.");
    // Background processes are always Native's (nativeToolNamespaceOptions), so asking for them adds nothing and restarts nothing.
    // A group the person keeps from agents is one no window has, whichever window asks for it (SETTINGS-ACCESS-01).
    const keptFrom=toolsOffFor(thread),requested=expandableNativeToolNamespaces(requestedNamespaces).filter(name=>name!=="trebell_process"&&!keptFrom.includes(name));
    const current=expandableNativeToolNamespaces(thread.providerMeta?.dynamicToolNamespaces||[]),currentSet=new Set(current),added=requested.filter(name=>!currentSet.has(name));
    if(!added.length)return {supported:true,thread,added:[],namespaces:current};
    const activeSession=sessions.get(thread.id);if(activeSession instanceof NativeAgentSession&&activeSession.turnActive)throw new Error("Stop the running turn before expanding thread tools.");
    const namespaces=[...current,...added],providerMeta={...(thread.providerMeta||{}),dynamicToolNamespaces:namespaces};
    const updated=threadStore.update(thread.id,{providerMeta});
    if(activeSession instanceof NativeAgentSession){await activeSession.close().catch(()=>{});sessions.delete(thread.id)}
    journal?.record?.({runtime:"native",provider:providerMeta.modelProvider||null,environmentId:providerMeta.environmentId??null,threadId:thread.id,category:"tool",name:"native.tools.expanded",status:"completed",data:{added,namespaces}});
    emit("thread/tools/updated",{threadId:thread.id,added,namespaces,thread:updated});return {supported:true,thread:updated,added,namespaces};
  }

  // A send (turn/start) waits before its prompt reaches the harness: for the thread's harness to start, which now follows every ten
  // idle minutes and takes Cursor 15-60 s and Antigravity about a minute, and for what it gathers first. Stop (turn/interrupt) has no
  // prompt to cancel then, so it marks the thread's waiting sends and each ends where it is: one whose turn does not exist yet fails
  // before it does, and one whose turn exists ends it cancelled, never sending the prompt. A harness start a stopped send leaves goes
  // on, and the thread's next send runs in its session.
  const waitingSends=new Map();
  // An automatic compaction holds the session until it has replaced the old context or given it back. A second window's
  // turn/start must not start a prompt on that session while the first window can still cancel the compaction.
  const automaticCompactions=new Map();
  // The running turn the person stopped, by the session it runs in: a harness that ends it with an error did not fail (settlePrompt).
  const stoppedTurns=new WeakMap();
  // A turn its harness failed, waiting on that harness's recheck before it ends (settlePrompt), by thread. endFailureWait ends it at
  // once with the harness's own message: Stop, the thread's next turn, an archive and a delete do not wait for the check.
  const failureWaits=new Map();
  function endFailureWait(threadId){failureWaits.get(String(threadId??""))?.end()}
  const stoppedBeforeTurn=()=>new Error("Stopped before the turn started.");
  function waitingSend(threadId){
    let sends=waitingSends.get(threadId);if(!sends)waitingSends.set(threadId,sends=new Set());
    let stop;const send={stopped:false,stop:new Promise(resolve=>{stop=resolve})};
    send.interrupt=()=>{send.stopped=true;stop()};
    send.done=()=>{sends.delete(send);if(!sends.size&&waitingSends.get(threadId)===sends)waitingSends.delete(threadId)};
    sends.add(send);return send;
  }
  // An archive or a delete ends the thread's sends still waiting for its harness, as Stop does: no turn starts in a thread the person
  // put away. A harness start still running for it is closed once it is done, since no turn of that thread will run in it.
  function endWaitingSends(threadId){
    const id=String(threadId||"");if(!id)return;
    for(const send of waitingSends.get(id)||[])send.interrupt();
    sessionStarts.get(id)?.then(session=>{
      const current=threadStore.get(id);
      if(session&&sessions.get(id)===session&&(!current||current.archived)){sessions.delete(id);releaseSession(session,error=>log("Could not close the harness session of a thread put away: "+(error?.message||String(error))))}
    },()=>{});
  }
  async function sessionUnlessStopped(send,starting){
    if(!send)return starting;
    const session=await Promise.race([starting,send.stop.then(()=>null)]);
    if(send.stopped)throw stoppedBeforeTurn();
    return session;
  }
  function endStoppedTurn(threadId,turnId){
    const turn=finishTurn(threadId,turnId,{status:"cancelled"});
    emit("turn/completed",{threadId,turn});emit("thread/status/changed",{threadId,status:threadMetadata(threadId)?.status||{type:"idle"}});
    return turn;
  }
  // A request about a thread holds its session from the idle sweep until it is answered, and its answer counts as use: a fork, a
  // compaction or a rewind waits on the live session with no prompt running, and the sweep closed the session under it ("ACP runtime
  // stopped").
  // A window reads the model's text as segments only once its hello switched them on (WIRE-HELLO-01's segments): every turn its answers
  // carry then holds its segments in their places, without the reply item a final segment holds (segmentsAnswer, WIRE-SEGMENT-03). Every
  // other window reads no segment (classicAnswer), so a classic window reads a thread that stores segments as it read it before them
  // (WIRE-COEXIST-05), and so does a window that said hello without switching segments on, in its own shape (windowAnswer).
  const readsSegments=context=>Boolean(context?.hello?.features.has("segments"));
  const windowRead=(context,method,result)=>{
    const view=readsSegments(context)?segmentsAnswer(method,result):classicAnswer(method,result);
    return context?.hello?.features.has("streamIdentity")?view:withoutNativeCommandOutput(method,view);
  };
  // The stored thread as the window reads it, for a read that pages it: a page counts its items, and its cursors name them, among the
  // items the window reads.
  const windowThread=(context,thread)=>readsSegments(context)?threadWithSegments(thread):threadWithoutTextSegments(thread);
  // The read part of a resume, also used without a session by trebell/thread/view. Cursors count the window's own items.
  function resumeSnapshot(context,thread,params){
    const resumed=agentThreadResumePayload(windowThread(context,peekThread(thread.id)),params),collaborationMode=thread.runtime==="claude"||thread.runtime==="cursor"?resumed?.thread?.settings?.collaborationMode:null;
    // A turn still running gives its reply so far, which the thread stores only once the turn ends. A window that reads segments
    // gets the open items with their text so far instead, so subsequent deltas continue from the same offsets (WIRE-RESUME-01).
    const turn=lastTurnOf(thread.id),running=turn?.status==="inProgress",liveText=running?replySoFar(context,sessions.get(thread.id),turn.id):"";
    const timeline=context?.hello?.features.has("timeline"),liveTurn=running&&timeline?liveTurnFor(context,thread.id,turn.id):null;
    const sending=context?.hello?.features.has("submit")?submissions.onItsWay(context,thread.id):null;
    const liveTurns=resumed?.thread?.turns?.length?withLiveWork(thread.id,withCutOffCalls(resumed.thread.turns)):null,live=liveTurns&&liveTurns!==resumed.thread.turns?{thread:{...resumed.thread,turns:liveTurns}}:{};
    // The thread keeps the reading of its last ended turn. One that runs has given a newer one (WIRE-USAGE-01).
    const reading=running&&timeline?turnUsage.get(String(thread.id))?.tokenUsage||tokenReadings.get(thread.id):null;
    if(reading)live.thread={...(live.thread||resumed.thread),tokenUsage:reading};
    const cost=context?.hello?.features.has("phases")?threadCosts?.of(thread.id):null;if(cost)live.thread={...(live.thread||resumed.thread),cost};
    return alsoWithout(context,thread.id,{...resumed,...live,...(collaborationMode?.mode?{collaborationMode}:{}),...(liveText&&!readsSegments(context)?{trebellLiveReply:{turnId:turn.id,text:liveText}}:{}),...(liveTurn?{liveTurn}:{}),...(sending?{sending}:{})});
  }
  // internal: what only the server passes with a request it makes itself, never a window (the submit's, src/turn-submit.mjs): the
  // client id its message keeps (clientId), a turn whose requests go to the window that submitted it (submitted), a queued follow-up's
  // client id (clientMessageId) and onSend, which is given a turn/start's place among the thread's waiting sends, for a cancel.
  async function request(context,method,params={},internal={}){
    // A viewer observes the stored owner and any live work. It must not touch session use, select a runtime or probe one.
    if(method==="trebell/thread/view"){
      const owners=context?.hello?.relayThreads;
      if(!owners)throw Object.assign(new Error(`Unsupported external-agent RPC method: ${method}`),{code:-32601});
      const checked=threadViewParams.safeParse(params);if(checked.success&&owners.includes("claude"))await outsideLook(checked.data.threadId);
      const thread=checked.success?peekThread(checked.data.threadId):null;
      if(!thread&&checked.success&&owners.includes("codex")&&codexOwns(checked.data.threadId))return alsoWithout(context,checked.data.threadId,await codex.view(checked.data.threadId));
      if(!thread||!owners.includes(thread.runtime))throw Object.assign(new Error("This thread is not available to view."),{code:-32602});
      threadOpened(thread.id);
      return resumeSnapshot(context,thread,{excludeTurns:true});
    }
    const threadId=params?.threadId?String(params.threadId):"";
    if(!threadId&&codex!==null&&method==="thread/start"&&internal.delegatedRuntime==="codex")return codex.startThread(params,internal);
    if(!threadId)return windowRead(context,method,await serveRequest(context,method,params,null,internal));
    // Send now moves a submitted message out of the queue, then either steers it or puts it back. Only the socket that
    // removed it can use that row, once. Take its input and identities from the relay, never from a supplied client id.
    if(params.fromQueuedSubmissionId&&(method==="turn/steer"||method==="thread/queue/add")){
      const held=context.queuedForSteer?.get(threadId);
      if(!held||held.id!==params.fromQueuedSubmissionId)throw Object.assign(new Error("This queued message is no longer available."),{code:-32602});
      context.queuedForSteer.delete(threadId);
      if(method==="thread/queue/add")return request(context,method,{threadId,input:held.input,clientUserMessageId:held.clientUserMessageId,dynamicToolNamespaces:held.dynamicToolNamespaces},{clientMessageId:held.clientMessageId,...(held.send?{send:held.send}:{})});
      // It keeps the access level it was queued with, which a harness may not be able to give a turn that already runs (Muse Code).
      const level=held.send?.permissionMode?{permissionProfile:held.send.permissionMode}:{};
      try{return await request(context,method,{threadId,input:held.input,expectedTurnId:params.expectedTurnId,...level},{clientId:held.clientMessageId})}
      catch(error){if(isOpen(context)&&!context.queuedForSteer.has(threadId))context.queuedForSteer.set(threadId,held);throw error}
    }
    if(CODEX_REQUESTS.has(method)&&codexOwns(threadId)&&!storedMetadata(threadId)&&reachesCodex(context,method,internal))return codexRequest(context,method,threadId,params,internal);
    threadRequests.set(threadId,(threadRequests.get(threadId)||0)+1);
    const send=method==="turn/start"?waitingSend(threadId):null;if(send)internal.onSend?.(send);
    try{return windowRead(context,method,await serveRequest(context,method,params,send,internal))}
    finally{
      send?.done();
      const left=threadRequests.get(threadId)-1;if(left>0)threadRequests.set(threadId,left);else threadRequests.delete(threadId);
      const live=sessions.get(threadId);if(live)sessionUsed.set(live,now());
    }
  }
  // The thread goes where beforeThreadId says (thread-section-order.mjs), and the place is kept with the thread. Neither a move nor the tiebreak
  // it gives the threads beside it changes their last-update time, so it moves nothing else in the list.
  function moveToSection(params){
    const thread=threadMetadata(params.threadId);if(!thread)throw new Error("Thread not found");
    const sectionId=params.sectionId==null||params.sectionId===""?null:String(params.sectionId),entering=threadSectionId(thread)!==sectionId;
    const placement=sectionMovePlacement(threadStore.list(thread.runtime),{threadId:thread.id,sectionId,beforeThreadId:params.beforeThreadId});
    let moved=null;
    for(const [id,order] of placement){
      const patch=id===String(thread.id)?{...order,section:sectionId?{id:sectionId,name:sectionId}:null,...(entering?{sectionEnteredAt:sectionId?Math.floor(now()/1000):null}:{})}:order;
      const updated=threadStore.update(id,patch,{touch:false});if(id===String(thread.id))moved=updated;
    }
    // The thread's record in the feed takes its new section (WIRE-FEED-02); the places of the threads beside it are no part of a record.
    threadFeed?.touch(thread.id);return moved;
  }
  // ---- Codex's threads
  // Codex keeps them and the host follows them, so what a window asks of one goes there. Its queue is the relay's own, as for every harness.
  const CODEX_READS=new Set(["thread/turns/list","thread/read","trebell/item/read"]);
  const CODEX_REQUESTS=new Set([...CODEX_READS,"turn/start","turn/steer","turn/interrupt","turn/forceStop","thread/compact/start","thread/name/set","thread/settings/update","thread/runtimeInstance/set",
    "thread/archive","thread/unarchive","thread/delete","thread/section/move","thread/fork","trebell/thread/feedback","trebell/turn/continue"]);
  const readsCodex=context=>isOpen(context)&&context.hello?.relayThreads?.includes("codex")===true;
  // A window reaches one only with the grant for it. What the server sends by itself (a submitted message, its queue) has been checked.
  const reachesCodex=(context,method,internal)=>internal.delegatedRuntime==="codex"||(CODEX_READS.has(method)?readsCodex(context):context?.hello?.harnessSends?.includes("codex")===true);
  // The window that sent each thread's turn is asked first what Codex asks.
  const codexSenders=new Map();
  async function codexRequest(context,method,threadId,params,internal){
    switch(method){
      case "thread/read":return {thread:codex.record(threadId)};
      case "thread/turns/list":return codex.turns(threadId,params);
      case "trebell/item/read":return codex.item(threadId,String(params.turnId??""),String(params.itemId??""));
      case "thread/name/set":return codex.rename(threadId,params.name);
      case "thread/settings/update":return codex.keepSettings(threadId,params);
      case "thread/runtimeInstance/set":return codex.setProfile(threadId,String(params.instanceId??""));
      case "turn/interrupt":return codex.interrupt(threadId,String(params.turnId??""),{waitMs:stopConfirmMs});
      case "turn/forceStop":return codex.forceStop(threadId,String(params.turnId??""));
      case "thread/compact/start":return codex.compact(threadId);
      case "thread/archive":return codex.archive(threadId,true);
      case "thread/unarchive":return codex.archive(threadId,false);
      case "thread/delete":return codex.remove(threadId);
      case "thread/section/move":return codex.move(threadId,params.sectionId);
      case "thread/fork":return codex.fork(threadId);
      case "trebell/thread/feedback":return codex.feedback(threadId,params.reason);
      case "trebell/turn/continue":codexSenders.set(threadId,()=>context);return codex.carryOn(threadId,String(params.turnId??""));
    }
    const sender=()=>internal.sender?.()??queuedWindows.get(internal.queuedSubmissionId)?.sender??context;
    if(sender())codexSenders.set(threadId,sender);
    const answer=method==="turn/steer"?await codex.steer(threadId,params,internal):await codex.startTurn(threadId,params,internal);
    // Codex has the message. A window that asks again with the same one after a restart is told where it went.
    if(internal.submitReceipt)threadStore.keepSubmitReceipt?.(internal.submitReceipt,threadId,answer.turn?.id??answer.turnId);
    return answer;
  }
  // What Codex asks of the person, or of a window's tools. It waits as every request does: for a window that can take it, however long.
  function askForCodex({threadId,turnId=null,method,params,permissionMode=null}){
    // A pull request link and a delegated task are the server's to do, for the thread that asks, whatever any window shows.
    if(method==="item/tool/call"&&(params.namespace==="trebell_source_control"||params.namespace==="trebell_delegate")){
      const controller=new AbortController(),thread=codex.record(threadId);
      return {cancel:()=>controller.abort(),answer:answerThreadTool({namespace:params.namespace,name:params.tool,arguments:params.arguments,signal:controller.signal},{
        ...nativeThreadTools,thread,models:()=>submitServices?.models?.({harness:"codex",profile:thread.runtimeInstanceId}),
        linked(key){
          const attachment=agentAttachments(state,threadId,{now,newId}).find(item=>item.attachmentType==="pull_request"&&item.identityKey===key);
          if(attachment)emit("thread/attachment/updated",{threadId,attachmentType:attachment.attachmentType,attachmentId:attachment.id,operation:"created"});
        },
        delegate:given=>codex.delegate(threadId,given),
      })};
    }
    const id=`agent-${nextServerId++}`,{promise,resolve,reject}=Promise.withResolvers();
    const pending={resolve,reject,timer:null,method,params:{...params,threadId,...(turnId?{turnId}:{})},threadId,sender:codexSenders.get(threadId)?.()??null,holder:null,permissionMode,runless:false,only:readsCodex};
    if(method==="item/tool/call"){
      pending.timer=setTimeout(()=>{pendingServer.delete(id);reject(userResponseTimeout(method));if(isOpen(pending.holder))pending.holder.ws.send(JSON.stringify({method:"serverRequest/resolved",params:{requestId:id,threadId}}))},5*60_000);
      pending.timer.unref?.();
    }
    pendingServer.set(id,pending);threadFeed?.touch(threadId);offer(id,pending);
    // say: the answer as the person's message, from the window that gave it, for a question Codex does not wait on.
    return {answer:promise,cancel:()=>withdrawServerRequest(id),say:words=>tellAgent(pending.answeredBy,threadId,words)};
  }
  if(typeof codexHost==="function")codex=codexHost({
    send(method,params){
      let text=null;
      for(const context of socketContexts){if(!readsCodex(context))continue;const sent=windowFrame(context.hello,{method,params});if(sent)context.ws.send(text??=JSON.stringify(sent))}
    },
    ask:askForCodex,touch:threadId=>threadFeed?.touch(threadId),cost:threadId=>threadCosts?.of(threadId)??null,
    turnEnded(threadId,turn){if(turn?.status==="completed")queueMicrotask(()=>void autoStartNextQueued(threadId,codexSenders.get(threadId)?.()??null))},
  });
  // A submitted message goes to its thread's own harness and profile, whichever harness the app has active. A classic start can fall back
  // to another profile of the harness. This one cannot: compare both stored ids, the folder and any running session after every wait.
  function harnessReady({runtime,id,cwd,instanceId}){
    const thread=threadMetadata(id);
    // A managed environment can change hosts without changing id or folder, so only a thread on this computer is taken.
    if(!relaySends(runtime)||!instanceId||!cwd||thread?.runtime!==runtime||thread.cwd!==cwd||thread.archived
      ||threadEnvironmentId(thread)!=null
      ||(thread.runtimeInstanceId??thread.providerMeta?.runtimeInstanceId)!==instanceId
      ||(thread.providerMeta?.runtimeInstanceId??instanceId)!==instanceId)return false;
    const matches=instance=>instance?.id===instanceId&&instance.kind===runtime&&instance.enabled!==false;
    if(!runtimeManager.instances().some(matches)||threadRuntimeCwd(thread,null)!==cwd)return false;
    const session=sessions.get(id),held=session&&sessionHarnesses.get(session);
    return !session||(!session.remoteIo&&(!session.cwd||resolvePath(session.cwd)===resolvePath(cwd))&&matches(held?.instance)&&held.environmentId===null);
  }
  const harnessesOff=place=>state?.harnessesOffIn?.(place??{})??[];
  // place: the folder and environment a new thread is for, or null for a General chat. A harness that is switched off there takes no new thread.
  const newThreadProfile=(harness,requested=null,place=null)=>relaySends(harness)&&!harnessesOff(place).includes(harness)?harnessProfile({instances:runtimeManager.instances(),settings:readSettings(),harness,requested})?.id??null:null;
  const recovering=id=>recoveryInFlight.has(id)||Boolean(readSettings().continueThreadsAfterRestart&&threadMetadata(id)?.recovery?.pending&&threadMetadata(id)?.providerSessionId);
  async function turnEnd(threadId,turnId,signal){
    for(;;){
      const last=lastTurnOf(threadId);
      if(!last||String(last.id)!==turnId||last.status!=="inProgress")return last&&String(last.id)===turnId?last:null;
      await delay(200,null,{signal});
    }
  }
  // The person's sends as one request each (docs/ui-spec/15-wire.md WIRE-SUBMIT-01 to WIRE-SUBMIT-05), for the windows whose hello
  // switched submit on. They start threads and turns through the relay's own requests, as the submitting window's.
  // A thread whose turn/start is on its way (waitingSends) has a turn under way that does not exist yet, which a submit with no
  // follow-up may not start beside.
  // Each step of a submission that names its thread may start or end the thread's send on its way (the feed's starting).
  const submissions=createTurnSubmissions({
    request,isOpen,notify:(context,method,params)=>{notifyWindow(context,method,params);if(params?.threadId&&!params.detail?.startup)threadFeed?.touch(params.threadId)},
    activeRuntime:()=>runtimeManager.activeRuntime(),threadOf:threadMetadata,storedThread:id=>peekThread(id)??(codexOwns(id)?{turns:codex.takes(String(id))}:null),lastTurnOf:id=>lastTurnOf(String(id||"")),starting:id=>waitingSends.has(String(id||""))||codex?.starting(String(id||""))===true,
    storedSubmit(hash,opening){
      const receipt=threadStore.submitReceipt?.(hash,opening);if(!receipt?.threadId||!codexOwns(receipt.threadId))return receipt;
      // Codex keeps the message itself, and the receipt was written once Codex had taken it.
      const kept=threadStore.submitReceipt(hash,null);return kept?.turnId?{...kept,taken:true}:kept;
    },
    settings:readSettings,threadMeta:id=>state?.threadMeta?.(id)||{},updateThreadMeta:(id,patch)=>state?.updateThreadMeta?.(id,patch),
    harnesses:sendsTo.length?{ready:harnessReady,profile:newThreadProfile,off:harnessesOff,turnEnd,recovering,prepare:id=>codexOwns(id)?codex.prepare(String(id)):null,modes:profile=>codex?.modes(profile)??null}:null,services:submitServices||{},log,now,newId,keepMs:submissionKeepMs,
  });
  // The thread feed (docs/ui-spec/15-wire.md WIRE-FEED-01 to WIRE-FEED-04), for the windows whose hello switched threadFeed on: every
  // stored thread of every harness, the relay's and Codex's. A relay thread works while its turn runs, reads stopping once a Stop is taken
  // (WIRE-PHASE-02) and starting while a submission of it is under way; what waits on the person is its approvals, questions and forms.
  // Its seen times and baseline are kept beside the stored threads, apart from the threads' meta records.
  const feedWatched=()=>[...socketContexts].some(context=>isOpen(context)&&context.hello?.features.has("threadFeed"));
  threadFeed=createThreadFeed({
    threads:threadStore,state,now,log,
    // What the GUI server saw of a Codex thread, with what its host knows beyond that: a message on its way, a Stop, the turn's id.
    codex:codexThreads&&{...codexThreads,status(id){
      const seen=codexThreads.status(id);if(!codex)return seen;
      const turnId=codex.activeTurn(id);return {...seen,run:codex.phase(id)??(seen?.run!=="working"&&(nativeQueueStarting.has(id)||submissions.underWay(id))?"starting":seen?.run),...(turnId?{activeTurnId:turnId}:{})};
    }},
    marks:new ThreadFeedMarks(threadStore?.path||null),
    startingTitle:id=>{
      // Use the same redacted text as the stored preview, without saving a draft before the turn starts.
      const input=submissions.startingInput(id);if(!input)return null;
      return agentThreadTitleSeed(input,redactSecretText(textOfInput(input),{environment:threadStore.env||process.env}));
    },
    run:thread=>{
      if(thread.status==="active")return STOP_PHASES.has(turnPhases.get(String(thread.id))?.phase.kind)?"stopping":"working";
      return nativeQueueStarting.has(thread.id)||submissions.underWay(thread.id)?"starting":"idle";
    },
    pending:threadId=>{
      // A card the person may leave (trebellOptional: a step Codex's reviewer refused) holds nothing up, so the thread does not wait on them.
      const kinds=new Set();for(const pending of pendingServer.values())if(pending.threadId===String(threadId)&&PENDING_KINDS[pending.method]&&pending.params?.trebellOptional!==true)kinds.add(PENDING_KINDS[pending.method]);
      return PENDING_ORDER.find(kind=>kinds.has(kind))||null;
    },
    watched:feedWatched,
    send:params=>emitFeature("threadFeed","trebell/threads/changed",params),
  });
  // A frame of the new UI's protocol for one window: sent when the window is open and its hello switched the frame's feature on.
  function notifyWindow(context,method,params){
    if(!isOpen(context))return;
    const sent=windowFrame(context.hello,{method,params});if(sent)context.ws.send(JSON.stringify(sent));
  }
  // A classic or submitted follow-up can come from a different window than the turn that starts it. Keep its sender only
  // until the queue entry or socket goes, never in storage. After a reconnect the newest eligible window takes its requests.
  const queuedWindows=new Map();
  function removeQueued(threadId,id,queue=agentQueue(state,threadId)){
    // Other windows could have queued, edited or reordered follow-ups while a turn started.
    const next=queue.filter(item=>item.id!==id);
    if(next.length===queue.length)return false;
    saveAgentQueue(state,threadId,next);queuedWindows.delete(id);queueNotStarted.delete(id);
    return true;
  }
  // send: a turn/start's place among the thread's waiting sends (waitingSends). internal: see request.
  async function serveRequest(context,method,params={},send=null,internal={}){
    if(method==="initialize")return {userAgent:"trebell-agent-relay",capabilities:{experimentalApi:true}};
    if(params?.threadId)flushToolWrites(String(params.threadId));
    // A Native tool can delegate in the background after another window has switched the active runtime. Its child must
    // still start under the parent, never under the newly selected harness.
    // A window granted its sends works in each thread under that thread's own harness, whichever one the app has active.
    const target=params?.threadId?threadMetadata(params.threadId):null;
    const own=target&&context?.hello?.harnessSends?.includes(target.runtime)?target.runtime:null;
    const runtime=internal.delegatedRuntime||own||runtimeManager.activeRuntime();
    journal?.recordProtocol?.({
      runtime:target?.runtime||runtime,
      provider:agentProviderIdentity(target),
      environmentId:threadEnvironmentId(target),
      direction:"client",
      method,params,
    });
    // A model of a retired provider (or one named alongside a retired provider by a stale client or stale
    // thread metadata) can never be valid for the replacement provider: drop it instead of sending it on.
    if(runtime==="native"&&(method==="thread/start"||method==="turn/start")&&params?.model&&(isRetiredModelProvider(params.modelProvider)||isRetiredProviderModel(params.model)))params={...params,model:null};
    if(method==="thread/list")return paginateAgentThreads(threadStore.list(runtime),params);
    if(method==="thread/search")return searchAgentThreads(typeof threadStore.searchCandidates==="function"?threadStore.searchCandidates(runtime,params.searchTerm,{archived:params.archived===true}):threadStore.list(runtime),params,{ranks:params.archived===true?null:sectionRanks(threadStore.list(runtime))});
    if(method==="thread/read"){
      const thread=threadStore.get(params.threadId);if(!thread)throw new Error("Thread not found");
      return {thread:params.includeTurns===false?{...thread,turns:[]}:{...thread,turns:withLiveWork(thread.id,withCutOffCalls(thread.turns))}};
    }
    // One item as it stands (WIRE-READ-01), only for a window whose hello switched itemRead on: to any other it is a method the server
    // does not have.
    if(method==="trebell/turn/continue")return carryOn(context,params);
    if(method==="trebell/item/read"){
      if(!context?.hello?.features.has("itemRead"))throw Object.assign(new Error(`Unsupported external-agent RPC method: ${method}`),{code:-32601});
      return readItem(context,params);
    }
    // The thread feed's list and seen mark (WIRE-FEED-01, WIRE-FEED-04), only for a window whose hello switched threadFeed on.
    if(method==="trebell/threads/list"||method==="trebell/thread/seen"){
      if(!context?.hello?.features.has("threadFeed"))throw Object.assign(new Error(`Unsupported external-agent RPC method: ${method}`),{code:-32601});
      return method==="trebell/threads/list"?threadFeed.list(params):threadFeed.seen(params);
    }
    // The submit, its cancel and its read (WIRE-SUBMIT-01, -03, -05), only for a window whose hello switched submit on: to any other it
    // is a method the server does not have.
    if(isSubmitMethod(method)){
      if(!context?.hello?.features.has("submit"))throw Object.assign(new Error(`Unsupported external-agent RPC method: ${method}`),{code:-32601});
      if(method==="trebell/turn/submit")return submissions.submit(context,params);
      if(method==="trebell/submission/cancel")return submissions.cancel(context,params);
      return submissions.read(context,params);
    }
    if(method==="thread/runtimeInstances/list"){
      const thread=threadMetadata(params.threadId);if(!thread)throw new Error("Thread not found");
      if(thread.runtime!=="claude")return {supported:false,currentInstanceId:thread.runtimeInstanceId||null,items:[],reason:"Thread profile switching is currently supported only for Claude Code threads."};
      const instances=runtimeManager.instances();
      const savedInstanceId=thread.runtimeInstanceId||thread.providerMeta?.runtimeInstanceId||null;
      const current=instances.find(item=>item.id===savedInstanceId&&item.kind===thread.runtime)||instances.find(item=>item.kind===thread.runtime)||null;
      const environmentId=threadEnvironmentId(thread);
      const compatibleIds=new Set(runtimeManager.compatibleInstanceIds(current));
      const compatible=instances.filter(instance=>instance.kind===thread.runtime&&compatibleIds.has(instance.id));
      const items=await Promise.all(compatible.map(async instance=>{
        const status=await runtimeManager.probe(instance,{environmentId}).catch(error=>({available:false,message:error.message||String(error)}));
        return {id:instance.id,displayName:instance.displayName||instance.id,current:instance.id===current?.id,available:Boolean(status?.available),authenticated:status?.authenticated??null,version:status?.version||null,message:status?.message||null};
      }));
      return {supported:true,currentInstanceId:current?.id||compatible[0]?.id||null,items};
    }
    if(method==="thread/runtimeInstance/set"){
      const thread=threadMetadata(params.threadId);if(!thread)throw new Error("Thread not found");
      const instances=runtimeManager.instances();const target=instances.find(item=>item.id===params.instanceId&&item.kind===thread.runtime);
      if(!target)throw new Error("Runtime profile not found");
      if(thread.runtime!=="claude")throw new Error("Thread profile switching is currently supported only for Claude Code threads.");
      if(thread.status?.type==="active")throw new Error("Stop the running turn before switching Claude profiles.");
      const savedInstanceId=thread.runtimeInstanceId||thread.providerMeta?.runtimeInstanceId||null;
      const current=instances.find(item=>item.id===savedInstanceId&&item.kind===thread.runtime)||instances.find(item=>item.kind===thread.runtime)||null;
      const compatibleIds=new Set(runtimeManager.compatibleInstanceIds(current));
      if(!compatibleIds.has(target.id))throw new Error("This Claude profile uses a different config directory, so it cannot continue this thread.");
      if(thread.runtimeInstanceId===target.id)return {thread};
      const environmentId=threadEnvironmentId(thread);
      const status=await runtimeManager.probe(target,{environmentId});if(!status.available)throw new Error(status.message||"The selected Claude profile is unavailable");
      if(status.authenticated===false)throw new Error("Sign in to the selected Claude profile before switching this thread.");
      const existing=sessions.get(thread.id),work=existing instanceof ClaudeAgentSession?existing.backgroundWork:[];
      // The Claude Code that runs goes with the old profile, and with it what it still does in the background.
      if(work.length&&params.endWork!==true&&!(context.hello===null&&pickedAgain(thread.id,target.id,work))){
        const what=work.length>1?`${work.length} things in the background: ${work.join(", ")}. Switching the profile ends them.`:`${work[0]} in the background. Switching the profile ends it.`;
        throw Object.assign(new Error(`Claude Code still runs ${what}${context.hello===null?" Pick it again to switch all the same.":""}`),{code:ENDS_BACKGROUND_WORK,rpcData:{backgroundWork:work}});
      }
      if(existing){await closeThreadSession(existing,thread.id).catch(()=>{});sessions.delete(thread.id)}
      const providerMeta={...(thread.providerMeta||{}),runtimeInstanceId:target.id};
      const updated=threadStore.update(thread.id,{runtimeInstanceId:target.id,providerMeta});
      emit("thread/runtimeInstance/updated",{threadId:thread.id,runtimeInstanceId:target.id,thread:updated});
      return {thread:updated};
    }
    if(method==="thread/start"){
      const instances=runtimeManager.instances(),requestedId=String(params.runtimeInstanceId||"").trim();
      const instance=(requestedId?instances.find(item=>item.id===requestedId&&item.kind===runtime):null)||runtimeManager.activeInstance();
      if(instance.kind!==runtime)throw new Error("Requested runtime profile does not match the active external runtime");
      const environmentId=Object.prototype.hasOwnProperty.call(params,"environmentId")?(params.environmentId||null):(state?.settings?.().activeEnvironmentId||null);
      const permissionMode=agentPermissionModeFromStart(params);
      const effectiveCwd=internal.preparedCwd||runtimeManager.runtimeCwd(params.cwd||process.cwd(),environmentId);
      const {dynamicTools,developerInstructions}=threadStartWithout(params,runtime==="native"?toolsOffFor({cwd:effectiveCwd,providerMeta:{environmentId}}):[]);
      const dynamicToolNamespaces=runtime==="native"?expandableNativeToolNamespaces((dynamicTools||[]).filter(item=>item?.type==="namespace"&&item.name).map(item=>String(item.name))):[];
      const seed=threadStore.create({runtime,cwd:effectiveCwd,providerSessionId:"",model:params.model||null,agent:params.agent||null,providerMeta:{
        runtimeInstanceId:instance.id,environmentId,permissionProfile:permissionMode,
        ...(runtime==="native"?{
          modelProvider:normalizeProviderId(params.modelProvider||state?.settings?.().modelProvider),
          dynamicToolNamespaces,projectless:Boolean(params.projectless),developerInstructions:String(developerInstructions||""),threadSource:String(params.threadSource||"trebell-code"),
        }:{}),
      }});
      threadStore.update(seed.id,{runtimeInstanceId:instance.id});
      // A thread whose session never started is not kept: the composer keeps the message and shows why, and no empty
      // "Untitled task" is left in the sidebar (the live tour's Cursor start that failed to set its model left one).
      let session;
      try{
        session=await ensureSession(threadStore.get(seed.id),context,{permissionMode,model:params.model||null,onStartup:internal.onStartup||null});
        internal.signal?.throwIfAborted();
      }catch(error){
        if(session)await closeThreadSession(session,seed.id).catch(()=>{});
        sessions.delete(seed.id);threadStore.delete(seed.id);threadFeed?.touch(seed.id);throw error;
      }
      // ensureSession recorded the model the session runs: an ACP session resolves an alias, or no choice, to its real model.
      const thread=threadStore.update(seed.id,{providerSessionId:session.sessionId,model:threadStore.get(seed.id)?.model||params.model||session.sessionSetup?.models?.currentModelId||null});
      emit("thread/started",{thread});return {thread};
    }
    // An open reads the thread's shared copy: one read and parse of its history on the first open, none on the pages after it or
    // the next open, and only a page is copied (each request read and parsed the whole stored thread, 4 to 5 times per open).
    if(method==="thread/resume"){
      await outsideLook(params.threadId);
      const thread=peekThread(params.threadId);if(!thread)throw new Error("Thread not found");
      threadOpened(thread.id);
      // An ACP harness's conversation opens with the thread's next turn, not when the thread is opened: the reopened thread shows its
      // saved transcript at once, where Cursor's start and
      // session/load kept it blank for half a minute in the live tour, and browsing threads starts no harness process. A harness
      // that no longer has the thread's conversation does not fail the open either: the saved transcript shows, and the next
      // turn continues the thread in a fresh session, as it does for the lazy harnesses.
      if(!LAZY_SESSION_RUNTIMES.has(thread.runtime))await ensureSession(thread,context,{model:params.model||thread.model}).catch(error=>{if(!isHarnessSessionLost(error))throw error});
      return resumeSnapshot(context,thread,params);
    }
    if(method==="thread/items/list"){
      // A page counts its items, and its cursors name them, among the items the window reads: a classic window's are the thread's
      // without segments.
      const thread=windowThread(context,peekThread(params.threadId));if(!thread)throw new Error("Thread not found");
      return withLiveWorkEntries(thread.id,withCutOffCallEntries(thread,paginateAgentThreadItems(thread,params)));
    }
    if(method==="thread/turns/list"){
      const thread=windowThread(context,peekThread(params.threadId));if(!thread)throw new Error("Thread not found");
      const page=paginateAgentThreadTurns(thread,params),turns=withLiveWork(thread.id,withCutOffCalls(page.data));
      return turns===page.data?page:{...page,data:turns};
    }
    if(method==="thread/searchOccurrences"){
      const thread=peekThread(params.threadId);if(!thread)throw new Error("Thread not found");
      return searchAgentThreadOccurrences(thread,params);
    }
    if(method==="thread/name/set"){
      const thread=threadStore.rename(params.threadId,params.name);emit("thread/name/updated",{threadId:params.threadId,name:thread?.name||null});
      if(thread?.runtime==="claude")void outside.named(thread.id);
      return {thread};
    }
    if(method==="thread/delete"){
      const deletedThread=threadStore.get(params.threadId);
      endWaitingSends(params.threadId);
      if(deletedThread?.runtime==="native")await nativeBackgroundProcesses.clean(params.threadId).catch(()=>{});
      endFailureWait(params.threadId);
      // Claude Code's delete closes its session, then removes the transcript: the relay closed that session too (closedSessions).
      const runtimeSession=sessions.get(params.threadId);
      if(runtimeSession instanceof ClaudeAgentSession){closedSessions.add(runtimeSession);const deleted=runtimeSession.delete();cancelThreadRequests(params.threadId);await deleted.catch(()=>{})}else if(runtimeSession)await closeThreadSession(runtimeSession,params.threadId).catch(()=>{});
      for(const [id,entry] of queuedWindows)if(entry.threadId===params.threadId)queuedWindows.delete(id);
      for(const row of agentQueue(state,params.threadId))queueNotStarted.delete(row.id);
      sessions.delete(params.threadId);turnWindows.delete(String(params.threadId));settleToolWrites(params.threadId,{write:false});threadCompactions.forget(params.threadId);pictures.forget(params.threadId);outside.forget(params.threadId);threadCosts?.forget(params.threadId);state?.keepClaudeTotals?.(params.threadId,null);threadStore.delete(params.threadId);if(state?.removeThreadMeta)state.removeThreadMeta(params.threadId);else state?.updateThreadMeta?.(params.threadId,{deletedAt:now(),archived:true});emit("thread/deleted",{threadId:params.threadId});if(onThreadDeleted)try{await onThreadDeleted(deletedThread)}catch{}return {ok:true}
    }
    if(method==="thread/section/move")return {thread:moveToSection(params)};
    if(method==="thread/settings/update"){
      // What a turn that runs should go on with (WIRE-CLAUDE-01) is kept nowhere: the next message names it itself.
      if(["model","effort","serviceTier"].some(name=>params[name]!==undefined)&&params.settings===undefined&&params.collaborationMode===undefined){
        const changed=await goOnWith(String(params.threadId),params),thread=threadMetadata(params.threadId);if(!thread)throw new Error("Thread not found");
        return {thread,changed};
      }
      // The composer sends a collaboration mode change as a top-level collaborationMode (the shape Codex takes).
      const current=threadMetadata(params.threadId);const nextSettings={...(current?.settings||{}),...(params.settings||{}),...(params.collaborationMode?.mode?{collaborationMode:params.collaborationMode}:{})};
      const thread=threadStore.update(params.threadId,{settings:nextSettings,...(Object.prototype.hasOwnProperty.call(params.settings||{},"agent")?{agent:params.settings.agent||null}:{})});
      // A settings change is activity, as the classic's list shows it: the thread's record in the feed takes its new place.
      threadFeed?.touch(params.threadId);
      return {thread};
    }
    if(method==="thread/tools/ensure"){
      const thread=threadStore.get(params.threadId);if(!thread)throw new Error("Thread not found");
      return ensureNativeToolNamespaces(thread,params.namespaces);
    }
    if(method==="thread/goal/get")return {goal:durableGoal(params.threadId)};
    if(method==="thread/goal/set"){
      const thread=threadMetadata(params.threadId);if(!thread)throw new Error("Thread not found");
      const previous=state.threadMeta(params.threadId)?.goal||null,goal=normalizeGoal({threadId:params.threadId,previous,patch:params,now:now()});
      state.updateThreadMeta(params.threadId,{goal});const enriched=durableGoal(params.threadId);emit("thread/goal/updated",{threadId:params.threadId,goal:enriched});return {goal:enriched}
    }
    if(method==="thread/goal/clear"){state.updateThreadMeta(params.threadId,{goal:null});emit("thread/goal/cleared",{threadId:params.threadId});return {ok:true}}
    if(method==="thread/continuity/get"){
      if(!threadMetadata(params.threadId))throw new Error("Thread not found");
      return {continuity:durableContinuity(params.threadId)};
    }
    if(method==="thread/continuity/set"){
      if(!threadMetadata(params.threadId))throw new Error("Thread not found");
      const meta=state.threadMeta(params.threadId),continuityNotes=normalizeContinuityNotes(meta?.continuityNotes||null,params,now());
      state.updateThreadMeta(params.threadId,{continuityNotes});const continuity=durableContinuity(params.threadId);
      emit("thread/continuity/updated",{threadId:params.threadId,continuity});return {continuity};
    }
    if(method==="thread/continuity/clear"){
      if(!threadMetadata(params.threadId))throw new Error("Thread not found");
      state.updateThreadMeta(params.threadId,{continuityNotes:undefined});const continuity=durableContinuity(params.threadId);
      emit("thread/continuity/updated",{threadId:params.threadId,continuity});return {ok:true,continuity};
    }
    if(method==="thread/verification/get"){
      const thread=threadMetadata(params.threadId);if(!thread)throw new Error("Thread not found");
      const records=state?.verificationRecords?.({threadId:thread.id,limit:50})||[];
      if(!records.length)return {record:null,nextAction:null};
      return verificationRepairState(records,params.recordId||null);
    }
    if(method==="thread/verification/evidence/record"){
      const thread=threadMetadata(params.threadId);if(!thread)throw new Error("Thread not found");const turnId=String(params.turnId||"").trim();if(!turnId)throw new Error("turnId is required");
      const evidence=normalizeBrowserVerificationReceipt(params.evidence||{});
      // A window may still use the classic receipt path. Count it only for the exact call this window holds.
      if(evidence.callId)for(const pending of pendingServer.values()){
        const call=pending.params;
        if(pending.holder!==context||pending.method!=="item/tool/call"||call.namespace!=="trebell_browser"||call.threadId!==thread.id||call.turnId!==turnId||call.callId!==evidence.callId||call.tool!==evidence.tool)continue;
        if(pending.receiptRecorded)return {ok:true};
        pending.receiptRecorded=true;break;
      }
      journal?.record?.({runtime:thread.runtime||runtime,provider:thread.providerMeta?.modelProvider||thread.providerMeta?.runtimeInstanceId||null,environmentId:thread.providerMeta?.environmentId??null,threadId:thread.id,turnId,category:"verification",name:"verification.browser_evidence",status:evidence.success?"completed":"failed",data:evidence});return {ok:true};
    }
    if(method==="thread/verification/repair"){
      const thread=threadMetadata(params.threadId);if(!thread)throw new Error("Thread not found");
      if(thread.status?.type==="active")throw new Error("Stop the running turn before starting verification repair.");
      const records=state?.verificationRecords?.({threadId:thread.id,limit:50})||[];
      if(!records.length)throw new Error("No persisted verification record is available for this thread.");
      const prepared=verificationRepairState(records,params.recordId||null),{record,nextAction}=prepared;
      if(nextAction.action!=="repair")throw new Error("Latest verification does not require repair (next action: "+nextAction.action+").");
      const meta=state?.threadMeta?.(thread.id)||{},repairAttempt=verificationRepairAttempt(meta.verificationRepairChain,record,{automatic:Boolean(params.auto)}),automationAttempt=verificationAutomationAttempt(meta.verificationAutomationChain,record,{automatic:Boolean(params.auto),action:"repair"});
      if(!repairAttempt.allowed)throw Object.assign(new Error(`Automatic verification repair stopped after ${repairAttempt.limit} attempts. Review the remaining failure before continuing.`),{code:-32001});
      if(!automationAttempt.allowed)throw Object.assign(new Error(`Automatic verification workflow stopped after ${automationAttempt.limit} actions. Review the remaining verification state before continuing.`),{code:-32001});
      const repairContext=verificationRepairContext(prepared),repairPrompt=verificationRepairPrompt();
      const checkpoint=await createVerificationCheckpoint(thread,"Verification repair before "+String(record.id||"").slice(0,80));
      const started=await request(context,"turn/start",{
        threadId:thread.id,model:thread.model||undefined,
        ...(thread.runtime==="native"&&thread.providerMeta?.modelProvider?{modelProvider:thread.providerMeta.modelProvider}:{}),
        input:[{type:"text",text:repairPrompt}],additionalContext:{"trebell.verification_repair":{kind:"application",value:repairContext}},
      });
      if(started?.turn?.id){linkVerificationCheckpoint(thread,checkpoint,started.turn.id);state?.updateThreadMeta?.(thread.id,{verificationRepairChain:verificationRepairChainState(repairAttempt,started.turn.id,now()),...(params.auto?{verificationAutomationChain:verificationAutomationChainState(automationAttempt,started.turn.id,now())}:{})})}
      journal?.record?.({runtime:thread.runtime||runtime,provider:thread.providerMeta?.modelProvider||thread.providerMeta?.runtimeInstanceId||null,environmentId:thread.providerMeta?.environmentId??null,threadId:thread.id,turnId:started?.turn?.id||null,category:"verification",name:"verification.repair_started",status:"running",data:{recordId:record.id,nextAction:nextAction.action,failedSteps:nextAction.failedSteps||[],automatic:Boolean(params.auto),attempt:repairAttempt.attempts}});
      return {record,nextAction,turn:started?.turn||null};
    }
    if(method==="thread/verification/continue"){
      const thread=threadMetadata(params.threadId);if(!thread)throw new Error("Thread not found");
      if(thread.status?.type==="active")throw new Error("Stop the running turn before continuing verification.");
      const records=state?.verificationRecords?.({threadId:thread.id,limit:50})||[];if(!records.length)throw new Error("No persisted verification record is available for this thread.");
      const prepared=verificationContinuationState(records,params.recordId||null),{record,nextAction}=prepared;if(nextAction.action!=="verify"||!nextAction.nextStep)throw new Error("Latest verification does not require another verification step (next action: "+nextAction.action+").");
      const meta=state?.threadMeta?.(thread.id)||{},continuationAttempt=verificationContinuationAttempt(meta.verificationContinuationChain,record,{automatic:Boolean(params.auto),stepId:nextAction.nextStep.id}),automationAttempt=verificationAutomationAttempt(meta.verificationAutomationChain,record,{automatic:Boolean(params.auto),action:"verify"});
      if(!continuationAttempt.allowed)throw Object.assign(new Error(verificationContinuationRefusal(continuationAttempt)),{code:-32001});
      if(!automationAttempt.allowed)throw Object.assign(new Error(`Automatic verification workflow stopped after ${automationAttempt.limit} actions. Review the remaining verification state before continuing.`),{code:-32001});
      const verificationContext=verificationContinuationContext(prepared),verificationPrompt=verificationContinuationPrompt(),started=await request(context,"turn/start",{
        threadId:thread.id,model:thread.model||undefined,
        ...(thread.runtime==="native"&&thread.providerMeta?.modelProvider?{modelProvider:thread.providerMeta.modelProvider}:{}),
        input:[{type:"text",text:verificationPrompt}],additionalContext:{"trebell.verification_continue":{kind:"application",value:verificationContext}},
      });
      if(started?.turn?.id)state?.updateThreadMeta?.(thread.id,{verificationContinuationChain:verificationContinuationChainState(continuationAttempt,started.turn.id,now()),...(params.auto?{verificationAutomationChain:verificationAutomationChainState(automationAttempt,started.turn.id,now())}:{})});
      journal?.record?.({runtime:thread.runtime||runtime,provider:thread.providerMeta?.modelProvider||thread.providerMeta?.runtimeInstanceId||null,environmentId:thread.providerMeta?.environmentId??null,threadId:thread.id,turnId:started?.turn?.id||null,category:"verification",name:"verification.continuation_started",status:"running",data:{recordId:record.id,nextStepId:nextAction.nextStep?.id||null,automatic:Boolean(params.auto),attempt:continuationAttempt.attempts}});
      return {record,nextAction,turn:started?.turn||null};
    }
    if(method==="thread/delegate"){
      const parent=threadStore.get(params.threadId||params.parentThreadId);if(!parent)throw new Error("Parent thread not found");
      const childOptions={delegatedRuntime:internal.delegatedRuntime,signal:internal.signal};
      const result=await executeDelegation({
        parentThreadId:parent.id,request:params,makeId:newId,signal:internal.signal,
        reserve:()=>reserveDelegation(parent.id),
        prepareWorkspace:async({spec,delegationId})=>{
          if(prepareDelegationWorkspace)return prepareDelegationWorkspace({parentThreadId:parent.id,parentThread:parent,spec,delegationId});
          if(spec.isolation==="inherit")return {cwd:parent.cwd,branch:null,isolation:"inherit",worktree:false};
          throw new Error("This Trebell host does not expose isolated delegation workspaces");
        },
        startThread:async({spec,workspace})=>{
          const policy=delegationPolicies(spec.permissions,workspace.cwd),model=spec.model||parent.model||null;
          const parentNamespaces=Array.isArray(parent.providerMeta?.dynamicToolNamespaces)?parent.providerMeta.dynamicToolNamespaces:[];
          const childNamespaces=parent.runtime==="native"&&!(Number(spec.budget?.childAgentBudget)>0)
            ?parentNamespaces.filter(name=>name!=="trebell_delegate")
            :parentNamespaces;
          const started=await request(context,"thread/start",{
            cwd:workspace.cwd,model,agent:parent.agent||null,approvalPolicy:policy.approvalPolicy,sandbox:policy.sandbox,
            runtimeInstanceId:parent.runtimeInstanceId||parent.providerMeta?.runtimeInstanceId||null,
            environmentId:parent.providerMeta?.environmentId??null,threadSource:"trebell-delegate",
            ...(parent.runtime==="native"?{
              modelProvider:parent.providerMeta?.modelProvider||state?.settings?.().modelProvider||null,
              projectless:Boolean(parent.providerMeta?.projectless),
              dynamicTools:childNamespaces.map(name=>({type:"namespace",name})),
              developerInstructions:String(parent.providerMeta?.developerInstructions||""),
            }:{}),
          },{...childOptions,preparedCwd:parent.runtime==="native"?workspace.cwd:null});
          return started?.thread||null;
        },
        configureChild:async({spec,workspace,childThread,delegationId})=>{
          const childId=String(childThread.id),model=spec.model||parent.model||childThread.model||null;
          const updated=threadStore.update(childId,{
            parentThreadId:parent.id,agentRole:"delegate",name:spec.label||childThread.name||null,
            providerMeta:{...(childThread.providerMeta||{}),delegationPermissionProfile:spec.permissions},
          });
          Object.assign(childThread,updated||{});
          const goal=normalizeGoal({threadId:childId,patch:delegationGoalPatch(spec),now:now()});
          state.updateThreadMeta(childId,{
            cwd:workspace.cwd,branch:workspace.branch||null,runtime:parent.runtime,runtimeInstanceId:parent.runtimeInstanceId||parent.providerMeta?.runtimeInstanceId||null,
            environmentId:parent.providerMeta?.environmentId??null,parentThreadId:parent.id,
            delegation:{id:delegationId,parentThreadId:parent.id,task:spec.task,permission:spec.permissions,requestedPermission:spec.permission,isolation:spec.isolation==="inherit"?"shared":"worktree",requestedIsolation:spec.requestedIsolation,ownership:spec.ownership,model,createdAt:now(),status:"running"},
            goal,
          });
        },
        startTurn:async({spec,workspace,childThread})=>{
          const policy=delegationPolicies(spec.permissions,workspace.cwd),model=spec.model||parent.model||childThread.model||null;
          const delegationContext=delegationContextValue({parentThreadId:parent.id,spec});
          const started=await request(context,"turn/start",{
            threadId:String(childThread.id),cwd:workspace.cwd,model,...(parent.runtime==="native"&&parent.providerMeta?.modelProvider?{modelProvider:parent.providerMeta.modelProvider}:{}),approvalPolicy:policy.approvalPolicy,sandboxPolicy:policy.sandboxPolicy,
            input:[{type:"text",text:spec.task}],additionalContext:{"trebell.delegation":{kind:"application",value:delegationContext}},
          },childOptions);
          state.updateThreadMeta(String(childThread.id),{delegation:{...state.threadMeta(String(childThread.id)).delegation,turnId:started?.turn?.id||null}});
          return started?.turn||null;
        },
        cleanupWorkspace:async payload=>{if(cleanupDelegationWorkspace)await cleanupDelegationWorkspace({...payload,parentThread:parent})},
        markFailed:async({childThread,error})=>{
          const childId=String(childThread.id),meta=state.threadMeta(childId);
          state.updateThreadMeta(childId,{delegation:{...(meta.delegation||{}),status:"failed",error:error.message||String(error),failedAt:now()}});
        },
        onStarted:async result=>{
          const child=threadStore.get(result.thread.id)||result.thread;result.thread=child;
          journal?.record?.({runtime:parent.runtime,provider:agentProviderIdentity(parent),environmentId:parent.providerMeta?.environmentId??null,threadId:parent.id,turnId:result.turn?.id||null,category:"delegation",name:"delegation.started",status:"running",data:{delegationId:result.delegationId,childThreadId:child.id,isolation:result.isolation,permissions:result.permission,branch:result.workspace?.branch||null}});
          emit("thread/delegated",{threadId:parent.id,delegationId:result.delegationId,childThreadId:child.id,thread:child,turn:result.turn||null,workspace:result.workspace});
        },
      });
      return result;
    }
    if(method==="thread/attachment/list"){
      if(!threadMetadata(params.threadId))throw new Error("Thread not found");
      return paginateAgentAttachments(agentAttachments(state,params.threadId,{now,newId}),params);
    }
    if(method==="thread/attachment/add"){
      if(!threadMetadata(params.threadId))throw new Error("Thread not found");
      const attachmentType=String(params.attachmentType||"").trim(),identityKey=String(params.identityKey||"").trim();
      if(!attachmentType||!identityKey)throw Object.assign(new Error("attachmentType and identityKey are required"),{code:-32602});
      const attachments=agentAttachments(state,params.threadId,{now,newId}),existing=attachments.find(item=>item.attachmentType===attachmentType&&item.identityKey===identityKey);
      if(existing)return {outcome:"existing",attachment:existing};
      const attachment={id:newId(),attachmentType,identityKey,payload:params.payload,createdAt:Math.floor(now()/1000)};
      attachments.push(attachment);state.updateThreadMeta(params.threadId,{attachments});emit("thread/attachment/updated",{threadId:params.threadId,attachmentType,identityKey,attachmentId:attachment.id,operation:"created"});return {outcome:"created",attachment};
    }
    if(method==="thread/attachment/remove"){
      if(!threadMetadata(params.threadId))throw new Error("Thread not found");
      const attachments=agentAttachments(state,params.threadId,{now,newId}),target=attachments.find(item=>item.attachmentType===params.attachmentType&&item.identityKey===params.identityKey);
      if(!target)return {};
      state.updateThreadMeta(params.threadId,{attachments:attachments.filter(item=>item.id!==target.id)});emit("thread/attachment/updated",{threadId:params.threadId,attachmentType:target.attachmentType,identityKey:target.identityKey,attachmentId:target.id,operation:"deleted"});return {};
    }
    if(method==="thread/queue/list"){
      if(!threadMetadata(params.threadId))throw new Error("Thread not found");
      const page=paginateAgentQueue(agentQueue(state,params.threadId),params);
      const starting=nativeQueueStarting.get(params.threadId);
      if(context?.hello?.features.has("submit"))for(const row of page.data){
        if(row.id===starting)row.starting=true;
        else if(queueNotStarted.has(row.id))row.notStarted=queueNotStarted.get(row.id);
      }
      return page;
    }
    if(method==="thread/queue/add"){
      const thread=threadMetadata(params.threadId);if(!thread)throw new Error("Thread not found");
      if(!Array.isArray(params.input)||!params.input.length)throw Object.assign(new Error("Queued submission input is required"),{code:-32602});
      const dynamicToolNamespaces=thread.runtime==="native"?expandableNativeToolNamespaces(params.dynamicToolNamespaces):[];
      // A follow-up the submit queued keeps its message's client id (clientMessageId), which its turn's message stores once it starts;
      // one a window queues itself keeps none, as before.
      const queue=agentQueue(state,params.threadId),queuedSubmission={id:newId(),input:params.input,clientUserMessageId:String(params.clientUserMessageId||""),...(dynamicToolNamespaces.length?{dynamicToolNamespaces}:{}),...(internal.clientMessageId?{clientMessageId:String(internal.clientMessageId)}:{}),...(internal.send?{send:internal.send}:{})};
      queue.push(queuedSubmission);saveAgentQueue(state,params.threadId,queue,internal.submitReceipt);
      if(isOpen(context))queuedWindows.set(queuedSubmission.id,{sender:context,threadId:params.threadId});
      emit("thread/queue/changed",{threadId:params.threadId});return {queuedSubmission};
    }
    if(method==="thread/queue/update"){
      const thread=threadMetadata(params.threadId);if(!thread)throw new Error("Thread not found");
      if(!Array.isArray(params.input)||!params.input.length)throw Object.assign(new Error("Queued submission input is required"),{code:-32602});
      const queue=agentQueue(state,params.threadId),index=queue.findIndex(item=>item.id===params.queuedSubmissionId);if(index<0)throw Object.assign(new Error("Queued submission not found: "+params.queuedSubmissionId),{code:-32602});
      checkQueueRow(params,queue[index]);
      queue[index]={...queue[index],input:params.input};queueNotStarted.delete(queue[index].id);
      if(thread.runtime==="native"&&Object.prototype.hasOwnProperty.call(params,"dynamicToolNamespaces")){
        const dynamicToolNamespaces=expandableNativeToolNamespaces(params.dynamicToolNamespaces);if(dynamicToolNamespaces.length)queue[index].dynamicToolNamespaces=dynamicToolNamespaces;else delete queue[index].dynamicToolNamespaces;
      }
      saveAgentQueue(state,params.threadId,queue);emit("thread/queue/changed",{threadId:params.threadId});return {queuedSubmission:queue[index]};
    }
    if(method==="thread/queue/delete"){
      if(!threadMetadata(params.threadId))throw new Error("Thread not found");
      const queue=agentQueue(state,params.threadId),row=queue.find(item=>item.id===params.queuedSubmissionId);
      if(!row)return {deleted:false};
      checkQueueRow(params,row);
      removeQueued(params.threadId,row.id,queue);
      if(params.forSteer===true&&row.clientMessageId&&context?.hello?.features.has("submit")){
        context.queuedForSteer??=new Map();
        context.queuedForSteer.set(params.threadId,row);
      }
      emit("thread/queue/changed",{threadId:params.threadId});return {deleted:true};
    }
    if(method==="thread/queue/reorder"){
      if(!threadMetadata(params.threadId))throw new Error("Thread not found");
      if(nativeQueueStarting.has(params.threadId))throw Object.assign(new Error("A queued message is already starting."),{code:-32602});
      const queue=agentQueue(state,params.threadId),ids=(params.queuedSubmissionIds||[]).map(String),known=new Map(queue.map(item=>[item.id,item]));
      if(ids.length!==queue.length||new Set(ids).size!==ids.length||ids.some(id=>!known.has(id)))throw Object.assign(new Error("Queued submission order must contain every queued submission exactly once"),{code:-32602});
      const next=ids.map(id=>known.get(id));saveAgentQueue(state,params.threadId,next);emit("thread/queue/changed",{threadId:params.threadId});return {};
    }
    if(method==="thread/queue/start"){
      const thread=threadMetadata(params.threadId);if(!thread)throw new Error("Thread not found");
      const threadId=thread.id,native=thread.runtime==="native",claims=native||relaySends(thread.runtime);
      if(thread.status?.type==="active"||(claims&&(nativeQueueStarting.has(threadId)||waitingSends.has(threadId)||submissions.underWay(threadId)))){
        throw Object.assign(new Error("This thread already has a running turn or one starting. Wait for the active or pending turn to finish."),{code:-32602});
      }
      const queue=agentQueue(state,threadId),submission=params.queuedSubmissionId?queue.find(item=>item.id===params.queuedSubmissionId):queue[0];
      if(!submission)throw Object.assign(new Error("Queued submission not found"),{code:-32602});
      checkQueueRow(params,submission);
      // A Native thread without a model (e.g. one migrated off a retired provider) would fail its queued turn and lose
      // the submission with its attachments and tool scope: keep it queued until the user continues with a model.
      if(native&&!migrateRetiredNativeThread(thread).thread?.model)throw notStarted(threadId,submission.id,Object.assign(new Error("Choose a model for this thread before its queued follow-up can run."),{code:-32602}));
      queueNotStarted.delete(submission.id);
      if(claims){
        nativeQueueStarting.set(threadId,submission.id);
        threadFeed.touch(threadId);emitFeature("submit","thread/queue/changed",{threadId});
      }
      let removed=false;
      try{
        const started=!native&&submission.send?await submissions.startQueued(context,threadId,submission):await request(context,"turn/start",{threadId,input:submission.input,...(submission.clientUserMessageId?{clientUserMessageId:submission.clientUserMessageId}:{}),...(submission.dynamicToolNamespaces?.length?{dynamicToolNamespaces:submission.dynamicToolNamespaces}:{})},{clientId:submission.clientMessageId||null,queuedSubmissionId:submission.id,...(claims?{delegatedRuntime:thread.runtime}:{})});
        // Other windows may have queued or edited more messages while this one started. Remove only the claimed row.
        removed=removeQueued(threadId,submission.id);
        return {turn:started.turn};
      }catch(error){throw notStarted(threadId,submission.id,error)}
      finally{
        if(claims){nativeQueueStarting.delete(threadId);threadFeed.touch(threadId)}
        if(removed)emit("thread/queue/changed",{threadId});
        else if(claims)emitFeature("submit","thread/queue/changed",{threadId});
      }
    }
    if(method==="thread/backgroundTerminals/list"){
      const thread=threadMetadata(params.threadId);if(!thread)throw new Error("Thread not found");
      if(thread.runtime!=="native")throw Object.assign(new Error(`${thread.runtime||runtime} does not expose Trebell-managed background processes`),{code:-32601});
      return nativeBackgroundProcesses.list(thread.id,params);
    }
    if(method==="thread/backgroundTerminals/terminate"){
      const thread=threadMetadata(params.threadId);if(!thread)throw new Error("Thread not found");
      if(thread.runtime!=="native")throw Object.assign(new Error(`${thread.runtime||runtime} does not expose Trebell-managed background processes`),{code:-32601});
      return {process:await nativeBackgroundProcesses.terminate(thread.id,params.processId)};
    }
    if(method==="thread/backgroundTerminals/clean"){
      const thread=threadMetadata(params.threadId);if(!thread)throw new Error("Thread not found");
      if(thread.runtime!=="native")throw Object.assign(new Error(`${thread.runtime||runtime} does not expose Trebell-managed background processes`),{code:-32601});
      return await nativeBackgroundProcesses.clean(thread.id);
    }
    // Archiving is not activity: the thread keeps its last-update time, so one brought back (an undo) takes its old place by recent activity.
    if(method==="thread/archive"){endWaitingSends(params.threadId);endFailureWait(params.threadId);const live=sessions.get(params.threadId);if(live)await closeThreadSession(live,params.threadId).catch(()=>{});sessions.delete(params.threadId);const thread=threadStore.update(params.threadId,{archived:true},{touch:false});if(!thread)throw new Error("Thread not found");emit("thread/archived",{threadId:params.threadId});return {thread}}
    if(method==="thread/unarchive"){const thread=threadStore.update(params.threadId,{archived:false},{touch:false});if(!thread)throw new Error("Thread not found");emit("thread/unarchived",{threadId:params.threadId});return {thread}}
    if(method==="thread/fork"){
      const source=threadStore.get(params.threadId);if(!source)throw new Error("Thread not found");
      if(source.runtime==="native"){
        if(source.status?.type==="active")throw new Error("Stop the running Native turn before forking this thread.");
        const providerSessionId=`native_${newId()}`;
        const providerMeta={...(source.providerMeta||{}),nativeFork:{sourceThreadId:source.id,sourceSessionId:source.providerSessionId||null,createdAt:now()}};
        const materialized=forkThread(source,{runtime:"native",providerSessionId,providerMeta,excludeTurns:Boolean(params.excludeTurns)});
        emit("thread/started",{thread:materialized.thread});return {thread:materialized.thread};
      }
      // Muse Code refuses a fork of its completed turns (InvalidCut; Muse 1.4.13 answers forkBoundaryInvalid), so a Muse Code fork
      // is a thread of Trebell's own whose next message starts a fresh Muse Code session on the source's profile, handed the earlier
      // messages through the history handoff (a new session with a copy of the conversation context). No Muse Code starts for the
      // fork itself.
      if(source.runtime==="muse"){
        if(source.status?.type==="active")throw new Error("Stop the running Muse Code turn before forking this thread.");
        const {setup:_setup,historyHandoff:_handoff,...kept}=source.providerMeta||{};
        const providerMeta={...kept,historyHandoff:{status:"pending",runtime:"muse",fork:true,forkedFromThreadId:source.id,previousSessionId:source.providerSessionId||null,sessionId:null,reason:"forked",at:now()}};
        const materialized=forkThread(source,{runtime:"muse",providerSessionId:"",freshSession:true,providerMeta,excludeTurns:Boolean(params.excludeTurns)});
        emit("thread/started",{thread:materialized.thread});return {thread:materialized.thread};
      }
      const runtimeSession=sessions.get(source.id)||await ensureSession(source,context,{});
      let fork,forkSource=source;
      // OpenCode gives every copied message a new ID: the forked thread's turns point at their copies, so they can still be rewound.
      if(runtimeSession instanceof OpenCodeAgentSession){const {messageIds,tailId,...forked}=await runtimeSession.fork();fork=forked;forkSource={...source,turns:remapOpenCodeTurns(source.turns,{messageIds,tailId})}}
      else if(runtimeSession instanceof ClaudeAgentSession)fork=await runtimeSession.fork();
      else{
        const init=runtimeSession.initializeResult?.agentCapabilities?.sessionCapabilities||{};if(init.fork==null)throw Object.assign(new Error(`${runtime} does not advertise session forking`),{code:-32601});
        fork=await runtimeSession.client.forkSession({sessionId:source.providerSessionId,cwd:source.cwd,mcpServers:runtimeSession.serversTaken?.()??[]});
      }
      const providerSessionId=fork.sessionId||fork.id;
      const providerMeta={...(source.providerMeta||{}),setup:fork};
      // A Claude fork carries only its own pending fork: the source's rewind backup belongs to the source thread.
      if(runtimeSession instanceof ClaudeAgentSession){delete providerMeta.claudeFork;delete providerMeta.claudeRewindBackup;if(fork.lazyFork)providerMeta.claudeFork=fork.lazyFork}
      const materialized=forkThread(forkSource,{runtime,providerSessionId,providerMeta,excludeTurns:Boolean(params.excludeTurns)});
      emit("thread/started",{thread:materialized.thread});return {thread:materialized.thread};
    }
    if(method==="turn/start"){
      const claimed=nativeQueueStarting.get(params.threadId);
      if(claimed&&internal.queuedSubmissionId!==claimed)throw Object.assign(new Error("Thread already has an active or pending turn"),{code:-32602});
      let thread=threadStore.get(params.threadId);if(!thread)throw new Error("Thread not found");const turnGoal=assertGoalBudget(thread.id);
      const {checkSelection}=internal;
      checkSelection?.();
      // An older window must not replace the permission level or take over a submitted start while it waits.
      if(relaySends(thread.runtime)&&!checkSelection&&submissions.underWay(thread.id))throw new Error(`${runtimeHarnessLabel(thread.runtime)} already has a pending turn`);
      // A concurrent start must not replace a live Native turn's window or change its permissions before the session refuses it.
      if(thread.runtime==="native"&&(thread.status?.type==="active"||waitingSends.get(thread.id)?.size>1))throw new Error("Trebell Native already has a running turn");
      // ACP requests name the session, not the prompt. Once a turn owns it a competing start cannot take its questions.
      // Two sends can still share a harness start, and a failure waiting for a recheck has no prompt left to protect.
      if(turnWindows.has(thread.id)&&sessions.get(thread.id) instanceof AcpAgentSession&&!failureWaits.has(thread.id))throw new Error(`${acpHarnessName(thread.runtime)} already has a running turn`);
      if(automaticCompactions.has(thread.id))throw new Error("Wait for the automatic compaction before starting a turn.");
      thread=migrateRetiredNativeThread(thread).thread;
      const permissionPatch=agentPermissionProfilePatch(params),requestedProvider=runtime==="native"&&params.modelProvider?normalizeProviderId(params.modelProvider):null;
      const providerPatch=requestedProvider?{modelProvider:requestedProvider}:{};
      // A Muse Code message in a mode its held host cannot take (MuseAgentSession.modeRefusal) is refused before its mode is kept: the
      // thread keeps the mode the host runs, which Trebell's policy answers that work's approvals in.
      const heldMuse=sessions.get(thread.id),heldRefusal=heldMuse instanceof MuseAgentSession?heldMuse.modeRefusal(permissionPatch.permissionProfile||thread.providerMeta?.permissionProfile||"supervised"):null;if(heldRefusal)throw new Error(heldRefusal);
      // Every window hears that the thread goes to another provider, whose models its composer then lists (PROVIDER-CHOOSE-01).
      if(requestedProvider&&requestedProvider!==thread.providerMeta?.modelProvider)emit("thread/providerMetadata/updated",{threadId:thread.id,type:"modelProvider",update:requestedProvider});
      if(!checkSelection&&(Object.keys(permissionPatch).length||Object.keys(providerPatch).length))thread=threadStore.update(thread.id,{providerMeta:{...(thread.providerMeta||{}),...permissionPatch,...providerPatch}});
      if(thread.runtime==="native"&&Array.isArray(params.dynamicToolNamespaces)&&params.dynamicToolNamespaces.length)thread=(await ensureNativeToolNamespaces(thread,params.dynamicToolNamespaces)).thread;
      // Pass the requested launch permission without saving it until a submitted ACP start has passed its checks.
      const setup=checkSelection?{checkSelection,permissionMode:permissionPatch.permissionProfile,onStartup:internal.onStartup}:{};
      // What a terminal added to the conversation comes before the message, and Claude Code goes on from it.
      if(thread.runtime==="claude"){await sessionUnlessStopped(send,outsideLook(thread.id,true));checkSelection?.();thread=threadStore.get(thread.id)||thread}
      const session=await sessionUnlessStopped(send,ensureSession(thread,context,{model:params.model||thread.model,freshIfLost:true,...setup}));
      checkSelection?.();
      // A message in a mode Muse Code's host cannot take while Muse's own work holds it (a compaction, its report) is refused before its
      // turn starts, so the person keeps their draft and the work goes on (MuseAgentSession.modeRefusal).
      const museRefusal=session instanceof MuseAgentSession?session.modeRefusal():null;if(museRefusal)throw new Error(museRefusal);
      // So is a message OpenCode 2 refuses while it may still run the turn Trebell stopped following (OpenCode2AgentSession.afterLostTurn).
      if(session instanceof OpenCode2AgentSession)await session.afterLostTurn();
      if(requestedProvider&&typeof session.setProvider==="function")session.setProvider(requestedProvider);
      if(runtime==="native"&&typeof session.setReasoningEffort==="function"){const providerId=requestedProvider||thread.providerMeta?.modelProvider||state?.settings?.().modelProvider||null,nextModel=params.model||thread.model||null;session.setReasoningEffort(Object.prototype.hasOwnProperty.call(params,"reasoningEffort")?params.reasoningEffort:configuredReasoningEffort(state?.settings?.()||{},"native",providerId,nextModel))}
      if(runtime==="native"&&typeof session.setServiceTier==="function"){const providerId=requestedProvider||thread.providerMeta?.modelProvider||state?.settings?.().modelProvider||null,nextModel=params.model||thread.model||null;session.setServiceTier(Object.prototype.hasOwnProperty.call(params,"serviceTier")?params.serviceTier:configuredModelServiceTier(state?.settings?.()||{},"native",providerId,nextModel))}
      if(runtime==="native"&&typeof session.setPermissionMode==="function")session.setPermissionMode((threadMetadata(thread.id)||thread)?.providerMeta?.permissionProfile||"supervised");
      // A submitted message saves its access level only once every check has passed, so the turn takes the level from the message.
      const turnAccess=(checkSelection&&permissionPatch.permissionProfile)||(threadMetadata(thread.id)||thread)?.providerMeta?.permissionProfile||"supervised";
      // Claude Code runs each turn with the thread's permission and collaboration modes and the composer's effort and speed
      // (its per-turn runtime policy); a changed launch policy reopens its query.
      if(session instanceof ClaudeAgentSession){
        session.setPermissionMode(turnAccess);
        if(!checkSelection)applyCollaborationMode(thread,session,params);
        if(Object.prototype.hasOwnProperty.call(params,"reasoningEffort"))session.setReasoningEffort(params.reasoningEffort);
        if(Object.prototype.hasOwnProperty.call(params,"serviceTier"))session.setServiceTier(params.serviceTier);
        session.setModelOptions(params.modelOptions);
      }
      // OpenCode runs each turn with the thread's permission mode (its session rules) and the composer's reasoning level (its model's
      // variant).
      if(session instanceof OpenCodeAgentSession){
        await session.setPermissionMode(turnAccess);
        if(Object.prototype.hasOwnProperty.call(params,"reasoningEffort"))session.setReasoningEffort(params.reasoningEffort);
      }
      // ACP harnesses apply the composer's effort before the prompt (Grok's set_model _meta, Cursor's thought_level option), and
      // Cursor its Fast switch from the composer's speed and the model settings picked in the composer (context, thinking). A
      // model switch the harness refuses fails the turn with its reason and leaves the thread's model unchanged.
      if(session instanceof AcpAgentSession){
        if(Object.prototype.hasOwnProperty.call(params,"reasoningEffort"))session.setReasoningEffort(params.reasoningEffort);
        if(Object.prototype.hasOwnProperty.call(params,"serviceTier"))session.setServiceTier(params.serviceTier);
        if(Object.prototype.hasOwnProperty.call(params,"modelOptions"))session.setModelOptions(params.modelOptions);
        // Cursor's Plan mode is the composer's collaboration mode, as Claude Code's is.
        if(thread.runtime==="cursor"&&!checkSelection)applyCollaborationMode(thread,session,params);
        if(params.model&&params.model!==(checkSelection?session.model:thread.model)){
          await session.setModel(params.model);checkSelection?.();threadStore.update(thread.id,{model:session.model||params.model});
        }
      }
      // Muse Code takes the composer's Thinking level as its turn's level and the thread's model before the turn; a model it
      // refuses fails the turn with its reason and leaves the thread's model unchanged.
      else if(session instanceof MuseAgentSession){
        if(Object.prototype.hasOwnProperty.call(params,"reasoningEffort"))session.setReasoningEffort(params.reasoningEffort);
        if(params.model&&params.model!==thread.model){await session.setModel(params.model);threadStore.update(thread.id,{model:session.model||params.model})}
      }
      else if(params.model&&params.model!==thread.model){await session.setModel(params.model).catch(()=>{});threadStore.update(thread.id,{model:params.model})}
      // The window (the model's NATIVE_MEASURED_MODELS row's, which rests on the readouts, else the catalog's) and the server
      // compaction threshold of the model this message runs (nativeModelSettings), so a model switch takes its own and a model with a
      // row keeps its window over a catalog without one.
      if(runtime==="native"&&typeof session.setContextWindow==="function"){
        let contextWindow=null;
        if(typeof nativeModelContextWindow==="function")try{contextWindow=await nativeModelContextWindow({provider:requestedProvider||thread.providerMeta?.modelProvider||null,model:params.model||thread.model||null,thread:threadStore.get(thread.id)||thread})}catch(error){log("Native model context metadata unavailable: "+(error?.message||String(error)))}
        const modelSettings=nativeModelSettings({provider:session.provider??requestedProvider??thread.providerMeta?.modelProvider??null,model:session.model||params.model||thread.model||null,catalogContextWindow:contextWindow});
        session.setContextWindow(modelSettings.contextWindow);
        session.setServerCompactionThreshold?.(modelSettings.serverCompactionThreshold);
      }
      // The message's files are read before its turn exists: one Trebell cannot read refuses the send by its name, the draft kept,
      // and leaves no turn running behind it.
      const messageParts=await acpPrompt(params.input||[],{remote:threadRunsRemote(thread),home:documentHome,native:thread.runtime==="native"});
      // A parent may have stopped while this child was starting its session or looking up its model.
      internal.signal?.throwIfAborted();
      if(send?.stopped)throw stoppedBeforeTurn();
      if(checkSelection){
        checkSelection();
        thread=threadStore.update(thread.id,{providerMeta:{...threadMetadata(thread.id).providerMeta,...permissionPatch}});
        if(thread.runtime==="cursor"||thread.runtime==="claude")applyCollaborationMode(thread,session,params);
      }
      session.__attachedFiles?.addPromptParts(messageParts);
      // An earlier turn that failed and still waits on its harness's recheck ends before this one starts.
      endFailureWait(thread.id);
      // A message that takes over the report Muse Code writes itself ends the report's turn first, with its own reply and tokens, so the
      // thread and the window show this turn running after it (MuseAgentSession.takeOverWake). The message's Muse turn is made here, so
      // a report Muse starts while this turn gathers its context joins it rather than starting a turn of its own after it.
      // So does one that comes as OpenCode goes on by itself.
      if((session instanceof MuseAgentSession||session instanceof OpenCodeAgentSession)&&session.takeOverWake())await wakeSettlements.get(session)?.catch(()=>{});
      // The turn keeps the model and the mode the window sent it with (none for one Trebell starts itself, a queued follow-up), which
      // the thread opened again names over its replies, as the window that sent it did.
      // Until the harness takes the message in, the turn says so (delivered), for a restart continuation to send it again. Trebell
      // Native's conversation is the thread itself, which holds the message from here.
      const native=session instanceof NativeAgentSession;
      // A message the submit sent keeps the window's own id for it (internal.clientId, WIRE-SUBMIT-01), which a read gives back.
      const turn=threadStore.addTurn(thread.id,{inputText:textOfInput(params.input),inputFiles:fileInputs(params.input),status:"inProgress",model:typeof params.model==="string"?params.model:null,modelLabel:typeof params.modelLabel==="string"?params.modelLabel.slice(0,120):null,effort:Object.prototype.hasOwnProperty.call(params,"reasoningEffort")?String(params.reasoningEffort||"default").slice(0,60):null,permissionProfile:permissionPatch.permissionProfile||null,...(native?{}:{delivered:false}),clientId:internal.clientId||null,submitReceipt:internal.submitReceipt});session.__assistant="";
      const sender=internal.queuedSubmissionId?queuedWindows.get(internal.queuedSubmissionId)?.sender:internal.sender?.()??context;
      turnWindows.set(thread.id,{turnId:turn.id,sender});
      const delivered=native?null:awaitDelivery(thread.id,turn.id);
      if(session instanceof NativeAgentSession)session.__liveTurnId=turn.id;
      // The stored message is the redacted one: a secret pasted into the first message never reaches the thread list.
      // The window takes it at once (thread/preview/updated), so the thread's header and its sidebar row read it while its first turn
      // runs, rather than "Untitled task" until that turn ends and the thread list is read again.
      if(!thread.name&&!thread.preview){const stored=turn?.items?.find(item=>item?.type==="userMessage")?.content?.[0]?.text||"",preview=agentThreadTitleSeed(params.input||[],stored);if(preview){threadStore.update(thread.id,{preview});emit("thread/preview/updated",{threadId:thread.id,preview})}}
      session.__usage=null;
      emit("turn/started",{threadId:thread.id,turn});
      // A follow-up the queue starts tells its message as Codex does, under the client id it was queued with, so the window shows it
      // above its answer as it shows one it sent itself. One the submit queued keeps the window's own id for its message (its stored
      // clientId, WIRE-SUBMIT-01), the id the new UI knows the send by: a window that said hello is told the message as stored, so the
      // message does not change its id there, and a classic window under the queue's id, the kind of id it shows such a message under.
      const asked=params.clientUserMessageId?turn.items?.find(item=>item?.type==="userMessage"):null;
      if(asked){const told={threadId:thread.id,turnId:turn.id,item:{...asked,clientId:String(params.clientUserMessageId)},completedAtMs:now()};emit("item/completed",told,hello=>hello.features.has("timeline")?{method:"item/completed",params:{...told,item:asked}}:undefined)}
      // The repository context the message went with is a step of its turn (trebellContextItem), stored with it: its card shows it live,
      // after the next turn starts and after a reload. The window put the packet on the thread before it sent the message.
      const contextItem=trebellContextItem(params.additionalContext,state?.threadMeta?.(thread.id)?.trebellContext);
      if(contextItem&&threadStore.addItem(thread.id,turn.id,contextItem))emit("item/completed",{threadId:thread.id,turnId:turn.id,item:contextItem,completedAtMs:now()});
      sayWithout(thread,turn,session);
      // A fresh session that took over a lost conversation is handed the thread's earlier messages (the turn's own goes as the request).
      const input=params.input||[],durable=await withDurableContext(thread.id,params.additionalContext||{},textOfInput(input)),pending=pendingHistoryHandoff(thread.id,turn.id,{excludeTurnId:turn.id});
      const prompt=await contextualAgentPrompt(input,{...durable,...pending?.context},{parts:messageParts});
      const selectedAgent=Object.prototype.hasOwnProperty.call(params,"agent")?(params.agent||null):(thread.agent||null);
      if(selectedAgent!==thread.agent)threadStore.update(thread.id,{agent:selectedAgent});
      const promptOptions={messageId:newId(),agent:selectedAgent,...deliveryOptions(handoffDelivery(thread.id,turn.id,pending),delivered)};
      if(checkSelection)promptOptions.checkSelection=checkSelection;
      if(session instanceof NativeAgentSession&&Array.isArray(params.toolAllowlist)&&params.toolAllowlist.length)promptOptions.toolAllowlist=params.toolAllowlist.map(item=>String(item||"").trim()).filter(Boolean).slice(0,100);
      // The shared per-message ceilings, lowered by what an active goal has left (native-configuration.mjs).
      if(session instanceof NativeAgentSession)Object.assign(promptOptions,nativePromptBudgets(turnGoal));
      // A thread deleted meanwhile has no turn left to end.
      if(send?.stopped||internal.signal?.aborted){
        if(!threadStore.get(thread.id))throw stoppedBeforeTurn();
        const cancelled=endStoppedTurn(thread.id,turn.id);
        internal.signal?.throwIfAborted();
        return {turn:cancelled};
      }
      settlePrompt({thread,turn,session,promptPromise:session.prompt(prompt,promptOptions),model:params.model||thread.model||null,context,resend:lostSessionResend({thread,turn,session,input,durable,promptOptions,excludeTurnId:turn.id,delivered})});
      return {turn};
    }
    if(method==="turn/interrupt"){
      // A cached Stop can arrive after the queue advanced. Check before touching the session, pending sends or approvals.
      if(params.turnId!=null){
        const live=lastTurnOf(String(params.threadId||""));
        if(live?.status!=="inProgress"||String(live.id)!==String(params.turnId))return {ok:false};
      }
      for(const send of waitingSends.get(String(params.threadId||""))||[])send.interrupt();
      // A turn that already failed and waits on its harness's recheck ends now, before this answers.
      endFailureWait(params.threadId);
      // A Muse Code compaction still waiting for its host to start ends there (museCompactionStarts).
      museCompactionStarts.get(String(params.threadId||""))?.stop();
      const target=sessions.get(params.threadId),running=target?lastTurnOf(String(params.threadId||"")):null;
      if(running?.id&&running.status==="inProgress"){
        stoppedTurns.set(target,running.id);
        // A window whose hello switched phases on reads the turn as stopping from the moment the server takes the Stop (WIRE-PHASE-02);
        // a second Stop changes nothing it reads.
        if(!STOP_PHASES.has(phaseOf(params.threadId,running.id)?.kind))sendPhase(params.threadId,running.id,{kind:"stopping",startedAtMs:now()});
      }
      target?.cancel();
      // Stop answers a harness's waiting approvals, questions and form requests as cancelled and withdraws their cards, for Claude Code,
      // OpenCode and Trebell Native as for the ACP harnesses. A Native
      // turn ends only once the tool it runs returns, and a tool waiting on its approval returns only once that is answered.
      cancelThreadRequests(params.threadId,{stop:true});
      // The Stop is answered once the stopped turn has ended, or, when it has not within stopConfirmMs, with unanswered: a harness can
      // leave a stopped turn running for good (a Cursor or Antigravity prompt has no time limit, and OpenCode 2 waits on the answer to
      // its interrupt), which left the window on Stopping with nothing to do. Force stop (turn/forceStop) then ends the turn.
      // The turn's row says so too, as a wait that only the turn's end settles (stopUnanswered): the harness going on with the turn is
      // no answer to the Stop.
      // A window whose hello switched phases on gets the stop-unanswered phase in place of that row, the one phase a timer makes.
      if(running?.id&&running.status==="inProgress"&&!await turnEnds(params.threadId,stopConfirmMs)){
        const label=runtimeHarnessLabel(peekThread(String(params.threadId))?.runtime);
        if(phaseOf(params.threadId,running.id)?.kind!=="stop-unanswered")sendPhase(params.threadId,running.id,{kind:"stop-unanswered",startedAtMs:now()});
        emit("error",{threadId:params.threadId,turnId:running.id,willRetry:true,waiting:true,stopUnanswered:true,message:stopUnansweredMessage(label,stopConfirmMs)},notToPhaseWindows);
        return {ok:true,unanswered:true};
      }
      return {ok:true};
    }
    if(method==="turn/forceStop"){
      const threadId=String(params.threadId||""),running=lastTurnOf(threadId);
      if(!running?.id||running.status!=="inProgress"||(params.turnId&&String(params.turnId)!==String(running.id)))return {ok:true,ended:false};
      // The turn ends stopped and its session closes (forceEndTurn): the next message starts the harness again.
      forceEndTurn(threadId,running.id);
      return {ok:true,ended:true};
    }
    if(method==="turn/steer"){
      const thread=threadStore.get(params.threadId);if(!thread)throw new Error("Thread not found");
      // Claude Code and OpenCode take the message into the running turn at once: Claude Code as a "now" priority
      // user message, OpenCode as a message sent into its busy session. OpenCode in a remote environment runs over ACP, which has none.
      // Muse Code takes it as turn/steer naming the running turn. Grok Build and Google's own Antigravity program take it over ACP
      // (AcpAgentSession.steer), which the Antigravity server before that program did not: the message is for the queue then.
      const steerable=thread.runtime==="claude"?ClaudeAgentSession:thread.runtime==="opencode"&&!(sessions.get(thread.id) instanceof AcpAgentSession)?OpenCodeAgentSession:thread.runtime==="muse"?MuseAgentSession:thread.runtime==="grok"||thread.runtime==="antigravity"?AcpAgentSession:null;
      if(steerable){
        const label=runtimeHarnessLabel(thread.runtime);
        const activeTurn=[...(thread.turns||[])].reverse().find(turn=>turn?.status==="inProgress");if(!activeTurn)throw new Error(`${label} has no active turn to steer.`);
        if(params.expectedTurnId&&String(params.expectedTurnId)!==String(activeTurn.id))throw new Error(`The active ${label} turn changed before steering could be applied.`);
        const session=sessions.get(thread.id);if(!(session instanceof steerable))throw new Error(`The active ${label} session is unavailable for steering.`);
        if(session instanceof AcpAgentSession&&!session.steers){
          const refusal=`This version of ${label} cannot take a message into its running turn.`;
          throw Object.assign(new Error(refusal),{code:MESSAGE_NOT_SENT,rpcData:{queued:refusal,cannotSteer:true}});
        }
        // A Muse Code message in a mode its host cannot take while Muse writes its report there is refused before it goes, as turn/start
        // refuses it (MuseAgentSession.modeRefusal), so the person keeps the draft and the report goes on; one in the host's mode goes in.
        // The refusal carries the words for a follow-up of Trebell's queue sent now, which stays queued (data.queued). So is one that
        // starts with one of Muse's own commands, which runs only as a message of its own (MuseAgentSession.commandSteerRefusal).
        const profile=agentPermissionProfilePatch(params).permissionProfile,museRefusal=session instanceof MuseAgentSession?session.modeRefusal(profile)||session.commandSteerRefusal(params.input):null;
        if(museRefusal)throw Object.assign(new Error(museRefusal),{code:MESSAGE_NOT_SENT,rpcData:{queued:session.modeRefusal(profile,{queued:true})||session.commandSteerRefusal(params.input,{queued:true})}});
        // The message goes under the id its item keeps, which a stopped Claude Code turn names it by when Claude Code never took it in.
        const messageId=newId(),itemId=`steer-${messageId}`,text=textOfInput(params.input||[]),prompt=await contextualAgentPrompt(params.input||[],{},{remote:threadRunsRemote(thread),home:documentHome}),stands=joinsTurn(activeTurn.id);
        try{
          // It can be read before the steer is answered.
          if(session.saysWhatItRead)unread.set(itemId,{threadId:thread.id,turnId:activeTurn.id});
          const result=await session.steer(prompt,{messageId}).catch(error=>{unread.delete(itemId);throw error});
          const item={type:"userMessage",id:itemId,clientId:internal.clientId||null,content:[{type:"text",text:redactSecretText(text||"Mid-turn steering input",{environment:threadStore.env||process.env})},...fileInputs(params.input)]};
          threadStore.addItem(thread.id,activeTurn.id,item,internal.submitReceipt?{submitReceipt:internal.submitReceipt}:{});saySentIn(thread.id,activeTurn.id,item);
          return {turnId:activeTurn.id,itemId:item.id,accepted:Boolean(result?.accepted),pending:Number(result?.pending)||0};
        }finally{stands()}
      }
      if(thread.runtime!=="native")throw Object.assign(new Error(`${thread.runtime||runtime} does not expose in-flight steering through ACP`),{code:-32601});
      const activeTurn=[...(thread.turns||[])].reverse().find(turn=>["inProgress","running","starting"].includes(turn?.status));if(!activeTurn)throw new Error("Trebell Native has no active turn to steer.");
      if(params.expectedTurnId&&String(params.expectedTurnId)!==String(activeTurn.id))throw new Error("The active Native turn changed before steering could be applied.");
      const session=sessions.get(thread.id);if(!(session instanceof NativeAgentSession))throw new Error("The active Native session is unavailable for steering.");
      const prompt=await contextualAgentPrompt(params.input||[],{},{remote:threadRunsRemote(thread),home:documentHome,native:true});
      const text=textOfInput(params.input||[]);
      let item,result;
      const storeMessage=()=>{
        const safeText=redactSecretText(text||"Mid-turn steering input",{environment:threadStore.env||process.env});
        item={type:"userMessage",id:`steer-${newId()}`,clientId:internal.clientId||null,content:[{type:"text",text:safeText},...fileInputs(params.input)]};
        const preceding=internal.clientId?openTurnItems(session,thread.id,activeTurn.id,{whole:true}).filter(entry=>entry.kept).map(entry=>entry.item):null;
        if(!threadStore.addItem(thread.id,activeTurn.id,item,{submitReceipt:internal.submitReceipt,preceding})&&internal.clientId)throw new Error("The turn is no longer available.");
      };
      // A submitted message, including a transfer from the queue, is saved before Native takes it. A classic
      // steer still closes the work it cuts off first, then stores its message.
      if(internal.clientId)result=session.steer(prompt,{beforeAccept:()=>{storeMessage();session.__attachedFiles?.addPromptParts(prompt)}});
      else{session.__attachedFiles?.addPromptParts(prompt);result=session.steer(prompt);storeMessage()}
      unread.set(item.id,{threadId:thread.id,turnId:activeTurn.id});saySentIn(thread.id,activeTurn.id,item);
      journal?.record?.({runtime:"native",provider:agentProviderIdentity(thread),environmentId:thread.providerMeta?.environmentId??null,threadId:thread.id,turnId:activeTurn.id,category:"turn",name:"native.steering.requested",status:"pending",data:{messageChars:text.length}});
      return {turnId:activeTurn.id,accepted:Boolean(result?.accepted),pending:Number(result?.pending)||0};
    }
    if(method==="thread/compact/start"){
      const thread=threadStore.get(params.threadId);if(!thread)throw new Error("Thread not found");
      if(thread.runtime==="native"){
        if(automaticCompactions.has(thread.id))throw new Error("Wait for the automatic compaction before compacting again.");
        if(thread.status?.type==="active")throw new Error("Stop the running turn before compacting Native context.");
        const turns=Array.isArray(thread.turns)?thread.turns:[];if(!turns.length)throw new Error("There is no Native conversation history to compact yet.");
        const retainTurnCount=Math.min(2,Math.max(0,turns.length-1)),throughIndex=turns.length-retainTurnCount-1,throughTurn=turns[throughIndex];
        const retainedTurns=retainTurnCount?turns.slice(throughIndex+1):[],recentMessages=retainTurnCount?nativeMessagesFromThread(thread,{afterTurnId:throughTurn.id}):[];
        const deterministicContext=continuityContextValue(durableContinuity(thread.id));
        // A submit can stop waiting before the provider answers. Retire just that session on Stop or timeout, so a late answer
        // cannot replace the next turn's context. Only the submit supplies this signal, never a window's own Compact.
        const signal=internal.compactSignal;
        let session=sessions.get(thread.id),result;
        const release=()=>{if(signal&&automaticCompactions.get(thread.id)===signal)automaticCompactions.delete(thread.id)};
        const abandon=()=>{
          if(automaticCompactions.get(thread.id)!==signal)return;
          release();
          if(session&&sessions.get(thread.id)===session){sessions.delete(thread.id);releaseSession(session)}
        };
        if(signal){
          signal.throwIfAborted();
          if(waitingSends.has(thread.id)||session?.controller)throw new Error("Native is busy in this thread.");
          // Reserve before the first await. Even a cold connection must exclude a turn that would change the thread's access.
          automaticCompactions.set(thread.id,signal);signal.addEventListener("abort",abandon,{once:true});
        }
        threadCompactions.begin(thread.id);
        try{
          session??=await ensureSession(thread,context,{compactSignal:signal});
          signal?.throwIfAborted();
          // A provider's refusal is said in plain words (plainProviderFailure), not its raw body.
          result=await session.compact({maxOutputTokens:params.maxOutputTokens||NATIVE_COMPACTION.maxOutputTokens,recentMessages,deterministicContext}).catch(error=>{throw withMessage(error,plainProviderFailure(error?.message||String(error)))});
          signal?.throwIfAborted();
          if(sessions.get(thread.id)!==session)throw restartedWhileStarting();
        }catch(error){threadCompactions.failed(thread.id);throw error}finally{signal?.removeEventListener("abort",abandon);release()}
        const compaction=threadCompactions.native(thread.id,{id:`native-compact-${newId()}`,summary:result.summary,throughTurnId:throughTurn.id,retainedTurnIds:retainedTurns.map(item=>item.id),createdAt:now(),model:result.model||thread.model||null,provider:result.provider||thread.providerMeta?.modelProvider||null,sourceMessageCount:result.sourceMessageCount||0,retainedRecentMessageCount:result.retainedRecentMessageCount||0,continuityChars:result.continuityChars||0});
        const current=threadMetadata(thread.id)||thread;threadStore.update(thread.id,{providerMeta:{...(current.providerMeta||{}),nativeCompaction:compaction},...(signal?{tokenUsage:null}:{})});
        if(result.usage)state?.recordUsage?.({id:`native:${thread.id}:compaction:${compaction.id}`,kind:"compaction",runtime:"native",provider:compaction.provider,model:compaction.model,environmentId:current.providerMeta?.environmentId??null,threadId:thread.id,turnId:`compaction:${compaction.id}`,usage:result.usage,billed:"use",parts:withRequest(null,result.usage,session.__compactionSpeed??null),at:compaction.createdAt});
        threadCosts?.ended(thread.id);
        journal?.record?.({runtime:"native",provider:compaction.provider,environmentId:current.providerMeta?.environmentId??null,threadId:thread.id,category:"context",name:"native.compaction.completed",status:"completed",data:{compactionId:compaction.id,throughTurnId:compaction.throughTurnId,retainedTurnIds:compaction.retainedTurnIds,sourceMessageCount:compaction.sourceMessageCount,retainedRecentMessageCount:compaction.retainedRecentMessageCount,continuityChars:compaction.continuityChars,summaryChars:compaction.summary.length}});
        threadCompactions.tellNative(thread.id,compaction);return {ok:true,compaction};
      }
      // A harness with no compaction of its own (Cursor, the Antigravity server before Google's program) goes on in a fresh session that is
      // handed the conversation, which takes far less room than all it did. The thread keeps its turns, and its next message starts that
      // session, as after it went back to an earlier message. One whose session lists a compact command runs that.
      const byHandover=thread.runtime==="cursor"||thread.runtime==="antigravity",compactFresh=async live=>{
        const label=runtimeHarnessLabel(thread.runtime);
        if(thread.status?.type==="active"||live?.busy)throw new Error(`Stop the running ${label} turn before compacting its context.`);
        if(!threadStore.get(thread.id)?.turns?.length)throw new Error(`There is no ${label} conversation to compact yet.`);
        threadCompactions.begin(thread.id);
        try{
          // The thread leaves its session before that one has ended, so a message sent meanwhile starts the fresh one too.
          const {historyHandoff:_handedOver,...providerMeta}=threadMetadata(thread.id)?.providerMeta||{};
          threadStore.update(thread.id,{providerSessionId:"",providerMeta:{...providerMeta,historyHandoff:{status:"pending",runtime:thread.runtime,compact:true,previousSessionId:thread.providerSessionId||null,sessionId:null,reason:"compacted",at:now()}}});
          if(live){sessions.delete(thread.id);await releaseSession(live)}
          threadCompactions.done(thread.id);
        }catch(error){threadCompactions.failed(thread.id);throw error}
        return {ok:true};
      };
      if(thread.runtime==="cursor"&&!sessions.get(thread.id))return compactFresh(null);
      const session=sessions.get(thread.id)||(thread.runtime==="muse"?await museCompactionHost(thread,context):await ensureSession(thread,context,{}));
      // Before a send (automatic) nobody asked for a new session, so the conversation stays as it is there.
      if(byHandover&&!session.compactCommand)return internal.automatic?{ok:true,skipped:true}:compactFresh(session);
      const between=async holder=>{
        threadCompactions.begin(thread.id);
        try{const done=await holder.compact();threadCompactions.done(thread.id,done?.context);keepCompactionUse(thread,holder,claudeTurnUsageRows(done?.usageByModel,done?.raw?.total_cost_usd))}catch(error){threadCompactions.failed(thread.id);throw error}
        return {ok:true};
      };
      if(session instanceof OpenCodeAgentSession||session instanceof ClaudeAgentSession)return between(session);
      // Muse Code compacts with session/compact, settled once its compaction item ends; a conversation with nothing
      // to compact says so, and the thread goes on. A host that stopped since its last turn (a Stop during a compaction) starts again.
      if(session instanceof MuseAgentSession)return between(session.dead?await museCompactionHost(thread,context):session);
      // Grok and Google's Antigravity program compact with a command of their own, run as a turn; a completed one adds the compaction item.
      // OpenCode in a remote environment runs on its ACP server, which answers /compact by summarizing the session, as the
      // local OpenCode server's compaction does.
      if(session instanceof AcpAgentSession&&(thread.runtime==="grok"||thread.runtime==="opencode"||byHandover)){
        const label=session.label||runtimeHarnessLabel(thread.runtime),command=`/${byHandover?session.compactCommand:"compact"}`;
        if(thread.status?.type==="active"||session.busy)throw new Error(`Stop the running ${label} turn before compacting its context.`);
        const turn=threadStore.addTurn(thread.id,{inputText:command,status:"inProgress"});session.__assistant="";session.__usage=null;
        emit("turn/started",{threadId:thread.id,turn});
        const compacting=status=>threadCompactions.step(thread.id,turn.id,{compactionId:turn.id,status});compacting("in_progress");
        const promptPromise=session.prompt([{type:"text",text:command}],{messageId:newId()}).then(result=>{
          // A compaction cut off at a limit is not one Trebell can say finished either.
          if(result?.stopReason==="cancelled"||earlyStopFailure(result?.stopReason)){
            compacting(result.stopReason==="cancelled"?"cancelled":"failed");
            emit("error",{threadId:thread.id,turnId:turn.id,message:result.stopReason==="cancelled"?`${label}'s context compaction was stopped before it finished.`:result.stopReason==="refusal"?`${label} declined to compact its context.`:`${label} stopped its context compaction at a limit before it finished.`});
            return result;
          }
          compacting("completed");
          emit("thread/compacted",{threadId:thread.id,turnId:turn.id});
          return result;
        });
        settlePrompt({thread,turn,session,promptPromise,model:thread.model||null,context});
        return {ok:true,turn};
      }
      throw Object.assign(new Error(`${runtime} does not expose a generic compaction RPC`),{code:-32601});
    }
    if(method==="thread/revert"){
      const thread=threadStore.get(params.threadId);if(!thread)throw new Error("Thread not found");
      if(thread.runtime==="native"){
        if(thread.status?.type==="active")throw new Error("Stop the running Native turn before rewinding this thread.");
        const index=thread.turns.findIndex(item=>item.id===params.beforeTurnId);if(index<0)throw new Error("Native rewind target turn was not found.");
        const retained=thread.turns.slice(0,index),currentMeta={...(thread.providerMeta||{})};
        if(currentMeta.nativeCompaction&&!retained.some(turn=>String(turn.id)===String(currentMeta.nativeCompaction.throughTurnId)))delete currentMeta.nativeCompaction;
        const session=sessions.get(thread.id);if(session)await session.close().catch(()=>{});sessions.delete(thread.id);
        const updated=threadStore.update(thread.id,{turns:retained,status:{type:"idle"},providerMeta:currentMeta});emit("thread/reverted",{threadId:thread.id,thread:updated});return {thread:updated};
      }
      // ACP defines no conversation truncation and Muse Code has none, so Grok, Antigravity, Cursor, Muse Code and a remote OpenCode (its
      // ACP server) revert by a restart:
      // the thread is cut before the turn and its next turn starts a fresh session. Files come back
      // through the checkpoint restore the app offers before this call. That session has none of the conversation, so the turns the
      // thread kept wait for its first prompt, which hands them over (pendingHistoryHandoff) as after a conversation its harness
      // lost. A thread that kept no turn has nothing to hand over, and an earlier handoff goes with the conversation it was for.
      if(acpRestartsOnRevert(thread)){
        const live=sessions.get(thread.id),label=runtimeHarnessLabel(thread.runtime);
        if(thread.status?.type==="active"||live?.busy)throw new Error(`Stop the running ${label} turn before reverting this thread.`);
        const index=(thread.turns||[]).findIndex(item=>item.id===params.beforeTurnId);if(index<0)throw new Error(`${label} revert target turn was not found.`);
        // Cut before its session has ended, so a message sent meanwhile follows what the thread kept, in the fresh one.
        const {historyHandoff:_handedOver,...providerMeta}=threadMetadata(thread.id)?.providerMeta||thread.providerMeta||{};
        if(index>0)providerMeta.historyHandoff={status:"pending",runtime:thread.runtime,revert:true,previousSessionId:thread.providerSessionId||null,sessionId:null,reason:"reverted",at:now()};
        const updated=threadStore.update(thread.id,{turns:thread.turns.slice(0,index),providerSessionId:"",status:{type:"idle"},providerMeta:compactionsOfTurns(providerMeta,thread.turns.slice(0,index))});
        if(live){sessions.delete(thread.id);await releaseSession(live)}
        emit("thread/reverted",{threadId:thread.id,thread:updated});return {thread:updated};
      }
      const session=sessions.get(thread.id)||await ensureSession(thread,context,{});
      if(session instanceof OpenCodeAgentSession){
        const turn=thread.turns?.find(item=>item.id===params.beforeTurnId);const providerMessageId=turn?.providerMessageId||turn?.items?.find(item=>item.providerMessageId)?.providerMessageId;if(!providerMessageId)throw new Error("This OpenCode turn does not have a provider message checkpoint yet");
        // The thread continues in OpenCode's copy of the conversation before this turn; files stay as they are.
        const rewound=await session.rewind(providerMessageId);const index=thread.turns.findIndex(item=>item.id===params.beforeTurnId),retained=index>=0?thread.turns.slice(0,index):thread.turns;
        const providerMeta=revertedHistoryHandoff(threadMetadata(thread.id)?.providerMeta||thread.providerMeta,retained,{sessionId:rewound.sessionId});
        threadStore.update(thread.id,{providerSessionId:rewound.sessionId,turns:remapOpenCodeTurns(retained,rewound),providerMeta:compactionsOfTurns(providerMeta,retained)});emit("thread/reverted",{threadId:thread.id});return {thread:threadStore.get(thread.id)};
      }
      if(session instanceof ClaudeAgentSession){
        const current={...thread,providerMeta:threadMetadata(thread.id)?.providerMeta||thread.providerMeta},{index,providerMessageId}=claudeRewindCheckpoint(current,params.beforeTurnId);
        const forked=await session.rewindConversation(providerMessageId);
        // A cursor is a turn of the conversation Claude Code holds now, so the fork keeps whatever it was handed over. The turns kept
        // are read again: the rows of the background tasks the rewind's end of Claude Code ended went to them meanwhile.
        const providerMeta=revertedHistoryHandoff(claudeRewindProviderMeta(current,index,forked,now()),thread.turns.slice(0,index),{sessionId:forked.sessionId,holdsHandoff:Boolean(providerMessageId)});
        threadStore.update(thread.id,{providerSessionId:forked.sessionId,turns:(threadStore.get(thread.id)||thread).turns.slice(0,index),providerMeta:compactionsOfTurns(providerMeta,thread.turns.slice(0,index))});
        emit("thread/reverted",{threadId:thread.id});return {thread:threadStore.get(thread.id)};
      }
      throw Object.assign(new Error(`${runtime} does not expose conversation rewind`),{code:-32601});
    }
    if(method==="review/start"){
      return request(context,"turn/start",{threadId:params.threadId,input:[{type:"text",text:"Review the current workspace changes. Focus on correctness, regressions, security and missing tests. Return actionable findings."}]});
    }
    // Claude Code's and Cursor's Plan mode.
    if(method==="collaborationMode/list")return {data:runtime==="claude"||runtime==="cursor"?[{mode:"default",name:"Default"},{mode:"plan",name:"Plan"}]:[]};
    throw Object.assign(new Error(`Unsupported external-agent RPC method: ${method}`),{code:-32601});
  }

  const upgrade=(req,socket,head)=>{
    const url=new URL(req.url||"/","http://127.0.0.1");if(url.pathname!==path)return;
    wss.handleUpgrade(req,socket,head,ws=>{
      const context={
        ws,
        // The window's flag (WIRE-HELLO-01): null for a classic window, which never says hello, else what its hello switched on and the
        // requests it answers. Its first hello's answer stays the same. Only initialized makes it ready for requests.
        hello:null,helloAnswer:null,initialized:false,
        // A harness can withdraw a request with its signal. A request without a turn (runless) still belongs to the session,
        // so a Stop leaves it waiting and its first choice of window is not the sender of another turn.
        serverRequest(method,params,owner=params?.threadId,signal=null,{runless=false,permissionMode=null,takesNote=false}={}){
          const id=`agent-${nextServerId++}`,turn=owner&&!runless?turnWindows.get(String(owner)):null;
          const sender=turn?turn.sender:context;
          return new Promise((resolve,reject)=>{
            // An approval card, a question or a form waits until it is answered, its turn is stopped or its session closes: a person who
            // steps away answers it when back (the tour's write card went after 5 minutes, and the model was told a method name; a
            // question or a form went the same way, with nothing said in the window). Only an app tool call the window runs (item/tool/call)
            // is given up after this long, and the rejection says it is this time-out (USER_RESPONSE_TIMED_OUT), which a close's rejection
            // of the waits it holds is not.
            const timer=method!=="item/tool/call"?null:setTimeout(()=>{const pending=pendingServer.get(id);pendingServer.delete(id);reject(userResponseTimeout(method));if(isOpen(pending?.holder))pending.holder.ws.send(JSON.stringify({method:"serverRequest/resolved",params:{requestId:id,threadId:pending.threadId}}))},5*60_000);
            const pending={resolve,reject,timer,method,params,threadId:owner?String(owner):null,sender,holder:null,permissionMode,takesNote,runless:Boolean(runless),signal,abort:()=>withdrawServerRequest(id)};
            pendingServer.set(id,pending);
            // An approval, question or form is an event that calls the person (the feed's attention, PRIN-ATTENTION-01), of the turn that
            // runs as it is asked; one asked with no turn running (a Muse Code workflow child's) is placed by its time.
            if(owner&&PENDING_KINDS[method]){const running=lastTurnOf(String(owner));threadFeed?.asked(owner,PENDING_KINDS[method],running?.status==="inProgress"?running.id:null)}
            // A request of the turn's is its harness at work on it: a retry it announced got through (the retry watch, heardFrom).
            if(owner&&!runless)heardFrom(owner);
            if(signal?.aborted)return withdrawServerRequest(id);
            signal?.addEventListener?.("abort",pending.abort,{once:true});
            offer(id,pending);
          });
        },
        // outsideReadsAsk: the harness asks the person before it reads outside the workspace (Muse Code), so such a read is the person's
        // to answer: the workspace boundary refuses what a harness would do unasked. card: the harness's own words for
        // its card (Muse Code's museApprovalCard): a title for what it asks (trebellTitle), the line under it and the command it shows,
        // and what is asked, for the desktop notification, when that line says who asks (trebellNotice).
        // takesNote: the harness gives its agent a reason with a refusal, so a refusal with a note comes back as {decision, note}.
        // asker: the line that names the subagent that asks (askedBy), over the harness's own words.
        async permission(thread,{params,options,askUser=false,approvalOptions=null,signal=null,outsideReadsAsk=false,runless=false,takesNote=false,card=null,asker=""}){
          const current=threadStore.get(thread.id)||thread,turnId=current?.turns?.at(-1)?.id||null,traceData=agentPermissionTraceData({toolCall:params.toolCall,options});
          const traceBase={runtime:current?.runtime||runtimeManager.activeRuntime(),provider:agentProviderIdentity(current),environmentId:threadEnvironmentId(current),threadId:thread.id,turnId,category:"policy"};
          journal?.record?.({...traceBase,name:"permission.requested",status:"pending",data:traceData});
          const policy=agentPermissionPolicyDecision(current,{params,options},state?.settings?.()||{});
          const policyData={
            decision:policy.decision,reason:policy.reason,profile:policy.profile,action:policy.action.action,kind:policy.action.kind,
            riskLevel:policy.action.riskLevel,reversibility:policy.action.reversibility,idempotent:policy.action.idempotent,
            externalSideEffect:policy.action.externalSideEffect,pathInsideWorkspace:policy.action.pathInsideWorkspace,
            networkHost:policy.action.networkHost||null,provenance:policy.action.provenance,
          };
          journal?.record?.({...traceBase,name:"policy.decision",status:policy.decision.toLowerCase(),data:policyData});
          // Grok's Auto mode has already decided what it could itself: what it still asks about goes to the user, never auto-allowed.
          if(policy.decision===POLICY_ALLOW&&!askUser){
            journal?.record?.({...traceBase,name:"permission.resolved",status:"accept",data:{...traceData,decision:"accept",policyDecision:policy.decision}});
            return "accept";
          }
          const askedRead=outsideReadsAsk&&policy.decision===POLICY_REJECT&&policy.action.kind==="read"&&policy.action.pathInsideWorkspace===false;
          if(policy.decision===POLICY_REJECT&&!askedRead){
            journal?.record?.({...traceBase,name:"permission.resolved",status:"decline",data:{...traceData,decision:"decline",policyDecision:policy.decision}});
            // Its row says why the access level, or a rule of the person's, did not allow it (notAllowedWords), not that the person
            // declined it.
            declineCallIds(thread.id,params.toolCall,{notAllowed:policyRefusalWords(policy)});return "decline";
          }
          // A step Trebell stopped at says why, under the harness's own words; one the harness itself left to the person has those alone.
          const why=policy.why&&!askUser?autoAsks(policy.why):"";
          // The call's row says its card waits while it does (markAwaitingApproval), for every harness as for Native.
          const waiting=refusalCallIds(params.toolCall);for(const id of waiting)markAwaitingApproval(thread.id,id,true);
          try{
            // An ACP harness's own choices (approvalOptions) are shown as the card's buttons; each answers with its decision.
            const workspace=current?.cwd||null,changes=await withPresentText(changesOfCall(params.toolCall),{workspace,read:presentText(current)});
            // An approval no turn owns has no turn to end, and no agent to read a message. Neither has a subagent's that asks once the turn is over.
            const refusal=runless||lastTurnOf(thread.id)?.status!=="inProgress"?takesNote?["note"]:[]:["note","stop"];
            const result=await context.serverRequest("item/tool/requestApproval",approvalCard({threadId:thread.id,...(refusal.length?{trebellRefusal:refusal}:{}),reason:card?.reason||agentApprovalReason(params),toolCall:params.toolCall,options,...(Array.isArray(approvalOptions)&&approvalOptions.length?{approvalOptions}:{}),
              ...(card?.title?{trebellTitle:card.title}:{}),...(card?.command?{command:card.command}:{}),...(card?.notice?{trebellNotice:card.notice}:{})},{workspace,changes,why,asker}),thread.id,signal,{runless,takesNote}),{decision,note}=refusalOf(result);
            // A card its harness withdrew (withdrawServerRequest) was answered by nobody: the harness settled the call itself (a hook of the
            // person's allowed it, Muse Code's reviewer decided it), so the call is not declined, and its record says withdrawn, not
            // cancel, which reads as a refusal (continuity-state.mjs, verification-continuation.mjs). One that then fails failed on its own.
            const withdrawn=result?.withdrawn===true;
            journal?.record?.({...traceBase,name:"permission.resolved",status:withdrawn?"withdrawn":decision,data:{...traceData,decision:withdrawn?"withdrawn":decision,policyDecision:POLICY_CONFIRM}});
            // A card a close of the session answered was declined by nobody: its call reads not run (stoppedUpdate, finishTurn).
            if(!withdrawn&&/^(?:decline|cancel|reject)/i.test(String(decision))&&!refusalCallIds(params.toolCall).some(id=>closedCards.has(thread.id+":"+id)))declineCallIds(thread.id,params.toolCall,{note});
            return note&&takesNote?{decision,note}:decision;
          }catch(error){
            journal?.record?.({...traceBase,name:"permission.resolved",status:"error",data:{...traceData,message:error?.message||String(error)}});throw error;
          }finally{for(const id of waiting)markAwaitingApproval(thread.id,id,false)}
        },
        // toolCallId: the harness's own call that asks, where it names one.
        async userQuestion(thread,{input,signal=null,toolCallId="",asker=""}){
          const questions=(input?.questions||[]).map((question,index)=>({
            id:String(question.id||`q${index+1}`),
            header:String(question.header||question.question||`Question ${index+1}`),
            question:String(question.question||question.header||"Provide input"),
            required:true,
            allowMultiple:Boolean(question.multiSelect||question.allowMultiple),
            // A question only its own choices answer (Antigravity's) says so, and a choice with a value (its option id) answers with it;
            // without the flag the person's own words answer too.
            ...(question.allowCustomAnswer===false?{allowCustomAnswer:false}:{}),
            ...(question.minChoices>1?{minChoices:question.minChoices}:{}),...(question.maxChoices>0?{maxChoices:question.maxChoices}:{}),
            options:distinctNames((question.options||[]).map(option=>typeof option==="string"?{label:option,description:""}:{label:String(option.label||option.value||""),description:String(option.description||""),...(option.value!=null&&String(option.value)!==""?{value:String(option.value)}:{}),
              // A sketch or a piece of code that shows what the choice would be (Claude Code's).
              ...(typeof option.preview==="string"&&option.preview.trim()?{preview:option.preview}:{})})),
          }));
          if(!questions.length)return {};
          const kept=keepQuestions(thread.id,String(toolCallId||""),questions);let result=null;
          try{result=await context.serverRequest("item/tool/requestUserInput",{threadId:thread.id,...(kept?{turnId:kept.turnId,itemId:kept.itemId}:{}),...(asker?{trebellAsker:asker}:{}),questions},thread.id,signal)}
          finally{kept?.settle(result?.answers)}
          const answers={};for(const [id,value] of Object.entries(result?.answers||{}))answers[id]=Array.isArray(value?.answers)?value.answers:value;
          return answers;
        },
        async elicitation(thread,{params}){
          const mode=String(params?.mode||"form");
          if(!["form","url"].includes(mode))return {action:"cancel"};
          return context.serverRequest("mcpServer/elicitation/request",{
            ...params,
            threadId:thread.id,
            mode,
            serverName:acpHarnessName(thread.runtime)||"ACP agent",
            _meta:{...(params?._meta||{}),trebell_source:"acp",trebell_runtime:thread.runtime},
          },thread.id);
        },
      };
      socketContexts.add(context);
      // Hold replies, not incoming actions. A Stop during the handshake grace can still withdraw the card.
      let routing=null;
      function reply(frame){
        const wire=JSON.stringify(frame),send=()=>{if(isOpen(context))ws.send(wire)};
        if(routing)routing.then(send);else send();
      }
      ws.on("message",async raw=>{
        let message;try{message=JSON.parse(String(raw))}catch{return}
        if(Object.prototype.hasOwnProperty.call(message,"id")&&!message.method&&typeof message.id==="string"&&pendingServer.has(message.id)){
          const pending=pendingServer.get(message.id);if(pending.holder!==context)return;
          pendingServer.delete(message.id);
          // Classic records its own receipt. A hello window's answer is evidence even if it did not request toolAccess.
          if(context.hello&&!pending.receiptRecorded&&pending.method==="item/tool/call"&&pending.params.namespace==="trebell_browser"){
            const {threadId,turnId}=pending.params,evidence=browserAnswerReceipt(pending.params,message.error?null:message.result);
            if(turnId&&evidence)request(context,"thread/verification/evidence/record",{threadId,turnId,evidence}).catch(()=>{});
          }
          if(message.error){pending.reject(new Error(message.error.message||"Request declined"));return}
          pending.answeredBy=context;if(pending.method!=="item/tool/requestApproval"){pending.resolve(message.result);return}
          answerApproval(context,message.id,pending,message.result).catch(error=>{
            log(error?.stack||String(error));emit("error",{threadId:pending.threadId,message:"What you asked for with your refusal could not be done: "+(error?.message||error)});
          });
          return;
        }
        if(!message.method)return;
        if(!Object.prototype.hasOwnProperty.call(message,"id")){
          if(message.method==="initialized"&&!context.initialized){
            context.initialized=true;routing=askAgain(context);
            routing?.then(()=>{routing=null});
            recoverPending(context).catch(error=>log(error?.stack||String(error)));
          }
          return;
        }
        // The hello is answered in the same step that sets the window's flag, so every frame and answer the window gets before the hello's
        // answer is classic, and every one after it is shaped by the flag (WIRE-HELLO-01).
        if(message.method==="trebell/hello"){
          const answer=answerHello(context,message.params,{features:AGENT_SOCKET_FEATURES,version,now,segmentedHarnesses,harnessSends:sendsTo});
          reply({id:message.id,...answer});askAgain();windowsChanged();
          if(readsCodex(context))codex?.windowOpened();
          return;
        }
        try{
          // Only the person's own turns are checked: Trebell's continuations of a thread (queues, goals, recovery) run on its owner.
          if(message.method==="turn/start"){const ownerError=agentTurnOwnerError(threadStore.get(message.params?.threadId),runtimeManager.activeRuntime());if(ownerError)throw ownerError}
          const result=await request(context,message.method,message.params||{});
          reply({id:message.id,result:windowAnswer(context,message.method,result)});
        }catch(error){
          log(error?.stack||String(error));
          reply({id:message.id,error:{code:Number(error?.code)||-32000,message:error instanceof Error?error.message:String(error),...(error?.rpcData?{data:error.rpcData}:{})}});
        }
      });
      // An app tool call this window was given may have run already (a click or typed text), so it is refused rather
      // than asked of another window, which would run it a second time: the model is told the window closed before it answered.
      // Approvals, questions and forms change nothing until answered, so they wait for the next window.
      ws.on("close",()=>{
        socketContexts.delete(context);
        for(const [id,entry] of queuedWindows)if(entry.sender===context)queuedWindows.delete(id);
        context.queuedForSteer?.clear();
        for(const [id,pending] of [...pendingServer]){
          if(pending.holder!==context)continue;
          if(pending.method==="item/tool/call"){pendingServer.delete(id);pending.reject(new Error("The Trebell window running this tool closed before it answered, so the tool may or may not have run."));continue}
          pending.holder=null;
        }
        askAgain();if(!closing)windowsChanged();
      });
    });
  };
  server.on("upgrade",upgrade);
  async function closeSessions(){
    sessionGeneration++;for(const wake of resetWaits)wake();
    for(const runtime of [...startingSessions])await runtime.close().catch(()=>{});
    for(const [threadId,session] of sessions)await closeSession(session,threadId).catch(()=>{});sessions.clear();
    if(sessionReleases.size)await Promise.allSettled([...sessionReleases]);
    if(promptSettlements.size)await Promise.allSettled([...promptSettlements]);
    for(const threadId of [...toolWrites.keys()])settleToolWrites(threadId);
  }
  // The sessions of one harness close, as a reset closes them all, and a turn one runs stops as Stop stops it: Antigravity's once it
  // signed in with another method of its own, and any harness's once Settings changed how its profile signs in (everywhere: on a WSL
  // or SSH host too), as each process keeps the sign-in or key it started with, so a profile whose settings changed is closed.
  // The next turn starts the harness again; a start this ends is refused (endedStarts). Without everywhere only the
  // sessions on this machine (here): Antigravity runs nowhere else. Answers how many sessions it closed. instanceIds: only the sessions
  // of these runtime profiles (one whose method changed, the ones on a key saved or removed), never another profile's of the kind.
  // working: "goes-on" for a change that a turn takes only with the thread's next message: a session with work of its own (atWork), and one
  // that starts, is left to it and starts again after that (outdated).
  async function closeRuntimeSessions(kind,{everywhere=false,instanceIds=null,working="stops"}={}){
    const closes=[],here=session=>everywhere||!session?.remoteIo,ids=Array.isArray(instanceIds)?new Set(instanceIds.map(String)):null;
    const ours=(runtime,harness)=>ids?Boolean(harness?.instance)&&ids.has(String(harness.instance.id)):(harness?.instance?.kind||runtime?.runtime)===kind;
    if(ids&&!ids.size)return 0;
    for(const runtime of [...startingSessions])if(ours(runtime,startingHarnesses.get(runtime))&&here(runtime)){if(working==="goes-on")outdated.add(runtime);else{endedStarts.add(runtime);closes.push(runtime.close().catch(()=>{}))}}
    for(const [threadId,session] of [...sessions]){
      if(!ours(session,sessionHarnesses.get(session))||!here(session))continue;
      if(working==="goes-on"&&atWork(threadId,session)){outdated.add(session);continue}
      sessions.delete(threadId);if(session.busy)try{session.cancel?.()}catch{}
      closes.push(closeThreadSession(session,threadId).catch(()=>{}).then(()=>emit("thread/closed",{threadId})));
    }
    await Promise.all(closes);return closes.length;
  }
  // Whether a harness's session has a turn or a message on its way, waits for an answer of the person's, or still runs what a turn left in the background.
  function atWork(threadId,session){
    return Boolean(session.busy||session.activePrompt||threadMetadata(threadId)?.status?.type==="active"||submissions.underWay(threadId)||waitsOn(threadId)||session.pendingBackgroundWork||liveWorkSession(threadId));
  }
  // The threads on this computer that work in these harness profiles, and the messages on their way there, Codex's too: an update that needs the program
  // waits for them.
  function atWorkIn(instanceIds){
    const ids=new Set(instanceIds.map(String));
    return [...new Set([...submissions.onWayTo(ids),...[...sessions].filter(([threadId,session])=>!session?.remoteIo&&ids.has(String(sessionHarnesses.get(session)?.instance?.id))&&atWork(threadId,session)).map(([threadId])=>String(threadId))])];
  }
  // How many threads of any harness, Trebell Native too, work, wait for the person or have a message on its way.
  const atWorkAnywhere=()=>new Set([...submissions.onWayTo(null),...[...sessions].filter(([threadId,session])=>atWork(threadId,session)).map(([threadId])=>String(threadId))]).size;
  // The threads that work on a key now: Trebell Native's on the provider, and those of the harness profiles given (PROVIDER-KEY-01).
  function workingOn({provider=null,instanceIds=[]}={}){
    const ids=new Set(instanceIds.map(String)),picked=normalizeProviderId(state?.settings?.().modelProvider);
    return [...sessions].filter(([threadId,session])=>{
      const thread=threadMetadata(threadId);if(thread?.status?.type!=="active")return false;
      return thread.runtime==="native"?provider!==null&&(thread.providerMeta?.modelProvider||picked)===provider:ids.has(String(sessionHarnesses.get(session)?.instance?.id));
    }).map(([threadId])=>String(threadId));
  }
  // Ends the turns Trebell Native runs on a provider whose key has gone, as Stop ends them. Answers how many.
  async function stopNativeTurns(provider){
    const running=workingOn({provider});
    await Promise.all(running.map(threadId=>request(null,"turn/interrupt",{threadId}).catch(error=>log("Could not stop a turn whose key was removed: "+(error?.message||error)))));
    return running.length;
  }
  return {reset:closeSessions,closeRuntimeSessions,
    /** A price was saved, or usage records went: the windows are told what their threads came to where that is another now. */
    costsChanged:()=>threadCosts?.changed(),
    /** What the turns that run used so far, as records of theirs, for Usage. */
    runningUse:()=>threadCosts?.running()??[],
    /** What a thread is called, an archived one too, or null once it is gone. */
    threadTitle:threadId=>threadFeed.title(threadId),
    atWorkIn,atWorkAnywhere,workingOn,stopNativeTurns,
  // A frame of the server's own for the windows whose hello switched feature on.
  tell:emitFeature,
  // What the server does with a thread by itself asks these (src/automations.mjs). windows: whether a classic window is open on this socket, and one
  // that sends to Codex; section and running: the thread's; moveThread: into the section of that name, or out of any with null.
  windows(){const open=[...socketContexts].filter(isOpen);return {classic:open.some(context=>!context.hello),codex:open.some(context=>context.hello?.harnessSends?.includes("codex")===true)}},
  section:threadId=>threadMetadata(String(threadId))?.section?.name??null,
  running:threadId=>threadMetadata(String(threadId))?.status?.type==="active",
  moveThread:async(threadId,name)=>codexOwns(threadId)&&!storedMetadata(threadId)?codex.move(String(threadId),name):moveToSection({threadId,sectionId:name,beforeThreadId:null}),
  touch:threadId=>threadFeed.touch(String(threadId)),
  carryCodexOn:(threadId,turnId)=>codex.afterRestart(String(threadId),String(turnId)),
  // A picture an item of a thread names (item.pictures), as a file and its type, or null.
  picture:(threadId,id)=>pictures.file(threadId,id),
  // A turn of a Codex thread began, whoever started it: the windows of the new UI hear it from here on. A deleted thread is let go.
  codexTurnStarted(threadId){if([...socketContexts].some(readsCodex))codex?.noticed(String(threadId))},
  codexThreadGone(threadId){
    const id=String(threadId);codexSenders.delete(id);codex?.forget(id);
    for(const [queued,entry] of queuedWindows)if(entry.threadId===id)queuedWindows.delete(queued);
  },
  close:async()=>{
    closing=true;stopModelUpdates();clearInterval(sessionSweep);sessionSweep=null;submissions.close();threadFeed.close();codex?.close();
    server.off("upgrade",upgrade);
    for(const context of socketContexts){try{context.ws.terminate()}catch{}}
    socketContexts.clear();
    for(const pending of pendingServer.values()){releaseRequest(pending);pending.reject(new Error(pending.method==="item/tool/requestApproval"?APPROVAL_CUT_OFF:"The relay closed"))}pendingServer.clear();
    for(const client of wss.clients){try{client.terminate()}catch{}}
    await closeSessions();await nativeBackgroundProcesses.closeAll();
    try{wss.close()}catch{}
  }};
}
