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
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { assertMatchesGolden, recordRelayTurn } from "./fixtures/relay-golden-recorder.mjs";
import { CLAUDE_ANSWER, OPENCODE_ANSWER, claudeTurn, openCodeTurn } from "./fixtures/relay-golden-scenarios.mjs";
import { acpRelay, scriptedAcp, select } from "./fixtures/scripted-acp.mjs";
import { EVERY_FEATURE, TIMELINE_ALONE, catchUp, openWindow } from "./fixtures/timeline-window.mjs";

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
    await whileRunning?.(turnId);
    await completed;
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
    assert.deepEqual(answer.liveTurn.items[1],{type:"textSegment",id,phase:null,text:"Reading the parser",reply:null,superseded:null});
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

// The recorded Claude Code and OpenCode turns of the relay goldens, with the relay told to segment that harness's text: the classic window
// still receives its golden byte for byte, frames and reads, and the new UI's window gets the text as stretches in place of the reply's
// deltas and item, and every other frame as before.
const withHarnessSegments=(scenario,kind)=>({...scenario,async open(args){const opened=await scenario.open(args);return {...opened,relayOptions:{...opened.relayOptions,harnessTextSegments:[kind]}}}});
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
    const notifications=record.frames.filter(frame=>frame.method!==undefined),all=record.next.frames.filter(frame=>!isFeedFrame(frame));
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
    // Every other frame is the classic window's, in the same order, the reply's deltas and item left out.
    assert.deepEqual(all.filter(replyFrame),[],"no reply delta or reply item");
    assert.deepEqual(withoutItems(all.filter(frame=>!segmentFrame(frame)),isSegment),withOffsets(withoutItems(notifications.filter(frame=>!replyFrame(frame)),item=>item?.type==="agentMessage")));
    // Its reads give the stretches in place of the reply item.
    const turnRead=record.next.reads.find(read=>read.method==="thread/read"&&read.params.includeTurns!==false).result.thread.turns.find(turn=>turn.id===turnId);
    assert.deepEqual(turnRead.items.filter(isSegment),stretches);
    assert.equal(turnRead.items.some(item=>item.type==="agentMessage"),false);
  });
}
