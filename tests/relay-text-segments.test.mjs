// The relay's own segmentation of a harness's reply text at its tool calls (docs/ui-spec/15-wire.md WIRE-SEGMENT-01, WIRE-SEGMENT-03,
// S1-9), on the real relay with a scripted ACP harness (Cursor's) and with the recorded Claude Code and OpenCode turns of the relay
// goldens: with the relay told to segment a harness's text (harnessTextSegments), a window whose hello switches segments on gets each
// stretch of the reply between two tool calls as a textSegment of its own, cut only where a tool call starts and never inside a word, the
// turn's last stretch final, each naming the reply and where it starts there. The reply is stored as it always was, and a classic window,
// or one that takes the timeline alone, gets exactly what it got before. By default the relay segments no harness's text (S2-2 turns it on
// for every relay harness); Trebell Native's segments come from its session through the same mechanism
// (tests/native-text-segments-relay.test.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { turnWithSegments } from "../src/text-segments.mjs";
import { claudeResult } from "./fixtures/scripted-claude-sdk.mjs";
import { assertMatchesGolden, recordRelayTurn } from "./fixtures/relay-golden-recorder.mjs";
import { CLAUDE_ANSWER, OPENCODE_ANSWER, claudeTurn, openCodeTurn } from "./fixtures/relay-golden-scenarios.mjs";
import { acpRelay, scriptedAcp, select } from "./fixtures/scripted-acp.mjs";
import { inTimelineForm, withoutCost } from "./fixtures/timeline-form.mjs";
import { EVERY_FEATURE, TIMELINE_ALONE, afterRead, catchUp, openWindow } from "./fixtures/timeline-window.mjs";

const CURSOR={initialize:{protocolVersion:1,agentCapabilities:{loadSession:true}},sessionNew:{sessionId:"cursor-session",configOptions:[select("mode","mode","agent",["agent","plan","ask"]),select("model","model","default",[["default","Auto"]])]}};
const chunk=text=>({update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text}}});
const thought=text=>({update:{sessionUpdate:"agent_thought_chunk",content:{type:"text",text}}});
const tool=(sessionUpdate,toolCallId,title,kind,status,rawOutput)=>({update:{sessionUpdate,toolCallId,title,kind,status,...(rawOutput===undefined?{}:{rawOutput})}});
const SEGMENTED={harnessTextSegments:["cursor"]};

const isSegment=item=>item?.type==="textSegment";
const segmentFrame=frame=>((frame.method==="item/started"||frame.method==="item/completed")&&isSegment(frame.params?.item))||(frame.method==="item/agentMessage/delta"&&String(frame.params?.itemId||"").startsWith("segment-"));
// The frames that carry the reply as a classic window gets it: its deltas, its resets and its item.
const replyFrame=frame=>(frame.method==="item/agentMessage/delta"&&!segmentFrame(frame))||frame.method==="item/agentMessage/reset"||(frame.method==="item/completed"&&frame.params?.item?.type==="agentMessage");
// The segments a window's frames give, in the order they started: each one's last item/completed, which must hold the text its deltas
// joined, each delta at the offset the ones before it reached (WIRE-STREAM-01).
function segmentsOf(frames,turnId){
  const order=[],byId=new Map();
  for(const frame of frames.filter(segmentFrame)){
    assert.equal(frame.params.turnId,turnId);
    const id=frame.params.item?.id??frame.params.itemId;
    if(frame.method==="item/started"){assert.equal(byId.has(id),false,"a segment starts once");byId.set(id,{deltas:"",ends:[]});order.push(id);continue}
    const segment=byId.get(id);assert.ok(segment,"every frame of a segment comes after its start");
    if(frame.method==="item/agentMessage/delta"){assert.equal(segment.ends.length,0,"no delta after its segment's end");assert.equal(frame.params.offset,segment.deltas.length);segment.deltas+=frame.params.delta}
    else segment.ends.push(frame.params.item);
  }
  return order.map(id=>{const {deltas,ends}=byId.get(id);assert.equal(ends.length,1,"a stretch completes once");assert.equal(ends[0].text,deltas,"the completed text is its deltas joined");return ends[0]});
}
// The items a window's frames built for the turn, by id in the order they first came: the turn's own at its start, then each item's.
function framedItems(frames,turnId){
  const ids=[];
  for(const frame of frames){
    if(frame.method==="turn/started"&&frame.params.turn.id===turnId)ids.push(...frame.params.turn.items.map(item=>item.id));
    else if((frame.method==="item/started"||frame.method==="item/completed")&&frame.params.turnId===turnId&&!ids.includes(frame.params.item.id))ids.push(frame.params.item.id);
  }
  return ids;
}
// "No word cut in two": a stretch is the stored reply's text where its offset says, white space at the reply's ends aside (the store trims
// them), the stretches follow one another in it, and where each stretch after the first starts, a letter or digit is on one side at most.
const wordCharacter=/[\p{L}\p{N}_]/u;
function assertWholeWords(reply,stretches){
  let end=0;
  for(const [index,stretch] of stretches.entries()){
    assert.equal(stretch.reply.itemId,reply.id,stretch.id);
    const text=index===0?stretch.text.trimStart():stretch.text,at=stretch.reply.offset;
    assert.equal(reply.text.slice(at,at+text.length),index===stretches.length-1?text.trimEnd():text,`${stretch.id} is the reply's text at offset ${at}`);
    assert.ok(at>=end,`${stretch.id} starts after the stretch before it ends`);end=at+text.length;
    if(index>0)assert.ok(!(wordCharacter.test(reply.text[at-1])&&wordCharacter.test(reply.text[at])),`${stretch.id} starts between two words: ${JSON.stringify(reply.text.slice(at-3,at+3))}`);
  }
}

// A thread of the scripted harness on the relay, with a classic window (the relay fixture's own socket), a window of the new UI and one
// that takes the timeline alone, all open before the thread starts.
async function harnessRelay(t,prompts,relayOptions=SEGMENTED){
  const fx=await scriptedAcp(t,{...CURSOR,prompts}),relay=await acpRelay(t,"cursor",fx,relayOptions);
  const classic=[];relay.ws.on("message",raw=>{const message=JSON.parse(String(raw));if(message.method)classic.push(message)});
  const next=await openWindow(relay.url,EVERY_FEATURE),timeline=await openWindow(relay.url,TIMELINE_ALONE),windows=[next,timeline];
  t.after(()=>{for(const window of windows)window.close()});
  assert.ok(next.hello.features.includes("segments"),"the new UI's window reads segments: "+JSON.stringify(next.hello));
  const thread=(await relay.rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"})).thread;
  // Runs the thread's next turn to its end in every window.
  async function turn(text,{whileRunning=null}={}){
    const completed=relay.next(message=>message.method==="turn/completed");
    const {turn:{id:turnId}}=await relay.rpc("turn/start",{threadId:thread.id,input:[{type:"text",text}]});
    // Drain the completion wait even when an assertion in the live read fails, so it cannot reject after teardown.
    try{await whileRunning?.(turnId)}finally{await completed}
    await Promise.all(windows.map(window=>window.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.id===turnId)));
    return turnId;
  }
  return {...relay,fx,classic,next,timeline,windows,threadId:thread.id,turn,open:async hello=>{const window=await openWindow(relay.url,hello);windows.push(window);return window}};
}
const ofTurn=(frames,turnId)=>frames.filter(frame=>frame.params?.turnId===turnId||frame.params?.turn?.id===turnId);
const readTurn=async(window,threadId,turnId)=>(await window.request("thread/read",{threadId})).thread.turns.find(turn=>turn.id===turnId);

// A word written in pieces, with a thought between two of them and a tool's update between two others, then a tool call; the text the
// harness writes while that tool runs, then a second tool call; then the answer.
const SPLIT_WORDS=[
  chunk("I'll rea"),chunk("d the par"),thought("Which file counts the offsets?"),chunk("ser first."),
  tool("tool_call","read-parser","Read parser.mjs","read","in_progress"),
  chunk("Now its te"),tool("tool_call_update","read-parser","Read parser.mjs","read","completed","export const offset=0;"),chunk("sts."),
  tool("tool_call","run-tests","npm test","execute","in_progress"),tool("tool_call_update","run-tests","npm test","execute","completed","14 passing\n"),
  chunk("All 14 "),chunk("pass."),
];
const SPLIT_REPLY="I'll read the parser first.\n\nNow its tests.\n\nAll 14 pass.";

