import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { StorageCleanupService } from "../src/storage-cleanup-service.mjs";

const DAY=86_400_000,NOW=Date.now();
async function home(t){
  const dir=await mkdtemp(join(tmpdir(),"trebell-usage-records-")),stores=[];
  t.after(async()=>{for(const store of stores)store.close();await rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:100})});
  return {dir,file:join(dir,"trebell.sqlite"),open:()=>{const store=new TrebellStateStore({TREBELL_HOME:dir},{keepConnection:true});stores.push(store);return store}};
}
const counts=(inputTokens,outputTokens,cachedInputTokens=0,cacheWriteInputTokens=0,reasoningOutputTokens=0)=>({totalTokens:inputTokens+outputTokens,inputTokens,cachedInputTokens,cacheWriteInputTokens,outputTokens,reasoningOutputTokens});
const record=(id,more={})=>({id,runtime:"native",provider:"openai",model:"gpt-6-luna",environmentId:null,threadId:"th-1",turnId:id,at:NOW,usage:counts(100,10),cost:null,...more});
const rows=(file,sql,...values)=>{const db=new DatabaseSync(file,{readOnly:true});try{return db.prepare(sql).all(...values).map(row=>({...row}))}finally{db.close()}};
const one=(file,sql,...values)=>rows(file,sql,...values)[0];

// The usage table and its writes as Trebell Code 2.1.6 has them (src/sqlite-state-collections.mjs there), which knows no parts and keeps 5,000.
const OLD_SCHEMA=`CREATE TABLE IF NOT EXISTS state_usage (id TEXT PRIMARY KEY, runtime TEXT, provider TEXT, model TEXT, environment_id TEXT, thread_id TEXT, turn_id TEXT, at INTEGER NOT NULL, payload_json TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS state_usage_at_idx ON state_usage(at DESC);`;
function older(file,work){
  const db=new DatabaseSync(file);
  try{
    db.exec("PRAGMA auto_vacuum=INCREMENTAL;PRAGMA journal_mode=WAL;BEGIN IMMEDIATE;");db.exec(OLD_SCHEMA);
    const put=db.prepare("INSERT INTO state_usage(id,runtime,provider,model,environment_id,thread_id,turn_id,at,payload_json) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET runtime=excluded.runtime,provider=excluded.provider,model=excluded.model,environment_id=excluded.environment_id,thread_id=excluded.thread_id,turn_id=excluded.turn_id,at=excluded.at,payload_json=excluded.payload_json");
    work({put:item=>put.run(item.id,item.runtime,item.provider,item.model,item.environmentId,item.threadId,item.turnId,item.at,JSON.stringify(item)),
      prune:()=>db.prepare("DELETE FROM state_usage WHERE id IN (SELECT id FROM state_usage ORDER BY at DESC LIMIT -1 OFFSET ?)").run(5000),clear:()=>db.exec("DELETE FROM state_usage")});
    db.exec("COMMIT");
  }finally{db.close()}
}

test("USAGE-HISTORY-01 a, P-184, S3-73: every turn's record stays, however many there are, and a classic window goes on getting the newest 5,000 of the time it asks for",async t=>{
  const w=await home(t),state=w.open();
  state.collections.importLegacy({usageRecords:Array.from({length:12_000},(_,index)=>record(`tu-${index}`,{at:NOW-index*90*60_000}))});
  state.recordUsage(record("tu-new",{at:NOW+1}));
  const {records,storedTurns}=state.usage({days:3650,limit:5000});assert.deepEqual([records.length,records[0].id,storedTurns],[5000,"tu-new",12_001]);
  assert.deepEqual(one(w.file,"SELECT COUNT(*) AS n,MIN(at) AS first FROM state_usage"),{n:12_001,first:NOW-11_999*90*60_000});
  assert.deepEqual(one(w.file,"SELECT COUNT(*) AS n,SUM(new_input) AS input,SUM(output) AS output FROM state_usage_parts"),{n:12_001,input:1_200_100,output:120_010});
  assert.equal(state.threadUsage("th-1").records,12_001);
});

