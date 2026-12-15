// Trebell Native's model-call text as segments (NativeAgentSession streamSegments; docs/ui-spec/15-wire.md WIRE-SEGMENT-01 to
// WIRE-SEGMENT-03), as the session reports them to the relay: each provider call whose answer can be the reply gives one segment, opened
// with its first text, closed as commentary when the call asked for tools and final when the loop ends with its text, and marked when
// its text is replaced. The relay's side (item ids, frames, storage and reads) is tests/native-text-segments-relay.test.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { NATIVE_REPLY_STREAM, NativeAgentSession } from "../src/native-agent-session.mjs";

const tools=[
  {type:"namespace",name:"trebell_repo",tools:[{name:"search_files"},{name:"read_source"}]},
  {type:"namespace",name:"trebell_workspace",tools:[{name:"read_file"},{name:"replace_text"}]},
  {type:"namespace",name:"trebell_terminal",tools:[{name:"run"}]},
];
function segmentRun({steps,prompt="Explain how the parser counts offsets.",provider="fixture",streamSegments=true,streamDrafts=false,semanticCompletionGate=false,executeTool=null,onEvent=null}={}){
  const updates=[],events=[],requests=[];let calls=0;
  const session=new NativeAgentSession({
    provider,model:"model-a",streamDrafts,streamSegments,semanticCompletionGate,tools,
    onUpdate:update=>updates.push(update.update),onEvent:event=>{events.push(event);onEvent?.(event,session)},
    providerTurn:async request=>{requests.push(request);const step=steps[calls++];if(!step)throw new Error("unexpected provider call "+calls);return step(request,request[NATIVE_REPLY_STREAM]||(()=>{}),session)},
    executeTool:executeTool||(async()=>({success:true,content:"tool output"})),
  });
  return {session,updates,events,requests,run:async()=>{await session.start({providerSessionId:"segment-session",model:"model-a"});return session.prompt([{type:"text",text:prompt}])}};
}
const textReply=(text,extra={})=>({id:"resp-"+text.length,text,toolCalls:[],usage:{},...extra});
const toolReply=(text,calls)=>({id:"resp-tools-"+calls[0].id,text,toolCalls:calls,usage:{}});
const read={id:"read-1",namespace:"trebell_workspace",name:"read_file",arguments:'{"path":"src/parser.mjs"}'};
const run={id:"run-1",namespace:"trebell_terminal",name:"run",arguments:'{"command":"npm test"}'};
const search={id:"search-1",namespace:"trebell_repo",name:"search_files",arguments:'{"query":"cache"}'};
// A call that waits until it is aborted (Stop or steering), then fails as an aborted request does.
const untilAborted=request=>new Promise((_resolve,reject)=>{if(request.signal.aborted)return reject(request.signal.reason);request.signal.addEventListener("abort",()=>reject(Object.assign(new Error("aborted"),{name:"AbortError"})),{once:true})});

const segmentUpdate=update=>/^agent_message_segment_/.test(update.sessionUpdate);
// The segments the updates report, in the order they opened: their text (the deltas joined), how many deltas, their phase and mark, and
// a mark a second update gave one already closed. Every delta comes before its segment's end.
function segmentsOf(updates){
  const byId=new Map(),order=[];
  for(const update of updates){
    if(update.sessionUpdate==="agent_message_segment_delta"){
      let segment=byId.get(update.segmentId);if(!segment){segment={text:"",deltas:0};byId.set(update.segmentId,segment);order.push(update.segmentId)}
      assert.equal(segment.phase,undefined,"no delta after its segment's end");segment.text+=update.content.text;segment.deltas++;
    }else if(update.sessionUpdate==="agent_message_segment_end"){const segment=byId.get(update.segmentId);assert.ok(segment,"a segment ends after its text");segment.phase=update.phase;segment.superseded=update.superseded?.reason??null}
    else if(update.sessionUpdate==="agent_message_segment_superseded"){const segment=byId.get(update.segmentId);assert.ok(segment?.phase,"only a closed segment is marked again");segment.marked=update.reason}
  }
  return order.map(id=>byId.get(id));
}
// The turn as the updates tell it: each segment's end, each tool call's start, a second mark and the reply.
const story=updates=>updates.flatMap(update=>
  update.sessionUpdate==="agent_message_segment_end"?[["segment",update.phase,update.superseded?.reason??null]]
  :update.sessionUpdate==="agent_message_segment_superseded"?[["marked",update.reason]]
  :update.sessionUpdate==="tool_call"?[["tool",update.toolCallId]]
  :update.sessionUpdate==="agent_message_chunk"?[["reply",update.content.text]]:[]);

