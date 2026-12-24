// What a window hears of Trebell Native's providers and their keys, and what a pick of one takes along (docs/ui-spec/19-providers.md
// PROVIDER-CHOOSE-01, PROVIDER-KEY-01). The routes are /api/providers and the relay's; a key itself is never in anything here.
import { HARNESS_KEY_VARIABLES, harnessAuthMethod } from "./harness-auth.mjs";

/** The harness profiles set to run on a provider's key. */
export const profilesOnKey=(instances,provider)=>instances.filter(item=>harnessAuthMethod(item)==="api-key"&&Object.hasOwn(HARNESS_KEY_VARIABLES[item.kind]||{},provider));

const REFUSALS=new Map([["key-refused","key-refused"],["key-not-tested","key-not-tested"],["key-from-variable","key-from-variable"],["PROVIDER_KEYS_UNREADABLE","keys-unreadable"]]);
/** What a refused key is, beside the words of its error: a code, the provider's own words, and whether a key saved before goes on. Nothing for any other error. */
export function keyRefusal(error){
  const code=REFUSALS.get(error?.code);
  return code?{code,status:error.status??null,reason:error.reason??null,kept:error.keptKey===true}:{};
}

// The saved Thinking levels, speeds and options of every harness's models are kept by the harness, the provider Trebell Native calls and the
// model (modelOptionKey), as both UIs read them.
const PICKED=["modelReasoningEfforts","modelServiceTiers","modelOptionValues"],PICK_KEY=/^([^:]*):([^:]*):([\s\S]*)$/;
/**
 * The settings a pick of another provider changes: the provider, and the picks of the other harnesses' models, which go along under its
 * name. Trebell Native's own stay with the provider they were made for. They move and are not copied, since each map holds 500 entries.
 */
export function pickOfProvider(settings,to){
  const from=settings.modelProvider,patch={modelProvider:to};
  for(const name of PICKED){
    const entries=Object.entries(settings[name]||{}),moved=[];
    for(const [key,value] of entries){const [,harness,provider,model]=PICK_KEY.exec(key)||[];if(harness!==undefined&&harness!=="native"&&provider===from)moved.push([key,`${harness}:${to}:${model}`,value])}
    if(!moved.length)continue;
    const gone=new Set(moved.flatMap(([key,next])=>[key,next]));
    patch[name]=Object.fromEntries([...entries.filter(([key])=>!gone.has(key)),...moved.map(([,next,value])=>[next,value])]);
  }
  return patch;
}
