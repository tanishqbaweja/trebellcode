import { spawn } from "node:child_process";
import spawnThroughCmd from "cross-spawn";
import { azureCliLaunch, withLineBreaksInFiles } from "./azure-cli-launch.mjs";
import { buildRuntimeEnvironment, runtimeEnvironmentKeys } from "./runtime-environment.mjs";
import { endProcessTree, gitCancelled, gitEnvironment, runProcessTree } from "./git-service.mjs";
import { sourceControlGitAction, sourceControlGitInfo, withSourceControlExecutor } from "./source-control-service.mjs";
import { boundDiagnosticValue } from "./diagnostic-bounds.mjs";
import { redactSecretValue } from "./secret-redactor.mjs";
import { ScopedSecretBroker } from "./secret-broker.mjs";

const SOURCE_CONTROL_GIT_ENV_KEYS=Object.freeze([
  "EMAIL","GIT_AUTHOR_NAME","GIT_AUTHOR_EMAIL","GIT_COMMITTER_NAME","GIT_COMMITTER_EMAIL",
  "GIT_CONFIG_GLOBAL","GIT_CONFIG_SYSTEM","GIT_CONFIG_NOSYSTEM","GIT_SSH","GIT_SSH_COMMAND","GIT_SSH_VARIANT","GIT_ASKPASS",
  "SSH_AUTH_SOCK","SSH_AGENT_PID","SSH_ASKPASS","SSH_ASKPASS_REQUIRE","DISPLAY",
  "HTTP_PROXY","HTTPS_PROXY","ALL_PROXY","NO_PROXY","http_proxy","https_proxy","all_proxy","no_proxy",
]);
const SOURCE_CONTROL_PROVIDER_ENV_KEYS=Object.freeze({
  gh:Object.freeze(["GH_TOKEN","GITHUB_TOKEN","GH_ENTERPRISE_TOKEN","GITHUB_ENTERPRISE_TOKEN","GH_HOST","GH_CONFIG_DIR"]),
  glab:Object.freeze(["GITLAB_TOKEN","GITLAB_ACCESS_TOKEN","GITLAB_HOST","GLAB_CONFIG_DIR"]),
  az:Object.freeze(["AZURE_DEVOPS_EXT_PAT","AZURE_CONFIG_DIR"]),
});

// A command's deadline, 1 s to the longest, 120 s. 0 asks for none (git-service NO_DEADLINE: a checkout git is not to be stopped half
// way), which only an executor made with noDeadline gives, the Git panel's (gui-server), whose actions the person can cancel: anywhere
// else, Native's tools among them, such a command keeps the longest deadline, as it had before, so a git that never ends (a remote
// that never answers a pull) ends there. A remote environment stops a command after 5 minutes at most (environment-manager), so a
// command with no deadline here has that one there.
const LONGEST_MS=120_000,REMOTE_LONGEST_MS=300_000;
function boundedTimeout(value,{noDeadline=false,longest=LONGEST_MS}={}){
  const number=Math.trunc(Number(value));
  if(number===0)return noDeadline?0:longest;
  return Number.isFinite(number)?Math.max(1000,Math.min(longest,number)):longest;
}
function boundedOutput(value){const number=Math.trunc(Number(value));return Number.isFinite(number)?Math.max(64*1024,Math.min(8*1024*1024,number)):8*1024*1024}
function executableName(command){
  const base=String(command||"").trim().replace(/\\/g,"/").split("/").at(-1)?.toLowerCase()||"";
  return base.replace(/\.(?:exe|cmd|bat)$/,"");
}
export function sourceControlEnvironmentKeys(command=null){
  const provider=SOURCE_CONTROL_PROVIDER_ENV_KEYS[executableName(command)]||[];
  return runtimeEnvironmentKeys("native",{approved:[...SOURCE_CONTROL_GIT_ENV_KEYS,...provider]});
}
export function sourceControlEnvironment(environment=process.env,{platform=process.platform,command=null,environmentNames=null}={}){
  const approved=Array.isArray(environmentNames)&&environmentNames.length?environmentNames:[...SOURCE_CONTROL_GIT_ENV_KEYS,...(SOURCE_CONTROL_PROVIDER_ENV_KEYS[executableName(command)]||[])];
  const built=buildRuntimeEnvironment("native",{parent:environment,approved,platform});
  // git writes its messages in English, whatever the locale (gitEnvironment): the Git panel and Native read them.
  return executableName(command)==="git"?gitEnvironment(built):built;
}
// On a remote host, env sets the same for git alone, inside the isolation the host already runs it in: an LC_ALL there is set empty,
// which leaves the other categories to LANG and LC_*.
const remoteArgv=(executable,argv)=>executableName(executable)==="git"?{command:"env",args:["LC_ALL=","LC_MESSAGES=C",executable,...argv]}:{command:executable,args:argv};

