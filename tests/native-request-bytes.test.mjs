import test from "node:test";
import assert from "node:assert/strict";
import { scenarioHashes } from "./native-request-bytes-scenario.mjs";

// The hashes the scenario gave on bd39f4d0 (land-215, before the Anthropic lane's round-2 fixes). Those fixes change only what goes to
// Anthropic: a developer message after the conversation started goes in place as user text, the system prompt ends in a cache
// breakpoint, and max_tokens is capped at the model's own limit. Every other provider's requests stay byte for byte, the benchmark
// runner's (OpenAI over its WebSocket) among them; a change that moves one of these hashes changes what that provider is sent.
const BEFORE=Object.freeze({
  "openai-websocket":"8409634ead4c370a42e5af76ca6163f6aba52c2310b2c7c8d7a9e2fd91e4d64e",
  "openai-https":"44ea9791ab2371d71cfcde4e1af33553de702de813455760faf1ed24bc97823b",
  meta:"ec24a9aed6115ad54cb90f8955cc20e072dcde09a1f9cee6c0352656ab38ad89",
  xai:"9063f8523b0991d8b7378ff92e2d158aa6e121425fd170886d9ecdca09f4915f",
  gemini:"83fe47f7e3cbe05bed0ddf79b5dc96e2d4d09f4d1f8935d3a06575553be1afea",
});

test("a Native conversation sends every provider but Anthropic the same request bytes as before the Anthropic fixes",async()=>{
  const now=await scenarioHashes();
  for(const [lane,sha256] of Object.entries(BEFORE)){assert.equal(now[lane].requests,7,lane);assert.equal(now[lane].sha256,sha256,lane)}
  assert.equal(now.anthropic.requests,7);
});
