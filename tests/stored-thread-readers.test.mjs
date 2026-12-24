// What every reader of a stored thread gives today, kept as golden files (tests/goldens/stored-readers/), so a change to what the
// thread store holds (a new kind of item) shows wherever a reader's output moves. The threads are fixtures of their own
// (tests/fixtures/stored-thread-fixtures.mjs): one of Trebell Native and one of a relay harness, as the relay stores them, and a Claude
// Code session's history as the history import stores it. The readers: the history Native rebuilds for the model (all of it, and what
// follows a compaction), the handoff text a fresh session is given (a lost session, a fork, a rewind, one over its budget), the search
// index's rows and what a search finds, the summary page view, the reply a restart cut off, the other readers of a turn's items
// (process handles, restart safety, a goal's tool calls, verification evidence), and what a classic window gets from the relay (its
// reads, paged and whole, search, fork, rewind, rename and Force stop) and draws from it.
// The same threads with the model's text stored as segments (textSegment items, src/text-segments.mjs) give every reader the same
// output, byte for byte, as the goldens hold for them without (WIRE-SEGMENT-01 check d, WIRE-COEXIST-05 check b), and a window of the
// new UI whose hello switched segments on reads them in their places, without the reply item a final segment holds (WIRE-SEGMENT-03).
// To record the goldens again, run this file with UPDATE_GOLDENS=1, only for a change meant to change what a reader gives, and read the
// goldens' diff before committing it.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { importClaudeHistory } from "../src/agent-history-import.mjs";
import { paginateAgentThreadTurns, searchAgentThreadOccurrences, searchAgentThreads } from "../src/agent-relay.mjs";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { AgentThreadStore, interruptedTurnRecoverySafety } from "../src/agent-thread-store.mjs";
import { ContextEngine } from "../src/context-engine.mjs";
import { enrichGoal } from "../src/goal-state.mjs";
import { nativeMessagesFromThread } from "../src/native-agent-session.mjs";
import { highestProcessHandle } from "../src/native-background-processes.mjs";
import { threadHistoryEntries, threadHistoryHandoff } from "../src/thread-history-handoff.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { isTextSegment } from "../src/text-segments.mjs";
import { timelineItem } from "../src/timeline-items.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { collectVerificationEvidence } from "../src/verification-evidence-collector.mjs";
import { activityRow, isCardItem } from "../ui/src/activity-item.js";
import { historyFromItemEntries, historyFromTurns } from "../ui/src/thread-history.js";
import { cardRowsFromItemEntries, cardRowsFromTurns } from "../ui/src/turn-activity.js";
import { GOLDEN_EPOCH_MS, NEXT_HELLO, normaliseRelayRecord, recordRelayTurn } from "./fixtures/relay-golden-recorder.mjs";
import {
  IMPORTED_CLAUDE_MESSAGES, NATIVE_SEARCH_TERMS, NATIVE_SEGMENT_COUNT, NATIVE_THREAD_ID, RELAY_SEARCH_TERMS, RELAY_SEGMENT_COUNT, RELAY_THREAD_ID,
  assertMatchesStoredGolden, importedClaudeCandidate, nativeFixtureThread, nativeFixtureThreadWithSegments, relayFixtureThread,
  relayFixtureThreadWithSegments, seedThreads,
} from "./fixtures/stored-thread-fixtures.mjs";

const require=createRequire(import.meta.url);
const {DatabaseSync}=require("node:sqlite");
// The unit readers' fixtures live in no real folder: their paths are only text to these readers.
const UNIT_CWD="<fixture-root>/repo";
// A verification plan as plan-turn writes one: the tests and a command by their command lines, diagnostics of the changed source, and a
// behavioral check, which the check turn's last command answers (checkedStepId).
const VERIFICATION_PLAN={paths:["src/range.mjs"],steps:[{id:"run-tests",kind:"tests",command:"npm test",required:true},{id:"cli-tests",kind:"command",command:"npm test -- cli",required:true},{id:"diagnostics",kind:"diagnostics",required:true},{id:"behavior",kind:"behavioral",required:true}]};

const segmentsOf=thread=>thread.turns.flatMap(turn=>turn.items.filter(isTextSegment));

