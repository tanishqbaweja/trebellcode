// JustWorker.icu, the relay whose turns go as Anthropic Messages (claude-opus-4-8, src/provider-manager.mjs), builds its requests and
// reads its replies with the Anthropic adapter (src/anthropic-chat-adapter.mjs chatToAnthropic and adaptAnthropicResponse), so it
// follows the adapter's fixes of the Anthropic lane: that is intended, as a company's models belong to that company's lane. What it
// follows, said outright: a later instruction goes as user text at its place with the line that says it comes from Trebell, the system
// text stays, a reply Anthropic stopped keeps "refusal" as its finish reason, the thinking tokens a reply reports are its reasoning
// (counted once), and a request that thinks never forces a tool call. What stays the Anthropic API's own (provider "anthropic"): the
// loop's lane options (nativeProviderLoopOptions: the stopped-response handling and the kept thinking, off for JustWorker), the
// thinking kept with a reply (only Anthropic's own API's replies keep it), the system text's cache breakpoint and the turn cap of a
// turn that names none.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TREBELL_NOTE_LEAD } from "../src/anthropic-chat-adapter.mjs";
import { nativeProviderLoopOptions } from "../src/native-configuration.mjs";
import { nativeProviderTurn } from "../src/native-provider-turn.mjs";
import { ProviderManager } from "../src/provider-manager.mjs";

const TOOLS=[{type:"namespace",name:"trebell_terminal",description:"Terminal",tools:[{name:"run",description:"Run a command.",parameters:{type:"object",properties:{command:{type:"string"}},required:["command"]}}]}];
const reply=(extra={})=>({id:"msg_jw_"+Math.random().toString(36).slice(2),type:"message",role:"assistant",model:"claude-opus-4-8",content:[{type:"thinking",thinking:"",signature:"EqQBCkYIJustWorker"},{type:"text",text:"Done."}],stop_reason:"end_turn",usage:{input_tokens:12,cache_creation_input_tokens:0,cache_read_input_tokens:900,output_tokens:40,output_tokens_details:{thinking_tokens:18}},...extra});

function justWorker(root,replies){
  const requests=[];
  const manager=new ProviderManager({env:{TREBELL_HOME:root,JUSTWORKER_API_KEY:"jw-fixture-key"},fetchFn:async(url,init={})=>{
    requests.push({url:String(url),body:JSON.parse(String(init.body||"{}"))});
    const next=replies[requests.length-1];if(!next)throw new Error("unexpected request "+requests.length);
    return Response.json(next);
  }});
  return {manager,requests,turn:request=>nativeProviderTurn(manager,{model:"claude-opus-4-8",tools:TOOLS,...request,provider:"justworker"})};
}

test("JustWorker's Claude model follows the Anthropic adapter's fixes, and the Anthropic API's own lane options stay off for it",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-justworker-format-"));
  try{
    const {requests,turn}=justWorker(root,[reply(),reply({stop_reason:"refusal",content:[{type:"text",text:"I can't"}]}),reply(),reply()]);
    // A later instruction: user text at its place, its first line saying it is from Trebell; the system text stays the leading one.
    const first=await turn({messages:[{role:"system",content:"You are Trebell Native."},{role:"user",content:"Fix it."},{role:"assistant",content:"Fixed."},{role:"developer",content:"Permission profile changed from Ask to Full access."}]});
    const body=requests[0].body;
    assert.equal(requests[0].url,"https://api.justwoker.icu/v1/messages");
    assert.equal(body.system,"You are Trebell Native.","the relay's system text is plain text, without the Anthropic API's cache breakpoint");
    assert.deepEqual(body.messages.at(-1),{role:"user",content:[{type:"text",text:TREBELL_NOTE_LEAD+"\n\nPermission profile changed from Ask to Full access."}]});
    // Its thinking tokens are its reasoning, once; its thinking is not kept to go back (a relay's reply keeps none).
    assert.equal(first.usage.reasoningOutputTokens,18);assert.equal(first.usage.outputTokens,40);
    assert.equal(first.anthropicContent,undefined);
    // A reply the provider stopped keeps "refusal" as its finish reason; the loop's handling of it is the Anthropic API's lane alone.
    const stopped=await turn({messages:[{role:"user",content:"Go on."}]});
    assert.equal(stopped.finishReason,"refusal");
    assert.deepEqual(nativeProviderLoopOptions("justworker"),{providerRefusalRecovery:false,providerThinkingReplay:false});
    // A forced call: kept where claude-opus-4-8 does not think (no Thinking level), sent as auto once a Thinking level makes it think.
    await turn({messages:[{role:"user",content:"Run it."}],toolChoice:{namespace:"trebell_terminal",name:"run"}});
    assert.deepEqual(requests[2].body.tool_choice,{type:"tool",name:"trebell_terminal__run"});
    await turn({messages:[{role:"user",content:"Run it."}],toolChoice:{namespace:"trebell_terminal",name:"run"},reasoningEffort:"high"});
    assert.deepEqual(requests[3].body.tool_choice,{type:"auto"});
    assert.deepEqual(requests[3].body.thinking,{type:"adaptive"});
    // A turn that names no cap keeps the Chat adapter's 8,192 here: the 65,536 turn cap is the Anthropic API's own (provider anthropic).
    assert.deepEqual(requests.map(request=>request.body.max_tokens),[8192,8192,8192,8192]);
  }finally{rmSync(root,{recursive:true,force:true})}
});
