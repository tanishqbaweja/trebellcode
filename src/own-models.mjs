import { MODEL_HARNESSES } from "./custom-model-catalog.mjs";
import { MODEL_PROVIDERS } from "./provider-manager.mjs";
import { ownEntry, ownPrice } from "./turn-cost.mjs";

// One model of the person's own changed at a time (docs/ui-spec/19-providers.md PROVIDER-OWN-01, S3-61), so that two windows which change two of
// them, or two things of one, lose neither. Its price is the part that is there: what Prices in Settings saves and takes back.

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

/**
 * The person's models with the change of one in them: {customModels}. listed(of): whether the model's harness lists it, or null where that is not
 * known. added marks a model the person added by its ID. An entry that holds nothing any more goes, but one the classic UI saved has no such mark:
 * it stays while its harness may not list it, since it is then what brings the model into the pickers.
 */
export function withOwnModel(settings,{action,of,fields}={},{listed=()=>null}={}){
  const harness=String(of?.harness??""),id=String(of?.id??"").trim(),provider=harness==="native"?String(of?.provider??""):null;
  if(!id||id.length>300)throw refused("no-id","id","Type the model's ID.");
  if(!MODEL_HARNESSES.has(harness)||(provider!==null&&!Object.hasOwn(MODEL_PROVIDERS,provider)))throw refused("no-model","harness","This model's harness or provider is not one Trebell Code knows.");
  if(action!=="set"||!fields||typeof fields!=="object"||Object.keys(fields).join()!=="price")throw refused("no-change","fields","This server changes a model's price here.");
  const all=Array.isArray(settings.customModels)?settings.customModels:[],model={runtime:harness,provider,model:id},held=ownEntry(all,model);
  const next={...held??{id,name:null,runtime:harness,provider,effort:null,serviceTier:null,added:false},...priceFields(fields.price)};
  const stands=ownPrice(next)||next.added===true||(next.name&&next.name!==id)||next.effort||next.serviceTier||(next.added===undefined&&listed(model)!==true);
  return {customModels:stands?(held?all.map(entry=>entry===held?next:entry):[...all,next]):all.filter(entry=>entry!==held)};
}
