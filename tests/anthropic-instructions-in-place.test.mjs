import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TREBELL_NOTE_LEAD, chatToAnthropic, createAnthropicMessageProjector, providerTurnToAnthropic } from "../src/anthropic-chat-adapter.mjs";
import { NativeAgentSession } from "../src/native-agent-session.mjs";
import { nativeProviderTurn } from "../src/native-provider-turn.mjs";
import { providerTurnToChat } from "../src/provider-turn.mjs";
import { anthropicManager, lastText, reply, systemText } from "./anthropic-fixture.mjs";

// A later instruction goes as user text whose first line says it is from Trebell, not from the person.
const note=text=>TREBELL_NOTE_LEAD+"\n\n"+text;

test("a developer message after the conversation started reaches Anthropic in place as user text, so a request never ends on the assistant's reply",()=>{
  // The compaction request (NativeAgentSession.compact): the history, then the continuity note and the instruction as developer messages.
  const request={model:"claude-haiku-5-5",maxOutputTokens:2048,tools:[],toolChoice:"none",messages:[
    {role:"system",content:"Stable system"},{role:"developer",content:"Developer guidance"},
    {role:"user",content:"Fix the parser"},{role:"assistant",content:"Fixed src/parser.js and ran the tests."},
    {role:"developer",content:"Deterministic Trebell continuity state to preserve:\n\nActive goal: parser"},{role:"developer",content:"Create a precise continuation brief."},
  ]};
  const direct=providerTurnToAnthropic(request);
  assert.equal(direct.system,"Stable system\n\nDeveloper guidance","the leading instructions stay the system prompt");
  assert.equal(direct.messages.at(-1).role,"user");
  assert.deepEqual(direct.messages.at(-1).content,[{type:"text",text:note("Deterministic Trebell continuity state to preserve:\n\nActive goal: parser")},{type:"text",text:note("Create a precise continuation brief.")}]);
  assert.deepEqual(direct.messages.map(message=>message.role),["user","assistant","user"]);
  // The chat adapter and the incremental projector send the same.
  const legacy=providerTurnToChat(request);assert.deepEqual(chatToAnthropic({...legacy,stream:false}),direct);
  const projector=createAnthropicMessageProjector(),grown={...request,messages:request.messages.slice(0,4)};
  providerTurnToAnthropic(grown,{messageProjector:projector});grown.messages.push(...request.messages.slice(4));
  const projected=providerTurnToAnthropic(grown,{messageProjector:projector});
  assert.deepEqual(projected,direct);assert.equal(JSON.stringify(projected.messages),JSON.stringify(direct.messages));
});

test("a note between a tool call and its result goes after the result, which Anthropic takes only first in its turn",()=>{
  // The turn names its cap, so the Chat adapter's build and the direct one ask for the same max_tokens.
  const request={model:"claude-haiku-5-5",maxOutputTokens:4096,tools:[],messages:[
    {role:"system",content:"System"},{role:"user",content:"Read a.txt"},
    {role:"assistant",content:"",toolCalls:[{id:"toolu_1",namespace:"trebell_workspace",name:"read_file",arguments:{path:"a.txt"}},{id:"toolu_2",namespace:"trebell_workspace",name:"read_file",arguments:{path:"b.txt"}}]},
    {role:"tool",toolCallId:"toolu_1",content:"alpha"},{role:"developer",content:"Trebell note: one read left."},{role:"tool",toolCallId:"toolu_2",content:"beta"},
  ]};
  const body=providerTurnToAnthropic(request);
  assert.deepEqual(body.messages.at(-1).content.map(block=>block.type==="tool_result"?block.tool_use_id:block.text),["toolu_1","toolu_2",note("Trebell note: one read left.")]);
  const projector=createAnthropicMessageProjector();assert.deepEqual(providerTurnToAnthropic(request,{messageProjector:projector}),body);
  assert.deepEqual(chatToAnthropic({...providerTurnToChat(request),stream:false}),body);
});

test("Compact on a Native thread on Anthropic sends the instruction as the last user turn and compacts the thread",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-anthropic-compact-"));
  try{
    const {manager,bodies}=anthropicManager(root,{answer:body=>reply(body,body.messages.at(-1).role==="user"&&/continuation brief/.test(lastText(body))?"Goal: parser fix. Changed: src/parser.js.":"done")});
    const session=new NativeAgentSession({
      provider:"anthropic",model:"claude-haiku-5-5",
      initialMessages:[{role:"system",content:"You are Trebell Native."},{role:"developer",content:"Developer guidance"},{role:"user",content:"Fix the parser"},{role:"assistant",content:"Fixed src/parser.js."}],
      providerTurn:request=>nativeProviderTurn(manager,request),executeTool:async()=>"",
    });
    await session.start({model:"claude-haiku-5-5"});
    const compacted=await session.compact({deterministicContext:"Active goal: parser"});
    assert.match(compacted.modelSummary,/src\/parser\.js/);
    const sent=bodies.at(-1);
    assert.equal(sent.messages.at(-1).role,"user","Anthropic refuses a request whose last message is the assistant's (prefill)");
    assert.match(lastText(sent),/Deterministic Trebell continuity state to preserve:\n\nActive goal: parser/);
    assert.match(lastText(sent),/Create a precise continuation brief/);
    assert.equal(systemText(sent),"You are Trebell Native.\n\nDeveloper guidance");
    assert.ok(session.messages.some(message=>message.trebellCompaction&&/src\/parser\.js/.test(message.content)));
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("the wire JSON the incremental projection keeps matches the request at every step, a note merged into a user turn included",async()=>{
  const { ANTHROPIC_PRE_SERIALIZED_MESSAGES }=await import("../src/anthropic-chat-adapter.mjs");
  const all=[
    {role:"system",content:"Stable system"},{role:"developer",content:"Developer guidance"},
    {role:"user",content:"Fix the parser"},{role:"assistant",content:"",toolCalls:[{id:"toolu_1",namespace:"trebell_workspace",name:"read_file",arguments:{path:"a.txt"}}]},
    {role:"tool",toolCallId:"toolu_1",content:"alpha"},{role:"developer",content:"A note after the result."},
    {role:"assistant",content:"Done."},{role:"developer",content:"Permission profile changed from supervised to full."},{role:"user",content:"Next"},
    {role:"assistant",content:"Ok."},{role:"developer",content:"Deterministic Trebell continuity state to preserve:\n\nActive goal: parser"},{role:"developer",content:"Create a precise continuation brief."},
  ];
  const projector=createAnthropicMessageProjector(),messages=[];
  for(const message of all){
    messages.push(message);
    const body=providerTurnToAnthropic({model:"claude-haiku-5-5",messages,tools:[]},{messageProjector:projector});
    assert.equal(body[ANTHROPIC_PRE_SERIALIZED_MESSAGES],JSON.stringify(providerTurnToAnthropic({model:"claude-haiku-5-5",messages,tools:[]}).messages),"after "+messages.length+" messages");
  }
});
