import test from "node:test";
import assert from "node:assert/strict";

import {
  ANTHROPIC_PRE_SERIALIZED_MESSAGES,
  adaptAnthropicResponse,
  anthropicMessageToChatCompletion,
  chatToAnthropic,
  createAnthropicMessageProjector,
  providerTurnAnthropicScaffold,
  providerTurnToAnthropic,
  TREBELL_NOTE_LEAD,
} from "../src/anthropic-chat-adapter.mjs";
import { providerTurnToChat } from "../src/provider-turn.mjs";
const IMAGE_DATA_URL="data:image/png;base64,iVBORw0KGgo=";

test("OpenAI chat payload converts to Anthropic messages and tools",()=>{
  const body=chatToAnthropic({
    model:"claude-opus-4-8",
    messages:[
      {role:"system",content:"You are a coding agent."},
      {role:"user",content:"Inspect the repo"},
      {role:"assistant",content:null,tool_calls:[{id:"call_1",type:"function",function:{name:"shell",arguments:'{"cmd":"ls"}'}}]},
      {role:"tool",tool_call_id:"call_1",content:"package.json"},
    ],
    tools:[{type:"function",function:{name:"shell",description:"Run a command",parameters:{type:"object",properties:{cmd:{type:"string"}},required:["cmd"]}}}],
    stream:true,
  });
  assert.equal(body.system,"You are a coding agent.");
  assert.equal(body.messages[0].role,"user");
  assert.equal(body.messages[1].content[0].type,"tool_use");
  assert.equal(body.messages[2].content[0].type,"tool_result");
  assert.equal(body.tools[0].name,"shell");
  assert.equal(body.stream,true);
});

test("Anthropic conversion maps reasoning effort to adaptive thinking and output effort",()=>{
  const body=chatToAnthropic({model:"claude-opus-4-8",reasoning_effort:"high",messages:[{role:"user",content:"Fix the bug"}]});
  assert.deepEqual(body.thinking,{type:"adaptive"});
  assert.deepEqual(body.output_config,{effort:"high"});
  const direct=providerTurnToAnthropic({model:"claude-opus-4-8",reasoningEffort:"high",messages:[{role:"user",content:"Fix the bug"}]});
  assert.deepEqual(direct.thinking,{type:"adaptive"});
  assert.deepEqual(direct.output_config,{effort:"high"});
});

test("Anthropic tool results preserve data-URL images as image blocks",()=>{
  const body=chatToAnthropic({
    model:"claude-opus-4-8",stream:false,
    messages:[
      {role:"assistant",content:null,tool_calls:[{id:"shot-1",type:"function",function:{name:"trebell_browser__screenshot",arguments:"{}"}}]},
      {role:"tool",tool_call_id:"shot-1",content:[{type:"text",text:"screen metadata"},{type:"image_url",image_url:{url:IMAGE_DATA_URL}}]},
    ],
  });
  const result=body.messages[1].content[0];assert.equal(result.type,"tool_result");assert.ok(Array.isArray(result.content));assert.equal(result.content[1].type,"image");assert.equal(result.content[1].source.media_type,"image/png");assert.equal(result.content[1].source.data,"iVBORw0KGgo=");
});

test("direct canonical Anthropic conversion matches the existing Chat adapter exactly",()=>{
  const request={
    model:"claude-opus-4-8",maxOutputTokens:2048,temperature:.2,toolChoice:{namespace:"trebell_repo",name:"search_symbols"},
    messages:[
      {role:"system",content:"Stable system"},{role:"developer",content:[{type:"text",text:"Developer guidance"}]},{role:"user",content:[{type:"text",text:"Inspect"},{type:"input_image",image_url:IMAGE_DATA_URL}]},
      {role:"assistant",content:[{type:"output_text",text:"Checking"}],toolCalls:[{id:"call-1",namespace:"trebell_repo",name:"search_symbols",arguments:{query:"Session"}}]},
      {role:"tool",toolCallId:"call-1",content:[{type:"text",text:"found"},{type:"image_url",image_url:{url:IMAGE_DATA_URL}}]},
    ],
    tools:[{type:"namespace",name:"trebell_repo",description:"Repo",tools:[{name:"search_symbols",description:"Search",inputSchema:{type:"object",properties:{query:{type:"string"},limit:{type:"integer",maximum:Number.MAX_SAFE_INTEGER}},required:["query"],additionalProperties:false}}]}],
  };
  const legacy=providerTurnToChat(request);legacy.stream=true;legacy.stream_options={include_usage:true};
  assert.deepEqual(providerTurnToAnthropic(request,{stream:true}),chatToAnthropic(legacy));
  assert.deepEqual(providerTurnToAnthropic(request,{stream:true,scaffold:providerTurnAnthropicScaffold(request)}),chatToAnthropic(legacy));
});

