// Native on Anthropic: a request that thinks never forces a tool call. Anthropic refuses forced tool use (tool_choice "any", or "tool"
// with a name) with HTTP 400 under manual extended thinking and on Claude Opus 5.5, Sonnet 5.5, Fable 5.2, Mythos 5.2, Fable 5.1 and
// Mythos 5.1 on every request, and where adaptive thinking accepts it the reply skips its thinking; to let the model think before it
// calls a tool, the docs say to send tool_choice auto and say in the prompt when to use it (docs: build-with-claude/thinking, "Thinking
// with tool use" and "Response prefill and forced tool use"). Native's required-tool recovery forced the call, so on Claude Opus 5.5
// its request was refused; it now goes as auto, with the recovery's own instruction still in the request.
import test from "node:test";
import assert from "node:assert/strict";
import { anthropicThinkingOn, chatToAnthropic, providerTurnAnthropicScaffold } from "../src/anthropic-chat-adapter.mjs";
import { runNativeAgentTurn } from "../src/native-agent-loop.mjs";
import { nativeProviderTurn } from "../src/native-provider-turn.mjs";
import { providerTurnToChat } from "../src/provider-turn.mjs";
import { anthropicManager, assertEndsWithUser, message, noteText, runCall, SYSTEM, TOOLS, withRoot } from "./fixtures/anthropic-recorded-turns.mjs";

const TOOL={type:"function",function:{name:"trebell_terminal__run",description:"Run a command.",parameters:{type:"object",properties:{command:{type:"string"}},required:["command"]}}};
const forcedAny={tool_choice:"required"},forcedOne={tool_choice:{type:"function",function:{name:"trebell_terminal__run"}}};
const build=(model,choice,extra={})=>chatToAnthropic({model,messages:[{role:"user",content:"Run it."}],tools:[TOOL],...choice,...extra});

test("whether a request to Anthropic thinks: the thinking it names, else the model's own default from the docs' table",()=>{
  for(const model of ["claude-opus-5-5","claude-sonnet-5-5","claude-haiku-5-5","claude-fable-5-2","claude-mythos-5-1","claude-opus-5","claude-sonnet-5","claude-mythos-preview","claude-some-future-model"])assert.equal(anthropicThinkingOn(model),true,model);
  for(const model of ["claude-opus-4-8","claude-opus-4-7","claude-opus-4-6","claude-sonnet-4-6","claude-opus-4-5-20251101","claude-sonnet-4-5-20250929","claude-haiku-4-5","claude-opus-4","claude-3-5-haiku-20241022","claude-2.1"])assert.equal(anthropicThinkingOn(model),false,model);
  assert.equal(anthropicThinkingOn("claude-opus-4-8",{type:"adaptive"}),true);
  assert.equal(anthropicThinkingOn("claude-haiku-4-5",{type:"enabled",budget_tokens:2048}),true);
  assert.equal(anthropicThinkingOn("claude-haiku-5-5",{type:"disabled"}),false);
});

test("a forced call goes as auto on a model that thinks by default, and on one told to think, and stays forced where nothing thinks",()=>{
  // Claude Opus 5.5 thinks on every request and refuses forced tool use: no "any" or "tool" goes to it.
  assert.deepEqual(build("claude-opus-5-5",forcedAny).tool_choice,{type:"auto"});
  assert.deepEqual(build("claude-opus-5-5",forcedOne).tool_choice,{type:"auto"});
  assert.deepEqual(build("claude-fable-5-2",forcedOne).tool_choice,{type:"auto"});
  // Claude Opus 4.8 thinks only when told: forced while it does not, auto once a Thinking level asks it to think.
  assert.deepEqual(build("claude-opus-4-8",forcedAny).tool_choice,{type:"any"});
  assert.deepEqual(build("claude-opus-4-8",forcedOne).tool_choice,{type:"tool",name:"trebell_terminal__run"});
  const thinking=build("claude-opus-4-8",forcedOne,{reasoning_effort:"high"});
  assert.deepEqual(thinking.tool_choice,{type:"auto"});
  assert.deepEqual(thinking.thinking,{type:"adaptive"});assert.deepEqual(thinking.output_config,{effort:"high"});
  // Auto and none are sent as before, and the request's other fields keep their place.
  assert.deepEqual(build("claude-opus-5-5",{tool_choice:"auto"}).tool_choice,{type:"auto"});
  assert.equal(build("claude-opus-5-5",{tool_choice:"none"}).tool_choice,undefined);
  assert.deepEqual(Object.keys(thinking),["model","max_tokens","messages","stream","tools","tool_choice","thinking","output_config"]);
  // The Native request builder for Anthropic's own API (its scaffold) takes the same choice.
  assert.deepEqual(providerTurnAnthropicScaffold({model:"claude-opus-5-5",messages:[],tools:TOOLS,toolChoice:{namespace:"trebell_terminal",name:"run"}}).tool_choice,{type:"auto"});
  assert.deepEqual(providerTurnAnthropicScaffold({model:"claude-opus-4-8",messages:[],tools:TOOLS,toolChoice:{namespace:"trebell_terminal",name:"run"}}).tool_choice,{type:"tool",name:"trebell_terminal__run"});
  assert.deepEqual(providerTurnAnthropicScaffold({model:"claude-opus-4-8",messages:[],tools:TOOLS,toolChoice:"required"}).tool_choice,{type:"any"});
  assert.deepEqual(chatToAnthropic(providerTurnToChat({model:"claude-opus-4-8",messages:[],tools:TOOLS,toolChoice:"required",reasoningEffort:"medium"})).tool_choice,{type:"auto"});
});

test("the required-tool recovery on Claude Opus 5.5 asks for the call in its instruction and sends tool_choice auto, and the call then runs",()=>withRoot(async root=>{
  const {manager,bodies}=anthropicManager(root,[
    message([{type:"text",text:"Done. Nothing else to run."}],"end_turn"),
    message([runCall("toolu_req","node")],"tool_use"),
    message([{type:"text",text:"Ran it; it printed ok."}],"end_turn"),
  ]);
  const events=[],ran=[];
  const result=await runNativeAgentTurn({
    model:"claude-opus-5-5",provider:"anthropic",tools:TOOLS,onEvent:event=>events.push(event),
    messages:[{role:"system",content:SYSTEM},{role:"user",content:"Use trebell_terminal/run to print ok."}],
    providerTurn:request=>nativeProviderTurn(manager,{...request,provider:"anthropic"}),
    executeTool:async call=>{ran.push(call.id);return {success:true,exitCode:0,stdout:"ok\n",stderr:""}},
  });
  assert.equal(result.text,"Ran it; it printed ok.");
  assert.ok(events.some(event=>event.name==="native.model.required_tool_recovery"),"the loop still recovers");
  assert.deepEqual(ran,["toolu_req"]);
  assert.equal(bodies.length,3);assertEndsWithUser(bodies);
  // No request forces the call; the recovery's instruction asks for it in words.
  assert.deepEqual(bodies.map(body=>body.tool_choice),[{type:"auto"},{type:"auto"},{type:"auto"}]);
  assert.match(noteText(bodies[1])[0],/^The user explicitly required trebell_terminal\/run, but the previous response did not call it\. Call that exact tool now/);
}));
