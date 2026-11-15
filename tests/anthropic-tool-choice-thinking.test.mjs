// Native on Anthropic: a forced tool call (tool_choice "any", or "tool" with a name) goes as tool_choice auto only where Anthropic
// refuses it with HTTP 400, and everywhere else as 2.1.6 sent it. The docs (build-with-claude/thinking, "Thinking with tool use" item 1
// and "Response prefill and forced tool use"): Claude Opus 5.5, Sonnet 5.5, Fable 5.2, Mythos 5.2, Fable 5.1 and Mythos 5.1 refuse
// forced tool use on every request, manual extended thinking takes only auto or none, and adaptive thinking, also on the models that
// think by default, takes it on every other model. A model this code does not know is taken to refuse it while the request thinks, as
// the newest models do. Native's required-tool recovery forced the call, so on Claude Opus 5.5 its request was refused; there it now
// goes as auto, with the recovery's own instruction still in the request, and on a model that takes a forced call it still forces it.
import test from "node:test";
import assert from "node:assert/strict";
import { anthropicThinkingOn, chatToAnthropic, providerTurnAnthropicScaffold } from "../src/anthropic-chat-adapter.mjs";
// The refusal rule is read from the module object, so the file's other checks still run on an adapter that lacks it.
import * as anthropicAdapter from "../src/anthropic-chat-adapter.mjs";
import { runNativeAgentTurn } from "../src/native-agent-loop.mjs";
import { nativeProviderTurn } from "../src/native-provider-turn.mjs";
import { providerTurnToChat } from "../src/provider-turn.mjs";
import { anthropicManager, assertEndsWithUser, message, noteText, runCall, SYSTEM, TOOLS, withRoot } from "./fixtures/anthropic-recorded-turns.mjs";

const TOOL={type:"function",function:{name:"trebell_terminal__run",description:"Run a command.",parameters:{type:"object",properties:{command:{type:"string"}},required:["command"]}}};
const forcedAny={tool_choice:"required"},forcedOne={tool_choice:{type:"function",function:{name:"trebell_terminal__run"}}};
const build=(model,choice,extra={})=>chatToAnthropic({model,messages:[{role:"user",content:"Run it."}],tools:[TOOL],...choice,...extra});
const named={type:"tool",name:"trebell_terminal__run"};

// The models by what the docs say of a forced call. REFUSING: refused on every request. TAKING: taken with adaptive thinking, the
// models that think by default among them, and with thinking off. MANUAL_ONLY: thinking off unless told, and then only manual
// extended thinking, which refuses it. UNKNOWN: models this code does not know.
const REFUSING=["claude-opus-5-5","claude-sonnet-5-5","claude-fable-5-2","claude-mythos-5-2","claude-fable-5-1","claude-mythos-5-1"];
const TAKING=["claude-opus-5","claude-sonnet-5","claude-haiku-5-5","claude-fable-5","claude-mythos-5","claude-mythos-preview","claude-opus-4-8","claude-opus-4-7","claude-opus-4-6","claude-sonnet-4-6"];
const MANUAL_ONLY=["claude-opus-4-5-20251101","claude-sonnet-4-5-20250929","claude-haiku-4-5","claude-3-5-haiku-20241022"];
const UNKNOWN=["claude-some-future-model","claude-opus-6"];

test("whether a request to Anthropic thinks: the thinking it names, else the model's own default from the docs' table",()=>{
  for(const model of ["claude-opus-5-5","claude-sonnet-5-5","claude-haiku-5-5","claude-fable-5-2","claude-mythos-5-1","claude-opus-5","claude-sonnet-5","claude-mythos-preview","claude-some-future-model"])assert.equal(anthropicThinkingOn(model),true,model);
  for(const model of ["claude-opus-4-8","claude-opus-4-7","claude-opus-4-6","claude-sonnet-4-6","claude-opus-4-5-20251101","claude-sonnet-4-5-20250929","claude-haiku-4-5","claude-opus-4","claude-3-5-haiku-20241022","claude-2.1"])assert.equal(anthropicThinkingOn(model),false,model);
  assert.equal(anthropicThinkingOn("claude-opus-4-8",{type:"adaptive"}),true);
  assert.equal(anthropicThinkingOn("claude-haiku-4-5",{type:"enabled",budget_tokens:2048}),true);
  assert.equal(anthropicThinkingOn("claude-haiku-5-5",{type:"disabled"}),false);
});

