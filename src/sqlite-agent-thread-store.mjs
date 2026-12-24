import { createRequire } from "node:module";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { trebellHome } from "./paths.mjs";
import { redactSecretText, redactSecretValue } from "./secret-redactor.mjs";
import { withoutTextSegments } from "./text-segments.mjs";

const require=createRequire(import.meta.url);
function databaseSync(){try{return require("node:sqlite").DatabaseSync}catch{return null}}
function parse(value,fallback=null){try{return JSON.parse(String(value??""))}catch{return fallback}}
function turnFromRow(row){return parse(row?.payload_json,null)}
function visibleSearchText(item){
  if(item?.type==="userMessage"){
    if(typeof item.text==="string")return item.text;
    return (item.content||[]).filter(part=>part?.type==="text"&&typeof part.text==="string").map(part=>part.text).join("");
  }
  if(item?.type==="agentMessage"&&typeof item.text==="string")return item.text.replace(/\s+/g," ").trim();
  return "";
}
// A turn's search rows: its user messages and its last agent message (the reply). The model's stretches of text (textSegment items) are
// no part of the search, and each row's ordinal is its place among the turn's items without them, so a turn that stores segments has
// the rows it would have without them.
function searchItems(turn={}){
  const items=Array.isArray(turn.items)?withoutTextSegments(turn.items):[],finalAgent=[...items].reverse().find(item=>item?.type==="agentMessage")||null,out=[];
  for(let ordinal=0;ordinal<items.length;ordinal++){
    const item=items[ordinal];if(item?.type!=="userMessage"&&item!==finalAgent)continue;
    const text=visibleSearchText(item);if(text)out.push({itemId:String(item.id||ordinal),ordinal,kind:item.type,text});
  }
  return out;
}
// A turn's end as the thread feed reads it (lastTurnEnds, turnEndBefore): the row's own columns, and a failed turn's message, the only
// part of its stored JSON that is read.
const TURN_END_COLUMNS="id,status,completed_at,CASE WHEN status='failed' AND json_valid(payload_json) THEN json_extract(payload_json,'$.error.message') END AS error";
function turnEndOf(row){
  const ended=Number(row.completed_at);
  return {id:String(row.id),status:row.status==null?null:String(row.status),endedAtMs:Number.isFinite(ended)&&ended>0?ended*1000:null,error:typeof row.error==="string"&&row.error.trim()?row.error:null};
}
export function threadFromRow(row,turns=[]){
  if(!row)return null;
  const payload=parse(row.payload_json,{})||{};
  return {...payload,id:row.id,runtime:row.runtime||payload.runtime||"external",providerSessionId:row.provider_session_id??payload.providerSessionId??"",updatedAt:Number(row.updated_at)||Number(payload.updatedAt)||0,archived:Boolean(row.archived),turns};
}

// The message (or queue entry) and its receipt commit together. This is outside both payloads, so a fork cannot
// inherit the assignment and a thread read, a tool or a model never sees it. An id cannot change hands.
export function writeSubmitReceipt(db,{clientHash,sendHash},threadId,turnId=null){
  db.prepare("INSERT INTO agent_submit_receipts(client_hash,send_hash,thread_id,turn_id) VALUES(?,?,?,?)").run(clientHash,sendHash,threadId,turnId);
}
// After removal only the id hash remains, so a delayed retry cannot recreate the deleted work.
// Codex keeps its own messages, so their receipts are written once it has taken them. A queued one had its receipt as it was queued.
const KEEP_RECEIPT="INSERT INTO agent_submit_receipts(client_hash,send_hash,thread_id,turn_id) VALUES(?,?,?,?) ON CONFLICT(client_hash) DO UPDATE SET thread_id=excluded.thread_id,turn_id=excluded.turn_id";
const RETIRE_RECEIPTS="UPDATE agent_submit_receipts SET send_hash=NULL,thread_id=NULL,turn_id=NULL WHERE thread_id=?";

