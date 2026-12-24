// What Trebell says of a compaction (docs/ui-spec/15-wire.md WIRE-COMPACT-01): how full the context was before it and is after it, and
// where it happened, whichever harness made it.
import test from "node:test";
import assert from "node:assert/strict";
import { compactionsOfTurns, contextReading, createContextRoom, createThreadCompactions } from "../src/thread-compactions.mjs";
import { frameIssues, knownTimelineItem } from "../src/ui-protocol/index.mjs";

const usage=(tokens,window=200_000)=>({total:{totalTokens:tokens},last:{totalTokens:tokens,inputTokens:tokens},modelContextWindow:window});

test("WIRE-COMPACT-01: the context's room is what the meter reads before a compaction, and after it the harness's own count, else the last lower reading while it ran, else the first one after",()=>{
  assert.deepEqual(contextReading(usage(49_100)),{tokens:49_100,window:200_000});
  assert.deepEqual(contextReading({last:{totalTokens:12_000,inputTokens:0},modelContextWindow:null}),{tokens:12_000,window:null},"Codex's estimate after a compaction");
  assert.equal(contextReading(null),null);assert.equal(contextReading({last:{totalTokens:0}}),null);
  const room=createContextRoom(usage(164_000));
  room.begin();assert.deepEqual(room.end({before:166_000,after:21_000}),{before:166_000,after:21_000,window:200_000},"the harness's word");
  assert.equal(room.read(usage(22_000)),null,"nothing is due");
  room.read(usage(150_000));room.begin({id:"a"});assert.equal(room.read(usage(152_000)),null,"the summary's own request");assert.equal(room.read(usage(18_000)),null);
  assert.deepEqual(room.end(),{before:150_000,after:18_000,window:200_000});
  room.read(usage(140_000));room.begin({id:"b"});assert.deepEqual(room.end({},{turnId:"u1"}),{before:140_000,window:200_000});
  assert.equal(room.read(usage(140_000)),null,"a reading from before it says nothing of what is left");
  assert.deepEqual(room.read(usage(16_000)),{place:{id:"b",turnId:"u1"},context:{before:140_000,after:16_000,window:200_000}});assert.equal(room.read(usage(15_000)),null,"once");
  room.read(usage(90_000));room.begin();room.drop();assert.equal(room.read(usage(20_000)),null,"one that failed freed nothing");
  const fresh=createContextRoom();assert.equal(fresh.end(),null,"nothing is known, so nothing is said");
});

function world(turns=[{id:"u1",status:"inProgress",items:[]}],patch={}){
  const thread={id:"th",turns,providerMeta:{},tokenUsage:usage(160_000),...patch},sent=[],segments={features:new Set(["segments"])};let id=0;
  const threadStore={
    addItem(_thread,turnId,item){const turn=thread.turns.find(entry=>entry.id===turnId),at=turn.items.findIndex(entry=>entry.id===item.id);if(at<0)turn.items.push(item);else turn.items[at]={...turn.items[at],...item}},
    update(_id,change){Object.assign(thread,change)},
  };
  const compactions=createThreadCompactions({threadStore,peek:()=>thread,now:()=>1000,newId:()=>String(++id),
    emit:(method,params,shape)=>{sent.push(["classic",method,params]);const mine=shape?.(segments)??{method,params};assert.deepEqual(frameIssues(mine,{from:"server"}),[]);sent.push(["new",mine.method,mine.params])},
    emitSegment:(method,params)=>{assert.deepEqual(frameIssues({method,params},{from:"server"}),[]);sent.push(["new",method,params])}});
  return {thread,sent,compactions,items:()=>thread.turns.at(-1).items,of:who=>sent.filter(([to])=>to===who).map(([,method,params])=>[method,params.item??params.compaction??null])};
}