// How a command starts on this machine: the Azure CLI on Windows as azureCliLaunch finds it (its install's own Python, or a launcher
// through cmd.exe), with the environment its name gets (sourceControlEnvironment); any other command as it is. exists and read stand
// in for the disk in tests.
export function sourceControlLaunch(command,args,{environment,platform,environmentNames=null,exists,read}={}){
  const env=sourceControlEnvironment(environment,{platform,command,environmentNames});
  if(platform!=="win32"||executableName(command)!=="az")return {command,args,env,throughShell:false};
  const launch=azureCliLaunch({env,platform,...(exists?{exists}:{}),...(read?{read}:{})});
  return {command:launch.command,args:[...launch.args,...args],env:{...env,...launch.env},throughShell:launch.throughShell};
}

async function runLocalStdin(command,args,input,{cwd,environment,platform,environmentNames=null,timeout,maxBuffer,signal=null}={}){
  const launch=sourceControlLaunch(command,args,{environment,platform,environmentNames});
  if(launch.throughShell)return withLineBreaksInFiles(launch.args,given=>spawnLocal({...launch,args:given},input,{cwd,timeout,maxBuffer,signal,spawnFn:spawnThroughCmd}));
  return spawnLocal(launch,input,{cwd,timeout,maxBuffer,signal});
}
// A command given input on its standard input, its output kept up to maxBuffer. Its deadline and an abort of signal (Native's Stop)
// end its whole process tree (git-service endProcessTree), and an abort fails with an AbortError once the tree is ended.
async function spawnLocal({command,args,env},input,{cwd,timeout,maxBuffer,signal=null,spawnFn=spawn}){
  if(signal?.aborted)throw gitCancelled(signal);
  return await new Promise((resolve,reject)=>{
    let stdout="",stderr="",settled=false,timedOut=false,killing=null,child;
    try{child=spawnFn(command,args,{cwd,env,windowsHide:true,stdio:["pipe","pipe","pipe"],detached:process.platform!=="win32"})}
    catch(error){resolve({ok:false,code:1,stdout:"",stderr:String(error?.message||error),timedOut:false});return}
    const append=(current,chunk)=>{const next=current+chunk;return Buffer.byteLength(next,"utf8")>maxBuffer?Buffer.from(next).subarray(0,maxBuffer).toString("utf8"):next};
    child.stdout?.setEncoding("utf8");child.stderr?.setEncoding("utf8");
    child.stdout?.on("data",chunk=>{stdout=append(stdout,chunk)});child.stderr?.on("data",chunk=>{stderr=append(stderr,chunk)});
    const end=()=>{killing??=endProcessTree(child)};
    const onAbort=()=>end();
    const timer=timeout>0?setTimeout(()=>{timedOut=true;end()},timeout):null;
    const finish=async(code,error=null)=>{
      if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener?.("abort",onAbort);if(killing)await killing;
      if(signal?.aborted){reject(gitCancelled(signal));return}
      resolve({ok:!error&&!timedOut&&Number(code)===0,code:Number.isFinite(Number(code))?Number(code):1,stdout,stderr:error?String(error?.message||error):stderr,timedOut});
    };
    child.once("error",error=>finish(1,error));child.once("close",code=>finish(code));child.stdin?.on("error",()=>{});child.stdin?.end(String(input??""));
    signal?.addEventListener?.("abort",onAbort,{once:true});
  });
}
// A command's result as the executor gives it, from runProcessTree's: its deadline says so in words of its own, where execFile said
// only that the command failed. A read past its buffer keeps the buffer's own code (with the output up to the buffer), so a caller
// that takes a cut read as read (the review range) can tell it from a failure.
async function runLocal(launch,{cwd,timeout,maxBuffer,signal}){
  try{
    const result=await runProcessTree(launch.command,launch.args,{cwd,env:launch.env,timeout,maxBuffer,signal});
    return {ok:true,code:0,stdout:String(result.stdout||""),stderr:String(result.stderr||"")};
  }catch(error){
    if(error?.name==="AbortError")throw error;
    const stopped=error?.killed?`${launch.command} had not ended after ${Math.round(timeout/1000)} s, so it was stopped.`:"";
    return {ok:false,code:error?.code==="ERR_CHILD_PROCESS_STDIO_MAXBUFFER"?error.code:Number.isFinite(Number(error?.code))&&error?.code!=null?Number(error.code):1,stdout:String(error?.stdout||""),stderr:[String(error?.stderr||"").trim(),stopped].filter(Boolean).join("\n")||String(error?.message||"")};
  }
}

