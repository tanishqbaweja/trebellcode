// What a classic window receives from the agent relay today, kept as golden files (tests/goldens/relay/): later work changes what new
// windows receive, and these tests say whether a classic window still receives exactly the frames and read answers it does now. Each
// test replays one scripted turn through the real relay (tests/fixtures/relay-golden-scenarios.mjs, recorded by
// tests/fixtures/relay-golden-recorder.mjs) and compares the recording with its golden byte for byte.
// To record the goldens again, run this file with UPDATE_GOLDENS=1 (in Git Bash: UPDATE_GOLDENS=1 node --import tsx --test
// tests/relay-goldens.test.mjs). Do it only for a change that is meant to change what classic windows receive, and read the goldens'
// diff before committing it: the tests then pass whatever the relay sends.
import test from "node:test";
import assert from "node:assert/strict";
import { GOLDEN_EPOCH_MS, NEXT_HELLO, assertMatchesGolden, countingIds, normaliseRelayRecord, recordRelayTurn } from "./fixtures/relay-golden-recorder.mjs";
import { NATIVE_ANSWER, NATIVE_PREAMBLE, claudeTurn, nativeTurn, openCodeTurn } from "./fixtures/relay-golden-scenarios.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";

test("a Trebell Native turn with text, a tool call and more text sends a classic window what its golden holds",{timeout:60_000},async t=>{
  await assertMatchesGolden("native-text-tool-text",await recordRelayTurn(t,nativeTurn));
});

test("a Claude Code turn with a tool call sends a classic window what its golden holds",{timeout:60_000},async t=>{
  await assertMatchesGolden("claude-tool-call",await recordRelayTurn(t,claudeTurn));
});

test("an OpenCode turn with a tool call sends a classic window what its golden holds",{timeout:60_000},async t=>{
  await assertMatchesGolden("opencode-tool-call",await recordRelayTurn(t,openCodeTurn));
});

// WIRE-COEXIST-05 a and WIRE-HELLO-01 b, c: with a window of the new UI connected too, whose hello switches the timeline and Native's
// text as segments on (every feature the relay has), the classic window still receives exactly its golden. The new UI's window gets the
// same frames for a relay harness's turn, whose text no harness gives as segments yet (S2-2), and its reads of the finished thread are
// those of the classic window, which match the wire contract. A window that accepts the timeline alone gets no trebell/ frame and no
// offset it did not get before.
async function assertGoldenWithNextWindow(t,name,scenario){
  const record=await recordRelayTurn(t,scenario,{nextWindow:true});
  await assertMatchesGolden(name,record);
  const {hello,frames,reads}=record.next;
  assert.deepEqual(hello.result?.features,["timeline","segments"],"the new UI's window says hello: "+JSON.stringify(hello));
  assert.deepEqual(frames.filter(frame=>String(frame.method).startsWith("trebell/")),[]);
  for(const {method,params:_params,...answer} of reads)assert.deepEqual(frameIssues({id:1,...answer},{from:"server",method}),[],method);
  return record;
}
async function assertSameFramesWithNextWindow(t,name,scenario){
  const {frames:classicFrames,reads:classicReads,next:{frames,reads}}=await assertGoldenWithNextWindow(t,name,scenario);
  assert.deepEqual(frames,classicFrames.filter(frame=>frame.method!==undefined),"the new UI's window gets every frame but the classic window's own answers");
  assert.deepEqual(reads,classicReads);
}

// The frames that carry the model's text: for a window that reads segments, a segment's start, deltas and end; for a classic window,
// the drafts, their resets, the reply's deltas and the reply item.
const isSegment=item=>item?.type==="textSegment";
const segmentFrame=frame=>((frame.method==="item/started"||frame.method==="item/completed")&&isSegment(frame.params?.item))||(frame.method==="item/agentMessage/delta"&&String(frame.params?.itemId||"").startsWith("segment-"));
const classicTextFrame=frame=>frame.method==="item/agentMessage/delta"||frame.method==="item/agentMessage/reset"||(frame.method==="item/completed"&&frame.params?.item?.type==="agentMessage");
// value with the items test picks taken out of every turn's items and every page of items it holds (thread/items/list's {turnId, item}).
function withoutItems(value,test){
  if(Array.isArray(value))return value.filter(entry=>!(entry&&typeof entry==="object"&&"turnId" in entry&&"item" in entry&&test(entry.item))).map(entry=>withoutItems(entry,test));
  if(!value||typeof value!=="object")return value;
  return Object.fromEntries(Object.entries(value).map(([key,child])=>[key,key==="items"&&Array.isArray(child)?child.filter(item=>!test(item)).map(item=>withoutItems(item,test)):withoutItems(child,test)]));
}
// What a read gives of turns and items: its cursors name the newest or oldest item of the window's own view, which differs where a
// segment or the reply item is.
const readTurnsAndItems=reads=>reads.map(({method,params,result,error})=>({method,params,turns:result?.thread?.turns,data:result?.data,error}));

