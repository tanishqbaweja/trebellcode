// Native on Anthropic keeps the model's thinking: each reply's thinking and redacted_thinking blocks go back unchanged on the session's
// later requests (nativeProviderLoopOptions providerThinkingReplay, src/native-configuration.mjs), replayed here from Claude Opus 5.5
// replies of the recorded shape through the real loop, provider manager and Anthropic adapter (no live calls). What the API documents
// for each case (claude-api skill): thinking blocks pass back unmodified in tool-use loops (shared/model-migration.md, Migrating to
// Claude Opus 5.5); a stopped response is discarded (refusal stop reason); a request refused for a thinking block is sent once more
// with every thinking block stripped, and the strip is kept (Claude Fable 5.1 from Claude Fable 5, breaking change 3, recovery 1).
// tests/native-lane-parity.test.mjs shows the OpenAI and Meta lanes unchanged.
import test from "node:test";
import assert from "node:assert/strict";
import { runNativeAgentTurn } from "../src/native-agent-loop.mjs";
import { nativeProviderLoopOptions } from "../src/native-configuration.mjs";
import { keepAnthropicContent, NATIVE_ANTHROPIC_CONTENT } from "../src/provider-turn.mjs";
import { NativeAgentSession } from "../src/native-agent-session.mjs";
import { anthropicManager, assertEndsWithUser, message, runCall, SYSTEM, sse, TOOLS, usage, withRoot } from "./fixtures/anthropic-recorded-turns.mjs";

const LANE=nativeProviderLoopOptions("anthropic");
const signature=n=>"EqQBCkYIBxgCKkB"+n+"Recorded".repeat(30);
const thinkingUsage={...usage,output_tokens_details:{thinking_tokens:24}};
const thinking=n=>({type:"thinking",thinking:"",signature:signature(n)});
const thinkingCall=(n,id,command)=>message([thinking(n),runCall(id,command)],"tool_use",{usage:thinkingUsage});
const thinkingText=(n,text)=>message([thinking(n),{type:"text",text}],"end_turn",{usage:thinkingUsage});
const isThinking=block=>block?.type==="thinking"||block?.type==="redacted_thinking";
const signatures=body=>body.messages.flatMap(message=>Array.isArray(message.content)?message.content:[]).filter(isThinking).map(block=>block.signature);
// The 400 Anthropic answers a request whose thinking block no longer matches the conversation (shared/model-migration.md).
const boundElsewhere=()=>new Response(JSON.stringify({type:"error",error:{type:"invalid_request_error",message:"messages.1.content.0: Invalid `signature` in `thinking` block. The block is bound to a different conversation. Remove the block, or set `thinking.block_binding.prefix_mismatch_behavior` to \"drop_block\". That setting requires the `thinking-binding-controls-2026-08-01` value in the `anthropic-beta` header."}}),{status:400,headers:{"content-type":"application/json"}});

function run(manager,{messages,events=[],ran=[],lane=LANE,streamChat=false}={}){
  return runNativeAgentTurn({
    model:"claude-opus-5-5",provider:"anthropic",tools:TOOLS,onEvent:event=>events.push(event),...lane,
    messages:messages||[{role:"system",content:SYSTEM},{role:"user",content:"Run the tests, then the linter."}],
    providerTurn:request=>manager.turn("anthropic",request,{promptCaching:true,streamChat}),
    executeTool:async call=>{ran.push(call.id);return {success:true,exitCode:0,stdout:"ok\n",stderr:""}},
  });
}

test("a multi-turn tool loop sends every earlier reply back with its thinking, unchanged, and records the thinking tokens",()=>withRoot(async root=>{
  const replies=[thinkingCall(1,"toolu_a","pytest"),thinkingCall(2,"toolu_b","ruff"),thinkingText(3,"Tests and linter pass.")];
  const {manager,bodies}=anthropicManager(root,replies),events=[],ran=[];
  const result=await run(manager,{events,ran});
  assert.equal(result.text,"Tests and linter pass.");assert.deepEqual(ran,["toolu_a","toolu_b"]);
  assert.deepEqual(bodies.map(signatures),[[],[signature(1)],[signature(1),signature(2)]]);
  assert.deepEqual(bodies[2].messages[1],{role:"assistant",content:replies[0].content});
  assert.deepEqual(bodies[2].messages[3],{role:"assistant",content:replies[1].content});
  assertEndsWithUser(bodies);
  assert.deepEqual(events.filter(event=>event.name==="native.model.completed").map(event=>event.data.usage.reasoningOutputTokens),[24,24,24]);
  assert.equal(result.usage.reasoningOutputTokens,72);assert.equal(result.usage.outputTokens,120);
  // The kept content lives on the reply Native holds, never in its transcript JSON.
  assert.ok(result.messages[2][NATIVE_ANTHROPIC_CONTENT]);assert.doesNotMatch(JSON.stringify(result.messages),/signature/);
  // Streamed, the same requests go out.
  const streamed=anthropicManager(root,replies.map(reply=>sse([
    {type:"message_start",message:{id:reply.id,type:"message",role:"assistant",model:reply.model,content:[],usage}},
    ...reply.content.flatMap((block,index)=>block.type==="thinking"
      ?[{type:"content_block_start",index,content_block:{type:"thinking",thinking:"",signature:""}},{type:"content_block_delta",index,delta:{type:"signature_delta",signature:block.signature}},{type:"content_block_stop",index}]
      :block.type==="tool_use"
        ?[{type:"content_block_start",index,content_block:{type:"tool_use",id:block.id,name:block.name,input:{}}},{type:"content_block_delta",index,delta:{type:"input_json_delta",partial_json:JSON.stringify(block.input)}},{type:"content_block_stop",index}]
        :[{type:"content_block_start",index,content_block:{type:"text",text:""}},{type:"content_block_delta",index,delta:{type:"text_delta",text:block.text}},{type:"content_block_stop",index}]),
    {type:"message_delta",delta:{stop_reason:reply.stop_reason},usage:{output_tokens:40,output_tokens_details:{thinking_tokens:24}}},
    {type:"message_stop"},
  ])));
  await run(streamed.manager,{streamChat:true});
  assert.deepEqual(streamed.bodies.map(body=>({...body,stream:false})),bodies);
}));