test("text and a tool call, text and a tool call, then text alone give commentary, commentary and final segments, in order with the tool calls",async()=>{
  const final="The offsets now count from the start of the line.";
  const turn=segmentRun({steps:[
    async(_request,hook)=>{hook({type:"text",delta:"I'll read the parser first."});hook({type:"tool_call"});return toolReply("I'll read the parser first.",[read])},
    async(_request,hook)=>{hook({type:"text",delta:"Now the "});hook({type:"text",delta:"tests."});hook({type:"tool_call"});return toolReply("Now the tests.",[run])},
    async(_request,hook)=>{hook({type:"text",delta:"The offsets now count "});hook({type:"text",delta:"from the start of the line."});return textReply(final)},
  ]});
  assert.equal((await turn.run()).stopReason,"end_turn");
  assert.deepEqual(story(turn.updates),[["segment","commentary",null],["tool","read-1"],["segment","commentary",null],["tool","run-1"],["segment","final",null],["reply",final]]);
  assert.deepEqual(segmentsOf(turn.updates),[
    {text:"I'll read the parser first.",deltas:1,phase:"commentary",superseded:null},
    {text:"Now the tests.",deltas:2,phase:"commentary",superseded:null},
    {text:final,deltas:2,phase:"final",superseded:null},
  ]);
  assert.ok(turn.requests.every(request=>typeof request[NATIVE_REPLY_STREAM]==="function"),"every call can answer, so each carries the hook");
  assert.equal(new Set(turn.updates.filter(segmentUpdate).map(update=>update.segmentId)).size,3);
});

test("segments are off by default: no hook rides on a request and no segment is reported",async()=>{
  const turn=segmentRun({streamSegments:false,steps:[async(request,hook)=>{hook({type:"text",delta:"Done."});return textReply("Done.")}]});
  await turn.run();
  assert.equal(Object.getOwnPropertySymbols(turn.requests[0]).includes(NATIVE_REPLY_STREAM),false);
  assert.equal(turn.updates.some(segmentUpdate),false);assert.deepEqual(story(turn.updates),[["reply","Done."]]);
});