// WIRE-SEGMENT-01 to WIRE-SEGMENT-03 on the recorded Native turn: the new UI's window gets the model's text as two segments, the
// preamble the tool call closed as commentary and the answer as the final one, which names the reply, in place of the classic window's
// draft, reset, reply deltas and reply item; every other frame is the classic window's, in the same order, and a read gives the turn's
// items as its frames built them, the reply item left out. The classic window still gets its golden.
test("a Trebell Native turn sends a classic window what its golden holds while a window of the new UI is connected too, which gets the turn's text as segments and every other frame and read the same",{timeout:60_000},async t=>{
  const {frames:classicFrames,reads:classicReads,next:{frames,reads}}=await assertGoldenWithNextWindow(t,"native-text-tool-text",nativeTurn);
  const notifications=classicFrames.filter(frame=>frame.method!==undefined);
  assert.deepEqual(withoutItems(frames.filter(frame=>!segmentFrame(frame)),isSegment),withoutItems(notifications.filter(frame=>!classicTextFrame(frame)),item=>item?.type==="agentMessage"));
  assert.deepEqual(frames.filter(frame=>classicTextFrame(frame)&&!segmentFrame(frame)),[],"no draft, reset, reply delta or reply item");
  const turnId=frames.find(frame=>frame.method==="turn/started").params.turn.id,answer=NATIVE_ANSWER.join("");
  const text=frames.filter(segmentFrame);
  for(const frame of text)assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame));
  assert.deepEqual(text.map(frame=>[frame.method,frame.params.item?.id??frame.params.itemId]),[
    ["item/started",`segment-${turnId}-1`],["item/agentMessage/delta",`segment-${turnId}-1`],["item/completed",`segment-${turnId}-1`],
    // The answer's first piece goes at once, the next with the 50 ms batch the script ticks through, and the rest as the segment closes.
    ["item/started",`segment-${turnId}-2`],["item/agentMessage/delta",`segment-${turnId}-2`],["item/agentMessage/delta",`segment-${turnId}-2`],["item/agentMessage/delta",`segment-${turnId}-2`],["item/completed",`segment-${turnId}-2`],
  ]);
  const ends=text.filter(frame=>frame.method==="item/completed").map(frame=>frame.params.item);
  assert.deepEqual(ends,[
    {type:"textSegment",id:`segment-${turnId}-1`,phase:"commentary",text:NATIVE_PREAMBLE,reply:null,superseded:null},
    {type:"textSegment",id:`segment-${turnId}-2`,phase:"final",text:answer,reply:{itemId:`assistant-${turnId}`,offset:0},superseded:null},
  ]);
  // Each segment's deltas join to its text, each at the offset its text had reached (WIRE-STREAM-01).
  for(const item of ends){
    const deltas=text.filter(frame=>frame.params.itemId===item.id);let length=0;
    for(const delta of deltas){assert.equal(delta.params.offset,length);length+=delta.params.delta.length}
    assert.equal(deltas.map(delta=>delta.params.delta).join(""),item.text);
  }
  // The new UI's window reads the turn as its frames built it, the reply item left out (WIRE-SHAPE-01 a, b; WIRE-SEGMENT-03 a); the
  // classic window reads the reply item and no segment.
  const turnRead=reads.find(read=>read.method==="thread/read"&&read.params.includeTurns!==false).result.thread.turns[0];
  assert.deepEqual(turnRead.items.map(item=>item.id),[`user-${turnId}`,`segment-${turnId}-1`,"golden-read",`segment-${turnId}-2`]);
  assert.deepEqual(turnRead.items.filter(isSegment),ends);
  const classicTurn=classicReads.find(read=>read.method==="thread/read"&&read.params.includeTurns!==false).result.thread.turns[0];
  assert.deepEqual(classicTurn.items.map(item=>item.id),[`user-${turnId}`,"golden-read",`assistant-${turnId}`]);
  assert.equal(classicTurn.items.at(-1).text.trim(),ends[1].text.trim(),"the final segment's text is the stored reply's");
  assert.deepEqual(withoutItems(readTurnsAndItems(reads),isSegment),withoutItems(readTurnsAndItems(classicReads),item=>item?.type==="agentMessage"));
});

