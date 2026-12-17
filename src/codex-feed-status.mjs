import { PENDING_ORDER } from "./thread-feed.mjs";

// What the thread feed knows of each Codex thread (docs/ui-spec/15-wire.md WIRE-FEED-03), as the GUI server sees Codex's messages pass on
// the Codex socket: whether a turn of it runs, what of it waits on the person, how its last turn went and the latest request of it that
// called the person. Codex keeps its threads in its own app-servers, which the feed never asks: a thread whose turn the server has not
// seen reads idle, with no end, and none of this outlives the server's run.

// The kind of wait a request of Codex's is: an approval (any requestApproval, and the older applyPatchApproval and execCommandApproval), a
// question or a form; null for a request that does not wait on the person.
export function codexWaitKind(method){
  const name=String(method||"");
  if(/\/requestApproval$/.test(name)||name==="applyPatchApproval"||name==="execCommandApproval")return "approval";
  return name==="item/tool/requestUserInput"?"question":name==="mcpServer/elicitation/request"?"form":null;
}
// How many Codex threads, and how many requests already counted, are kept: the oldest go first.
const KEPT=2000;
const keep=(map,key,value)=>{map.delete(key);map.set(key,value);if(map.size>KEPT)map.delete(map.keys().next().value)};

/**
 * running(id): whether a turn of the thread runs (the GUI server's own record of Codex's turns); waits(id): the methods of its requests that
 * wait on the person and are not resolved yet. The server tells it the rest: started(id, turnId) as a turn starts, ended(id, turn) with
 * Codex's turn/completed, asked(id, key, method, turnId) as a request is put to the person in a window, never one the server answers itself
 * (key: the request's own, so a request seen twice counts once), changed(id) when running or waits changed, and forget(id) once the thread
 * is deleted. subscribe(listener) gives each change to the feed, listener(id), and a deletion as listener(id, {deleted: true}), so the feed
 * lets the thread's own marks go whether or not a window takes it.
 */
export function createCodexFeedStatus({running=()=>false,waits=()=>[],now=()=>Date.now()}={}){
  const lastTurns=new Map(),asks=new Map(),counts=new Map(),askedKeys=new Map(),listeners=new Set();
  const idOf=threadId=>String(threadId??"");
  function changed(threadId,change=undefined){const id=idOf(threadId);if(!id)return;for(const listener of listeners)try{listener(id,change)}catch{}}
  return {
    /** {run, pending, end, asked} for the feed: end is the last turn the server saw ({id, status, endedAtMs, exact, error}). */
    status(threadId){
      const id=idOf(threadId),kinds=new Set([...waits(id)].map(codexWaitKind));
      return {run:running(id)?"working":"idle",pending:PENDING_ORDER.find(kind=>kinds.has(kind))||null,end:lastTurns.get(id)||null,asked:asks.get(id)||null};
    },
    changed,
    started(threadId,turnId){
      const id=idOf(threadId);if(!id)return;
      if(turnId&&lastTurns.get(id)?.id!==String(turnId))keep(lastTurns,id,{id:String(turnId),status:"inProgress",endedAtMs:null,exact:true,error:null});
      changed(id);
    },
    // The end each window's connection reports is kept once: the first one says when it ended.
    ended(threadId,turn){
      const id=idOf(threadId),turnId=turn?.id==null?null:String(turn.id);if(!id||!turnId)return;
      const held=lastTurns.get(id),status=String(turn.status||"completed");
      if(held?.id!==turnId||held.status!==status)keep(lastTurns,id,{id:turnId,status,endedAtMs:now(),exact:true,error:typeof turn.error?.message==="string"?turn.error.message:null});
      changed(id);
    },
    asked(threadId,key,method,turnId=null){
      const id=idOf(threadId),kind=codexWaitKind(method);if(!id||!kind)return;
      if(!askedKeys.has(String(key))){
        keep(askedKeys,String(key),true);
        const turn=turnId?String(turnId):null,counted=`${id}:${turn||"none"}:${kind}`,count=(counts.get(counted)||0)+1;keep(counts,counted,count);
        keep(asks,id,{id:`${counted}:${count}`,atMs:now(),turnId:turn});
      }
      changed(id);
    },
    forget(threadId){const id=idOf(threadId);lastTurns.delete(id);asks.delete(id);changed(id,{deleted:true})},
    subscribe(listener){listeners.add(listener);return ()=>{listeners.delete(listener)}},
  };
}
