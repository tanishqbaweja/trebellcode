// The parameters of turn/start for a message a person sends from the composer, built the same way wherever it is sent: the classic
// window (ui/src/App.jsx, startTurn), the new UI and the server's submit. What a window knows comes in as explicit inputs, so this
// reads no window state and every caller sends what the classic window sends (tests/goldens/turn-start/ holds what it sent). It loads
// with the classic window's first bundle; the repository context's module, which loads after the first paint (B11), comes in as the
// loaded module, with the packet it made.
import { attachmentLine } from "./attachment-line.mjs";
import { configuredModelOptions } from "./model-options.mjs";
import { configuredReasoningEffort, normalizeRuntimeReasoningEffort } from "./model-reasoning-effort.mjs";
import { codexServiceTierForTurn, codexServiceTierPickerValue, configuredModelServiceTier } from "./model-service-tier.mjs";
import { nativeSpecializedNamespaceNames, nativeTurnContextOptions } from "./native-configuration.mjs";
import { namedLevel, permissionPreset, relayHarness } from "./thread-start-params.mjs";

// The composer choices each harness on the relay takes in its turns: effort (Claude Code's effort, OpenCode's model variant, Grok's,
// Cursor's and Muse Code's effort), speed (Claude Code's and Cursor's Fast mode) and the model's other settings (Cursor's context size
// and thinking switch; Claude Code's Ultracode, which only a turn that wants it names). Codex takes them in its own shapes, and Trebell
// Native its effort and speed.
const TAKES_EFFORT=new Set(["claude","opencode","cursor","grok","muse"]);
const TAKES_SPEED=new Set(["claude","cursor"]);
const TAKES_MODEL_OPTIONS=new Set(["cursor"]);

// turn/start on the relay: the access level, plus the effort, speed and model settings the harness takes. A null effort or speed
// tells the harness to use its own default for the model.
export function harnessTurnOptions(runtime,{permissionMode="supervised",reasoningEffort=null,serviceTier=null,modelOptions={}}={}){
  if(!relayHarness(runtime))return {};
  return {
    permissionProfile:permissionMode||"supervised",
    ...(TAKES_EFFORT.has(runtime)?{reasoningEffort:reasoningEffort||null}:{}),
    ...(TAKES_SPEED.has(runtime)?{serviceTier:serviceTier||null}:{}),
    ...(TAKES_MODEL_OPTIONS.has(runtime)?{modelOptions:modelOptions&&typeof modelOptions==="object"&&!Array.isArray(modelOptions)?modelOptions:{}}:runtime==="claude"&&modelOptions?.ultracode?{modelOptions}:{}),
  };
}

// The sandbox a turn runs in, from its access level's preset (permissionPreset): Full access has none, Read only reads without the
// network, and every other level writes in the turn's folder with the network.
export function turnSandboxPolicy(permissionMode,cwd){
  const {sandbox}=permissionPreset(permissionMode);
  return sandbox==="danger-full-access"?{type:"dangerFullAccess"}:sandbox==="read-only"?{type:"readOnly",networkAccess:false}:{type:"workspaceWrite",writableRoots:[cwd],networkAccess:true,excludeTmpdirEnvVar:false,excludeSlashTmp:false};
}

// The specialized tool namespaces a message's words select among those the window has (nativeSpecializedNamespaceNames), for a harness
// that adds Trebell's tools as a message asks for them (dynamicToolExpansion); none for any other.
export function turnToolNamespaces(text,availability,runtimeCapabilities={}){
  return runtimeCapabilities.dynamicToolExpansion?nativeSpecializedNamespaceNames(text,availability):[];
}

