import { access, mkdtemp, rm } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, readlinkSync, realpathSync, statSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, posix, resolve, win32 } from "node:path";
import spawn from "cross-spawn";
import { codexBin, codexHome, trebellHome } from "./paths.mjs";
import { codexDefaultHome, planCodexHomes, prepareCodexHome } from "./codex-home-layout.mjs";
import { localHomePath, placedHomeFolder } from "./local-home-path.mjs";
import { harnessAccount } from "./harness-account.mjs";
import { readAgentRuntimeUsage } from "./agent-usage-limits.mjs";
import { sharedRuntimeCapabilities } from "./runtime-capabilities.mjs";
import { redactSecretText, withoutSecretEnvironment } from "./secret-redactor.mjs";
import { endProcessTree } from "./end-process-tree.mjs";
import { harnessProfile } from "./harness-profile.mjs";
import { harnessRows, harnessState } from "./harness-state.mjs";
import { buildRuntimeEnvironment, isHarnessCredentialName, normalizeApprovedEnvironmentKeys, runtimeEnvironmentKeys, withPlacedHomeFolders } from "./runtime-environment.mjs";
import { HARNESS_API_KEY, HARNESS_KEY_VARIABLES, HARNESS_SIGN_IN, harnessApiKeyProfileRefusal, harnessBilling, harnessAuthMethod, harnessKeyEnvironment, harnessKeyMissingMessage, harnessRemoteKeyMessage, harnessTakesApiKey, normalizeHarnessAuthMethod } from "./harness-auth.mjs";
import { MODEL_PROVIDERS, ProviderManager } from "./provider-manager.mjs";
import { antigravityArgs, installedAntigravity, isAntigravityServer } from "./antigravity-program.mjs";
import { ACP_REGISTRY_URL, antigravityCopy, antigravityListed, installAntigravityRuntime, readAntigravityInstall, removeAntigravityCopy } from "./antigravity-runtime-installer.mjs";
import { InstallFailure, toolFailure } from "./harness-install-failure.mjs";
import { afterAntigravitySignIn, ANTIGRAVITY_API_KEY_METHOD, ANTIGRAVITY_KEY_READY, ANTIGRAVITY_SIGN_IN_NEEDED, ANTIGRAVITY_SIGNED_IN, antigravityEnvironment, antigravityHome, antigravityIpv6Failure, antigravitySignInState, forgetAntigravitySignIn } from "./antigravity-auth.mjs";
import { discoverOpenCode2ModelCatalog, discoverOpenCodeModelCatalog } from "./opencode-agent-session.mjs";
import { resolveWindowsCommandShim, windowsCommandShimTarget } from "./windows-command-shim.mjs";
import { commandOnPath, forgetPathFolders, nowhereOnPath, placedCommand, readPathFolders } from "./command-on-path.mjs";
import { CLAUDE_RELEASE_CHANNELS, claudeSettingsBaseUrl, claudeUpdateChannel, CODEX_RELEASE_CHANNEL, harnessInstallOwner, manualUpdateRefusal, manualUpdateText, newestListed, npmInstallArgs, npmRecordedVersion, registryRelease, registryReleases, shownCommand, updaterChannelRelease } from "./harness-install-plan.mjs";
import { CODEX_ACCOUNT_PROBE_TIMEOUT_MS, codexAccountStatus, readCodexAccount } from "./codex-account-probe.mjs";
import { remoteCodexHomeSetup } from "./environment-app-server.mjs";
import { CLAUDE_CAPABILITIES_TIMEOUT_MS, claudeCapabilities, claudeModelCatalog } from "./claude-capabilities.mjs";
import { managedSettingsFolder } from "./claude-managed-mcp.mjs";
import { CLAUDE_CAPABILITIES_TTL_MS } from "./claude-capabilities.mjs";
import { defaultAcpClientCapabilities } from "./acp-client.mjs";
import { acpProbeSession, acpSessionModelCatalog, antigravityModelCatalog, antigravityModelLevels, antigravitySeedCatalog, cursorModelCatalog, GROK_INITIALIZE_META, grokModelCatalog, withAcpProbe } from "./acp-model-catalog.mjs";
import { acpRuntimeTempRoot } from "./acp-runtime-temp.mjs";
import { acpCommandsFromAvailable } from "./acp-agent-session.mjs";
import { readMuseModelCatalog } from "./muse-model-catalog.mjs";
import { museUsageLimits } from "./muse-subscription-usage.mjs";
import { latestMuseSubscriptionUsage } from "./muse-agent-session.mjs";
import { isMuseLauncher, latestMuseRelease, museChannel, museChannelUrl, museUpdateEnvironment, museUpdateRefusal, museUpdateText, museVersionIn, museVersionOrder, PUBLISHED_MUSE_CHANNELS } from "./muse-maintenance.mjs";
import { failsHere, HARNESS_RELEASES, harnessReleaseSupport, supportedLineRange } from "./harness-releases.mjs";
import { createHarnessUpdates, homeNote, inOrder, toolNamed } from "./harness-updates.mjs";
import { CLAUDE_OWN_ENDPOINT, museNotFound, openCodeReadiness, openCodeServerPassword, openCodeStillStarting, signInNeeded } from "./harness-status-words.mjs";

const RUNTIMES=Object.freeze({
  native:{id:"native",name:"Trebell Native",protocol:"native",command:null,multipleInstances:false,managed:true},
  codex:{id:"codex",name:"Codex",protocol:"codex",command:"codex",multipleInstances:true},
  claude:{id:"claude",name:"Claude Code",protocol:"claude",command:"claude",multipleInstances:true},
  cursor:{id:"cursor",name:"Cursor",protocol:"acp",command:"cursor-agent",multipleInstances:true},
  grok:{id:"grok",name:"Grok Build",protocol:"acp",command:"grok",multipleInstances:true},
  opencode:{id:"opencode",name:"OpenCode",protocol:"sdk",command:"opencode",multipleInstances:true},
  antigravity:{id:"antigravity",name:"Antigravity",protocol:"acp",command:null,multipleInstances:false,managed:true},
  muse:{id:"muse",name:"Muse Code",protocol:"msp",command:"muse",multipleInstances:true},
});

// The commands of a harness's program for its own sign-in. Muse Code's is a code approved in the browser with a Meta account. OpenCode signs out of
// one provider at a time, through its server.
const ACCOUNT_COMMANDS=Object.freeze({
  codex:{login:["login"],logout:["logout"]},
  claude:{login:["auth","login"],logout:["auth","logout"]},
  cursor:{login:["login"],logout:["logout"]},
  grok:{login:["login"],logout:["logout"]},
  opencode:{login:["auth","login"]},
  muse:{login:["login"],logout:["logout"]},
});

export function runtimeCapabilities(kind){
  return sharedRuntimeCapabilities(normalizeAgentRuntime(kind));
}

const CODEX_ACCOUNT_REUSE_MS=60_000;
// What a WSL or SSH host runs before a harness's own process or sign-in there: a Codex profile's own home (CODEX_HOME in Settings)
// or shadow home, made and exported as its app-server's is (environment-app-server.mjs), so its sign-in and its account check use
// the home its sessions run in. Nothing for another harness or for a profile with no home of its own.
function remoteRuntimeSetup(instance){return instance?.kind==="codex"?remoteCodexHomeSetup(instance):""}
// A probe's ready answer is reused this long: Settings polls the active harness every 5 s and every thread start probes again, and
// each probe launches the CLI one to three times. Settings' own listing (its open, Refresh and the follow-up of a sign-in), a switch
// and an install ask with fresh. An answer that the harness cannot run is asked again each time, as Codex's account read is, so a
// sign-in made outside Trebell lets the next chat start; a sign-out shows at the latest a minute later.
const PROBE_REUSE_MS=60_000;
// How long what is known of a harness is shown without asking it again, as sections of Settings are opened and left (HARNESS-LIST-01).
const KNOWN_REUSE_MS=10_000;
// A check's answer as its callers get it: a copy, without what only the harness's state is worked out from (harness-state.mjs).
const answered=value=>{if(!value?.found)return structuredClone(value);const {found,...answer}=value;return structuredClone(answer)};
// How long a harness found missing here is kept as missing while its command is still not found (#versionCheck): Trebell's own ten
// minutes, for an install the lookup does not see.
const MISSING_REUSE_MS=10*60_000;
// So is an answer that found no sign-in where the harness still runs (authenticated null) and the person signs in with the
// harness's own CLI: OpenCode with no provider connected, a Cursor, Grok or Claude Code sign-in Trebell could not read (Claude
// Code's `auth status` did not answer). Such a sign-in then shows at the next poll. Codex's null means its model provider needs no
// OpenAI sign-in, and Antigravity's that a session checks it.
const SIGN_IN_READ_BY_PROBE=new Set(["claude","cursor","grok","opencode"]);
const keptProbeAnswer=value=>Boolean(value?.available)&&!(value.authenticated==null&&SIGN_IN_READ_BY_PROBE.has(value.kind));
// A harness failure's message, with the advice of a probe answer that the harness cannot run or is not signed in after it ('Sign in
// with `claude auth login` and try again.'): the harness's own words stay. A ready answer, or advice the message already has, adds none.
// An answer with a reason of its own advises that, not its message for Settings (Muse Code's failed model list, which names Settings'
// Refresh), so a host that failed as its check did says it once.
export function withProbeAdvice(message,status){
  // So does one whose version check did not answer (versionCheckFailed): its words are all a failed chat has of why.
  const said=String(message||"").trim(),advice=status&&(status.available===false||status.authenticated===false||status.versionCheckFailed)?String(status.reason||status.message||"").trim():"";
  if(!advice||said.includes(advice))return message;
  return said?`${/[.!?…]$/.test(said)?said:said+"."} ${advice}`:advice;
}
// An ACP harness's model list is kept this long once it has models: Trebell's own hour. The list changes with the account's plan or
// the harness's release, rarely within a session, and reading it can start a session of the harness of its own.
const ACP_MODEL_LIST_REUSE_MS=60*60_000;
const INSTALLABLE_PACKAGES=Object.freeze({
  codex:"@openai/codex",
  claude:"@anthropic-ai/claude-code",
  // OpenCode 1.x ships as opencode-ai and 2.x as @opencode/cli. A new OpenCode is 1.x, and an update keeps
  // an install in its own line (npmPackageFor): Trebell never moves one between the two, as 2.x converts OpenCode's shared database
  // in place.
  opencode:"opencode-ai",
});
// Those the new UI does not install with npm: Google's program is downloaded, Meta's own installer runs, and Cursor's page shows how.
const INSTALLED_BY=Object.freeze({antigravity:"download",muse:"installer",cursor:"page"});
// The harnesses Trebell updates through whatever installed the binary a profile runs, or says how to.
const UPDATABLE=new Set(["codex","claude","opencode","grok"]);
// Those whose npm package needs no version, so one in npm's prefix whose install never finished can be installed there again
// (OpenCode's line names its package), with what each one's own launcher says then: Claude Code's placeholder claude.exe when its
// install script did not run, and Codex's codex.js and Grok Build's bootstrap when npm did not download its platform package.
const UNFINISHED_INSTALL=Object.freeze({
  claude:/\bclaude native binary not installed\b/i,
  codex:/\bMissing optional dependency @openai\/codex-/i,
  grok:/@xai-official\/grok: (?:no platform binary installed|missing binary at)\b/i,
});
// A --version that shows its install never finished: it could not start the binary (a placeholder Windows cannot run), or ended with
// its package's words for that. Any other error is the harness's own (a config file it cannot read), which no install mends.
const unfinishedInstall=(kind,result)=>{
  const failure=result&&!result.ok?versionCheckFailure(result):null,words=UNFINISHED_INSTALL[kind];
  return Boolean(words)&&(failure==="spawn"||(failure==="exit"&&words.test(stripAnsi(`${result.stderr||""}\n${result.stdout||""}`))));
};
// The npm package of the release line a harness's version is in: OpenCode 2.x is @opencode/cli, and Grok Build @xai-official/grok,
// whose latest is what `grok update` installs.
const npmPackageFor=(kind,version)=>kind==="opencode"&&parsedSemver(version)?.major===2?"@opencode/cli":kind==="grok"?"@xai-official/grok":INSTALLABLE_PACKAGES[kind]||null;
// Two releases of a harness in order: Muse Code's by its own versions (X.Y.Z-R<revision>), every other's by X.Y.Z.
const releaseOrder=(kind,a,b)=>kind==="muse"?museVersionOrder(a,b):compareSemver(parsedSemver(a),parsedSemver(b));
// How long Settings' listing waits, once its status checks have ended, for the PATH it reads again beside them (refreshPath).
const PATH_READ_WAIT_MS=3000;
// How long an install waits for the starts of its harness already on their way (AgentRuntimeManager #startsEnded): Trebell's own two
// minutes, past a Claude Code start's 30 s version check and its session's start, and past most Git text.
const START_WAIT_MS=2*60_000;
// What Meta's launcher says, with its updates off, when it has not fetched Muse Code yet ("muse: installed binary is missing; rerun
// the installer").
const MUSE_UNFINISHED_INSTALL=/\binstalled binary is missing\b/i;
// What Settings says after an updater's command of the home it runs with, when the update is for a home of its own: the Codex home
// that keeps a standalone Codex, the Grok home its install script keeps a Grok Build in.
// Muse Code runs where Trebell runs; a WSL or SSH environment has no Muse Code of Trebell's.
const MUSE_LOCAL_ONLY="Muse Code runs only on this machine in Trebell Code. Switch to the local environment to use it.";
// What a harness's usage card says on its API key: which key it runs on, and that a key has no plan limits (its provider bills each
// request to it). OpenCode runs on each key saved for a provider it supports.
function apiKeyNoPlanLimits(name,kind){
  const providers=Object.keys(HARNESS_KEY_VARIABLES[kind]||{}).map(id=>MODEL_PROVIDERS[id]?.name||id);
  if(providers.length!==1)return `${name} runs on your API keys here. An API key has no plan limits: each provider bills the requests made with its key.`;
  const label=/API$/.test(providers[0])?providers[0]+" key":providers[0]+" API key",vendor=providers[0].replace(/\s+(?:Model\s+)?API$/,"");
  return `${name} runs on the ${label} here. An API key has no plan limits: ${vendor} bills each request made with it.`;
}
// A model list reads OpenCode's provider list again once the last read is this old. A status check (every thread start and the
// window's poll make one) reuses the last read of the same binary, version and environment that was complete (openCodeCatalogComplete),
// and one that was not for OPENCODE_INCOMPLETE_REUSE_MS: each read starts an `opencode serve`. Settings' Refresh (its Refresh
// buttons and a sign-in's follow-up) reads again. Any other fresh check
// (Settings' open, a switch, the listing a profile's Save or Delete or an install answers with) reads again a read that is
// OPENCODE_CATALOG_REUSE_MS old, so a switch's read also serves the listing right after it, and going between Settings' sections starts
// at most one `opencode serve` in that time. A failed turn's recheck keeps a complete read: OpenCode's catalog is not read
// again when a turn fails.
const OPENCODE_CATALOG_REUSE_MS=10_000;
// Trebell's own two minutes for a read that was not complete: soon enough that the models a cold server left out appear while the
// person is still in Settings, and at most one `opencode serve` every two minutes for it.
const OPENCODE_INCOMPLETE_REUSE_MS=2*60_000;
const OPENCODE_STATUS_TIMEOUT_MS=20_000;
// The code of a status read that ended while OpenCode's server was still starting (#openCodeStatusCatalog).
const OPENCODE_STILL_STARTING="OPENCODE_STILL_STARTING";
// How long after it began Settings' harness list waits for a newest-release read still on its way: a registry or an npm that
// does not answer never holds the list back for longer.
const RELEASE_WAIT_MS=1500;