test("a call that cannot answer makes no segment: the completion gate's, a call that forces a tool and a compaction",async()=>{
  // The gate judges the text-only answer, which waits, open, until the gate takes it; the gate's own JSON is no segment.
  const gated=segmentRun({prompt:"Fix the stale entry bug in src/cache.mjs.",semanticCompletionGate:true,steps:[
    async()=>({id:"edit",text:"",toolCalls:[{id:"edit",namespace:"trebell_workspace",name:"replace_text",arguments:'{"path":"src/cache.mjs","old_text":"a","new_text":"b"}'}],usage:{}}),
    async(_request,hook)=>{hook({type:"text",delta:"Fixed the stale entry bug in src/cache.mjs."});return textReply("Fixed the stale entry bug in src/cache.mjs.")},
    async request=>{assert.equal(request.metadata.completionGate,true);assert.equal(request[NATIVE_REPLY_STREAM],undefined);assert.equal(gated.updates.filter(update=>update.sessionUpdate==="agent_message_segment_end").length,0,"the answer waits for the gate");return textReply('{"status":"complete","unresolved":[],"reason":"Done."}')},
  ],executeTool:async()=>({path:"src/cache.mjs",replacements:1})});
  await gated.run();assert.equal(gated.requests.length,3);
  assert.deepEqual(story(gated.updates),[["tool","edit"],["segment","final",null],["reply","Fixed the stale entry bug in src/cache.mjs."]]);
  // A prompt that names a tool: the loop does not take the text-only answer and forces the tool, whose call makes no segment though it
  // writes text, and the answer it did not take is rejected once the tool starts.
  const named=segmentRun({prompt:"Use trebell_repo/search_files to find the cache module and explain it.",steps:[
    async(_request,hook)=>{hook({type:"text",delta:"The cache module is src/cache.mjs."});return textReply("The cache module is src/cache.mjs.")},
    async(request,hook)=>{assert.equal(request.toolChoice.name,"search_files");assert.equal(request[NATIVE_REPLY_STREAM],undefined);hook({type:"text",delta:"Searching now."});return toolReply("Searching now.",[search])},
    async(_request,hook)=>{hook({type:"text",delta:"The cache module is src/cache.mjs, keyed by path."});return textReply("The cache module is src/cache.mjs, keyed by path.")},
  ]});
  await named.run();assert.ok(named.events.some(event=>event.name==="native.model.required_tool_recovery"));
  assert.deepEqual(story(named.updates),[["segment","final","rejected"],["tool","search-1"],["segment","final",null],["reply","The cache module is src/cache.mjs, keyed by path."]]);
  assert.doesNotMatch(JSON.stringify(segmentsOf(named.updates)),/Searching now/);
  // A compaction's brief streams into nothing.
  const updates=[];
  const compacting=new NativeAgentSession({provider:"fixture",model:"model-a",streamSegments:true,onUpdate:update=>updates.push(update.update),providerTurn:async request=>{assert.equal(request[NATIVE_REPLY_STREAM],undefined);return textReply("Continuation brief.")},executeTool:async()=>({}),initialMessages:[{role:"user",content:"earlier"},{role:"assistant",content:"answer"}]});
  await compacting.start({model:"model-a"});assert.equal((await compacting.compact({})).modelSummary,"Continuation brief.");assert.deepEqual(updates,[]);
});

test("text sent again is marked restart: a re-sent call, one whose first attempt wrote only past its tool call, and a call the loop retries after an error",async()=>{
  const resent=segmentRun({steps:[async(_request,hook)=>{hook({type:"text",delta:"The offsets are counted from"});hook({type:"restart"});hook({type:"text",delta:"The offsets count from 0."});return textReply("The offsets count from 0.")}]});
  await resent.run();
  assert.deepEqual(segmentsOf(resent.updates),[{text:"The offsets are counted from",deltas:1,phase:"commentary",superseded:"restart"},{text:"The offsets count from 0.",deltas:1,phase:"final",superseded:null}]);
  // The sink marks text past a tool call, and a restart only such text came before (provider-manager.mjs createStreamSink): the
  // segment holds the call's whole text all the same.
  const past=segmentRun({steps:[async(_request,hook)=>{
    hook({type:"text",delta:"Searching."});hook({type:"tool_call"});hook({type:"text",delta:" More after the call.",pastToolCall:true});hook({type:"restart",pastToolCall:true});
    hook({type:"text",delta:"Found it.",pastToolCall:true});return textReply("Found it.");
  }]});
  await past.run();
  assert.deepEqual(segmentsOf(past.updates),[{text:"Searching. More after the call.",deltas:2,phase:"commentary",superseded:"restart"},{text:"Found it.",deltas:1,phase:"final",superseded:null}]);
  const retried=segmentRun({steps:[
    async(_request,hook)=>{hook({type:"text",delta:"SENTINEL first attempt"});throw Object.assign(new Error("HTTP 503"),{status:503,retryable:true})},
    async(_request,hook)=>{hook({type:"text",delta:"Second attempt answer."});return textReply("Second attempt answer.")},
  ]});
  await retried.run();
  assert.deepEqual(story(retried.updates),[["segment","commentary","restart"],["segment","final",null],["reply","Second attempt answer."]]);
  assert.equal(segmentsOf(retried.updates)[0].text,"SENTINEL first attempt");
});

