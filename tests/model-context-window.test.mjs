import test from "node:test";
import assert from "node:assert/strict";
import { modelContextWindowFromMetadata, modelContextWindowKey } from "../src/model-context-window.mjs";
import { normalizeModelCapabilities } from "../src/model-capabilities.mjs";
import { nativeModelSettings } from "../src/native-configuration.mjs";

test("model context windows come only from explicit provider metadata",()=>{
  assert.equal(modelContextWindowFromMetadata({context_length:131072}),131072);
  assert.equal(modelContextWindowFromMetadata({contextWindow:"200000"}),200000);
  assert.equal(modelContextWindowFromMetadata({limits:{context_length:65536}}),65536);
  assert.equal(modelContextWindowFromMetadata({max_model_len:32768}),32768);
  assert.equal(modelContextWindowFromMetadata({max_output_tokens:8192}),null);
  assert.equal(modelContextWindowFromMetadata({context_length:-1}),null);
  assert.equal(modelContextWindowFromMetadata({context_length:"unknown"}),null);
  assert.equal(modelContextWindowFromMetadata(null),null);
});

// NAN-A1-11: Native's meter on an Anthropic model showed tokens with no percent, as Anthropic's model list gives the window as
// max_input_tokens (and the output limit as max_tokens, which is no window).
test("an Anthropic model's window is its max_input_tokens, which a Native session on it takes",()=>{
  const row={type:"model",id:"claude-haiku-5-5",display_name:"Claude Haiku 5.5",max_input_tokens:1_000_000,max_tokens:128_000};
  assert.equal(modelContextWindowFromMetadata(row),1_000_000);
  assert.equal(modelContextWindowFromMetadata({max_tokens:128_000}),null);
  assert.equal(nativeModelSettings({provider:"anthropic",model:row.id,catalogContextWindow:modelContextWindowFromMetadata(row)}).contextWindow,1_000_000);
  assert.equal(normalizeModelCapabilities(row).contextWindow,1_000_000);
});

test("model context cache keys keep providers isolated",()=>{
  assert.notEqual(modelContextWindowKey("agentrouter","shared-model"),modelContextWindowKey("hcnsec","shared-model"));
  assert.equal(modelContextWindowKey(" AgentRouter ","model-a"),modelContextWindowKey("agentrouter","model-a"));
});