test("Anthropic message projector preserves exact conversion across append-only Native history",()=>{
  const messages=[{role:"system",content:"System"},{role:"developer",content:"Developer"},{role:"user",content:"Task"}],request={model:"claude-opus-4-8",messages,tools:[]},projector=createAnthropicMessageProjector();
  const first=providerTurnToAnthropic(request,{messageProjector:projector});assert.deepEqual(first,providerTurnToAnthropic(request));
  messages.push({role:"assistant",content:"",toolCalls:[{id:"call-1",namespace:"trebell_workspace",name:"read_file",arguments:{path:"src/a.mjs"}}]},{role:"tool",toolCallId:"call-1",content:"data"});
  const second=providerTurnToAnthropic(request,{messageProjector:projector});assert.deepEqual(second,providerTurnToAnthropic(request));assert.equal(second.messages,first.messages);
});

test("Anthropic message projector resets on replaced old messages and fails closed without stable tool-call ids",()=>{
  const projector=createAnthropicMessageProjector(),messages=[{role:"user",content:"Task"},{role:"assistant",content:"first"}],request={model:"claude-opus-4-8",messages,tools:[]};providerTurnToAnthropic(request,{messageProjector:projector});
  messages[1]={role:"assistant",content:"rewritten"};assert.deepEqual(providerTurnToAnthropic(request,{messageProjector:projector}),providerTurnToAnthropic(request));
  messages.push({role:"assistant",content:"",toolCalls:[{namespace:"trebell_workspace",name:"read_file",arguments:{path:"src/a.mjs"}}]});assert.equal(projector(messages),null);
  const fallback=providerTurnToAnthropic(request,{messageProjector:projector}),toolUse=fallback.messages.at(-1).content.find(block=>block?.type==="tool_use");assert.match(toolUse?.id,/^toolu_/);
});