// WIRE-HELLO-01 c and WIRE-SEGMENT-02 c: a window whose hello accepts the timeline alone gets the classic window's frames for the Native
// turn, its drafts and reset among them, and no segment.
test("a window of the new UI that takes the timeline but not segments gets the classic window's frames for a Trebell Native turn, drafts and resets included",{timeout:60_000},async t=>{
  const record=await recordRelayTurn(t,nativeTurn,{nextWindow:true,nextHello:{...NEXT_HELLO,accepts:["timeline"]}});
  await assertMatchesGolden("native-text-tool-text",record);
  const {hello,frames,reads}=record.next;
  assert.deepEqual(hello.result?.features,["timeline"]);
  assert.deepEqual(frames,record.frames.filter(frame=>frame.method!==undefined));
  assert.deepEqual(reads,record.reads,"and reads what the classic window reads");
  assert.ok(frames.some(frame=>frame.method==="item/agentMessage/reset"),"the draft's reset");
  assert.doesNotMatch(JSON.stringify(record.next),/textSegment|segment-/);
});

test("a Claude Code turn sends a classic window what its golden holds while a window of the new UI is connected too, which gets the same frames and reads",{timeout:60_000},async t=>{
  await assertSameFramesWithNextWindow(t,"claude-tool-call",claudeTurn);
});

test("an OpenCode turn sends a classic window what its golden holds while a window of the new UI is connected too, which gets the same frames and reads",{timeout:60_000},async t=>{
  await assertSameFramesWithNextWindow(t,"opencode-tool-call",openCodeTurn);
});

test("a recording's run-to-run differences become placeholders, and what the relay sent stays as it was",()=>{
  const root="H:\\runs\\trebell-relay-golden-a1",turn="0572c3ad-f0fb-4c78-b912-49e3be1cc42b",relayId=countingIds()();
  const cursor=value=>"agent-item-v1:"+Buffer.from(JSON.stringify(value),"utf8").toString("base64url");
  const record={root,sent:[{id:1,method:"turn/start",params:{cwd:root+"\\repo"}}],frames:[
    {method:"turn/started",params:{turn:{id:turn,startedAt:GOLDEN_EPOCH_MS/1000,startedAtMs:GOLDEN_EPOCH_MS}}},
    {method:"item/started",params:{turnId:turn,item:{id:"reasoning-"+relayId,path:"H:/runs/trebell-relay-golden-a1/repo/a.js",text:JSON.stringify({path:root+"\\repo\\a.js"})},startedAtMs:GOLDEN_EPOCH_MS+50,heardAt:1_765_000_000_000}},
    {id:1,result:{nextCursor:cursor([turn,"assistant-"+turn]),providerMessageId:"msg_8dac5b400001LentThOagshzru",url:"http://127.0.0.1:61234/event",chars:186}},
  ],reads:[],framesWhileReading:[]};
  const normalised=normaliseRelayRecord(record);
  // A path under the run's folder reads with / after <root>, in the system's form and in a JSON text's escaped one alike.
  assert.deepEqual(normalised.sent,[{id:1,method:"turn/start",params:{cwd:"<root>/repo"}}]);
  assert.deepEqual(normalised.frames,[
    {method:"turn/started",params:{turn:{id:"<id:1>",startedAt:"<clock+0s>",startedAtMs:"<clock+0ms>"}}},
    {method:"item/started",params:{turnId:"<id:1>",item:{id:"reasoning-<id:2>",path:"<root>/repo/a.js",text:JSON.stringify({path:"<root>/repo/a.js"})},startedAtMs:"<clock+50ms>",heardAt:"<time>"}},
    {id:1,result:{nextCursor:'agent-item-v1:base64url(["<id:1>","assistant-<id:1>"])',providerMessageId:"<id:3>",url:"http://127.0.0.1:<port>/event",chars:186}},
  ]);
  // The same recording made on macOS or Linux, where the run's folder and the paths under it are written with /, reads the same.
  const posixRoot="/tmp/trebell-relay-golden-a1";
  const posix={root:posixRoot,sent:[{id:1,method:"turn/start",params:{cwd:posixRoot+"/repo"}}],frames:[
    record.frames[0],
    {method:"item/started",params:{turnId:turn,item:{id:"reasoning-"+relayId,path:posixRoot+"/repo/a.js",text:JSON.stringify({path:posixRoot+"/repo/a.js"})},startedAtMs:GOLDEN_EPOCH_MS+50,heardAt:1_765_000_000_000}},
    record.frames[2],
  ],reads:[],framesWhileReading:[]};
  assert.deepEqual(normaliseRelayRecord(posix),normalised);
  // A cursor in another encoding is not read as one, so it is left as it came.
  assert.equal(normaliseRelayRecord({...record,frames:[{cursor:"agent-turn-v1:not-base64url!"}]}).frames[0].cursor,"agent-turn-v1:not-base64url!");
});