test("a harness turn's text breaks only where a tool call starts, never inside a word, the last stretch final, and its reply is stored as before",{timeout:60_000},async t=>{
  const relay=await harnessRelay(t,[{steps:SPLIT_WORDS}]),turnId=await relay.turn("Check the parser's offsets");
  const {threadId,next,classic,timeline}=relay,frames=ofTurn(next.frames(),turnId);
  for(const frame of frames)assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame));
  const stored=relay.threadStore.get(threadId).turns.find(turn=>turn.id===turnId),reply=stored.items.find(item=>item.type==="agentMessage");
  assert.deepEqual([reply.id,reply.text],[`assistant-${turnId}`,SPLIT_REPLY],"the reply is the turn's text merged as before");
  const stretches=segmentsOf(frames,turnId);
  assert.deepEqual(stretches,[
    {type:"textSegment",id:`segment-${turnId}-1`,phase:"commentary",text:"I'll read the parser first.",reply:{itemId:reply.id,offset:0},superseded:null},
    {type:"textSegment",id:`segment-${turnId}-2`,phase:"commentary",text:"Now its tests.",reply:{itemId:reply.id,offset:SPLIT_REPLY.indexOf("Now its tests.")},superseded:null},
    {type:"textSegment",id:`segment-${turnId}-3`,phase:"final",text:"All 14 pass.",reply:{itemId:reply.id,offset:SPLIT_REPLY.indexOf("All 14 pass.")},superseded:null},
  ]);
  assertWholeWords(reply,stretches);
  // Each of the two commentary stretches ends right as the tool call that cut it starts: the thought and the tool's update cut nothing.
  for(const [stretch,call] of [[stretches[0],"read-parser"],[stretches[1],"run-tests"]]){
    const end=frames.findIndex(frame=>frame.method==="item/completed"&&frame.params.item.id===stretch.id);
    assert.deepEqual([frames[end+1].method,frames[end+1].params.item?.id],["item/started",call],stretch.id+" ends as "+call+" starts");
  }
  // Stored as they closed, the thought that started inside the first stretch right after it, so a read gives the items in the order the
  // frames started them; the window that reads segments is not given the reply item they hold.
  const thoughtId=frames.find(frame=>frame.method==="item/started"&&frame.params.item.type==="reasoning")?.params.item.id;
  assert.deepEqual(stored.items.map(item=>item.id),[`user-${turnId}`,stretches[0].id,thoughtId,"read-parser",stretches[1].id,"run-tests",stretches[2].id,reply.id]);
  const read=await readTurn(next,threadId,turnId);
  assert.deepEqual(read.items.map(item=>item.id),framedItems(frames,turnId),"the read gives the items the frames built, in order");
  assert.deepEqual(read.items.map(item=>item.id),[`user-${turnId}`,stretches[0].id,thoughtId,"read-parser",stretches[1].id,"run-tests",stretches[2].id]);
  assert.deepEqual(frames.filter(replyFrame),[],"no reply delta or reply item for the window that reads segments");
  // A classic window, and a window that takes the timeline alone, get the reply as before: its deltas as the harness wrote them, with the
  // break after each tool call, and its item; no segment.
  for(const window of [classic,timeline.frames()]){
    const own=ofTurn(window,turnId);
    assert.doesNotMatch(JSON.stringify(own),/textSegment|segment-/);
    assert.deepEqual(own.filter(frame=>frame.method==="item/agentMessage/delta").map(frame=>frame.params.delta),["I'll rea","d the par","ser first.","\n\nNow its te","sts.","\n\nAll 14 ","pass."]);
    assert.deepEqual(own.filter(frame=>frame.method==="item/completed"&&frame.params.item.type==="agentMessage").map(frame=>frame.params.item.text),[SPLIT_REPLY]);
  }
  assert.deepEqual(ofTurn(timeline.frames(),turnId),ofTurn(classic,turnId),"the window that takes the timeline alone gets the classic window's frames");
  const classicTurn=(await relay.rpc("thread/read",{threadId})).thread.turns.find(turn=>turn.id===turnId);
  assert.deepEqual(classicTurn.items.map(item=>item.id),[`user-${turnId}`,thoughtId,"read-parser","run-tests",reply.id]);
  assert.deepEqual((await readTurn(timeline,threadId,turnId)).items.map(item=>item.id),classicTurn.items.map(item=>item.id));
});

test("a harness turn that only writes text has one stretch, final, naming the reply at offset 0, and white space alone before a tool call makes no stretch",{timeout:60_000},async t=>{
  const relay=await harnessRelay(t,[
    {steps:[chunk("\n"),chunk("The parser counts "),chunk("from 0.\n  ")]},
    {steps:[chunk("  \n"),tool("tool_call","list","ls","execute","in_progress"),tool("tool_call_update","list","ls","execute","completed","parser.mjs\n"),chunk("Done.")]},
  ]);
  const {threadId,next}=relay,first=await relay.turn("How does the parser count offsets?");
  // White space before the first word waits with it and the stretch keeps it; the stored reply is trimmed as before.
  assert.deepEqual(segmentsOf(ofTurn(next.frames(),first),first),[{type:"textSegment",id:`segment-${first}-1`,phase:"final",text:"\nThe parser counts from 0.\n  ",reply:{itemId:`assistant-${first}`,offset:0},superseded:null}]);
  const stored=relay.threadStore.get(threadId).turns.find(turn=>turn.id===first);
  assert.deepEqual(stored.items.map(item=>[item.id,item.text??null]),[[`user-${first}`,null],[`segment-${first}-1`,"\nThe parser counts from 0.\n  "],[`assistant-${first}`,"The parser counts from 0."]]);
  assert.deepEqual((await readTurn(next,threadId,first)).items.map(item=>item.id),[`user-${first}`,`segment-${first}-1`]);
  // White space alone before a tool call is no stretch: the turn's one stretch is the text after the call, at the trimmed reply's start.
  const second=await relay.turn("List the folder");
  assert.deepEqual(segmentsOf(ofTurn(next.frames(),second),second),[{type:"textSegment",id:`segment-${second}-1`,phase:"final",text:"Done.",reply:{itemId:`assistant-${second}`,offset:0},superseded:null}]);
  assert.deepEqual(relay.threadStore.get(threadId).turns.find(turn=>turn.id===second).items.map(item=>item.id),[`user-${second}`,"list",`segment-${second}-1`,`assistant-${second}`]);
  assert.equal(relay.threadStore.get(threadId).turns.find(turn=>turn.id===second).items.at(-1).text,"Done.");
});

test("text a Stop cuts off stays a commentary stretch, never final, the stopped turn keeps its reply for classic windows and a window that reads segments gets no reply",{timeout:60_000},async t=>{
  const relay=await harnessRelay(t,[{steps:[chunk("Reading the par"),chunk("ser"),{wait:800}],stopReason:"cancelled"}]);
  const {threadId,next}=relay;
  const turnId=await relay.turn("Explain the offsets",{whileRunning:async turnId=>{
    await next.waitFor(frame=>frame.method==="item/agentMessage/delta"&&frame.params.turnId===turnId);
    assert.deepEqual(await relay.rpc("turn/interrupt",{threadId,turnId}),{ok:true});
  }});
  const frames=ofTurn(next.frames(),turnId);
  assert.equal(frames.find(frame=>frame.method==="turn/completed").params.turn.status,"cancelled");
  assert.deepEqual(segmentsOf(frames,turnId),[{type:"textSegment",id:`segment-${turnId}-1`,phase:"commentary",text:"Reading the parser",reply:{itemId:`assistant-${turnId}`,offset:0},superseded:null}]);
  assert.deepEqual(frames.filter(replyFrame),[]);
  assert.deepEqual((await readTurn(next,threadId,turnId)).items.map(item=>item.id),[`user-${turnId}`,`segment-${turnId}-1`],"no reply item: the stretch holds its text");
  const classicTurn=(await relay.rpc("thread/read",{threadId})).thread.turns.find(turn=>turn.id===turnId);
  assert.deepEqual(classicTurn.items.map(item=>[item.id,item.text??null]),[[`user-${turnId}`,null],[`assistant-${turnId}`,"Reading the parser"]],"the classic window keeps the reply so far, as before");
});

