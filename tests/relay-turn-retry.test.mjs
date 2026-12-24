// A request a harness sends again by itself (docs/ui-spec/15-wire.md WIRE-RETRY-01): kept with its turn while it waits and once it ended,
// for the windows that read segments. A classic window gets the error frame it always got, and no trace of what the turn keeps.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { harnessWorld } from "./fixtures/harness-world.mjs";
import { claudeResult } from "./fixtures/scripted-claude-sdk.mjs";

const text=(emit,sessionID,words,id="msg_a1")=>{emit({type:"session.text.started",data:{sessionID,assistantMessageID:id,ordinal:0}});emit({type:"session.text.delta",data:{sessionID,assistantMessageID:id,ordinal:0,delta:words}})};
const retry=(emit,sessionID,attempt,message,waitMs)=>{const created=Date.now();emit({type:"session.retry.scheduled",created,data:{sessionID,assistantMessageID:"msg_a1",attempt,at:created+waitMs,error:{type:"provider.rate-limit",message}}});return created+waitMs};
const retriesOf=window=>window.frames.filter(frame=>frame.method==="trebell/turn/retry").map(frame=>frame.params);
const gates=(...names)=>Object.fromEntries(names.map(name=>[name,Promise.withResolvers()]));
const send=async(world,window,id="one")=>{const end=await world.send(window,world.draft(id,world.project));assert.equal(end.state,"done",JSON.stringify(end));return end};

test("WIRE-RETRY-01: a retry says why and when, changes while the same request waits, ends recovered as the harness goes on, and one after that is another, in its own place, in every read",{timeout:60_000},async t=>{
  const {again,answer,late,end}=gates("again","answer","late","end"),at=[];
  const world=await harnessWorld(t,"opencode",{version:2,onPrompt:async({sessionID,emit,reply})=>{
    const tool=(type,data)=>emit({type:`session.tool.${type}`,data:{sessionID,assistantMessageID:"msg_a1",id:"call_1",...data}});
    at.push(retry(emit,sessionID,2,"429 Too Many Requests",30_000));await again.promise;at.push(retry(emit,sessionID,3,"429 Too Many Requests",60_000));
    await answer.promise;text(emit,sessionID,"Reading.");tool("input.started",{name:"bash"});tool("called",{input:{command:"npm test"},executed:false});tool("success",{content:[{type:"text",text:"ok"}],executed:true});
    await late.promise;retry(emit,sessionID,2,"503 Service Unavailable",20_000);
    await end.promise;reply("Done.","msg_a2");text(emit,sessionID,"Done.","msg_a2");emit({type:"session.execution.succeeded",data:{sessionID}});
  }});
  const window=await world.open(),classic=await world.open(null),{threadId,turnId}=await send(world,window);
  const [{retry:first}]=(await window.waitFor(()=>retriesOf(window).length===1)&&retriesOf(window));
  assert.deepEqual({...first,startedAtMs:0,updatedAtMs:0},{id:"retry-1",message:"429 Too Many Requests. OpenCode sends the request to opencode/big-pickle again in 30 s, as retry 1.",state:"running",afterItemId:`user-${turnId}`,startedAtMs:0,updatedAtMs:0,retryAtMs:at[0]});
  const meanwhile=await world.open(),opened=await meanwhile.request("trebell/thread/view",{threadId});assert.deepEqual(opened.liveTurn.retries,[first]);
  again.resolve();await window.waitFor(()=>retriesOf(window).length===2);const {retry:second}=retriesOf(window)[1];
  assert.deepEqual([second.id,second.state,second.startedAtMs,second.afterItemId,second.retryAtMs],["retry-1","running",first.startedAtMs,first.afterItemId,at[1]]);assert.match(second.message,/as retry 2\.$/);
  answer.resolve();await window.waitFor(()=>retriesOf(window).length===3);const {retry:recovered}=retriesOf(window)[2];
  assert.deepEqual(recovered,{...second,state:"recovered",updatedAtMs:recovered.updatedAtMs,retryAtMs:null});
  await window.waitFor(frame=>frame.method==="item/completed"&&frame.params.item.id==="call_1");
  late.resolve();await window.waitFor(()=>retriesOf(window).length===4);assert.deepEqual([retriesOf(window)[3].retry.id,retriesOf(window)[3].retry.afterItemId,retriesOf(window)[3].retry.state],["retry-2","call_1","running"]);
  end.resolve();const turn=await world.ended(window,turnId);assert.equal(turn.status,"completed");
  assert.deepEqual(turn.retries.map(entry=>[entry.id,entry.state,entry.retryAtMs]),[["retry-1","recovered",null],["retry-2","recovered",null]]);
  assert.deepEqual((await meanwhile.request("thread/turns/list",{threadId})).data[0].retries,turn.retries);assert.deepEqual(world.store.get(threadId).turns[0].retries,turn.retries,"kept with the turn, so a restart of Trebell loses none");
  for(const frame of [...window.frames,...meanwhile.frames])assert.deepEqual(frameIssues(frame,{from:"server"}),[],frame.method);
  // The classic window: its retry row's frames, and nothing else of them anywhere.
  assert.deepEqual(retriesOf(classic),[]);assert.equal(classic.frames.filter(frame=>frame.method==="error"&&frame.params.willRetry===true).length,3);
  for(const read of [classic.frames.find(frame=>frame.method==="turn/completed").params.turn,(await classic.request("thread/turns/list",{threadId})).data[0],(await classic.request("thread/read",{threadId,includeTurns:true})).thread.turns[0]])assert.equal(Object.hasOwn(read,"retries"),false);
});