function parsedSemver(value){
  const match=String(value||"").match(/(?:^|[^0-9])v?(\d+)\.(\d+)\.(\d+)(?![0-9.-])/i);
  return match?{raw:match[0].trim().replace(/^v/i,""),major:Number(match[1]),minor:Number(match[2]),patch:Number(match[3])}:null;
}
function compareSemver(a,b){
  for(const key of ["major","minor","patch"]){if(a[key]!==b[key])return a[key]<b[key]?-1:1}
  return 0;
}
function stripAnsi(value){return String(value||"").replace(/\x1B\[[0-?]*[ -/]*[@-~]/g,"")}
function runtimeProbeFailure(def,result={}){
  const raw=stripAnsi(String(result.stderr||result.error||"")).trim();
  if(/spawn\s+EINVAL/i.test(raw))return `${def?.name||"Runtime"} launcher could not start on this system. Reinstall or update the CLI, then refresh.`;
  if(/ENOENT|not recognized as an internal or external command|command not found/i.test(raw))return harnessNotFound(def);
  const first=raw.split(/\r?\n/).map(line=>line.trim()).find(Boolean);
  return (first||harnessNotFound(def)).slice(0,500);
}
// A harness whose command is not there, in plain words: its name, and that Trebell Code cannot find it.
const harnessNotFound=def=>`${def?.name||"The harness"} is not installed, or Trebell Code cannot find it.`;
// How long a harness's --version may take: Claude Code's native CLI can take longer to start on a cold Windows start
// or while Defender scans it, so Trebell gives it 30 s, and an OpenCode behind its npm shim several seconds. Codex keeps 6 s: one
// that runs out of time leaves the answer to its account read, which has a bound of its own (CODEX_ACCOUNT_PROBE_TIMEOUT_MS), so a
// longer --version would only add waiting.
const VERSION_CHECK_TIMEOUT_MS=Object.freeze({claude:30_000,opencode:10_000});
const versionCheckTimeoutMs=kind=>VERSION_CHECK_TIMEOUT_MS[kind]||6000;
// How many times as long as that, and as every other limit of a check, a check may take: the setting harnessCheckTime, for a slow
// computer (docs/ui-spec/17-harnesses.md HARNESS-TIME-01, S3-36). A check answers as soon as its harness does all the same.
const checkTime=settings=>[2,4].includes(settings?.harnessCheckTime)?settings.harnessCheckTime:1;
// Why a --version did not answer: "missing" only when its command is not there (the spawn's own ENOENT, cmd.exe's "is not
// recognized" line, or the 127 a shell or env exits with then), never for an ENOENT or "command not found" that a CLI which ran
// printed itself; "timeout" when it ran out of time; "spawn" when it could not start (spawn EINVAL for a launcher Node cannot run);
// and "exit" when it ran and ended with an error code, or was stopped by a signal (a crash, the OOM killer).
function versionCheckFailure(result={}){
  const error=String(result.error||"");
  if(result.code===127||/\bENOENT\b/.test(error)||/is not recognized as an internal or external command/i.test(String(result.stderr||"")))return "missing";
  if(error==="probe timed out")return "timeout";
  return error?"spawn":"exit";
}
// How a --version that ran ended: its exit code, or the signal that stopped it, with the first line it printed.
function versionCheckEnded(result){
  const said=stripAnsi(String(result.stderr||result.stdout||"")).split(/\r?\n/).map(line=>line.trim()).find(Boolean);
  const ended=Number.isInteger(result.code)?`exited with code ${result.code}`:`was stopped${result.signal?" by "+result.signal:""}`;
  return said?`${ended}: ${said}`:ended+".";
}
// What a harness whose --version timed out, exited with an error or was stopped says: that it is installed, and what its check did.
function versionCheckMessage(def,kind,command,result,timeoutMs=versionCheckTimeoutMs(kind)){
  const name=def?.command||String(command||"").split(/[\\/]/).pop().replace(/\.(?:exe|cmd|bat)$/i,"")||kind;
  if(versionCheckFailure(result)==="timeout")return `${def.name} is installed but did not answer \`${name} --version\` within ${timeoutMs/1000} seconds.`;
  return `${def.name} is installed but \`${name} --version\` ${versionCheckEnded(result)}`.slice(0,500);
}
// An answer whose --version did not answer and that says nothing of a sign-in: asking again only waits for the whole check again, so
// probe keeps it, an OpenCode's too, which cannot start without its version. (A Codex one that found no sign-in is asked again: its
// account read answered it.)
const versionCheckOnly=value=>Boolean(value?.versionCheckFailed)&&value.authenticated==null;
// Anthropic's own API host. A Claude Code profile whose ANTHROPIC_BASE_URL names any other http or https host sends its requests to
// an endpoint of its own, a router or gateway.
const ANTHROPIC_API_HOST="api.anthropic.com";
function claudeOwnEndpoint(env={}){
  let target;
  try{target=new URL(String(env?.ANTHROPIC_BASE_URL??"").trim())}catch{return false}
  return (target.protocol==="https:"||target.protocol==="http:")&&target.hostname!==""&&target.hostname!==ANTHROPIC_API_HOST;
}
// cursor-agent loads the .cursor/cli.json files of the repository it works in (from the repository's top folder to its working
// folder), whose permissions allow list lets it run the commands and tools listed there without asking. So a cloned repository could
// let a Supervised or Auto thread run commands unasked. Below Full access it starts with --disable-project-configs, its own option
// to leave those files out ("Ignore .cursor/cli.json files in the current project", hidden from its help; 2026.09.26, index.js);
// the person's own ~/.cursor/cli-config.json still applies. A CLI before that release may not know the option and would refuse to
// start, so it is given from 2026.09.26 on, read from the version the status check found (2026.09.26-dd393fe), and to no CLI whose
// version is unknown.
const CURSOR_NO_PROJECT_CONFIGS="--disable-project-configs";
function cursorLeavesOutProjectConfigs(version){
  const date=/(\d{4})\.(\d{1,2})\.(\d{1,2})/.exec(String(version||""));
  return Boolean(date)&&Number(date[1])*10000+Number(date[2])*100+Number(date[3])>=20260926;
}
// Cursor's sign-in from the email field of `cursor-agent about`. The CLI (2026.09.26, 3386.index.js) fills it with the address of
// the account its GetMe call returns; with no account it leaves null in JSON and puts its own words in that place in text (Not
// logged in). So the field names the account when one of its words is an address, and that address is the email shown; any other
// words say nobody is signed in, however a CLI version words it. An empty field says nothing.
function cursorAccountFromField(field){
  if(!field)return {authenticated:null,email:null};
  const address=field.split(/\s+/).find(isEmailAddress);
  return address?{authenticated:true,email:address}:{authenticated:false,email:null};
}
// A word with one "@" that has text on both sides of it.
function isEmailAddress(word){
  const at=word.indexOf("@");
  return at>0&&at<word.length-1&&!word.includes("@",at+1);
}
const LINE_BREAK=/[\n\r\u2028\u2029]/,LINE_BREAKS=new RegExp(LINE_BREAK.source,"g");
// The text form's "User Email" value: the label at the start of a line (after spaces), then at least one space, then the first
// text after it (on a later line when the rest of its line is blank), up to the end of the line it starts on; "" when there is none.
function cursorAboutTextEmail(output){
  for(let lineStart=0;;){
    let at=lineStart;
    while(at<output.length&&!LINE_BREAK.test(output[at])&&output[at].trim()==="")at++;
    const next=output[at+10];
    if(output.slice(at,at+10).toLowerCase()==="user email"&&next!==undefined&&next.trim()===""){
      const rest=output.slice(at+10).trimStart(),end=rest.search(LINE_BREAK);
      return (end<0?rest:rest.slice(0,end)).trim();
    }
    LINE_BREAKS.lastIndex=lineStart;
    const lineEnd=LINE_BREAKS.exec(output);
    if(!lineEnd)return "";
    lineStart=lineEnd.index+1;
  }
}
// `cursor-agent about --format json` decides alone when its JSON parses (userEmail null is signed out); otherwise the text of
// `about` (stdout, then stderr) is read for its User Email line.
export function parseCursorAboutResult(result={}){
  const stdout=String(result.stdout||"").trim();
  if(stdout.startsWith("{")){
    let about=null;
    try{about=JSON.parse(stdout)}catch{}
    if(about){
      const field=about.userEmail;
      if(field===null&&Object.hasOwn(about,"userEmail"))return {authenticated:false,email:null};
      return cursorAccountFromField(typeof field==="string"?field.trim():"");
    }
  }
  return cursorAccountFromField(cursorAboutTextEmail(stripAnsi(stdout+"\n"+String(result.stderr||""))));
}
// The plan `cursor-agent about` names: "subscriptionTier" as JSON, "Subscription Tier" with its value behind it as text. null where it names none.
export function cursorPlan({stdout="",stderr=""}={}){
  let about=null;try{about=JSON.parse(stdout)}catch{}
  const plan=about?about.subscriptionTier:/^[ \t]*Subscription Tier[ \t]+(\S.*?)[ \t]*$/im.exec(stripAnsi(`${stdout}\n${stderr}`))?.[1];
  return typeof plan==="string"&&plan.trim()?plan.trim():null;
}
// Grok Build's sign-in, as `grok models` words it before its model list: the first of these phrases found decides, so the signed-in
// one wins when both kinds are there. A phrase counts only as written (one space between its words, letters in either ASCII case);
// output with none of them leaves the sign-in unknown (null).
const GROK_SIGN_IN_PHRASES=[["you are logged in",true],["not authenticated",false],["not logged in",false]];
// How long one `grok models` may take: it starts Grok's CLI, which can refresh an expired access token over the network before it
// answers. Trebell's own 12 s, 2.1.2's 10 s and a fifth more, so a sign-in check that answered then still does.
const GROK_MODELS_TIMEOUT_MS=12_000;
export function parseGrokModelsAuth(output){
  const said=stripAnsi(output).toLowerCase();
  const found=GROK_SIGN_IN_PHRASES.find(([phrase])=>said.includes(phrase));
  return found?found[1]:null;
}
// Grok Build's ACP agent runs as `grok agent stdio`, and an access level goes in one of two places: Full access is the agent's own
// --always-approve, an option of `agent` that follows it; every other level is grok's --permission-mode, which comes before the
// subcommand: auto for Auto, and default, where Grok asks, for the rest. The agent has no accept-edits mode (it treats acceptEdits
// as asking), so in the edits level Grok asks and Trebell answers its edit requests itself; the levels that ask launch alike, so a
// switch between them needs no relaunch.
function grokAgentLaunchArgs(level){
  const grokOptions=level==="full"?[]:["--permission-mode",level==="auto"?"auto":"default"];
  const agentOptions=level==="full"?["--always-approve"]:[];
  return [...grokOptions,"agent",...agentOptions,"stdio"];
}
// The version Muse Code's --version names, read from the output without its terminal colours: its build, X.Y.Z-R<revision>, when
// it names one, else a plain X.Y.Z (museVersionIn).
export function parseMuseVersion(output){return museVersionIn(stripAnsi(output))}
// Meta's own installers for Muse Code (https://dev.meta.ai/docs/muse-code): Trebell does not install it.
export function museInstallCommand(platform=process.platform){
  return platform==="win32"?"irm https://dev.meta.ai/install.ps1 | iex":"curl -fsSL https://dev.meta.ai/install.sh | sh";
}
// The same installer as Trebell runs it for a job. A script that could not be read whole is not run.
function museInstaller(platform){
  return platform==="win32"?{command:"powershell.exe",args:["-NoProfile","-NonInteractive","-ExecutionPolicy","Bypass","-Command",museInstallCommand(platform)]}
    :{command:"sh",args:["-c",`script=$(curl -fsSL https://dev.meta.ai/install.sh) && printf '%s\\n' "$script" | sh`]};
}
export function parseOpenCodeAuthList(output){
  const value=stripAnsi(output);
  const credentials=Number(value.match(/(?:^|\s)(\d+)\s+credentials?\b/i)?.[1]??NaN);
  const environment=Number(value.match(/(?:^|\s)(\d+)\s+environment variables?\b/i)?.[1]??NaN);
  const known=Number.isFinite(credentials)||Number.isFinite(environment);
  const connected=(Number.isFinite(credentials)?credentials:0)+(Number.isFinite(environment)?environment:0);
  return {connected,authenticated:known&&connected>0?true:null};
}
// OpenCode is ready once upstream providers are connected and it lists models for them. Its answer is complete, and kept, when
// nothing in it is pending either: a command, skill or agent list that timed out or failed, or an OpenCode 2 model list still changing.
const openCodeCatalogReady=catalog=>Boolean(catalog?.connectedProviders?.length&&catalog?.models?.length);
const openCodeCatalogComplete=catalog=>openCodeCatalogReady(catalog)&&!catalog?.pending?.length;
// ---- Did a profile's own OpenCode server turn Trebell's password down?
// The status check asks this of whatever its catalog read threw, and each client leaves the answer somewhere else:
// - OpenCode 1.x turns a password down with a 401 that has no body. Its SDK returns the response with an empty error object, and
//   unwrap copies the response's status onto the Error it throws.
// - OpenCode 2's client throws the server's own JSON error for a status the route declares, named by its _tag (UnauthorizedError or
//   ForbiddenError), and for any other status a ClientError whose cause holds the status, its text being "UnexpectedStatus: 403".
// - Node's fetch throws only when no answer came at all ("fetch failed", with the address and port in its cause), never for a status.
// So the status or the tag decides, on the error or on a cause under it (the 2.x client nests a failed fetch three deep). The text
// is read only when neither is there, as with a message handed on as text: a 401's or 403's reason phrase (RFC 9110) or one of those
// tags as a word of its own, or a 401 or 403 right after a word that calls it a status ("status code: 401", "HTTP/1.1 403",
// "UnexpectedStatus: 403"). A number with nothing naming it never counts, so the 4010 of 127.0.0.1:4010 or the 4031 of
// /api/info/4031 is no refusal.
const PASSWORD_REFUSAL_STATUSES=new Set([401,403]);
const OPENCODE2_REFUSAL_TAGS=new Set(["UnauthorizedError","ForbiddenError"]);
const REFUSAL_WORDS=new Set(["unauthorized","forbidden",...[...OPENCODE2_REFUSAL_TAGS].map(tag=>tag.toLowerCase())]);
// Words after which a number is a status: a client's own words for one, OpenCode 2's ClientError reason, and HTTP with the versions
// that print a status line (HTTP/1.0, HTTP/1.1; HTTP/2 and HTTP/3, also written with ".0").
const STATUS_NAMES=new Set(["status","statuscode","status_code","unexpectedstatus","http","http/1.0","http/1.1","http/2","http/2.0","http/3","http/3.0"]);
const CAUSE_LINKS_READ=5;
// The error and the causes under it, outermost first, ending early at a link it has already passed.
function causeLinks(error){
  const links=[];
  for(let link=error;link!==null&&typeof link==="object"&&!links.includes(link)&&links.length<CAUSE_LINKS_READ;link=link.cause)links.push(link);
  return links;
}
const linkRefuses=link=>PASSWORD_REFUSAL_STATUSES.has(Number(link.status))||OPENCODE2_REFUSAL_TAGS.has(link._tag)||OPENCODE2_REFUSAL_TAGS.has(link.name);
// The words of a text in lower case, each with what stands between it and the word before (gap). A word runs over letters, digits,
// "_", "." and "/", so an address, a host, a path or an HTTP version is one word; the dots that end a sentence are left off.
function wordsWithGaps(text){
  const words=[];let end=0;
  for(const found of text.matchAll(/[\w./]+/g)){
    words.push({word:found[0].replace(/\.+$/,"").toLowerCase(),gap:text.slice(end,found.index)});
    end=found.index+found[0].length;
  }
  return words;
}
// words[at] is the number 401 or 403 (a three-character word whose value is one), and the word before it calls it a status, with
// nothing but blanks, ":" or "=" between them; "status code" takes the two words, blanks between.
function statusSaidAt(words,at){
  const {word,gap}=words[at],before=words[at-1];
  if(word.length!==3||!PASSWORD_REFUSAL_STATUSES.has(Number(word))||!before||!/^[\s:=]+$/.test(gap))return false;
  return STATUS_NAMES.has(before.word)||(before.word==="code"&&/^\s+$/.test(before.gap)&&words[at-2]?.word==="status");
}
export function openCodeServerRefused(error){
  if(causeLinks(error).some(linkRefuses))return true;
  const text=typeof error==="string"?error:typeof error?.message==="string"?error.message:"";
  const words=wordsWithGaps(text);
  return words.some(({word},at)=>REFUSAL_WORDS.has(word)||statusSaidAt(words,at));
}
// Whether nothing answered at the address of a server of the profile's own: the connection itself failed, whatever its cause.
const NOT_REACHED=/\b(?:ECONNREFUSED|ECONNRESET|EHOSTUNREACH|ENETUNREACH|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|UND_ERR_CONNECT_TIMEOUT|fetch failed)\b/;
function notReached(error){
  for(let at=error,depth=0;at&&depth<5;at=at.cause,depth++)if(NOT_REACHED.test([at.code,typeof at==="string"?at:at.message].filter(Boolean).join(" ")))return true;
  return false;
}
// OpenCode's own answer for a profile, from its 1.x or 2.x server: its version chooses the client, as it does for the relay and Git text.
function readOpenCodeCatalog({version=null,...options}={}){return (String(version||"").startsWith("2.")?discoverOpenCode2ModelCatalog:discoverOpenCodeModelCatalog)(options)}
// Where a command runs from (command-on-path.mjs), as the status checks and the install plans look for it.
export { commandOnPath };
// A local binary's files (its path, modification time and size) as a version check or a probe answer saw them; null for none.
const binarySignature=paths=>paths?.length?JSON.stringify(paths.map(path=>{try{const info=statSync(path);return [path,info.mtimeMs,info.size]}catch{return [path,null]}})):null;
// Who installed the OpenCode 1.x at a real path, judged from the path, as an update is (through
// harnessInstallOwner): OpenCode's own installer keeps it in ~/.opencode/bin and updates it with `opencode upgrade`; npm keeps a
// global opencode-ai in <prefix>/node_modules/opencode-ai beside its opencode shims on Windows, and in
// <prefix>/lib/node_modules/opencode-ai elsewhere. Any other path (2.x's @opencode/cli, another package manager, a project's
// node_modules) is not opencode-ai's.
export function openCodeInstallOwner(path,{platform=process.platform,exists=existsSync}={}){
  const owner=harnessInstallOwner("opencode",{paths:{real:String(path||"")},packageName:INSTALLABLE_PACKAGES.opencode,command:"opencode",platform,exists,read:()=>""});
  return owner.method==="native"?{method:"native"}:owner.method==="npm"?{method:"npm",prefix:owner.prefix}:null;
}
// npm leaves a command another package installed alone (EEXIST, unless forced), so it cannot update opencode-ai while the opencode
// command in its prefix runs something else, such as OpenCode 2.x's @opencode/cli (nor packageName @opencode/cli while it runs
// opencode-ai). Returns that package (or file), or null.
export function openCodeCommandHolder(prefix,{platform=process.platform,packageName="opencode-ai",read=path=>readFileSync(path,"utf8"),readLink=readlinkSync}={}){
  const windows=platform==="win32",paths=windows?win32:posix,root=String(prefix||"");
  const own=paths.join(root,windows?"node_modules":"lib/node_modules",...packageName.split("/")).toLowerCase()+paths.sep;
  let target=null;
  if(windows)target=windowsCommandShimTarget(win32.join(root,"opencode.cmd"),{platform,allowScripts:true,read,exists:()=>true});
  else{
    const command=posix.join(root,"bin","opencode");
    try{target=posix.resolve(posix.dirname(command),readLink(command))}catch(error){if(error?.code!=="ENOENT")target=command}
  }
  if(!target||target.toLowerCase().startsWith(own))return null;
  const parts=paths.relative(root,target).split(/[\\/]/),index=parts[0]===".."?-1:parts.indexOf("node_modules");
  return (index>=0?parts.slice(index+1,parts[index+1]?.startsWith("@")?index+3:index+2).join("/"):"")||target;
}
// Why npm cannot update OpenCode's packageName in prefix while the opencode command there is holder's, with the forced install that
// would, its install script allowed (npm 12 runs none unless allowed, and OpenCode's puts its binary in place) and kept to the line
// (npm installs the newest <line>.x, never a 3.x that has become the package's latest).
function openCodeHolderRefusal(prefix,holder,packageName,line,platform=process.platform){
  return `npm cannot update ${packageName} in ${prefix}: the opencode command there runs ${holder}, and npm does not replace another package's command. Trebell Code changes neither install. To update OpenCode ${line}.x, uninstall ${holder}, or run \`${shownCommand("npm",[...npmInstallArgs(packageName,String(line),prefix),"--force"],platform)}\` yourself (the opencode command then runs OpenCode ${line}.x).`;
}
// The OpenCode release an install or update would pin, judged by harnessReleaseSupport: only a release Trebell Code knows works is
// installed, and any other is refused with what was found.
function openCodeReleaseToPin(targetVersion){
  const support=harnessReleaseSupport("opencode",targetVersion);
  if(support?.status==="supported")return support;
  throw new Error(support?.message||(targetVersion
    ?`Trebell Code has not checked OpenCode ${targetVersion}, and installs only a release it knows works. Nothing was installed.`
    :"Trebell Code could not tell which OpenCode release it would install. Nothing was installed."));
}

export function normalizeAgentRuntime(value){
  const id=String(value||"codex").trim().toLowerCase();
  return RUNTIMES[id]?id:"codex";
}

export {run as runHarnessProgram};
// keep: how much of what it prints is kept, the last of it.
async function run(command,args=[],{env=process.env,cwd=process.cwd(),timeoutMs=5000,keep=512_000}={}){
  // A harness that is not on this computer is not asked for its version: Windows would start cmd.exe for it, which only says so.
  if(nowhereOnPath(command,{env}))return {ok:false,code:null,error:`spawn ${command} ENOENT`,stdout:"",stderr:""};
  return await new Promise(resolve=>{
    let stdout="",stderr="",settled=false,timedOut=false;
    let child;
    try{
      child=spawn(placedCommand(command,env),args,{cwd,env,windowsHide:true,stdio:["ignore","pipe","pipe"],detached:process.platform!=="win32"});
    }catch(error){return resolve({ok:false,code:null,error:error.message,stdout:"",stderr:""})}
    // signal: what stopped a process that ended without an exit code (code is null then).
    const finish=(code,error=null,signal=null)=>{if(settled)return;settled=true;clearTimeout(timer);resolve({ok:code===0,code,signal,error:error?.message||null,stdout,stderr})};
    child.stdout?.on("data",chunk=>{stdout+=String(chunk);if(stdout.length>keep)stdout=stdout.slice(-keep)});
    child.stderr?.on("data",chunk=>{stderr+=String(chunk);if(stderr.length>keep)stderr=stderr.slice(-keep)});
    child.once("error",error=>{if(!timedOut)finish(null,error)});child.once("exit",(code,signal)=>{if(!timedOut)finish(code,null,signal)});
    const timer=setTimeout(()=>{timedOut=true;void endProcessTree(child).finally(()=>finish(null,new Error("probe timed out")))},timeoutMs);
  });
}

// The home of Trebell's own a Codex profile on an API key signs in to (AgentRuntimeManager.codexHomeConfig), one per profile.
export function codexApiKeyHome(env,instance){return join(trebellHome(env),"codex-api-key-homes",String(instance?.id||"codex-default").replace(/[^A-Za-z0-9._-]/g,"_"))}
// The database of Trebell's own an OpenCode 2.x profile on its API keys runs on (OPENCODE_DB), one per profile. OpenCode 2.x keeps
// the sign-ins `opencode auth login` makes in its database, ahead of a key in its environment, and reads no OPENCODE_AUTH_CONTENT;
// a new database holds none of them (2.2.1 reads its sign-ins from its database only, takes OPENCODE_DB as that database's path, runs
// its import of 1.x's data only on a database that holds 1.x's sessions, and `opencode auth import` only when the person runs it). Its
// sessions live there too, so a thread whose session is in the other database continues in a new one, its earlier messages handed over.
export function openCodeApiKeyDatabase(env,instance){return join(trebellHome(env),"opencode-api-key-homes",String(instance?.id||"opencode-default").replace(/[^A-Za-z0-9._-]/g,"_"),"opencode.db")}
// What npm runs with for an install or update (and the harness package's own install script with it): Trebell's environment
// without any variable that holds a provider's key or a sign-in (runtime-environment.mjs isHarnessCredentialName), so no API key in
// it reaches a harness's install script; npm keeps its own settings, the proxy and the toolchain.
// npm's own registry sign-in stays (an .npmrc that names ${NPM_TOKEN} fails without it): its npm_config_* settings, NPM_TOKEN and
// NODE_AUTH_TOKEN, none a model provider's key or a harness's sign-in.
const NPM_REGISTRY_NAME=/^(?:npm_config_|NPM_TOKEN$|NODE_AUTH_TOKEN$)/i;
export function installEnvironment(parent=process.env){
  const env={};for(const [name,value] of Object.entries(parent||{}))if(value!=null&&(!isHarnessCredentialName(name)||NPM_REGISTRY_NAME.test(name)))env[name]=value;
  return env;
}
// A short command whose stdin gets input (a key a CLI reads there), then ends: its exit, as run() answers it.
async function runWithInput(command,args=[],{env=process.env,cwd=process.cwd(),input="",timeoutMs=30_000}={}){
  return await new Promise(resolve=>{
    let stdout="",stderr="",settled=false,child;
    const finish=(code,error=null)=>{if(settled)return;settled=true;clearTimeout(timer);resolve({ok:code===0,code,error:error?.message||null,stdout,stderr})};
    try{child=spawn(placedCommand(command,env),args,{cwd,env,windowsHide:true,stdio:["pipe","pipe","pipe"],detached:process.platform!=="win32"})}catch(error){return resolve({ok:false,code:null,error:error.message,stdout:"",stderr:""})}
    child.stdout?.on("data",chunk=>{stdout=(stdout+chunk).slice(-64_000)});child.stderr?.on("data",chunk=>{stderr=(stderr+chunk).slice(-64_000)});
    child.once("error",error=>finish(null,error));child.once("exit",code=>finish(code));
    const timer=setTimeout(()=>{void endProcessTree(child).finally(()=>finish(null,new Error("command timed out")))},timeoutMs);
    child.stdin?.on("error",()=>{});child.stdin?.end(input);
  });
}

function defaultInstance(kind){return {id:`${kind}-default`,kind,displayName:RUNTIMES[kind].name,enabled:true,binaryPath:null,homePath:null,shadowHomePath:null,serverUrl:null,autoCompactWindow:null,environment:{}}}

export function runtimeExecutableCandidates(kind,{env=process.env,platform=process.platform}={}){
  // Meta's installers put Muse Code's launcher in MUSE_INSTALL_DIR, else %LOCALAPPDATA%\Programs\muse (install.ps1) or ~/.local/bin
  // (install.sh): the PATH entry they add reaches only programs started after the install.
  if(kind==="muse"){
    const folder=String(env.MUSE_INSTALL_DIR||"").trim()||(platform==="win32"?(String(env.LOCALAPPDATA||"").trim()?join(String(env.LOCALAPPDATA).trim(),"Programs","muse"):""):(String(env.HOME||"").trim()?join(String(env.HOME).trim(),".local","bin"):""));
    return folder?[join(folder,platform==="win32"?"muse.cmd":"muse")]:[];
  }
  if(platform!=="win32")return [];
  const user=String(env.USERPROFILE||env.HOME||"").trim(),local=String(env.LOCALAPPDATA||"").trim(),appData=String(env.APPDATA||"").trim();
  const values=[];
  if(kind==="grok"){
    if(user)values.push(join(user,".grok","bin","grok.exe"));
    if(local)values.push(join(local,"Microsoft","WinGet","Packages","xAI.GrokBuild_Microsoft.Winget.Source_8wekyb3d8bbwe","grok.exe"));
  }
  if(kind==="cursor"){
    // The official installer puts a cmd -> PowerShell launcher here. Prefer it over PATH, whose first cursor-agent can be an
    // unrelated npm package. Probes and ACP sessions spawn through cross-spawn, which runs a .cmd launcher via cmd.exe.
    if(local)values.push(join(local,"cursor-agent","cursor-agent.cmd"));
    if(user)values.push(join(user,".cursor","bin","cursor-agent.exe"));
    if(local)values.push(join(local,"Programs","cursor","resources","app","bin","cursor-agent.exe"));
  }
  if(kind==="claude"){
    if(user)values.push(join(user,".local","bin","claude.exe"));
    // npm's claude.cmd only forwards to this native binary. The Claude Agent SDK spawns its executable
    // directly, and Node cannot spawn a .cmd shim without a shell (spawn EINVAL), so prefer the binary.
    if(appData)values.push(join(appData,"npm","node_modules","@anthropic-ai","claude-code","bin","claude.exe"));
    if(appData)values.push(join(appData,"npm","claude.cmd"));
    // WinGet keeps the claude.exe of its package here, per user or for the machine, and runs it from its Links folder (a link, or
    // a claude.cmd that forwards to it), which a PATH read when Trebell started does not have when the install came later.
    const programFiles=String(env.ProgramFiles||env.PROGRAMFILES||"").trim();
    for(const root of [local&&join(local,"Microsoft"),programFiles].filter(Boolean))values.push(join(root,"WinGet","Packages","Anthropic.ClaudeCode_Microsoft.Winget.Source_8wekyb3d8bbwe","claude.exe"));
  }
  if(appData&&kind==="opencode"){
    // Prefer the native binary behind npm's Windows shim. Some OpenCode npm
    // shims use CALL/SETLOCAL and can stay attached when spawned by a long-lived
    // desktop process, which made a healthy install look missing after Trebell's
    // bounded probe timed out.
    values.push(join(appData,"npm","node_modules","opencode-ai","bin","opencode.exe"));
    values.push(join(appData,"npm","node_modules","@opencode","cli","bin","opencode.exe"));
    values.push(join(appData,"npm","opencode.cmd"));
  }
  return values;
}

export class AgentRuntimeManager{
  // providers: the ProviderManager whose keys a harness on API key runs on (the server's own, so a key saved in Settings counts at
  // once); without one the manager reads the same store and environment through a ProviderManager of its own when a key is asked for.
  // refreshPath(env, {platform}): reads PATH again where installers write it and adds its new folders to env (path-refresh.mjs
  // refreshEnvironmentPath), which Settings' own listing does; the desktop app's server gives it, and tests their own or none.
  // claudeManagedFolder: the folder of the settings an administrator manages for Claude Code on this machine (claude-managed-mcp.mjs),
  // which a test gives as a folder of its own.
  constructor({state,env=process.env,environments=null,platform=process.platform,arch=process.arch,fetchImpl=globalThis.fetch,claudeCapabilitiesCache=claudeCapabilities,releasesAge=()=>undefined,now=Date.now,runFn=run,providers=null,refreshPath=null,claudeManagedFolder=null,releases=HARNESS_RELEASES,nativeState=()=>({ready:true}),refusedKey=()=>null}={}){this.releases=releases;this.state=state;this.nativeState=nativeState;this.refusedKey=refusedKey;this.env=env;this.environments=environments;this.platform=platform;this.arch=arch;this.fetchImpl=fetchImpl;this.claudeCapabilitiesCache=claudeCapabilitiesCache;this.releasesAge=releasesAge;this.now=now;this.runFn=runFn;this.#providers=providers;this.refreshPath=typeof refreshPath==="function"?refreshPath:null;this.claudeManagedFolder=claudeManagedFolder||managedSettingsFolder(platform)}
  #providers=null;
  // A provider's key for a harness on API key (ProviderManager.keyFor): the key saved in Settings, else Native's environment variable.
  providerKey(providerId){
    if(!this.#providers)this.#providers=new ProviderManager({env:this.env,fetchFn:this.fetchImpl});
    return this.#providers.keyFor(providerId);
  }
  /** What a profile's turns in a place are billed by (harnessBilling), by what its last check here said of its account. */
  billedBy(instanceId,environmentId=null){
    const instance=this.instances().find(({id})=>id===instanceId);
    return instance?harnessBilling(instance,this.#here(environmentId)?this.#known.get(instance.id)?.value?.account??null:null):null;
  }
  // How a profile signs in (harness-auth.mjs): "api-key" only where the person set it, else "sign-in".
  authMethod(instance){return harnessAuthMethod(instance)}
  // The keys a profile on API key starts with, its vendor's only; none on Sign in.
  harnessKeys(instance){return harnessAuthMethod(instance)===HARNESS_API_KEY?harnessKeyEnvironment(instance.kind,id=>this.providerKey(id)):{env:{},providers:[],missing:[],ready:false}}
  // Why a profile set to an API key cannot start now, or null: {message, keyMissing}. It runs in a WSL or SSH environment
  // (remoteKeyRefusal), it is an OpenCode at a server URL of its own (harnessApiKeyProfileRefusal), or Trebell has no key of its
  // vendor. Every start asks it (the relay's sessions, Git text), whatever a status kept from before says, so a harness whose key was
  // removed since never starts on a login of its own instead.
  keyRefusal(instance,environmentId=undefined){
    if(!harnessTakesApiKey(instance?.kind)||harnessAuthMethod(instance)!==HARNESS_API_KEY)return null;
    const refused=this.remoteKeyRefusal(instance,environmentId)||harnessApiKeyProfileRefusal(instance);if(refused)return {message:refused,keyMissing:false};
    if(this.harnessKeys(instance).ready)return null;
    const name=RUNTIMES[instance.kind].name,providers=Object.keys(HARNESS_KEY_VARIABLES[instance.kind]).map(id=>MODEL_PROVIDERS[id]?.name||id);
    return {message:harnessKeyMissingMessage(name,providers),keyMissing:true,here:harnessKeyMissingMessage(name,providers,{here:true})};
  }
  // What a reading kept for a profile depends on in how it signs in: its method, and on an API key a fingerprint of the keys it runs on
  // (never a key), so a switch, or a key saved or removed, reads the harness again (its OpenCode catalog, its ACP model list).
  #signInMark(instance){
    if(harnessAuthMethod(instance)!==HARNESS_API_KEY)return HARNESS_SIGN_IN;
    const env=this.harnessKeys(instance).env;
    return HARNESS_API_KEY+":"+createHash("sha256").update(JSON.stringify(Object.keys(env).sort().map(name=>[name,env[name]]))).digest("hex").slice(0,16);
  }
  // What Settings shows of a profile's method: the providers whose key it runs on, each with whether Trebell has one (never the key).
  authSummary(instance){
    const kind=instance?.kind;if(!harnessTakesApiKey(kind))return null;
    const method=harnessAuthMethod(instance),keys=Object.entries(HARNESS_KEY_VARIABLES[kind]).map(([provider,variable])=>{
      let found=null;try{found=this.providerKey(provider)}catch{}
      return {provider,name:MODEL_PROVIDERS[provider]?.name||provider,variable,saved:Boolean(found),source:found?.source||null,from:found?.variable||null};
    });
    return {method,keys};
  }
  definitions(){return Object.values(RUNTIMES).map(item=>({...item,capabilities:runtimeCapabilities(item.id)}))}
  capabilities(instanceOrKind=this.activeInstance()){
    const kind=typeof instanceOrKind==="string"
      ?(RUNTIMES[instanceOrKind]?instanceOrKind:this.instances().find(item=>item.id===instanceOrKind)?.kind)
      :instanceOrKind?.kind,runtime=kind||this.activeRuntime(),capabilities=runtimeCapabilities(runtime);
    // The Antigravity server installed before Google's own program takes no message into its turn, so a classic window queues one, and it
    // counts nothing.
    return runtime==="antigravity"&&isAntigravityServer(installedAntigravity(this.env,this.platform))?{...capabilities,steering:false,usageReporting:false,contextReporting:false}:capabilities;
  }
  instances(){
    const configured=Array.isArray(this.state?.settings()?.agentRuntimeInstances)?this.state.settings().agentRuntimeInstances:[];
    const byKind=new Map(configured.map(item=>[String(item.id),{...item,kind:normalizeAgentRuntime(item.kind)}]));
    for(const kind of Object.keys(RUNTIMES)){
      const id=`${kind}-default`;if(!byKind.has(id))byKind.set(id,defaultInstance(kind));
    }
    return [...byKind.values()];
  }
  activeRuntime(){return normalizeAgentRuntime(this.state?.settings()?.agentRuntime||"codex")}
  activeInstance(){
    const settings=this.state?.settings()||{};const runtime=this.activeRuntime();const requested=String(settings.agentRuntimeInstanceId||`${runtime}-default`);
    return this.instances().find(item=>item.id===requested&&item.kind===runtime)||this.instances().find(item=>item.kind===runtime)||defaultInstance(runtime);
  }
  continuationKey(instanceOrId=this.activeInstance()){
    const instance=typeof instanceOrId==="string"
      ?this.instances().find(item=>item.id===instanceOrId)
      :instanceOrId;
    if(!instance)return null;
    if(instance.kind==="native")return "native:in-process";
    if(instance.kind==="codex"){
      return planCodexHomes({
        homePath:String(instance.homePath||"").trim()||null,
        shadowHomePath:String(instance.shadowHomePath||"").trim()||null,
        defaultHome:this.codexDefaultHome(instance),
      }).continuationKey;
    }
    if(instance.kind==="claude"){
      const home=String(instance.homePath||this.env.CLAUDE_CONFIG_DIR||join(homedir(),".claude")).trim();
      const normalized=resolve(this.#placedHome(home));
      return "claude:home:"+(this.platform==="win32"?normalized.toLowerCase():normalized);
    }
    return `${instance.kind}:instance:${instance.id}`;
  }
  compatibleInstanceIds(instanceOrId=this.activeInstance()){
    const instance=typeof instanceOrId==="string"
      ?this.instances().find(item=>item.id===instanceOrId)
      :instanceOrId;
    if(!instance)return [];
    const key=this.continuationKey(instance);
    return this.instances()
      .filter(candidate=>candidate.enabled!==false&&candidate.kind===instance.kind&&this.continuationKey(candidate)===key)
      .map(candidate=>candidate.id);
  }
  async setActive({runtime,instanceId=null}={}){
    const kind=normalizeAgentRuntime(runtime);const instance=this.instances().find(item=>item.id===(instanceId||`${kind}-default`)&&item.kind===kind)||this.instances().find(item=>item.kind===kind);
    if(!instance)throw new Error(`No ${RUNTIMES[kind].name} runtime instance is configured`);
    // A Muse Code picked while its last list had no models, or could not be read, reads it again: the person may have signed in since.
    if(kind==="muse")this.#museCatalogDue(instance,{keepListed:true});
    const status=await this.probe(instance,{fresh:true});
    if(kind!=="codex"&&!status.available)throw new Error(status.message||`${RUNTIMES[kind].name} is unavailable`);
    this.state.updateSettings({agentRuntime:kind,agentRuntimeInstanceId:instance.id});
    return {runtime:kind,instance,status};
  }
  upsertInstance(input={}){
    const kind=normalizeAgentRuntime(input.kind);const settings=this.state.settings();const list=Array.isArray(settings.agentRuntimeInstances)?[...settings.agentRuntimeInstances]:[];
    const id=String(input.id||`${kind}-${Date.now()}`);const index=list.findIndex(item=>item.id===id);
    if(RUNTIMES[kind]?.multipleInstances===false&&id!==`${kind}-default`)throw new Error(`${RUNTIMES[kind].name} is built into Trebell Code and does not support additional runtime profiles`);
    const item={...(index>=0?list[index]:{}),...input,id,kind,displayName:String(input.displayName||RUNTIMES[kind].name),enabled:input.enabled!==false};
    // What the harness list adds to a profile it shows is no setting of it.
    delete item.signIn;delete item.environmentKeys;
    item.environment=withoutSecretEnvironment(item.environment);
    // A harness signs in with its own login, or runs on its vendor's key when its profile is set to an API key: an approved name
    // never hands it a provider's key or a sign-in token (Trebell Native keeps its approvals, such as its MCP servers' bearer names).
    const approved=normalizeApprovedEnvironmentKeys(input.approvedEnvironmentKeys??item.approvedEnvironmentKeys),refused=kind==="native"?[]:approved.filter(name=>isHarnessCredentialName(name));
    if(refused.length)throw new Error(`${refused.join(", ")} ${refused.length===1?"holds":"hold"} an API key or sign-in, which a profile never passes to ${RUNTIMES[kind].name}. ${harnessTakesApiKey(kind)?`To run ${RUNTIMES[kind].name} on an API key, set it to API key under ${RUNTIMES[kind].name} in Agents & models, which uses the key saved for its provider.`:`${RUNTIMES[kind].name} signs in with its own login.`} Keys for Trebell Native go in its Model provider card.`);
    item.approvedEnvironmentKeys=approved;
    // How it signs in: the profile's choice, kept as saved when a save does not name it (Sign in when it never chose).
    const method=normalizeHarnessAuthMethod(kind,Object.hasOwn(input,"auth")?input.auth:item.auth);
    if(method)item.auth=method;else delete item.auth;
    // An OpenCode at a server URL of its own has no launch of Trebell's to hand a key to.
    const keyRefused=item.auth===HARNESS_API_KEY?harnessApiKeyProfileRefusal(item):null;if(keyRefused)throw new Error(keyRefused);
    if(kind==="claude"){
      const raw=input.autoCompactWindow;
      if(raw==null||String(raw).trim()==="")item.autoCompactWindow=null;
      else{
        const value=Number(raw);
        if(!Number.isInteger(value)||value<100_000||value>1_000_000)throw new Error("Compaction threshold must be a whole number from 100,000 to 1,000,000 tokens, or left blank.");
        item.autoCompactWindow=value;
      }
    }else delete item.autoCompactWindow;
    if(index>=0)list[index]=item;else list.push(item);this.state.updateSettings({agentRuntimeInstances:list});this.harnessesChanged();return item;
  }
  removeInstance(id){
    const settings=this.state.settings();const target=this.instances().find(item=>item.id===id);
    if(!target)return {ok:false};
    if(id===`${target.kind}-default`)throw new Error("The built-in default runtime profile cannot be removed");
    const list=(settings.agentRuntimeInstances||[]).filter(item=>item.id!==id);
    const patch={agentRuntimeInstances:list};
    let resetTo=null;
    if(settings.agentRuntimeInstanceId===id){resetTo=`${target.kind}-default`;patch.agentRuntimeInstanceId=resetTo}
    // instance: the profile as it was, whose Codex home of Trebell's own for an API key the server signs out (codexApiKeyLogout).
    this.state.updateSettings(patch);this.harnessesChanged();return {ok:true,resetTo,kind:target.kind,instance:target};
  }
  // Sets how one profile signs in (Settings' choice), changing nothing else of it: its own sign-in, or its vendor's API key.
  // Answers the profile and whether the method changed.
  setAuthMethod(instanceId,method){
    const target=this.instances().find(item=>item.id===String(instanceId||""));
    if(!target)throw new Error("Runtime profile was not found");
    const next=normalizeHarnessAuthMethod(target.kind,method)||"sign-in",changed=harnessAuthMethod(target)!==next;
    const keyRefused=next===HARNESS_API_KEY?harnessApiKeyProfileRefusal(target):null;if(keyRefused)throw new Error(keyRefused);
    const settings=this.state.settings(),list=Array.isArray(settings.agentRuntimeInstances)?[...settings.agentRuntimeInstances]:[];
    const index=list.findIndex(item=>item.id===target.id),item={...(index>=0?list[index]:target),auth:next};
    if(index>=0)list[index]=item;else list.push(item);
    this.state.updateSettings({agentRuntimeInstances:list});this.harnessesChanged();
    // The Codex account read kept for the profile is about the home it read: the next status reads it again.
    this.#codexAccounts.clear();
    return {instance:item,changed};
  }
  // The executable a profile names on this machine, a leading ~ placed under the home folder as a shell would place it (local-home-path):
  // the harness's path as typed in Settings (~/.opencode/bin/opencode) was looked for as a folder named ~. One under a user this machine
  // does not have stays as typed. "" when it names none.
  #namedBinary(instance){
    const typed=String(instance?.binaryPath||"").trim();if(!typed.startsWith("~"))return typed;
    const placed=localHomePath(typed,{platform:this.platform});return placed.error?typed:placed.path;
  }
  executable(instance,{environmentId=undefined}={}){
    const def=RUNTIMES[instance?.kind];
    const profile=this.activeEnvironment(environmentId),remote=Boolean(profile&&profile.type!=="local");
    // A WSL or SSH host's own shell places a ~ in the path the profile names there.
    if(instance?.binaryPath?.trim())return resolveWindowsCommandShim(remote?instance.binaryPath.trim():this.#namedBinary(instance),{platform:this.platform,env:this.env});
    if(remote)return def?.command||null;
    if(instance?.kind==="codex")return codexBin(this.env,this.platform,this.arch);
    if(instance?.kind==="antigravity")return installedAntigravity(this.env,this.platform);
    const discovered=runtimeExecutableCandidates(instance?.kind,{env:this.env,platform:this.platform}).find(candidate=>existsSync(candidate));
    if(discovered)return resolveWindowsCommandShim(discovered,{platform:this.platform,env:this.env});
    // An OpenCode only PATH names (nvm-windows, another npm prefix) runs the opencode.exe behind npm's launcher itself,
    // when the launcher is exactly npm's for a native binary: started through cmd.exe, the opencode.exe escapes the kill-on-close
    // job of the process that started it, so its servers outlived a Trebell that was killed or crashed. A Claude Code only PATH names
    // runs the claude.exe behind its launcher too (npm's, or WinGet's claude.cmd, which only forwards to it): Claude Code's sessions
    // start their executable as Node does, without cmd.exe, and a bare claude finds no claude.cmd.
    if((instance?.kind==="opencode"||instance?.kind==="claude")&&this.platform==="win32"){
      const found=commandOnPath(def.command,{env:this.childEnv(instance),platform:this.platform}),target=found&&windowsCommandShimTarget(found,{platform:this.platform,exact:true,env:this.env});
      if(target)return target;
    }
    return def?.command||null;
  }
  /** The program a profile runs on this computer, whichever environment the classic UI works in. */
  programHere(instance){return this.executable(instance,{environmentId:null})}
  // The homes a Codex profile runs in on this machine (codex-home-layout.mjs). One on an API key runs in a home of Trebell's own over
  // its shared home (an auth overlay, as a shadow home is): Codex signs in there with the key (codexApiKeyLogin), and the sign-in the
  // person made with codex login in the profile's own home stays as it is for when the profile is set back to Sign in.
  // The home a Codex profile runs in when Settings names none for it (codex-home-layout codexDefaultHome): the CODEX_HOME its own
  // variables set, else Trebell's, else ~/.codex.
  codexDefaultHome(instance){return codexDefaultHome({environment:instance?.environment,parent:this.env,platform:this.platform})}
  codexHomeConfig(instance){
    const config={homePath:String(instance?.homePath||"").trim()||null,shadowHomePath:String(instance?.shadowHomePath||"").trim()||null,defaultHome:this.codexDefaultHome(instance)};
    return harnessAuthMethod(instance)===HARNESS_API_KEY?{...config,shadowHomePath:codexApiKeyHome(this.env,instance)}:config;
  }
  #codexKeyLogins=new Map();
  // Signs a local Codex profile on an API key in to its own home with the OpenAI key, as Codex's CLI takes one (`codex login
  // --with-api-key`, the key on its stdin, never in its arguments or a file Trebell writes): again only when the key or the home
  // changed. With no key, a sign-in an earlier key left there goes (`codex logout`), so Codex never runs on a key Trebell no longer has,
  // and Codex does not start at all (its app-server, a turn's or the model list's, fails with the status's words): no turn runs on a
  // half sign-in.
  async codexApiKeyLogin(instance,{command=this.programHere(instance)}={}){
    if(instance?.kind!=="codex"||harnessAuthMethod(instance)!==HARNESS_API_KEY)return {ran:false};
    const env=this.childEnv(instance),home=env.CODEX_HOME,key=this.harnessKeys(instance).env.OPENAI_API_KEY||null;
    await prepareCodexHome(this.codexHomeConfig(instance));
    const mark=key?createHash("sha256").update(home+"\0"+key).digest("hex"):"none:"+home;
    let ran=false;
    if(this.#codexKeyLogins.get(home)!==mark){
      const result=await runWithInput(command,key?["login","--with-api-key"]:["logout"],{env,input:key?key+"\n":"",timeoutMs:30_000});
      if(key&&!result.ok)throw new Error(("Codex could not sign in with the OpenAI API key: "+redactSecretText(String(result.stderr||result.stdout||result.error||"no answer"),{environment:{OPENAI_API_KEY:key}}).trim()).slice(0,500));
      this.#codexKeyLogins.set(home,mark);this.#codexAccounts.clear();ran=true;
    }
    if(!key)throw Object.assign(new Error(harnessKeyMissingMessage(RUNTIMES.codex.name,[MODEL_PROVIDERS.openai.name])),{code:"HARNESS_KEY_MISSING"});
    return {ran};
  }
  // Signs a Codex profile's home of Trebell's own for an API key out (`codex logout`), so no copy of a key stays there once the
  // profile is set back to Sign in or removed, or the OpenAI key is removed or replaced; the next start on an API key signs in again.
  // Only a home that is there, best effort, never thrown: a Codex that could not run (its binary gone) would leave its sign-in file
  // there, so that copy of the key goes all the same, unread (the home is Trebell's own, and only Trebell's `codex login
  // --with-api-key` writes it). home: another home of Trebell's own for a key, a removed profile's (codexApiKeyLogoutAll).
  async codexApiKeyLogout(instance,{command=this.programHere(instance),home=codexApiKeyHome(this.env,instance)}={}){
    if(instance?.kind!=="codex")return {ran:false};
    if(!existsSync(home))return {ran:false};
    const env={...this.childEnv({...instance,auth:"sign-in"},{key:false}),CODEX_HOME:home};
    const result=await runWithInput(command,["logout"],{env,input:"",timeoutMs:30_000}).catch(error=>({ok:false,error:error?.message||String(error)}));
    await rm(join(home,"auth.json"),{force:true}).catch(()=>{});
    this.#codexKeyLogins.delete(home);this.#codexAccounts.clear();
    return {ran:true,ok:Boolean(result?.ok)};
  }
  // The OpenAI key removed or replaced in Trebell: every Codex home of Trebell's own for a key signs out, a listed profile's with its own
  // Codex and one a removed profile left with the default Codex, so no copy of the key, or of the one before, stays in any of them.
  async codexApiKeyLogoutAll(){
    const root=join(trebellHome(this.env),"codex-api-key-homes");let names=[];
    try{names=readdirSync(root,{withFileTypes:true}).filter(entry=>entry.isDirectory()).map(entry=>entry.name)}catch{}
    const listed=new Map(this.instances().filter(item=>item.kind==="codex").map(item=>[resolve(codexApiKeyHome(this.env,item)),item]));
    let ran=0;
    for(const name of names){const home=join(root,name),instance=listed.get(resolve(home))||{...defaultInstance("codex"),id:name};if((await this.codexApiKeyLogout(instance,{home})).ran)ran++}
    return {ran};
  }
  // Why a profile set to an API key cannot run in a WSL or SSH environment (environmentId), or null: Trebell sends no saved key to a
  // host (it would show in the host's process list), and a key the host's shell holds never stands in for it, so there the harness
  // is refused until the person sets it to Sign in, which runs it on its own login there.
  remoteKeyRefusal(instance,environmentId=undefined){
    if(harnessAuthMethod(instance)!==HARNESS_API_KEY||!this.processSpawner(instance,environmentId))return null;
    return harnessRemoteKeyMessage(RUNTIMES[instance.kind]?.name||instance.kind,instance.kind);
  }
  // A home folder as a profile gives it, a leading ~ placed under the home folder (local-home-path placedHomeFolder), as a Codex home's
  // is.
  #placedHome(value){return placedHomeFolder(value,{platform:this.platform})}
  // The environment a harness's processes run with: the baseline, its own non-secret names and the profile's approved names and
  // variables (runtime-environment.mjs), with no credential of any kind (a last guard, whatever a profile saved before), plus, only
  // for a profile set to an API key, its own vendor's key in the variable its CLI reads. key false leaves that key out too (an
  // update or install, which needs none). version: the version of the OpenCode it starts (its status's), which chooses how OpenCode
  // on its API keys leaves its stored sign-ins out.
  childEnv(instance,{key=true,version=null}={}){
    const kind=instance?.kind,env=buildRuntimeEnvironment(kind,{parent:this.env,approved:instance?.approvedEnvironmentKeys,overrides:instance?.environment,platform:this.platform});
    if(kind!=="native")for(const name of Object.keys(env))if(isHarnessCredentialName(name)&&name.toUpperCase()!=="OPENCODE_SERVER_PASSWORD")delete env[name];
    withPlacedHomeFolders(env,{platform:this.platform});
    const keys=key&&kind!=="native"?this.harnessKeys(instance).env:{};
    if(kind==="codex"){
      const layout=planCodexHomes(this.codexHomeConfig(instance));
      if(layout.effectiveHomePath)env.CODEX_HOME=layout.effectiveHomePath;
    }
    if(kind==="claude"&&instance?.homePath)env.CLAUDE_CONFIG_DIR=this.#placedHome(instance.homePath);
    // Meta's launcher would otherwise update Muse Code in the foreground, or start its updater, each time Trebell runs it; a
    // profile's own value wins.
    if(kind==="muse"&&env.MUSE_NO_AUTO_UPDATE==null)env.MUSE_NO_AUTO_UPDATE="1";
    // Antigravity runs in Trebell's home for it, with no Google credential of anyone else's, and the Gemini key only on an API key.
    if(kind==="antigravity")return antigravityEnvironment(env,{home:antigravityHome(this.env),apiKey:keys.GEMINI_API_KEY||null});
    // OpenCode on its API keys runs with none of the sign-ins `opencode auth login` keeps, so only the keys the person chose serve it:
    // OpenCode 1.x on an empty set of them (OPENCODE_AUTH_CONTENT, which it reads in place of the ones in its data home), OpenCode 2.x
    // on a database of Trebell's own for the profile (openCodeApiKeyDatabase), and an OpenCode whose version is not given on both.
    // Trebell never reads the person's sign-ins.
    if(kind==="opencode"&&key&&harnessAuthMethod(instance)===HARNESS_API_KEY){
      const said=String(version||""),line=/(?:^|\s)v?2\./i.test(said)?2:said.trim()?1:null,database=line===1?null:openCodeApiKeyDatabase(this.env,instance);
      if(database)try{mkdirSync(dirname(database),{recursive:true})}catch{}
      return {...env,...keys,...(line===2?{}:{OPENCODE_AUTH_CONTENT:"{}"}),...(database?{OPENCODE_DB:database}:{})};
    }
    return {...env,...keys};
  }
  // The names a harness on a WSL or SSH host gets from the host's own shell: its non-secret names and approved names, never a key or
  // sign-in token, whichever way its profile signs in (a profile on an API key runs on this machine only, remoteKeyRefusal).
  childEnvironmentKeys(instanceOrKind=this.activeInstance()){
    const instance=typeof instanceOrKind==="string"
      ?(this.instances().find(item=>item.id===instanceOrKind)||this.instances().find(item=>item.kind===normalizeAgentRuntime(instanceOrKind))||defaultInstance(normalizeAgentRuntime(instanceOrKind)))
      :instanceOrKind;
    return runtimeEnvironmentKeys(instance?.kind,{approved:instance?.approvedEnvironmentKeys});
  }
  activeEnvironment(environmentId=undefined){
    const id=environmentId===undefined?(this.state?.settings()?.activeEnvironmentId||null):environmentId;
    return id&&this.environments?this.environments.get(id):null;
  }
  runtimeCwd(requested=process.cwd(),environmentId=undefined){
    const profile=this.activeEnvironment(environmentId);return profile&&profile.type!=="local"?(profile.cwd||requested):requested;
  }
  processSpawner(instance,environmentId=undefined){
    const profile=this.activeEnvironment(environmentId);if(!profile||profile.type==="local"||!this.environments)return null;
    const environmentNames=this.childEnvironmentKeys(instance),prelude=remoteRuntimeSetup(instance);
    // options.environment sets explicit variables for this one process (e.g. a restricted harness config); environmentNames only forwards the remote shell's own values.
    return options=>this.environments.spawnArgv(profile.id,{command:this.executable(instance,{environmentId:profile.id}),args:options.args||[],cwd:options.cwd||profile.cwd||null,stdio:options.stdio||["pipe","pipe","pipe"],environmentNames,...(prelude?{prelude}:{}),...(options.environment&&typeof options.environment==="object"?{environment:options.environment}:{})});
  }
  // Runs the instance's own CLI (arguments after the executable) where the instance runs, local or remote, with its approved variables.
  runCli(instance,args=[],{timeoutMs=15_000,cwd=null,environmentId=undefined}={}){return this.#run(instance,args,{timeoutMs,cwd,environmentId})}
  remoteIo(cwd,environmentId=undefined){
    const profile=this.activeEnvironment(environmentId);if(!profile||profile.type==="local"||!this.environments)return null;
    const root=posix.resolve(String(cwd||profile.cwd||"/"));
    const pathFor=value=>{
      const raw=String(value||"");const candidate=posix.resolve(raw.startsWith("/")?raw:posix.join(root,raw));const rel=posix.relative(root,candidate);
      if(rel.startsWith("..")||posix.isAbsolute(rel))throw Object.assign(new Error(`Path is outside the active remote workspace: ${value}`),{code:-32602});
      return candidate;
    };
    // The client's file reads (ACP fs/read_text_file) are its only file work: no harness is offered file writes through it, so it has
    // no writer. A file's bytes as base64 carries them, so a read can tell text from binary data before it serves the file as text.
    return {
      readBytes:async path=>{
        const candidate=pathFor(path);const result=await this.environments.executeArgv(profile.id,{command:"base64",args:[candidate],cwd:"",timeoutMs:30_000});
        if(result.exitCode!==0)throw new Error(result.stderr||`Could not read remote file ${candidate}`);
        return Buffer.from(String(result.stdout||"").replace(/\s+/g,""),"base64");
      },
      spawn:({command,args=[],cwd:spawnCwd=null})=>this.environments.spawnArgv(profile.id,{command,args,cwd:pathFor(spawnCwd||root),stdio:["pipe","pipe","pipe"]}),
      profile,
      root,
    };
  }
  // What a status read of a harness on this machine runs with (its checks, its account and model reads): env with mise offline
  // (MISE_OFFLINE), so a mise shim of a harness mise has not installed fails the read instead of downloading and installing it, at
  // each Settings poll and refresh, and leaving a partial download behind when the read runs out of time. A profile's own
  // MISE_OFFLINE wins. Sessions, Git text, installs and the sign-in terminal keep childEnv, where mise installs as the person's
  // shell would.
  #statusEnv(env){return Object.keys(env).some(name=>name.toUpperCase()==="MISE_OFFLINE")?env:{...env,MISE_OFFLINE:"1"}}
  // What the harness's own short commands on this machine run with (its version and sign-in checks, its model listing, runCli):
  // its status environment (#statusEnv), with Grok's updater off for that one process, so a Settings poll neither opens
  // npm's console windows on Windows nor replaces the Grok binary underneath. Sessions, Git text and the sign-in terminal keep
  // childEnv, and a host's commands run with the host's own variables.
  #probeEnv(instance){const env=this.#statusEnv(this.childEnv(instance));return instance?.kind==="grok"?{...env,GROK_DISABLE_AUTOUPDATER:"1"}:env}
  async #run(instance,args,{timeoutMs=6000,cwd=null,environmentId=undefined}={}){
    const profile=this.activeEnvironment(environmentId);
    if(profile&&profile.type!=="local"&&this.environments){
      const result=await this.environments.executeArgv(profile.id,{command:this.executable(instance,{environmentId:profile.id}),args,cwd:cwd||profile.cwd||"",timeoutMs,environmentNames:this.childEnvironmentKeys(instance)});
      return {ok:result.exitCode===0,code:result.exitCode,error:result.timedOut?"probe timed out":null,stdout:result.stdout||"",stderr:result.stderr||""};
    }
    return this.runFn(this.programHere(instance),args,{env:this.#probeEnv(instance),cwd:cwd||process.cwd(),timeoutMs});
  }
  // One short-lived `codex app-server` per profile answers account/read. Ready answers are reused briefly because the
  // bootstrap payload probes the active profile on every request; concurrent probes share one process.
  #codexAccounts=new Map();
  async #codexAccount(instance,environmentId=undefined){
    const profile=this.activeEnvironment(environmentId),spawner=this.processSpawner(instance,environmentId);
    const command=this.executable(instance,{environmentId}),env=spawner?null:this.#statusEnv(this.childEnv(instance));
    // The answer is about the home it was read in: the profile's CODEX_HOME here, its home setup on a remote host.
    const key=[profile?.id||"local",instance.id,command,spawner?remoteRuntimeSetup(instance):env?.CODEX_HOME||""].join("|"),cached=this.#codexAccounts.get(key);
    if(cached?.pending)return await cached.pending;
    if(cached&&Date.now()-cached.at<CODEX_ACCOUNT_REUSE_MS)return cached.value;
    const spawnAppServer=spawner?args=>spawner({args}):args=>spawn(placedCommand(command,env),args,{env,cwd:process.cwd(),windowsHide:true,stdio:["pipe","pipe","pipe"],detached:this.platform!=="win32"});
    // A local probe runs in the home the profile's app-server runs in (gui-server startAppServer): a shadow home is linked to
    // its shared home first, so Codex reads the profile's config there and never fills the shadow home with folders of its own
    // (its skills) where the shared home's links belong.
    // A profile on an API key is signed in to its own home with the key first (codexApiKeyLogin).
    const home=spawner?Promise.resolve():prepareCodexHome(this.codexHomeConfig(instance)).then(()=>this.codexApiKeyLogin(instance,{command}));
    const timeoutMs=CODEX_ACCOUNT_PROBE_TIMEOUT_MS*this.checkTime(),pending=home.then(()=>readCodexAccount({spawnAppServer,platform:this.platform,timeoutMs})).then(result=>({result}),error=>({error:error?.message||String(error),timedOut:error?.timedOut===true,seconds:timeoutMs/1000}));
    this.#codexAccounts.set(key,{pending});
    const value=await pending;
    if(value.result&&codexAccountStatus(value.result.account).ready)this.#codexAccounts.set(key,{at:Date.now(),value});else this.#codexAccounts.delete(key);
    return value;
  }
  // An install's own commands (npm, a harness's updater) where the profile runs: here with env (Trebell's own by default), through
  // the manager's runner as its CLI checks go.
  async #runCommand(command,args,{timeoutMs=120000,cwd=null,environmentId=undefined,env=null,keep=undefined}={}){
    const profile=this.activeEnvironment(environmentId);
    if(profile&&profile.type!=="local"&&this.environments){
      const result=await this.environments.executeArgv(profile.id,{command,args,cwd:cwd||profile.cwd||"",timeoutMs,maxOutput:4*1024*1024});
      return {ok:result.exitCode===0,code:result.exitCode,error:result.timedOut?"command timed out":null,stdout:result.stdout||"",stderr:result.stderr||""};
    }
    return this.runFn(command,args,{env:env||installEnvironment(this.env),cwd:cwd||process.cwd(),timeoutMs,...(keep?{keep}:{})});
  }
  installable(kind){
    const runtime=normalizeAgentRuntime(kind);const packageName=INSTALLABLE_PACKAGES[runtime]||null;
    if(runtime==="antigravity")return {runtime,managed:"acp-registry"};
    return packageName?{runtime,packageName}:null;
  }
  authCommand(instanceOrKind,{action="login",environmentId=undefined}={}){
    const instance=typeof instanceOrKind==="string"
      ?(this.instances().find(item=>item.id===instanceOrKind)||this.instances().find(item=>item.kind===normalizeAgentRuntime(instanceOrKind))||defaultInstance(normalizeAgentRuntime(instanceOrKind)))
      :instanceOrKind;
    if(action!=="login"&&action!=="logout")throw new Error("Unsupported runtime authentication action");
    if(instance.kind==="opencode"&&instance.serverUrl)throw new Error("This OpenCode profile uses an external server. Authenticate providers on that server instead.");
    const args=ACCOUNT_COMMANDS[instance.kind]?.[action];
    if(!args)throw new Error((RUNTIMES[instance.kind]?.name||instance.kind)+" does not expose an interactive Trebell sign-in command.");
    // Codex signs in into its profile's home: one under a user this machine does not have is refused before the sign-in writes
    // anywhere (on an SSH or WSL host the home is the host's to expand, and the sign-in terminal runs prelude first to set it up).
    const profile=this.activeEnvironment(environmentId),remote=Boolean(profile&&profile.type!=="local");
    if(instance.kind==="muse"&&remote)throw new Error(MUSE_LOCAL_ONLY);
    if(instance.kind==="codex"&&!remote){
      const layout=planCodexHomes({homePath:instance.homePath,shadowHomePath:instance.shadowHomePath,defaultHome:this.codexDefaultHome(instance)});
      if(layout.error)throw new Error(layout.error);
    }
    const prelude=remote?remoteRuntimeSetup(instance):"";
    return {runtime:instance.kind,instanceId:instance.id,name:RUNTIMES[instance.kind]?.name||instance.kind,command:this.executable(instance,{environmentId}),args,...(prelude?{prelude}:{})};
  }
  // Where the sign-in of a profile is kept, as what tells it from another profile's: Codex and Claude Code keep it in a folder that a profile can
  // name, a server of the person's own has its own, and any other harness has one for the whole computer.
  #signInPlace(instance){
    if(instance.kind==="codex")return planCodexHomes({...this.codexHomeConfig({...instance,auth:null})}).effectiveHomePath??resolve(this.codexDefaultHome(instance));
    if(instance.kind==="claude")return resolve(this.childEnv(instance,{key:false}).CLAUDE_CONFIG_DIR||join(homedir(),".claude"));
    return instance.kind==="opencode"?String(instance.serverUrl||""):"";
  }
  /** The profiles that run on the same sign-in as this one, itself included. One on an API key runs on none. */
  onSameSignIn(instance){
    const place=this.#signInPlace(instance);
    return this.instances().filter(item=>item.kind===instance.kind&&(item.id===instance.id||harnessAuthMethod(item)!==HARNESS_API_KEY&&this.#signInPlace(item)===place));
  }
  // Whether that sign-in is the one the harness's program has in a terminal too. Antigravity keeps its own in Trebell Code's folder.
  #signedInEverywhere(instance){return instance.kind!=="antigravity"&&(instance.kind==="opencode"?!instance.serverUrl:this.#signInPlace(instance)===this.#signInPlace(defaultInstance(instance.kind)))}
  /** The harness's own command to sign in, as a person types it in a terminal, in PowerShell on Windows, with the profile's own folder. null where it has none. */
  signInCommand(instance){
    const {kind}=instance,args=ACCOUNT_COMMANDS[kind]?.login;if(!args||instance.serverUrl||harnessAuthMethod(instance)===HARNESS_API_KEY||this.folderTrouble(instance))return null;
    const windows=this.platform==="win32",quoted=word=>windows?`'${word.replaceAll("'","''")}'`:`'${word.replaceAll("'","'\\''")}'`,binary=this.#namedBinary(instance);
    const variable={codex:"CODEX_HOME",claude:"CLAUDE_CONFIG_DIR"}[kind],folder=variable&&!this.#signedInEverywhere(instance)?quoted(this.#signInPlace(instance)):null;
    return `${folder?windows?`$env:${variable}=${folder}; `:`${variable}=${folder} `:""}${binary?`${windows?"& ":""}${quoted(binary)}`:RUNTIMES[kind].command} ${args.join(" ")}`;
  }
  /** Why a folder of a profile cannot be one of this computer (a user it does not have), or null. */
  folderTrouble(instance){return [instance.homePath,instance.shadowHomePath].map(path=>path?localHomePath(path,{platform:this.platform}).error:null).find(Boolean)??null}
  /** What starts a short app-server of a Codex profile here, in its own folder, which is made ready first (codex-account-probe.mjs). */
  async codexServer(instance){
    const command=this.programHere(instance),env=this.childEnv(instance,{key:false});await prepareCodexHome(this.codexHomeConfig(instance));
    return {platform:this.platform,timeoutMs:CODEX_ACCOUNT_PROBE_TIMEOUT_MS*this.checkTime(),spawnAppServer:args=>spawn(command,args,{env,cwd:process.cwd(),windowsHide:true,stdio:["pipe","pipe","pipe"],detached:this.platform!=="win32"})};
  }
  /** What starts a server of an OpenCode profile here for its providers, or names the profile's own (opencode-providers.mjs). */
  async openCodeServer(instance){
    const version=this.#judged("opencode",await this.versionHere(instance,null))?.version??null;
    return {version,command:this.programHere(instance),cwd:process.cwd(),env:this.childEnv(instance,{version}),serverUrl:instance.serverUrl||null,slower:this.checkTime()};
  }
  // One install or update of a harness runs at a time: a second one asked for meanwhile (from Settings opened again, or another
  // window) is refused, as two npm installs of one package at once can leave it half replaced. The refusal names the install that
  // runs (code, installId). Each install has an id (the window that asks gives it), and the harness list names the installs on their
  // way and how the last one of each harness ended (installs()), so a window that did not start one (another tab, or the window
  // reloaded, which forgets the install it started) says Installing… on its row and can wait for its answer (waitForInstall).
  #installing=new Map();#installEnded=new Map();
  // What install() takes: a harness Trebell installs, and Grok Build and Muse Code, which it only updates (with `grok update`, and
  // through Meta's launcher).
  #installTarget(kind){const runtime=normalizeAgentRuntime(kind);return this.installable(runtime)||(runtime==="grok"||runtime==="muse"?{runtime,updateOnly:true}:null)}
  // instanceId: the profile whose binary an update is for (the row's), else the harness's default profile.
  async install(kind,{environmentId=undefined,id=null,instanceId=null}={}){
    const target=this.#installTarget(kind);const normalized=normalizeAgentRuntime(kind);
    if(!target)throw new Error((RUNTIMES[normalized]?.name||String(kind||"Harness"))+" is not installable from Trebell Code");
    const running=this.#installing.get(target.runtime);
    if(running){
      const error=new Error((RUNTIMES[target.runtime]?.name||target.runtime)+" is already being installed or updated. Wait for it to finish first.");
      error.code="install-running";error.installId=running.id;throw error;
    }
    return await this.#closed(target.runtime,id,()=>this.#install(target,environmentId,instanceId));
  }
  // Runs a change of this harness's program while no start of it gets through (harnessStart). One that gives null changed nothing and is not told of.
  async #closed(runtime,id,run){
    const entry={id:String(id||"")||randomUUID(),startedAt:Date.now(),done:null};
    entry.done=run();this.#installing.set(runtime,entry);
    try{
      const value=await entry.done;if(value!==null)this.#installEnded.set(runtime,{id:entry.id,ok:true,error:null,endedAt:Date.now()});return value;
    }catch(error){
      this.#installEnded.set(runtime,{id:entry.id,ok:false,error:String(error?.message||error),endedAt:Date.now()});throw error;
    }finally{this.#installing.delete(runtime)}
  }
  /**
   * install() for a job (harness-jobs.mjs): the program one profile of this computer runs, with each step told to act, which can end it while nothing
   * was changed yet. version: the release to put in place, else the newest. quiet: where a program that runs cannot be replaced (Windows), done(act)
   * waits until no thread works in it and free() closes the rest once no start gets through, and says whether nothing works in it then.
   */
  async installFor(instance,{version=null,act,quiet=null}){
    const {kind}=instance;
    if(kind==="antigravity")return await this.#installAntigravity(instance,{act,swap:run=>this.#whenFree(kind,{act,quiet},()=>{act.stoppable(false);return run()})});
    return await this.#whenFree(kind,{act,quiet},()=>this.#install({runtime:kind},null,instance.id,{act,version}));
  }
  /** Takes away the copy of a harness that Trebell Code downloaded itself, for a job. */
  async removeCopy(instance,{act,quiet=null}){
    if(instance.kind!=="antigravity")throw new Error(`Trebell Code keeps no copy of ${RUNTIMES[instance.kind].name} of its own.`);
    await this.#whenFree(instance.kind,{act,quiet},async()=>{act.stoppable(false);act.step("Removing");await removeAntigravityCopy({env:this.env,platform:this.platform});return {}});
    return await this.probe(instance,{environmentId:null,fresh:true,refresh:true});
  }
  async #whenFree(runtime,{act,quiet},run){
    // Nothing is changed yet, so what waits here can be cancelled.
    act.stoppable(true);
    for(;;){
      if(this.#installing.has(runtime))await act.wait(`Waiting for ${RUNTIMES[runtime].name}`,this.untilInstalled(runtime));
      await quiet?.done(act);act.signal.throwIfAborted();
      // A classic window can have started one of its own meanwhile.
      if(this.#installing.has(runtime))continue;
      const done=await this.#closed(runtime,null,async()=>{
        await this.#startsEnded(runtime);act.signal.throwIfAborted();
        return !quiet||await quiet.free()?{value:await run()}:null;
      });
      if(done)return done.value;
    }
  }
  // The installs on their way ({runtime,id,startedAt}) and how the last one of each harness ended ({runtime,id,ok,error,endedAt}).
  installs(){
    return {running:[...this.#installing].map(([runtime,{id,startedAt}])=>({runtime,id,startedAt})),ended:[...this.#installEnded].map(([runtime,ended])=>({runtime,...ended}))};
  }
  // The answer of the install of this harness on its way, as install() gives it (a failure rejects with its error), or null when none runs. A job's
  // (installFor) gives null when it changed nothing yet, as a turn began before it could.
  waitForInstall(kind){
    const runtime=this.#installTarget(kind)?.runtime,done=runtime?this.#installing.get(runtime)?.done:null;
    if(!done)return null;
    // Some only ask whether one runs. Its failure is nobody's to catch then, and would end the server.
    const answer=done.then(value=>value&&"value" in value?value.value:value);answer.catch(()=>{});return answer;
  }
  // A harness's binary is never started while an install or update of that harness replaces it, nor replaced while a start of it is
  // on its way: on Windows an update cannot replace a binary a starting process holds open (the update fails), and a start in the
  // middle of an update runs a half-replaced binary or none (the chat fails). Every start of a harness's binary for work (a chat's
  // session, Git text, Codex's app-server) waits for an install of that harness on its way to end, however it ends, then counts as
  // started until release() (harnessStart); an install waits for the starts counted before it to end (#startsEnded). Status checks
  // are not starts: the install's own checks read the binary.
  #starts=new Map();
  // Waits for the install of this harness on its way, and any that begins meanwhile, to end, whatever their answers.
  async untilInstalled(kind){
    const runtime=this.#installTarget(kind)?.runtime;if(!runtime)return;
    for(let running=this.#installing.get(runtime);running;running=this.#installing.get(runtime))await running.done.catch(()=>{});
  }
  // The starts not yet released, each by its release(), with the harness it is a start of.
  #held=new WeakMap();
  // A start of a harness's binary for work: resolves once no install of it runs, with release(), which ends the start (more calls
  // do nothing). within: the release() of a start of the same harness that the caller still holds and that this start is part of, as
  // Codex's Git text starts its own app-server inside its start. Such a start does not wait: an install that began since waits for
  // the start it is part of, which ends only after this one, so waiting here would hold both until the install gave up waiting.
  async harnessStart(kind,{within=null}={}){
    const runtime=this.#installTarget(kind)?.runtime;if(!runtime)return ()=>{};
    if(this.#held.get(within)!==runtime)await this.untilInstalled(runtime);
    const entry=this.#starts.get(runtime)||{count:0,ended:null,end:null};entry.count++;this.#starts.set(runtime,entry);
    let released=false;
    const release=()=>{
      if(released)return;released=true;this.#held.delete(release);
      if(--entry.count>0)return;
      if(this.#starts.get(runtime)===entry)this.#starts.delete(runtime);
      entry.end?.();
    };
    this.#held.set(release,runtime);
    return release;
  }
  // Resolves once the starts of this harness on their way have ended, or after START_WAIT_MS: a start (a Git text, a session that
  // does not answer) is bounded by its own limits, and this one keeps an update from waiting on one that never ends.
  async #startsEnded(runtime){
    const entry=this.#starts.get(runtime);if(!entry?.count)return;
    entry.ended||=new Promise(resolve=>{entry.end=resolve});
    let timer=null;await Promise.race([entry.ended,new Promise(resolve=>{timer=setTimeout(resolve,START_WAIT_MS)})]);clearTimeout(timer);
  }
  async #installAntigravity(instance,{act=null,swap}={}){
    // The new runtime's start check launches it with the profile's own environment, as its sessions are (its home and key aside).
    const installed=await installAntigravityRuntime({env:this.env,fetchImpl:this.fetchImpl,platform:this.platform,arch:this.arch,launchEnv:this.childEnv(instance,{key:false}),act,swap});
    const status=await this.probe(instance,{environmentId:null,fresh:true,refresh:true});
    return {ok:true,runtime:"antigravity",managed:"acp-registry",targetVersion:installed.version,status};
  }
  // act, version: a job's (installFor). Its plan is the new UI's (installPlan, next).
  async #install(target,environmentId,instanceId=null,{act=null,version=null}={}){
    if(!act)await this.#startsEnded(target.runtime);
    if(target.runtime==="antigravity"){
      if(this.activeEnvironment(environmentId))throw new Error("Trebell Code installs Antigravity on this computer only. Choose Local machine in Environments to install it.");
      return await this.#installAntigravity(this.instances().find(item=>item.kind==="antigravity"&&item.id==="antigravity-default")||defaultInstance("antigravity"));
    }
    const plan=await this.installPlan(target.runtime,{environmentId,instanceId,next:Boolean(act),version}),def=RUNTIMES[target.runtime];
    const result={runtime:target.runtime,packageName:plan.packageName,method:plan.method,targetVersion:plan.targetVersion,...(plan.compatibility?{compatibility:plan.compatibility}:{})};
    if(!version&&plan.installedVersion&&plan.targetVersion&&releaseOrder(target.runtime,plan.installedVersion,plan.targetVersion)>=0)return {ok:true,...result,status:await this.probe(plan.instance,{environmentId,fresh:true,refresh:true}),version:plan.installedVersion,output:`${def.name} ${plan.installedVersion} is already the newest ${target.runtime==="opencode"?`OpenCode ${parsedSemver(plan.installedVersion).major}.x`:def.name} release.`};
    // An updater can download a few hundred MB (Claude Code's native binary): 300 MB at 5 Mbit/s takes 8 minutes, so it gets 10.
    // Meta's launcher downloads the whole muse-bin before it answers, bounding each request of its own, so it gets half an hour.
    const minutes=target.runtime==="muse"?30:10,tool=plan.tool||"npm";
    act?.stoppable(false);act?.step(`${plan.installedVersion?"Updating":"Installing"} with ${tool}`);
    let ran=await this.#runCommand(plan.command,plan.args,{timeoutMs:minutes*60_000,environmentId,env:plan.env||null});
    // Meta's installer puts its launcher in place, and that fetches Muse Code as it runs with its update on.
    if(ran.ok&&plan.method==="installer")ran=await this.#fetchMuse(plan.instance,minutes);
    if(!ran.ok){
      if(plan.nothingNewer!==undefined&&ran.code>>>0===plan.nothingNewer)throw this.#nothingNewer(plan,def);
      // An updater stopped when its time ran out is said as such (Meta's launcher then leaves its staging file in its folder).
      if(ran.error==="probe timed out"||ran.error==="command timed out")throw new InstallFailure("too-long",`The ${plan.installedVersion?"update":"install"} did not finish within ${minutes} minutes, so Trebell Code stopped it.${target.runtime==="muse"&&plan.binary?` Meta's launcher may have left a partial download (a .muse-update file) in ${dirname(plan.binary)}, which can be deleted.`:""}`,{facts:{minutes}});
      throw toolFailure(tool,ran,(ran.stderr||ran.stdout||ran.error||(`Could not ${plan.installedVersion?"update":"install"} ${def.name}`)).trim().slice(-2000));
    }
    act?.step("Checking that it starts");
    // A first install can have made the folder its program is in.
    if(act&&!plan.installedVersion)await this.#readPathAgain();
    // The binary this profile runs must start and report what was installed, a pinned version or, after the harness's own updater,
    // another version than before: an update that left it where it was is said, not shown as ready.
    const status=await this.probe(plan.instance,{environmentId,fresh:true,refresh:true}),running=target.runtime==="muse"?parseMuseVersion(status.version):parsedSemver(status.version)?.raw||null;
    const where=status.binary||plan.binary||def.command,named=plan.targetVersion&&plan.pinned?`${def.name} ${plan.targetVersion}`:def.name;
    if(!status.installed||!running){const said=String(status.message||"no answer").trim();throw new InstallFailure("did-not-start",`${named} was installed, but the ${def.name} this profile runs (${where}) did not start: ${/[.!?…]$/.test(said)?said:said+"."}`,{said:act&&this.knownStatus(plan.instance).said||said})}
    const moved={facts:{version:running,path:where}};
    if(plan.pinned&&plan.targetVersion&&running!==plan.targetVersion)throw new InstallFailure("unmoved",`${named} was installed, but the ${def.name} this profile runs (${where}) still reports ${running}.`,moved);
    if(!plan.pinned&&plan.installedVersion&&running===plan.installedVersion&&plan.takesNewest)throw this.#nothingNewer(plan,def);
    if(!plan.pinned&&plan.installedVersion&&running===plan.installedVersion)throw new InstallFailure("unmoved",`\`${[String(plan.command).split(/[\\/]/).pop(),...plan.args].join(" ")}\` finished, but the ${def.name} this profile runs (${where}) still reports ${running}.`,moved);
    return {ok:true,...result,status,version:running,output:(ran.stdout||ran.stderr||"").trim().slice(-2000)};
  }
  // WinGet, Homebrew or mise had nothing newer than what is there while its maker has: Update comes back with the maker's next release.
  #nothingNewer(plan,def){
    this.#updates.hadNothing(plan.instance,plan.installedVersion,plan.targetVersion);
    return new InstallFailure("tool-behind",`${plan.tool} has no newer version of ${def.name} yet.`,{facts:{tool:plan.tool}});
  }
  // The profile an install or update is for: the one asked for, else the harness's default profile.
  #installInstance(kind,instanceId=null){
    const instances=this.instances();
    return instances.find(item=>item.kind===kind&&instanceId&&item.id===instanceId)||instances.find(item=>item.kind===kind&&item.id===kind+"-default")||instances.find(item=>item.kind===kind)||defaultInstance(kind);
  }
  async #npmReady(environmentId){
    const asked=()=>this.#runCommand("npm",["--version"],{timeoutMs:8000,environmentId});let npm=await asked();
    // Node.js can have been put here since Trebell Code started.
    if(!npm.ok&&(await this.#readPathAgain())?.length)npm=await asked();
    if(!npm.ok)throw new InstallFailure("no-npm","npm is required to install this harness in the selected environment. Install Node.js/npm there first.");
  }
  // The newest release npm installs where it runs (`npm view`), in range when one is given.
  async #npmRelease(packageName,{environmentId,range=null}){
    const viewed=await this.#runCommand("npm",["view",range?`${packageName}@${range}`:packageName,"version","--json"],{timeoutMs:20_000,environmentId});
    if(!viewed.ok)throw toolFailure("npm",viewed,(viewed.stderr||viewed.stdout||"Could not determine the compatible runtime version").trim().slice(-1000));
    return newestListed(viewed.stdout);
  }
  // What installing or updating a harness runs, decided without changing anything. One that is not
  // there gets its npm package (OpenCode the newest supported 1.x). One that is updates through what installed the binary the profile
  // runs (harnessInstallOwner): npm into its own prefix, or its own updater, to the newest release of its own line (an OpenCode 1.x
  // stays 1.x and a 2.x 2.x, the newest below 3.0.0). An install no updater is proven for, a version Trebell cannot read, a host's
  // OpenCode 2.x and a host's Grok Build are refused, saying how to update them. An SSH or WSL host's harness is npm's there.
  // next: a job's plan, which has what the new UI adds (HARNESS-INSTALL-01): a first Grok Build from npm and a first Muse Code from Meta's own
  // installer, or from the launcher it left behind. version: the release to install in place of the newest. tool: what runs, by its name.
  async installPlan(kind,{environmentId=undefined,instanceId=null,next=false,version=null}={}){
    const runtime=normalizeAgentRuntime(kind),def=RUNTIMES[runtime],instance=this.#installInstance(runtime,instanceId),remote=Boolean(this.processSpawner(instance,environmentId));
    if(runtime==="muse"&&remote)throw new Error(MUSE_LOCAL_ONLY);
    const checked=await this.#run(instance,["--version"],{timeoutMs:versionCheckTimeoutMs(runtime),environmentId});
    // A check that did not answer for any reason but a command that is not there says nothing of which install is there: planned as
    // if none were, the update would put a separate copy beside it (an OpenCode 1.x beside a 2.x), which the next start prefers.
    const failure=checked.ok?null:versionCheckFailure(checked),said=(checked.stdout||checked.stderr||"").trim().split(/\r?\n/)[0]||"",installed=checked.ok?(runtime==="muse"?parseMuseVersion(said):parsedSemver(said)?.raw||null):null;
    // One in the npm prefix that holds it whose install never finished (F1's placeholder: unfinishedInstall) is installed there again,
    // at the version npm recorded there (never another release) and its install script allowed; any other failed check says nothing
    // of the install.
    const broken=!remote&&unfinishedInstall(runtime,checked)?this.#installOwner(instance,null):null;
    const recorded=broken?.method==="npm"?npmRecordedVersion(broken.prefix,npmPackageFor(runtime,null),{platform:this.platform}):null;
    if(recorded){
      const packageName=npmPackageFor(runtime,null),args=npmInstallArgs(packageName,recorded,broken.prefix);await this.#npmReady(environmentId);
      return {instance,method:"npm",binary:broken.real,installedVersion:null,targetVersion:recorded,packageName,pinned:true,command:"npm",args,shown:shownCommand("npm",args,this.platform)};
    }
    if(next&&runtime==="muse"&&failure==="exit"&&MUSE_UNFINISHED_INSTALL.test(stripAnsi(`${checked.stderr||""}\n${checked.stdout||""}`))&&this.#museLauncher(instance).updates)return this.#museUpdatePlan(instance,null);
    if((failure&&failure!=="missing")||(checked.ok&&!installed)){
      const reason=failure==="spawn"?runtimeProbeFailure(def,checked):failure==="timeout"?`\`${def.command} --version\` did not answer within ${versionCheckTimeoutMs(runtime)/1000} seconds.`:failure?`\`${def.command} --version\` ${versionCheckEnded(checked)}`:`\`${def.command} --version\` printed no version: ${said.slice(0,200)}`;
      throw new Error(`Trebell Code could not read the version of the ${def.name} it would update: ${/[.!?…]$/.test(reason)?reason:reason+"."} Nothing was installed.`);
    }
    if(!installed){
      if(next&&runtime==="muse")return {instance,method:"installer",binary:null,installedVersion:null,targetVersion:null,packageName:null,pinned:false,...museInstaller(this.platform),tool:"Meta's installer",shown:museInstallCommand(this.platform)};
      const packageName=next?npmPackageFor(runtime,null):INSTALLABLE_PACKAGES[runtime];
      if(!packageName)throw new Error(`${def.name} is not installed, and Trebell Code only updates it: install it, then refresh.`);
      await this.#npmReady(environmentId);
      let targetVersion=version,compatibility=null;
      if(runtime==="opencode"){targetVersion??=await this.#npmRelease(packageName,{environmentId});compatibility=openCodeReleaseToPin(targetVersion)}
      const args=npmInstallArgs(packageName,targetVersion);
      return {instance,method:"npm",binary:null,installedVersion:null,targetVersion,packageName,...(compatibility?{compatibility}:{}),pinned:Boolean(targetVersion),command:"npm",args,shown:shownCommand("npm",args,remote?"linux":this.platform)};
    }
    if(runtime==="muse")return this.#museUpdatePlan(instance,installed);
    if(next)return await this.#nextPlan(instance,installed,version);
    const packageName=npmPackageFor(runtime,installed),line=parsedSemver(installed).major;
    if(remote&&runtime==="opencode"&&line===2)throw new Error(`This OpenCode is ${installed}. Trebell Code supports OpenCode 2.x but will not replace it with the separate OpenCode 1.x npm package. Update this 2.x install with opencode upgrade or the package manager that installed it.`);
    if(remote&&runtime==="grok")throw new Error("Trebell Code updates Grok Build only on this machine: update the one in the selected environment the way you installed it. Nothing was installed.");
    const owner=remote?{method:"npm",prefix:null,binary:null,real:null}:this.#installOwner(instance,installed);
    if(owner.method==="manual")throw new Error(manualUpdateRefusal({name:def.name,binary:owner.real||def.command,by:owner.by,command:owner.command}));
    const holder=owner.method==="npm"&&owner.prefix&&runtime==="opencode"?openCodeCommandHolder(owner.prefix,{platform:this.platform,packageName}):null;
    if(holder)throw new Error(openCodeHolderRefusal(owner.prefix,holder,packageName,line,this.platform));
    let targetVersion;
    if(owner.method==="npm"){await this.#npmReady(environmentId);targetVersion=version??await this.#npmRelease(packageName,{environmentId,range:packageName==="@opencode/cli"?supportedLineRange("opencode",2):null})}
    else{
      const release=this.#updaterRead(instance,packageName,line);targetVersion=await this.#latestRelease(release.key,{fresh:true,read:release.read});
      if(!targetVersion)throw new Error(`Trebell Code could not read the newest ${def.name} release from ${release.from}. Nothing was installed.`);
    }
    let compatibility=null;
    if(runtime==="opencode"){
      compatibility=openCodeReleaseToPin(targetVersion);
      if(parsedSemver(targetVersion).major!==line)throw new Error(`The newest OpenCode release, ${targetVersion}, is not an OpenCode ${line}.x like the one this profile runs (${installed}), and Trebell Code updates an OpenCode only within its own line (2.x converts OpenCode's shared database in place). Nothing was installed.`);
    }
    // The harness's own updater runs as the profile runs it, Codex's with CODEX_HOME at the shared home whose standalone tree it keeps.
    const step=owner.method==="npm"?{command:"npm",args:npmInstallArgs(packageName,targetVersion,owner.prefix),pinned:true}
      :{command:owner.binary,args:runtime==="opencode"?["upgrade",targetVersion]:owner.args,env:{...this.childEnv(instance,{key:false}),...(owner.env||{})},pinned:runtime==="opencode",tool:def.name};
    return {instance,method:owner.method,binary:owner.real,installedVersion:installed,targetVersion,packageName,...(compatibility?{compatibility}:{}),...step,shown:shownCommand(step.command,step.args,remote?"linux":this.platform)};
  }
  // A job's update of what npm, another tool or the harness's own updater keeps (harness-updates.mjs), read again now.
  async #nextPlan(instance,installed,version){
    const def=RUNTIMES[instance.kind];if(this.#installOwner(instance,installed).method==="npm")await this.#npmReady(null);
    const {latest,by,binary,command,step}=await this.#updates.find(instance,installed,{fresh:true,version});
    if(!latest)return {instance,method:by,binary,installedVersion:installed,targetVersion:installed,packageName:null,pinned:false};
    if(!step)throw new Error(manualUpdateRefusal({name:def.name,binary:binary||def.command,command}));
    if(step.here===false)throw new Error(`Trebell Code cannot find ${step.tool}, which installed this ${def.name}. Nothing was installed.`);
    const own=by==="own"?{env:{...this.childEnv(instance,{key:false}),...(step.env||{})}}:{};
    return {instance,method:by,binary,installedVersion:installed,targetVersion:latest,packageName:npmPackageFor(instance.kind,latest),...step,...own,tool:step.tool??this.toolName(instance.kind,by),shown:command};
  }
  // Muse Code's update, from installed, the version the profile's Muse Code answered: Meta's launcher, run with its
  // update on, synchronous and due, installs the newest release of its channel (read again now) before it answers --version, and the
  // version must then have moved. A Muse Code that Meta's launcher does not run is the person's to update.
  async #museUpdatePlan(instance,installed){
    const launcher=this.#museLauncher(instance),env=this.childEnv(instance,{key:false}),channel=museChannel(env);
    if(!launcher.updates)throw new Error(museUpdateRefusal(launcher.real||RUNTIMES.muse.command));
    if(!PUBLISHED_MUSE_CHANNELS.includes(channel))throw new Error(`This Muse Code runs on the channel ${channel} (MUSE_CHANNEL), which Meta does not publish: Meta's launcher runs only on muse-stable or muse-canary. Nothing was installed.`);
    const targetVersion=await this.#latestRelease(museChannelUrl(channel),{fresh:true,read:()=>latestMuseRelease(this.fetchImpl,channel)});
    if(!targetVersion)throw new Error(`Trebell Code could not read the newest Muse Code release from ${museChannelUrl(channel)}. Nothing was installed.`);
    return {instance,method:"launcher",binary:launcher.real,installedVersion:installed,targetVersion,packageName:null,pinned:false,command:launcher.binary,args:["--version"],env:museUpdateEnvironment(env),tool:"Meta's launcher",shown:museUpdateText(launcher.binary,env,this.platform)};
  }
  // What Meta's installer put in place runs once with its update on, which fetches the newest Muse Code.
  async #fetchMuse(instance,minutes){
    const {binary}=this.#museLauncher(instance);
    if(!binary)throw new InstallFailure("did-not-start","Meta's installer ended, but Trebell Code cannot find the Muse Code it put in place.");
    return await this.#runCommand(binary,["--version"],{timeoutMs:minutes*60_000,environmentId:null,env:museUpdateEnvironment(this.childEnv(instance,{key:false}))});
  }
  // The Muse Code a local profile runs (the file it names, else the one Trebell starts, else muse on PATH), its real path, and whether
  // it is Meta's launcher, which updates it (isMuseLauncher).
  #museLauncher(instance){
    const found=commandOnPath(this.#namedBinary(instance)||this.programHere(instance)||RUNTIMES.muse.command,{env:this.childEnv(instance),platform:this.platform});
    if(!found)return {binary:null,real:null,updates:false};
    let real=found;try{real=(this.platform==="win32"?realpathSync.native:realpathSync)(found)}catch{}
    return {binary:found,real,updates:isMuseLauncher(real,{platform:this.platform})};
  }
  // What Settings says of a newer Muse Code release, as #updateAdvisory says it of the others: the newest
  // release of the profile's channel beside the version it runs, an update that Meta's launcher runs, or how to update one it does not.
  async #museUpdateAdvisory(instance,status,{waitMs=null,maxAge}={}){
    if(!status?.installed||this.processSpawner(instance))return null;
    const current=parseMuseVersion(status.version),env=this.childEnv(instance),channel=museChannel(env);
    const latest=current?await this.#latestRelease(museChannelUrl(channel),{wait:waitMs!=null,waitMs,maxAge,read:()=>latestMuseRelease(this.fetchImpl,channel)}):null;
    const newer=Boolean(latest&&museVersionOrder(current,latest)<0),launcher=this.#museLauncher(instance);
    const advisory={current,latest,newer,canUpdate:false,command:null,binary:launcher.real,message:null};
    if(!current)return advisory;
    if(!launcher.updates)return {...advisory,message:newer?manualUpdateText({name:RUNTIMES.muse.name,latest,binary:launcher.real||RUNTIMES.muse.command}):null};
    return {...advisory,canUpdate:true,command:museUpdateText(launcher.binary,env,this.platform)};
  }
  // OpenCode's own plan, as installPlan gives it for the OpenCode default profile.
  openCodeInstallPlan({environmentId=undefined}={}){return this.installPlan("opencode",{environmentId})}
  // Who installed the binary a local profile runs (harnessInstallOwner), with what it runs as (binary) and its real path (real), or
  // no one when no such file is there.
  #installOwner(instance,version){
    const env=this.childEnv(instance),configured=this.#namedBinary(instance);
    // The file the profile names, else the one Trebell starts (a known install folder, Codex's lookup), else the command on PATH.
    const found=commandOnPath(configured||this.programHere(instance)||RUNTIMES[instance.kind]?.command,{env,platform:this.platform});
    if(!found)return {method:"manual",by:null,command:null,found:null,binary:null,real:null};
    // Windows' own reading of the real path also gives the file's name as it is spelled (PATH's lookup spells it as PATHEXT does).
    const binary=resolveWindowsCommandShim(found,{platform:this.platform,env:this.env});let real=binary;try{real=(this.platform==="win32"?realpathSync.native:realpathSync)(binary)}catch{}
    const user=String(this.env.USERPROFILE||this.env.HOME||"").trim()||homedir();
    const codexHome=instance.kind==="codex"?planCodexHomes({homePath:instance.homePath,shadowHomePath:instance.shadowHomePath,defaultHome:this.codexDefaultHome(instance)}).sharedHomePath:null;
    const grokHome=instance.kind==="grok"?String(env.GROK_HOME||"").trim()||join(user,".grok"):null;
    return {...harnessInstallOwner(instance.kind,{paths:{found,binary,real},packageName:npmPackageFor(instance.kind,version),command:RUNTIMES[instance.kind].command,platform:this.platform,env:this.env,codexHome,grokHome}),found,binary,real};
  }
  // What the new UI offers for a program that npm, another tool or the harness's own updater keeps (harness-updates.mjs), with this manager's reads.
  get #updates(){
    return this.#offers??=createHarnessUpdates({platform:this.platform,env:this.env,now:this.now,nameOf:kind=>this.nameOf(kind),releases:this.releases,
      packageOf:npmPackageFor,ownerOf:(instance,version)=>this.#installOwner(instance,version),newest:(instance,version,owner)=>this.#releaseRead(instance,version,owner),
      kept:(key,{fresh=false,waitMs=null,...limits})=>this.#latestRelease(key,{...limits,fresh,waitMs,wait:fresh||waitMs!==null}),
      run:async(command,args,options)=>{const ran=await this.#runCommand(command,args,{timeoutMs:20_000,environmentId:null,...options});return ran.ok?ran:{...ran,failure:toolFailure(command,ran,(ran.stderr||ran.stdout||ran.error||`${command} did not answer`).trim().slice(-1000))}},
      outOf:async packageName=>Object.fromEntries((await registryReleases(this.fetchImpl,packageName)??[]).map(version=>[version,null])),
      present:command=>Boolean(commandOnPath(command,{env:this.env,platform:this.platform})),held:(kind,prefix,packageName)=>kind==="opencode"&&Boolean(prefix)&&openCodeCommandHolder(prefix,{platform:this.platform,packageName})!==null});
  }
  #offers=null;
  #releases=new Map();
  // The newest release kept under key: npm's registry's for a package, or the one read gives (npm's own answer, Muse Code's
  // channel, kept by its URL), kept two hours once read and two minutes when it could not be read (Trebell's own: an update notice
  // needs no fresher answer, and a read that failed, most often on a dropped connection, is tried again soon); reads at once share
  // one. maxAge: how old a kept one may be instead, for a look nobody asked for (#learnUpdate). wait:false
  // answers from what is kept and reads nothing; waitMs waits for a read
  // on its way only that long after it began, then answers what was kept before while the read goes on for the next answer.
  async #latestRelease(key,{wait=true,fresh=false,waitMs=null,maxAge,read=()=>registryRelease(this.fetchImpl,key)}={}){
    const kept=this.#releases.get(key);
    const waited=entry=>{
      if(waitMs==null)return entry.pending;
      let timer=null;const left=Math.max(0,entry.started+waitMs-Date.now());
      return Promise.race([entry.pending,new Promise(resolve=>{timer=setTimeout(()=>resolve(entry.version),left)})]).finally(()=>clearTimeout(timer));
    };
    if(!fresh&&kept?.pending)return wait?await waited(kept):kept.version;
    if(!fresh&&kept&&(maxAge===undefined||!kept.version?this.now()<kept.until:this.now()-kept.at<maxAge))return kept.version;
    if(!wait)return kept?.version??null;
    const entry={version:kept?.version??null,started:Date.now()};
    entry.pending=Promise.resolve().then(read).catch(()=>null).then(version=>{if(this.#releases.get(key)===entry)this.#releases.set(key,{version,at:this.now(),until:this.now()+(version?7_200_000:120_000)});return version});
    this.#releases.set(key,entry);
    return await waited(entry);
  }
  // How a profile's newest release is read and the key it is kept under: npm's own answer for an install npm updates on this machine
  // (`npm view`, through the person's npm registry and proxy, as its update reads it; OpenCode 2.x's below 3.0.0), the channel of a
  // harness's own updater that installs from one (#updaterRead), and npm's registry for any other and for a host's harness. owner:
  // the profile's (#installOwner), when it is known.
  #releaseRead(instance,version,owner=null){
    const packageName=npmPackageFor(instance.kind,version);if(!packageName)return null;
    if(this.processSpawner(instance))return this.#registryRead(instance.kind,packageName,parsedSemver(version)?.major);
    const method=(owner||this.#installOwner(instance,version)).method;
    if(method==="native")return this.#updaterRead(instance,packageName,parsedSemver(version)?.major);
    if(method!=="npm")return this.#registryRead(instance.kind,packageName,parsedSemver(version)?.major);
    const range=packageName==="@opencode/cli"?supportedLineRange("opencode",2):null;
    return {key:`npm view ${range?packageName+"@"+range:packageName}`,read:()=>this.#npmRelease(packageName,{range}),from:"npm"};
  }
  // npm's registry's read of a package's newest release, and its key: an OpenCode 2.x's within its line (registryRelease), as
  // @opencode/cli's latest can be a 3.x; any other's is npm's latest (opencode-ai's is a 1.x), which an update keeps only in line, so
  // an OpenCode 0.x reads no list of every opencode-ai release for a 0.x Trebell rates broken.
  #registryRead(kind,packageName,line){
    const lined=kind==="opencode"&&line===2;
    return {key:lined?`${packageName} ${line}.x`:packageName,read:()=>registryRelease(this.fetchImpl,packageName,lined?{line}:{}),from:"the npm registry"};
  }
  // The read of the newest release a profile's harness's own updater installs, and its key: `codex update` and `claude update` install
  // the release of their own channel (updaterChannelRelease), which can lag or lead npm's latest, so an update offered from npm's could
  // not be met, or leave the version where it was; Claude Code's is the channel its settings follow for the profile, kept under that
  // channel's own key, as profiles on latest and on stable are offered different releases. Grok Build's `grok update` installs npm's
  // latest of its package, and `opencode upgrade` the release it is given.
  #updaterRead(instance,packageName,line){
    const kind=instance?.kind;
    if(kind==="codex")return {key:CODEX_RELEASE_CHANNEL,read:()=>updaterChannelRelease(this.fetchImpl,"codex"),from:"Codex's release channel"};
    if(kind==="claude"){
      const channel=this.#claudeUpdateChannel(instance);
      return {key:CLAUDE_RELEASE_CHANNELS[channel],read:()=>updaterChannelRelease(this.fetchImpl,"claude",{channel}),from:`Claude Code's ${channel} release channel`};
    }
    return this.#registryRead(kind,packageName,line);
  }
  // The channel `claude update` installs from for a profile (claudeUpdateChannel), from the settings the update reads as it runs with
  // the profile's environment (childEnv): those of the profile's Claude home (its CLAUDE_CONFIG_DIR, else .claude in the home folder
  // that environment names), then this machine's managed settings.
  #claudeUpdateChannel(instance){
    return claudeUpdateChannel({configDir:this.#claudeConfigDir(instance),managedFolder:this.claudeManagedFolder,platform:this.platform});
  }
  // A profile's Claude home on this machine: its CLAUDE_CONFIG_DIR, else .claude in the home folder its environment (childEnv) names.
  #claudeConfigDir(instance){
    const env=this.childEnv(instance,{key:false}),windows=this.platform==="win32";
    const named=name=>String(Object.entries(env).find(([key])=>windows?key.toUpperCase()===name:key===name)?.[1]||"").trim();
    return named("CLAUDE_CONFIG_DIR")||join((windows?named("USERPROFILE")||named("HOME"):named("HOME"))||homedir(),".claude");
  }
  // The API endpoint a Claude Code profile on this machine runs with as the env block of its settings sets it (claudeSettingsBaseUrl),
  // which Claude Code applies over the environment it is started with; null when its settings name none. A router or gateway is often
  // set there, as Claude Code's own switches to other providers are.
  #claudeSettingsBaseUrl(instance){
    return claudeSettingsBaseUrl({configDir:this.#claudeConfigDir(instance),managedFolder:this.claudeManagedFolder,platform:this.platform});
  }
  // Settings' listing starts the read of a profile's newest release before its status check when an earlier check in this run read
  // the version the profile runs here (which also names an OpenCode's package, by its line); any other starts after its check.
  #startReleaseRead(instance){
    try{
      if(this.processSpawner(instance))return;
      const checked=this.#versions.get(instance.id)?.result,said=[checked?.stdout,checked?.stderr].filter(Boolean).join("\n"),started={waitMs:0};
      if(instance.kind==="muse"){
        if(!parseMuseVersion(said))return;
        const channel=museChannel(this.childEnv(instance));return void this.#latestRelease(museChannelUrl(channel),{...started,read:()=>latestMuseRelease(this.fetchImpl,channel)});
      }
      const version=UPDATABLE.has(instance.kind)?parsedSemver(said)?.raw:null,release=version?this.#releaseRead(instance,version):null;
      if(release)void this.#latestRelease(release.key,{...started,read:release.read});
    }catch{}
  }
  // What Settings says of a newer release of the harness a profile runs: {current, latest (null when it could not be read),
  // newer, canUpdate (Trebell runs the update: command, what it runs), binary (the file the profile runs), message (how
  // the person updates one Trebell does not), command}. Only a harness Trebell updates has one, when it is there; an OpenCode on a
  // server of its own has the one of this machine's opencode, whose version its row shows and its Update installs. waitMs (Settings'
  // own listing): the newest release is read when its last answer is gone, and waited for that long after its read began.
  async #updateAdvisory(instance,status,{waitMs=null,maxAge}={}){
    if(instance?.kind==="muse")return this.#museUpdateAdvisory(instance,status,{waitMs,maxAge});
    if(!UPDATABLE.has(instance?.kind)||!status?.installed)return null;
    // A version its --version check did not give (Codex's from its account read) is no version an update could start from: the
    // update's own check would not answer either.
    const def=RUNTIMES[instance.kind],remote=Boolean(this.processSpawner(instance)),current=status.versionCheckFailed?null:parsedSemver(status.version)?.raw||null;
    if(remote&&instance.kind==="grok")return null;
    const packageName=npmPackageFor(instance.kind,current),line=parsedSemver(current)?.major;
    const owner=remote?{method:"npm",prefix:null,binary:null,real:null}:this.#installOwner(instance,current);
    // One in npm's prefix whose install never finished has its reinstall there, at the version npm recorded (installPlan), as its
    // update: Update installs that release again, which no release read is needed for.
    const recorded=!current&&!remote&&this.#unfinishedInstalls.get(instance.id)===true&&owner.method==="npm"?npmRecordedVersion(owner.prefix,packageName,{platform:this.platform}):null;
    if(recorded)return {current:null,latest:recorded,newer:true,canUpdate:true,command:shownCommand("npm",npmInstallArgs(packageName,recorded,owner.prefix),this.platform),binary:owner.real,message:null};
    const release=current?this.#releaseRead(instance,current,owner):null,found=release?await this.#latestRelease(release.key,{wait:waitMs!=null,waitMs,maxAge,read:release.read}):null;
    // An OpenCode's newest release counts within its own line.
    const latest=found&&(instance.kind!=="opencode"||parsedSemver(found)?.major===line)?found:null,newer=Boolean(latest&&current&&compareSemver(parsedSemver(current),parsedSemver(latest))<0);
    const advisory={current,latest,newer,canUpdate:false,command:null,binary:owner.real,message:null};
    if(!current)return advisory;
    if(remote&&instance.kind==="opencode"&&line===2)return {...advisory,message:newer?`OpenCode ${latest} is available. Update this 2.x install with \`opencode upgrade\` or the package manager that installed it.`:null};
    if(owner.method==="manual")return {...advisory,command:owner.command,message:newer?manualUpdateText({name:def.name,latest,binary:owner.real||def.command,by:owner.by,command:owner.command}):null};
    const holder=owner.method==="npm"&&owner.prefix&&instance.kind==="opencode"?openCodeCommandHolder(owner.prefix,{platform:this.platform,packageName}):null;
    if(holder)return {...advisory,message:newer?`OpenCode ${latest} is available. ${openCodeHolderRefusal(owner.prefix,holder,packageName,line,this.platform)}`:null};
    const args=owner.method==="npm"?npmInstallArgs(packageName,latest,owner.prefix):instance.kind==="opencode"?["upgrade",...(latest?[latest]:[])]:owner.args;
    const command=shownCommand(owner.method==="npm"?"npm":owner.binary,args,remote?"linux":this.platform)+homeNote(owner.env);
    return {...advisory,canUpdate:true,command};
  }
  #openCodeCatalogs=new Map();
  // How a profile's catalog is read (readOpenCodeCatalog); tests stand in for OpenCode here.
  openCodeCatalogReader=readOpenCodeCatalog;
  // OpenCode's own answer for a profile (its connected models and providers, and its commands, skills and agents), from one managed
  // server or the profile's server, kept per binary and version and the profile's environment as it is set (a Save that changes it reads
  // OpenCode again): a complete one for reuseMs, one that is not for incompleteMs. Readers at the same time share one read; a failed
  // read is not kept. read.entry is the read waited on: starting once the read starts its server, up once that server is up, and
  // notReady while the read waits out an OpenCode 2 server that answers it is not ready to list its models (waitForOpenCode2Models),
  // a promise that settles once that server answers or the read ends.
  async #openCodeCatalog(instance,{version=null,reuseMs=OPENCODE_CATALOG_REUSE_MS,incompleteMs=reuseMs,read=null}={}){
    const command=this.programHere(instance),key=[instance.id,command,instance.serverUrl||"",version||"",this.#signInMark(instance),JSON.stringify([normalizeApprovedEnvironmentKeys(instance.approvedEnvironmentKeys),instance.environment||{}])].join("|"),cached=this.#openCodeCatalogs.get(key);
    if(cached?.pending){if(read)read.entry=cached;return await cached.pending}
    if(cached&&this.now()-cached.at<(cached.complete?reuseMs:incompleteMs))return cached.value;
    let isUp=()=>{},answered=()=>{};const entry={pending:null,starting:false,up:new Promise(resolve=>{isUp=resolve}),notReady:null};if(read)read.entry=entry;
    const notReady=waiting=>{
      if(waiting&&!entry.notReady)entry.notReady=new Promise(resolve=>{answered=resolve});
      else if(!waiting&&entry.notReady){entry.notReady=null;answered()}
    };
    const pending=entry.pending=Promise.resolve().then(()=>this.openCodeCatalogReader({version,command,cwd:process.cwd(),env:this.#statusEnv(this.childEnv(instance,{version})),serverUrl:instance.serverUrl||null,
      slower:this.checkTime(),onServerStart:start=>{entry.starting=true;Promise.resolve(start).then(isUp,()=>{})},onNotReady:notReady}));
    this.#openCodeCatalogs.set(key,entry);
    try{
      const value=await pending;
      if(this.#openCodeCatalogs.get(key)?.pending===pending)this.#openCodeCatalogs.set(key,{at:this.now(),value,complete:openCodeCatalogComplete(value)});
      return value;
    }catch(error){
      if(this.#openCodeCatalogs.get(key)?.pending===pending)this.#openCodeCatalogs.delete(key);
      throw error;
    }finally{notReady(false)}
  }
  // A status check's provider list: the last complete one read for this binary and version, one that is not if it was read within
  // OPENCODE_INCOMPLETE_REUSE_MS, one read within OPENCODE_CATALOG_REUSE_MS for a fresh check (a complete one of any age for a failed
  // turn's recheck, keepCatalog), or a new read (always for Settings' Refresh, refresh), which may take this long, and as long once its
  // server is up. OpenCode's server can take up to 45 seconds to start (SERVER_START_TIMEOUT_MS; its first run converts the shared
  // database), and a start that runs out of time fails the read itself. An OpenCode 2 server can answer that it is not ready to list its
  // models yet, which the read waits out for a bound of its own (OPENCODE2_BUSY_WAIT): a thread start (starting) waits for the read
  // meanwhile, and this long once the server answers, and any other check ends saying OpenCode is still starting (OPENCODE_STILL_STARTING)
  // while the read goes on for the next one.
  async #openCodeStatusCatalog(instance,version,{fresh=false,refresh=false,keepCatalog=false,starting=false}={}){
    const timers=[],read={},limitMs=OPENCODE_STATUS_TIMEOUT_MS*this.checkTime();let done=false;
    const after=then=>{const timer=setTimeout(then,limitMs);timer.unref?.();timers.push(timer)};
    try{
      return await Promise.race([
        this.#openCodeCatalog(instance,{version,read,...(refresh?{reuseMs:0}:fresh&&!keepCatalog?{reuseMs:OPENCODE_CATALOG_REUSE_MS}:{reuseMs:Number.POSITIVE_INFINITY,incompleteMs:fresh?OPENCODE_CATALOG_REUSE_MS:OPENCODE_INCOMPLETE_REUSE_MS})}),
        new Promise((_resolve,reject)=>{
          // It ends once both have passed: the wait since it began, and the wait since the read's server came up, if it starts one.
          const fail=()=>{
            const notReady=read.entry?.notReady;
            if(!notReady)return reject(Object.assign(new Error(`OpenCode did not answer within ${limitMs/1000} seconds.`),{timedOutSeconds:limitMs/1000}));
            if(!starting)return reject(Object.assign(new Error("OpenCode is still starting."),{code:OPENCODE_STILL_STARTING}));
            notReady.then(()=>{if(!done)after(fail)});
          };
          let waited=false,waitedUp=false;
          after(()=>{waited=true;if(!read.entry?.starting||waitedUp)fail()});
          read.entry?.up?.then(()=>{if(!done)after(()=>{waitedUp=true;if(waited)fail()})});
        }),
      ]);
    }finally{done=true;for(const timer of timers)clearTimeout(timer)}
  }
  // version: the harness's version as its status check read it, when the caller has it.
  acpArgs(instance,permissionMode="supervised",cwd=process.cwd(),{version=null}={}){
    if(instance.kind==="cursor"){
      if(permissionMode==="full")return ["--force","acp"];
      const own=cursorLeavesOutProjectConfigs(version)?[CURSOR_NO_PROJECT_CONFIGS]:[];
      if(permissionMode==="auto")return ["--auto-review","acp",...own];
      return ["acp",...own];
    }
    if(instance.kind==="grok")return grokAgentLaunchArgs(permissionMode);
    if(instance.kind==="opencode")return [];
    if(instance.kind==="antigravity")return antigravityArgs(this.programHere(instance),{home:antigravityHome(this.env),platform:this.platform});
    return [];
  }
  #probes=new Map();
  // One answer per profile and environment: callers that ask while it runs share it, and later ones reuse a ready answer for
  // PROBE_REUSE_MS. An answer that the harness cannot run is not kept (nor one that found no sign-in, keptProbeAnswer), but one
  // whose version check did not answer is (versionCheckFailed when it may start, versionCheckOnly when it is an OpenCode's, which
  // cannot start without its version): the page load, Settings' poll, every chat start, Git text and the model list wait for the
  // check, so a hung CLI costs its wait once a minute, not on each of them, and Settings' Refresh or a switch asks again at once. So
  // is a Claude Code profile with a custom API endpoint, whose sign-in only a session can check (`claude auth status` has nothing new
  // to say). And a caller that joined another answer that cannot run asks again (or joins a probe started after it asked): a thread
  // start refuses on it, and the person may just have signed in outside Trebell, or its check timed out under load. fresh starts a
  // new one, which the next callers share. Each caller gets its own copy. starting: a session's start (agent-relay), which reads again
  // a Muse Code model list whose read failed, kept a minute for the polls (#museCatalog): the person may have mended Muse Code since. It
  // also waits for an OpenCode whose server is still starting (#openCodeStatusCatalog), so it takes no answer that says so from a check
  // it joined (serverStarting), and asks itself.
  async probe(instanceOrKind,{environmentId=undefined,fresh=false,refresh=false,keepCatalog=false,starting=false,recheck=false}={}){
    const instance=typeof instanceOrKind==="string"?(this.instances().find(item=>item.kind===normalizeAgentRuntime(instanceOrKind))||defaultInstance(normalizeAgentRuntime(instanceOrKind))):instanceOrKind;
    if(instance.kind==="native")return this.#probeNow(instance,{environmentId});
    if(starting&&instance.kind==="muse")this.#museCatalogDue(instance,{failed:true});
    const key=this.#probeKey(instance,environmentId),owner=this.#probeOwner(instance,environmentId),cached=this.#probes.get(key);
    // A profile on an API key whose key has gone since an answer was read is not available, whatever that answer said (#keyGate).
    if(!fresh&&cached?.pending){
      const value=await cached.pending;if(value?.available||versionCheckOnly(value))return this.#keyGate(instance,answered(value),environmentId);
      const next=this.#probes.get(key);
      if(next?.pending&&next.pending!==cached.pending){const answer=await next.pending;if(!(starting&&answer?.serverStarting))return this.#keyGate(instance,answered(answer),environmentId)}
    }else if(!fresh&&cached&&this.now()-cached.at<PROBE_REUSE_MS&&binarySignature(cached.binary)===cached.signature)return this.#keyGate(instance,answered(cached.value),environmentId);
    // A local binary replaced since (npm i -g, the harness's own updater) makes its version check due, so its answer is not kept
    // past that either. Read before the probe runs, so a binary replaced while it runs makes the next caller ask again.
    const binary=this.#binaryPaths(instance,environmentId),signature=binarySignature(binary);
    const pending=this.#probeNow(instance,{environmentId,fresh,refresh,keepCatalog,recheck,starting});this.#probes.set(key,{pending,owner});
    try{
      const value=await pending;this.#learn(instance,environmentId,value);
      if(this.#probes.get(key)?.pending===pending){if(value?.available&&(value.versionCheckFailed||value.account?.type===CLAUDE_OWN_ENDPOINT.type||keptProbeAnswer(value))||versionCheckOnly(value))this.#probes.set(key,{at:this.now(),value,binary,signature,owner});else this.#probes.delete(key)}
      return answered(value);
    }catch(error){
      if(this.#probes.get(key)?.pending===pending)this.#probes.delete(key);
      throw error;
    }
  }
  // What each profile of a harness on this computer last answered, whoever asked, with when (HARNESS-LIST-01, S3-20): Settings and Welcome
  // show it at once, and every window that asked for harnesses is told as it changes.
  #known=new Map();#checks=new Map();#watchers=new Set();
  /** Calls told with {status} as what is known of a profile changes, and {list:true} as the list itself does. Gives the way to stop it. */
  watchHarnesses(told){this.#watchers.add(told);return ()=>{this.#watchers.delete(told)}}
  #tell(change){for(const told of [...this.#watchers])try{told(change)}catch(error){console.warn("A change of a harness was not passed on:",error?.message||error)}}
  /** Trebell Native's provider or its key changed, or the provider refused the key or took it again. */
  nativeChanged(){const instance=this.instances().find(item=>item.kind==="native");if(instance)this.#tell({status:this.knownStatus(instance)})}
  // What the provider said as it refused the key a profile runs on, when it was asked last, or null. An OpenCode has the others too.
  #refusedKey(instance){return harnessAuthMethod(instance)===HARNESS_API_KEY&&instance.kind!=="opencode"?this.refusedKey(Object.keys(HARNESS_KEY_VARIABLES[instance.kind])[0]):null}
  /** A provider took a key, or refused it: the profiles that read otherwise for it now are told of. */
  keysTold(){
    for(const instance of this.instances())if(harnessAuthMethod(instance)===HARNESS_API_KEY){const status=this.knownStatus(instance);if(this.#keyStates.get(instance.id)!==status.state){this.#keyStates.set(instance.id,status.state);this.#tell({status})}}
  }
  #keyStates=new Map();
  /** A key these profiles run on was saved or removed: they read so at once, are asked again with the key there is, and their models are read again. */
  async keyChanged(instances){
    for(const instance of instances)this.#tell({status:this.knownStatus(instance)});
    await this.askAfresh(instances,null);for(const instance of instances)this.modelsChanged(instance);
  }
  /** The list changed: a profile was added, changed or removed, or a harness switched off or on. */
  harnessesChanged(){this.#tell({list:true})}
  #here(environmentId){const place=this.activeEnvironment(environmentId);return !place||place.type==="local"}
  #learn(instance,environmentId,value){
    if(!value||instance?.id==null||!this.#here(environmentId))return;
    const held=this.#known.get(instance.id);
    this.#known.set(instance.id,{value,profile:JSON.stringify(instance),at:this.now(),update:held?.update??null,release:held?.release??null,copy:held?.copy??null});
    this.#tell({status:this.knownStatus(instance)});
  }
  // What becomes of a newer release by itself (HARNESS-AUTO-01), by profile, and the one a program got that way (updatedOf, harness-auto-updates.mjs).
  #auto=new Map();updatedOf=()=>null;
  /** Says of these profiles, and of the others on their programs, what becomes of their newer release by itself, and of no other profile anything. */
  setAuto(all){
    const before=this.#auto;this.#auto=new Map(all.flatMap(({instance,auto})=>this.onSameProgram(instance).map(({id})=>[id,auto])));
    for(const instance of this.instances())if(JSON.stringify(before.get(instance.id))!==JSON.stringify(this.#auto.get(instance.id)))this.#tell({status:this.knownStatus(instance)});
  }
  /** What names a profile's program for as long as it lies where it is, whichever profile runs it. */
  programOf(instance){
    // Looked for once for each check, which finds a program that moved.
    const entry=this.#known.get(instance.id)??{};return entry.program??=JSON.stringify([instance.kind,this.#program(instance).name]);
  }
  /** When the newest release a profile can go to came out, where that is known (outAtMs), and whether putting it in place can ask for a permission (asks). */
  releaseOf(instance){return this.#known.get(instance.id)?.release??{}}
  // The slow actions on their way for each profile, in the order they go: install, update or remove of its program (harness-jobs.mjs), or signIn
  // (harness-sign-in.mjs).
  #work=new Map();
  /** Says that such an action has begun for these profiles, whose status names the first of theirs, and gives what says that it has ended. */
  beginWork(instances,work){
    const mine={work},change=next=>{for(const instance of instances){const before=this.#work.get(instance.id)??[],now=next(before);this.#work.set(instance.id,now);if(now[0]?.work!==before[0]?.work)this.#tell({status:this.knownStatus(instance)})}};
    change(list=>[...list,mine]);return ()=>change(list=>list.filter(each=>each!==mine));
  }
  /** What goes on with a profile now, or null. */
  workOf(instance){return this.#work.get(instance.id)?.[0]?.work??null}
  /** What a profile's state is by its last answer, whatever goes on with it. */
  stateOf(instance){const value=this.#known.get(instance.id)?.value;return harnessState(value?this.#keyGate(instance,value,null):null)}
  /** Whether a harness is switched off for this computer, or this profile of it is. */
  harnessOff(instance){return instance.enabled===false||(this.state?.settings?.()?.harnessesOff??[]).includes(instance.kind)}
  /** What is known of a profile now, with its state (harness-state.mjs). An answer about a profile that has changed since is none. */
  knownStatus(instance){
    // Trebell Native runs in this process: it is ready once its provider has a key, which that provider did not refuse when it was asked last.
    if(instance.kind==="native"){
      const {ready,provider=null,refused=null}=this.nativeState(),read=harnessState({kind:"native",keyMissing:!ready},{keyRefused:refused});
      return {id:instance.id,kind:"native",name:RUNTIMES.native.name,available:ready,installed:true,version:null,account:null,provider,...read,said:read.said??null,detail:null,checking:false,checkedAtMs:this.now()};
    }
    const held=this.#known.get(instance.id),entry=held?.profile===JSON.stringify(instance)?held:null,name=RUNTIMES[instance.kind].name;
    // An answer from while its key was missing says nothing of it with the key that is there now.
    const value=entry&&!(entry.value.keyMissing&&!this.keyRefusal(instance,null))?this.#keyGate(instance,structuredClone(entry.value),null):null;
    const folder=this.folderTrouble(instance)!==null;
    const {message=null,found,...status}=value||{id:instance.id,kind:instance.kind,name,available:false,installed:null,version:null,account:null};
    const work=this.workOf(instance),read=harnessState(value&&{...status,found:{...found,...(folder?{folder}:{})}},{off:this.harnessOff(instance),work:work&&(work==="signIn"?"signing-in":"installing"),keyRefused:value&&this.#refusedKey(instance)});
    // What became of an older key stands alone, without what the server says before it.
    const detail=read.note==="old-key"?found.keyNote:message;
    return {...status,account:this.#account(instance,value),...read,said:read.said??null,detail:detail&&redactSecretText(detail),checking:this.#checks.has(instance.id),checkedAtMs:entry?.at??null,...(entry?.update?{update:{...entry.update,...this.#byItself(instance,entry.update)}}:{}),...(entry?.copy?{copy:entry.copy}:{}),...(read.state==="installing"?{work}:{}),
      ...(read.state==="wrong-version"?{install:entry?.update?.latest??status.compatibility?.install??null}:{})};
  }
  #begun=Promise.resolve();
  // Checks begin one after the other, each once the folders of its PATH are read and whoever waits for the server has had their turn. Begun together they
  // held the answer that asked for them, and everybody else, for as long as all their looks and starts took.
  #turnToCheck(instance){
    return this.#begun=this.#begun.then(()=>readPathFolders({env:this.childEnv(instance),platform:this.platform})).catch(()=>{}).then(()=>new Promise(resolve=>setImmediate(resolve)));
  }
  // The account a profile runs on, for a window (harness-account.mjs): everywhere, when its program is signed in with it in a terminal too; oneAtATime,
  // when it is signed out before another; and signsOut false for a program without a command for that.
  #account(instance,value){
    const account=harnessAccount(instance,value);if(!account?.own)return account;
    return {...account,...(this.#signedInEverywhere(instance)?{everywhere:true}:{}),...(instance.kind==="antigravity"?{oneAtATime:true}:{}),...(this.#noWayOut.get(this.#programOfVersion(instance,value))?{signsOut:false}:{})};
  }
  // Whether a program has the command that signs out is read once for each version from its own help: one whose help names the sign-in and no way
  // out has none.
  #noWayOut=new Map();
  #programOfVersion(instance,{version,binary}){return JSON.stringify([instance.kind,binary??null,version??null])}
  async #learnWayOut(instance,status){
    const key=this.#programOfVersion(instance,status),above=ACCOUNT_COMMANDS[instance.kind]?.logout?.slice(0,-1);
    if(!above||instance.kind==="codex"||!status.version||this.#noWayOut.has(key)||!harnessAccount(instance,this.#known.get(instance.id)?.value)?.own)return;
    const {stdout="",stderr=""}=await this.#run(instance,[...above,"--help"],{timeoutMs:8000*this.checkTime(),environmentId:null}).catch(()=>({})),help=`${stdout}\n${stderr}`;
    if(/\blogin\b/i.test(help))this.#noWayOut.set(key,!/\blogout\b/i.test(help));
  }
  // Checks a profile where its answer is due: a harness's own older than KNOWN_REUSE_MS, any on a refresh. One that is switched off is asked
  // only by name. The version is read again on a refresh alone, and its newest release where the last answer is gone (#updateAdvisory).
  #check(instance,{refresh=false,asked=false}={}){
    const running=this.#checks.get(instance.id);if(running)return running;
    if(instance.kind==="native"||(!asked&&this.harnessOff(instance)))return null;
    const held=this.#known.get(instance.id);
    if(!refresh&&!asked&&held?.profile===JSON.stringify(instance)&&this.now()-held.at<KNOWN_REUSE_MS)return null;
    if(refresh&&instance.kind==="muse")this.#museCatalogDue(instance);
    const check=(async()=>{
      await this.#turnToCheck(instance);
      let status=await this.probe(instance,{environmentId:null,fresh:true,refresh});
      // A server that is still starting is waited out, so that its answer changes the state with nobody asking again.
      if(status.serverStarting)status=await this.probe(instance,{environmentId:null,fresh:true,starting:true});
      if(instance.kind==="antigravity")await this.#learnCopy(instance);
      await this.#learnWayOut(instance,status);
      void this.#learnUpdate(instance,status,{asked:refresh||asked});
    })().catch(error=>{this.#learn(instance,null,{id:instance.id,kind:instance.kind,name:RUNTIMES[instance.kind].name,available:false,installed:true,version:null,account:null,message:String(error?.message||error),found:{version:"spawn",said:error?.message}})})
      .finally(()=>{this.#checks.delete(instance.id);this.#tell({status:this.knownStatus(instance)})});
    this.#checks.set(instance.id,check);return check;
  }
  // The copy of its program that Trebell Code downloaded itself, with the room it takes.
  async #learnCopy(instance){const copy=await antigravityCopy({env:this.env}),entry=this.#known.get(instance.id);if(entry)entry.copy=copy}
  // The newest release beside the version a check read: what is known of it now, then its answer once it comes. Unless the person asked, it
  // is looked for at the pace they picked for the background, or not at all (releasesAge, SETTINGS-BACKGROUND-01).
  async #learnUpdate(instance,status,{asked}){
    const maxAge=asked?undefined:this.releasesAge();
    for(const waitMs of maxAge===null?[null]:[0,60_000]){
      const found=await this.#newer(instance,status,{waitMs,maxAge,dated:this.state?.settings?.()?.harnessAutoUpdate===true}).catch(()=>null),entry=this.#known.get(instance.id);
      if(!entry||entry.profile!==JSON.stringify(instance))return;
      // What a job starts, whether a person has to be there for it and when the release came out are the server's own business.
      const {step,asks,outAtMs,...shown}=found??{},update=found&&shown;entry.release={asks,outAtMs};
      if(JSON.stringify(entry.update)!==JSON.stringify(update)){entry.update=update;this.#tell({status:this.knownStatus(instance)})}
      if(!update||update.latest)return;
    }
  }
  /** Looks for newer releases of the harnesses whose version is known, with no harness started for it, and tells what it finds. */
  async lookForReleases(){
    await Promise.all(this.instances().map(async instance=>{const value=this.harnessOff(instance)?null:this.#known.get(instance.id)?.value;if(value?.installed)await this.#learnUpdate(instance,value,{asked:false})}));
  }
  // A newer release for the new UI: harness-updates.mjs's answer, or the same in shape for Muse Code, for an install that never finished and for
  // Trebell Code's own copy of Antigravity. null for one that is not there and for Cursor, which keeps itself up to date.
  async #newer(instance,status,options={}){
    const {kind}=instance;if(!status?.installed)return null;
    const plain=(found,by)=>{const {message,...update}=found;return {...update,by,tool:by&&this.toolName(kind,by),held:null}};
    if(kind==="muse"){const found=await this.#museUpdateAdvisory(instance,status,options);return found&&plain({...found,newer:found.newer&&!failsHere(this.#judged(kind,found.latest)?.status)},found.canUpdate?"launcher":null)}
    if(kind==="antigravity"){
      if(instance.binaryPath?.trim()||!status.version)return null;
      const {waitMs=null}=options,latest=await this.#latestRelease(ACP_REGISTRY_URL,{...options,wait:waitMs!==null,read:()=>antigravityListed({fetchImpl:this.fetchImpl,platform:this.platform,arch:this.arch})}),compared=[status.version,latest].map(version=>parsedSemver(version)?.raw);
      return plain({current:status.version,latest,newer:Boolean(latest)&&(compared.every(Boolean)?inOrder(...compared)<0:latest!==status.version),canUpdate:true,command:null,binary:status.binary??null},"download");
    }
    if(!UPDATABLE.has(kind))return null;
    const current=status.versionCheckFailed?null:parsedSemver(status.version)?.raw||null;
    if(!current&&this.#unfinishedInstalls.get(instance.id)===true){const found=await this.#updateAdvisory(instance,status,{waitMs:0});if(found?.canUpdate)return plain(found,"npm")}
    const found=await this.#updates.find(instance,current,options),server=kind==="opencode"&&current&&await this.#olderServer(instance,current);
    return server?{...found,...server}:found;
  }
  // An OpenCode server of the person's own on this computer that still runs an older version than the program here, with its address, or null: it goes on
  // with the program it was started from (HARNESS-UPDATE-01). OpenCode 1.x says its version under global/health and 2.x under api/info.
  async #olderServer(instance,current){
    let url;try{url=new URL(instance.serverUrl)}catch{return null}
    if(!["localhost","127.0.0.1","[::1]"].includes(url.hostname))return null;
    for(const path of ["global/health","api/info"])try{
      const response=await this.fetchImpl(new URL(path,url.origin+"/"),{headers:{accept:"application/json"},signal:AbortSignal.timeout(3000)});
      const version=response.ok?parsedSemver((await response.json())?.version)?.raw:null;
      if(version)return inOrder(version,current)<0?{serverVersion:version,serverAddress:url.origin}:null;
    }catch{}
    return null;
  }
  #byItself(instance,{current,newer}){
    const auto=this.#auto.get(instance.id),updated=this.updatedOf(instance);
    return {...(auto&&newer?{auto}:{}),...(updated&&updated.version===current?{updatedAtMs:updated.atMs,updatedBy:"self"}:{})};
  }
  /** What is known of a profile that runs on this computer now, or null for one that runs in another environment. */
  statusHere(instance,environmentId){return instance&&this.#here(environmentId)?this.knownStatus(instance):null}
  // Every profile, the harnesses as they are listed. The profile a harness runs in by itself stands before its others.
  #inOrder(){
    const all=this.instances(),settings=this.state?.settings?.()||{},own=new Set(Object.keys(RUNTIMES).map(harness=>harnessProfile({instances:all,settings,harness})?.id??`${harness}-default`)),listed=Object.keys(RUNTIMES);
    return [...all].sort((a,b)=>listed.indexOf(a.kind)-listed.indexOf(b.kind)||Number(own.has(b.id))-Number(own.has(a.id)));
  }
  /** What is known of every harness of this computer, at once. The checks that are due go on behind it, and refresh makes each of them due. */
  known({refresh=false}={}){
    const instances=this.#inOrder();if(refresh)forgetPathFolders();
    if(refresh)for(const instance of instances)if(!this.harnessOff(instance))this.#startReleaseRead(instance);
    const checks=instances.map(instance=>this.#check(instance,{refresh}));
    // One installed since Trebell started is on the PATH its installer wrote: those the checks did not find are looked for again there.
    if(refresh)void Promise.all([this.#readPathAgain(),...checks]).then(([added])=>{if(added?.length)for(const instance of instances)if(this.#known.get(instance.id)?.value?.installed===false)this.#check(instance,{refresh:true})}).catch(()=>{});
    return {definitions:this.definitions().map(def=>({...this.#definition(def),...this.installWay(def.id),off:(this.state?.settings?.()?.harnessesOff??[]).includes(def.id),settings:harnessRows(def.id),signInWith:def.id==="native"?null:def.id==="opencode"?"providers":"account",...(def.id==="codex"?{signInCode:true}:{})})),instances:instances.map(instance=>({...this.#shownInstance(instance),signInCommand:this.signInCommand(instance)})),statuses:instances.map(instance=>this.knownStatus(instance))};
  }
  /** The version a profile's program here says it is: as it was last checked or, where nobody has looked yet, as it says now. null for one that runs elsewhere. */
  async versionHere(instance,environmentId=undefined){
    if(!this.#here(environmentId))return null;
    const known=this.#known.get(instance.id)?.value?.version;if(known)return known;
    const {ok,stdout,stderr}=await this.#versionCheck(instance,{environmentId:null});return ok?(stdout||stderr).trim().split(/\r?\n/)[0]:null;
  }
  /** Whether a profile's program was there when it was last checked, or can be found where none has looked yet. One whose install never finished is not. */
  isHere(instance){const value=this.#known.get(instance.id)?.value;return value?harnessState(value).state!=="not-installed":Boolean(this.#program(instance).found)}
  // The program a profile runs on this computer: found, its real path, or the command it looks for where there is none.
  #program(instance){
    const command=this.#namedBinary(instance)||this.programHere(instance)||RUNTIMES[instance.kind].command,found=command?commandOnPath(command,{env:this.childEnv(instance),platform:this.platform}):null;
    let real=found||String(command);if(found)try{real=(this.platform==="win32"?realpathSync.native:realpathSync)(found)}catch{}
    return {found:found&&real,name:this.platform==="win32"?real.toLowerCase():real};
  }
  /** The profiles of this computer on the same program as this one, itself among them: one install or update is that of all of them. */
  onSameProgram(instance){const {name}=this.#program(instance);return this.instances().filter(item=>item.kind===instance.kind&&(item.id===instance.id||this.#program(item).name===name))}
  /** The profiles with a newer version that Trebell Code can put in place, one for each program and in the list's order. Update all takes these. */
  toUpdate(){
    const programs=new Set();
    return this.#inOrder().filter(instance=>{
      const {update}=this.knownStatus(instance);if(this.harnessOff(instance)||!update?.newer||!update.canUpdate)return false;
      const key=this.programOf(instance);if(programs.has(key))return false;
      programs.add(key);return true;
    });
  }
  /** Asks profiles again whose program has just changed, once a check from before that has ended. One that is switched off is asked by name alone. */
  async askAfresh(instances,named){
    forgetPathFolders();
    await Promise.all(instances.filter(item=>item.id===named||!this.harnessOff(item)).map(async instance=>{await this.#checks.get(instance.id);await this.#check(instance,{refresh:true,asked:true})}));
  }
  /** Tells the windows that the models of a harness may be others now. */
  modelsChanged(instance){for(const listener of [...this.#modelListeners]){try{listener({runtime:instance.kind,instanceId:instance.id,environmentId:null})}catch{}}}
  /** Asks a profile that nobody has asked yet, where it runs on this computer and is not switched off. */
  async askOnce(instance){if(this.#here(undefined)&&this.#known.get(instance.id)?.profile!==JSON.stringify(instance))await this.#check(instance)}
  /** Asks one harness again, whether it is switched off or not, and answers with what is known of it then. */
  async checkAgain(instanceId){
    const instance=this.instances().find(item=>item.id===String(instanceId||""));if(!instance)throw new Error("Runtime profile was not found");
    forgetPathFolders();await this.#check(instance,{refresh:true,asked:true});return this.knownStatus(instance);
  }
  #probeKey(instance,environmentId=undefined){return JSON.stringify([this.activeEnvironment(environmentId)?.id||"local",instance])}
  // The runtime profile and environment an answer is about, whatever fields the profile had when it was asked (#probeKey holds them).
  #probeOwner(instance,environmentId=undefined){return instance?.id==null?null:JSON.stringify([this.activeEnvironment(environmentId)?.id||"local",instance.kind,String(instance.id)])}
  #rechecks=new Map();
  // A harness that failed where it runs (its session did not start, or a turn ended in its error) is asked again: the ready answer
  // kept for PROBE_REUSE_MS may be one it no longer gives, as after a `claude auth logout` in the person's own terminal, and the next
  // poll and session start must not read it. The kept answer goes at once and one fresh probe takes its place, which the failures
  // of the same profile and environment that arrive while it runs share: a harness that keeps failing is asked at most once per
  // failure. The relay adds the answer's advice to the harness's error (agent-relay harnessFailureMessage). Trebell Native runs in
  // this process and has no CLI to ask.
  recheck(instanceOrKind,{environmentId=undefined}={}){
    const instance=typeof instanceOrKind==="string"?(this.instances().find(item=>item.kind===normalizeAgentRuntime(instanceOrKind))||defaultInstance(normalizeAgentRuntime(instanceOrKind))):instanceOrKind;
    if(instance.kind==="native")return Promise.resolve(null);
    const key=this.#probeKey(instance,environmentId),running=this.#rechecks.get(key);
    if(running)return running.then(value=>structuredClone(value));
    // A session keeps the profile it started with. Once Settings has saved that profile since (any field), the poll and the next
    // session start read the answer kept under its new fields: that one goes too, so they ask the harness again.
    const owner=this.#probeOwner(instance,environmentId);
    if(owner)for(const [other,entry] of this.#probes)if(other!==key&&entry.owner===owner&&!entry.pending)this.#probes.delete(other);
    // Muse Code's model list is read again with it: a failed turn may be a sign-out.
    if(instance.kind==="muse")this.#museCatalogDue(instance);
    // A failure asks the harness its version again too, as its binary may be what failed.
    const pending=this.probe(instance,{environmentId,fresh:true,keepCatalog:true,recheck:true}),settled=()=>{if(this.#rechecks.get(key)===pending)this.#rechecks.delete(key)};
    // A Claude Code found signed out forgets its kept capability probe, whose account and plan usage the Usage card would show for up
    // to five minutes more: the next Refresh asks Claude Code again.
    if(instance.kind==="claude")pending.then(value=>{if(value?.authenticated===false)this.dropClaudeCapabilities(instance,{environmentId})},()=>{});
    this.#rechecks.set(key,pending);pending.then(settled,settled);
    return pending;
  }
  #versions=new Map();
  /** How many times as long as usual a check may take (checkTime). */
  checkTime(){return checkTime(this.state?.settings?.())}
  #versionMs(kind){return versionCheckTimeoutMs(kind)*this.checkTime()}
  // What a version check that gave no version found, for the state (harness-state.mjs).
  #versionFound(instance,result,failure){
    return {version:failure,seconds:this.#versionMs(instance.kind)/1000,said:failure==="spawn"?result.error||result.stderr:result.stderr||result.stdout,...(this.#unfinishedInstalls.get(instance.id)?{unfinished:true}:{})};
  }
  // Whether each profile's last --version showed its install never finished (unfinishedInstall), which the update reading of one
  // whose version could not be read goes by.
  #unfinishedInstalls=new Map();
  // A local binary's --version answer, kept until the file changes (its path, modification time and size). A launcher script can
  // start a newer build without changing itself (Cursor's starts the newest folder in versions beside it), so its folder and that
  // folder are part of the key. Remote profiles and failed checks are not kept.
  #binaryPaths(instance,environmentId=undefined){
    const profile=this.activeEnvironment(environmentId),local=!(profile&&profile.type!=="local"&&this.environments);
    const command=local?this.programHere(instance):null,found=command?commandOnPath(command,{env:this.childEnv(instance),platform:this.platform}):null;
    const paths=!found?[]:/\.(?:cmd|bat|ps1)$/i.test(found)?[found,dirname(found),join(dirname(found),"versions")]:[found];
    // Meta's launcher, ~/.local/bin/muse as much as muse.cmd, keeps the Muse Code it runs beside itself (muse-bin-<version>, named in
    // .muse-version) and updates it without changing itself.
    if(found&&instance?.kind==="muse")for(const path of [dirname(found),join(dirname(found),".muse-version")])if(!paths.includes(path))paths.push(path);
    return paths;
  }
  // A harness on this machine whose command is not found where Trebell looks for it (its folders and PATH, #binaryPaths) and whose
  // --version said so is kept as missing while it is still not found there, for MISSING_REUSE_MS: each check of it started a
  // `cmd /c <harness> --version` that only said it again, every harness at each Settings open, switch and key save. Its install
  // (the file appears) and Settings' Refresh (refresh) check it again at once. A binary found here answers its --version once
  // until the file changes or Refresh asks again; a check that failed otherwise is asked again each time.
  async #versionCheck(instance,{environmentId=undefined,refresh=false}={}){
    const profile=this.activeEnvironment(environmentId),local=!(profile&&profile.type!=="local"&&this.environments);
    const paths=this.#binaryPaths(instance,environmentId),signature=binarySignature(paths),cached=this.#versions.get(instance.id);
    const lookup=local&&!paths.length?JSON.stringify(["missing",this.programHere(instance),Object.entries(this.childEnv(instance)).find(([name])=>name.toUpperCase()==="PATH")?.[1]??""]):null;
    if(!refresh&&cached&&(signature?cached.signature===signature:Boolean(lookup)&&cached.signature===lookup&&this.now()-cached.at<MISSING_REUSE_MS))return cached.result;
    const result=await this.#run(instance,["--version"],{timeoutMs:this.#versionMs(instance.kind),environmentId});
    if(signature&&result.ok)this.#versions.set(instance.id,{signature,result});
    else if(lookup&&!result.ok&&versionCheckFailure(result)==="missing")this.#versions.set(instance.id,{signature:lookup,result,at:this.now()});
    this.#unfinishedInstalls.set(instance.id,unfinishedInstall(instance.kind,result));
    return result;
  }
  // A status check, with how the profile signs in (authMethod) and, for one set to an API key that cannot run, why: Trebell has no key
  // for it, or it is in a WSL or SSH environment, where a harness signs in with its own login (remoteKeyRefusal). No turn starts on a
  // half sign-in.
  async #probeNow(instance,options={}){
    const value=await this.#probeHarness(instance,options);
    if(!value||!harnessTakesApiKey(instance?.kind))return value;
    return this.#keyGate(instance,{...value,authMethod:harnessAuthMethod(instance)},options.environmentId);
  }
  // An installed harness's status on an API key that cannot start now (keyRefusal) is unavailable and says why: one read now, and one
  // read while it had its key and kept for PROBE_REUSE_MS (a key removed since, here or in another window).
  #keyGate(instance,value,environmentId=undefined){
    if(!value?.installed||harnessAuthMethod(instance)!==HARNESS_API_KEY)return value;
    const refusal=this.keyRefusal(instance,environmentId);if(!refusal)return value;
    // keyMissingHere: what the harness's own row says, whose key field is below it.
    return {...value,available:false,authenticated:false,account:null,...(refusal.keyMissing?{keyMissing:true,keyMissingHere:refusal.here}:{}),message:refusal.message};
  }
  // What Trebell Code makes of a harness's release (harness-releases.mjs). Codex's and Claude Code's is said only where it does not work.
  #judged(kind,version){const support=harnessReleaseSupport(kind,version,this.releases);return support&&(kind==="opencode"||kind==="muse"||failsHere(support.status))?support:null}
  // The status of a Codex or Claude Code whose release is known not to work here, before anything of it is started (HARNESS-VERSION-01), or null.
  #doesNotWork(instance,fields){
    const compatibility=this.#judged(instance.kind,fields.version);if(!failsHere(compatibility?.status))return null;
    return {id:instance.id,kind:instance.kind,name:RUNTIMES[instance.kind].name,available:false,installed:true,authenticated:null,account:null,...fields,message:compatibility.message,compatibility};
  }
  // The status of an installed profile on an API key that cannot start now (keyRefusal), answered once its version check has: no
  // sign-in check, account read or model-list host of the harness starts for it, as each would run on the person's own login
  // (`claude auth status`, Codex's account read, OpenCode's catalog server, `muse serve`). #keyGate says why. null for any other.
  #refusedAfterVersion(instance,environmentId,fields={}){
    const refusal=this.keyRefusal(instance,environmentId);if(!refusal)return null;
    const compatibility=this.#judged(instance.kind,fields.version);
    return {id:instance.id,kind:instance.kind,name:RUNTIMES[instance.kind].name,available:false,installed:true,authenticated:false,managed:false,account:null,...fields,message:refusal.message,...(refusal.keyMissing?{keyMissing:true}:{}),...(compatibility?{compatibility}:{})};
  }
  // Settings saved or removed a key these profiles run on, or their program or account is another now: their kept statuses go (and
  // the Codex account reads), and the models that were listed for the one before, so the next status and the next list ask each
  // harness again on what it has now.
  forgetProbes(instanceIds=[]){
    const ids=new Set([...instanceIds].map(String));if(!ids.size)return;
    for(const [lists,at] of [[this.#openCodeCatalogs,0],[this.#acpModelLists,1]])for(const key of [...lists.keys()])if(ids.has(key.split("|")[at]))lists.delete(key);
    for(const id of ids)this.#museCatalogDue({id});
    for(const [key,entry] of [...this.#probes]){
      if(entry.pending||!entry.owner)continue;
      let owner=null;try{owner=JSON.parse(entry.owner)}catch{}
      if(Array.isArray(owner)&&ids.has(String(owner[2])))this.#probes.delete(key);
    }
    this.#codexAccounts.clear();
  }
  async #probeHarness(instance,{environmentId=undefined,fresh=false,refresh=false,keepCatalog=false,recheck=false,starting=false}={}){
    // Settings' Refresh and a failure's recheck ask a harness its version again (#versionCheck); any other check reuses it.
    const versionAgain=refresh||recheck;
    const def=RUNTIMES[instance.kind];
    if(instance.kind==="native")return {id:instance.id,kind:"native",name:def.name,available:true,installed:true,authenticated:null,protocol:"native",managed:true,version:null,binary:null,message:"Built into Trebell Code"};
    if(instance.kind==="codex"){
      const checked=await this.#versionCheck(instance,{environmentId,refresh:versionAgain}),failure=checked.ok?null:versionCheckFailure(checked),host=Boolean(failure&&this.processSpawner(instance,environmentId));
      // Here a --version that ran out of time leaves the answer to Codex's account read, which has CODEX_ACCOUNT_PROBE_TIMEOUT_MS
      // (25 s) of its own and names the version. On a host (SSH, WSL) a failed check is unavailable as before (see below).
      if(failure&&(host||failure!=="timeout")){
        const missing=failure==="missing";
        return {id:instance.id,kind:"codex",name:def.name,available:false,installed:!host&&!missing,authenticated:false,protocol:"codex",version:null,binary:this.executable(instance,{environmentId}),message:missing?"Codex CLI was not found. Install it (npm install -g @openai/codex), then sign in with codex login.":(checked.stderr||checked.error||"Codex CLI is unavailable").trim().slice(0,500),found:this.#versionFound(instance,checked,failure)};
      }
      const version=failure?null:(checked.stdout||checked.stderr).trim().split(/\r?\n/)[0]||null;
      const unfit=this.#doesNotWork(instance,{protocol:"codex",version,binary:this.executable(instance,{environmentId})});if(unfit)return unfit;
      const refused=this.#refusedAfterVersion(instance,environmentId,{protocol:"codex",version,binary:this.executable(instance,{environmentId})});if(refused)return refused;
      // Readiness is Codex's own account/read answer, so non-OpenAI model providers need no login.
      const probed=await this.#codexAccount(instance,environmentId);
      if(probed.error)return {id:instance.id,kind:"codex",name:def.name,available:false,installed:true,authenticated:null,protocol:"codex",version,binary:this.executable(instance,{environmentId}),message:("Trebell Code could not read your Codex account: "+probed.error+(/[.!?]$/.test(String(probed.error).trim())?"":".")).slice(0,500),found:{account:probed.timedOut?"timeout":"failed",seconds:probed.seconds,said:probed.error}};
      const status=codexAccountStatus(probed.result.account);
      return {id:instance.id,kind:"codex",name:def.name,available:status.ready,installed:true,authenticated:status.authenticated,protocol:"codex",version:version??probed.result.version??null,binary:this.executable(instance,{environmentId}),message:status.message,account:{type:status.authType,label:status.label},found:{address:probed.result.account?.account?.email,...(failure?this.#versionFound(instance,checked,failure):{})},...(failure?{versionCheckFailed:true}:{})};
    }
    if(instance.kind==="muse")return this.#museStatus(instance,{environmentId,refresh:versionAgain});
    const command=this.executable(instance,{environmentId});
    if(instance.kind==="antigravity"&&!this.activeEnvironment(environmentId)){
      try{await access(command)}catch{
        const desktopCandidates=this.platform==="win32"&&this.env.LOCALAPPDATA?[join(this.env.LOCALAPPDATA,"Programs","antigravity","Antigravity.exe")]:this.platform==="darwin"?["/Applications/Antigravity.app"]:[];
        let companionInstalled=false;for(const candidate of desktopCandidates){try{await access(candidate);companionInstalled=true;break}catch{}}
        return {id:instance.id,kind:instance.kind,name:def.name,available:false,installed:false,authenticated:false,protocol:def.protocol,managed:true,companionInstalled,message:companionInstalled?"Antigravity desktop is installed. Press Install to use Antigravity in Trebell Code too.":"Antigravity is not installed in Trebell Code. Press Install to add it."};
      }
      const install=await readAntigravityInstall({env:this.env});
      // Antigravity on an API key is ready once Trebell has a Google Gemini key (#probeNow says when it has none); whether Google
      // takes it, a session finds out (authenticated null). On Sign in it is ready once its own sign-in is in its home: the method its
      // settings.json names, and its token file there (never read). No status check starts it: each launch unpacks about 1 GB.
      if(install?.version&&!instance.binaryPath?.trim()){
        const base={id:instance.id,kind:instance.kind,name:def.name,installed:true,protocol:def.protocol,managed:true,version:String(install.version),binary:command};
        // What the move of the old key form's key did that the person would not see (legacy-harness-key-migration.mjs) is said here,
        // on its row, until the Gemini key or Antigravity's method next changes.
        const moveNote=String(this.state?.settings?.()?.antigravityKeyNote||"").trim();
        if(this.authMethod(instance)===HARNESS_API_KEY)return {...base,...(moveNote?{found:{keyNote:moveNote}}:{}),available:true,authenticated:null,account:{authMethod:ANTIGRAVITY_API_KEY_METHOD,label:"Google Gemini API key"},message:moveNote?ANTIGRAVITY_KEY_READY+" "+moveNote:ANTIGRAVITY_KEY_READY};
        const own=await antigravitySignInState({env:this.env,platform:this.platform});
        return {...base,available:own.signedIn,authenticated:own.signedIn?null:false,account:own.signedIn?{authMethod:own.method,label:"Antigravity sign-in"}:null,message:own.signedIn?ANTIGRAVITY_SIGNED_IN:ANTIGRAVITY_SIGN_IN_NEEDED};
      }
    }
    const versionResult=await this.#versionCheck(instance,{environmentId,refresh:versionAgain}),failure=versionResult.ok?null:versionCheckFailure(versionResult),host=Boolean(failure&&this.processSpawner(instance,environmentId));
    // Here a --version that ran out of time (a cold start, a scan) or exited with an error says nothing of whether the harness
    // runs: it stays installed and may start, and its own error says why if it then fails
    // (withProbeAdvice). Its sign-in is not read, and the answer is kept for a minute (probe). On a host (SSH, WSL) a
    // failed check is unavailable as before: ssh's own failures (a host it cannot reach) are no answer of the harness's. OpenCode
    // is not ready without its version: its 1.x and 2.x servers each speak only their own client, which the relay, Git text and its
    // model list choose by that version. Its answer is kept for a minute too (probe).
    if(!host&&(failure==="timeout"||failure==="exit")){
      const versionless=instance.kind==="opencode",said=versionCheckMessage(def,instance.kind,command,versionResult,this.#versionMs(instance.kind));
      return {id:instance.id,kind:instance.kind,name:def.name,available:!versionless,installed:true,authenticated:null,protocol:def.protocol,managed:Boolean(def.managed),binary:command,version:null,account:null,versionCheckFailed:true,message:versionless?`${/[.!?…]$/.test(said)?said:said+"."} Trebell Code needs its version (1.x or 2.x) to start it.`:said,found:this.#versionFound(instance,versionResult,failure)};
    }
    if(failure)return {id:instance.id,kind:instance.kind,name:def.name,available:false,installed:!host&&failure!=="missing",authenticated:false,protocol:def.protocol,managed:Boolean(def.managed),binary:command,message:runtimeProbeFailure(def,versionResult),found:this.#versionFound(instance,versionResult,failure)};
    const unfit=instance.kind==="claude"?this.#doesNotWork(instance,{protocol:def.protocol,managed:Boolean(def.managed),binary:command,version:(versionResult.stdout||versionResult.stderr).trim().split(/\r?\n/)[0]||null}):null;if(unfit)return unfit;
    const refused=this.#refusedAfterVersion(instance,environmentId,{protocol:def.protocol,managed:Boolean(def.managed),binary:command,version:(versionResult.stdout||versionResult.stderr).trim().split(/\r?\n/)[0]||null});if(refused)return refused;
    let authenticated=true,account=null,message="Ready",found=null;const slower=this.checkTime();
    if(instance.kind==="claude"){
      // `claude auth status` prints {"loggedIn":…} (exiting 1 when signed out). A check that printed nothing, or was cut off before it
      // printed that (it timed out under load or over a slow link, did not launch, or was killed), leaves the sign-in unknown, as an
      // unread Cursor or Grok sign-in is: it never tells a signed-in person to sign in, and the answer is not kept.
      const auth=await this.#run(instance,["auth","status"],{timeoutMs:8000*slower,environmentId}),said=String(auth.stdout||"").trim();
      let answer=null;try{answer=JSON.parse(said)}catch{}
      if(answer&&typeof answer==="object"){account=answer;authenticated=Boolean(answer.loggedIn)}
      else if(!said||auth.error||auth.code===null)authenticated=null;
      // A CLI that answers in words: its exit code says.
      else authenticated=auth.ok;
      // A profile here that runs through a router or gateway has no Claude sign-in for `claude auth status` to find: the endpoint
      // holds its credentials, which only a session can check. Its ANTHROPIC_BASE_URL is the one its settings set, over its environment's.
      const endpoint=authenticated===false&&!this.processSpawner(instance,environmentId)&&claudeOwnEndpoint(this.#claudeEndpointEnv(instance));
      if(endpoint){authenticated=null;account={...(account||{}),type:CLAUDE_OWN_ENDPOINT.type,label:CLAUDE_OWN_ENDPOINT.label};message=CLAUDE_OWN_ENDPOINT.message}
      else if(authenticated===false)message=signInNeeded("claude");
      else if(authenticated==null)message="Claude Code is installed, but Trebell could not verify its authentication status.";
      // On its API key `claude auth status` reads the ANTHROPIC_API_KEY its launch has (apiKeySource), as the row then says.
      else if(this.authMethod(instance)===HARNESS_API_KEY)message="Runs on the Anthropic API key.";
    }else if(instance.kind==="cursor"){
      let about=await this.#run(instance,["about","--format","json"],{timeoutMs:8000*slower,environmentId});
      const unsupported=/unknown (?:option|argument)|unexpected argument|unrecognized (?:option|argument)/i.test(String(about.stdout||"")+"\n"+String(about.stderr||""));
      if(unsupported)about=await this.#run(instance,["about"],{timeoutMs:8000*slower,environmentId});
      const parsed=parseCursorAboutResult(about);
      authenticated=parsed.authenticated;account=parsed.email?{email:parsed.email}:null;found={plan:cursorPlan(about)};
      if(authenticated===false)message="Cursor Agent is installed but not authenticated. Run cursor-agent login.";
      else if(authenticated==null)message="Cursor Agent is installed, but Trebell could not verify its authentication status.";
    }else if(instance.kind==="grok"){
      // On an API key it runs on the xAI key (#probeNow says when Trebell has none); on Sign in only its own login counts,
      // read with `grok models`.
      if(this.authMethod(instance)===HARNESS_API_KEY){
        authenticated=true;account={authMethod:"api_key",label:"xAI API key"};message="Runs on the xAI API key.";
      }else{
        // Each `grok models` gets GROK_MODELS_TIMEOUT_MS.
        const signedIn=async()=>{const models=await this.#run(instance,["models"],{timeoutMs:GROK_MODELS_TIMEOUT_MS*slower,environmentId});return models.ok?parseGrokModelsAuth((models.stdout||"")+"\n"+(models.stderr||"")):null};
        // Grok prints the logged-out line for an access token that has just expired, then refreshes it in the same process: a
        // second `grok models` tells that from a sign-out. One is enough, since the first had saved the refreshed token by the
        // time it exited, and a third would read the same. One that reads nothing keeps the first.
        authenticated=await signedIn();
        if(authenticated===false)authenticated=(await signedIn())??false;
        if(authenticated===false)message=signInNeeded("grok");
        else if(authenticated==null)message="Grok Build is installed, but Trebell could not tell whether it is signed in.";
      }
    }else if(instance.kind==="opencode"&&!this.processSpawner(instance,environmentId)){
      const versionLine=(versionResult.stdout||versionResult.stderr).trim().split(/\r?\n/)[0]||null,compatibility=this.#judged("opencode",versionLine);
      const unavailable=(message,fields={})=>({id:instance.id,kind:instance.kind,name:def.name,available:false,installed:true,authenticated:null,protocol:def.protocol,managed:false,binary:command,version:versionLine,account:null,message,...(compatibility?{compatibility}:{}),...fields});
      if(compatibility?.status==="unsupported")return unavailable(compatibility.message);
      // The status check: the upstream providers OpenCode's matching 1.x/2.x server adapter reports connected, ready once it lists
      // models for them.
      let catalog;
      try{catalog=await this.#openCodeStatusCatalog(instance,compatibility?.version||null,{fresh,refresh,keepCatalog,starting})}
      catch(error){
        if(instance.serverUrl&&openCodeServerRefused(error))return unavailable(openCodeServerPassword(compatibility?.version),{authenticated:false,found:{list:"password"}});
        // A server still starting is not ready yet, which says nothing of whether OpenCode can list its providers: the next check, once
        // the read that goes on has OpenCode's answer, shows that answer.
        if(error?.code===OPENCODE_STILL_STARTING){const ownServer=Boolean(instance.serverUrl);return unavailable(openCodeStillStarting({ownServer}),{serverStarting:true,reason:openCodeStillStarting({ownServer,inConversation:true})})}
        const seconds=error?.timedOutSeconds;
        return unavailable(("OpenCode could not list its providers: "+(error?.message||String(error))).slice(0,500),{found:{list:seconds?"timeout":instance.serverUrl&&notReached(error)?"away":"failed",...(seconds?{seconds}:{}),said:error?.message||String(error)}});
      }
      const connected=Array.isArray(catalog?.connectedProviders)?catalog.connectedProviders.length:0,models=Array.isArray(catalog?.models)?catalog.models.length:0;
      authenticated=openCodeCatalogReady(catalog)?true:null;account={connectedProviders:connected};message=openCodeReadiness({providers:connected,models,ownServer:Boolean(instance.serverUrl)});
      const [only]=catalog?.connectedProviders??[];found={providers:connected,models,provider:catalog?.metadata?.find(({id})=>String(id).startsWith(only+"/"))?.upstreamProvider??only};
    }else if(instance.kind==="opencode"&&!instance.serverUrl){
      const auth=await this.#run(instance,["auth","list"],{timeoutMs:10_000*slower,environmentId});
      if(auth.ok){
        const parsed=parseOpenCodeAuthList((auth.stdout||"")+"\n"+(auth.stderr||""));
        authenticated=parsed.authenticated;account={connectedProviders:parsed.connected};
        message=authenticated===true
          ?("OpenCode has "+parsed.connected+" connected credential source"+(parsed.connected===1?"":"s")+".")
          :"OpenCode is available, but no upstream credentials were detected.";
      }else{
        authenticated=null;message="OpenCode is available, but Trebell could not verify connected provider credentials.";
      }
    }
    const version=(versionResult.stdout||versionResult.stderr).trim().split(/\r?\n/)[0]||null;
    const compatibility=this.#judged(instance.kind,version);
    return {id:instance.id,kind:instance.kind,name:def.name,available:authenticated!==false,installed:true,authenticated,protocol:def.protocol,managed:Boolean(def.managed),binary:command,version,account,message,...(compatibility?{compatibility}:{}),...(found?{found}:{})};
  }
  // Muse Code's status check: `muse --version`, then the models a short read-only host lists. The Muse
  // Session Protocol says nothing of the sign-in and Muse lists Meta's models only once signed in, so a list with models is ready
  // with the sign-in unknown (a turn checks it), and an empty one is not. Signed out, Muse still lists the catalog it saved in its
  // home while a key or login worked (source "providerCatalog", as a live one; 1.4.13, 2026-11-02), so the row says the sign-in is
  // not known until a turn runs, whatever was there before. A failed version check starts no host.
  async #museStatus(instance,{environmentId=undefined,refresh=false}={}){
    const def=RUNTIMES.muse,binary=this.executable(instance,{environmentId});
    const answer=fields=>({id:instance.id,kind:"muse",name:def.name,protocol:def.protocol,managed:false,binary,authenticated:null,account:null,...fields});
    if(this.processSpawner(instance,environmentId))return answer({available:false,installed:false,version:null,message:MUSE_LOCAL_ONLY});
    const checked=await this.#versionCheck(instance,{environmentId,refresh}),said=(checked.stdout||"")+"\n"+(checked.stderr||"");
    if(!checked.ok){
      if(/ENOENT|not recognized as an internal or external command|command not found/i.test(String(checked.error||checked.stderr||"")))return answer({available:false,installed:false,version:null,message:museNotFound(museInstallCommand(this.platform))});
      // Meta's launcher fetches Muse Code itself on its first run. With its updates off, as Trebell runs it (childEnv's
      // MUSE_NO_AUTO_UPDATE), a launcher that never did (an install whose first run did not finish, or a launcher a package manager
      // replaced) says only that its installed binary is missing: run once in a terminal, with its updates on, it finishes the install.
      if(MUSE_UNFINISHED_INSTALL.test(said))return answer({available:false,installed:true,version:null,message:"Meta's launcher has not fetched Muse Code yet: run `muse --version` once in a terminal to finish the install, then press Refresh.",found:{unfinished:true}});
      // What Muse printed stays out of the answer, which Settings shows.
      return answer({available:false,installed:true,version:parseMuseVersion(said),message:checked.error==="probe timed out"?"Muse Code did not answer `muse --version` in time. Press Refresh to check it again.":`Muse Code is installed, but \`muse --version\` failed${Number.isInteger(checked.code)?` with exit code ${checked.code}`:""}. Check its executable path, or install Muse Code again.`,found:{...this.#versionFound(instance,checked,versionCheckFailure(checked)),said:null}});
    }
    const version=parseMuseVersion(said),compatibility=this.#judged("muse",version),known={installed:true,version,...(compatibility?{compatibility}:{})};
    // On its API key with no key, `muse serve` would list the models of the person's own `muse login`: it does not start.
    const refusal=this.keyRefusal(instance,environmentId);if(refusal)return answer({...known,available:false,authenticated:false,message:refusal.message});
    let catalog;
    // Settings says what failed and to press its Refresh. A refused session start and a failure's advice (withProbeAdvice) say Muse's
    // own words (reason): the conversation has no Refresh, and its next message checks again (probe's starting).
    try{catalog=await this.#museCatalog(instance,version)}
    catch(error){const reason=String(error?.message||error).trim().slice(0,400);return answer({...known,available:false,reason,message:`Muse Code could not list its models: ${/[.!?…]$/.test(reason)?reason:reason+"."} Press Refresh to check it again.`,found:error?.timedOutSeconds?{list:"timeout",seconds:error.timedOutSeconds}:{list:"failed",said:reason}})}
    const onKey=this.authMethod(instance)===HARNESS_API_KEY;
    const found={models:catalog.models.length};
    if(!catalog.models.length)return answer({...known,available:false,found,message:onKey?"Muse Code listed no models for the Meta Model API key. Check the key, then press Refresh.":"Muse Code listed no models. Sign in with muse login, then press Refresh."});
    return answer({...known,available:true,found,message:onKey?"Muse Code runs on the Meta Model API key.":"Trebell Code cannot tell whether Muse Code is signed in until a turn runs. If you have not run muse login, press Sign in."});
  }
  #museCatalogs=new Map();
  // The models Muse Code lists (readMuseModelCatalog), read once per profile as it is set (its binary, version, environment and
  // approved names): each read starts the 400 MB muse binary, so every status check reuses the last list, an empty one too (Settings'
  // polls, thread starts, model lists, and the listings that answer a harness switch, a profile saved or removed and an install),
  // and a failed read for PROBE_REUSE_MS, after which the next check reads again. Settings' own listing (its open and Refresh), a
  // failed turn's recheck and picking a Muse Code whose list has no models read it again, and a session's start a failed one
  // (#museCatalogDue). Reads at once share one.
  async #museCatalog(instance,version){
    const command=this.programHere(instance),key=JSON.stringify([command,binarySignature(this.#binaryPaths(instance)),version||null,normalizeApprovedEnvironmentKeys(instance.approvedEnvironmentKeys),instance.environment||{},this.authMethod(instance)]);
    const cached=this.#museCatalogs.get(instance.id),current=cached?.key===key&&!cached.due?cached:null;
    if(current?.pending)return await current.pending;
    if(current&&!current.error)return current.value;
    if(current&&this.now()-current.at<PROBE_REUSE_MS)throw current.error;
    const pending=readMuseModelCatalog({command,env:this.#statusEnv(this.childEnv(instance)),authMethod:this.authMethod(instance),cwd:process.cwd(),slower:this.checkTime()}),entry={key,pending,value:cached?.value||null};
    this.#museCatalogs.set(instance.id,entry);
    try{
      const value=await pending;
      if(this.#museCatalogs.get(instance.id)===entry)this.#museCatalogs.set(instance.id,{key,value});
      return value;
    }catch(error){
      if(this.#museCatalogs.get(instance.id)===entry)this.#museCatalogs.set(instance.id,{key,error,at:this.now(),value:entry.value});
      throw error;
    }
  }
  // Has the next status check of a Muse Code profile (or of each) read its list again; keepListed keeps a list with models, and
  // failed keeps every list but one whose read failed. A read on its way is new enough.
  #museCatalogDue(instance=null,{keepListed=false,failed=false}={}){
    for(const [id,entry] of this.#museCatalogs)if((!instance||id===instance.id)&&!entry.pending&&!(keepListed&&!entry.error&&entry.value?.models?.length)&&!(failed&&!entry.error))this.#museCatalogs.set(id,{...entry,due:true});
  }
  // The list a Muse Code session resolves the thread's model and Thinking level against: the last one read for the profile, or null.
  museModelCatalog(instance){return this.#museCatalogs.get(instance?.id)?.value||null}
  async models(instanceOrKind,{environmentId=undefined}={}){
    const instance=typeof instanceOrKind==="string"?(this.instances().find(item=>item.kind===normalizeAgentRuntime(instanceOrKind))||defaultInstance(normalizeAgentRuntime(instanceOrKind))):instanceOrKind;
    if(instance.kind==="native")return {models:[],metadata:[],source:"provider"};
    if(instance.kind==="codex")return {models:[],metadata:[],source:"codex"};
    const status=await this.probe(instance,{environmentId});if(!status.available)return {models:[],metadata:[],source:"unavailable",error:status.message};
    // Muse Code's are the list its status check read; Refresh reads it again. The same read's skills are Muse Code's own commands,
    // which the composer's / menu offers from the window's start (muse-model-catalog.mjs askForSkills).
    if(instance.kind==="muse"){
      try{const catalog=await this.#museCatalog(instance,status.version);return {models:catalog.models,metadata:catalog.metadata,preferred:catalog.preferred,source:"live",...(catalog.commands?.length?{inventory:{commands:catalog.commands}}:{})}}
      catch(error){return {models:[],metadata:[],source:"unavailable",error:"Muse Code could not list its models: "+(error?.message||String(error))}}
    }
    if(instance.kind==="opencode"){
      // Where the relay runs OpenCode through its SDK (the profile runs on this machine): the model list, and the commands, skills and
      // agents a new chat offers before its first message.
      if(!this.processSpawner(instance,environmentId)){
        const catalog=await this.#openCodeCatalog(instance,{version:status.compatibility?.version||null});
        return {models:catalog.models,metadata:catalog.metadata,source:catalog.source,preferred:catalog.preferred,connectedProviders:catalog.connectedProviders,inventory:catalog.inventory};
      }
      // A remote OpenCode runs over ACP: its list is a session's model option, whose current value is OpenCode's default.
      return this.#acpModelList(instance,status,environmentId,"OpenCode",()=>this.#openCodeAcpModels(instance,environmentId));
    }
    if(instance.kind==="claude"){
      // The models Claude Code itself lists in its initialize answer, "default" (its own default model) first.
      // A probe of the last five minutes lists them, also one whose plan usage read failed: the Usage card reads that again.
      let probe;
      try{probe=await this.claudeCapabilities(instance,{environmentId,maxAgeMs:CLAUDE_CAPABILITIES_TTL_MS})}
      catch(error){return {models:[],metadata:[],source:"unavailable",error:"Claude Code could not list its models: "+(error?.message||String(error))}}
      const catalog=claudeModelCatalog(probe);
      // The same probe's slash commands and agents fill the composer's menus before a new chat's first message; a thread's own
      // folder probe replaces them once it starts.
      return {models:catalog.models,metadata:catalog.metadata,preferred:catalog.preferred,source:"live",inventory:{commands:Array.isArray(probe?.commands)?probe.commands:[],agents:Array.isArray(probe?.agents)?probe.agents:[]}};
    }
    // Cursor lists its models with display names and per-model effort to a client with the parameterized model picker; Grok
    // Build lists them in its initialize answer, with its slash commands, which a new chat's menu shows before its thread exists.
    if(instance.kind==="cursor")return this.#acpModelList(instance,status,environmentId,"Cursor",()=>withAcpProbe({
      ...this.#acpProbeOptions(instance,environmentId),capabilities:{...defaultAcpClientCapabilities(),_meta:{parameterizedModelPicker:true}},
    },async client=>cursorModelCatalog(await client.request("cursor/list_available_models",{},60_000*this.checkTime()))));
    if(instance.kind==="grok")return this.#acpModelList(instance,status,environmentId,"Grok Build",()=>withAcpProbe({
      ...this.#acpProbeOptions(instance,environmentId),meta:GROK_INITIALIZE_META,
    },(_client,initialized)=>({...grokModelCatalog(initialized),inventory:{commands:acpCommandsFromAvailable(initialized?._meta?.availableCommands,"grok")}})));
    if(instance.kind==="antigravity")return this.#antigravityModels(instance,environmentId);
    return {models:[],metadata:[],source:"unknown"};
  }
  #acpModelLists=new Map();
  // One ACP harness's model list, read where the profile runs and kept per profile, environment and harness version once it
  // has models; a failure is reported (never replaced by a stand-in list) and read again next time.
  async #acpModelList(instance,status,environmentId,label,load){
    const key=[instance.kind,instance.id,this.activeEnvironment(environmentId)?.id||"local",status?.version||"",this.#signInMark(instance)].join("|"),cached=this.#acpModelLists.get(key);
    let catalog;
    try{
      if(cached?.pending)catalog=await cached.pending;
      else if(cached&&Date.now()-cached.at<ACP_MODEL_LIST_REUSE_MS)catalog=cached.value;
      else{
        const pending=load();this.#acpModelLists.set(key,{pending});
        // One that was forgotten while it was read is of the account before (forgetProbes).
        let counts=false;try{catalog=await pending}finally{counts=this.#acpModelLists.get(key)?.pending===pending;if(counts)this.#acpModelLists.delete(key)}
        if(counts&&catalog?.models?.length)this.#acpModelLists.set(key,{at:Date.now(),value:catalog});
      }
    }catch(error){return {models:[],metadata:[],source:"unavailable",error:`${label} could not list its models: ${error?.message||String(error)}`}}
    if(!catalog?.models?.length)return {models:[],metadata:[],source:"unavailable",error:`${label} lists no models.`};
    return {models:catalog.models,metadata:catalog.metadata,preferred:catalog.preferred,source:"live",...(catalog.inventory?{inventory:catalog.inventory}:{})};
  }
  // How a short-lived listing process starts: where the profile runs, in the asking (supervised) launch mode; a local
  // Antigravity unpacks into a Trebell-owned temp folder from its own install folder, as its sessions do.
  #acpProbeOptions(instance,environmentId){
    const spawnProcess=this.processSpawner(instance,environmentId),command=this.executable(instance,{environmentId}),env=this.#probeEnv(instance);
    const local=!spawnProcess,cwd=local?process.cwd():(this.remoteIo(null,environmentId)?.root||"/");
    return {
      command,args:instance.kind==="opencode"?["acp"]:this.acpArgs(instance,"supervised",cwd),cwd,env,spawnProcess,
      processCwd:instance.kind==="antigravity"&&local&&command?dirname(command):null,
      runTempRoot:instance.kind==="antigravity"&&local?acpRuntimeTempRoot(env,"antigravity"):null,
      timeoutMs:(instance.kind==="antigravity"?90_000:60_000)*this.checkTime(),
    };
  }
  // A throwaway OpenCode session's model option; the session is deleted afterwards (over ACP when OpenCode offers it,
  // otherwise with its CLI once the ACP process has stopped, as the Git text session is).
  async #openCodeAcpModels(instance,environmentId){
    let sessionId=null,deleted=false;
    try{
      return await withAcpProbe(this.#acpProbeOptions(instance,environmentId),async(client,initialized)=>{
        const opened=await acpProbeSession(client,initialized,{cwd:client.cwd,timeoutMs:60_000*this.checkTime()});
        sessionId=opened.sessionId;deleted=opened.deleted;
        return acpSessionModelCatalog(opened.setup,{provider:"opencode",agent:"OpenCode"});
      });
    }finally{
      if(sessionId&&!deleted)await this.runCli(instance,["session","delete",sessionId],{environmentId,timeoutMs:15_000}).catch(()=>{});
    }
  }
  #antigravityModelLists=new Map();#antigravityRefreshes=new Map();#modelListeners=new Set();
  // Hears that a harness's model list changed after it was served, so an open composer can take the new list. Returns the
  // unsubscribe function.
  onModelsChanged(listener){
    if(typeof listener!=="function")return()=>{};
    this.#modelListeners.add(listener);return()=>{this.#modelListeners.delete(listener)};
  }
  // Antigravity's list comes from its sessions: every session start reports it here.
  // levels: the Thinking levels of each of its models, where they were read (antigravityModelLevels). They stay known.
  rememberAcpSessionModels(instance,setup,{environmentId=undefined,levels={}}={}){
    if(instance?.kind!=="antigravity")return;
    const environment=this.activeEnvironment(environmentId)?.id||null,key=this.#antigravityListKey(instance,environmentId);
    const catalog=antigravityModelCatalog(setup,{...this.#antigravityModelLists.get(key)?.levels,...levels});if(!catalog.models.length)return;
    const served=this.#antigravityModelLists.get(key)||antigravitySeedCatalog(),signature=list=>JSON.stringify([list.models,list.preferred||null,list.metadata||[]]);
    this.#antigravityModelLists.set(key,catalog);
    if(signature(served)===signature(catalog))return;
    for(const listener of [...this.#modelListeners]){try{listener({runtime:"antigravity",instanceId:instance.id,environmentId:environment})}catch{}}
  }
  // Until a session has reported the account's list, a stand-in list serves and one throwaway local session reads the
  // real list in the background. Each launch unpacks Antigravity's bundle (about 1 GB), so listing never starts it again:
  // status checks never start it; sessions and refreshes do.
  // Its session signs in with the key method on an API key when Antigravity asks (never by itself on Sign in); a refresh that ended because the machine gives Antigravity
  // no IPv6 sockets says so with the stand-in list (#antigravityModelFailures), as nothing of Antigravity's can run there.
  #antigravityModelFailures=new Map();
  // The list a profile's sessions reported is kept per sign-in as well (#signInMark): one read on the person's own sign-in never
  // stands for the Gemini key's, nor one key's for another's.
  #antigravityListKey(instance,environmentId){return [instance.id,this.activeEnvironment(environmentId)?.id||"local",this.#signInMark(instance)].join("|")}
  #antigravityModels(instance,environmentId){
    const key=this.#antigravityListKey(instance,environmentId),known=this.#antigravityModelLists.get(key);
    if(known)return {models:known.models,metadata:known.metadata,preferred:known.preferred,source:"session"};
    if(!this.#antigravityRefreshes.has(key)&&!this.processSpawner(instance,environmentId)){
      const refresh=(async()=>{
        // Only an Antigravity that can sign in starts: on an API key with a Gemini key, on Sign in once its own sign-in is in its home.
        if(this.authMethod(instance)===HARNESS_API_KEY?!this.harnessKeys(instance).ready:!(await antigravitySignInState({env:this.env,platform:this.platform})).signedIn){this.#antigravityRefreshes.delete(key);return}
        const folder=await mkdtemp(join(tmpdir(),"trebell-antigravity-models-")),options=this.#acpProbeOptions(instance,environmentId);
        try{
          const {setup,more}=await withAcpProbe(options,(client,initialized)=>afterAntigravitySignIn(client,options.env,()=>acpProbeSession(client,initialized,{cwd:folder,timeoutMs:options.timeoutMs,read:antigravityModelLevels})));
          this.rememberAcpSessionModels(instance,setup,{environmentId,levels:more||{}});
        }finally{await rm(folder,{recursive:true,force:true,maxRetries:10,retryDelay:200}).catch(()=>{})}
      })().catch(error=>{
        if(error?.code===-32000)return forgetAntigravitySignIn(antigravityHome(this.env));
        const ipv6=antigravityIpv6Failure(error);if(!ipv6)return;
        // The open windows read the list again, as for a list a session reported, and their composer says why.
        this.#antigravityModelFailures.set(key,ipv6.message);
        for(const listener of [...this.#modelListeners]){try{listener({runtime:"antigravity",instanceId:instance.id,environmentId:this.activeEnvironment(environmentId)?.id||null})}catch{}}
      });
      this.#antigravityRefreshes.set(key,refresh);
    }
    const failure=this.#antigravityModelFailures.get(key);
    return {...antigravitySeedCatalog(),source:"manifest",...(failure?{error:failure}:{})};
  }
  // Claude Code's no-prompt capability probe (models, commands, agents, account and plan usage), run where the profile runs and
  // shared for five minutes. One on this machine is told the endpoint its settings set (settingsBaseUrl), which an account answer
  // through a router does not show.
  claudeCapabilities(instance,{environmentId=undefined,cwd=null,withPlanUsage=true,fresh=false,maxAgeMs=undefined}={}){
    const profile=this.activeEnvironment(environmentId),spawnProcess=this.processSpawner(instance,environmentId);
    const settingsBaseUrl=spawnProcess?null:this.#claudeSettingsBaseUrl(instance);
    return this.claudeCapabilitiesCache.load({command:this.executable(instance,{environmentId}),cwd,env:this.#statusEnv(this.childEnv(instance)),spawnProcess,scope:spawnProcess?String(profile?.id||""):"",withPlanUsage,timeoutMs:CLAUDE_CAPABILITIES_TIMEOUT_MS*this.checkTime(),...(settingsBaseUrl!=null?{settingsBaseUrl}:{})},{fresh,maxAgeMs});
  }
  // The environment Claude Code takes its API endpoint from: the profile's, with the ANTHROPIC_BASE_URL its settings set over it.
  #claudeEndpointEnv(instance){
    const env=this.childEnv(instance),named=this.#claudeSettingsBaseUrl(instance);
    return named==null?env:{...env,ANTHROPIC_BASE_URL:named};
  }
  // The probes kept for this profile where it runs (every folder's) go, so the next read asks Claude Code again.
  dropClaudeCapabilities(instance,{environmentId=undefined}={}){
    const profile=this.activeEnvironment(environmentId),spawnProcess=this.processSpawner(instance,environmentId);
    this.claudeCapabilitiesCache.drop?.({command:this.executable(instance,{environmentId}),env:this.childEnv(instance),spawnProcess,scope:spawnProcess?String(profile?.id||""):""});
  }
  // The last usage/changed report Muse Code's sessions keep for a Muse home (muse-agent-session.mjs latestMuseSubscriptionUsage: the
  // account's, by the home its host names; the newest of any for a home not known), or null when none came.
  museUsageReport=({museHome=null}={})=>latestMuseSubscriptionUsage({museHome});
  async usageLimits(instanceOrKind,{environmentId=undefined}={}){
    const instance=typeof instanceOrKind==="string"?(this.instances().find(item=>item.kind===normalizeAgentRuntime(instanceOrKind))||defaultInstance(normalizeAgentRuntime(instanceOrKind))):instanceOrKind;
    // A profile on an API key that cannot start now reads no usage: Claude Code's probe would read the person's own plan instead.
    const refusal=this.keyRefusal(instance,environmentId);
    if(refusal)return {checkedAt:new Date(this.now()).toISOString(),windows:[],unavailable:{reason:"unsupported",message:refusal.message}};
    // A profile on its API key has no plan whose limits a card could show: the provider bills each request to the key. Its card says
    // so, instead of reading the person's own plan (Claude Code's probe) or saying the harness does not expose one.
    if(harnessAuthMethod(instance)===HARNESS_API_KEY)return {checkedAt:new Date(this.now()).toISOString(),windows:[],unavailable:{reason:"apiKey",message:apiKeyNoPlanLimits(RUNTIMES[instance.kind]?.name||instance.kind,instance.kind)}};
    // A profile with a Claude config directory of its own (its homePath, the CLAUDE_CONFIG_DIR its probe runs with) is signed in there:
    // a signed-out card names it, as a failed turn does. The default profile's is the one Trebell Code itself has, named by none.
    if(instance.kind==="claude"){
      const home=String(instance.homePath||"").trim(),configDir=home&&home!==String(this.env.CLAUDE_CONFIG_DIR||"").trim()?home:"";
      return readAgentRuntimeUsage("claude",{configDir,readCapabilities:()=>this.claudeCapabilities(instance,{environmentId})});
    }
    // Muse Code's are the windows of the last report its sessions keep for the profile's Muse home (the one its status check's host
    // named), as no read asks Muse: MSP's usage/read answers only the host's last report too. A Muse Code runs only on this machine.
    // On an API key it has none (the key is billed by its provider), and its card says the account has no limits to show, as Claude
    // Code's does on an API key.
    if(instance.kind==="muse"){
      const checkedAt=new Date(this.now()).toISOString();
      if(this.processSpawner(instance,environmentId))return {checkedAt,windows:[],unavailable:{reason:"unsupported",message:MUSE_LOCAL_ONLY}};
      return museUsageLimits(this.museUsageReport({museHome:this.#museCatalogs.get(instance.id)?.value?.museHome??null}),{now:this.now()});
    }
    // Cursor's, Grok Build's and OpenCode Go's usage would take the sign-in each keeps for itself (its stored login or a token in
    // the environment), which Trebell never reads: their meters say so, until a harness reports its usage over its own protocol.
    return readAgentRuntimeUsage(instance.kind,{name:RUNTIMES[instance.kind]?.name||instance.kind});
  }
  // The full listing answers Settings (its open, Refresh, a sign-in's follow-up) and the runtime mutations, so it checks again.
  // refresh (Settings' own listing) also reads Muse Code's model lists and OpenCode's catalogs again, which the mutations' listings reuse;
  // keepOpenCode (Settings' open, not its Refresh) keeps a complete OpenCode catalog, as those listings do.
  #pathRead=null;
  // Settings' own listing reads PATH again (refreshPath) beside its status checks, one read at a time, and resolves the folders it
  // added, or none: a read that has not answered PATH_READ_WAIT_MS after the checks end serves the next listing.
  #readPathAgain(){
    if(!this.refreshPath)return null;
    this.#pathRead||=Promise.resolve().then(()=>this.refreshPath(this.env,{platform:this.platform})).then(read=>read?.added||[],()=>[]).finally(()=>{this.#pathRead=null});
    return this.#pathRead;
  }
  async snapshot({fresh=true,refresh=false,keepOpenCode=false}={}){
    if(refresh)this.#museCatalogDue();
    // A harness installed since Trebell started is on the PATH its installer wrote (path-refresh.mjs): read again beside the checks.
    const pathRead=refresh?this.#readPathAgain():null;
    // Each status of a harness Trebell updates says whether a newer release is out and how it is updated (update). Settings' own
    // listing reads each newest release whose last answer is gone, beside the status checks where it can, else as soon as its check
    // ends, and waits for one once every check has ended, only RELEASE_WAIT_MS after its read began: one that answers while a slower
    // check runs is in this listing, one that answers later the next listing's. The other listings use the last answers.
    const instances=this.instances(),waitMs=refresh?RELEASE_WAIT_MS:null;if(refresh)for(const instance of instances)this.#startReleaseRead(instance);
    const checked=await Promise.all(instances.map(async instance=>{
      const status=await this.probe(instance,{fresh,refresh:refresh&&!keepOpenCode});
      if(refresh)void this.#updateAdvisory(instance,status,{waitMs:0}).catch(()=>null);
      return status;
    }));
    // A harness the checks did not find is checked again once PATH has folders it did not have when they began.
    if(pathRead){
      let timer=null;const added=await Promise.race([pathRead,new Promise(resolve=>{timer=setTimeout(()=>resolve([]),PATH_READ_WAIT_MS)})]).finally(()=>clearTimeout(timer));
      if(added.length)await Promise.all(instances.map(async(instance,index)=>{if(checked[index]?.installed===false)checked[index]=await this.probe(instance,{fresh:true,refresh:!keepOpenCode})}));
    }
    const statuses=await Promise.all(instances.map(async(instance,index)=>{
      const status=checked[index],update=await this.#updateAdvisory(instance,status,{waitMs}).catch(()=>null);
      return update?{...status,update}:status;
    }));
    const definitions=this.definitions().map(def=>this.#definition(def)),active=this.activeInstance();
    return {selectedRuntime:this.activeRuntime(),selectedInstanceId:active.id,compatibleInstanceIds:this.compatibleInstanceIds(active),capabilities:this.capabilities(active),definitions,instances:instances.map(instance=>this.#shownInstance(instance)),statuses,installs:this.installs()};
  }
  #shownInstance(instance){
    const {environment,...safe}=instance;
    // signIn: how the profile signs in, and for each provider whose key it can run on whether Trebell has one (never the key).
    return {...safe,environmentKeys:Object.keys(environment||{}),approvedEnvironmentKeys:normalizeApprovedEnvironmentKeys(instance.approvedEnvironmentKeys),...(harnessTakesApiKey(instance.kind)?{signIn:this.authSummary(instance)}:{})};
  }
  /** How the new UI installs a harness that is not here (HARNESS-INSTALL-01): with what, the command that runs, the host a download comes from, or the page to open. */
  installWay(kind){
    const packageName=npmPackageFor(kind,null),installWith=INSTALLED_BY[kind]??(packageName?"npm":null);
    return {installWith,installPage:kind==="cursor"?"https://cursor.com/cli":null,installHost:installWith==="download"?"storage.googleapis.com":null,
      installCommand:installWith==="npm"?shownCommand("npm",npmInstallArgs(packageName),this.platform):installWith==="installer"?museInstallCommand(this.platform):null};
  }
  /** A harness's name. */
  nameOf(kind){return RUNTIMES[kind]?.name??String(kind)}
  /** What installs or updates a harness, by its name. by: the update's (S3-23), or how it is installed. */
  toolName(kind,by){return by==="installer"?"Meta's installer":toolNamed(by,RUNTIMES[kind].name)??RUNTIMES[kind].name}
  #definition(def){
    // What a new install runs; an update says its own command in its status's update.
    const installCommand=def.id==="muse"?museInstallCommand(this.platform):INSTALLABLE_PACKAGES[def.id]?shownCommand("npm",npmInstallArgs(INSTALLABLE_PACKAGES[def.id]),this.platform)+(def.id==="opencode"?" (OpenCode 1.x)":""):null;
    return {...def,installable:Boolean(this.installable(def.id)),packageName:INSTALLABLE_PACKAGES[def.id]||null,installCommand,canAuthenticate:["codex","claude","cursor","grok","opencode","antigravity","muse"].includes(def.id),apiKey:harnessTakesApiKey(def.id)};
  }
}
