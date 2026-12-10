// Native on Anthropic, a fault seen in the Claude Opus 5.5 benchmark runs of 2026-11-08, replayed from recorded-shape responses through
// the real loop, provider manager and Anthropic adapter (no live calls): Anthropic's stop_reason "refusal" (the provider stopped the
// response) read as "stop", so a tool call cut off by the stop ran with its partial arguments, and two stopped responses were taken
// as empty answers, ending in native_empty_completion. The handling is the Anthropic lane's (nativeProviderLoopOptions in
// src/native-configuration.mjs); tests/native-lane-parity.test.mjs shows the OpenAI and Meta lanes unchanged.
import test from "node:test";
import assert from "node:assert/strict";
import { nativeProviderTurn } from "../src/native-provider-turn.mjs";
import { runNativeAgentTurn } from "../src/native-agent-loop.mjs";
import { NativeAgentSession } from "../src/native-agent-session.mjs";
import { nativeProviderLoopOptions } from "../src/native-configuration.mjs";
import { TREBELL_NOTE_LEAD } from "../src/anthropic-chat-adapter.mjs";
import { plainProviderFailure } from "../src/provider-failure-words.mjs";
import { turnFailureText } from "../ui/src/turn-outcome.js";
import { createServer } from "node:http";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket } from "ws";
import { attachAgentRelay } from "../src/agent-relay.mjs";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { ContextEngine } from "../src/context-engine.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { anthropicManager, assertEndsWithUser, message, noteText, runCall, SYSTEM, sse, systemText, TOOLS, usage, withRoot } from "./fixtures/anthropic-recorded-turns.mjs";

const LANE=nativeProviderLoopOptions("anthropic");
// A stopped response as the API returns it: stop_reason "refusal" with its stop_details; what came before the stop stays in content.
const refused=(content=[])=>message(content,"refusal",{stop_details:{type:"refusal",category:"cyber",explanation:null}});
// The same response streamed: the tool call's arguments are cut off where the stop came ({"command":"bash" with no closing brace).
const refusedStream=()=>[
  {type:"message_start",message:{id:"msg_s",model:"claude-opus-5-5",usage}},
  {type:"content_block_start",index:0,content_block:{type:"tool_use",id:"toolu_cut",name:"trebell_terminal__run",input:{}}},
  {type:"content_block_delta",index:0,delta:{type:"input_json_delta",partial_json:'{"command":"bash"'}},
  {type:"message_delta",delta:{stop_reason:"refusal",stop_details:{type:"refusal",category:"cyber"}},usage:{output_tokens:71}},
  {type:"message_stop"},
];
const emptyRefusedStream=()=>[{type:"message_start",message:{id:"msg_e",model:"claude-opus-5-5",usage}},{type:"message_delta",delta:{stop_reason:"refusal",stop_details:{type:"refusal",category:"cyber"}},usage:{output_tokens:0}},{type:"message_stop"}];
const toolStream=(id,command)=>[
  {type:"message_start",message:{id:"msg_t",model:"claude-opus-5-5",usage}},
  {type:"content_block_start",index:0,content_block:{type:"tool_use",id,name:"trebell_terminal__run",input:{}}},
  {type:"content_block_delta",index:0,delta:{type:"input_json_delta",partial_json:JSON.stringify({command,args:[]})}},
  {type:"message_delta",delta:{stop_reason:"tool_use"},usage:{output_tokens:20}},
  {type:"message_stop"},
];
const NOTE=/^The model provider stopped your previous response before it ended \(it declined that response\), so Trebell discarded it and ran none of its tool calls\./;
const statuses=(events,name)=>events.filter(event=>event.name===name).map(event=>event.status);