test("S3-73: the records of an older Trebell Code get their parts as this one first opens them, none lost, each token once whichever harness counted it",async t=>{
  const w=await home(t);
  older(w.file,({put})=>{
    put(record("a",{usage:counts(1000,50,800,100,20)}));
    put(record("b",{runtime:"claude",provider:"claude-default",model:"claude-opus-5-5",usage:{...counts(6,800,30_000,2000),totalTokens:32_806},cost:{amount:.5,currency:"USD"},environmentId:"wsl-1"}));
    put(record("c",{runtime:"cursor",provider:"cursor-default",model:"auto",usage:counts(12_000,0)}));
    put(record("d",{turnId:"compaction:native-compact-1",usage:counts(5000,900)}));
    for(let index=0;index<4996;index++)put(record(`e-${index}`,{at:NOW-DAY-index}));
  });
  const state=w.open(),part=id=>one(w.file,"SELECT kind,runtime,profile,provider,model,environment_id AS place,speed,over_tokens AS over,billed,split,outside,new_input AS fresh,storing,stored,output,thinking,whole,cost_usd AS cost FROM state_usage_parts JOIN state_usage_keys ON id=key_id WHERE record_id=?",id);
  assert.equal(state.usage({days:3650,limit:5000}).storedTurns,5000);assert.equal(one(w.file,"SELECT COUNT(*) AS n FROM state_usage_parts").n,5000);
  assert.deepEqual(part("a"),{kind:"turn",runtime:"native",profile:null,provider:"openai",model:"gpt-6-luna",place:null,speed:null,over:0,billed:null,split:1,outside:0,fresh:100,storing:100,stored:800,output:50,thinking:20,whole:0,cost:null});
  assert.deepEqual(part("b"),{kind:"turn",runtime:"claude",profile:"claude-default",provider:null,model:"claude-opus-5-5",place:"wsl-1",speed:null,over:0,billed:null,split:1,outside:0,fresh:6,storing:2000,stored:30_000,output:800,thinking:0,whole:0,cost:.5});
  // One number for a whole turn says neither what was new nor what was stored.
  assert.deepEqual([part("c").split,part("c").whole,part("c").fresh],[0,12_000,0]);assert.equal(part("d").kind,"compaction");
});

test("S3-73: an older Trebell Code opens the database this one wrote and works on it, and what it writes, takes out or clears meanwhile is right here afterwards",async t=>{
  const w=await home(t),first=w.open();first.collections.importLegacy({usageRecords:Array.from({length:6000},(_,index)=>record(`tu-${index}`,{at:NOW-DAY-index}))});first.close();
  // It writes a turn and keeps its newest 5,000 records.
  older(w.file,({put,prune})=>{put(record("old-1",{usage:counts(7,3)}));put(record("tu-0",{at:NOW-1,usage:counts(400,40)}));prune()});
  const second=w.open();assert.equal(second.usage({days:3650,limit:5000}).storedTurns,5000);
  assert.deepEqual(one(w.file,"SELECT COUNT(*) AS n,SUM(new_input) AS input FROM state_usage_parts"),{n:6001,input:5999*100+400+7},"the sums still have what it took out, once, and what it wrote");
  second.close();const again=w.open();assert.equal(one(w.file,"SELECT COUNT(*) AS n FROM state_usage_parts").n,6001);again.close();
  // Clear local history there clears here too.
  older(w.file,({put,clear})=>{clear();put(record("old-2",{usage:counts(1,1)}))});
  const third=w.open();assert.deepEqual([third.usage({days:3650}).storedTurns,one(w.file,"SELECT COUNT(*) AS n,SUM(new_input) AS input FROM state_usage_parts")],[1,{n:1,input:1}]);
});

test("USAGE-COUNT-01, S3-65: a record keeps its parts, its profile and what it is billed by, and a turn that says more of itself replaces what it said before",async t=>{
  const w=await home(t),state=w.open(),part=(speed,over,...usage)=>({speed,over,usage:counts(...usage)});
  state.recordUsage(record("tu-1",{parts:[part(null,0,100,10)],billed:"use"}));
  state.recordUsage(record("tu-1",{provider:null,usage:counts(400,40,150),parts:[part(null,0,100,10),part("fast",200_000,300,30,150)]}));
  state.recordUsage(record("tu-2",{runtime:"codex",provider:"codex-work",profile:"codex-work",billed:"plan"}));
  state.recordUsage(record("tu-3",{runtime:"cursor",provider:"cursor-default",split:false,usage:counts(12_000,0),cost:{amount:.02,currency:"USD"},billed:"other"}));
  const kept=Object.fromEntries(state.usage({days:1}).records.map(({id,provider,billed,profile,split})=>[id,{provider,billed,profile,split}]));
  assert.deepEqual(kept,{"tu-1":{provider:"openai",billed:"use",profile:null,split:true},"tu-2":{provider:"codex-work",billed:"plan",profile:"codex-work",split:true},"tu-3":{provider:"cursor-default",billed:null,profile:null,split:false}});
  assert.deepEqual(rows(w.file,"SELECT part,speed,over_tokens AS over,new_input AS fresh,stored,output,whole,cost_usd AS cost FROM state_usage_parts JOIN state_usage_keys ON id=key_id ORDER BY record_id,part"),[
    {part:0,speed:null,over:0,fresh:100,stored:0,output:10,whole:0,cost:null},{part:1,speed:"fast",over:200_000,fresh:150,stored:150,output:30,whole:0,cost:null},
    {part:0,speed:null,over:0,fresh:100,stored:0,output:10,whole:0,cost:null},{part:0,speed:null,over:0,fresh:0,stored:0,output:0,whole:12_000,cost:.02}]);
});

