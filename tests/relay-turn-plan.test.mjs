// A turn's plan (docs/ui-spec/15-wire.md WIRE-PLAN-01): the to-do list a harness keeps while it works is kept with its turn, its last
// revision whole, in the place where the first one came. A window that reads segments gets it live and in every read. A classic window
// gets the frames it always got and never sees the kept plan, and the turn's items stay as they were.
import test from "node:test";
import assert from "node:assert/strict";
import { keptPlanSteps } from "../src/agent-relay.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { harnessWorld } from "./fixtures/harness-world.mjs";
import { acpRelay, scriptedAcp } from "./fixtures/scripted-acp.mjs";
import { claudeResult, scriptedClaudeSdk } from "./fixtures/scripted-claude-sdk.mjs";
import { nextHello, openWindow } from "./fixtures/next-window.mjs";

const say=text=>({update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text}}});
const plan=(...entries)=>({update:{sessionUpdate:"plan",entries:entries.map(([content,status,priority="medium"])=>({content,status,priority}))}});
const run=status=>({update:{sessionUpdate:status==="completed"?"tool_call_update":"tool_call",toolCallId:"tests",kind:"execute",title:"npm test",status,rawInput:{command:"npm test"},rawOutput:{stdout:"ok\n",stderr:""}}});
const plansOf=window=>window.frames.filter(frame=>frame.method==="trebell/turn/plan").map(frame=>frame.params);

for(const kind of ["cursor","grok","antigravity"])test(`WIRE-PLAN-01: a ${kind} plan shows live in its place, is replaced whole, and is there for a window that opens the thread during or after the turn`,{timeout:60_000},async t=>{
  const world=await harnessWorld(t,kind,{prompts:[{steps:[say("Reading the parser."),plan(["Fix the offsets","in_progress","high"],["Run the tests","pending"]),run("in_progress"),{waitForRelease:true},
    run("completed"),plan(["Fix the offsets","completed","high"],["Run the tests","completed"]),say("Both are done.")]}]});
  const window=await world.open(),classic=await world.open(null),first=await world.send(window,world.draft("one",world.project)),{threadId,turnId}=first;assert.equal(first.state,"done",JSON.stringify(first));
  const {params:{plan:live}}=await window.waitFor(frame=>frame.method==="trebell/turn/plan");
  await window.waitFor(frame=>frame.method==="item/started"&&frame.params.item.id==="tests");
  const intro=window.frames.find(frame=>frame.method==="item/started"&&frame.params.item.type==="textSegment").params.item.id;
  assert.deepEqual(live.steps,[{text:"Fix the offsets",status:"inProgress",priority:"high"},{text:"Run the tests",status:"pending",priority:"medium"}]);
  assert.equal(live.afterItemId,intro,"it came after the text before it");assert.equal(live.startedAtMs,live.updatedAtMs);
  const later=await world.open(),opened=await later.request("trebell/thread/view",{threadId});
  assert.deepEqual(opened.liveTurn.plan,live);assert.deepEqual(opened.liveTurn.items.map(item=>item.id).slice(-2),[intro,"tests"]);
  await world.release(threadId);const ended=await world.ended(window,turnId);
  const [,last]=plansOf(window).map(entry=>entry.plan);assert.equal(plansOf(window).length,2);
  assert.deepEqual(last.steps.map(step=>step.status),["completed","completed"]);
  assert.deepEqual([last.afterItemId,last.startedAtMs],[intro,live.startedAtMs]);assert.ok(last.updatedAtMs>=live.updatedAtMs);
  assert.deepEqual(ended.plan,last);
  const page=(await later.request("thread/turns/list",{threadId})).data[0];assert.deepEqual(page.plan,last);
  for(const frame of [...window.frames,...later.frames])assert.deepEqual(frameIssues(frame,{from:"server"}),[],frame.method);
  // The classic window: the frames it always got, and no trace of the kept plan in any read or in the turn's end.
  const old=classic.frames.filter(frame=>frame.method==="turn/plan/updated").map(frame=>frame.params);
  assert.deepEqual(old,[["inProgress","pending"],["completed","completed"]].map(([a,b])=>({threadId,turnId,planId:null,plan:[{step:"Fix the offsets",status:a,priority:"high"},{step:"Run the tests",status:b,priority:"medium"}]})));
  assert.deepEqual(plansOf(classic),[]);
  const done=classic.frames.find(frame=>frame.method==="turn/completed").params.turn;
  for(const turn of [done,(await classic.request("thread/turns/list",{threadId})).data[0],(await classic.request("thread/read",{threadId,includeTurns:true})).thread.turns[0]]){
    assert.equal(Object.hasOwn(turn,"plan"),false);assert.deepEqual(turn.items.map(item=>item.type).filter(type=>type==="plan"),[]);
  }
  assert.deepEqual(world.store.get(threadId).turns[0].plan,last,"kept with the turn, so a restart of Trebell loses none of it");
});

