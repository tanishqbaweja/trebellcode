// What a classic window receives from the agent relay today, kept as golden files (tests/goldens/relay/): later work changes what new
// windows receive, and these tests say whether a classic window still receives exactly the frames and read answers it does now. Each
// test replays one scripted turn through the real relay (tests/fixtures/relay-golden-scenarios.mjs, recorded by
// tests/fixtures/relay-golden-recorder.mjs) and compares the recording with its golden byte for byte.
// To record the goldens again, run this file with UPDATE_GOLDENS=1 (in Git Bash: UPDATE_GOLDENS=1 node --import tsx --test
// tests/relay-goldens.test.mjs). Do it only for a change that is meant to change what classic windows receive, and read the goldens'
// diff before committing it: the tests then pass whatever the relay sends.
import test from "node:test";
import assert from "node:assert/strict";
import { GOLDEN_EPOCH_MS, assertMatchesGolden, countingIds, normaliseRelayRecord, recordRelayTurn } from "./fixtures/relay-golden-recorder.mjs";
import { claudeTurn, nativeTurn, openCodeTurn } from "./fixtures/relay-golden-scenarios.mjs";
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

// WIRE-COEXIST-05 a and WIRE-HELLO-01 b, c: with a window of the new UI connected too, whose hello switches the timeline on, the classic
// window still receives exactly its golden. The new UI's window gets the same frames, since no feature the relay has yet changes a frame
// (a window that accepts the timeline gets no trebell/ frame and no offset it did not get before), and its reads of the finished thread
// are those of the classic window, which match the wire contract.
async function assertGoldenWithNextWindow(t,name,scenario){
  const record=await recordRelayTurn(t,scenario,{nextWindow:true});
  await assertMatchesGolden(name,record);
  const {hello,frames,reads}=record.next;
  assert.deepEqual(hello.result?.features,["timeline"],"the new UI's window says hello: "+JSON.stringify(hello));
  assert.deepEqual(frames,record.frames.filter(frame=>frame.method!==undefined),"the new UI's window gets every frame but the classic window's own answers");
  assert.deepEqual(frames.filter(frame=>String(frame.method).startsWith("trebell/")),[]);
  assert.deepEqual(reads,record.reads);
  for(const {method,params:_params,...answer} of reads)assert.deepEqual(frameIssues({id:1,...answer},{from:"server",method}),[],method);
}

test("a Trebell Native turn sends a classic window what its golden holds while a window of the new UI is connected too, which gets the same frames and reads",{timeout:60_000},async t=>{
  await assertGoldenWithNextWindow(t,"native-text-tool-text",nativeTurn);
});

test("a Claude Code turn sends a classic window what its golden holds while a window of the new UI is connected too, which gets the same frames and reads",{timeout:60_000},async t=>{
  await assertGoldenWithNextWindow(t,"claude-tool-call",claudeTurn);
});

test("an OpenCode turn sends a classic window what its golden holds while a window of the new UI is connected too, which gets the same frames and reads",{timeout:60_000},async t=>{
  await assertGoldenWithNextWindow(t,"opencode-tool-call",openCodeTurn);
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
