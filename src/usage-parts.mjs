import { isSplit, tokensByKind } from "./turn-cost.mjs";

// The usage records as every sum reads them (docs/ui-spec/10-usage.md USAGE-HISTORY-01, USAGE-USED-01, S3-73 and S3-74): each in parts, a row for
// each speed and length its requests ran at. What a sum is told apart by, and what a price hangs on, stands once in a table of its own, and a part
// names it by a number: two years of a busy home are added up in a fraction of a second so, and in seconds by the words themselves. Each function
// here works on a connection it is given.

/** What parts are told apart by. kind: turn, compaction or text. */
const KEY=Object.freeze(["runtime","profile","provider","model","environment_id","speed","over_tokens","billed","split","kind"]);
const SUMMED=Object.freeze(["new_input","storing","stored","output","thinking","whole","cost_usd"]);
const PART=Object.freeze(["record_id","part","at","key_id","thread_id","turn_id","turn","model_turn","outside",...SUMMED]);
const place=value=>String(value??"").trim()||null;

/**
 * A record as its parts, with its tokens by kind whichever way its harness counts them. A turn that came with one number has it in whole, and nothing
 * by kind. The cost its harness named stands at the first part.
 */
export function usagePartRows(record){
  const native=record.runtime==="native",split=isSplit(record),named=record.cost?.currency==="USD"&&Number.isFinite(Number(record.cost.amount))?Number(record.cost.amount):null;
  const parts=split&&record.parts?.length?record.parts:[{speed:null,over:0,usage:record.usage}];
  return parts.map(({speed,over,usage},part)=>{
    const tokens=split?tokensByKind(usage,record.runtime):tokensByKind(null),whole=split?0:Math.max(0,Number(record.usage?.totalTokens)||0);
    return {record_id:String(record.id),part,at:Number(record.at)||Date.now(),kind:record.kind||(String(record.turnId??"").startsWith("compaction:")?"compaction":"turn"),
      runtime:String(record.runtime||"unknown"),profile:record.profile||(native?null:record.provider)||null,provider:native?record.provider||null:null,model:record.model||null,
      environment_id:place(record.environmentId),thread_id:record.threadId||null,turn_id:record.turnId||null,speed:speed||null,over_tokens:Number(over)||0,billed:record.billed||null,split:split?1:0,outside:0,
      new_input:tokens.newInput,storing:tokens.storing,stored:tokens.stored,output:tokens.output,thinking:tokens.thinking,whole,cost_usd:named===null?null:part===0?named:0};
  });
}

/** Makes the two tables. One that holds the words themselves is of a build that was never released, and is made anew from the records. */
export function createUsageParts(db){
  const columns=db.prepare("PRAGMA table_info(state_usage_parts)").all();if(columns.length&&!columns.some(({name})=>name==="key_id"))db.exec("DROP TABLE state_usage_parts");
  db.exec(`
    CREATE TABLE IF NOT EXISTS state_usage_keys (
      id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, runtime TEXT NOT NULL, profile TEXT, provider TEXT, model TEXT, environment_id TEXT, speed TEXT, over_tokens INTEGER NOT NULL, billed TEXT, split INTEGER NOT NULL, kind TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS state_usage_parts (
      record_id TEXT NOT NULL, part INTEGER NOT NULL, at INTEGER NOT NULL, key_id INTEGER NOT NULL, thread_id TEXT, turn_id TEXT, turn INTEGER NOT NULL, model_turn INTEGER NOT NULL, outside INTEGER NOT NULL DEFAULT 0,
      new_input INTEGER NOT NULL, storing INTEGER NOT NULL, stored INTEGER NOT NULL, output INTEGER NOT NULL, thinking INTEGER NOT NULL, whole INTEGER NOT NULL, cost_usd REAL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS state_usage_parts_record_idx ON state_usage_parts(record_id,part);
    CREATE INDEX IF NOT EXISTS state_usage_parts_turn_idx ON state_usage_parts(thread_id,turn_id);
    CREATE INDEX IF NOT EXISTS state_usage_parts_first_idx ON state_usage_parts(at) WHERE part=0 AND outside=0;
    CREATE INDEX IF NOT EXISTS state_usage_parts_sums_idx ON state_usage_parts(at,key_id,turn,model_turn,${SUMMED.join(",")});
  `);
}

