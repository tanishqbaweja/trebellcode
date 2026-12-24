// What an OpenCode turn took (docs/ui-spec/10-usage.md USAGE-COUNT-01). A turn that calls tools asks its model again after each, and OpenCode
// counts each of those steps, with what it cost, on a message of its own. Its answer to a prompt gives the last one alone, and OpenCode 2 tells
// what the whole session took so far, so a turn's own use is its steps together: those of its subagents too, each under the model it ran on.
// A step is told by an event, and once more by the message OpenCode keeps of it, for an event that was missed. It counts once.

const SEEN=400;
const count=value=>Math.max(0,Number(value)||0);
const none=()=>({input:0,output:0,reasoning:0,cache:{read:0,write:0}});
const plus=(sum,tokens)=>({input:sum.input+count(tokens?.input),output:sum.output+count(tokens?.output),reasoning:sum.reasoning+count(tokens?.reasoning),cache:{read:sum.cache.read+count(tokens?.cache?.read),write:sum.cache.write+count(tokens?.cache?.write)}});
const all=({input,output,reasoning,cache})=>input+output+reasoning+cache.read+cache.write;

export class OpenCodeTurnUse{
  #steps=new Map();
  // The messages whose steps are known whole, of this turn and the ones before it: a word on one that comes late counts for none.
  #settled=new Set();
  /** A step as it ended. message: the message it belongs to. model: provider/model, or null where OpenCode did not say. */
  step({id,message,model=null,tokens,cost=null}){
    if(!tokens||this.#settled.has(String(message)))return;
    this.#steps.set(String(id??message),{message:String(message),model:model||null,tokens:plus(none(),tokens),cost:cost===null||cost===undefined?null:count(cost)});
  }
  /** A message OpenCode keeps, with its tokens: they count where none of its steps was heard of. */
  message({id,model=null,tokens,cost=null}){
    if(!id||!tokens)return;
    if(![...this.#steps.values()].some(({message})=>message===String(id)))this.step({id:`message:${id}`,message:id,model,tokens,cost});
    this.#settle(id);
  }
  #settle(id){this.#settled.delete(String(id));this.#settled.add(String(id));for(const old of this.#settled){if(this.#settled.size<=SEEN)break;this.#settled.delete(old)}}
  get size(){return this.#steps.size}
  /** The tokens of all its steps so far, in OpenCode's own shape, and what they cost, or null where OpenCode named none. */
  sum(){
    const steps=[...this.#steps.values()],priced=steps.filter(({cost})=>cost!==null);
    return {tokens:steps.reduce((sum,{tokens})=>plus(sum,tokens),none()),cost:priced.length?priced.reduce((sum,{cost})=>sum+cost,0):null};
  }
  /** What the turn took, a row for each model as the usage records hold it, the one it used most first, and starts anew. Null for nothing. */
  take(){
    const byModel=new Map();
    for(const {model,tokens,cost} of this.#steps.values()){const row=byModel.get(model)??{tokens:none(),cost:null};byModel.set(model,{tokens:plus(row.tokens,tokens),cost:cost===null?row.cost:(row.cost??0)+cost})}
    for(const {message} of this.#steps.values())this.#settle(message);this.#steps.clear();
    const rows=[...byModel].map(([model,{tokens,cost}])=>({model,usage:{totalTokens:all(tokens),inputTokens:tokens.input,cachedInputTokens:tokens.cache.read,cacheWriteInputTokens:tokens.cache.write,outputTokens:tokens.output,reasoningOutputTokens:tokens.reasoning},cost:cost===null?null:{amount:cost,currency:"USD"}}));
    rows.sort((a,b)=>(b.cost?.amount??0)-(a.cost?.amount??0)||b.usage.totalTokens-a.usage.totalTokens);
    return rows.length?rows:null;
  }
}

/** The name of a model as the usage records hold it. */
export const openCodeModelName=({providerID,modelID,id}={})=>providerID&&(modelID||id)?`${providerID}/${modelID||id}`:null;
