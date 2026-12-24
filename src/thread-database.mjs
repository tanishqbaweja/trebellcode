import { createRequire } from "node:module";
import { stat } from "node:fs/promises";
import { JobFailure } from "./jobs.mjs";

// What the thread database holds, giving its empty pages back to the disk, and what its threads were last used for (docs/ui-spec/09-settings.md
// SETTINGS-STORAGE-01, S3-17). The database is trebell.sqlite, which the threads share with the usage records and the server's own notes.

const require=createRequire(import.meta.url),DAY_MS=86_400_000;
/** The size from which old steps are deleted by the rule: 1 GB. */
export const STEPS_FROM_BYTES=1024**3;

/**
 * Gives the empty pages at the end of the file back, some at a time, in a thread of its own: a page is read and written elsewhere for each, which
 * can take a slow disk a second for a few thousand. It holds the database only while it moves one lot, whose size follows how long the last one
 * took, and rests as long after it, so that what a turn writes meanwhile waits for a moment at most. A trial with 2 GB, 669 MB of it empty, on a
 * slow disk: 28 seconds, in which 95 of 100 writes waited 31 ms or less and none more than 70. All of it at once took 44 seconds, in which nothing
 * could be written. It runs from its own words, which name everything they use, because a packaged app cannot give a thread a file.
 */
function shrinkInParts(){
  const {parentPort,workerData:{path,lotMs}}=require("node:worker_threads"),{DatabaseSync}=require("node:sqlite");
  const db=new DatabaseSync(path);db.exec("PRAGMA busy_timeout=5000;PRAGMA synchronous=NORMAL");
  const read=name=>Number(Object.values(db.prepare("PRAGMA "+name).get())[0]);
  const page=read("page_size"),first=read("freelist_count");let left=first,least=first,lot=64,idle=0,stop=false;
  const end=()=>{try{db.exec("PRAGMA wal_checkpoint(TRUNCATE)")}catch{}db.close();parentPort.postMessage({bytes:Math.max(0,first-left)*page});parentPort.close()};
  const next=()=>{
    if(stop||left<=0||idle>3)return end();
    const at=performance.now();db.prepare(`PRAGMA incremental_vacuum(${lot})`).all();const took=performance.now()-at;
    left=read("freelist_count");idle=left<least?0:idle+1;least=Math.min(least,left);
    lot=Math.max(16,Math.min(4096,took>lotMs?Math.floor(lot/2):took<lotMs/2?lot*2:lot));
    parentPort.postMessage({percent:100*(first-least)/first});setTimeout(next,Math.max(10,took));
  };
  parentPort.on("message",()=>{stop=true});
  if(read("auto_vacuum")!==2&&first>0){db.close();parentPort.postMessage({cannot:true});parentPort.close()}else next();
}

