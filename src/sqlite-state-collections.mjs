import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { dirname,join } from "node:path";
import { trebellHome } from "./paths.mjs";
import { writeSubmitReceipt } from "./sqlite-agent-thread-store.mjs";
import { boundedText, compactThreadSnapshot } from "./thread-snapshot.mjs";
import { isSplit, tokensByKind } from "./turn-cost.mjs";

const require=createRequire(import.meta.url);
// usage: how many of its records one answer holds at most. Every record itself is kept (USAGE-HISTORY-01). A Trebell Code from before that keeps
// the newest so many.
const LIMITS=Object.freeze({checkpoints:200,usage:5000,verification:1000,knowledge:5000});
// The file checkpoints Trebell keeps: the newest ones, across every thread. Settings' Storage cleanup card names this number, and a
// checkpoint taken out past it has its ref deleted too (CheckpointService), as it can no longer be restored.
export const CHECKPOINTS_KEPT=LIMITS.checkpoints;

function databaseSync(){try{return require("node:sqlite").DatabaseSync}catch{return null}}
function payload(row){if(!row)return null;try{return JSON.parse(row.payload_json||"null")}catch{return null}}
function normalizedEnvironment(value){const text=String(value??"").trim();return text||null}
function catalogCursor(updatedAt,threadId){return Buffer.from(JSON.stringify([Number(updatedAt)||0,String(threadId||"")]),"utf8").toString("base64url")}
function parseCatalogCursor(value){
  if(!value)return null;
  try{
    const [updatedAt,threadId]=JSON.parse(Buffer.from(String(value),"base64url").toString("utf8"));
    const at=Number(updatedAt),id=String(threadId||"");return Number.isFinite(at)&&id?{updatedAt:at,threadId:id}:null;
  }catch{return null}
}
function compactPullRequest(value){
  if(!value||typeof value!=="object")return null;
  const identity=value.identity&&typeof value.identity==="object"?{
    provider:boundedText(value.identity.provider,80),host:boundedText(value.identity.host,300),repository:boundedText(value.identity.repository,500),
    number:Number.isFinite(Number(value.identity.number))?Number(value.identity.number):null,
  }:null;
  const snapshot=value.snapshot&&typeof value.snapshot==="object"?{title:boundedText(value.snapshot.title,500),state:boundedText(value.snapshot.state,80),url:boundedText(value.snapshot.url,2000)}:null;
  return {
    ...(identity?{identity}:{}),number:Number.isFinite(Number(value.number))?Number(value.number):identity?.number??null,
    title:boundedText(value.title,500),state:boundedText(value.state,80),url:boundedText(value.url,2000),
    headRefName:boundedText(value.headRefName,300),baseRefName:boundedText(value.baseRefName,300),...(snapshot?{snapshot}:{}),
  };
}
function compactDelegation(value){
  if(!value||typeof value!=="object")return null;
  return {id:boundedText(value.id,500),parentThreadId:boundedText(value.parentThreadId,500),label:boundedText(value.label,300),task:boundedText(value.task,1000),role:boundedText(value.role,100),status:boundedText(value.status,100),model:boundedText(value.model,500),permissions:boundedText(value.permissions,100),permission:boundedText(value.permission,100),isolation:boundedText(value.isolation,100),branch:boundedText(value.branch,500),ownership:Array.isArray(value.ownership)?value.ownership.slice(0,50).map(item=>String(item).slice(0,500)):[]};
}
export function threadMetaCatalogProjection(item={}){
  if(!item||typeof item!=="object")return {};
  const linked=Array.isArray(item.linkedPullRequests)?item.linkedPullRequests.slice(0,20).map(compactPullRequest).filter(Boolean):[];
  const attachments=Array.isArray(item.attachments)?item.attachments.filter(entry=>entry?.attachmentType==="pull_request").slice(0,20).map(entry=>({attachmentType:"pull_request",identityKey:boundedText(entry.identityKey,1000),payload:compactPullRequest(entry.payload)})).filter(entry=>entry.payload):[];
  const delegation=compactDelegation(item.delegation),snapshot=compactThreadSnapshot(item.threadSnapshot),branchPullRequest=compactPullRequest(item.branchPullRequest);
  return {__catalogOnly:true,runtime:boundedText(item.runtime,80),runtimeInstanceId:boundedText(item.runtimeInstanceId,500),provider:boundedText(item.provider,200),model:boundedText(item.model,500),cwd:boundedText(item.cwd,4000),environmentId:boundedText(item.environmentId,500),branch:boundedText(item.branch,500),parentThreadId:boundedText(item.parentThreadId,500),projectless:Boolean(item.projectless),ephemeral:Boolean(item.ephemeral),catalogHidden:Boolean(item.catalogHidden),snoozedUntil:Number(item.snoozedUntil)||null,archived:Boolean(item.archived),deletedAt:Number(item.deletedAt)||null,pinned:Boolean(item.pinned),sectionName:boundedText(item.sectionName,300),updatedAt:Number(item.updatedAt)||0,lastOpenedAt:Number(item.lastOpenedAt)||0,createdAt:Number(item.createdAt)||0,...(snapshot?{threadSnapshot:snapshot}:{}),...(delegation?{delegation}:{}),...(linked.length?{linkedPullRequests:linked}:{}),...(attachments.length?{attachments}:{}),...(branchPullRequest?{branchPullRequest}:{}),};
}