test("a window that resumes the thread mid-stretch gets the open stretch with its text so far and no reply so far, the live record keeps it, and the rest comes once",{timeout:60_000},async t=>{
  const relay=await harnessRelay(t,[{steps:[chunk("Reading "),chunk("the parser"),{wait:2500},chunk(" now.")]}],{...SEGMENTED,liveReplySaveMs:50});
  const {threadId,next,timeline}=relay;let resumed=null,resume=null;
  const turnId=await relay.turn("Read the parser",{whileRunning:async turnId=>{
    const id=`segment-${turnId}-1`;
    await next.waitFor(frame=>frame.method==="item/agentMessage/delta"&&frame.params.itemId===id&&frame.params.offset+frame.params.delta.length===18);
    resumed=await relay.open(EVERY_FEATURE);resume=resumed.send("thread/resume",{threadId,excludeTurns:true});
    const answer=await resume.answer;
    assert.deepEqual(frameIssues({id:resume.id,result:answer},{from:"server",method:"thread/resume"}),[],JSON.stringify(answer));
    assert.equal(answer.trebellLiveReply,undefined,"a window that reads segments has the text in the running turn");
    assert.deepEqual(answer.liveTurn.items.map(item=>item.id),[`user-${turnId}`,id],"no reply so far beside the open stretch");
    const startedAtMs=next.frames().find(frame=>frame.method==="item/started"&&frame.params.item.id===id).params.startedAtMs;
    assert.deepEqual(answer.liveTurn.items[1],{type:"textSegment",id,phase:null,text:"Reading the parser",reply:null,superseded:null,startedAtMs});
    assert.deepEqual(await resumed.request("trebell/item/read",{threadId,turnId,itemId:id}),{item:answer.liveTurn.items[1],open:true,turnStatus:"inProgress"});
    // A window without segments reads the reply so far, as before.
    const plain=await timeline.request("thread/resume",{threadId,excludeTurns:true});
    assert.deepEqual(plain.trebellLiveReply,{turnId,text:"Reading the parser"});
    assert.deepEqual(plain.liveTurn.items.map(item=>item.id),[`user-${turnId}`,`assistant-${turnId}`]);
    // The turn's live record keeps the open stretch for a restart, beside the reply so far.
    let record=null;for(let tries=0;tries<200&&!record?.items;tries++){record=relay.threadStore.liveTurn(threadId);if(!record?.items)await new Promise(resolve=>setTimeout(resolve,25))}
    assert.deepEqual(record,{turnId,delivered:true,reply:"Reading the parser",items:[answer.liveTurn.items[1]]});
  }});
  const {outcomes,completions}=catchUp(resumed,resume.id,turnId);
  assert.deepEqual(outcomes.filter(({outcome})=>outcome!=="append"&&outcome!=="drop"),[],"no delta needs a read");
  assert.deepEqual(completions.filter(completion=>completion.id===`segment-${turnId}-1`).map(({held,text})=>[held,text]),[["Reading the parser now.","Reading the parser now."]]);
  assert.equal(relay.threadStore.liveTurn(threadId),null,"the turn's end drops its live record");
});

test("by default the relay segments no harness's text: a window that reads segments gets the reply as a classic window does",{timeout:60_000},async t=>{
  const relay=await harnessRelay(t,[{steps:SPLIT_WORDS}],{}),turnId=await relay.turn("Check the parser's offsets");
  const {threadId,next,classic}=relay,frames=ofTurn(next.frames(),turnId);
  assert.doesNotMatch(JSON.stringify(frames),/textSegment|segment-/);
  assert.deepEqual(frames.filter(replyFrame).map(frame=>frame.params.delta??frame.params.item.text),ofTurn(classic,turnId).filter(replyFrame).map(frame=>frame.params.delta??frame.params.item.text));
  assert.equal(frames.filter(replyFrame).at(-1).params.item.text,SPLIT_REPLY);
  assert.deepEqual((await readTurn(next,threadId,turnId)).items.map(item=>item.type),["userMessage","reasoning","dynamicToolCall","commandExecution","agentMessage"]);
  assert.equal(relay.threadStore.get(threadId).turns.find(turn=>turn.id===turnId).items.some(isSegment),false,"no stretch is stored");
});

const call=id=>tool("tool_call",id,"ls","execute","pending");
const running=id=>tool("tool_call_update",id,"ls","execute","in_progress");
const done=id=>tool("tool_call_update",id,"ls","execute","completed","parser.mjs");
const replyOf=turn=>turn.items.find(item=>item.type==="agentMessage");

// Read the files again, not the objects the writer has in memory. The word on its own is not a secret to the redactor.
const sample="exampleValue1234567890ForTestsOnly";
test("a value masked only in the merged reply is masked in the live record and in every stretch read back after a restart",{timeout:60_000},async t=>{
  const relay=await harnessRelay(t,[{steps:[chunk("Example: Bearer"),call("check"),done("check"),chunk(sample),{wait:1800},chunk(" was a sample.")]}],{...SEGMENTED,liveReplySaveMs:40});
  const {threadId,next}=relay;let live;
  const turnId=await relay.turn("Show an example",{whileRunning:async id=>{
    const second=`segment-${id}-2`;
    await next.waitFor(frame=>frame.method==="item/agentMessage/delta"&&frame.params.itemId===second);
    for(let i=0;i<100;i++){
      const record=relay.threadStore.liveTurn(threadId);
      if(record?.items?.some(item=>item.id===second)){live=record;break}
      await new Promise(resolve=>setTimeout(resolve,10));
    }
  }});
  await relay.relay.close();
  const fresh=new AgentThreadStore(relay.threadStore.env),stored=fresh.get(threadId).turns.find(turn=>turn.id===turnId);
  fresh.close?.();
  assert.equal(replyOf(stored).text,"Example: Bearer [redacted] was a sample.");
  assert.equal(JSON.stringify(stored).includes(sample),false,"no stored item keeps the value");
  assert.equal(live.reply,"Example: Bearer [redacted]");
  assert.equal(live.items[0].text,"[redacted]");
  assertWholeWords(replyOf(stored),stored.items.filter(isSegment));
  assert.deepEqual(stored.items.filter(isSegment).map(item=>item.text),["Example: Bearer","[redacted] was a sample."]);
});

test("the masked merged reply supplies the negotiated deltas, open reads and their next offset",{timeout:60_000},async t=>{
  // Hold the next piece until both reads finish. A fixed delay can expire while the test process is off the CPU.
  const steps=[chunk("Example: Bearer"),call("list"),done("list"),chunk(sample),{waitForRelease:true},chunk(" shown.")];
  const relay=await harnessRelay(t,[{steps}]),{threadId,next}=relay;
  let reading,read,resume;
  const id=await relay.turn("Check",{whileRunning:async turnId=>{
    const itemId=`segment-${turnId}-2`;
    await next.waitFor(frame=>frame.method==="item/agentMessage/delta"&&frame.params.itemId===itemId);
    try{
      reading=next.send("trebell/item/read",{threadId,turnId,itemId});read=await reading.answer;
      resume=await next.request("thread/resume",{threadId,excludeTurns:true});
      assert.equal(resume.liveTurn?.id,turnId,"both reads precede the final piece");
    }finally{await writeFile(relay.fx.env.TREBELL_ACP_SCENARIO+".released","",{flag:"wx"})}
  }});
  const itemId=`segment-${id}-2`,frames=ofTurn(next.frames(),id);
  const live=resume.liveTurn.items.find(item=>item.id===itemId);
  assert.equal(read.open,true);
  assert.deepEqual([read.item.text,live.text],["[redacted]","[redacted]"]);
  const deltas=frames.filter(frame=>frame.method==="item/agentMessage/delta"&&frame.params.itemId===itemId);
  assert.deepEqual(deltas.map(({params})=>[params.offset,params.delta]),[[0,"[redacted]"],["[redacted]".length," shown."]]);
  const final=segmentsOf(frames,id).at(-1);
  assert.equal(afterRead(next,reading.id,itemId),final.text);
  assert.equal(final.text,"[redacted] shown.");
  assert.deepEqual(ofTurn(relay.classic,id).filter(frame=>frame.method==="item/agentMessage/delta").map(frame=>frame.params.delta),["Example: Bearer","\n\n"+sample," shown."]);
});

test("a configured value completed by a later piece never revises an already sent prefix",{timeout:60_000},async t=>{
  const prefix="Example: "+sample.slice(0,5);
  const relay=await harnessRelay(t,[{steps:[chunk(prefix),chunk(sample.slice(5)+" shown.")]},{steps:[chunk(prefix)]}]);
  relay.threadStore.env.FIXTURE_SECRET=sample;
  for(const expected of ["Example: [redacted] shown.",prefix]){
    const id=await relay.turn("Check"),frames=ofTurn(relay.next.frames(),id);
    const deltas=frames.filter(frame=>frame.method==="item/agentMessage/delta");
    assert.equal(deltas[0].params.delta,"Example: ");
    assert.equal(segmentsOf(frames,id)[0].text,expected);
    assert.equal(replyOf(relay.threadStore.get(relay.threadId).turns.at(-1)).text,expected);
  }
});

test("stretch offsets count in the trimmed stored reply after a mask changes its length",{timeout:60_000},async t=>{
  const relay=await harnessRelay(t,[{steps:[chunk("  Example: Bearer "+sample),call("ls"),done("ls"),chunk("Done.")]}]);
  const id=await relay.turn("Check this"),stored=relay.threadStore.get(relay.threadId).turns.at(-1),reply=replyOf(stored);
  assert.equal(reply.text,"Example: Bearer [redacted]\n\nDone.");
  const stretches=stored.items.filter(isSegment);
  assertWholeWords(reply,stretches);
  const live=ofTurn(relay.next.frames(),id).filter(frame=>frame.method==="item/completed"&&isSegment(frame.params.item));
  assert.equal(live.at(-1).params.item.reply.offset,reply.text.indexOf("Done."));
});

