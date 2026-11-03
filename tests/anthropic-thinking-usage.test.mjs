import test from "node:test";
import assert from "node:assert/strict";
import { adaptAnthropicResponse, anthropicMessageToChatCompletion } from "../src/anthropic-chat-adapter.mjs";
import { normalizeChatTurnResponse } from "../src/provider-turn.mjs";

test("the thinking tokens Anthropic reports are counted as reasoning, in a JSON reply and in a stream",async()=>{
  const usage={input_tokens:4,cache_creation_input_tokens:9052,cache_read_input_tokens:100,output_tokens:265,output_tokens_details:{thinking_tokens:207}};
  const json=anthropicMessageToChatCompletion({id:"msg-1",model:"claude-haiku-5-5",content:[{type:"text",text:"ok"}],stop_reason:"end_turn",usage});
  const normalized=normalizeChatTurnResponse(json,"anthropic","claude-haiku-5-5").usage;
  assert.equal(normalized.reasoningOutputTokens,207);assert.equal(normalized.outputTokens,265);assert.equal(normalized.inputTokens,9156);
  assert.equal(normalized.cachedInputTokens,100);assert.equal(normalized.cacheWriteInputTokens,9052);
  // A reply with no thinking count keeps the usage it had.
  assert.equal(anthropicMessageToChatCompletion({usage:{input_tokens:1,output_tokens:1}}).usage.completion_tokens_details,undefined);
  // The stream: message_start gives the input, the last message_delta the whole output, thinking included.
  const encoder=new TextEncoder(),event=(name,data)=>`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
  const source=new ReadableStream({start(controller){
    controller.enqueue(encoder.encode(event("message_start",{type:"message_start",message:{model:"claude-haiku-5-5",usage:{input_tokens:4,cache_creation_input_tokens:9052,cache_read_input_tokens:100,output_tokens:1}}})));
    controller.enqueue(encoder.encode(event("content_block_start",{type:"content_block_start",index:0,content_block:{type:"thinking",thinking:""}})));
    controller.enqueue(encoder.encode(event("content_block_start",{type:"content_block_start",index:1,content_block:{type:"text",text:""}})));
    controller.enqueue(encoder.encode(event("content_block_delta",{type:"content_block_delta",index:1,delta:{type:"text_delta",text:"ok"}})));
    controller.enqueue(encoder.encode(event("message_delta",{type:"message_delta",delta:{stop_reason:"end_turn"},usage:{output_tokens:265,output_tokens_details:{thinking_tokens:207}}})));
    controller.close();
  }});
  const response=await adaptAnthropicResponse(new Response(source,{headers:{"content-type":"text/event-stream"}}),{stream:true,model:"claude-haiku-5-5"});
  const chunks=(await response.text()).split("\n\n").filter(line=>line.startsWith("data: {")).map(line=>JSON.parse(line.slice(6)));
  assert.deepEqual(chunks.at(-1).usage,{prompt_tokens:9156,completion_tokens:265,total_tokens:9421,prompt_tokens_details:{cached_tokens:100,cache_write_tokens:9052},completion_tokens_details:{reasoning_tokens:207}});
});
