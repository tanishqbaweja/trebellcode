import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NativeAgentSession } from "../src/native-agent-session.mjs";
import { nativeProviderTurn } from "../src/native-provider-turn.mjs";
import { ProviderManager } from "../src/provider-manager.mjs";
import { anthropicManager, reply } from "./anthropic-fixture.mjs";

// The Anthropic lane's requests stream whether or not anything watches them (src/native-reply-streaming.mjs). Before 2026-12-10 the
// app with drafts on asked Anthropic for a stream while the benchmark runner, which passes no observer, sent JSON: the runner did not
// send what the app sends, and a long reply could arrive only as one answer under the provider's 300 s whole-request timeout.

const encoder=new TextEncoder(),sse=(name,data)=>encoder.encode(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);
const USAGE={input_tokens:5,cache_creation_input_tokens:0,cache_read_input_tokens:0,output_tokens:7};
function streamedReply(body,text){
  return new Response(new ReadableStream({start(controller){
    controller.enqueue(sse("message_start",{type:"message_start",message:{model:body.model,usage:{...USAGE,output_tokens:1}}}));
    controller.enqueue(sse("content_block_start",{type:"content_block_start",index:0,content_block:{type:"text",text:""}}));
    controller.enqueue(sse("content_block_delta",{type:"content_block_delta",index:0,delta:{type:"text_delta",text}}));
    controller.enqueue(sse("message_delta",{type:"message_delta",delta:{stop_reason:"end_turn"},usage:{output_tokens:USAGE.output_tokens}}));
    controller.enqueue(sse("message_stop",{type:"message_stop"}));controller.close();
  }}),{headers:{"content-type":"text/event-stream"}});
}
const answer=body=>body.stream?streamedReply(body,"Half-open."):reply(body,"Half-open.",USAGE);

test("a Native session on Anthropic sends the same streamed requests with drafts on and off",async()=>{
  const run=async streamDrafts=>{
    const root=mkdtempSync(join(tmpdir(),"trebell-anthropic-transport-"));
    try{
      const {manager,bodies}=anthropicManager(root,{answer});
      const updates=[];
      const session=new NativeAgentSession({provider:"anthropic",model:"claude-haiku-5-5",streamDrafts,onUpdate:update=>updates.push(update.update),providerTurn:request=>nativeProviderTurn(manager,request),executeTool:async()=>null});
      await session.start({providerSessionId:"transport",model:"claude-haiku-5-5"});
      await session.prompt([{type:"text",text:"Explain half-open ranges."}]);
      return {bodies,final:updates.find(update=>update.sessionUpdate==="agent_message_chunk")?.content?.text};
    }finally{rmSync(root,{recursive:true,force:true})}
  };
  const on=await run(true),off=await run(false);
  assert.ok(on.bodies.length>0,"the turn sent its request");
  for(const body of [...on.bodies,...off.bodies])assert.equal(body.stream,true,"every request asks for a stream");
  assert.deepEqual(off.bodies,on.bodies,"drafts off sends what drafts on sends");
  assert.equal(on.final,"Half-open.");assert.equal(off.final,"Half-open.");
});

test("the runner's way in, a provider turn with no observer, streams on Anthropic and stays as it was on OpenAI's and the other lanes",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-anthropic-transport-turn-"));
  try{
    const seen=[];
    const manager={turn:async(provider,request,options)=>{seen.push({provider,options});return {text:"ok",toolCalls:[],usage:{}}}};
    for(const provider of ["anthropic","openai","meta","justworker"])await nativeProviderTurn(manager,{provider,model:"m",messages:[{role:"user",content:"hi"}]});
    const options=provider=>seen.find(item=>item.provider===provider).options;
    assert.equal(options("anthropic").streamChat,true);assert.equal(options("anthropic").onStream,undefined,"no draft observer");
    for(const provider of ["openai","meta","justworker"]){assert.equal(options(provider).streamChat,undefined,provider);assert.equal(options(provider).onStream,undefined,provider)}
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("a streamed Anthropic request tells Bun's fetch to drop its own timeout, and a JSON request does not",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-anthropic-transport-timeout-"));
  try{
    const inits=[];
    const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(url,init={})=>{
      if(String(url).endsWith("/v1/models"))return Response.json({data:[]});
      inits.push(init);return answer(JSON.parse(String(init.body||"{}")));
    }});
    manager.setKey("anthropic","an-fixture-key");
    const request={model:"claude-haiku-5-5",messages:[{role:"user",content:"hi"}]};
    await manager.turn("anthropic",request,{});
    await manager.turn("anthropic",request,{streamChat:true});
    assert.equal(inits.length,2);
    assert.equal(JSON.parse(inits[0].body).stream,false);assert.equal("timeout" in inits[0],false,"a JSON request keeps its whole-request bound");
    assert.equal(JSON.parse(inits[1].body).stream,true);assert.equal(inits[1].timeout,false);
  }finally{rmSync(root,{recursive:true,force:true})}
});