test("masks that normalize a header across several calls update every affected stretch and its offset",{timeout:60_000},async t=>{
  const steps=[chunk("  Before.\0\nAUTHORIZATION:"),call("one"),done("one"),chunk("BASIC"),call("two"),done("two"),chunk(sample+" ok."),call("three"),done("three"),chunk("Done.")];
  const relay=await harnessRelay(t,[{steps}]),id=await relay.turn("Check"),stored=relay.threadStore.get(relay.threadId).turns.at(-1);
  const reply=replyOf(stored),stretches=stored.items.filter(isSegment);
  assert.equal(reply.text,"Before.\nAuthorization: Basic [redacted] ok.\n\nDone.");
  assert.deepEqual(stretches.map(item=>item.text),["  Before.\nAuthorization:","Basic","[redacted] ok.","Done."]);
  assertWholeWords(reply,stretches);
  const latest=new Map(ofTurn(relay.next.frames(),id).filter(frame=>frame.method==="item/completed"&&isSegment(frame.params.item)).map(frame=>[frame.params.item.id,frame.params.item]));
  assert.deepEqual([...latest.values()],stretches);
  const frames=ofTurn(relay.next.frames(),id);
  for(const item of stretches){
    const joined=frames.filter(frame=>frame.method==="item/agentMessage/delta"&&frame.params.itemId===item.id).map(frame=>frame.params.delta).join("");
    assert.equal(joined,item.text,"even the stretch before the first tool must agree with its own deltas");
  }
  assert.deepEqual(segmentsOf(frames,id),stretches);
});

for(const [name,chunks,expected] of [
  ["bearer",["Example: be","arer ",sample+" is a fixture."],"Example: Bearer [redacted] is a fixture."],
  ["basic",["Example: authoriz","ation:\t  bAs","Ic ",sample+" is a fixture."],"Example: Authorization: Basic [redacted] is a fixture."],
  ["key",["Example: X-AP","I-KEY:  ",sample+" is a fixture."],"Example: x-api-key: [redacted] is a fixture."],
  ["plain words",["Example: be","arer of good news."],"Example: Bearer [redacted] good news."],
  ["ordinary text",["Example: be","gin here."],"Example: begin here."],
])test(`WIRE-STREAM-01: a split ${name} prefix keeps streaming while the turn is open`,{timeout:60_000},async t=>{
  const steps=[...chunks.map(chunk),{waitForRelease:true},chunk(" Done.")];
  const relay=await harnessRelay(t,[{steps}]),{threadId,next}=relay;
  const id=await relay.turn("Check",{whileRunning:async turnId=>{
    const itemId=`segment-${turnId}-1`;
    try{
      await next.waitFor(frame=>frame.method==="item/agentMessage/delta"&&frame.params.itemId===itemId);
      await relay.timeline.waitFor(frame=>frame.method==="item/agentMessage/delta"&&frame.params.delta===chunks.at(-1));
      // Wait for the scheduled batch, not for the prompt to finish. The fixture cannot end before the live checks.
      await next.waitFor(frame=>frame.method==="item/agentMessage/delta"&&frame.params.itemId===itemId&&frame.params.delta.endsWith("."),3000);
      const read=await next.request("trebell/item/read",{threadId,turnId,itemId});
      assert.equal(read.open,true);assert.equal(read.item.text,expected);
      const resume=await next.request("thread/resume",{threadId,excludeTurns:true});
      assert.deepEqual(resume.liveTurn.items.at(-1),read.item);
    }finally{await writeFile(relay.fx.env.TREBELL_ACP_SCENARIO+".released","",{flag:"wx"})}
  }});
  const frames=ofTurn(next.frames(),id);
  assert.equal(segmentsOf(frames,id)[0].text,expected+" Done.");
  assert.equal(JSON.stringify(frames).includes(sample),false);
});

test("WIRE-STREAM-01: resume between calls preserves the stable part and order of an unfinished header",{timeout:60_000},async t=>{
  const steps=[chunk("Before.\nAUTHORIZATION:"),call("one"),done("one"),chunk("BASIC"),call("two"),done("two"),{waitForRelease:true},chunk(sample+" ok.")];
  const relay=await harnessRelay(t,[{steps}]),{threadId,next}=relay;
  let late,resume;
  const id=await relay.turn("Check",{whileRunning:async turnId=>{
    try{
      await next.waitFor(frame=>frame.method==="item/completed"&&frame.params.item.id==="two");
      late=await relay.open(EVERY_FEATURE);resume=late.send("thread/resume",{threadId,excludeTurns:true});
      const {liveTurn}=await resume.answer;
      assert.deepEqual(liveTurn.items.map(item=>item.id),[`user-${turnId}`,`segment-${turnId}-1`,"one",`segment-${turnId}-2`,"two"]);
      for(const index of [1,3]){
        const item=liveTurn.items[index],read=await late.request("trebell/item/read",{threadId,turnId,itemId:item.id});
        assert.deepEqual(read,{open:true,item,turnStatus:"inProgress"});
        assert.equal(item.phase,null);
        const deltas=next.frames().filter(frame=>frame.method==="item/agentMessage/delta"&&frame.params.itemId===item.id);
        assert.equal(item.text,deltas.map(frame=>frame.params.delta).join(""));
      }
      assert.ok(liveTurn.items[1].text.startsWith("Before.\n"));
    }finally{await writeFile(relay.fx.env.TREBELL_ACP_SCENARIO+".released","",{flag:"wx"})}
  }});
  const {completions,outcomes}=catchUp(late,resume.id,id);
  assert.ok(outcomes.every(entry=>entry.outcome==="append"));
  assert.deepEqual(completions.map(entry=>entry.held),["Before.\nAuthorization:","Basic","[redacted] ok."]);
  for(const entry of completions)assert.equal(entry.text,entry.held);
  const read=await readTurn(late,threadId,id);
  assert.deepEqual(read.items.map(item=>item.id),framedItems(next.frames(),id));
  assert.deepEqual(segmentsOf(next.frames(),id),read.items.filter(isSegment));
});

test("WIRE-STREAM-01: an ambiguous header without a value closes as the original words, even if a tool came last",{timeout:60_000},async t=>{
  const line="Spelling: AUTHORIZATION:",relay=await harnessRelay(t,[{steps:[chunk(line),call("check"),done("check")]}]);
  const id=await relay.turn("Check"),frames=ofTurn(relay.next.frames(),id),items=await readTurn(relay.next,relay.threadId,id);
  assert.equal(frames.filter(frame=>frame.method==="item/agentMessage/delta").map(frame=>frame.params.delta).join(""),line);
  assert.deepEqual(items.items.map(item=>item.type),["userMessage","textSegment","commandExecution"]);
  assert.equal(items.items[1].text,line);assert.equal(items.items[1].phase,"final");
});

test("a first update can cut after a word when the next chunk starts with a space, but never before a combining mark",{timeout:60_000},async t=>{
  const relay=await harnessRelay(t,[{steps:[chunk("Read"),running("first"),chunk(" the cafe"),done("first"),running("second"),chunk("\u0301 menu."),done("second")]}]);
  const id=await relay.turn("Read"),stored=relay.threadStore.get(relay.threadId).turns.at(-1),segments=segmentsOf(ofTurn(relay.next.frames(),id),id);
  assert.equal(replyOf(stored).text,"Read the cafe\u0301 menu.");
  assert.deepEqual(segments.map(item=>item.text),["Read"," the cafe\u0301 menu."]);
  assert.deepEqual(stored.items.map(item=>item.id),["user-"+id,segments[0].id,"first",segments[1].id,"second","assistant-"+id]);
  assertWholeWords(replyOf(stored),segments);
});

test("a first update cannot split a word where the store removes a null character on either side of the call",{timeout:60_000},async t=>{
  const steps=[chunk("Read the par\0"),running("before"),chunk("ser and the mod"),done("before"),running("after"),chunk("\0"),chunk("ule."),done("after")];
  const relay=await harnessRelay(t,[{steps}]),id=await relay.turn("Read"),stored=relay.threadStore.get(relay.threadId).turns.at(-1);
  const stretches=stored.items.filter(isSegment),text="Read the parser and the module.";
  assert.equal(replyOf(stored).text,text);
  assert.deepEqual(stretches.map(item=>item.text),[text]);
  assertWholeWords(replyOf(stored),stretches);
  assert.equal(ofTurn(relay.next.frames(),id).filter(frame=>frame.method==="item/started"&&isSegment(frame.params.item)).length,1);
});