test("WIRE-RETRY-01: a turn stopped or failed while its harness waits to send the request again leaves the retry stopped, and no retry keeps a secret",{timeout:60_000},async t=>{
  const fail=Promise.withResolvers(),secret="sk-ant-api03-"+"b".repeat(90);let turns=0;
  const world=await harnessWorld(t,"opencode",{version:2,onPrompt:async({sessionID,emit})=>{
    retry(emit,sessionID,2,`429 Too Many Requests for ${secret}`,30_000);if(++turns===1)return;
    await fail.promise;emit({type:"session.execution.failed",data:{sessionID,error:{type:"provider.unknown",message:"The provider gave up."}}});
  }});
  const window=await world.open(),{threadId,turnId}=await send(world,window);
  await window.waitFor(()=>retriesOf(window).length===1);await window.request("turn/interrupt",{threadId,turnId});
  const stopped=await world.ended(window,turnId);assert.deepEqual([stopped.status,stopped.retries.map(entry=>entry.state)],["cancelled",["stopped"]]);
  const second=await world.send(window,world.draft("two",{threadId},{text:"Again."}));await window.waitFor(()=>retriesOf(window).filter(entry=>entry.turnId===second.turnId).length===1);
  fail.resolve();const failed=await world.ended(window,second.turnId);assert.deepEqual([failed.status,failed.retries.map(entry=>[entry.id,entry.state])],["failed",[["retry-1","stopped"]]]);
  assert.match(stopped.retries[0].message,/^429 Too Many Requests for /);assert.equal(JSON.stringify([...window.frames,world.store.get(threadId)]).includes(secret),false);
});

test("WIRE-RETRY-01: Claude Code's retry goes again after the delay it names",{timeout:60_000},async t=>{
  const go=Promise.withResolvers();
  const world=await harnessWorld(t,"claude",{turn:async({message,emit})=>{
    emit({type:"system",subtype:"api_retry",session_id:"s",uuid:randomUUID(),attempt:1,max_retries:10,retry_delay_ms:5000,error:"overloaded",error_status:529,no_response:null});
    await go.promise;emit({type:"assistant",uuid:"a",parent_tool_use_id:null,message:{id:"m",model:"claude-test",content:[{type:"text",text:"Here."}]}});emit(claudeResult(message));
  }});
  const before=Date.now(),window=await world.open(),{turnId}=await send(world,window);await window.waitFor(()=>retriesOf(window).length===1);
  const [{retry:kept}]=retriesOf(window);assert.match(kept.message,/HTTP 529/);assert.ok(kept.retryAtMs>=before+5000&&kept.retryAtMs<=Date.now()+5000);
  go.resolve();const turn=await world.ended(window,turnId);assert.deepEqual(turn.retries.map(entry=>entry.state),["recovered"]);
});
