import { addsModel, MODEL_HARNESSES } from "./custom-model-catalog.mjs";
import { normalizeRuntimeReasoningEffort } from "./model-reasoning-effort.mjs";
import { normalizeRuntimeModelServiceTier } from "./model-service-tier.mjs";
import { MODEL_PROVIDERS } from "./provider-manager.mjs";
import { ownEntry, ownPrice } from "./turn-cost.mjs";

// One model of the person's own changed at a time (docs/ui-spec/19-providers.md PROVIDER-OWN-01, S3-61), so that two windows which change two of
// them, or two things of one, lose neither. Prices and Your models in Settings both save through it.

const refused=(code,field,message)=>Object.assign(new Error(message),{code,field});
// Each price as the settings keep it (customModels), by its name on the wire.
const KEPT_AS=Object.freeze({newInput:"inputPrice",storing:"cacheWritePrice",stored:"cacheReadPrice",output:"outputPrice"});

/** The four prices as they are kept, or refuses them. null takes the price away. */
function priceFields(price){
  if(price!==null&&(typeof price!=="object"||Array.isArray(price)))throw refused("no-price","price","Fill in new input, output or both.");
  const fields={};
  for(const [name,kept] of Object.entries(KEPT_AS)){
    const value=price?.[name]??null;
    if(value!==null&&!(typeof value==="number"&&Number.isFinite(value)&&value>=0))throw refused("bad-price",name,"A price is a number of 0 or more.");
    fields[kept]=value;
  }
  if(price!==null&&!ownPrice(fields))throw refused("no-price","price","Fill in new input, output or both.");
  return fields;
}

/** The ID of a model, or refuses it. fresh: nothing is saved under it yet, so a form of it that cannot work is said now. */
function idOf(harness,value,fresh){
  const id=String(value??"").trim();
  if(!id||id.length>300)throw refused("no-id","id","Type the model's ID.");
  if(fresh&&harness==="opencode"&&!/^[^/\s]+\/\S/.test(id))throw refused("needs-provider","id","An OpenCode model needs its provider in front, as in provider/model.");
  return id;
}
// What a change can name, each as the settings keep it. Only Codex takes a level and a speed of the person's for a model of its own.
const CHANGES=Object.freeze({
  added:value=>{if(typeof value!=="boolean")throw refused("no-change","added","A model is added or it is not.");return {added:value}},
  name:value=>({name:String(value??"").trim().slice(0,120)||null}),
  thinking:(value,harness)=>({effort:codexOnly(harness,"thinking",value,normalizeRuntimeReasoningEffort("codex",value))}),
  speed:(value,harness)=>({serviceTier:codexOnly(harness,"speed",value,normalizeRuntimeModelServiceTier("codex",value))}),
  price:priceFields,
});
function codexOnly(harness,field,value,known){
  if(value===null||value==="")return null;
  if(harness!=="codex"||!known)throw refused("no-change",field,"This model takes no such choice.");
  return known;
}

/**
 * The person's models with the change of one in them: {customModels}. set changes the fields it names and null empties one; id gives the model another ID,
 * and where that one is on the list already its entry gets the change. remove takes a model the person added away with its price, and from one its harness
 * lists the name, the level and the speed, so that its price stays. listed(of): whether the model's harness lists it, or null where that is not known.
 * An entry that holds nothing any more goes, but one the classic UI saved stays while it may be what brings the model into the pickers (addsModel).
 */
export function withOwnModel(settings,{action,of,fields}={},{listed=()=>null}={}){
  const harness=String(of?.harness??""),provider=harness==="native"?String(of?.provider??""):null;
  if(!MODEL_HARNESSES.has(harness)||(provider!==null&&!Object.hasOwn(MODEL_PROVIDERS,provider)))throw refused("no-model","harness","This model's harness or provider is not one Trebell Code knows.");
  const all=Array.isArray(settings.customModels)?settings.customModels:[],entryOf=model=>ownEntry(all,{runtime:harness,provider,model});
  const id=idOf(harness,of?.id,!entryOf(String(of?.id??"").trim())&&action==="set"),held=entryOf(id),stays=entry=>Boolean(ownPrice(entry)||entry.added===true||(entry.name&&entry.name!==entry.id)||entry.effort||entry.serviceTier);
  if(action==="remove"){
    const priced=held&&{...held,name:null,effort:null,serviceTier:null,added:false};
    return {customModels:held&&!addsModel(held,listed({runtime:harness,provider,model:id}))&&ownPrice(priced)?all.map(entry=>entry===held?priced:entry):all.filter(entry=>entry!==held)};
  }
  const {id:renamed,...named}=action==="set"&&fields&&typeof fields==="object"&&!Array.isArray(fields)?fields:{},names=Object.keys(named);
  if((!names.length&&renamed===undefined)||names.some(name=>!Object.hasOwn(CHANGES,name)))throw refused("no-change","fields","This server cannot change that of a model.");
  const to=renamed===undefined?id:idOf(harness,renamed,true),place=entryOf(to)??held,kept=Object.entries(held??{}).filter(([,value])=>value!==null&&value!==undefined);
  const next={id:to,name:null,runtime:harness,provider,effort:null,serviceTier:null,...(held||place?{}:{added:false}),inputPrice:null,outputPrice:null,cacheReadPrice:null,cacheWritePrice:null,...place,...Object.fromEntries(kept),
    ...Object.assign({},...names.map(name=>CHANGES[name](named[name],harness))),id:to};
  const stands=stays(next)||(next.added===undefined&&listed({runtime:harness,provider,model:to})!==true);
  const rest=all.filter(entry=>entry===place||entry!==held);
  return {customModels:stands?(place?rest.map(entry=>entry===place?next:entry):[...rest,next]):rest.filter(entry=>entry!==place)};
}
