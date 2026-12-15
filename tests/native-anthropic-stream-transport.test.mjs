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

// The app reads each Native call's stream with observers (drafts, and the new UI's segments and reasoning) and the benchmark runner with
// none, and only with an observer does the Anthropic adapter put each thinking delta out as a chunk of its own. A call that thinks past
// the chat reader's idle bound with nothing else must still time out and be sent again the same way on both sides (DECISIONS S1-7b
// question 2): the bound passes thinking-only chunks by. Here the bound is 500 ms and the first reply thinks for 2.4 s in deltas 100 ms
// apart, each well within the bound.
const THOUGHT_STEPS=24,THOUGHT_STEP_MS=100,IDLE_BOUND_MS=500;
function thinkingReply(body,{steps,text}){
  let cancelled=false;const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  return new Response(new ReadableStream({
    async start(controller){
      const send=(name,data)=>{if(!cancelled)controller.enqueue(sse(name,data))};
      send("message_start",{type:"message_start",message:{model:body.model,usage:{...USAGE,output_tokens:1}}});
      send("content_block_start",{type:"content_block_start",index:0,content_block:{type:"thinking",thinking:"",signature:""}});
      for(let step=1;step<=steps&&!cancelled;step++){if(steps>1)await sleep(THOUGHT_STEP_MS);send("content_block_delta",{type:"content_block_delta",index:0,delta:{type:"thinking_delta",thinking:`Step ${step}. `}})}
      if(cancelled)return;
      send("content_block_delta",{type:"content_block_delta",index:0,delta:{type:"signature_delta",signature:"EqQBCkYIBxgCKkBThought"}});
      send("content_block_stop",{type:"content_block_stop",index:0});
      send("content_block_start",{type:"content_block_start",index:1,content_block:{type:"text",text:""}});
      send("content_block_delta",{type:"content_block_delta",index:1,delta:{type:"text_delta",text}});
      send("content_block_stop",{type:"content_block_stop",index:1});
      send("message_delta",{type:"message_delta",delta:{stop_reason:"end_turn"},usage:{output_tokens:USAGE.output_tokens}});
      send("message_stop",{type:"message_stop"});controller.close();
    },
    cancel(){cancelled=true},
  }),{headers:{"content-type":"text/event-stream"}});
}

test("an Anthropic call that thinks past the idle bound with nothing else times out and is sent again alike with the app's stream observers and the runner's none",async()=>{
  const run=async observers=>{
    const root=mkdtempSync(join(tmpdir(),"trebell-anthropic-transport-thinking-")),bodies=[],events=[],updates=[];
    const manager=new ProviderManager({env:{TREBELL_HOME:root},requestTimeoutMs:IDLE_BOUND_MS,fetchFn:async(url,init={})=>{
      if(String(url).endsWith("/v1/models"))return Response.json({data:[]});
      const body=JSON.parse(String(init.body||"{}"));bodies.push(body);
      return bodies.length===1?thinkingReply(body,{steps:THOUGHT_STEPS,text:"Too late."}):thinkingReply(body,{steps:1,text:"Half-open."});
    }});
    manager.setKey("anthropic","an-fixture-key");
    try{
      // The app's session as the relay builds it and the runner's as native-harbor-run.mjs does: only the observers differ.
      const session=new NativeAgentSession({provider:"anthropic",model:"claude-haiku-5-5",...(observers?{streamDrafts:true,streamSegments:true,streamReasoning:true}:{}),onEvent:event=>events.push(event),onUpdate:update=>updates.push(update.update),providerTurn:request=>nativeProviderTurn(manager,request),executeTool:async()=>null});
      await session.start({providerSessionId:"thinking-bound",model:"claude-haiku-5-5"});
      await session.prompt([{type:"text",text:"Explain half-open ranges."}]);
      return {
        bodies,retried:events.filter(event=>event.name==="native.model.retrying").map(event=>event.data.message),
        thought:updates.filter(update=>update.sessionUpdate==="agent_reasoning_delta").map(update=>update.content.text).join(""),
        final:updates.find(update=>update.sessionUpdate==="agent_message_chunk")?.content?.text,
      };
    }finally{manager.close();rmSync(root,{recursive:true,force:true})}
  };
  const app=await run(true),runner=await run(false);
  assert.match(app.thought,/^Step 1\. Step 2\. /,"the app's observer read the thought as it streamed");assert.equal(runner.thought,"");
  assert.doesNotMatch(app.thought,new RegExp(`Step ${THOUGHT_STEPS}\\.`),"the app gave the first call up before it finished thinking");
  assert.deepEqual(app.retried,["OpenAI Chat stream idle timeout exceeded."],"the app gives the thinking call up at the bound and sends it again");
  assert.deepEqual(runner.retried,app.retried,"and so does the runner");
  assert.equal(app.bodies.length,2);assert.deepEqual(runner.bodies,app.bodies,"the same requests on both sides");
  assert.equal(app.final,"Half-open.");assert.equal(runner.final,app.final);
});