async function withHome(name,run){
  const home=await mkdtemp(join(tmpdir(),`trebell-stored-readers-${name}-`));
  try{return await run({...process.env,TREBELL_HOME:home},home)}finally{await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
}

// The search index's rows for a thread, in the thread's turn order and each turn's ordinal order.
function searchRows(store,thread){
  const db=new DatabaseSync(store.path);
  try{
    const order=new Map(thread.turns.map((turn,index)=>[turn.id,index]));
    const rows=db.prepare("SELECT turn_id,item_id,ordinal,kind,text FROM agent_search_fts WHERE thread_id=?").all(String(thread.id)).map(row=>({...row}));
    return rows.sort((left,right)=>(order.get(left.turn_id)-order.get(right.turn_id))||(Number(left.ordinal)-Number(right.ordinal)));
  }finally{db.close()}
}

// What each reader that works on a thread as stored gives for it (store holds it, read back as every reader reads it).
function storedReaders(store,thread,searchTerms){
  const compaction=thread.providerMeta?.nativeCompaction;
  const handoffTurns=thread.turns,newest=handoffTurns.at(-1)?.id;
  return {
    nativeHistory:{
      whole:nativeMessagesFromThread(thread),
      afterCompaction:compaction?nativeMessagesFromThread(thread,{afterTurnId:compaction.throughTurnId}):null,
    },
    handoff:{
      entries:threadHistoryEntries(handoffTurns),
      lostSession:threadHistoryHandoff(handoffTurns,{harness:"OpenCode",excludeTurnId:newest}),
      fork:threadHistoryHandoff(handoffTurns,{harness:"Muse Code",fork:true}),
      rewind:threadHistoryHandoff(handoffTurns.slice(0,-1),{harness:"Grok Build",revert:true}),
      overBudget:threadHistoryHandoff(handoffTurns,{harness:"Claude Code",budget:700}),
    },
    search:{
      rows:searchRows(store,thread),
      found:Object.fromEntries(searchTerms.map(term=>[term,store.searchCandidates(thread.runtime,term).map(candidate=>({id:candidate.id,turns:candidate.turns}))])),
      snippets:Object.fromEntries(searchTerms.map(term=>{const page=searchAgentThreads([thread],{searchTerm:term});return [term,{snippets:page.data.map(entry=>entry.snippet),nextCursor:page.nextCursor,backwardsCursor:page.backwardsCursor}]})),
      occurrences:Object.fromEntries(searchTerms.map(term=>[term,searchAgentThreadOccurrences(thread,{searchTerm:term})])),
    },
    summaryView:paginateAgentThreadTurns(thread,{itemsView:"summary",limit:40,sortDirection:"asc"}),
    others:{
      highestProcessHandle:highestProcessHandle(thread),
      restartSafety:thread.turns.map(turn=>interruptedTurnRecoverySafety(turn)),
      goal:enrichGoal({threadId:thread.id,objective:"Keep the fixture working",status:"active",createdAt:0,toolCallBudget:50},{turns:thread.turns,now:GOLDEN_EPOCH_MS}),
      verificationEvidence:thread.turns.map(turn=>collectVerificationEvidence({plan:VERIFICATION_PLAN,turnItems:turn.items,checkedStepId:"behavior"})),
    },
  };
}

// The fixture thread stored as given, read back, and what each reader gives for it.
async function readersOfSeeded(name,thread,searchTerms){
  return withHome(name,async env=>{
    seedThreads(env,[thread]);
    const store=new AgentThreadStore(env);
    try{const stored=store.get(thread.id);return {stored,readers:storedReaders(store,stored,searchTerms)}}finally{store.close()}
  });
}

// The same thread written as the relay writes one, through the store's calls: each turn's message with addTurn, its items one by one
// with addItem (a tool's item leaves the turn's search rows as they were, a message's or a reply's writes them again), and its end. Its
// search rows, for the store's choice of when to write them.
async function searchRowsWrittenItemByItem(name,fixture){
  return withHome(name,async env=>{
    const store=new AgentThreadStore(env);
    try{
      const {id}=store.create({runtime:fixture.runtime,cwd:fixture.cwd,providerSessionId:fixture.providerSessionId,name:fixture.name});
      for(const turn of fixture.turns){
        const [message,...items]=turn.items,content=message.content||[];
        store.addTurn(id,{id:turn.id,inputText:content.filter(part=>part.type==="text").map(part=>part.text).join(""),inputFiles:content.filter(part=>part.type!=="text"),startedAtMs:turn.startedAtMs});
        for(const item of items)store.addItem(id,turn.id,item);
        if(turn.status!=="inProgress")store.finishTurn(id,turn.id,{status:turn.status,error:turn.error});
      }
      return searchRows(store,store.get(id));
    }finally{store.close()}
  });
}

test("each reader of a stored Native thread gives what its golden holds, and the relay's writes index its search as when it is stored whole",async()=>{
  const fixture=nativeFixtureThread({cwd:UNIT_CWD}),{stored,readers}=await readersOfSeeded("native",fixture,NATIVE_SEARCH_TERMS);
  assert.deepEqual(stored.turns.map(turn=>turn.items.length),fixture.turns.map(turn=>turn.items.length),"the store keeps every item");
  assert.deepEqual(await searchRowsWrittenItemByItem("native-writes",fixture),readers.search.rows);
  await assertMatchesStoredGolden("native-readers",readers);
});

test("each reader of a stored relay harness thread gives what its golden holds, and the relay's writes index its search as when it is stored whole",async()=>{
  const fixture=relayFixtureThread({cwd:UNIT_CWD}),{stored,readers}=await readersOfSeeded("relay",fixture,RELAY_SEARCH_TERMS);
  assert.deepEqual(stored.turns.map(turn=>turn.items.length),fixture.turns.map(turn=>turn.items.length),"the store keeps every item");
  assert.deepEqual(await searchRowsWrittenItemByItem("relay-writes",fixture),readers.search.rows);
  await assertMatchesStoredGolden("relay-readers",readers);
});

test("each reader of a stored Native thread gives the same output, byte for byte, with the model's text stored as segments as without them",async()=>{
  const fixture=nativeFixtureThreadWithSegments({cwd:UNIT_CWD}),{stored,readers}=await readersOfSeeded("native-segments",fixture,NATIVE_SEARCH_TERMS);
  assert.equal(segmentsOf(stored).length,NATIVE_SEGMENT_COUNT,"the store keeps every segment");
  assert.deepEqual(await searchRowsWrittenItemByItem("native-segments-writes",fixture),readers.search.rows);
  await assertMatchesStoredGolden("native-readers",readers);
});

test("each reader of a stored relay harness thread gives the same output, byte for byte, with the model's text stored as segments as without them",async()=>{
  const fixture=relayFixtureThreadWithSegments({cwd:UNIT_CWD}),{stored,readers}=await readersOfSeeded("relay-segments",fixture,RELAY_SEARCH_TERMS);
  assert.equal(segmentsOf(stored).length,RELAY_SEGMENT_COUNT,"the store keeps every segment");
  assert.deepEqual(await searchRowsWrittenItemByItem("relay-segments-writes",fixture),readers.search.rows);
  await assertMatchesStoredGolden("relay-readers",readers);
});

// The ids and times an import makes for itself (the thread's id, also inside a search cursor, and the moment it was imported), as the
// relay recordings' placeholders (relay-golden-recorder.mjs normaliseRelayRecord). The root is one no output names.
function importedAsRecorded(value){
  return normaliseRelayRecord({root:"<no-folder>",sent:[],frames:[value],reads:[],framesWhileReading:[]}).frames[0];
}

test("a Claude Code session imported from its history is stored as its golden holds, and each reader of it gives what the golden holds",async()=>{
  await withHome("import",async env=>{
    const store=new AgentThreadStore(env);
    try{
      const result=await importClaudeHistory(store,importedClaudeCandidate({cwd:UNIT_CWD}),{getSessionMessagesFn:async()=>IMPORTED_CLAUDE_MESSAGES});
      assert.equal(result.status,"imported");
      const stored=store.get(result.thread.id),again=await importClaudeHistory(store,importedClaudeCandidate({cwd:UNIT_CWD}),{getSessionMessagesFn:async()=>{throw new Error("an imported session is not read again")}});
      assert.equal(again.status,"skipped");assert.equal(again.thread.id,stored.id);
      assert.deepEqual(segmentsOf(stored),[],"the import stores the replies as they were, with no segments");
      await assertMatchesStoredGolden("imported-readers",importedAsRecorded({stored,readers:storedReaders(store,stored,["retry","configurable","compaction"])}));
    }finally{store.close()}
  });
});

// A turn a Trebell restart cut off while it ran: what its harness had written (the live record) stays as a reply of its own,
// assistant-<turn>-restart<n>, numbered by the cut replies the turn already holds, and the turn ends as the restart decides.
async function cutOffByRestarts(name,thread,turnId,replies,{continueAfterRestart=true}={}){
  return withHome(name,async env=>{
    seedThreads(env,[thread]);
    const steps=[];
    for(const [index,reply] of replies.entries()){
      let store=new AgentThreadStore(env);
      try{
        if(index>0)store.restartTurn(thread.id,turnId);
        store.keepLiveTurn(thread.id,turnId,{reply,delivered:true});
      }finally{store.close()}
      store=new AgentThreadStore(env);
      try{
        const recoverable=store.reconcileRestart({continueAfterRestart}),after=store.get(thread.id);
        steps.push({recoverable,status:after.status,recovery:after.recovery??null,turn:after.turns.find(turn=>turn.id===turnId)});
      }finally{store.close()}
    }
    return steps;
  });
}
// The Native fixture with its last turn still running when Trebell stopped (its write done, so the turn may go on after a restart).
function runningNativeThread(fixture=nativeFixtureThread){
  const thread=fixture({cwd:UNIT_CWD}),last=thread.turns.at(-1);
  last.status="inProgress";last.completedAt=null;last.durationMs=null;
  last.items=last.items.map(item=>item.id==="call-n4-write"?{...item,status:"completed",success:true,contentItems:[{type:"inputText",text:"Wrote test/range.test.mjs."}],rawOutput:"Wrote test/range.test.mjs."}:item);
  return {...thread,status:{type:"active",activeFlags:[]}};
}

async function restartsOf(native,relay){
  return {
    native:await cutOffByRestarts("restart-native",runningNativeThread(native),"turn-n4",["I added the range(0,0) test to test/range.test.mjs.","The new test passes."]),
    relay:await cutOffByRestarts("restart-relay",relay({cwd:UNIT_CWD}),"turn-c5",["Half of the CLI tests ran before the restart."]),
    stopped:await cutOffByRestarts("restart-off",runningNativeThread(native),"turn-n4",["I added the range(0,0) test to test/range.test.mjs."],{continueAfterRestart:false}),
  };
}

test("a restart keeps the reply it cut off as a reply of its own, numbered by those the turn holds, as the golden holds",async t=>{
  t.mock.timers.enable({apis:["Date"],now:GOLDEN_EPOCH_MS});
  const {native,relay,stopped}=await restartsOf(nativeFixtureThread,relayFixtureThread);
  assert.deepEqual(native.map(step=>step.turn.items.filter(item=>String(item.id).startsWith("assistant-turn-n4-restart")).map(item=>item.id)),[["assistant-turn-n4-restart1"],["assistant-turn-n4-restart1","assistant-turn-n4-restart2"]]);
  await assertMatchesStoredGolden("restart-cut-replies",{native,relay,stopped});
});

test("a restart cuts off the same reply, under the same id, with the model's text stored as segments in the turn, which keeps them",async t=>{
  t.mock.timers.enable({apis:["Date"],now:GOLDEN_EPOCH_MS});
  const steps=await restartsOf(nativeFixtureThreadWithSegments,relayFixtureThreadWithSegments);
  assert.deepEqual(steps.native.map(step=>segmentsOf({turns:[step.turn]}).length),[3,3],"the turn keeps its segments through each restart");
  assert.deepEqual(steps.relay.map(step=>segmentsOf({turns:[step.turn]}).length),[1]);
  const withoutSegments=list=>list.map(step=>({...step,turn:{...step.turn,items:step.turn.items.filter(item=>!isTextSegment(item))}}));
  await assertMatchesStoredGolden("restart-cut-replies",{native:withoutSegments(steps.native),relay:withoutSegments(steps.relay),stopped:withoutSegments(steps.stopped)});
});

// What the classic window draws from what it read: the activity card rows of each turn and the conversation's messages, from a whole
// thread's turns (thread/read), from a turn page read in full and from an item page (thread/items/list), as ui/src builds them.
function classicRendering(reads){
  const answer=(method,match)=>reads.find(read=>read.method===method&&match(read.params))?.result;
  const read=answer("thread/read",params=>params.includeTurns!==false),turnPage=answer("thread/turns/list",params=>params.itemsView==="full"),items=answer("thread/items/list",params=>params.sortDirection==="asc");
  const oldestFirst=[...(turnPage?.data||[])].reverse();
  return {
    fromRead:{cards:cardRowsFromTurns(read.thread.turns),messages:historyFromTurns(read.thread.turns)},
    fromTurnPage:{cards:cardRowsFromTurns(oldestFirst),messages:historyFromTurns(oldestFirst)},
    fromItemPage:{cards:cardRowsFromItemEntries(items.data),messages:historyFromItemEntries(items.data)},
  };
}

// Every page of a paged read, each through the window, so the recording holds each page's answer and the cursors it went on with.
async function readEveryPage(window,method,params){
  let cursor=null,pages=0;
  do{const page=await window.request(method,{...params,...(cursor?{cursor}:{})});cursor=page.nextCursor;pages++}while(cursor&&pages<30);
  assert.equal(cursor,null,`${method} ends within 30 pages`);
}
// The reads a classic window makes beyond the recorder's (relay-golden-recorder.mjs classicReads): the sidebar's summary page, turn and
// item pages small enough to page through the thread, one turn's items (turnId), and the thread searches with each term.
async function pagedAndSearchReads(window,threadId,{turnId,searchTerms}){
  await window.request("thread/turns/list",{threadId,limit:20,sortDirection:"desc"});
  await readEveryPage(window,"thread/turns/list",{threadId,limit:2,sortDirection:"asc",itemsView:"full"});
  await readEveryPage(window,"thread/items/list",{threadId,limit:4,sortDirection:"asc"});
  await readEveryPage(window,"thread/items/list",{threadId,limit:3,sortDirection:"desc"});
  await window.request("thread/items/list",{threadId,turnId,limit:150});
  await window.request("thread/list",{});
  for(const searchTerm of searchTerms){
    await window.request("thread/search",{searchTerm});
    await window.request("thread/searchOccurrences",{threadId,searchTerm,limit:50});
  }
}

// The stored Native thread on the real relay, as a classic window reads it, forks it, rewinds the fork and renames it. thread/resume (in
// the recorder's reads) starts its Native session from the stored history; no model is asked anything. segments: how many the stored
// thread holds, and so the fork, which copies its turns.
function storedNativeScenario(thread,{segments=0}={}){
  return {
    searchTerm:"range",
    async open({root}){
      const repo=join(root,"repo");await mkdir(repo,{recursive:true});
      const env={...process.env,TREBELL_HOME:join(root,"home")};
      seedThreads(env,[thread({cwd:repo})]);
      const state=new TrebellStateStore(env);state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",modelProvider:"openai",activeEnvironmentId:null});
      const runtimeManager=new AgentRuntimeManager({state,env}),threadStore=new AgentThreadStore(env);
      const nativeProviderTurn=async()=>{throw new Error("no model is asked anything while a stored thread is read")};
      return {relayOptions:{runtimeManager,threadStore,state,contextEngine:new ContextEngine(),nativeProviderTurn},close(){threadStore.close?.();state.close?.()}};
    },
    async play({window,relayOptions}){
      assert.equal(segmentsOf(relayOptions.threadStore.get(NATIVE_THREAD_ID)).length,segments,"the store holds the thread's segments");
      await pagedAndSearchReads(window,NATIVE_THREAD_ID,{turnId:"turn-n2",searchTerms:NATIVE_SEARCH_TERMS});
      const {thread:fork}=await window.request("thread/fork",{threadId:NATIVE_THREAD_ID});
      assert.equal(segmentsOf(relayOptions.threadStore.get(fork.id)).length,segments,"the fork keeps the segments of the turns it copied");
      await window.request("thread/read",{threadId:fork.id});
      await window.request("thread/revert",{threadId:fork.id,beforeTurnId:"turn-n4"});
      await window.request("thread/name/set",{threadId:NATIVE_THREAD_ID,name:"Fix the range bug for good"});
      return NATIVE_THREAD_ID;
    },
  };
}

// The stored relay harness thread (OpenCode) on the real relay, as a classic window reads it, Force stops its running turn and renames
// it. OpenCode starts no session for a read (the relay opens its conversation with the thread's next turn). segments: how many the stored
// thread holds.
function storedRelayScenario(thread,{segments=0}={}){
  return {
    searchTerm:"verbose",
    async open({root}){
      const repo=join(root,"repo");await mkdir(repo,{recursive:true});
      const env={...process.env,TREBELL_HOME:join(root,"home")};
      seedThreads(env,[thread({cwd:repo})]);
      const instance={id:"opencode-default",kind:"opencode",displayName:"OpenCode",enabled:true};
      const runtimeManager={
        instances:()=>[{...instance}],activeInstance:()=>({...instance}),activeRuntime:()=>"opencode",compatibleInstanceIds:()=>[instance.id],
        probe:async()=>({id:instance.id,name:"OpenCode",available:true,authenticated:true,version:"1.18.32"}),
        runtimeCwd:cwd=>cwd,processSpawner:()=>null,remoteIo:()=>null,childEnv:()=>({...process.env}),executable:()=>"opencode",
      };
      const meta=new Map(),state={settings:()=>({activeEnvironmentId:null}),threadMeta:id=>meta.get(id)||{},updateThreadMeta:(id,patch)=>{const next={...(meta.get(id)||{}),...patch};meta.set(id,next);return next},recordUsage:()=>{}};
      const threadStore=new AgentThreadStore(env);
      return {relayOptions:{runtimeManager,threadStore,state},close(){threadStore.close?.()}};
    },
    async play({window,relayOptions}){
      assert.equal(segmentsOf(relayOptions.threadStore.get(RELAY_THREAD_ID)).length,segments,"the store holds the thread's segments");
      await pagedAndSearchReads(window,RELAY_THREAD_ID,{turnId:"turn-c1",searchTerms:RELAY_SEARCH_TERMS});
      const ended=window.waitFor(frame=>frame.method==="turn/completed");
      await window.request("turn/forceStop",{threadId:RELAY_THREAD_ID});await ended;
      await window.request("thread/name/set",{threadId:RELAY_THREAD_ID,name:"Add a verbose flag to the CLI"});
      return RELAY_THREAD_ID;
    },
  };
}

// A recording of the scenario on the relay, with what the classic window draws from its reads.
async function recordStoredThread(t,scenario){
  const record=normaliseRelayRecord(await recordRelayTurn(t,scenario));
  return {...record,rendering:classicRendering(record.reads)};
}

test("a classic window reads a stored Native thread, forks it, rewinds the fork and renames it as the golden holds, and draws what the golden holds",{timeout:120_000},async t=>{
  await assertMatchesStoredGolden("native-classic-window",await recordStoredThread(t,storedNativeScenario(nativeFixtureThread)));
});

test("a classic window reads a stored relay harness thread, Force stops its running turn and renames it as the golden holds, and draws what the golden holds",{timeout:120_000},async t=>{
  await assertMatchesStoredGolden("relay-classic-window",await recordStoredThread(t,storedRelayScenario(relayFixtureThread)));
});

// WIRE-COEXIST-05: a classic window gets no textSegment item in any answer or frame, and everything it gets is what it got for the same
// thread without them: every read, page and cursor, the fork and the rewind of a thread that has them, and the end of a turn that had
// them.
test("a classic window gets the same answers and frames, byte for byte, for a stored Native thread with the model's text stored as segments as without them",{timeout:120_000},async t=>{
  const record=await recordStoredThread(t,storedNativeScenario(nativeFixtureThreadWithSegments,{segments:NATIVE_SEGMENT_COUNT}));
  assert.doesNotMatch(JSON.stringify(record),/textSegment/);
  await assertMatchesStoredGolden("native-classic-window",record);
});

test("a classic window gets the same answers and frames, byte for byte, for a stored relay harness thread with the model's text stored as segments as without them",{timeout:120_000},async t=>{
  const record=await recordStoredThread(t,storedRelayScenario(relayFixtureThreadWithSegments,{segments:RELAY_SEGMENT_COUNT}));
  assert.doesNotMatch(JSON.stringify(record),/textSegment/);
  await assertMatchesStoredGolden("relay-classic-window",record);
});

// What each read gives of the thread's turns and items, apart from the thread's own fields: Native's first thread/resume of a recording
// starts the thread's session, which changes the thread's session fields between the classic window's reads and the new UI window's.
// A page's cursors name the newest or oldest item of the window's own view, which differs where a segment or a reply item is.
const readTurnsAndItems=reads=>reads.map(({method,params,result,error})=>({method,params,turns:result?.thread?.turns,data:result?.data,error}));
// value with the items test picks taken out of every turn's items and every page of items it holds (thread/items/list's {turnId, item}).
function withoutItems(value,test){
  if(Array.isArray(value))return value.filter(entry=>!(entry&&typeof entry==="object"&&"turnId" in entry&&"item" in entry&&test(entry.item))).map(entry=>withoutItems(entry,test));
  if(!value||typeof value!=="object")return value;
  return Object.fromEntries(Object.entries(value).map(([key,child])=>[key,key==="items"&&Array.isArray(child)?child.filter(item=>!test(item)).map(item=>withoutItems(item,test)):withoutItems(child,test)]));
}
// WIRE-COEXIST-05 a with WIRE-HELLO-01 and WIRE-SEGMENT-01 to WIRE-SEGMENT-03: with a window of the new UI connected too, whose hello
// switches the timeline and segments on, the classic window still gets its golden for the thread with segments. The new UI's window
// reads the stored segments in their places, and not the reply items the thread's final segments hold, whose text those segments give;
// apart from those, and the thread feed's changes of the threads the scenario forks, stops and renames (WIRE-FEED-02), it gets the same
// frames, and reads the same turns and items, as the classic window. fixture: the stored thread.
async function assertNewWindowReadsSegments(t,scenario,golden,fixture){
  const raw=await recordRelayTurn(t,scenario,{nextWindow:true}),record=normaliseRelayRecord(raw);
  await assertMatchesStoredGolden(golden,{...record,rendering:classicRendering(record.reads)});
  assert.doesNotMatch(JSON.stringify({frames:raw.frames,reads:raw.reads}),/textSegment/,"the classic window gets no segment");
  const {hello,reads}=raw.next,isFeedFrame=frame=>frame.method==="trebell/threads/changed";
  const feed=raw.next.frames.filter(isFeedFrame),frames=raw.next.frames.filter(frame=>!isFeedFrame(frame));
  assert.ok(feed.length>=1,"the feed's changes of the scenario's threads");
  for(const frame of feed)assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame));
  assert.deepEqual(raw.frames.filter(isFeedFrame),[],"the classic window gets none of them");
  assert.deepEqual(hello.result?.features,["timeline","streamIdentity","segments","phases","submit","threadFeed","itemRead","toolAccess"],"the new UI's window says hello: "+JSON.stringify(hello));
  // The reply items the stored thread's final segments hold (WIRE-SEGMENT-03): a final segment that was not replaced names one.
  const stored=fixture({cwd:"/fixture"}),held=new Set(segmentsOf(stored).filter(item=>item.phase==="final"&&!item.superseded&&item.reply).map(item=>item.reply.itemId));
  assert.ok(held.size>=2,"the fixture's final segments hold replies");
  // A step comes in the timeline's own form (WIRE-SHAPE-02, tests/timeline-items.test.mjs), made from the item the classic window reads.
  const inForm=value=>Array.isArray(value)?value.map(inForm):!value||typeof value!=="object"?value:typeof value.type==="string"&&typeof value.id==="string"?timelineItem(value):Object.fromEntries(Object.entries(value).map(([key,entry])=>[key,inForm(entry)]));
  const plain=value=>withoutItems(value,isTextSegment),classic=value=>inForm(withoutItems(value,item=>item?.type==="agentMessage"&&held.has(item.id)));
  assert.deepEqual(plain(frames),classic(raw.frames.filter(frame=>frame.method!==undefined)),"the new UI's window gets every frame but the classic window's own answers, with the turns' segments in place of the replies they hold");
  assert.deepEqual(plain(readTurnsAndItems(reads)),classic(readTurnsAndItems(raw.reads)),"the new UI's window reads the turns and items the classic window reads, with the segments in place of the replies they hold");
  // The whole read gives every stored item in its place, segments included, but the replies the final segments hold.
  const whole=reads.find(read=>read.method==="thread/read"&&read.params.includeTurns!==false).result.thread;
  assert.deepEqual(whole.turns.map(turn=>turn.items.map(item=>item.id)),stored.turns.map(turn=>turn.items.filter(item=>!(item.type==="agentMessage"&&held.has(item.id))).map(item=>item.id)));
  assert.equal(segmentsOf(whole).length,segmentsOf(stored).length);
}