const PART_COLUMNS=Object.freeze(["record_id","part","at","kind","runtime","profile","provider","model","environment_id","thread_id","turn_id","speed","over_tokens","billed","split","outside","new_input","storing","stored","output","thinking","whole","cost_usd"]);
// A record as the sums read it: a row for each of its parts, with its tokens by kind whichever way its harness counts them. A turn that came with
// one number has it in whole, and nothing by kind. The cost its harness named stands at the first part.
export function usagePartRows(record){
  const native=record.runtime==="native",split=isSplit(record),named=record.cost?.currency==="USD"&&Number.isFinite(Number(record.cost.amount))?Number(record.cost.amount):null;
  const parts=split&&record.parts?.length?record.parts:[{speed:null,over:0,usage:record.usage}];
  return parts.map(({speed,over,usage},part)=>{
    const tokens=split?tokensByKind(usage,record.runtime):tokensByKind(null),whole=split?0:Math.max(0,Number(record.usage?.totalTokens)||0);
    return {record_id:String(record.id),part,at:Number(record.at)||Date.now(),kind:record.kind||(String(record.turnId??"").startsWith("compaction:")?"compaction":"turn"),
      runtime:String(record.runtime||"unknown"),profile:record.profile||(native?null:record.provider)||null,provider:native?record.provider||null:null,model:record.model||null,
      environment_id:normalizedEnvironment(record.environmentId),thread_id:record.threadId||null,turn_id:record.turnId||null,speed:speed||null,over_tokens:Number(over)||0,billed:record.billed||null,split:split?1:0,outside:0,
      new_input:tokens.newInput,storing:tokens.storing,stored:tokens.stored,output:tokens.output,thinking:tokens.thinking,whole,cost_usd:named===null?null:part===0?named:0};
  });
}

