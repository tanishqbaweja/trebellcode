// The thread database in Storage (docs/ui-spec/09-settings.md SETTINGS-STORAGE-01, S3-17): what it holds, giving its empty pages back while turns
// write, and the rule that deletes old steps, which leaves what was said and what a Trebell Native thread sends as they were.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { nativeMessagesFromThread } from "../src/native-agent-session.mjs";
import { StorageCleanupService } from "../src/storage-cleanup-service.mjs";
import { ThreadDatabase } from "../src/thread-database.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { timelineTurn } from "../src/ui-protocol/index.mjs";

const DAY=86_400_000,NOW=Date.now(),days=count=>Math.floor((NOW-count*DAY)/1000),slow={timeout:60_000};
async function home(t){
  const path=await mkdtemp(join(tmpdir(),"trebell-storage-db-")),env={...process.env,TREBELL_HOME:path},store=new AgentThreadStore(env,{keepConnection:true});
  t.after(async()=>{store.close();await rm(path,{recursive:true,force:true,maxRetries:30,retryDelay:100})});return {path,env,store,database:new ThreadDatabase(store.path)};
}
const said=text=>({type:"userMessage",id:`user-${text}`,content:[{type:"text",text}]}),answer=text=>({type:"agentMessage",id:`answer-${text}`,text});
const call=(id,namespace="agent")=>({type:"dynamicToolCall",id,namespace,tool:"read_file",arguments:{path:"parser.js"},status:"completed",success:true,contentItems:[{type:"inputText",text:"const offset=1;"}]});
const command=id=>({type:"commandExecution",id,command:"npm test",status:"completed",exitCode:0,aggregatedOutput:"ok\n".repeat(50)});
/** A thread last used so many days ago, a turn for each list of items. */
function thread(store,name,ago,turns,more={}){
  const at=days(ago),made=store.create({runtime:"claude",cwd:"/repo",name,...more});
  store.update(made.id,{turns:turns.map((items,index)=>({id:`${name}-${index+1}`,status:"completed",startedAt:at-60*(turns.length-index),completedAt:at,durationMs:1_000,error:null,items})),updatedAt:at},{touch:false});return made.id;
}
const types=(store,id)=>store.get(id).turns.map(turn=>turn.items.map(item=>item.type));

test("SETTINGS-STORAGE-01 b: giving back space makes the file as small as what is in it, says how far it is, and lets turns write in between; stopped early it gives back what it could",slow,async t=>{
  const {store,database}=await home(t),big="x".repeat(40_000),made=[];
  for(let n=0;n<60;n++)made.push(thread(store,`big-${n}`,1,Array.from({length:4},(_,at)=>[said(`${n}-${at}`),{...command(`c-${n}-${at}`),aggregatedOutput:big+n+at},answer("Done")])));
  for(const id of made.slice(0,40))store.delete(id);
  const before=await database.held();assert.ok(before.emptyBytes>5_000_000,JSON.stringify(before));assert.equal(before.threads,20);
  const stop=new AbortController(),part=await database.shrink({signal:stop.signal,percent:()=>stop.abort()}),between=await database.held();assert.ok(part.bytes>0&&between.emptyBytes>0&&between.bytes<before.bytes,JSON.stringify([part,between]));
  const shares=[];let writes=0;const live=thread(store,"live",0,[[said("Go on")]]),writer=setInterval(()=>{store.addItem(live,"live-1",command(`w-${writes++}`))},2);
  const given=await database.shrink({percent:share=>shares.push(share)});clearInterval(writer);const after=await database.held();
  assert.ok(given.bytes>1_000_000&&after.emptyBytes<200_000&&after.bytes<between.bytes,JSON.stringify([given,after]));assert.deepEqual(shares,[...shares].sort((a,b)=>a-b));assert.ok(shares.at(-1)<=100);
  assert.ok(writes>0);assert.equal(store.get(live).turns[0].items.length,writes+1);assert.deepEqual((await database.shrink()).bytes<200_000,true);
});

test("SETTINGS-STORAGE-01: a database that was not made to give back space says so, and nothing of it changes",slow,async t=>{
  const path=await mkdtemp(join(tmpdir(),"trebell-storage-old-"));t.after(()=>rm(path,{recursive:true,force:true,maxRetries:30,retryDelay:100}));
  const file=join(path,"other.sqlite"),db=new DatabaseSync(file);db.exec("CREATE TABLE a(x);INSERT INTO a VALUES(randomblob(200000));DELETE FROM a");db.close();
  await assert.rejects(new ThreadDatabase(file).shrink(),/was not made by Trebell Code, and cannot give back space/);
});

