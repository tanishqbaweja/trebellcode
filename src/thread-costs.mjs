import { sumOfCosts, turnCost } from "./turn-cost.mjs";

// What a thread's turns came to, for the windows (docs/ui-spec/15-wire.md WIRE-USAGE-01, S3-79): {turn: {amount, about}, thread: {amount, about,
// noPrice}}. turn is the one that runs, else the last. thread is all of them with their compactions, the running one too, and noPrice how many
// of those have no cost. An amount is null when nobody can know it.

const KEPT=200;
const forget=(map,most)=>{for(const key of map.keys()){if(map.size<=most)break;map.delete(key)}};
const only=({amount,about})=>({amount,about});

/** The records of a thread's parts (state.threadParts), as turnCost reads one: each with its tokens by kind. */
function recordsOf(rows){
  const records=new Map();
  for(const row of rows){
    const record=records.get(row.record_id)??records.set(row.record_id,{turnId:row.turn_id??row.record_id,kind:row.kind,runtime:row.runtime,provider:row.provider,model:row.model,at:row.at,split:row.split===1,cost:null,parts:[]}).get(row.record_id);
    if(row.cost_usd!==null)record.cost={amount:(record.cost?.amount??0)+row.cost_usd,currency:"USD"};
    record.parts.push({speed:row.speed,over:row.over_tokens,tokens:{newInput:row.new_input,storing:row.storing,stored:row.stored,output:row.output}});
  }
  return [...records.values()];
}

/**
 * parts(threadId): the parts of a thread's records. version(): another value once any record changed. prices(): {own, countAs}, the same objects
 * while neither changed. tell(threadId, cost): says a cost that changed by itself, as a turn ended or a price was saved, to the windows.
 */
export function createThreadCosts({parts,version,prices,tell}){
  // held: what the turns in a thread's records came to, by turn. running: what the turn that runs used so far, which no record has yet.
  // told: the cost each thread's windows were given last.
  const held=new Map(),running=new Map(),told=new Map();
  function turnsOf(threadId){
    const {own,countAs}=prices(),stands=version(),kept=held.get(threadId);
    if(kept&&kept.stands===stands&&kept.own===own&&kept.countAs===countAs)return kept.turns;
    const turns=new Map();
    for(const record of recordsOf(parts(threadId))){
      const turn=turns.get(record.turnId)??turns.set(record.turnId,{kind:record.kind,at:record.at,costs:[]}).get(record.turnId);
      turn.at=Math.max(turn.at,record.at);turn.costs.push(turnCost(record,{own,countAs}));
    }
    held.delete(threadId);held.set(threadId,{stands,own,countAs,turns});forget(held,KEPT);return turns;
  }
  function costOf(threadId){
    const turns=turnsOf(threadId),runs=running.get(threadId);
    // What the running turn used before a restart cut it has a record already.
    const now=runs?sumOfCosts([...(turns.get(runs.turnId)?.costs??[]),turnCost(runs.record,prices())]):null;
    const ended=[...turns].filter(([id])=>id!==runs?.turnId).map(([,turn])=>({...turn,cost:sumOfCosts(turn.costs)}));
    const all=[...ended.map(({cost})=>cost),...(now?[now]:[])];if(!all.length)return null;
    const last=now??ended.filter(({kind})=>kind==="turn").reduce((newest,turn)=>!newest||turn.at>=newest.at?turn:newest,null)?.cost??{amount:null,about:false};
    return {turn:only(last),thread:{...only(sumOfCosts(all)),noPrice:all.filter(({amount})=>amount===null).length}};
  }
  const say=threadId=>{
    const cost=costOf(threadId),text=JSON.stringify(cost);if((told.get(threadId)??"null")===text)return;
    told.set(threadId,text);forget(told,KEPT);tell(threadId,cost);
  };
  return {
    /** What a thread came to, for an answer or a frame that goes to a window now, or null while nothing in it was counted. */
    of(threadId){const id=String(threadId),cost=costOf(id);told.delete(id);told.set(id,JSON.stringify(cost));forget(told,KEPT);return cost},
    /** What a turn that runs used so far, as its record will hold it. */
    runs(threadId,turnId,record){running.set(String(threadId),{turnId:String(turnId),record})},
    /** What the turns that run used so far, as records of theirs. counts: false on one that has a record already, of what it used before a restart. */
    running:()=>[...running].map(([threadId,{turnId,record}])=>({...record,id:`${threadId}:${turnId}:running`,threadId,turnId,counts:!turnsOf(threadId).has(turnId)})),
    /** The turn ended, and its record stands. The windows are told where that changed what they know. */
    ended(threadId,turnId){const id=String(threadId);if(running.get(id)?.turnId===String(turnId))running.delete(id);say(id)},
    /** A price was saved, or records were cleared: what the windows were told of a thread can be another now. */
    changed(){for(const id of [...told.keys()])say(id)},
    forget(threadId){const id=String(threadId);held.delete(id);running.delete(id);told.delete(id)},
  };
}
