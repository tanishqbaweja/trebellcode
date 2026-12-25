import { PRICE_PAGES, PROMPT_LENGTHS, publicPrice } from "./model-prices.mjs";
import { sharedRuntimeCapabilities } from "./runtime-capabilities.mjs";

// What a turn used, each token once, and what that cost (docs/ui-spec/19-providers.md PROVIDER-PRICE-01, S3-64 and S3-65). This is the one place a
// cost is worked out: for what a thread came to, for the prices in Settings and for every sum of Usage.

/** The four kinds of tokens that have a price. */
export const PRICED_KINDS=Object.freeze(["newInput","storing","stored","output"]);
const count=value=>Math.max(0,Number(value)||0);
// Claude Code and OpenCode leave what was stored, and what is kept for later, out of the input. The others count both in it. OpenCode counts
// the thinking beside the output, where the others count it in.
const INPUT_ALONE=new Set(["claude","opencode"]),THINKING_ALONE=new Set(["opencode"]);

/** A record's tokens by kind, whichever way its harness counts them. thinking is the part of the output that was. */
export function tokensByKind(usage,runtime){
  const stored=count(usage?.cachedInputTokens),storing=count(usage?.cacheWriteInputTokens),input=count(usage?.inputTokens),written=count(usage?.outputTokens),thought=count(usage?.reasoningOutputTokens);
  const beside=THINKING_ALONE.has(runtime),output=beside?written+thought:written;
  return {newInput:INPUT_ALONE.has(runtime)?input:Math.max(0,input-stored-storing),storing,stored,output,thinking:Math.min(output,thought)};
}

// The harnesses that can give one number for all the tokens of a turn, which an older record holds as input alone.
const ONE_NUMBER=new Set(["cursor","grok","antigravity"]);
/** Whether a record tells its tokens apart by kind. One from before that was kept says it by what it holds. */
export function isSplit({split,runtime,usage}={}){
  if(typeof split==="boolean")return split;
  return !(ONE_NUMBER.has(runtime)&&count(usage?.totalTokens)>0&&count(usage?.inputTokens)===count(usage?.totalTokens)&&!count(usage?.outputTokens)&&!count(usage?.cachedInputTokens));
}

const COUNTS=Object.freeze(["inputTokens","cachedInputTokens","cacheWriteInputTokens","outputTokens"]);
/** The largest of the lengths a prompt was longer than, or 0. */
export const promptLength=tokens=>PROMPT_LENGTHS.findLast(length=>count(tokens)>length)??0;
/**
 * The parts of a turn with one request more (S3-65): its tokens join those of the requests that count at the same prices, by their speed and the
 * length of their prompts. usage.inputTokens is the whole prompt, unless prompt says how long that was. speed: fast, or null for any other.
 */
export function withRequest(parts,usage,speed=null,prompt=usage?.inputTokens){
  const over=promptLength(prompt),at=(parts??[]).findIndex(part=>part.speed===speed&&part.over===over),before=at<0?null:parts[at].usage;
  const part={speed,over,usage:Object.fromEntries(COUNTS.map(name=>[name,count(before?.[name])+count(usage?.[name])]))};
  return at<0?[...(parts??[]),part]:parts.map((each,index)=>index===at?part:each);
}

/**
 * A turn's parts as they add up to what it used, with what they leave of that at the usual price: a harness can count more at a turn's end than
 * its requests told. Null where they hold more than the turn, or tell nothing.
 */
export function partsOf(parts,usage){
  if(!parts?.length)return null;
  const left=Object.fromEntries(COUNTS.map(name=>[name,count(usage?.[name])-parts.reduce((sum,part)=>sum+count(part.usage?.[name]),0)])),rest=Object.values(left);
  if(rest.some(value=>value<0))return null;
  return rest.some(value=>value>0)?withRequest(parts,left,null,0):parts;
}

const valid=value=>value!==null&&value!==undefined&&value!==""&&Number.isFinite(Number(value))&&Number(value)>=0?Number(value):null;
/** The four prices of an entry of the person's own models, or null when it names neither new input nor output. */
export function ownPrice(entry){
  const price={newInput:valid(entry?.inputPrice),storing:valid(entry?.cacheWritePrice),stored:valid(entry?.cacheReadPrice),output:valid(entry?.outputPrice)};
  return price.newInput===null&&price.output===null?null:price;
}
/** Whether a harness's models go by the provider they run on too, as Trebell Native's do. */
const byProvider=runtime=>sharedRuntimeCapabilities(runtime).managedInference;
/** The person's entry for a model of a harness, for Trebell Native on that provider, or null. */
export const ownEntry=(own,{runtime,provider,model})=>(own??[]).find(item=>item?.id===model&&item.runtime===runtime&&(!byProvider(runtime)||item.provider===provider))??null;
/**
 * The public price a model of a harness counts at. Trebell Native's counts on the maker's own interface alone: a relay has prices of its own. A
 * harness's model has to be the ID of one maker.
 */
export function publicPriceOf({runtime,provider,model,at}){
  if(!byProvider(runtime))return publicPrice(model,{at});
  return Object.hasOwn(PRICE_PAGES,String(provider))?publicPrice(model,{maker:provider,at}):null;
}

const partsIn=record=>record.parts?.length?record.parts:[{speed:null,over:0,usage:record.usage}];
const usedAny=record=>partsIn(record).some(part=>Object.values(part.tokens??tokensByKind(part.usage,record.runtime)).some(value=>value>0));

