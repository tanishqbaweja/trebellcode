import { HARNESS_SENDERS } from "./relay-thread-view.mjs";
import { modelNames } from "./model-names.mjs";
import { MODEL_PRICES, PRICES_AS_OF } from "./model-prices.mjs";
import { MODEL_PROVIDERS } from "./provider-manager.mjs";
import { runtimeHarnessLabel } from "./runtime-instructions.mjs";
import { costBy, countedPrice, groupCost, ownEntry, ownPrice, PRICED_KINDS, publicPriceOf } from "./turn-cost.mjs";

// The rows of Prices in Settings (docs/ui-spec/19-providers.md PROVIDER-PRICE-01): what a million tokens of a model cost, and who says so. They are
// the models that ran lately with the others the person set a price for, or with a few letters every model Trebell Code knows of that has them.

/** How far back a model counts as used. */
export const USED_DAYS=90;
const DAY_MS=86_400_000,MOST_FOUND=50;
const keyOf=({harness,provider,id})=>JSON.stringify([harness,provider,id]);
const four=price=>Object.fromEntries(PRICED_KINDS.map(kind=>[kind,price[kind]]));
const withLong=price=>({...four(price),long:price.long&&{over:price.long.over,...four(price.long)}});

/** What the models used (state.usageGroups, by the day) came to, by their key: {turns, amount, last, named, split}. */
function sumsOf({keys,groups},prices){
  const models=new Map();
  for(const group of groups){
    const of=keys.get(group.key);if(!of?.model)continue;
    const key=keyOf({harness:of.runtime,provider:of.provider,id:of.model}),sum=models.get(key)??models.set(key,{harness:of.runtime,provider:of.provider,id:of.model,turns:0,amount:0,last:0,named:0,split:false}).get(key);
    if(of.kind!=="compaction"&&of.kind!=="text")sum.turns+=group.modelTurns;sum.amount+=groupCost(of,group,{at:group.step*DAY_MS,...prices}).amount??0;if(of.split===1)sum.split=true;
    if(group.last>=sum.last){sum.last=group.last;sum.named=group.named}
  }
  return models;
}

/** What a million tokens of new input and of output cost in each model of a provider's list that has a price: {id: {newInput, output}}. */
export function listPrices({provider,models=[]},{own=[],countAs=[]}={},now=Date.now()){
  return Object.fromEntries(models.flatMap(id=>{
    const price=countedPrice({runtime:"native",provider,model:id,at:now},{own,countAs})?.price;
    return price?[[id,{newInput:price.newInput,output:price.output}]]:[];
  }));
}

/**
 * {asOf, rows, more}. used: what the last USED_DAYS used, by the day (state.usageGroups). own, countAs: the person's models and which count as
 * another. lists: every list of models the server has read ({agentRuntime, provider, models, metadata}). find: the letters typed, or "" for the
 * list as it opens. more: how many models that match were left out.
 * A row: {harness, provider, id, name, by, price, own, public, oneNumber, turns}. by: harness where that says what each turn cost, yours, public or
 * null. price: what counts now, or would where the harness names no cost. own: the person set it for this very model. public: its maker's, with the
 * prices of a long prompt and of Fast. oneNumber: its harness gave one number for the tokens of each turn, which no price can turn into a cost.
 */
export function priceRows({used={keys:new Map(),groups:[]},own=[],countAs=[],lists=[],find="",now=Date.now()}={}){
  const prices={own,countAs},sums=sumsOf(used,prices),models=new Map([...sums].map(([key,{harness,provider,id}])=>[key,{harness,provider,id}])),nameOf=modelNames({own,lists});
  const add=(harness,provider,id)=>{const model={harness,provider:harness==="native"?provider??null:null,id},key=keyOf(model);if(!models.has(key))models.set(key,model);return key};
  for(const entry of own)if(entry?.id&&(find||ownPrice(entry)))add(entry.runtime,entry.provider,entry.id);
  if(find){
    for(const list of lists){
      // A model that stands in the list only because the person added it is among their own.
      const mine=new Set((list.metadata?.models??[]).filter(row=>row?.custom).map(({id})=>id));
      for(const id of list.models??[])if(!mine.has(id))add(list.agentRuntime,list.provider,id);
    }
    for(const {provider,model} of MODEL_PRICES)add("native",provider,model);
  }
  const words=find.toLowerCase().split(/\s+/).filter(Boolean),rows=[];
  for(const [key,{harness,provider,id}] of models){
    if(harness!=="native"&&!HARNESS_SENDERS.includes(harness))continue;
    const of={runtime:harness,provider,model:id,at:now},mine=ownPrice(ownEntry(own,of)),counts=countedPrice(of,prices),sum=sums.get(key);
    const known=publicPriceOf(of),name=nameOf(of);
    if(!words.every(word=>`${name} ${id} ${runtimeHarnessLabel(harness)} ${MODEL_PROVIDERS[provider]?.name??""}`.toLowerCase().includes(word)))continue;
    // OpenCode says 0 for a model it knows no price of, so there a price goes before its word.
    const by=costBy(harness,sum?.named??0,counts);
    const listedPrice=known??(counts?.by==="public"?counts.listed:null);
    rows.push({harness,provider,id,name,by,price:counts?.price??null,own:mine!==null,public:listedPrice&&{maker:listedPrice.provider,...withLong(listedPrice),fast:listedPrice.fast&&withLong(listedPrice.fast)},
      oneNumber:Boolean(sum)&&!sum.split,turns:sum?.turns??0,amount:sum?.amount??0});
  }
  const typed=find.trim().toLowerCase(),starts=({name,id})=>[name,id].some(text=>text.toLowerCase()===typed)?0:[name,id].some(text=>text.toLowerCase().startsWith(typed))?1:2;
  // Those without a price come first, as a price is what they lack, then by what they cost, and those not used last. A model no price can help is no such one.
  const lacks=({by,oneNumber,turns})=>by===null&&!oneNumber&&turns>0?0:1;
  rows.sort((a,b)=>(find?starts(a)-starts(b):lacks(a)-lacks(b))||b.amount-a.amount||b.turns-a.turns||a.name.localeCompare(b.name,"en")||a.id.localeCompare(b.id,"en"));
  const shown=find?rows.slice(0,MOST_FOUND):rows;
  return {asOf:PRICES_AS_OF,rows:shown.map(({amount,...row})=>row),more:rows.length-shown.length};
}