test("WIRE-COMPACT-01: a compaction in a turn is an item of it from its start to its end, and gets how full the context is after it with the next request, which only a window of the new UI is told",()=>{
  const {compactions,items,of}=world();
  compactions.step("th","u1",{compactionId:"c1",status:"in_progress"});compactions.step("th","u1",{compactionId:"c1",status:"in_progress"});
  assert.deepEqual(items(),[{type:"contextCompaction",id:"compaction-c1",status:"inProgress"}]);
  compactions.step("th","u1",{compactionId:"c1",status:"completed"});compactions.read("th",usage(20_000));
  const done={type:"contextCompaction",id:"compaction-c1",status:"completed",context:{before:160_000,after:20_000,window:200_000}};
  assert.deepEqual(items(),[done]);assert.equal(knownTimelineItem.safeParse(done).success,true);
  assert.deepEqual(of("classic").map(([method])=>method),["item/started","item/completed"]);assert.deepEqual(of("new").at(-1),["item/completed",done]);
  // A harness that tells only the end of one, and one that failed.
  compactions.step("th","u1",{compactionId:"c2",status:"completed",before:150_000,after:30_000});compactions.step("th","u1",{compactionId:"c2",status:"completed"});
  compactions.step("th","u1",{compactionId:"c3",status:"in_progress"});compactions.step("th","u1",{compactionId:"c3",status:"failed",error:"The summary was empty."});
  compactions.step("th","u1",{compactionId:"c4",status:"in_progress"});compactions.step("th","u1",{compactionId:"c4",status:"cancelled"});
  assert.deepEqual(items().slice(1),[{type:"contextCompaction",id:"compaction-c2",status:"completed",context:{before:150_000,after:30_000,window:200_000}},{type:"contextCompaction",id:"compaction-c3",status:"failed",reason:"The summary was empty."},{type:"contextCompaction",id:"compaction-c4",status:"stopped"}]);
});

test("WIRE-COMPACT-01: a harness's own word on the compaction of a turn that Trebell started for it is on the item that turn holds already",()=>{
  const {compactions,items}=world();
  compactions.step("th","u1",{compactionId:"u1",status:"in_progress"});compactions.step("th","u1",{compactionId:"theirs",status:"in_progress"});compactions.step("th","u1",{compactionId:"theirs",status:"completed"});compactions.step("th","u1",{compactionId:"u1",status:"completed"});
  assert.deepEqual(items().map(item=>[item.id,item.status]),[["compaction-u1","completed"]]);
});

test("WIRE-COMPACT-01: one between two turns is kept with its thread, with what it freed, and a classic window is told of it as ever",()=>{
  const {thread,compactions,of,sent}=world([{id:"u1",status:"completed",items:[]}]);
  compactions.begin("th");compactions.done("th");
  assert.deepEqual(thread.providerMeta.lastCompaction,{id:"compaction-1",context:{before:160_000,window:200_000},throughTurnId:"u1",createdAt:1000});
  assert.deepEqual(sent.find(([to])=>to==="classic"),["classic","thread/compacted",{threadId:"th"}]);assert.deepEqual(of("new"),[["thread/compacted",{id:"compaction-1",context:{before:160_000,window:200_000}}]]);
  compactions.read("th",usage(12_000));const freed={before:160_000,after:12_000,window:200_000};
  assert.deepEqual(thread.providerMeta.lastCompaction.context,freed);assert.deepEqual(of("new").at(-1),["thread/compacted",{id:"compaction-1",context:freed}]);assert.equal(of("classic").length,1);
  // One that failed leaves the one before it, and one a harness makes by itself between turns is told once it went through.
  compactions.begin("th");compactions.failed("th");assert.equal(thread.providerMeta.lastCompaction.id,"compaction-1");
  compactions.step("th","u1",{compactionId:"own",status:"in_progress"});assert.equal(thread.turns[0].items.length,0);
  compactions.step("th","u1",{compactionId:"own",status:"completed",before:120_000,after:9_000});assert.deepEqual(thread.providerMeta.lastCompaction.context,{before:120_000,after:9_000,window:200_000});
  assert.deepEqual(compactionsOfTurns({a:1,lastCompaction:{throughTurnId:"u1"}},[{id:"u1"}]),{a:1,lastCompaction:{throughTurnId:"u1"}});
  assert.deepEqual(compactionsOfTurns({a:1,lastCompaction:{throughTurnId:"u2"}},[{id:"u1"}]),{a:1},"its turn is gone");
});

test("WIRE-COMPACT-01: Trebell Native's compaction keeps what it freed with its brief, and a classic window gets its frame as before",()=>{
  const {thread,compactions,sent}=world([{id:"u1",status:"completed",items:[]}]);
  compactions.begin("th");const compaction=compactions.native("th",{id:"native-compact-9",summary:"Keep the parser.",throughTurnId:"u1",createdAt:7});thread.providerMeta={nativeCompaction:compaction};
  assert.deepEqual(compaction.context,{before:160_000,window:200_000});compactions.tellNative("th",compaction);
  assert.deepEqual(sent,[["classic","thread/compacted",{threadId:"th",compaction:{id:"native-compact-9",throughTurnId:"u1",createdAt:7}}],["new","thread/compacted",{threadId:"th",compaction:{id:"native-compact-9",throughTurnId:"u1",createdAt:7,context:{before:160_000,window:200_000}}}]]);
  compactions.read("th",usage(14_000));assert.deepEqual(thread.providerMeta.nativeCompaction,{...compaction,context:{before:160_000,after:14_000,window:200_000}});
});
