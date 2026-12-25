import { mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { trebellHome } from "./paths.mjs";
import { readJsonObjectFile, writeJsonFile } from "./json-file.mjs";
import { entriesOf, listFrom, normalizeServers, withView } from "./connections.mjs";
import { normalizeMcpServers } from "./mcp-registry.mjs";
import { redactSecretValue, withoutSecretEnvironment } from "./secret-redactor.mjs";
import { normalizeRecipes } from "./recipes.mjs";
import { normalizeProjectHooks } from "./project-hooks.mjs";
import { CHECKPOINTS_KEPT,SqliteStateCollections,threadMetaCatalogProjection } from "./sqlite-state-collections.mjs";
import { usagePartRows } from "./usage-parts.mjs";
import { normalizeRuntimeReasoningEffort } from "./model-reasoning-effort.mjs";
import { normalizeRuntimeModelServiceTier } from "./model-service-tier.mjs";
import { editableModelOption, MODEL_OPTION_LIMIT, MODEL_OPTION_VALUE_LIMIT, normalizeModelOptionSettings } from "./model-options.mjs";
import { harnessTurnOptions } from "./turn-start-params.mjs";
import { DEFAULT_MODEL_PROVIDER, normalizeProviderId } from "./provider-manager.mjs";
import { harnessList, keptSettings, keptThemes, NEW_SETTINGS, SettingNotSaved, USAGE_KEPT_DAYS } from "./new-settings.mjs";
import { toolsOff } from "./tool-switches.mjs";
import { isRetiredProviderSelection, migrateLegacyProjectSettings, migrateLegacyProviderSettings, migrateLegacyQueueItems } from "./legacy-provider-migration.mjs";

const DEFAULT_STATE = Object.freeze({
  version: 2,
  projects: [],
  threadMeta: {},
  settings: {
    followUpMode: "queue",
    autoCompactContext: true,
    autoCompactThresholdPercent: 85,
    defaultModel: null,
    defaultPermissionMode: "supervised",
    defaultWorkspaceMode: "current",
    autoPull: false,
    sourceControlMergeMethod: "squash",
    sourceControlTextStyle: "repository",
    sourceControlTextModel: null,
    sourceControlCustomInstructions: "",
    sourceControlFollowTemplates: true,
    worktreeSubmodules: "recursive",
    worktreeCleanup: {mode:"off"},
    storageCleanup: {attachmentsAfterDays:null,terminalHistoryAfterDays:null},
    appearance: "dark",
    appearanceMode: "dark",
    panelAnimationMs: 0,
    customThemes: [],
    environmentThemeSelections: {},
    notifications: true,
    notificationSound: false,
    backgroundMode: false,
    continueThreadsAfterRestart: false,
    autoSettleMergedThreads: false,
    keyboardShortcuts: {},
    keybindingRules: [],
    activeEnvironmentId: null,
    activeProjectId: null,
    environmentDefaults: {},
    agentRuntime: "codex",
    agentRuntimeInstanceId: "codex-default",
    agentRuntimeInstances: [],
    customModels: [],
    // Which models count as another in Usage, or not at all (src/models-count-as.mjs).
    modelsCountAs: [],
    modelReasoningEfforts: {},
    modelServiceTiers: {},
    modelOptionValues: {},
    modelPrices: {},
    // The person's MCP servers, one list for every harness, and the classic UI's entries, which are a view of it (src/connections.mjs).
    agentServers: [],
    mcpServers: [],
    modelProvider: DEFAULT_MODEL_PROVIDER,
    onboardingComplete: false,
  },
  environments: [],
  stashes: [],
  checkpoints: [],
  usageRecords: [],
  verificationRecords: [],
  repositoryKnowledge: [],
});

function clone(value){ return JSON.parse(JSON.stringify(value)); }
// How many usage records go at once as old ones are deleted.
const USAGE_LOT=500;
const NOTHING=Object.freeze([]);
// How much stored thread-meta text the store keeps in memory: the most recently used 64 threads, at most 2 M characters in all.
const THREAD_META_CACHE=Object.freeze({entries:64,chars:2*1024*1024});
function parseThreadMeta(text){try{return JSON.parse(text||"null")}catch{return null}}
// Whether writing next would store what the thread has apart from the time of the write: each key the patch names (but updatedAt)
// holds its stored value, and the redaction left every other key as it was.
function unchangedThreadMeta(stored,next,patch){
  if(!stored||typeof stored!=="object"||Array.isArray(stored))return false;
  const keys=Object.keys(patch||{}).filter(key=>key!=="updatedAt");
  if(!keys.length||!keys.every(key=>isDeepStrictEqual(next[key],stored[key])))return false;
  const {updatedAt:_after,...after}=next,{updatedAt:_before,...before}=stored;
  return isDeepStrictEqual(clone(after),clone(before));
}
function normalizeCleanupRules(rules={}){
  const rawDays=rules?.worktreeAfterDays;const numeric=rawDays==null?null:Math.trunc(Number(rawDays));const worktreeAfterDays=Number.isFinite(numeric)&&numeric>=1?Math.min(3650,numeric):null;
  return {worktreeAfterDays,worktreeOnMerge:Boolean(rules?.worktreeOnMerge),worktreeOnDelete:Boolean(rules?.worktreeOnDelete),worktreeUnchanged:Boolean(rules?.worktreeUnchanged)};
}
// A project icon image as the app shows it: a png, jpeg, webp or gif data URL a 1.4 MB file reads into.
function acceptedIconImage(value){const text=String(value||"").trim();return /^data:image\/(?:png|jpe?g|webp|gif);base64,/i.test(text)&&text.length<=2_000_000}
function normalizeWorktreeCleanup(value,{allowNull=false}={}){
  if(value==null)return allowNull?null:{mode:"off"};
  if(value?.mode==="custom")return {mode:"custom",rules:normalizeCleanupRules(value.rules)};
  return {mode:"off"};
}
function normalizeRetentionDays(value){
  if(value==null||value==="")return null;
  const numeric=Math.trunc(Number(value));
  return Number.isFinite(numeric)&&numeric>=1?Math.min(3650,numeric):null;
}
function normalizeStorageCleanup(value={}){
  const raw=value&&typeof value==="object"&&!Array.isArray(value)?value:{};
  return {
    attachmentsAfterDays:normalizeRetentionDays(raw.attachmentsAfterDays),
    terminalHistoryAfterDays:normalizeRetentionDays(raw.terminalHistoryAfterDays),
    // The rule for old steps (SETTINGS-STORAGE-01), which only the new UI sets: it stands there once there is one.
    ...(normalizeRetentionDays(raw.stepsAfterDays)===null?{}:{stepsAfterDays:normalizeRetentionDays(raw.stepsAfterDays)}),
  };
}
function normalizeRuntimeInstances(value){
  if(!Array.isArray(value))return [];
  return value.slice(0,100).filter(item=>item&&typeof item==="object").map(item=>({...item,environment:withoutSecretEnvironment(item.environment)}));
}
function normalizePullRequestViewedFiles(value){
  if(!value||typeof value!=="object"||Array.isArray(value))return {};
  const out={};
  for(const [key,record] of Object.entries(value).slice(-80)){
    if(!record||typeof record!=="object")continue;const files={};
    for(const [path,mark] of Object.entries(record.files||{}).slice(-1200)){
      const safe=String(path||"").slice(0,1200);if(!safe||!mark||typeof mark!=="object")continue;
      files[safe]={revision:String(mark.revision||"").slice(0,200),viewedAt:Number(mark.viewedAt)||Date.now()};
    }
    out[String(key).slice(0,200)]={headSha:String(record.headSha||"").slice(0,200),files,updatedAt:Number(record.updatedAt)||Date.now()};
  }
  return out;
}
function normalizeEnvironmentId(value){const text=String(value??"").trim();return text||null}
// A folder as two spellings of it compare: Git writes this computer's with forward slashes, and Windows reads its names in any case.
const folderOf=(path,environmentId)=>environmentId?String(path).replace(/\\/g,"/").replace(/(.)\/+$/,"$1"):process.platform==="win32"?resolve(String(path)).toLowerCase():resolve(String(path));
function normalizeCloneJob(value){
  if(!value||typeof value!=="object")return null;
  const status=["running","cancelling","completed","failed","cancelled"].includes(String(value.status))?String(value.status):"failed";
  return {
    id:String(value.id||"").slice(0,120),url:String(value.url||"").slice(0,4000),status,
    progress:Math.max(0,Math.min(100,Number(value.progress)||0)),phase:String(value.phase||"").slice(0,120),
    error:value.error?String(value.error).slice(0,4000):null,startedAt:Number(value.startedAt)||Date.now(),
    completedAt:value.completedAt==null?null:Number(value.completedAt)||null,tempPath:value.tempPath?String(value.tempPath).slice(0,4000):null,
  };
}
export const PROJECT_SCOPED_SETTING_KEYS=Object.freeze([
  "defaultModel",
  "defaultPermissionMode",
  "defaultWorkspaceMode",
  "worktreeSubmodules",
  "worktreeCleanup",
  "autoPull",
  "sourceControlMergeMethod",
  "sourceControlTextStyle",
  "sourceControlTextModel",
  "sourceControlCustomInstructions",
  "sourceControlFollowTemplates",
  "harnessesOff",
  "agentBrowser",
  "agentComputer",
  "newThread",
  "shortTexts",
]);
function normalizeScopedSetting(key,value){
  if(key==="defaultModel"){const text=String(value??"").trim();return text||null}
  if(key==="defaultPermissionMode")return ["supervised","edits","auto","full","read-only"].includes(String(value))?String(value):"supervised";
  if(key==="defaultWorkspaceMode")return ["current","worktree"].includes(String(value))?String(value):"current";
  if(key==="worktreeSubmodules")return ["recursive","top-level","none"].includes(String(value))?String(value):"recursive";
  if(key==="worktreeCleanup")return normalizeWorktreeCleanup(value);
  if(key==="sourceControlMergeMethod")return ["squash","merge","rebase"].includes(String(value))?String(value):"squash";
  if(key==="sourceControlTextStyle"){const text=String(value);if(text==="concise"||text==="descriptive")return "repository";return ["repository","conventional","custom"].includes(text)?text:"repository"}
  if(key==="sourceControlTextModel"){const text=String(value??"").trim();return text||null}
  if(key==="sourceControlCustomInstructions")return String(value??"").trim().slice(0,12000);
  if(key==="sourceControlFollowTemplates")return value!==false;
  if(key==="autoPull")return Boolean(value);
  if(key==="harnessesOff")return harnessList(value);
  if(key==="agentBrowser"||key==="agentComputer")return value!==false;
  // A window's own patch with one of these that cannot be used was refused before (scopedRefusal). One in the file is left out.
  if(key==="newThread"||key==="shortTexts")try{return NEW_SETTINGS[key].keep(value)}catch{return undefined}
  return undefined;
}
/** Refuses a scoped patch that holds what one of the new settings does not take, saying so. */
export function scopedRefusal(patch={}){for(const key of ["newThread","shortTexts"])if(Object.hasOwn(patch,key))NEW_SETTINGS[key].keep(patch[key])}
function normalizeScopedObject(value={}){
  const out={};if(!value||typeof value!=="object"||Array.isArray(value))return out;
  for(const key of PROJECT_SCOPED_SETTING_KEYS)if(Object.prototype.hasOwnProperty.call(value,key)){const kept=normalizeScopedSetting(key,value[key]);if(kept!==undefined)out[key]=kept}
  return out;
}

// What a person reads when ui-state.json is there but could not be read or understood (TrebellStateStore unreadable): which file,
// why, and what to do, as the store reads it again only when Trebell Code starts again.
export function stateFileUnreadableMessage({path,reason}={}){
  return `Trebell Code could not read ${path} (${reason}). That file holds your projects, environments and settings, so Trebell Code saves nothing over it. Fix the file, or move it away to start afresh, then quit Trebell Code and start it again.`;
}

export class TrebellStateStore {
  // Thread meta as the JSON text its sqlite row holds, so a read parses it without a round trip to sqlite. This store is the only
  // writer of state_thread_meta (one GUI server per home; the CLI and the repository MCP server never write thread meta), and it
  // replaces or drops an entry only once sqlite has the change, so an entry never differs from its row.
  #threadMetaText=new Map();#threadMetaChars=0;
  // Who follows the changes of threads' meta records (onThreadMetaChange).
  #threadMetaListeners=new Set();
  constructor(env=process.env,{keepConnection=false}={}){
    this.env=env;
    this.path=join(trebellHome(env),"ui-state.json");
    mkdirSync(dirname(this.path),{recursive:true});
    // usageVersion: another number once any usage record changed, and onUsageChange is told of it.
    this.needsRewrite=false;this.usageVersion=0;this.onUsageChange=null;
    this.state=this.#load();
    this.collections=null;
    try{
      const collections=new SqliteStateCollections(env,{keepConnection});
      const legacy=redactSecretValue({threadMeta:this.state.threadMeta,checkpoints:this.state.checkpoints,usageRecords:this.state.usageRecords,verificationRecords:this.state.verificationRecords,repositoryKnowledge:this.state.repositoryKnowledge},{environment:env,maxDepth:20,maxArray:10000,maxFields:5000});
      const migrated=collections.importLegacy(legacy);this.collections=collections;
      this.state.threadMeta={};this.state.checkpoints=[];this.state.usageRecords=[];this.state.verificationRecords=[];this.state.repositoryKnowledge=[];
      if(migrated||this.legacyCollectionsPresent)this.needsRewrite=true;
    }catch{this.collections=null}
    if(this.needsRewrite)this.#save();
  }
  // A file that is there but cannot be read or understood (another program holding it, a hand edit that broke it, a value the store
  // cannot take) is never written over: the store runs on the defaults in memory until the next start reads the file again, and the
  // log says so, as does the app, which opens no workspace on those defaults (gui-server's /api/state). Only a missing file is a
  // first start, saved from defaults.
  #unreadable(reason){
    this.legacyCollectionsPresent=false;this.unreadable={path:this.path,reason};
    console.error(`Trebell could not read ${this.path} (${reason}). It runs on default settings until it starts again and saves nothing over that file.`);
    return clone(DEFAULT_STATE);
  }
  #load(){
    const file=readJsonObjectFile(this.path);
    if(file.missing){this.legacyCollectionsPresent=false;return clone(DEFAULT_STATE)}
    if(file.unreadable)return this.#unreadable(file.unreadable);
    try{
      const parsed=file.value;
      this.legacyCollectionsPresent=["threadMeta","checkpoints","usageRecords","verificationRecords","repositoryKnowledge"].some(key=>Object.prototype.hasOwnProperty.call(parsed,key));
      const rawSettings=parsed.settings&&typeof parsed.settings==="object"?parsed.settings:{};
      const retiredCompanionSetting=["agentDeviceAccess","remoteAccessEnabled","remoteAccessPort","remoteAccessToken"].some(key=>Object.prototype.hasOwnProperty.call(rawSettings,key))
        ||Object.values(rawSettings.environmentDefaults||{}).some(value=>value&&typeof value==="object"&&Object.prototype.hasOwnProperty.call(value,"agentDeviceAccess"))
        ||(Array.isArray(parsed.projects)&&parsed.projects.some(project=>project?.settingsOverrides&&Object.prototype.hasOwnProperty.call(project.settingsOverrides,"agentDeviceAccess")));
      if(retiredCompanionSetting)this.needsRewrite=true;
      const projects=Array.isArray(parsed.projects)?parsed.projects.map(project=>({
        ...project,
        environmentId:normalizeEnvironmentId(project?.environmentId),
        settingsOverrides:normalizeScopedObject(project?.settingsOverrides),
        cloneJob:normalizeCloneJob(project?.cloneJob),
      })):[];
      const settings={...clone(DEFAULT_STATE.settings),...rawSettings};
      delete settings.remoteAccessToken;
      delete settings.remoteAccessEnabled;
      delete settings.remoteAccessPort;
      delete settings.agentDeviceAccess;
      settings.environmentDefaults=Object.fromEntries(Object.entries(rawSettings.environmentDefaults||{}).map(([id,value])=>[String(id),normalizeScopedObject(value)]));
      if(Number(parsed.version||1)<2&&rawSettings.appearanceMode==="system")settings.appearanceMode="dark";
      settings.worktreeCleanup=normalizeWorktreeCleanup(settings.worktreeCleanup);
      settings.storageCleanup=normalizeStorageCleanup(settings.storageCleanup);
      settings.sourceControlMergeMethod=normalizeScopedSetting("sourceControlMergeMethod",settings.sourceControlMergeMethod);
      settings.sourceControlTextStyle=normalizeScopedSetting("sourceControlTextStyle",settings.sourceControlTextStyle);
      settings.sourceControlTextModel=normalizeScopedSetting("sourceControlTextModel",settings.sourceControlTextModel);
      settings.sourceControlCustomInstructions=normalizeScopedSetting("sourceControlCustomInstructions",settings.sourceControlCustomInstructions);
      settings.sourceControlFollowTemplates=normalizeScopedSetting("sourceControlFollowTemplates",settings.sourceControlFollowTemplates);
      // The first start with this list makes it from the classic's entries. Later on they are its view, and what an older Trebell Code changed in
      // them meanwhile is taken into it.
      const keptServers=normalizeServers(rawSettings.agentServers);
      settings.agentServers=keptServers===null?listFrom(rawSettings.mcpServers):Array.isArray(rawSettings.mcpServers)?withView(keptServers,rawSettings.mcpServers):keptServers;
      settings.mcpServers=entriesOf(settings.agentServers);
      if(["agentServers","mcpServers"].some(name=>JSON.stringify(rawSettings[name]||[])!==JSON.stringify(settings[name])))this.needsRewrite=true;
      const normalizedRuntimeInstances=normalizeRuntimeInstances(settings.agentRuntimeInstances);
      if(JSON.stringify(rawSettings.agentRuntimeInstances||[])!==JSON.stringify(normalizedRuntimeInstances))this.needsRewrite=true;
      settings.agentRuntimeInstances=normalizedRuntimeInstances;
      if(!Object.prototype.hasOwnProperty.call(rawSettings,"onboardingComplete")&&projects.length>0)settings.onboardingComplete=true;
      // Retired model providers: re-point the Native provider selection and clear its persisted model ids. Whether the
      // retired provider was selected comes from the raw file: the merged defaults already name the new default.
      const providerMigration=migrateLegacyProviderSettings(settings,{defaultProvider:DEFAULT_MODEL_PROVIDER,retiredProviderActive:isRetiredProviderSelection(rawSettings.modelProvider)}),projectMigrations=projects.map(project=>migrateLegacyProjectSettings(project));
      if(providerMigration.changed||projectMigrations.some(item=>item.changed))this.needsRewrite=true;
      return {
        ...clone(DEFAULT_STATE),
        ...parsed,
        version:DEFAULT_STATE.version,
        settings:providerMigration.settings,
        projects:projectMigrations.map(item=>item.project),
        threadMeta:parsed.threadMeta&&typeof parsed.threadMeta==="object"?parsed.threadMeta:{},
        environments:Array.isArray(parsed.environments)?parsed.environments.map(profile=>({...profile,enabled:profile?.enabled!==false})):[],
        stashes:Array.isArray(parsed.stashes)?parsed.stashes:[],
        checkpoints:Array.isArray(parsed.checkpoints)?parsed.checkpoints:[],
        usageRecords:Array.isArray(parsed.usageRecords)?parsed.usageRecords:[],
        verificationRecords:Array.isArray(parsed.verificationRecords)?parsed.verificationRecords:[],
        repositoryKnowledge:Array.isArray(parsed.repositoryKnowledge)?parsed.repositoryKnowledge:[],
      };
    }catch(error){return this.#unreadable(String(error?.message||error))}
  }
  #save(){
    if(this.unreadable)return;
    const persisted=this.collections?{...this.state}:this.state;
    if(this.collections){delete persisted.threadMeta;delete persisted.checkpoints;delete persisted.usageRecords;delete persisted.verificationRecords;delete persisted.repositoryKnowledge}
    writeJsonFile(this.path,persisted,{mode:0o600});
  }
  // Closes the sqlite connection a store built with keepConnection holds. Later calls open their own.
  close(){this.collections?.close()}
  snapshot({includeCollections=true,threadMetaView="full",threadMetaLimit=null}={}){
    const out=clone(this.state);
    if(threadMetaView==="catalog"&&threadMetaLimit!=null){const page=this.threadMetaCatalogPage({limit:threadMetaLimit});out.threadMeta=page.threadMeta;out.threadMetaNextCursor=page.nextCursor}
    else if(this.collections)out.threadMeta=threadMetaView==="catalog"?this.collections.threadMetaCatalogMap():this.collections.threadMetaMap();
    else if(threadMetaView==="catalog")out.threadMeta=Object.fromEntries(Object.entries(out.threadMeta||{}).map(([threadId,item])=>[threadId,threadMetaCatalogProjection(item)]));
    if(!includeCollections){delete out.checkpoints;delete out.usageRecords;delete out.verificationRecords;delete out.repositoryKnowledge;return out}if(!this.collections)return out;
    out.checkpoints=this.collections.checkpoints();out.usageRecords=this.collections.usage({since:0,limit:5000});out.verificationRecords=this.collections.verificationRecords({limit:1000});out.repositoryKnowledge=this.collections.knowledge({limit:5000});return out;
  }
  settings(){ return clone(this.state.settings); }
  /** Each setting with the value it starts with. */
  settingsAsTheyCame(){ return clone(DEFAULT_STATE.settings); }
  environmentDefaults(environmentId=null){
    const base={
      defaultModel:normalizeScopedSetting("defaultModel",this.state.settings.defaultModel),
      defaultPermissionMode:normalizeScopedSetting("defaultPermissionMode",this.state.settings.defaultPermissionMode),
      defaultWorkspaceMode:normalizeScopedSetting("defaultWorkspaceMode",this.state.settings.defaultWorkspaceMode),
      worktreeSubmodules:normalizeScopedSetting("worktreeSubmodules",this.state.settings.worktreeSubmodules),
      worktreeCleanup:normalizeScopedSetting("worktreeCleanup",this.state.settings.worktreeCleanup),
      autoPull:Boolean(this.state.settings.autoPull),
      sourceControlMergeMethod:normalizeScopedSetting("sourceControlMergeMethod",this.state.settings.sourceControlMergeMethod),
      sourceControlTextStyle:normalizeScopedSetting("sourceControlTextStyle",this.state.settings.sourceControlTextStyle),
      sourceControlTextModel:normalizeScopedSetting("sourceControlTextModel",this.state.settings.sourceControlTextModel),
      sourceControlCustomInstructions:normalizeScopedSetting("sourceControlCustomInstructions",this.state.settings.sourceControlCustomInstructions),
      sourceControlFollowTemplates:normalizeScopedSetting("sourceControlFollowTemplates",this.state.settings.sourceControlFollowTemplates),
      harnessesOff:normalizeScopedSetting("harnessesOff",this.state.settings.harnessesOff),
      agentBrowser:normalizeScopedSetting("agentBrowser",this.state.settings.agentBrowser),
      agentComputer:normalizeScopedSetting("agentComputer",this.state.settings.agentComputer),
      ...Object.fromEntries(["newThread","shortTexts"].map(key=>[key,normalizeScopedSetting(key,this.state.settings[key]??null)??null])),
    };
    const id=normalizeEnvironmentId(environmentId);if(!id)return clone(base);
    return {...clone(base),...clone(this.state.settings.environmentDefaults?.[id]||{})};
  }
  /** The harnesses that are off for new threads of a project, or of a General chat with no path (HARNESS-USE-01). */
  harnessesOffIn({path=null,environmentId=null}={}){return (path?this.projectSettings(path,environmentId).effective:this.environmentDefaults(environmentId)).harnessesOff}
  /**
   * The groups of Trebell's own tools that agents are kept from in a folder, or in a General chat with no path (SETTINGS-ACCESS-01). A worktree
   * Trebell made goes by the project it was made from: it holds that project's settings as they were then.
   */
  toolsOffIn({path=null,environmentId=null}={}){
    const id=normalizeEnvironmentId(environmentId),at=folder=>folder?this.state.projects.find(project=>normalizeEnvironmentId(project.environmentId)===id&&folderOf(project.path,id)===folderOf(folder,id)):undefined;
    const here=at(path),project=at(here?.managedWorktree?.root)??here;
    return toolsOff(project?this.projectSettings(project.path,id).effective:this.environmentDefaults(id));
  }
  projectSettings(path,environmentId=null){
    const project=this.project(path,environmentId);const defaults=this.environmentDefaults(environmentId);const overrides={...(project?.settingsOverrides||{})};
    if(project){
      if(!Object.prototype.hasOwnProperty.call(overrides,"defaultModel")&&project.defaultModel)overrides.defaultModel=project.defaultModel;
      if(!Object.prototype.hasOwnProperty.call(overrides,"defaultPermissionMode")&&project.permissionMode)overrides.defaultPermissionMode=project.permissionMode;
      if(!Object.prototype.hasOwnProperty.call(overrides,"defaultWorkspaceMode")&&project.workspaceMode)overrides.defaultWorkspaceMode=project.workspaceMode;
      if(!Object.prototype.hasOwnProperty.call(overrides,"worktreeSubmodules")&&project.worktreeSubmodules)overrides.worktreeSubmodules=project.worktreeSubmodules;
      if(!Object.prototype.hasOwnProperty.call(overrides,"worktreeCleanup")&&project.worktreeCleanup!=null)overrides.worktreeCleanup=project.worktreeCleanup;
    }
    return {defaults:clone(defaults),overrides:clone(overrides),effective:{...clone(defaults),...clone(overrides)}};
  }
  updateEnvironmentDefaults(environmentId,patch={},resetKeys=[]){
    const id=normalizeEnvironmentId(environmentId);const clean=normalizeScopedObject(patch);
    if(!id){
      const direct={};
      for(const [key,value] of Object.entries(clean))direct[key==="defaultWorkspaceMode"?"defaultWorkspaceMode":key]=value;
      for(const key of resetKeys||[])if(PROJECT_SCOPED_SETTING_KEYS.includes(key))direct[key]=clone(Object.hasOwn(NEW_SETTINGS,key)?NEW_SETTINGS[key].came:DEFAULT_STATE.settings[key]);
      return this.updateSettings(direct);
    }
    const all={...(this.state.settings.environmentDefaults||{})};const current={...(all[id]||{})};
    Object.assign(current,clean);for(const key of resetKeys||[])delete current[key];
    if(Object.keys(current).length)all[id]=current;else delete all[id];
    const held=this.state.settings;this.state.settings={...held,environmentDefaults:all};
    try{this.#save()}catch(error){this.state.settings=held;throw new SettingNotSaved(error)}
    return this.environmentDefaults(id);
  }
  updateProjectSettings(path,environmentId,patch={},resetKeys=[]){
    const project=this.state.projects.find(item=>item.path===path&&normalizeEnvironmentId(item.environmentId)===normalizeEnvironmentId(environmentId));
    if(!project)throw new Error("Project was not found");
    const held=clone(project),next={...(project.settingsOverrides||{}),...normalizeScopedObject(patch)};for(const key of resetKeys||[])delete next[key];
    const mirror={environmentId:normalizeEnvironmentId(environmentId),settingsOverrides:next};
    if(Object.prototype.hasOwnProperty.call(next,"defaultModel")||resetKeys.includes("defaultModel"))mirror.defaultModel=next.defaultModel??null;
    if(Object.prototype.hasOwnProperty.call(next,"defaultPermissionMode")||resetKeys.includes("defaultPermissionMode"))mirror.permissionMode=next.defaultPermissionMode??null;
    if(Object.prototype.hasOwnProperty.call(next,"defaultWorkspaceMode")||resetKeys.includes("defaultWorkspaceMode"))mirror.workspaceMode=next.defaultWorkspaceMode??null;
    if(Object.prototype.hasOwnProperty.call(next,"worktreeSubmodules")||resetKeys.includes("worktreeSubmodules"))mirror.worktreeSubmodules=next.worktreeSubmodules??null;
    if(Object.prototype.hasOwnProperty.call(next,"worktreeCleanup")||resetKeys.includes("worktreeCleanup"))mirror.worktreeCleanup=next.worktreeCleanup??null;
    // A project whose settings change has not been opened by that: Home opens the one used last. A change that cannot be written is not kept.
    try{this.touchProject(path,mirror,{opened:false})}catch(error){for(const key of Object.keys(project))delete project[key];Object.assign(project,held);throw new SettingNotSaved(error)}
    return {project:this.project(path,environmentId),...this.projectSettings(path,environmentId)};
  }
  // Only an explicit list of changed models narrows a save. Apply it to the current map without a read between requests.
  // A named model absent from the posted map means Default or Standard. All other entries belong to their own edits.
  updateModelPicks(patch,keys){
    const record=value=>value&&typeof value==="object"&&!Array.isArray(value);
    const names=record(patch)?Object.keys(patch):[],name=names[0];
    const normalize=name==="modelReasoningEfforts"?normalizeRuntimeReasoningEffort:name==="modelServiceTiers"?normalizeRuntimeModelServiceTier:null;
    const nested=name==="modelOptionValues";
    if(names.length!==1||(!normalize&&!nested)||!record(patch[name])||!Array.isArray(keys)||!keys.length||keys.length>500)throw new Error("Invalid model settings patch");
    const next={...this.state.settings[name]},edited=new Set();
    for(const edit of keys){
      const key=nested?edit?.model:edit;
      const runtime=typeof key==="string"&&key.length<=500?/^([^:]+):[^:]*:.+$/.exec(key)?.[1]:null;
      if(!runtime)throw new Error("Invalid model key");
      // Codex takes a level and a speed too, in its own shapes (src/turn-start-params.mjs codexModelChoices).
      const choices=runtime==="codex"?{reasoningEffort:null,serviceTier:null}:harnessTurnOptions(runtime);
      if(nested){
        // Context and thinking can change in different windows for the very same model. Only an explicitly
        // named option is an edit. Clone the row before the first change so a later refusal leaves it intact.
        const option=edit.option;
        if(!Object.hasOwn(choices,"modelOptions")||!record(edit)||Object.keys(edit).length!==2||!editableModelOption(option))throw new Error("Invalid model option");
        const row=Object.hasOwn(patch[name],key)?patch[name][key]:{};
        if(!record(row))throw new Error("Invalid model options");
        if(!edited.has(key)){next[key]={...next[key]};edited.add(key)}
        if(!Object.hasOwn(row,option)){delete next[key][option];continue}
        const value=row[option];
        if(typeof value!=="string"||!value.trim()||value.trim().length>MODEL_OPTION_VALUE_LIMIT)throw new Error("Invalid model option value");
        next[key][option]=value.trim();
        continue;
      }
      const field=name==="modelReasoningEfforts"?"reasoningEffort":"serviceTier";
      if(runtime!=="native"&&!Object.hasOwn(choices,field))throw new Error("Invalid model key");
      if(!Object.hasOwn(patch[name],key)){delete next[key];continue}
      const value=patch[name][key];
      if(typeof value!=="string"||!normalize(runtime,value))throw new Error("Invalid model choice");
      next[key]=value;
    }
    for(const key of edited){
      const count=Object.keys(next[key]).length;
      if(count>MODEL_OPTION_LIMIT)throw new Error(`A model can hold at most ${MODEL_OPTION_LIMIT} options`);
      if(!count)delete next[key];
    }
    // A scoped save cannot use the whole-map trim to discard a choice outside the batch.
    if(Object.keys(next).length>500)throw new Error("A model settings map can hold at most 500 choices");
    return this.updateSettings({[name]:next});
  }
  updateSettings(patch={}){
    patch=keptSettings(patch,this.state.settings);
    if("remoteAccessToken" in patch){patch={...patch};delete patch.remoteAccessToken}
    if("remoteAccessEnabled" in patch){patch={...patch};delete patch.remoteAccessEnabled}
    if("remoteAccessPort" in patch){patch={...patch};delete patch.remoteAccessPort}
    if("agentDeviceAccess" in patch){patch={...patch};delete patch.agentDeviceAccess}
    if("modelProvider" in patch)patch={...patch,modelProvider:normalizeProviderId(patch.modelProvider)};
    if("worktreeSubmodules" in patch&&!['recursive','top-level','none'].includes(String(patch.worktreeSubmodules)))patch={...patch,worktreeSubmodules:'recursive'};
    if("worktreeCleanup" in patch)patch={...patch,worktreeCleanup:normalizeWorktreeCleanup(patch.worktreeCleanup)};
    // A storage cleanup save may name only the fields it changes (Settings saves each field as it is left): the others stay as saved.
    if("storageCleanup" in patch){const value=patch.storageCleanup,fields=value&&typeof value==="object"&&!Array.isArray(value);patch={...patch,storageCleanup:normalizeStorageCleanup(fields?{...this.state.settings.storageCleanup,...value}:value)}}
    if("sourceControlMergeMethod" in patch)patch={...patch,sourceControlMergeMethod:normalizeScopedSetting("sourceControlMergeMethod",patch.sourceControlMergeMethod)};
    if("sourceControlTextStyle" in patch)patch={...patch,sourceControlTextStyle:normalizeScopedSetting("sourceControlTextStyle",patch.sourceControlTextStyle)};
    if("sourceControlTextModel" in patch)patch={...patch,sourceControlTextModel:normalizeScopedSetting("sourceControlTextModel",patch.sourceControlTextModel)};
    if("sourceControlCustomInstructions" in patch)patch={...patch,sourceControlCustomInstructions:normalizeScopedSetting("sourceControlCustomInstructions",patch.sourceControlCustomInstructions)};
    if("sourceControlFollowTemplates" in patch)patch={...patch,sourceControlFollowTemplates:normalizeScopedSetting("sourceControlFollowTemplates",patch.sourceControlFollowTemplates)};
    if("mcpServers" in patch)patch={...patch,...this.#asServers(withView(this.state.settings.agentServers,normalizeMcpServers(patch.mcpServers)))};
    if("agentRuntimeInstances" in patch)patch={...patch,agentRuntimeInstances:normalizeRuntimeInstances(patch.agentRuntimeInstances)};
    if("modelReasoningEfforts" in patch){
      const source=patch.modelReasoningEfforts&&typeof patch.modelReasoningEfforts==="object"&&!Array.isArray(patch.modelReasoningEfforts)?patch.modelReasoningEfforts:{},normalized={};
      for(const [key,value] of Object.entries(source).slice(-500)){const k=String(key||"").slice(0,500),v=normalizeRuntimeReasoningEffort(k.split(":")[0],value);if(k&&v)normalized[k]=v}
      patch={...patch,modelReasoningEfforts:normalized};
    }
    if("modelServiceTiers" in patch){
      const source=patch.modelServiceTiers&&typeof patch.modelServiceTiers==="object"&&!Array.isArray(patch.modelServiceTiers)?patch.modelServiceTiers:{},normalized={};
      for(const [key,value] of Object.entries(source).slice(-500)){const k=String(key||"").slice(0,500),v=normalizeRuntimeModelServiceTier(k.split(":")[0],value);if(k&&v)normalized[k]=v}
      patch={...patch,modelServiceTiers:normalized};
    }
    if("modelOptionValues" in patch)patch={...patch,modelOptionValues:normalizeModelOptionSettings(patch.modelOptionValues)};
    if("customThemes" in patch)patch={...patch,customThemes:keptThemes(patch.customThemes,this.state.settings.customThemes)};
    if("panelAnimationMs" in patch){const value=Math.round(Number(patch.panelAnimationMs)||0);patch={...patch,panelAnimationMs:Math.max(0,Math.min(400,value))}}
    // What cannot be written is not kept either, or the server would work with values that are gone at its next start.
    const held=this.state.settings;this.state.settings={...held,...patch};
    try{this.#save()}catch(error){this.state.settings=held;throw new SettingNotSaved(error)}
    return this.settings();
  }
  #asServers(agentServers){return {agentServers,mcpServers:entriesOf(agentServers)}}
  /** Saves the list of MCP servers after one change of it (src/connections.mjs), with the classic UI's view of it. */
  setServers(agentServers){
    const held=this.state.settings;this.state.settings={...held,...this.#asServers(agentServers)};
    try{this.#save()}catch(error){this.state.settings=held;throw new SettingNotSaved(error)}
    return this.settings();
  }
  environments(){ return clone(this.state.environments); }
  upsertEnvironment(profile={}){
    const id=String(profile.id||randomUUID());
    let item=this.state.environments.find(x=>x.id===id);
    if(item) Object.assign(item,profile,{id,enabled:profile.enabled===undefined?item.enabled!==false:profile.enabled!==false,updatedAt:Date.now()});
    else{
      item={...profile,id,enabled:profile.enabled!==false,createdAt:Number(profile.createdAt)||Date.now(),updatedAt:Date.now()};
      this.state.environments.push(item);
    }
    this.#save();
    return clone(item);
  }
  /** What an environment is called, or was before it was removed, or null. */
  environmentName(id){return this.state.environments.find(item=>item.id===id)?.name||this.collections?.note(`placeName:${id}`)||null}
  setEnvironmentEnabled(id,enabled){
    const item=this.state.environments.find(x=>x.id===id);
    if(!item)return null;
    item.enabled=enabled!==false;item.updatedAt=Date.now();this.#save();return clone(item);
  }
  removeEnvironment(id){
    const before=this.state.environments.length,name=this.state.environments.find(x=>x.id===id)?.name;
    // Its turns go on under its last name in Usage.
    if(name)this.collections?.keepNote(`placeName:${id}`,String(name));
    this.state.environments=this.state.environments.filter(x=>x.id!==id);
    if(this.state.environments.length!==before)this.#save();
    return before!==this.state.environments.length;
  }
  projects(){ return clone(this.state.projects).sort((a,b)=>(b.lastOpenedAt||0)-(a.lastOpenedAt||0)); }
  project(path,environmentId=null){
    const id=normalizeEnvironmentId(environmentId);
    return clone(this.state.projects.find(project=>project.path===path&&normalizeEnvironmentId(project.environmentId)===id)||null);
  }
  setProjectCloneJob(path,environmentId,cloneJob){
    const id=normalizeEnvironmentId(environmentId);const project=this.state.projects.find(item=>item.path===path&&normalizeEnvironmentId(item.environmentId)===id);
    if(!project)throw new Error("Project was not found");
    project.cloneJob=normalizeCloneJob(cloneJob);this.#save();return clone(project);
  }
  touchProject(path,patch={},{opened=true}={}){
    // An image icon the app cannot show is refused before anything changes, instead of quietly taking away the icon the project had.
    if(patch.icon?.kind==="image"&&!acceptedIconImage(patch.icon.value))throw new Error("Project icon images must be png, jpeg, webp or gif images under 1.4 MB.");
    const now=Date.now();
    const name=patch.name??null;
    const environmentId=normalizeEnvironmentId(patch.environmentId);
    let project=this.state.projects.find(p=>p.path===path&&normalizeEnvironmentId(p.environmentId)===environmentId);
    if(!project){
      project={id:randomUUID(),path,environmentId,name:name||path.split(/[\\/]/).filter(Boolean).pop()||path,createdAt:now,lastOpenedAt:now,scripts:[],settingsOverrides:{}};
      this.state.projects.push(project);
    }
    if("settingsOverrides" in patch)project.settingsOverrides=normalizeScopedObject(patch.settingsOverrides);
    else if(!project.settingsOverrides||typeof project.settingsOverrides!=="object")project.settingsOverrides={};
    if("cloneJob" in patch)project.cloneJob=normalizeCloneJob(patch.cloneJob);
    project.environmentId=environmentId;
    if(opened)project.lastOpenedAt=now;
    if("name" in patch&&patch.name!=null) project.name=String(patch.name);
    if("defaultModel" in patch){project.defaultModel=patch.defaultModel?String(patch.defaultModel):null;if(project.defaultModel)project.settingsOverrides.defaultModel=normalizeScopedSetting("defaultModel",project.defaultModel);else delete project.settingsOverrides.defaultModel}
    if("permissionMode" in patch){project.permissionMode=patch.permissionMode?String(patch.permissionMode):null;if(project.permissionMode)project.settingsOverrides.defaultPermissionMode=normalizeScopedSetting("defaultPermissionMode",project.permissionMode);else delete project.settingsOverrides.defaultPermissionMode}
    if("workspaceMode" in patch){project.workspaceMode=patch.workspaceMode?String(patch.workspaceMode):null;if(project.workspaceMode)project.settingsOverrides.defaultWorkspaceMode=normalizeScopedSetting("defaultWorkspaceMode",project.workspaceMode);else delete project.settingsOverrides.defaultWorkspaceMode}
    if("worktreeSubmodules" in patch){
      const mode=patch.worktreeSubmodules==null?null:String(patch.worktreeSubmodules);
      project.worktreeSubmodules=["recursive","top-level","none"].includes(mode)?mode:null;
      if(project.worktreeSubmodules)project.settingsOverrides.worktreeSubmodules=project.worktreeSubmodules;else delete project.settingsOverrides.worktreeSubmodules;
    }
    if("worktreeCleanup" in patch){project.worktreeCleanup=normalizeWorktreeCleanup(patch.worktreeCleanup,{allowNull:true});if(project.worktreeCleanup!=null)project.settingsOverrides.worktreeCleanup=project.worktreeCleanup;else delete project.settingsOverrides.worktreeCleanup}
    if("managedWorktree" in patch){
      const raw=patch.managedWorktree;
      project.managedWorktree=raw&&typeof raw==="object"?{
        root:String(raw.root||""),branch:String(raw.branch||""),baseBranch:String(raw.baseBranch||""),submodules:["recursive","top-level","none"].includes(raw.submodules)?raw.submodules:"recursive",
        createdAt:Number(raw.createdAt)||Date.now(),cleanedAt:raw.cleanedAt==null?null:Number(raw.cleanedAt)||null,cleanupReason:raw.cleanupReason?String(raw.cleanupReason):null,
        // task: Trebell made it for a task (a New worktree send's, a multi-model send's, a delegated agent's), not the person in Source
        // Control: New task pressed in one of its threads goes back to the project it was made from (App's newTask).
        ...(raw.task===true?{task:true}:{}),
      }:null;
    }
    if("pullRequestViewedFiles" in patch)project.pullRequestViewedFiles=normalizePullRequestViewedFiles(patch.pullRequestViewedFiles);
    if("icon" in patch){
      const raw=patch.icon;
      if(!raw) project.icon=null;
      else if(typeof raw==="object"){
        const kind=["emoji","monogram","image"].includes(raw.kind)?raw.kind:null;
        const color=/^#[0-9a-f]{6}$/i.test(String(raw.color||""))?String(raw.color).toLowerCase():"#7c5cff";
        let value=String(raw.value||"").trim();
        if(kind==="emoji")value=value.slice(0,16);
        else if(kind==="monogram")value=value.replace(/[^a-z0-9]/gi,"").slice(0,2).toUpperCase();
        project.icon=kind&&value?{kind,value,color}:null;
      }
    }
    if(Array.isArray(patch.scripts)){
      project.scripts=patch.scripts.slice(0,30).map((script,index)=>({
        id:String(script?.id||randomUUID()),
        name:String(script?.name||`Action ${index+1}`).trim().slice(0,80)||`Action ${index+1}`,
        command:String(script?.command||"").trim().slice(0,8000),
        previewUrl:script?.previewUrl?String(script.previewUrl).trim().slice(0,1000):null,
        autoOpenPreview:Boolean(script?.autoOpenPreview),
        runOnWorktreeCreate:Boolean(script?.runOnWorktreeCreate),
        waitForSetup:Boolean(script?.waitForSetup),
      })).filter(script=>script.command);
    }else if(!Array.isArray(project.scripts)) project.scripts=[];
    if("preferredScriptId" in patch) project.preferredScriptId=patch.preferredScriptId?String(patch.preferredScriptId):null;
    if(project.preferredScriptId&&!project.scripts.some(script=>script.id===project.preferredScriptId))project.preferredScriptId=null;
    if(Array.isArray(patch.recipes))project.recipes=normalizeRecipes(patch.recipes).map(recipe=>({...recipe,id:recipe.id||randomUUID()}));
    else if(!Array.isArray(project.recipes))project.recipes=[];
    if(Array.isArray(patch.hooks))project.hooks=normalizeProjectHooks(patch.hooks).map(hook=>({...hook,id:hook.id||randomUUID()}));
    else if(!Array.isArray(project.hooks))project.hooks=[];
    this.#save();
    return clone(project);
  }
  projectById(id){ return clone(this.state.projects.find(project=>project.id===id)||null); }
  // The removed record, or null when no project has the id.
  removeProject(id){
    const removed=this.state.projects.find(p=>p.id===id)||null;
    this.state.projects=this.state.projects.filter(p=>p.id!==id);
    this.#save();
    return removed?clone(removed):null;
  }
  // The thread's stored meta, or null when it has none. From sqlite it is a fresh parse the caller may change; from the legacy file it
  // is the live entry, which callers copy.
  #storedThreadMeta(threadId){
    if(!this.collections)return this.state.threadMeta[threadId]||null;
    const key=String(threadId),text=this.#threadMetaText.get(key)??this.collections.threadMetaText(key);
    if(text==null)return null;
    this.#rememberThreadMeta(key,text);return parseThreadMeta(text);
  }
  #rememberThreadMeta(key,text){
    this.#forgetThreadMeta(key);this.#threadMetaText.set(key,text);this.#threadMetaChars+=text.length;
    for(const oldest of this.#threadMetaText.keys()){if(this.#threadMetaText.size<=THREAD_META_CACHE.entries&&this.#threadMetaChars<=THREAD_META_CACHE.chars)break;this.#forgetThreadMeta(oldest)}
  }
  #forgetThreadMeta(key){const text=this.#threadMetaText.get(key);if(text===undefined)return;this.#threadMetaText.delete(key);this.#threadMetaChars-=text.length}
  // The entry is dropped before the write, so a write that fails leaves the next read to sqlite.
  #putThreadMeta(threadId,item,submitReceipt=null){
    const key=String(threadId),text=JSON.stringify(item);this.#forgetThreadMeta(key);
    this.collections.putThreadMeta(key,item,text,submitReceipt);this.#rememberThreadMeta(key,text);return JSON.parse(text);
  }
  threadMeta(threadId){
    const stored=this.#storedThreadMeta(threadId)||{};
    const queue=migrateLegacyQueueItems(stored.trebellQueue);if(!queue.changed)return this.collections?stored:clone(stored);
    // Queued follow-ups saved with a retired provider's model are kept but lose that model.
    const next={...stored,trebellQueue:queue.items};
    if(this.collections)return this.#putThreadMeta(threadId,next);
    this.state.threadMeta[threadId]=next;this.#save();
    return clone(next);
  }
  updateThreadMeta(threadId,patch={},submitReceipt=null){
    // A JSON write cannot commit a queued message and its SQLite receipt together.
    if(submitReceipt&&!this.collections)throw new Error("The queue cannot save this message safely right now.");
    const stored=this.#storedThreadMeta(threadId),current=stored||{};
    const next=redactSecretValue({...current,...patch,updatedAt:Date.now()},{environment:this.env,maxDepth:20,maxArray:10000,maxFields:5000});
    for(const [key,value] of Object.entries(next)) if(value===undefined) delete next[key];
    // A patch that changes nothing but the time is not written, and the thread keeps its updatedAt and so its place in the catalog
    // order. The page posts the catalog fields of every thread it lists on each load, which was a write per thread.
    if(stored&&unchangedThreadMeta(stored,next,patch))return this.collections?stored:clone(stored);
    if(this.collections){const written=this.#putThreadMeta(threadId,next,submitReceipt);this.#threadMetaChanged(threadId);return written}
    this.state.threadMeta[threadId]=next;
    this.#save();this.#threadMetaChanged(threadId);
    return clone(next);
  }
  // Calls listener(threadId) after each write that changed a thread's meta record and after its removal, so the thread feed follows a
  // thread's snooze, section and pull requests whoever wrote them (docs/ui-spec/15-wire.md WIRE-FEED-02). Gives the way to stop.
  onThreadMetaChange(listener){this.#threadMetaListeners.add(listener);return ()=>{this.#threadMetaListeners.delete(listener)}}
  #threadMetaChanged(threadId){for(const listener of this.#threadMetaListeners)try{listener(String(threadId))}catch{}}
  listThreadMeta(){ return clone(this.collections?this.collections.threadMetaMap():this.state.threadMeta); }
  // Every thread's catalog fields (threadMetaCatalogProjection) by thread id, read at once: what the thread feed reads of the threads' meta
  // records to list them.
  threadMetaCatalogMap(){
    if(this.collections)return this.collections.threadMetaCatalogMap();
    return Object.fromEntries(Object.entries(this.state.threadMeta||{}).map(([threadId,item])=>[threadId,threadMetaCatalogProjection(item)]));
  }
  threadMetaCatalogPage({limit=100,cursor=null}={}){
    if(this.collections)return clone(this.collections.threadMetaCatalogPage({limit,cursor}));
    const capped=Math.max(1,Math.min(1000,Number(limit)||100)),offset=String(cursor||"").startsWith("legacy:")?Math.max(0,Number(String(cursor).slice(7))||0):0;
    const rows=Object.entries(this.state.threadMeta||{}).map(([threadId,item])=>[threadId,threadMetaCatalogProjection(item)]).sort((left,right)=>(Number(right[1]?.updatedAt)||0)-(Number(left[1]?.updatedAt)||0)||String(right[0]).localeCompare(String(left[0])));
    const page=rows.slice(offset,offset+capped),nextOffset=offset+page.length;
    return {threadMeta:clone(Object.fromEntries(page)),nextCursor:nextOffset<rows.length?"legacy:"+nextOffset:null};
  }
  removeThreadMeta(threadId){
    if(this.collections){this.#forgetThreadMeta(String(threadId));const removed=this.collections.removeThreadMeta(threadId);if(removed)this.#threadMetaChanged(threadId);return removed}
    if(!Object.prototype.hasOwnProperty.call(this.state.threadMeta,threadId))return false;
    delete this.state.threadMeta[threadId];this.#save();this.#threadMetaChanged(threadId);return true;
  }
  addStash({text="",attachments=[],contextChips=[],projectPath=null}={}){
    const stash={id:randomUUID(),text,attachments,contextChips,projectPath,createdAt:Date.now()};
    this.state.stashes.unshift(stash);
    this.state.stashes=this.state.stashes.slice(0,50);
    this.#save();
    return clone(stash);
  }
  listStashes(){ return clone(this.state.stashes); }
  removeStash(id){
    this.state.stashes=this.state.stashes.filter(s=>s.id!==id);
    this.#save();
  }
  // dropped: an array that gets the checkpoints this one took out past the newest CHECKPOINTS_KEPT, whose refs then go too.
  addCheckpoint(checkpoint,dropped=null){
    const item=redactSecretValue({id:checkpoint.id||randomUUID(),createdAt:Date.now(),...checkpoint},{environment:this.env,maxDepth:20,maxArray:1000,maxFields:2000});
    if(this.collections){this.collections.putCheckpoint(item,dropped);return clone(item)}
    this.state.checkpoints.unshift(item);
    if(dropped)dropped.push(...clone(this.state.checkpoints.slice(CHECKPOINTS_KEPT)));
    this.state.checkpoints=this.state.checkpoints.slice(0,CHECKPOINTS_KEPT);
    this.#save();
    return clone(item);
  }
  // A deleted thread's checkpoints, taken out and answered: none can be restored now, so their refs go too (CheckpointService).
  removeThreadCheckpoints(threadId){
    if(!threadId)return [];
    if(this.collections)return clone(this.collections.removeThreadCheckpoints(threadId));
    const gone=this.state.checkpoints.filter(c=>c.threadId===threadId);if(!gone.length)return [];
    this.state.checkpoints=this.state.checkpoints.filter(c=>c.threadId!==threadId);this.#save();
    return clone(gone);
  }
  updateCheckpoint(id,patch){
    if(this.collections){const item=this.collections.checkpoint(id);if(!item)return null;const next=redactSecretValue({...item,...patch},{environment:this.env,maxDepth:20,maxArray:1000,maxFields:2000});this.collections.putCheckpoint(next);return clone(next)}
    const item=this.state.checkpoints.find(c=>c.id===id);
    if(!item) return null;
    Object.assign(item,redactSecretValue(patch,{environment:this.env,maxDepth:20,maxArray:1000,maxFields:2000}));
    this.#save();
    return clone(item);
  }
  checkpoints(threadId=null){
    if(this.collections)return clone(this.collections.checkpoints(threadId));
    const items=threadId?this.state.checkpoints.filter(c=>c.threadId===threadId):this.state.checkpoints;
    return clone(items);
  }
  /**
   * Keeps what a turn used, or one model of it (USAGE-COUNT-01). parts: its requests apart by the price they count at (withRequest), where the
   * harness tells them. billed: use or plan, or null while that is not known. profile: the harness's profile it ran in. split: false where the
   * harness gave one number for all its tokens. kind: compaction or text for what is no turn.
   */
  recordUsage(entry={}){
    const usage=entry.usage||{};const now=Number(entry.at)||Date.now();
    const record={
      id:String(entry.id||`${entry.runtime||"unknown"}:${entry.threadId||"unknown"}:${entry.turnId||"unknown"}`),
      runtime:String(entry.runtime||"unknown"),provider:entry.provider?String(entry.provider):null,model:entry.model?String(entry.model):null,
      environmentId:normalizeEnvironmentId(entry.environmentId),
      threadId:entry.threadId?String(entry.threadId):null,turnId:entry.turnId?String(entry.turnId):null,at:now,
      usage:{
        totalTokens:Number(usage.totalTokens||0)||0,inputTokens:Number(usage.inputTokens||0)||0,cachedInputTokens:Number(usage.cachedInputTokens||0)||0,
        cacheWriteInputTokens:Number(usage.cacheWriteInputTokens||0)||0,outputTokens:Number(usage.outputTokens||0)||0,reasoningOutputTokens:Number(usage.reasoningOutputTokens||0)||0,
      },
      cost:entry.cost&&Number.isFinite(Number(entry.cost.amount))?{amount:Number(entry.cost.amount),currency:String(entry.cost.currency||"USD")}:null,
      parts:Array.isArray(entry.parts)&&entry.parts.length?clone(entry.parts):null,billed:["use","plan"].includes(entry.billed)?entry.billed:null,
      profile:entry.profile?String(entry.profile):null,split:entry.split!==false,...(entry.kind?{kind:String(entry.kind)}:{}),
    };
    const over=previous=>previous?{...previous,...record,model:record.model||previous.model,provider:record.provider||previous.provider,environmentId:record.environmentId??previous.environmentId??null,billed:record.billed??previous.billed??null,profile:record.profile??previous.profile??null}:record;
    if(this.collections){this.collections.putUsage(over(this.collections.usageRecord(record.id)));this.#usageMoved();return clone(record)}
    const index=this.state.usageRecords.findIndex(item=>item.id===record.id);
    if(index>=0)this.state.usageRecords[index]=over(this.state.usageRecords[index]);
    else this.state.usageRecords.push(record);
    this.state.usageRecords=this.state.usageRecords.sort((a,b)=>(b.at||0)-(a.at||0)).slice(0,5000);this.#save();this.#usageMoved();return clone(record);
  }
  #usageMoved(){this.usageVersion++;this.onUsageChange?.()}
  usage({days=30,limit=1000,environmentIds=undefined}={}){
    const horizon=Math.max(1,Math.min(3650,Number(days)||30));const since=Date.now()-horizon*86400000;
    const selected=Array.isArray(environmentIds)?new Set(environmentIds.map(normalizeEnvironmentId)):null;
    const records=this.collections?this.collections.usage({since,limit,environmentIds:Array.isArray(environmentIds)?environmentIds:undefined}):this.state.usageRecords.filter(item=>(item.at||0)>=since&&(!selected||selected.has(normalizeEnvironmentId(item.environmentId)))).slice(0,Math.max(1,Math.min(5000,Number(limit)||1000)));
    const total={totalTokens:0,inputTokens:0,cachedInputTokens:0,cacheWriteInputTokens:0,outputTokens:0,reasoningOutputTokens:0,costUsd:0,costKnown:0};
    const models={},runtimes={},daily={},environments={};
    for(const record of records){
      for(const key of ["totalTokens","inputTokens","cachedInputTokens","cacheWriteInputTokens","outputTokens","reasoningOutputTokens"])total[key]+=Number(record.usage?.[key]||0);
      if(record.cost?.currency==="USD"&&Number.isFinite(Number(record.cost.amount))){total.costUsd+=Number(record.cost.amount);total.costKnown++}
      const modelKey=record.model||"Unknown model";const runtimeKey=record.runtime||"unknown";const day=new Date(record.at).toISOString().slice(0,10);
      for(const [bucket,key] of [[models,modelKey],[runtimes,runtimeKey],[daily,day]]){if(!bucket[key])bucket[key]={tokens:0,costUsd:0,turns:0};bucket[key].tokens+=Number(record.usage?.totalTokens||0);bucket[key].turns++;if(record.cost?.currency==="USD")bucket[key].costUsd+=Number(record.cost.amount||0)}
      const environmentKey=normalizeEnvironmentId(record.environmentId)||"local";
      if(!environments[environmentKey])environments[environmentKey]={tokens:0,costUsd:0,turns:0};
      environments[environmentKey].tokens+=Number(record.usage?.totalTokens||0);environments[environmentKey].turns++;
      if(record.cost?.currency==="USD")environments[environmentKey].costUsd+=Number(record.cost.amount||0);
    }
    // storedTurns: every turn Trebell holds, whatever the period and environments asked for; what Clear local history clears.
    return {days:horizon,total,models,runtimes,daily,environments,environmentIds:selected?[...selected]:null,records:clone(records),storedTurns:this.collections?this.collections.usageCount():this.state.usageRecords.length};
  }
  /** The parts of a thread's records, a row for each (usagePartRows). usageVersion is another number once any record changed. */
  threadParts(threadId){const id=String(threadId||"");return this.collections?this.collections.threadParts(id):this.state.usageRecords.filter(item=>item.threadId===id).flatMap(usagePartRows)}
  /**
   * What was used from one moment until another, added up by steps of time and by what tells parts apart (usageGroups in src/usage-parts.mjs): the
   * groups, and by the number each has what its key stands for. keys: those of an answer before, which are read again only for a number they lack.
   */
  usageGroups({from,to,step=2**52,offset=0,keys:held=null}){
    if(this.collections){const groups=this.collections.usageGroups({from,to,step,offset});return {keys:held&&groups.every(({key})=>held.has(key))?held:this.collections.usageKeys(),groups}}
    const keys=new Map(),groups=[],turns=new Set();
    const first=name=>!turns.has(name)&&Boolean(turns.add(name));
    for(const {at,part,turn_id:turn,thread_id:thread,...row} of this.state.usageRecords.filter(item=>item.at>=from&&item.at<to).flatMap(usagePartRows)){
      const counts=part===0,of=turn?`${thread} ${turn}`:row.record_id;
      keys.set(groups.length,row);groups.push({...row,key:groups.length,step:Math.floor((at+offset)/step),named:row.cost_usd===null?0:1+Number(row.cost_usd>0),turns:Number(counts&&first(of)),modelTurns:Number(counts&&first(`${of} ${row.model}`)),last:at});
    }
    return {keys,groups};
  }
  // Without SQLite, what usageEntriesCount and newestUsageEntries (src/usage-parts.mjs) give, from the records themselves. kept: whether a part's key is asked for.
  #usageEntries({from,to,kept}){
    const entries=new Map();
    for(const item of this.state.usageRecords)if(item.at>=from&&item.at<to)for(const row of usagePartRows(item)){const name=row.thread_id&&row.turn_id?`${row.thread_id} ${row.turn_id}`:row.record_id,entry=entries.get(name)??entries.set(name,{asked:false,rows:[]}).get(name);entry.rows.push(row);entry.asked||=kept(row)}
    return [...entries.values()].filter(({asked})=>asked).map(({rows})=>rows).sort((a,b)=>Math.max(...b.map(({at})=>at))-Math.max(...a.map(({at})=>at)));
  }
  /** The numbers of the keys a question is about, or null for all of them: kept(key) says of each whether it is. */
  #keysOf(kept){return [...this.collections.usageKeys()].filter(([,key])=>kept(key)).map(([id])=>id)}
  /** How many turns, compactions and texts there are from one moment until another. kept(key): whether what a part's key stands for is asked for. */
  usageEntriesCount({from,to,kept=null}){return this.collections?this.collections.usageEntriesCount({from,to,keys:kept&&this.#keysOf(kept)}):this.#usageEntries({from,to,kept:kept??(()=>true)}).length}
  /** The newest of them, so many at most, each as the parts it has. */
  newestUsageEntries({from,to,kept=null,most}){return this.collections?this.collections.newestUsageEntries({from,to,most,keys:kept&&this.#keysOf(kept)}):this.#usageEntries({from,to,kept:kept??(()=>true)}).slice(0,most)}
  /** Every model that ever ran, each {runtime, provider, model} as often as it did another way. */
  usedModels(){return this.collections?[...this.collections.usageKeys().values()]:this.state.usageRecords.flatMap(usagePartRows)}
  /** How many records there are. */
  usageCount(){return this.collections?this.collections.usageCount():this.state.usageRecords.length}
  /** When the oldest record is from, or null. */
  firstUsageAt(){return this.collections?this.collections.firstUsageAt():this.state.usageRecords.reduce((first,{at})=>first===null||at<first?at:first,null)}
  /** What a cost hangs on beside the public prices: the person's models with their prices, and which count as another. The same objects until one changes. */
  turnPrices(){const {customModels,modelsCountAs}=this.state.settings;return {own:Array.isArray(customModels)?customModels:NOTHING,countAs:Array.isArray(modelsCountAs)?modelsCountAs:NOTHING}}
  threadUsage(threadId,{since=0}={}){
    const id=String(threadId||""),start=Math.max(0,Number(since)||0),records=this.collections?this.collections.threadRecords(id,start):this.state.usageRecords.filter(item=>item.threadId===id&&Number(item.at||0)>=start);
    const total={totalTokens:0,inputTokens:0,cachedInputTokens:0,cacheWriteInputTokens:0,outputTokens:0,reasoningOutputTokens:0,costUsd:0,costKnown:0};
    const tokenKeys=["totalTokens","inputTokens","cachedInputTokens","cacheWriteInputTokens","outputTokens","reasoningOutputTokens"];
    for(const record of records)for(const key of tokenKeys)total[key]+=Number(record.usage?.[key]||0);
    for(const record of records)if(record.cost?.currency==="USD"&&Number.isFinite(Number(record.cost.amount))){total.costUsd+=Number(record.cost.amount);total.costKnown++}
    return {...total,turns:records.length,records:records.length};
  }
  // Whether a thread has a goal that is not reached yet, whose count is made from the thread's records.
  #goalCounts(threadId){const goal=this.threadMeta(threadId)?.goal;return Boolean(goal)&&goal.status!=="complete"}
  /**
   * Clears every usage record, of every time and place, and gives how many there were. Those of a thread whose goal is not reached yet leave every
   * sum and list too, and go once the goal has ended, so that no goal gets its budget anew. Without SQLite they go with the others.
   */
  clearUsage(){
    try{
      if(this.collections)return this.collections.clearUsage({spared:id=>this.#goalCounts(id)});
      const count=this.state.usageRecords.length;this.state.usageRecords=[];this.state.usageClearedAtMs=Date.now();this.#save();return count;
    }finally{this.#usageMoved()}
  }
  /** When the records were last cleared, or null: chats from outside that are read again leave out what was written before. */
  usageClearedAtMs(){return this.collections?this.collections.usageClearedAtMs():this.state.usageClearedAtMs??null}
  /**
   * The running totals Claude Code gave last for a thread's conversation (USAGE-COUNT-01), {sessionId, costUSD, models}, or null. A note of the
   * server's own, which no window reads. Without SQLite there is none, and the next process counts as one of a chat that was brought in.
   */
  claudeTotals(threadId){try{return JSON.parse(this.collections?.note(`claudeTotals:${threadId}`)??"null")}catch{return null}}
  keepClaudeTotals(threadId,totals){this.collections?.keepNote(`claudeTotals:${threadId}`,totals===null?null:JSON.stringify(totals))}
  /** The moment before which records are too old for a number of days they are kept, or null for always. */
  #usageFrom(days,now){return USAGE_KEPT_DAYS.includes(days)?now-days*86_400_000:null}
  /** How many records are older than so many days. */
  usageOlderThan(days,now=Date.now()){const from=this.#usageFrom(Number(days),now);return from===null?0:this.collections?this.collections.usageBefore(from):this.state.usageRecords.filter(item=>(item.at||0)<from).length}
  /**
   * Deletes what is older than the days the records are kept (usageKeepDays), some at a time, with a rest between for what a turn writes meanwhile,
   * and lets go what was kept for goals that have ended. Gives how many records went. signal ends it early.
   */
  async cleanUsage({now=Date.now(),signal=null}={}){
    const from=this.#usageFrom(this.state.settings.usageKeepDays,now);let removed=0;
    if(this.collections){
      if(from!==null)for(;;){
        const took=this.collections.removeUsageBefore(from,{limit:USAGE_LOT,spared:id=>this.#goalCounts(id)});removed+=took;if(took)this.#usageMoved();
        if(took<USAGE_LOT||signal?.aborted)break;await new Promise(resolve=>setTimeout(resolve,5));
      }
      this.collections.forgetEndedGoals(id=>this.#goalCounts(id));return removed;
    }
    if(from===null)return 0;
    const kept=this.state.usageRecords.filter(item=>(item.at||0)>=from);removed=this.state.usageRecords.length-kept.length;
    if(removed){this.state.usageRecords=kept;this.#save();this.#usageMoved()}
    return removed;
  }
  recordVerification(entry={}){
    const now=Number(entry.updatedAt)||Date.now(),environmentId=normalizeEnvironmentId(entry.environmentId),projectPath=entry.projectPath?String(entry.projectPath):null,threadId=entry.threadId?String(entry.threadId):null,turnId=entry.turnId?String(entry.turnId):null;
    const fallbackId=threadId&&turnId?`verification:${environmentId||"local"}:${threadId}:${turnId}`:randomUUID(),id=String(entry.id||fallbackId).slice(0,300),index=this.collections?-1:this.state.verificationRecords.findIndex(item=>item.id===id),previous=this.collections?this.collections.verificationRecord(id):(index>=0?this.state.verificationRecords[index]:null);
    const record=redactSecretValue({
      id,environmentId,projectPath,threadId,turnId,
      plan:entry.plan&&typeof entry.plan==="object"?clone(entry.plan):null,
      evidence:Array.isArray(entry.evidence)?clone(entry.evidence.slice(0,300)):[],
      assessment:entry.assessment&&typeof entry.assessment==="object"?clone(entry.assessment):null,
      status:String(entry.assessment?.status||entry.status||"incomplete"),risk:String(entry.assessment?.risk||entry.plan?.risk||entry.risk||"unknown"),
      createdAt:Number(previous?.createdAt)||Number(entry.createdAt)||now,updatedAt:now,
    },{environment:this.env,maxDepth:20,maxArray:2000,maxFields:5000});
    if(this.collections){this.collections.putVerification(record);return clone(record)}
    if(index>=0)this.state.verificationRecords[index]=record;else this.state.verificationRecords.unshift(record);
    this.state.verificationRecords=this.state.verificationRecords.sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).slice(0,1000);this.#save();return clone(record);
  }
  verificationRecords(options={}){
    const threadId=options.threadId==null?null:String(options.threadId),projectPath=options.projectPath==null?null:String(options.projectPath),hasEnvironment=Object.prototype.hasOwnProperty.call(options,"environmentId"),environmentId=normalizeEnvironmentId(options.environmentId),limit=Math.max(1,Math.min(1000,Number(options.limit)||100));
    if(this.collections)return clone(this.collections.verificationRecords({threadId,projectPath,hasEnvironment,environmentId,limit}));
    return clone(this.state.verificationRecords.filter(item=>(!threadId||item.threadId===threadId)&&(!projectPath||item.projectPath===projectPath)&&(!hasEnvironment||normalizeEnvironmentId(item.environmentId)===environmentId)).slice(0,limit));
  }
  upsertRepositoryKnowledge(entry={}){
    const now=Number(entry.updatedAt)||Date.now(),id=String(entry.id||randomUUID()).slice(0,300),index=this.collections?-1:this.state.repositoryKnowledge.findIndex(item=>item.id===id),previous=this.collections?this.collections.knowledgeRecord(id):(index>=0?this.state.repositoryKnowledge[index]:null);
    const record=redactSecretValue({
      id,
      projectPath:String(entry.projectPath||previous?.projectPath||"").slice(0,4000),
      environmentId:normalizeEnvironmentId(entry.environmentId??previous?.environmentId),
      category:String(entry.category||previous?.category||"other").slice(0,120),
      fact:String(entry.fact||previous?.fact||"").slice(0,8000),
      scope:String(entry.scope||previous?.scope||"repository").slice(0,1000),
      source:String(entry.source||previous?.source||"explicit").slice(0,120),
      confidence:entry.confidence==null?(previous?.confidence??null):Math.max(0,Math.min(1,Number(entry.confidence)||0)),
      status:["verified","stale","unverified"].includes(String(entry.status||previous?.status))?String(entry.status||previous?.status):"unverified",
      evidence:Array.isArray(entry.evidence)?clone(entry.evidence.slice(0,80)):clone(previous?.evidence||[]),
      lastVerifiedRevision:entry.lastVerifiedRevision==null?(previous?.lastVerifiedRevision||null):String(entry.lastVerifiedRevision||"").slice(0,200)||null,
      staleReason:entry.staleReason==null?(previous?.staleReason||null):String(entry.staleReason||"").slice(0,2000)||null,
      verifiedAt:entry.verifiedAt==null?(previous?.verifiedAt||null):(Number(entry.verifiedAt)||null),
      createdAt:Number(previous?.createdAt)||Number(entry.createdAt)||now,updatedAt:now,
    },{environment:this.env,maxDepth:20,maxArray:1000,maxFields:3000});
    if(!record.projectPath||!record.fact)throw new Error("Repository knowledge requires projectPath and fact.");
    if(this.collections){this.collections.putKnowledge(record);return clone(record)}
    if(index>=0)this.state.repositoryKnowledge[index]=record;else this.state.repositoryKnowledge.unshift(record);
    this.state.repositoryKnowledge=this.state.repositoryKnowledge.sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).slice(0,5000);this.#save();return clone(record);
  }
  repositoryKnowledge(options={}){
    const projectPath=options.projectPath==null?null:String(options.projectPath),hasEnvironment=Object.prototype.hasOwnProperty.call(options,"environmentId"),environmentId=normalizeEnvironmentId(options.environmentId),status=options.status==null?null:String(options.status),limit=Math.max(1,Math.min(5000,Number(options.limit)||200));
    if(this.collections)return clone(this.collections.knowledge({projectPath,hasEnvironment,environmentId,status,limit}));
    return clone(this.state.repositoryKnowledge.filter(item=>(!projectPath||item.projectPath===projectPath)&&(!hasEnvironment||normalizeEnvironmentId(item.environmentId)===environmentId)&&(!status||item.status===status)).slice(0,limit));
  }
  removeRepositoryKnowledge(id){
    if(this.collections)return this.collections.removeKnowledge(id);
    const key=String(id||""),before=this.state.repositoryKnowledge.length;this.state.repositoryKnowledge=this.state.repositoryKnowledge.filter(item=>item.id!==key);
    if(this.state.repositoryKnowledge.length!==before)this.#save();return before!==this.state.repositoryKnowledge.length;
  }
}