/**
 * Writes a record's parts in the place of those it had. turn stands at the first record that is kept of a turn, or of a compaction or a text, and
 * model_turn at the first of each model of it, so that adding both up counts each once: a turn can have a record for each of its models, and one more
 * from before a restart.
 */
export function usagePartsWriter(db){
  const list=columns=>`(${columns.join(",")}) VALUES(${columns.map(()=>"?").join(",")})`;
  const drop=db.prepare("DELETE FROM state_usage_parts WHERE record_id=?"),keep=db.prepare(`INSERT OR IGNORE INTO state_usage_keys${list(["name",...KEY])}`),keyOf=db.prepare("SELECT id FROM state_usage_keys WHERE name=?"),put=db.prepare(`INSERT INTO state_usage_parts${list(PART)}`);
  const held=db.prepare("SELECT turn FROM state_usage_parts WHERE record_id=? AND part=0");
  const others=db.prepare("SELECT k.model FROM state_usage_parts p JOIN state_usage_keys k ON k.id=p.key_id WHERE p.thread_id=? AND p.turn_id=? AND p.part=0 AND p.record_id<>?");
  return record=>{
    const rows=usagePartRows(record),[first]=rows,before=held.get(first.record_id),beside=first.thread_id&&first.turn_id?others.all(first.thread_id,first.turn_id,first.record_id):[];
    const turn=before?.turn??Number(beside.length===0),modelTurn=Number(!beside.some(({model})=>model===first.model));
    drop.run(first.record_id);
    for(const row of rows){
      const key=KEY.map(name=>row[name]),name=JSON.stringify(key);keep.run(name,...key);
      const all={...row,key_id:keyOf.get(name).id,turn:row.part===0?turn:0,model_turn:row.part===0?modelTurn:0};put.run(...PART.map(column=>all[column]));
    }
  };
}

/** Whether the parts are not those of the records that are there, told by how many there are and the time of the newest. */
export function usagePartsBehind(db){
  const tally=sql=>{const {n,last}=db.prepare(sql).get();return `${n} ${last}`};
  return tally("SELECT COUNT(*) AS n,MAX(at) AS last FROM state_usage")!==tally("SELECT COUNT(*) AS n,MAX(at) AS last FROM state_usage_parts WHERE part=0 AND outside=0");
}
/**
 * Gives a record that has none its parts: every record as these tables come to a database, and what a Trebell Code that knows no parts wrote
 * meanwhile, a record with another time. Such a one keeps its newest records alone, so many, and takes the others out, whose parts stay here, so no
 * sum loses them. With fewer than that there, it cleared them, and their parts go too.
 */
export function fillUsageParts(db,most){
  const write=usagePartsWriter(db);
  for(const {payload_json:text} of db.prepare("SELECT u.payload_json FROM state_usage u LEFT JOIN state_usage_parts p ON p.record_id=u.id AND p.part=0 WHERE p.record_id IS NULL OR p.at<>u.at ORDER BY u.at").all()){let record=null;try{record=JSON.parse(text)}catch{}if(record?.id)write(record)}
  if(Number(db.prepare("SELECT COUNT(*) AS n FROM state_usage").get().n)<most)db.exec("DELETE FROM state_usage_parts WHERE outside=0 AND record_id NOT IN (SELECT id FROM state_usage)");
}
/** Lets go of the names no part goes by any more. */
export const pruneUsageKeys=db=>db.exec("DELETE FROM state_usage_keys WHERE id NOT IN (SELECT DISTINCT key_id FROM state_usage_parts)");

// Parts with what their keys stand for, in the order of their turns.
const partsWhere=(db,where)=>db.prepare(`SELECT p.record_id,p.part,p.at,p.thread_id,p.turn_id,${SUMMED.map(name=>`p.${name}`).join(",")},${KEY.map(name=>`k.${name}`).join(",")}
  FROM state_usage_parts p JOIN state_usage_keys k ON k.id=p.key_id WHERE ${where} ORDER BY p.at,p.record_id,p.part`);
