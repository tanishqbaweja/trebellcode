import { modelNames } from "./model-names.mjs";
import { MODEL_PRICES, PRICES_AS_OF } from "./model-prices.mjs";
import { costBy, countedAs, countedPrice, groupCost, priceAt, PRICED_KINDS } from "./turn-cost.mjs";
import { usagePartRows } from "./usage-parts.mjs";
import { pieces, usageSpan } from "./usage-times.mjs";

// What the turns of a time and a place used and cost, added up for Usage in one answer (docs/ui-spec/10-usage.md USAGE-USED-01, S3-74), so its
// figures, its bars and its models always agree. The database adds up, two weeks at a time, and the server's other work goes on in between.

// A public price that changes does so at the beginning of a day in UTC. No piece of time that is added up at once holds one.
const PRICE_CHANGES=[...new Set(MODEL_PRICES.flatMap(({from})=>from?[Date.parse(`${from}T00:00:00Z`)]:[]))];
/** The harnesses that count a model's thinking in its output and give no number for it. */
const THINKING_UNSAID=new Set(["claude"]);
// So long a time is added up at once, which holds the server up for a few milliseconds in the largest home.
const PIECE_MS=16*86_400_000;
const rest=()=>new Promise(resolve=>setImmediate(resolve));
/** The person's own computer among the places. */
export const HERE="local";
export const placeName=environmentId=>environmentId??HERE;

const noTokens=()=>({newInput:0,storing:0,stored:0,output:0,whole:0});
const addTokens=(sum,group)=>{sum.newInput+=group.new_input;sum.storing+=group.storing;sum.stored+=group.stored;sum.output+=group.output;sum.whole+=group.whole};
export const allTokens=({newInput,storing,stored,output,whole})=>newInput+storing+stored+output+whole;
/** Adds a cost to a sum of costs, whose amount is null while none is known. */
const addCost=(sum,{amount,about})=>{if(amount!==null){sum.amount=(sum.amount??0)+amount;sum.about||=about}};

/** A record that is not kept yet, a turn that runs, as groups of parts (usageGroups): {of, group}. */
const groupsOf=record=>usagePartRows(record).map(({part,at,turn_id:turn,thread_id:thread,outside,...row})=>({of:row,group:{...row,named:row.cost_usd===null?0:1+Number(row.cost_usd>0),turns:Number(part===0&&record.counts!==false),modelTurns:Number(part===0),last:at}}));

/**
 * The answer of GET /api/usage/summary. state: the server's (usageGroups, firstUsageAt, usageCount, turnPrices). time, zone: which hours or days, in
 * whose calendar (USAGE_TIMES). place: an environment's id, "local" for this computer, or null for everywhere. running: what the turns that run used
 * so far, as records; counts false on one whose turn has a record already. lists: the lists of models that were read, for their names. places: the
 * name of an environment by its id.
 */