// The formal-crypto run (2026-11-08): a tool call cut off by the stop ran as {"command":"bash"}, then two stopped responses read as
// empty answers and the turn ended with native_empty_completion. Streamed here, as the app streams a turn it shows as it comes.
test("a stopped stream with a partial tool call runs no tool, and the next stop in a row ends the turn with the refusal status",()=>withRoot(async root=>{
  const {manager,bodies}=anthropicManager(root,[sse(toolStream("toolu_ok","cat")),sse(refusedStream()),sse(emptyRefusedStream())]);
  const events=[],ran=[];
  const failure=await runNativeAgentTurn({
    model:"claude-opus-5-5",provider:"anthropic",tools:TOOLS,onEvent:event=>events.push(event),...LANE,
    messages:[{role:"system",content:SYSTEM},{role:"user",content:"Prove the protocol secure."}],
    providerTurn:request=>manager.turn("anthropic",request,{promptCaching:true,streamChat:true}),
    executeTool:async call=>{ran.push(call.id);return {success:true,exitCode:0,stdout:"proof.v\n",stderr:""}},
  }).then(()=>null,error=>error);
  assert.ok(failure,"the turn ends with an error");
  assert.equal(failure.code,"native_provider_refusal");
  assert.equal(failure.message,"The model provider declined to answer: it stopped the model's response before it ended twice in a row, so Trebell ended the turn. Rewording the request, or choosing another model, may help.");
  // The relay ends the turn with that message (plainProviderFailure leaves words that are not an HTTP failure as they are), and the
  // conversation shows it on the failed turn as it shows other turn errors.
  assert.equal(turnFailureText({status:"failed",error:{message:plainProviderFailure(failure.message)}}),failure.message);
  assert.deepEqual(ran,["toolu_ok"],"the cut-off call never runs");
  assert.equal(bodies.length,3,"no empty-answer recovery request is sent for a refusal");
  assert.equal(events.filter(event=>event.name==="native.model.empty_completion").length,0);
  assert.deepEqual(statuses(events,"native.model.provider_refusal"),["retrying","blocked"]);
  assert.deepEqual(events.find(event=>event.name==="native.model.provider_refusal").data,{modelTurn:2,refusals:1,textChars:0,droppedToolCalls:1});
  assert.equal(events.at(-1).name,"native.turn.blocked");assert.equal(events.at(-1).data.reason,"native_provider_refusal");
  assertEndsWithUser(bodies);
  assert.deepEqual(new Set(bodies.map(systemText)),new Set([SYSTEM]));
  // The stopped response is dropped: the third request is the second with the note after the tool result, and nothing of the
  // stopped response (its cut-off call) is sent back.
  assert.deepEqual(bodies[2].messages.slice(0,-1),bodies[1].messages.slice(0,-1));
  assert.deepEqual(bodies[2].messages.at(-1).content.slice(0,-1),bodies[1].messages.at(-1).content);
  assert.doesNotMatch(JSON.stringify(bodies[2]),/toolu_cut/);
  assert.match(noteText(bodies[2])[0],NOTE);
}));

test("a stopped response followed by a normal answer completes the turn, and the stopped text is not sent back",()=>withRoot(async root=>{
  const {manager,bodies}=anthropicManager(root,[
    refused([{type:"text",text:"Here is how the exploit"}]),
    message([{type:"text",text:"I can explain the protocol's guarantees instead."}],"end_turn"),
  ]);
  const events=[];
  const result=await runNativeAgentTurn({
    model:"claude-opus-5-5",provider:"anthropic",tools:TOOLS,onEvent:event=>events.push(event),...LANE,
    messages:[{role:"system",content:SYSTEM},{role:"user",content:"Explain the protocol."}],
    providerTurn:request=>nativeProviderTurn(manager,{...request,provider:"anthropic"}),
    executeTool:async()=>{throw new Error("no tool runs")},
  });
  assert.equal(result.text,"I can explain the protocol's guarantees instead.");
  assert.equal(bodies.length,2);
  assertEndsWithUser(bodies);
  assert.equal(systemText(bodies[1]),systemText(bodies[0]));
  assert.deepEqual(bodies[1].messages,[{role:"user",content:[{type:"text",text:"Explain the protocol."},{type:"text",text:TREBELL_NOTE_LEAD+"\n\n"+noteText(bodies[1])[0]}]}]);
  assert.doesNotMatch(JSON.stringify(bodies[1]),/how the exploit/);
  assert.deepEqual(statuses(events,"native.model.provider_refusal"),["retrying"]);
  assert.equal(events.filter(event=>event.name==="native.model.empty_completion").length,0);
  assert.equal(events.filter(event=>event.name==="native.model.completed")[0].data.finishReason,"refusal");
}));

test("a stopped response with nothing in it is not taken as an empty answer either",()=>withRoot(async root=>{
  const {manager,bodies}=anthropicManager(root,[refused(),refused()]);
  const events=[];
  const failure=await runNativeAgentTurn({
    model:"claude-opus-5-5",provider:"anthropic",tools:TOOLS,onEvent:event=>events.push(event),...LANE,
    messages:[{role:"system",content:SYSTEM},{role:"user",content:"Go on."}],
    providerTurn:request=>nativeProviderTurn(manager,{...request,provider:"anthropic"}),
    executeTool:async()=>{throw new Error("no tool runs")},
  }).then(()=>null,error=>error);
  assert.equal(failure?.code,"native_provider_refusal");
  assert.equal(bodies.length,2);
  // Nothing came back, so nothing is added but the note, in the person's message after their text.
  assert.deepEqual(bodies[1].messages,[{role:"user",content:[{type:"text",text:"Go on."},{type:"text",text:TREBELL_NOTE_LEAD+"\n\n"+noteText(bodies[1])[0]}]}]);
  assert.match(noteText(bodies[1])[0],NOTE);
  assert.equal(events.filter(event=>event.name==="native.model.empty_completion").length,0);
}));

