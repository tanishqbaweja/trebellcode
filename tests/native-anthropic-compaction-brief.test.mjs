// A between-turn compaction asks the model for a brief of the thread (NativeAgentSession.compact) under a small cap, 4,096 tokens
// (NATIVE_COMPACTION), and names no thinking. On Anthropic, Claude 5 and later models and Claude Mythos Preview think when a request
// names none, and their thinking counts toward max_tokens together with the reply's text (platform.claude.com/docs/en/build-with-claude/
// thinking, "Configuring thinking" and "Thinking and the context window", read 2026-12-11). So the brief could come back cut short, or
// empty, after the model's thinking, and the thread went on from that broken summary. These run the real session, provider turn,
// provider manager and Anthropic adapter, with only Anthropic's answers scripted.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NativeAgentSession } from "../src/native-agent-session.mjs";
import { NATIVE_COMPACTION } from "../src/native-configuration.mjs";
import { nativeProviderTurn } from "../src/native-provider-turn.mjs";
import { anthropicManager } from "./anthropic-fixture.mjs";

// The brief the model would write, about 600 tokens long (one word is one token in this stand-in).
const BRIEF=[
  "Goal: the parser reports exact offsets for every token in src/parser.mjs.",
  "Decision: offsets count UTF-16 code units, as the editor counts them.",
  ...Array.from({length:110},(_,index)=>`Checked src/parser/rule-${index+1}.mjs: its offsets match.`),
  "Next: run npm test, then fix the two offset tests that still fail.",
].join("\n");
const tokens=text=>text.match(/\S+\s*/g)||[];

// A stand-in for a Claude model that thinks when the request names no thinking, as Claude Opus 5.5 does. It spends `thinking` tokens
// whatever max_tokens says, as the model does not see the cap, and the brief gets what is left of max_tokens, cut there with stop_reason
// "max_tokens", as Anthropic cuts a reply at its cap. Thinking cannot be turned off on Claude Opus 5.5: "disabled" is refused with the
// HTTP 400 the docs quote (build-with-claude/thinking-troubleshooting).
function thinkingClaude(thinking){
  return body=>{
    if(body.thinking?.type==="disabled"||body.thinking?.type==="enabled")return new Response(JSON.stringify({type:"error",error:{type:"invalid_request_error",message:`"thinking.type.${body.thinking.type}" is not supported for this model. Use "thinking.type.adaptive" and "output_config.effort" to control thinking behavior.`}}),{status:400,headers:{"content-type":"application/json"}});
    const spent=Math.min(thinking,body.max_tokens),words=tokens(BRIEF),kept=words.slice(0,Math.max(0,body.max_tokens-spent));
    const content=[{type:"thinking",thinking:"",signature:"EqQBCkYIBxgCKkBCompactionBrief".repeat(4)},...(kept.length?[{type:"text",text:kept.join("")}]:[])];
    return Response.json({id:"msg_brief_"+Math.random().toString(36).slice(2),type:"message",role:"assistant",model:body.model,content,stop_reason:kept.length<words.length?"max_tokens":"end_turn",usage:{input_tokens:12,cache_creation_input_tokens:0,cache_read_input_tokens:9000,output_tokens:spent+kept.length,output_tokens_details:{thinking_tokens:spent}}});
  };
}
// A model that thinks only when asked writes the brief straight away.
const plainClaude=body=>Response.json({id:"msg_brief_plain",type:"message",role:"assistant",model:body.model,content:[{type:"text",text:BRIEF}],stop_reason:"end_turn",usage:{input_tokens:12,output_tokens:tokens(BRIEF).length}});

const EARLIER=[{role:"system",content:"You are Trebell Native."},{role:"user",content:"Make the parser report exact offsets."},{role:"assistant",content:"The parser now reports exact offsets; two tests still fail."}];

async function compactOn(model,{answer,compact={},models=null}={}){
  const root=mkdtempSync(join(tmpdir(),"trebell-anthropic-compaction-brief-"));
  try{
    const {manager,bodies}=anthropicManager(root,{models,answer});
    // A key typed in Settings reads Anthropic's model list, so its output limits are known (src/provider-manager.mjs).
    if(models)await manager.models("anthropic");
    const session=new NativeAgentSession({provider:"anthropic",model,initialMessages:EARLIER,providerTurn:request=>nativeProviderTurn(manager,request),executeTool:async()=>""});
    await session.start({model});
    try{return {compacted:await session.compact(compact),bodies,messages:session.messages}}finally{await session.close().catch(()=>{});manager.close()}
  }finally{rmSync(root,{recursive:true,force:true,maxRetries:20,retryDelay:50})}
}

