// The plan a harness proposes, on the real relay with the harness's stand-in (docs/ui-spec/15-wire.md WIRE-SEGMENT-01): a stretch of the
// reply of its own that says it is a plan, live and stored, whatever the harness says before and after it, and the merged reply a classic
// window reads as it was.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { harnessWorld } from "./fixtures/harness-world.mjs";
import { claudeResult } from "./fixtures/scripted-claude-sdk.mjs";
import { frameIssues, knownTimelineItem } from "../src/ui-protocol/index.mjs";

const PLAN="# Count from zero\n\n1. Change parser.js\n2. Add a test";
const say=text=>({update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text}}}),ask=(method,params)=>({request:{method,params}});
const PROPOSES={
  cursor:{prompts:[{steps:[say("I read the parser."),ask("cursor/create_plan",{toolCallId:"plan-1",name:"Offsets",plan:PLAN}),say("Tell me what to change.")]}]},
  grok:{prompts:[{steps:[say("I read the parser."),ask("_x.ai/exit_plan_mode",{planContent:PLAN}),say("Tell me what to change.")]}]},
  claude:{turn:async({message,emit,options})=>{
    emit({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-1",content:[{type:"text",text:"I read the parser."}]}});
    // Claude Code asks about a tool once its words before the call have gone out.
    await new Promise(resolve=>setTimeout(resolve,20));
    const {interrupt}=await options.canUseTool("ExitPlanMode",{plan:PLAN},{toolUseID:"plan-1"});assert.equal(interrupt,true);
    emit({...claudeResult(message),subtype:"error_during_execution",is_error:true,terminal_reason:"aborted_tools",result:undefined,errors:["[Request interrupted by user for tool use]"]});
  }},
};
async function turnOf(t,kind,script){
  const w=await harnessWorld(t,kind,script),window=await w.open(),{threadId,turnId}=await w.send(window,w.draft("m-1",w.project,{text:"Plan the fix"}));
  await w.ended(window,turnId);const stored=w.store.get(threadId).turns[0];
  return {w,window,threadId,turnId,stored,said:stored.items.filter(item=>item.type==="textSegment"),reply:stored.items.find(item=>item.id===`assistant-${turnId}`)};
}

for(const kind of Object.keys(PROPOSES))test(`WIRE-SEGMENT-01 f: a plan ${kind} proposes is a stretch of its own that says so, from its start to its record`,async t=>{
  const {window,threadId,turnId,said,reply}=await turnOf(t,kind,PROPOSES[kind]),after=kind==="claude"?[]:["Tell me what to change."];
  assert.deepEqual(said.map(({text,plan})=>[text.trim(),plan]),[["I read the parser.",undefined],[PLAN,true],...after.map(text=>[text,undefined])]);
  assert.ok(said.every(item=>knownTimelineItem.safeParse(item).success));
  for(const {text,reply:{itemId,offset}} of said){assert.equal(itemId,reply.id);assert.equal(reply.text.slice(offset,offset+text.length),text)}
  const plan=said[1],frames=window.frames.filter(({params})=>params?.turnId===turnId&&(params.itemId??params.item?.id)===plan.id);
  assert.equal(frames[0].method,"item/started");assert.equal(frames[0].params.item.plan,true);assert.equal(frames.at(-1).params.item.plan,true);
  assert.equal(frames.filter(frame=>frame.method==="item/agentMessage/delta").map(frame=>frame.params.delta).join(""),plan.text);
  for(const frame of window.frames)assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame).slice(0,400));
  const read=(await window.request("thread/turns/list",{threadId,limit:1,sortDirection:"desc",itemsView:"full"})).data[0].items.filter(item=>item.type==="textSegment");
  assert.deepEqual(read.map(item=>item.plan),said.map(item=>item.plan));
});

test("WIRE-SEGMENT-01 f: Trebell's words for a plan Grok Build left unwritten are no plan",async t=>{
  const {said}=await turnOf(t,"grok",{prompts:[{steps:[ask("x.ai/exit_plan_mode",{planContent:"  "})]}]});
  assert.equal(said.length,1);assert.match(said[0].text,/No plan from Grok Build/);assert.equal(said[0].plan,undefined);
});

test("WIRE-SEGMENT-01 f: a plan still open is one to a window that joins the turn, and in the record a restart reads",async t=>{
  const w=await harnessWorld(t,"cursor",{prompts:[{steps:[ask("cursor/create_plan",{toolCallId:"plan-1",name:"Offsets",plan:PLAN}),{waitForRelease:true}]}]}),window=await w.open(),{threadId}=await w.send(window,w.draft("m-1",w.project,{text:"Plan the fix"}));
  await window.waitFor(frame=>frame.method==="item/started"&&frame.params.item.plan===true);
  const joined=await w.open(),{liveTurn}=await joined.request("thread/resume",{threadId,excludeTurns:true}),open=liveTurn.items.find(item=>item.type==="textSegment");
  assert.equal(open.plan,true);assert.equal(open.phase,null);assert.equal(open.text.trim(),PLAN);
  let record=null;for(let tries=0;tries<400&&!record?.items;tries++){record=w.store.liveTurn(threadId);if(!record?.items)await new Promise(resolve=>setTimeout(resolve,25))}
  assert.equal(record.items.find(item=>item.type==="textSegment").plan,true);
  await w.release(threadId);
});
