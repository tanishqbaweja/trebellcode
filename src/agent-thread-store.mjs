import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { boundDiagnosticText, boundDiagnosticValue } from "./diagnostic-bounds.mjs";
import { redactSecretText, redactSecretValue } from "./secret-redactor.mjs";
import { isToolCallItem } from "./goal-state.mjs";
import { withoutSteps } from "./turn-steps.mjs";
import { SqliteAgentThreadStore, threadFromRow } from "./sqlite-agent-thread-store.mjs";
import { RESTART_LOOP_MESSAGE, recentContinuations, restartLoop } from "./restart-continuation.mjs";
import { isTextSegment, turnWithinBound } from "./text-segments.mjs";

function clone(value){return JSON.parse(JSON.stringify(value))}
// How long a turn ran up to nowMs: to the millisecond from startedAtMs, which a turn started since keeps beside its start in seconds, so
// a reopened turn shows the time it showed live; in whole seconds for one stored before (startedAt alone).
function turnDurationMs(turn,nowMs){
  const startedMs=Number(turn?.startedAtMs);
  if(Number.isFinite(startedMs)&&startedMs>0)return Math.max(0,nowMs-startedMs);
  return turn?.startedAt?Math.max(0,(Math.floor(nowMs/1000)-turn.startedAt)*1000):null;
}
const TERMINAL_TOOL_STATUSES=new Set(["completed","failed","cancelled","canceled","rejected","declined","skipped","notRun"]);
const REASONING_PART_LIMIT=64*1024;
// The most entries any array the store writes keeps (a turn's items among them); #safe cuts the rest from its end.
const STORED_ARRAY_BOUND=10_000;
// The longest reply so far a running turn's live record keeps (keepLiveTurn): its start and its end, as a long reasoning part keeps them.
const LIVE_REPLY_CHARS=256*1024;
// The open and already stored stretches both count from the start of the trimmed, masked reply. Only a clipped record
// needs a map: starts in its missing middle have no link, and starts in its tail move by the cut less the marker.
function boundedReply(text){
  let cut;
  const reply=boundDiagnosticText(text,LIVE_REPLY_CHARS,(from,to,size)=>{cut={from,to,shift:to-from-size}});
  if(!cut)return {reply};
  const lead=text.length-text.trimStart().length;
  cut.from-=lead;cut.to-=lead;cut.shift+=reply.length-reply.trimStart().length-lead;
  return {reply,replyCut:cut};
}
// Put a crash's open items back in start order, as commentary in the case of an unfinished segment. A relay stretch can
// precede a thought or steer that was stored before it ended. An item already closed since the snapshot stays as stored.
function keepLiveItems(turn,{items,reply,stretch}){
  if(!Array.isArray(items)||!items.length)return;
  const stored=Array.isArray(turn.items)?turn.items:[],ids=new Set(stored.map(item=>String(item?.id)));
  const text=String(reply||"").trim();
  for(const live of items){
    if(!live||typeof live.id!=="string"||!live.id||ids.has(live.id))continue;
    // Only the open copy carries the original start time. These copies close on restart.
    const {startedAtMs,...item}=live;
    ids.add(item.id);
    if(!isTextSegment(item)||item.phase!=null){stored.push(item);continue}
    // The ordinary first stretch is the whole live reply after the user message. Native's open draft has no live reply.
    const {position:waiting,...segment}=item;
    const whole=text&&text===item.text.trim(),position=waiting??stretch??(whole?{at:1,offset:0}:null);
    const link=position&&text?{itemId:`assistant-${turn.id}`,offset:position.offset}:null;
    stored.splice(position?.at??stored.length,0,{...segment,phase:"commentary",reply:link,superseded:null});
  }
  turn.items=stored;
}
// A continuation writes its own answer under the usual id. Only the interrupted run's commentary moves to the numbered
// reply, including stretches already stored before the quit. A missing live record must not hide a later answer either.
function keepCutReply(turn,record){
  const original=`assistant-${turn.id}`,items=Array.isArray(turn.items)?turn.items:[];
  const id=original+"-restart"+(items.filter(item=>String(item?.id||"").startsWith(original+"-restart")).length+1);
  const linked=item=>isTextSegment(item)&&item.phase==="commentary"&&item.reply?.itemId===original;
  const part=(item,at)=>at===0?item.text.trim():item.text.trimEnd();
  let text=String(record?.reply||"").trim(),cut=record?.replyCut;
  // The stretch may have closed in the database since the last timed save. Replace only that same open item's
  // stale suffix, never another occurrence of its words or the answer of a later run.
  const live=Array.isArray(record?.items)&&record.items.find(item=>isTextSegment(item)&&item.phase==null);
  const closed=live&&items.find(item=>linked(item)&&item.id===live.id&&item.text!==live.text);
  if(closed&&!cut&&text){
    const at=closed.reply.offset;
    if(text.slice(at)===part(live,at)){
      const kept=boundedReply(text.slice(0,at)+part(closed,at));
      text=kept.reply.trim();cut=kept.replyCut;
    }
  }
  turn.items=items.map(item=>{
    if(!linked(item))return item;
    const at=item.reply.offset,offset=!cut||at<cut.from?at:at>=cut.to?at-cut.shift:null;
    const held=part(item,at),visible=cut&&at<cut.from?held.slice(0,cut.from-at):held;
    return {...item,reply:offset!=null&&text&&text.startsWith(visible,offset)?{itemId:id,offset}:null};
  });
  if(text)turn.items.push({type:"agentMessage",id,text,phase:null,memoryCitation:null,delivery:null,questions:null});
}
// An item a running turn has open, as its live record keeps it: a segment's text bounded as the reply so far is, any other item as the
// store keeps it (each part of a run of reasoning bounded), its secrets redacted.
function liveRecordItem(item,environment){
  if(isTextSegment(item))return {...item,text:redactSecretText(boundDiagnosticText(String(item.text??""),LIVE_REPLY_CHARS),{environment})};
  return persistedItem(item,environment);
}
// How much parsed history the store keeps: the 2 threads used last, at most 32 M characters of their stored JSON, each dropped after
// 50 s to a minute unused (slackMs, see #armCacheTimer).
const THREAD_CACHE=Object.freeze({entries:2,chars:32*1024*1024,idleMs:60_000,slackMs:10_000});
// The items a turn's search rows come from: its user messages and its last agent message. A stretch of the model's text (a textSegment
// item) is not one, and the rows count no segment (sqlite-agent-thread-store.mjs searchItems), so storing one leaves them as they were.
const searchedItem=item=>item?.type==="userMessage"||item?.type==="agentMessage";