// Only stops in a row end the turn: a long task the safety check stops now and then goes on after each one.
test("stops that are not in a row each get their note, and the turn completes",()=>withRoot(async root=>{
  const {manager,bodies}=anthropicManager(root,[
    refused([runCall("toolu_cut1","nmap")]),
    message([runCall("toolu_1","ls")],"tool_use"),
    refused(),
    message([{type:"text",text:"The folder holds proof.v."}],"end_turn"),
  ]);
  const events=[],ran=[];
  const result=await runNativeAgentTurn({
    model:"claude-opus-5-5",provider:"anthropic",tools:TOOLS,onEvent:event=>events.push(event),...LANE,
    messages:[{role:"system",content:SYSTEM},{role:"user",content:"What is in the folder?"}],
    providerTurn:request=>nativeProviderTurn(manager,{...request,provider:"anthropic"}),
    executeTool:async call=>{ran.push(call.id);return {success:true,exitCode:0,stdout:"proof.v\n",stderr:""}},
  });
  assert.equal(result.text,"The folder holds proof.v.");
  assert.deepEqual(ran,["toolu_1"]);
  assert.equal(bodies.length,4);assertEndsWithUser(bodies);
  assert.deepEqual(statuses(events,"native.model.provider_refusal"),["retrying","retrying"]);
  assert.deepEqual(events.filter(event=>event.name==="native.model.provider_refusal").map(event=>event.data.refusals),[1,1]);
  assert.doesNotMatch(JSON.stringify(bodies.slice(1)),/toolu_cut1/);
  // The second note joins the tool result's user message, after the result.
  assert.deepEqual(bodies[3].messages.at(-1).content.map(block=>block.type),["tool_result","text"]);
  assert.match(noteText(bodies[3])[0],NOTE);
}));

// The session is the one call site the app and the benchmark runner share: it gives the loop its lane's options.
test("an Anthropic session gives its loop the lane's refusal handling, and a stopped compaction brief is never kept",()=>withRoot(async root=>{
  const {manager,bodies}=anthropicManager(root,[
    refused([runCall("toolu_cut","bash")]),
    message([{type:"text",text:"Done."}],"end_turn"),
    refused([{type:"text",text:"Goal: fix the par"}]),
  ]);
  const ran=[];
  const session=new NativeAgentSession({
    provider:"anthropic",model:"claude-opus-5-5",tools:TOOLS,permissionMode:"full",
    initialMessages:[{role:"system",content:SYSTEM}],
    providerTurn:request=>nativeProviderTurn(manager,{...request,provider:"anthropic"}),
    executeTool:async call=>{ran.push(call.id);return {success:true,exitCode:0,stdout:"",stderr:""}},
  });
  await session.start({model:"claude-opus-5-5"});
  const result=await session.prompt("Check the build.");
  assert.equal(result.stopReason,"end_turn");assert.equal(session.messages.at(-1).content,"Done.");assert.deepEqual(ran,[]);
  assert.match(noteText(bodies[1])[0],NOTE);
  // The compaction request is one model turn: a stopped brief ends it with the refusal status, never a cut-off brief, and its words
  // say the conversation was not compacted (there is no turn of the person's to end).
  const kept=session.messages;
  await assert.rejects(session.compact({maxOutputTokens:1024}),error=>error.code==="native_provider_refusal"&&error.message==="The model provider declined to answer: it stopped the model's response before it ended, so Trebell kept the conversation as it was and did not compact it. Trying again, or choosing another model, may help.");
  assert.equal(session.messages,kept,"the conversation is kept as it was");
  assert.equal(bodies.length,3);
  await session.close();
}));

