// The models a person added or priced in Settings (settings.customModels) joined to a harness's model catalog: those of the harness,
// and for Trebell Native those saved for the provider the catalog is from. A model the catalog lists stays as it lists it, one entry
// that is not marked custom: a price or setting saved for it adds only a display name the person gave it and the effort and service
// tier set. A model it leaves out is added once, marked custom, unless the person saved nothing but its price in Prices (added: false).
export const MODEL_HARNESSES=new Set(["native","codex","claude","opencode","cursor","grok","antigravity","muse"]);

/**
 * Whether an entry is what brings its model into the lists: the person added it by its ID (PROVIDER-OWN-01). One the classic UI saved does not say so:
 * it counts as added while it has no price, or while its harness is known not to list the model. listed: whether it does, or null where that is not known.
 */
export function addsModel(entry,listed=null){
  if(listed===true)return false;
  if(entry?.added!==undefined)return entry.added===true;
  return listed===false||["inputPrice","outputPrice","cacheReadPrice","cacheWritePrice"].every(price=>entry?.[price]==null);
}

export function withCustomModels(catalog,{customModels=[],runtime,provider}={}){
  if(!MODEL_HARNESSES.has(runtime))return catalog;
  const custom=(Array.isArray(customModels)?customModels:[]).filter(item=>item&&item.id&&item.runtime===runtime&&(runtime!=="native"||item.provider===provider)&&(item.added!==false||catalog.models?.includes(item.id)));
  if(!custom.length)return catalog;
  const models=[...(Array.isArray(catalog.models)?catalog.models:[])],metadataModels=[...(catalog.metadata?.models||[])];
  for(const item of custom){
    if(!models.includes(item.id))models.push(item.id);
    const index=metadataModels.findIndex(model=>model.id===item.id);
    if(index>=0){metadataModels[index]={...metadataModels[index],...(item.name&&item.name!==item.id?{name:item.name}:{}),...(item.effort?{effort:item.effort}:{}),...(item.serviceTier?{serviceTier:item.serviceTier}:{})};continue}
    metadataModels.push({id:item.id,name:item.name||item.id,provider:runtime==="native"?provider:runtime,agent:runtime,custom:true,effort:item.effort||null,serviceTier:item.serviceTier||null});
  }
  return {...catalog,models,metadata:{...(catalog.metadata||{}),models:metadataModels}};
}