function recoveryToolSummary(item={}){
  return {
    id:item.id==null?null:String(item.id),type:item.type==null?null:String(item.type),status:item.status==null?null:String(item.status),
    namespace:item.namespace==null?null:String(item.namespace),tool:item.tool==null?null:String(item.tool),command:item.command==null?null:String(item.command).slice(0,1000),
  };
}

// A call still pending or running as its turn was stopped, failed or ended by a Trebell restart was cut off (a harness may run a call it
// calls pending: Antigravity's commands and Cursor's edits go from pending to completed with nothing between), so it ends stopped, not
// as one its completed turn never started (which the window reads not run, activity-item.js settledRow), nor as done. Work that runs on
// past its turn (runsPastTurn) is left to its own updates.
export const cutOffCall=item=>item?.runsPastTurn!==true&&(item?.status==="pending"||(item?.status==="inProgress"&&isToolCallItem(item)));
// What a call whose approval card waited when Trebell stopped reads: it never ran (the relay's close answers the card with it, and a
// restart after Trebell was killed gives it to a call whose row still says its card waits, awaitingApproval). One whose card a Stop
// answered (APPROVAL_STOPPED) never ran either. A command that never ran printed nothing: what its harness said of the refusal (Claude
// Code's "The user doesn't want to proceed with this tool use...") is not its output, so its row says why in these words instead.
export const APPROVAL_CUT_OFF="Trebell closed before this was approved, so it did not run.";
export const APPROVAL_STOPPED="Stopped before this was approved, so it did not run.";
// One whose card waited as Trebell closed its session (an archive, a delete, a profile or sign-in change), or as its harness's process
// ended, never ran either: nobody declined it.
export const APPROVAL_SESSION_CLOSED="Trebell closed this task's session before this was approved, so it did not run.";
export const approvalHarnessEnded=name=>`${name||"The harness"} stopped running before this was approved, so it did not run.`;
export const notRunCall=(item,words=APPROVAL_CUT_OFF)=>({...item,status:"notRun",success:false,awaitingApproval:false,rawOutput:words,contentItems:[{type:"inputText",text:words}],refusal:{status:"notRun",text:words},...(item?.type==="commandExecution"?{aggregatedOutput:null,output:null}:{})});
const CUT_OFF_TURN_STATUSES=new Set(["cancelled","failed","interrupted"]);
export const cutOffTurn=turn=>CUT_OFF_TURN_STATUSES.has(turn?.status);
// A turn as a read of its thread gives it: one that was stopped, failed or ended by a restart has the calls it still had pending or
// running stopped, as the relay's finishTurn and reconcileRestart end them now and a build before them stored them so. The same turn
// when it has none.
export function turnWithCutOffCallsStopped(turn){
  if(!cutOffTurn(turn)||!Array.isArray(turn.items)||!turn.items.some(cutOffCall))return turn;
  return {...turn,items:turn.items.map(item=>cutOffCall(item)?{...item,status:"stopped"}:item)};
}