test("on an Anthropic model that thinks when the request names no thinking, the compaction's brief keeps its cap above the model's thinking and comes back whole",async()=>{
  // Thinking that takes most of the brief's 4,096 tokens, and thinking that takes more than all of them. What came of each brief: the
  // whole of it, a brief cut after the thinking, or none at all, when the compaction fails.
  const runs=[];
  for(const thinking of [3_900,6_000]){
    try{runs.push({thinking,...await compactOn("claude-opus-5-5",{answer:thinkingClaude(thinking)})})}
    catch(error){runs.push({thinking,error})}
  }
  const outcome=run=>run.error?"no compaction: "+run.error.message:run.compacted.modelSummary===BRIEF?"the whole brief":`a brief cut after ${tokens(run.compacted.modelSummary).length} of its ${tokens(BRIEF).length} tokens`;
  assert.deepEqual(runs.map(outcome),["the whole brief","the whole brief"]);
  for(const {thinking,compacted,bodies,messages} of runs){
    assert.equal(bodies.length,1,"one request for the brief");
    const [body]=bodies;
    assert.ok(body.max_tokens-thinking>=NATIVE_COMPACTION.maxOutputTokens,`max_tokens ${body.max_tokens} leaves the brief its ${NATIVE_COMPACTION.maxOutputTokens} tokens above ${thinking} of thinking`);
    // It asks for the Anthropic lane's turn cap, as every turn of the session does, and is otherwise sent as before: no thinking and
    // no effort named (the model's own), no tools.
    assert.equal(body.max_tokens,65_536);
    assert.equal(body.thinking,undefined);assert.equal(body.output_config,undefined);assert.equal(body.tools,undefined);
    assert.equal(compacted.summary,BRIEF,"the summary is the whole brief (no continuity state here)");
    assert.ok(messages.some(message=>message.trebellCompaction&&message.content.includes("Next: run npm test, then fix the two offset tests that still fail.")),"the thread goes on from the whole brief");
  }
  // The brief's cap the window sends does not lower the room: the cap is the brief's share of it.
  const windowCap=await compactOn("claude-opus-5-5",{answer:thinkingClaude(3_900),compact:{maxOutputTokens:1024}});
  assert.equal(windowCap.bodies[0].max_tokens,65_536);assert.equal(windowCap.compacted.modelSummary,BRIEF);
  // A model Trebell does not know is taken to think, and where Anthropic's model list gives a lower output limit the request asks for
  // that limit, as a turn does, never more than the model takes.
  const listed=await compactOn("claude-future-1",{answer:thinkingClaude(3_900),models:[{type:"model",id:"claude-future-1",max_input_tokens:500_000,max_tokens:32_000}]});
  assert.equal(listed.bodies[0].max_tokens,32_000);assert.equal(listed.compacted.modelSummary,BRIEF);
});

test("a model that thinks only when asked, and every other provider's brief, are sent the brief's cap as before",async()=>{
  // Claude Opus 4.8 and older think only when a request names thinking (the docs' "Configuring thinking" table), and the brief names none.
  for(const model of ["claude-opus-4-8","claude-opus-4-7","claude-opus-4-6","claude-sonnet-4-6","claude-haiku-4-5"]){
    for(const [compact,cap] of [[{},NATIVE_COMPACTION.maxOutputTokens],[{maxOutputTokens:1024},1024]]){
      const {compacted,bodies}=await compactOn(model,{answer:plainClaude,compact});
      assert.equal(bodies.length,1,model);
      assert.equal(bodies[0].max_tokens,cap,model+": the brief's cap");
      assert.equal(bodies[0].thinking,undefined,model);assert.equal(bodies[0].output_config,undefined,model);
      assert.equal(compacted.modelSummary,BRIEF,model);
    }
  }
  // Other providers' lanes, a Claude model on a relay among them, hand their provider turn the brief's cap and no effort, as before
  // (tests/native-lane-parity.test.mjs compares the OpenAI and Meta lanes' compactions with 2.1.6's bytes).
  for(const [provider,model] of [["openai","gpt-6-luna"],["meta","muse-spark-1.3-contributor"],["justworker","claude-opus-4-8"],["agentrouter","claude-opus-5-5"],[null,"claude-opus-5-5"]]){
    const requests=[];
    const session=new NativeAgentSession({provider,model,initialMessages:EARLIER,providerTurn:async request=>{requests.push(request);return {id:"brief",text:"Goal: exact offsets.",toolCalls:[],usage:{}}},executeTool:async()=>""});
    await session.start({model});
    try{
      await session.compact({});
      assert.equal(requests.length,1,String(provider));
      assert.equal(requests[0].maxOutputTokens,NATIVE_COMPACTION.maxOutputTokens,String(provider));
      assert.equal(requests[0].reasoningEffort??null,null,String(provider));
    }finally{await session.close().catch(()=>{})}
  }
});
