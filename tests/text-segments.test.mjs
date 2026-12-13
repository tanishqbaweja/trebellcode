// The textSegment kind as the thread store keeps it (src/text-segments.mjs) and the classic view of what the relay sends: a stored
// segment has the shape a timeline read gives (docs/ui-spec/15-wire.md WIRE-SEGMENT-01), and a classic window's answers and frames hold
// none (WIRE-COEXIST-05). The readers of stored threads are checked against their goldens in tests/stored-thread-readers.test.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import {
  SEGMENT_PHASES, SUPERSEDED_REASONS, TEXT_SEGMENT, classicAnswer, classicFrame, isTextSegment, storedTextSegment, textSegmentId,
  threadWithoutTextSegments, turnWithoutTextSegments, withoutTextSegments,
} from "../src/text-segments.mjs";
import { SEGMENT_PHASES as WIRE_PHASES, SUPERSEDED_REASONS as WIRE_REASONS, textSegmentItem } from "../src/ui-protocol/items.mjs";

test("a stored segment holds its id, phase, text, reply and replaced mark, in the shape the wire contract gives a textSegment",()=>{
  const commentary=storedTextSegment({turnId:"tu-7",number:1,phase:"commentary",text:"I'll read the parser first."});
  assert.deepEqual(commentary,{type:"textSegment",id:"segment-tu-7-1",phase:"commentary",text:"I'll read the parser first.",reply:null,superseded:null});
  const final=storedTextSegment({turnId:"tu-7",number:2,phase:"final",text:"The offsets now count from the start of the line.\n",reply:{itemId:"assistant-tu-7",offset:0}});
  assert.deepEqual(final.reply,{itemId:"assistant-tu-7",offset:0});
  const replaced=storedTextSegment({turnId:"tu-9",number:3,phase:"final",text:"The offsets count from the line's start.",superseded:{reason:"replaced"}});
  assert.deepEqual(replaced.superseded,{reason:"replaced"});assert.equal(replaced.reply,null);
  for(const segment of [commentary,final,replaced])assert.deepEqual(textSegmentItem.parse(segment),segment);
  assert.equal(textSegmentId("tu-7",12),"segment-tu-7-12");
  assert.equal(TEXT_SEGMENT,"textSegment");assert.equal(isTextSegment(final),true);
  assert.equal(isTextSegment({type:"agentMessage",id:"assistant-tu-7",text:"x"}),false);assert.equal(isTextSegment(null),false);
});

test("the stored kind's phases and replaced marks are the wire contract's",()=>{
  assert.deepEqual([...SEGMENT_PHASES],[...WIRE_PHASES]);
  assert.deepEqual([...SUPERSEDED_REASONS],[...WIRE_REASONS]);
  for(const reason of SUPERSEDED_REASONS)assert.deepEqual(textSegmentItem.parse(storedTextSegment({turnId:"t",number:1,phase:"commentary",text:"",superseded:{reason}})).superseded,{reason});
});

test("a segment that is open, unnumbered, replaced while it names a reply, or otherwise not in its stored shape is refused",()=>{
  const base={turnId:"tu-1",number:1,phase:"commentary",text:"Reading."};
  for(const [change,words] of [
    [{turnId:""},/belongs to a turn/],[{number:0},/numbered from 1/],[{number:1.5},/numbered from 1/],
    [{phase:null},/stored once it closes/],[{phase:"draft"},/stored once it closes/],[{text:42},/as a string/],
    [{reply:{itemId:"assistant-tu-1",offset:-1}},/offset a whole number/],[{reply:{itemId:"",offset:0}},/names its reply/],
    [{superseded:{reason:"withdrawn"}},/with a reason/],
    [{superseded:{reason:"restart"},reply:{itemId:"assistant-tu-1",offset:0}},/no part of the reply/],
  ])assert.throws(()=>storedTextSegment({...base,...change}),words,JSON.stringify(change));
});

