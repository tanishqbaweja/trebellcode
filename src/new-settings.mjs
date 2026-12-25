import { BACKGROUND_CAME, BACKGROUND_PACES, patchedBackgroundChecks } from "./background-checks.mjs";
import { MODEL_PROVIDERS } from "./provider-manager.mjs";
import { HARNESS_SENDERS } from "./relay-thread-view.mjs";
import { localAddress } from "./short-texts.mjs";

// The settings the new UI brought (docs/ui-spec/09-settings.md SETTINGS-SAVE-01), each an entry of its own: came, the value it starts with,
// and keep, which gives the value to store from the one posted and the one held, or refuses it by saying what the setting takes. The settings
// the classic UI has are read as they always were (src/trebell-state.mjs).
export class SettingRefused extends Error{
  constructor(setting,takes,field=null){super(`${field?setting+"."+field:setting} takes ${takes}.`);this.code="setting-refused";this.setting=setting}
}
/** A change that could not be written to the settings file. Every value is as it was saved. */
export class SettingNotSaved extends Error{
  constructor(cause){super(String(cause?.message||cause),{cause});this.code="setting-not-saved"}
}

// The name of a value of the new UI's own. Anything else is no name of ours, and could reach what every object has.
const NAME=/^[a-z][A-Za-z0-9]{0,63}$/;
/** Harnesses by their ids, each once: Trebell Native, which is always there, and names Trebell Code does not know are left out. */
export const harnessList=posted=>Array.isArray(posted)?[...new Set(posted.map(String))].filter(id=>id!=="native"&&HARNESS_SENDERS.includes(id)):[];

function yesOrNo(setting,posted){if(typeof posted!=="boolean")throw new SettingRefused(setting,"true or false");return posted}
const named=value=>typeof value==="string"&&value.trim()!==""&&value.length<=300;
/** An object of the fields a setting has, or its refusal. A field that is left out is null. */
function fieldsOf(setting,posted,takes,names){
  if(!posted||typeof posted!=="object"||Array.isArray(posted)||!Object.keys(posted).every(name=>names.includes(name)))throw new SettingRefused(setting,takes);
  return Object.fromEntries(names.map(name=>[name,posted[name]??null]));
}
const providerOf=(setting,provider)=>{if(!Object.hasOwn(MODEL_PROVIDERS,provider))throw new SettingRefused(setting,"a provider of Trebell Native","provider");return provider};
const modelOf=(setting,model)=>{if(!named(model))throw new SettingRefused(setting,"a model's ID","model");return model.trim()};
/** What new threads start with. Whether the profile is there is for the caller to say, who knows the profiles. */
function startsWith(posted){
  if(posted===null)return null;
  const setting="newThread",{harness,profile,provider,model}=fieldsOf(setting,posted,"null, or a harness with its profile, its provider and a model",["harness","profile","provider","model"]);
  if(!HARNESS_SENDERS.includes(harness))throw new SettingRefused(setting,"a harness Trebell Code knows","harness");
  if(profile!==null&&(harness==="native"||!named(profile)))throw new SettingRefused(setting,"a profile of that harness, or null","profile");
  if(provider!==null&&harness!=="native")throw new SettingRefused(setting,"null for a harness that has no providers","provider");
  return {harness,profile,provider:provider===null?null:providerOf(setting,provider),model:model===null?null:modelOf(setting,model)};
}
/** Who writes short texts: null, a provider's model, or a model that a program on this computer runs. */
function writtenBy(posted){
  if(posted===null)return null;
  const setting="shortTexts",takes="null, a provider with a model, or the address of a program on this computer with a model";
  if(posted&&typeof posted==="object"&&"address" in posted){
    const {address,model}=fieldsOf(setting,posted,takes,["address","model"]),here=localAddress(address);
    if(!here)throw new SettingRefused(setting,"a program on this computer, at an address such as http://127.0.0.1:11434/v1","address");
    return {address:here,model:modelOf(setting,model)};
  }
  const {provider,model}=fieldsOf(setting,posted,takes,["provider","model"]);return {provider:providerOf(setting,provider),model:modelOf(setting,model)};
}
/** The times usage records can be kept for, in days, beside always. */
export const USAGE_KEPT_DAYS=Object.freeze([365,90]);