export function interruptedTurnRecoverySafety(turn={}){
  const uncertainTools=[];
  for(const item of Array.isArray(turn?.items)?turn.items:[]){
    if(!isToolCallItem(item))continue;
    const status=String(item?.status||"").trim().toLowerCase();
    if(TERMINAL_TOOL_STATUSES.has(status))continue;
    uncertainTools.push(recoveryToolSummary(item));
  }
  return uncertainTools.length
    ?{safe:false,reason:"uncertain_tool_action",uncertainTools,message:"Automatic restart continuation is blocked because a tool or action was still unresolved when Trebell stopped. Inspect its real-world state before repeating it."}
    :{safe:true,reason:"no_uncertain_tool_action",uncertainTools:[]};
}
function persistedItem(item,environment){
  const next={...item};
  if(Object.prototype.hasOwnProperty.call(next,"aggregatedOutput")&&next.aggregatedOutput!=null)next.aggregatedOutput=redactSecretText(boundDiagnosticText(next.aggregatedOutput,256*1024),{environment});
  if(Object.prototype.hasOwnProperty.call(next,"rawInput"))next.rawInput=redactSecretValue(boundDiagnosticValue(next.rawInput,{maxChars:128*1024,maxFields:768,maxDepth:12}),{environment,maxDepth:12,maxArray:200,maxFields:768});
  if(Object.prototype.hasOwnProperty.call(next,"rawOutput")){
    next.rawOutput=typeof next.rawOutput==="string"
      ?redactSecretText(boundDiagnosticText(next.rawOutput,256*1024),{environment})
      :redactSecretValue(boundDiagnosticValue(next.rawOutput,{maxChars:256*1024,maxFields:1024,maxDepth:12}),{environment,maxDepth:12,maxArray:200,maxFields:1024});
  }
  if(Object.prototype.hasOwnProperty.call(next,"arguments"))next.arguments=redactSecretValue(boundDiagnosticValue(next.arguments,{maxChars:128*1024,maxFields:768,maxDepth:12}),{environment,maxDepth:12,maxArray:200,maxFields:768});
  if(Object.prototype.hasOwnProperty.call(next,"contentItems"))next.contentItems=redactSecretValue(boundDiagnosticValue(next.contentItems,{maxChars:128*1024,maxFields:768,maxDepth:12}),{environment,maxDepth:12,maxArray:200,maxFields:768});
  // A harness can think at length: each part of a reasoning item keeps its start and its end.
  if(next.type==="reasoning")for(const key of ["summary","content"])if(Array.isArray(next[key]))next[key]=next[key].map(part=>typeof part==="string"?redactSecretText(boundDiagnosticText(part,REASONING_PART_LIMIT),{environment}):part);
  return next;
}

// A thread's title from its first message: one line of at most THREAD_TITLE_CHARS characters, then "..." when the message goes on.
// Trebell's own 80, a terminal line's width: room for a request's first sentence where a whole title shows (thread history, the
// command palette, a notification), while the sidebar clips what does not fit its width. A thread is titled once, when it has no
// title, so a title given before (50 characters in 2.1.2) is kept as it was.
const THREAD_TITLE_CHARS=80;
export function threadTitleFromText(value){
  const message=String(value??"").trim().replace(/\s+/g," ");
  return message?(message.length<=THREAD_TITLE_CHARS?message:message.slice(0,THREAD_TITLE_CHARS)+"..."):null;
}

// What the thread feed reads of a stored thread (AgentThreadStore.feedThreads): who runs it, its title, folder and section, whether a turn
// of it runs, its last activity, and what says it is a delegate's or a one-shot thread.
function feedFields(thread){
  const meta=thread.providerMeta||{};
  return {
    id:String(thread.id),runtime:thread.runtime??null,runtimeInstanceId:thread.runtimeInstanceId??null,name:thread.name??null,preview:thread.preview??null,
    cwd:thread.cwd??null,updatedAt:thread.updatedAt??null,status:thread.status?.type??null,archived:thread.archived===true,
    section:thread.section?{id:thread.section.id??null,name:thread.section.name??null}:null,parentThreadId:thread.parentThreadId??null,
    ephemeral:thread.ephemeral===true,threadSource:thread.threadSource??null,
    providerMeta:{projectless:meta.projectless===true,environmentId:meta.environmentId??null,runtimeInstanceId:meta.runtimeInstanceId??null,threadSource:meta.threadSource??null},
  };
}

