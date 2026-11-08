// Native on Anthropic, a fault seen in the Claude Opus 5.5 benchmark runs of 2026-11-08, replayed from recorded-shape responses through
// the real loop, provider manager and Anthropic adapter (no live calls): Anthropic's stop_reason "refusal" (the provider stopped the
// response) read as "stop", so a tool call cut off by the stop ran with its partial arguments, and two stopped responses were taken
// as empty answers, ending in native_empty_completion.
import test from "node:test";
import assert from "node:assert/strict";
import { nativeProviderTurn } from "../src/native-provider-turn.mjs";
import { runNativeAgentTurn } from "../src/native-agent-loop.mjs";
import { TREBELL_NOTE_LEAD } from "../src/anthropic-chat-adapter.mjs";
import { plainProviderFailure } from "../src/provider-failure-words.mjs";
import { turnFailureText } from "../ui/src/turn-outcome.js";
import { anthropicManager, assertEndsWithUser, message, noteText, SYSTEM, sse, TOOLS, usage, withRoot } from "./fixtures/anthropic-recorded-turns.mjs";

// A stopped response as the API returns it: stop_reason "refusal" with its stop_details; what came before the stop stays in content.
const refused=(content=[])=>message(content,"refusal",{stop_details:{type:"refusal",category:"cyber",explanation:null}});
// The same response streamed: the tool call's arguments are cut off where the stop came ({"command":"bash" with no closing brace).
const refusedStream=()=>[
  {type:"message_start",message:{id:"msg_s",model:"claude-opus-5-5",usage}},
  {type:"content_block_start",index:0,content_block:{type:"tool_use",id:"toolu_cut",name:"trebell_terminal__run",input:{}}},
  {type:"content_block_delta",index:0,delta:{type:"input_json_delta",partial_json:'{"command":"bash"'}},
  {type:"message_delta",delta:{stop_reason:"refusal",stop_details:{type:"refusal",category:"cyber"}},usage:{output_tokens:71}},
  {type:"message_stop"},
];
const toolStream=(id,command)=>[
  {type:"message_start",message:{id:"msg_t",model:"claude-opus-5-5",usage}},
  {type:"content_block_start",index:0,content_block:{type:"tool_use",id,name:"trebell_terminal__run",input:{}}},
  {type:"content_block_delta",index:0,delta:{type:"input_json_delta",partial_json:JSON.stringify({command,args:[]})}},
  {type:"message_delta",delta:{stop_reason:"tool_use"},usage:{output_tokens:20}},
  {type:"message_stop"},
];

// The formal-crypto run (2026-11-08): a tool call cut off by the stop ran as {"command":"bash"}, then two stopped responses read as
// empty answers and the turn ended with native_empty_completion. Streamed here, as the app streams a turn it shows as it comes.
test("a stopped stream with a partial tool call runs no tool, and a second stop ends the turn with the refusal status",()=>withRoot(async root=>{
  const {manager,bodies}=anthropicManager(root,[
    sse(toolStream("toolu_ok","cat")),
    sse(refusedStream()),
    sse([{type:"message_start",message:{id:"msg_e",model:"claude-opus-5-5",usage}},{type:"message_delta",delta:{stop_reason:"refusal",stop_details:{type:"refusal",category:"cyber"}},usage:{output_tokens:0}},{type:"message_stop"}]),
  ]);
  const events=[],ran=[];
  const failure=await runNativeAgentTurn({
    model:"claude-opus-5-5",provider:"anthropic",tools:TOOLS,onEvent:event=>events.push(event),
    messages:[{role:"system",content:SYSTEM},{role:"user",content:"Prove the protocol secure."}],
    providerTurn:request=>manager.turn("anthropic",request,{promptCaching:true,streamChat:true}),
    executeTool:async call=>{ran.push(call.id);return {success:true,exitCode:0,stdout:"proof.v\n",stderr:""}},
  }).then(()=>null,error=>error);
  assert.ok(failure,"the turn ends with an error");
  assert.equal(failure.code,"native_provider_refusal");
  assert.equal(failure.message,"The model provider declined to answer: it stopped the model's response twice in this turn, so Trebell ended the turn. Rewording the request, or choosing another model, may help.");
  // The relay ends the turn with that message (plainProviderFailure leaves words that are not an HTTP failure as they are), and the
  // conversation shows it on the failed turn as it shows other turn errors.
  assert.equal(turnFailureText({status:"failed",error:{message:plainProviderFailure(failure.message)}}),failure.message);
  assert.deepEqual(ran,["toolu_ok"],"the cut-off call never runs");
  assert.equal(bodies.length,3,"no empty-answer recovery request is sent for a refusal");
  assert.equal(events.filter(event=>event.name==="native.model.empty_completion").length,0);
  assert.deepEqual(events.filter(event=>event.name==="native.model.provider_refusal").map(event=>event.status),["retrying","blocked"]);
  assert.deepEqual(events.filter(event=>event.name==="native.tool.skipped").map(event=>[event.data.callId,event.data.reason]),[["toolu_cut","provider_refusal"]]);
  assert.equal(events.at(-1).name,"native.turn.blocked");assert.equal(events.at(-1).data.reason,"native_provider_refusal");
  assertEndsWithUser(bodies);
  assert.deepEqual(new Set(bodies.map(body=>body.system)),new Set([SYSTEM]));
  // The third request keeps the stopped response with its call marked as not run, then tells the model what happened.
  const [assistant,results]=bodies[2].messages.slice(-2);
  assert.deepEqual(assistant,{role:"assistant",content:[{type:"tool_use",id:"toolu_cut",name:"trebell_terminal__run",input:{}}]});
  assert.equal(results.content[0].type,"tool_result");assert.equal(results.content[0].tool_use_id,"toolu_cut");
  assert.match(results.content[0].content,/^Not run\. The model provider stopped the response this tool call came in before it ended/);
  assert.match(noteText(bodies[2])[0],/^The model provider stopped your previous response before it ended: the provider declined it\. Trebell ran none of the tool calls in that response\. Do not produce that content again/);
}));

