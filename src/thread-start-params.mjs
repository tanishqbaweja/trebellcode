// The parameters of thread/start for a thread a person starts from the composer, built the same way wherever it is started: the
// classic window (ui/src/App.jsx, createThreadFor), the new UI and the server's submit. What a window knows comes in as explicit
// inputs, so this reads no window state and every caller sends what the classic window sends (tests/goldens/thread-start/ holds what
// it sent). It loads with the classic window's first bundle; the shared tool catalog, which loads after the first paint (B11), comes in
// as the loaded module.
import { nativeSpecializedSelection, trebellDeveloperInstructions } from "./native-configuration.mjs";

// The harnesses on the agent relay (Trebell Native, Claude Code, OpenCode, Cursor, Grok Build, Antigravity, Muse Code); Codex runs on
// its own app-server.
const RELAY_HARNESSES=new Set(["native","claude","opencode","cursor","grok","antigravity","muse"]);
export function relayHarness(runtime){return RELAY_HARNESSES.has(String(runtime||""))}

// thread/start: the access level the thread starts in. The relay could otherwise only read it from the Codex-style sandbox and
// approval policy, which cannot tell Auto-accept edits from Supervised: Trebell Native, given only those, asked for every edit in
// Auto-accept edits as in Supervised.
export function harnessThreadOptions(runtime,{permissionMode="supervised"}={}){
  return relayHarness(runtime)?{permissionProfile:permissionMode||"supervised"}:{};
}

// The Codex-style approval policy and sandbox of each access level the composer offers, which a new thread starts in and each turn
// carries, as a new object each time. Its keys are thread/start's own, in its order, and nothing else, as the thread's parameters
// take them as they are. Auto-accept edits has Supervised's (the relay tells them apart by the access level itself), and so does any
// level not listed.
export function permissionPreset(mode){
  if(mode==="full")return {approvalPolicy:"never",sandbox:"danger-full-access"};
  if(mode==="read-only")return {approvalPolicy:"on-request",sandbox:"read-only"};
  if(mode==="auto")return {approvalPolicy:"untrusted",sandbox:"workspace-write"};
  return {approvalPolicy:"on-request",sandbox:"workspace-write"};
}

// The access level a Codex message names beside Codex's own policy, which cannot tell Auto-accept edits from Supervised. The server reads
// it (withCodexSupervision, src/codex-policy-adapter.mjs) and takes it off before Codex.
export const namedLevel=mode=>({_trebellPermissionMode:mode||"supervised"});

// A new thread's thread/start parameters. model and agentRuntime: the composer's model and the harness; provider: Trebell Native's
// model provider; cwd: the folder the thread works in; projectless: a General chat; permissionMode: the access level (Supervised when
// none); providerAgent: the harness's agent picked in the composer, if any; taskText: the first message, whose words select the
// specialized tools (nativeSpecializedSelection) among those the window has (availability: browser, computer, sourceControl,
// delegation); runtimeCapabilities: the harness's (src/runtime-capabilities.mjs); toolCatalog: src/shared-tool-catalog.mjs, loaded;
// projectId: the harness's own project for the folder, for a harness that keeps them. model, provider, cwd and projectless go into the
// parameters as they come, as the classic window sent them; the other inputs may be left out and then read as none, with no defaults
// written out, which keeps this small in the classic window's first bundle (B11).
export function threadStartParams({model,provider,agentRuntime,cwd,projectless,permissionMode,providerAgent,taskText,availability,runtimeCapabilities={},toolCatalog,projectId}){
  const specializedTools=nativeSpecializedSelection(taskText,availability);
  return {
    model,...(agentRuntime==="native"?{modelProvider:provider}:{}),cwd,projectless,...(agentRuntime!=="codex"?{agent:providerAgent||null}:namedLevel(permissionMode)),
    ...harnessThreadOptions(agentRuntime,{permissionMode}),...(projectId?{projectId}:{}),...permissionPreset(permissionMode),
    ephemeral:false,threadSource:"trebell-code",dynamicTools:toolCatalog.sharedDynamicToolNamespaces(specializedTools),
    // Native's developer text is the benchmark runner's too (src/native-configuration.mjs); only other harnesses' threads keep the
    // web-research sentence.
    developerInstructions:trebellDeveloperInstructions({projectless,dynamicTools:Boolean(runtimeCapabilities.dynamicTools),browser:specializedTools.browser,delegation:specializedTools.delegation,webResearch:agentRuntime!=="native"}),
  };
}