test("a response Anthropic stopped is dropped with its thinking; the replies before it keep theirs",()=>withRoot(async root=>{
  const refused=message([thinking(2),runCall("toolu_cut","nmap")],"refusal",{stop_details:{type:"refusal",category:"cyber"},usage:thinkingUsage});
  const {manager,bodies}=anthropicManager(root,[thinkingCall(1,"toolu_a","pytest"),refused,thinkingText(3,"Done without the scan.")]),ran=[];
  await run(manager,{ran});
  assert.deepEqual(ran,["toolu_a"]);
  assert.deepEqual(bodies.map(signatures),[[],[signature(1)],[signature(1)]]);
  assert.doesNotMatch(JSON.stringify(bodies[2]),/toolu_cut/);
}));

test("a request Anthropic refuses for a thinking block goes once more with every thinking block stripped, and the strip is kept",()=>withRoot(async root=>{
  const {manager,bodies}=anthropicManager(root,[thinkingCall(1,"toolu_a","pytest"),boundElsewhere(),thinkingCall(2,"toolu_b","ruff"),thinkingText(3,"Done.")]);
  const result=await run(manager);
  assert.equal(result.text,"Done.");
  // The refused request carried reply 1's thinking; the same request went again without it, and so did every later one, while the
  // replies after the strip keep theirs.
  assert.deepEqual(bodies.map(signatures),[[],[signature(1)],[],[signature(2)]]);
  const strip=body=>({...body,messages:body.messages.map(message=>Array.isArray(message.content)?{...message,content:message.content.filter(block=>!isThinking(block))}:message)});
  assert.deepEqual(bodies[2],strip(bodies[1]));
  assert.equal(result.messages[2][NATIVE_ANTHROPIC_CONTENT],undefined,"the strip is kept on Native's own message");
  // A 400 for anything else, or for a request that carried no thinking, is not retried this way.
  const other=anthropicManager(root,[thinkingCall(1,"toolu_a","pytest"),new Response(JSON.stringify({type:"error",error:{type:"invalid_request_error",message:"max_tokens: too large"}}),{status:400,headers:{"content-type":"application/json"}})]);
  await assert.rejects(run(other.manager),/HTTP 400/);assert.equal(other.bodies.length,2);
  const none=anthropicManager(root,[boundElsewhere()]);
  await assert.rejects(run(none.manager),/HTTP 400/);assert.equal(none.bodies.length,1);
}));

test("off the Anthropic lane's option (as for every other lane), the loop keeps no thinking and the requests are 2.1.6's",()=>withRoot(async root=>{
  const {manager,bodies}=anthropicManager(root,[thinkingCall(1,"toolu_a","pytest"),thinkingText(2,"Done.")]);
  const result=await run(manager,{lane:{...LANE,providerThinkingReplay:false}});
  assert.deepEqual(bodies.map(signatures),[[],[]]);
  assert.equal(result.messages[2][NATIVE_ANTHROPIC_CONTENT],undefined);
}));

// The compaction's own strip, apart from the binding: the brief goes into the leading system text, which alone keeps the kept replies'
// thinking out of the next request, so this checks the messages the session holds after the compaction (shared/model-migration.md,
// Migrating to Claude Fable 5.1 from Claude Fable 5, breaking change 3: keep-tail compaction strips the retained turns' thinking).
test("a compaction keeps its recent messages without their kept thinking, for good, and leaves their text",async()=>{
  const reply=text=>keepAnthropicContent({role:"assistant",content:text,toolCalls:[]},{anthropicContent:[thinking(9),{type:"text",text}],anthropicBinding:"b".repeat(64)});
  const recent=[{role:"user",content:"Second question."},reply("Second answer.")];
  const session=new NativeAgentSession({
    provider:"anthropic",model:"claude-opus-5-5",initialMessages:[{role:"system",content:SYSTEM},{role:"user",content:"First question."},reply("First answer."),...recent],
    providerTurn:async()=>({id:"brief",provider:"anthropic",model:"claude-opus-5-5",text:"Goal: answer. Done: both answered.",toolCalls:[],finishReason:"stop",status:"completed",usage:{inputTokens:20,outputTokens:5,totalTokens:25}}),
    executeTool:async()=>"",
  });
  await session.start({model:"claude-opus-5-5"});
  const result=await session.compact({recentMessages:recent});
  assert.equal(result.retainedRecentMessageCount,2);
  const kept=session.messages.slice(-2);
  assert.deepEqual(JSON.parse(JSON.stringify(kept)),JSON.parse(JSON.stringify(recent)));
  assert.equal(kept[1][NATIVE_ANTHROPIC_CONTENT],undefined,"the kept reply goes without its thinking");
  assert.equal(kept[1].content,"Second answer.");
  await session.close();
});
