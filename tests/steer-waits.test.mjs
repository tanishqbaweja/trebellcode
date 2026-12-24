// A message sent into a running turn waits in the timeline until its harness has read it (docs/ui-spec/03-conversation.md CONV-MSG-01,
// docs/ui-spec/15-wire.md WIRE-SHAPE-02): Claude Code says so in its frames, Trebell Native's loop as it hands the message on. A classic
// window gets what it always got, and the stored thread says nothing of it.
import test from "node:test";
import assert from "node:assert/strict";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { until } from "./fixtures/codex-world.mjs";
import { asking, harnessWorld } from "./fixtures/harness-world.mjs";
import { claudeResult } from "./fixtures/scripted-claude-sdk.mjs";

const slow={timeout:60_000},TEXT="And the docs";
const message=(items,text=TEXT)=>items.filter(item=>item.type==="userMessage"&&item.content[0].text===text),frames=window=>window.frames.flatMap(({method,params})=>method==="item/completed"&&message([params.item]).length?[params.item.waits]:[]);

test("CONV-MSG-01, WIRE-SHAPE-02: a message sent into a Claude Code turn waits until Claude Code's frames list it, in every new window and in reads, never in a classic one or in the store",slow,async t=>{
  const read=Promise.withResolvers(),done=Promise.withResolvers();
  const w=await harnessWorld(t,"claude",{turn:async({message:sent,index,emit,call})=>{
    if(sent.priority==="now")return;const say=(id,uuids)=>emit({type:"assistant",uuid:"a-"+id,parent_tool_use_id:null,user_message_uuids:uuids,message:{id,model:"claude-test",content:[{type:"text",text:"Word. "}]}});
    if(index===0){say("m-1",[sent.uuid]);await read.promise;say("m-2",[sent.uuid,call.inputs[1].uuid]);await done.promise}emit(claudeResult(sent));
  }}),window=await w.open(asking([w.kind])),classic=await w.open(null),{threadId,turnId}=await w.send(window,w.draft("m-1",w.project));
  await window.waitFor(frame=>frame.params?.item?.type==="textSegment"||frame.method==="item/agentMessage/delta");
  await w.send(window,w.draft("m-2",{threadId},{text:TEXT,followUp:"steer"}));await until(()=>frames(window).length===1,"the message");assert.deepEqual(frames(window),[true]);
  const list=async from=>{const {data:[turn]}=await from.request("thread/turns/list",{threadId,limit:1,itemsView:"full"});return message(turn.items).map(item=>item.waits)},late=await w.open(asking([w.kind]));
  assert.deepEqual([await list(window),await list(late),await list(classic)],[[true],[true],[undefined]]);assert.equal(message(w.store.get(threadId).turns.at(-1).items)[0].waits,undefined);
  read.resolve();await until(()=>frames(window).length===2,"the message to be read");assert.deepEqual([frames(window),frames(late),await list(late)],[[true,undefined],[undefined],[undefined]]);
  done.resolve();await w.ended(window,turnId);assert.deepEqual([frames(classic),await list(window)],[[undefined],[undefined]]);
  for(const frame of window.frames)assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame).slice(0,600));
});

test("CONV-MSG-01: a Claude Code whose frames do not say what it read, and a turn that ends first, leave no message waiting",slow,async t=>{
  const done=Promise.withResolvers(),w=await harnessWorld(t,"claude",{turn:async({message:sent,index,emit})=>{if(sent.priority==="now")return;if(index===0){emit({type:"assistant",uuid:"a-1",parent_tool_use_id:null,message:{id:"m-1",model:"claude-test",content:[{type:"text",text:"Word."}]}});await done.promise}emit(claudeResult(sent))}});
  const window=await w.open(asking([w.kind])),{threadId,turnId}=await w.send(window,w.draft("m-1",w.project));await window.waitFor(frame=>frame.params?.item?.type==="textSegment"||frame.method==="item/agentMessage/delta");
  await w.send(window,w.draft("m-2",{threadId},{text:TEXT,followUp:"steer"}));await until(()=>frames(window).length===1,"the message");assert.deepEqual(frames(window),[undefined]);done.resolve();await w.ended(window,turnId);assert.deepEqual(frames(window),[undefined]);
});