export const NEW_SETTINGS=Object.freeze({
  // What the new UI's windows alone act on. A patch is merged one key deep: a key it names takes the place of the one held, null takes a key
  // away, and every other key stays, so two windows that change two values lose neither.
  nextUi:{
    came:Object.freeze({}),
    keep(posted,held){
      if(!posted||typeof posted!=="object"||Array.isArray(posted)||!Object.keys(posted).every(key=>NAME.test(key)))throw new SettingRefused("nextUi","an object of settings by their names");
      const next={...held};for(const [key,value] of Object.entries(posted))if(value===null)delete next[key];else next[key]=value;
      return next;
    },
  },
  // The harnesses the person does not use, which new threads are not offered (HARNESS-USE-01). A project can have a list of its own.
  harnessesOff:{
    came:Object.freeze([]),
    keep(posted){if(!Array.isArray(posted))throw new SettingRefused("harnessesOff","a list of harnesses by their ids");return harnessList(posted)},
  },
  // Whether agents may use Trebell's browser, and this computer's screen, mouse and keyboard (SETTINGS-ACCESS-01). A project can say otherwise.
  agentBrowser:{came:true,keep:posted=>yesOrNo("agentBrowser",posted)},
  agentComputer:{came:true,keep:posted=>yesOrNo("agentComputer",posted)},
  // How often Trebell Code looks at things by itself, when it rests, and whether it looks for new versions of harnesses (SETTINGS-BACKGROUND-01).
  backgroundChecks:{
    came:BACKGROUND_CAME,
    keep(posted,held){
      const next=patchedBackgroundChecks(posted,held);
      if(!next)throw new SettingRefused("backgroundChecks",`a pace (${BACKGROUND_PACES.join(", ")}), and true or false for rest.battery, rest.locked and harnessVersions`);
      return next;
    },
  },
  // Whether a harness gets a newer version by itself, once that has been out for three days and no agent is at work (HARNESS-AUTO-01).
  harnessAutoUpdate:{
    came:false,
    keep(posted){if(typeof posted!=="boolean")throw new SettingRefused("harnessAutoUpdate","true or false");return posted},
  },
  // How many times as long as usual a check of a harness may take (HARNESS-TIME-01).
  harnessCheckTime:{
    came:1,
    keep(posted){if(![1,2,4].includes(posted))throw new SettingRefused("harnessCheckTime","1, 2 or 4");return posted},
  },
  // What new threads start with (PROVIDER-START-01), or null for what was used last. A project can have its own, and one of null.
  newThread:{came:null,keep:startsWith},
  // Who writes commit messages and pull request texts (PROVIDER-TEXTS-01), or null for the harness in use. A project can have its own.
  shortTexts:{came:null,keep:writtenBy},
  // How many days what each turn used and cost is kept (USAGE-HISTORY-01), or null for always.
  usageKeepDays:{
    came:null,
    keep(posted){if(posted!==null&&!USAGE_KEPT_DAYS.includes(posted))throw new SettingRefused("usageKeepDays","null, 365 or 90");return posted},
  },
});

/**
 * The person's themes as they are stored (SETTINGS-THEMES-01). A window that knows no roles, code or from, as the classic UI's, leaves them out
 * of what it posts: they stay as they were saved with the theme of that id.
 */
export function keptThemes(posted,saved){
  const held=new Map((Array.isArray(saved)?saved:[]).map(theme=>[theme?.id,theme]));
  return (Array.isArray(posted)?posted:[]).filter(theme=>theme&&typeof theme==="object"&&!Array.isArray(theme)).map(theme=>{
    const before=held.get(theme.id)??{};
    return {...theme,...Object.fromEntries(["roles","code","from"].filter(field=>!Object.hasOwn(theme,field)&&before[field]!==undefined).map(field=>[field,before[field]]))};
  });
}

/** The patch with each of those settings as it is stored. Throws before anything of it is used. */
export function keptSettings(patch,held){
  const next={...patch};
  // Two windows that send the whole list would undo each other, so it changes by one server at a time (CONNECT-SERVERS-01).
  if(Object.hasOwn(patch,"agentServers"))throw new SettingRefused("agentServers","one change of one server, at POST /api/connections");
  for(const [name,{keep,came}] of Object.entries(NEW_SETTINGS))if(Object.hasOwn(patch,name))next[name]=keep(patch[name],held[name]??came);
  return next;
}
