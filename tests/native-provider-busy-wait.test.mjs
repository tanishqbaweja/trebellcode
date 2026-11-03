import test from "node:test";
import assert from "node:assert/strict";
import { nativeProviderBusyWaitMessage } from "../src/agent-relay.mjs";
import { plainProviderFailure } from "../src/provider-failure-words.mjs";

// NAN-A1-21: while a Native turn waits out an overloaded or failing provider, its retry row says so and when it tries again; when the
// waits are spent, the turn's failure says so in plain words.
test("the retry row of a wait for an overloaded or failing provider says who, why and when it tries again",()=>{
  assert.equal(nativeProviderBusyWaitMessage("Anthropic API",{status:529,delayMs:15_000}),"Anthropic API is overloaded (HTTP 529). Trying again in 15 s.");
  assert.equal(nativeProviderBusyWaitMessage("Anthropic API",{code:"overloaded_error",delayMs:2_000}),"Anthropic API is overloaded. Trying again in 2 s.");
  assert.equal(nativeProviderBusyWaitMessage("OpenAI API",{status:500,delayMs:5_000}),"OpenAI API answered with a server error (HTTP 500). Trying again in 5 s.");
  assert.equal(nativeProviderBusyWaitMessage(undefined,{status:503,delayMs:30_000}),"The model provider answered with a server error (HTTP 503). Trying again in 30 s.");
});

test("a turn that an overload ends says the provider is overloaded, in plain words",()=>{
  assert.equal(plainProviderFailure('Anthropic API HTTP 529: {"type":"error","error":{"type":"overloaded_error","message":"Overloaded"},"request_id":"req_1"}'),"Anthropic API is overloaded right now (HTTP 529): Overloaded. Try again in a few minutes.");
  assert.equal(plainProviderFailure('Anthropic API HTTP 500: {"type":"error","error":{"type":"api_error","message":"Internal server error"}}'),"Anthropic API cannot be reached right now (HTTP 500): Internal server error. Try again in a few minutes.");
});