// ---- Codex's own choices and the collaboration mode
// The effort and tier a Codex turn sends and the composer shows. While the open thread is on the model it runs, they are the thread's
// own settings (thread: what Codex reported for it); otherwise the user's pick for the model, else the custom model's (custom: the
// custom model saved in Settings under that id for Codex, unless one is given). effort null sends none (Codex uses the model's
// default); serviceTier null sends none (the thread keeps its tier).
export function codexModelChoices({settings={},provider="",model="",metadata={},custom=(settings?.customModels||[]).find(item=>item.id===model&&item.runtime==="codex")||null,thread=null}={}){
  const fromThread=Boolean(thread?.model&&thread.model===model);
  const effort=fromThread?thread.effort:(configuredReasoningEffort(settings,"codex",provider,model)||normalizeRuntimeReasoningEffort("codex",custom?.effort));
  const tier=fromThread?thread.serviceTier:configuredModelServiceTier(settings,"codex",provider,model),customTier=fromThread?null:custom?.serviceTier||null;
  return {
    fromThread,
    effort:effort||null,
    serviceTier:codexServiceTierForTurn({configured:tier,custom:customTier,metadata}),
    serviceTierPicker:codexServiceTierPickerValue(tier,metadata,customTier),
  };
}

// The collaboration mode a turn runs in, as the harness takes it: the one picked (selectedMode) among those the harness listed
// (items), on the turn's model unless the mode names its own. Codex gives collaborationMode precedence over turn/start's effort, so
// the composer's reasoning effort goes into the mode settings. Without one, the mode preset's own effort applies.
export function collaborationModePayload(items=[],selectedMode="default",model="",{effort=null}={}){
  const selected=(items||[]).find(item=>item?.mode===selectedMode);
  const resolvedModel=String(selected?.model||model||"").trim();
  if(!selected||!resolvedModel)return null;
  const chosenEffort=String(effort||"").trim();
  return {
    mode:selected.mode,
    settings:{
      model:resolvedModel,
      reasoning_effort:chosenEffort||(selected.reasoning_effort??null),
      developer_instructions:null,
    },
  };
}

// ---- A message's input
// An attached image or audio file goes as an item of its own, which the harness sends the model as it is; its kind comes from the
// extension of the file's name, in any letter case. Any other file goes by its path.
const IMAGE=/\.(png|jpe?g|gif|webp|bmp)$/i,AUDIO=/\.(mp3|wav|m4a|ogg|flac)$/i,ITEM_TYPES={image:"localImage",audio:"localAudio"};
function lastPart(path){return String(path).split(/[\\/]/).pop()}
function attachmentKind(path){const name=lastPart(path);return IMAGE.test(name)?"image":AUDIO.test(name)?"audio":"file"}

// A message's input items for the harness. On the relay: the text, then an item for each file in the order attached, an image's or
// an audio file's own and any other file's a mention by its saved name. Codex opens an attached file from the path its message names
// (src/attachment-line.mjs): one text item that holds the typed text whole, then a blank line, then one line for each attachment, one
// under the other, so the composer's limit on the text never hides a file (a file has no item of its own, and Codex would never see
// one left out), then an item for each image and audio file. A document's line also names the file its text was extracted to
// (textPath, what the GUI server's check of the message's files answered); an image's never does. displayName: the name a line shows
// for a file.
export function turnInput(runtime,text,paths,{displayName=path=>lastPart(path)||"attachment",textPath=()=>null}={}){
  if(runtime!=="codex")return [{type:"text",text,textElements:[]},...(paths||[]).map(path=>{const type=ITEM_TYPES[attachmentKind(path)];return type?{type,path}:{type:"mention",name:lastPart(path),path}})];
  const lines=[],items=[];
  for(const entry of Array.isArray(paths)?paths:[]){
    const path=String(entry||"");
    if(!path)continue;
    const kind=attachmentKind(path);
    lines.push(attachmentLine(kind,displayName(path),path,kind==="image"?null:textPath(path)));
    if(ITEM_TYPES[kind])items.push({type:ITEM_TYPES[kind],path});
  }
  const parts=[String(text??""),lines.join("\n")].filter(part=>part!=="");
  return [{type:"text",text:parts.join("\n\n"),textElements:[]},...items];
}