test("revisions of one call cut only once, whether it first arrived as pending or running, and the id is local to the turn",{timeout:60_000},async t=>{
  const revised={...call("same").update,rawInput:{command:"ls -a"}};
  const steps=first=>[chunk("Intro."),first,chunk("Waiting."),{update:revised},running("same"),done("same"),chunk("Done.")];
  const relay=await harnessRelay(t,[{steps:steps(running("same"))},{steps:steps(call("same"))}]);
  for(const gap of ["","\n\n"]){
    const turnId=await relay.turn("List"),stored=relay.threadStore.get(relay.threadId).turns.at(-1),reply=replyOf(stored);
    assert.equal(reply.text,"Intro."+gap+"Waiting.\n\nDone.");
    assert.deepEqual(ofTurn(relay.classic,turnId).filter(frame=>frame.method==="item/agentMessage/delta").map(frame=>frame.params.delta),["Intro.",gap+"Waiting.","\n\nDone."]);
    const segments=segmentsOf(ofTurn(relay.next.frames(),turnId),turnId);
    assert.deepEqual(segments.map(item=>item.text),["Intro.","Waiting.\n\nDone."]);
    assertWholeWords(reply,segments);
    assert.equal(stored.items.filter(item=>item.id==="same").length,1);
  }
});

test("an explicit revision keeps the first open call's clock and updates the same item",{timeout:60_000},async t=>{
  let clock=1700000000000;
  const steps=[chunk("Before."),call("list"),chunk("During."),tool("tool_call","list","ls -a","execute","in_progress"),chunk("After.")];
  const relay=await harnessRelay(t,[{steps,hang:true}],{...SEGMENTED,liveReplySaveMs:40,now:()=>clock++});
  const {threadId,next}=relay,{turn:{id:turnId}}=await relay.rpc("turn/start",{threadId,input:[{type:"text",text:"List"}]});
  await next.waitFor(frame=>frame.method==="item/agentMessage/delta"&&frame.params.delta.endsWith("After."));
  const callFrames=frames=>ofTurn(frames,turnId).filter(frame=>frame.params.item?.id==="list");
  const sent=callFrames(next.frames()),start=sent[0].params.startedAtMs;
  const {liveTurn}=await next.request("thread/resume",{threadId,excludeTurns:true});
  const read=await next.request("trebell/item/read",{threadId,turnId,itemId:"list"});
  let record;
  for(let i=0;i<100;i++){
    record=relay.threadStore.liveTurn(threadId);if(record?.reply.endsWith("After."))break;
    await new Promise(resolve=>setTimeout(resolve,10));
  }
  assert.ok(Number.isFinite(start));
  assert.equal(read.open,true);
  for(const item of [record.items.find(item=>item.id==="list"),liveTurn.items.find(item=>item.id==="list"),read.item]){
    assert.deepEqual([item.startedAtMs,item.command,item.status],[start,"ls -a","inProgress"]);
  }
  assert.deepEqual(sent.map(frame=>frame.method),["item/started","item/tool/progress"]);
  assert.deepEqual(callFrames(relay.classic).map(frame=>frame.method),["item/started","item/started"]);
});

test("a thought completed inside a stretch is immediately readable and paged, without moving ahead of the stretch",{timeout:60_000},async t=>{
  const relay=await harnessRelay(t,[{steps:[chunk("Reading"),thought("Check both files."),chunk(" now."),{wait:2000}]}]);
  const {threadId,next,timeline}=relay;
  await relay.turn("Read both",{whileRunning:async turnId=>{
    const end=await next.waitFor(frame=>frame.method==="item/completed"&&frame.params.item?.type==="reasoning");
    const id=end.params.item.id,first=`user-${turnId}`,stretch=`segment-${turnId}-1`;
    for(const request of [relay.rpc,(method,params)=>timeline.request(method,params)]){
      const read=await request("thread/read",{threadId}),resume=await request("thread/resume",{threadId,excludeTurns:false});
      const page=await request("thread/items/list",{threadId,turnId,sortDirection:"asc"});
      const turns=await request("thread/turns/list",{threadId,itemsView:"full"});
      for(const items of [read.thread.turns.at(-1).items,resume.thread.turns.at(-1).items,page.data.map(entry=>entry.item),turns.data[0].items]){
        assert.deepEqual(items.map(item=>item.id),[first,id]);
        assert.deepEqual(items[1].content,["Check both files."]);
      }
    }
    const live=(await next.request("thread/resume",{threadId,excludeTurns:true})).liveTurn;
    assert.deepEqual(live.items.map(item=>item.id),[first,stretch,id]);
    assert.equal(live.items[1].phase,null);
    assert.equal((await next.request("trebell/item/read",{threadId,turnId,itemId:id})).open,false);
  }});
  const stored=relay.threadStore.get(threadId).turns.at(-1);
  assert.deepEqual(stored.items.map(item=>item.type),["userMessage","textSegment","reasoning","agentMessage"]);
});

const diagnostic="Error: ConnectError: [unavailable] getaddrinfo ENOTFOUND api2.cursor.sh";
for(const [name,before] of [["alone",[]],["after a tool",[chunk("Checking the file."),call("read"),done("read")]],["after a thought",[chunk("Checking the file."),thought("Check the path.")]]]){
  test(`Cursor's lost connection ${name} is an error, never a stretch pointing beyond the reply`,{timeout:60_000},async t=>{
    const relay=await harnessRelay(t,[{steps:[...before,chunk(diagnostic)]}]),id=await relay.turn("Read");
    const stored=relay.threadStore.get(relay.threadId).turns.at(-1),reply=replyOf(stored);
    assert.equal(stored.status,"failed");assert.equal(stored.error.message,diagnostic);
    assert.equal(reply?.text,before.length?"Checking the file.":undefined);
    const read=await readTurn(relay.next,relay.threadId,id),stretches=read.items.filter(isSegment);
    const sent=ofTurn(relay.next.frames(),id).filter(frame=>frame.method==="item/completed"&&isSegment(frame.params.item)).map(frame=>frame.params.item);
    assert.deepEqual(sent,stretches);
    for(const item of stretches){
      assert.equal(item.phase,"commentary");
      if(item.text.includes(diagnostic)){assert.equal(item.reply,null);assert.equal(item.superseded?.reason,"replaced")}
    }
    const visible=read.items.filter(item=>(isSegment(item)||item.type==="agentMessage")&&!item.superseded);
    assert.deepEqual(visible.map(item=>item.text),before.length?["Checking the file."]:[]);
    assertWholeWords(reply,stretches.filter(item=>item.reply));
  });
}

test("after quit, interrupted stretches hold the restart reply once and not the continuation's own answer",{timeout:60_000},async t=>{
  const meta=new Map(),state={settings:()=>({activeEnvironmentId:null,continueThreadsAfterRestart:true}),threadMeta:id=>meta.get(id)||{},updateThreadMeta:(id,patch)=>meta.set(id,{...meta.get(id),...patch})};
  const relay=await harnessRelay(t,[{steps:[chunk("Reading now.")],hang:true}],{...SEGMENTED,state});
  const {threadId,next}=relay,{turn}=await relay.rpc("turn/start",{threadId,input:[{type:"text",text:"Read"}]});
  await next.waitFor(frame=>frame.method==="item/agentMessage/delta");await relay.relay.close();
  const store=new AgentThreadStore(relay.threadStore.env);
  assert.deepEqual(store.reconcileRestart({continueAfterRestart:true}).map(entry=>entry.turnId),[turn.id]);
  const cut=store.get(threadId).turns.at(-1);
  assert.equal(replyOf(cut).id,`assistant-${turn.id}-restart1`);
  assertWholeWords(replyOf(cut),cut.items.filter(isSegment));
  assert.deepEqual(turnWithSegments(cut).items.filter(item=>item.text).map(item=>item.text),["Reading now."]);
  store.restartTurn(threadId,turn.id);
  store.addItem(threadId,turn.id,{type:"agentMessage",id:`assistant-${turn.id}`,text:"Finished reading."});
  const continued=store.finishTurn(threadId,turn.id);store.close?.();
  assert.deepEqual(turnWithSegments(continued).items.filter(item=>item.text).map(item=>item.text),["Reading now.","Finished reading."]);
});

test("a quit masks across the tool before bounding the restart reply, including a value longer than its live record",{timeout:60_000},async t=>{
  const longValue=sample.repeat(Math.ceil(256*1024/sample.length)+1);
  const meta=new Map(),state={settings:()=>({activeEnvironmentId:null,continueThreadsAfterRestart:true}),threadMeta:id=>meta.get(id)||{},updateThreadMeta:(id,patch)=>meta.set(id,{...meta.get(id),...patch})};
  const relay=await harnessRelay(t,[{steps:[chunk("Example: Bearer"),call("check"),done("check"),chunk(longValue)],hang:true}],{...SEGMENTED,state});
  const {threadId,next}=relay,{turn}=await relay.rpc("turn/start",{threadId,input:[{type:"text",text:"Read"}]});
  await next.waitFor(frame=>frame.method==="item/agentMessage/delta"&&frame.params.itemId==="segment-"+turn.id+"-2");
  await relay.relay.close();
  const store=new AgentThreadStore(relay.threadStore.env);
  try{
    const record=store.liveTurn(threadId);
    assert.equal(JSON.stringify(record).includes(sample),false,"no tail of the value survives the bound");
    assert.equal(record.reply,"Example: Bearer [redacted]");
    store.reconcileRestart({continueAfterRestart:true});
    const cut=store.get(threadId).turns.at(-1);
    assert.equal(JSON.stringify(cut).includes(sample),false);
    assertWholeWords(replyOf(cut),cut.items.filter(isSegment));
  }finally{store.close()}
});

