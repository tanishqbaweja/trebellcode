import test from "node:test";
import assert from "node:assert/strict";
import { normalizeModelCapabilities, withNormalizedModelCapabilities } from "../src/model-capabilities.mjs";
import { supportedReasoningEfforts } from "../src/model-reasoning-effort.mjs";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ProviderManager } from "../src/provider-manager.mjs";

test("model capabilities normalize explicit provider facts without inventing unknown support",()=>{
  const normalized=normalizeModelCapabilities({
    context_window:128000,max_output_tokens:"8192",supports_vision:true,supports_tools:false,computer_use:true,
    capabilities:{reasoning_controls:true,async_tools:false,prompt_caching:true,protocols:["OpenAI-Responses","Anthropic-Messages","openai-responses"]},supports_streaming:true,status:"available",
    pricing:{input:"1.25",output:5,currency:"USD",note:"tiered"},
  });
  assert.deepEqual(normalized,{contextWindow:128000,maxOutputTokens:8192,vision:true,toolCalling:false,computerUse:true,reasoningControls:true,asyncTools:false,streaming:true,protocolCompatibility:["openai-responses","anthropic-messages"],caching:true,availability:"available",pricing:{input:1.25,output:5,currency:"USD"}});
});

test("model capabilities infer vision only from explicit input modalities and keep absent fields unknown",()=>{
  assert.deepEqual(normalizeModelCapabilities({input_modalities:["text","image"]}),{contextWindow:null,maxOutputTokens:null,vision:true,toolCalling:null,computerUse:null,reasoningControls:null,asyncTools:null,streaming:null,protocolCompatibility:null,caching:null,availability:null,pricing:null});
  assert.equal(normalizeModelCapabilities({input_modalities:["text"]}).vision,false);
  assert.equal(normalizeModelCapabilities({name:"mystery"}).toolCalling,null);
});

test("normalized model metadata preserves provider-specific fields",()=>{
  const row=withNormalizedModelCapabilities({id:"model-a",provider:"fixture",vendor_extra:{alpha:true},limits:{contextWindow:64000,maxOutputTokens:4096}});
  assert.equal(row.id,"model-a");assert.deepEqual(row.vendor_extra,{alpha:true});assert.equal(row.capabilities.contextWindow,64000);assert.equal(row.capabilities.maxOutputTokens,4096);
});

// Anthropic's GET /v1/models row (2026-11-03): each level under capabilities.effort with its supported, and adaptive thinking under
// capabilities.thinking.types. A Claude model the id table does not know yet offers the levels its row lists.
const anthropicRow=(id,levels,adaptive)=>({type:"model",id,display_name:id,max_input_tokens:1000000,capabilities:{
  effort:{supported:levels.length>0,...Object.fromEntries(["low","medium","high","xhigh","max"].map(level=>[level,{supported:levels.includes(level)}]))},
  thinking:{supported:true,types:{adaptive:{supported:adaptive},enabled:{supported:true}}},
}});
test("a Claude model offers the Thinking levels Anthropic's model list gives it, and none where it takes no adaptive thinking",()=>{
  const row=(id,levels,adaptive)=>({...anthropicRow(id,levels,adaptive),provider:"anthropic"});
  const later=withNormalizedModelCapabilities(row("claude-opus-6",["low","medium","high","xhigh","max"],true));
  assert.deepEqual(later.reasoningEfforts,["low","medium","high","xhigh","max"]);
  assert.deepEqual(supportedReasoningEfforts("native","anthropic","claude-opus-6",later),["low","medium","high","xhigh","max"]);
  assert.equal(later.capabilities.contextWindow,1000000);
  const sonnet=withNormalizedModelCapabilities(row("claude-sonnet-4-6",["low","medium","high","max"],true));
  assert.deepEqual(supportedReasoningEfforts("native","anthropic","claude-sonnet-4-6",sonnet),["low","medium","high","max"]);
  // Native sends a level with adaptive thinking, which Opus 4.5 does not take, so its levels are not offered.
  const opus45=withNormalizedModelCapabilities(row("claude-opus-4-5-20251101",["low","medium","high"],false));
  assert.deepEqual(opus45.reasoningEfforts,[]);
  assert.deepEqual(supportedReasoningEfforts("native","anthropic","claude-opus-4-5-20251101",opus45),[]);
  // A row that lists its own levels (xAI's, read by the provider list) or none in this shape (OpenAI's) keeps what it had.
  assert.deepEqual(withNormalizedModelCapabilities({id:"grok-5",reasoningEfforts:["low","high"],capabilities:{reasoning_effort:["low","high"]}}).reasoningEfforts,["low","high"]);
  assert.equal(Object.hasOwn(withNormalizedModelCapabilities({id:"gpt-6-luna",object:"model"}),"reasoningEfforts"),false);
});

// The same rows as the window gets them: Anthropic's list through the provider list (provider-manager.mjs), then normalized as the
// server's model catalog normalizes each row (gui-server.mjs selectedModels).
test("the Thinking levels of a Claude model reach the picker from Anthropic's model list",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-anthropic-levels-"));
  try{
    const manager=new ProviderManager({env:{...process.env,TREBELL_HOME:root},fetchFn:async()=>Response.json({data:[anthropicRow("claude-opus-6",["low","medium","high","xhigh","max"],true),anthropicRow("claude-opus-4-5-20251101",["low","medium","high"],false)],has_more:false})});
    manager.setKey("anthropic","test-key");
    const listed=await manager.models("anthropic"),meta=Object.fromEntries(listed.metadata.map(withNormalizedModelCapabilities).map(item=>[item.id,item]));
    assert.deepEqual(supportedReasoningEfforts("native","anthropic","claude-opus-6",meta["claude-opus-6"]),["low","medium","high","xhigh","max"]);
    assert.deepEqual(supportedReasoningEfforts("native","anthropic","claude-opus-4-5-20251101",meta["claude-opus-4-5-20251101"]),[]);
  }finally{rmSync(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});