export class ThreadDatabase{
  #path;#DatabaseSync;#uses=new Map();
  constructor(path){this.#path=String(path);try{this.#DatabaseSync=require("node:sqlite").DatabaseSync}catch{this.#DatabaseSync=null}}
  #read(fn){const db=new this.#DatabaseSync(this.#path,{readOnly:true});try{db.exec("PRAGMA busy_timeout=5000");return fn(db)}finally{db.close()}}
  #write(fn){const db=new this.#DatabaseSync(this.#path);try{db.exec("PRAGMA busy_timeout=5000;CREATE TABLE IF NOT EXISTS thread_uses (thread_id TEXT PRIMARY KEY,opened_at_ms INTEGER,steps_at_ms INTEGER)");return fn(db)}finally{db.close()}}

  /** Its file with what waits beside it to be written in, how much of it is empty, and how many threads it holds. */
  async held(){
    const sizes=await Promise.all([this.#path,this.#path+"-wal"].map(file=>stat(file).then(({size})=>size,()=>0)));
    return this.#read(db=>{
      const read=name=>Number(Object.values(db.prepare("PRAGMA "+name).get())[0]);
      return {bytes:sizes[0]+sizes[1],emptyBytes:read("freelist_count")*read("page_size"),threads:Number(db.prepare("SELECT count(*) AS n FROM agent_threads").get().n)};
    });
  }
  /** How many usage records there are, and the time of the first, or null for none. */
  usage(){
    return this.#read(db=>{
      if(!db.prepare("SELECT 1 FROM sqlite_master WHERE name='state_usage'").get())return {records:0,firstAtMs:null};
      const {n,first}=db.prepare("SELECT count(*) AS n,min(at) AS first FROM state_usage").get();return {records:Number(n),firstAtMs:first==null?null:Number(first)};
    });
  }

  /** Makes the file as small as what is in it, and gives how many bytes it gave back. percent(share) follows it; signal ends it early. */
  shrink({percent=()=>{},signal=null,lotMs=20}={}){
    const {Worker}=require("node:worker_threads");
    return new Promise((resolve,reject)=>{
      const worker=new Worker(`(${shrinkInParts})()`,{eval:true,workerData:{path:this.#path,lotMs}}),stop=()=>worker.postMessage("stop");let given=null;
      if(signal?.aborted)stop();else signal?.addEventListener("abort",stop,{once:true});
      worker.on("message",message=>{
        if(message.percent!==undefined)percent(message.percent);
        else if(message.cannot)reject(new JobFailure("This thread database was not made by Trebell Code, and cannot give back space."));
        else given={bytes:message.bytes};
      });
      worker.on("error",reject);
      worker.on("exit",()=>{signal?.removeEventListener("abort",stop);given?resolve(given):reject(new Error("Giving back space stopped before it was done."))});
    });
  }

  // ---- Which threads nobody used, for the rule that deletes old steps
  /** The person opened a thread. Kept once a day at most. */
  opened(threadId,now=Date.now()){
    const id=String(threadId??"");if(!id||!this.#DatabaseSync||now-(this.#uses.get(id)??0)<DAY_MS)return;
    this.#uses.set(id,now);
    try{this.#write(db=>db.prepare("INSERT INTO thread_uses(thread_id,opened_at_ms) VALUES(?,?) ON CONFLICT(thread_id) DO UPDATE SET opened_at_ms=excluded.opened_at_ms").run(id,now))}catch{}
  }
  /** Whether a thread that unused() gave has steps that may go, by the words its turns are stored in. */
  hasSteps({id,through}){
    const kinds=["commandExecution","fileChange","mcpToolCall","dynamicToolCall","webSearch","collabAgentToolCall","imageGeneration"].map(kind=>`payload_json LIKE '%"type":"${kind}"%'`).join(" OR ");
    return this.#read(db=>Boolean(db.prepare(`SELECT 1 FROM agent_turns WHERE thread_id=?1 AND (${kinds}) AND (?2 IS NULL OR (COALESCE(started_at,0),rowid)<=(SELECT COALESCE(started_at,0),rowid FROM agent_turns WHERE thread_id=?1 AND id=?2)) LIMIT 1`).get(id,through)));
  }
  /** Its steps were deleted: there is nothing to look for in it until it has another turn. */
  stepsTaken(threadId,now=Date.now()){this.#write(db=>db.prepare("INSERT INTO thread_uses(thread_id,steps_at_ms) VALUES(?,?) ON CONFLICT(thread_id) DO UPDATE SET steps_at_ms=excluded.steps_at_ms").run(String(threadId),now))}
  /**
   * The threads with neither a turn nor an opening in so many days, whose steps were not deleted since their last turn, the oldest first: {id,
   * runtime, through}, through being the turn up to which the steps of a Trebell Native thread may go, its last compaction's, or null for all.
   */
  unused(days,now=Date.now()){
    const before=now-days*DAY_MS;
    return this.#write(db=>db.prepare(`SELECT t.id,t.runtime,json_extract(t.payload_json,'$.providerMeta.nativeCompaction.throughTurnId') AS through FROM agent_threads t LEFT JOIN thread_uses u ON u.thread_id=t.id
      WHERE t.updated_at<? AND COALESCE(u.opened_at_ms,0)<? AND (u.steps_at_ms IS NULL OR u.steps_at_ms<t.updated_at*1000) ORDER BY t.updated_at`).all(Math.floor(before/1000),before))
      .filter(({runtime,through})=>runtime!=="codex"&&(runtime!=="native"||through!=null)).map(({id,runtime,through})=>({id:String(id),runtime:String(runtime),through:runtime==="native"?String(through):null}));
  }
}
