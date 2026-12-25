import { modelNames } from "./model-names.mjs";
import { countedAs, groupCost, sumOfCosts } from "./turn-cost.mjs";
import { usagePartRows } from "./usage-parts.mjs";
import { allTokens, placeName } from "./usage-sums.mjs";
import { pieces, usageSpan } from "./usage-times.mjs";

// The latest turns of a time and a place, each with the models it used (docs/ui-spec/10-usage.md USAGE-TURNS-01, S3-75).

/** How many rows an answer has at most. */
export const TURNS_MOST=100;
// Counting them reads a small part of what the sums read, so half a year goes at once.
const PIECE_MS=183*86_400_000;
const rest=()=>new Promise(resolve=>setImmediate(resolve));

/**
 * The answer of GET /api/usage/turns: {all, turns}, the newest first. state, time, zone, place, running and lists are those of usageSummary.
 * titleOf(threadId): what the thread is called, or null once it is gone.
 */
export async function usageTurns({state,time="30d",zone="UTC",place=null,now=Date.now(),running=[],lists=[],titleOf=()=>null}){
  const prices=state.turnPrices(),nameOf=modelNames({own:prices.own,lists}),span=usageSpan({time,zone,now,firstAtMs:state.firstUsageAt()});
  const here=key=>place===null||placeName(key.environment_id)===place,kept=place===null?null:here;
  // A turn that runs has what it used so far with what it used before a restart, whose record is there.
  const runs=running.filter(record=>here({environment_id:record.environmentId??null})).map(record=>usagePartRows(record)),nameOfEntry=([{thread_id:thread,turn_id:turn,record_id:record}])=>thread&&turn?`${thread} ${turn}`:record;
  const entries=new Map(state.newestUsageEntries({from:span.fromMs,to:span.toMs,kept,most:TURNS_MOST}).map(rows=>[nameOfEntry(rows),rows]));let all=0;
  for(const {from,to} of pieces(span.ahead,span.fromMs,span.toMs,{most:PIECE_MS})){all+=state.usageEntriesCount({from,to,kept});await rest()}
  for(const rows of runs){const name=nameOfEntry(rows),before=entries.get(name);if(!before)all++;entries.set(name,[...before??[],...rows])}
  const turns=[...entries.values()].map(rows=>{
    const models=new Map(),[first]=rows;
    for(const row of rows){
      const cost=groupCost(row,{...row,named:row.cost_usd===null?0:1+Number(row.cost_usd>0)},{at:row.at,...prices}),name=JSON.stringify([row.provider,row.model]);
      const its=models.get(name)??models.set(name,{of:row,tokens:{newInput:0,storing:0,stored:0,output:0,whole:0},costs:[]}).get(name);
      its.tokens.newInput+=row.new_input;its.tokens.storing+=row.storing;its.tokens.stored+=row.stored;its.tokens.output+=row.output;its.tokens.whole+=row.whole;its.costs.push(cost);
    }
    const used=[...models.values()].map(({of,tokens,costs})=>{
      const as=countedAs(prices.countAs,of);
      return {id:of.model,name:nameOf(of),provider:of.provider,tokens,cost:sumOfCosts(costs),counts:as===undefined?"itself":as===null?"not":"as",as:as?nameOf({...of,model:as}):null};
    }).sort((a,b)=>(b.cost.amount??-1)-(a.cost.amount??-1)||allTokens(b.tokens)-allTokens(a.tokens));
    return {id:first.thread_id&&first.turn_id?`${first.thread_id}:${first.turn_id}`:first.record_id,kind:first.kind,threadId:first.thread_id,turnId:first.turn_id,title:first.thread_id?titleOf(first.thread_id):null,atMs:Math.max(...rows.map(({at})=>at)),place:placeName(first.environment_id),harness:first.runtime,profile:first.profile,
      tokens:used.reduce((sum,{tokens})=>sum+allTokens(tokens),0),cost:sumOfCosts(used.map(({cost})=>cost)),models:used};
  });
  return {all,turns:turns.sort((a,b)=>b.atMs-a.atMs).slice(0,TURNS_MOST)};
}