test("WIRE-PLAN-01: a Claude Code to-do list is its turn's plan and no step of it, each turn keeps its own, and one emptied shows no steps",{timeout:60_000},async t=>{
  const fx=await scriptedAcp(t,{prompts:[]}),todo=(emit,id,todos)=>emit({type:"assistant",uuid:"m-"+id,parent_tool_use_id:null,message:{id:"msg-"+id,model:"claude-test",content:[{type:"tool_use",id,name:"TodoWrite",input:{todos}}]}});
  const lists=[[["Read parser.js","in_progress"],["Fix it","pending"]],[]];
  const {sdk}=scriptedClaudeSdk({turn:async({message,index,emit})=>{
    if(index===1)todo(emit,"kept",[{content:"Now the docs",status:"in_progress",activeForm:"Doing the docs"}]);
    todo(emit,"list-"+index,lists[index].map(([content,status])=>({content,status,activeForm:content})));
    emit({type:"assistant",uuid:"a-"+index,parent_tool_use_id:null,message:{id:"answer-"+index,model:"claude-test",content:[{type:"text",text:"Noted."}]}});emit(claudeResult(message));
  }});
  const relay=await acpRelay(t,"claude",fx,{claudeSdk:sdk,harnessTextSegments:["claude"]}),window=await openWindow(relay.url,nextHello());t.after(()=>window.close());
  const {thread}=await relay.rpc("thread/start",{cwd:fx.root,permissionProfile:"supervised"}),threadId=thread.id;
  const turns=[];
  for(const text of ["Fix the parser","And the docs"]){
    const {turn}=await relay.rpc("turn/start",{threadId,input:[{type:"text",text}]});turns.push((await window.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.id===turn.id)).params.turn);
  }
  assert.deepEqual(turns[0].plan.steps,[{text:"Read parser.js",status:"inProgress"},{text:"Fix it",status:"pending"}].map(step=>({...step,...(turns[0].plan.steps[0].priority?{priority:"medium"}:{})})));
  assert.deepEqual(turns[1].plan.steps,[],"the last word on it was an empty list");
  assert.deepEqual(plansOf(window).map(entry=>[entry.turnId,entry.plan.steps.length]),[[turns[0].id,2],[turns[1].id,1],[turns[1].id,0]]);
  for(const turn of turns)assert.deepEqual(turn.items.map(item=>item.type).filter(type=>!["userMessage","textSegment"].includes(type)),[]);
});

test("WIRE-PLAN-01: a Muse Code to-do list belongs to the turn that keeps it",{timeout:60_000},async t=>{
  const world=await harnessWorld(t,"muse"),window=await world.open();
  const first=await world.send(window,world.draft("one",world.project,{text:"Please spawn subagent"}));assert.equal(first.state,"done",JSON.stringify(first));
  const turn=await world.ended(window,first.turnId);
  assert.deepEqual(turn.plan.steps.map(step=>[step.text,step.status]),[["Spawn the greeter","completed"],["Read its result","completed"]]);
  assert.deepEqual([...new Set(plansOf(window).map(entry=>entry.turnId))],[first.turnId]);
});

test("WIRE-PLAN-01: a kept plan is bounded, holds no secret and no blank step, and a store read back gives it whole",async t=>{
  const steps=keptPlanSteps([{step:"Use sk-ant-api03-"+"a".repeat(90),status:"completed"},{step:"  ",status:"pending"},{step:"x".repeat(9000),status:"strange",priority:"urgent"},{step:"# Plan",status:"pending",format:"markdown"},
    ...Array.from({length:300},(_,at)=>({step:"Step "+at,status:"pending",priority:null}))]);
  assert.equal(steps[0].text.includes("a".repeat(90)),false);assert.deepEqual([steps[1].text.length,steps[1].status,Object.hasOwn(steps[1],"priority")],[4000,"pending",false]);
  assert.deepEqual(steps[2],{text:"# Plan",status:"pending",format:"markdown"});assert.equal(steps.length,199);
  const world=await harnessWorld(t,"cursor",{prompts:[{steps:[plan(["Only this","pending"])]}]}),window=await world.open(),end=await world.send(window,world.draft("one",world.project));await world.ended(window,end.turnId);
  const reopened=new AgentThreadStore({...process.env,TREBELL_HOME:world.root+"/home"});
  try{assert.deepEqual(reopened.get(end.threadId).turns[0].plan?.steps.map(step=>step.text),["Only this"]);assert.equal(reopened.get(end.threadId).turns[0].plan.afterItemId,"user-"+end.turnId)}finally{reopened.close()}
});