export async function usageSummary({state,time="30d",zone="UTC",place=null,now=Date.now(),running=[],lists=[],places=()=>null}){
  const prices=state.turnPrices(),{countAs}=prices,nameOf=modelNames({own:prices.own,lists}),firstAtMs=state.firstUsageAt(),span=usageSpan({time,zone,now,firstAtMs});
  const tokens={...noTokens(),thinking:0},cost={amount:null,about:false},plans={amount:null,about:false},saved={amount:null,unknown:new Map()},noPrice={turns:0,models:new Map()},oneNumber={turns:0,harnesses:new Set()},unsaid=new Set();
  const bars=span.starts.map(startMs=>({startMs,harnesses:{}})),models=new Map(),seen=new Set();let turns=0;
  // What holds for every group of one key in a piece of time: the model it counts for, and its price then.
  const info=(of,at)=>{
    const as=countedAs(countAs,of);
    return {skip:as===null||(place!==null&&placeName(of.environment_id)!==place),id:as??of.model,name:JSON.stringify([of.runtime,of.provider,as??of.model]),price:priceAt({...of,at},prices)};
  };
  const add=(of,{id,name,price},group,bar,at)=>{
    const harness=of.runtime,spent=groupCost(of,group,{at,price}),used=group.new_input+group.storing+group.stored+group.output+group.whole;
    const model=()=>({harness,provider:of.provider,id,name:nameOf({...of,model:id})});
    // A compaction and a short text are in the sums and are no turns.
    const its=of.kind==="turn"?group.turns:0,modelTurns=of.kind==="turn"?group.modelTurns:0;
    turns+=its;addTokens(tokens,group);tokens.thinking+=group.thinking;addCost(cost,spent);if(of.billed==="plan")addCost(plans,spent);
    if(group.output>0&&THINKING_UNSAID.has(harness))unsaid.add(harness);
    if(group.storing+group.stored>0){if(spent.saved===null)saved.unknown.set(name,saved.unknown.get(name)??model());else saved.amount=(saved.amount??0)+spent.saved}
    if(of.split===0&&group.whole>0){oneNumber.turns+=its;oneNumber.harnesses.add(harness)}
    // One number for a whole turn is no matter of a price.
    if(spent.amount===null&&of.split===1){noPrice.turns+=its;noPrice.models.set(name,noPrice.models.get(name)??model())}
    const part=bars[bar].harnesses[harness]??={tokens:0,cost:null,about:false,noPrice:0};
    part.tokens+=used;if(spent.amount===null)part.noPrice+=its;else{part.cost=(part.cost??0)+spent.amount;part.about||=spent.about}
    const row=models.get(name)??models.set(name,{...model(),turns:0,noCost:0,onPlan:0,lastAtMs:0,named:0,tokens:noTokens(),cost:{amount:null,about:false,tokens:0},kinds:{newInput:0,storing:0,stored:0,output:0},counted:new Set()}).get(name);
    // cost.tokens: those of the turns whose cost is known, by which a million of them has a price.
    row.turns+=modelTurns;if(spent.amount===null)row.noCost+=modelTurns;else row.cost.tokens+=used;if(of.billed==="plan")row.onPlan+=modelTurns;addTokens(row.tokens,group);addCost(row.cost,spent);
    // Once a harness named one sum for a turn of it, what the model cost cannot be told by kind.
    if(spent.kinds&&row.kinds)for(const kind of PRICED_KINDS)row.kinds[kind]+=spent.kinds[kind];else if(spent.amount)row.kinds=null;
    if(group.last>=row.lastAtMs){row.lastAtMs=group.last;row.named=group.named}
    if(of.model!==id)row.counted.add(of.model);
  };
  let keys=null;
  for(const piece of pieces(span.ahead,span.fromMs,span.toMs,{cuts:PRICE_CHANGES,most:PIECE_MS})){
    const read=state.usageGroups({from:piece.from,to:piece.to,step:span.step,offset:piece.ahead,keys}),known=new Map();keys=read.keys;
    for(const group of read.groups){
      const of=keys.get(group.key);if(!of)continue;
      const its=known.get(group.key)??known.set(group.key,info(of,piece.from)).get(group.key);if(!its.skip)add(of,its,group,span.placeOf(piece,group.step),piece.from);
    }
    await rest();
  }
  for(const {of,group} of running.flatMap(groupsOf)){const its=info(of,now);if(!its.skip)add(of,its,group,bars.length-1,now);seen.add(of.environment_id)}
  for(const {environment_id:id} of keys.values())seen.add(id);
  const listOf=map=>[...map.values()],rows=listOf(models).map(({kinds,named,counted,...row})=>{
    const counts=countedPrice({runtime:row.harness,provider:row.provider,model:row.id,at:now},prices),by=row.id===null?null:costBy(row.harness,named,counts);
    return {...row,cost:{...row.cost,kinds:row.cost.amount===null?null:kinds},price:by&&{by,maker:by==="public"?counts.listed.provider:null,...(counts?.price??Object.fromEntries(PRICED_KINDS.map(kind=>[kind,null])))},countedIn:[...counted]};
  });
  // Nothing was used in that time, which costs nothing.
  if(!models.size)cost.amount=0;
  return {
    time,fromMs:span.fromMs,toMs:now,by:span.by,turns,chatsOutside:0,tokens,
    cost:{...cost,onPlans:plans.amount??0,onPlansAbout:plans.about},saved:{amount:saved.amount,unknown:listOf(saved.unknown)},
    records:{count:state.usageCount(),firstAtMs,keepDays:state.settings().usageKeepDays??null},
    noPrice:{turns:noPrice.turns,models:listOf(noPrice.models)},oneNumber:{turns:oneNumber.turns,harnesses:[...oneNumber.harnesses]},noThinking:[...unsaid],
    places:[...seen].sort((a,b)=>Number(a!==null)-Number(b!==null)||String(a).localeCompare(String(b),"en")).map(id=>({id:placeName(id),name:id===null?null:places(id)??id})),
    pricesAsOf:PRICES_AS_OF,bars,models:rows.sort((a,b)=>(b.cost.amount??-1)-(a.cost.amount??-1)||allTokens(b.tokens)-allTokens(a.tokens)),
  };
}