/** A thread's parts. */
export const threadUsageParts=(db,threadId)=>partsWhere(db,"p.thread_id=? AND p.outside=0").all(threadId);

// A step, a key and what is known of the cost in one number, by which SQLite adds up four times as fast as by several columns.
const KEYS_MOST=2**22,KNOWN=3;
/**
 * What was used from one moment until another, added up by steps of time and by what tells parts apart: {step, key, named, turns, modelTurns, last
 * and the seven sums}. turns and modelTurns count compactions and texts too, whose keys say what they are. step counts steps of so many ms, from where offset puts the first. named: 2 where the harness said a cost, 1 where it said 0
 * and 0 where it said none.
 */
export function usageGroups(db,{from,to,step=2**52,offset=0}){
  // Whole numbers in the text itself, as a number that is bound to a statement is a floating one, whose division leaves a rest.
  const rows=db.prepare(`SELECT ((at+${Math.trunc(offset)})/${Math.trunc(step)})*${KEYS_MOST*KNOWN}+key_id*${KNOWN}+COALESCE((cost_usd>0)+1,0) AS name,SUM(turn) AS turns,SUM(model_turn) AS modelTurns,MAX(at) AS last,${SUMMED.map(name=>`SUM(${name}) AS ${name}`).join(",")}
    FROM state_usage_parts INDEXED BY state_usage_parts_sums_idx WHERE at>=? AND at<? GROUP BY name`).all(from,to);
  // Years of days by every key are tens of thousands of rows, so each is told apart where it is and not copied.
  for(const row of rows){const own=row.name%(KEYS_MOST*KNOWN);row.step=(row.name-own)/(KEYS_MOST*KNOWN);row.named=own%KNOWN;row.key=(own-row.named)/KNOWN}
  return rows;
}
/** What tells parts apart, by the number a part has of it. */
export const usageKeys=db=>new Map(db.prepare(`SELECT id,${KEY.join(",")} FROM state_usage_keys`).all().map(({id,...key})=>[id,key]));
/** The time of the first part, or null. */
export const firstUsageAt=db=>db.prepare("SELECT MIN(at) AS at FROM state_usage_parts").get().at;

const ofKeys=keys=>keys===null?"":` AND key_id IN (${keys.map(Number).filter(Number.isSafeInteger).join(",")||"NULL"})`;
/** How many turns, compactions and texts there are from one moment until another, each once, of the keys given or of all for null. */
export const usageEntriesCount=(db,{from,to,keys=null})=>Number(db.prepare(`SELECT SUM(turn) AS n FROM state_usage_parts INDEXED BY state_usage_parts_sums_idx WHERE at>=? AND at<?${ofKeys(keys)}`).get(from,to).n)||0;
/** The newest of them, so many at most, each as all the parts it has: [[part, ...], ...]. */
export function newestUsageEntries(db,{from,to,keys=null,most}){
  const page=db.prepare(`SELECT p.record_id,p.thread_id,p.turn_id FROM (SELECT rowid AS id FROM state_usage_parts INDEXED BY state_usage_parts_sums_idx WHERE at>=? AND at<?${ofKeys(keys)} ORDER BY at DESC LIMIT 300 OFFSET ?) newest JOIN state_usage_parts p ON p.rowid=newest.id ORDER BY p.at DESC`);
  const byTurn=partsWhere(db,"p.thread_id=? AND p.turn_id=?"),byRecord=partsWhere(db,"p.record_id=?"),found=new Map();
  for(let past=0;found.size<most;past+=300){
    const rows=page.all(from,to,past);
    for(const {record_id:record,thread_id:thread,turn_id:turn} of rows){const name=thread&&turn?`${thread} ${turn}`:record;if(found.size<most&&!found.has(name))found.set(name,thread&&turn?byTurn.all(thread,turn):byRecord.all(record))}
    if(rows.length<300)break;
  }
  return [...found.values()];
}
