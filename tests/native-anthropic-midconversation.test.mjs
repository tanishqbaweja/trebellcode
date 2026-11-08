// Native on Anthropic, a fault seen in the Claude Opus 5.5 benchmark runs of 2026-11-08, replayed from recorded-shape responses through
// the real loop, provider manager and Anthropic adapter (no live calls): an instruction the loop adds in the middle of a turn (a
// recovery, a checkpoint, compaction's prompt) was moved into the request's system text. After the model's final text that left the
// request ending on an assistant message, which Claude Opus 5.5 refuses with HTTP 400 (no prefill), and every such message changed
// the system text, so the prompt cache wrote the whole conversation again. It is now user text at its place.
import test from "node:test";
import assert from "node:assert/strict";
import { nativeProviderTurn } from "../src/native-provider-turn.mjs";
import { runNativeAgentTurn } from "../src/native-agent-loop.mjs";
import { NativeAgentSession } from "../src/native-agent-session.mjs";
import { anthropicManager, assertEndsWithUser, message, noteText, runCall, SYSTEM, systemText, TOOLS, withRoot } from "./fixtures/anthropic-recorded-turns.mjs";

test("a recovery after the model's final text is sent as user text: the request ends with a user message and the system text stays",()=>withRoot(async root=>{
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
  assert.ok(events.some(event=>event.name==="native.model.required_tool_recovery"));
  assert.deepEqual(ran,["toolu_req"]);
  assert.equal(bodies.length,3);
  assertEndsWithUser(bodies);
  assert.deepEqual(new Set(bodies.map(systemText)),new Set([SYSTEM]),"the recovery never reaches the system text");
  // The second request is the first one, then the model's final text, then the recovery as a note in a user message.
  assert.deepEqual(bodies[1].messages.slice(0,bodies[0].messages.length),bodies[0].messages);
  assert.deepEqual(bodies[1].messages.at(-2),{role:"assistant",content:[{type:"text",text:"Done. Nothing else to run."}]});
  assert.match(noteText(bodies[1])[0],/^The user explicitly required trebell_terminal\/run/);
}));

test("the empty-answer recovery joins the tool results' user message, so the request before it stays the cached start",()=>withRoot(async root=>{
  const {manager,bodies}=anthropicManager(root,[
    message([runCall("toolu_1","ls")],"tool_use"),
    message([],"end_turn"),
    message([{type:"text",text:"The folder holds one file."}],"end_turn"),
  ]);
  const result=await runNativeAgentTurn({
    model:"claude-opus-5-5",provider:"anthropic",tools:TOOLS,
    messages:[{role:"system",content:SYSTEM},{role:"user",content:"What is in the folder?"}],
    providerTurn:request=>nativeProviderTurn(manager,{...request,provider:"anthropic"}),
    executeTool:async()=>({success:true,exitCode:0,stdout:"a.txt\n",stderr:""}),
  });
  assert.equal(result.text,"The folder holds one file.");
  assertEndsWithUser(bodies);
  assert.deepEqual(new Set(bodies.map(systemText)),new Set([SYSTEM]));
  // Byte for byte, the third request is the second with the note added after the tool result.
  const second=bodies[1].messages,third=bodies[2].messages;
  assert.equal(JSON.stringify(third.slice(0,-1)),JSON.stringify(second.slice(0,-1)));
  assert.deepEqual(third.at(-1).content.slice(0,-1),second.at(-1).content);
  assert.equal(third.at(-1).content[0].type,"tool_result");
  assert.match(noteText(bodies[2])[0],/^The previous provider response contained no tool calls and no user-visible assistant text/);
}));

// Compaction sends the history, then its prompt as a developer message: on Anthropic that prompt went into the system text and the
// request ended with the model's last reply, which Claude Opus 5.5 refuses. It now ends the request, as user text.
test("a compaction request on Anthropic ends with the compaction prompt as user text, after the model's last reply",()=>withRoot(async root=>{
  const {manager,bodies}=anthropicManager(root,[message([{type:"text",text:"Goal: fix the parser. Changed: src/parser.js."}],"end_turn")]);
  const session=new NativeAgentSession({
    provider:"anthropic",model:"claude-opus-5-5",
    initialMessages:[{role:"system",content:SYSTEM},{role:"user",content:"Fix the parser."},{role:"assistant",content:"Fixed src/parser.js."}],
    providerTurn:request=>nativeProviderTurn(manager,{...request,provider:"anthropic"}),executeTool:async()=>"",
  });
  await session.start({model:"claude-opus-5-5"});
  const compacted=await session.compact({maxOutputTokens:1024});
  assert.equal(compacted.modelSummary,"Goal: fix the parser. Changed: src/parser.js.");
  assert.equal(bodies.length,1);assertEndsWithUser(bodies);
  assert.equal(systemText(bodies[0]),SYSTEM);
  assert.deepEqual(bodies[0].messages.at(-2),{role:"assistant",content:[{type:"text",text:"Fixed src/parser.js."}]});
  assert.match(noteText(bodies[0])[0],/^Create a precise continuation brief for this coding session/);
}));
