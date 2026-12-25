import { pricedModel } from "./model-prices.mjs";
import { ownEntry, publicPriceOf } from "./turn-cost.mjs";

// What a model is called wherever its use or its price is told (docs/ui-spec/19-providers.md PROVIDER-PRICE-01, 10-usage.md USAGE-MODELS-01).

const nameOf=(harness,provider,id)=>JSON.stringify([harness,harness==="native"?provider??null:null,id]);
/**
 * Gives what a model is called: the person's own name for it, the maker's in the list of prices, the one its harness or provider lists, else its ID,
 * or null for none. own: the person's models. lists: every list of models the server has read ({agentRuntime, provider, models, metadata}).
 */
export function modelNames({own=[],lists=[]}={}){
  const listed=new Map();
  for(const list of lists)for(const row of list?.metadata?.models??[])if(row?.id&&row.name&&!row.custom)listed.set(nameOf(list.agentRuntime,list.provider,row.id),row.name);
  return ({runtime,provider=null,model})=>{
    if(!model)return null;
    const mine=ownEntry(own,{runtime,provider,model})?.name;if(mine&&mine!==model)return mine;
    const known=runtime==="native"?publicPriceOf({runtime,provider,model}):pricedModel(model)?.rows.at(-1);
    // Claude Code's own short names read as its picker has them: Haiku, Opus (1M context).
    const short=runtime==="claude"&&/^([a-z])([a-z]*)(\[1m\])?$/.exec(model);
    return known?.name??listed.get(nameOf(runtime,provider,model))??(short?short[1].toUpperCase()+short[2]+(short[3]?" (1M context)":""):model);
  };
}