test("Anthropic SSE converts to OpenAI chat SSE including tool calls",async()=>{
  const encoder=new TextEncoder();
  const event=(name,data)=>`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
  const source=new ReadableStream({start(controller){
    controller.enqueue(encoder.encode(event("message_start",{type:"message_start",message:{model:"claude-opus-4-8",usage:{input_tokens:12,cache_read_input_tokens:7,cache_creation_input_tokens:3}}})));
    controller.enqueue(encoder.encode(event("content_block_start",{type:"content_block_start",index:0,content_block:{type:"text",text:""}})));
    controller.enqueue(encoder.encode(event("content_block_delta",{type:"content_block_delta",index:0,delta:{type:"text_delta",text:"hello"}})));
    controller.enqueue(encoder.encode(event("content_block_start",{type:"content_block_start",index:1,content_block:{type:"tool_use",id:"toolu_1",name:"shell",input:{}}})));
    controller.enqueue(encoder.encode(event("content_block_delta",{type:"content_block_delta",index:1,delta:{type:"input_json_delta",partial_json:'{"cmd":"ls"}'}})));
    controller.enqueue(encoder.encode(event("message_delta",{type:"message_delta",delta:{stop_reason:"tool_use"},usage:{output_tokens:5}})));
    controller.enqueue(encoder.encode(event("message_stop",{type:"message_stop"})));
    controller.close();
  }});
  const response=await adaptAnthropicResponse(new Response(source,{status:200,headers:{"content-type":"text/event-stream"}}),{stream:true,model:"claude-opus-4-8"});
  const text=await response.text();
  assert.match(text,/"content":"hello"/);
  assert.match(text,/"name":"shell"/);
  assert.ok(text.includes('\\\"cmd\\\":\\\"ls\\\"'));
  assert.match(text,/"finish_reason":"tool_calls"/);
  assert.match(text,/"prompt_tokens":22/);
  assert.match(text,/"cached_tokens":7/);
  assert.match(text,/"cache_write_tokens":3/);
  assert.match(text,/\[DONE\]/);
});

test("Anthropic SSE cancellation propagates to the upstream provider body",async()=>{
  let cancelReason=null;
  const source=new ReadableStream({pull(){},cancel(reason){cancelReason=reason}});
  const response=await adaptAnthropicResponse(new Response(source,{status:200,headers:{"content-type":"text/event-stream"}}),{stream:true,model:"claude-opus-4-8"});
  const reader=response.body.getReader(),pendingRead=reader.read(),reason=new Error("idle timeout");
  await new Promise(resolve=>setImmediate(resolve));
  await reader.cancel(reason);
  await pendingRead;
  assert.equal(cancelReason,reason);
});

test("Anthropic JSON converts to OpenAI chat completion",()=>{
  const result=anthropicMessageToChatCompletion({
    id:"msg_1",
    model:"claude-opus-4-8",
    stop_reason:"end_turn",
    content:[{type:"text",text:"done"}],
    usage:{input_tokens:3,output_tokens:2},
  });
  assert.equal(result.choices[0].message.content,"done");
  assert.equal(result.choices[0].finish_reason,"stop");
  assert.equal(result.usage.total_tokens,5);
});

test("Anthropic cached input usage is retained in normalized prompt accounting",()=>{
  const result=anthropicMessageToChatCompletion({
    id:"msg_cache",model:"claude-test",role:"assistant",content:[{type:"text",text:"ok"}],stop_reason:"end_turn",
    usage:{input_tokens:10,cache_read_input_tokens:7,cache_creation_input_tokens:3,output_tokens:2},
  },"claude-test");
  assert.equal(result.usage.prompt_tokens,20);
  assert.equal(result.usage.completion_tokens,2);
  assert.equal(result.usage.total_tokens,22);
  assert.equal(result.usage.prompt_tokens_details.cached_tokens,7);
  assert.equal(result.usage.prompt_tokens_details.cache_write_tokens,3);
});

test("an Anthropic stream error retries as its HTTP status would and keeps its type as the code",async()=>{
  const encoder=new TextEncoder();
  const failWith=async error=>{
    const upstream=new Response(new ReadableStream({start(controller){
      controller.enqueue(encoder.encode(`event: message_start\ndata: ${JSON.stringify({type:"message_start",message:{id:"msg",model:"claude-opus-4-8",usage:{input_tokens:3}}})}\n\n`));
      controller.enqueue(encoder.encode(`event: error\ndata: ${JSON.stringify({type:"error",error})}\n\n`));controller.close();
    }}),{status:200,headers:{"content-type":"text/event-stream"}});
    const adapted=await adaptAnthropicResponse(upstream,{stream:true,model:"claude-opus-4-8"});
    try{await adapted.text();return null}catch(failure){return failure}
  };
  const overloaded=await failWith({type:"overloaded_error",message:"Overloaded"});
  assert.equal(overloaded.message,"Overloaded");assert.equal(overloaded.code,"overloaded_error");assert.equal(overloaded.retryable,true);assert.equal(overloaded.rateLimited,undefined);assert.equal(overloaded.status,undefined);
  const apiError=await failWith({type:"api_error",message:"Internal server error"});assert.equal(apiError.code,"api_error");assert.equal(apiError.retryable,true);
  const limited=await failWith({type:"rate_limit_error",message:"Rate limited"});assert.equal(limited.retryable,true);assert.equal(limited.rateLimited,true);assert.equal(limited.status,undefined);
  const invalid=await failWith({type:"invalid_request_error",message:"Bad request"});assert.equal(invalid.code,"invalid_request_error");assert.equal(invalid.retryable,undefined);
  const bare=await failWith({});assert.equal(bare.message,"Anthropic provider stream error");assert.equal(bare.code,undefined);
});

// A Native conversation as the loop builds it (recorded shape: system prompt, developer text, the person's prompt, tool calls and
// their results, the model's final text, then a follow-up), with no instruction after the conversation started.
const NATIVE_HISTORY=()=>[
  {role:"system",content:"You are Trebell Native."},
  {role:"developer",content:"Work in the repository at /app."},
  {role:"user",content:[{type:"text",text:"Fix the failing test."},{type:"input_image",image_url:IMAGE_DATA_URL}]},
  {role:"assistant",content:"",toolCalls:[{id:"toolu_01",namespace:"trebell_terminal",name:"run",arguments:'{"command":"pytest","args":["-q"]}'},{id:"toolu_02",namespace:"trebell_workspace",name:"read_file",arguments:{path:"src/a.py"}}]},
  {role:"tool",toolCallId:"toolu_01",content:"1 failed"},
  {role:"tool",toolCallId:"toolu_02",content:[{type:"text",text:"def a(): pass"},{type:"image_url",image_url:{url:IMAGE_DATA_URL}}]},
  {role:"assistant",content:[{type:"output_text",text:"Fixed it."}],toolCalls:[{id:"toolu_03",namespace:"trebell_workspace",name:"replace_text",arguments:'{"path":"src/a.py","old_text":"pass","new_text":"return 1"}'}]},
  {role:"tool",toolCallId:"toolu_03",content:"replaced"},
  {role:"assistant",content:"The test passes now."},
  {role:"user",content:"Thanks. Also run the linter."},
];
// What 2.1.6 (d335628d) sent for NATIVE_HISTORY, recorded from it.
const NATIVE_HISTORY_216_BODY='{"model":"claude-opus-5-5","max_tokens":8192,"messages":[{"role":"user","content":[{"type":"text","text":"Fix the failing test."},{"type":"image","source":{"type":"base64","media_type":"image/png","data":"iVBORw0KGgo="}}]},{"role":"assistant","content":[{"type":"tool_use","id":"toolu_01","name":"trebell_terminal__run","input":{"command":"pytest","args":["-q"]}},{"type":"tool_use","id":"toolu_02","name":"trebell_workspace__read_file","input":{"path":"src/a.py"}}]},{"role":"user","content":[{"type":"tool_result","tool_use_id":"toolu_01","content":"1 failed"},{"type":"tool_result","tool_use_id":"toolu_02","content":[{"type":"text","text":"def a(): pass"},{"type":"image","source":{"type":"base64","media_type":"image/png","data":"iVBORw0KGgo="}}]}]},{"role":"assistant","content":[{"type":"text","text":"Fixed it."},{"type":"tool_use","id":"toolu_03","name":"trebell_workspace__replace_text","input":{"path":"src/a.py","old_text":"pass","new_text":"return 1"}}]},{"role":"user","content":[{"type":"tool_result","tool_use_id":"toolu_03","content":"replaced"}]},{"role":"assistant","content":[{"type":"text","text":"The test passes now."}]},{"role":"user","content":[{"type":"text","text":"Thanks. Also run the linter."}]}],"stream":false,"system":"You are Trebell Native.\\n\\nWork in the repository at /app."}';
const trebellNote=text=>({type:"text",text:TREBELL_NOTE_LEAD+"\n\n"+text});
const preSerialized=body=>body[ANTHROPIC_PRE_SERIALIZED_MESSAGES];

test("a conversation with no instruction after it started sends the bytes 2.1.6 sent, built at once or message by message",()=>{
  const messages=NATIVE_HISTORY(),request={model:"claude-opus-5-5",messages,tools:[]};
  assert.equal(JSON.stringify(providerTurnToAnthropic(request)),NATIVE_HISTORY_216_BODY);
  const projector=createAnthropicMessageProjector(),grown=[];let last=null;
  for(const message of messages){
    grown.push(message);last=providerTurnToAnthropic({...request,messages:grown},{messageProjector:projector});
    assert.deepEqual(last,providerTurnToAnthropic({...request,messages:grown}));
    assert.equal(preSerialized(last),JSON.stringify(last.messages),"the projector's serialized messages are the messages");
  }
  assert.equal(JSON.stringify(last),NATIVE_HISTORY_216_BODY);
  assert.equal(JSON.stringify(chatToAnthropic(providerTurnToChat(request))),NATIVE_HISTORY_216_BODY);
});

// The astropy-14182 run (2026-11-08): the model's final text, then the loop's self-admitted-gap recovery as a developer message. The
// request moved it into the system text and ended on the assistant message, and Claude Opus 5.5 refused it with HTTP 400.
test("an instruction after the model's final text goes at its place as user text, so the request ends with a user message",()=>{
  const messages=[...NATIVE_HISTORY().slice(0,9),{role:"developer",content:"Your previous draft says part of the edited task remains unverified."}];
  for(const body of [providerTurnToAnthropic({model:"claude-opus-5-5",messages,tools:[]}),chatToAnthropic(providerTurnToChat({model:"claude-opus-5-5",messages}))]){
    assert.equal(body.system,"You are Trebell Native.\n\nWork in the repository at /app.");
    const lastMessage=body.messages.at(-1);
    assert.equal(lastMessage.role,"user");
    assert.deepEqual(lastMessage.content,[trebellNote("Your previous draft says part of the edited task remains unverified.")]);
    assert.equal(body.messages.at(-2).role,"assistant");assert.deepEqual(body.messages.at(-2).content,[{type:"text",text:"The test passes now."}]);
    assert.match(lastMessage.content[0].text,/^Note from Trebell, the app running this session \(not a message from the person\):\n\n/);
  }
});

test("an instruction after tool results joins their user message after the results, and a later result still goes before it",()=>{
  const history=NATIVE_HISTORY(),messages=[...history.slice(0,5),{role:"developer",content:"Batch your next probes."},history[5],{role:"developer",content:"The previous response contained no tool calls."}];
  for(const body of [providerTurnToAnthropic({model:"claude-opus-5-5",messages,tools:[]}),chatToAnthropic(providerTurnToChat({model:"claude-opus-5-5",messages}))]){
    assert.equal(body.messages.length,3);
    assert.deepEqual(body.messages[2].content.map(block=>block.type==="tool_result"?block.tool_use_id:block.text.split("\n\n")[1]),["toolu_01","toolu_02","Batch your next probes.","The previous response contained no tool calls."]);
  }
  // A note right after the tool calls, before any result: the results still come first, as Anthropic requires.
  const early=[...history.slice(0,4),{role:"developer",content:"Steady."},...history.slice(4,6)];
  assert.deepEqual(providerTurnToAnthropic({model:"claude-opus-5-5",messages:early,tools:[]}).messages[2].content.map(block=>block.type),["tool_result","tool_result","text"]);
});

test("the system text stays the same across a session's requests when a recovery is added, and earlier messages stay byte for byte",()=>{
  const messages=NATIVE_HISTORY().slice(0,8),request={model:"claude-opus-5-5",messages,tools:[]},projector=createAnthropicMessageProjector(),bodies=[];
  const send=()=>{const body=providerTurnToAnthropic(request,{messageProjector:projector});assert.deepEqual(body,providerTurnToAnthropic(request));assert.equal(preSerialized(body),JSON.stringify(body.messages));bodies.push(JSON.parse(JSON.stringify(body)))};
  send();
  messages.push({role:"assistant",content:"Done, but I did not run the linter."},{role:"developer",content:"Run the linter before ending."});send();
  messages.push({role:"assistant",content:"",toolCalls:[{id:"toolu_04",namespace:"trebell_terminal",name:"run",arguments:'{"command":"ruff"}'}]},{role:"tool",toolCallId:"toolu_04",content:"All checks passed."});send();
  messages.push({role:"developer",content:"Permission profile changed from Ask to Full."},{role:"user",content:"Now commit it."});send();
  assert.deepEqual(new Set(bodies.map(body=>body.system)),new Set(["You are Trebell Native.\n\nWork in the repository at /app."]));
  for(const body of bodies)assert.equal(body.messages.at(-1).role,"user");
  // Each request starts with the one before it, all but the last message, the one a later message can still join.
  for(let index=1;index<bodies.length;index++){
    const before=bodies[index-1].messages,after=bodies[index].messages;
    assert.deepEqual(after.slice(0,before.length-1),before.slice(0,-1));
  }
  // The note before the person's next message is in that message, after the tool result and before the person's text.
  assert.deepEqual(bodies[3].messages.at(-1).content,[{type:"tool_result",tool_use_id:"toolu_04",content:"All checks passed."},trebellNote("Permission profile changed from Ask to Full."),{type:"text",text:"Now commit it."}]);
});

test("Anthropic's refusal stop reason stays its own finish reason, streamed and not",async()=>{
  const encoder=new TextEncoder(),event=data=>`event: ${data.type}\ndata: ${JSON.stringify(data)}\n\n`;
  // Recorded shape: the safety classifier stopped the response while a tool call's arguments were streaming.
  const source=new ReadableStream({start(controller){
    for(const data of [
      {type:"message_start",message:{id:"msg_r",model:"claude-opus-5-5",usage:{input_tokens:10,cache_read_input_tokens:9689,cache_creation_input_tokens:519,output_tokens:1}}},
      {type:"content_block_start",index:0,content_block:{type:"tool_use",id:"toolu_r",name:"trebell_terminal__run",input:{}}},
      {type:"content_block_delta",index:0,delta:{type:"input_json_delta",partial_json:'{"command":"bash"'}},
      {type:"message_delta",delta:{stop_reason:"refusal",stop_details:{type:"refusal",category:"cyber"}},usage:{output_tokens:71}},
      {type:"message_stop"},
    ])controller.enqueue(encoder.encode(event(data)));
    controller.close();
  }});
  const text=await (await adaptAnthropicResponse(new Response(source,{status:200,headers:{"content-type":"text/event-stream"}}),{stream:true,model:"claude-opus-5-5"})).text();
  assert.match(text,/"finish_reason":"refusal"/);assert.doesNotMatch(text,/"finish_reason":"stop"/);
  const refused={id:"msg_j",model:"claude-opus-5-5",stop_reason:"refusal",stop_details:{type:"refusal",category:"cyber"},content:[],usage:{input_tokens:3,output_tokens:0}};
  assert.equal(anthropicMessageToChatCompletion(refused).choices[0].finish_reason,"refusal");
  assert.match(await (await adaptAnthropicResponse(Response.json(refused),{stream:true,model:"claude-opus-5-5"})).text(),/"finish_reason":"refusal"/);
  assert.equal(anthropicMessageToChatCompletion({stop_reason:"end_turn",content:[{type:"text",text:"ok"}],usage:{}}).choices[0].finish_reason,"stop");
});

// Anthropic's rule: in the user message after tool calls, the tool results come first (text before a result is refused with HTTP
// 400). A person's message that arrives between the calls and their results is kept after the results.
test("a tool result goes before any text in the user message after its tool call, and one for no call there is appended as before",()=>{
  const call={role:"assistant",content:"",toolCalls:[{id:"toolu_09",namespace:"trebell_terminal",name:"run",arguments:'{"command":"ls"}'}]};
  const messages=[{role:"system",content:"You are Trebell Native."},{role:"user",content:"List the files."},call,{role:"user",content:"Also show hidden ones."},{role:"tool",toolCallId:"toolu_09",content:"a.txt"}];
  for(const body of [providerTurnToAnthropic({model:"claude-opus-5-5",messages,tools:[]}),chatToAnthropic(providerTurnToChat({model:"claude-opus-5-5",messages}))]){
    assert.deepEqual(body.messages[2],{role:"user",content:[{type:"tool_result",tool_use_id:"toolu_09",content:"a.txt"},{type:"text",text:"Also show hidden ones."}]});
  }
  // A result that answers no call of the message before it goes where 2.1.6 put it.
  const stray=[{role:"user",content:"Hi."},{role:"tool",toolCallId:"toolu_none",content:"x"}];
  assert.deepEqual(providerTurnToAnthropic({model:"claude-opus-5-5",messages:stray,tools:[]}).messages,[{role:"user",content:[{type:"text",text:"Hi."},{type:"tool_result",tool_use_id:"toolu_none",content:"x"}]}]);
  // Built message by message, the projector sends the same bytes.
  const projector=createAnthropicMessageProjector(),grown=[];
  for(const message of messages){grown.push(message);const body=providerTurnToAnthropic({model:"claude-opus-5-5",messages:grown,tools:[]},{messageProjector:projector});assert.equal(preSerialized(body),JSON.stringify(providerTurnToAnthropic({model:"claude-opus-5-5",messages:grown,tools:[]}).messages))}
});