export class SqliteStateCollections{
  constructor(env=process.env,{keepConnection=false}={}){
    const DatabaseSync=databaseSync();if(!DatabaseSync)throw new Error("node:sqlite is unavailable");
    this.DatabaseSync=DatabaseSync;this.path=join(trebellHome(env),"trebell.sqlite");mkdirSync(dirname(this.path),{recursive:true});this.db=null;this.keepConnection=false;
    this.#withDb(db=>{
      db.exec("PRAGMA auto_vacuum=INCREMENTAL; PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;");
      db.exec(`
        CREATE TABLE IF NOT EXISTS state_thread_meta (
          thread_id TEXT PRIMARY KEY, runtime TEXT, environment_id TEXT, updated_at INTEGER NOT NULL, catalog_json TEXT NOT NULL DEFAULT '{}', payload_json TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS state_thread_meta_updated_idx ON state_thread_meta(updated_at DESC);
        CREATE INDEX IF NOT EXISTS state_thread_meta_catalog_page_idx ON state_thread_meta(updated_at DESC,thread_id DESC);
        CREATE INDEX IF NOT EXISTS state_thread_meta_runtime_idx ON state_thread_meta(runtime,updated_at DESC);
        CREATE INDEX IF NOT EXISTS state_thread_meta_environment_idx ON state_thread_meta(environment_id,updated_at DESC);
        CREATE TABLE IF NOT EXISTS state_checkpoints (
          id TEXT PRIMARY KEY, thread_id TEXT, created_at INTEGER NOT NULL, payload_json TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS state_checkpoints_thread_idx ON state_checkpoints(thread_id,created_at DESC);
        CREATE TABLE IF NOT EXISTS state_usage (
          id TEXT PRIMARY KEY, runtime TEXT, provider TEXT, model TEXT, environment_id TEXT, thread_id TEXT, turn_id TEXT,
          at INTEGER NOT NULL, payload_json TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS state_usage_at_idx ON state_usage(at DESC);
        CREATE INDEX IF NOT EXISTS state_usage_thread_idx ON state_usage(thread_id,at DESC);
        CREATE INDEX IF NOT EXISTS state_usage_environment_idx ON state_usage(environment_id,at DESC);
        CREATE TABLE IF NOT EXISTS state_usage_parts (
          record_id TEXT NOT NULL, part INTEGER NOT NULL, at INTEGER NOT NULL, kind TEXT NOT NULL, runtime TEXT NOT NULL, profile TEXT, provider TEXT, model TEXT,
          environment_id TEXT, thread_id TEXT, turn_id TEXT, speed TEXT, over_tokens INTEGER NOT NULL, billed TEXT, split INTEGER NOT NULL, outside INTEGER NOT NULL DEFAULT 0,
          new_input INTEGER NOT NULL, storing INTEGER NOT NULL, stored INTEGER NOT NULL, output INTEGER NOT NULL, thinking INTEGER NOT NULL, whole INTEGER NOT NULL, cost_usd REAL,
          PRIMARY KEY(record_id,part)
        ) WITHOUT ROWID;
        CREATE INDEX IF NOT EXISTS state_usage_parts_at_idx ON state_usage_parts(at);
        CREATE INDEX IF NOT EXISTS state_usage_parts_thread_idx ON state_usage_parts(thread_id);
        CREATE INDEX IF NOT EXISTS state_usage_parts_record_idx ON state_usage_parts(at) WHERE part=0 AND outside=0;
        CREATE TABLE IF NOT EXISTS state_usage_goals (id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, at INTEGER NOT NULL, payload_json TEXT NOT NULL);
        CREATE INDEX IF NOT EXISTS state_usage_goals_thread_idx ON state_usage_goals(thread_id);
        CREATE TABLE IF NOT EXISTS state_notes (key TEXT PRIMARY KEY, value TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS state_verification (
          id TEXT PRIMARY KEY, environment_id TEXT, project_path TEXT, thread_id TEXT, turn_id TEXT, status TEXT, risk TEXT,
          created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, payload_json TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS state_verification_thread_idx ON state_verification(thread_id,updated_at DESC);
        CREATE INDEX IF NOT EXISTS state_verification_project_idx ON state_verification(project_path,environment_id,updated_at DESC);
        CREATE TABLE IF NOT EXISTS state_knowledge (
          id TEXT PRIMARY KEY, project_path TEXT NOT NULL, environment_id TEXT, status TEXT, category TEXT,
          updated_at INTEGER NOT NULL, payload_json TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS state_knowledge_project_idx ON state_knowledge(project_path,environment_id,status,updated_at DESC);
      `);
      const threadColumns=new Set(db.prepare("PRAGMA table_info(state_thread_meta)").all().map(row=>String(row.name)));
      if(!threadColumns.has("catalog_json"))db.exec("ALTER TABLE state_thread_meta ADD COLUMN catalog_json TEXT NOT NULL DEFAULT '{}'");
      const stale=db.prepare("SELECT thread_id,payload_json FROM state_thread_meta WHERE catalog_json IS NULL OR catalog_json='{}'").all();
      if(stale.length){
        const update=db.prepare("UPDATE state_thread_meta SET catalog_json=? WHERE thread_id=?");
        for(const row of stale){let item={};try{item=JSON.parse(row.payload_json||"{}")}catch{}update.run(JSON.stringify(threadMetaCatalogProjection(item)),String(row.thread_id))}
      }
    });
    if(this.#withDb(db=>this.#partsBehind(db)))this.#withDb(db=>this.#fillParts(db),{write:true});
    // Set once the schema's connection has closed, so a kept connection does not inherit its synchronous=NORMAL and every write stays
    // as durable as it is on a connection of its own.
    this.keepConnection=Boolean(keepConnection);
  }
  #open(){const db=new this.DatabaseSync(this.path);db.exec("PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;");return db}
  // Opening a connection costs 1-2 ms, more than most of the reads it serves, so a long-lived owner (the GUI server, which closes it
  // on shutdown) keeps one. An error drops it, and the next call starts on a fresh connection with no transaction left open.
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
  #prune(db,table,orderColumn,limit){db.prepare(`DELETE FROM ${table} WHERE id IN (SELECT id FROM ${table} ORDER BY ${orderColumn} DESC LIMIT -1 OFFSET ?)` ).run(limit)}
  // The checkpoints past the newest CHECKPOINTS_KEPT, taken out as #prune takes rows out, and answered, so their refs can go too.
  #pruneCheckpoints(db){
    const past=db.prepare("SELECT id,payload_json FROM state_checkpoints ORDER BY created_at DESC LIMIT -1 OFFSET ?").all(LIMITS.checkpoints);
    const remove=db.prepare("DELETE FROM state_checkpoints WHERE id=?");for(const row of past)remove.run(String(row.id));
    return past.map(payload).filter(Boolean);
  }
  importLegacy({threadMeta={},checkpoints=[],usageRecords=[],verificationRecords=[],repositoryKnowledge=[]}={}){
    const threadEntries=threadMeta&&typeof threadMeta==="object"&&!Array.isArray(threadMeta)?Object.entries(threadMeta):[];
    if(!threadEntries.length&&![checkpoints,usageRecords,verificationRecords,repositoryKnowledge].some(items=>Array.isArray(items)&&items.length))return false;
    this.#withDb(db=>{
      const thread=db.prepare("INSERT OR IGNORE INTO state_thread_meta(thread_id,runtime,environment_id,updated_at,catalog_json,payload_json) VALUES(?,?,?,?,?,?)");
      for(const [threadId,item] of threadEntries)if(threadId&&item&&typeof item==="object")thread.run(String(threadId),item.runtime||null,normalizedEnvironment(item.environmentId),Number(item.updatedAt)||Date.now(),JSON.stringify(threadMetaCatalogProjection(item)),JSON.stringify(item));
      const checkpoint=db.prepare("INSERT OR IGNORE INTO state_checkpoints(id,thread_id,created_at,payload_json) VALUES(?,?,?,?)");
      for(const item of checkpoints||[])if(item?.id)checkpoint.run(String(item.id),item.threadId?String(item.threadId):null,Number(item.createdAt)||Date.now(),JSON.stringify(item));
      const usage=db.prepare("INSERT OR IGNORE INTO state_usage(id,runtime,provider,model,environment_id,thread_id,turn_id,at,payload_json) VALUES(?,?,?,?,?,?,?,?,?)");
      for(const item of usageRecords||[])if(item?.id)usage.run(String(item.id),item.runtime||null,item.provider||null,item.model||null,normalizedEnvironment(item.environmentId),item.threadId||null,item.turnId||null,Number(item.at)||Date.now(),JSON.stringify(item));
      const verification=db.prepare("INSERT OR IGNORE INTO state_verification(id,environment_id,project_path,thread_id,turn_id,status,risk,created_at,updated_at,payload_json) VALUES(?,?,?,?,?,?,?,?,?,?)");
      for(const item of verificationRecords||[])if(item?.id)verification.run(String(item.id),normalizedEnvironment(item.environmentId),item.projectPath||null,item.threadId||null,item.turnId||null,item.status||null,item.risk||null,Number(item.createdAt)||Date.now(),Number(item.updatedAt)||Number(item.createdAt)||Date.now(),JSON.stringify(item));
      const knowledge=db.prepare("INSERT OR IGNORE INTO state_knowledge(id,project_path,environment_id,status,category,updated_at,payload_json) VALUES(?,?,?,?,?,?,?)");
      for(const item of repositoryKnowledge||[])if(item?.id&&item?.projectPath)knowledge.run(String(item.id),String(item.projectPath),normalizedEnvironment(item.environmentId),item.status||null,item.category||null,Number(item.updatedAt)||Date.now(),JSON.stringify(item));
      this.#fillParts(db);
      this.#prune(db,"state_checkpoints","created_at",LIMITS.checkpoints);this.#prune(db,"state_verification","updated_at",LIMITS.verification);this.#prune(db,"state_knowledge","updated_at",LIMITS.knowledge);
    },{write:true});return true;
  }
  threadMeta(threadId){return this.#withDb(db=>payload(db.prepare("SELECT payload_json FROM state_thread_meta WHERE thread_id=?").get(String(threadId))))}
  threadMetaText(threadId){return this.#withDb(db=>db.prepare("SELECT payload_json FROM state_thread_meta WHERE thread_id=?").get(String(threadId))?.payload_json??null)}
  putThreadMeta(threadId,item,payloadJson=JSON.stringify(item||{}),submitReceipt=null){
    return this.#withDb(db=>{
      db.prepare("INSERT INTO state_thread_meta(thread_id,runtime,environment_id,updated_at,catalog_json,payload_json) VALUES(?,?,?,?,?,?) ON CONFLICT(thread_id) DO UPDATE SET runtime=excluded.runtime,environment_id=excluded.environment_id,updated_at=excluded.updated_at,catalog_json=excluded.catalog_json,payload_json=excluded.payload_json").run(String(threadId),item?.runtime||null,normalizedEnvironment(item?.environmentId),Number(item?.updatedAt)||Date.now(),JSON.stringify(threadMetaCatalogProjection(item||{})),payloadJson);
      // A queued follow-up claims its id here, not when it eventually starts. The queue row itself stays unchanged.
      if(submitReceipt)writeSubmitReceipt(db,submitReceipt,threadId);
      return item;
    },{write:true});
  }
  removeThreadMeta(threadId){return this.#withDb(db=>Number(db.prepare("DELETE FROM state_thread_meta WHERE thread_id=?").run(String(threadId))?.changes)||0,{write:true})>0}
  threadMetaMap(){return this.#withDb(db=>Object.fromEntries(db.prepare("SELECT thread_id,payload_json FROM state_thread_meta ORDER BY updated_at DESC").all().map(row=>[String(row.thread_id),payload(row)||{}])))}
  threadMetaCatalogMap(){return this.#withDb(db=>Object.fromEntries(db.prepare("SELECT thread_id,catalog_json FROM state_thread_meta ORDER BY updated_at DESC").all().map(row=>{let item={};try{item=JSON.parse(row.catalog_json||"{}")}catch{}return [String(row.thread_id),item]})))}
  threadMetaCatalogPage({limit=100,cursor=null}={}){
    const capped=Math.max(1,Math.min(1000,Number(limit)||100)),decoded=parseCatalogCursor(cursor);
    return this.#withDb(db=>{
      const rows=decoded
        ?db.prepare("SELECT thread_id,updated_at,catalog_json FROM state_thread_meta WHERE updated_at < ? OR (updated_at = ? AND thread_id < ?) ORDER BY updated_at DESC,thread_id DESC LIMIT ?").all(decoded.updatedAt,decoded.updatedAt,decoded.threadId,capped+1)
        :db.prepare("SELECT thread_id,updated_at,catalog_json FROM state_thread_meta ORDER BY updated_at DESC,thread_id DESC LIMIT ?").all(capped+1);
      const page=rows.slice(0,capped),threadMeta={};
      for(const row of page){let item={};try{item=JSON.parse(row.catalog_json||"{}")}catch{}threadMeta[String(row.thread_id)]=item}
      return {threadMeta,nextCursor:rows.length>capped&&page.length?catalogCursor(page.at(-1).updated_at,page.at(-1).thread_id):null};
    });
  }
  checkpoint(id){return this.#withDb(db=>payload(db.prepare("SELECT payload_json FROM state_checkpoints WHERE id=?").get(String(id))))}
  // dropped: an array that gets the checkpoints this put took out past CHECKPOINTS_KEPT.
  putCheckpoint(item,dropped=null){return this.#withDb(db=>{db.prepare("INSERT INTO state_checkpoints(id,thread_id,created_at,payload_json) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET thread_id=excluded.thread_id,created_at=excluded.created_at,payload_json=excluded.payload_json").run(String(item.id),item.threadId?String(item.threadId):null,Number(item.createdAt)||Date.now(),JSON.stringify(item));const past=this.#pruneCheckpoints(db);if(dropped)dropped.push(...past);return item},{write:true})}
  // A deleted thread's checkpoints, taken out and answered.
  removeThreadCheckpoints(threadId){return this.#withDb(db=>{const rows=db.prepare("SELECT payload_json FROM state_checkpoints WHERE thread_id=?").all(String(threadId));if(rows.length)db.prepare("DELETE FROM state_checkpoints WHERE thread_id=?").run(String(threadId));return rows.map(payload).filter(Boolean)},{write:true})}
  checkpoints(threadId=null){return this.#withDb(db=>{const rows=threadId?db.prepare("SELECT payload_json FROM state_checkpoints WHERE thread_id=? ORDER BY created_at DESC LIMIT ?").all(String(threadId),LIMITS.checkpoints):db.prepare("SELECT payload_json FROM state_checkpoints ORDER BY created_at DESC LIMIT ?").all(LIMITS.checkpoints);return rows.map(payload).filter(Boolean)})}
  usageRecord(id){return this.#withDb(db=>payload(db.prepare("SELECT payload_json FROM state_usage WHERE id=?").get(String(id))))}
  putUsage(item){return this.#withDb(db=>{db.prepare("INSERT INTO state_usage(id,runtime,provider,model,environment_id,thread_id,turn_id,at,payload_json) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET runtime=excluded.runtime,provider=excluded.provider,model=excluded.model,environment_id=excluded.environment_id,thread_id=excluded.thread_id,turn_id=excluded.turn_id,at=excluded.at,payload_json=excluded.payload_json").run(String(item.id),item.runtime||null,item.provider||null,item.model||null,normalizedEnvironment(item.environmentId),item.threadId||null,item.turnId||null,Number(item.at)||Date.now(),JSON.stringify(item));this.#partsWriter(db)(item);return item},{write:true})}
  usage({since=0,limit=1000,environmentIds=undefined,threadId=null}={}){
    return this.#withDb(db=>{
      const where=["at >= ?"],args=[Math.max(0,Number(since)||0)];if(threadId){where.push("thread_id = ?");args.push(String(threadId))}
      if(Array.isArray(environmentIds)){const values=[...new Set(environmentIds.map(normalizedEnvironment))],nonNull=values.filter(Boolean),parts=[];if(values.includes(null))parts.push("environment_id IS NULL");if(nonNull.length){parts.push(`environment_id IN (${nonNull.map(()=>"?").join(",")})`);args.push(...nonNull)}where.push(parts.length?`(${parts.join(" OR ")})`:"0")}
      args.push(Math.max(1,Math.min(LIMITS.usage,Number(limit)||1000)));return db.prepare(`SELECT payload_json FROM state_usage WHERE ${where.join(" AND ")} ORDER BY at DESC LIMIT ?`).all(...args).map(payload).filter(Boolean);
    });
  }
  usageCount(){return this.#withDb(db=>Number(db.prepare("SELECT COUNT(*) AS count FROM state_usage").get()?.count)||0)}
  /** Every record of a thread since a moment, those kept for its goal alone among them. */
  threadRecords(threadId,since=0){return this.#withDb(db=>db.prepare("SELECT payload_json FROM state_usage WHERE thread_id=?1 AND at>=?2 UNION ALL SELECT payload_json FROM state_usage_goals WHERE thread_id=?1 AND at>=?2").all(String(threadId),since).map(payload).filter(Boolean))}

  // ---- The usage records' parts, which every sum is made from (USAGE-HISTORY-01)
  #partsWriter(db){
    const drop=db.prepare("DELETE FROM state_usage_parts WHERE record_id=?"),put=db.prepare(`INSERT INTO state_usage_parts(${PART_COLUMNS.join(",")}) VALUES(${PART_COLUMNS.map(()=>"?").join(",")})`);
    return record=>{drop.run(String(record.id));for(const row of usagePartRows(record))put.run(...PART_COLUMNS.map(name=>row[name]))};
  }
  // Whether the parts are not those of the records that are there, told by how many there are and the time of the newest.
  #partsBehind(db){
    const tally=sql=>{const {n,last}=db.prepare(sql).get();return `${n} ${last}`};
    return tally("SELECT COUNT(*) AS n,MAX(at) AS last FROM state_usage")!==tally("SELECT COUNT(*) AS n,MAX(at) AS last FROM state_usage_parts WHERE part=0 AND outside=0");
  }
  // Gives a record that has none its parts: every record as this table comes to a database, and what a Trebell Code that knows no parts wrote
  // meanwhile, a record with another time. Such a one keeps its newest 5,000 records and takes the others out, whose parts stay here, so no sum
  // loses them. With fewer than that there, it cleared them, and their parts go too.
  #fillParts(db){
    const write=this.#partsWriter(db);
    for(const row of db.prepare("SELECT u.payload_json FROM state_usage u LEFT JOIN state_usage_parts p ON p.record_id=u.id AND p.part=0 WHERE p.record_id IS NULL OR p.at<>u.at").all()){const record=payload(row);if(record?.id)write(record)}
    if(Number(db.prepare("SELECT COUNT(*) AS n FROM state_usage").get().n)<LIMITS.usage)db.exec("DELETE FROM state_usage_parts WHERE outside=0 AND record_id NOT IN (SELECT id FROM state_usage)");
  }
  /** What the turns of a thread used and what their harness said it cost, a row for each part. */
  threadParts(threadId){return this.#withDb(db=>db.prepare("SELECT * FROM state_usage_parts WHERE thread_id=? AND outside=0 ORDER BY at,record_id,part").all(String(threadId)))}
  /**
   * What each model used since a moment, a row for each day, speed and length: its turns, its tokens by kind and, by named, the cost its harness
   * said, 1 for a sum of them, 0 for one of nothing and null where it said none.
   */
  usedModels(since){
    return this.#withDb(db=>db.prepare(`SELECT runtime,provider,model,speed,over_tokens,split,at/86400000 AS day,cost_usd>0 AS named,SUM(cost_usd) AS cost,MAX(at) AS last,
      COUNT(DISTINCT CASE WHEN part=0 AND kind='turn' THEN COALESCE(turn_id,record_id) END) AS turns,SUM(new_input) AS new_input,SUM(storing) AS storing,SUM(stored) AS stored,SUM(output) AS output
      FROM state_usage_parts WHERE at>=? AND outside=0 AND model IS NOT NULL GROUP BY 1,2,3,4,5,6,7,8`).all(since));
  }

  // ---- How long the records are kept
  /** How many records are from before a moment. */
  usageBefore(at){return this.#withDb(db=>Number(db.prepare("SELECT COUNT(*) AS n FROM state_usage WHERE at<?").get(at).n))}
  /**
   * Takes out records from before a moment, the oldest first and so many at most, with their parts, and gives how many went. spared(threadId): a
   * thread whose goal still counts them. They leave every sum and list, and stay for that goal alone (threadRecords).
   */
  removeUsageBefore(at,{limit=500,spared=()=>false}={}){
    return this.#withDb(db=>{
      const rows=db.prepare("SELECT id,thread_id,at,payload_json FROM state_usage WHERE at<? ORDER BY at LIMIT ?").all(at,limit);this.#keepForGoals(db,rows,spared);
      const record=db.prepare("DELETE FROM state_usage WHERE id=?"),parts=db.prepare("DELETE FROM state_usage_parts WHERE record_id=?");
      for(const {id} of rows){record.run(id);parts.run(id)}
      if(rows.length<limit)db.prepare("DELETE FROM state_usage_parts WHERE at<?").run(at);
      return rows.length;
    },{write:true});
  }
  /** Clears every record and what came from outside, keeps when that was, and gives how many records there were. */
  clearUsage({at=Date.now(),spared=()=>false}={}){
    return this.#withDb(db=>{
      const count=Number(db.prepare("SELECT COUNT(*) AS count FROM state_usage").get()?.count)||0;
      for(const {thread_id:id} of db.prepare("SELECT DISTINCT thread_id FROM state_usage WHERE thread_id IS NOT NULL").all())if(spared(id))this.#keepForGoals(db,db.prepare("SELECT id,thread_id,at,payload_json FROM state_usage WHERE thread_id=?").all(id),()=>true);
      db.exec("DELETE FROM state_usage;DELETE FROM state_usage_parts");
      db.prepare("INSERT INTO state_notes(key,value) VALUES('usageClearedAtMs',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(String(at));return count;
    },{write:true});
  }
  /** When the records were last cleared, or null. */
  usageClearedAtMs(){return Number(this.note("usageClearedAtMs"))||null}
  /** A note of the server's own, by its name, as text, or null. */
  note(key){return this.#withDb(db=>db.prepare("SELECT value FROM state_notes WHERE key=?").get(key)?.value??null)}
  /** Keeps a note, or lets go of it for null. */
  keepNote(key,value){this.#withDb(db=>value===null?db.prepare("DELETE FROM state_notes WHERE key=?").run(key):db.prepare("INSERT INTO state_notes(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(key,value))}
  #keepForGoals(db,rows,spared){
    const keep=db.prepare("INSERT OR REPLACE INTO state_usage_goals(id,thread_id,at,payload_json) VALUES(?,?,?,?)"),asked=new Map();
    for(const {id,thread_id:thread,at,payload_json:text} of rows)if(thread!==null&&(asked.get(thread)??asked.set(thread,Boolean(spared(thread))).get(thread)))keep.run(id,thread,at,text);
  }
  /** Lets go what was kept for goals that have ended. */
  forgetEndedGoals(open){
    const threads=this.#withDb(db=>db.prepare("SELECT DISTINCT thread_id FROM state_usage_goals").all().map(row=>String(row.thread_id))),ended=threads.filter(id=>!open(id));
    if(ended.length)this.#withDb(db=>{const drop=db.prepare("DELETE FROM state_usage_goals WHERE thread_id=?");for(const id of ended)drop.run(id)},{write:true});
  }
  verificationRecord(id){return this.#withDb(db=>payload(db.prepare("SELECT payload_json FROM state_verification WHERE id=?").get(String(id))))}
  putVerification(item){return this.#withDb(db=>{db.prepare("INSERT INTO state_verification(id,environment_id,project_path,thread_id,turn_id,status,risk,created_at,updated_at,payload_json) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET environment_id=excluded.environment_id,project_path=excluded.project_path,thread_id=excluded.thread_id,turn_id=excluded.turn_id,status=excluded.status,risk=excluded.risk,created_at=excluded.created_at,updated_at=excluded.updated_at,payload_json=excluded.payload_json").run(String(item.id),normalizedEnvironment(item.environmentId),item.projectPath||null,item.threadId||null,item.turnId||null,item.status||null,item.risk||null,Number(item.createdAt)||Date.now(),Number(item.updatedAt)||Date.now(),JSON.stringify(item));this.#prune(db,"state_verification","updated_at",LIMITS.verification);return item},{write:true})}
  verificationRecords({threadId=null,projectPath=null,hasEnvironment=false,environmentId=null,limit=100}={}){return this.#withDb(db=>{const where=[],args=[];if(threadId){where.push("thread_id=?");args.push(String(threadId))}if(projectPath){where.push("project_path=?");args.push(String(projectPath))}if(hasEnvironment){if(normalizedEnvironment(environmentId)){where.push("environment_id=?");args.push(normalizedEnvironment(environmentId))}else where.push("environment_id IS NULL")}args.push(Math.max(1,Math.min(LIMITS.verification,Number(limit)||100)));return db.prepare(`SELECT payload_json FROM state_verification ${where.length?"WHERE "+where.join(" AND "):""} ORDER BY updated_at DESC LIMIT ?`).all(...args).map(payload).filter(Boolean)})}
  knowledgeRecord(id){return this.#withDb(db=>payload(db.prepare("SELECT payload_json FROM state_knowledge WHERE id=?").get(String(id))))}
  putKnowledge(item){return this.#withDb(db=>{db.prepare("INSERT INTO state_knowledge(id,project_path,environment_id,status,category,updated_at,payload_json) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET project_path=excluded.project_path,environment_id=excluded.environment_id,status=excluded.status,category=excluded.category,updated_at=excluded.updated_at,payload_json=excluded.payload_json").run(String(item.id),String(item.projectPath),normalizedEnvironment(item.environmentId),item.status||null,item.category||null,Number(item.updatedAt)||Date.now(),JSON.stringify(item));this.#prune(db,"state_knowledge","updated_at",LIMITS.knowledge);return item},{write:true})}
  knowledge({projectPath=null,hasEnvironment=false,environmentId=null,status=null,limit=200}={}){return this.#withDb(db=>{const where=[],args=[];if(projectPath){where.push("project_path=?");args.push(String(projectPath))}if(hasEnvironment){if(normalizedEnvironment(environmentId)){where.push("environment_id=?");args.push(normalizedEnvironment(environmentId))}else where.push("environment_id IS NULL")}if(status){where.push("status=?");args.push(String(status))}args.push(Math.max(1,Math.min(LIMITS.knowledge,Number(limit)||200)));return db.prepare(`SELECT payload_json FROM state_knowledge ${where.length?"WHERE "+where.join(" AND "):""} ORDER BY updated_at DESC LIMIT ?`).all(...args).map(payload).filter(Boolean)})}
  removeKnowledge(id){return this.#withDb(db=>Number(db.prepare("DELETE FROM state_knowledge WHERE id=?").run(String(id))?.changes)||0,{write:true})>0}
}

export function sqliteStateCollectionsAvailable(){return Boolean(databaseSync())}