test("steering marks the text it cuts off steer: the segment closes inside steer(), before the steered message is stored, and a call the loop drops after it returned is marked by a second update",async()=>{
  let closedInsideSteer=null;
  const mid=segmentRun({steps:[
    async(request,hook,session)=>{
      hook({type:"text",delta:"Writing the test with tap"});
      const before=mid.updates.length;session.steer([{type:"text",text:"Use node:test instead."}]);
      closedInsideSteer=mid.updates.slice(before).filter(segmentUpdate);
      return untilAborted(request);
    },
    async(_request,hook)=>{hook({type:"text",delta:"I will write it with node:test instead."});return textReply("I will write it with node:test instead.")},
  ]});
  await mid.run();
  assert.deepEqual(closedInsideSteer.map(update=>[update.sessionUpdate,update.phase,update.superseded]),[["agent_message_segment_end","commentary",{reason:"steer"}]]);
  assert.deepEqual(story(mid.updates),[["segment","commentary","steer"],["segment","final",null],["reply","I will write it with node:test instead."]]);
  // The person steers as the call returns with a tool call: the loop drops that response, so its tool never runs, and its commentary,
  // closed when the call returned, is marked by a second update.
  const after=segmentRun({onEvent:(event,session)=>{if(event.name==="native.model.completed"&&event.data?.modelTurn===1)session.steer([{type:"text",text:"Do not run the tests."}])},steps:[
    async(_request,hook)=>{hook({type:"text",delta:"I'll run the tests."});hook({type:"tool_call"});return toolReply("I'll run the tests.",[run])},
    async(_request,hook)=>{hook({type:"text",delta:"Skipped the tests, as you asked."});return textReply("Skipped the tests, as you asked.")},
  ]});
  await after.run();
  assert.ok(after.events.some(event=>event.name==="native.steering.applied"&&event.data?.stage==="after_model"));
  assert.deepEqual(story(after.updates),[["segment","commentary",null],["marked","steer"],["segment","final",null],["reply","Skipped the tests, as you asked."]]);
});

// Once the verifier the person asked for passed after the edit, the loop refuses a response that asks for another tool: it drops the
// response and asks for the answer (native.verification.finalization_retry), so the response's commentary, closed when the call
// returned, is marked rejected by a second update, and its tool never runs.
test("a response the loop drops for asking a tool after the person's verifier passed has its commentary marked rejected",async()=>{
  const verify=id=>({id,namespace:"trebell_terminal",name:"run",arguments:JSON.stringify({command:"node",args:["verify.mjs"]})});
  const edit={id:"edit",namespace:"trebell_workspace",name:"replace_text",arguments:JSON.stringify({path:"src/a.mjs",old_text:"bad",new_text:"good"})};
  const turn=segmentRun({prompt:"Run node verify.mjs, fix the failure, then run it again. When it passes, reply with what changed.",steps:[
    async()=>toolReply("",[verify("verify-1")]),
    async()=>toolReply("",[edit]),
    async()=>toolReply("",[verify("verify-2")]),
    async(_request,hook)=>{hook({type:"text",delta:"I'll read the file once more."});hook({type:"tool_call"});return toolReply("I'll read the file once more.",[read])},
    async(_request,hook)=>{hook({type:"text",delta:"verify.mjs passes: src/a.mjs now says good."});return textReply("verify.mjs passes: src/a.mjs now says good.")},
  ],executeTool:async call=>call.id==="verify-1"?{exitCode:1,stdout:"FAIL"}:call.id==="verify-2"?{exitCode:0,stdout:"PASS"}:{path:"src/a.mjs",replacements:1}});
  await turn.run();
  assert.ok(turn.events.some(event=>event.name==="native.verification.finalization_retry"));
  assert.deepEqual(story(turn.updates),[["tool","verify-1"],["tool","edit"],["tool","verify-2"],["segment","commentary",null],["marked","rejected"],["segment","final",null],["reply","verify.mjs passes: src/a.mjs now says good."]]);
});