test("Anthropic refuses a forced call on the six models the docs name and under manual thinking, and a model this code does not know is taken to refuse it while it thinks",()=>{
  const refused=anthropicAdapter.anthropicForcedToolChoiceRefused;
  assert.equal(typeof refused,"function");
  const adaptive={type:"adaptive"},manual={type:"enabled",budget_tokens:2048},off={type:"disabled"};
  // The six, on every request: also with a date after the name, written in another case or with spaces around it.
  for(const model of [...REFUSING,"claude-opus-5-5-20261201"," Claude-Sonnet-5-5 "])for(const thinking of [null,adaptive,off])assert.equal(refused(model,thinking),true,model+" "+JSON.stringify(thinking));
  // The models that take it: while they think (by default, or told to) and, on those that can turn thinking off, while they do not;
  // manual thinking never takes it.
  for(const model of TAKING){
    for(const thinking of [null,adaptive])assert.equal(refused(model,thinking),false,model+" "+JSON.stringify(thinking));
    assert.equal(refused(model,manual),true,model+" with manual thinking");
  }
  for(const model of ["claude-opus-5","claude-sonnet-5","claude-haiku-5-5","claude-opus-4-8","claude-sonnet-4-6"])assert.equal(refused(model,off),false,model+" with thinking off");
  // Thinking off by default, and only manual thinking when told: taken while they do not think, refused while they do.
  for(const model of MANUAL_ONLY){
    assert.equal(refused(model,null),false,model);
    for(const thinking of [adaptive,manual])assert.equal(refused(model,thinking),true,model+" "+thinking.type);
  }
  // A model this code does not know thinks by default and is taken to refuse a forced call; with thinking off it is sent one.
  for(const model of [...UNKNOWN,"",null]){
    for(const thinking of [null,adaptive,manual])assert.equal(refused(model,thinking),true,String(model)+" "+JSON.stringify(thinking));
    assert.equal(refused(model,off),false,String(model)+" with thinking off");
  }
});

test("a forced call goes as auto only to a model that refuses it, and as 2.1.6 sent it to every model that takes it, also while it thinks",()=>{
  // Claude Opus 5.5 and the other five refuse forced tool use on every request, and a model this code does not know is taken to.
  for(const model of [...REFUSING,...UNKNOWN])for(const extra of [{},{reasoning_effort:"high"}]){
    assert.deepEqual(build(model,forcedAny,extra).tool_choice,{type:"auto"},model);
    assert.deepEqual(build(model,forcedOne,extra).tool_choice,{type:"auto"},model);
  }
  // The models that take it get "any" or "tool" as 2.1.6 sent them: with no Thinking level (Claude Opus 5 and the others that think by
  // default then think) and with one (adaptive thinking).
  for(const model of TAKING)for(const extra of [{},{reasoning_effort:"high"}]){
    assert.deepEqual(build(model,forcedAny,extra).tool_choice,{type:"any"},model+" "+JSON.stringify(extra));
    assert.deepEqual(build(model,forcedOne,extra).tool_choice,named,model+" "+JSON.stringify(extra));
  }
  // Claude Opus 4.5 and older: forced while they do not think; a Thinking level makes the request think, which only manual thinking does
  // on them, so it goes as auto.
  for(const model of MANUAL_ONLY){
    assert.deepEqual(build(model,forcedAny).tool_choice,{type:"any"},model);
    assert.deepEqual(build(model,forcedOne).tool_choice,named,model);
    assert.deepEqual(build(model,forcedOne,{reasoning_effort:"high"}).tool_choice,{type:"auto"},model);
  }
  // Claude Opus 4.8 with a Thinking level thinks (adaptive) and keeps the forced call, its other fields in their place.
  const thinking=build("claude-opus-4-8",forcedOne,{reasoning_effort:"high"});
  assert.deepEqual(thinking.tool_choice,named);
  assert.deepEqual(thinking.thinking,{type:"adaptive"});assert.deepEqual(thinking.output_config,{effort:"high"});
  assert.deepEqual(Object.keys(thinking),["model","max_tokens","messages","stream","tools","tool_choice","thinking","output_config"]);
  // Auto and none are sent as before.
  for(const model of ["claude-opus-5-5","claude-opus-5"]){
    assert.deepEqual(build(model,{tool_choice:"auto"}).tool_choice,{type:"auto"},model);
    assert.equal(build(model,{tool_choice:"none"}).tool_choice,undefined,model);
  }
  // The Native request builder for Anthropic's own API (its scaffold) takes the same choice.
  assert.deepEqual(providerTurnAnthropicScaffold({model:"claude-opus-5-5",messages:[],tools:TOOLS,toolChoice:{namespace:"trebell_terminal",name:"run"}}).tool_choice,{type:"auto"});
  assert.deepEqual(providerTurnAnthropicScaffold({model:"claude-opus-5",messages:[],tools:TOOLS,toolChoice:{namespace:"trebell_terminal",name:"run"}}).tool_choice,named);
  assert.deepEqual(providerTurnAnthropicScaffold({model:"claude-opus-4-8",messages:[],tools:TOOLS,toolChoice:{namespace:"trebell_terminal",name:"run"}}).tool_choice,named);
  assert.deepEqual(providerTurnAnthropicScaffold({model:"claude-opus-4-8",messages:[],tools:TOOLS,toolChoice:"required"}).tool_choice,{type:"any"});
  assert.deepEqual(chatToAnthropic(providerTurnToChat({model:"claude-opus-4-8",messages:[],tools:TOOLS,toolChoice:"required",reasoningEffort:"medium"})).tool_choice,{type:"any"});
});

