import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NativeAgentSession } from "../src/native-agent-session.mjs";
import { nativeProviderTurn } from "../src/native-provider-turn.mjs";
import { anthropicManager, reply } from "./anthropic-fixture.mjs";

test("a Native reply on Anthropic streams into the thread as it is written, with the same text and usage as its JSON reply",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-anthropic-stream-"));
  try{
    const paragraphs=["A half-open range includes its start and excludes its end, so range(2, 5) gives 2, 3 and 4.","Its length is end minus start, and two ranges that meet share no element, which is why slices and loops use it."];
    const text=paragraphs.join("\n\n"),encoder=new TextEncoder(),event=(name,data)=>encoder.encode(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);
    const usage={input_tokens:4,cache_creation_input_tokens:300,cache_read_input_tokens:9000,output_tokens:120,output_tokens_details:{thinking_tokens:40}};
    const {manager,bodies}=anthropicManager(root,{answer:body=>{
      if(!body.stream)return reply(body,text,usage);
      return new Response(new ReadableStream({async start(controller){
        controller.enqueue(event("message_start",{type:"message_start",message:{model:body.model,usage:{...usage,output_tokens:1,output_tokens_details:undefined}}}));
        controller.enqueue(event("content_block_start",{type:"content_block_start",index:0,content_block:{type:"text",text:""}}));
        for(const piece of text.match(/.{1,24}/gs))controller.enqueue(event("content_block_delta",{type:"content_block_delta",index:0,delta:{type:"text_delta",text:piece}}));
        controller.enqueue(event("message_delta",{type:"message_delta",delta:{stop_reason:"end_turn"},usage:{output_tokens:120,output_tokens_details:{thinking_tokens:40}}}));
        controller.enqueue(event("message_stop",{type:"message_stop"}));controller.close();
      }}),{headers:{"content-type":"text/event-stream"}});
    }});
    const updates=[];
    const session=new NativeAgentSession({provider:"anthropic",model:"claude-haiku-5-5",streamDrafts:true,onUpdate:update=>updates.push(update.update),providerTurn:request=>nativeProviderTurn(manager,request),executeTool:async()=>""});
    await session.start({model:"claude-haiku-5-5"});await session.prompt([{type:"text",text:"Explain half-open ranges."}]);
    assert.equal(bodies.at(-1).stream,true,"the reply is asked for as a stream");
    const drafts=updates.filter(update=>update.sessionUpdate==="agent_message_draft_delta"),final=updates.find(update=>update.sessionUpdate==="agent_message_chunk")?.content?.text;
    assert.ok(drafts.length>1,"the draft grows as the reply is written");assert.equal(drafts.map(update=>update.content.text).join(""),text);assert.equal(final,text);
    const counted=updates.find(update=>update.sessionUpdate==="usage_update").usage;
    assert.deepEqual(counted,{input_tokens:9304,output_tokens:120,reasoning_tokens:40,cache_read_input_tokens:9000,cache_write_input_tokens:300});
  }finally{rmSync(root,{recursive:true,force:true})}
});