export class SqliteAgentThreadStore{
  constructor(env=process.env,{keepConnection=false}={}){
    const DatabaseSync=databaseSync();if(!DatabaseSync)throw new Error("node:sqlite is unavailable");
    this.DatabaseSync=DatabaseSync;this.env=env;this.path=join(trebellHome(env),"trebell.sqlite");this.legacyPath=join(trebellHome(env),"agent-threads.json");this.db=null;this.keepConnection=false;
    mkdirSync(dirname(this.path),{recursive:true});
    this.#withDb(db=>{
      db.exec("PRAGMA auto_vacuum=INCREMENTAL; PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;");
      db.exec([
        "CREATE TABLE IF NOT EXISTS agent_store_meta (key TEXT PRIMARY KEY,value TEXT);",
        "CREATE TABLE IF NOT EXISTS agent_threads (id TEXT PRIMARY KEY,runtime TEXT NOT NULL,provider_session_id TEXT,updated_at INTEGER NOT NULL,archived INTEGER NOT NULL DEFAULT 0,search_title TEXT NOT NULL DEFAULT '',payload_json TEXT NOT NULL);",
        "CREATE INDEX IF NOT EXISTS agent_threads_runtime_updated_idx ON agent_threads(runtime,updated_at DESC);",
        "CREATE INDEX IF NOT EXISTS agent_threads_provider_session_idx ON agent_threads(runtime,provider_session_id);",
        "CREATE TABLE IF NOT EXISTS agent_turns (thread_id TEXT NOT NULL,id TEXT NOT NULL,status TEXT,started_at INTEGER,completed_at INTEGER,payload_json TEXT NOT NULL,PRIMARY KEY(thread_id,id),FOREIGN KEY(thread_id) REFERENCES agent_threads(id) ON DELETE CASCADE);",
        "CREATE INDEX IF NOT EXISTS agent_turns_thread_started_idx ON agent_turns(thread_id,started_at ASC);",
        // Turns are read in COALESCE(started_at,0),rowid order. An index on that expression is walked in that order, so sqlite no longer
        // sorts every payload in a temporary B-tree, which spills to a TEMP file once a thread passes about 2 MB of history.
        "CREATE INDEX IF NOT EXISTS agent_turns_thread_order_idx ON agent_turns(thread_id,COALESCE(started_at,0));",
        "CREATE INDEX IF NOT EXISTS agent_turns_status_idx ON agent_turns(status,started_at DESC);",
        "CREATE TABLE IF NOT EXISTS agent_submit_receipts (client_hash TEXT PRIMARY KEY,send_hash TEXT,thread_id TEXT,turn_id TEXT) WITHOUT ROWID;",
        "CREATE INDEX IF NOT EXISTS agent_submit_thread_idx ON agent_submit_receipts(thread_id) WHERE thread_id IS NOT NULL;",
      ].join("\n"));
      const columns=new Set(db.prepare("PRAGMA table_info(agent_threads)").all().map(row=>String(row.name)));
      if(!columns.has("search_title"))db.exec("ALTER TABLE agent_threads ADD COLUMN search_title TEXT NOT NULL DEFAULT ''");
      try{db.exec("CREATE VIRTUAL TABLE IF NOT EXISTS agent_search_fts USING fts5(thread_id UNINDEXED,turn_id UNINDEXED,item_id UNINDEXED,ordinal UNINDEXED,kind UNINDEXED,text,tokenize='trigram')");this.searchMode="fts"}
      catch{db.exec("CREATE TABLE IF NOT EXISTS agent_search_fts(thread_id TEXT NOT NULL,turn_id TEXT NOT NULL,item_id TEXT NOT NULL,ordinal INTEGER NOT NULL,kind TEXT NOT NULL,text TEXT NOT NULL);CREATE INDEX IF NOT EXISTS agent_search_items_thread_idx ON agent_search_fts(thread_id,turn_id,ordinal)");this.searchMode="like"}
    });
    const migration=this.#migrateLegacyOnce();this.#retireLegacy(migration);this.#ensureSearchProjection();
    // Set once the schema's connection has closed, so a kept connection does not inherit its synchronous=NORMAL and every write stays
    // as durable as it is on a connection of its own.
    this.keepConnection=Boolean(keepConnection);
  }
  #open(){const db=new this.DatabaseSync(this.path);db.exec("PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;");return db}
  // A long-lived owner (the GUI server, which closes it on shutdown) keeps one connection instead of opening one per read or write;
  // WAL lets other readers in beside it. An error drops it, and the next call starts on a fresh connection with no transaction open.
  #withDb(fn,{write=false}={}){
    const kept=this.keepConnection,db=kept?(this.db||=this.#open()):this.#open();
    if(write)db.exec("BEGIN IMMEDIATE");
    try{const value=fn(db);if(write)db.exec("COMMIT");return value}
    catch(error){if(write)try{db.exec("ROLLBACK")}catch{}if(kept)this.#drop();throw error}
    finally{if(!kept)db.close()}
  }
  #drop(){const db=this.db;this.db=null;try{db?.close()}catch{}}
  // After close, each call opens and closes its own connection again, so a late write still lands and no file stays open.
  close(){this.keepConnection=false;this.#drop()}
  // Each write returns the row as it bound it, which is the row a later read gives back.
  #writeThreadMeta(db,thread){
    const payload={...thread};delete payload.turns;
    const row={id:String(thread.id),runtime:String(thread.runtime||"external"),provider_session_id:String(thread.providerSessionId||""),updated_at:Number(thread.updatedAt)||0,archived:thread.archived?1:0,payload_json:JSON.stringify(payload)};
    db.prepare("INSERT INTO agent_threads(id,runtime,provider_session_id,updated_at,archived,search_title,payload_json) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET runtime=excluded.runtime,provider_session_id=excluded.provider_session_id,updated_at=excluded.updated_at,archived=excluded.archived,search_title=excluded.search_title,payload_json=excluded.payload_json")
      .run(row.id,row.runtime,row.provider_session_id,row.updated_at,row.archived,String(thread.name||thread.preview||""),row.payload_json);
    return row;
  }
  // searchUnchanged: the caller knows the turn's user messages and its last agent message are as they were (a tool's update), so
  // its search rows stand.
  #writeTurn(db,threadId,turn,{searchUnchanged=false}={}){
    const row={id:String(turn.id),started_at:Number(turn.startedAt)||null,payload_json:JSON.stringify(turn)};
    db.prepare("INSERT INTO agent_turns(thread_id,id,status,started_at,completed_at,payload_json) VALUES(?,?,?,?,?,?) ON CONFLICT(thread_id,id) DO UPDATE SET status=excluded.status,started_at=excluded.started_at,completed_at=excluded.completed_at,payload_json=excluded.payload_json")
      .run(String(threadId),row.id,turn.status==null?null:String(turn.status),row.started_at,Number(turn.completedAt)||null,row.payload_json);
    if(searchUnchanged)return row;
    db.prepare("DELETE FROM agent_search_fts WHERE thread_id=? AND turn_id=?").run(String(threadId),String(turn.id));
    const insert=db.prepare("INSERT INTO agent_search_fts(thread_id,turn_id,item_id,ordinal,kind,text) VALUES(?,?,?,?,?,?)");
    for(const item of searchItems(turn))insert.run(String(threadId),String(turn.id),item.itemId,item.ordinal,item.kind,item.text);
    return row;
  }
  #migrateLegacyOnce(){
    return this.#withDb(db=>{
      const existing=db.prepare("SELECT value FROM agent_store_meta WHERE key='legacy_agent_threads_imported'").get();
      if(existing)return parse(existing.value,{at:Date.now(),count:0});
      let threads=[];try{const parsed=JSON.parse(readFileSync(this.legacyPath,"utf8"));threads=Array.isArray(parsed?.threads)?parsed.threads:[]}catch{}
      for(const rawThread of threads){
        const thread=redactSecretValue(rawThread,{environment:this.env,maxDepth:20,maxArray:10000,maxFields:5000});
        if(!thread?.id)continue;this.#writeThreadMeta(db,thread);
        for(const turn of Array.isArray(thread.turns)?thread.turns:[])if(turn?.id)this.#writeTurn(db,thread.id,turn);
      }
      const result={at:Date.now(),count:threads.length};db.prepare("INSERT INTO agent_store_meta(key,value) VALUES('legacy_agent_threads_imported',?)").run(JSON.stringify(result));return result;
    },{write:true});
  }
  #ensureSearchProjection(){
    this.#withDb(db=>{
      if(db.prepare("SELECT value FROM agent_store_meta WHERE key='agent_search_projection_v1'").get())return;
      const threadRows=db.prepare("SELECT id,payload_json FROM agent_threads").all();
      const updateTitle=db.prepare("UPDATE agent_threads SET search_title=? WHERE id=?");
      for(const row of threadRows){const thread=parse(row.payload_json,{})||{};updateTitle.run(String(thread.name||thread.preview||""),String(row.id))}
      db.prepare("DELETE FROM agent_search_fts").run();
      const turns=db.prepare("SELECT thread_id,payload_json FROM agent_turns ORDER BY rowid ASC").all();
      const insert=db.prepare("INSERT INTO agent_search_fts(thread_id,turn_id,item_id,ordinal,kind,text) VALUES(?,?,?,?,?,?)");
      for(const row of turns){const turn=parse(row.payload_json,null);if(!turn?.id)continue;for(const item of searchItems(turn))insert.run(String(row.thread_id),String(turn.id),item.itemId,item.ordinal,item.kind,item.text)}
      db.prepare("INSERT INTO agent_store_meta(key,value) VALUES('agent_search_projection_v1',?)").run(JSON.stringify({at:Date.now(),threads:threadRows.length,turns:turns.length,mode:this.searchMode}));
    },{write:true});
  }
  #retireLegacy(migration={}){
    let parsed;try{parsed=JSON.parse(readFileSync(this.legacyPath,"utf8"))}catch{return}
    if(!Array.isArray(parsed?.threads))return;
    const tmp=this.legacyPath+".tmp";
    try{writeFileSync(tmp,JSON.stringify({version:2,migratedTo:"trebell.sqlite",migratedAt:Number(migration.at)||Date.now(),importedThreads:Number(migration.count)||0},null,2),{encoding:"utf8",mode:0o600});renameSync(tmp,this.legacyPath)}catch{}
  }
  #turnRows(db,threadId){
    return db.prepare("SELECT id,started_at,payload_json FROM agent_turns WHERE thread_id=? ORDER BY COALESCE(started_at,0) ASC,rowid ASC").all(String(threadId));
  }
  #turnsForDb(db,threadId){return this.#turnRows(db,threadId).map(turnFromRow).filter(Boolean)}
  list(runtime=null){
    return this.#withDb(db=>{
      const rows=runtime?db.prepare("SELECT * FROM agent_threads WHERE runtime=? ORDER BY updated_at DESC").all(String(runtime)):db.prepare("SELECT * FROM agent_threads ORDER BY updated_at DESC").all();
      return rows.map(row=>threadFromRow(row,this.#turnsForDb(db,row.id)));
    });
  }
  listMetadata(runtime=null){
    return this.#withDb(db=>{
      const rows=runtime?db.prepare("SELECT * FROM agent_threads WHERE runtime=? ORDER BY updated_at DESC").all(String(runtime)):db.prepare("SELECT * FROM agent_threads ORDER BY updated_at DESC").all();
      return rows.map(row=>threadFromRow(row,[]));
    });
  }
  // The first message of each thread saved with no title (search_title holds a thread's name, else its title).
  untitledFirstMessages(){
    return this.#withDb(db=>{
      const turns=db.prepare("SELECT payload_json FROM agent_turns WHERE thread_id=? ORDER BY COALESCE(started_at,0) ASC,rowid ASC LIMIT 5"),out=[];
      for(const row of db.prepare("SELECT id FROM agent_threads WHERE search_title=''").all()){
        for(const turnRow of turns.all(String(row.id))){
          const message=(turnFromRow(turnRow)?.items||[]).find(item=>item?.type==="userMessage"),text=message?visibleSearchText(message).trim():"";
          if(text){out.push({id:String(row.id),text});break}
        }
      }
      return out;
    });
  }
  activeThreadIds(){
    return this.#withDb(db=>db.prepare("SELECT DISTINCT thread_id FROM agent_turns WHERE lower(COALESCE(status,'')) IN ('inprogress','running','starting')").all().map(row=>String(row.thread_id)));
  }
  searchCandidates({runtime=null,term="",archived=false}={}){
    const needle=String(term||"").trim();if(!needle)return [];
    return this.#withDb(db=>{
      const matched=new Map(),like="%"+needle.replaceAll("\\","\\\\").replaceAll("%","\\%").replaceAll("_","\\_")+"%";
      let rows=[];
      if(this.searchMode==="fts"&&[...needle].length>=3){
        const query='"'+needle.replaceAll('"','""')+'"';
        try{rows=db.prepare("SELECT s.thread_id,s.turn_id,s.item_id,s.ordinal,s.kind,s.text,t.started_at FROM agent_search_fts s JOIN agent_turns t ON t.thread_id=s.thread_id AND t.id=s.turn_id WHERE agent_search_fts MATCH ? ORDER BY COALESCE(t.started_at,0) ASC,CAST(s.ordinal AS INTEGER) ASC").all(query)}catch{rows=[]}
      }
      if(!rows.length)rows=db.prepare("SELECT s.thread_id,s.turn_id,s.item_id,s.ordinal,s.kind,s.text,t.started_at FROM agent_search_fts s JOIN agent_turns t ON t.thread_id=s.thread_id AND t.id=s.turn_id WHERE s.text LIKE ? ESCAPE '\\' ORDER BY COALESCE(t.started_at,0) ASC,CAST(s.ordinal AS INTEGER) ASC").all(like);
      for(const row of rows)if(!matched.has(String(row.thread_id)))matched.set(String(row.thread_id),row);
      const threadRows=runtime?db.prepare("SELECT * FROM agent_threads WHERE runtime=? AND archived=? ORDER BY updated_at DESC").all(String(runtime),archived?1:0):db.prepare("SELECT * FROM agent_threads WHERE archived=? ORDER BY updated_at DESC").all(archived?1:0);
      const lower=needle.toLowerCase(),out=[];
      for(const row of threadRows){
        const titleMatch=String(row.search_title||"").toLowerCase().includes(lower),match=matched.get(String(row.id));if(!titleMatch&&!match)continue;
        const turns=!titleMatch&&match?[{id:String(match.turn_id),items:[match.kind==="agentMessage"?{type:"agentMessage",id:String(match.item_id),text:String(match.text||"")}:{type:"userMessage",id:String(match.item_id),content:[{type:"text",text:String(match.text||"")}]}]}]:[];
        out.push(threadFromRow(row,turns));
      }
      return out;
    });
  }
  // Recovery needs the original send's checks. A copied turn in a fork does not inherit the source's receipt.
  hasSubmittedTurn(threadId,turnId){
    return this.#withDb(db=>Boolean(db.prepare("SELECT 1 FROM agent_submit_receipts WHERE thread_id=? AND turn_id=? LIMIT 1").get(threadId,turnId)));
  }
  // A fresh submit reads just its key. A lost assignment also checks the one recorded turn, not the rest of
  // the thread, its later messages or another thread that copied the same turn.
  keepSubmitReceipt({clientHash,sendHash},threadId,turnId){this.#withDb(db=>db.prepare(KEEP_RECEIPT).run(clientHash,sendHash,String(threadId),String(turnId)))}
  submitReceipt(clientHash,openingClientId){
    return this.#withDb(db=>{
      const receipt=db.prepare("SELECT send_hash AS sendHash,thread_id AS threadId,turn_id AS turnId FROM agent_submit_receipts WHERE client_hash=?").get(clientHash);
      if(!openingClientId||!receipt?.turnId)return receipt;
      const turn=turnFromRow(db.prepare("SELECT t.payload_json FROM agent_turns t JOIN agent_threads h ON h.id=t.thread_id WHERE t.thread_id=? AND t.id=? AND h.runtime='native'").get(receipt.threadId,receipt.turnId));
      // The receipt key and send hash distinguish raw ids even when both messages show the same redaction.
      const storedId=redactSecretText(openingClientId,{environment:this.env});
      if(turn?.id!==receipt.turnId||!turn.items?.some(item=>item?.type==="userMessage"&&item.id===`user-${turn.id}`&&item.clientId===storedId))receipt.turnId=null;
      return receipt;
    });
  }
  get(id){return this.read(id)?.thread??null}
  // A thread as get() gives it, with each turn's id, its place in the turn order (COALESCE(started_at,0), then rowid) and the size
  // of its stored JSON, and whether every turn parsed (one that does not is left out of the thread).
  read(id){
    return this.#withDb(db=>{
      const row=db.prepare("SELECT * FROM agent_threads WHERE id=?").get(String(id));if(!row)return null;
      const turns=[],order=[];let complete=true;
      for(const turnRow of this.#turnRows(db,row.id)){
        const turn=turnFromRow(turnRow);if(!turn){complete=false;continue}
        turns.push(turn);order.push({id:String(turnRow.id),key:turnRow.started_at??0,chars:String(turnRow.payload_json).length});
      }
      return {thread:threadFromRow(row,turns),order,metaChars:String(row.payload_json??"").length,complete};
    });
  }
  // The id and status of a thread's last turn row in read()'s order (both null for a thread with no turns), or null for no such thread:
  // the row's own columns, written with its payload, so no payload is read or parsed.
  lastTurn(threadId){
    return this.#withDb(db=>{
      if(!db.prepare("SELECT 1 FROM agent_threads WHERE id=?").get(String(threadId)))return null;
      const row=db.prepare("SELECT id,status FROM agent_turns WHERE thread_id=? ORDER BY COALESCE(started_at,0) DESC,rowid DESC LIMIT 1").get(String(threadId));
      return {id:row?String(row.id):null,status:row?.status??null};
    });
  }
  // How the last turn of each named thread ended, for the thread feed (docs/ui-spec/15-wire.md WIRE-FEED-03): {id, status, endedAtMs,
  // error}, endedAtMs its stored end in whole seconds (null while it runs) and error a failed turn's message. A thread with no turn, or none
  // stored, is left out. Only a failed turn's stored JSON is read, for its message: the others are the row's columns alone.
  lastTurnEnds(threadIds=[]){
    const ids=[...new Set((threadIds||[]).map(String))];if(!ids.length)return new Map();
    return this.#withDb(db=>{
      const last=db.prepare(`SELECT ${TURN_END_COLUMNS} FROM agent_turns WHERE thread_id=? ORDER BY COALESCE(started_at,0) DESC,rowid DESC LIMIT 1`);
      const ends=new Map();
      for(const id of ids){const row=last.get(id);if(row)ends.set(id,turnEndOf(row))}
      return ends;
    });
  }
  // How the turn just before turnId in read()'s order ended, as lastTurnEnds gives a thread's last turn, or null when turnId is the thread's
  // first turn or one the store does not have: the turn a thread's record shows once the turns after it only answered progress (the thread
  // feed's progress wakes).
  turnEndBefore(threadId,turnId){
    return this.#withDb(db=>{
      const row=db.prepare(`SELECT ${TURN_END_COLUMNS} FROM agent_turns WHERE thread_id=? AND (COALESCE(started_at,0),rowid)<(SELECT COALESCE(started_at,0),rowid FROM agent_turns WHERE thread_id=? AND id=?) ORDER BY COALESCE(started_at,0) DESC,rowid DESC LIMIT 1`).get(String(threadId),String(threadId),String(turnId));
      return row?turnEndOf(row):null;
    });
  }
  // When a turn ended to the millisecond: its start in milliseconds and its duration, as the turn's end stored them, or null for a turn
  // that does not hold both (one stored before turns kept their start in milliseconds).
  turnEndMs(threadId,turnId){
    return this.#withDb(db=>{
      const row=db.prepare("SELECT CASE WHEN json_valid(payload_json) THEN json_extract(payload_json,'$.startedAtMs') END AS started,CASE WHEN json_valid(payload_json) THEN json_extract(payload_json,'$.durationMs') END AS duration FROM agent_turns WHERE thread_id=? AND id=?").get(String(threadId),String(turnId));
      const started=Number(row?.started),duration=Number(row?.duration);
      return row&&row.started!=null&&row.duration!=null&&Number.isFinite(started)&&started>0&&Number.isFinite(duration)&&duration>=0?started+duration:null;
    });
  }
  findProviderSession(runtime,providerSessionId){
    return this.#withDb(db=>{
      const row=db.prepare("SELECT * FROM agent_threads WHERE runtime=? AND provider_session_id=? ORDER BY updated_at DESC LIMIT 1").get(String(runtime),String(providerSessionId));
      return row?threadFromRow(row,this.#turnsForDb(db,row.id)):null;
    });
  }
  putThread(thread,{replaceTurns=false}={}){
    return this.#withDb(db=>{
      const row=this.#writeThreadMeta(db,thread);
      if(replaceTurns){
        db.prepare("DELETE FROM agent_search_fts WHERE thread_id=?").run(String(thread.id));
        const removed=db.prepare("DELETE FROM agent_turns WHERE thread_id=?").run(String(thread.id));
        for(const turn of Array.isArray(thread.turns)?thread.turns:[])if(turn?.id)this.#writeTurn(db,thread.id,turn);
        // A restart replaces even the turns it keeps. Retire only the ones actually removed, after the replacement.
        if(removed.changes)db.prepare(RETIRE_RECEIPTS+" AND turn_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM agent_turns t WHERE t.thread_id=agent_submit_receipts.thread_id AND t.id=agent_submit_receipts.turn_id)").run(String(thread.id));
      }
      return row;
    },{write:true});
  }
  putThreadAndTurn(thread,turn,{searchUnchanged=false,submitReceipt=null}={}){
    return this.#withDb(db=>{
      const written={thread:this.#writeThreadMeta(db,thread),turn:this.#writeTurn(db,thread.id,turn,{searchUnchanged})};
      if(submitReceipt)writeSubmitReceipt(db,submitReceipt,thread.id,turn.id);
      return written;
    },{write:true});
  }
  delete(id){return this.#withDb(db=>{
    db.prepare(RETIRE_RECEIPTS).run(String(id));
    db.prepare("DELETE FROM agent_search_fts WHERE thread_id=?").run(String(id));
    return Number(db.prepare("DELETE FROM agent_threads WHERE id=?").run(String(id))?.changes)||0;
  },{write:true})>0}
}

export function sqliteAgentThreadStoreAvailable(){return Boolean(databaseSync())}