for(const stop of ["crash","quit"])test(`a bounded ${stop} reply keeps the offsets of both identical tail stretches`,{timeout:60_000},async t=>{
  const meta=new Map(),state={settings:()=>({activeEnvironmentId:null,continueThreadsAfterRestart:true}),threadMeta:id=>meta.get(id)||{},updateThreadMeta:(id,patch)=>meta.set(id,{...meta.get(id),...patch})};
  const tail="FruitStandTail.",first="  "+"orange ".repeat(39000)+"END";
  const steps=[chunk(first),call("one"),done("one"),chunk(tail),call("two"),done("two"),chunk(tail+"  ")];
  const relay=await harnessRelay(t,[{steps,hang:true}],{...SEGMENTED,state,liveReplySaveMs:40});
  const {threadId,next}=relay,{turn}=await relay.rpc("turn/start",{threadId,input:[{type:"text",text:"Read"}]});
  await next.waitFor(frame=>frame.method==="item/agentMessage/delta"&&frame.params.itemId===`segment-${turn.id}-3`);
  if(stop==="quit")await relay.relay.close();
  const store=new AgentThreadStore(relay.threadStore.env);
  try{
    let live;
    for(let i=0;i<100;i++){
      live=store.liveTurn(threadId);
      if(live?.reply.endsWith(tail+"  "))break;
      await new Promise(resolve=>setTimeout(resolve,10));
    }
    assert.equal(live.reply.length,256*1024);
    assert.ok(live.reply.includes("Trebell truncated"));
    store.reconcileRestart({continueAfterRestart:true});
    const cut=store.get(threadId).turns.at(-1),reply=replyOf(cut),stretches=cut.items.filter(isSegment);
    assert.equal(reply.id,`assistant-${turn.id}-restart1`);
    assert.ok(reply.text===live.reply.trim());
    assert.ok(reply.text.endsWith(tail+"\n\n"+tail));
    assert.deepEqual(stretches.slice(1).map(item=>item.reply),[reply.text.indexOf(tail),reply.text.lastIndexOf(tail)].map(offset=>({itemId:reply.id,offset})));
    assert.deepEqual(turnWithSegments(cut).items.map(item=>item.type),["userMessage","textSegment","commandExecution","textSegment","commandExecution","textSegment"]);
  }finally{store.close()}
});

test("resuming a continuation keeps its open stretch before a later thought when the earlier reply is hidden",{timeout:60_000},async t=>{
  const meta=new Map(),state={settings:()=>({activeEnvironmentId:null,continueThreadsAfterRestart:true}),threadMeta:id=>meta.get(id)||{},updateThreadMeta:(id,patch)=>meta.set(id,{...meta.get(id),...patch})};
  const fx=await scriptedAcp(t,{...CURSOR,prompts:[{steps:[chunk("Reading"),thought("Check the list."),chunk(" now.")],hang:true}]});
  const {threadStore:store,url,rpc}=await acpRelay(t,"cursor",fx,{...SEGMENTED,state});
  const {id:threadId}=store.create({runtime:"cursor",cwd:fx.root,providerSessionId:"cursor-session"}),{id:turnId}=store.addTurn(threadId,{inputText:"Read"});
  const first={type:"textSegment",id:`segment-${turnId}-1`,text:"Checking.",phase:null,reply:null,superseded:null};
  store.keepLiveTurn(threadId,turnId,{delivered:true,reply:first.text,items:[first]});
  assert.deepEqual(store.reconcileRestart({continueAfterRestart:true}).map(entry=>entry.turnId),[turnId]);
  const next=await openWindow(url,EVERY_FEATURE);t.after(()=>next.close());
  const thoughtEnd=await next.waitFor(frame=>frame.method==="item/completed"&&frame.params.item?.type==="reasoning");
  const {liveTurn}=await next.request("thread/resume",{threadId,excludeTurns:true});
  const second=`segment-${turnId}-2`,thoughtId=thoughtEnd.params.item.id;
  assert.deepEqual(liveTurn.items.map(item=>item.id),[`user-${turnId}`,first.id,second,thoughtId]);
  assert.equal(liveTurn.items[1].reply.itemId,`assistant-${turnId}-restart1`);
  assert.equal(liveTurn.items[2].startedAtMs,next.frames().find(frame=>frame.method==="item/started"&&frame.params.item.id===second).params.startedAtMs);
  const classic=await rpc("thread/read",{threadId});
  assert.deepEqual(classic.thread.turns.at(-1).items.map(item=>item.id),[`user-${turnId}`,`assistant-${turnId}-restart1`,thoughtId]);
});

test("a running call and a masked stretch keep their own starts, text and places across a crash",{timeout:60_000},async t=>{
  const steps=[chunk("Example: X-API-KEY:"),tool("tool_call","list","ls","execute","in_progress"),chunk(sample),thought("Check the list."),chunk(" shown.")];
  const relay=await harnessRelay(t,[{steps,hang:true}],{...SEGMENTED,liveReplySaveMs:40});
  const {threadId,next}=relay,{turn:{id:turnId}}=await relay.rpc("turn/start",{threadId,input:[{type:"text",text:"List"}]});
  const thoughtEnd=await next.waitFor(frame=>frame.method==="item/completed"&&frame.params.item?.type==="reasoning");
  const first=`segment-${turnId}-1`,second=`segment-${turnId}-2`,order=[`user-${turnId}`,first,"list",second,thoughtEnd.params.item.id];
  let record;
  for(let i=0;i<100;i++){
    record=relay.threadStore.liveTurn(threadId);
    if(record?.items?.some(item=>item.id===second&&item.text.endsWith(" shown.")))break;
    await new Promise(resolve=>setTimeout(resolve,10));
  }
  assert.equal(record.reply,"Example: x-api-key: [redacted] shown.");
  assert.equal(JSON.stringify(record).includes(sample),false);
  assert.deepEqual(record.items.map(item=>[item.id,item.text]),[["list",undefined],[second,"[redacted] shown."]]);
  assert.deepEqual(record.stretch,{at:3,offset:record.reply.indexOf("[redacted]")});
  const {liveTurn}=await next.request("thread/resume",{threadId,excludeTurns:true});
  assert.deepEqual(liveTurn.items.map(item=>item.id),order);
  for(const item of record.items){
    const start=next.frames().find(frame=>frame.method==="item/started"&&frame.params.item.id===item.id).params.startedAtMs;
    const read=await next.request("trebell/item/read",{threadId,turnId,itemId:item.id});
    assert.equal(read.open,true);
    assert.ok(Number.isFinite(start));
    assert.deepEqual([item.startedAtMs,liveTurn.items.find(entry=>entry.id===item.id).startedAtMs,read.item.startedAtMs],[start,start,start]);
  }
  const store=new AgentThreadStore(relay.threadStore.env);
  try{
    assert.deepEqual(store.reconcileRestart({continueAfterRestart:true}),[]);
    const cut=store.get(threadId).turns.at(-1);
    assert.deepEqual(turnWithSegments(cut).items.map(item=>item.id),order);
    assert.equal(cut.items.find(item=>item.id==="list").status,"stopped");
    assert.ok(cut.items.every(item=>!Object.hasOwn(item,"startedAtMs")));
    assert.equal(replyOf(cut).id,`assistant-${turnId}-restart1`);
    assert.equal(replyOf(cut).text,record.reply);
    assertWholeWords(replyOf(cut),cut.items.filter(isSegment));
  }finally{store.close()}
});

test("a crash mid-stretch keeps the open text once in front of a completed thought, and the next reply stays separate",{timeout:60_000},async t=>{
  const relay=await harnessRelay(t,[{steps:[chunk("I checked."),call("list"),done("list"),chunk("Now"),thought("Read the results."),chunk(" reading.")],hang:true}],{...SEGMENTED,liveReplySaveMs:40});
  const {threadId,next}=relay,{turn}=await relay.rpc("turn/start",{threadId,input:[{type:"text",text:"Read"}]});
  await next.waitFor(frame=>frame.method==="item/completed"&&frame.params.item?.type==="reasoning");
  for(let i=0;i<100&&relay.threadStore.liveTurn(threadId)?.items?.[0]?.text!=="Now reading.";i++)await new Promise(resolve=>setTimeout(resolve,10));
  const store=new AgentThreadStore(relay.threadStore.env);
  try{
    store.reconcileRestart({continueAfterRestart:true});
    const interrupted=store.get(threadId).turns.at(-1),stretches=interrupted.items.filter(isSegment);
    assert.deepEqual(stretches.map(item=>item.text),["I checked.","Now reading."]);
    assert.deepEqual(turnWithSegments(interrupted).items.map(item=>item.type),["userMessage","textSegment","commandExecution","textSegment","reasoning"]);
    assertWholeWords(replyOf(interrupted),stretches);
    assert.equal(replyOf(interrupted).id,"assistant-"+turn.id+"-restart1");
    store.restartTurn(threadId,turn.id);
    store.addItem(threadId,turn.id,{type:"agentMessage",id:"assistant-"+turn.id,text:"New answer."});
    assert.equal(turnWithSegments(store.finishTurn(threadId,turn.id)).items.at(-1).text,"New answer.");
  }finally{store.close()}
});