// The Anthropic lane sends a refused response again (native.model.provider_refusal), and only the refused call's own text is marked: a
// text-only answer that waits on a later call that makes no segment is left to what that call decides. The gate sent again takes the
// answer, which then closes final once, and a tool forced after it rejects it when the tool starts.
test("a refused call that makes no segment leaves the answer waiting on it to that call: the gate sent again takes it, a forced tool rejects it",async()=>{
  const gated=segmentRun({provider:"anthropic",prompt:"Fix the stale entry bug in src/cache.mjs.",semanticCompletionGate:true,steps:[
    async()=>({id:"edit",text:"",toolCalls:[{id:"edit",namespace:"trebell_workspace",name:"replace_text",arguments:'{"path":"src/cache.mjs","old_text":"a","new_text":"b"}'}],usage:{}}),
    async(_request,hook)=>{hook({type:"text",delta:"Fixed the stale entry bug."});return textReply("Fixed the stale entry bug.")},
    async request=>{assert.equal(request.metadata.completionGate,true);return textReply("",{finishReason:"refusal"})},
    async request=>{assert.equal(request.metadata.completionGate,true);return textReply('{"status":"complete","unresolved":[],"reason":"Done."}')},
  ],executeTool:async()=>({path:"src/cache.mjs",replacements:1})});
  await gated.run();
  assert.ok(gated.events.some(event=>event.name==="native.model.provider_refusal"&&event.status==="retrying"));
  assert.deepEqual(story(gated.updates),[["tool","edit"],["segment","final",null],["reply","Fixed the stale entry bug."]]);
  const named=segmentRun({provider:"anthropic",prompt:"Use trebell_repo/search_files to find the cache module and explain it.",steps:[
    async(_request,hook)=>{hook({type:"text",delta:"The cache module is src/cache.mjs."});return textReply("The cache module is src/cache.mjs.")},
    async request=>{assert.equal(request.toolChoice.name,"search_files");return {id:"refused",text:"",toolCalls:[{...search,id:"search-0",arguments:'{"query":"ca'}],finishReason:"refusal",usage:{}}},
    async()=>toolReply("",[search]),
    async(_request,hook)=>{hook({type:"text",delta:"The cache module is src/cache.mjs, keyed by path."});return textReply("The cache module is src/cache.mjs, keyed by path.")},
  ]});
  await named.run();
  assert.ok(named.events.some(event=>event.name==="native.model.provider_refusal"&&event.status==="retrying"));
  assert.deepEqual(story(named.updates),[["segment","final","rejected"],["tool","search-1"],["segment","final",null],["reply","The cache module is src/cache.mjs, keyed by path."]]);
});

test("a final answer the loop ends without is marked replaced, and the loop's reply follows as a final segment of its own",async()=>{
  const turn=segmentRun({steps:[async(_request,hook)=>{hook({type:"text",delta:"The offsets count from the line's start."});return textReply("The offsets now count from the start of the line, and the parser's tests cover it.")}]});
  await turn.run();
  assert.deepEqual(segmentsOf(turn.updates),[
    {text:"The offsets count from the line's start.",deltas:1,phase:"final",superseded:"replaced"},
    {text:"The offsets now count from the start of the line, and the parser's tests cover it.",deltas:1,phase:"final",superseded:null},
  ]);
  assert.deepEqual(story(turn.updates).at(-1),["reply","The offsets now count from the start of the line, and the parser's tests cover it."],"both segments end before the reply goes out");
});

test("text a Stop cuts off closes as commentary, never final and never replaced, whether it streams or waits for the gate",async()=>{
  const streaming=segmentRun({steps:[async(request,hook,session)=>{hook({type:"text",delta:"The offsets are"});queueMicrotask(()=>session.cancel());return untilAborted(request)}]});
  assert.equal((await streaming.run()).stopReason,"cancelled");
  assert.deepEqual(story(streaming.updates),[["segment","commentary",null]]);
  const waiting=segmentRun({prompt:"Fix the stale entry bug in src/cache.mjs.",semanticCompletionGate:true,steps:[
    async()=>({id:"edit",text:"",toolCalls:[{id:"edit",namespace:"trebell_workspace",name:"replace_text",arguments:'{"path":"src/cache.mjs","old_text":"a","new_text":"b"}'}],usage:{}}),
    async(_request,hook)=>{hook({type:"text",delta:"Fixed the stale entry bug."});return textReply("Fixed the stale entry bug.")},
    async(request,_hook,session)=>{queueMicrotask(()=>session.cancel());return untilAborted(request)},
  ],executeTool:async()=>({path:"src/cache.mjs",replacements:1})});
  assert.equal((await waiting.run()).stopReason,"cancelled");
  assert.deepEqual(story(waiting.updates),[["tool","edit"],["segment","commentary",null]]);
  // A turn that fails keeps its text as commentary too.
  const failing=segmentRun({steps:[async(_request,hook)=>{hook({type:"text",delta:"Reading the parser"});throw Object.assign(new Error("invalid request"),{status:400,retryable:false})}]});
  await assert.rejects(failing.run(),/invalid request/);
  assert.deepEqual(story(failing.updates),[["segment","commentary",null]]);
});

