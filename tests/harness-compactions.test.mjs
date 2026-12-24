// The compactions a harness makes by itself, as each says them on the real relay (docs/ui-spec/15-wire.md WIRE-COMPACT-01): one item of
// the turn it happened in, with how full the context was before it and after it, and nothing of its summary in the reply.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { harnessWorld } from "./fixtures/harness-world.mjs";
import { claudeResult } from "./fixtures/scripted-claude-sdk.mjs";
import { NativeAgentSession } from "../src/native-agent-session.mjs";
import { knownTimelineItem } from "../src/ui-protocol/index.mjs";

const FULL=164_000,LEFT=21_000,WINDOW=200_000;
async function turnOf(t,kind,script,text="Check parser.js"){
  const w=await harnessWorld(t,kind,script),window=await w.open(),{threadId,turnId}=await w.send(window,w.draft("m-1",w.project,{text})),turn=await w.ended(window,turnId);
  const stored=w.store.get(threadId).turns[0];return {w,window,threadId,turnId,turn,stored,compactions:stored.items.filter(item=>item.type==="contextCompaction"),said:stored.items.filter(item=>item.type==="textSegment").map(item=>item.text.trim())};
}
const shown=compactions=>compactions.map(({status,context})=>[status,context]);

test("WIRE-COMPACT-01 a: a Claude Code turn that compacts by itself holds it with Claude Code's own counts, and one whose compaction failed holds why",async t=>{
  const say=(emit,text,usage)=>emit({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-"+randomUUID(),model:"claude-test",usage,content:[{type:"text",text}]}}),status=(emit,fields)=>emit({type:"system",uuid:randomUUID(),session_id:"s",...fields});
  const {compactions,said,window,stored}=await turnOf(t,"claude",{control:{getContextUsage:()=>({rawMaxTokens:WINDOW})},turn:async({message,emit})=>{
    say(emit,"I read it all.",{input_tokens:FULL,output_tokens:10});await new Promise(resolve=>setTimeout(resolve,20));
    status(emit,{subtype:"status",status:"compacting"});status(emit,{subtype:"status",status:null,compact_result:"success"});status(emit,{subtype:"compact_boundary",compact_metadata:{trigger:"auto",pre_tokens:FULL,post_tokens:LEFT}});
    status(emit,{subtype:"status",status:"compacting"});status(emit,{subtype:"status",status:null,compact_result:"failed",compact_error:"Not enough messages to compact."});say(emit,"Done.",{input_tokens:LEFT,output_tokens:10});emit(claudeResult(message,{result:"Done."}));
  }});
  assert.deepEqual(shown(compactions),[["completed",{before:FULL,after:LEFT,window:WINDOW}],["failed",undefined]]);assert.equal(compactions[1].reason,"Not enough messages to compact.");
  assert.deepEqual(said,["I read it all.","Done."]);assert.ok(compactions.every(item=>knownTimelineItem.safeParse(item).success));
  assert.deepEqual(stored.items.filter(item=>["textSegment","contextCompaction"].includes(item.type)).map(item=>item.type),["textSegment","contextCompaction","contextCompaction","textSegment"]);
  assert.equal(window.frames.filter(frame=>frame.method==="item/started"&&frame.params.item.type==="contextCompaction").length,2,"each shows from its start");
});

test("WIRE-COMPACT-01 a: an OpenCode 1.x turn that compacts by itself holds it, with the readings of the steps around it, the cached part of a prompt among them, and none of the summary in its reply",async t=>{
  const {compactions,said}=await turnOf(t,"opencode",{onPrompt:async({sessionID,emit,part})=>{
    const step=(input,read,more={})=>({type:"step-finish",tokens:{input,output:10,reasoning:0,cache:{read,write:0}},cost:0,...more}),of=(messageID,value)=>emit({type:"message.part.updated",properties:{sessionID,part:{id:"prt_"+randomUUID(),sessionID,messageID,...value}}});
    part({type:"text",text:"I read it all."});part(step(4_000,FULL-4_000));
    emit({type:"message.updated",properties:{sessionID,info:{id:"msg_c1",sessionID,role:"user"}}});of("msg_c1",{type:"compaction",auto:true});
    emit({type:"message.updated",properties:{sessionID,info:{id:"msg_c2",sessionID,role:"assistant",mode:"compaction",summary:true}}});of("msg_c2",{type:"text",text:"## Goal\nThe summary."});of("msg_c2",step(FULL,0));
    emit({type:"session.compacted",properties:{sessionID}});part(step(1_000,LEFT-1_000));await new Promise(resolve=>setTimeout(resolve,100));return "Done.";
  }});
  assert.deepEqual(shown(compactions),[["completed",{before:FULL,after:LEFT,window:WINDOW}]]);assert.doesNotMatch(said.join("\n"),/summary/i);assert.deepEqual(said,["I read it all.","Done."]);
});

test("WIRE-COMPACT-01 a: an OpenCode 2 turn that compacts by itself holds it, with what its last step held, not the whole session's tokens",async t=>{
  const {compactions,said,w,threadId}=await turnOf(t,"opencode",{version:2,onPrompt:async({sessionID,emit,reply})=>{
    const tokens=(input,read=0)=>({input,output:10,reasoning:0,cache:{read,write:0}}),step=(input,read,total)=>{emit({type:"session.step.ended",data:{sessionID,assistantMessageID:"msg_a1",finish:"stop",cost:0,tokens:tokens(input,read)}});emit({type:"session.usage.updated",data:{sessionID,cost:0.1,tokens:tokens(total)}})};
    step(4_000,FULL-4_000,900_000);emit({type:"session.compaction.started",data:{sessionID,reason:"auto",recent:""}});emit({type:"session.compaction.ended",data:{sessionID,reason:"auto",text:"## Goal\nThe summary.",recent:"",cost:0,tokens:tokens(FULL)}});step(1_000,LEFT-1_000,1_100_000);
    emit({type:"session.compaction.started",data:{sessionID,reason:"auto",recent:""}});emit({type:"session.compaction.failed",data:{sessionID,reason:"auto",error:{type:"unknown",message:"The model gave no summary."}}});
    emit({type:"session.text.delta",data:{sessionID,assistantMessageID:"msg_a1",ordinal:0,delta:"Done."}});reply("Done.","msg_a1");emit({type:"session.execution.succeeded",data:{sessionID}});
  }});
  assert.deepEqual(shown(compactions),[["completed",{before:FULL,after:LEFT,window:WINDOW}],["failed",undefined]]);assert.match(compactions[1].reason,/The model gave no summary/);assert.deepEqual(said,["Done."]);
  assert.equal(w.store.get(threadId).tokenUsage.last.inputTokens,LEFT,"the context meter reads the last step too");
});

test("WIRE-COMPACT-01 a: a turn of an agent that speaks the Agent Client Protocol holds the compaction it tells of, and Muse Code's the one Muse made by itself",async t=>{
  const update=value=>({update:value}),reads=used=>update({sessionUpdate:"usage_update",used,size:WINDOW}),compaction=status=>update({sessionUpdate:"compaction_update",compactionId:"c1",status}),say=text=>update({sessionUpdate:"agent_message_chunk",content:{type:"text",text}});
  const cursor=await turnOf(t,"cursor",{prompts:[{steps:[reads(FULL),compaction("in_progress"),compaction("completed"),reads(LEFT),say("Done.")]}]});
  assert.deepEqual(shown(cursor.compactions),[["completed",{before:FULL,after:LEFT,window:WINDOW}]]);
  const muse=await turnOf(t,"muse",{},"This one fills the context");
  assert.deepEqual(shown(muse.compactions),[["completed",{before:943_718,after:104_858,window:1_048_576}]]);
});

test("WIRE-COMPACT-01 b: the person's Compact between two turns is kept with its thread, with Claude Code's own counts, and going back to an earlier turn takes it away",async t=>{
  const {w,window,threadId}=await turnOf(t,"claude",{turn:async({message,emit})=>{
    if(/compact/.test(JSON.stringify(message.message.content)))emit({type:"system",subtype:"compact_boundary",uuid:randomUUID(),compact_metadata:{trigger:"manual",pre_tokens:FULL,post_tokens:LEFT}});
    else emit({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-"+randomUUID(),model:"claude-test",content:[{type:"text",text:"Checked."}]}});
    emit(claudeResult(message));
  }});
  const [turn]=w.store.get(threadId).turns;assert.deepEqual(await window.request("thread/compact/start",{threadId}),{ok:true});
  const {lastCompaction}=w.store.get(threadId).providerMeta;assert.deepEqual([lastCompaction.throughTurnId,lastCompaction.context],[turn.id,{before:FULL,after:LEFT}]);
  assert.deepEqual(window.frames.filter(frame=>frame.method==="thread/compacted").map(frame=>frame.params),[{threadId,compaction:{id:lastCompaction.id,context:{before:FULL,after:LEFT}}}]);
  assert.equal(w.store.get(threadId).turns.length,1,"it is no turn");
  await window.request("thread/revert",{threadId,beforeTurnId:turn.id});assert.equal(w.store.get(threadId).providerMeta.lastCompaction,undefined);
});

test("WIRE-COMPACT-01 a: a Trebell Native turn whose provider shortened the conversation within a request says so once, where it happened",async()=>{
  const told=[];let calls=0;
  const session=new NativeAgentSession({provider:"openai",model:"gpt-6-luna",contextWindow:272_000,tools:[{type:"namespace",name:"trebell_workspace",tools:[{name:"read_file"}]}],executeTool:async()=>({success:true,content:"x"}),
    onUpdate:({update})=>{if(["tool_call","context_compaction"].includes(update.sessionUpdate))told.push([update.sessionUpdate,update.status])},
    providerTurn:async()=>(++calls)<3?{id:"r"+calls,text:"",toolCalls:[{id:"c"+calls,namespace:"trebell_workspace",name:"read_file",arguments:`{"path":"${calls}.txt"}`}],usage:{inputTokens:200_000},...(calls===2?{serverCompaction:true}:{})}:{id:"r3",text:"Done.",toolCalls:[],usage:{inputTokens:20_000}}});
  await session.start({providerSessionId:"native-server-compaction",model:"gpt-6-luna"});await session.prompt([{type:"text",text:"Read them"}],{maxModelTurns:4,maxToolCalls:4});
  assert.deepEqual(told,[["tool_call","in_progress"],["context_compaction","completed"],["tool_call","in_progress"]]);
});
