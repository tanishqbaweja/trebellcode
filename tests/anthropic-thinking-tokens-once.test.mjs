// The thinking tokens Anthropic reports for a reply (usage.output_tokens_details.thinking_tokens) are counted in one place, the
// adapter's chatUsage (src/anthropic-chat-adapter.mjs), as the reply's reasoning: never twice for one reply, never added to its output
// tokens (thinking is a part of them), and in a stream taken from the last message_delta, whose counts are each the whole so far, not
// summed across message_deltas. Run through the real loop and provider manager, with the Anthropic lane's options (the kept thinking
// among them), in a JSON reply and in a streamed one, so a second count anywhere on the way (adapter, stream reader, normalized usage,
// the loop's turn total) shows here as a number twice as large.
import test from "node:test";
import assert from "node:assert/strict";
import { runNativeAgentTurn } from "../src/native-agent-loop.mjs";
import { nativeProviderLoopOptions } from "../src/native-configuration.mjs";
import { anthropicManager, message, runCall, SYSTEM, sse, TOOLS, withRoot } from "./fixtures/anthropic-recorded-turns.mjs";

const SIGNATURE="EqQBCkYIBxgCKkBOnceOnly".repeat(4);
const thinkingCall=(id,command)=>message([{type:"thinking",thinking:"",signature:SIGNATURE},runCall(id,command)],"tool_use",{usage:{input_tokens:12,cache_creation_input_tokens:0,cache_read_input_tokens:9000,output_tokens:40,output_tokens_details:{thinking_tokens:18}}});
// A streamed final answer whose two message_delta events each carry the whole count so far: 7 then 25 thinking, 10 then 60 output.
const streamedAnswer=()=>[
  {type:"message_start",message:{id:"msg_once",model:"claude-opus-5-5",usage:{input_tokens:12,cache_creation_input_tokens:0,cache_read_input_tokens:9100,output_tokens:1}}},
  {type:"content_block_start",index:0,content_block:{type:"thinking",thinking:"",signature:""}},
  {type:"content_block_delta",index:0,delta:{type:"signature_delta",signature:SIGNATURE}},
  {type:"content_block_stop",index:0},
  {type:"content_block_start",index:1,content_block:{type:"text",text:""}},
  {type:"content_block_delta",index:1,delta:{type:"text_delta",text:"Both files are there."}},
  {type:"message_delta",delta:{},usage:{output_tokens:10,output_tokens_details:{thinking_tokens:7}}},
  {type:"content_block_stop",index:1},
  {type:"message_delta",delta:{stop_reason:"end_turn"},usage:{output_tokens:60,output_tokens_details:{thinking_tokens:25}}},
  {type:"message_stop"},
];
const completed=events=>events.filter(event=>event.name==="native.model.completed").map(event=>event.data.usage);

for(const streamChat of [false,true]){
  test(`each reply's thinking tokens count once as its reasoning, never added to its output, and the turn's total is their sum (${streamChat?"streamed":"JSON"})`,()=>withRoot(async root=>{
    const {manager,bodies}=anthropicManager(root,[
      streamChat?sse([
        {type:"message_start",message:{id:"msg_call",model:"claude-opus-5-5",usage:{input_tokens:12,cache_creation_input_tokens:0,cache_read_input_tokens:9000,output_tokens:1}}},
        {type:"content_block_start",index:0,content_block:{type:"thinking",thinking:"",signature:""}},
        {type:"content_block_delta",index:0,delta:{type:"signature_delta",signature:SIGNATURE}},
        {type:"content_block_stop",index:0},
        {type:"content_block_start",index:1,content_block:{type:"tool_use",id:"toolu_ls",name:"trebell_terminal__run",input:{}}},
        {type:"content_block_delta",index:1,delta:{type:"input_json_delta",partial_json:'{"command":"ls","args":[]}'}},
        {type:"content_block_stop",index:1},
        {type:"message_delta",delta:{stop_reason:"tool_use"},usage:{output_tokens:40,output_tokens_details:{thinking_tokens:18}}},
        {type:"message_stop"},
      ]):thinkingCall("toolu_ls","ls"),
      streamChat?sse(streamedAnswer()):message([{type:"thinking",thinking:"",signature:SIGNATURE},{type:"text",text:"Both files are there."}],"end_turn",{usage:{input_tokens:12,cache_creation_input_tokens:0,cache_read_input_tokens:9100,output_tokens:60,output_tokens_details:{thinking_tokens:25}}}),
    ]);
    const events=[];
    const result=await runNativeAgentTurn({
      model:"claude-opus-5-5",provider:"anthropic",tools:TOOLS,onEvent:event=>events.push(event),...nativeProviderLoopOptions("anthropic"),
      messages:[{role:"system",content:SYSTEM},{role:"user",content:"Are a.txt and b.txt there?"}],
      providerTurn:request=>manager.turn("anthropic",request,{promptCaching:true,streamChat}),
      executeTool:async()=>({success:true,exitCode:0,stdout:"a.txt\nb.txt\n",stderr:""}),
    });
    assert.equal(result.text,"Both files are there.");
    assert.equal(bodies.length,2);
    // Per reply: the reported thinking, once, inside the output tokens as reported.
    assert.deepEqual(completed(events).map(usage=>usage.reasoningOutputTokens),[18,25]);
    assert.deepEqual(completed(events).map(usage=>usage.outputTokens),[40,60]);
    // The turn: the sum of its replies, the thinking a part of the output.
    assert.equal(result.usage.reasoningOutputTokens,43);
    assert.equal(result.usage.outputTokens,100);
    // The kept thinking went back with the first reply, and keeping it adds no count of its own.
    assert.ok(bodies[1].messages.some(entry=>entry.role==="assistant"&&entry.content.some(block=>block.type==="thinking")));
  }));
}