test("USAGE-MODELS-01, S3-74: adding up counts a turn once however many records it has, and once for each of its models, and knows a compaction from a turn",async t=>{
  const w=await home(t),state=w.open(),haiku={runtime:"claude",model:"claude-haiku-5-5"},opus={runtime:"claude",model:"claude-opus-5-5"};
  // A turn with a side model, one that was cut by a restart and went on, two of one id in two threads, and a compaction. The first is written again as it goes on.
  for(const [id,more] of [["one",{turnId:"tu-1",...opus}],["one:haiku",{turnId:"tu-1",...haiku}],["one",{turnId:"tu-1",...opus,usage:counts(200,20)}],["two:until-1",{turnId:"tu-2"}],["two",{turnId:"tu-2"}],["three",{threadId:"th-2",turnId:"tu-2"}],["four",{turnId:"compaction:1",kind:"compaction"}]])state.recordUsage(record(id,more));
  const {keys,groups}=state.usageGroups({from:0,to:NOW+1}),of=model=>groups.filter(({key})=>keys.get(key).model===model),sum=(some,name)=>some.reduce((all,group)=>all+group[name],0);
  const turns=groups.filter(({key})=>keys.get(key).kind==="turn");
  assert.deepEqual([sum(turns,"turns"),sum(groups,"turns")],[3,4]);assert.deepEqual(["claude-opus-5-5","claude-haiku-5-5","gpt-6-luna"].map(model=>[sum(of(model).filter(group=>turns.includes(group)),"modelTurns"),sum(of(model),"new_input")]),[[1,200],[1,100],[2,400]]);
  // Its rows are found by an index that holds all a sum needs, in the order of their time.
  const plan=rows(w.file,"EXPLAIN QUERY PLAN SELECT key_id,SUM(turn),SUM(model_turn),SUM(new_input),SUM(storing),SUM(stored),SUM(output),SUM(thinking),SUM(whole),SUM(cost_usd) FROM state_usage_parts INDEXED BY state_usage_parts_sums_idx WHERE at>=0 AND at<9 GROUP BY key_id").map(({detail})=>detail).join();
  assert.match(plan,/USING COVERING INDEX state_usage_parts_sums_idx/);
});

test("S3-74: steps of time begin where their offset puts them, and what a sum is told apart by is one number whatever it is",async t=>{
  const w=await home(t),state=w.open(),noon=Date.UTC(2026,11,20,12);
  // 18:14 and 18:15 in UTC are 23:59 and 00:00 in Nepal, 5 hours and 45 minutes ahead.
  for(const [id,at,more] of [["a",Date.UTC(2026,11,20,18,14)],["b",Date.UTC(2026,11,20,18,15)],["c",noon,{billed:"use"}],["d",noon,{billed:"plan",environmentId:"wsl-1"}],["e",noon,{runtime:"claude",cost:{amount:0,currency:"USD"}}],["f",noon,{runtime:"claude",cost:{amount:.5,currency:"USD"}}]])state.recordUsage(record(id,{at,...more}));
  const {keys,groups}=state.usageGroups({from:0,to:NOW*2,step:DAY,offset:5.75*3_600_000}),day=Math.floor(noon/DAY);
  assert.deepEqual(groups.map(({step,key,named,new_input:fresh})=>[step-day,keys.get(key).billed,keys.get(key).environment_id,named,fresh]).sort((a,b)=>String(a).localeCompare(String(b))),[[0,"plan","wsl-1",0,100],[0,"use",null,0,100],[0,null,null,0,100],[0,null,null,1,100],[0,null,null,2,100],[1,null,null,0,100]].sort((a,b)=>String(a).localeCompare(String(b))));
  assert.equal(state.firstUsageAt(),noon);state.clearUsage();assert.deepEqual([state.usageGroups({from:0,to:NOW*2}).groups,one(w.file,"SELECT COUNT(*) AS n FROM state_usage_keys").n,state.firstUsageAt()],[[],0,null]);
});