// noDeadline: the executor runs a command asked for no deadline until it ends (boundedTimeout); only the Git panel's does (gui-server).
// longestMs: the longest deadline, 120 s (tests ask for less). A command's signal (a cancel in the Git panel, Native's Stop or Force
// stop) ends it at once: here its whole process tree, in a remote environment the command the environment runs for it.
export function createNativeSourceControlExecutor({environments=null,environmentId=null,environment=process.env,platform=process.platform,environmentNames=null,noDeadline=false,longestMs=LONGEST_MS}={}){
  const profile=environmentId&&environments?environments.get(environmentId):null,explicitNames=Array.isArray(environmentNames)&&environmentNames.length?[...environmentNames]:null,secretBroker=new ScopedSecretBroker({environment,environments,environmentId,platform});
  const safeNames=command=>explicitNames||sourceControlEnvironmentKeys(command),deadline=value=>boundedTimeout(value,{noDeadline,longest:longestMs});
  return {
    secretValues:scope=>secretBroker.values(scope),
    // A local executor's repositories are on this machine, so their Git info is read from their files (source-control-service),
    // with the environment this executor's own commands get.
    local:!(profile&&profile.type!=="local"),
    environmentFor:command=>sourceControlEnvironment(environment,{platform,command,environmentNames:explicitNames}),
    async run(command,args,{cwd,timeout=120000,maxBuffer=8*1024*1024,signal=null}={}){
      const executable=String(command||"").trim(),argv=Array.isArray(args)?args.map(String):[],limit=boundedOutput(maxBuffer),timeoutMs=deadline(timeout);
      if(profile&&profile.type!=="local"){
        const result=await environments.executeArgv(profile.id,{...remoteArgv(executable,argv),cwd,timeoutMs:timeoutMs||REMOTE_LONGEST_MS,maxOutput:limit,environmentNames:safeNames(executable),...(signal?{signal}:{})});
        return {ok:Number(result.exitCode??1)===0,code:Number(result.exitCode??1),stdout:String(result.stdout||""),stderr:String(result.stderr||"")};
      }
      const launch=sourceControlLaunch(executable,argv,{environment,platform,environmentNames:explicitNames});
      if(launch.throughShell){
        const result=await withLineBreaksInFiles(launch.args,given=>spawnLocal({...launch,args:given},"",{cwd,timeout:timeoutMs,maxBuffer:limit,signal,spawnFn:spawnThroughCmd}));
        return {ok:result.ok,code:result.code,stdout:result.stdout,stderr:result.stderr};
      }
      return runLocal(launch,{cwd,timeout:timeoutMs,maxBuffer:limit,signal});
    },
    async runStdin(command,args,input,{cwd,timeout=120000,maxBuffer=8*1024*1024,signal=null}={}){
      const executable=String(command||"").trim(),argv=Array.isArray(args)?args.map(String):[],limit=boundedOutput(maxBuffer),timeoutMs=deadline(timeout);
      if(profile&&profile.type!=="local"){
        const result=await environments.executeArgvInput(profile.id,{...remoteArgv(executable,argv),input:String(input??""),cwd,timeoutMs:timeoutMs||REMOTE_LONGEST_MS,maxOutput:limit,environmentNames:safeNames(executable),...(signal?{signal}:{})});
        return {ok:Number(result.exitCode??1)===0&&!result.timedOut,code:Number(result.exitCode??1),stdout:String(result.stdout||""),stderr:String(result.stderr||""),timedOut:Boolean(result.timedOut)};
      }
      return runLocalStdin(executable,argv,input,{cwd,environment,platform,environmentNames:explicitNames,timeout:timeoutMs,maxBuffer:limit,signal});
    },
  };
}

// Native's tools run with its executor's deadlines (none goes past 120 s) and end at once at the call's signal, which Stop and Force
// stop abort (and the session's close, when Trebell quits): git's whole tree goes, so nothing waits on a git that never ends.
export function createNativeSourceControl({root,environments=null,environmentId=null,environment=process.env,platform=process.platform,environmentNames=null,longestMs=LONGEST_MS}={}){
  if(!root)throw new Error("Native source control requires an active workspace root");
  const executor=createNativeSourceControlExecutor({environments,environmentId,environment,platform,environmentNames,longestMs});
  return async function execute(call={}){
    const name=String(call.name||""),args=call.arguments&&typeof call.arguments==="object"?call.arguments:{};
    const result=await withSourceControlExecutor(executor,async()=>{
      if(name==="status")return sourceControlGitInfo(root);
      if(name==="init")return sourceControlGitAction(root,{action:"init"});
      if(name==="branch_create")return sourceControlGitAction(root,{action:"branch-create",name:String(args.name||""),startPoint:args.start_point?String(args.start_point):null});
      if(name==="branch_switch")return sourceControlGitAction(root,{action:"branch-switch",name:String(args.name||"")});
      if(name==="commit_all")return sourceControlGitAction(root,{action:"commit",message:String(args.message||"")});
      if(name==="fetch")return sourceControlGitAction(root,{action:"fetch"});
      if(name==="pull_ff")return sourceControlGitAction(root,{action:"pull"});
      if(name==="push")return sourceControlGitAction(root,{action:"push",setUpstream:Boolean(args.set_upstream)});
      throw new Error(`Unknown Native source-control tool: ${name}`);
    },{signal:call.signal||null});
    return boundDiagnosticValue(redactSecretValue(result,{environment,maxDepth:12,maxArray:500,maxFields:1200}),{maxChars:256*1024,maxFields:1200,maxDepth:12});
  };
}
