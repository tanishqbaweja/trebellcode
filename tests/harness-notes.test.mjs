// What an agent says about itself (docs/ui-spec/03-conversation.md CONV-NOTICE-01): the notes of the agents that speak the Agent Client
// Protocol, and Trebell Native's own word on a speed the provider did not use. Neither is part of the reply.
import test from "node:test";
import assert from "node:assert/strict";
import { acpRelay, acpSession, scriptedAcp } from "./fixtures/scripted-acp.mjs";
import { timelineItem } from "../src/timeline-items.mjs";
import { NativeAgentSession } from "../src/native-agent-session.mjs";

const note=(title,more={})=>({sessionUpdate:"notice",severity:"info",title,...more}),say=text=>({update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text}}});
const read={update:{sessionUpdate:"tool_call",toolCallId:"r1",title:"Read parser.js",kind:"read",status:"completed"}};
const steps=updates=>updates.filter(update=>["tool_call","agent_message_chunk"].includes(update.sessionUpdate)).map(update=>update.content?.text??update.title);

test("CONV-NOTICE-01 h: Trebell asks an agent for its notes in the protocol's own way, and one that comes as the session starts, twice, waits for the first turn and shows once",async t=>{
  const fx=await scriptedAcp(t,{sessionUpdates:[note("Skipped the skill \"deploy\"",{description:"Its file has no name.",severity:"warning"})],prompts:[{steps:[say("Done.")]},{steps:[say("Again.")]}]});
  const {session,updates}=acpSession(t,fx,{runtime:"grok"});await session.start();
  assert.deepEqual((await fx.log()).find(entry=>entry.method==="initialize").params.clientCapabilities.session,{compaction:{},notices:{},tokenUsage:{}});
  assert.deepEqual(steps(updates),[],"no turn yet");
  for(const text of ["one","two"])await session.prompt([{type:"text",text}]);
  assert.deepEqual(steps(updates),["Skipped the skill \"deploy\". Its file has no name.","Done.","Again."]);
  const shown=updates.find(update=>update.sessionUpdate==="tool_call");
  assert.deepEqual(timelineItem({type:"dynamicToolCall",namespace:"agent",id:shown.toolCallId,tool:shown.title,status:"completed",rawOutput:shown.rawOutput}),{type:"notice",id:shown.toolCallId,title:shown.title,tone:"warning"});
});

test("CONV-NOTICE-01 h: a note in the middle of a reply comes after those words, one between two steps where it came, and the same one twice in a turn once",async t=>{
  const fx=await scriptedAcp(t,{prompts:[{steps:[say("I read "),{update:note("The index is out of date.")},say("the parser."),read,{update:note("The index is out of date.")},{update:note("Memory is full.",{description:null})},say("Both agree."),{update:note("  ")},{update:note("Saved what I learned.")}]}]});
  const {session,updates}=acpSession(t,fx,{runtime:"grok"});await session.start();await session.prompt([{type:"text",text:"Go"}]);
  assert.deepEqual(steps(updates),["I read ","the parser.","The index is out of date.","Read parser.js","Memory is full.","Both agree.","Saved what I learned."]);
});

test("CONV-NOTICE-01 h: a note is stored in its turn, and the reply holds none of it",async t=>{
  const fx=await scriptedAcp(t,{prompts:[{steps:[say("I read it."),{update:note("Memory is full.")},read,say("Done.")]}]}),{rpc,next,threadStore}=await acpRelay(t,"grok",fx);
  const {thread}=await rpc("thread/start",{cwd:fx.root,runtime:"grok"}),ended=next(message=>message.method==="turn/completed");
  await rpc("turn/start",{threadId:thread.id,input:[{type:"text",text:"Go"}]});await ended;
  const {items}=threadStore.get(thread.id).turns[0];
  assert.ok(items.map(timelineItem).some(item=>item.type==="notice"&&item.title==="Memory is full."));
  assert.doesNotMatch(items.filter(item=>item.type==="agentMessage").map(item=>item.text).join("\n"),/Memory/);
});

test("CONV-NOTICE-01: a Trebell Native turn that the provider ran at normal speed though Fast was picked says so once, and one it ran fast, or whose speed it does not name, says nothing",async()=>{
  const said=[];let tier="default";
  const session=new NativeAgentSession({provider:"openai",model:"gpt-6",serviceTier:"fast",tools:[],executeTool:async()=>"",onUpdate:({update})=>{if(update.sessionUpdate==="tool_call")said.push([update.toolCallId.split(":")[0],update.title])},providerTurn:async()=>({id:"r",provider:"openai",model:"gpt-6",text:"Done.",toolCalls:[],finishReason:"stop",status:"completed",serviceTier:tier,usage:{inputTokens:10,outputTokens:2,totalTokens:12}})});
  await session.start();
  const turn=async next=>{tier=next;said.length=0;await session.prompt([{type:"text",text:"Go"}]);return [...said]};
  assert.deepEqual(await turn(null),[]);
  assert.deepEqual(await turn("default"),[["harness-notice","This ran at normal speed, not Fast."]]);
  assert.deepEqual(await turn("default"),[],"it goes on so");
  assert.deepEqual(await turn("fast"),[]);
  assert.deepEqual(await turn("default"),[["harness-notice","This ran at normal speed, not Fast."]]);
  session.setServiceTier(null);assert.deepEqual(await turn("default"),[]);
});
