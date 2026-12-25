import { EventEmitter } from "node:events";
import { createServer } from "node:http";
import { createServer as createTcpServer } from "node:net";
import { mkdir, open as openFile, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { createReadStream, statfsSync } from "node:fs";
import { cpus, freemem, totalmem, tmpdir, loadavg, homedir } from "node:os";
import { basename, extname, isAbsolute, join, normalize, posix, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { createHash, randomUUID, randomBytes } from "node:crypto";
import { attachCodexRelay, probeCodexReady, waitForCodexReady } from "./codex-relay.mjs";
import {
  environmentWorkspaceDiff,
  environmentWorkspaceEditorFile,
  environmentWorkspaceEditorSave,
  environmentWorkspaceFile,
  environmentWorkspacePath,
  environmentWorkspaceSearch,
  environmentWorkspaceTree,
  localWorkspaceFileInfo,
} from "./workspace.mjs";
import { spawn } from "node:child_process";
import { codexBin, codexHome, packageRoot, trebellHome } from "./paths.mjs";
import { createAbout } from "./about-service.mjs";
import { createReleaseCheck } from "./release-notes.mjs";
import { settingsSources } from "./settings-sources.mjs";
import { createTurnTools, threadStartWithout } from "./tool-switches.mjs";
import { Connections } from "./connection-service.mjs";
import { isMcpAddress } from "./mcp-address.mjs";
import { withoutWords } from "./session-servers.mjs";
import { NEW_SETTINGS, SettingRefused } from "./new-settings.mjs";
import { scopedRefusal, stateFileUnreadableMessage, TrebellStateStore } from "./trebell-state.mjs";
import { CheckpointService } from "./checkpoint-service.mjs";
import { TerminalManager } from "./terminal-manager.mjs";
import { EnvironmentManager, remoteTransportEnvironment } from "./environment-manager.mjs";
import { withShortcuts } from "./shortcuts.mjs";
import { fetchThemes, searchThemes } from "./theme-library.mjs";
import { interactiveTerminalCommand } from "./terminal-command.mjs";
import { startRemoteAppServer } from "./environment-app-server.mjs";
import { DEFAULT_MODEL_PROVIDER, MODEL_PROVIDERS, ProviderManager, normalizeProviderId } from "./provider-manager.mjs";
import { isRetiredProviderModel, removeRetiredProviderData } from "./legacy-provider-migration.mjs";
import { nativeContextWindows } from "./native-context-windows.mjs";
import { withNormalizedModelCapabilities } from "./model-capabilities.mjs";
import { withCustomModels } from "./custom-model-catalog.mjs";
import { withOwnModel } from "./own-models.mjs";
import { listPrices, priceRows, USED_DAYS } from "./price-rows.mjs";
import { countableModels, withCountAs } from "./models-count-as.mjs";
import { modelNames } from "./model-names.mjs";
import { usageSummary } from "./usage-sums.mjs";
import { USAGE_TIMES } from "./usage-times.mjs";
import { usageTurns } from "./usage-turns.mjs";
import { AgentRuntimeManager, normalizeAgentRuntime } from "./agent-runtime-manager.mjs";
import { ANTIGRAVITY_API_KEY_METHOD, prepareAntigravityHome, signInAntigravityProfile } from "./antigravity-auth.mjs";
import { codexSkillIn, createHarnessSkills } from "./harness-skills.mjs";
import { keyRefusal, pickOfProvider, profilesOnKey } from "./provider-answers.mjs";
import { harnessAuthMethod } from "./harness-auth.mjs";
import { migrateHarnessSecrets } from "./legacy-harness-key-migration.mjs";
import { AgentThreadStore } from "./agent-thread-store.mjs";
import { importClaudeHistory, publicHistoryCandidate, scanLocalAgentHistory } from "./agent-history-import.mjs";
import { agentPermissionModeFromStart, attachAgentRelay, GUI_RELAY_TEXT_SEGMENTS, retryStallMessage, stopUnansweredMessage } from "./agent-relay.mjs";
import { HARNESS_SENDERS } from "./relay-thread-view.mjs";
import { createCodexThreads } from "./codex-threads.mjs";
import { CodexTurnNotes } from "./codex-turn-notes.mjs";
import { harnessChoices, harnessProfile } from "./harness-profile.mjs";
import { createShortTexts, ShortTextFailure } from "./short-texts.mjs";
import { keptModelCatalog } from "./turn-submit.mjs";
import { nativeProviderTurn as sharedNativeProviderTurn } from "./native-provider-turn.mjs";
import { nativeDefaultModel } from "./native-configuration.mjs";
import { CodexAppServerClient } from "./codex-app-server-client.mjs";
import { codexAppServerToken, codexUpstreamToken } from "./codex-app-server-auth.mjs";
import { extendConnectAttemptTimeout } from "./connect-attempt-timeout.mjs";
import { listLicenses, licenseDetail } from "./license-service.mjs";
import { WorktreeCleanupService } from "./worktree-cleanup.mjs";
import { StorageCleanupService } from "./storage-cleanup-service.mjs";
import { Jobs, answerJobs } from "./jobs.mjs";
import { startStorageJob } from "./storage-jobs.mjs";
import { createHarnessAutoUpdates } from "./harness-auto-updates.mjs";
import { createHarnessJobs } from "./harness-jobs.mjs";
import { answerSignIn, createHarnessSignIn } from "./harness-sign-in.mjs";
import { HARNESS_MODELS, modelsToCome } from "./harness-releases.mjs";
import { ThreadDatabase } from "./thread-database.mjs";
import { ensureDocumentText, extractedDocumentText } from "./document-text.mjs";
import { sweepAutoPullProjects } from "./auto-pull-service.mjs";
import { CloneJobService } from "./clone-job-service.mjs";
import { codexDefaultHome, planCodexHomes, prepareCodexHome } from "./codex-home-layout.mjs";
import { refreshEnvironmentPath } from "./path-refresh.mjs";
import { localHomePath } from "./local-home-path.mjs";
import { boundDiagnosticText } from "./diagnostic-bounds.mjs";
import { plainTerminalStream } from "./terminal-log-text.mjs";
import { redactSecretText } from "./secret-redactor.mjs";
import { createNativeSourceControlExecutor, sourceControlEnvironmentKeys } from "./native-source-control.mjs";
import { offlineE2eClaudeCapabilities, offlineE2eDiscoveryRun, offlineE2eHarnessRun, offlineE2eSourceControlExecutor } from "./offline-e2e-host.mjs";
import { ContextEngine, createRemoteContextIo } from "./context-engine.mjs";
import { repositoryContextDeliveryPacket } from "./context-provenance.mjs";
import { RepositoryKnowledgeService } from "./repository-knowledge-service.mjs";
import { REPOSITORY_TOOL_DEFINITIONS, invokeRepositoryTool, parseRepositoryToolArguments, repositoryDynamicToolNamespace, repositoryToolHandlers } from "./repository-tool-catalog.mjs";
import { EventJournal, NOISY_METHOD } from "./event-journal.mjs";
import { enrichGoal, goalAdditionalContext, goalBudgetGate, normalizeGoal } from "./goal-state.mjs";
import { createAutomations } from "./automations.mjs";
import { codexStartingModel, withConfiguredCodexServiceTier } from "./codex-model-catalog.mjs";
import { codexModelOptions } from "./codex-model-options.mjs";
import { codexGoalObjectiveTooLong, codexGoalRecord, codexGoalSetParams, codexGoalStatus } from "./codex-goal.mjs";
import { recordCodexBudgetEvidence, recordCodexChildAgentEvidence } from "./codex-budget-evidence.mjs";
import { recordCodexRecoveryItemEvidence, staleCodexRecoveryState } from "./codex-recovery-evidence.mjs";
import { CARRY_ON_PROMPT, CARRY_ON_TRIGGER, RESTART_CONTINUATION_PROMPT, recentContinuations } from "./restart-continuation.mjs";
import { codexAppServerExitText, codexHookStopText, codexMcpStartFailureText, codexStopReason } from "./codex-stop-reason.mjs";
import { withCodexContextPieces } from "./codex-additional-context.mjs";
import { createCodexTurnUsage } from "./codex-turn-usage.mjs";
import { partsOf } from "./turn-cost.mjs";
import { codexThreadSettings } from "./codex-messages.mjs";
import { continuityAdditionalContext, continuitySnapshot, normalizeContinuityNotes } from "./continuity-state.mjs";
import { verificationRepairAttempt, verificationRepairChainState, verificationRepairContext, verificationRepairPrompt, verificationRepairState } from "./verification-repair.mjs";
import { collectVerificationEvidence } from "./verification-evidence-collector.mjs";
import { runAutomaticVerificationEvidence } from "./verification-auto-runner.mjs";
import { mergeVerificationEvidence } from "./verification-loop.mjs";
import { verificationCheckTurnReading, verificationContinuationAttempt, verificationContinuationChainState, verificationContinuationContext, verificationContinuationPrompt, verificationContinuationRefusal, verificationContinuationState } from "./verification-continuation.mjs";
import { verificationAutomationAttempt, verificationAutomationChainState } from "./verification-automation.mjs";
import { normalizeBrowserVerificationReceipt } from "./browser-verification-evidence.mjs";
import { delegationContextValue, delegationGoalPatch, delegationPolicies } from "./delegation-state.mjs";
import { executeDelegation } from "./delegation-executor.mjs";
import { cleanupDelegationWorktree, createDelegationWorktree } from "./delegation-worktree.mjs";
import { CODEX_TOOL_CALL_ALLOWED_ONCE, codexApprovalPolicyName, codexFileChanges, createCodexRequestForms, isCodexToolCallApproval, POLICY_ALLOW, resolveCodexApprovalByPolicy, withCodexAuto, withCodexFullAccessPolicy, withCodexReviewer, withCodexSupervision, workspaceFilePath } from "./codex-policy-adapter.mjs";
import { codexErrorAnswer } from "./codex-errors.mjs";
import { claudeLimits, codexAccessLimits, readClaudeSettings } from "./access-limits.mjs";
import { allowsSession, approvalThreadId, createCodexSessionApprovals, sessionApprovalKind, sessionApprovalResult } from "./codex-session-approvals.mjs";
import { CODEX_GOAL_CONTINUATION_GRACE_MS, createCodexGoalContinuations } from "./codex-goal-continuation.mjs";
import { codexMessageAsTyped } from "./codex-goal-start.mjs";
import { resolveRecipeExecution } from "./recipes.mjs";
import { runProjectHooks, verificationHookSteps } from "./project-hooks.mjs";
import { buildRuntimeEnvironment, withPlacedHomeFolders } from "./runtime-environment.mjs";
import { runtimeInstructions } from "./runtime-instructions.mjs";
import { generateTextWithHarness, HARNESS_TEXT_TIMEOUT_MS } from "./harness-text-generation.mjs";
import { conventionalSubject, gitTextStyleNote } from "./git-text-style.mjs";
import { createLocalRequestGuard, refuseRequest, refuseUpgrade, uiDevServerOrigins } from "./local-request-guard.mjs";

const TREBELL_VERSION = await readFile(join(packageRoot,"package.json"),"utf8")
  .then(text=>String(JSON.parse(text).version||"0.0.0"))
  .catch(()=>"0.0.0");
import {
  gitInfo, cloneRepository, initializeRepository, createBranch, switchBranch, commitAll, fetchRepo, pullRepo, pushRepo,
  safeAutoPull, createWorktree, removeWorktree,
} from "./git-service.mjs";
import {
  sourceControlDiagnostics, listPullRequests, createPullRequest, pullRequestDetail,
  editPullRequest, editPullRequestComment, approvePullRequestWorkflows, revertPullRequest,
  commentOnPullRequest, reviewPullRequest, mergePullRequest, updatePullRequestBranch,
  rebasePullRequestStack,
  checkoutPullRequest, requestPullRequestReviewer, publishRepository, getPullRequestFilesViewed, setPullRequestFilesViewed,
  sourceControlGitAction, sourceControlGitInfo, sourceControlPullRequestTemplate, sourceControlRecentCommitSubjects, sourceControlRepositoryIdentity, sourceControlReviewRangeContext, withSourceControlExecutor,
} from "./source-control-service.mjs";
import { prViewedKey, updateViewedRecord, viewedStates } from "./pr-viewed-state.mjs";
import { buildPullRequestLink, linkedPullRequestTerminalStatus, normalizePullRequestIdentity, parsePullRequestUrl, pullRequestForBranch, pullRequestIdentityKey } from "./pr-link-utils.mjs";
import { branchReviewEvery, createBackgroundChecks, linkedPullRequestsDue } from "./background-checks.mjs";
import { createBranchPullRequestSweep } from "./branch-pull-request-sweep.mjs";
import { commitSubjectIn } from "./commit-subject.mjs";
import { CODEX_SOCKET_FEATURES, answerHello } from "./window-hello.mjs";
import { createCodexFeedStatus } from "./codex-feed-status.mjs";

const MIME = {
  ".html":"text/html; charset=utf-8",
  ".htm":"text/html; charset=utf-8",
  ".js":"text/javascript; charset=utf-8",
  ".css":"text/css; charset=utf-8",
  ".json":"application/json; charset=utf-8",
  ".svg":"image/svg+xml",
  ".png":"image/png",
  ".jpg":"image/jpeg",
  ".jpeg":"image/jpeg",
  ".gif":"image/gif",
  ".webp":"image/webp",
  ".bmp":"image/bmp",
  ".pdf":"application/pdf",
  ".mp3":"audio/mpeg",
  ".wav":"audio/wav",
  ".m4a":"audio/mp4",
  ".ogg":"audio/ogg",
  ".flac":"audio/flac",
  ".mp4":"video/mp4",
  ".webm":"video/webm",
  ".mov":"video/quicktime",
  ".md":"text/markdown; charset=utf-8",
  ".csv":"text/csv; charset=utf-8",
  ".tsv":"text/tab-separated-values; charset=utf-8",
  ".ico":"image/x-icon",
  // A UI's build may hold WebAssembly and fonts. A browser compiles a module while it streams in only when it is served as
  // application/wasm, and a font is named by its registered type rather than as unknown bytes.
  ".wasm":"application/wasm",
  ".woff2":"font/woff2",
  ".woff":"font/woff",
  ".ttf":"font/ttf",
};

// Vite names every file under assets/ by its content hash, so the browser keeps it for good. The rest (index.html, which names those
// files, and the icon) is checked on every load and answered 304 while its size and modification time are unchanged.
async function sendUiFile(req,res,{dist,file,info}){
  const headers={"content-type":MIME[extname(file)]||"application/octet-stream"};
  if(file.startsWith(join(dist,"assets")+sep))headers["cache-control"]="public, max-age=31536000, immutable";
  else{
    headers["cache-control"]="no-cache";headers.etag=`W/"${info.size.toString(16)}-${Math.trunc(info.mtimeMs).toString(16)}"`;
    const tag=headers.etag.slice(2);
    if(String(req.headers?.["if-none-match"]||"").split(",").some(value=>{const item=value.trim();return item==="*"||item.replace(/^W\//,"")===tag})){res.writeHead(304,{"cache-control":headers["cache-control"],etag:headers.etag});return res.end()}
  }
  const body=await readFile(file);
  res.writeHead(200,headers);
  return res.end(body);
}

// Answers an address of a built UI from its folder (dist), given as a path within that folder: the file there, a folder's index.html,
// and for any other address (a route the page draws itself, or an asset of an earlier build) the UI's own index.html. The path is
// normalized first, so no '..' leaves the folder, and a file outside it is refused all the same. notBuilt answers when the folder has
// no index.html. The classic UI and the new one at /next/ are both served so.
async function sendUiDist(req,res,{dist,path,notBuilt}){
  path=normalize(path==="/" ? "/index.html" : path).replace(/^([.][.][/\\])+/, "");
  let file=resolve(dist,`.${path}`);
  if(!file.startsWith(dist)) return json(res,403,{error:"forbidden"});
  try{
    let info=await stat(file);
    if(info.isDirectory()){file=join(file,"index.html");info=await stat(file)}
    return await sendUiFile(req,res,{dist,file,info});
  }catch{
    try{
      const index=join(dist,"index.html");
      return await sendUiFile(req,res,{dist,file:index,info:await stat(index)});
    }catch{
      return notBuilt();
    }
  }
}

// /next/ while the new UI is not built: a short plain page that says so to the person who opens it, where the classic UI's page would
// draw its own screens at the new UI's address. The browser never keeps it, so the new UI shows once it is built.
function sendNextUiNotBuilt(res){
  const body=Buffer.from("Trebell Code's new UI is not built. The classic UI is at /.\n");
  res.writeHead(404,{"content-type":"text/plain; charset=utf-8","content-length":String(body.length),"cache-control":"no-store","x-content-type-options":"nosniff"});
  res.end(body);
}

function loopbackHttpUrl(input){
  const value=input instanceof URL?input:new URL(typeof input==="string"?input:String(input?.url||""));
  const host=String(value.hostname||"").toLowerCase();
  return ["http:","https:"].includes(value.protocol)&&["127.0.0.1","localhost","::1","[::1]","0.0.0.0"].includes(host);
}
export function offlineE2eFetch(fetchImpl=globalThis.fetch){
  return async(input,options)=>{
    let allowed=false,display="unknown";
    try{
      const value=input instanceof URL?input:new URL(typeof input==="string"?input:String(input?.url||""));
      display=value.origin;allowed=loopbackHttpUrl(value);
    }catch{}
    if(!allowed)throw new Error("Offline browser E2E blocked external network request: "+display);
    return fetchImpl(input,options);
  };
}

const json = (res,status,body) => {
  const data=Buffer.from(JSON.stringify(body));
  res.writeHead(status,{"content-type":"application/json; charset=utf-8","content-length":String(data.length),"cache-control":"no-store"});
  res.end(data);
};

async function readJsonBody(req,maxBytes=2*1024*1024){
  let body="";
  for await (const chunk of req){
    body+=chunk;
    if(Buffer.byteLength(body,"utf8")>maxBytes) throw new Error("request_too_large");
  }
  if(!body) return {};
  try{return JSON.parse(body)}catch{throw new Error("invalid_json")}
}

// An uploaded file's stored name: characters outside [a-zA-Z0-9._-] become "_", and a name longer than 80 characters keeps
// its start and its extension.
export function safeAttachmentName(name,fallback="attachment.bin"){
  const safe=String(name||fallback).replace(/[^a-zA-Z0-9._-]/g,"_");
  if(safe.length<=80)return safe;
  const dot=safe.lastIndexOf(".");
  const extension=dot>0&&safe.length-dot<=12?safe.slice(dot):"";
  return safe.slice(0,80-extension.length)+extension;
}
export function requestAbortController(req,res){
  const controller=new AbortController();
  const abort=()=>{
    if(controller.signal.aborted)return;
    const error=new Error("Client disconnected before the request completed.");error.name="AbortError";controller.abort(error);
  };
  const onRequestAborted=()=>abort(),onResponseClosed=()=>{if(!res?.writableEnded)abort()};
  req?.once?.("aborted",onRequestAborted);res?.once?.("close",onResponseClosed);
  return {
    controller,signal:controller.signal,
    dispose(){req?.off?.("aborted",onRequestAborted);res?.off?.("close",onResponseClosed)},
  };
}

function parseArgs(argv){
  const out={port:Number(process.env.PORT||process.env.TREBELL_GUI_PORT||3210),appPort:Number(process.env.TREBELL_APP_SERVER_PORT)||null,host:process.env.TREBELL_GUI_HOST||"127.0.0.1",open:false,mock:process.env.TREBELL_GUI_MOCK==="1"};
  for(let i=0;i<argv.length;i++){
    if(argv[i]==="--port") out.port=Number(argv[++i]);
    else if(argv[i]==="--app-port") out.appPort=Number(argv[++i])||null;
    else if(argv[i]==="--open") out.open=true;
    else if(argv[i]==="--mock") out.mock=true;
  }
  return out;
}

function openBrowser(url){
  const command=process.platform==="win32"
    ? ["cmd",["/c","start","",url]]
    : process.platform==="darwin"
      ? ["open",[url]]
      : ["xdg-open",[url]];
  const child=spawn(command[0],command[1],{detached:true,stdio:"ignore"});
  child.unref();
}

// A child killed by a signal (a crash by SIGSEGV or SIGABRT, the OOM killer, kill()) has ended with exitCode still null: its
// signalCode says so.
function childEnded(child){return Boolean(child&&(child.exitCode!==null||child.signalCode!==null))}
async function waitForChildExit(child,timeoutMs=3000){
  if(!child || childEnded(child)) return;
  await Promise.race([
    new Promise(resolve=>{
      const done=()=>resolve();
      child.once("exit",done);
      child.once("close",done);
    }),
    new Promise(resolve=>setTimeout(resolve,timeoutMs)),
  ]);
}

// Whether a local port is free to listen on. An explicitly configured app-server port another program holds would only reach that program.
async function tcpPortFree(port){
  const server=createTcpServer();
  const free=await new Promise(resolve=>server.once("error",()=>resolve(false)).listen(port,"127.0.0.1",()=>resolve(true)));
  if(free)await new Promise(resolve=>server.close(resolve));
  return free;
}
async function freeTcpPort(){
  const server=createTcpServer();
  await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
  const address=server.address();const port=typeof address==="object"&&address?address.port:0;
  await new Promise(resolve=>server.close(resolve));
  if(!port)throw new Error("Could not reserve a Codex app-server port");
  return port;
}

async function stopChildProcess(child){
  if(!child || childEnded(child)) return;
  const pid=child.pid;
  try{
    if(process.platform==="win32" && pid){
      await new Promise(resolve=>{
        const killer=spawn("taskkill",["/PID",String(pid),"/T","/F"],{windowsHide:true,stdio:"ignore"});
        killer.once("exit",resolve);
        killer.once("error",resolve);
        setTimeout(resolve,3000);
      });
      await waitForChildExit(child,3000);
    }else{
      child.kill("SIGTERM");
      await waitForChildExit(child,1500);
      if(!childEnded(child)){
        child.kill("SIGKILL");
        await waitForChildExit(child,1500);
      }
    }
  }catch{}
  try{child.stdout?.destroy();}catch{}
  try{child.stderr?.destroy();}catch{}
}

// "OpenAI API" -> "OpenAI API key", "Anthropic" -> "Anthropic API key".
export function apiKeyLabel(providerName){
  const name=String(providerName||"Provider").trim();
  return /\bAPI$/i.test(name)?name+" key":name+" API key";
}
// The app-server's home variables are placed as the profile's other processes get them (AgentRuntimeManager childEnv): with no home set
// in Settings, a CODEX_HOME of ~/... in the profile's own variables or in Trebell's is the folder under the home folder that Trebell
// plans the profile's homes in, checks its sign-in in and signs it in to, not a folder named ~ beside wherever Codex runs.
export function codexAppServerEnvironment({env=process.env,runtimeInstance=null,runtimeHome=null,platform=process.platform}={}){
  return {
    ...withPlacedHomeFolders(buildRuntimeEnvironment("codex",{
      parent:env,
      approved:runtimeInstance?.approvedEnvironmentKeys,
      overrides:runtimeInstance?.environment,
      platform,
    }),{platform}),
    ...(runtimeHome?{CODEX_HOME:runtimeHome}:{}),
  };
}

// The Codex homes a local app-server for a runtime profile runs on (codex-home-layout.mjs).
function codexHomeConfig(runtimeInstance,env){
  return {homePath:runtimeInstance?.homePath?.trim()||null,shadowHomePath:runtimeInstance?.shadowHomePath?.trim()||null,defaultHome:codexDefaultHome({environment:runtimeInstance?.environment,parent:env})};
}

// homeConfig: the homes the profile's app-server runs in (AgentRuntimeManager.codexHomeConfig: a profile on an API key runs in a home
// of Trebell's own), and beforeSpawn what runs once they are made, before Codex starts (its sign-in there with the key).
async function startAppServer({appPort,env=process.env,mock=false,environments=null,environmentId=null,runtimeInstance=null,runtimeEnvironmentNames=null,command:runtimeCommand=null,homeConfig=null,beforeSpawn=null}){
  if(mock) return { child:null, logs:[], targetUrl:null, readyUrl:null, environment:null, appPort, runtimeInstanceId:runtimeInstance?.id||"codex-default" };
  if(environmentId&&environments){
    const profile=environments.get(environmentId);
    if(profile&&profile.type!=="local"){
      try{
        const remote=await startRemoteAppServer({
          environments,
          environmentId,
          appPort,
          runtimeInstance,
          runtimeEnvironmentNames,
          hostEnvironment:env,
          debug:env.TREBELL_GUI_DEBUG==="1",
        });
        return {...remote,appPort,runtimeInstanceId:runtimeInstance?.id||"codex-default"};
      }catch(error){
        const text=redactSecretText((error?.stack||error?.message||String(error))+"\n",{environment:{...env,...(runtimeInstance?.environment||{})}});
        return {
          child:null,
          logs:[{at:Date.now(),stream:"environment",text:boundDiagnosticText(text)}],
          targetUrl:`ws://127.0.0.1:${appPort}`,
          readyUrl:null,
          environment:{id:profile.id,name:profile.name,type:profile.type},
          appPort,
          runtimeInstanceId:runtimeInstance?.id||"codex-default",
          error:redactSecretText(error instanceof Error?error.message:String(error),{environment:{...env,...(runtimeInstance?.environment||{})}}),
        };
      }
    }
  }
  // The same Codex the status probe checked (AgentRuntimeManager.executable): the profile binary, else the user's installed CLI.
  const command=runtimeCommand||runtimeInstance?.binaryPath?.trim()||codexBin(env);
  const homes=await prepareCodexHome(homeConfig||codexHomeConfig(runtimeInstance,env));
  const runtimeHome=homes.effectiveHomePath||null;
  if(runtimeHome)await mkdir(runtimeHome,{recursive:true});
  await beforeSpawn?.();
  const runtimeEnv=codexAppServerEnvironment({env,runtimeInstance,runtimeHome});
  // Only Trebell's own clients can drive the app-server: they send its token (codex-app-server-auth.mjs).
  const shell=process.platform==="win32" && !command.toLowerCase().endsWith(".exe"),auth=await codexAppServerToken({env,quote:shell});
  const args=["app-server","--listen",`ws://127.0.0.1:${appPort}`,...auth.args];
  const logs=[];
  const plain={stdout:plainTerminalStream(),stderr:plainTerminalStream()};
  const pushLog=(chunk,stream)=>{
    // The Diagnostics runtime log is a page, not a terminal: the app-server's colour and cursor codes are dropped first, each
    // stream read on its own so a code that two chunks share leaves nothing behind (a chunk holding only its start adds no line).
    const line=boundDiagnosticText(redactSecretText(plain[stream](chunk),{environment:runtimeEnv}));
    if(!line)return;
    logs.push({at:Date.now(),stream,text:line});
    if(logs.length>250) logs.splice(0,logs.length-250);
    if(env.TREBELL_GUI_DEBUG==="1") (stream==="stderr"?process.stderr:process.stdout).write(line);
  };
  const child=spawn(command,args,{
    cwd:process.cwd(),
    env:runtimeEnv,
    windowsHide:true,
    shell,
    stdio:["ignore","pipe","pipe"],
  });
  child.stdout?.on("data",chunk=>pushLog(chunk,"stdout"));
  child.stderr?.on("data",chunk=>pushLog(chunk,"stderr"));
  child.on("error",error=>{pushLog(error.stack||error.message,"stderr");void auth.release()});
  child.on("exit",(code,signal)=>{pushLog(`app-server exited code=${code} signal=${signal}\n`,"stderr");void auth.release()});
  return { child, logs, targetUrl:`ws://127.0.0.1:${appPort}`, readyUrl:`http://127.0.0.1:${appPort}/readyz`, environment:null, appPort, runtimeInstanceId:runtimeInstance?.id||"codex-default",runtimeHome,sharedRuntimeHome:homes.sharedHomePath,continuationKey:homes.continuationKey,wsToken:auth.token };
}

// Why an app-server did not become ready: once it has exited, what it wrote of why (codexStopReason: codex says why it could not listen).
export function appServerStartError(server,name){
  const child=server?.child,exited=Boolean(child&&(child.exitCode!==null||child.signalCode!==null));
  if(!exited)return `Codex app-server profile '${name}' did not become ready`;
  const lines=(server.logs||[]).filter(entry=>entry.stream==="stderr").map(entry=>String(entry.text||"")).join("").split(/\r?\n/).map(line=>line.trim()).filter(line=>line&&!/^app-server exited /.test(line)&&!/^WARNING:/.test(line));
  // A Codex from before --ws-auth stops on the argument, and its last line only says to try --help. One a WSL or SSH host runs (its
  // token as --ws-token-sha256, environment-app-server.mjs) is named with that environment, where it is to be updated.
  const flag=lines.map(line=>/unexpected argument '(--ws-auth|--ws-token-sha256)'/.exec(line)?.[1]).find(Boolean),remote=server.environment;
  if(flag)return `Codex app-server profile '${name}' exited before it was ready${remote?` in the ${remote.type==="wsl"?"WSL":"SSH"} environment '${remote.name}'`:""}: this Codex has no ${flag}, which Trebell Code starts each Codex app-server with so that only Trebell Code can connect to it. Update Codex${remote?` in '${remote.name}'`:""} (npm install -g @openai/codex), then try again.`;
  const said=codexStopReason(server.logs)||"";
  return `Codex app-server profile '${name}' exited before it was ready`+(said?": "+said:"");
}

async function appServerReady(instance,appPort){
  if(instance?.readyUrl){
    try{
      const response=await fetch(instance.readyUrl,{signal:AbortSignal.timeout(1200)});
      return response.ok;
    }catch{return false}
  }
  return instance?.child ? await probeCodexReady(instance?.appPort||appPort) : false;
}

const APP_SERVER_READY_MS=15_000;
async function waitForAppServer(instance,appPort,timeoutMs=APP_SERVER_READY_MS){
  if(!instance?.readyUrl) return instance?.child ? await waitForCodexReady(instance?.appPort||appPort,timeoutMs).catch(()=>false) : false;
  const started=Date.now();
  while(Date.now()-started<timeoutMs){
    if(await appServerReady(instance,appPort))return true;
    // A server whose process has exited never becomes ready, so a stop during its boot ends the wait too.
    if(instance.child&&(instance.child.exitCode!==null||instance.child.signalCode!==null))return false;
    await new Promise(resolve=>setTimeout(resolve,180));
  }
  return false;
}

async function stopAppServer(instance){
  // Stopped on purpose: its exit is no death (noteCodexAppServerExit).
  if(instance)instance.stopping=true;
  await stopChildProcess(instance?.child);
  try{await instance?.close?.()}catch{}
  // A local codex can still hold its port a moment after the process Trebell started has ended (on Windows that is codex's shell
  // wrapper, which exits first): the stop ends once the port is free, or after 3 s, so a start on that port (the configured catalog
  // port, after a restart or an environment switch) is not refused as held by another program.
  const port=Number(instance?.appPort);
  if(instance?.child&&!instance.environment&&port>0)for(const started=Date.now();!await tcpPortFree(port)&&Date.now()-started<3000;)await new Promise(resolve=>setTimeout(resolve,25));
}

function knownModelProvider(providerId){
  return Object.prototype.hasOwnProperty.call(MODEL_PROVIDERS,String(providerId||"").trim().toLowerCase());
}

// Whether a Codex turn's error is a usage or rate limit, as the window's codexErrorNotice reads it: the variant Codex names it by
// (usageLimitExceeded, rateLimitExceeded), or retries that ran out on HTTP 429.
function codexUsageLimitError(error){
  const info=error?.codexErrorInfo,variant=typeof info==="string"?info:info&&typeof info==="object"?Object.keys(info)[0]:null;
  return variant==="usageLimitExceeded"||variant==="rateLimitExceeded"||info?.responseTooManyFailedAttempts?.httpStatusCode===429;
}
// The notifications of Codex at work on a turn (its items, their deltas and output, the turn's plan and diff), unlike those about the
// thread or its usage: the first after a retry ends the retry watch (watchCodexRetry). An item of the person's own message (a steer)
// is no work of Codex's.
const CODEX_TURN_WORK=/^(?:item\/|turn\/(?:plan|diff)\/)/;
// The Codex requests that wait on the person: its approvals, a question and a form. A call of Trebell's tools that Codex asks for
// (item/tool/call), which the window or the server runs, is a call of the turn's, not a wait of the person's.
const codexAsksPerson=method=>/\/requestApproval$/.test(String(method||""))||["applyPatchApproval","execCommandApproval","item/tool/requestUserInput","mcpServer/elicitation/request"].includes(method);
// The Codex requests that start a turn in their thread: a restore of the thread's files waits for none of them, and refuses while one
// is on its way.
const CODEX_TURN_START_METHODS=new Set(["turn/start","review/start","thread/compact/start","thread/queue/start"]);
// Requests the server answers by starting the thread's next turn itself (its own turn/start to Codex): verification's next step and
// its repair. Edit from here counts them as turn starts.
const CODEX_SERVER_TURN_METHODS=new Set(["thread/verification/continue","thread/verification/repair"]);
const startsCodexTurn=method=>CODEX_TURN_START_METHODS.has(method)||CODEX_SERVER_TURN_METHODS.has(method);

const MOCK_DEFAULT_MODEL="test/coding-fast";
const ANTIGRAVITY_SIGNING_IN="Antigravity is already signing in, which can take up to 5 minutes. Finish it in the browser page Antigravity opened, or try again once that sign-in has ended.";
function fakeModels(provider=DEFAULT_MODEL_PROVIDER){
  if(provider==="agentrouter") return ["gpt-5.6-sol","gpt-6-astra","claude-opus-4-8","claude-opus-5","deepseek-v4-flash"];
  if(provider==="justworker") return ["claude-opus-4-8"];
  if(provider==="hcnsec") return ["glm-5.3"];
  if(provider==="vyceai") return ["claude-sonnet-4-6","gpt-astra","deepseek-v4.1","auto"];
  if(provider==="xai") return ["grok-4.7","grok-4.6"];
  if(provider==="meta") return ["muse-spark-1.3","muse-wonder-1.0"];
  return [MOCK_DEFAULT_MODEL,"test/coding-large"];
}
function fakeDefaultModel(provider=DEFAULT_MODEL_PROVIDER){
  return fakeModels(provider).includes(MOCK_DEFAULT_MODEL)?MOCK_DEFAULT_MODEL:null;
}

// A byte count for the Runtime tab, e.g. "28.0 GB" or "2.26 TB".
export function formatByteSize(bytes){
  const value=Number(bytes);
  if(!Number.isFinite(value)||value<0)return "\u2014";
  const units=["B","KB","MB","GB","TB","PB"];let size=value,unit=0;
  while(size>=1024&&unit<units.length-1){size/=1024;unit++}
  return (unit===0?String(Math.round(size)):size>=100?size.toFixed(0):size>=10?size.toFixed(1):size.toFixed(2))+" "+units[unit];
}
// Whether local Codex history can be imported now, and if not, why: the harness or environment choice, or no local Codex
// app-server to fork the sessions into (the mock server runs none; one bound to a remote environment is not local).
export function codexHistoryImportStatus({runtime,activeEnvironmentId=null,appServer=null}={}){
  const choice="Codex imports need the Codex harness on Local machine.";
  if(runtime!=="codex")return {available:false,reason:"harness",message:choice};
  if(activeEnvironmentId)return {available:false,reason:"environment",message:choice};
  if(!appServer?.targetUrl||appServer.environment)return {available:false,reason:"app-server",message:"Codex imports need a local Codex app-server, and none is reachable."};
  return {available:true,reason:null,message:null};
}
function statsSnapshot(){
  const load=cpus().length ? Math.min(100,Math.round((requireLoad()/cpus().length)*100)) : 0;
  const usedMem=Math.max(0,totalmem()-freemem());
  let disk="\u2014";
  try{
    const fs=statfsSync(tmpdir());
    const used=(fs.blocks-fs.bfree)*fs.bsize;
    disk=formatByteSize(used);
  }catch{}
  return {
    cpu:`${load}%`,
    memory:formatByteSize(usedMem),
    disk,
    network:"Local",
  };
}
function requireLoad(){
  try{
    if(process.env.TREBELL_TEST_LOAD) return Number(process.env.TREBELL_TEST_LOAD) || 0;
    return process.platform==="win32" ? 0 : (loadavg()[0] || 0);
  }catch{return 0}
}

const COMMON_PREVIEW_PORTS=[3000,3001,4173,4200,4321,5000,5173,5174,8000,8080,8081,8787,8888];

async function discoverPreviewServers(){
  const checks=COMMON_PREVIEW_PORTS.map(async port=>{
    const url=`http://127.0.0.1:${port}/`;
    try{
      const response=await fetch(url,{redirect:"manual",signal:AbortSignal.timeout(650)});
      const contentType=String(response.headers.get("content-type")||"").toLowerCase();
      return {
        host:"localhost",
        port,
        url:`http://localhost:${port}`,
        status:response.status,
        contentType:contentType.split(";")[0]||null,
        web:contentType.includes("text/html")||contentType.includes("application/xhtml+xml")||response.status<500,
      };
    }catch{return null}
  });
  return (await Promise.all(checks)).filter(Boolean).filter(item=>item.web).sort((a,b)=>a.port-b.port);
}

function parseJsonc(text){
  const source=String(text||"");
  let clean="",inString=false,escaped=false,lineComment=false,blockComment=false;
  for(let i=0;i<source.length;i++){
    const ch=source[i],next=source[i+1];
    if(lineComment){if(ch==="\n"){lineComment=false;clean+=ch}continue}
    if(blockComment){if(ch==="*"&&next==="/"){blockComment=false;i++}continue}
    if(inString){
      clean+=ch;
      if(escaped)escaped=false;
      else if(ch==="\\")escaped=true;
      else if(ch==='"')inString=false;
      continue;
    }
    if(ch==='"'){inString=true;clean+=ch;continue}
    if(ch==="/"&&next==="/"){lineComment=true;i++;continue}
    if(ch==="/"&&next==="*"){blockComment=true;i++;continue}
    clean+=ch;
  }
  clean=clean.replace(/,\s*([}\]])/g,"$1");
  return JSON.parse(clean);
}

async function readOptionalJson(path,{jsonc=false}={}){
  try{
    const raw=await readFile(path,"utf8");
    return jsonc?parseJsonc(raw):JSON.parse(raw);
  }catch{return null}
}

// The shell and arguments that run a command as written. cmd.exe takes the command line whole, quoted once as Node's own shell option
// does: passed as one argument, its double quotes would be escaped with backslashes (the MSVCRT rule), which cmd.exe does not undo.
// On Windows the arguments are that command line as a string, which node-pty uses as is and spawn takes with windowsVerbatimArguments.
function commandShellSpec(command,env=process.env){
  if(process.platform==="win32")return {shell:env.COMSPEC||"cmd.exe",args:`/d /s /c "${String(command||"")}"`};
  const shell=env.SHELL||"/bin/bash";
  return {shell,args:["-lc",String(command||"")]};
}

async function runLocalHookCommand(command,{cwd=null,env=process.env,timeoutMs=30000}={}){
  const spec=commandShellSpec(command,env),startedAt=Date.now(),limit=Math.max(1000,Math.min(300000,Number(timeoutMs)||30000));
  return new Promise((resolveRun,reject)=>{
    let settled=false,timedOut=false;const child=spawn(spec.shell,[spec.args].flat(),{cwd:cwd||undefined,env,windowsHide:true,windowsVerbatimArguments:true,stdio:["ignore","pipe","pipe"]});
    child.stdout?.on("data",()=>{});child.stderr?.on("data",()=>{});
    const timer=setTimeout(()=>{timedOut=true;void stopChildProcess(child)},limit);
    const finish=(error,code=null)=>{if(settled)return;settled=true;clearTimeout(timer);if(error)reject(error);else resolveRun({exitCode:code??1,timedOut,durationMs:Date.now()-startedAt})};
    child.once("error",error=>finish(error));child.once("close",code=>finish(null,code));
  });
}

async function projectActionSuggestions(projectPath){
  const root=resolve(projectPath);
  const [projectFile,pkg,pnpmLock,yarnLock,bunLock,bunLockb]=await Promise.all([
    readOptionalJson(join(root,"trebell.json"),{jsonc:true}),
    readOptionalJson(join(root,"package.json")),
    stat(join(root,"pnpm-lock.yaml")).then(()=>true).catch(()=>false),
    stat(join(root,"yarn.lock")).then(()=>true).catch(()=>false),
    stat(join(root,"bun.lock")).then(()=>true).catch(()=>false),
    stat(join(root,"bun.lockb")).then(()=>true).catch(()=>false),
  ]);
  // trebell.json's own words (actions[] with label, run, preview, openPreview and onNewWorktree "wait" or "start"; workspace;
  // submodules "all", "first-level" or "none"), read into the saved action and setting values the Projects page keeps.
  const fileScripts=Array.isArray(projectFile?.actions)?projectFile.actions.slice(0,50).map((action,index)=>({
    id:`file-${index}-${String(action?.label||"action").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,32)}`,
    source:"trebell.json",
    name:String(action?.label||`Action ${index+1}`).trim().slice(0,80),
    command:String(action?.run||"").trim().slice(0,8000),
    previewUrl:action?.preview?String(action.preview).trim().slice(0,1000):null,
    autoOpenPreview:action?.openPreview===true,
    runOnWorktreeCreate:action?.onNewWorktree==="wait"||action?.onNewWorktree==="start",
    waitForSetup:action?.onNewWorktree==="wait",
  })).filter(script=>script.command):[];
  const fileWorkspace=new Map([["worktree","worktree"],["current","current"]]).get(projectFile?.workspace)??null;
  const fileSubmodules=new Map([["all","recursive"],["first-level","top-level"],["none","none"]]).get(projectFile?.submodules)??null;
  const packageManager=pnpmLock?"pnpm":(yarnLock?"yarn":((bunLock||bunLockb)?"bun":"npm"));
  const packageScripts=Object.entries(pkg?.scripts||{}).slice(0,80).map(([name,command])=>({
    id:`package-${name}`,
    source:"package.json",
    name,
    command:packageManager==="yarn"?`yarn ${name}`:`${packageManager} run ${name}`,
    declaredCommand:String(command||""),
    previewUrl:null,
    autoOpenPreview:false,
    runOnWorktreeCreate:false,
    waitForSetup:false,
  }));
  return {
    // actions: how many actions it gave, so the Projects page can say when the file is there but gives nothing this release reads.
    projectFile:{present:Boolean(projectFile),workspaceMode:fileWorkspace,submodules:fileSubmodules,actions:fileScripts.length},
    packageManager,
    scripts:[...fileScripts,...packageScripts],
  };
}

// appPort: the catalog Codex app-server's port, when one is configured (TREBELL_APP_SERVER_PORT or --app-port). By default every start
// takes a free port, so a program on a fixed one (another Trebell, an app-server a crash left behind) never keeps Codex from starting.
// Where Claude Code keeps its own record of each session, as Settings' runtime log names it: where it runs, so here in its config
// folder, and in a WSL or SSH environment in that environment's own home (or the profile's folder, as written for it there).
export function claudeSessionsPlace({homePath=null,configDir=null,environment=null}={}){
  const remote=environment&&environment.type!=="local"?environment:null,home=String(homePath||(remote?"":configDir)||"").trim();
  return remote?`${home?home.replace(/[\\/]+$/,"")+"/projects":"~/.claude/projects"} in ${remote.name}`:join(home||join(homedir(),".claude"),"projects");
}
// harnessRun: the process runner of the harness checks (AgentRuntimeManager's runFn), which a test gives to count what they start.
// harnessSignInTimes: how long a sign-in inside the app may take (harness-sign-in.mjs), which a test makes short.
// pathRefresh: Settings' own listing of the harnesses reads PATH again where installers write it (path-refresh.mjs), in env itself: the
// desktop app's server, whose env is its own process's, asks for it; a mock or offline server never reads the machine's.
// stopConfirmMs: how long a Stop waits for the stopped turn to end before it is answered as unanswered, which offers Force stop.
// retryStallMs: how long a Codex turn that announced a retry may hear nothing more of Codex's work (watchCodexRetry).
// devOrigins: the origins of pages served from elsewhere that the server answers as its own: the UI dev servers' pages (UI_DEV_ORIGINS),
// which only a server started from the source beside them answers (mainGui), or in a browser test the page of the run's own server, on
// another port. env is never read for them, so the desktop app's server, made with its process's env, answers none.
// mockAgentRelay: a mock server attaches its agent relay too, with the mock Native provider, which reaches no network. The new UI's e2e
// environment asks for it (TREBELL_GUI_MOCK_AGENT_RELAY=1, ui-next/playwright.config.mjs), as the new UI opens the agent socket on its
// own origin and, with no relay, its handshake hung until the window gave it up. The classic UI's e2e server does not ask for it.
export async function createGuiServer({port=3210,appPort=null,host="127.0.0.1",mock=false,env=process.env,fetchFn=globalThis.fetch,harnessTextGenerator=generateTextWithHarness,harnessRun=null,harnessSignInTimes={},stopConfirmMs=15_000,retryStallMs=15*60_000,busyWaitsMs=undefined,backgroundClock={},devOrigins=[],mockAgentRelay=env.TREBELL_GUI_MOCK_AGENT_RELAY==="1",pathRefresh=false}={}){
  const offlineE2E=env.TREBELL_E2E_OFFLINE==="1"||process.env.TREBELL_E2E_OFFLINE==="1";
  if(offlineE2E&&!mock)throw new Error("Offline browser E2E forbids starting a real Trebell provider or Codex app-server.");
  const fetchImpl=offlineE2E?offlineE2eFetch(fetchFn):fetchFn;
  const bootId=randomUUID();
  const dist=String(env.TREBELL_UI_DIST||"").trim()?resolve(String(env.TREBELL_UI_DIST).trim()):resolve(packageRoot,"ui","dist");
  // The new UI (ui-next) is built for /next/ and served beside the classic one; TREBELL_UI_NEXT_DIST names another build of it, as
  // TREBELL_UI_DIST does for the classic.
  const nextDist=String(env.TREBELL_UI_NEXT_DIST||"").trim()?resolve(String(env.TREBELL_UI_NEXT_DIST).trim()):resolve(packageRoot,"ui-next","dist");
  // The server keeps one sqlite connection for its state (closed in close()) instead of opening one per read or write.
  const state=new TrebellStateStore(env,{keepConnection:true});
  const checkReleases=createReleaseCheck({current:TREBELL_VERSION,fetchImpl});
  // What Trebell looks at by itself, at the person's pace, and never while they want it to rest (SETTINGS-BACKGROUND-01).
  const background=createBackgroundChecks({settings:()=>state.settings(),log:(name,error)=>says(name,error?.message||String(error)),...backgroundClock});
  // After the settings migration above: delete what retired model providers left under the Trebell home.
  removeRetiredProviderData(env,{log:message=>console.error(message)});
  const eventJournal=new EventJournal(env);
  const providers=new ProviderManager({env,fetchFn:fetchImpl});
  // A Gemini key Antigravity's own key form saved moves into Native's Gemini slot, and Antigravity starts on its API key (once).
  try{migrateHarnessSecrets({env,providers,state})}catch(error){console.error("Trebell could not move Antigravity's saved Gemini key: "+(error?.message||error))}
  // Offline E2E also runs none of the host programs that would reach the network or answer from this machine's own installs and
  // sign-ins: host discovery (ssh -V, wsl --list), the harness checks and the code-host CLIs answer from offline-e2e-host.mjs.
  const environments=new EnvironmentManager({state,env,...(offlineE2E?{discoveryRun:offlineE2eDiscoveryRun}:{})});
  // An attachment on this machine as the composer gets it back, with the file a Word, Excel or other document's text was extracted
  // to (textPath, document-text.mjs), which the composer names in a Codex message as the relay names it for every other harness,
  // Trebell Native among them, whose read tool opens the thread's attachments and their text wherever they are. extract false: only
  // the text a document has already, for a send's second check of its files, right after the first one extracted it.
  const withDocumentText=async(file,{extract=true}={})=>{const textPath=await (extract?ensureDocumentText:extractedDocumentText)(file.path,{home:trebellHome(env)});return textPath?{...file,textPath}:file};
  // A submit checks the same files as the classic route. Remote files are checked on their host. For local files the submit also
  // makes sure it can open each one, since a readable directory entry alone does not guarantee that the turn can read the file.
  async function validateAttachmentsFor(body,{checkReadable=false}={}){
    const paths=Array.isArray(body.paths)?body.paths:[],environmentId=body.environmentId||null;
    const result=await environments.validateAttachments(environmentId,paths),profile=environmentId?environments.get(environmentId):null;
    // A profile disabled during the check must not turn a remote path into a local document read.
    if(environmentId&&!profile)throw new Error("Environment profile was not found");
    if(!profile||profile.type==="local")for(const [index,file] of result.files.entries()){
      try{
        if(checkReadable){const handle=await openFile(file.path,"r");await handle.close()}
        // The classic window's second check asks for no extraction, so each send extracts only once.
        result.files[index]=await withDocumentText(file,{extract:body.extract!==false});
      }catch(error){
        if(!checkReadable)throw error;
        const path=String(paths[index]);
        throw Object.assign(error,error.code==="ENOENT"||error.code==="ENOTDIR"?{missingPaths:[path]}:{unreadablePaths:[path]});
      }
    }
    return result;
  }
  const storedActiveEnvironmentId=state.settings().activeEnvironmentId||null;
  if(storedActiveEnvironmentId&&!environments.get(storedActiveEnvironmentId))state.updateSettings({activeEnvironmentId:null});
  function requestedEnvironmentId(value,{fallback=true}={}){
    if(value===undefined||value===null)return fallback?(state.settings().activeEnvironmentId||null):null;
    const text=String(value).trim();return text||null;
  }
  function environmentPath(value,environmentId){
    const text=String(value||"").trim();if(!text)throw new Error("path is required");
    const profile=environmentId?environments.get(environmentId):null;
    if(environmentId&&!profile)throw new Error("Environment profile was not found");
    if(!profile||profile.type==="local")return resolve(text);
    if(text.startsWith("/"))return posix.normalize(text);
    return posix.normalize(posix.join(profile.cwd||"/",text));
  }
  function projectWithEnvironment(project){
    if(!project)return project;
    const profile=project.environmentId?environments.get(project.environmentId,{includeDisabled:true}):null;
    const cloneJob=project.cloneJob?{
      id:project.cloneJob.id,url:project.cloneJob.url,status:project.cloneJob.status,progress:project.cloneJob.progress,
      phase:project.cloneJob.phase,error:project.cloneJob.error||null,startedAt:project.cloneJob.startedAt,completedAt:project.cloneJob.completedAt||null,
    }:null;
    return {...project,cloneJob,environment:project.environmentId?{
      id:project.environmentId,
      name:profile?.name||"Unavailable environment",
      type:profile?.type||"unknown",
      enabled:profile?.enabled!==false,
    }:{id:null,name:"Local machine",type:"local"},effectiveSettings:state.projectSettings(project.path,project.environmentId).effective};
  }
  const agentRuntimes=new AgentRuntimeManager({state,env,environments,fetchImpl,providers,refreshPath:pathRefresh&&!mock&&!offlineE2E?refreshEnvironmentPath:null,releasesAge:()=>background.age("harnessVersions"),...(offlineE2E?{runFn:offlineE2eHarnessRun,claudeCapabilitiesCache:offlineE2eClaudeCapabilities}:{}),...(harnessRun?{runFn:harnessRun}:{}),nativeState:()=>({ready:providerReady(),provider:selectedProvider,refused:nativeRefusal()}),refusedKey:refusalOf});
  // Settings' Antigravity sign-in that runs, whichever window asked: one at a time (/api/agent-runtime-auth).
  let antigravitySignIn=null;
  const codexThreadModels=new Map();
  // The model Codex ran a turn on when it rerouted the turn to another model than the one asked for (model/rerouted), by thread and
  // turn: the turn's usage is filed under the model that ran it, which the Usage page counts and prices it by. The 500 newest are kept.
  // The threads that run at Codex's Fast (priority, or fast in an older Codex), as each turn starts and as Codex tells their settings: their
  // requests count at the price of Fast (PROVIDER-PRICE-01).
  const codexFastThreads=new Set();
  function noteCodexSpeed(threadId,tier){const id=String(threadId||"");if(!id)return;if(["priority","fast"].includes(String(tier||"").toLowerCase()))codexFastThreads.add(id);else codexFastThreads.delete(id)}
  const codexReroutedTurns=new Map(),codexTurnKey=(threadId,turnId)=>String(threadId)+"\0"+String(turnId);
  // As state: one sqlite connection for the agent threads, closed in close(). The server is the only writer of them.
  const agentThreads=new AgentThreadStore(env,{keepConnection:true});
  agentThreads.reconcileRestart({continueAfterRestart:Boolean(state.settings().continueThreadsAfterRestart)});
  for(const [threadId,meta] of Object.entries(state.listThreadMeta())){
    const recovery=meta?.restartRecovery;
    if(recovery?.runtime!=="codex"||recovery?.status!=="active"||!recovery.turnId||recovery.bootId===bootId)continue;
    state.updateThreadMeta(threadId,{restartRecovery:staleCodexRecoveryState(recovery,{continueAfterRestart:Boolean(state.settings().continueThreadsAfterRestart),continuations:meta.restartContinuations})});
  }
  let selectedAgentRuntime=normalizeAgentRuntime(state.settings().agentRuntime);
  if(state.settings().agentRuntime!==selectedAgentRuntime) state.updateSettings({agentRuntime:selectedAgentRuntime,agentRuntimeInstanceId:`${selectedAgentRuntime}-default`});
  let selectedProvider=normalizeProviderId(state.settings().modelProvider);
  // What the provider picked for Trebell Native said as it refused the saved key, or null. A window that asked for harnesses is told as that,
  // the provider or whether there is a key changes (WIRE-HARNESS-01).
  function refusalOf(provider){const test=providers.keyTest(provider);return test?.ok===false?test.reason||`HTTP ${test.status}`:null}
  const nativeRefusal=()=>refusalOf(selectedProvider);
  const nativeStands=()=>JSON.stringify([selectedProvider,providerReady(),nativeRefusal()]);
  let nativeTold=nativeStands();
  function tellNative(){const now=nativeStands();if(now===nativeTold)return;nativeTold=now;agentRuntimes.nativeChanged()}
  providers.onKey=()=>{tellNative();agentRuntimes.keysTold()};
  if(state.settings().modelProvider!==selectedProvider) state.updateSettings({modelProvider:selectedProvider});
  // A model whose list names no window is not asked again before each of its turns (native-context-windows.mjs).
  const nativeWindows=nativeContextWindows({models:provider=>mock?{metadata:[]}:providers.models(provider)});
  function rememberNativeModelContextWindows(catalog,{fallbackProvider=selectedProvider}={}){nativeWindows.remember(catalog?.metadata?.models,fallbackProvider)}
  function resolveNativeModelContextWindow({provider,model}={}){return nativeWindows.resolve({provider:normalizeProviderId(provider||selectedProvider),model})}
  const safeLogText=value=>boundDiagnosticText(redactSecretText(value,{environment:env}));
  // What the harness relay says of the harnesses it runs (Claude Code, Trebell Native and the others), kept apart from the Codex
  // app-server's output, which goes with its process.
  const relayLog=[];
  // What Trebell Code itself has to say of its own work, by the part that says it. The classic UI shows it among the lines of Codex's
  // app-server, and About keeps it also while there is none (SETTINGS-REPORT-01).
  const ownLog=[];
  function says(stream,message){
    const line={at:Date.now(),stream,text:safeLogText(String(message).replace(/\n*$/,"\n"))};
    ownLog.push(line);if(ownLog.length>250)ownLog.splice(0,ownLog.length-250);
    appServer?.logs?.push(line);
  }
  // A line of a log as the person reads it: without secrets, and with their home folder as ~.
  const hideHomes=text=>redactSecretText(text,{environment:env,redactHomes:true,forPeople:true});
  /** The names every person's harnesses have, which name nobody. */
  const harnessNames=new Set(["Codex","Claude Code","Cursor","Grok Build","OpenCode","Antigravity","Muse Code","Trebell Native","Local machine"]);
  // Settings' runtime log for a harness other than Codex: what the relay said, and each failure its turns reported (the error words
  // the conversation showed), by the harness's name, with a note of what the log holds and where the harness keeps its own record.
  function runtimeLogFor(instance){
    const kind=instance?.kind||"codex";if(kind==="codex")return {logs:[],note:null};
    const name=agentRuntimes.definitions().find(item=>item.id===kind)?.name||kind;
    // The failures are asked for by name: every protocol message a harness sends is a runtime event too, so the newest 200 runtime
    // events can hold none of them.
    const failures=eventJournal.list({runtime:kind,category:"runtime",name:"error",limit:200}).filter(entry=>entry.data?.message)
      .map(entry=>({at:entry.at,stream:name,text:safeLogText(String(entry.data.message).trim()+"\n")}));
    const sessions=kind==="claude"?claudeSessionsPlace({homePath:instance.homePath,configDir:env.CLAUDE_CONFIG_DIR,environment:agentRuntimes.activeEnvironment()}):null;
    const note=kind==="native"?"Trebell Native runs inside Trebell Code: its provider errors and failed turns show here, with Trebell Code's own messages."
      :`${name}'s failed turns and Trebell Code's messages about it show here.${sessions?` Claude Code keeps its own record of each session in ${sessions}.`:""}`;
    return {logs:[...relayLog,...failures],note};
  }
  function codexRuntimeProvider(threadId=null,meta=threadId?state.threadMeta(threadId):null){
    if(meta?.runtimeInstanceId)return meta.runtimeInstanceId;
    if(agentRuntimes.activeRuntime()==="codex")return agentRuntimes.activeInstance().id;
    return "codex-default";
  }
  const checkpoints=new CheckpointService({state,env,environments});
  function recordCheckpointTrace(name,status,checkpoint=null,extra={}){
    const threadId=checkpoint?.threadId||extra.threadId||null,meta=threadId?state.threadMeta(threadId):{};
    eventJournal.record({
      runtime:meta?.runtime||null,provider:meta?.runtimeInstanceId||null,environmentId:meta?.environmentId??state.settings().activeEnvironmentId??null,
      threadId,turnId:checkpoint?.turnId||extra.turnId||null,category:"checkpoint",name,status,
      data:{checkpointId:checkpoint?.id||extra.checkpointId||null,root:checkpoint?.root||null,commit:checkpoint?.commit||null,label:checkpoint?.label||null,reason:extra.reason||null,message:extra.message||null},
    });
  }
  const EXTERNAL_SOURCE_CONTROL_ACTIONS=new Set(["push","git.push","publish","pr.create","pr.edit","pr.edit-comment","pr.approve-workflows","pr.revert","pr.rebase-stack","pr.comment","pr.review","pr.merge","pr.update-branch","pr.request-reviewer"]);
  function hookProjectFor(cwd,environmentId=null){
    const value=String(cwd||"").trim();if(!value)return null;const profile=environmentId?environments.get(environmentId):null,remote=Boolean(profile&&profile.type!=="local");
    const key=input=>{if(remote){const normalized=posix.normalize(String(input||"").replace(/\\/g,"/"));return normalized.length>1?normalized.replace(/\/$/,""):normalized}const normalized=resolve(String(input||""));return process.platform==="win32"?normalized.toLowerCase():normalized};
    const wanted=key(value);return state.projects().find(project=>(project.environmentId||null)===(environmentId||null)&&key(project.path)===wanted)||null;
  }
  async function executeInstalledProjectHooks(event,{cwd=null,environmentId=null,action=null,threadId=null}={}){
    const project=hookProjectFor(cwd,environmentId);if(!project?.hooks?.length)return [];
    return runProjectHooks({
      hooks:project.hooks,event,action,
      execute:async hook=>{
        if(environmentId){const result=await environments.execute(environmentId,{command:hook.command,cwd:project.path,timeoutMs:hook.timeoutMs,maxOutput:64*1024});return {exitCode:result.exitCode,timedOut:result.timedOut,durationMs:result.durationMs}}
        return runLocalHookCommand(hook.command,{cwd:project.path,env,timeoutMs:hook.timeoutMs});
      },
      onEvent:entry=>{
        const phase=entry.phase,status=phase==="started"?"running":phase==="completed"?"completed":"failed",result=entry.result||{};
        eventJournal.record({environmentId:environmentId||null,threadId:threadId||null,category:"hook",name:"hook."+phase,status,data:{hookId:entry.hook?.id||null,name:entry.hook?.name||null,event,action:action||null,failureMode:entry.hook?.failureMode||null,...(phase==="started"?{}:{exitCode:result.exitCode??null,timedOut:Boolean(result.timedOut),durationMs:Number(result.durationMs)||0}),...(entry.error?{message:redactSecretText(entry.error?.message||String(entry.error),{environment:env}).slice(0,1000)}:{})}});
      },
    });
  }
  function withInstalledVerificationHooks(plan,{cwd=null,environmentId=null}={}){
    const project=hookProjectFor(cwd,environmentId),hookSteps=verificationHookSteps(project?.hooks||[]);if(!hookSteps.length)return plan;
    const existing=new Set((plan?.steps||[]).map(step=>String(step?.id||"")));return {...plan,steps:[...(plan?.steps||[]),...hookSteps.filter(step=>!existing.has(step.id))]};
  }
  async function tracedSourceControlMutation(action,{cwd=null,environmentId=null,provider=null,number=null,threadId=null}={},run){
    const startedAt=Date.now(),externalSideEffect=EXTERNAL_SOURCE_CONTROL_ACTIONS.has(String(action||""));
    try{
      await executeInstalledProjectHooks("source-control.before",{cwd,environmentId,action,threadId});
      const result=await run();
      await executeInstalledProjectHooks("source-control.after",{cwd,environmentId,action,threadId});
      const resolvedNumber=number??result?.number??result?.item?.number??null;
      eventJournal.record({environmentId:environmentId||null,threadId:threadId||null,category:"source-control",name:"source_control."+String(action||"mutation"),status:"completed",data:{action,cwd,provider:provider||result?.provider||result?.item?.provider||null,number:resolvedNumber==null?null:Number(resolvedNumber),externalSideEffect,durationMs:Date.now()-startedAt}});
      return result;
    }catch(error){
      eventJournal.record({environmentId:environmentId||null,threadId:threadId||null,category:"source-control",name:"source_control."+String(action||"mutation"),status:"failed",data:{action,cwd,provider:provider||null,number:number==null?null:Number(number),externalSideEffect,durationMs:Date.now()-startedAt,message:error?.message||String(error)}});
      throw error;
    }
  }
  const contextEngine=new ContextEngine({env});
  const repositoryKnowledge=new RepositoryKnowledgeService({
    state,
    ioFactory:async({projectPath,environmentId})=>{
      const profile=environmentId?environments.get(environmentId):null;
      return profile&&profile.type!=="local"?createRemoteContextIo({environments,environmentId,root:projectPath}):null;
    },
  });
  const terminals=mock ? null : new TerminalManager({env});
  // Each project action's terminal while it runs, by environment, project and action: a second run of an action that still runs
  // shows its terminal instead of starting it twice (a second dev server only fails on its port).
  // A run whose terminal is still starting is kept too (projectActionStarts): a run that comes meanwhile (the second click of a
  // double click, which leaves before the first answers) waits for it and answers with its terminal, so the action starts once.
  const projectActionSessions=new Map(),projectActionStarts=new Map();
  const projectActionKey=(projectPath,environmentId,scriptId)=>[environmentId||"",projectPath,String(scriptId||"")].join("\0");
  const projectActionStarted=async key=>{for(let starting;(starting=projectActionStarts.get(key));)await starting.catch(()=>{})};
  const runningProjectAction=key=>{const session=terminals?.snapshot(projectActionSessions.get(key)||"");if(session?.running)return session;projectActionSessions.delete(key);return null};
  const actionSessionSummary=session=>{const {buffer,...rest}=session||{};return rest};
  // An action runs its command as the terminal's own program, as worktree setup does, so its terminal runs exactly while the action
  // does: it ends with the command (its exit code on the tab) and Stop ends it, with all that the command started (endsTree). A
  // remote environment runs it with sh -lc there.
  async function createProjectActionSession(projectPath,environmentId,script){
    const command=String(script.command||""),base=terminalOptions({environmentId,cwd:projectPath,name:script.name||"Project action",cols:120,rows:32});
    const profile=environmentId?environments.get(environmentId):null;
    if(profile&&profile.type!=="local"){
      const remote=environments.terminalArgvSpec(environmentId,{command:"sh",args:["-lc",command],cwd:projectPath});
      return terminals.create({...base,cwd:remote.cwd,shell:remote.shell,args:remote.args,endsTree:true,environmentId:remote.environmentId??base.environmentId,environmentName:remote.environmentName||base.environmentName,environmentType:remote.environmentType||base.environmentType});
    }
    const spec=commandShellSpec(command,env);
    return terminals.create({...base,shell:spec.shell,args:spec.args,endsTree:true});
  }
  function terminalOptions({environmentId=null,cwd=null,name=null,cols=120,rows=32,terminalEnv=null}={}){
    const spec=environments.terminalSpec(environmentId,{cwd});
    const profile=environmentId?environments.get(environmentId):null;
    const remoteTransport=Boolean(profile&&profile.type!=="local");
    const displayCwd=String(cwd||profile?.cwd||process.cwd());
    return {
      cwd:spec.cwd,
      displayCwd,
      cols,
      rows,
      name:name||"Terminal",
      env:remoteTransport?{...remoteTransportEnvironment(env,{platform:process.platform}),...(terminalEnv||{})}:(terminalEnv||null),
      replaceEnv:remoteTransport,
      shell:spec.shell,
      args:spec.args,
      environmentId:spec.environmentId,
      environmentName:spec.environmentName,
      environmentType:spec.environmentType,
    };
  }
  async function createTerminalSession(body={}){
    const environmentId=Object.prototype.hasOwnProperty.call(body,"environmentId")
      ?requestedEnvironmentId(body.environmentId,{fallback:false})
      :requestedEnvironmentId(null);
    return terminals.create(terminalOptions({
      environmentId,
      cwd:body.cwd||null,
      name:body.name||null,
      cols:body.cols,
      rows:body.rows,
      terminalEnv:body.env||null,
    }));
  }
  function sourceControlExecutor(environmentId){
    const profile=environmentId?environments.get(environmentId):null;
    const localRequest=async(url,options={})=>{
      const response=await fetchImpl(url,options);const text=await response.text();
      return {ok:response.ok,status:response.status,text};
    };
    // The Git panel's actions that move the working tree run until git ends (noDeadline): the person can cancel them instead.
    const base=createNativeSourceControlExecutor({environments,environmentId,environment:env,platform:process.platform,noDeadline:true});
    if(!profile||profile.type==="local")return {...base,request:localRequest};
    return {
      ...base,
      withTempJsonFile:async(content,callback)=>{
        const allocated=await environments.executeArgv(environmentId,{command:"mktemp",args:["/tmp/trebell-azdo-XXXXXX.json"],cwd:"",timeoutMs:8000,maxOutput:64*1024,environmentNames:sourceControlEnvironmentKeys("mktemp")});
        if(allocated.exitCode!==0)throw new Error(allocated.stderr||"Could not allocate remote Azure DevOps request file");
        const path=String(allocated.stdout||"").trim();if(!path)throw new Error("Remote Azure DevOps request file path was empty");
        const created=await environments.executeArgvInput(environmentId,{command:"tee",args:[path],input:String(content??""),cwd:"",timeoutMs:12000,maxOutput:64*1024,environmentNames:sourceControlEnvironmentKeys("tee")});
        if(created.exitCode!==0){await environments.executeArgv(environmentId,{command:"rm",args:["-f",path],cwd:"",timeoutMs:8000,maxOutput:64*1024,environmentNames:sourceControlEnvironmentKeys("rm")}).catch(()=>{});throw new Error(created.stderr||"Could not create remote Azure DevOps request file")}
        try{return await callback(path)}
        finally{await environments.executeArgv(environmentId,{command:"rm",args:["-f",path],cwd:"",timeoutMs:8000,maxOutput:64*1024,environmentNames:sourceControlEnvironmentKeys("rm")}).catch(()=>{})}
      },
      request:async(url,options={})=>{
        if(offlineE2E&&!loopbackHttpUrl(url))throw new Error("Offline browser E2E blocked external network request: "+String(url));
        const method=String(options.method||"GET").toUpperCase();
        const config=["silent","show-error","max-time = 30","request = "+JSON.stringify(method)];
        if(options.redirect!=="manual")config.push("location");
        for(const [name,value] of Object.entries(options.headers||{}))config.push("header = "+JSON.stringify(String(name)+": "+String(value)));
        config.push("write-out = "+JSON.stringify("\nTREBELL_HTTP_STATUS:%{http_code}"));
        const args=["--config","-"];
        if(options.body!==undefined)args.push("--data-raw",String(options.body));
        args.push(String(url));
        const result=await environments.executeArgvInput(environmentId,{command:"curl",args,input:config.join("\n")+"\n",cwd:"",timeoutMs:35000,maxOutput:10*1024*1024,environmentNames:sourceControlEnvironmentKeys("curl")});
        if(result.exitCode!==0)throw new Error(result.stderr||"Remote HTTP request failed");
        const match=String(result.stdout||"").match(/\nTREBELL_HTTP_STATUS:(\d{3})$/);
        const status=Number(match?.[1]||0);
        const text=match?result.stdout.slice(0,match.index):result.stdout;
        return {ok:status>=200&&status<300,status,text};
      },
    };
  }
  // Offline E2E answers the code-host CLIs (gh, glab, tea, fj, az) as not installed: they would ask GitHub and the other hosts with
  // this machine's sign-ins (offline-e2e-host.mjs). Git still runs. signal: a cancel ends every command the callback runs.
  function inSourceControlEnvironment(environmentId,callback,{signal=null}={}){
    const executor=sourceControlExecutor(environmentId);
    return withSourceControlExecutor(offlineE2E?offlineE2eSourceControlExecutor(executor):executor,callback,{signal});
  }
  // The Git actions a person can cancel while git runs, as they run until git ends (the Git panel's switch, new branch, pull and worktree
  // add, a pull request's checkout, a send's worktree): by the id the page gives each, the controller whose abort ends git's whole
  // process tree (git-service runProcessTree; in a remote environment, the command the environment runs for it). /api/git/cancel
  // aborts one, and the server's close every one, so no git outlives Trebell.
  const cancellableGitActions=new Map();
  function cancellableGitAction(id){
    const key=String(id||"").trim().slice(0,200);if(!key)return null;
    const controller=new AbortController();cancellableGitActions.set(key,controller);
    return {signal:controller.signal,done:()=>{if(cancellableGitActions.get(key)===controller)cancellableGitActions.delete(key)}};
  }
  function cancelGitAction(controller){if(controller.signal.aborted)return;const reason=new Error("The Git action was cancelled.");reason.name="AbortError";controller.abort(reason)}
  function threadPullRequestAttachments(threadId){
    return (state.threadMeta(threadId)?.attachments||[]).filter(item=>item?.attachmentType==="pull_request");
  }
  function threadPullRequestLinks(threadId){
    return threadPullRequestAttachments(threadId).map(item=>({...item.payload,__identityKey:item.identityKey})).filter(Boolean);
  }
  async function resolvePullRequestIdentity(identity,{preferredPath=null,preferredEnvironmentId=null,workspace=null}={}){
    const wanted=normalizePullRequestIdentity(identity);if(!wanted)throw new Error("Pull request identity is incomplete");
    // Manual links can search the person's projects. A Native tool has exactly one workspace, including when that folder is
    // a worktree, and must not try a different project's environment if its own cannot read the pull request.
    const projects=workspace?[workspace]:state.projects().sort((a,b)=>{
      const aPreferred=a.path===preferredPath&&(a.environmentId||null)===(preferredEnvironmentId||null);
      const bPreferred=b.path===preferredPath&&(b.environmentId||null)===(preferredEnvironmentId||null);
      return Number(bPreferred)-Number(aPreferred);
    });
    for(const project of projects){
      try{
        const repo=await inSourceControlEnvironment(project.environmentId||null,()=>sourceControlRepositoryIdentity(project.path,{provider:wanted.provider||null}));
        if(String(repo.host||"").toLowerCase()!==wanted.host||String(repo.repository||"").toLowerCase()!==wanted.repository.toLowerCase())continue;
        const detail=await inSourceControlEnvironment(project.environmentId||null,()=>pullRequestDetail(project.path,wanted.number,{provider:repo.provider}));
        if(detail?.ok&&detail.item)return {project:projectWithEnvironment(project),detail};
      }catch{}
    }
    throw new Error("Add a Trebell project for "+wanted.host+"/"+wanted.repository+" to resolve this pull request.");
  }
  function storePullRequestLink(threadId,link){
    const key=pullRequestIdentityKey(link);if(!key)throw new Error("Pull request identity is incomplete");
    const meta=state.threadMeta(threadId);const attachments=(meta.attachments||[]).filter(item=>!(item?.attachmentType==="pull_request"&&(item.identityKey===key||pullRequestIdentityKey(item.payload||{})===key)));
    attachments.push({attachmentType:"pull_request",identityKey:key,payload:link});
    const dismissed=(meta.dismissedPullRequestKeys||[]).filter(item=>item!==key);
    const legacy=attachments.filter(item=>item?.attachmentType==="pull_request").map(item=>item.payload);
    state.updateThreadMeta(threadId,{attachments,dismissedPullRequestKeys:dismissed,linkedPullRequests:legacy,autoSettlePending:null,autoSettleAppliedSignature:null});
    return {key,links:threadPullRequestLinks(threadId)};
  }
  function removePullRequestLink(threadId,identity){
    const key=pullRequestIdentityKey(identity);if(!key)throw new Error("Pull request identity is incomplete");
    const meta=state.threadMeta(threadId);const attachments=(meta.attachments||[]).filter(item=>!(item?.attachmentType==="pull_request"&&(item.identityKey===key||pullRequestIdentityKey(item.payload||{})===key)));
    const dismissed=[...new Set([...(meta.dismissedPullRequestKeys||[]),key])];
    const legacy=attachments.filter(item=>item?.attachmentType==="pull_request").map(item=>item.payload);
    state.updateThreadMeta(threadId,{attachments,dismissedPullRequestKeys:dismissed,linkedPullRequests:legacy,autoSettlePending:null});
    return {key,links:threadPullRequestLinks(threadId)};
  }
  function reversePullRequestLinks(identity){
    const key=pullRequestIdentityKey(identity);if(!key)return[];
    const externalThreads=new Map(agentThreads.list().map(thread=>[thread.id,thread]));
    const results=[];
    for(const [threadId,meta] of Object.entries(state.listThreadMeta())){
      if(!(meta.attachments||[]).some(item=>item?.attachmentType==="pull_request"&&(item.identityKey===key||pullRequestIdentityKey(item.payload||{})===key)))continue;
      const thread=externalThreads.get(threadId);
      results.push({threadId,title:thread?.name||thread?.preview||meta.title||null,cwd:thread?.cwd||meta.cwd||null,archived:Boolean(thread?.archived||meta.archived)});
    }
    return results;
  }
  async function syncThreadPullRequestLinks(threadId){
    const meta=state.threadMeta(threadId);const attachments=meta.attachments||[];
    const pullAttachments=attachments.filter(item=>item?.attachmentType==="pull_request");
    if(!pullAttachments.length)return {threadId,links:[]};
    const dismissed=new Set(meta.dismissedPullRequestKeys||[]);const synced=new Map();
    for(const attachment of pullAttachments){
      const original=attachment.payload||{};const identity=normalizePullRequestIdentity(original.identity||original);
      if(!identity){synced.set(attachment.identityKey,attachment);continue}
      try{
        const resolved=await resolvePullRequestIdentity(identity);
        const detail=resolved.detail.item;const updated=buildPullRequestLink({...detail,linkedAt:original.linkedAt},{source:original.source||"manual"});
        const updatedKey=pullRequestIdentityKey(updated);synced.set(updatedKey,{attachmentType:"pull_request",identityKey:updatedKey,payload:updated});
        const layers=Array.isArray(detail.stack?.layers)?detail.stack.layers:[];
        for(const layer of layers){
          const layerIdentity={...identity,number:Number(layer.number)};const layerKey=pullRequestIdentityKey(layerIdentity);
          if(!layerKey||dismissed.has(layerKey)||synced.has(layerKey))continue;
          const existing=pullAttachments.find(item=>item.identityKey===layerKey);
          try{
            const layerDetail=Number(layer.number)===Number(detail.number)?detail:await inSourceControlEnvironment(resolved.project.environmentId||null,()=>pullRequestDetail(resolved.project.path,layer.number,{provider:identity.provider}));
            if(!layerDetail?.ok||!layerDetail.item)continue;
            const layerLink=buildPullRequestLink({...layerDetail.item,linkedAt:existing?.payload?.linkedAt},{source:existing?.payload?.source||"stack"});
            synced.set(layerKey,{attachmentType:"pull_request",identityKey:layerKey,payload:layerLink});
          }catch{}
        }
      }catch{synced.set(attachment.identityKey,attachment)}
    }
    const nonPr=attachments.filter(item=>item?.attachmentType!=="pull_request");const next=[...nonPr,...synced.values()];
    const legacy=[...synced.values()].map(item=>item.payload);
    const lifecycle=linkedPullRequestTerminalStatus(legacy);const settings=state.settings();
    const patch={attachments:next,linkedPullRequests:legacy,lastPullRequestSyncAt:Date.now()};
    if(!lifecycle.terminal){
      patch.autoSettlePending=null;
      if(meta.autoSettleAppliedSignature)patch.autoSettleAppliedSignature=null;
    }else if(settings.autoSettleMergedThreads&&meta.autoSettleAppliedSignature!==lifecycle.signature){
      patch.autoSettlePending={signature:lifecycle.signature,requestedAt:Date.now(),reason:"pull_requests_terminal"};
    }
    state.updateThreadMeta(threadId,patch);
    return {threadId,links:threadPullRequestLinks(threadId),lifecycle,pendingSettlement:patch.autoSettlePending||null};
  }
  // The threads whose pull requests are all merged or closed, each once for the state they are in. None while Settings has that off.
  function pullRequestSettlements(){
    const items=[];if(!state.settings().autoSettleMergedThreads)return items;
    for(const [threadId,meta] of Object.entries(state.listThreadMeta())){
      const links=(meta.attachments||[]).filter(item=>item?.attachmentType==="pull_request").map(item=>item.payload||{});
      const lifecycle=linkedPullRequestTerminalStatus(links.length?links:(meta.linkedPullRequests||[]));
      if(!lifecycle.terminal||meta.autoSettleAppliedSignature===lifecycle.signature)continue;
      const pending=meta?.autoSettlePending;
      items.push({threadId,signature:lifecycle.signature,requestedAt:Number(pending?.requestedAt)||null,reason:pending?.reason||"pull_requests_terminal"});
    }
    return items;
  }
  const syncBranchPullRequests=createBranchPullRequestSweep({
    state,intervalOf:meta=>branchReviewEvery(meta,background.every),pullRequestForBranch,inEnvironment:inSourceControlEnvironment,repositoryIdentity:sourceControlRepositoryIdentity,listPullRequests,
  });
  function remoteEnvironmentProfile(environmentId){
    const profile=environmentId?environments.get(environmentId):null;
    return profile&&profile.type!=="local"?profile:null;
  }
  // What a send asks for before its turn starts, for the classic window's routes and for the agent relay's submit (src/turn-submit.mjs),
  // which asks the same code: a folder's Git branch (/api/git/info), the repository context (/api/context/packet), the file checkpoint
  // (POST /api/checkpoints) and its link to the turn (/api/checkpoints/link). environmentId: the environment, as the route resolved it.
  async function gitInfoAt(path,environmentId){
    const profile=remoteEnvironmentProfile(environmentId);
    const cwd=environmentPath(path||profile?.cwd||process.cwd(),environmentId);
    const info=profile
      ?await inSourceControlEnvironment(environmentId,()=>sourceControlGitInfo(cwd))
      :await gitInfo(cwd);
    return {...info,environmentId:environmentId||null,environmentType:profile?.type||"local"};
  }
  // body: the route's own, an environmentId in it naming the environment (none named: the active one).
  async function contextPacketFor(body,{signal=null}={}){
    const environmentId=Object.prototype.hasOwnProperty.call(body,"environmentId")
      ?requestedEnvironmentId(body.environmentId,{fallback:false})
      :requestedEnvironmentId(null);
    const root=environmentPath(body.path||process.cwd(),environmentId);
    const remote=remoteEnvironmentProfile(environmentId);
    const packet=await contextEngine.buildPacket({
      root,
      task:body.task||"",
      focusPaths:Array.isArray(body.focusPaths)?body.focusPaths:[],
      maxTokens:body.maxTokens,
      maxFiles:body.maxFiles,
      tokensUsed:body.tokensUsed,
      contextWindow:body.contextWindow,
      io:remote?createRemoteContextIo({environments,environmentId,root}):null,
      signal,
    });
    return repositoryContextDeliveryPacket(packet,{seedOnly:body.deliveryProjection==="seed",currentTask:body.userTask||""});
  }
  // body: {cwd, threadId, label}, with the thread's environment unless it names one. A capture that failed or was stopped at its time
  // limit (CheckpointService.create) is recorded with its thread, whose turn then runs without a checkpoint: the thread's trace keeps why
  // after the window's own notice is gone.
  async function createCheckpointFor(body){
    try{
      const meta=body.threadId?state.threadMeta(String(body.threadId)):null;
      const environmentId=Object.prototype.hasOwnProperty.call(body,"environmentId")?(body.environmentId||null):(meta?.environmentId??null);
      const checkpoint=await checkpoints.create({...body,environmentId});
      recordCheckpointTrace(checkpoint?.supported===false?"checkpoint.skipped":"checkpoint.created",checkpoint?.supported===false?"unsupported":"completed",checkpoint,{threadId:body.threadId||null,reason:checkpoint?.reason||null});
      return checkpoint;
    }catch(error){
      recordCheckpointTrace("checkpoint.create_failed","error",null,{threadId:body?.threadId?String(body.threadId):null,message:error.message});
      throw error;
    }
  }
  function linkCheckpointFor(id,patch={}){
    const checkpoint=checkpoints.link(id,patch);recordCheckpointTrace("checkpoint.linked","completed",checkpoint,{checkpointId:id,turnId:patch?.turnId||null});
    return checkpoint;
  }
  async function ensureGeneralWorkspace(environmentId=null){
    const profile=remoteEnvironmentProfile(environmentId);
    if(!profile){
      const path=join(trebellHome(env),"general");
      await mkdir(path,{recursive:true});
      return {path,environmentId:null,environmentName:"Local machine",remote:false};
    }
    const result=await environments.execute(environmentId,{
      command:'root="$HOME/.trebell-code/general"; mkdir -p "$root" && printf "%s" "$root"',
      cwd:"",timeoutMs:12000,maxOutput:64*1024,
    });
    if(result.exitCode!==0)throw new Error(result.stderr||"Could not prepare the general-chat workspace");
    const path=String(result.stdout||"").trim();
    if(!path)throw new Error("The selected environment did not report its general-chat workspace");
    return {path,environmentId:profile.id,environmentName:profile.name,remote:true};
  }
  function pathInside(rootPath,filePath,{remote=false}={}){
    if(remote){
      const base=posix.normalize(String(rootPath||"/"));const target=posix.normalize(String(filePath||""));
      const rel=posix.relative(base,target);return rel===""||(!rel.startsWith("..")&&!posix.isAbsolute(rel));
    }
    const base=resolve(rootPath||process.cwd());const target=resolve(filePath||"");
    const rel=relative(base,target);return rel===""||(!rel.startsWith("..")&&!isAbsolute(rel));
  }
  // A Codex profile's home on this machine (local-home-path); one under a user this machine does not have is no home to look in.
  function expandLocalHomePath(value){
    const raw=String(value||"").trim();if(!raw)return null;
    const home=localHomePath(raw);return home.error?null:resolve(home.path);
  }
  async function localVisualizationRoots(workspaceRoot){
    const roots=[resolve(workspaceRoot||process.cwd()),join(codexHome(env),"visualizations")];
    // A Codex thread runs in a profile of its own, whichever harness the app has active, and Codex keeps its charts in that one's home.
    for(const {homePath,shadowHomePath} of agentRuntimes.instances().filter(instance=>instance.kind==="codex"))for(const candidate of [homePath,shadowHomePath]){
      const expanded=expandLocalHomePath(candidate);if(expanded)roots.push(join(expanded,"visualizations"));
    }
    return [...new Set(roots.map(root=>resolve(root)))];
  }
  async function remoteVisualizationRoots(environmentId,workspaceRoot){
    const roots=[posix.normalize(String(workspaceRoot||"/"))];
    const homeResult=await environments.executeArgv(environmentId,{command:"printenv",args:["HOME"],cwd:"",timeoutMs:8000,maxOutput:64*1024}).catch(()=>null);
    const home=String(homeResult?.stdout||"").trim();
    if(home)roots.push(posix.join(home,".codex","visualizations"));
    return [...new Set(roots.map(root=>posix.normalize(root)))];
  }
  async function findLocalVisualization(roots,fileName,threadId=null){
    const wanted=basename(String(fileName||""));if(!wanted)return null;
    let visited=0;const maxVisited=4000;
    async function walk(dir,depth){
      if(depth>8||visited>=maxVisited)return null;
      let entries;try{entries=await readdir(dir,{withFileTypes:true})}catch{return null}
      for(const entry of entries){
        if(++visited>maxVisited)return null;
        const full=join(dir,entry.name);
        if(entry.isFile()&&entry.name===wanted&&(!threadId||full.includes(String(threadId))))return full;
        if(entry.isDirectory()){const found=await walk(full,depth+1);if(found)return found}
      }
      return null;
    }
    for(const root of roots.slice(1)){const found=await walk(root,0);if(found)return found}
    return null;
  }
  async function resolveVisualizationPath({workspaceRoot,path,file,threadId,environmentId}={}){
    const remote=remoteEnvironmentProfile(environmentId);
    const requested=String(path||file||"").trim();if(!requested)throw new Error("Visualization path is required");
    if(!/\.html?$/i.test(requested))throw new Error("Only HTML visualizations can be rendered");
    if(remote){
      const roots=await remoteVisualizationRoots(environmentId,workspaceRoot||remote.cwd||"/");
      let target=requested.startsWith("/")?posix.normalize(requested):posix.normalize(posix.join(roots[0],requested));
      if(!requested.includes("/")&&file){
        for(const root of roots.slice(1)){
          const args=[root,"-type","f","-name",basename(requested)];
          if(threadId)args.push("-path","*/"+String(threadId)+"/*");
          args.push("-print","-quit");
          const result=await environments.executeArgv(environmentId,{command:"find",args,cwd:"",timeoutMs:12000,maxOutput:128*1024}).catch(()=>null);
          const found=String(result?.stdout||"").split(/\r?\n/).find(Boolean);if(found){target=posix.normalize(found);break}
        }
      }
      if(!roots.some(root=>pathInside(root,target,{remote:true})))throw new Error("Visualization is outside the active workspace and Codex visualization directory");
      return {remote:true,path:target,roots};
    }
    const roots=await localVisualizationRoots(workspaceRoot);
    let target=isAbsolute(requested)?resolve(requested):resolve(roots[0],requested);
    if(!requested.includes("/")&&!requested.includes("\\")&&file){
      const found=await findLocalVisualization(roots,requested,threadId);if(found)target=found;
    }
    if(!roots.some(root=>pathInside(root,target)))throw new Error("Visualization is outside the active workspace and Codex visualization directory");
    return {remote:false,path:target,roots};
  }
  // check: only whether it can be shown (a HEAD request), without reading it.
  async function readVisualization({workspaceRoot,path,file,threadId,environmentId,check=false}={}){
    const located=await resolveVisualizationPath({workspaceRoot,path,file,threadId,environmentId});
    const info=located.remote?await environments.attachmentInfo(environmentId,located.path):await stat(located.path).then(item=>({size:item.size,isFile:item.isFile()}));
    if(info.isFile===false)throw new Error("Visualization path is not a file");
    if(!Number.isFinite(Number(info.size))||Number(info.size)>2*1024*1024)throw new Error("Visualization is too large to render (maximum 2 MB)");
    if(check)return {path:located.path,content:""};
    if(!located.remote)return {path:located.path,content:await readFile(located.path,"utf8")};
    const child=environments.streamFile(environmentId,located.path);let stdout="",stderr="";
    await new Promise((resolveRead,reject)=>{
      child.stdout.on("data",chunk=>{stdout+=String(chunk);if(Buffer.byteLength(stdout,"utf8")>2*1024*1024){try{child.kill()}catch{}reject(new Error("Visualization exceeded the 2 MB render limit"))}});
      child.stderr?.on("data",chunk=>{stderr=(stderr+String(chunk)).slice(-64*1024)});
      child.once("error",reject);child.once("close",code=>code===0?resolveRead():reject(new Error(stderr.trim()||"Could not read visualization")));
    });
    return {path:located.path,content:stdout};
  }
  function worktreeUsage(){
    const activePaths=[],referencedPaths=[];
    for(const thread of agentThreads.list()){
      if(thread.cwd)referencedPaths.push(thread.cwd);
      if(thread.cwd&&(thread.status?.type==="active"||thread.recovery?.pending))activePaths.push(thread.cwd);
    }
    for(const meta of Object.values(state.listThreadMeta())){
      if(meta?.cwd&&!meta.deletedAt)referencedPaths.push(meta.cwd);
      if(meta?.cwd&&!meta.deletedAt&&meta.active)activePaths.push(meta.cwd);
    }
    for(const session of terminals?.list?.()||[])if(session?.cwd&&session.running)activePaths.push(session.cwd);
    return {activePaths,referencedPaths};
  }
  // The slow actions the server runs, which each window that asked for jobs is told of (SETTINGS-JOB-01, WIRE-JOB-01).
  const jobs=new Jobs({env,changed:job=>agentRelay?.tell("jobs","trebell/job/changed",{job})});
  // The person's MCP servers, one list for every harness, which each window that asked for connections is told of (CONNECT-SERVERS-01, WIRE-CONNECT-01).
  // base: where this server answers a harness of this computer.
  const agentServers=new Connections({state,env,fetchFn,version:TREBELL_VERSION,base:()=>`http://${["0.0.0.0","::"].includes(host)?"127.0.0.1":host.includes(":")?`[${host}]`:host}:${server.address()?.port??port}`,tell:params=>agentRelay?.tell("connections","trebell/connection/changed",params),log:message=>says("connections",message),
    baseEnv:()=>{const native=agentRuntimes.instances().find(({kind})=>kind==="native");return native?agentRuntimes.childEnv(native):{}}});
  const cleanupLogs=[];
  const worktreeCleanup=new WorktreeCleanupService({state,environments,getUsage:worktreeUsage,log:message=>{cleanupLogs.push({at:Date.now(),stream:"cleanup",text:safeLogText(String(message)+"\n")});if(cleanupLogs.length>100)cleanupLogs.splice(0,cleanupLogs.length-100)}});
  const threadDatabase=new ThreadDatabase(agentThreads.path);
  const storageCleanup=new StorageCleanupService({state,env,terminals,worktreeCleanup,database:threadDatabase,threads:agentThreads,
    // Old steps are never taken from a pinned thread, nor from one whose turn runs.
    spared:threadId=>Boolean(agentRelay)&&(agentRelay.section(threadId)==="Pinned"||agentRelay.running(threadId)),
    // What a thread came to is less without them.
    usageGone:()=>agentRelay?.costsChanged?.(),log:message=>{cleanupLogs.push({at:Date.now(),stream:"storage-cleanup",text:safeLogText(String(message)+"\n")});if(cleanupLogs.length>100)cleanupLogs.splice(0,cleanupLogs.length-100)}});
  const cloneJobs=new CloneJobService({state,environments,env,log:message=>says("clone",message)});
  await cloneJobs.recoverInterrupted();
  const codexAppServers=new Map(),codexAppServerStarts=new Map(),codexThreadServerKeys=new Map(),codexThreadReleases=new Map();
  // "Allow session" on a Codex approval, by thread and permission mode (codex-session-approvals.mjs): a thread's session that ends (it
  // unloads, or its app-server is released or dies) takes it along.
  const codexSessionApprovals=createCodexSessionApprovals();
  const codexPoolKey=(ownerKey,instanceId,environmentId=state.settings().activeEnvironmentId||null)=>String(ownerKey||"catalog")+":"+(environmentId||"local")+":"+String(instanceId||"codex-default");
  function codexInstance(instanceId=null){
    const instances=agentRuntimes.instances();
    if(instanceId){const exact=instances.find(item=>item.kind==="codex"&&item.id===instanceId);if(exact)return exact}
    const active=agentRuntimes.activeInstance();if(active?.kind==="codex")return active;
    return instances.find(item=>item.kind==="codex")||null;
  }
  // A thread's own app-server that could not start is not launched again by every request about the thread: an app that connects
  // again reopens the thread with several requests, and again at each retry. For CODEX_THREAD_START_RETRY_MS its failure answers
  // them, and the first request after that launches Codex once more.
  const CODEX_THREAD_START_RETRY_MS=10_000;
  // A Codex app-server's start on its way (codexAppServerStarts, by pool key) is tracked from before it waits at the start gate, where
  // an install or update of Codex on its way holds it until the install ends, up to ten minutes (AgentRuntimeManager harnessStart). It
  // keeps the runtime profile it read (instanceId); held resolves once an install holds it at the gate, and passed says it has gone
  // through. A change of its profile's sign-in, or a restart, ends a start that has not gone through (end, endCodexStarts): it stops
  // waiting at once and is refused, so it never starts Codex with the sign-in it read before the change, and what changed it answers
  // without waiting out the install.
  function trackedCodexStart(instanceId){
    let refuse=null,hold=null;const ending=new Promise((resolve,reject)=>{refuse=reject});ending.catch(()=>{});
    const start={instanceId,passed:false,ended:false,promise:null,held:new Promise(resolve=>{hold=resolve})};
    // Resolves with the release the gate gives (gate, harnessStart's answer) once it lets the start through. A start ended before
    // then gives that release back as it comes.
    start.through=async(gate,held)=>{
      if(held)hold();
      let release=null;
      try{release=await Promise.race([gate,ending])}catch(error){gate.then(given=>given(),()=>{});throw error}
      if(start.ended){release();throw codexStartEnded()}
      start.passed=true;return release;
    };
    start.end=()=>{if(start.passed||start.ended)return false;start.ended=true;refuse(codexStartEnded());return true};
    return start;
  }
  const codexStartEnded=()=>new Error("Codex was restarted while its app-server was starting.");
  // within: a start of Codex the caller holds that this app-server's start is part of (AgentRuntimeManager harnessStart), Git text's.
  // onStart: given the start (trackedCodexStart) this call makes or joins, which the catalog keeps.
  async function ensureCodexAppServer(instanceId=null,{environmentId=state.settings().activeEnvironmentId||null,preferredPort=null,ownerKey="catalog",within=null,onStart=null}={}){
    const instance=codexInstance(instanceId);if(!instance)throw new Error("Codex runtime profile was not found");
    const key=codexPoolKey(ownerKey,instance.id,environmentId);const current=codexAppServers.get(key);
    if(current&&(mock||(!current.error&&current.child&&!childEnded(current.child))))return current;
    if(current?.error&&current.failedAt&&String(ownerKey).startsWith("thread:")&&Date.now()-current.failedAt<CODEX_THREAD_START_RETRY_MS)return current;
    const joined=codexAppServerStarts.get(key);if(joined){onStart?.(joined);return joined.promise}
    const start=trackedCodexStart(instance.id);
    start.promise=(async()=>{
      if(current){await stopAppServer(current);codexAppServers.delete(key)}
      if(preferredPort&&!mock&&!await tcpPortFree(preferredPort))throw new Error(`The Codex app-server port ${preferredPort} (TREBELL_APP_SERVER_PORT or --app-port) is in use by another program`);
      // A profile on an API key runs on this machine only, and signs in to its home with the key before Codex starts (with no key
      // Codex does not start): codexApiKeyLogin.
      const refusal=agentRuntimes.remoteKeyRefusal(instance,environmentId);
      if(refusal)throw new Error(refusal);
      const targetPort=preferredPort||await freeTcpPort();
      // Codex starts once an install or update of it on its way has ended, and an install waits for this start
      // (AgentRuntimeManager harnessStart): on Windows neither can replace or start a binary the other holds. A start part of
      // another (within) is not held.
      const held=!within&&Boolean(agentRuntimes.waitForInstall("codex"));
      const release=await start.through(agentRuntimes.harnessStart("codex",{within}),held);
      try{
        const command=agentRuntimes.executable(instance,{environmentId});
        const started=await startAppServer({appPort:targetPort,env,mock,environments,environmentId,runtimeInstance:instance,runtimeEnvironmentNames:agentRuntimes.childEnvironmentKeys(instance),command,homeConfig:agentRuntimes.codexHomeConfig(instance),beforeSpawn:()=>agentRuntimes.codexApiKeyLogin(instance,{command})});
        started.poolKey=key;started.ownerKey=ownerKey;started.runtimeInstanceId=instance.id;started.environmentId=environmentId||null;started.continuationKey=agentRuntimes.continuationKey(instance);
        codexAppServers.set(key,started);
        started.child?.once("exit",(code,signal)=>{for(const given of started.given??[])given.close();noteCodexAppServerExit(started,code,signal)});
        if(!mock){const ready=await waitForAppServer(started,targetPort,APP_SERVER_READY_MS*agentRuntimes.checkTime()).catch(()=>false);if(!ready&&!started.error)started.error=appServerStartError(started,instance.displayName||instance.id);if(ready)started.readyAt=Date.now()}
        if(started.error)started.failedAt=Date.now();
        return started;
      }finally{release()}
    })();
    codexAppServerStarts.set(key,start);onStart?.(start);
    try{return await start.promise}finally{if(codexAppServerStarts.get(key)===start)codexAppServerStarts.delete(key)}
  }
  // Ends the starts on their way that match and have not gone through the start gate (trackedCodexStart end), but Git text's, which
  // end with their request: the next request starts Codex again with what its profile has then. A catalog start so ended is no
  // longer the catalog's start, so the catalog starts again with the next request that needs it.
  function endCodexStarts(match){
    for(const [key,start] of [...codexAppServerStarts]){
      if(key.startsWith("git-text:")||!match(start)||!start.end())continue;
      codexAppServerStarts.delete(key);
      if(appServerStart&&catalogStarts.get(appServerStart)===start)appServerStart=null;
    }
  }
  // A private app-server for one-shot Git text: no relay connection shares it, so its ephemeral thread is never announced
  // to the UI or recorded in thread metadata, and stopping it afterwards leaves nothing behind. A profile or environment
  // restart leaves it running (stopCodexAppServers keepGitText); the request releases it.
  // within: the Git text's own start of Codex, which this app-server's start is part of.
  async function dedicatedCodexAppServer(instanceId,environmentId=null,{within=null}={}){
    const server=await ensureCodexAppServer(instanceId,{environmentId,ownerKey:"git-text:"+randomUUID(),within});
    const release=async()=>{if(codexAppServers.get(server.poolKey)===server)codexAppServers.delete(server.poolKey);await stopAppServer(server)};
    if(server?.error||!server?.targetUrl){await release().catch(()=>{});throw new Error(server?.error||"Codex app-server is unavailable")}
    return {url:server.targetUrl,token:server.wsToken||null,release};
  }
  // keepGitText leaves the private Git text app-servers running: a profile or environment switch must not kill a request in flight, which
  // already snapshotted its runtime profile and environment and releases its own server. Shutdown (close) stops every server.
  // keep: the app-servers (by pool key) that go on, with the threads they run.
  async function stopCodexAppServers({keepGitText=false,keep=()=>false}={}){
    if(codexThreadReleases.size)await Promise.allSettled([...codexThreadReleases.values()]);
    const keys=[...codexAppServers.keys()].filter(key=>(!keepGitText||!key.startsWith("git-text:"))&&!keep(key)),servers=keys.map(key=>codexAppServers.get(key));
    for(const key of keys){codexAppServers.delete(key);codexHeldReleases.delete(key)}
    for(const [threadId,key] of [...codexThreadServerKeys])if(!codexAppServers.has(key)){codexThreadServerKeys.delete(threadId);codexSessionApprovals.end(threadId)}
    codexThreadReleases.clear();
    await Promise.all(servers.map(server=>stopAppServer(server)));
  }
  // The Codex app-servers these profiles run (a thread's, a thread start's, the catalog's) stop, whether a profile is the active one or
  // not: each keeps the sign-in or key it started with, so one whose profile's method changed, or whose OpenAI key was saved or removed,
  // would go on serving its threads on the one before. A start of theirs on its way that has not gone through the start gate ends
  // (endCodexStarts), as an install of Codex can hold it there for minutes; one that has gone through is waited for, which its own
  // limits bound, and stops too. The next request starts the profile's Codex on what it has now. Git text's own app-servers end with
  // their request (stopCodexAppServers keepGitText). Answers how many stopped.
  async function stopCodexProfileServers(instanceIds){
    const ids=new Set([...instanceIds||[]].map(String));if(!ids.size)return 0;
    endCodexStarts(start=>ids.has(start.instanceId));
    const passing=[...codexAppServerStarts].filter(([key,start])=>!key.startsWith("git-text:")&&ids.has(start.instanceId)).map(([,start])=>start.promise);
    if(passing.length)await Promise.allSettled(passing);
    const keys=[...codexAppServers.keys()].filter(key=>!key.startsWith("git-text:")&&ids.has(String(codexAppServers.get(key)?.runtimeInstanceId||"")));
    const servers=keys.map(key=>codexAppServers.get(key)),stopped=new Set(keys);
    for(const key of keys){codexAppServers.delete(key);codexHeldReleases.delete(key)}
    for(const [threadId,key] of [...codexThreadServerKeys])if(stopped.has(key)){codexThreadServerKeys.delete(threadId);codexSessionApprovals.end(threadId)}
    if(servers.includes(appServer)){appServer={logs:[],idle:true};appServerStart=null}
    await Promise.all(servers.map(server=>stopAppServer(server)));
    return servers.length;
  }
  // A key or sign-in method of these profiles changed: their Codex app-servers stop (stopCodexProfileServers, a catalog start on its
  // way included, as restartAppServer stops one) and, with Codex the active harness, the catalog starts again at once when it was one
  // of them. Another Codex profile's threads go on, on the sign-in or key they have (restartAppServer would stop every one). A catalog
  // start an install of Codex holds at the start gate is not waited for (catalogUnlessHeld): another profile's goes on waiting there,
  // and the one started again starts once the install has ended.
  async function restartCodexProfileServers(instanceIds){
    const ids=[...instanceIds||[]].map(String);if(!ids.length)return 0;
    let stopped=await stopCodexProfileServers(ids);
    if(appServerStart&&await catalogUnlessHeld(appServerStart))stopped+=await stopCodexProfileServers(ids);
    if(!appServer.idle&&codexAppServers.get(appServer.poolKey)!==appServer){appServer={logs:[],idle:true};appServerStart=null}
    if(appServer.idle&&(mock||agentRuntimes.activeRuntime()==="codex"))await catalogUnlessHeld(catalogAppServer());
    return stopped;
  }
  // The same for a change that ends no turn that runs (a new key): an app-server that works stops once its last turn has ended, and the
  // next message starts another (codexHeldReleases).
  async function renewCodexProfileServers(instanceIds){
    const ids=new Set([...instanceIds||[]].map(String));if(!ids.size)return;
    await Promise.all([...codexAppServers.keys()].filter(key=>!key.startsWith("git-text:")&&ids.has(String(codexAppServers.get(key)?.runtimeInstanceId||""))).map(key=>releaseCodexServerKey(key)));
    if(!appServer.idle&&codexAppServers.get(appServer.poolKey)!==appServer){appServer={logs:[],idle:true};appServerStart=null;if(agentRuntimes.activeRuntime()==="codex")await catalogUnlessHeld(catalogAppServer())}
  }
  // What runs in harness profiles of this computer, for an install, update or removal of their program (harness-jobs.mjs) and for their account
  // (harness-sign-in.mjs).
  const profileIds=instances=>new Set(instances.map(({id})=>String(id)));
  const codexServersOf=ids=>[...codexAppServers].filter(([key,server])=>!key.startsWith("git-text:")&&!server?.environment&&ids.has(String(server?.runtimeInstanceId||""))).map(([key])=>key);
  const harnessUse={
    working(instances){
      const ids=profileIds(instances),keys=new Set(codexServersOf(ids));
      return new Set([...agentRelay?.atWorkIn?.([...ids])??[],...[...codexThreadServerKeys].filter(([threadId,key])=>keys.has(key)&&(codexUnnamedTurns.has(threadId)||threadTurnRuns(threadId))).map(([threadId])=>threadId)]).size;
    },
    // A Codex app-server that a message is on its way to is left to it, and stops with its turn (codexHeldReleases), as one with a turn does.
    async close(instances){
      const ids=profileIds(instances),sent=agentRelay?.atWorkIn?.([...ids])??[],closes=[];
      for(const key of codexServersOf(ids)){
        const threads=[...codexThreadServerKeys].filter(([,threadKey])=>threadKey===key).map(([threadId])=>threadId);
        if(threads.some(threadId=>sent.includes(threadId))||!threads.length&&sent.length&&codexAppServers.get(key)!==appServer)codexHeldReleases.add(key);
        else closes.push(releaseCodexServerKey(key));
      }
      closes.push(agentRelay?.closeRuntimeSessions?.(null,{instanceIds:[...ids],working:"goes-on"}));
      if(!appServer.idle&&codexAppServers.get(appServer.poolKey)!==appServer){appServer={logs:[],idle:true};appServerStart=null}
      await Promise.all(closes);
    },
    // Everything in them ends, turns too. Answers how many threads worked.
    async stop(instances){
      const ids=[...profileIds(instances)],working=harnessUse.working(instances);
      await agentRelay?.closeRuntimeSessions?.(null,{instanceIds:ids});await restartCodexProfileServers(ids);return working;
    },
    async changed(instances){
      const [{kind}]=instances;for(const key of [...harnessCatalogs.keys()])if(JSON.parse(key)[0]===kind)harnessCatalogs.delete(key);
      agentRuntimes.forgetProbes(instances.map(({id})=>id));
      // With Codex the active harness its catalog starts again at once, as after any other change of it.
      if(kind==="codex"&&appServer.idle&&agentRuntimes.activeRuntime()==="codex")await catalogUnlessHeld(catalogAppServer());
      for(const instance of instances){if(kind==="claude")agentRuntimes.dropClaudeCapabilities(instance,{environmentId:null});agentRuntimes.modelsChanged(instance)}
    },
  };
  const harnessJobs=createHarnessJobs({jobs,runtimes:agentRuntimes,use:harnessUse});
  const harnessSignIn=createHarnessSignIn({jobs,runtimes:agentRuntimes,use:harnessUse,version:TREBELL_VERSION,serverEnv:env,times:harnessSignInTimes});
  // Harnesses that keep themselves up to date: look() goes through what is newer, after each look for new releases (HARNESS-AUTO-01).
  const harnessAutoUpdates=createHarnessAutoUpdates({runtimes:agentRuntimes,env,update:instance=>jobs.end(harnessJobs.install(instance,{self:true}).id),
    atWork:()=>(agentRelay?.atWorkAnywhere?.()??0)+codexRunningTurns.size+codexUnnamedTurns.size,wanted:()=>state.settings().harnessAutoUpdate===true&&state.settings().backgroundChecks?.harnessVersions!==false,resting:()=>background.resting()});
  agentRuntimes.updatedOf=harnessAutoUpdates.updatedOf;agentRuntimes.watchHarnesses(({status})=>{if(status?.update?.newer)harnessAutoUpdates.soon()});
  // A thread's app-server the relay found hung (its connection never opened, or it never answered its initialize, in time: codex-relay
  // retireTarget) leaves the pool and stops. It stayed there while its process lived and answered /readyz, so every request for its
  // threads went to it and failed until Trebell restarted; the next one starts a fresh app-server. The catalog's has its own restart.
  // One that runs another thread's turn that Codex is seen going on with (a task delegated from the thread, a subagent: Codex sent
  // something of it since the request began to wait, codexThreadsHeard) is spared as a release spares it (codexHeldReleases): stopping
  // it ended that turn, and it stops once the last such turn has ended. The turn of the thread whose request found it hung spares
  // nothing, nor does a turn Codex sends nothing of: sparing it for any turn that read running kept a thread's own app-server that hung
  // mid-turn for that very turn, so each request of the thread, its Stop among them, waited and failed until Trebell restarted.
  // threadId: the thread of the request whose connection found it hung; since: when that connection began to wait. Answers whether it
  // stopped it.
  function retireCodexAppServer({key,url,threadId=null,since=Date.now()}){
    const server=codexAppServers.get(key);if(!server||server.targetUrl!==url||server===appServer)return true;
    const sharing=[...codexThreadServerKeys].filter(([,threadKey])=>threadKey===key).map(([id])=>id),asking=String(threadId||"");
    const goesOn=id=>{const heard=codexThreadsHeard.get(id);return id!==asking&&codexRunningTurns.has(id)&&heard?.key===key&&heard.at>=since};
    if(sharing.some(goesOn)){codexHeldReleases.add(key);return false}
    codexAppServers.delete(key);codexHeldReleases.delete(key);
    for(const id of sharing){codexThreadServerKeys.delete(id);codexSessionApprovals.end(id);noteCodexTurnEnded(id)}
    void stopAppServer(server).catch(()=>{});
    return true;
  }
  // When Codex last sent something about each thread (a notification or a request naming it), and from which app-server: a hung
  // app-server is spared only for another thread's turn Codex is seen going on with (retireCodexAppServer). The oldest go past 500.
  const codexThreadsHeard=new Map();
  function noteCodexThreadHeard(threadId,key){
    const id=String(threadId||"");if(!id||!key)return;
    codexThreadsHeard.delete(id);codexThreadsHeard.set(id,{key,at:Date.now()});
    while(codexThreadsHeard.size>500)codexThreadsHeard.delete(codexThreadsHeard.keys().next().value);
  }
  async function releaseCodexThreadServer(threadId){
    const id=String(threadId||"").trim();if(!id)return;
    if(codexThreadReleases.has(id))return codexThreadReleases.get(id);
    codexSessionApprovals.end(id);
    const releasing=(async()=>{
      const key=codexThreadServerKeys.get(id);codexThreadServerKeys.delete(id);if(!key)return;
      await releaseCodexServerKey(key);
    })();
    codexThreadReleases.set(id,releasing);
    try{return await releasing}finally{if(codexThreadReleases.get(id)===releasing)codexThreadReleases.delete(id)}
  }
  // What Codex's threads get of the person's MCP servers (src/codex-threads.mjs, CONNECT-REACH-01). A thread keeps what Codex loaded it with for as long as
  // its app-server lives, and so do the addresses it was given.
  const codexServerOf=threadId=>codexAppServers.get(codexThreadServerKeys.get(String(threadId)));
  const codexServers={
    give:options=>agentServers.forSession("codex",options),
    wanted:environmentId=>agentServers.standing("codex",{environmentId}).servers.length>0,
    has:threadId=>codexServerOf(threadId)?.threads?.has(String(threadId))===true,
    keep(threadId,given){const held=codexServerOf(threadId);if(held?.child&&!childEnded(held.child))(held.given??=[]).push(given);else given.close()},
    letGo:threadId=>releaseCodexThreadServer(threadId),
    goesWithout:(threadId,without)=>agentServers.goesWithout(threadId,without).map(({own:_own,told:_told,...gone})=>({title:withoutWords(gone,{harness:"Codex"}),without:gone})),
  };
  // A thread's app-server serves other threads too: a task delegated from the thread, and the subagents Codex starts, run in it. A
  // release (the thread left, archived or deleted) stopped it whatever ran there, which ended the turns of those threads. It waits
  // while a turn of another thread runs on it (codexHeldReleases), and the end of the last such turn stops it (noteCodexTurnEnded).
  // The threads still on it start a fresh app-server with their next request, as after any release.
  const codexHeldReleases=new Set();
  async function releaseCodexServerKey(key){
    const sharing=[...codexThreadServerKeys].filter(([,threadKey])=>threadKey===key).map(([threadId])=>threadId);
    if(sharing.some(threadId=>codexRunningTurns.has(threadId))){codexHeldReleases.add(key);return}
    codexHeldReleases.delete(key);
    for(const threadId of sharing){codexThreadServerKeys.delete(threadId);codexSessionApprovals.end(threadId)}
    const server=codexAppServers.get(key);codexAppServers.delete(key);codexAppServerStarts.delete(key);
    if(server)await stopAppServer(server);
  }
  // Force stop of a Codex turn whose Stop Codex never confirmed: the turn ends here, as Codex would say it (turn/completed,
  // interrupted), and the thread's own app-server stops, as a hung one is stopped, which ends the turn in Codex too. The windows'
  // connections to it then close as at its death, so each connects again and reopens the thread on a fresh app-server. An app-server
  // that also runs another thread's turn (a delegated task, a subagent) is left to that turn: only this turn ends.
  // failure: the turn ends failed with that error instead (the retry watch's).
  async function forceStopCodexTurn(threadId,turnId,{failure=null}={}){
    const key=codexThreadServerKeys.get(threadId),server=key?codexAppServers.get(key):null;
    // Only a turn that still runs ends: the one named, when the thread runs it (or runs a turn whose id no window saw, which a read
    // found running), else the thread's last. A Force stop that comes once its turn has ended, or names another turn, ended that
    // turn again and stopped the thread's app-server; now it ends nothing, and the app-server goes on.
    const running=codexRunningTurns.get(threadId),named=turnId?String(turnId):null;
    const turn=named?(running?.has(named)||codexUnnamedTurns.has(threadId)?named:null):[...(running||[])].at(-1)||null;if(!turn)return {ok:true,ended:false};
    const shared=[...codexThreadServerKeys].some(([other,otherKey])=>other!==threadId&&otherKey===key&&codexRunningTurns.has(other));
    noteCodexTurnEnded(threadId);clearCodexRecovery(threadId,failure?"failed":"interrupted");codexSessionApprovals.end(threadId);clearCodexRetryWatch(threadId);
    relay.broadcast("turn/completed",{threadId,turn:{id:turn,status:failure?"failed":"interrupted",items:[],error:failure}});
    relay.broadcast("thread/status/changed",{threadId,status:{type:"idle"}});
    // The answer goes before the app-server's stop closes the windows' connections.
    if(server&&server!==appServer&&!shared){codexHeldReleases.delete(key);void stopAppServer(server).catch(()=>{})}
    return {ok:true,ended:true};
  }
  // The retry watch for Codex, as the agent relay keeps it for its harnesses: Codex can announce a retry of the turn's request (its error
  // with willRetry) and then never go on, and the turn read Retrying until Stop. A turn that hears nothing more of Codex for
  // retryStallMs past the retry is stopped as Stop stops it, through a window that follows the thread, and its end reads failed with
  // the retry's reason (retryStallMessage); one Codex does not end within stopConfirmMs ends here (forceStopCodexTurn). Codex's first
  // sign of work after the retry (CODEX_TURN_WORK, or a request of the person) says the request got through and ends the watch, so a
  // turn that then waits for the person's approval is not stopped. While the turn waits on the person (codexTurnWaits), the clock
  // stands still, and it starts again once that wait ends. A call of the turn's that is still open does not hold it: the clock stood
  // still for as long as any call was open, with no limit, so a retry announced while a subagent's call ran, and then silence, was
  // never stopped; Codex's work on the call ends the watch anyway. Only what a window follows is watched: with no window left, Codex's
  // work cannot be seen, so the watch ends.
  const codexRetryWatches=new Map(),codexStalledTurns=new Map();
  // Why a hook of the person's stopped a Codex turn (codexHookStopText), by thread and turn, from Codex's hook/completed for a run that
  // stopped: a run of a thread's hook names no turn, and stops the one the thread runs. The 500 newest are kept.
  const codexHookStops=new Map();
  function noteCodexHookStop(params){
    const threadId=String(params?.threadId||""),running=codexRunningTurns.get(threadId);if(!threadId||params?.run?.status!=="stopped")return;
    const turnId=params.turnId?String(params.turnId):running?.size===1?[...running][0]:"";if(!turnId)return;
    const key=codexTurnKey(threadId,turnId);codexHookStops.delete(key);codexHookStops.set(key,codexHookStopText(params.run));
    while(codexHookStops.size>500)codexHookStops.delete(codexHookStops.keys().next().value);
  }
  function watchCodexRetry(threadId,turnId,retry,window){
    clearCodexRetryWatch(threadId);
    const watch={turnId,retry,window,heardAt:Date.now(),timer:null};
    const check=()=>{
      if(codexRetryWatches.get(threadId)!==watch)return;
      if(!watch.window?.connected?.()){codexRetryWatches.delete(threadId);return}
      if(codexTurnWaits.has(threadId))watch.heardAt=Date.now();
      const quiet=Date.now()-watch.heardAt;
      if(quiet<retryStallMs){watch.timer=setTimeout(check,retryStallMs-quiet);watch.timer.unref?.();return}
      codexRetryWatches.delete(threadId);void stopStalledCodexRetry(threadId,watch).catch(()=>{});
    };
    watch.timer=setTimeout(check,retryStallMs);watch.timer.unref?.();codexRetryWatches.set(threadId,watch);
  }
  function clearCodexRetryWatch(threadId){const watch=codexRetryWatches.get(threadId);if(watch){clearTimeout(watch.timer);codexRetryWatches.delete(threadId)}}
  // What each Codex thread's turn waits on the person for, for its retry watch and the thread feed: the approvals, questions and forms
  // Codex asked that went to a window and that Codex has not resolved yet (by app-server and request id), each with its method. One the
  // server answered itself (resolveCodexServerRequest: Trebell's policy, an "Allow session" allowance, Full access) was never the person's
  // to answer, so it is none of them. The turn's end lets them go (noteCodexTurnEnded).
  const codexTurnWaits=new Map();
  // method: the request's, for a wait that starts; turnId: the turn it asks for, when it names one.
  function noteCodexTurnWait(threadId,key,waiting,{method=null,turnId=null}={}){
    const id=String(threadId||"");if(!id)return;
    let waits=codexTurnWaits.get(id);
    if(waiting){if(!waits)codexTurnWaits.set(id,waits=new Map());waits.set(key,method);codexFeed.asked(id,key,method,turnId);return}
    if(!waits?.delete(key))return;
    if(!waits.size)codexTurnWaits.delete(id);
    codexFeed.changed(id);
    // A wait that ended starts the retry watch's clock again.
    const watch=codexRetryWatches.get(id);if(watch)watch.heardAt=Date.now();
  }
  // Codex's messages as they reach the relay, for codexTurnWaits: a request of Codex's about a thread is Codex at work on its turn and
  // ends the retry watch, and one that waited on the person (noteCodexPersonAsked) waits until Codex says it is resolved
  // (serverRequest/resolved, also when it settles it itself as the turn ends).
  function noteCodexTurnWaits(message,targetKey){
    const params=message?.params||{};
    if(message?.method&&message.id!=null){const threadId=approvalThreadId(params);if(threadId)clearCodexRetryWatch(threadId)}
    else if(message?.method==="serverRequest/resolved")noteCodexTurnWait(params.threadId,`request\0${targetKey}\0${params.requestId}`,false);
  }
  // A request of Codex's that the relay put to a window (onServerRequestAsked), the server's own answer having left it to the person: an
  // approval, a question or a form (codexAsksPerson) waits on the person from here, and is an event that calls them (the thread feed).
  function noteCodexPersonAsked(message,targetKey){
    const params=message?.params||{},threadId=approvalThreadId(params);
    // Codex goes on beside a question that does not hold its turn, so nothing waits.
    if(params.isBlocking===false)return;
    if(threadId&&codexAsksPerson(message?.method))noteCodexTurnWait(threadId,`request\0${targetKey}\0${message.id}`,true,{method:message.method,turnId:params.turnId??null});
  }
  async function stopStalledCodexRetry(threadId,watch){
    if(!codexRunningTurns.get(threadId)?.has(watch.turnId))return;
    const message=retryStallMessage("Codex",watch.retry,retryStallMs);codexStalledTurns.set(watch.turnId,message);
    let timer=null;const late=new Promise(resolve=>{timer=setTimeout(resolve,stopConfirmMs);timer.unref?.()});
    await Promise.race([watch.window.requestUpstream("turn/interrupt",{threadId,turnId:watch.turnId},{routeMessage:{method:"turn/interrupt",params:{threadId}},timeoutMs:Math.max(1000,stopConfirmMs)}).catch(()=>{}),late]).finally(()=>clearTimeout(timer));
    if(codexRunningTurns.get(threadId)?.has(watch.turnId)){codexStalledTurns.delete(watch.turnId);await forceStopCodexTurn(threadId,watch.turnId,{failure:{message}})}
  }
  // The catalog app-server answers the Codex transport's requests that name no thread (initialize, thread/list, model/list,
  // account/read), the Codex model catalog and Codex history import. No other runtime uses it, and Git text starts its own. So it
  // starts with Codex active or with the first request that needs it, and the server listens without waiting for its boot (a Codex
  // app-server and its console host, 48-80 MB, about 0.9 s to answer). Until then appServer holds only the runtime log the other
  // services write to. Mock mode's catalog is a stub with no process, so it is there from the start as before.
  let appServer={logs:[],idle:true},appServerStart=null,closing=false;
  // The start (trackedCodexStart) behind each start of the catalog, by its promise.
  const catalogStarts=new WeakMap();
  const catalogInstanceId=()=>agentRuntimes.activeRuntime()==="codex"?agentRuntimes.activeInstance().id:null;
  function catalogAppServer(){
    if(closing)return Promise.reject(new Error("Trebell is shutting down"));
    // One that has exited, or could not start, starts again with the next request that needs it.
    const child=appServer.child;
    if(appServerStart&&!appServer.error&&!(child&&(child.exitCode!==null||child.signalCode!==null)))return appServerStart;
    // A start that throws (no Codex profile, a Codex home it cannot prepare) leaves a server that says why, as one that never became
    // ready does. A restart replaces the start, and one it replaced does not overwrite what replaced it.
    let tracked=null;
    const start=appServerStart=ensureCodexAppServer(catalogInstanceId(),{preferredPort:appPort,ownerKey:"catalog",onStart:made=>{tracked=made}})
      .catch(error=>({child:null,logs:[],targetUrl:null,readyUrl:null,environment:null,appPort,error:error instanceof Error?error.message:String(error)}))
      .then(server=>{if(appServerStart===start){if(appServer.idle)server.logs.unshift(...appServer.logs.slice(-250));appServer=server}return server});
    if(tracked)catalogStarts.set(start,tracked);
    return start;
  }
  // What an answer of Trebell's own waits for of a start of the catalog (catalogAppServer): its server, or null at once while an
  // install or update of Codex holds the start at the start gate, which can last ten minutes. The catalog then starts once the
  // install has ended, and Settings, the bootstrap and the model list answer meanwhile.
  async function catalogUnlessHeld(start){
    const tracked=start?catalogStarts.get(start):null;
    if(tracked&&!tracked.ended){
      await Promise.race([start,tracked.held]);
      if(!tracked.passed&&!tracked.ended&&agentRuntimes.waitForInstall("codex"))return null;
    }
    return start;
  }
  if(mock)await catalogAppServer();else if(agentRuntimes.activeRuntime()==="codex")catalogAppServer().catch(()=>{});
  // What the catalog app-server reports, known before it starts: the remote environment it runs in, and the Codex homes it runs on
  // (startAppServer), whose sessions the history scan leaves out because Codex lists them itself.
  function catalogEnvironment(){
    if(!appServer.idle)return appServer.environment||null;
    const id=state.settings().activeEnvironmentId||null,profile=id?environments.get(id):null;
    return profile&&profile.type!=="local"?{id:profile.id,name:profile.name,type:profile.type,cwd:profile.cwd||""}:null;
  }
  function catalogCodexHomes(){
    if(!appServer.idle)return [appServer.runtimeHome,appServer.sharedRuntimeHome].filter(Boolean);
    const instance=codexInstance(catalogInstanceId());if(!instance||catalogEnvironment())return [];
    const layout=planCodexHomes(agentRuntimes.codexHomeConfig(instance));
    return [layout.effectiveHomePath,layout.sharedHomePath].filter(Boolean);
  }

  function providerReady(providerId=selectedProvider){
    return mock || providers.hasKey(providerId);
  }
  async function bootstrapPayload(req,{agentSnapshot=null}={}){
    // Codex is ready once its catalog is, so a Codex bootstrap waits for the boot the server no longer waits for, though not for an
    // install of Codex that holds the catalog's start (catalogUnlessHeld): until that has ended, Codex is said not ready.
    if(selectedAgentRuntime==="codex")await catalogUnlessHeld(catalogAppServer()).catch(()=>{});
    const appReady=mock || await appServerReady(appServer,appPort);
    const activeAgentInstance=agentRuntimes.activeInstance();
    const activeAgentStatus=agentSnapshot?.statuses?.find(item=>item.id===activeAgentInstance?.id)
      || await agentRuntimes.probe(activeAgentInstance).catch(()=>null);
    const runtimeReady=selectedAgentRuntime==="codex"
      ?Boolean(appReady&&activeAgentStatus?.available)
      :Boolean(activeAgentStatus?.available);
    return {
      mock,
      agentRuntime:selectedAgentRuntime,
      agentRuntimeInstanceId:activeAgentInstance?.id||`${selectedAgentRuntime}-default`,
      // Every fresh install names Codex. Only a first run that is done makes that the person's own default.
      onboardingComplete:state.settings().onboardingComplete===true,
      runtimeCapabilities:agentRuntimes.capabilities(activeAgentInstance),
      agentRuntimeReady:mock||runtimeReady,
      agentRuntimeStatus:activeAgentStatus,
      // What is known of it as Settings lists it, whose state the new UI says in its own words (HARNESS-STATE-01).
      harnessStatus:mock?null:agentRuntimes.statusHere(activeAgentInstance),
      provider:selectedProvider,
      providerReady:providerReady(),
      appServerReady:appReady,
      wsUrl:mock ? null : (env.TREBELL_GUI_PUBLIC==="1"
        ? `${String(req.headers["x-forwarded-proto"]||"https").split(",")[0].trim()==="https"?"wss":"ws"}://${String(req.headers["x-forwarded-host"]||req.headers.host||"").split(",")[0].trim()}${selectedAgentRuntime==="codex"?"/api/codex/ws":"/api/agent/ws"}`
        : `ws://127.0.0.1:${port}${selectedAgentRuntime==="codex"?"/api/codex/ws":"/api/agent/ws"}`),
      cwd:process.cwd(),
      platform:process.platform,
      version:TREBELL_VERSION,
      activeEnvironment:catalogEnvironment(),
      appServerError:appServer?.error||null,
    };
  }
  function codexGoalTurns(meta={}){
    const completed=Array.isArray(meta.codexTurnTimings)?meta.codexTurnTimings:[],recovery=meta.restartRecovery;
    if(recovery?.runtime!=="codex"||recovery?.status!=="active"||!recovery.turnId||!Number(recovery.startedAt))return completed;
    return [...completed,{id:String(recovery.turnId),startedAt:Math.floor(Number(recovery.startedAt)/1000),durationMs:null,status:"inProgress"}];
  }
  function durableCodexGoal(threadId){
    const meta=state.threadMeta(threadId),raw=meta?.goal;if(!raw)return null;
    const createdAt=Number(raw.createdAt)||Date.now(),goal=normalizeGoal({threadId,previous:{...raw,createdAt},patch:{},now:Number(raw.updatedAt)||Date.now()});
    // A goal mirrored from Codex keeps Codex's own status (blocked, usageLimited, budgetLimited) and token accounting, and why Trebell
    // paused it (codexGoalRecord).
    const nativeStatus=raw.native?codexGoalStatus(raw.status):null;if(nativeStatus)goal.status=nativeStatus;if(goal.status==="paused"&&raw.pauseReason)goal.pauseReason=raw.pauseReason;
    const usage=state.threadUsage(threadId,{since:goal.createdAt});
    const baselines=meta?.goalBudgetBaselines||null;
    const toolCallsUsed=baselines?Math.max(0,Number(meta?.codexToolCallCount||0)-Number(baselines.toolCalls||0)):0;
    const childAgentsUsed=baselines?Math.max(0,Number(meta?.codexChildAgentCount||0)-Number(baselines.childAgents||0)):0;
    return enrichGoal(goal,{
      usage:raw.native?{...(usage||{}),totalTokens:raw.native.tokensUsed}:usage,turns:codexGoalTurns(meta),
      toolCallsUsed,toolCallTelemetryComplete:Boolean(baselines?.toolCallTelemetryComplete),
      childAgentsUsed,childAgentTelemetryComplete:Boolean(baselines?.childAgentTelemetryComplete),
    });
  }
  // Codex threads use Codex's own goal. Trebell mirrors it into the thread's record, next to its own
  // guidance and extra budgets, and the renderer gets Codex's goal with those added. Tool-call and child-agent use count
  // from when Trebell saw the goal start; a goal it did not see start reports incomplete telemetry.
  function mirrorCodexGoal(threadId,nativeGoal,{patch={},fresh=false}={}){
    const meta=state.threadMeta(threadId);
    if(!nativeGoal){if(meta?.goal)state.updateThreadMeta(threadId,{goal:null,goalBudgetBaselines:undefined});return null}
    const goal=codexGoalRecord(nativeGoal,{threadId,previous:fresh?null:meta?.goal||null,patch});if(!goal)return null;
    const baselines=(!fresh&&meta?.goalBudgetBaselines)||{toolCalls:Math.max(0,Number(meta?.codexToolCallCount)||0),childAgents:Math.max(0,Number(meta?.codexChildAgentCount)||0),toolCallTelemetryComplete:fresh,childAgentTelemetryComplete:fresh};
    state.updateThreadMeta(threadId,{goal,goalBudgetBaselines:baselines});
    return durableCodexGoal(threadId);
  }
  const codexGoalRoute=threadId=>({routeMessage:{method:"thread/goal/get",params:{threadId}}});
  // A Trebell goal Codex never had (a delegated task's goal, or one set before Codex goals were used) stays Trebell's
  // own until it is next changed; a mirrored goal Codex no longer has was cleared in Codex.
  function trebellOnlyCodexGoal(threadId){const goal=state.threadMeta(threadId)?.goal;return goal&&!goal.native?goal:null}
  async function readCodexGoal(threadId,requestUpstream){
    const nativeGoal=(await requestUpstream("thread/goal/get",{threadId},codexGoalRoute(threadId)))?.goal||null;
    if(!nativeGoal&&trebellOnlyCodexGoal(threadId))return durableCodexGoal(threadId);
    return mirrorCodexGoal(threadId,nativeGoal);
  }
  // The goal writes on their way, by thread (setCodexGoal): Codex's own notifications of the steps between stay from the windows,
  // which get the goal as it ends up. A replaced goal read cleared in the Goal panel, then paused, before its first turn started.
  const codexGoalWrites=new Map();
  function codexGoalWriting(threadId){
    codexGoalWrites.set(threadId,(codexGoalWrites.get(threadId)||0)+1);
    return ()=>{const left=(codexGoalWrites.get(threadId)||1)-1;if(left>0)codexGoalWrites.set(threadId,left);else codexGoalWrites.delete(threadId)};
  }
  async function setCodexGoal(threadId,patch,requestUpstream){
    // An objective longer than Codex takes is refused before anything goes to Codex (codexGoalObjectiveTooLong).
    const tooLong=Object.prototype.hasOwnProperty.call(patch||{},"objective")?codexGoalObjectiveTooLong(patch.objective):"";
    if(tooLong)throw Object.assign(new Error(tooLong),{code:-32602});
    const written=codexGoalWriting(threadId);let cleared=false;
    try{
      const route=codexGoalRoute(threadId),current=(await requestUpstream("thread/goal/get",{threadId},route))?.goal||null;
      const meta=state.threadMeta(threadId),trebellOnly=current?null:trebellOnlyCodexGoal(threadId);
      const previous=current?codexGoalRecord(current,{threadId,previous:meta?.goal||null}):trebellOnly;
      // The whole patch (objective, budgets) is checked before any of it reaches Codex.
      const next=normalizeGoal({threadId,previous,patch});
      const {replace,params}=codexGoalSetParams({threadId,patch,current,next});
      if(replace){await requestUpstream("thread/goal/clear",{threadId},route);cleared=true}
      // A patch of Trebell's own guidance or budgets alone leaves Codex's goal as it is.
      const result=Object.keys(params).some(key=>key!=="threadId")?await requestUpstream("thread/goal/set",params,route):{goal:current};
      const goal=mirrorCodexGoal(threadId,result?.goal||null,{patch,fresh:replace||(!current&&!trebellOnly)});
      relay.broadcast("thread/goal/updated",{threadId,goal});
      return goal;
    }catch(error){
      // A new goal that failed after the old one went leaves none.
      if(cleared){mirrorCodexGoal(threadId,null);relay.broadcast("thread/goal/updated",{threadId,goal:null})}
      throw error;
    }finally{written()}
  }
  async function clearCodexGoal(threadId,requestUpstream){
    const result=await requestUpstream("thread/goal/clear",{threadId},codexGoalRoute(threadId));
    mirrorCodexGoal(threadId,null);relay.broadcast("thread/goal/updated",{threadId,goal:null});
    return {ok:true,cleared:Boolean(result?.cleared)};
  }
  // Codex continues an active goal with turns of its own, which never pass Trebell's budget gate. Once a budget only
  // Trebell tracks (time, turns, tool calls, cost) runs out, the goal is paused so Codex stops after the turn that ended.
  // Codex starts its next goal turn as soon as one ends, so a turn it already started is stopped
  // (pause, then interrupt).
  async function pauseCodexGoalOverBudget(threadId,finishedTurnId,requestUpstream){
    const goal=durableCodexGoal(threadId);if(goal?.status!=="active"||!state.threadMeta(threadId)?.goal?.native)return;
    const gate=goalBudgetGate(goal,{includeChildAgents:false});
    if(gate.allowed||!(gate.timeExhausted||gate.turnExhausted||gate.toolCallExhausted||gate.costExhausted))return;
    try{
      const route=codexGoalRoute(threadId),paused=await requestUpstream("thread/goal/set",{threadId,status:"paused"},route);
      mirrorCodexGoal(threadId,paused?.goal||null);
      const running=state.threadMeta(threadId)?.restartRecovery;
      const nextTurnId=running?.runtime==="codex"&&running.status==="active"&&running.turnId&&String(running.turnId)!==String(finishedTurnId||"")?String(running.turnId):null;
      if(nextTurnId)await requestUpstream("turn/interrupt",{threadId,turnId:nextTurnId},route);
      const meta=state.threadMeta(threadId);
      eventJournal.record({runtime:"codex",provider:codexRuntimeProvider(threadId),environmentId:meta?.environmentId??state.settings().activeEnvironmentId??null,threadId,category:"budget",name:"goal.budget_paused",status:"blocked",data:{reason:gate.reason,timeExhausted:gate.timeExhausted,turnExhausted:gate.turnExhausted,toolCallExhausted:gate.toolCallExhausted,costExhausted:gate.costExhausted,interruptedTurnId:nextTurnId}});
    }catch(error){says("relay","Could not pause the Codex goal over budget: "+(error?.message||String(error)))}
  }
  // A Codex goal still active once Codex has started no turn for it within the grace after a completed one reads Paused, not Active
  // with nothing running (codex-goal-continuation.mjs). The pause goes on the connection of a window still there of those that saw the
  // turn end or showed the thread during the wait (a window reloaded meanwhile, which opened it again). With none there it is owed,
  // and made by the next window to read the thread's goal, before that read answers. A window that has gone would open a connection
  // no one closes (connected).
  const codexGoalContinuations=createCodexGoalContinuations({expire:(threadId,{turnId,windows=[]})=>{
    const window=windows.find(item=>item.connected?.()!==false);if(!window)return false;
    void pauseUncontinuedCodexGoal(threadId,turnId,window.requestUpstream);
  }});
  // The wait outlives this server as well (the desktop app quits as its last window closes while Background mode is off, as it is by
  // default): the thread's meta keeps it (codexGoalWait: the turn that ended, and when) until it ends, so a server started later on the
  // same home makes the pause it owes at the thread's next goal read (strandedCodexGoalWait). It lived only in memory, and the goal
  // read Active with nothing running once Trebell was opened again.
  function noteCodexGoalWait(threadId,turnId){
    const wait=state.threadMeta(threadId)?.codexGoalWait;if(wait&&turnId!=null&&wait.turnId===turnId)return;
    state.updateThreadMeta(threadId,{codexGoalWait:{turnId,endedAt:Date.now()}});
  }
  function forgetCodexGoalWait(threadId){if(state.threadMeta(threadId)?.codexGoalWait)state.updateThreadMeta(threadId,{codexGoalWait:undefined})}
  function endCodexGoalWait(threadId){codexGoalContinuations.cancel(threadId);forgetCodexGoalWait(threadId)}
  // The threads whose pause is on its way: the meta keeps their wait until it is made, and a goal read meanwhile must not make it again.
  const codexGoalPausing=new Set();
  // A wait the thread's meta keeps that this server is not waiting on, one a server before it began: its 5 s over, the pause is owed
  // now; within them, the window reading the goal waits 5 s from its read for Codex's next turn, as a window that saw the turn end does.
  function strandedCodexGoalWait(threadId,window){
    if(codexGoalContinuations.waiting(threadId)||codexGoalPausing.has(String(threadId)))return null;
    const wait=state.threadMeta(threadId)?.codexGoalWait;if(!wait)return null;
    if(Date.now()-(Number(wait.endedAt)||0)>=CODEX_GOAL_CONTINUATION_GRACE_MS)return {turnId:wait.turnId??null};
    codexGoalContinuations.turnCompleted(threadId,{turnId:wait.turnId??null,windows:[window]});return null;
  }
  async function pauseUncontinuedCodexGoal(threadId,turnId,requestUpstream,{owed=false,connected=null}={}){
    const pausing=String(threadId);if(codexGoalPausing.has(pausing))return;
    // A turn that runs, or whose start a window has on its way (a follow-up sent just now), goes on with the thread.
    const meta=state.threadMeta(threadId);if(!meta?.goal?.native||meta.goal.status!=="active"||threadTurnRuns(threadId)){forgetCodexGoalWait(threadId);return}
    const route=codexGoalRoute(threadId);let written=null;codexGoalPausing.add(pausing);
    try{
      // An owed pause (no window was there as the wait ended, or the server stopped during it) goes by Codex's goal as it is now, not by
      // Trebell's copy, which no window kept up meanwhile: Codex may have gone on with the goal unseen. A goal Codex has ended or paused
      // since (complete, budgetLimited), or whose thread runs a turn Codex started, is left as Codex has it, not set paused over that;
      // one whose accounting moved (a turn ran and ended unseen, and Codex may be between its turns) waits 5 s more, on the window
      // reading it, for Codex's next turn.
      if(owed){
        const current=(await requestUpstream("thread/goal/get",{threadId},route))?.goal||null;
        if(codexGoalStatus(current?.status)!=="active"||(await requestUpstream("thread/read",{threadId,includeTurns:false},route))?.thread?.status?.type==="active"){forgetCodexGoalWait(threadId);return}
        const now=codexGoalRecord(current,{threadId,previous:meta.goal}),was=meta.goal;
        if(!now||now.updatedAt!==was.updatedAt||now.native.tokensUsed!==was.native?.tokensUsed||now.native.timeUsedSeconds!==was.native?.timeUsedSeconds){codexGoalContinuations.turnCompleted(threadId,{turnId,windows:connected?[{requestUpstream,connected}]:[]});return}
      }
      // The windows get the goal as it ends up, saying why it paused (pauseReason), as a window that reads it later does.
      written=codexGoalWriting(threadId);const paused=await requestUpstream("thread/goal/set",{threadId,status:"paused"},route);
      relay.broadcast("thread/goal/updated",{threadId,goal:mirrorCodexGoal(threadId,paused?.goal||null,{patch:{pauseReason:"continuationExpired"}})});
      eventJournal.record({runtime:"codex",provider:codexRuntimeProvider(threadId),environmentId:meta.environmentId??state.settings().activeEnvironmentId??null,threadId,turnId,category:"goal",name:"goal.continuation_expired",status:"paused",data:{completedTurnId:turnId,graceMs:CODEX_GOAL_CONTINUATION_GRACE_MS,owed}});
      forgetCodexGoalWait(threadId);
    }catch(error){says("relay","Could not pause the Codex goal Codex stopped working toward: "+(error?.message||String(error)))}
    finally{codexGoalPausing.delete(pausing);written?.()}
  }
  function durableCodexContinuity(threadId){
    const meta=state.threadMeta(threadId);
    const restart=meta?.restartRecovery,status=String(restart?.status||"");
    const recovery=restart?.runtime==="codex"&&["pending","blocked","interrupted","error"].includes(status)?{
      pending:status==="pending",blocked:status==="blocked",turnId:restart.turnId||null,reason:restart.reason||null,message:restart.message||null,uncertainTools:Array.isArray(restart.uncertainTools)?restart.uncertainTools:[],
    }:null;
    return continuitySnapshot({
      threadId,thread:{id:threadId,cwd:meta?.cwd||null,runtime:"codex",runtimeInstanceId:meta?.runtimeInstanceId||null,turns:codexGoalTurns(meta),recovery},meta,goal:durableCodexGoal(threadId),
      verificationRecords:state.verificationRecords({threadId,limit:10}),
      traces:eventJournal.list({threadId,limit:80}),
    });
  }
  function codexVerificationState(threadId,recordId=null){
    const records=state.verificationRecords({threadId,limit:50});
    if(!records.length)return {record:null,nextAction:null};
    return verificationRepairState(records,recordId);
  }
  async function createCodexVerificationCheckpoint(threadId,label){
    const meta=state.threadMeta(threadId);if(!meta?.cwd)return null;
    try{
      const checkpoint=await checkpoints.create({cwd:meta.cwd,threadId,label,environmentId:meta.environmentId??null});
      recordCheckpointTrace(checkpoint?.supported===false?"checkpoint.skipped":"checkpoint.created",checkpoint?.supported===false?"unsupported":"completed",checkpoint,{threadId,reason:checkpoint?.reason||null});
      return checkpoint?.supported===false?null:checkpoint;
    }catch(error){recordCheckpointTrace("checkpoint.create_failed","error",null,{threadId,message:error.message});return null}
  }
  function linkCodexVerificationCheckpoint(checkpoint,turnId){
    if(!checkpoint?.id||!turnId)return null;
    try{const linked=checkpoints.link(checkpoint.id,{turnId});recordCheckpointTrace("checkpoint.linked","completed",linked,{checkpointId:checkpoint.id,turnId});return linked}
    catch(error){recordCheckpointTrace("checkpoint.link_failed","error",checkpoint,{checkpointId:checkpoint.id,turnId,message:error.message});return null}
  }
  async function repairCodexVerification(threadId,params,requestUpstream){
    const meta=state.threadMeta(threadId);if(meta.active)throw new Error("Stop the running turn before starting verification repair.");
    assertCodexGoalBudget(threadId);
    const {record,nextAction}=codexVerificationState(threadId,params.recordId||null);
    if(!record)throw new Error("No persisted verification record is available for this thread.");
    if(nextAction.action!=="repair")throw new Error("Latest verification does not require repair (next action: "+nextAction.action+").");
    const repairAttempt=verificationRepairAttempt(meta?.verificationRepairChain,record,{automatic:Boolean(params.auto)}),automationAttempt=verificationAutomationAttempt(meta?.verificationAutomationChain,record,{automatic:Boolean(params.auto),action:"repair"});
    if(!repairAttempt.allowed)throw Object.assign(new Error(`Automatic verification repair stopped after ${repairAttempt.limit} attempts. Review the remaining failure before continuing.`),{code:-32001});
    if(!automationAttempt.allowed)throw Object.assign(new Error(`Automatic verification workflow stopped after ${automationAttempt.limit} actions. Review the remaining verification state before continuing.`),{code:-32001});
    const repairContext=verificationRepairContext({record,nextAction});
    const withGoal=goalAdditionalContext({},durableCodexGoal(threadId));
    const withContinuity=continuityAdditionalContext(withGoal,durableCodexContinuity(threadId));
    const additionalContext={...(withContinuity||{}),"trebell.verification_repair":{kind:"application",value:repairContext}};
    const model=codexThreadModels.get(threadId)||null;
    const turnParams={
      threadId,cwd:meta?.cwd||undefined,approvalPolicy:params.approvalPolicy,sandboxPolicy:params.sandboxPolicy,
      input:[{type:"text",text:verificationRepairPrompt(),textElements:[]}],additionalContext,...(model?{model}:{}),
    };
    for(const key of Object.keys(turnParams))if(turnParams[key]===undefined)delete turnParams[key];
    const checkpoint=await createCodexVerificationCheckpoint(threadId,"Verification repair before "+String(record.id||"").slice(0,80));
    const started=await requestUpstream("turn/start",turnParams,{routeMessage:{method:"thread/read",params:{threadId}},timeoutMs:120_000});
    if(started?.turn?.id){linkCodexVerificationCheckpoint(checkpoint,started.turn.id);state.updateThreadMeta(threadId,{verificationRepairChain:verificationRepairChainState(repairAttempt,started.turn.id),...(params.auto?{verificationAutomationChain:verificationAutomationChainState(automationAttempt,started.turn.id)}:{})})}
    eventJournal.record({runtime:"codex",provider:codexRuntimeProvider(threadId),environmentId:meta?.environmentId??null,threadId,turnId:started?.turn?.id||null,category:"verification",name:"verification.repair_started",status:"running",data:{recordId:record.id,nextAction:nextAction.action,failedSteps:nextAction.failedSteps||[],automatic:Boolean(params.auto),attempt:repairAttempt.attempts}});
    return {record,nextAction,turn:started?.turn||null};
  }
  async function continueCodexVerification(threadId,params,requestUpstream){
    const meta=state.threadMeta(threadId);if(meta.active)throw new Error("Stop the running turn before continuing verification.");
    assertCodexGoalBudget(threadId);
    const records=state.verificationRecords({threadId,limit:50}),prepared=verificationContinuationState(records,params.recordId||null),{record,nextAction}=prepared;
    if(nextAction.action!=="verify"||!nextAction.nextStep)throw new Error("Latest verification does not require another verification step (next action: "+nextAction.action+").");
    const continuationAttempt=verificationContinuationAttempt(meta?.verificationContinuationChain,record,{automatic:Boolean(params.auto),stepId:nextAction.nextStep.id}),automationAttempt=verificationAutomationAttempt(meta?.verificationAutomationChain,record,{automatic:Boolean(params.auto),action:"verify"});
    if(!continuationAttempt.allowed)throw Object.assign(new Error(verificationContinuationRefusal(continuationAttempt)),{code:-32001});
    if(!automationAttempt.allowed)throw Object.assign(new Error(`Automatic verification workflow stopped after ${automationAttempt.limit} actions. Review the remaining verification state before continuing.`),{code:-32001});
    const continuationContext=verificationContinuationContext(prepared),withGoal=goalAdditionalContext({},durableCodexGoal(threadId)),withContinuity=continuityAdditionalContext(withGoal,durableCodexContinuity(threadId)),additionalContext={...(withContinuity||{}),"trebell.verification_continue":{kind:"application",value:continuationContext}},model=codexThreadModels.get(threadId)||null;
    const turnParams={threadId,cwd:meta?.cwd||undefined,approvalPolicy:params.approvalPolicy,sandboxPolicy:params.sandboxPolicy,input:[{type:"text",text:verificationContinuationPrompt(),textElements:[]}],additionalContext,...(model?{model}:{})};for(const key of Object.keys(turnParams))if(turnParams[key]===undefined)delete turnParams[key];
    const started=await requestUpstream("turn/start",turnParams,{routeMessage:{method:"thread/read",params:{threadId}},timeoutMs:120_000});
    if(started?.turn?.id)state.updateThreadMeta(threadId,{verificationContinuationChain:verificationContinuationChainState(continuationAttempt,started.turn.id),...(params.auto?{verificationAutomationChain:verificationAutomationChainState(automationAttempt,started.turn.id)}:{})});
    eventJournal.record({runtime:"codex",provider:codexRuntimeProvider(threadId),environmentId:meta?.environmentId??null,threadId,turnId:started?.turn?.id||null,category:"verification",name:"verification.continuation_started",status:"running",data:{recordId:record.id,nextStepId:nextAction.nextStep?.id||null,automatic:Boolean(params.auto),attempt:continuationAttempt.attempts}});
    return {record,nextAction,turn:started?.turn||null};
  }
  function assertCodexGoalBudget(threadId){
    const goal=durableCodexGoal(threadId),gate=goalBudgetGate(goal,{includeChildAgents:false});if(gate.allowed)return goal;
    const meta=state.threadMeta(threadId);
    eventJournal.record({runtime:"codex",provider:codexRuntimeProvider(threadId),environmentId:meta?.environmentId??state.settings().activeEnvironmentId??null,threadId,category:"budget",name:"goal.budget_blocked",status:"blocked",data:{goalStatus:goal?.status||null,tokenBudget:goal?.tokenBudget??null,tokensUsed:goal?.tokensUsed??0,timeBudgetMinutes:goal?.timeBudgetMinutes??null,timeUsedSeconds:goal?.timeUsedSeconds??0,turnBudget:goal?.turnBudget??null,turnsUsed:goal?.turnsUsed??0,toolCallBudget:goal?.toolCallBudget??null,toolCallsUsed:goal?.toolCallsUsed??0,toolCallTelemetryComplete:goal?.toolCallTelemetryComplete??true,childAgentBudget:goal?.childAgentBudget??null,childAgentsUsed:goal?.childAgentsUsed??null,childAgentTelemetryComplete:goal?.childAgentTelemetryComplete??false,costBudgetUsd:goal?.costBudgetUsd??null,costUsedUsd:goal?.costUsedUsd??null,costTelemetryComplete:goal?.costTelemetryComplete??true,tokenExhausted:gate.tokenExhausted,timeExhausted:gate.timeExhausted,turnExhausted:gate.turnExhausted,toolCallExhausted:gate.toolCallExhausted,childAgentExhausted:gate.childAgentExhausted,costExhausted:gate.costExhausted}});
    throw Object.assign(new Error(gate.reason),{code:-32001});
  }
  const pendingDelegations=new Map();
  function reserveCodexDelegation(threadId){
    const goal=durableCodexGoal(threadId),pending=Math.max(0,Number(pendingDelegations.get(threadId))||0);
    if(goal?.childAgentBudget!=null&&goal.childAgentTelemetryComplete&&Number(goal.childAgentsUsed||0)+pending>=Number(goal.childAgentBudget)){
      throw Object.assign(new Error(`Goal budget exhausted: child-agent budget exhausted (${Number(goal.childAgentsUsed||0)+pending}/${goal.childAgentBudget}). Increase the exhausted budget before delegating more work.`),{code:-32001});
    }
    assertCodexGoalBudget(threadId);
    pendingDelegations.set(threadId,pending+1);
    return ()=>{const next=Math.max(0,(Number(pendingDelegations.get(threadId))||1)-1);if(next)pendingDelegations.set(threadId,next);else pendingDelegations.delete(threadId)};
  }
  async function prepareCodexDelegationWorkspace(parentThreadId,spec,parentThread=null){
    const meta=state.threadMeta(parentThreadId),sourceCwd=String(meta?.cwd||parentThread?.cwd||"").trim();
    if(!sourceCwd)throw new Error("Delegation requires a parent workspace");
    if(spec.isolation==="inherit")return {cwd:sourceCwd,branch:meta?.branch||null,isolation:"inherit",worktree:false};
    const environmentId=meta?.environmentId??parentThread?.providerMeta?.environmentId??null;
    const info=environmentId?await inSourceControlEnvironment(environmentId,()=>sourceControlGitInfo(sourceCwd)):await gitInfo(sourceCwd);if(!info.isGit)throw new Error("Worktree delegation requires a Git workspace");if(!info.branch)throw new Error("Worktree delegation requires a checked-out base branch");
    const label=spec.label||spec.model||spec.task.split(/\s+/).slice(0,4).join("-");
    const slug=String(label||"agent").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,28)||"agent";
    const stamp=Date.now().toString(36)+randomBytes(2).toString("hex");
    const branch=`trebell/delegate-${slug}-${stamp}`,path=info.root+`-trebell-delegate-${slug}-${stamp}`;
    const sourceProject=state.project(environmentId?sourceCwd:resolve(sourceCwd),environmentId),scoped=sourceProject?state.projectSettings(sourceProject.path,environmentId):{defaults:state.environmentDefaults(environmentId),overrides:{}};
    const submodules=scoped.overrides.worktreeSubmodules||scoped.defaults.worktreeSubmodules||"recursive";
    let created=null;
    try{
      created=await createDelegationWorktree({
        sourceCwd,environmentId,branch,path,baseBranch:info.branch,submodules,
        createLocal:createWorktree,removeLocal:removeWorktree,
        runRemoteGit:environmentId?action=>inSourceControlEnvironment(environmentId,()=>sourceControlGitAction(sourceCwd,action)):null,
        executeRemoteArgv:environmentId?options=>environments.executeArgv(environmentId,options):null,
      });
      const inherited=sourceProject?{
        defaultModel:sourceProject.defaultModel??null,permissionMode:sourceProject.permissionMode??null,workspaceMode:sourceProject.workspaceMode??null,
        worktreeSubmodules:sourceProject.worktreeSubmodules??null,worktreeCleanup:sourceProject.worktreeCleanup??null,settingsOverrides:sourceProject.settingsOverrides||{},
        icon:sourceProject.icon??null,scripts:sourceProject.scripts||[],preferredScriptId:sourceProject.preferredScriptId??null,hooks:sourceProject.hooks||[],
      }:{};
      state.touchProject(created.worktree,{...inherited,environmentId:environmentId||null,managedWorktree:{root:created.info?.root||info.root,branch:created.branch||branch,baseBranch:info.branch,submodules,createdAt:Date.now(),cleanedAt:null,cleanupReason:null,task:true}});
      const setup=(sourceProject?.scripts||[]).find(script=>script.runOnWorktreeCreate);
      let setupSession=null;
      if(setup&&!mock&&terminals){
        if(environmentId){
          const remote=environments.terminalArgvSpec(environmentId,{command:"sh",args:["-lc",String(setup.command||"")],cwd:created.worktree}),profile=environments.get(environmentId);
          setupSession=await terminals.create({cwd:remote.cwd,displayCwd:created.worktree,name:`${setup.name||"Setup"} · delegated setup`,cols:120,rows:32,shell:remote.shell,args:remote.args,env:remoteTransportEnvironment(env,{platform:process.platform}),replaceEnv:true,endsTree:true,environmentId:remote.environmentId,environmentName:remote.environmentName||profile?.name||"Remote environment",environmentType:remote.environmentType||profile?.type||"remote"});
        }else{
          const shell=commandShellSpec(setup.command,env);
          setupSession=await terminals.create({cwd:created.worktree,name:`${setup.name||"Setup"} · delegated setup`,cols:120,rows:32,shell:shell.shell,args:shell.args,endsTree:true});
        }
        if(setup.waitForSetup){
          const settled=await terminals.waitForExit(setupSession.id,{timeoutMs:30*60_000});
          if(settled.timeout)throw new Error("Delegated worktree setup is still running after 30 minutes");
          if(settled.exitCode!==0)throw new Error(`Delegated worktree setup failed with exit code ${settled.exitCode??"unknown"}`);
        }
      }
      return {cwd:created.worktree,branch:created.branch||branch,isolation:"worktree",worktree:true,baseBranch:info.branch,environmentId:environmentId||null,setupSessionId:setupSession?.id||null};
    }catch(error){
      if(created?.worktree)await cleanupDelegationWorktree({sourceCwd,worktreePath:created.worktree,environmentId,removeLocal:removeWorktree,runRemoteGit:environmentId?action=>inSourceControlEnvironment(environmentId,()=>sourceControlGitAction(sourceCwd,action)):null}).catch(()=>{});
      throw error;
    }
  }

  async function cleanupPreparedDelegationWorkspace(workspace,parentThread=null){
    if(!workspace?.worktree)return;
    const parentId=String(parentThread?.id||""),parentMeta=parentId?state.threadMeta(parentId):{},sourceCwd=String(parentMeta?.cwd||parentThread?.cwd||workspace.cwd||"").trim(),environmentId=parentMeta?.environmentId??parentThread?.providerMeta?.environmentId??workspace.environmentId??null;
    await cleanupDelegationWorktree({sourceCwd,worktreePath:workspace.cwd,environmentId,removeLocal:removeWorktree,runRemoteGit:environmentId?action=>inSourceControlEnvironment(environmentId,()=>sourceControlGitAction(sourceCwd,action)):null});
  }
  async function delegateCodexThread(params,requestUpstream){
    const parentThreadId=String(params.threadId||params.parentThreadId||"").trim();if(!parentThreadId)throw Object.assign(new Error("threadId is required"),{code:-32602});
    const parentMeta=state.threadMeta(parentThreadId);
    return executeDelegation({
      parentThreadId,request:params,
      reserve:()=>reserveCodexDelegation(parentThreadId),
      prepareWorkspace:({spec})=>prepareCodexDelegationWorkspace(parentThreadId,spec),
      startThread:async({spec,workspace})=>{
        const model=spec.model||codexThreadModels.get(parentThreadId)||null,policy=delegationPolicies(spec.permissions,workspace.cwd);
        const startParams={cwd:workspace.cwd,approvalPolicy:policy.approvalPolicy,sandbox:policy.sandbox,ephemeral:false,threadSource:"trebell-delegate",...(model?{model}:{})};
        const started=await requestUpstream("thread/start",startParams,{routeMessage:{method:"thread/read",params:{threadId:parentThreadId}},timeoutMs:120_000});
        return started?.thread||null;
      },
      configureChild:async({spec,workspace,childThread,delegationId})=>{
        const childId=String(childThread.id),model=spec.model||codexThreadModels.get(parentThreadId)||childThread.model||null,goal=normalizeGoal({threadId:childId,patch:delegationGoalPatch(spec)});
        state.updateThreadMeta(childId,{
          cwd:workspace.cwd,branch:workspace.branch||null,runtime:"codex",runtimeInstanceId:parentMeta?.runtimeInstanceId||null,environmentId:parentMeta?.environmentId??null,
          permissionProfile:agentPermissionModeFromStart({permissionProfile:spec.permissions}),
          parentThreadId,delegation:{id:delegationId,parentThreadId,task:spec.task,permission:spec.permissions,requestedPermission:spec.permission,isolation:spec.isolation==="inherit"?"shared":"worktree",requestedIsolation:spec.requestedIsolation,ownership:spec.ownership,model,createdAt:Date.now(),status:"running"},
          goal,goalBudgetBaselines:{toolCalls:0,childAgents:0,toolCallTelemetryComplete:true,childAgentTelemetryComplete:true},
        });
        const parentServerKey=codexThreadServerKeys.get(parentThreadId);if(parentServerKey)codexThreadServerKeys.set(childId,parentServerKey);
        recordCodexChildAgentEvidence(state,{id:childId,parentThreadId});codexThreadModels.set(childId,model||null);
      },
      startTurn:async({spec,workspace,childThread})=>{
        const model=spec.model||codexThreadModels.get(parentThreadId)||childThread.model||null,policy=delegationPolicies(spec.permissions,workspace.cwd);
        const delegationContext=delegationContextValue({parentThreadId,spec});
        const turnParams={threadId:String(childThread.id),cwd:workspace.cwd,approvalPolicy:policy.approvalPolicy,sandboxPolicy:policy.sandboxPolicy,input:[{type:"text",text:spec.task,textElements:[]}],additionalContext:{"trebell.delegation":{kind:"application",value:delegationContext}},...(model?{model}:{})};
        const turnStarted=await requestUpstream("turn/start",turnParams,{routeMessage:{method:"thread/read",params:{threadId:String(childThread.id)}},timeoutMs:120_000});
        state.updateThreadMeta(String(childThread.id),{delegation:{...state.threadMeta(String(childThread.id)).delegation,turnId:turnStarted?.turn?.id||null}});
        return turnStarted?.turn||null;
      },
      cleanupWorkspace:async({workspace})=>{if(workspace?.worktree)await cleanupPreparedDelegationWorkspace(workspace,{id:parentThreadId,cwd:parentMeta?.cwd||workspace.cwd,providerMeta:{environmentId:parentMeta?.environmentId??null}}).catch(()=>{})},
      markFailed:async({childThread,error})=>{
        const childId=String(childThread.id),meta=state.threadMeta(childId);
        state.updateThreadMeta(childId,{delegation:{...(meta.delegation||{}),status:"failed",error:error.message||String(error),failedAt:Date.now()}});
      },
      onStarted:async result=>{
        const childId=String(result.thread.id),publicThread={...result.thread,parentThreadId,agentRole:"delegate"};
        eventJournal.record({runtime:"codex",provider:codexRuntimeProvider(parentThreadId),environmentId:parentMeta?.environmentId??null,threadId:parentThreadId,turnId:result.turn?.id||null,category:"delegation",name:"delegation.started",status:"running",data:{delegationId:result.delegationId,childThreadId:childId,isolation:result.isolation,permissions:result.permission,branch:result.workspace?.branch||null}});
        relay.broadcast("thread/delegated",{threadId:parentThreadId,delegationId:result.delegationId,childThreadId:childId,thread:publicThread,turn:result.turn||null,workspace:result.workspace});
        result.thread=publicThread;
      },
    });
  }
  // The catalog app-server of one profile and environment: the server's own for the profile it runs in now, else one like it.
  async function codexCatalog(instance,environmentId=null){
    const own=codexInstance(catalogInstanceId())?.id===instance.id&&(state.settings().activeEnvironmentId||null)===(environmentId||null);
    const server=await catalogUnlessHeld(own?catalogAppServer():ensureCodexAppServer(instance.id,{environmentId:environmentId||null,ownerKey:"catalog"}));
    if(!server)throw new Error("Codex is being installed or updated. Try again once that has finished.");
    if(!server.targetUrl||server.error)throw new Error(server.error||"Codex app-server is unavailable");
    return server;
  }
  // Codex deleted the thread: everything Trebell keeps of it goes.
  function codexThreadDeleted(threadId){
    codexThreadModels.delete(threadId);codexFastThreads.delete(String(threadId));noteCodexTurnEnded(threadId);codexFeed.forget(threadId);codexAppServerExits.delete(String(threadId));agentRelay?.codexThreadGone?.(threadId);const meta=state.threadMeta(threadId);state.removeThreadMeta(threadId);
    setTimeout(()=>releaseCodexThreadServer(threadId).catch(()=>{}),0);
    // The thread's checkpoints and their refs go first, while its worktree, which reaches its repository, is still there.
    checkpoints.forgetThread(threadId).then(()=>meta?.cwd?worktreeCleanup.sweep({reason:"thread-delete",path:meta.cwd}):null).catch(error=>cleanupLogs.push({at:Date.now(),stream:"cleanup",text:safeLogText(error.message+"\n")}));
  }
  // The server's own requests to a catalog app-server, on a connection of their own that no window's hooks see: a read of a thread that
  // does not run, which must start nothing (src/codex-threads.mjs). One connection for each app-server.
  const codexReaders=new Map(),harnessSkills=createHarnessSkills({codex:folder=>codexRead(null,"skills/list",folder?{cwds:[folder]}:{})});
  async function codexRead(threadId,method,params={},{instanceId=null}={}){
    const meta=threadId?state.threadMeta(threadId):{},instance=codexInstance(instanceId||meta.runtimeInstanceId);if(!instance)throw new Error("Codex runtime profile was not found");
    const server=await codexCatalog(instance,threadId?meta.environmentId??null:instanceId?null:state.settings().activeEnvironmentId||null),url=server.targetUrl;
    let reader=codexReaders.get(url);
    if(!reader){
      const client=new CodexAppServerClient(url,{clientVersion:TREBELL_VERSION,token:server.wsToken,onClose:()=>{if(codexReaders.get(url)===reader)codexReaders.delete(url)}});
      reader={client,ready:client.connect()};codexReaders.set(url,reader);
      reader.ready.catch(()=>{if(codexReaders.get(url)===reader)codexReaders.delete(url);client.close()});
    }
    await reader.ready;return reader.client.request(method,params);
  }
  // The access level a Codex request names, also as it goes to Codex: Full access's granular policy reads as its "never".
  // What the server sends for the new UI names the level itself: Codex's own settings are the same for Supervised and Auto-accept edits.
  function codexPermissionProfilePatch(params={}){
    if(params._trebellPermissionMode)return {permissionProfile:String(params._trebellPermissionMode)};
    const hasPolicy=Object.prototype.hasOwnProperty.call(params,"permissionProfile")||Object.prototype.hasOwnProperty.call(params,"approvalPolicy")||Object.prototype.hasOwnProperty.call(params,"sandbox")||Object.prototype.hasOwnProperty.call(params,"sandboxPolicy");
    return hasPolicy?{permissionProfile:agentPermissionModeFromStart({...params,approvalPolicy:codexApprovalPolicyName(params.approvalPolicy)})}:{};
  }
  function withCodexRepositoryTools(message){
    if(message?.method!=="thread/start")return message;
    const params=message.params||{},existing=Array.isArray(params.dynamicTools)?params.dynamicTools:[];
    const repositoryNamespace=repositoryDynamicToolNamespace()[0];
    const dynamicTools=[...existing.filter(item=>String(item?.name||"")!=="trebell_repo"),repositoryNamespace];
    return {...message,params:{...params,dynamicTools}};
  }
  async function resolveCodexRepositoryTool(message){
    const params=message?.params||{};
    if(message?.method!=="item/tool/call"||params.namespace!=="trebell_repo")return null;
    const threadId=String(params.threadId||"").trim();
    if(!threadId)return {handled:true,result:{contentItems:[{type:"inputText",text:"A Trebell thread is required before querying repository intelligence."}],success:false}};
    const meta=state.threadMeta(threadId),root=meta?.cwd||null;
    if(!root)return {handled:true,result:{contentItems:[{type:"inputText",text:"The active thread has no pinned workspace for repository intelligence."}],success:false}};
    const definition=REPOSITORY_TOOL_DEFINITIONS.find(item=>item.name===params.tool);
    if(!definition)return {handled:true,result:{contentItems:[{type:"inputText",text:"Unknown Trebell repository tool: "+String(params.tool||"")}],success:false}};
    const environmentId=Object.prototype.hasOwnProperty.call(meta||{},"environmentId")?meta.environmentId:null,profile=environmentId?environments.get(environmentId):null;
    const io=profile&&profile.type!=="local"?createRemoteContextIo({environments,environmentId,root}):null;
    const handlers=repositoryToolHandlers({contextEngine,root,io,knowledgeService:repositoryKnowledge,environmentId});
    const traceBase={runtime:"codex",provider:codexRuntimeProvider(threadId),environmentId,threadId:threadId||null,turnId:params.turnId||null,category:"tool"};
    try{
      const args=parseRepositoryToolArguments(definition,params.arguments||{});
      const result=await invokeRepositoryTool(handlers,definition,args);
      eventJournal.record({...traceBase,name:"repository_tool.completed",status:"completed",data:{tool:definition.name}});
      return {handled:true,result:{contentItems:[{type:"inputText",text:JSON.stringify(result)}],success:true}};
    }catch(error){
      eventJournal.record({...traceBase,name:"repository_tool.completed",status:"failed",data:{tool:definition.name,message:error?.message||String(error)}});
      return {handled:true,result:{contentItems:[{type:"inputText",text:error?.message||String(error)}],success:false}};
    }
  }
  // The allowance ("Allow session") each approval the window is asked was read from as it came, by the request's params, until the
  // window answers it (onServerRequestAnswered).
  const codexApprovalAllowances=new WeakMap();
  // The files each Codex file change in progress touches, from its item/started, by thread, turn and item, until the item or its
  // turn completes: Codex's approval request for it names none (codexFileChanges). They go to the policy as the paths asked for, every
  // one of them, and to the window's card (trebellFileChanges), the first 200 of them.
  const codexFileChangeItems=new Map(),fileChangeKey=(threadId,turnId,itemId)=>[threadId,turnId,itemId].map(value=>String(value??"")).join("\0");
  function noteCodexFileChanges(message){
    const params=message?.params||{},item=params.item,threadId=String(params.threadId||"");if(!threadId)return;
    if((message.method==="item/started"||message.method==="item/completed")&&item?.type==="fileChange"&&item.id!=null){
      const key=fileChangeKey(threadId,params.turnId,item.id);codexFileChangeItems.delete(key);
      if(message.method==="item/started")codexFileChangeItems.set(key,codexFileChanges(item.changes));
      while(codexFileChangeItems.size>500)codexFileChangeItems.delete(codexFileChangeItems.keys().next().value);
      return;
    }
    if(!["turn/completed","thread/closed","thread/archived","thread/deleted"].includes(message.method))return;
    const prefix=threadId+"\0"+(message.method==="turn/completed"?String(params.turn?.id||params.turnId||"")+"\0":"");
    for(const key of [...codexFileChangeItems.keys()])if(key.startsWith(prefix))codexFileChangeItems.delete(key);
  }
  function codexApprovalFiles(message){
    const params=message?.params||{};
    if(message?.method==="applyPatchApproval")return codexFileChanges(params.fileChanges);
    return message?.method==="item/fileChange/requestApproval"?codexFileChangeItems.get(fileChangeKey(params.threadId,params.turnId,params.itemId))||[]:[];
  }
  // The access level a request of a thread is answered by: the thread's own, or for a thread with none of its own, a sub-agent Codex
  // spawned (spawn_agent), the one of the thread that spawned it (parentThreadId, up to the first that has one), as Codex runs a
  // sub-agent under its parent's approval policy. Such a thread was asked about as if Supervised: in Full access a call of an app's
  // tool showed its card, where "never" had run it unasked.
  function codexThreadAccess(threadId){
    let meta=threadId?state.threadMeta(threadId):null;
    for(let depth=0;meta&&!meta.permissionProfile&&meta.parentThreadId&&depth<8;depth++)meta=state.threadMeta(meta.parentThreadId);
    return meta?.permissionProfile||null;
  }
  // In Auto Codex's own reviewer judges Codex's steps, so what still comes here is the person's. On an app-server without it (an account that
  // has none, an older Codex) Trebell's rules let the routine ones pass.
  const codexForms=createCodexRequestForms();
  function codexReviews(threadId){
    const key=codexThreadServerKeys.get(String(threadId||"")),server=key?codexAppServers.get(key):appServer;
    return codexForms.reviews(server?.targetUrl);
  }
  function resolveCodexServerApproval(message){
    const params=message?.params||{},threadId=approvalThreadId(params)||null,meta=threadId?state.threadMeta(threadId):{},profile=codexThreadAccess(threadId)||"supervised";
    const resolved=resolveCodexApprovalByPolicy(message,{
      profile,workspace:meta?.cwd||null,
      rules:Array.isArray(state.settings().policyRules)?state.settings().policyRules:[],
      provenance:params?._meta?.provenance||params.provenance||"unknown",
      files:codexApprovalFiles(message),
    });
    if(!resolved?.policy)return null;
    const action=resolved.policy.action,base={runtime:"codex",provider:codexRuntimeProvider(threadId),environmentId:meta?.environmentId??state.settings().activeEnvironmentId??null,threadId,turnId:params.turnId||null,category:"policy"};
    const data={
      method:message.method,decision:resolved.policy.decision,reason:resolved.policy.reason,profile:resolved.policy.profile,
      action:action.action,kind:action.kind,riskLevel:action.riskLevel,reversibility:action.reversibility,idempotent:action.idempotent,
      externalSideEffect:action.externalSideEffect,pathInsideWorkspace:action.pathInsideWorkspace,networkHost:action.networkHost||null,provenance:action.provenance,
    };
    eventJournal.record({...base,name:"permission.requested",status:"pending",data:{method:message.method,action:action.action,kind:action.kind}});
    eventJournal.record({...base,name:"policy.decision",status:resolved.policy.decision.toLowerCase(),data});
    const askPerson=resolved.handled&&resolved.policy.decision===POLICY_ALLOW&&profile==="auto"&&codexReviews(threadId);
    if(!resolved.handled||askPerson){
      // A request the person would be asked: one of a kind "Allow session" allowed in this thread and mode is answered for them, unless
      // a rule of theirs asks about it (resolved.policy.rule), which asks every time.
      const kind=sessionApprovalKind(message.method,params),allowance=kind&&threadId?codexSessionApprovals.allowance(threadId,profile):null;
      if(allowance?.has(kind)&&!resolved.policy.rule){
        eventJournal.record({...base,name:"permission.resolved",status:"accept",data:{method:message.method,policyDecision:resolved.policy.decision,sessionAllowed:true}});
        return {handled:true,result:sessionApprovalResult(message.method)};
      }
      if(allowance&&message.params&&typeof message.params==="object")codexApprovalAllowances.set(message.params,{kind,allowance});
      return null;
    }
    eventJournal.record({...base,name:"permission.resolved",status:resolved.policy.decision==="ALLOW"?"accept":"decline",data:{method:message.method,policyDecision:resolved.policy.decision}});
    return {handled:true,result:resolved.result};
  }
  // Codex asks every connection that follows a thread, each under the same id. What Trebell answered on one stands for all of them: another
  // one's can be read only once the step is over and its files are let go, and would put a card for a step that is done. Only a request that
  // names its turn and its item is known again, by the whole of it: ids start again with a new app-server, and one that names no step could
  // be a new one, which is judged anew at the level of now.
  const codexAnswered=new Map();
  // Whether agents may use Trebell's browser and this computer, where each Codex thread works; a sub-agent's is its parent's (SETTINGS-ACCESS-01).
  // Codex keeps the tools a thread started with, so a call of one that is off is answered here, as a window that has none answers it.
  const codexTurnTools=createTurnTools(threadId=>{
    let meta=state.threadMeta(threadId);
    for(let depth=0;meta&&meta.parentThreadId&&depth<8;depth++)meta=state.threadMeta(meta.parentThreadId)||meta;
    return state.toolsOffIn({path:meta?.cwd??null,environmentId:meta?.environmentId??null});
  });
  function refuseCodexToolThatIsOff(message){
    const result=message?.method==="item/tool/call"?codexTurnTools.refusal(message.params):null;
    return result&&{handled:true,result};
  }
  function withCodexToolsAllowed(message){
    if(message?.method!=="thread/start")return message;
    const params=message.params||{},environmentId=params._trebellEnvironmentId===undefined?state.settings().activeEnvironmentId??null:params._trebellEnvironmentId;
    return {...message,params:threadStartWithout(params,state.toolsOffIn({path:params.cwd??null,environmentId}))};
  }
  async function resolveCodexServerRequest(message,{targetUrl=""}={}){
    const {turnId,itemId}=message?.params||{},key=turnId&&itemId?createHash("sha256").update(JSON.stringify([targetUrl,message.id,message.method,message.params])).digest("base64"):null;
    if(key&&codexAnswered.has(key))return codexAnswered.get(key);
    const answer=refuseCodexToolThatIsOff(message)||await resolveCodexRepositoryTool(message)||resolveCodexFullAccessToolCall(message)||resolveCodexServerApproval(message);
    if(key&&answer?.handled){codexAnswered.set(key,answer);if(codexAnswered.size>200)codexAnswered.delete(codexAnswered.keys().next().value)}
    return answer;
  }
  // In Full access Codex asks nothing but the prompts it lets through (codex-policy-adapter.mjs), and among them whether to run a call
  // of an app's or MCP server's tool that wants approval: Full access allows that call once, as the policy "never" ran it without asking.
  // Every other prompt (an app's or the browser's access, a form, a link, a verification) is the person's to answer, in the window.
  function resolveCodexFullAccessToolCall(message){
    if(!isCodexToolCallApproval(message))return null;
    const params=message.params||{},threadId=approvalThreadId(params)||null,meta=threadId?state.threadMeta(threadId):null;
    if(codexThreadAccess(threadId)!=="full")return null;
    eventJournal.record({runtime:"codex",provider:codexRuntimeProvider(threadId),environmentId:meta?.environmentId??state.settings().activeEnvironmentId??null,threadId,turnId:params.turnId||null,category:"policy",name:"permission.resolved",status:"accept",data:{method:message.method,profile:"full",kind:"mcpToolCall",server:params.serverName||null,tool:params._meta?.tool_name||null}});
    return {handled:true,result:CODEX_TOOL_CALL_ALLOWED_ONCE};
  }
  async function withCodexGoalContext(message){
    if(message?.method!=="turn/start")return message;
    const params=message.params||{},threadId=params.threadId?String(params.threadId):"";if(!threadId)return message;
    const runtimeContext={
      ...(params.additionalContext||{}),
      "trebell.runtime":{kind:"application",value:runtimeInstructions({harness:"Codex",model:params.model||codexThreadModels.get(threadId)||null})},
      // Codex's restart continuation is a turn with no message, which goes on from where the cut-off turn stopped: it is told the turn
      // was cut off and to check what its commands did before it repeats anything (restart-continuation.mjs).
      ...(params.turnTrigger==="trebell-restart-continuation"?{"trebell.restart_continuation":{kind:"application",value:RESTART_CONTINUATION_PROMPT}}:{}),
      // So is the turn that goes on because the person asked it to, with no message of theirs (WIRE-CONTINUE-01).
      ...(params.turnTrigger===CARRY_ON_TRIGGER?{"trebell.carry_on":{kind:"application",value:CARRY_ON_PROMPT}}:{}),
    };
    const goalContext=goalAdditionalContext(runtimeContext,durableCodexGoal(threadId));
    let additionalContext=continuityAdditionalContext(goalContext,durableCodexContinuity(threadId));
    const meta=state.threadMeta(threadId),projectPath=meta?.cwd||params.cwd||null;
    if(projectPath){
      const query=(Array.isArray(params.input)?params.input:[]).filter(item=>item?.type==="text").map(item=>String(item.text||"")).join("\n").slice(0,4000);
      try{
        const knowledge=await repositoryKnowledge.context({projectPath,environmentId:meta?.environmentId??null,query,limit:12,refresh:true});
        if(knowledge.context)additionalContext={...additionalContext,"trebell.repository_knowledge":{kind:"application",value:knowledge.context}};
      }catch(error){
        says("repository-knowledge",error?.message||String(error));
      }
    }
    if(additionalContext===params.additionalContext)return message;
    return {...message,params:{...params,additionalContext}};
  }
  // Every turn Codex starts through the relay, the window's and the server's own (verification, delegation), gets its context
  // here, split last so that Codex, which cuts a long value's middle out, takes each value whole. Each request that names Full access
  // names it with the policy that still lets an app's, an MCP server's and the browser's prompts through (withCodexFullAccessPolicy), and
  // each that sets how the thread's turns run names who answers what Codex asks (withCodexReviewer).
  async function transformCodexClientMessage(message){
    // The level is the one the message names, else the thread's: a check or a delegated task that the server starts goes on in it.
    const {_trebellPermissionMode,threadId}=message?.params||{},level=_trebellPermissionMode||(threadId?state.threadMeta(String(threadId))?.permissionProfile:null)||"supervised";
    return withCodexContextPieces(await withCodexGoalContext(withCodexRepositoryTools(withCodexToolsAllowed(withCodexReviewer(withCodexAuto(withCodexSupervision(withCodexFullAccessPolicy(message),level),level),level)))));
  }
  // The Codex turns each thread runs, as the relay sees them pass (turn/started, or a turn-start's answer, until turn/completed, or a
  // read of the thread that finds it idle), and the threads whose files Edit from here is restoring: the restore refuses a thread that
  // runs or is starting a turn, a turn start that comes meanwhile is refused (startsCodexTurn), and one Codex starts by itself
  // meanwhile (a goal's next turn) is noted, so the restore puts the files back as they were.
  const codexRunningTurns=new Map(),restoringThreads=new Map();
  // Each running Codex turn's token usage over all its model requests, from the thread's running total (codex-turn-usage.mjs).
  const codexTurnUsage=createCodexTurnUsage();
  // The threads a read or resume found running a turn it did not name, whose start no window saw (noteCodexTurnResumed).
  const codexUnnamedTurns=new Set();
  // The turns that ended, newest last. One that fails at once can end before Codex answers the request that started it: that answer must
  // not have the thread working again, for a turn whose end has come and gone.
  const codexEndedTurns=new Set();
  // What the thread feed knows of each Codex thread (docs/ui-spec/15-wire.md WIRE-FEED-03): whether a turn of it runs and what of it waits
  // on the person, from the records above, and how its last turn went, from Codex's own messages; the agent relay's feed reads it.
  const codexFeed=createCodexFeedStatus({
    running:threadId=>codexRunningTurns.has(threadId)||codexUnnamedTurns.has(threadId),
    waits:threadId=>[...(codexTurnWaits.get(threadId)?.values()||[])],
  });
  // A thread's own app-server that died (it had served, nothing stopped or released it): how it ended, what it said of why (reason,
  // codexStopReason), whether a turn ran on it, and all of that in the thread's words (message, codexAppServerExitText), by
  // thread. Each resume of the thread names it (trebellAppServerExit) until the thread's next turn starts, so the app can say once,
  // in the thread, what happened, however often it reconnects.
  const codexAppServerExits=new Map();
  function noteCodexAppServerExit(server,code,signal){
    if(closing||server.stopping||!server.readyAt||codexAppServers.get(server.poolKey)!==server)return;
    const at=Date.now(),reason=codexStopReason(server.logs),exits=[];
    for(const [threadId,key] of [...codexThreadServerKeys]){
      if(key!==server.poolKey)continue;
      const exit={id:randomUUID(),code:Number.isInteger(code)?code:null,signal:signal||null,...(reason?{reason}:{}),at,turnRunning:codexRunningTurns.has(threadId)};exit.message=codexAppServerExitText(exit);exits.push(exit);
      codexAppServerExits.delete(threadId);codexAppServerExits.set(threadId,exit);
      noteCodexTurnEnded(threadId);codexSessionApprovals.end(threadId);
    }
    // What it wrote last can come after its exit, until its output closes.
    server.child?.once("close",()=>{const said=codexStopReason(server.logs);if(said)for(const exit of exits){exit.reason=said;exit.message=codexAppServerExitText(exit)}});
    while(codexAppServerExits.size>200)codexAppServerExits.delete(codexAppServerExits.keys().next().value);
  }
  function noteCodexTurnStarted(threadId,turnId){
    const id=String(threadId||"");if(!id)return;
    codexAppServerExits.delete(id);
    const restoring=restoringThreads.get(id);if(restoring)restoring.turnStarted=true;
    if(!turnId){codexFeed.changed(id);return}
    codexUnnamedTurns.delete(id);let turns=codexRunningTurns.get(id);if(!turns)codexRunningTurns.set(id,turns=new Set());turns.add(String(turnId));
    codexFeed.started(id,turnId);
  }
  // A read or resume that finds the thread running a turn: one Codex started while no window showed the thread (a goal's next turn)
  // was never seen to start. The turn the answer names in progress runs; an answer with no turns (excludeTurns, the app's own
  // resume) leaves it to the turn of the thread's next usage update. That turn's updates then count toward it (codexTurnUsage).
  function noteCodexTurnResumed(threadId,thread){
    const id=String(threadId||""),named=(Array.isArray(thread?.turns)?thread.turns:[]).findLast(turn=>turn?.id&&(turn.status==="inProgress"||turn.status?.type==="active"));
    if(named){if(!codexRunningTurns.get(id)?.has(String(named.id)))noteCodexTurnStarted(id,named.id);return}
    codexUnnamedTurns.delete(id);codexUnnamedTurns.add(id);while(codexUnnamedTurns.size>500)codexUnnamedTurns.delete(codexUnnamedTurns.values().next().value);
    codexFeed.changed(id);
  }
  function noteCodexTurnEnded(threadId,turnId=null){
    // The thread feed reads the thread again once this is done (codexFeed).
    const id=String(threadId||""),turns=codexRunningTurns.get(id);codexUnnamedTurns.delete(id);codexTurnWaits.delete(id);codexFeed.changed(id);if(!turns)return;
    if(turnId)turns.delete(String(turnId));else turns.clear();
    if(turns.size)return;
    codexRunningTurns.delete(id);
    // An app-server whose release waited for this turn stops now, unless a turn of another thread still runs on it.
    // The thread's next message waits for that and goes to another (codexThreadReleases).
    const key=codexThreadServerKeys.get(id);if(key&&codexHeldReleases.has(key))void releaseCodexThreadServer(id).catch(()=>{});
  }
  // A turn runs in the thread now, in any window: a relay harness's (Trebell Native, Claude Code, the ACP harnesses) or a Codex turn
  // that runs or whose start is on its way.
  function threadTurnRuns(threadId){
    const id=String(threadId||"");if(!id)return false;
    if(agentThreads.getMetadata(id)?.status?.type==="active"||codexRunningTurns.has(id))return true;
    return relay.requestsInProgress(({method,params})=>startsCodexTurn(method)&&String(params?.threadId||"")===id)>0;
  }
  function markCodexTurnActive(threadId,turnId){
    if(!threadId||!turnId)return;
    state.updateThreadMeta(threadId,{active:true,restartRecovery:{runtime:"codex",bootId,threadId,turnId,status:"active",startedAt:Date.now(),uncertainTools:[]}});
  }
  function clearCodexRecovery(threadId,status="completed",message=null){
    if(!threadId)return;
    const meta=state.threadMeta(threadId),current=meta?.restartRecovery,finishedAt=Date.now();let codexTurnTimings=Array.isArray(meta?.codexTurnTimings)?meta.codexTurnTimings:[];
    if(current?.runtime==="codex"&&current.turnId&&Number(current.startedAt)){
      const timing={id:String(current.turnId),startedAt:Math.floor(Number(current.startedAt)/1000),durationMs:Math.max(0,finishedAt-Number(current.startedAt)),status};
      codexTurnTimings=[...codexTurnTimings.filter(item=>String(item?.id||item?.turnId||"")!==timing.id),timing].slice(-500);
    }
    state.updateThreadMeta(threadId,{active:false,codexTurnTimings,restartRecovery:current?{...current,bootId,status,finishedAt,...(message?{message}:{})}:undefined,restartContinuations:undefined});
  }
  function codexRecoverySnapshot(){
    const enabled=Boolean(state.settings().continueThreadsAfterRestart);
    const items=[],blocked=[];
    for(const [threadId,meta] of Object.entries(state.listThreadMeta())){
      const recovery=meta?.restartRecovery;
      if(recovery?.runtime==="codex"&&recovery?.status==="pending"&&recovery.bootId!==bootId&&recovery.turnId)items.push({threadId,turnId:recovery.turnId,startedAt:recovery.startedAt||null});
      if(recovery?.runtime==="codex"&&recovery?.status==="blocked"&&recovery.bootId!==bootId&&recovery.turnId)blocked.push({threadId,turnId:recovery.turnId,startedAt:recovery.startedAt||null,message:recovery.message||null,uncertainTools:Array.isArray(recovery.uncertainTools)?recovery.uncertainTools:[]});
    }
    return {enabled,bootId,items,blocked};
  }

  // keepFollowed: a harness, a profile or an environment was picked. Each thread the server follows for the new UI (src/codex-threads.mjs)
  // runs in a profile and an environment of its own, so its app-server goes on, with its turn: only what a pick decides starts again.
  async function restartAppServer({keepFollowed=false}={}){
    const keep=key=>keepFollowed&&[...codexThreadServerKeys].some(([threadId,threadKey])=>threadKey===key&&relay.followers(threadId,{own:true})>0);
    // A start on its way that has not gone through the start gate ends (endCodexStarts), as the app-servers but Git text's stop: an
    // install of Codex can hold it there for minutes, and it would start with the profile and environment from before. A catalog still
    // starting is stopped too: the first stop takes it once it has spawned, and the second one a start that spawned after. Neither a
    // catalog start nor the one started again is waited for while an install holds it at the gate (catalogUnlessHeld).
    endCodexStarts(()=>true);
    await stopCodexAppServers({keepGitText:true,keep});await catalogUnlessHeld(appServerStart);await stopCodexAppServers({keepGitText:true,keep});
    appServer={logs:[],idle:true};appServerStart=null;
    if(mock||agentRuntimes.activeRuntime()==="codex")await catalogUnlessHeld(catalogAppServer());
    return appServer;
  }

  function importedHistorySourceIds(){
    const ids=new Set();
    for(const meta of Object.values(state.listThreadMeta())){
      if(meta?.deletedAt)continue;
      const sourceId=String(meta?.historyImport?.sourceId||"").trim();if(sourceId)ids.add(sourceId);
    }
    for(const thread of agentThreads.list()){
      const sourceId=String(thread?.providerMeta?.historyImport?.sourceId||"").trim();if(sourceId)ids.add(sourceId);
    }
    return ids;
  }
  async function localAgentHistory(){
    const candidates=await scanLocalAgentHistory({
      env,
      excludeHomes:catalogCodexHomes(),
      includeClaude:env.TREBELL_HISTORY_DISABLE_CLAUDE!=="1",
    });
    const imported=importedHistorySourceIds();
    return {candidates,publicCandidates:candidates.map(candidate=>publicHistoryCandidate(candidate,{alreadyImported:imported.has(candidate.id)}))};
  }
  async function importAgentHistory(sourceIds=[]){
    const ids=[...new Set((sourceIds||[]).map(value=>String(value||"").trim()).filter(Boolean))].slice(0,50);
    if(!ids.length)throw new Error("Choose at least one history session to import");
    const {candidates}=await localAgentHistory();const byId=new Map(candidates.map(candidate=>[candidate.id,candidate]));
    const importedSources=importedHistorySourceIds();const results=[];let codexClient=null;
    try{
      for(const id of ids){
        const candidate=byId.get(id);
        if(!candidate){results.push({id,status:"error",error:"History session is no longer available"});continue}
        if(importedSources.has(id)){results.push({id,source:candidate.source,status:"skipped",reason:"already_imported"});continue}
        try{
          if(candidate.source==="claude"){
            const result=await importClaudeHistory(agentThreads,candidate);
            const thread=result.thread;
            state.updateThreadMeta(thread.id,{cwd:candidate.cwd,environmentId:null,historyImport:{source:"claude",sourceId:id,providerSessionId:candidate.providerSessionId,importedAt:Date.now()}});
            state.touchProject(candidate.cwd,{environmentId:null});
            importedSources.add(id);
            results.push({id,source:"claude",status:result.status,threadId:thread.id});
            continue;
          }
          if(candidate.source==="codex"){
            if(selectedAgentRuntime!=="codex")throw new Error("Switch the active coding harness to Codex before importing Codex history");
            if(state.settings().activeEnvironmentId)throw new Error("Codex history import is local-only. Switch the active environment to Local machine first");
            await catalogAppServer().catch(()=>{});
            if(!appServer?.targetUrl||appServer?.environment)throw new Error("Local Codex app-server is not available");
            if(!await waitForAppServer(appServer,appPort,APP_SERVER_READY_MS*agentRuntimes.checkTime()))throw new Error("Local Codex app-server is not ready");
            if(!codexClient){codexClient=new CodexAppServerClient(appServer.targetUrl,{clientVersion:TREBELL_VERSION,token:appServer.wsToken});await codexClient.connect()}
            const forked=await codexClient.forkFromRollout({threadId:candidate.providerSessionId,path:candidate.sourcePath,cwd:candidate.cwd});
            const threadId=String(forked?.thread?.id||"").trim();if(!threadId)throw new Error("Codex did not return the imported thread");
            if(candidate.title)await codexClient.request("thread/name/set",{threadId,name:candidate.title}).catch(()=>{});
            state.updateThreadMeta(threadId,{cwd:candidate.cwd,environmentId:null,historyImport:{source:"codex",sourceId:id,sourceThreadId:candidate.providerSessionId,importedAt:Date.now()}});
            state.touchProject(candidate.cwd,{environmentId:null});
            importedSources.add(id);
            results.push({id,source:"codex",status:"imported",threadId});
            continue;
          }
          results.push({id,source:candidate.source,status:"error",error:"Unsupported history source"});
        }catch(error){results.push({id,source:candidate.source,status:"error",error:error instanceof Error?error.message:String(error)})}
      }
    }finally{codexClient?.close()}
    return results;
  }
  // of: one Codex profile's own models, on this computer. Without it those of the profile the app runs.
  async function codexNativeModelCatalog(of=null){
    const instance=of||(agentRuntimes.activeRuntime()==="codex"?agentRuntimes.activeInstance():codexInstance());
    if(!instance)throw new Error("Codex runtime profile was not found");
    // An install of Codex that holds the catalog's start is not waited out (catalogUnlessHeld): the list says why it has no models.
    const server=await (of?codexCatalog(of).catch(error=>({error:error instanceof Error?error.message:String(error)})):catalogUnlessHeld(catalogAppServer()));
    if(!server)throw new Error("Codex is being installed or updated. Its models are listed once that has finished.");
    if(!server?.targetUrl||server.error)throw new Error(server?.error||"Codex app-server is unavailable");
    if(!mock&&!await waitForAppServer(server,server.appPort||appPort,APP_SERVER_READY_MS*agentRuntimes.checkTime()))throw new Error("Codex app-server is not ready");
    const client=new CodexAppServerClient(server.targetUrl,{clientVersion:TREBELL_VERSION,token:server.wsToken});
    try{
      await client.connect();
      const account=await client.request("account/read",{}).catch(()=>null);
      if(account?.requiresOpenaiAuth&&!account?.account)throw new Error("Codex has no account signed in. Sign in to Codex in Settings, then try again.");
      // The tier the person's own Codex config runs new threads at (config/read for no folder, so no project's layers), read beside
      // the model list: each model that lists it takes it as its default tier, which the Speed picker shows while
      // nothing is picked (withConfiguredCodexServiceTier). A Codex that cannot say within 3 s leaves the list as Codex gave it.
      let tierTimer=null;
      const configuredTier=Promise.race([client.request("config/read",{includeLayers:false}).then(answer=>answer?.config?.service_tier??null,()=>null),new Promise(resolve=>{tierTimer=setTimeout(resolve,3000,null)})]).finally(()=>clearTimeout(tierTimer));
      const rows=[],seen=new Set();let cursor=null;
      for(let page=0;page<20;page++){
        const result=await client.request("model/list",cursor?{cursor}:{});
        for(const row of result?.data||[]){
          const id=String(row?.id||row?.model||"").trim();if(!id||row?.hidden||seen.has(id))continue;seen.add(id);rows.push(row);
        }
        const next=String(result?.nextCursor||"").trim();if(!next||next===cursor)break;cursor=next;
      }
      const models=rows.map(row=>String(row.id||row.model)),serviceTier=await configuredTier;
      const metadata=withConfiguredCodexServiceTier(rows,serviceTier).map(row=>({
        ...row,id:String(row.id||row.model),name:String(row.displayName||row.id||row.model),provider:"codex",agent:"Codex",
        reasoningEfforts:Array.isArray(row.supportedReasoningEfforts)?row.supportedReasoningEfforts:undefined,
        defaultReasoningEffort:row.defaultReasoningEffort||null,modelOptions:codexModelOptions(row),
      }));
      return {models,defaultModel:codexStartingModel(rows),metadata:{provider:"codex",agentRuntime:"codex",source:"codex-model-list",models:metadata}};
    }finally{client.close()}
  }

  // A catalog answers for the runtime and provider selected when it was asked for: a harness switch can land while the list loads,
  // and the app keeps only a catalog named for the runtime it shows, so the payload must never name the newly selected one.
  // of (harnessDestination): one harness's profile, or one of Native's providers, whichever harness is active.
  async function selectedModels({nativeProviderCatalog=null,of=null}={}){
    const runtime=of?.harness||selectedAgentRuntime,provider=of?.provider||selectedProvider;
    const mergeCustom=catalog=>withCustomModels(catalog,{customModels:state.settings().customModels,runtime,provider});
    const finish=catalog=>{
      const merged=mergeCustom(catalog);
      const normalized={...merged,metadata:{...(merged.metadata||{}),models:(merged.metadata?.models||[]).map(withNormalizedModelCapabilities)}};
      if(runtime==="native")rememberNativeModelContextWindows(normalized);
      // joined: the same list with the person's own models as they are when it is asked for (ownModelsChanged).
      return {...normalized,scope:{agentRuntime:runtime,provider},joined:()=>finish(catalog)};
    };
    if(runtime==="codex"){
      if(mock)return finish({models:["gpt-6-astra","gpt-5.6-sol","gpt-5.6-terra"],metadata:{provider:"codex",agentRuntime:"codex",source:"mock-codex",models:["gpt-6-astra","gpt-5.6-sol","gpt-5.6-terra"].map(id=>({id,name:id,provider:"codex",agent:"Codex"}))}});
      return finish(await codexNativeModelCatalog(of?.instance??null));
    }
    if(runtime!=="native"){
      const result=of?await agentRuntimes.models(of.instance,{environmentId:null}):await agentRuntimes.models(agentRuntimes.activeInstance());
      return finish({models:result.models||[],defaultModel:result.preferred||null,metadata:{provider:runtime,agentRuntime:runtime,source:result.source,models:result.metadata||[]},error:result.error||null,...(result.inventory?{inventory:result.inventory}:{})});
    }
    if(mock) return finish({models:fakeModels(provider),defaultModel:fakeDefaultModel(provider),metadata:{provider:provider,models:fakeModels(provider).map(id=>({id,provider:provider}))}});
    const result=nativeProviderCatalog||await providers.models(provider);
    // Native's default is the provider's measured model when the catalog lists it (native-configuration.mjs), so a person who picks
    // no model runs the configuration the benchmarks measured; else the catalog's own.
    return finish({models:result.models||[],defaultModel:nativeDefaultModel(provider,result.models||[],result.defaultModel||null),metadata:{provider:provider,source:result.source,models:result.metadata||[]},error:result.error||null});
  }
  // The catalog the agent relay's submit checks a send's model against (src/turn-submit.mjs keptModelCatalog), kept for the harness and
  // provider picked: the classic window checks against the list it loaded, while a provider's model list is a request to the provider
  // each time, so a send is given the kept one at once and an old one is read again behind it. The list a window loads (/api/models)
  // is kept for the next send too. The submit asks for a fresh read when the model is not in the kept list.
  // Another harness's list belongs to one profile and environment, even when the next profile offers a model of the same name.
  const submitScope=(runtime,provider)=>{
    if(runtime==="native"||!HARNESS_SENDERS.includes(runtime))return runtime+"\0"+provider;
    const selected=state.settings();
    return JSON.stringify([runtime,provider,selected.agentRuntimeInstanceId,selected.activeEnvironmentId??null]);
  };
  const submitCatalog=keptModelCatalog({
    read:selectedModelsPayload,scope:()=>submitScope(selectedAgentRuntime,selectedProvider),
    log:message=>{relayLog.push({at:Date.now(),stream:"Trebell Code",text:safeLogText(String(message)+"\n")});if(relayLog.length>250)relayLog.splice(0,relayLog.length-250)},
  });
  // A thread's composer and its send ask for the thread's own harness and profile, whichever harness is active. A profile that was named
  // is never replaced by another of its harness. Null for a harness this server takes no sends for, or without such a profile.
  function harnessDestination({harness,profile=null,provider=null}={}){
    if(harness==="native")return {harness,provider:String(provider||state.settings().modelProvider||selectedProvider),instance:null};
    const instance=HARNESS_SENDERS.includes(harness)?harnessProfile({instances:agentRuntimes.instances(),settings:state.settings(),harness,requested:profile}):null;
    return instance?{harness,provider:null,instance}:null;
  }
  async function harnessLimits({harness,profile=null,cwd=null}){
    const destination=["claude","codex"].includes(harness)?harnessDestination({harness,profile}):null;if(!destination?.instance||mock)return {limits:{}};
    if(harness==="codex")return {limits:codexAccessLimits((await codexRead(null,"configRequirements/read",{},{instanceId:destination.instance.id}))?.requirements)};
    const settings=await readClaudeSettings({cwd:cwd&&existsSync(cwd)?cwd:null,env:agentRuntimes.childEnv(destination.instance)});
    return claudeLimits(settings,async()=>(await harnessCatalog(destination).models())?.metadata?.models??[]);
  }
  // The lists of those destinations, kept as the active harness's is (submitCatalog), the ones used last of them.
  const harnessCatalogs=new Map(),destinationKey=({harness,provider,instance})=>JSON.stringify([harness,provider,instance?.id??null]);
  function harnessCatalog(destination){
    const key=destinationKey(destination),asked={harness:destination.harness,provider:destination.provider,profile:destination.instance?.id??null};
    const kept=harnessCatalogs.get(key)||keptModelCatalog({
      read:()=>{const now=harnessDestination(asked);if(!now)throw new Error("This profile is turned off or gone.");return selectedModelsPayload(now)},scope:()=>key,
      log:message=>{relayLog.push({at:Date.now(),stream:"Trebell Code",text:safeLogText(String(message)+"\n")});if(relayLog.length>250)relayLog.splice(0,relayLog.length-250)},
    });
    harnessCatalogs.delete(key);harnessCatalogs.set(key,kept);
    if(harnessCatalogs.size>24)harnessCatalogs.delete(harnessCatalogs.keys().next().value);
    return kept;
  }
  // Every list of models that was read since the server started. Asking for it reads none.
  const knownLists=()=>[submitCatalog,...harnessCatalogs.values()].map(kept=>kept.known()).filter(Boolean);
  // Whether a harness, for Trebell Native a provider, lists a model by itself, or null while no list of it was read.
  function modelListed({runtime,provider,model}){
    const lists=knownLists().filter(list=>list.agentRuntime===runtime&&(runtime!=="native"||list.provider===provider)&&list.models.length);
    return lists.length?lists.some(list=>list.models.includes(model)&&!list.metadata?.models?.some(row=>row?.id===model&&row.custom)):null;
  }
  // The submit's own read of a list (src/turn-submit.mjs turnModel). What the active harness shares with it is not read twice.
  function modelsForSend({harness=null,profile=null,provider=null,fresh=false}={}){
    if(!harness||(harness==="native"&&selectedAgentRuntime==="native"&&(!provider||provider===selectedProvider)))return submitCatalog.models({fresh});
    const destination=harnessDestination({harness,profile,provider});
    if(!destination)throw new Error("This profile is turned off or gone.");
    return harnessCatalog(destination).models({fresh});
  }
  const joinedAgain=new WeakMap();
  // The person changed a model of their own (PROVIDER-OWN-01): every list that was read is joined to them again, and none is read for it.
  const ownModelsChanged=()=>{for(const kept of [submitCatalog,...harnessCatalogs.values()])kept.renew(payload=>joinedAgain.get(payload)?.()??payload)};
  async function selectedModelsPayload(of=null){return modelsPayload(of,await selectedModels({of}))}
  function modelsPayload(of,catalog){
    const runtime=catalog.scope.agentRuntime,payload={
      ...(runtime==="native"?{provider:catalog.scope.provider}:{}),
      agentRuntime:runtime,
      ...(of?.instance?{agentRuntimeInstanceId:of.instance.id}:{}),
      ready:runtime==="native"?providerReady(catalog.scope.provider):true,
      models:catalog.models||[],
      defaultModel:catalog.defaultModel||null,
      metadata:catalog.metadata||null,
      error:catalog.error||null,
      ...(catalog.inventory?{inventory:catalog.inventory}:{}),
    };
    joinedAgain.set(payload,()=>modelsPayload(of,catalog.joined()));
    return payload;
  }
  async function runtimeRefreshPayload(req,{agentSnapshot=null}={}){
    const runtime=selectedAgentRuntime,provider=selectedProvider;
    const [bootstrap,catalog]=await Promise.all([
      bootstrapPayload(req,{agentSnapshot}),
      selectedModelsPayload().catch(error=>({
        ...(runtime==="native"?{provider}:{}),
        agentRuntime:runtime,
        ready:false,
        models:[],
        defaultModel:null,
        metadata:null,
        error:error instanceof Error?error.message:String(error),
      })),
    ]);
    return {bootstrap,catalog};
  }

  async function nativeProviderTurn(request={}){
    const provider=normalizeProviderId(request.provider||selectedProvider),model=String(request.model||"").trim();if(!model)throw new Error("Trebell Native requires a model.");
    if(mock){
      const last=[...(request.messages||[])].reverse().find(message=>message?.role==="user"),content=typeof last?.content==="string"?last.content:"";
      return {id:"mock-native-"+randomUUID(),provider,model,text:`Mock Trebell Native reply: ${content}`.trim(),toolCalls:[],finishReason:"stop",status:"completed",usage:{inputTokens:0,outputTokens:0,totalTokens:0,cachedInputTokens:0,cacheWriteInputTokens:0},raw:{mock:true}};
    }
    if(!knownModelProvider(request.provider||selectedProvider))throw Object.assign(new Error("Trebell Native cannot use this thread's model provider because it is not available. Choose a model provider in Settings > Agents & models."),{retryable:false});
    if(isRetiredProviderModel(model))throw Object.assign(new Error("Trebell Native cannot use this thread's model because it is no longer available. Choose another model and send again."),{retryable:false});
    // The one provider turn the benchmark runner sends too (native-provider-turn.mjs): the shared transport options and reasoning
    // context, and a draft's stream observer passed as options only.
    const refused=providers.watchTurn(provider);
    return sharedNativeProviderTurn(providers,request,{provider}).catch(error=>{refused(error);throw error});
  }
  // A provider's state for a window: its key's, how that key did last, and who stands on it (PROVIDER-KEY-01). Mock mode asks no provider,
  // so a key saved there works.
  function providerState(id){
    const {name,official,hasKey,keySource,keyVariable,keyCheck,test}=providers.status(id),profiles=profilesOnKey(agentRuntimes.instances(),id).filter(item=>item.enabled!==false).map(item=>item.id);
    const inCodex=[...codexRunningTurns.keys()].filter(threadId=>profiles.includes(String(state.threadMeta(threadId).runtimeInstanceId||""))).length;
    return {id,name,official,fixedModels:Boolean(providers.get(id).staticModels),hasKey,keySource,keyVariable,variableBehind:providers.variableBehind(id),keyCheck,test:mock&&hasKey?{ok:true,atMs:Date.now(),status:200,reason:null}:test,
      usedBy:{native:id===selectedProvider,profiles,shortTexts:writesShortTexts(id),threads:(agentRelay?.workingOn?.({provider:id,instanceIds:profiles}).length||0)+inCodex}};
  }
  // What About tells when something is wrong (src/about-service.mjs). Codex and its app-server write to one log with Trebell's messages.
  const about=createAbout({
    appVersion:TREBELL_VERSION,environment:env,harnesses:agentRuntimes,
    failures:({runtime=null,limit})=>eventJournal.list({runtime,category:"runtime",name:"error",limit:Math.min(limit*2,200)}).filter(entry=>entry.data?.message).slice(0,limit),
    programLines(instance){
      const server=instance.kind==="codex"?[...codexAppServers.values(),appServer].find(item=>item?.runtimeInstanceId===instance.id&&item.child&&!childEnded(item.child)):null;
      return {pid:server?.child.pid??null,lines:(server?.logs??[]).filter(({stream})=>stream==="stdout"||stream==="stderr")};
    },
    recordOf:instance=>instance.kind==="claude"?hideHomes(claudeSessionsPlace({homePath:instance.homePath,configDir:env.CLAUDE_CONFIG_DIR,environment:agentRuntimes.activeEnvironment()})):null,
    provider:()=>providerState(selectedProvider),own:()=>[...ownLog,...relayLog,...cleanupLogs],hide:hideHomes,
    threadNames(threadId){const thread=agentThreads.getMetadata(threadId),meta=state.threadMeta(threadId);return [thread?.name,basename(String(thread?.cwd||meta?.cwd||""))]},
    names:()=>[...state.projects().flatMap(({name,path})=>[name,basename(String(path||""))]),...agentRuntimes.instances().map(({displayName})=>displayName),...state.environments().map(({name})=>name)]
      .filter(name=>name&&!harnessNames.has(name)),
  });
  async function sourceControlWritingContext(cwd,environmentId,{includeRepositoryInstructions=false,includeReviewTemplate=false}={}){
    const subjects=includeRepositoryInstructions?await inSourceControlEnvironment(environmentId,()=>sourceControlRecentCommitSubjects(cwd,{limit:10})).catch(()=>[]):[];
    const instructions=[];const paths=[];
    if(includeRepositoryInstructions)paths.push("AGENTS.md","CLAUDE.md","CONTRIBUTING.md");
    for(const relativePath of [...new Set(paths)]){
      try{
        const filePath=remoteEnvironmentProfile(environmentId)?relativePath:join(cwd,relativePath);
        const file=await environmentWorkspaceFile(filePath,12_000,{root:cwd,environments,environmentId});
        // CLAUDE.md is often a link to AGENTS.md or a copy of it: a file that says what one already added says is left out.
        const content=String(file.content||"").trim();if(content&&!instructions.some(item=>item.content===content))instructions.push({path:relativePath,content});
      }catch{}
    }
    const reviewTemplate=includeReviewTemplate
      ?await inSourceControlEnvironment(environmentId,()=>sourceControlPullRequestTemplate(cwd)).catch(()=>null)
      :null;
    return {subjects,instructions,reviewTemplate};
  }
  // Short texts by a model the person picked for them (PROVIDER-TEXTS-01). What a provider's model used for one stands in the records, on no thread and as no turn.
  const shortTexts=createShortTexts({
    providers,fetchImpl,rowOf:(provider,model)=>knownLists().find(list=>list.agentRuntime==="native"&&list.provider===provider)?.metadata?.models?.find(row=>row?.id===model)??null,
    used:({provider,model,usage})=>state.recordUsage({id:"text:"+randomUUID(),runtime:"native",provider,model,usage,kind:"text",billed:"use"}),
  });
  // Whether a provider writes them for any project, for the question before its key goes.
  function writesShortTexts(id){
    const settings=state.settings();
    return [settings,...Object.values(settings.environmentDefaults||{}),...state.projects().map(project=>project.settingsOverrides)].some(own=>own?.shortTexts?.provider===id);
  }
  function sourceControlTextGenerator(){
    if(selectedAgentRuntime==="native")return {runtime:"native",generatedWith:MODEL_PROVIDERS[selectedProvider]?.name||selectedProvider};
    return {runtime:selectedAgentRuntime,generatedWith:agentRuntimes.definitions().find(item=>item.id===selectedAgentRuntime)?.name||selectedAgentRuntime};
  }
  // Who writes a text for a thread of of's harness, profile and provider: the model the person picked for short texts, else that harness, else, for a
  // request that names none, as the classic UI's, the active one with its own Git text model first.
  function textWriter({harness=null,profile=null,provider=null,model=null},{shortTexts:choice,sourceControlTextModel}){
    const named=harness?harnessDestination({harness,profile,provider}):null;
    if(harness&&!choice&&!named)throw new Error("This thread's profile is turned off or gone, so it cannot write this text.");
    if(choice)return {choice,generator:choice.address?{runtime:"program",generatedWith:"A program on this computer"}:{runtime:"native",generatedWith:MODEL_PROVIDERS[choice.provider].name},instance:null,provider:choice.provider??null,models:[choice.model]};
    if(named)return {choice:null,generator:named.instance?{runtime:harness,generatedWith:named.instance.name||agentRuntimes.nameOf(harness)}:{runtime:"native",generatedWith:MODEL_PROVIDERS[named.provider]?.name||named.provider},instance:named.instance,provider:named.provider,models:[model]};
    const generator=sourceControlTextGenerator();
    return {choice:null,generator,instance:generator.runtime==="native"?null:agentRuntimes.activeInstance(),provider:selectedProvider,models:[sourceControlTextModel,model]};
  }
  async function sourceControlTextRequest({cwd,environmentId,kind,of={},signal=null}){
    // Snapshot the writer first so a harness switch during the diff cannot route this prompt somewhere else.
    const scoped=state.projectSettings(cwd,environmentId).effective,{choice,generator,instance:harnessInstance,provider:writingProvider,models}=textWriter(of,scoped);
    const style=scoped.sourceControlTextStyle||"repository";const selectedModel=models.find(Boolean)||null;
    // Trebell Native assumes no model: with no Git text model set and none chosen in the composer (a provider that names no
    // default), it says what to do instead of the provider's "Provider turn requires a model.", before the diff is read.
    if(generator.runtime==="native"&&!selectedModel)throw new Error("Choose a model in the composer first, or set a Git text model in Settings.");
    const customInstructions=String(scoped.sourceControlCustomInstructions||"").trim();const followTemplates=scoped.sourceControlFollowTemplates!==false;
    const diff=kind==="review"
      ?await inSourceControlEnvironment(environmentId,()=>sourceControlReviewRangeContext(cwd))
      :await environmentWorkspaceDiff(cwd,{environments,environmentId,asStored:true});
    const context=await sourceControlWritingContext(cwd,environmentId,{includeRepositoryInstructions:style==="repository",includeReviewTemplate:kind==="review"&&followTemplates});
    const recent=context.subjects.length?"Recent commit subjects:\n"+context.subjects.map(subject=>"- "+subject).join("\n")+"\n\n":"";
    const instructions=context.instructions.length?"Repository guidance:\n"+context.instructions.map(item=>"### "+item.path+"\n"+item.content.slice(0,6000)).join("\n\n")+"\n\n":"";
    const template=context.reviewTemplate?"Repository pull request template:\n"+String(context.reviewTemplate).slice(0,8000)+"\n\n":"";
    // The project's Git text style, as a note right after the prompt's first line (git-text-style.mjs).
    const styleNote=gitTextStyleNote({style,kind,customInstructions});
    const prompt=kind==="review"
      ?[
        "Generate a pull request title and description for the current change.",
        styleNote,
        "Return strict JSON only with this shape: {\"title\":\"...\",\"body\":\"...\"}.",
        "Keep the title under 100 characters. The body should summarize the change and validation without inventing tests or results.",
        recent,instructions,template,
        diff.baseRef?"Base: "+diff.baseRef:null,
        diff.commitSummary?"Branch commits:\n"+String(diff.commitSummary).slice(0,12000):null,
        diff.diffSummary?"Branch diff summary:\n"+String(diff.diffSummary).slice(0,12000):null,
        "Diff:\n"+String(diff.diff||"").slice(0,60000),
      ].filter(Boolean).join("\n\n")
      :[
        "Write one Git commit subject for the current change.",
        styleNote,
        "Keep the subject under 100 characters. Return only the subject with no quotes or markdown.",
        recent,instructions,"Status:\n"+String(diff.status||"").slice(0,12000),"Diff:\n"+String(diff.diff||"").slice(0,60000),
      ].filter(Boolean).join("\n\n");
    if(mock)return kind==="review"
      ?{text:JSON.stringify({title:"Mock generated review",body:"Mock generated description."}),style,model:selectedModel,prompt,...generator}
      :{text:"Mock generated commit",style,model:selectedModel,prompt,...generator};
    if(choice)return {text:await shortTexts.write(choice,prompt,{signal}),style,model:choice.model,prompt,...generator};
    if(harnessInstance){
      // An external harness writes the text with its own account and current/default model, and the diff never reaches the
      // Native provider. Codex threads are ephemeral, Claude Code sessions are not saved and OpenCode sessions are deleted; ACP
      // has no delete, so Cursor, Grok Build and Antigravity keep the temp-folder session in their own store (see harness-text-generation.mjs).
      const generated=await harnessTextGenerator({
        runtimeManager:agentRuntimes,instance:harnessInstance,prompt,cwd,environmentId,signal,version:TREBELL_VERSION,timeoutMs:HARNESS_TEXT_TIMEOUT_MS,
        models:models.filter(Boolean),
        codexAppServer:options=>dedicatedCodexAppServer(harnessInstance.id,environmentId,options),
      });
      return {text:String(generated?.text||"").trim(),style,model:generated?.model||null,prompt,runtime:harnessInstance.kind,generatedWith:generated?.name||generator.generatedWith};
    }
    const answer=await providers.directChat(writingProvider,{prompt,model:selectedModel});
    return {text:String(answer.text||"").trim(),style,model:selectedModel,prompt,...generator};
  }
  function sourceControlTextStatus(error){return error?.code==="HARNESS_TEXT_TIMEOUT"||error?.late?504:400}
  // A patch for the computer, a system or a project that holds what a setting does not take, or a profile there is none of, is refused before anything of it is used.
  function refuseWrongScoped(patch){
    scopedRefusal(patch);const {harness,profile=null}=patch.newThread??{};
    if(profile!==null&&!agentRuntimes.instances().some(item=>item.kind===harness&&item.id===profile))throw new SettingRefused("newThread","a profile of that harness, or null","profile");
  }
  const textRefusal=error=>({error:error.message,...(error instanceof ShortTextFailure?{code:error.code}:{})});
  const textFor=body=>Object.fromEntries(["harness","profile","provider","model"].map(name=>[name,typeof body[name]==="string"&&body[name]||null]));

  // A page on another site, or on a site whose name was made to resolve to 127.0.0.1, is refused before any route or socket sees its
  // request (local-request-guard.mjs says which and why). Its port is the one the server listens on once it does.
  const requestGuard=createLocalRequestGuard({host,port:()=>server.address()?.port??port,devOrigins,publicServer:env.TREBELL_GUI_PUBLIC==="1"});
  const server=createServer(async(req,res)=>{
    const refused=requestGuard.refusal(req);
    if(refused)return refuseRequest(res,refused);
    const url=new URL(req.url || "/",`http://127.0.0.1:${port}`);
    // A harness of this computer calls one of the person's servers here (CONNECT-REACH-01).
    if(isMcpAddress(url.pathname))return agentServers.addresses.handle(req,res,url.pathname);
    // A browser that does not say where a page is (Sec-Fetch-Site, which the guard refuses another site's page by) still lets a page
    // on another site have it load any address as a script or a picture, which sends no Origin, and see whether it loaded and what a
    // script sets, and the workspace's raw address answers any file on the disk. Every API answer is for Trebell's own pages alone,
    // which load it from their own origin, so the browser keeps it from another site's page.
    if(url.pathname.startsWith("/api/"))res.setHeader("cross-origin-resource-policy","same-origin");

    // A ui-state.json that is there but could not be read or understood leaves the store on defaults that it never saves (trebell-state
    // #unreadable). The app does not open them as the person's workspace: it shows its startup failure with this answer's words, which
    // name the file and what to do about it.
    if(url.pathname==="/api/state" && req.method==="GET"){
      if(state.unreadable)return json(res,503,{error:stateFileUnreadableMessage(state.unreadable),code:"STATE_FILE_UNREADABLE",unreadable:state.unreadable});
      return json(res,200,state.snapshot({includeCollections:false,threadMetaView:"catalog",threadMetaLimit:250}));
    }
    if(url.pathname==="/api/recovery"){
      if(req.method==="GET")return json(res,200,codexRecoverySnapshot());
      if(req.method==="POST"){
        try{
          const body=await readJsonBody(req);const threadId=String(body.threadId||"");if(!threadId)throw new Error("threadId is required");
          const action=String(body.action||"clear");
          clearCodexRecovery(threadId,action==="failed"?"error":action==="interrupted"?"interrupted":"completed",body.message?String(body.message):null);
          return json(res,200,codexRecoverySnapshot());
        }catch(error){return json(res,400,{error:error.message});}
      }
    }
    if(url.pathname==="/api/settings"){
      if(req.method==="GET") return json(res,200,state.settings());
      if(req.method==="POST"){
        try{
          const patch=await readJsonBody(req);
          // A composer can have an older map than another window. Validate this narrow save before any other settings side effects.
          const changedModels=req.headers["x-trebell-model-picks"];
          if(changedModels!==undefined)return json(res,200,state.updateModelPicks(patch,JSON.parse(decodeURIComponent(changedModels))));
          if(Object.prototype.hasOwnProperty.call(patch,"remoteAccessToken"))delete patch.remoteAccessToken;
          // One entry of it changes at a time, on a route of its own (S3-66).
          delete patch.modelsCountAs;
          if(Object.prototype.hasOwnProperty.call(patch,"remoteAccessEnabled"))delete patch.remoteAccessEnabled;
          if(Object.prototype.hasOwnProperty.call(patch,"remoteAccessPort"))delete patch.remoteAccessPort;
          refuseWrongScoped(patch);
          if("modelProvider" in patch) patch.modelProvider=normalizeProviderId(patch.modelProvider);
          if("agentRuntime" in patch) patch.agentRuntime=normalizeAgentRuntime(patch.agentRuntime);
          const previous=selectedProvider;
          const previousAgentRuntime=agentRuntimes.activeRuntime();
          const previousAgentInstanceId=agentRuntimes.activeInstance().id;
          let runtimeSelection=null;
          if("agentRuntime" in patch||"agentRuntimeInstanceId" in patch){
            const requestedRuntime="agentRuntime" in patch?patch.agentRuntime:previousAgentRuntime;
            const requestedInstanceId=Object.prototype.hasOwnProperty.call(patch,"agentRuntimeInstanceId")
              ?(patch.agentRuntimeInstanceId||null)
              :(requestedRuntime===previousAgentRuntime?previousAgentInstanceId:null);
            runtimeSelection=await agentRuntimes.setActive({runtime:requestedRuntime,instanceId:requestedInstanceId});
            selectedAgentRuntime=runtimeSelection.runtime;
            delete patch.agentRuntime;delete patch.agentRuntimeInstanceId;
          }
          const next=state.updateSettings(patch);
          if("customModels" in patch){costsMoved();ownModelsChanged()}
          if("mcpServers" in patch)agentServers.changed();
          // Records that are too old by the time just set go now, as a job every window sees (USAGE-HISTORY-01).
          if("usageKeepDays" in patch&&state.usageOlderThan(next.usageKeepDays)>0)startStorageJob("clean",{jobs,cleanup:storageCleanup,database:threadDatabase});
          if("harnessesOff" in patch||"agentRuntimeInstances" in patch)agentRuntimes.harnessesChanged();
          if("backgroundChecks" in patch)background.look();
          if("harnessAutoUpdate" in patch||"harnessesOff" in patch)harnessAutoUpdates.look();
          if("modelProvider" in patch && patch.modelProvider!==previous){
            selectedProvider=patch.modelProvider;tellNative();
          }
          if(runtimeSelection?.runtime==="codex"&&(previousAgentRuntime!=="codex"||previousAgentInstanceId!==runtimeSelection.instance.id))await restartAppServer({keepFollowed:true});
          return json(res,200,next);
        }catch(error){return json(res,error?.code==="setting-not-saved"?500:400,{error:error.message,...(/^setting-/.test(error?.code)?{code:error.code}:{}),...(error?.setting?{setting:error.setting}:{})});}
      }
    }
    // One command's shortcuts at a time (SETTINGS-KEYS-01): both UIs save through it, so neither drops a rule it does not know.
    if(url.pathname==="/api/shortcuts"&&req.method==="POST"){
      try{return json(res,200,{keybindingRules:state.updateSettings(withShortcuts(state.settings(),await readJsonBody(req,64*1024))).keybindingRules})}
      catch(error){return json(res,error?.code==="setting-not-saved"?500:400,{error:error.message,...(/^(setting|shortcut)-/.test(error?.code)?{code:error.code}:{})})}
    }
    if(url.pathname==="/api/general-workspace"&&req.method==="POST"){
      try{
        const body=await readJsonBody(req);
        const environmentId=Object.prototype.hasOwnProperty.call(body,"environmentId")
          ?requestedEnvironmentId(body.environmentId,{fallback:false})
          :requestedEnvironmentId(null);
        return json(res,200,await ensureGeneralWorkspace(environmentId));
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/agent-runtimes"){
      if(req.method==="GET"){
        // Settings' own listing (its open and Refresh): Muse Code's model lists are read again too, and OpenCode's catalogs on Refresh
        // (its open asks with x-trebell-catalogs: kept, which keeps a complete one).
        // as=known answers at once with what is known of this computer's harnesses, and the checks that are due go on behind it
        // (HARNESS-LIST-01): a window that asked for harnesses is told of each as it ends.
        if(url.searchParams.get("as")==="known")return json(res,200,agentRuntimes.known({refresh:url.searchParams.get("refresh")==="1"}));
        try{return json(res,200,await agentRuntimes.snapshot({refresh:true,keepOpenCode:req.headers["x-trebell-catalogs"]==="kept"}));}
        catch(error){return json(res,500,{error:error.message});}
      }
      if(req.method==="POST"){
        try{
          const body=await readJsonBody(req);
          if(body.job===true)return json(res,202,harnessJobs.start(body));
          if(body.action==="select"){
            const previousRuntime=agentRuntimes.activeRuntime();
            const previousInstanceId=agentRuntimes.activeInstance().id;
            const selected=await agentRuntimes.setActive({runtime:body.runtime,instanceId:body.instanceId||null});
            selectedAgentRuntime=selected.runtime;
            if(selected.runtime==="codex"&&(previousRuntime!=="codex"||previousInstanceId!==selected.instance.id))await restartAppServer({keepFollowed:true});
            const snapshot=await agentRuntimes.snapshot();
            return json(res,200,{...snapshot,selected,...await runtimeRefreshPayload(req,{agentSnapshot:snapshot})});
          }
          if(body.action==="upsert"){
            // A profile saved with another sign-in method closes its open chats, as Settings' choice in its row does.
            const before=agentRuntimes.instances().find(item=>item.id===String(body.instance?.id||""));
            const instance=agentRuntimes.upsertInstance(body.instance||{});
            const active=agentRuntimes.activeInstance().id===instance.id,methodChanged=Boolean(before&&harnessAuthMethod(before)!==harnessAuthMethod(instance));
            // Only this profile's chats close, and its Codex app-servers stop (the active one's catalog starting again, as the method
            // route's), before a Codex profile back on Sign in signs its home of Trebell's own for a key out. Another edit of the active
            // Codex profile restarts Codex as before.
            if(methodChanged)await agentRelay?.closeRuntimeSessions?.(instance.kind,{everywhere:true,instanceIds:[instance.id]});
            if(instance.kind==="codex"&&methodChanged)await restartCodexProfileServers([instance.id]);
            else if(instance.kind==="codex"&&active)await restartAppServer();
            if(methodChanged&&instance.kind==="codex"&&harnessAuthMethod(instance)!=="api-key"&&!mock)await agentRuntimes.codexApiKeyLogout(instance);
            const snapshot=await agentRuntimes.snapshot();
            return json(res,200,{instance,...snapshot,...(active?await runtimeRefreshPayload(req,{agentSnapshot:snapshot}):{})});
          }
          if(body.action==="probe"){
            if(body.refresh===true)return json(res,200,{status:await agentRuntimes.checkAgain(body.instanceId)});
            const instance=agentRuntimes.instances().find(item=>item.id===String(body.instanceId||""))||body.runtime;
            return json(res,200,{status:await agentRuntimes.probe(instance)});
          }
          if(body.action==="install"){
            // instanceId: the profile whose row was pressed, whose binary an update is for.
            const installed=await agentRuntimes.install(body.runtime,{environmentId:Object.prototype.hasOwnProperty.call(body,"environmentId")?body.environmentId:undefined,id:typeof body.id==="string"?body.id.slice(0,100):null,instanceId:typeof body.instanceId==="string"?body.instanceId.slice(0,200):null});
            const snapshot=await agentRuntimes.snapshot();
            const active=installed.runtime===snapshot.selectedRuntime;
            return json(res,200,{installed,...snapshot,...(active?await runtimeRefreshPayload(req,{agentSnapshot:snapshot}):{})});
          }
          // The answer of an install on its way that this window did not start (another tab's, or its own from before a reload), as the
          // install's own answer once it ends; waited:false with the harness list when none runs any more.
          if(body.action==="install-wait"){
            const waiting=agentRuntimes.waitForInstall(body.runtime);
            if(!waiting)return json(res,200,{waited:false,...await agentRuntimes.snapshot()});
            const installed=await waiting;
            const snapshot=await agentRuntimes.snapshot();if(!installed?.runtime)return json(res,200,{waited:false,...snapshot});
            const active=installed.runtime===snapshot.selectedRuntime;
            return json(res,200,{installed,...snapshot,...(active?await runtimeRefreshPayload(req,{agentSnapshot:snapshot}):{})});
          }
          return json(res,400,{error:"unknown agent runtime action"});
        }catch(error){return json(res,400,{error:error.message,...(error?.code==="install-running"?{code:error.code,installId:error.installId}:{})});}
      }
      if(req.method==="DELETE"){
        const id=url.searchParams.get("id");if(!id)return json(res,400,{error:"id is required"});
        try{
          const {instance:removedInstance,...removed}=agentRuntimes.removeInstance(id);
          // A removed profile's open chats stop, each process keeping the sign-in or key it started with (a key removed later would
          // not reach it): the next message runs its harness's default profile, on what that has now.
          const stoppedChats=removed.ok&&removed.kind!=="codex"?await agentRelay?.closeRuntimeSessions?.(removed.kind,{everywhere:true,instanceIds:[id]})||0:0;
          if(stoppedChats)removed.stoppedChats=stoppedChats;
          if(removed.resetTo&&removed.kind==="codex")await restartAppServer();
          // A removed Codex profile's app-servers stop, and its home of Trebell's own for a key keeps no copy of the OpenAI key.
          else if(removed.ok&&removed.kind==="codex")await stopCodexProfileServers([id]);
          if(removed.ok&&removed.kind==="codex"&&!mock)await agentRuntimes.codexApiKeyLogout(removedInstance);
          const snapshot=await agentRuntimes.snapshot();
          return json(res,200,{...removed,...snapshot,...(removed.resetTo?await runtimeRefreshPayload(req,{agentSnapshot:snapshot}):{})});
        }catch(error){return json(res,400,{error:error.message});}
      }
    }
    if(url.pathname==="/api/agent-runtime-auth"&&req.method==="POST"){
      try{
        const body=await readJsonBody(req),action=String(body.action||"login");
        // The new UI signs in and out inside the app, on this computer (harness-sign-in.mjs). Antigravity signs in once at a time, whichever UI asked.
        if(body.job===true||action==="logout"||action==="ways"){
          // These servers run beside the programs of a real computer, for tests and the UI's own work, and sign in to nothing.
          if(mock||offlineE2E)throw new Error("This server signs in to nothing.");
          if(antigravitySignIn&&agentRuntimes.instances().find(item=>item.id===body.instanceId)?.kind==="antigravity")throw new Error(ANTIGRAVITY_SIGNING_IN);
          const {status,value}=await answerSignIn(harnessSignIn,agentRuntimes,body);return json(res,status,value);
        }
        // method: how a profile signs in (Settings' choice: "sign-in", its own login, or "api-key", its vendor's key).
        if(action!=="login"&&action!=="method")throw new Error("Unsupported runtime authentication action");
        if(action==="method"){
          // Only the profile the row names: an id no profile has (a row another window removed) changes no other profile's method.
          const target=agentRuntimes.instances().find(item=>item.id===String(body.instanceId||""));
          if(!target)return json(res,404,{ok:false,error:"Runtime profile was not found"});
          // A profile that changes its method starts again where it runs: each chat's process, and a Codex app-server, keeps the
          // sign-in or key it started with, so its open chats close and its Codex app-servers stop, active or not (the next turn
          // starts it with the new method). Another profile of the harness keeps its chats.
          const {instance:saved,changed}=agentRuntimes.setAuthMethod(target.id,body.method);
          // Antigravity's home names the method it starts with: the key method on an API key, none a key left on Sign in.
          if(saved.kind==="antigravity"&&!mock)await prepareAntigravityHome({env,method:harnessAuthMethod(saved)==="api-key"?ANTIGRAVITY_API_KEY_METHOD:null});
          // A window of the new UI picks it for the next message (apply): a turn that runs ends as it began, and only this profile is asked again.
          const goesOn=body.apply==="next-message";let stoppedChats=0;
          if(changed&&goesOn){await agentRelay?.closeRuntimeSessions?.(null,{everywhere:true,instanceIds:[saved.id],working:"goes-on"});await harnessUse.close([saved])}
          else if(changed)stoppedChats=await agentRelay?.closeRuntimeSessions?.(saved.kind,{everywhere:true,instanceIds:[saved.id]})||0;
          // What the move of Antigravity's old key said on its row has been seen to: the person chose its method since.
          if(changed&&saved.kind==="antigravity"&&state.settings().antigravityKeyNote)state.updateSettings({antigravityKeyNote:null});
          if(changed&&saved.kind==="codex"&&!goesOn)await restartCodexProfileServers([saved.id]);
          // A Codex profile back on Sign in keeps no copy of the key in its home of Trebell's own for it.
          if(changed&&saved.kind==="codex"&&harnessAuthMethod(saved)!=="api-key"&&!mock)await agentRuntimes.codexApiKeyLogout(saved);
          if(goesOn){if(changed)await harnessUse.changed([saved]);return json(res,200,{ok:true,instanceId:saved.id,method:harnessAuthMethod(saved),status:await agentRuntimes.checkAgain(saved.id)})}
          return json(res,200,{ok:true,instanceId:saved.id,method:harnessAuthMethod(saved),stoppedChats,agentSnapshot:await agentRuntimes.snapshot()});
        }
        const instance=agentRuntimes.instances().find(item=>item.id===String(body.instanceId||""))
          ||agentRuntimes.instances().find(item=>item.kind===String(body.runtime||""))
          ||agentRuntimes.activeInstance();
        const environmentId=Object.prototype.hasOwnProperty.call(body,"environmentId")
          ?requestedEnvironmentId(body.environmentId,{fallback:false})
          :requestedEnvironmentId(null);
        const cwd=agentRuntimes.runtimeCwd(body.cwd||process.cwd(),environmentId);
        // A profile on an API key signs in with no login of its own: Settings sets it back to Sign in first.
        if(harnessAuthMethod(instance)==="api-key")throw new Error(`${instance.displayName||instance.kind} is set to run on an API key. Set it to Sign in to use its own sign-in.`);
        if(instance.kind==="antigravity"){
          // Antigravity's own sign-in (antigravity-auth.mjs): the agent runs it itself and opens Google's page; Trebell never reads
          // the token it keeps. A sign-in to another method stops the chats open on the one before (the relay's closeRuntimeSessions),
          // and the answer says how many (stoppedChats). One sign-in at a time ("already in progress").
          if(mock)return json(res,200,{ok:true,authenticated:true,auth:{runtime:"antigravity",instanceId:instance.id,methodId:"oauth-personal",methodName:"Log in with Google"},agentSnapshot:await agentRuntimes.snapshot()});
          if(antigravitySignIn||agentRuntimes.workOf(instance)==="signIn")throw new Error(ANTIGRAVITY_SIGNING_IN);
          if(environmentId)throw new Error("Antigravity signs in on this computer only. Choose Local machine in Environments to sign in.");
          const signingIn=antigravitySignIn=signInAntigravityProfile(agentRuntimes,instance,{methodId:typeof body.authMethodId==="string"?body.authMethodId:null,version:TREBELL_VERSION});
          let signed;try{signed=await signingIn}finally{if(antigravitySignIn===signingIn)antigravitySignIn=null}
          const stoppedChats=signed.changed?await agentRelay?.closeRuntimeSessions?.("antigravity")||0:0;
          return json(res,200,{ok:true,authenticated:true,auth:{runtime:"antigravity",instanceId:instance.id,methodId:signed.methodId,methodName:signed.methodName},stoppedChats,agentSnapshot:await agentRuntimes.snapshot()});
        }
        if(action!=="login")throw new Error("Unsupported runtime authentication action");
        // prelude: what a WSL or SSH host runs before the sign-in there (a Codex profile's home), kept out of the answer.
        const {prelude,...auth}=agentRuntimes.authCommand(instance,{action:"login",environmentId});
        if(mock){
          return json(res,200,{ok:true,auth,session:{id:"mock-runtime-auth",name:auth.name+" sign in",cwd,environmentId:environmentId||null,environmentName:"Mock environment",environmentType:environmentId?"remote":"local",running:true}});
        }
        const authProfile=environmentId?environments.get(environmentId):null,remoteAuth=Boolean(authProfile&&authProfile.type!=="local");
        const spec=remoteAuth
          ?environments.terminalArgvSpec(environmentId,{command:auth.command,args:auth.args,cwd,prelude})
          :environments.terminalSpec(environmentId,{cwd});
        const session=await terminals.create({
          cwd:spec.cwd,
          displayCwd:cwd,
          cols:120,
          rows:32,
          name:auth.name+" sign in",
          env:remoteAuth?remoteTransportEnvironment(env,{platform:process.platform}):agentRuntimes.childEnv(instance),
          replaceEnv:true,
          shell:spec.shell,
          args:spec.args,
          environmentId:spec.environmentId,
          environmentName:spec.environmentName,
          environmentType:spec.environmentType,
        });
        if(!remoteAuth)await terminals.write(session.id,interactiveTerminalCommand(auth.command,auth.args,{platform:process.platform})+"\r");
        return json(res,200,{ok:true,auth,session});
      }catch(error){return json(res,400,{ok:false,error:error.message});}
    }
    if(url.pathname==="/api/agent-runtime-usage"&&req.method==="GET"){
      try{
        const rawEnvironment=url.searchParams.get("environmentId");
        const environmentId=rawEnvironment==="local"?null:rawEnvironment?requestedEnvironmentId(rawEnvironment,{fallback:false}):requestedEnvironmentId(null);
        const instance=agentRuntimes.activeInstance();
        const usage=await agentRuntimes.usageLimits(instance,{environmentId});
        return json(res,200,{runtime:instance.kind,instanceId:instance.id,environmentId:environmentId||null,...usage});
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/providers"){
      if(req.method==="GET"){
        return json(res,200,{selected:selectedProvider,providers:providers.definitions().map(item=>({...item,...providerState(item.id)})),status:providers.status(selectedProvider),ready:providerReady(),keysUnreadable:providers.keysUnreadable});
      }
      if(req.method==="POST"){
        try{
          const body=await readJsonBody(req);
          const provider=normalizeProviderId(body.provider||selectedProvider),forNative=body.answer==="native",hadKey=providers.key(provider);
          let validatedCatalog=null;
          if(("apiKey" in body||forNative)&&!knownModelProvider(body.provider||selectedProvider))throw new Error("Unknown model provider. Choose a listed provider before saving an API key.");
          // The key in use tried again, which changes nothing else.
          if(body.test===true)validatedCatalog=mock?null:await providers.testKey(provider).catch(error=>({models:[],error:error.message}));
          if("apiKey" in body){
            // A key is saved only once the provider's model list answers to it (checkKey), a relay's with a fixed list too. Mock mode
            // lists its own models and contacts no provider, so it saves the key as typed. A key read from an environment variable
            // cannot be removed here, and saying it was would leave it in use.
            const origin=providers.status(provider);
            if(!String(body.apiKey||"").trim()&&origin.keySource==="environment")throw Object.assign(new Error(`The ${providers.get(provider).name} key comes from the ${origin.keyVariable} environment variable, so Trebell Code cannot remove it. Unset ${origin.keyVariable} and restart Trebell Code to stop using it.`),{code:"key-from-variable",keptKey:true});
            if(String(body.apiKey||"").trim() && !mock){
              try{
                validatedCatalog=await providers.checkKey(provider,body.apiKey);
              }catch(error){
                // A refused key typed over one in use leaves that one in use, and its words say so (keptKey) instead of a failed check.
                // So do keys that could not be read (provider-manager keysUnwritable): no check was made.
                if(error?.keptKey===true||error?.code==="PROVIDER_KEYS_UNREADABLE")throw error;
                throw Object.assign(new Error(`${apiKeyLabel(providers.get(provider).name)} check failed: ${error instanceof Error?error.message:String(error)}`),{code:error?.code,status:error?.status,reason:error?.reason});
              }
            }else providers.setKey(provider,body.apiKey);
          }
          // A harness on its API key keeps the key its process started with: a key of its vendor saved or removed here stops the chats
          // of the profiles on it (only theirs: a profile of the harness on Sign in keeps its chats), and stops their Codex app-servers,
          // the active one's catalog restarting (another Codex profile's threads go on), so the next message runs on the key saved now;
          // their kept statuses are read again. A profile on an API key runs on this machine only (a WSL or SSH host is refused), so
          // only chats here run on it.
          // A window of the new UI saves one for the next message (apply): a turn that runs ends as it began. The same goes for a key removed
          // where a variable's takes its place. With no key left, Trebell Native's turns on it stop too.
          let stoppedChats=0;
          // A Gemini key saved or removed: what the move of Antigravity's old key said on its row is over.
          if("apiKey" in body&&provider==="gemini"&&state.settings().antigravityKeyNote)state.updateSettings({antigravityKeyNote:null});
          if("apiKey" in body&&providers.key(provider)!==hadKey){
            const goesOn=providers.hasKey(provider)&&(body.apply==="next-message"||!String(body.apiKey||"").trim());
            const onKey=profilesOnKey(agentRuntimes.instances(),provider);
            agentRuntimes.forgetProbes(onKey.map(item=>item.id));
            const closed=await agentRelay?.closeRuntimeSessions?.(null,{instanceIds:onKey.filter(item=>item.kind!=="codex").map(item=>item.id),working:goesOn?"goes-on":"stops"})||0;if(!goesOn)stoppedChats+=closed;
            if(!providers.hasKey(provider)&&!mock)stoppedChats+=await agentRelay?.stopNativeTurns?.(provider)||0;
            const codexOnKey=onKey.filter(item=>item.kind==="codex").map(item=>item.id);
            // The OpenAI key saved or removed: once the app-servers on it have stopped, no Codex home of Trebell's own keeps a copy of
            // the key before, a profile's that does not run and a removed profile's included (one replaced because it leaked stays
            // nowhere). The active profile's catalog then signs in again with the key saved now, and any other at its next start.
            if(provider==="openai"&&!mock){if(goesOn)await renewCodexProfileServers(codexOnKey);else await stopCodexProfileServers(codexOnKey);await agentRuntimes.codexApiKeyLogoutAll()}
            if(!goesOn)await restartCodexProfileServers(codexOnKey);
            if(!mock)void agentRuntimes.keyChanged(onKey).catch(error=>console.warn("A harness was not asked again with its key:",error?.message||error));
          }
          // select:false (a key saved for a harness on its API key, from its row) keeps the provider Native calls.
          const changed=provider!==selectedProvider&&body.select!==false&&body.test!==true,picked=changed?pickOfProvider(state.settings(),provider):null;
          if(changed){
            state.updateSettings(picked);
            selectedProvider=provider;tellNative();
          }
          // For the new UI: the named provider's state and its models, whichever harness is active, and no harness is asked.
          if(forNative){
            const catalog=await selectedModels({of:{harness:"native",provider,instance:null},nativeProviderCatalog:validatedCatalog}).catch(error=>({models:[],error:error.message}));
            return json(res,200,{selected:selectedProvider,provider:providerState(provider),ready:providerReady(provider),models:catalog.models||[],defaultModel:catalog.defaultModel||null,metadata:catalog.metadata||null,error:catalog.error||null,
              ...(picked?{settings:picked}:{}),...(stoppedChats?{stoppedChats}:{})});
          }
          const catalog=await selectedModels({nativeProviderCatalog:selectedAgentRuntime==="native"&&provider===selectedProvider?validatedCatalog:null}).catch(error=>({models:[],error:error.message}));
          return json(res,200,{
            selected:selectedProvider,
            agentRuntime:selectedAgentRuntime,
            providers:providers.definitions(),
            status:providers.status(selectedProvider),
            ready:providerReady(),
            models:catalog.models||[],
            defaultModel:catalog.defaultModel||null,
            metadata:catalog.metadata||null,
            error:catalog.error||null,
            ...(stoppedChats?{stoppedChats}:{}),
            // A harness row's key (select:false): the harness list as a method change answers it. Its listing asks no harness that is
            // not installed again (a key installs none), and the profiles on the key are asked again, their kept statuses gone above.
            ...(body.select===false?{agentSnapshot:await agentRuntimes.snapshot()}:{}),
            // The settings the pick changed, with the other harnesses' saved picks under the provider's name.
            ...(picked?{settings:picked}:{}),
          });
        }catch(error){return json(res,400,{error:error.message,...keyRefusal(error)});}
      }
    }
    if(url.pathname==="/api/environments"){
      if(req.method==="GET"){
        try{const discovered=await environments.discover();return json(res,200,{...discovered,activeEnvironmentId:state.settings().activeEnvironmentId||null,activeEnvironment:environments.get(state.settings().activeEnvironmentId)||null});}
        catch(error){return json(res,400,{error:error.message});}
      }
      if(req.method==="POST"){
        try{return json(res,200,{profile:environments.upsert(await readJsonBody(req))});}
        catch(error){return json(res,400,{error:error.message});}
      }
      if(req.method==="DELETE"){
        const id=url.searchParams.get("id");
        const wasActive=Boolean(id&&state.settings().activeEnvironmentId===id);
        const ok=id?environments.remove(id):false;
        if(wasActive){
          state.updateSettings({activeEnvironmentId:null});
          await restartAppServer();
        }
        return json(res,200,{ok,activeEnvironmentId:state.settings().activeEnvironmentId||null});
      }
    }
    if(url.pathname==="/api/environment/enabled"&&req.method==="POST"){
      try{
        const body=await readJsonBody(req);const id=String(body.id||"").trim();if(!id)throw new Error("id is required");
        const profile=environments.get(id,{includeDisabled:true});if(!profile)throw new Error("Environment profile was not found");
        const enabled=body.enabled!==false;const updated=environments.setEnabled(id,enabled);
        let activeEnvironmentId=state.settings().activeEnvironmentId||null;
        if(!enabled&&activeEnvironmentId===id){
          activeEnvironmentId=null;state.updateSettings({activeEnvironmentId:null});
          await agentRelay?.reset?.();
          await restartAppServer();
        }
        return json(res,200,{ok:true,profile:updated,activeEnvironmentId,appServerReady:mock||await appServerReady(appServer,appPort)});
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/environment/activate"&&req.method==="POST"){
      try{
        const body=await readJsonBody(req);
        const id=body.id?String(body.id):null;
        if(id){
          const profile=environments.get(id,{includeDisabled:true});
          if(!profile)throw new Error("Environment profile was not found");
          if(profile.enabled===false)throw new Error("Environment is switched off. Turn it on before using it for agents.");
          // A host that does not answer the environment's own check (its Test button) is refused before anything stops: no harness
          // runs there, and Trebell Native checks nothing on the host when it starts.
          if(profile.type!=="local"){
            const reached=await environments.probe(id).catch(error=>({ok:false,stderr:error?.message||String(error)}));
            if(!reached.ok)return json(res,503,{error:String(reached.stderr||reached.stdout||"").trim()||`${profile.name} did not answer`,activeEnvironmentId:state.settings().activeEnvironmentId||null});
          }
        }
        // Whether the runtime runs in the chosen environment is known only once it has restarted there. A switch to a host it cannot
        // run in is undone: the environment that was active is saved and restarted again, and the failure answers with an error status.
        // A switch to Local machine is kept, with the runtime said not ready: it is the way back from a host that stopped answering,
        // which an undo would make the agent environment again.
        const previousId=state.settings().activeEnvironmentId||null;
        const switchTo=async environmentId=>{state.updateSettings({activeEnvironmentId:environmentId});await agentRelay?.reset?.();await restartAppServer({keepFollowed:true})};
        await switchTo(id);
        const appReady=mock||await appServerReady(appServer,appPort);
        const activeAgentInstance=agentRuntimes.activeInstance();
        const activeAgentStatus=await agentRuntimes.probe(activeAgentInstance,{environmentId:id}).catch(error=>({
          id:activeAgentInstance?.id||null,
          kind:selectedAgentRuntime,
          name:selectedAgentRuntime,
          available:false,
          message:error instanceof Error?error.message:String(error),
        }));
        const agentRuntimeReady=mock||(selectedAgentRuntime==="codex"?Boolean(appReady&&activeAgentStatus?.available):Boolean(activeAgentStatus?.available));
        const runtimeError=selectedAgentRuntime==="codex"
          ?(appServer?.error||(!activeAgentStatus?.available?activeAgentStatus?.message:null)||null)
          :(agentRuntimeReady?null:(activeAgentStatus?.message||"Active agent runtime is unavailable"));
        if(runtimeError&&id){
          if(id!==previousId)await switchTo(previousId);
          return json(res,503,{error:runtimeError,activeEnvironmentId:previousId});
        }
        return json(res,200,{
          activeEnvironmentId:id,
          activeEnvironment:id?environments.get(id):null,
          agentRuntime:selectedAgentRuntime,
          agentRuntimeInstanceId:activeAgentInstance?.id||`${selectedAgentRuntime}-default`,
          agentRuntimeReady,
          agentRuntimeStatus:activeAgentStatus,
          appServerReady:appReady,
        });
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/environment/probe"&&req.method==="POST"){
      try{
        const body=await readJsonBody(req);
        return json(res,200,await environments.probe(body.id));
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/environment/themes"&&req.method==="GET"){
      try{
        const requested=url.searchParams.get("id");
        const id=requested==null?(state.settings().activeEnvironmentId||null):(requested||null);
        return json(res,200,await environments.themeCatalog(id));
      }catch(error){return json(res,400,{error:error.message});}
    }
    // {"make":true}: this computer's folder for themes is made when it is not there, before the desktop opens it.
    if(url.pathname==="/api/environment/themes"&&req.method==="POST"){
      try{
        if((await readJsonBody(req,4*1024)).make!==true)return json(res,400,{error:"Only the folder can be asked for."});
        return json(res,200,{directory:await environments.makeThemeDirectory()});
      }catch(error){return json(res,500,{error:error.message});}
    }
    // Themes others made (src/theme-library.mjs): a page of the search, or the themes of one package. Nothing is saved here.
    if(url.pathname==="/api/themes/library"){
      try{
        if(req.method==="GET")return json(res,200,await searchThemes({query:url.searchParams.get("q")||"",from:url.searchParams.get("from"),fetchImpl}));
        if(req.method==="POST")return json(res,200,await fetchThemes({id:String((await readJsonBody(req,4*1024)).id||""),fetchImpl}));
      }catch(error){return json(res,error?.code==="gone"?404:502,{error:error.message,code:error?.code||"away"});}
    }
    if(url.pathname==="/api/environment/execute"&&req.method==="POST"){
      try{
        const body=await readJsonBody(req);
        return json(res,200,await environments.execute(body.id,body));
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/usage"){
      if(req.method==="GET"){
        const requested=url.searchParams.getAll("environmentId");
        const environmentIds=requested.length?requested.map(value=>!value||value==="local"?null:value):undefined;
        return json(res,200,state.usage({days:Number(url.searchParams.get("days")||30),limit:Number(url.searchParams.get("limit")||1000),environmentIds}));
      }
      if(req.method==="DELETE"){const cleared=state.clearUsage();agentRelay?.costsChanged?.();return json(res,200,{ok:true,cleared})}
    }
    // How many records a time of so many days would delete, for the question before it is set.
    if(url.pathname==="/api/usage/keep"&&req.method==="GET")return json(res,200,{records:state.usageOlderThan(url.searchParams.get("days"))});
    // What models cost (PROVIDER-PRICE-01): those that ran lately with those the person set a price for, or the ones ?find= names.
    if(url.pathname==="/api/model-prices"&&req.method==="GET")return json(res,200,priceRows({used:state.usageGroups({from:Date.now()-USED_DAYS*86_400_000,to:Date.now()+1,step:86_400_000}),...state.turnPrices(),lists:knownLists(),find:(url.searchParams.get("find")||"").trim().slice(0,200)}));
    // The person's MCP servers with what is known of each (CONNECT-SERVERS-01), one change of one of them (CONNECT-SERVER-01), and one asked now.
    if(url.pathname==="/api/connections"&&req.method==="GET"){if(url.searchParams.get("refresh")==="1")void agentServers.lookAll();return json(res,200,agentServers.list())}
    if(url.pathname==="/api/connections"&&req.method==="POST"){const {status,value}=await agentServers.change(await readJsonBody(req));return json(res,status,value)}
    if(url.pathname==="/api/connections/offers"&&req.method==="GET"){
      const id=url.searchParams.get("id");if(url.searchParams.get("refresh")==="1")await agentServers.look(id);
      const server=agentServers.list().servers.find(item=>item.id===id);return server?json(res,200,{server}):json(res,404,{error:"This server is not in the list any more.",code:"no-server"});
    }
    if(url.pathname==="/api/own-models"&&req.method==="POST"){
      try{
        const {customModels}=state.updateSettings(withOwnModel(state.settings(),await readJsonBody(req,64*1024),{listed:modelListed}));
        costsMoved();ownModelsChanged();return json(res,200,{customModels});
      }catch(error){return json(res,error?.code==="setting-not-saved"?500:400,{error:error.message,...(error?.code?{code:error.code}:{}),...(error?.field?{field:error.field}:{})})}
    }
    if(url.pathname==="/api/models-count-as"&&req.method==="GET"){
      const {own,countAs}=state.turnPrices(),lists=knownLists();
      return json(res,200,{modelsCountAs:countAs,models:countableModels({used:state.usedModels(),own,lists,countAs,nameOf:modelNames({own,lists})})});
    }
    if(url.pathname==="/api/models-count-as"&&req.method==="POST"){
      try{
        const nameOf=modelNames({own:state.turnPrices().own,lists:knownLists()}),{modelsCountAs}=state.updateSettings(withCountAs(state.settings(),await readJsonBody(req,64*1024),{nameOf}));
        costsMoved();return json(res,200,{modelsCountAs});
      }catch(error){return json(res,error?.code==="setting-not-saved"?500:400,{error:error.message,...(error?.code?{code:error.code}:{}),...(error?.field?{field:error.field}:{})})}
    }
    // What the turns of a time and a place used and cost (USAGE-USED-01), and the latest of them (USAGE-TURNS-01).
    if((url.pathname==="/api/usage/summary"||url.pathname==="/api/usage/turns")&&req.method==="GET"){
      const time=url.searchParams.get("time")||"30d",asked={state,time,zone:url.searchParams.get("zone")||"UTC",place:url.searchParams.get("place")||null,running:agentRelay?.runningUse?.()??[],lists:knownLists()};
      if(!Object.hasOwn(USAGE_TIMES,time))return json(res,400,{error:`Usage takes ${Object.keys(USAGE_TIMES).join(", ")}.`});
      try{return json(res,200,url.pathname.endsWith("/turns")?await usageTurns({...asked,titleOf:id=>agentRelay?.threadTitle?.(id)??null}):await usageSummary({...asked,places:id=>state.environmentName(id)}))}
      catch(error){return json(res,error instanceof RangeError?400:500,{error:error instanceof RangeError?"This server does not know that time zone.":error.message})}
    }
    if(url.pathname==="/api/traces"&&req.method==="GET"){
      return json(res,200,{items:eventJournal.list({
        threadId:url.searchParams.get("threadId")||null,
        turnId:url.searchParams.get("turnId")||null,
        runtime:url.searchParams.get("runtime")||null,
        category:url.searchParams.get("category")||null,
        limit:Number(url.searchParams.get("limit")||200),
        before:url.searchParams.get("before")||null,
        after:url.searchParams.get("after")||null,
      }),journal:eventJournal.status()});
    }
    if(url.pathname==="/api/projects"){
      if(req.method==="GET") return json(res,200,{projects:state.projects().map(projectWithEnvironment)});
      if(req.method==="POST"){
        try{
          const body=await readJsonBody(req);
          if(!body.path) return json(res,400,{error:"path is required"});
          const environmentId=Object.prototype.hasOwnProperty.call(body,"environmentId")
            ?requestedEnvironmentId(body.environmentId,{fallback:false})
            :requestedEnvironmentId(null);
          const path=environmentPath(body.path,environmentId);
          // A save that names its project (a Projects card's) changes that project only. One removed meanwhile, which a save still on
          // its way when the person pressed Remove reaches after the removal, is not created again under its folder's name.
          if(body.id!=null){const named=state.projectById(String(body.id));if(!named||named.path!==path||(named.environmentId||null)!==(environmentId||null))return json(res,404,{error:"Project was not found"})}
          const project=state.touchProject(path,{...body,environmentId});
          if(body.activate)state.updateSettings({activeProjectId:project.id});
          return json(res,200,{project:projectWithEnvironment(project)});
        }catch(error){return json(res,400,{error:error.message});}
      }
      if(req.method==="DELETE"){
        // The answer is the record as it was removed, with every save that reached the server first, for an Undo to put back.
        const id=url.searchParams.get("id"),removed=id?state.removeProject(id):null;
        return json(res,200,{ok:true,project:removed?projectWithEnvironment(removed):null});
      }
    }
    if(url.pathname==="/api/project-recipe/resolve"&&req.method==="POST"){
      try{
        const body=await readJsonBody(req);
        const environmentId=Object.prototype.hasOwnProperty.call(body,"environmentId")?requestedEnvironmentId(body.environmentId,{fallback:false}):requestedEnvironmentId(null);
        const projectPath=environmentPath(body.path||"",environmentId);if(!projectPath)throw new Error("Project path is required");
        const project=state.project(projectPath,environmentId);if(!project)return json(res,404,{error:"Project was not found"});
        const key=String(body.recipe||"").trim().toLowerCase();
        const recipe=(project.recipes||[]).find(item=>String(item.id||"").toLowerCase()===key||String(item.name||"").toLowerCase()===key);
        if(!recipe)return json(res,404,{error:"Project recipe was not found"});
        const runtime=normalizeAgentRuntime(body.runtime||selectedAgentRuntime);
        const execution=resolveRecipeExecution(recipe,{
          projectPath,input:body.input||"",currentPermission:body.currentPermission||"supervised",runtime,
          toolPolicyEnforced:runtime==="native",environmentIsolated:false,
        });
        return json(res,200,{execution});
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/clone-jobs"){
      if(req.method==="GET"){
        const id=String(url.searchParams.get("id")||"").trim();
        if(!id)return json(res,200,{jobs:cloneJobs.list()});
        const job=cloneJobs.get(id);if(!job)return json(res,404,{error:"Clone job was not found"});
        const project=state.project(job.destination,job.environmentId||null);
        return json(res,200,{job,project:projectWithEnvironment(project)});
      }
      if(req.method==="POST"){
        try{
          const body=await readJsonBody(req);const action=String(body.action||"start");
          let job;
          if(action==="start"){
            const environmentId=Object.prototype.hasOwnProperty.call(body,"environmentId")?requestedEnvironmentId(body.environmentId,{fallback:false}):requestedEnvironmentId(null);
            if(!body.destination)throw new Error("Clone destination is required");
            const destination=environmentPath(body.destination,environmentId);
            job=await cloneJobs.start({url:body.url,destination,environmentId,name:body.name||null});
          }else if(action==="cancel")job=await cloneJobs.cancel(body.id);
          else if(action==="retry")job=await cloneJobs.retry(body.id);
          else throw new Error("Unknown clone action");
          const project=job?.destination?state.project(job.destination,job.environmentId||null):null;
          return json(res,200,{ok:true,job,project:projectWithEnvironment(project)});
        }catch(error){return json(res,400,{ok:false,error:error.message});}
      }
    }
    if(url.pathname==="/api/history-import"){
      if(req.method==="GET"){
        try{
          const {publicCandidates}=await localAgentHistory();
          if(selectedAgentRuntime==="codex")await catalogAppServer().catch(()=>{});
          const codexImport=codexHistoryImportStatus({runtime:selectedAgentRuntime,activeEnvironmentId:state.settings().activeEnvironmentId,appServer});
          return json(res,200,{
            sessions:publicCandidates,
            codexImportAvailable:codexImport.available,
            codexImportUnavailable:codexImport.available?null:{reason:codexImport.reason,message:codexImport.message},
          });
        }catch(error){return json(res,400,{error:error.message})}
      }
      if(req.method==="POST"){
        try{
          const body=await readJsonBody(req);const results=await importAgentHistory(body.sessionIds||[]);
          return json(res,200,{ok:results.every(item=>item.status!=="error"),results,projects:state.projects().map(projectWithEnvironment)});
        }catch(error){return json(res,400,{error:error.message})}
      }
    }
    if(url.pathname==="/api/settings/sources"&&req.method==="GET")return json(res,200,settingsSources(state));
    if(url.pathname==="/api/scoped-settings"){
      if(req.method==="GET"){
        try{
          const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
          const projectId=String(url.searchParams.get("projectId")||"").trim();
          if(projectId){
            const project=state.projects().find(item=>item.id===projectId);if(!project)throw new Error("Project was not found");
            const resolved=state.projectSettings(project.path,project.environmentId);
            return json(res,200,{scope:"project",environmentId:project.environmentId||null,project:projectWithEnvironment(project),...resolved});
          }
          const defaults=state.environmentDefaults(environmentId);
          return json(res,200,{scope:"environment",environmentId,defaults,overrides:{},effective:defaults});
        }catch(error){return json(res,400,{error:error.message});}
      }
      if(req.method==="POST"){
        try{
          const body=await readJsonBody(req);const projectId=String(body.projectId||"").trim();const patch=body.patch&&typeof body.patch==="object"?body.patch:{};const resetKeys=Array.isArray(body.resetKeys)?body.resetKeys:[];
          refuseWrongScoped(patch);
          const listed="harnessesOff" in patch||resetKeys.includes("harnessesOff");
          if(projectId){
            const project=state.projects().find(item=>item.id===projectId);if(!project)throw new Error("Project was not found");
            const result=state.updateProjectSettings(project.path,project.environmentId,patch,resetKeys);
            if(listed)agentRuntimes.harnessesChanged();
            return json(res,200,{scope:"project",environmentId:project.environmentId||null,project:projectWithEnvironment(result.project),defaults:result.defaults,overrides:result.overrides,effective:result.effective});
          }
          const environmentId=Object.prototype.hasOwnProperty.call(body,"environmentId")?requestedEnvironmentId(body.environmentId,{fallback:false}):requestedEnvironmentId(null);
          state.updateEnvironmentDefaults(environmentId,patch,resetKeys);const defaults=state.environmentDefaults(environmentId);
          if(listed)agentRuntimes.harnessesChanged();
          return json(res,200,{scope:"environment",environmentId,defaults,overrides:{},effective:defaults});
        }catch(error){return json(res,error?.code==="setting-not-saved"?500:400,{error:error.message,...(/^setting-/.test(error?.code)?{code:error.code}:{}),...(error?.setting?{setting:error.setting}:{})});}
      }
    }
    if(url.pathname==="/api/worktree/cleanup"&&req.method==="POST"){
      try{const body=await readJsonBody(req);return json(res,200,await worktreeCleanup.sweep({reason:body.reason||null,path:body.path||null}))}
      catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/jobs"&&(req.method==="GET"||req.method==="POST")){const {status,value}=await answerJobs(jobs,req.method,()=>readJsonBody(req));return json(res,status,value)}
    if(url.pathname==="/api/storage-cleanup"){
      if(req.method==="GET"){
        // stepsAfterDays: what a rule of so many days would take steps from now, for the question before it is set.
        const days=url.searchParams.get("stepsAfterDays");
        try{return json(res,200,days===null?await storageCleanup.snapshot():{steps:await storageCleanup.stepsDue(days)})}
        catch(error){return json(res,500,{error:error.message});}
      }
      if(req.method==="POST"){
        try{
          const body=await readJsonBody(req);if(body.job===true)return json(res,202,{job:startStorageJob(body.do,{jobs,cleanup:storageCleanup,database:threadDatabase})});
          const {steps:_steps,usage:_usage,...swept}=await storageCleanup.sweep({reason:"manual"});return json(res,200,swept);
        }catch(error){return json(res,400,{error:error.message});}
      }
    }
    if(url.pathname==="/api/worktree/ensure"&&req.method==="POST"){
      // On the environment the worktree is pinned to, when the caller names one (a project of a WSL or SSH host made again).
      try{const body=await readJsonBody(req);if(!body.path)throw new Error("path is required");return json(res,200,await worktreeCleanup.ensure(body.path,body.environmentId||null))}
      catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/project-actions/suggestions"&&req.method==="GET"){
      try{return json(res,200,await projectActionSuggestions(url.searchParams.get("path")||process.cwd()));}
      catch(error){return json(res,400,{scripts:[],error:error.message});}
    }
    if(url.pathname==="/api/project-script/run"&&req.method==="POST"){
      try{
        const body=await readJsonBody(req);
        const environmentId=Object.prototype.hasOwnProperty.call(body,"environmentId")?requestedEnvironmentId(body.environmentId,{fallback:false}):requestedEnvironmentId(null);
        const projectPath=environmentPath(body.path||process.cwd(),environmentId);
        const project=state.project(projectPath,environmentId);
        if(!project) return json(res,404,{error:"Project was not found"});
        const script=(project.scripts||[]).find(item=>item.id===String(body.scriptId||""));
        if(!script) return json(res,404,{error:"Project action was not found"});
        if(mock){
          const profile=environmentId?environments.get(environmentId):null;
          return json(res,200,{ok:true,script,session:{id:"mock-project-action",name:script.name,cwd:projectPath,environmentId,environmentName:profile?.name||"Local machine",environmentType:profile?.type||"local",running:true},previewUrl:script.previewUrl||null});
        }
        const key=projectActionKey(projectPath,environmentId,script.id);await projectActionStarted(key);
        const running=runningProjectAction(key);
        if(running)return json(res,200,{ok:true,script,session:actionSessionSummary(running),alreadyRunning:true,previewUrl:script.previewUrl||null});
        const starting=createProjectActionSession(projectPath,environmentId,script).then(session=>{projectActionSessions.set(key,session.id);return session});
        projectActionStarts.set(key,starting);
        let session;try{session=await starting}finally{if(projectActionStarts.get(key)===starting)projectActionStarts.delete(key)}
        return json(res,200,{ok:true,script,session:terminals.snapshot(session.id),previewUrl:script.previewUrl||null});
      }catch(error){return json(res,400,{ok:false,error:error.message});}
    }
    // The actions of a project that run now (the header's action button shows it), and Stop for one, which keeps its terminal as
    // stopped history.
    if(url.pathname==="/api/project-script/runs"&&req.method==="GET"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const projectPath=environmentPath(url.searchParams.get("path")||process.cwd(),environmentId),runs={};
        for(const script of state.project(projectPath,environmentId)?.scripts||[]){const running=runningProjectAction(projectActionKey(projectPath,environmentId,script.id));if(running)runs[script.id]=running.id}
        return json(res,200,{runs});
      }catch(error){return json(res,400,{runs:{},error:error.message});}
    }
    if(url.pathname==="/api/project-script/stop"&&req.method==="POST"){
      try{
        const body=await readJsonBody(req);
        const environmentId=Object.prototype.hasOwnProperty.call(body,"environmentId")?requestedEnvironmentId(body.environmentId,{fallback:false}):requestedEnvironmentId(null);
        const projectPath=environmentPath(body.path||process.cwd(),environmentId);
        if(mock)return json(res,200,{ok:true,session:null});
        const key=projectActionKey(projectPath,environmentId,body.scriptId),id=projectActionSessions.get(key);
        const stopped=id?await terminals.stop(id):null;if(!stopped?.running)projectActionSessions.delete(key);
        return json(res,200,{ok:true,session:stopped?actionSessionSummary(stopped):null});
      }catch(error){return json(res,400,{ok:false,error:error.message});}
    }
    if(url.pathname==="/api/preview/servers"&&req.method==="GET"){
      try{return json(res,200,{servers:await discoverPreviewServers()});}
      catch(error){return json(res,200,{servers:[],error:error.message});}
    }
    if(url.pathname==="/api/thread-meta"){
      const id=url.searchParams.get("threadId");
      if(req.method==="GET"){
        if(id)return json(res,200,state.threadMeta(id));
        if(url.searchParams.get("view")==="catalog")return json(res,200,state.threadMetaCatalogPage({limit:url.searchParams.get("limit")||100,cursor:url.searchParams.get("cursor")||null}));
        return json(res,200,state.listThreadMeta());
      }
      if(req.method==="POST"){
        try{
          const body=await readJsonBody(req);
          if(!body.threadId) return json(res,400,{error:"threadId is required"});
          return json(res,200,state.updateThreadMeta(body.threadId,body.patch||{}));
        }catch(error){return json(res,400,{error:error.message});}
      }
    }
    if(url.pathname==="/api/stashes"){
      if(req.method==="GET") return json(res,200,{stashes:state.listStashes()});
      if(req.method==="POST"){
        try{return json(res,200,{stash:state.addStash(await readJsonBody(req))});}
        catch(error){return json(res,400,{error:error.message});}
      }
      if(req.method==="DELETE"){
        const id=url.searchParams.get("id"); if(id) state.removeStash(id);
        return json(res,200,{ok:true});
      }
    }
    if(url.pathname==="/api/git/info"){
      try{
        const environmentId=url.searchParams.has("environmentId")
          ?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false})
          :requestedEnvironmentId(null);
        return json(res,200,await gitInfoAt(url.searchParams.get("path"),environmentId));
      }
      catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/git/cancel"&&req.method==="POST"){
      try{
        const body=await readJsonBody(req),controller=cancellableGitActions.get(String(body.actionId||"").trim());
        if(controller)cancelGitAction(controller);
        return json(res,200,{ok:true,cancelled:Boolean(controller)});
      }catch(error){return json(res,400,{ok:false,error:error.message})}
    }
    if(url.pathname==="/api/git/action" && req.method==="POST"){
      let control=null;
      try{
        const body=await readJsonBody(req);control=cancellableGitAction(body.actionId);const signal=control?.signal||null;
        const environmentId=Object.prototype.hasOwnProperty.call(body,"environmentId")
          ?requestedEnvironmentId(body.environmentId,{fallback:false})
          :requestedEnvironmentId(null);
        const remoteProfile=remoteEnvironmentProfile(environmentId);
        const cwd=environmentPath(body.cwd||remoteProfile?.cwd||process.cwd(),environmentId);
        if(remoteProfile){
          if(body.action==="clone")return json(res,400,{error:"Clone into a remote environment from its Terminal or create the project after cloning."});
          const result=await tracedSourceControlMutation("git."+body.action,{cwd,environmentId},()=>inSourceControlEnvironment(environmentId,()=>sourceControlGitAction(cwd,{
            action:body.action,
            name:body.action==="worktree-create"?body.branch:body.name,
            message:body.message,
            setUpstream:Boolean(body.setUpstream),
            startPoint:body.baseBranch||body.startPoint||null,
            path:body.path||null,
            force:Boolean(body.force),
            // A task's worktree is on a branch Trebell named (the app's worktreeNames), which may give way to a free name; one the
            // person typed in Source Control's New worktree is made as typed or not at all.
            freeName:body.task===true,
          }),{signal}));
          if(body.action==="init")state.touchProject(cwd,{environmentId});
          if(body.action==="worktree-create"&&body.path){
            const sourceProject=state.project(cwd,environmentId);
            const inherited=sourceProject?{
              defaultModel:sourceProject.defaultModel??null,
              permissionMode:sourceProject.permissionMode??null,
              workspaceMode:sourceProject.workspaceMode??null,
              worktreeSubmodules:sourceProject.worktreeSubmodules??null,
              worktreeCleanup:sourceProject.worktreeCleanup??null,
              settingsOverrides:sourceProject.settingsOverrides||{},
              icon:sourceProject.icon??null,
              scripts:sourceProject.scripts||[],
              preferredScriptId:sourceProject.preferredScriptId??null,
              hooks:sourceProject.hooks||[],
            }:{};
            state.touchProject(environmentPath(body.path,environmentId),{...inherited,environmentId,managedWorktree:{root:result.info?.root||cwd,branch:String(result?.branch||body.branch||""),baseBranch:String(body.baseBranch||result.info?.branch||""),submodules:"none",createdAt:Date.now(),cleanedAt:null,cleanupReason:null,task:body.task===true}});
          }
          return json(res,200,{ok:true,result});
        }
        let result;
        switch(body.action){
          case "clone": result=await tracedSourceControlMutation("git.clone",{cwd:body.destination},()=>cloneRepository(body.url,body.destination)); state.touchProject(result.root||body.destination,{environmentId:null}); break;
          case "init": result=await tracedSourceControlMutation("git.init",{cwd},()=>initializeRepository(cwd)); state.touchProject(result.root||cwd,{environmentId:null}); break;
          case "branch-create": result=await tracedSourceControlMutation("git.branch-create",{cwd},()=>createBranch(cwd,body.name,{checkout:body.checkout!==false,startPoint:body.startPoint||null,signal})); break;
          case "branch-switch": result=await tracedSourceControlMutation("git.branch-switch",{cwd},()=>switchBranch(cwd,body.name,{signal})); break;
          case "commit": result=await tracedSourceControlMutation("git.commit",{cwd},()=>commitAll(cwd,body.message||"Trebell Code changes")); break;
          case "fetch": result=await tracedSourceControlMutation("git.fetch",{cwd},()=>fetchRepo(cwd)); break;
          case "pull": result=await tracedSourceControlMutation("git.pull",{cwd},()=>pullRepo(cwd,{signal})); break;
          case "push": result=await tracedSourceControlMutation("push",{cwd},()=>pushRepo(cwd,{setUpstream:Boolean(body.setUpstream)})); break;
          case "auto-pull": result=await tracedSourceControlMutation("git.auto-pull",{cwd},()=>safeAutoPull(cwd)); break;
          case "worktree-create": {
            const sourceProject=state.project(resolve(cwd),null);
            const projectConfig=await projectActionSuggestions(cwd).catch(()=>({projectFile:{}}));
            const scoped=sourceProject?state.projectSettings(sourceProject.path,null):{defaults:state.environmentDefaults(null),overrides:{}};
            const submodules=scoped.overrides.worktreeSubmodules||projectConfig?.projectFile?.submodules||scoped.defaults.worktreeSubmodules||"recursive";
            result=await tracedSourceControlMutation("git.worktree-create",{cwd},()=>createWorktree(cwd,{branch:body.branch,path:body.path,baseBranch:body.baseBranch||null,submodules,freeName:body.task===true,signal}));
            const inherited=sourceProject?{
              defaultModel:sourceProject.defaultModel??null,
              permissionMode:sourceProject.permissionMode??null,
              workspaceMode:sourceProject.workspaceMode??null,
              worktreeSubmodules:sourceProject.worktreeSubmodules??null,
              worktreeCleanup:sourceProject.worktreeCleanup??null,
              settingsOverrides:sourceProject.settingsOverrides||{},
              icon:sourceProject.icon??null,
              scripts:sourceProject.scripts||[],
              preferredScriptId:sourceProject.preferredScriptId??null,
              hooks:sourceProject.hooks||[],
            }:{};
            state.touchProject(result.worktree,{...inherited,environmentId:null,managedWorktree:{root:result.info.root,branch:String(result.branch||body.branch||""),baseBranch:String(body.baseBranch||result.info.branch||""),submodules,createdAt:Date.now(),cleanedAt:null,cleanupReason:null,task:body.task===true}});
            const setup=(sourceProject?.scripts||[]).find(script=>script.runOnWorktreeCreate);
            if(setup&&!mock&&terminals){
              const spec=commandShellSpec(setup.command,env);
              const session=await terminals.create({cwd:result.worktree,name:`${setup.name||"Setup"} · setup`,cols:120,rows:32,shell:spec.shell,args:spec.args,endsTree:true});
              result={...result,setup:{scriptId:setup.id,scriptName:setup.name,command:setup.command,waitForSetup:Boolean(setup.waitForSetup),session:terminals.snapshot(session.id)}};
            }
            break;
          }
          case "worktree-remove": result=await tracedSourceControlMutation("git.worktree-remove",{cwd},()=>removeWorktree(cwd,body.path,{force:Boolean(body.force)})); break;
          default:return json(res,400,{error:"unknown git action"});
        }
        return json(res,200,{ok:true,result});
      }catch(error){return json(res,400,{ok:false,error:error.message,...(control?.signal.aborted?{cancelled:true}:{})});}
      finally{control?.done()}
    }
    if(url.pathname==="/api/source-control/diagnostics"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const cwd=environmentPath(url.searchParams.get("path")||remoteEnvironmentProfile(environmentId)?.cwd||process.cwd(),environmentId);
        return json(res,200,await inSourceControlEnvironment(environmentId,()=>sourceControlDiagnostics(cwd,url.searchParams.get("provider")||null)));
      }
      catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/source-control/prs"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const cwd=environmentPath(url.searchParams.get("path")||remoteEnvironmentProfile(environmentId)?.cwd||process.cwd(),environmentId);
        return json(res,200,await inSourceControlEnvironment(environmentId,()=>listPullRequests(cwd,{provider:url.searchParams.get("provider")||null})));
      }catch(error){return json(res,400,{ok:false,items:[],error:error.message});}
    }
    if(url.pathname==="/api/source-control/pr" && req.method==="POST"){
      try{
        const body=await readJsonBody(req);
        const environmentId=Object.prototype.hasOwnProperty.call(body,"environmentId")?requestedEnvironmentId(body.environmentId,{fallback:false}):requestedEnvironmentId(null);
        const cwd=environmentPath(body.cwd||remoteEnvironmentProfile(environmentId)?.cwd||process.cwd(),environmentId);
        const result=await tracedSourceControlMutation("pr.create",{cwd,environmentId,provider:body.provider||null},()=>inSourceControlEnvironment(environmentId,()=>createPullRequest(cwd,body)));
        return json(res,200,{ok:true,...result});
      }catch(error){return json(res,400,{ok:false,error:error.message});}
    }
    if(url.pathname==="/api/source-control/publish" && req.method==="POST"){
      try{
        const body=await readJsonBody(req);
        const environmentId=Object.prototype.hasOwnProperty.call(body,"environmentId")?requestedEnvironmentId(body.environmentId,{fallback:false}):requestedEnvironmentId(null);
        const cwd=environmentPath(body.cwd||remoteEnvironmentProfile(environmentId)?.cwd||process.cwd(),environmentId);
        return json(res,200,await tracedSourceControlMutation("publish",{cwd,environmentId,provider:body.provider||null},()=>inSourceControlEnvironment(environmentId,()=>publishRepository(cwd,body))));
      }catch(error){return json(res,400,{ok:false,error:error.message});}
    }
    if(url.pathname==="/api/source-control/pr-detail"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const cwd=environmentPath(url.searchParams.get("path")||remoteEnvironmentProfile(environmentId)?.cwd||process.cwd(),environmentId);
        return json(res,200,await inSourceControlEnvironment(environmentId,()=>pullRequestDetail(cwd,url.searchParams.get("number"),{provider:url.searchParams.get("provider")||null})));
      }catch(error){return json(res,400,{ok:false,error:error.message});}
    }
    if(url.pathname==="/api/source-control/settlements"&&req.method==="GET")return json(res,200,{enabled:Boolean(state.settings().autoSettleMergedThreads),items:pullRequestSettlements()});
    if(url.pathname==="/api/source-control/branch-reviews"&&req.method==="GET"){
      const items=[];
      for(const [threadId,meta] of Object.entries(state.listThreadMeta())){
        if(!meta?.branch||meta.deletedAt)continue;
        items.push({
          threadId,branch:meta.branch,review:meta.branchPullRequest||null,
          lastSyncedAt:Number(meta.lastBranchPullRequestSyncAt)||null,error:meta.branchPullRequestSyncError||null,
        });
      }
      return json(res,200,{items});
    }
    if(url.pathname==="/api/source-control/thread-link"){
      if(req.method==="GET"){
        try{
          const threadId=String(url.searchParams.get("threadId")||"").trim();
          if(threadId)return json(res,200,{threadId,links:threadPullRequestLinks(threadId)});
          const identity=normalizePullRequestIdentity({
            provider:url.searchParams.get("provider"),host:url.searchParams.get("host"),repository:url.searchParams.get("repository"),number:url.searchParams.get("number"),url:url.searchParams.get("url"),
          });
          if(!identity)throw new Error("threadId or pull request identity is required");
          return json(res,200,{identity,threads:reversePullRequestLinks(identity)});
        }catch(error){return json(res,400,{error:error.message});}
      }
      if(req.method==="POST"){
        try{
          const body=await readJsonBody(req);const action=String(body.action||"link");const threadId=String(body.threadId||"").trim();
          if(action==="resolve"){
            const identity=normalizePullRequestIdentity(body.identity||body.pr||{url:body.url})||parsePullRequestUrl(body.url);
            if(!identity)throw new Error("Not a pull request URL");
            const resolved=await resolvePullRequestIdentity(identity,{preferredPath:body.cwd||null,preferredEnvironmentId:body.environmentId||null});
            return json(res,200,{identity:resolved.detail.item.identity,project:resolved.project,pr:resolved.detail.item});
          }
          if(!threadId)throw new Error("threadId is required");
          if(action==="sync")return json(res,200,{ok:true,...await syncThreadPullRequestLinks(threadId)});
          if(action==="unlink"){
            const identity=normalizePullRequestIdentity(body.identity||body.pr||{url:body.url});return json(res,200,{ok:true,...removePullRequestLink(threadId,identity)});
          }
          if(action!=="link")throw new Error("Unknown pull request link action");
          let pr=body.pr&&typeof body.pr==="object"?body.pr:null;let identity=normalizePullRequestIdentity(pr?.identity||pr||{url:body.url});
          if(!identity&&body.cwd&&body.number){
            const environmentId=Object.prototype.hasOwnProperty.call(body,"environmentId")?requestedEnvironmentId(body.environmentId,{fallback:false}):requestedEnvironmentId(null);
            const cwd=environmentPath(body.cwd,environmentId);const detail=await inSourceControlEnvironment(environmentId,()=>pullRequestDetail(cwd,body.number,{provider:body.provider||null}));
            if(!detail?.ok||!detail.item)throw new Error(detail?.error||"Pull request not found");pr=detail.item;identity=pr.identity;
          }
          if(!identity)throw new Error("Pull request identity is incomplete");
          if(!pr?.identity||!pr?.title||(!pr?.stack&&body.refresh!==false)){
            const resolved=await resolvePullRequestIdentity(identity,{preferredPath:body.cwd||null,preferredEnvironmentId:body.environmentId||null}).catch(()=>null);
            if(resolved?.detail?.item)pr={...pr,...resolved.detail.item};
          }
          const link=buildPullRequestLink({...pr,identity,url:pr?.url||body.url},{source:body.source||"manual"});
          return json(res,200,{ok:true,link,...storePullRequestLink(threadId,link)});
        }catch(error){return json(res,400,{ok:false,error:error.message});}
      }
    }
    if(url.pathname==="/api/source-control/pr-viewed"&&req.method==="GET"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const cwd=environmentPath(url.searchParams.get("path")||remoteEnvironmentProfile(environmentId)?.cwd||process.cwd(),environmentId),number=url.searchParams.get("number"),provider=url.searchParams.get("provider")||null;
        const detail=await inSourceControlEnvironment(environmentId,()=>pullRequestDetail(cwd,number,{provider}));if(!detail?.ok||!detail.item)return json(res,400,{error:detail?.error||"Pull request not found"});
        if(detail.provider==="github")return json(res,200,await inSourceControlEnvironment(environmentId,()=>getPullRequestFilesViewed(cwd,number,{provider:detail.provider})));
        const project=state.project(cwd,environmentId);const key=prViewedKey(detail.provider,number);const record=project?.pullRequestViewedFiles?.[key]||{};
        return json(res,200,{ok:true,provider:detail.provider,store:"environment",files:viewedStates(detail.item.files||[],record,detail.item.headSha),headSha:detail.item.headSha||null});
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/source-control/pr-viewed"&&req.method==="POST"){
      try{
        const body=await readJsonBody(req);const environmentId=Object.prototype.hasOwnProperty.call(body,"environmentId")?requestedEnvironmentId(body.environmentId,{fallback:false}):requestedEnvironmentId(null);const cwd=environmentPath(body.cwd||remoteEnvironmentProfile(environmentId)?.cwd||process.cwd(),environmentId),number=body.number,provider=body.provider||null,updates=Array.isArray(body.files)?body.files:[];
        const detail=await inSourceControlEnvironment(environmentId,()=>pullRequestDetail(cwd,number,{provider}));if(!detail?.ok||!detail.item)throw new Error(detail?.error||"Pull request not found");
        if(detail.provider==="github")return json(res,200,await inSourceControlEnvironment(environmentId,()=>setPullRequestFilesViewed(cwd,number,updates,{provider:detail.provider})));
        const project=state.project(cwd,environmentId)||state.touchProject(cwd,{environmentId});const records={...(project.pullRequestViewedFiles||{})};const key=prViewedKey(detail.provider,number);records[key]=updateViewedRecord(detail.item.files||[],records[key]||{},detail.item.headSha,updates);state.touchProject(cwd,{environmentId,pullRequestViewedFiles:records});
        return json(res,200,{ok:true,provider:detail.provider,store:"environment",files:viewedStates(detail.item.files||[],records[key],detail.item.headSha),headSha:detail.item.headSha||null});
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/source-control/pr-action" && req.method==="POST"){
      let control=null;
      try{
        const body=await readJsonBody(req);
        const environmentId=Object.prototype.hasOwnProperty.call(body,"environmentId")?requestedEnvironmentId(body.environmentId,{fallback:false}):requestedEnvironmentId(null);
        const cwd=environmentPath(body.cwd||remoteEnvironmentProfile(environmentId)?.cwd||process.cwd(),environmentId);
        const action=String(body.action||""),provider=body.provider||null;
        const result=await tracedSourceControlMutation("pr."+action,{cwd,environmentId,provider,number:body.number,threadId:body.threadId||null},()=>{
          if(action==="edit")return inSourceControlEnvironment(environmentId,()=>editPullRequest(cwd,body.number,{provider,title:body.title,body:body.body}));
          if(action==="edit-comment")return inSourceControlEnvironment(environmentId,()=>editPullRequestComment(cwd,body.number,body.commentId,body.body||"",{provider}));
          if(action==="approve-workflows")return inSourceControlEnvironment(environmentId,()=>approvePullRequestWorkflows(cwd,body.number,{provider}));
          if(action==="revert")return inSourceControlEnvironment(environmentId,()=>revertPullRequest(cwd,body.number,{provider}));
          if(action==="rebase-stack")return inSourceControlEnvironment(environmentId,()=>rebasePullRequestStack(cwd,body.number,{provider}));
          if(action==="comment")return inSourceControlEnvironment(environmentId,()=>commentOnPullRequest(cwd,body.number,body.body||"",{provider}));
          if(action==="review")return inSourceControlEnvironment(environmentId,()=>reviewPullRequest(cwd,body.number,{provider,event:body.event,body:body.body||""}));
          if(action==="merge")return inSourceControlEnvironment(environmentId,()=>mergePullRequest(cwd,body.number,{provider,method:body.method,auto:Boolean(body.auto)}));
          if(action==="update-branch")return inSourceControlEnvironment(environmentId,()=>updatePullRequestBranch(cwd,body.number,{provider,rebase:body.rebase!==false}));
          // A checkout runs until git ends, and can be cancelled.
          if(action==="checkout"){control=cancellableGitAction(body.actionId);return inSourceControlEnvironment(environmentId,()=>checkoutPullRequest(cwd,body.number,{provider}),{signal:control?.signal||null})}
          if(action==="request-reviewer")return inSourceControlEnvironment(environmentId,()=>requestPullRequestReviewer(cwd,body.number,body.reviewer,{provider}));
          throw new Error("unknown PR action");
        });
        return json(res,200,result);
      }catch(error){return json(res,400,{ok:false,error:error.message,...(control?.signal.aborted?{cancelled:true}:{})});}
      finally{control?.done()}
    }
    // A program's models, and a try of who is to write short texts before or after that is saved (PROVIDER-TEXTS-01).
    if(url.pathname==="/api/short-texts"&&req.method==="POST"){
      const cancellation=requestAbortController(req,res),{signal}=cancellation;
      try{
        const body=await readJsonBody(req);
        if(body.action==="models")return json(res,200,{models:await shortTexts.models(body.address,{signal})});
        const choice=body.action==="test"?NEW_SETTINGS.shortTexts.keep(body.shortTexts??null):null;if(!choice)throw new Error("There is nothing to test.");
        return json(res,200,await shortTexts.test(choice,{signal}));
      }catch(error){
        if(signal.aborted)return;
        return json(res,sourceControlTextStatus(error),{...textRefusal(error),...(error?.reason?{reason:error.reason}:{})});
      }finally{cancellation.dispose()}
    }
    if(url.pathname==="/api/git/commit-message" && req.method==="POST"){
      const cancellation=requestAbortController(req,res);
      try{
        const body=await readJsonBody(req);
        const environmentId=Object.prototype.hasOwnProperty.call(body,"environmentId")?requestedEnvironmentId(body.environmentId,{fallback:false}):requestedEnvironmentId(null);
        const cwd=environmentPath(body.cwd||remoteEnvironmentProfile(environmentId)?.cwd||process.cwd(),environmentId);
        const generated=await sourceControlTextRequest({cwd,environmentId,kind:"commit",of:textFor(body),signal:cancellation.signal});
        const subject=commitSubjectIn(generated.text);if(!subject)throw new Error("The model did not return a commit subject");
        const message=generated.style==="conventional"?conventionalSubject(subject):subject;
        return json(res,200,{message,style:generated.style,model:generated.model,runtime:generated.runtime,generatedWith:generated.generatedWith});
      }catch(error){
        if(cancellation.signal.aborted)return;
        return json(res,sourceControlTextStatus(error),textRefusal(error));
      }finally{cancellation.dispose()}
    }
    if(url.pathname==="/api/git/review-text" && req.method==="POST"){
      const cancellation=requestAbortController(req,res);
      try{
        const body=await readJsonBody(req);
        const environmentId=Object.prototype.hasOwnProperty.call(body,"environmentId")?requestedEnvironmentId(body.environmentId,{fallback:false}):requestedEnvironmentId(null);
        const cwd=environmentPath(body.cwd||remoteEnvironmentProfile(environmentId)?.cwd||process.cwd(),environmentId);
        const generated=await sourceControlTextRequest({cwd,environmentId,kind:"review",of:textFor(body),signal:cancellation.signal});
        const raw=generated.text.replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/i,"").trim();
        let parsed=null;try{parsed=JSON.parse(raw)}catch{
          const start=raw.indexOf("{"),end=raw.lastIndexOf("}");if(start>=0&&end>start)try{parsed=JSON.parse(raw.slice(start,end+1))}catch{}
        }
        const lines=raw.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
        const title=String(parsed?.title||lines[0]||"").replace(/^[#*\-\s]+/,"").slice(0,100).trim();
        const reviewBody=String(parsed?.body||(!parsed?lines.slice(1).join("\n"):"")).trim();
        if(!title)throw new Error("The model did not return a pull request title");
        return json(res,200,{title,body:reviewBody,style:generated.style,model:generated.model,runtime:generated.runtime,generatedWith:generated.generatedWith});
      }catch(error){
        if(cancellation.signal.aborted)return;
        return json(res,sourceControlTextStatus(error),textRefusal(error));
      }finally{cancellation.dispose()}
    }
    if(url.pathname==="/api/checkpoints"){
      if(req.method==="GET") return json(res,200,{checkpoints:checkpoints.list(url.searchParams.get("threadId")||null)});
      if(req.method==="POST"){
        let body=null;
        try{body=await readJsonBody(req)}
        catch(error){recordCheckpointTrace("checkpoint.create_failed","error",null,{threadId:null,message:error.message});return json(res,400,{error:error.message});}
        try{return json(res,200,await createCheckpointFor(body))}
        catch(error){return json(res,400,{error:error.message});}
      }
    }
    if(url.pathname==="/api/checkpoints/link" && req.method==="POST"){
      try{
        const body=await readJsonBody(req);
        return json(res,200,{checkpoint:linkCheckpointFor(body.id,body.patch||{})});
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/checkpoints/restore" && req.method==="POST"){
      let body=null,threadId=null,restoring=null;
      try{
        body=await readJsonBody(req);threadId=body.threadId?String(body.threadId):null;
        // The files of a thread whose turn runs (in any window, a Codex turn whose start is on its way too) stay as they are: the turn
        // is working on them, and its conversation could not be rewound with them (Edit from here restores the files first).
        if(threadId&&(threadTurnRuns(threadId)||restoringThreads.has(threadId)))return json(res,409,{error:"Stop the running turn first."});
        // While the files go back, no turn of the thread starts through Trebell; one that starts all the same (Codex starts a goal's next
        // turn by itself) has every file put back as it was, and the restore is refused like one under a running turn.
        if(threadId)restoringThreads.set(threadId,restoring={turnStarted:false});
        const result=await checkpoints.restore(body.id,{threadId});
        if(threadId&&(restoring.turnStarted||threadTurnRuns(threadId))){
          let filesPutBack=false;
          if(result.undoId)filesPutBack=await checkpoints.undoRestore(result.undoId,{threadId}).then(()=>true,error=>{recordCheckpointTrace("checkpoint.restore_failed","error",result.checkpoint,{checkpointId:body.id,threadId,message:error.message});return false});
          return json(res,409,{error:"Stop the running turn first.",filesPutBack});
        }
        // The trace says what the repository's index is now: the one the checkpoint recorded, or the one the restore found.
        recordCheckpointTrace("checkpoint.restored","completed",result.checkpoint,{checkpointId:body.id,threadId,reason:result.index?"index "+result.index:null});
        return json(res,200,result);
      }catch(error){
        recordCheckpointTrace("checkpoint.restore_failed","error",null,{checkpointId:body?.id||null,threadId,message:error.message});
        // A restore that failed part-way says whether the files were put back as they were before it (CheckpointService.restore).
        return json(res,400,{error:error.message,...(typeof error?.filesPutBack==="boolean"?{filesPutBack:error.filesPutBack}:{})});
      }finally{if(threadId&&restoringThreads.get(threadId)===restoring)restoringThreads.delete(threadId)}
    }
    // Takes a restore back (Edit from here whose rewind the harness refused): every file as it was before the restore.
    if(url.pathname==="/api/checkpoints/undo" && req.method==="POST"){
      let body=null;
      try{
        body=await readJsonBody(req);const threadId=body.threadId?String(body.threadId):null;
        const result=await checkpoints.undoRestore(body.undoId,{threadId});recordCheckpointTrace("checkpoint.restore_undone","completed",null,{threadId});
        return json(res,200,result);
      }catch(error){
        recordCheckpointTrace("checkpoint.restore_undo_failed","error",null,{threadId:body?.threadId||null,message:error.message});
        return json(res,400,{error:error.message});
      }
    }
    if(url.pathname==="/api/terminal/sessions"){
      if(mock){
        if(req.method==="GET") return json(res,200,{sessions:[]});
        if(req.method==="POST") return json(res,200,{session:{id:"mock-terminal",name:"Terminal",cwd:process.cwd(),buffer:"",running:true}});
        if(req.method==="DELETE") return json(res,200,{ok:true});
      }
      if(req.method==="GET"){
        const filter=url.searchParams.has("environmentId")
          ?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false})
          :undefined;
        return json(res,200,{sessions:terminals.list(filter)});
      }
      if(req.method==="POST"){
        try{return json(res,200,{session:await createTerminalSession(await readJsonBody(req))});}
        catch(error){return json(res,400,{error:error.message});}
      }
      if(req.method==="DELETE"){
        const id=url.searchParams.get("id"); if(id) await terminals.close(id);
        return json(res,200,{ok:true});
      }
    }

    if(url.pathname==="/api/bootstrap"){
      return json(res,200,await bootstrapPayload(req));
    }
    if(url.pathname==="/api/runtime"){
      // The UI polls this every few seconds and shows only the active harness, so probe that one CLI instead of every
      // installed harness (the official Cursor launcher alone takes seconds to answer).
      let activeInstance=null,agentRuntimeStatus=null;
      try{activeInstance=agentRuntimes.activeInstance();agentRuntimeStatus=await agentRuntimes.probe(activeInstance)}catch{}
      return json(res,200,{
        agentRuntime:selectedAgentRuntime,
        agentRuntimeInstanceId:activeInstance?.id||null,
        agentRuntimeStatus:agentRuntimeStatus||null,
        provider:selectedProvider,
        providerReady:providerReady(),
        appServerReady:mock || await appServerReady(appServer,appPort),
        appServerExitCode:appServer?.child?.exitCode ?? null,
        activeEnvironment:catalogEnvironment(),
        appServerError:appServer?.error||null,
        logs:[...(appServer?.logs||[])].sort((a,b)=>a.at-b.at).slice(-80),
      });
    }
    if(url.pathname==="/api/chat/direct" && req.method==="POST"){
      try{
        const payload=await readJsonBody(req);
        const prompt=String(payload.prompt||"").trim();
        const model=String(payload.model||"").trim();
        if(!prompt||!model) return json(res,400,{error:"prompt and model are required"});
        if(mock) return json(res,200,{text:`Mock direct reply: ${prompt}`,model,provider:selectedProvider,raw:{mock:true}});
        // Never send a prompt meant for another harness to the Native provider (e.g. while that harness reconnects).
        if(selectedAgentRuntime!=="native") return json(res,409,{error:"Direct chat is only available when Trebell Native is the active harness."});
        return json(res,200,await providers.directChat(selectedProvider,{prompt,model}));
      }catch(error){return json(res,502,{error:error instanceof Error?error.message:String(error)});}
    }
    if(url.pathname==="/api/workspace/tree"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        return json(res,200,await environmentWorkspaceTree(url.searchParams.get("path")||process.cwd(),{environments,environmentId}));
      }
      catch(error){return json(res,400,{error:error instanceof Error?error.message:String(error)});}
    }
    if(url.pathname==="/api/workspace/diff"){
      const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
      return json(res,200,await environmentWorkspaceDiff(url.searchParams.get("path")||process.cwd(),{environments,environmentId}));
    }
    if(url.pathname==="/api/visualization"&&(req.method==="GET"||req.method==="HEAD")){
      // A visualization is any HTML file under the root the address names. The app shows it in a frame sandboxed to scripts alone,
      // and it is sandboxed the same way when opened as a page of its own, as a page on another site can open it: its scripts never
      // run with the app's origin, whose requests the request guard lets through.
      const headers={
        "content-type":"text/html; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff",
        "content-security-policy":"sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'",
      };
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const result=await readVisualization({
          workspaceRoot:url.searchParams.get("root")||process.cwd(),path:url.searchParams.get("path")||null,file:url.searchParams.get("file")||null,
          threadId:url.searchParams.get("threadId")||null,environmentId,check:req.method==="HEAD",
        });
        res.writeHead(200,{...headers,"content-disposition":"inline; filename=\""+basename(result.path).replace(/\"/g,"")+"\""});
        return res.end(req.method==="HEAD"?undefined:result.content);
      }catch(error){
        // A visualization that cannot be shown is named by its file name alone, so a reply never shows a local path (the card asks with
        // HEAD first). A read that fails after that check (the file removed, or held open, in between) answers the card's frame with a
        // page that says so and tells the card, which says it in its own line.
        const missing=error?.code==="ENOENT"||/ENOENT|no such file/i.test(String(error?.message||""));
        if(req.method==="HEAD"){res.writeHead(missing?404:400);return res.end()}
        const said=((missing?"Visualization not found: ":"Could not show visualization ")+String(url.searchParams.get("path")||url.searchParams.get("file")||"").split(/[\\/]/).pop()).replace(/[&<>"']/g,ch=>"&#"+ch.charCodeAt(0)+";");
        res.writeHead(missing?404:400,headers);
        return res.end("<!doctype html><meta charset=utf-8><title>"+said+"</title><p>"+said+"</p><script>parent.postMessage({trebellVisualization:\""+(missing?"missing":"failed")+"\"},\"*\")</script>");
      }
    }
    // A picture a tool of a thread's answered with (WIRE-PICTURE-01). Its name is its contents' own, so a window may keep it.
    if(url.pathname==="/api/thread-picture"&&(req.method==="GET"||req.method==="HEAD")){
      const picture=agentRelay?.picture?.(url.searchParams.get("threadId")||"",url.searchParams.get("id")||"");
      if(!picture)return json(res,404,{error:"This picture is not there any more."});
      try{
        const bytes=await readFile(picture.file);
        res.writeHead(200,{"content-type":picture.type,"content-length":String(bytes.length),"cache-control":"private, max-age=31536000, immutable","x-content-type-options":"nosniff"});
        return res.end(req.method==="HEAD"?undefined:bytes);
      }catch{return json(res,404,{error:"This picture is not there any more."})}
    }
    if(url.pathname==="/api/workspace/raw"&&(req.method==="GET"||req.method==="HEAD")){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const located=environmentWorkspacePath(url.searchParams.get("root")||process.cwd(),url.searchParams.get("path")||"",{environments,environmentId});
        const requested=located.path;
        let info;
        if(located.remote)info=await environments.attachmentInfo(environmentId,requested);
        // Placed as the editor's read is, through '..' and links, so a picture behind a link out of the project is refused as its text is.
        else info={size:(await localWorkspaceFileInfo(located)).size};
        const type=MIME[extname(requested).toLowerCase()]||"application/octet-stream";
        const range=String(req.headers.range||"").match(/^bytes=(\d*)-(\d*)$/);
        // A workspace file is the repository's content, not the app's: one that can run scripts (HTML, SVG) is served sandboxed, so it
        // never runs with the app's origin however it is opened, and no file is read as a type it was not served as.
        const active=/^(?:text\/html|image\/svg\+xml)\b/.test(type);
        const common={"content-type":type,"accept-ranges":"bytes","cache-control":"no-store","content-disposition":`inline; filename="${basename(requested).replace(/"/g,"")}"`,"x-content-type-options":"nosniff",...(active?{"content-security-policy":"sandbox"}:{})};
        if(info.size===0){
          res.writeHead(200,{...common,"content-length":"0"});
          return res.end();
        }
        if(range){
          let start=range[1]?Number(range[1]):0;
          let end=range[2]?Number(range[2]):info.size-1;
          if(!range[1]&&range[2]){const suffix=Number(range[2]);start=Math.max(0,info.size-suffix);end=info.size-1}
          start=Math.max(0,Math.min(start,info.size-1));end=Math.max(start,Math.min(end,info.size-1));
          res.writeHead(206,{...common,"content-range":`bytes ${start}-${end}/${info.size}`,"content-length":String(end-start+1)});
          if(req.method==="HEAD")return res.end();
          if(located.remote){
            const child=environments.streamFile(environmentId,requested,{start,length:end-start+1});
            child.once("error",()=>res.destroy());
            req.once("close",()=>{if(child.exitCode===null)child.kill()});
            return child.stdout.pipe(res);
          }
          return createReadStream(requested,{start,end}).pipe(res);
        }
        res.writeHead(200,{...common,"content-length":String(info.size)});
        if(req.method==="HEAD")return res.end();
        if(located.remote){
          const child=environments.streamFile(environmentId,requested);
          child.once("error",()=>res.destroy());
          req.once("close",()=>{if(child.exitCode===null)child.kill()});
          return child.stdout.pipe(res);
        }
        return createReadStream(requested).pipe(res);
      }catch(error){return json(res,404,{error:error instanceof Error?error.message:String(error)});}
    }
    if(url.pathname==="/api/workspace/file"){
      if(req.method==="PUT"){
        try{
          const body=await readJsonBody(req,4*1024*1024);
          const environmentId=Object.prototype.hasOwnProperty.call(body,"environmentId")?requestedEnvironmentId(body.environmentId,{fallback:false}):requestedEnvironmentId(null);
          const saved=await environmentWorkspaceEditorSave(body.path,body.content,{version:body.version??null,root:body.root||null,environments,environmentId});
          return json(res,saved.conflict?409:200,saved);
        }catch(error){return json(res,400,{error:error instanceof Error?error.message:String(error)});}
      }
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        return json(res,200,await environmentWorkspaceEditorFile(url.searchParams.get("path")||"",{root:url.searchParams.get("root")||null,environments,environmentId}));
      }
      catch(error){return json(res,400,{error:error instanceof Error?error.message:String(error)});}
    }
    if(url.pathname==="/api/workspace/search"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        return json(res,200,await environmentWorkspaceSearch(url.searchParams.get("path")||process.cwd(),url.searchParams.get("q")||"",{environments,environmentId}));
      }
      catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/context/files"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const root=environmentPath(url.searchParams.get("path")||process.cwd(),environmentId),remote=remoteEnvironmentProfile(environmentId);
        return json(res,200,await contextEngine.searchFiles({root,query:url.searchParams.get("q")||"",limit:Number(url.searchParams.get("limit")||80),io:remote?createRemoteContextIo({environments,environmentId,root}):null}));
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/context/map"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const root=environmentPath(url.searchParams.get("path")||process.cwd(),environmentId),remote=remoteEnvironmentProfile(environmentId);
        return json(res,200,await contextEngine.repositoryMap({root,query:url.searchParams.get("q")||"",limit:Number(url.searchParams.get("limit")||60),io:remote?createRemoteContextIo({environments,environmentId,root}):null}));
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/context/commands"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const root=environmentPath(url.searchParams.get("path")||process.cwd(),environmentId),remote=remoteEnvironmentProfile(environmentId);
        return json(res,200,await contextEngine.projectCommands({root,limit:Number(url.searchParams.get("limit")||120),io:remote?createRemoteContextIo({environments,environmentId,root}):null}));
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/context/verification"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const root=environmentPath(url.searchParams.get("path")||process.cwd(),environmentId),remote=remoteEnvironmentProfile(environmentId),files=url.searchParams.getAll("file").filter(Boolean),riskHints=url.searchParams.getAll("risk").filter(Boolean);
        const plan=withInstalledVerificationHooks(await contextEngine.verificationPlan({root,paths:files.length?files:null,riskHints,capabilities:{diagnostics:!['0','false','no'].includes(String(url.searchParams.get("diagnostics")||"").toLowerCase()),semanticDiagnostics:['1','true','yes'].includes(String(url.searchParams.get("semantic")||"").toLowerCase())},io:remote?createRemoteContextIo({environments,environmentId,root}):null}),{cwd:root,environmentId});
        return json(res,200,plan);
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/context/verification/assess"&&req.method==="POST"){
      try{
        const body=await readJsonBody(req,2*1024*1024);
        return json(res,200,contextEngine.assessVerification({plan:body.plan,evidence:Array.isArray(body.evidence)?body.evidence:[]}));
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/context/verification/next"&&req.method==="POST"){
      try{
        const body=await readJsonBody(req,2*1024*1024);
        return json(res,200,contextEngine.nextVerificationAction({plan:body.plan,evidence:Array.isArray(body.evidence)?body.evidence:[]}));
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/verification/plan-turn"&&req.method==="POST"){
      try{
        const body=await readJsonBody(req,2*1024*1024),threadId=String(body.threadId||"").trim(),turnId=String(body.turnId||"").trim();
        if(!threadId||!turnId)return json(res,400,{error:"threadId and turnId are required"});
        const meta=state.threadMeta(threadId),continuationChain=meta?.verificationContinuationChain||null;
        if(continuationChain?.lastContinuationTurnId&&String(continuationChain.lastContinuationTurnId)===turnId&&continuationChain.sourceRecordId){
          const sourceRecord=state.verificationRecords({threadId,limit:100}).find(item=>String(item?.id||"")===String(continuationChain.sourceRecordId))||null;
          if(sourceRecord){
            const environmentId=meta?.environmentId??null,root=sourceRecord.projectPath||meta?.cwd||process.cwd(),remote=remoteEnvironmentProfile(environmentId),verificationIo=remote?createRemoteContextIo({environments,environmentId,root}):null,agentTurn=agentThreads.get(threadId)?.turns?.find(turn=>String(turn?.id||"")===turnId)||null,traces=eventJournal.list({threadId,turnId,limit:500});
            const {observed,stopped}=verificationCheckTurnReading({plan:sourceRecord.plan,evidence:sourceRecord.evidence,turnItems:agentTurn?.items||[],traces}),merged=mergeVerificationEvidence(sourceRecord.evidence,observed),automatic=await runAutomaticVerificationEvidence({contextEngine,plan:sourceRecord.plan,evidence:merged,root,io:verificationIo}),assessment=contextEngine.assessVerification({plan:sourceRecord.plan,evidence:automatic.evidence});
            const record=state.recordVerification({environmentId,projectPath:root,threadId,turnId,plan:sourceRecord.plan,evidence:automatic.evidence,assessment}),nextAction=contextEngine.nextVerificationAction({plan:record.plan,evidence:record.evidence});
            // A check the person did not allow ends the chain's automatic checks (thread/verification/continue refuses the next one), and the
            // window, told so (stopped) and given the chain's first record (rootRecordId, the key it checks a step once by), asks for none.
            const rootRecordId=String(continuationChain.rootRecordId||sourceRecord.id);
            if(stopped)state.updateThreadMeta(threadId,{verificationContinuationChain:{...continuationChain,stopped}});
            eventJournal.record({environmentId,threadId,turnId,category:"verification",name:"verification.continuation_evaluated",status:assessment.status,data:{recordId:record.id,sourceRecordId:sourceRecord.id,evidenceCount:record.evidence.length,newEvidenceCount:observed.length,nextAction:nextAction.action,nextStepId:nextAction.nextStep?.id||null,stopped}});
            return json(res,200,{supported:true,continuation:true,sourceRecordId:sourceRecord.id,rootRecordId,...(stopped?{stopped}:{}),checkpointId:null,threadId,turnId,changedPaths:[],record,nextAction});
          }
        }
        const checkpoint=checkpoints.list(threadId).filter(item=>String(item.turnId||"")===turnId).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0))[0]||null;
        if(!checkpoint)return json(res,200,{supported:false,reason:"checkpoint_unavailable",threadId,turnId,changedPaths:[],record:null,nextAction:null});
        const changed=await checkpoints.changedPaths(checkpoint.id,{threadId});
        if(!changed.paths.length){
          eventJournal.record({environmentId:state.threadMeta(threadId)?.environmentId??null,threadId,turnId,category:"verification",name:"verification.skipped",status:"completed",data:{checkpointId:checkpoint.id,reason:"no_workspace_changes"}});
          return json(res,200,{supported:true,checkpointId:checkpoint.id,threadId,turnId,changedPaths:[],record:null,nextAction:{action:"complete",reason:"No workspace file changes were detected since the pre-turn checkpoint."}});
        }
        const environmentId=meta?.environmentId??null,remote=remoteEnvironmentProfile(environmentId),verificationIo=remote?createRemoteContextIo({environments,environmentId,root:changed.root}):null,riskHints=Array.isArray(body.riskHints)?body.riskHints.map(String).filter(Boolean).slice(0,20):[];
        const plan=withInstalledVerificationHooks(await contextEngine.verificationPlan({root:changed.root,paths:changed.paths,riskHints,capabilities:{diagnostics:body.diagnostics!==false,semanticDiagnostics:Boolean(body.semanticDiagnostics)},io:verificationIo}),{cwd:changed.root,environmentId});
        const agentTurn=agentThreads.get(threadId)?.turns?.find(turn=>String(turn?.id||"")===turnId)||null;
        const traces=eventJournal.list({threadId,turnId,limit:500}),collectedEvidence=collectVerificationEvidence({plan,turnItems:agentTurn?.items||[],traces});
        const automatic=await runAutomaticVerificationEvidence({contextEngine,plan,evidence:collectedEvidence,root:changed.root,io:verificationIo}),evidence=automatic.evidence,assessment=contextEngine.assessVerification({plan,evidence});
        const record=state.recordVerification({environmentId:meta?.environmentId??null,projectPath:changed.root,threadId,turnId,plan,evidence,assessment});
        const nextAction=contextEngine.nextVerificationAction({plan:record.plan,evidence:record.evidence});
        if(automatic.attempted.length)eventJournal.record({environmentId,threadId,turnId,category:"verification",name:"diagnostics.generated",status:record.evidence.find(item=>item.stepId==="diagnostics")?.status||assessment.status,data:{recordId:record.id,checkpointId:checkpoint.id,pathCount:automatic.attempted.length,errorCount:Number(record.evidence.find(item=>item.stepId==="diagnostics")?.errorCount)||0,semantic:Boolean(plan.steps.find(step=>step.id==="diagnostics")?.semantic)}});
        eventJournal.record({environmentId:meta?.environmentId??null,threadId,turnId,category:"verification",name:"verification.planned",status:assessment.status,data:{recordId:record.id,checkpointId:checkpoint.id,projectPath:changed.root,risk:assessment.risk,changedPathCount:changed.paths.length,changedPaths:changed.paths.slice(0,100),evidenceCount:evidence.length,automaticEvidenceCount:automatic.attempted.length,nextAction:nextAction.action,nextStepId:nextAction.nextStep?.id||null}});
        return json(res,200,{supported:true,checkpointId:checkpoint.id,threadId,turnId,changedPaths:changed.paths,record,nextAction});
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/verification-records/repair-context"&&req.method==="POST"){
      try{
        const body=await readJsonBody(req,512*1024),threadId=String(body.threadId||"").trim();if(!threadId)throw new Error("threadId is required");
        const prepared=codexVerificationState(threadId,body.recordId||null);if(!prepared.record)throw new Error("No persisted verification record is available for this thread.");
        if(prepared.nextAction.action!=="repair")throw new Error("Latest verification does not require repair (next action: "+prepared.nextAction.action+").");
        return json(res,200,{record:prepared.record,nextAction:prepared.nextAction,prompt:verificationRepairPrompt(),context:verificationRepairContext(prepared)});
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/verification-records"){
      if(req.method==="GET"){
        const options={limit:Number(url.searchParams.get("limit")||100)};
        if(url.searchParams.has("threadId"))options.threadId=url.searchParams.get("threadId");
        if(url.searchParams.has("projectPath"))options.projectPath=url.searchParams.get("projectPath");
        if(url.searchParams.has("environmentId")){const raw=url.searchParams.get("environmentId");options.environmentId=!raw||raw==="local"?null:raw}
        return json(res,200,{records:state.verificationRecords(options)});
      }
      if(req.method==="POST"){
        try{
          const body=await readJsonBody(req,2*1024*1024),evidence=Array.isArray(body.evidence)?body.evidence:[],assessment=contextEngine.assessVerification({plan:body.plan,evidence});
          const environmentId=!body.environmentId||body.environmentId==="local"?null:String(body.environmentId);
          const record=state.recordVerification({id:body.id,environmentId,projectPath:body.projectPath||body.path||null,threadId:body.threadId||null,turnId:body.turnId||null,plan:body.plan,evidence,assessment});
          const nextAction=contextEngine.nextVerificationAction({plan:record.plan,evidence:record.evidence});
          eventJournal.record({environmentId,threadId:record.threadId||null,turnId:record.turnId||null,category:"verification",name:"verification.completed",status:assessment.status,data:{recordId:record.id,projectPath:record.projectPath||null,risk:assessment.risk,verified:Boolean(assessment.verified),summary:assessment.summary,nextAction:nextAction.action,nextStepId:nextAction.nextStep?.id||null}});
          return json(res,200,{record,nextAction});
        }catch(error){return json(res,400,{error:error.message});}
      }
    }
    if(url.pathname==="/api/context/symbols"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const root=environmentPath(url.searchParams.get("path")||process.cwd(),environmentId),remote=remoteEnvironmentProfile(environmentId);
        return json(res,200,await contextEngine.searchSymbols({root,query:url.searchParams.get("q")||"",limit:Number(url.searchParams.get("limit")||40),io:remote?createRemoteContextIo({environments,environmentId,root}):null}));
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/context/relations"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const root=environmentPath(url.searchParams.get("path")||process.cwd(),environmentId),remote=remoteEnvironmentProfile(environmentId);
        return json(res,200,await contextEngine.fileRelations({root,path:url.searchParams.get("file")||"",io:remote?createRemoteContextIo({environments,environmentId,root}):null}));
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/context/tests"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const root=environmentPath(url.searchParams.get("path")||process.cwd(),environmentId),remote=remoteEnvironmentProfile(environmentId);
        return json(res,200,await contextEngine.relatedTests({root,path:url.searchParams.has("file")?url.searchParams.get("file"):null,name:url.searchParams.has("name")?url.searchParams.get("name"):null,limit:Number(url.searchParams.get("limit")||80),io:remote?createRemoteContextIo({environments,environmentId,root}):null}));
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/context/calls"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const root=environmentPath(url.searchParams.get("path")||process.cwd(),environmentId),remote=remoteEnvironmentProfile(environmentId);
        return json(res,200,await contextEngine.callHierarchy({root,name:url.searchParams.get("name")||"",path:url.searchParams.has("file")?url.searchParams.get("file"):null,limit:Number(url.searchParams.get("limit")||120),io:remote?createRemoteContextIo({environments,environmentId,root}):null}));
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/context/diagnostics"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const root=environmentPath(url.searchParams.get("path")||process.cwd(),environmentId),remote=remoteEnvironmentProfile(environmentId);
        return json(res,200,await contextEngine.diagnostics({root,path:url.searchParams.get("file")||"",limit:Number(url.searchParams.get("limit")||100),semantic:["1","true","yes"].includes(String(url.searchParams.get("semantic")||"").toLowerCase()),io:remote?createRemoteContextIo({environments,environmentId,root}):null}));
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/context/language-symbol"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const root=environmentPath(url.searchParams.get("path")||process.cwd(),environmentId),remote=remoteEnvironmentProfile(environmentId);
        return json(res,200,await contextEngine.languageSymbol({root,path:url.searchParams.get("file")||"",line:Number(url.searchParams.get("line")||1),column:Number(url.searchParams.get("column")||1),operation:url.searchParams.get("operation")||"definition",limit:Number(url.searchParams.get("limit")||100),io:remote?createRemoteContextIo({environments,environmentId,root}):null}));
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/context/code-actions"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const root=environmentPath(url.searchParams.get("path")||process.cwd(),environmentId),remote=remoteEnvironmentProfile(environmentId),codes=String(url.searchParams.get("codes")||"").split(",").map(value=>Number(String(value).replace(/^TS/i,""))).filter(Number.isFinite);
        return json(res,200,await contextEngine.codeActions({root,path:url.searchParams.get("file")||"",line:Number(url.searchParams.get("line")||1),column:Number(url.searchParams.get("column")||1),limit:Number(url.searchParams.get("limit")||20),codes,io:remote?createRemoteContextIo({environments,environmentId,root}):null}));
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/context/organize-imports"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const root=environmentPath(url.searchParams.get("path")||process.cwd(),environmentId),remote=remoteEnvironmentProfile(environmentId);
        return json(res,200,await contextEngine.organizeImports({root,path:url.searchParams.get("file")||"",limit:Number(url.searchParams.get("limit")||200),io:remote?createRemoteContextIo({environments,environmentId,root}):null}));
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/context/rename-preview"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const root=environmentPath(url.searchParams.get("path")||process.cwd(),environmentId),remote=remoteEnvironmentProfile(environmentId);
        return json(res,200,await contextEngine.renamePreview({root,path:url.searchParams.get("file")||"",line:Number(url.searchParams.get("line")||1),column:Number(url.searchParams.get("column")||1),newName:url.searchParams.get("newName")||"",limit:Number(url.searchParams.get("limit")||200),io:remote?createRemoteContextIo({environments,environmentId,root}):null}));
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/context/references"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const root=environmentPath(url.searchParams.get("path")||process.cwd(),environmentId),remote=remoteEnvironmentProfile(environmentId);
        return json(res,200,await contextEngine.symbolReferences({root,name:url.searchParams.get("name")||"",path:url.searchParams.has("file")?url.searchParams.get("file"):null,limit:Number(url.searchParams.get("limit")||120),io:remote?createRemoteContextIo({environments,environmentId,root}):null}));
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/context/search"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const root=environmentPath(url.searchParams.get("path")||process.cwd(),environmentId),remote=remoteEnvironmentProfile(environmentId);
        return json(res,200,await contextEngine.searchCode({root,query:url.searchParams.get("q")||"",regex:["1","true"].includes(url.searchParams.get("regex")),caseSensitive:["1","true"].includes(url.searchParams.get("caseSensitive")),limit:Number(url.searchParams.get("limit")||80),io:remote?createRemoteContextIo({environments,environmentId,root}):null}));
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/context/source"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const root=environmentPath(url.searchParams.get("path")||process.cwd(),environmentId),remote=remoteEnvironmentProfile(environmentId);
        return json(res,200,await contextEngine.readSourceRange({root,path:url.searchParams.get("file")||"",startLine:Number(url.searchParams.get("startLine")||1),endLine:url.searchParams.has("endLine")?Number(url.searchParams.get("endLine")):null,maxLines:Number(url.searchParams.get("maxLines")||200),io:remote?createRemoteContextIo({environments,environmentId,root}):null}));
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/context/git"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const root=environmentPath(url.searchParams.get("path")||process.cwd(),environmentId),remote=remoteEnvironmentProfile(environmentId);
        return json(res,200,await contextEngine.gitContext({root,io:remote?createRemoteContextIo({environments,environmentId,root}):null}));
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/context/history"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const root=environmentPath(url.searchParams.get("path")||process.cwd(),environmentId),remote=remoteEnvironmentProfile(environmentId);
        return json(res,200,await contextEngine.gitHistory({root,path:url.searchParams.get("file")||"",limit:Number(url.searchParams.get("limit")||20),io:remote?createRemoteContextIo({environments,environmentId,root}):null}));
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/context/blame"){
      try{
        const environmentId=url.searchParams.has("environmentId")?requestedEnvironmentId(url.searchParams.get("environmentId"),{fallback:false}):requestedEnvironmentId(null);
        const root=environmentPath(url.searchParams.get("path")||process.cwd(),environmentId),remote=remoteEnvironmentProfile(environmentId);
        return json(res,200,await contextEngine.gitBlame({root,path:url.searchParams.get("file")||"",startLine:Number(url.searchParams.get("startLine")||1),endLine:url.searchParams.has("endLine")?Number(url.searchParams.get("endLine")):null,maxLines:Number(url.searchParams.get("maxLines")||120),io:remote?createRemoteContextIo({environments,environmentId,root}):null}));
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/context/packet"&&req.method==="POST"){
      const cancellation=requestAbortController(req,res);
      try{
        return json(res,200,await contextPacketFor(await readJsonBody(req),{signal:cancellation.signal}));
      }catch(error){
        if(cancellation.signal.aborted||error?.name==="AbortError")return;
        return json(res,400,{error:error.message});
      }finally{cancellation.dispose()}
    }
    if(url.pathname==="/api/attachments/text" && req.method==="POST"){
      try{
        const body=await readJsonBody(req,70*1024*1024);
        const dir=join(trebellHome(env),"attachments");
        await mkdir(dir,{recursive:true});
        const safe=safeAttachmentName(body.name,"pasted-context.txt");
        const path=join(dir,`${Date.now()}-${randomUUID().slice(0,8)}-${safe}`);
        await writeFile(path,String(body.text||""),"utf8");
        return json(res,200,{path,name:basename(path),size:Buffer.byteLength(String(body.text||""),"utf8"),mime:"text/plain"});
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/attachments/blob" && req.method==="POST"){
      try{
        const body=await readJsonBody(req,72*1024*1024);
        const data=Buffer.from(String(body.dataBase64||""),"base64");
        const mime=String(body.mime||"application/octet-stream").toLowerCase();
        const maxBytes=mime.startsWith("image/")?10*1024*1024:50*1024*1024;
        if(data.length>maxBytes) return json(res,413,{error:`${mime.startsWith("image/")?"Image":"Attachment"} is larger than ${Math.round(maxBytes/1024/1024)} MB`});
        const dir=join(trebellHome(env),"attachments");
        await mkdir(dir,{recursive:true});
        const safe=safeAttachmentName(body.name,"attachment.bin");
        const path=join(dir,`${Date.now()}-${randomUUID().slice(0,8)}-${safe}`);
        await writeFile(path,data);
        // A document's text is extracted once the composer takes the upload in (/api/attachments/import, next), which knows the
        // environment: a thread in a remote environment gets a copy on its host, where no text of this machine's is named.
        return json(res,200,{path,name:basename(path),size:data.length,mime});
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/attachments/import"&&req.method==="POST"){
      try{
        const body=await readJsonBody(req,512*1024);
        const paths=Array.isArray(body.paths)?body.paths.slice(0,100):[];
        if(!paths.length)return json(res,200,{files:[]});
        const files=[];
        for(const path of paths){const file=await environments.prepareAttachment(body.environmentId||null,path);files.push(file.copied?file:await withDocumentText(file))}
        return json(res,200,{files});
      }catch(error){return json(res,400,{error:error.message});}
    }
    if(url.pathname==="/api/attachments/validate"&&req.method==="POST"){
      try{
        return json(res,200,await validateAttachmentsFor(await readJsonBody(req,512*1024)));
      }catch(error){return json(res,400,{error:error.message,...(error.missingPaths?{missing:error.missingPaths,...(error.missingIn?{missingIn:error.missingIn}:{})}:{})});}
    }
    if(url.pathname==="/api/harnesses"&&req.method==="GET")return json(res,200,{harnesses:harnessChoices({harnesses:mock?HARNESS_SENDERS.filter(harness=>harness!=="codex"):HARNESS_SENDERS,instances:agentRuntimes.instances(),settings:state.settings(),compatible:item=>agentRuntimes.compatibleInstanceIds(item),
      off:state.harnessesOffIn({path:url.searchParams.get("path"),environmentId:url.searchParams.get("environmentId")})}),
      // Every profile there is, offered or not, for the rows and headers of the threads that run in one.
      known:agentRuntimes.instances().filter(item=>item.kind!=="native").map(item=>({id:item.id,harness:item.kind,name:String(item.displayName||item.id),...(agentRuntimes.harnessOff(item)?{off:true}:{})}))});
    // The access levels a harness will not run at for a profile in a folder, each with why, and the highest Thinking level of the models that
    // have a limit. What cannot be read limits nothing: a turn that its harness refuses says so itself.
    if(url.pathname==="/api/access-limits"&&req.method==="GET"){
      const query=url.searchParams;return json(res,200,await harnessLimits({harness:query.get("harness"),profile:query.get("profile"),cwd:query.get("cwd")}).catch(()=>({limits:{}})));
    }
    // The skills an agent finds for a project on this computer, where its session does not list them (COMPOSER-SLASH-01).
    if(url.pathname==="/api/harness-skills"&&req.method==="GET"){
      const skills=await harnessSkills(url.searchParams.get("harness")||"",url.searchParams.get("folder")||null);
      return json(res,200,{skills:skills.map(({name,description})=>({name,description}))});
    }
    if(url.pathname==="/api/models"){
      // Beside the models of a provider stands what each costs, for a place that says it (PROVIDER-MODELS-01). The list itself, which a send is checked against, has none.
      const costs=payload=>payload.agentRuntime==="native"?{prices:listPrices(payload,state.turnPrices())}:{};
      // harness, with its profile or Native's provider, asks for that one's own list. Without it the list is the active harness's.
      const harness=url.searchParams.get("harness");
      if(harness!==null){
        if(!HARNESS_SENDERS.includes(harness))return json(res,400,{error:"This server lists no models for that harness."});
        const destination=harnessDestination({harness,profile:url.searchParams.get("profile"),provider:url.searchParams.get("provider")});
        const none=error=>({agentRuntime:harness,ready:false,models:[],defaultModel:null,error});
        // Beside the list, or why there is none, stands what the read found of the harness itself (HARNESS-STATE-01), and the models its maker offers
        // that this version of it does not know (HARNESS-VERSION-01). A list can name a model by a word of the harness's own.
        const known=payload=>{
          const status=harness==="native"?null:agentRuntimes.statusHere(destination.instance);if(!status)return {};
          const needsUpdate=payload?modelsToCome(harness,version,[...payload.models??[],...(payload.metadata?.models??[]).map(({resolvedModel})=>resolvedModel)]):[];
          return {status,...(needsUpdate.length?{needsUpdate}:{})};
        };
        if(!destination)return json(res,200,none("This profile is turned off or gone. Choose another one in Settings."));
        let version=null;
        try{
          // kept=1: the list as it was read last, joined to the person's own models of now, which asks no harness and no provider.
          const kept=url.searchParams.get("kept")==="1"?harnessCatalog(destination).known():null;
          const [payload,said]=await Promise.all([kept??selectedModelsPayload(destination),Object.hasOwn(HARNESS_MODELS,harness)?agentRuntimes.versionHere(destination.instance):null]);version=said;
          if(!kept)harnessCatalog(destination).keep(destinationKey(destination),payload);
          return json(res,200,{...payload,...costs(payload),...known(payload)});
        }catch(error){
          // Why there is no list is the harness's own state as a rule, such as nobody being signed in. Where nobody has asked it yet it is asked now.
          if(harness!=="native")await agentRuntimes.askOnce(destination.instance).catch(()=>{});
          return json(res,503,{...none(error instanceof Error?error.message:String(error)),...known()});
        }
      }
      const runtime=selectedAgentRuntime,provider=selectedProvider,scope=submitScope(runtime,provider);
      try{
        // The list belongs to the selection at the start of the read, not to a profile picked while it loaded.
        const payload=await selectedModelsPayload();submitCatalog.keep(scope,payload);
        return json(res,200,{...payload,...costs(payload)});
      }catch(error){
        return json(res,503,{...(runtime==="native"?{provider}:{}),agentRuntime:runtime,ready:false,models:[],defaultModel:null,error:error instanceof Error?error.message:String(error)});
      }
    }
    if(url.pathname==="/api/update/check"){
      try{return json(res,200,await checkReleases({fresh:url.searchParams.get("fresh")==="1"}))}
      catch(error){return json(res,502,{current:TREBELL_VERSION,error:error?.answered?error.message:"Could not reach GitHub releases: "+(error?.message||String(error))})}
    }
    // The list holds the packages bundled into the new UI this server serves at /next/, from the notices its build wrote.
    if(url.pathname==="/api/licenses"&&req.method==="GET"){
      try{return json(res,200,await listLicenses({query:url.searchParams.get("q")||"",nextDist}))}
      catch(error){return json(res,500,{error:error.message});}
    }
    if(url.pathname==="/api/licenses/detail"&&req.method==="GET"){
      try{return json(res,200,await licenseDetail(url.searchParams.get("id")||"",{nextDist}))}
      catch(error){return json(res,404,{error:error.message});}
    }
    if(url.pathname==="/api/about/health"&&req.method==="GET"){
      try{return json(res,200,await about.health({fresh:url.searchParams.get("fresh")==="1"}))}catch(error){return json(res,500,{error:error?.message||String(error)})}
    }
    if(url.pathname==="/api/about/facts"&&req.method==="GET"){
      try{return json(res,200,about.facts())}catch(error){return json(res,500,{error:error?.message||String(error)})}
    }
    if(url.pathname==="/api/diagnostics"){
      const cwd=url.searchParams.get("path")||process.cwd(),harnessLog=runtimeLogFor(agentRuntimes.activeInstance());
      return json(res,200,{
        version:TREBELL_VERSION,
        runtime:{provider:selectedProvider,providerReady:providerReady(),appServerReady:mock||await appServerReady(appServer,appPort),appServerExitCode:appServer?.child?.exitCode??null},
        state:{projects:state.projects(),settings:state.settings(),threadMeta:state.listThreadMeta()},
        git:await gitInfo(cwd).catch(error=>({error:error.message})),
        terminalSessions:mock?[]:terminals.list(),
        logs:[...(appServer?.logs||[]),...harnessLog.logs].sort((a,b)=>a.at-b.at).slice(-100),
        logNote:harnessLog.note,
      });
    }
    if(url.pathname==="/api/stats") return json(res,200,statsSnapshot());
    if(url.pathname==="/api/health") return json(res,200,{ok:true});
    if(url.pathname.startsWith("/api/")) return json(res,404,{error:"API route not found"});

    // /next and every address under /next/ are the new UI's, from its own folder: its routes get its own index.html, never the
    // classic's. Any other address is the classic UI's.
    if(url.pathname==="/next"||url.pathname.startsWith("/next/")){
      return sendUiDist(req,res,{dist:nextDist,path:url.pathname.slice("/next".length)||"/",notBuilt:()=>sendNextUiNotBuilt(res)});
    }
    return sendUiDist(req,res,{dist,path:url.pathname,notBuilt:()=>json(res,503,{error:"Trebell UI is not built. Run npm run ui:build first."})});
  });

  async function codexThreadProfiles(threadId){
    const id=String(threadId||"").trim();if(!id)throw Object.assign(new Error("threadId is required"),{code:-32602});
    const meta=state.threadMeta(id);const environmentId=meta.environmentId??state.settings().activeEnvironmentId??null;
    const current=codexInstance(meta.runtimeInstanceId)||codexInstance();if(!current)return {supported:false,label:"Codex profile",currentInstanceId:null,items:[],reason:"No Codex runtime profile is configured."};
    const compatibleIds=new Set(agentRuntimes.compatibleInstanceIds(current));
    const compatible=agentRuntimes.instances().filter(instance=>instance.kind==="codex"&&compatibleIds.has(instance.id));
    const items=await Promise.all(compatible.map(async instance=>{
      const status=await agentRuntimes.probe(instance,{environmentId}).catch(error=>({available:false,message:error.message||String(error)}));
      return {id:instance.id,displayName:instance.displayName||instance.id,current:instance.id===current.id,available:Boolean(status?.available),authenticated:status?.authenticated??null,version:status?.version||null,message:status?.message||null};
    }));
    return {supported:true,label:"Codex profile",currentInstanceId:current.id,items};
  }
  async function setCodexThreadProfile(threadId,instanceId){
    const id=String(threadId||"").trim(),targetId=String(instanceId||"").trim();if(!id||!targetId)throw Object.assign(new Error("threadId and instanceId are required"),{code:-32602});
    const meta=state.threadMeta(id);if(meta.active)throw new Error("Stop the running turn before switching Codex profiles.");
    const environmentId=meta.environmentId??state.settings().activeEnvironmentId??null;
    const current=codexInstance(meta.runtimeInstanceId)||codexInstance();const target=codexInstance(targetId);
    if(!target||!current)throw new Error("Codex runtime profile was not found");
    if(!agentRuntimes.compatibleInstanceIds(current).includes(target.id))throw new Error("This Codex profile uses a different CODEX_HOME, so it cannot continue this thread.");
    const status=await agentRuntimes.probe(target,{environmentId});if(!status.available)throw new Error(status.message||"The selected Codex profile is unavailable");
    if(target.id===current.id)return {threadId:id,runtimeInstanceId:target.id};
    await releaseCodexThreadServer(id);
    try{
      const targetServer=await ensureCodexAppServer(target.id,{environmentId,ownerKey:`thread:${id}`});if(targetServer.error)throw new Error(targetServer.error);
      codexThreadServerKeys.set(id,targetServer.poolKey);
    }catch(error){
      const restored=await ensureCodexAppServer(current.id,{environmentId,ownerKey:`thread:${id}`}).catch(()=>null);if(restored&&!restored.error)codexThreadServerKeys.set(id,restored.poolKey);
      throw error;
    }
    state.updateThreadMeta(id,{runtime:"codex",runtimeInstanceId:target.id,environmentId,active:false});
    return {threadId:id,runtimeInstanceId:target.id};
  }
  async function codexRelayTarget(message){
    const threadId=String(message?.params?.threadId||message?.params?._trebellThreadId||"").trim();
    if(threadId&&codexThreadReleases.has(threadId))await codexThreadReleases.get(threadId);
    const meta=threadId?state.threadMeta(threadId):{};const environmentId=threadId?(meta.environmentId??state.settings().activeEnvironmentId??null):(state.settings().activeEnvironmentId||null);
    // A new thread the server starts for the new UI names its own profile and environment.
    const asked=message?.method==="thread/start"&&message.params?._trebellInstanceId?message.params:null;
    let instance=threadId&&meta.runtimeInstanceId?codexInstance(meta.runtimeInstanceId):asked?codexInstance(asked._trebellInstanceId):null;if(!instance)instance=codexInstance();
    if(!instance)throw new Error("Codex runtime profile was not found");
    const remote=environmentId?environments.get(environmentId):null;
    let server;
    if(message?.method==="thread/start"){
      server=await ensureCodexAppServer(instance.id,{environmentId:asked?asked._trebellEnvironmentId||null:environmentId,ownerKey:`start:${String(message.id??randomUUID())}`});
    }else if(threadId){
      const existingKey=codexThreadServerKeys.get(threadId);const existing=existingKey?codexAppServers.get(existingKey):null;
      if(existing&&(mock||(!existing.error&&existing.child&&!childEnded(existing.child))))server=existing;
      else{
        server=await ensureCodexAppServer(instance.id,{environmentId,ownerKey:`thread:${threadId}`});
        // A thread that comes back to its app-server while that app-server's release waits on another thread's turn keeps it.
        codexThreadServerKeys.set(threadId,server.poolKey);codexHeldReleases.delete(server.poolKey);
      }
    }else server=await catalogAppServer();
    if(server?.error)throw new Error(server.error);
    if(threadId&&!meta.runtimeInstanceId&&["thread/resume","thread/read","turn/start","turn/interrupt","turn/steer","thread/compact/start","thread/revert","review/start"].includes(message?.method))state.updateThreadMeta(threadId,{runtime:"codex",runtimeInstanceId:instance.id,environmentId});
    return {key:server.poolKey,url:server.targetUrl};
  }

  // The socket servers (the terminals', Codex's and the agent's) take their handshakes from here, never from the HTTP server itself:
  // only those the request guard lets through reach them. A browser lets any page open a socket to any address, and the handshake
  // names the page's site in Origin, which the guard checks.
  const upgrades=new EventEmitter();
  server.on("upgrade",(req,socket,head)=>{
    const refused=requestGuard.refusal(req,{upgrade:true});
    if(refused)return refuseUpgrade(socket,refused);
    upgrades.emit("upgrade",req,socket,head);
  });
  const terminalWs=terminals?.attachWebSocket(upgrades);
  // A Codex thread as the windows list it: one whose first message began a goal shows the objective, as its message does. A thread
  // whose preview stays as it was is passed on as the same object. The goal Trebell keeps for the thread says where an earlier
  // release's instruction ends; its record is read only for a preview that could hold one (codex-goal-start.mjs).
  const codexListedThread=thread=>{
    if(!thread||typeof thread.preview!=="string")return thread;
    const goalObjective=thread.id==null?null:()=>{try{return state.threadMeta(String(thread.id))?.goal?.objective}catch{return null}};
    const preview=codexMessageAsTyped(thread.preview,goalObjective);
    return preview!==thread.preview?{...thread,preview}:thread;
  };
  let automations=null;
  const relay=attachCodexRelay(upgrades,{
    // A mock server runs no Codex: its requests go to the app-server port it was given, where a test's stand-in answers. A real one
    // has no such fallback, since a program on a fixed port is not this Trebell's Codex.
    targetUrl:()=>appServer?.targetUrl||(mock&&appPort?`ws://127.0.0.1:${appPort}`:null),
    resolveTarget:message=>codexRelayTarget(message),
    // A thread's app-server that is released leaves the pool before it is stopped, and one started in its place has another URL; one
    // that died is still there.
    targetLive:({key,url})=>codexAppServers.get(key)?.targetUrl===url,
    // The token of the app-server Trebell started for the connection's route (startAppServer, here or on a WSL or SSH host;
    // codexUpstreamToken): its pool entry, or the catalog app-server for the base route. A mock server's stand-in has none.
    upstreamToken:(url,route)=>codexUpstreamToken(codexAppServers,{key:route?.key,url},appServer),
    retireTarget:route=>retireCodexAppServer(route),
    windowsChanged:()=>void automations?.look(),
    transformClientMessage:message=>transformCodexClientMessage(message),
    transformForTarget:codexForms.forTarget,requestAgain:codexForms.again,
    handleServerRequest:async(message,route)=>resolveCodexServerRequest(message,route),
    // A card whose "Allow session" allows its kind for the rest of the thread's session says which (trebellSessionScope, command or
    // fileChange; codex-session-approvals.mjs). A file change's card names the files it touches (trebellFileChanges), which Codex's
    // request leaves out, each from the thread's workspace when it is inside it: the first 200, and how many more there are
    // (trebellFileChangesMore).
    transformServerRequest:message=>{
      const scope=message?.params&&typeof message.params==="object"?codexApprovalAllowances.get(message.params)?.kind||null:null;
      const asked=scope?{...message,params:{...message.params,trebellSessionScope:scope}}:message;
      if(message?.method!=="item/fileChange/requestApproval"&&message?.method!=="applyPatchApproval")return asked;
      const files=codexApprovalFiles(message);if(!files.length)return asked;
      const workspace=state.threadMeta(approvalThreadId(message.params))?.cwd||null,shown=path=>path&&workspaceFilePath(workspace,path);
      return {...asked,params:{...asked.params,trebellFileChanges:files.slice(0,200).map(file=>({...file,path:shown(file.path),movePath:shown(file.movePath)})),...(files.length>200?{trebellFileChangesMore:files.length-200}:{})}};
    },
    // A request the window is asked waits on the person until Codex resolves it (codexTurnWaits); one the server answered never got here.
    onServerRequestAsked:(message,route)=>noteCodexPersonAsked(message,route?.targetKey),
    // The person's "Allow session" allows the request's kind in its thread and mode from here (codex-session-approvals.mjs).
    onServerRequestAnswered:(message,{method,params})=>{
      const pending=params&&typeof params==="object"?codexApprovalAllowances.get(params):null;if(!pending)return;
      codexApprovalAllowances.delete(params);
      if(!message?.error&&allowsSession(method,message?.result))pending.allowance.add(pending.kind);
    },
    handleRequest:async (message,{requestUpstream,sendUpstream,connected,window})=>{
      // The window's hello is answered here, by the server, so Codex gets the window's initialize as it was sent and never a method of
      // the new UI's protocol (WIRE-HELLO-02). The Codex socket has none of that protocol's features yet, and keeps its own hello.
      if(message.method==="trebell/hello")return {handled:true,...answerHello(window,message.params,{features:CODEX_SOCKET_FEATURES,version:TREBELL_VERSION})};
      const params=message.params||{},threadId=params.threadId?String(params.threadId):"";
      // Codex answers a Stop once it has stopped the turn. One it has not answered within stopConfirmMs is answered as unanswered, so
      // the window offers Force stop (turn/forceStop) instead of reading Stopping for good; Codex's own answer still ends the turn. The
      // Stop goes to Codex in its place among the window's messages, and its answer is waited for apart from them (later), so the
      // window's next messages do not wait behind it.
      if(message.method==="turn/interrupt"&&threadId){
        const {answer}=await sendUpstream("turn/interrupt",params,{routeMessage:message,timeoutMs:10*60_000});answer.catch(()=>{});
        const later=(async()=>{
          const late=Symbol("late");let timer=null;
          const outcome=await Promise.race([answer,new Promise(resolve=>{timer=setTimeout(()=>resolve(late),stopConfirmMs);timer.unref?.()})]).finally(()=>clearTimeout(timer));
          if(outcome!==late)return outcome;
          // The turn's row says so too, as a wait that only the turn's end settles (stopUnanswered).
          relay.broadcast("error",{threadId,turnId:params.turnId??null,willRetry:true,waiting:true,stopUnanswered:true,message:stopUnansweredMessage("Codex",stopConfirmMs)});
          return {unanswered:true};
        })();
        return {handled:true,later};
      }
      if(message.method==="turn/forceStop"){
        if(!threadId)throw Object.assign(new Error("threadId is required"),{code:-32602});
        return {handled:true,result:await forceStopCodexTurn(threadId,params.turnId?String(params.turnId):null)};
      }
      // A window that reads the thread or its goal can make the pause of a goal Codex starts no next turn for, should the windows that
      // saw its turn end go (codexGoalContinuations); its read of the goal makes one owed first, so it reads the goal as it ends up.
      if(threadId&&(message.method==="thread/resume"||message.method==="thread/read"||message.method==="thread/goal/get"))codexGoalContinuations.follow(threadId,{requestUpstream,connected});
      if(message.method==="thread/goal/get"){
        const owed=threadId?codexGoalContinuations.take(threadId)||strandedCodexGoalWait(threadId,{requestUpstream,connected}):null;
        if(owed)await pauseUncontinuedCodexGoal(threadId,owed.turnId,requestUpstream,{owed:true,connected});
        return {handled:true,result:{goal:threadId?await readCodexGoal(threadId,requestUpstream):null}};
      }
      if(message.method==="thread/goal/set"){
        if(!threadId)throw Object.assign(new Error("threadId is required"),{code:-32602});
        return {handled:true,result:{goal:await setCodexGoal(threadId,params,requestUpstream)}};
      }
      if(message.method==="thread/goal/clear"){
        if(!threadId)throw Object.assign(new Error("threadId is required"),{code:-32602});
        return {handled:true,result:await clearCodexGoal(threadId,requestUpstream)};
      }
      if(message.method==="thread/continuity/get")return {handled:true,result:{continuity:threadId?durableCodexContinuity(threadId):null}};
      if(message.method==="thread/continuity/set"){
        if(!threadId)throw Object.assign(new Error("threadId is required"),{code:-32602});
        const meta=state.threadMeta(threadId),continuityNotes=normalizeContinuityNotes(meta?.continuityNotes||null,params);
        state.updateThreadMeta(threadId,{continuityNotes});const continuity=durableCodexContinuity(threadId);
        relay.broadcast("thread/continuity/updated",{threadId,continuity});return {handled:true,result:{continuity}};
      }
      if(message.method==="thread/continuity/clear"){
        if(!threadId)throw Object.assign(new Error("threadId is required"),{code:-32602});
        state.updateThreadMeta(threadId,{continuityNotes:undefined});const continuity=durableCodexContinuity(threadId);
        relay.broadcast("thread/continuity/updated",{threadId,continuity});return {handled:true,result:{ok:true,continuity}};
      }
      // While Edit from here puts the thread's files back, no turn of it starts through Trebell: one the window asks for, nor one the
      // server starts for it (verification's next step or repair, which would also make a checkpoint of the files half restored).
      if(threadId&&startsCodexTurn(message.method)&&restoringThreads.has(threadId))throw Object.assign(new Error("This thread's files are going back for Edit from here. Send again once that is done."),{code:-32001});
      if(message.method==="thread/verification/get")return {handled:true,result:threadId?codexVerificationState(threadId,params.recordId||null):{record:null,nextAction:null}};
      if(message.method==="thread/verification/evidence/record"){
        if(!threadId)throw Object.assign(new Error("threadId is required"),{code:-32602});const turnId=String(params.turnId||"").trim();if(!turnId)throw Object.assign(new Error("turnId is required"),{code:-32602});
        const evidence=normalizeBrowserVerificationReceipt(params.evidence||{}),meta=state.threadMeta(threadId);eventJournal.record({runtime:"codex",provider:codexRuntimeProvider(threadId),environmentId:meta?.environmentId??null,threadId,turnId,category:"verification",name:"verification.browser_evidence",status:evidence.success?"completed":"failed",data:evidence});return {handled:true,result:{ok:true}};
      }
      if(message.method==="thread/verification/repair"){
        if(!threadId)throw Object.assign(new Error("threadId is required"),{code:-32602});
        return {handled:true,result:await repairCodexVerification(threadId,params,requestUpstream)};
      }
      if(message.method==="thread/verification/continue"){
        if(!threadId)throw Object.assign(new Error("threadId is required"),{code:-32602});
        return {handled:true,result:await continueCodexVerification(threadId,params,requestUpstream)};
      }
      if(message.method==="thread/delegate")return {handled:true,result:await delegateCodexThread(params,requestUpstream)};
      if(((message.method==="turn/start"&&params.turnTrigger!=="trebell-restart-continuation")||message.method==="thread/queue/start")&&threadId)assertCodexGoalBudget(threadId);
      if(message.method==="thread/runtimeInstances/list")return {handled:true,result:await codexThreadProfiles(message.params?.threadId)};
      if(message.method==="thread/runtimeInstance/set")return {handled:true,result:await setCodexThreadProfile(message.params?.threadId,message.params?.instanceId)};
      return null;
    },
    // Codex's goal notifications reach the renderer with Trebell's guidance and budget figures added; a finished turn
    // checks the budgets only Trebell tracks.
    // A thread whose own app-server died: its resumes name the death until its next turn (noteCodexAppServerExit).
    // A thread a Codex goal's first message began is listed by its objective, as the person typed it (codex-goal-start.mjs).
    transformServerResponse:(message,{requestMethod,requestParams})=>{
      if(message?.error)return codexErrorAnswer(message);
      const result=message?.result,listed=codexListedThread(result?.thread),page=Array.isArray(result?.data)?result.data.map(codexListedThread):null;
      if(listed!==result?.thread)message={...message,result:{...result,thread:listed}};
      if(page&&page.some((thread,index)=>thread!==result.data[index]))message={...message,result:{...message.result,data:page}};
      if(requestMethod!=="thread/resume"||!message?.result?.thread)return message;
      const exit=codexAppServerExits.get(String(requestParams?.threadId||message.result.thread.id||""));
      return exit?{...message,result:{...message.result,trebellAppServerExit:exit}}:message;
    },
    transformServerMessage:(message,{requestUpstream,connected})=>{
      const params=message.params||{},threadId=params.threadId?String(params.threadId):"";
      if(message.method==="thread/started"&&params.thread){const listed=codexListedThread(params.thread);return listed===params.thread?message:{...message,params:{...params,thread:listed}}}
      if(!threadId)return message;
      // An MCP server Codex could not start for the thread: the thread says so (trebellThreadNotice), not only the Harness tools page,
      // and only while that is open.
      if(message.method==="mcpServer/startupStatus/updated"&&params.status==="failed")return {...message,params:{...params,trebellThreadNotice:codexMcpStartFailureText(params)}};
      // The retry watch (watchCodexRetry): a retry starts it, Codex's first work on the turn after it ends it, and a turn it stopped ends
      // failed.
      if(message.method==="error"&&params.willRetry===true&&params.turnId)watchCodexRetry(threadId,String(params.turnId),String(params.error?.additionalDetails||params.error?.message||params.message||"").trim(),{requestUpstream,connected});
      else if(CODEX_TURN_WORK.test(String(message.method||""))&&params.item?.type!=="userMessage")clearCodexRetryWatch(threadId);
      if(message.method==="turn/completed"){
        const turnId=String(params.turn?.id||params.turnId||""),stalled=codexStalledTurns.get(turnId);clearCodexRetryWatch(threadId);
        if(stalled!==undefined){codexStalledTurns.delete(turnId);if(params.turn&&params.turn.status!=="completed")message={...message,params:{...params,turn:{...params.turn,status:"failed",error:{message:stalled}}}}}
        // A turn one of the person's hooks stopped ends with the hook's words for why (codexHookStops), which Codex's own end of it
        // leaves out: the thread shows them where it says the turn was stopped, or where a turn with no reply ends. Each window's copy
        // of the end gets them, so they are kept past it.
        const hookStop=codexHookStops.get(codexTurnKey(threadId,turnId)),stopped=message.params.turn;
        if(hookStop&&stopped&&!stopped.error)message={...message,params:{...message.params,turn:{...stopped,error:{message:hookStop}}}};
        // A turn a usage limit ended says so (usageLimit), as the agent relay's turns do, so the window holds the follow-ups queued
        // behind it instead of sending each into the same limit.
        const ended=message.params.turn;if(ended?.status==="failed"&&codexUsageLimitError(ended.error))message={...message,params:{...message.params,turn:{...ended,error:{...ended.error,usageLimit:true}}}};
      }
      // A goal Trebell is writing reaches the windows as it ends up (setCodexGoal), not through the steps Codex says it took.
      if((message.method==="thread/goal/updated"||message.method==="thread/goal/cleared")&&codexGoalWrites.has(threadId))return false;
      if(message.method==="thread/goal/updated"&&params.goal)return {...message,params:{...params,goal:mirrorCodexGoal(threadId,params.goal)}};
      if(message.method==="thread/goal/cleared")mirrorCodexGoal(threadId,null);
      if(message.method==="turn/completed"){
        const turnId=params.turn?.id||params.turnId||null,goal=state.threadMeta(threadId)?.goal;
        void pauseCodexGoalOverBudget(threadId,turnId,requestUpstream);
        // A completed turn of an active goal: Codex is to start the goal's next turn (codex-goal-continuation.mjs).
        if((params.turn?.status||"completed")==="completed"&&goal?.native&&goal.status==="active"){codexGoalContinuations.turnCompleted(threadId,{turnId,windows:[{requestUpstream,connected}]});noteCodexGoalWait(threadId,turnId)}
      }
      return message;
    },
    // A catalog not started yet starts with the transport's first request (codexRelayTarget).
    // A catalog app-server that has exited or could not start is started again by the connection's first request, which says why if it
    // cannot (catalogAppServer), instead of every handshake being refused while nothing starts it.
    enabled:()=>!closing,
    // The server let a thread go that no window follows: its app-server stops, unless a turn runs there.
    onUnfollowed:threadId=>{if(!closing&&!codexRunningTurns.has(threadId)&&!codexUnnamedTurns.has(threadId))void releaseCodexThreadServer(threadId).catch(()=>{})},
      log:message=>says("relay",message),
    // The journal drops noisy methods (token deltas, listings, reads), so the trace looks up the thread's meta and the settings only
    // for a method it keeps. A reply streams one delta per token, and each lookup was a sqlite read of the whole meta.
    onClientMessage:message=>{
      const traceMethod=message?.method||"";
      if(traceMethod&&!NOISY_METHOD.test(traceMethod)){
        const traceParams=message?.params||{};const traceThreadId=traceParams.threadId||null;const traceMeta=traceThreadId?state.threadMeta(traceThreadId):null;
        eventJournal.recordProtocol({runtime:"codex",provider:codexRuntimeProvider(traceThreadId,traceMeta),environmentId:traceMeta?.environmentId??state.settings().activeEnvironmentId??null,direction:"client",method:traceMethod,params:traceParams});
      }
      if((message?.method==="thread/resume"||message?.method==="turn/start")&&message.params?.threadId&&message.params?.cwd){
        state.updateThreadMeta(message.params.threadId,{cwd:message.params.cwd,runtime:"codex",deletedAt:null});
      }
      if(message?.method==="turn/start"){
        const threadId=message.params?.threadId,model=message.params?.model;
        // Each restart continuation is counted with the thread, so a Trebell that keeps stopping as it continues a turn stops
        // continuing it (staleCodexRecoveryState); a turn that ends clears the count (clearCodexRecovery).
        if(threadId&&message.params?.turnTrigger==="trebell-restart-continuation")state.updateThreadMeta(threadId,{restartContinuations:[...recentContinuations(state.threadMeta(threadId)?.restartContinuations),Date.now()]});
        if(threadId){
          const permissionPatch=codexPermissionProfilePatch(message.params||{});
          if(Object.keys(permissionPatch).length){state.updateThreadMeta(threadId,permissionPatch);codexSessionApprovals.turnStarted(threadId,permissionPatch.permissionProfile)}
          if(model)codexThreadModels.set(threadId,model);
          if(Object.hasOwn(message.params,"serviceTier"))noteCodexSpeed(threadId,message.params.serviceTier);
        }
      }
      // A thread the window lets go unloads: what "Allow session" allowed in it goes.
      if(message?.method==="thread/unsubscribe"&&message.params?.threadId)codexSessionApprovals.end(message.params.threadId);
    },
    onServerMessage:(message,route)=>{
      const params=message?.params||{};
      noteCodexTurnWaits(message,route?.targetKey);
      if(message?.method)noteCodexThreadHeard(approvalThreadId(params),route?.targetKey);
      recordCodexBudgetEvidence(state,message);
      recordCodexRecoveryItemEvidence(state,message);
      noteCodexFileChanges(message);
      if(params.threadId&&["thread/closed","thread/archived","thread/deleted"].includes(message?.method)){codexSessionApprovals.end(params.threadId);endCodexGoalWait(params.threadId)}
      // Codex goes on with the goal, or the goal stopped being active: no goal waits for its next turn (codex-goal-continuation.mjs).
      if(params.threadId&&(message?.method==="turn/started"||message?.method==="thread/goal/cleared"||message?.method==="thread/goal/updated"&&codexGoalStatus(params.goal?.status)!=="active"))endCodexGoalWait(params.threadId);
      const traceMethod=message?.method||route?.requestMethod||"";
      if(traceMethod&&!NOISY_METHOD.test(traceMethod)){
        const traceThreadId=params.threadId||params.thread?.id||null;const traceMeta=traceThreadId?state.threadMeta(traceThreadId):null;
        eventJournal.recordProtocol({runtime:"codex",provider:codexRuntimeProvider(traceThreadId,traceMeta),environmentId:traceMeta?.environmentId??state.settings().activeEnvironmentId??null,direction:"runtime",method:traceMethod,params});
      }
      const startedThread=message?.method==="thread/started"?params.thread:(route?.requestMethod==="thread/start"?message?.result?.thread:null);
      if(startedThread?.id){
        recordCodexChildAgentEvidence(state,startedThread);
        if(startedThread.model)codexThreadModels.set(startedThread.id,startedThread.model);
        const routedServer=route?.targetKey?codexAppServers.get(route.targetKey):null;
        if(routedServer)codexThreadServerKeys.set(startedThread.id,routedServer.poolKey);
        // A sub-agent Codex spawned names the thread that spawned it, whose access level its requests are answered by (codexThreadAccess).
        const ephemeral=Boolean(route?.requestParams?.ephemeral),parent=startedThread.parentThreadId?{parentThreadId:String(startedThread.parentThreadId),agentNickname:startedThread.agentNickname||null,agentRole:startedThread.agentRole||null}:{};
        state.updateThreadMeta(startedThread.id,{cwd:startedThread.cwd||null,runtime:"codex",runtimeInstanceId:routedServer?.runtimeInstanceId||agentRuntimes.activeInstance().id,environmentId:routedServer?.environmentId??state.settings().activeEnvironmentId??null,deletedAt:null,active:false,ephemeral,catalogHidden:ephemeral,...parent,...codexPermissionProfilePatch(route?.requestParams||{})});
      }
      if(message?.method==="thread/deleted"&&params.threadId)codexThreadDeleted(params.threadId);
      if(message?.method==="thread/archived"&&params.threadId){codexAppServerExits.delete(String(params.threadId));setTimeout(()=>releaseCodexThreadServer(params.threadId).catch(()=>{}),0)}
      if(route?.requestMethod==="thread/unsubscribe"&&!message?.error&&route.requestParams?.threadId){
        // The thread's app-server goes on while another window still follows the thread.
        const threadId=String(route.requestParams.threadId);const meta=state.threadMeta(threadId);
        if(!meta.active&&!relay.followers(threadId))setTimeout(()=>{if(!relay.followers(threadId))releaseCodexThreadServer(threadId).catch(()=>{})},0);
      }
      if(message?.method==="turn/started"){
        markCodexTurnActive(params.threadId,params.turn?.id||params.turnId);noteCodexTurnStarted(params.threadId,params.turn?.id||params.turnId);codexTurnTools.began(params.threadId,params.turn?.id||params.turnId);
        // The new UI hears a turn whoever started it (src/codex-threads.mjs).
        agentRelay?.codexTurnStarted?.(params.threadId);
      }
      if(message?.method==="turn/completed"){
        clearCodexRecovery(params.threadId,"completed");noteCodexTurnEnded(params.threadId,params.turn?.id||params.turnId||null);codexTurnTools.ended(params.threadId);
        codexEndedTurns.add(codexTurnKey(params.threadId,params.turn?.id||params.turnId));if(codexEndedTurns.size>500)codexEndedTurns.delete(codexEndedTurns.values().next().value);
        // How the turn went, for the thread feed's unseen mark, last error and attention.
        codexFeed.ended(params.threadId,params.turn?.id?params.turn:{id:params.turnId||null,status:"completed"});
      }
      // A turn-start's answer names a turn that runs; a read of the thread says whether one still does (one whose end the relay never
      // saw, its window having closed, no longer counts), and finds one whose start it never saw.
      const answeredThreadId=String(route?.requestParams?.threadId||"");
      if(answeredThreadId&&CODEX_TURN_START_METHODS.has(route?.requestMethod)&&!message?.error){const turn=message?.result?.turn;if(turn?.id&&(!turn.status||turn.status==="inProgress")&&!codexEndedTurns.has(codexTurnKey(answeredThreadId,turn.id)))noteCodexTurnStarted(answeredThreadId,turn.id)}
      if(answeredThreadId&&(route?.requestMethod==="thread/read"||route?.requestMethod==="thread/resume")&&message?.result?.thread){
        if(message.result.thread.status?.type!=="active")noteCodexTurnEnded(answeredThreadId);else noteCodexTurnResumed(answeredThreadId,message.result.thread);
      }
      if(message?.method==="thread/status/changed"&&params.threadId&&params.status&&params.status.type!=="active")noteCodexTurnEnded(params.threadId);
      if(message?.method==="hook/completed")noteCodexHookStop(params);
      if(message?.method==="thread/settings/updated"&&params.threadId)noteCodexSpeed(params.threadId,codexThreadSettings(params.threadId,params)?.serviceTier);
      if(["thread/start","thread/resume"].includes(route?.requestMethod)&&message?.result?.thread?.id){const has=codexAppServers.get(route.targetKey);if(has)(has.threads??=new Set()).add(String(message.result.thread.id))}
      if(["thread/start","thread/resume","thread/fork"].includes(route?.requestMethod)&&message?.result?.thread?.id&&Object.hasOwn(message.result,"serviceTier"))noteCodexSpeed(message.result.thread.id,message.result.serviceTier);
      if(message?.method==="model/rerouted"&&params.threadId&&params.turnId&&params.toModel){
        const key=codexTurnKey(params.threadId,params.turnId);codexReroutedTurns.delete(key);codexReroutedTurns.set(key,String(params.toModel));
        while(codexReroutedTurns.size>500)codexReroutedTurns.delete(codexReroutedTurns.keys().next().value);
      }
      // A turn's record holds every model request it made so far. Codex's token usage carries no cost (total, last and the context
      // window only), so the record has none, and the Usage page prices the tokens of a model whose price is set.
      if(message?.method==="thread/tokenUsage/updated"&&params.threadId&&params.turnId){
        // The turn a read or resume found running without naming it is the one its thread's next update is for.
        if(codexUnnamedTurns.delete(String(params.threadId))&&!codexRunningTurns.get(String(params.threadId))?.has(String(params.turnId)))noteCodexTurnStarted(params.threadId,params.turnId);
        const usage=codexTurnUsage.update({threadId:params.threadId,turnId:params.turnId,tokenUsage:params.tokenUsage,running:Boolean(codexRunningTurns.get(String(params.threadId))?.has(String(params.turnId))),speed:codexFastThreads.has(String(params.threadId))?"fast":null});
        const meta=usage?state.threadMeta(params.threadId):null,profile=usage?codexRuntimeProvider(params.threadId,meta):null,place=meta?.environmentId??state.settings().activeEnvironmentId??null;
        if(usage)state.recordUsage({runtime:"codex",provider:profile,profile,billed:agentRuntimes.billedBy(profile,place),parts:partsOf(codexTurnUsage.parts(params),usage),model:codexReroutedTurns.get(codexTurnKey(params.threadId,params.turnId))||codexThreadModels.get(params.threadId)||null,environmentId:place,threadId:params.threadId,turnId:params.turnId,usage,cost:null,at:Date.now()});
      }
    },
  });
  const agentRelay=mock&&!mockAgentRelay?null:attachAgentRelay(upgrades,{
    windowsChanged:()=>void automations?.look(),
    threadOpened:threadId=>threadDatabase.opened(threadId),
    runtimeManager:agentRuntimes,
    harnessTextSegments:GUI_RELAY_TEXT_SEGMENTS,
    harnessSends:HARNESS_SENDERS,connections:agentServers,
    threadStore:agentThreads,
    terminals,
    state,
    environments,
    contextEngine,
    repositoryKnowledge,
    nativeProviderTurn,
    nativeModelContextWindow:resolveNativeModelContextWindow,
    version:TREBELL_VERSION,
      log:(message)=>{relayLog.push({at:Date.now(),stream:"Trebell Code",text:safeLogText(String(message)+"\n")});if(relayLog.length>250)relayLog.splice(0,relayLog.length-250)},
    // A deleted thread's checkpoints and their refs go first, while its worktree, which reaches its repository, is still there.
    onThreadDeleted:async thread=>{await checkpoints.forgetThread(thread?.id);if(thread?.cwd)return worktreeCleanup.sweep({reason:"thread-delete",path:thread.cwd})},
    journal:eventJournal,
    checkpoints,
    nativeThreadTools:{
      pullRequests:{resolve:resolvePullRequestIdentity,store:storePullRequestLink},
      // A child uses its parent's provider, even if the person switched the harness or provider since sending the turn.
      models:async provider=>{
        if(selectedAgentRuntime==="native"&&selectedProvider===provider)return submitCatalog.models();
        const models=mock?fakeModels(provider):(await providers.models(provider)).models;
        return withCustomModels({models},{customModels:state.settings().customModels,runtime:"native",provider});
      },
    },
    prepareDelegationWorkspace:({parentThreadId,parentThread,spec})=>prepareCodexDelegationWorkspace(parentThreadId,spec,parentThread),
    cleanupDelegationWorkspace:({workspace,parentThread})=>cleanupPreparedDelegationWorkspace(workspace,parentThread),
    // Codex's threads as this server saw them on the Codex socket, for the thread feed's records of them.
    codexThreads:codexFeed,
    // The Codex threads of the new UI (src/codex-threads.mjs): one more window on the Codex relay, for each thread that works. A mock server
    // runs no Codex.
    codexHost:mock?null:host=>createCodexThreads({
      ...host,connect:options=>relay.connect(options),read:codexRead,state,notes:new CodexTurnNotes(agentThreads.path||null),
      runs:threadId=>(codexRunningTurns.has(threadId)||codexUnnamedTurns.has(threadId))&&codexThreadServerKeys.has(threadId),
      ended:threadId=>codexAppServerExits.get(threadId)?.message||null,loaded:threadId=>codexAppServers.has(codexThreadServerKeys.get(threadId)),
      switchProfile:setCodexThreadProfile,deleted:codexThreadDeleted,project:cwd=>hookProjectFor(cwd,null),profile:()=>codexInstance()?.id||null,atHand:()=>!appServer.idle&&!appServer.error,version:TREBELL_VERSION,env,
      documentTexts:async paths=>(await validateAttachmentsFor({paths},{checkReadable:true})).files,
      servers:codexServers,busyWaitsMs,
      // As long as any other harness's idle session (src/agent-relay.mjs SESSION_IDLE_MS).
      idleMs:Number(env.TREBELL_AGENT_SESSION_IDLE_MS)>0?Number(env.TREBELL_AGENT_SESSION_IDLE_MS):undefined,sweepMs:Number(env.TREBELL_AGENT_SESSION_SWEEP_MS)>0?Number(env.TREBELL_AGENT_SESSION_SWEEP_MS):undefined,
      log:message=>{relayLog.push({at:Date.now(),stream:"Codex threads",text:safeLogText(String(message)+"\n")});if(relayLog.length>250)relayLog.splice(0,relayLog.length-250)},
    }),
    // The submit's services (src/turn-submit.mjs): what the classic window asks these routes for as it sends, asked of the same code.
    submitServices:{
      environmentAvailable:id=>Boolean(environments.get(id)),
      cloneJob:({path,environmentId,id})=>id?cloneJobs.get(id):hookProjectFor(path,environmentId)?.cloneJob,
      validateAttachments:body=>validateAttachmentsFor(body,{checkReadable:true}),
      models:modelsForSend,
      generalWorkspace:environmentId=>ensureGeneralWorkspace(environmentId),
      gitInfo:({path,environmentId})=>gitInfoAt(path,requestedEnvironmentId(environmentId,{fallback:false})),
      contextPacket:({signal,...body})=>contextPacketFor(body,{signal}),
      checkpoint:body=>createCheckpointFor(body),
      linkCheckpoint:(id,patch)=>linkCheckpointFor(id,patch),
      // The skill of Codex's a message starts with, for the item that names it to Codex.
      codexSkill:async({text,folder})=>/^[/$]\S/.test(text)?codexSkillIn(text,await harnessSkills("codex",folder)):null,
    },
  });
  // Each window that asked for harnesses is told of one as what is known of it changes (WIRE-HARNESS-01).
  // What Usage shows is another now: each window with it open reads it again. A turn's record can change with each of its requests, so this is told once
  // in two seconds at most, the last change too (WIRE-USAGE-02).
  let usageTold=null,usageAgain=false;
  const tellUsage=()=>{
    if(usageTold){usageAgain=true;return}
    agentRelay?.tell("usage","trebell/usage/changed",{records:true});
    usageTold=setTimeout(()=>{usageTold=null;if(usageAgain){usageAgain=false;tellUsage()}},2000);usageTold.unref?.();
  };
  state.onUsageChange=tellUsage;
  // A price was saved, or what a model counts as: what turns came to is another now, everywhere it is told.
  function costsMoved(){agentRelay?.costsChanged?.();tellUsage()}
  if(agentRelay)agentRuntimes.watchHarnesses(change=>agentRelay.tell("harnesses","trebell/harness/changed",change));

  // The page, Playwright's request context and Node's keep-alive agent send their next request on a connection they keep open. Node
  // closes one that sat idle for 5 s, so a request sent just then met a closing socket (ECONNRESET): an idle connection is kept
  // longer than those clients keep it, and the header timeout stays above that.
  server.keepAliveTimeout=65_000;server.headersTimeout=66_000;
  // The close waits for every connection to end, and a tray Quit or an install waits on the close while the window is still open: what
  // is still open a second into it (a socket no socket server ended, such as the terminal drawer's opened again, a request still
  // running) is ended then, so the app quits instead of staying on, hidden, without its tray icon.
  const connections=new Set();
  server.on("connection",socket=>{connections.add(socket);socket.once("close",()=>connections.delete(socket))});
  await new Promise((resolve,reject)=>{
    server.once("error",reject);
    server.listen(port,host,resolve);
  });
  let cleanupTimer=null;
  let pullRequestSyncRunning=false;
  // The automatic pulls still going from one sweep to the next (sweepAutoPullProjects' running).
  let autoPullRunning=false;const autoPulls=new Map();
  const sweepPullRequestLinks=async()=>{
    if(pullRequestSyncRunning)return;pullRequestSyncRunning=true;
    try{
    await syncBranchPullRequests().catch(error=>says("branch-pr-sync",error.message));
      for(const threadId of linkedPullRequestsDue(state.listThreadMeta(),{now:Date.now(),every:background.every})){
    await syncThreadPullRequestLinks(threadId).catch(error=>says("pr-sync",error.message));
      }
    }finally{pullRequestSyncRunning=false}
  };
  // What goes on with a thread by itself while no classic window is open (src/automations.mjs).
  const shown=threadId=>{const meta=state.threadMeta(threadId);return Boolean(meta)&&!meta.archived&&!meta.deletedAt};
  automations=agentRelay?createAutomations({
    classicOpen:()=>agentRelay.windows().classic||relay.windows()>0,
    snoozes:()=>Object.entries(state.listThreadMeta()).filter(([threadId,meta])=>Number(meta?.snoozedUntil)>0&&shown(threadId)&&agentRelay.section(threadId)==="Snoozed").map(([threadId,meta])=>({threadId,untilMs:Number(meta.snoozedUntil)})),
    settlements:()=>pullRequestSettlements().filter(({threadId})=>shown(threadId)),
    restarts:()=>agentRelay.windows().codex?codexRecoverySnapshot().items:[],
    running:agentRelay.running,move:agentRelay.moveThread,keep:(threadId,patch)=>{state.updateThreadMeta(threadId,patch);agentRelay.touch(threadId)},
    async goOn(threadId,turnId){
      try{if((await agentRelay.carryCodexOn(threadId,turnId)).ended)clearCodexRecovery(threadId,"completed")}
      catch(error){clearCodexRecovery(threadId,"error",error?.message||String(error));throw error}
    },
    log:message=>{relayLog.push({at:Date.now(),stream:"automations",text:safeLogText(String(message)+"\n")});if(relayLog.length>250)relayLog.splice(0,relayLog.length-250)},
  }):null;
  const sweepAutoPull=async()=>{
    if(autoPullRunning)return;autoPullRunning=true;
    try{
      await sweepAutoPullProjects({
        state,
        pullProject:project=>inSourceControlEnvironment(project.environmentId||null,()=>sourceControlGitAction(project.path,{action:"auto-pull"})),running:autoPulls,
    log:message=>says("auto-pull",message),
      });
    }finally{autoPullRunning=false}
  };
  if(!mock){
  storageCleanup.sweep().catch(error=>cleanupLogs.push({at:Date.now(),stream:"storage-cleanup",text:safeLogText(error.message+"\n")}));
  cleanupTimer=setInterval(()=>storageCleanup.sweep().catch(error=>cleanupLogs.push({at:Date.now(),stream:"storage-cleanup",text:safeLogText(error.message+"\n")})),60*60_000);cleanupTimer.unref?.();
    background.add("openPullRequests",sweepPullRequestLinks,{firstMs:5000});
    background.add("projects",sweepAutoPull,{firstMs:7000});
    background.add("harnessVersions",async()=>{await agentRuntimes.lookForReleases();harnessAutoUpdates.look()},{firstMs:60_000});
  }
  return {
    url:`http://${host==="0.0.0.0"?"127.0.0.1":host}:${port}`,
    server,
    // What the desktop app says of this computer, and how old its own look for a new version may grow, or null while Trebell rests.
    power:background.power,
    backgroundPace:()=>background.age("ownVersion"),
    close:async()=>{
      closing=true;
      if(cleanupTimer)clearInterval(cleanupTimer);
      background.close();
      automations?.close();
      for(const controller of cancellableGitActions.values())cancelGitAction(controller);
      codexGoalContinuations.clear();
      for(const reader of codexReaders.values())reader.client.close();codexReaders.clear();
      relay.close();
      await agentRelay?.close?.();
      terminalWs?.close();
      await Promise.allSettled([
        cloneJobs.shutdown(),
        jobs.close(),agentServers.close(),harnessAutoUpdates.close(),
        terminals?.shutdown(),
        // A file capture still hashing in the background ends with every git process it started.
        checkpoints.close(),
        // A catalog still booting is stopped too, as restartAppServer does, so that no Codex app-server outlives the server.
        stopCodexAppServers().then(()=>appServerStart).then(()=>stopCodexAppServers()),
        eventJournal.close(),
      ]);
      state.close();agentThreads.close();
      await new Promise(resolve=>{const cut=setTimeout(()=>{for(const socket of connections)socket.destroy()},1000);server.close(()=>{clearTimeout(cut);resolve()})});
    },
  };
}

export async function mainGui(argv=process.argv.slice(2)){
  // A slow IPv4 connect where IPv6 does not route gets a second, not 250 ms (connect-attempt-timeout.mjs).
  extendConnectAttemptTimeout();
  const opts=parseArgs(argv);
  // Started from the source beside the UI dev servers (npm run gui:server:dev, which the proxy of npm run ui:dev and of the new UI's
  // dev server reach), the server answers their pages as well, as TREBELL_UI_DEV_SERVER=1 says a dev server is in use. Started on its
  // own (npm run gui:server, npm run gui) it does not, as another project's page may be on those ports, and neither does the desktop
  // app's server (desktop/main.mjs), which has no dev server of its own. The variable is this server's alone: the terminals, agents and
  // Git it starts get its environment without it, so a server started from one of them answers those pages only when told so itself.
  const devOrigins=uiDevServerOrigins(process.env);
  delete process.env.TREBELL_UI_DEV_SERVER;
  const gui=await createGuiServer({...opts,devOrigins});
  console.log(`Trebell Code GUI running at ${gui.url}`+(devOrigins.length?`\nIt answers the UI dev servers' pages as its own (TREBELL_UI_DEV_SERVER=1): ${devOrigins.join(", ")}`:""));
  if(opts.open) openBrowser(gui.url);
  const shutdown=async()=>{await gui.close();process.exit(0);};
  process.once("SIGINT",shutdown);
  process.once("SIGTERM",shutdown);
  await new Promise(()=>{});
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  mainGui().catch(error=>{console.error(error);process.exitCode=1;});
}