test("SETTINGS-STORAGE-01 d: the steps of a turn go with what its agent thought, and what was said, the plan, a question, a notice and the context stay; a turn that runs is left alone",slow,async t=>{
  const {store}=await home(t),plan={entries:[{content:"Fix it",status:"completed",priority:"medium"}],updatedAtMs:1};
  const id=thread(store,"One",40,[[said("Fix it"),{type:"context",id:"context-1",title:"Trebell context",files:2,tokens:10},{type:"reasoning",id:"r",summary:["Hm"],content:[]},command("c-1"),call("t-1"),{type:"fileChange",id:"f",status:"completed",changes:[]},{...call("claude-notice:1"),tool:"Another model answered"},{...call("q"),asked:{questions:[{id:"q1",question:"Tabs?"}],answers:{q1:["Yes"]}}},answer("Fixed")],[said("Thanks"),answer("Fine")],[said("Again"),{type:"reasoning",id:"r2",summary:["Hm"],content:[]},answer("Yes")]]);
  store.updateTurn(id,"One-1",{plan});store.update(id,{updatedAt:days(40)},{touch:false});const running=thread(store,"Runs",40,[[said("Go"),command("c-9")]]);store.updateTurn(running,"Runs-1",{status:"inProgress"});
  assert.equal(store.takeSteps(id,{atMs:NOW}),3);const [first,second,third]=store.get(id).turns;
  assert.deepEqual(types(store,id),[["userMessage","context","dynamicToolCall","dynamicToolCall","agentMessage"],["userMessage","agentMessage"],["userMessage","agentMessage"]]);
  assert.deepEqual([first.stepsRemoved,second.stepsRemoved,third.stepsRemoved],[{count:3,atMs:NOW},undefined,undefined],"a turn that only thought has nothing to count");assert.deepEqual(first.plan,plan);
  assert.deepEqual([store.get(id).updatedAt,store.searchCandidates("claude","Fixed").map(item=>item.id)],[days(40),[id]]);assert.equal(timelineTurn.shape.stepsRemoved.safeParse(first.stepsRemoved).success,true);
  assert.equal(store.takeSteps(id,{atMs:NOW+1}),0);assert.deepEqual(store.get(id).turns[0].stepsRemoved,{count:3,atMs:NOW});assert.equal(store.takeSteps(running,{atMs:NOW}),0);assert.equal(store.takeSteps("gone"),0);
});

test("SETTINGS-STORAGE-01 d: a Trebell Native thread loses the steps up to its last compaction alone, and what its next message sends stays the same",slow,async t=>{
  const {store,database}=await home(t),turns=[1,2,3,4,5].map(n=>[said(`Ask ${n}`),call(`n-${n}`,"trebell_repo"),answer(`Answer ${n}`)]);
  const id=thread(store,"Native",40,turns,{runtime:"native",providerMeta:{nativeCompaction:{id:"k",summary:"So far",throughTurnId:"Native-3"}}}),plain=thread(store,"Plain",40,turns.map(items=>items.map(item=>({...item,id:item.id+"p"}))),{runtime:"native"});
  const sends=()=>nativeMessagesFromThread(store.get(id),{afterTurnId:"Native-3"}),before=sends();assert.ok(before.some(message=>message.role==="tool"));
  const found=database.unused(28,NOW);assert.deepEqual(found.map(({id:own,through})=>[own,through]),[[id,"Native-3"]],"one never compacted has none to give");assert.equal(database.hasSteps(found[0]),true);
  assert.equal(store.takeSteps(id,{through:"Native-3",atMs:NOW}),3);assert.equal(database.hasSteps(found[0]),false);assert.deepEqual(sends(),before);
  assert.deepEqual(store.get(id).turns.map(turn=>turn.stepsRemoved?.count??0),[1,1,1,0,0]);assert.equal(store.takeSteps(plain,{through:"no such turn"}),0);
});