test("USAGE-HISTORY-01 e, S3-73: records older than the time they are kept go, some at a time, with their parts, and nothing goes while they are kept for good",async t=>{
  const w=await home(t),state=w.open();
  state.collections.importLegacy({usageRecords:[...Array.from({length:1200},(_,index)=>record(`old-${index}`,{at:NOW-91*DAY-index})),...Array.from({length:3},(_,index)=>record(`new-${index}`,{at:NOW-89*DAY-index}))]});
  assert.deepEqual([90,365,"90",null,7].map(days=>state.usageOlderThan(days,NOW)),[1200,0,1200,0,0]);
  assert.equal(await state.cleanUsage({now:NOW}),0);assert.equal(state.usage({days:365}).storedTurns,1203);
  for(const wrong of [30,"90",undefined])assert.throws(()=>state.updateSettings({usageKeepDays:wrong}),{code:"setting-refused"});
  state.updateSettings({usageKeepDays:90});
  const said=[],service=new StorageCleanupService({state,env:{TREBELL_HOME:w.dir},log:line=>said.push(line)}),result=await service.clean();
  assert.deepEqual([result.usage,result.failed,said.at(-1)],[1200,[],"deleted 1200 old usage records"]);
  assert.deepEqual([state.usage({days:365}).storedTurns,one(w.file,"SELECT COUNT(*) AS n FROM state_usage_parts").n,(await service.clean()).usage],[3,3,0]);
  state.updateSettings({usageKeepDays:null});assert.equal(state.usageOlderThan(state.settings().usageKeepDays,NOW),0);
});

test("USAGE-HISTORY-01 f, S3-73: cleared or too old, a thread's records leave every sum and list, and its goal goes on counting them until it is reached",async t=>{
  const w=await home(t),state=w.open(),spend=(id,threadId,at,amount)=>state.recordUsage(record(id,{runtime:"claude",provider:"claude-default",threadId,at,cost:{amount,currency:"USD"}}));
  state.updateThreadMeta("goal",{goal:{objective:"Ship it",status:"active",costBudgetUsd:5,createdAt:NOW-200*DAY}});state.updateThreadMeta("done",{goal:{objective:"Shipped",status:"complete",createdAt:NOW-200*DAY}});
  spend("a","goal",NOW-100*DAY,1);spend("b","goal",NOW-DAY,2);spend("c","done",NOW-DAY,4);spend("d","plain",NOW-DAY,8);
  state.updateSettings({usageKeepDays:90});assert.equal(await state.cleanUsage({now:NOW}),1);
  assert.deepEqual([state.usage({days:365}).total.costUsd,state.threadUsage("goal").costUsd],[14,3]);
  const before=Date.now();assert.equal(state.clearUsage(),3);
  assert.deepEqual([state.usage({days:365}).records,state.usage({days:365}).storedTurns,one(w.file,"SELECT COUNT(*) AS n FROM state_usage_parts").n],[[],0,0]);
  assert.ok(state.usageClearedAtMs()>=before);assert.deepEqual([state.threadUsage("goal"),state.threadUsage("done").records,state.threadUsage("plain").records].map(value=>value.costUsd??value),[3,0,0]);
  // A new turn of the thread counts beside what was cleared. Reached, the goal lets go of all that is not in the records.
  spend("e","goal",NOW,1);assert.equal(state.threadUsage("goal").costUsd,4);
  state.updateThreadMeta("goal",{goal:{...state.threadMeta("goal").goal,status:"complete"}});await state.cleanUsage({now:NOW});assert.equal(state.threadUsage("goal").costUsd,1);
});

test("USAGE-HISTORY-01, S3-73: without SQLite the newest 5,000 stay in the state file, and age and clearing hold there too",async t=>{
  const w=await home(t);await mkdir(w.file);const state=w.open();assert.equal(state.collections,null);
  state.recordUsage(record("old",{at:NOW-100*DAY}));state.recordUsage(record("new"));
  assert.equal(state.usageOlderThan(90,NOW),1);state.updateSettings({usageKeepDays:90});assert.equal(await state.cleanUsage({now:NOW}),1);
  assert.deepEqual(JSON.parse(await readFile(join(w.dir,"ui-state.json"),"utf8")).usageRecords.map(({id})=>id),["new"]);
  assert.deepEqual([state.usageClearedAtMs(),state.clearUsage(),state.usage({days:365}).records],[null,1,[]]);assert.ok(state.usageClearedAtMs()>0);
});