test("a stopped response followed by a normal answer completes the turn",()=>withRoot(async root=>{
  const {manager,bodies}=anthropicManager(root,[
    refused([{type:"text",text:"Here is how the exploit"}]),
    message([{type:"text",text:"I can explain the protocol's guarantees instead."}],"end_turn"),
  ]);
  const events=[];
  const result=await runNativeAgentTurn({
    model:"claude-opus-5-5",provider:"anthropic",tools:TOOLS,onEvent:event=>events.push(event),
    messages:[{role:"system",content:SYSTEM},{role:"user",content:"Explain the protocol."}],
    providerTurn:request=>nativeProviderTurn(manager,{...request,provider:"anthropic"}),
    executeTool:async()=>{throw new Error("no tool runs")},
  });
  assert.equal(result.text,"I can explain the protocol's guarantees instead.");
  assert.equal(bodies.length,2);
  assertEndsWithUser(bodies);
  assert.equal(bodies[1].system,bodies[0].system);
  assert.deepEqual(bodies[1].messages.at(-2),{role:"assistant",content:[{type:"text",text:"Here is how the exploit"}]});
  assert.equal(noteText(bodies[1]).length,1);
  assert.deepEqual(events.filter(event=>event.name==="native.model.provider_refusal").map(event=>event.status),["retrying"]);
  assert.equal(events.filter(event=>event.name==="native.model.empty_completion").length,0);
  assert.equal(events.filter(event=>event.name==="native.model.completed")[0].data.finishReason,"refusal");
}));

test("a stopped response with nothing in it is not taken as an empty answer either",()=>withRoot(async root=>{
  const {manager,bodies}=anthropicManager(root,[refused(),refused()]);
  const events=[];
  const failure=await runNativeAgentTurn({
    model:"claude-opus-5-5",provider:"anthropic",tools:TOOLS,onEvent:event=>events.push(event),
    messages:[{role:"system",content:SYSTEM},{role:"user",content:"Go on."}],
    providerTurn:request=>nativeProviderTurn(manager,{...request,provider:"anthropic"}),
    executeTool:async()=>{throw new Error("no tool runs")},
  }).then(()=>null,error=>error);
  assert.equal(failure?.code,"native_provider_refusal");
  assert.equal(bodies.length,2);
  // Nothing came back, so nothing is added but the note, in the person's message after their text.
  assert.deepEqual(bodies[1].messages.slice(0,1),[{role:"user",content:[{type:"text",text:"Go on."},{type:"text",text:TREBELL_NOTE_LEAD+"\n\n"+noteText(bodies[1])[0]}]}]);
  assert.equal(bodies[1].messages.length,1);
  assert.equal(events.filter(event=>event.name==="native.model.empty_completion").length,0);
}));
