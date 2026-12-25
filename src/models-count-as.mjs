import { MODEL_HARNESSES } from "./custom-model-catalog.mjs";
import { MODEL_PROVIDERS } from "./provider-manager.mjs";

// Which models count as another in the totals of Usage, or not at all (docs/ui-spec/19-providers.md PROVIDER-SAME-01, S3-66): the setting
// modelsCountAs, [{harness, provider, model, as}], as null for one that is left out. One entry changes at a time, and no record does.

const refused=(code,field,message)=>Object.assign(new Error(message),{code,field});
/**
 * The setting with one entry changed: {modelsCountAs}. nameOf(model): what a model of the same harness is called. A model that counts as another is
 * none that others can count as, so no chain comes about, and neither is one that is left out.
 */
export function withCountAs(settings,{action,of,as=null}={},{nameOf=({model})=>model}={}){
  const harness=String(of?.harness??""),model=String(of?.model??"").trim(),provider=harness==="native"?String(of?.provider??""):null;
  if(!model||model.length>300||!MODEL_HARNESSES.has(harness)||(provider!==null&&!Object.hasOwn(MODEL_PROVIDERS,provider)))throw refused("no-model","model","Pick the model this is about.");
  const all=Array.isArray(settings.modelsCountAs)?settings.modelsCountAs:[],beside=entry=>entry.harness===harness&&(entry.provider??null)===provider,others=all.filter(entry=>!(beside(entry)&&entry.model===model));
  if(action==="remove")return {modelsCountAs:others};
  if(action!=="set")throw refused("no-change","action","This takes set or remove.");
  const named=id=>nameOf({runtime:harness,provider,model:id}),counted=others.filter(entry=>beside(entry)&&entry.as===model);
  if(counted.length)throw refused("others-count-as","model",`${counted.map(entry=>named(entry.model)).join(", ")} ${counted.length===1?"counts":"count"} as this model already.`);
  if(as!==null){
    const target=String(as).trim(),its=others.find(entry=>beside(entry)&&entry.model===target);
    if(!target||target.length>300||target===model)throw refused("no-target","as","Pick another model it counts as.");
    if(its)throw refused("counts-as-other","as",its.as===null?`${named(target)} is left out of the totals itself.`:`${named(target)} counts as another model itself.`);
    as=target;
  }
  const entry={harness,provider,model,as},at=all.findIndex(held=>beside(held)&&held.model===model);
  return {modelsCountAs:at<0?[...all,entry]:all.map((held,index)=>index===at?entry:held)};
}