test("a successful tool-last turn makes just its last stretch final in place, never a stopped turn's",{timeout:60_000},async t=>{
  const last=[chunk("All tests passed."),call("report"),done("report")];
  const relay=await harnessRelay(t,[{steps:last},{steps:[chunk("Running."),call("test"),done("test"),...last]},{steps:last,stopReason:"cancelled"}]);
  for(const phases of [["final"],["commentary","final"],["commentary"]]){
    const id=await relay.turn("Check"),frames=ofTurn(relay.next.frames(),id),read=await readTurn(relay.next,relay.threadId,id);
    const stretches=read.items.filter(isSegment),reply=replyOf(relay.threadStore.get(relay.threadId).turns.at(-1));
    assert.deepEqual(stretches.map(item=>item.phase),phases);
    assertWholeWords(reply,stretches);
    assert.equal(stretches.at(-1).text,"All tests passed.");
    assert.deepEqual(frames.filter(replyFrame),[]);
    assert.deepEqual(frames.filter(frame=>frame.method==="item/agentMessage/delta").map(frame=>frame.params.delta),stretches.map(item=>item.text));
    const latest=new Map(frames.filter(frame=>frame.method==="item/completed"&&isSegment(frame.params.item)).map(frame=>[frame.params.item.id,frame.params.item]));
    assert.deepEqual([...latest.values()],stretches);
    assert.deepEqual(frames.find(frame=>frame.method==="turn/completed").params.turn.items.filter(isSegment),stretches);
  }
});

// The recorded Claude Code and OpenCode turns of the relay goldens, with the relay told to segment that harness's text: the classic window
// still receives its golden byte for byte, frames and reads, and the new UI's window gets the text as stretches in place of the reply's
// deltas and item, and every other frame as before.
const withHarnessSegments=(scenario,kind)=>({...scenario,async open(args){const opened=await scenario.open(args);return {...opened,relayOptions:{...opened.relayOptions,harnessTextSegments:[kind]}}}});
const recordedTurn=record=>record.reads.find(read=>read.method==="thread/read"&&read.params.includeTurns!==false).result.thread.turns.at(-1);

test("WIRE-STREAM-01 c: identity without segments batches a relay reply across a tool and flushes its last piece before completion",{timeout:60_000},async t=>{
  const pieces=["Read 📁.","One"," more"," file."," Done."],before=pieces[0],after=pieces.slice(1).join("");
  const scenario={...openCodeTurn,async play({window,repo,onPrompt,tick}){
    onPrompt(async({messageID,part})=>{
      const id=`prt_${messageID}`,tool={id:"prt_ls",type:"tool",tool:"bash",callID:"list"};
      part({type:"text",id:"prt_intro",text:before});
      await window.waitFor(frame=>frame.params?.delta===before);
      part({...tool,state:{status:"pending",input:{},raw:""}});
      part({...tool,state:{status:"completed",input:{command:"ls"},output:"parser.mjs",time:{start:1,end:2}}});
      let text="";
      for(const piece of pieces.slice(1,4)){
        text+=piece;part({type:"text",id,text});
        await window.waitFor(frame=>frame.params?.delta?.endsWith(piece));
      }
      tick(50);
      part({type:"text",id,text:after});
      await window.waitFor(frame=>frame.params?.delta===pieces[4]);
      return after;
    });
    const {thread}=await window.request("thread/start",{cwd:repo,approvalPolicy:"on-request",sandbox:"workspace-write"});
    await window.request("turn/start",{threadId:thread.id,input:[{type:"text",text:"Read"}]});
    await window.waitFor(frame=>frame.method==="turn/completed");return thread.id;
  }};
  const record=await recordRelayTurn(t,withHarnessSegments(scenario,"opencode"),{nextWindow:true,nextHello:{protocol:1,accepts:["timeline","streamIdentity"]}});
  const {id}=recordedTurn(record),reply=replyOf(recordedTurn(record));
  const deltas=frames=>frames.filter(frame=>frame.method==="item/agentMessage/delta");
  assert.deepEqual(deltas(record.frames).map(frame=>frame.params.delta),[before,"\n\nOne"," more"," file."," Done."]);
  const frames=record.next.frames,seen=deltas(frames);
  assert.deepEqual(seen.map(({params})=>[params.itemId,params.offset,params.delta]),[
    [`assistant-${id}`,0,before],[`assistant-${id}`,before.length,"\n\nOne more file."],[`assistant-${id}`,before.length+"\n\nOne more file.".length," Done."],
  ]);
  assert.equal(seen.map(frame=>frame.params.delta).join(""),reply.text);
  assert.ok(frames.indexOf(seen.at(-1))<frames.findIndex(frame=>frame.method==="item/completed"&&frame.params.item.id===reply.id));
  assert.deepEqual(recordedTurn(record.next).items,recordedTurn(record).items);
});

test("a running OpenCode call in the middle of a word in one text part leaves the word and the stretch whole",{timeout:60_000},async t=>{
  const text="Read the parser.";
  const scenario={...openCodeTurn,async play({window,repo,onPrompt}){
    onPrompt(async({messageID,part})=>{
      const id=`prt_${messageID}`,tool={id:"prt_ls",type:"tool",tool:"bash",callID:"list"};
      part({type:"text",id,text:"Read the par"});
      await window.waitFor(frame=>frame.params?.delta==="Read the par");
      part({...tool,state:{status:"running",input:{command:"ls"},time:{start:1}}});
      await window.waitFor(frame=>frame.method==="item/tool/progress"&&frame.params.item.id==="list");
      part({type:"text",id,text});
      await window.waitFor(frame=>frame.params?.delta==="ser.");
      part({...tool,state:{status:"completed",input:{command:"ls"},output:"parser.mjs",time:{start:1,end:2}}});
      await window.waitFor(frame=>frame.method==="item/completed"&&frame.params.item.id==="list");
      return text;
    });
    const {thread}=await window.request("thread/start",{cwd:repo,approvalPolicy:"on-request",sandbox:"workspace-write"});
    await window.request("turn/start",{threadId:thread.id,input:[{type:"text",text:"Read"}]});
    await window.waitFor(frame=>frame.method==="turn/completed");return thread.id;
  }};
  const record=await recordRelayTurn(t,withHarnessSegments(scenario,"opencode"),{nextWindow:true});
  const classic=recordedTurn(record),next=recordedTurn(record.next),stretches=segmentsOf(record.next.frames,next.id);
  assert.equal(replyOf(classic).text,text);
  assert.deepEqual(stretches.map(item=>[item.text,item.phase]),[[text,"final"]]);
  assert.deepEqual(next.items.map(item=>item.id),[`user-${next.id}`,stretches[0].id,"list"]);
  assertWholeWords(replyOf(classic),stretches);
});

test("a steer is immediately readable but stays after a Claude stretch that was already open",{timeout:60_000},async t=>{
  const scenario={...claudeTurn,async play({window,repo,onTurn}){
    let finish;
    onTurn(({message,index,emit})=>{
      if(index)return;
      finish=()=>emit(claudeResult(message,{result:"Reading now."}));
      emit({type:"assistant",uuid:"response",parent_tool_use_id:null,message:{id:"msg_intro",model:"claude-test",content:[{type:"text",text:"Reading now."}]}});
    });
    const {thread}=await window.request("thread/start",{cwd:repo,model:"default",permissionProfile:"full"});
    await window.request("turn/start",{threadId:thread.id,input:[{type:"text",text:"Read"}]});
    await window.waitFor(frame=>frame.params?.delta==="Reading now.");
    const steer=await window.request("turn/steer",{threadId:thread.id,input:[{type:"text",text:"Just the first file"}]});
    const mid=await window.request("thread/read",{threadId:thread.id});
    assert.equal(mid.thread.turns.at(-1).items.at(-1).id,steer.itemId);
    finish();await window.waitFor(frame=>frame.method==="turn/completed");return thread.id;
  }};
  const record=await recordRelayTurn(t,withHarnessSegments(scenario,"claude"),{nextWindow:true}),next=recordedTurn(record.next);
  assert.deepEqual(next.items.map(item=>item.type),["userMessage","textSegment","userMessage"]);
  assert.deepEqual(next.items.map(item=>item.id),framedItems(record.next.frames,next.id));
  assert.deepEqual(segmentsOf(record.next.frames,next.id).map(item=>item.text),["Reading now."]);
});