const user={type:"userMessage",id:"user-tu-1",content:[{type:"text",text:"Fix it."}]};
const call={type:"dynamicToolCall",id:"call_a1",namespace:"trebell_workspace",tool:"read_file",arguments:{path:"a.js"},status:"completed"};
const segment=storedTextSegment({turnId:"tu-1",number:1,phase:"commentary",text:"I'll read a.js."});
const reply={type:"agentMessage",id:"assistant-tu-1",text:"Fixed.",phase:null};

test("a turn's items without segments are the same list when it has none, and the turn and thread the same objects",()=>{
  const items=[user,call,reply];assert.equal(withoutTextSegments(items),items);
  assert.deepEqual(withoutTextSegments([user,segment,call,reply]),items);
  assert.equal(withoutTextSegments(undefined),undefined);
  const turn={id:"tu-1",items},thread={id:"th-1",turns:[turn]};
  assert.equal(turnWithoutTextSegments(turn),turn);assert.equal(threadWithoutTextSegments(thread),thread);
  const withSegment={id:"th-1",turns:[{id:"tu-1",items:[user,segment,call,reply]}]},read=threadWithoutTextSegments(withSegment);
  assert.deepEqual(read,thread);assert.equal(withSegment.turns[0].items.length,4,"the stored thread is left as it is");
  assert.equal(threadWithoutTextSegments({id:"th-2"}).turns,undefined,"a thread read without its turns keeps none");
});

test("a classic window's answers carry no segment in a thread, a turn, a page of turns or a page of items, and an answer without one is passed on as it is",()=>{
  const turn={id:"tu-1",status:"completed",items:[user,segment,call,reply]},clean={...turn,items:[user,call,reply]};
  assert.deepEqual(classicAnswer("thread/read",{thread:{id:"th-1",turns:[turn]}}),{thread:{id:"th-1",turns:[clean]}});
  assert.deepEqual(classicAnswer("thread/fork",{thread:{id:"th-2",turns:[turn]}}),{thread:{id:"th-2",turns:[clean]}});
  assert.deepEqual(classicAnswer("turn/start",{turn}),{turn:clean});
  assert.deepEqual(classicAnswer("thread/turns/list",{data:[turn],nextCursor:null}),{data:[clean],nextCursor:null});
  assert.deepEqual(classicAnswer("thread/items/list",{data:turn.items.map(item=>({turnId:"tu-1",item})),nextCursor:null}),{data:clean.items.map(item=>({turnId:"tu-1",item})),nextCursor:null});
  for(const [method,answer] of [["thread/read",{thread:{id:"th-1",turns:[clean]}}],["thread/list",{data:[{id:"th-1",turns:[]}],nextCursor:null}],["thread/turns/list",{data:[clean]}],["thread/items/list",{data:[{turnId:"tu-1",item:call}]}],["thread/archive",{thread:{id:"th-1",turns:[clean]}}],["turn/interrupt",{ok:true}]])assert.equal(classicAnswer(method,answer),answer,method);
  assert.equal(classicAnswer("thread/read",null),null);
  assert.equal(Object.hasOwn(classicAnswer("thread/read",{thread:{id:"th-1",turns:[turn]}}),"turn"),false,"an answer gains no key it did not have");
});

test("a classic window's frames carry no segment: a segment's own start and end are not sent, and a turn's end or a fork carry their items without segments",()=>{
  assert.equal(classicFrame("item/started",{threadId:"th-1",turnId:"tu-1",item:{...segment,phase:null,text:""}}),null);
  assert.equal(classicFrame("item/completed",{threadId:"th-1",turnId:"tu-1",item:segment}),null);
  const done={threadId:"th-1",turnId:"tu-1",item:call};assert.equal(classicFrame("item/completed",done),done);
  const turn={id:"tu-1",status:"completed",items:[user,segment,call,reply]};
  assert.deepEqual(classicFrame("turn/completed",{threadId:"th-1",turn}),{threadId:"th-1",turn:{...turn,items:[user,call,reply]}});
  assert.deepEqual(classicFrame("thread/started",{thread:{id:"th-2",turns:[turn]}}),{thread:{id:"th-2",turns:[{...turn,items:[user,call,reply]}]}});
  const status={threadId:"th-1",status:{type:"idle"}};assert.equal(classicFrame("thread/status/changed",status),status);
});