test("a window of the new UI connected too reads the segments of a stored Native thread in their places, without the replies they hold, and the classic window still gets its golden",{timeout:120_000},async t=>{
  await assertNewWindowReadsSegments(t,storedNativeScenario(nativeFixtureThreadWithSegments,{segments:NATIVE_SEGMENT_COUNT}),"native-classic-window",nativeFixtureThreadWithSegments);
});

test("a window of the new UI connected too reads the segments of a stored relay harness thread in their places, without the replies they hold, and the classic window still gets its golden",{timeout:120_000},async t=>{
  await assertNewWindowReadsSegments(t,storedRelayScenario(relayFixtureThreadWithSegments,{segments:RELAY_SEGMENT_COUNT}),"relay-classic-window",relayFixtureThreadWithSegments);
});

// WIRE-HELLO-01 c: a window whose hello switches the timeline on but not segments gets no segment of a thread that has them: it gets the
// classic window's frames and reads the turns and items the classic window reads, and the classic window still gets its golden.
async function assertTimelineWindowGetsNoSegments(t,scenario,golden){
  const raw=await recordRelayTurn(t,scenario,{nextWindow:true,nextHello:{...NEXT_HELLO,accepts:["timeline"]}}),record=normaliseRelayRecord(raw);
  await assertMatchesStoredGolden(golden,{...record,rendering:classicRendering(record.reads)});
  const {hello,frames,reads}=raw.next;
  assert.deepEqual(hello.result?.features,["timeline"],"the new UI's window says hello: "+JSON.stringify(hello));
  assert.doesNotMatch(JSON.stringify(raw.next),/textSegment/);
  assert.deepEqual(frames,raw.frames.filter(frame=>frame.method!==undefined),"the new UI's window gets every frame but the classic window's own answers");
  assert.deepEqual(readTurnsAndItems(reads),readTurnsAndItems(raw.reads),"the new UI's window reads the turns and items the classic window reads");
}