// The loop's required-tool recovery, through the real loop, provider manager and adapter, on a model that refuses a forced call and on
// one that takes it while it thinks.
const recoveryRun=(root,model)=>{
  const {manager,bodies}=anthropicManager(root,[
    message([{type:"text",text:"Done. Nothing else to run."}],"end_turn"),
    message([runCall("toolu_req","node")],"tool_use"),
    message([{type:"text",text:"Ran it; it printed ok."}],"end_turn"),
  ]);
  const events=[],ran=[];
  return runNativeAgentTurn({
    model,provider:"anthropic",tools:TOOLS,onEvent:event=>events.push(event),
    messages:[{role:"system",content:SYSTEM},{role:"user",content:"Use trebell_terminal/run to print ok."}],
    providerTurn:request=>nativeProviderTurn(manager,{...request,provider:"anthropic"}),
    executeTool:async call=>{ran.push(call.id);return {success:true,exitCode:0,stdout:"ok\n",stderr:""}},
  }).then(result=>({result,events,ran,bodies}));
};

test("the required-tool recovery on Claude Opus 5.5 asks for the call in its instruction and sends tool_choice auto, and the call then runs",()=>withRoot(async root=>{
  const {result,events,ran,bodies}=await recoveryRun(root,"claude-opus-5-5");
  assert.equal(result.text,"Ran it; it printed ok.");
  assert.ok(events.some(event=>event.name==="native.model.required_tool_recovery"),"the loop still recovers");
  assert.deepEqual(ran,["toolu_req"]);
  assert.equal(bodies.length,3);assertEndsWithUser(bodies);
  // No request forces the call; the recovery's instruction asks for it in words.
  assert.deepEqual(bodies.map(body=>body.tool_choice),[{type:"auto"},{type:"auto"},{type:"auto"}]);
  assert.match(noteText(bodies[1])[0],/^The user explicitly required trebell_terminal\/run, but the previous response did not call it\. Call that exact tool now/);
}));

test("the required-tool recovery on Claude Opus 5, which thinks by default and takes a forced call, forces the call as 2.1.6 did, and the call then runs",()=>withRoot(async root=>{
  const {result,events,ran,bodies}=await recoveryRun(root,"claude-opus-5");
  assert.equal(result.text,"Ran it; it printed ok.");
  assert.ok(events.some(event=>event.name==="native.model.required_tool_recovery"),"the loop recovers");
  assert.deepEqual(ran,["toolu_req"]);
  assert.equal(bodies.length,3);assertEndsWithUser(bodies);
  assert.deepEqual(bodies.map(body=>body.tool_choice),[{type:"auto"},named,{type:"auto"}]);
  assert.deepEqual(bodies.map(body=>"thinking" in body),[false,false,false],"no Thinking level: the model's own adaptive thinking");
  assert.match(noteText(bodies[1])[0],/^The user explicitly required trebell_terminal\/run, but the previous response did not call it\. Call that exact tool now/);
}));