test("SETTINGS-STORAGE-01: a thread counts as unused by its last turn and its last opening, which is written once a day at most, and again after a turn once its steps went",slow,async t=>{
  const {store,database}=await home(t),old=thread(store,"Old",40,[[said("a"),command("c")]]),opened=thread(store,"Opened",40,[[said("a"),command("c")]]),fresh=thread(store,"Fresh",3,[[said("a"),command("c")]]),codex=thread(store,"Codex",40,[[said("a")]],{runtime:"codex"}),ids=()=>database.unused(28,NOW).map(item=>item.id);
  assert.deepEqual(new Set(ids()),new Set([old,opened]));void fresh;void codex;database.opened(opened,NOW-2*DAY);assert.deepEqual(ids(),[old]);
  const kept=()=>{const db=new DatabaseSync(store.path,{readOnly:true});try{return db.prepare("SELECT opened_at_ms AS at FROM thread_uses WHERE thread_id=?").get(opened).at}finally{db.close()}};
  database.opened(opened,NOW-2*DAY+3_600_000);assert.equal(kept(),NOW-2*DAY);database.opened(opened,NOW-DAY+1);assert.equal(kept(),NOW-DAY+1);
  database.stepsTaken(old,NOW);assert.deepEqual(ids(),[]);assert.deepEqual(database.unused(0,NOW+100*DAY).map(item=>item.id).includes(old),false);store.update(old,{updatedAt:Math.floor(NOW/1000)+60},{touch:false});assert.equal(database.unused(28,NOW+100*DAY).some(item=>item.id===old),true);
});

test("SETTINGS-STORAGE-01 d, e, g: the rule for old steps takes them from unused threads once the database is over 1 GB, never from a pinned one, says how many threads it would take them from, and a job says what went",slow,async t=>{
  const {path,env,store,database}=await home(t),state=new TrebellStateStore(env);t.after(()=>state.close());let bytes=400*1024**2;
  const first=thread(store,"First",40,[[said("a"),command("c"),answer("b")]]),pinned=thread(store,"Pinned",40,[[said("a"),command("c"),answer("b")]]),chat=thread(store,"Chat",40,[[said("a"),answer("b")]]),large={held:async()=>({...await database.held(),bytes}),...Object.fromEntries(["usage","unused","hasSteps","stepsTaken"].map(name=>[name,(...given)=>database[name](...given)]))};
  const service=new StorageCleanupService({state,env,database:large,threads:store,spared:id=>id===pinned});assert.deepEqual(state.settings().storageCleanup,{attachmentsAfterDays:null,terminalHistoryAfterDays:null});
  state.updateSettings({storageCleanup:{stepsAfterDays:28}});assert.deepEqual(state.settings().storageCleanup,{attachmentsAfterDays:null,terminalHistoryAfterDays:null,stepsAfterDays:28});
  assert.deepEqual(await service.stepsDue(28,NOW),{threads:0});assert.equal((await service.clean()).steps,0);assert.deepEqual(types(store,first),[["userMessage","commandExecution","agentMessage"]]);
  bytes=1.2*1024**3;assert.deepEqual([await service.stepsDue(28,NOW),await service.stepsDue(56,NOW),await service.stepsDue(null,NOW)],[{threads:1},{threads:0},{threads:0}]);
  assert.deepEqual(await service.clean(),{files:0,bytes:0,terminals:0,worktrees:0,steps:1,usage:0,failed:[]});assert.deepEqual([types(store,first),types(store,pinned),types(store,chat)],[[["userMessage","agentMessage"]],[["userMessage","commandExecution","agentMessage"]],[["userMessage","agentMessage"]]]);
  assert.deepEqual([await service.stepsDue(28,NOW),(await service.clean()).steps],[{threads:0},0]);state.updateSettings({storageCleanup:{stepsAfterDays:null}});assert.equal("stepsAfterDays" in state.settings().storageCleanup,false);
  const held=await service.snapshot();assert.deepEqual([held.database.threads,held.usage],[3,{records:0,firstAtMs:null}]);void path;
  // What could not be cleaned is said with why, and the rest is cleaned all the same.
  const failing=new StorageCleanupService({state,env,worktreeCleanup:{sweep:async()=>({removed:1,results:[{path:"a",error:"The folder is in use."}]})}});assert.deepEqual(await failing.clean(),{files:0,bytes:0,terminals:0,worktrees:1,steps:0,usage:0,failed:[{what:"worktrees",reason:"The folder is in use."}]});
});