export class AgentThreadStore{
  // The threads read or written last, parsed, so a streamed chunk or a page of history does not read and parse the whole stored
  // thread (a chunk into a 0.5 MB thread parsed 1 MB). This store is the only writer of the agent tables (one GUI server per home;
  // the CLI and the benchmarks only read them), and an entry changes only once sqlite has the write, built from the JSON text and
  // the row written, in sqlite's turn order, and is dropped on a failed write, so an entry is what a read of sqlite gives. Callers
  // of peek() share the entry and must not change it; every write builds new objects, so a peeked thread stays as it was.
  #cache=new Map();#cacheChars=0;#cacheTimer=null;#cacheDue=0;#shared=new WeakSet();
  constructor(env=process.env,{keepConnection=false}={}){
    this.env=env;
    this.storage=new SqliteAgentThreadStore(env,{keepConnection});
    this.path=this.storage.path;
    this.legacyPath=this.storage.legacyPath;
    this.data={version:2,threads:this.storage.listMetadata()};
    this.#titleUntitledThreads();
  }
  // A thread saved with no title, as every harness thread was before a new thread took its first message as its title, is titled
  // by its first message now (the sidebar listed them all as "Untitled task"); its place in the list does not change.
  #titleUntitledThreads(){
    let first=[];try{first=this.storage.untitledFirstMessages()}catch{return}
    for(const {id,text} of first){
      const thread=this.data.threads.find(item=>item.id===id),preview=threadTitleFromText(text);
      if(!thread||thread.name||thread.preview||!preview)continue;
      thread.preview=preview;this.storage.putThread(this.#safe(thread));
    }
  }
  #safe(value){return redactSecretValue(value,{environment:this.env,maxDepth:20,maxArray:STORED_ARRAY_BOUND,maxFields:5000})}
  // A turn as it is written: one whose items pass the array bound loses its text segments before #safe cuts the items' end
  // (turnWithinBound), so a turn that fits without its segments keeps every item of its own, its reply among them.
  #safeTurn(turn){return this.#safe(turnWithinBound(turn,STORED_ARRAY_BOUND))}
  // A write that replaces every turn drops the thread's entry (sqlite then holds the turns in the order they were written, with any
  // repeated or id-less turn as sqlite resolves it); the next read takes them from sqlite.
  #persistThread(thread,{replaceTurns=false}={}){
    // A meta write leaves the turns as they are, so they are neither redacted again nor sent.
    if(replaceTurns)this.#forget(thread.id);
    const written=replaceTurns?{...thread,turns:Array.isArray(thread.turns)?thread.turns.map(turn=>turnWithinBound(turn,STORED_ARRAY_BOUND)):thread.turns}:{...thread,turns:undefined};
    let row;try{row=this.storage.putThread(this.#safe(written),{replaceTurns})}catch(error){this.#forget(thread.id);throw error}
    if(!replaceTurns)this.#written(thread.id,row);
  }
  #persistTurn(thread,turn,options={}){
    let written;try{written=this.storage.putThreadAndTurn(this.#safe({...thread,turns:undefined}),this.#safeTurn(turn),options)}catch(error){this.#forget(thread.id);throw error}
    this.#written(thread.id,written.thread,written.turn);
  }
  // The stored thread, shared and read-only: no sqlite read and no parse once it is held. Callers must not change it.
  peek(id){
    const key=String(id);let entry=this.#cache.get(key);
    if(entry){this.#cache.delete(key);this.#cache.set(key,entry)}
    else{
      const read=this.storage.read(key);if(!read)return null;
      const chars=read.metaChars+read.order.reduce((sum,turn)=>sum+turn.chars,0);
      // A thread with a turn that did not parse, or one larger than the whole bound, is served as read and not kept.
      if(!read.complete||chars>THREAD_CACHE.chars){this.#shared.add(read.thread);return read.thread}
      entry={thread:read.thread,order:read.order,metaChars:read.metaChars,chars,usedAt:Date.now()};
      this.#cache.set(key,entry);this.#cacheChars+=chars;this.#trimCache();
    }
    entry.usedAt=Date.now();this.#armCacheTimer();this.#shared.add(entry.thread);return entry.thread;
  }
  // The id and status of the thread's last turn (both null when it has none), or null for no such thread, for a caller that needs
  // only those (a streamed chunk): from the parsed copy when the store keeps one, else from sqlite's turn row alone. A thread with no
  // copy kept (one over the bound, or a third streaming beside two others) was read and parsed whole for each chunk.
  lastTurn(id){
    if(!this.#cache.has(String(id)))return this.storage.lastTurn(id);
    const turn=this.peek(id).turns.at(-1);return {id:turn?.id??null,status:turn?.status??null};
  }
  // Whether thread is one peek handed out (the current copy or an earlier one): its objects are shared, so a caller that keeps or
  // changes a thread takes get()'s copy instead.
  isShared(thread){return Boolean(thread)&&typeof thread==="object"&&this.#shared.has(thread)}
  // After a write sqlite took: the entry takes the meta row and the turn as written. A new turn goes after every turn that sorts
  // at or before it (its rowid is the largest); a turn whose start time changed would move among equal times by a rowid the entry
  // does not know, so that drops the entry.
  #written(id,row,turnRow=null){
    const key=String(id),entry=this.#cache.get(key);if(!entry)return;
    let turns=entry.thread.turns,order=entry.order,chars=entry.chars-entry.metaChars+row.payload_json.length;
    if(turnRow){
      const turn=JSON.parse(turnRow.payload_json),place={id:turnRow.id,key:turnRow.started_at??0,chars:turnRow.payload_json.length},index=order.findIndex(item=>item.id===place.id);
      if(index>=0&&order[index].key!==place.key)return this.#forget(key);
      turns=turns.slice();order=order.slice();
      if(index>=0){chars+=place.chars-order[index].chars;turns[index]=turn;order[index]=place}
      else{let at=order.findIndex(item=>item.key>place.key);if(at<0)at=order.length;turns.splice(at,0,turn);order.splice(at,0,place);chars+=place.chars}
    }
    this.#cacheChars+=chars-entry.chars;
    Object.assign(entry,{thread:threadFromRow(row,turns),order,metaChars:row.payload_json.length,chars,usedAt:Date.now()});
    this.#cache.delete(key);this.#cache.set(key,entry);this.#trimCache();this.#armCacheTimer();
  }
  #forget(id){const key=String(id),entry=this.#cache.get(key);if(!entry)return;this.#cache.delete(key);this.#cacheChars-=entry.chars;this.#armCacheTimer()}
  #trimCache(){for(const key of this.#cache.keys()){if(this.#cache.size<=THREAD_CACHE.entries&&this.#cacheChars<=THREAD_CACHE.chars)break;this.#forget(key)}}
  // One timer, due once the entry used longest ago has been idle for idleMs; it does not keep the process alive. It lets go of every
  // entry idle for idleMs less slackMs or more, so each time it fires it lets one go at least: a use or a drop that leaves it due over
  // slackMs before that entry's time sets it again, and the last entry's drop stops it. Left where it was set, it fired a minute after
  // a streamed reply set it to find that thread used since, then once for each thread kept (the perf idle's timeout:60001, 71 and
  // 2536; B22).
  #armCacheTimer(){
    let oldest=Infinity;for(const entry of this.#cache.values())oldest=Math.min(oldest,entry.usedAt);
    if(this.#cacheTimer&&oldest<Infinity&&this.#cacheDue>=oldest+THREAD_CACHE.idleMs-THREAD_CACHE.slackMs)return;
    clearTimeout(this.#cacheTimer);this.#cacheTimer=null;if(oldest===Infinity)return;
    this.#cacheDue=oldest+THREAD_CACHE.idleMs;
    this.#cacheTimer=setTimeout(()=>{
      this.#cacheTimer=null;const now=Date.now();
      for(const [key,entry] of this.#cache)if(now-entry.usedAt>=THREAD_CACHE.idleMs-THREAD_CACHE.slackMs){this.#cache.delete(key);this.#cacheChars-=entry.chars}
      this.#armCacheTimer();
    },Math.max(0,this.#cacheDue-Date.now()));
    this.#cacheTimer.unref?.();
  }
  // Drops the parsed threads and closes the sqlite connection a store built with keepConnection holds. Later calls open their own.
  close(){clearTimeout(this.#cacheTimer);this.#cacheTimer=null;this.#cache.clear();this.#cacheChars=0;this.storage.close()}
  #metadata(thread){const next={...thread,turns:[]};return next}
  #cacheMetadata(thread){
    const next=this.#metadata(thread),index=this.data.threads.findIndex(item=>item.id===thread.id);
    if(index>=0)this.data.threads[index]=next;else this.data.threads.unshift(next);return next;
  }
  reconcileRestart({continueAfterRestart=false}={}){
    const nowMs=Date.now(),now=Math.floor(nowMs/1000),recoverable=[],changed=[],candidateIds=new Set(this.storage.activeThreadIds());
    for(const thread of this.data.threads)if(thread.status?.type==="active")candidateIds.add(thread.id);
    for(const id of candidateIds){
      const thread=this.storage.get(id);if(!thread)continue;
      const activeTurn=[...(thread.turns||[])].reverse().find(turn=>["inProgress","running","starting"].includes(turn?.status));
      const stale=thread.status?.type==="active"||Boolean(activeTurn);
      if(!stale)continue;
      changed.push(thread);
      const recoverySafety=activeTurn?interruptedTurnRecoverySafety(activeTurn):{safe:true,uncertainTools:[]};
      // The continuations of this turn that started before this restart, kept with the thread across the restarts they count.
      const continuations=activeTurn&&thread.recovery?.turnId===activeTurn.id?recentContinuations(thread.recovery.continuations,nowMs):[];
      // What the harness wrote of the turn before Trebell stopped stays in the turn as a reply of its own, apart from the reply its
      // continuation writes, and a message its harness took in counts as delivered (the turn's live record, keepLiveTurn).
      const live=activeTurn?this.liveTurn(thread.id):null;this.dropLiveTurn(thread.id);
      if(activeTurn){
        const record=live?.turnId===activeTurn.id?live:null;
        if(record)keepLiveItems(activeTurn,record);
        keepCutReply(activeTurn,record);
        if(record?.delivered===true&&activeTurn.delivered===false)activeTurn.delivered=true;
      }
      if(activeTurn&&continueAfterRestart&&thread.providerSessionId&&recoverySafety.safe&&restartLoop(continuations,nowMs)){
        activeTurn.status="interrupted";activeTurn.completedAt=now;activeTurn.durationMs=turnDurationMs(activeTurn,nowMs);
        activeTurn.error={message:RESTART_LOOP_MESSAGE};
        thread.status={type:"systemError"};thread.recovery={pending:false,blocked:true,turnId:activeTurn.id,createdAt:now,reason:"restart_loop",message:RESTART_LOOP_MESSAGE,uncertainTools:[],continuations};
      }else if(activeTurn&&continueAfterRestart&&thread.providerSessionId&&recoverySafety.safe){
        activeTurn.status="interrupted";activeTurn.completedAt=now;activeTurn.durationMs=turnDurationMs(activeTurn,nowMs);
        activeTurn.error={message:"Trebell restarted while this turn was running. Recovery is queued."};
        thread.status={type:"idle"};thread.recovery={pending:true,turnId:activeTurn.id,createdAt:now,continuations};recoverable.push({threadId:thread.id,turnId:activeTurn.id,runtime:thread.runtime});
      }else if(activeTurn&&continueAfterRestart&&thread.providerSessionId&&!recoverySafety.safe){
        activeTurn.status="interrupted";activeTurn.completedAt=now;activeTurn.durationMs=turnDurationMs(activeTurn,nowMs);
        activeTurn.error={message:recoverySafety.message};
        thread.status={type:"systemError"};thread.recovery={pending:false,blocked:true,turnId:activeTurn.id,createdAt:now,reason:recoverySafety.reason,message:recoverySafety.message,uncertainTools:recoverySafety.uncertainTools};
      }else{
        if(activeTurn){activeTurn.status="failed";activeTurn.completedAt=now;activeTurn.durationMs=turnDurationMs(activeTurn,nowMs);activeTurn.error={message:"Agent session was interrupted by a Trebell restart. Send a new message to continue."}}
        thread.status={type:"systemError"};delete thread.recovery;
      }
      // A turn that does not go on ends with the calls it still had pending stopped, as the relay ends a stopped or failed turn's
      // (cutOffCall); they still block its continuation, as they were pending when Trebell stopped. A queued continuation has none.
      // A call whose approval card still waited did not run, and reads so.
      if(activeTurn&&!thread.recovery?.pending)activeTurn.items=turnWithCutOffCallsStopped(activeTurn).items.map(item=>item?.awaitingApproval===true&&!TERMINAL_TOOL_STATUSES.has(item.status)?notRunCall(item):item);
      thread.updatedAt=now;
    }
    for(const thread of changed){this.#persistThread(thread,{replaceTurns:true});this.#cacheMetadata(thread)}return clone(recoverable);
  }
  list(runtime=null){
    return clone(this.data.threads.filter(thread=>!runtime||thread.runtime===runtime).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)));
  }
  getMetadata(id){
    const thread=this.data.threads.find(item=>item.id===id);return thread?clone(thread):null;
  }
  // The fields of every stored thread the thread feed reads (docs/ui-spec/15-wire.md WIRE-FEED-03), in no order, each a small object of
  // its own: no thread's whole record is copied (a Native thread's instructions run to kilobytes), so the feed can read thousands.
  feedThreads(){return this.data.threads.map(feedFields)}
  feedThread(id){const key=String(id),thread=this.data.threads.find(item=>item.id===key);return thread?feedFields(thread):null}
  // How the last turn of each named thread ended (SqliteAgentThreadStore.lastTurnEnds), how the turn before one of them did
  // (turnEndBefore), and one turn's end to the millisecond.
  lastTurnEnds(ids){return this.storage.lastTurnEnds(ids)}
  turnEndBefore(threadId,turnId){return this.storage.turnEndBefore(threadId,turnId)}
  turnEndMs(threadId,turnId){return this.storage.turnEndMs(threadId,turnId)}
  searchCandidates(runtime,searchTerm,{archived=false}={}){return clone(this.storage.searchCandidates({runtime,term:searchTerm,archived}))}
  get(id){const thread=this.peek(id);return thread?clone(thread):null}
  submitReceipt(clientHash,openingClientId){return this.storage.submitReceipt(clientHash,openingClientId)}
  /** Where a message went that another program stores (a Codex thread's), so that it is never sent twice. */
  keepSubmitReceipt(receipt,threadId,turnId){return this.storage.keepSubmitReceipt(receipt,threadId,turnId)}
  hasSubmittedTurn(threadId,turnId){return this.storage.hasSubmittedTurn(threadId,turnId)}
  findProviderSession(runtime,providerSessionId){
    const id=String(providerSessionId||"");if(!id)return null;
    return clone(this.storage.findProviderSession(runtime,id));
  }
  create({runtime,cwd,providerSessionId,model=null,agent=null,name=null,preview=null,providerMeta=null}={}){
    const now=Math.floor(Date.now()/1000);
    const thread={
      id:randomUUID(),runtime:String(runtime||"external"),providerSessionId:String(providerSessionId||""),cwd:String(cwd||process.cwd()),
      model:model||null,agent:agent||null,name:name||null,preview:preview||null,providerMeta:providerMeta||null,createdAt:now,updatedAt:now,
      status:{type:"idle"},turns:[],archived:false,section:null,
    };
    this.#cacheMetadata(thread);this.#persistThread(thread,{replaceTurns:true});return clone(thread);
  }
  importHistory({runtime,cwd,providerSessionId,model=null,agent=null,name=null,preview=null,providerMeta=null,turns=[],createdAt=null,updatedAt=null}={}){
    const existing=this.findProviderSession(runtime,providerSessionId);if(existing)return existing;
    const now=Math.floor(Date.now()/1000);
    const normalizeTime=value=>{const number=Number(value)||0;return number>10_000_000_000?Math.floor(number/1000):Math.floor(number)};
    const created=normalizeTime(createdAt)||now,updated=normalizeTime(updatedAt)||created;
    const thread={
      id:randomUUID(),runtime:String(runtime||"external"),providerSessionId:String(providerSessionId||""),cwd:String(cwd||process.cwd()),
      model:model||null,agent:agent||null,name:name||null,preview:preview||null,providerMeta:providerMeta||null,createdAt:created,updatedAt:updated,
      status:{type:"idle"},turns:clone(turns).map(turn=>({...turn,status:"completed"})),archived:false,section:null,
    };
    this.#cacheMetadata(thread);this.#persistThread(thread,{replaceTurns:true});return clone(thread);
  }
  // touch:false keeps the thread's last-update time: a place in a section is not activity (Codex does not change it either).
  update(id,patch={},{touch=true}={}){
    const current=this.peek(id);if(!current)return null;
    const thread={...current,...patch,...(touch?{updatedAt:Math.floor(Date.now()/1000)}:{})};this.#persistThread(thread,{replaceTurns:Object.prototype.hasOwnProperty.call(patch,"turns")});this.#cacheMetadata(thread);return clone(thread);
  }
  delete(id){this.#forget(id);this.dropLiveTurn(id);const before=this.data.threads.length;this.data.threads=this.data.threads.filter(thread=>thread.id!==id);if(this.data.threads.length!==before)this.storage.delete(id);return before!==this.data.threads.length}
  // The thread and its turn turnId, from the shared copy; a write changes neither.
  #turnOf(threadId,turnId){
    const thread=this.peek(threadId),turn=thread?.turns?.find(item=>item.id===turnId);return turn?{thread,turn}:null;
  }
  // inputFiles: the files the message went with ({type,path,name}, agent-relay fileInputs), kept after its text. model (the name the
  // window gave it, modelLabel), effort ("default" for the model's own) and permissionProfile: what the message was sent with, which the reopened thread names over its
  // replies as the live window did.
  // delivered false: the harness has not taken the message in yet (keepLiveTurn says when it has), so a restart continuation sends it
  // again as stored here (its text redacted, and its files) rather than asking the harness to go on with a message it never had.
  // clientId: the window's own id for the message, which a window that sent it through the submit (docs/ui-spec/15-wire.md
  // WIRE-SUBMIT-01) keeps its row under; every other message has none, as before.
  addTurn(threadId,{id=randomUUID(),inputText="",inputFiles=[],items=[],status="inProgress",startedAtMs=Date.now(),startedAt=Math.floor(startedAtMs/1000),model=null,modelLabel=null,effort=null,permissionProfile=null,delivered=null,clientId=null,submitReceipt=null}={}){
    const current=this.peek(threadId);if(!current)return null;
    const turn={id,status,startedAt,startedAtMs,...(model?{model:String(model)}:{}),...(modelLabel?{modelLabel:String(modelLabel)}:{}),...(effort?{effort:String(effort)}:{}),...(permissionProfile?{permissionProfile:String(permissionProfile)}:{}),...(delivered===false?{delivered:false}:{}),completedAt:null,durationMs:null,error:null,items:[
      // A submit can carry files alone. Its user message still identifies a resend after a restart.
      ...(inputText||(clientId&&inputFiles.length)?[{type:"userMessage",id:`user-${id}`,clientId:clientId?String(clientId):null,content:[{type:"text",text:redactSecretText(inputText,{environment:this.env})},...inputFiles]}]:[]),
      ...items,
    ]};
    const thread={...current,status:{type:"active",activeFlags:[]},updatedAt:Math.floor(Date.now()/1000)};this.#persistTurn(thread,turn,{submitReceipt});this.#cacheMetadata(thread);return clone(turn);
  }
  updateTurn(threadId,turnId,patch={}){
    const found=this.#turnOf(threadId,turnId);if(!found)return null;
    const turn={...found.turn,...patch},thread={...found.thread,updatedAt:Math.floor(Date.now()/1000)};this.#persistTurn(thread,turn);this.#cacheMetadata(thread);return clone(turn);
  }
  restartTurn(threadId,turnId){
    const found=this.#turnOf(threadId,turnId);if(!found)return null;
    const turn={...found.turn,status:"inProgress",completedAt:null,durationMs:null,error:null},thread={...found.thread,status:{type:"active",activeFlags:[]}};
    // Each continuation's start is counted with the thread (reconcileRestart's restart loop).
    if(thread.recovery)thread.recovery={...thread.recovery,pending:false,startedAt:Math.floor(Date.now()/1000),continuations:[...recentContinuations(thread.recovery.continuations),Date.now()]};
    thread.updatedAt=Math.floor(Date.now()/1000);this.#persistTurn(thread,turn);this.#cacheMetadata(thread);return clone(turn);
  }
  // A turn that ended runs again, as the person carries it on. What it had answered by then stays in it as a reply of its own, apart from
  // the one to come, and none of its text is the answer any more.
  reopenTurn(threadId,turnId){
    const found=this.#turnOf(threadId,turnId);if(!found)return null;
    const turn=structuredClone(found.turn),answered=turn.items.find(item=>item?.type==="agentMessage"&&item.id===`assistant-${turn.id}`);
    turn.items=turn.items.filter(item=>item!==answered).map(item=>isTextSegment(item)&&item.phase==="final"?{...item,phase:"commentary"}:item);
    if(answered)keepCutReply(turn,{reply:answered.text});
    this.#persistTurn(found.thread,turn);return this.restartTurn(threadId,turnId);
  }
  // A running turn's live record: the reply its harness has written so far (reply), whether its harness took its message in (delivered)
  // and the items still open, with their start times. On restart, stored calls win over their live copies. A relay stretch
  // other than the whole reply after the user message also keeps its position and reply offset (reconcileRestart).
  // A record with no open item has no items field.
  // It is a small file of the thread's own beside the store, written whole each time: a turn's streaming opens no sqlite connection and
  // reads none of the stored thread for it. The turn's end drops it (finishTurn), as does the thread's delete. A write that fails takes
  // its .tmp away, which a rename the system refused (Windows refuses one onto a file another program holds open) left beside the record,
  // and a save on its way for a thread deleted meanwhile writes nothing: neither outlived its thread.
  #liveTurnPath(threadId){return join(dirname(this.path),"live-turns",String(threadId).replace(/[^\w.-]/g,"_")+".json")}
  keepLiveTurn(threadId,turnId,{reply="",delivered=false,items=[],stretch=null}={}){
    if(!this.data.threads.some(thread=>thread.id===String(threadId)))return true;
    const open=(Array.isArray(items)?items:[]).filter(item=>item&&typeof item==="object"&&typeof item.id==="string"&&item.id).map(item=>this.#safe(liveRecordItem(item,this.env)));
    const position=stretch&&(stretch.at!==1||stretch.offset!==0)?{stretch:{at:stretch.at,offset:stretch.offset}}:{};
    const kept=boundedReply(redactSecretText(String(reply||""),{environment:this.env}));
    const path=this.#liveTurnPath(threadId),record={turnId,delivered:delivered===true,...kept,...(open.length?{items:open}:{}),...position};
    try{mkdirSync(dirname(path),{recursive:true});writeFileSync(path+".tmp",JSON.stringify(record));renameSync(path+".tmp",path);return true}
    catch{try{rmSync(path+".tmp",{force:true})}catch{}return false}
  }
  liveTurn(threadId){try{return JSON.parse(readFileSync(this.#liveTurnPath(threadId),"utf8"))}catch{return null}}
  dropLiveTurn(threadId){try{rmSync(this.#liveTurnPath(threadId),{force:true})}catch{}}
  // A relay stretch is stored when it closes, at the position it had when it started. Later revisions keep that place.
  addItem(threadId,turnId,item,{at=null,submitReceipt=null,preceding=null}={}){
    const found=this.#turnOf(threadId,turnId);if(!found)return null;
    const index=found.turn.items.findIndex(entry=>entry.id===item.id),previous=index>=0?found.turn.items[index]:null;
    const stored=persistedItem(previous?{...previous,...item}:item,this.env),items=found.turn.items.slice();
    // A submitted steer must be durable before it interrupts the call. Keep the open work ahead of it in
    // start order, as on restart. Its close events will update those same items in place.
    if(preceding?.length)keepLiveItems({items},{items:preceding.map(part=>persistedItem(part,this.env))});
    if(index>=0)items[index]=stored;else if(isTextSegment(stored)&&Number.isInteger(at))items.splice(at,0,stored);else items.push(stored);
    // A tool's item, or a segment, leaves the turn's searched items where they were, so its search rows are not rewritten.
    const thread={...found.thread,updatedAt:Math.floor(Date.now()/1000)};this.#persistTurn(thread,{...found.turn,items},{submitReceipt,searchUnchanged:!searchedItem(previous)&&!searchedItem(stored)});this.#cacheMetadata(thread);return clone(stored);
  }
  // unsent: the harness never took the turn's message in. A turn that did not complete keeps that (delivered), so carrying it on sends the
  // message again (WIRE-CONTINUE-01).
  finishTurn(threadId,turnId,{status="completed",error=null,unsent=false}={}){
    const found=this.#turnOf(threadId,turnId);if(!found)return null;
    const nowMs=Date.now(),completedAt=Math.floor(nowMs/1000),turn={...found.turn,status,error,completedAt};
    turn.durationMs=turnDurationMs(turn,nowMs);
    // The turn's end stores its reply (the relay's keepReply), so its live record goes.
    this.dropLiveTurn(threadId);if(unsent&&status!=="completed")turn.delivered=false;else delete turn.delivered;
    const thread={...found.thread,status:status==="failed"?{type:"systemError"}:{type:"idle"}};delete thread.recovery;thread.updatedAt=completedAt;this.#persistTurn(thread,turn);this.#cacheMetadata(thread);return clone(turn);
  }
  rename(id,name){return this.update(id,{name:String(name||"").trim()||null})}
  /**
   * Takes the steps out of a thread's ended turns (turn-steps.mjs), all of them or those up to the turn named. What was said stays, the thread keeps
   * its place in every list, and its search finds what it did. Gives how many steps went.
   */
  takeSteps(id,{through=null,atMs=Date.now()}={}){
    const turns=this.peek(id)?.turns||[],end=through===null?turns.length:turns.findIndex(turn=>turn.id===through)+1;let count=0;
    for(const turn of turns.slice(0,end)){
      const next=withoutSteps(turn,atMs);if(next===turn)continue;
      count+=(next.stepsRemoved?.count||0)-(turn.stepsRemoved?.count||0);this.#persistTurn(this.peek(id),next,{searchUnchanged:true});
    }
    return count;
  }
  // Turns that ran elsewhere, each at its own time: a new one is added and one the thread has is replaced. Gives them as stored.
  putEndedTurns(threadId,turns){
    for(const turn of turns){
      const current=this.peek(threadId);if(!current)return [];
      const thread={...current,updatedAt:Math.max(Number(current.updatedAt)||0,Number(turn.completedAt)||0)};this.#persistTurn(thread,turn);this.#cacheMetadata(thread);
    }
    return turns.map(({id})=>this.#turnOf(threadId,id)?.turn).filter(Boolean).map(clone);
  }
}