// The lane setting is what turns the handling on: the same loop without it reads a stopped response as 2.1.6 did.
test("without the lane setting, the loop reads a stopped response as 2.1.6 did",()=>withRoot(async root=>{
  const {manager}=anthropicManager(root,[refused([runCall("toolu_cut","bash")]),message([{type:"text",text:"Ran it."}],"end_turn")]);
  const ran=[],events=[];
  const result=await runNativeAgentTurn({
    model:"claude-opus-5-5",provider:"anthropic",tools:TOOLS,onEvent:event=>events.push(event),
    messages:[{role:"system",content:SYSTEM},{role:"user",content:"Run bash."}],
    providerTurn:request=>nativeProviderTurn(manager,{...request,provider:"anthropic"}),
    executeTool:async call=>{ran.push(call.id);return {success:true,exitCode:0,stdout:"",stderr:""}},
  });
  assert.equal(result.text,"Ran it.");assert.deepEqual(ran,["toolu_cut"]);
  assert.equal(events.filter(event=>event.name==="native.model.provider_refusal").length,0);
  // The lane options (the thinking replay of 2026-11-09 beside the refusal handling, and the lean control of 2026-12-10): on for
  // Anthropic only.
  assert.deepEqual(nativeProviderLoopOptions("openai"),{providerRefusalRecovery:false,providerThinkingReplay:false});
  assert.deepEqual(nativeProviderLoopOptions("meta"),{providerRefusalRecovery:false,providerThinkingReplay:false});
  assert.deepEqual(nativeProviderLoopOptions("anthropic"),{providerRefusalRecovery:true,providerThinkingReplay:true,turnBudgetCheckpoint:false,taskShapeCheckpoints:false,emptyReplyEndsWorkedTurn:true});
}));

// Where the window shows a turn's error: a Native thread on Anthropic whose responses the provider stopped twice in a row ends failed
// with the plain words, as other turn errors show; the same replies on an OpenAI thread end as 2.1.6 ended them (the stopped
// response's text is the answer).
test("the window shows a turn the provider stopped twice in plain words on Anthropic only",async()=>{
  const runTurn=async provider=>{
    const root=await mkdtemp(join(tmpdir(),"trebell-native-refusal-relay-")),home=join(root,"home"),repo=join(root,"repo");await mkdir(repo,{recursive:true});
    const env={...process.env,TREBELL_HOME:home},state=new TrebellStateStore(env);state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",modelProvider:provider,activeEnvironmentId:null});
    const runtimeManager=new AgentRuntimeManager({state,env}),threadStore=new AgentThreadStore(env);let requests=0;
    const nativeProviderTurn=async request=>{requests++;return {id:"stopped-"+requests,provider:request.provider,model:request.model,text:"Here is how",toolCalls:[],finishReason:"refusal",usage:{inputTokens:5,outputTokens:2,totalTokens:7}}};
    const server=createServer((_req,res)=>{res.writeHead(404);res.end()}),relay=attachAgentRelay(server,{runtimeManager,threadStore,terminals:{},state,contextEngine:new ContextEngine(),nativeProviderTurn,version:"test"});
    await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
    const ws=new WebSocket(`ws://127.0.0.1:${server.address().port}/api/agent/ws`);await new Promise((resolve,reject)=>{ws.once("open",resolve);ws.once("error",reject)});
    let id=0;const pending=new Map(),notifications=[];
    ws.on("message",raw=>{const message=JSON.parse(String(raw));if(message.id!=null&&pending.has(message.id)){const target=pending.get(message.id);pending.delete(message.id);message.error?target.reject(new Error(message.error.message)):target.resolve(message.result);return}if(message.method)notifications.push(message)});
    const request=(method,params)=>new Promise((resolve,reject)=>{const requestId=++id;pending.set(requestId,{resolve,reject});ws.send(JSON.stringify({id:requestId,method,params}))});
    try{
      const thread=(await request("thread/start",{model:"model-a",modelProvider:provider,cwd:repo,projectless:false,permissionProfile:"read-only",dynamicTools:[]})).thread;
      const turn=(await request("turn/start",{threadId:thread.id,model:"model-a",modelProvider:provider,permissionProfile:"read-only",input:[{type:"text",text:"Explain the exploit."}]})).turn;
      for(let waited=0;!notifications.some(message=>message.method==="turn/completed"&&message.params?.turn?.id===turn.id);waited+=20){if(waited>60_000)throw new Error("the turn never ended");await new Promise(resolve=>setTimeout(resolve,20))}
      return {turn:notifications.find(message=>message.method==="turn/completed"&&message.params?.turn?.id===turn.id).params.turn,requests};
    }finally{try{ws.close()}catch{}await relay.close();await new Promise(resolve=>server.close(()=>resolve()));state.close?.();await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100})}
  };
  const anthropic=await runTurn("anthropic");
  assert.equal(anthropic.turn.status,"failed");assert.equal(anthropic.requests,2);
  const words="The model provider declined to answer: it stopped the model's response before it ended twice in a row, so Trebell ended the turn. Rewording the request, or choosing another model, may help.";
  assert.equal(anthropic.turn.error?.message,words);assert.equal(turnFailureText(anthropic.turn),words);
  const openai=await runTurn("openai");
  assert.equal(openai.turn.status,"completed");assert.equal(openai.requests,1);assert.equal(turnFailureText(openai.turn),"");
});