// A message's turn/start parameters. threadId: the thread it goes to; model and agentRuntime: the composer's model and the harness;
// provider: Trebell Native's model provider; cwd: the folder the turn works in; permissionMode: the access level the turn runs in (a
// recipe's, else the composer's; Supervised when none); providerAgent: the harness's agent picked in the composer, if any; settings:
// the Thinking, Speed and model settings saved for the model (none picked, the model's own) and the custom models; metadata: the
// model's catalog row, which names it and lists its levels; codexThread: what Codex reported for the thread the window has open
// (its model, effort and tier), which a Codex turn on that thread keeps while it runs that model; collaborationModes: the modes the
// harness listed, and collaborationMode the one the composer is on; input: the message's items (turnInput); text: the message as
// typed, whose words select the specialized tools among those the window has (availability), for a harness that adds tools as a
// message asks (runtimeCapabilities, which also say whether it takes a collaboration mode), and which the repository context reads as
// the current task; contextPacket: the repository context the send asked for, if any, and contextProvenance its module
// (src/context-provenance.mjs), loaded; goalContext: a Codex goal's guidance for its first turn; additionalContext: a recipe's
// context; toolAllowlist: a recipe's tools. Inputs left out read as none.
export function turnStartParams({threadId,model,provider,agentRuntime,cwd,permissionMode,providerAgent,settings,metadata,codexThread,collaborationModes,collaborationMode,input,text,availability,runtimeCapabilities={},contextPacket,contextProvenance,goalContext,additionalContext,toolAllowlist}){
  const meta=metadata||{},reasoningEffort=configuredReasoningEffort(settings,agentRuntime,provider,model,meta),serviceTier=configuredModelServiceTier(settings,agentRuntime,provider,model);
  const codexChoices=agentRuntime==="codex"?codexModelChoices({settings,provider,model,metadata:meta,thread:codexThread?.threadId===threadId?codexThread:null}):null;
  const collaboration=runtimeCapabilities.collaborationModes?collaborationModePayload(collaborationModes,collaborationMode,model,{effort:codexChoices?.effort||null}):null;
  const dynamicToolNamespaces=turnToolNamespaces(text,availability,runtimeCapabilities);
  // Native's message carries the repository context's seed only (nativeTurnContextOptions); other harnesses' carry its evidence.
  const context={...(contextPacket?contextProvenance.repositoryContextEntries(contextPacket,agentRuntime==="native"?nativeTurnContextOptions(text):{seedOnly:false,currentTask:text}):{}),...goalContext,...additionalContext};
  return {
    threadId,model,...(agentRuntime==="native"?{modelProvider:provider,...(reasoningEffort?{reasoningEffort}:{}),...(serviceTier?{serviceTier}:{})}:{}),cwd,
    ...(agentRuntime!=="codex"?{agent:providerAgent||null,modelLabel:meta.name||null}:namedLevel(permissionMode)),
    ...(codexChoices?.effort?{effort:codexChoices.effort}:{}),...(codexChoices?.serviceTier?{serviceTier:codexChoices.serviceTier}:{}),
    ...harnessTurnOptions(agentRuntime,{permissionMode,reasoningEffort,serviceTier,modelOptions:configuredModelOptions(settings,agentRuntime,provider,model,meta)}),
    ...(collaboration?{collaborationMode:collaboration}:{}),approvalPolicy:permissionPreset(permissionMode).approvalPolicy,sandboxPolicy:turnSandboxPolicy(permissionMode,cwd),input,
    ...(dynamicToolNamespaces.length?{dynamicToolNamespaces}:{}),...(Array.isArray(toolAllowlist)&&toolAllowlist.length?{toolAllowlist}:{}),
    ...(Object.keys(context).length?{additionalContext:context}:{}),
  };
}