const isFeedFrame=frame=>frame.method==="trebell/threads/changed";
const isOffsetDelta=frame=>frame.method==="item/reasoning/textDelta"||frame.method==="item/commandExecution/outputDelta";
// The classic window's deltas of reasoning and command output as a window that takes streamIdentity gets them, with their offsets.
function withOffsets(frames){
  const lengths=new Map();
  return frames.map(frame=>{
    if(!isOffsetDelta(frame))return frame;
    const offset=lengths.get(frame.params.itemId)??0;lengths.set(frame.params.itemId,offset+frame.params.delta.length);
    return {...frame,params:{...frame.params,offset}};
  });
}
// value with the items test picks taken out of every turn's items and every page of items it holds.
function withoutItems(value,test){
  if(Array.isArray(value))return value.filter(entry=>!(entry&&typeof entry==="object"&&"turnId" in entry&&"item" in entry&&test(entry.item))).map(entry=>withoutItems(entry,test));
  if(!value||typeof value!=="object")return value;
  return Object.fromEntries(Object.entries(value).map(([key,child])=>[key,key==="items"&&Array.isArray(child)?child.filter(item=>!test(item)).map(item=>withoutItems(item,test)):withoutItems(child,test)]));
}
// Claude Code announces its call (tool_call, item/started); OpenCode 1.x first reports this one running (an update, item/tool/progress),
// which starts the call all the same.
for(const [name,golden,scenario,kind,answer,call,callStart] of [["a Claude Code","claude-tool-call",claudeTurn,"claude",CLAUDE_ANSWER,"toolu_golden_ls","item/started"],["an OpenCode","opencode-tool-call",openCodeTurn,"opencode",OPENCODE_ANSWER,"call_golden_ls","item/tool/progress"]]){
  test(`${name} turn whose text the relay segments sends a classic window exactly its golden, and a window of the new UI the text as stretches cut at the tool call`,{timeout:60_000},async t=>{
    const record=await recordRelayTurn(t,withHarnessSegments(scenario,kind),{nextWindow:true});
    await assertMatchesGolden(golden,record);
    // The steps of Claude Code's own start, which only such a window hears of (WIRE-PHASE-01), are relay-goldens.test.mjs's.
    const notifications=record.frames.filter(frame=>frame.method!==undefined),all=record.next.frames.filter(frame=>!isFeedFrame(frame)&&frame.method!=="trebell/turn/phase");
    const turnId=notifications.find(frame=>frame.method==="turn/started").params.turn.id;
    for(const frame of all)assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame));
    const reply=notifications.filter(frame=>frame.method==="item/completed"&&frame.params.item.type==="agentMessage").at(-1).params.item;
    // The answer is the reply's end, which the second stretch holds from the break the tool call made (the harness's own, or the relay's).
    const stretches=segmentsOf(all,turnId);
    assert.deepEqual(stretches.map(({id,phase})=>[id,phase]),[[`segment-${turnId}-1`,"commentary"],[`segment-${turnId}-2`,"final"]]);
    assert.equal(stretches[0].text,"I will list the folder first.");
    assert.equal(stretches[1].text.trim(),answer);
    assert.deepEqual(stretches.map(stretch=>stretch.reply),[{itemId:reply.id,offset:0},{itemId:reply.id,offset:reply.text.length-stretches[1].text.length}]);
    assertWholeWords(reply,stretches);
    // The stretch the tool call cut ends as that call starts.
    const end=all.findIndex(frame=>frame.method==="item/completed"&&frame.params.item.id===stretches[0].id);
    assert.deepEqual([all[end+1].method,all[end+1].params.item?.id],[callStart,call]);
    // Every other frame is the classic window's, in the same order, the reply's deltas and item left out, its steps in the timeline's form.
    assert.deepEqual(all.filter(replyFrame),[],"no reply delta or reply item");
    assert.deepEqual(withoutItems(withoutCost(all.filter(frame=>!segmentFrame(frame))),isSegment),withOffsets(inTimelineForm(withoutItems(notifications.filter(frame=>!replyFrame(frame)),item=>item?.type==="agentMessage"))));
    // Its reads give the stretches in place of the reply item.
    const turnRead=record.next.reads.find(read=>read.method==="thread/read"&&read.params.includeTurns!==false).result.thread.turns.find(turn=>turn.id===turnId);
    assert.deepEqual(turnRead.items.filter(isSegment),stretches);
    assert.equal(turnRead.items.some(item=>item.type==="agentMessage"),false);
  });
}

test("a crash while two header stretches wait preserves both positions without exposing a new completion",{timeout:60_000},async t=>{
  const steps=[chunk("Intro.\nAUTHORIZATION:"),call("one"),done("one"),chunk("BASIC"),call("two"),done("two")];
  const relay=await harnessRelay(t,[{steps,hang:true}],{...SEGMENTED,liveReplySaveMs:30});
  const {threadId,next}=relay,{turn:{id}}=await relay.rpc("turn/start",{threadId,input:[{type:"text",text:"Read"}]});
  await next.waitFor(frame=>frame.method==="item/completed"&&frame.params.item.id==="two");
  const first=`segment-${id}-1`,second=`segment-${id}-2`;
  assert.deepEqual(next.frames().filter(frame=>frame.method==="item/completed"&&isSegment(frame.params.item)),[]);
  const store=new AgentThreadStore(relay.threadStore.env);
  try{
    let snapshot;
    for(let i=0;i<100;i++){
      snapshot=store.liveTurn(threadId);
      if(snapshot?.reply.endsWith("BASIC"))break;
      await new Promise(resolve=>setTimeout(resolve,10));
    }
    assert.equal(snapshot.reply,"Intro.\nAUTHORIZATION:\n\nBASIC");
    store.reconcileRestart();
    const cut=store.get(threadId).turns.at(-1);
    assert.deepEqual(turnWithSegments(cut).items.map(item=>item.id),[`user-${id}`,first,"one",second,"two"]);
    const stretches=cut.items.filter(isSegment);
    assert.deepEqual(stretches.map(item=>[item.phase,item.text]),[["commentary","Intro.\nAUTHORIZATION:"],["commentary","BASIC"]]);
    assertWholeWords(replyOf(cut),stretches);
  }finally{store.close()}
});

// WIRE-READ-01: an identity-only reader gets the merged view, but its offsets must describe the same masked text on every surface.
test("identity-only observers agree on a masked relay reply across a live read, a fresh resume and the last batch",{timeout:60_000},async t=>{
  const header="Example: bearer",ending=" is synthetic.",expected="Example: Bearer [redacted]";
  const relay=await harnessRelay(t,[{steps:[chunk(header),call("ls"),done("ls"),chunk(sample),{waitForRelease:true},chunk(ending)]}]);
  const {threadId}=relay,hello={protocol:1,accepts:["timeline","streamIdentity","itemRead"]};
  const observer=await relay.open(hello);
  let fresh,resume;
  const id=await relay.turn("Read",{whileRunning:async turnId=>{
    try{
      const itemId=`assistant-${turnId}`;
      await relay.next.waitFor(frame=>frame.method==="item/agentMessage/delta"&&frame.params.itemId===`segment-${turnId}-2`);
      await observer.waitFor(frame=>frame.method==="item/agentMessage/delta"&&frame.params.delta.includes("[redacted]"),3000);
      const read=await observer.request("trebell/item/read",{threadId,turnId,itemId});
      assert.equal(read.open,true);assert.equal(read.item.text,expected);
      fresh=await relay.open(hello);resume=fresh.send("thread/resume",{threadId,excludeTurns:true});
      const result=await resume.answer;
      assert.deepEqual(result.trebellLiveReply,{turnId,text:expected});
      assert.deepEqual(result.liveTurn.items.at(-1),read.item);
    }finally{await writeFile(relay.fx.env.TREBELL_ACP_SCENARIO+".released","",{flag:"wx"})}
  }});
  const itemId=`assistant-${id}`;
  let held="";
  for(const frame of ofTurn(observer.frames(),id)){
    if(frame.method!=="item/agentMessage/delta")continue;
    assert.equal(frame.params.itemId,itemId);assert.equal(frame.params.offset,held.length);
    held+=frame.params.delta;
  }
  assert.equal(held,expected+ending);
  assert.equal(JSON.stringify([observer.messages,fresh.messages]).includes(sample),false);
  assert.deepEqual(catchUp(fresh,resume.id,id).completions,[{id:itemId,held,text:held}]);
  assert.equal(replyOf(await readTurn(observer,threadId,id)).text,held);
  assert.deepEqual(ofTurn(relay.classic,id).filter(frame=>frame.method==="item/agentMessage/delta").map(frame=>frame.params.delta),[header,"\n\n"+sample,ending]);
});