/** What a model counts as: the ID of another of its harness, null where it is left out of every total, or undefined for one that counts for itself. */
export const countedAs=(countAs,of)=>(countAs??[]).find(({harness,provider,model})=>harness===of.runtime&&model===of.model&&(!byProvider(harness)||provider===of.provider))?.as;
// The price a record counts at: the person's, the maker's on its day, then the same two of the model it counts as (PROVIDER-SAME-01).
function priceFor(record,own,countAs,listedAt){
  const same=countedAs(countAs,record);
  for(const model of [record.model,same]){
    if(!model)continue;
    const mine=ownPrice(ownEntry(own,{...record,model}));if(mine)return {by:"yours",of:()=>mine};
    const listed=listedAt({...record,model});if(listed)return {by:"public",listed,of:part=>rates(listed,part)};
  }
  return null;
}
/** What a model counts at: {by, price, listed}, the usual four prices with whose they are and the maker's row they come from, or null without one. */
export function countedPrice(of,{own=[],countAs=[],listed=publicPriceOf}={}){
  const price=priceFor(of,own,countAs,listed);if(!price)return null;
  const usual=price.of({speed:null,over:0});return {by:price.by,price:Object.fromEntries(PRICED_KINDS.map(kind=>[kind,usual[kind]])),listed:price.listed??null};
}
/** The price of a model at a moment, which turnCost takes in the place of looking it up for each of many (price). */
export const priceAt=(of,{own=[],countAs=[],listed=publicPriceOf}={})=>priceFor(of,own,countAs,listed);
/** The harnesses that say what each turn cost. */
const NAMES_COSTS=new Set(["claude","opencode"]);
/** Who a model's cost comes from: harness, yours, public or null. named: how its last cost was known (usageGroups). counts: what it counts at (countedPrice). */
export const costBy=(harness,named,counts)=>(NAMES_COSTS.has(harness)||named>0)&&!(harness==="opencode"&&named===1&&counts)?"harness":counts?.by??null;
// A request at Fast counts at the prices of Fast, and one with a long prompt whole at those of its length. Where the maker names none for a speed
// or a length, it counts at the usual ones.
function rates(price,{speed,over}){const at=speed==="fast"&&price.fast?price.fast:price;return at.long&&over>=at.long.over?at.long:at}

/**
 * What a turn's record cost: {amount, about, by, kinds, saved}. A part of it holds its tokens as its harness counts them (usage), or by kind
 * already (tokens), as the sums do.
 * - amount: dollars, or null when nobody can know. about: whether it was worked out from prices.
 * - by: harness, whose own word goes first; yours, the person's price; public, the maker's; or null.
 * - kinds: the amount for each kind of tokens, or null where the harness named one sum.
 * - saved: what a provider's stored input took off, less what storing it cost more (USAGE-SAVED-01), always from prices, or null when no price of
 *   stored input is known.
 * own: the person's models (customModels). countAs: which count as another (modelsCountAs). listed: who gives a public price, for tests with
 * prices of their own. price: the record's price where it was looked up already (priceAt).
 */
export function turnCost(record,{own=[],countAs=[],listed=publicPriceOf,price:known}={}){
  const named=record?.cost?.currency==="USD"&&Number.isFinite(Number(record.cost.amount))?Number(record.cost.amount):null;
  // One number for all of a turn's tokens does not say what was new and what was stored, so no price can tell what they cost.
  const split=isSplit(record??{}),price=!split?null:known===undefined?priceFor(record??{},own,countAs,listed):known;
  // A turn that failed before its first answer used nothing, which costs nothing whatever the price is.
  if(!price&&named===null&&split&&record&&!usedAny(record))return {amount:0,about:false,by:null,kinds:null,saved:0};
  if(!price)return {amount:named,about:false,by:named===null?null:"harness",kinds:null,saved:null};
  // OpenCode says 0 for a model it knows no price of, and for one a plan covers, so its 0 is no word against a price.
  const says=named!==null&&!(named===0&&record.runtime==="opencode");
  const kinds={newInput:0,storing:0,stored:0,output:0};let saved=0;
  for(const part of partsIn(record)){
    const tokens=part.tokens??tokensByKind(part.usage,record.runtime),at=price.of(part),newInput=at.newInput??0,storing=at.storing??newInput,stored=at.stored??newInput;
    kinds.newInput+=tokens.newInput*newInput/1e6;kinds.storing+=tokens.storing*storing/1e6;kinds.stored+=tokens.stored*stored/1e6;kinds.output+=tokens.output*(at.output??0)/1e6;
    if(at.stored===null)saved=null;
    else if(saved!==null)saved+=(tokens.stored*(newInput-stored)+tokens.storing*(newInput-storing))/1e6;
  }
  if(says)return {amount:named,about:false,by:"harness",kinds:null,saved};
  return {amount:kinds.newInput+kinds.storing+kinds.stored+kinds.output,about:true,by:price.by,kinds,saved};
}

/** What a group of parts cost (usageGroups): of is what its key stands for, at when it was, and price its price then where that is known already. */
export const groupCost=({runtime,provider,model,split,speed,over_tokens:over},{named,cost_usd:said,new_input:newInput,storing,stored,output},{at,price,...prices})=>
  turnCost({runtime,provider,model,at,split:split===1,cost:named>0?{amount:said,currency:"USD"}:null,parts:[{speed,over,tokens:{newInput,storing,stored,output}}]},{...prices,price});

/** Several costs as one: {amount, about}, the amount null when none of them is known. */
export function sumOfCosts(costs){
  const known=costs.filter(({amount})=>amount!==null);
  return {amount:known.length?known.reduce((sum,{amount})=>sum+amount,0):null,about:known.some(({about})=>about)};
}