test("a segment opens with its first text that is not white space, takes a provider's answer given in one piece, and gets the rest of an answer that streamed only part of it",async()=>{
  const turn=segmentRun({steps:[
    // White space alone makes no segment.
    async(_request,hook)=>{hook({type:"text",delta:"  \n"});hook({type:"tool_call"});return toolReply("  \n",[read])},
    // An answer given in one piece, with nothing streamed.
    async()=>toolReply("I'll read the tests too.",[run]),
    // White space before the first word waits with it, and the rest of the answer comes from the response.
    async(_request,hook)=>{hook({type:"text",delta:"\n"});hook({type:"text",delta:"The parser "});return textReply("\nThe parser counts from 0.")},
  ]});
  await turn.run();
  assert.deepEqual(segmentsOf(turn.updates),[
    {text:"I'll read the tests too.",deltas:1,phase:"commentary",superseded:null},
    {text:"\nThe parser counts from 0.",deltas:2,phase:"final",superseded:null},
  ]);
  assert.equal(turn.updates.find(update=>update.sessionUpdate==="agent_message_segment_delta"&&update.content.text.startsWith("\n")).content.text,"\nThe parser ");
});

// Segments ride on the hook a draft uses: they change no request, no draft and no loop event (the lane parity record keeps every event).
// An event's clock readings differ from run to run.
const TIMING_KEYS=new Set(["at","durationMs","startedAt","completedAt"]);
test("segments change no request, no draft update and no loop event",async()=>{
  const scripts=[
    [
      async(_request,hook)=>{hook({type:"text",delta:"I'll read the parser first, since it counts the offsets.\n\nThen I'll check the tests that cover it."});hook({type:"tool_call"});return toolReply("I'll read the parser first, since it counts the offsets.\n\nThen I'll check the tests that cover it.",[read])},
      async(_request,hook)=>{const text="The parser counts offsets from the start of the file, so an error on line 3 reads as if it were on line 1.\n\nCounting from the start of the line fixes it, and the tests then pass.";hook({type:"text",delta:text.slice(0,100)});hook({type:"restart"});hook({type:"text",delta:text});return textReply(text)},
    ],
    [async(_request,hook)=>{hook({type:"text",delta:"x".repeat(420)});return textReply("y".repeat(420))}],
  ];
  for(const steps of scripts){
    const sides=[];
    for(const streamSegments of [false,true]){
      const turn=segmentRun({streamDrafts:true,streamSegments,steps:steps.slice()});await turn.run();
      sides.push({
        requests:turn.requests.map(request=>JSON.stringify({...request,signal:undefined})),
        drafts:turn.updates.filter(update=>/^agent_message_(?:draft_|chunk)/.test(update.sessionUpdate)).map(({draftId:_id,...update})=>update),
        events:turn.events.map(event=>JSON.stringify(event,(key,value)=>TIMING_KEYS.has(key)?undefined:value)),
        segments:turn.updates.filter(segmentUpdate).length,
      });
    }
    assert.deepEqual(sides[1].requests,sides[0].requests);assert.deepEqual(sides[1].drafts,sides[0].drafts);assert.deepEqual(sides[1].events,sides[0].events);
    assert.equal(sides[0].segments,0);assert.ok(sides[1].segments>0);
  }
});