test("a window of the new UI that takes the timeline but not segments gets no segment of a stored Native thread that has them, in a frame or a read, and the classic window still gets its golden",{timeout:120_000},async t=>{
  await assertTimelineWindowGetsNoSegments(t,storedNativeScenario(nativeFixtureThreadWithSegments,{segments:NATIVE_SEGMENT_COUNT}),"native-classic-window");
});

test("a window of the new UI that takes the timeline but not segments gets no segment of a stored relay harness thread that has them, in a frame or a read, and the classic window still gets its golden",{timeout:120_000},async t=>{
  await assertTimelineWindowGetsNoSegments(t,storedRelayScenario(relayFixtureThreadWithSegments,{segments:RELAY_SEGMENT_COUNT}),"relay-classic-window");
});

// The classic window shows a step for every item of a kind it does not know as a generic activity row, titled "Agent activity": an item
// of a new kind that reached it would show so, next to the turn's own text. So the relay must leave the new kinds out of what a classic
// window gets.
test("the classic window draws an item of a kind it does not know as a generic activity row in the turn's card",()=>{
  const item={type:"textSegment",id:"segment-turn-n2-1",phase:"commentary",text:"I will read src/range.mjs first, then the tests.",reply:null,superseded:null};
  assert.equal(isCardItem(item),true);
  const row=activityRow(item,{turnId:"turn-n2"});
  assert.deepEqual({id:row.id,kind:row.kind,title:row.title,output:row.output,turnId:row.turnId,fromItem:row.fromItem},{id:"segment-turn-n2-1",kind:"textSegment",title:"Agent activity",output:"",turnId:"turn-n2",fromItem:true});
  const cards=cardRowsFromTurns([{id:"turn-n2",items:[{type:"userMessage",id:"user-turn-n2",content:[{type:"text",text:"Fix it."}]},item]}]);
  assert.deepEqual(cards["turn-n2"].map(entry=>[entry.id,entry.title]),[["segment-turn-n2-1","Agent activity"]]);
});
