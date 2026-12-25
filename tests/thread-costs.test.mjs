// What a turn and its thread came to, beside their tokens (docs/ui-spec/15-wire.md WIRE-USAGE-01, 10-usage.md USAGE-COUNT-01, S3-79): worked out by
// the server for every harness, for the windows that take phases alone.
import test from "node:test";
import assert from "node:assert/strict";
import { createThreadCosts } from "../src/thread-costs.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { codexWorld, until } from "./fixtures/codex-world.mjs";
import { harnessWorld } from "./fixtures/harness-world.mjs";
import { answered, nativeTurns, readParser, untilStopped, used } from "./fixtures/native-turns.mjs";
import { nextHello } from "./fixtures/next-window.mjs";

const LONG={timeout:60_000},near=(actual,expected,label)=>assert.ok(Math.abs(actual-expected)<1e-12,`${label}: ${actual} is not ${expected}`);
const costsOf=(window,threadId)=>window.frames.filter(frame=>["thread/tokenUsage/updated","trebell/thread/cost"].includes(frame.method)&&frame.params.threadId===threadId).map(frame=>frame.params.cost);
const clean=window=>{for(const frame of window.frames)assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame).slice(0,600))};
// GPT-6 Luna is $0.10 for a million tokens of new input and $0.50 of output.
const luna=(input,output)=>(input*.1+output*.5)/1e6,LUNA={runtime:"native",provider:"openai",id:"gpt-6-luna",inputPrice:1,outputPrice:10,cacheReadPrice:null,cacheWritePrice:null};

test("USAGE-COUNT-01 i, COMPOSER-CONTEXT-01 e, S3-79: a Trebell Native turn and its thread come to more with each model call, for windows with phases alone, and the answer that opens the thread says the same",LONG,async t=>{
  const w=await nativeTurns(t),window=await w.open(),classic=await w.open(null),timeline=await w.open({...nextHello(),accepts:["timeline"]});
  const first=await w.start(window,[()=>answered("",used(1_000_000,100_000),{toolCalls:[readParser("r1")]}),()=>answered("Done.",used(500_000,0))]);await first.ended;
  // Both calls had a prompt longer than 272,000 tokens, which cost twice as much, and output half as much again.
  const costs=costsOf(window,first.threadId);assert.deepEqual(costs.map(cost=>Object.keys(cost)),costs.map(()=>["turn","thread"]));
  near(costs[0].turn.amount,.2+.075,"after the first call");near(costs.at(-1).turn.amount,.3+.075,"after both");assert.deepEqual(costs.at(-1).thread,{...costs.at(-1).turn,noPrice:0});assert.equal(costs.at(-1).turn.about,true);
  const second=await w.start(window,[()=>answered("Again.",used(1000,100))],{threadId:first.threadId});await second.ended;const last=costsOf(window,first.threadId).at(-1);
  near(last.turn.amount,luna(1000,100),"the second turn");near(last.thread.amount,.375+luna(1000,100),"the thread");
  const opened=async from=>(await from.request("thread/resume",{threadId:first.threadId})).thread;assert.deepEqual((await opened(window)).cost,last);
  for(const other of [classic,timeline])assert.equal("cost" in await opened(other),false);
  for(const other of [classic,timeline])assert.ok(other.frames.every(frame=>frame.method!=="trebell/thread/cost"&&!("cost" in (frame.params??{}))));clean(window);
});

test("P-314, S3-79: a price saved or taken back changes what an open thread came to at once, past turns and the running one alike, and cleared records leave nothing",LONG,async t=>{
  const w=await nativeTurns(t),window=await w.open(),first=await w.start(window,[()=>answered("Done.",used(1000,100))]);await first.ended;
  const running=await w.start(window,[()=>answered("",used(2000,0),{toolCalls:[readParser("r1")]}),untilStopped],{threadId:first.threadId});await until(()=>w.left()===0,"its second call");
  near(costsOf(window,first.threadId).at(-1).thread.amount,luna(3000,100),"at the public price");
  const saved=async patch=>{const before=costsOf(window,first.threadId).length;w.state.updateSettings(patch);w.relay.costsChanged();await until(()=>costsOf(window,first.threadId).length>before,"the new cost");return costsOf(window,first.threadId).at(-1)};
  const mine=await saved({customModels:[LUNA]});near(mine.turn.amount,.002,"the running turn");near(mine.thread.amount,.003+.001,"the thread");
  near((await saved({customModels:[]})).thread.amount,luna(3000,100),"taken back");
  const frames=costsOf(window,first.threadId).length;w.relay.costsChanged();await window.request("thread/resume",{threadId:first.threadId});assert.equal(costsOf(window,first.threadId).length,frames,"nothing is said where nothing changed");
  await window.request("turn/interrupt",{threadId:first.threadId,turnId:running.turnId});await running.ended;w.state.clearUsage();w.relay.costsChanged();
  await until(()=>costsOf(window,first.threadId).at(-1)===null,"no cost");assert.equal("cost" in (await window.request("thread/resume",{threadId:first.threadId})).thread,false);clean(window);
});

test("USAGE-COUNT-01 h, S3-79: a cost its harness named is not about, a turn without a price leaves the thread at least what the others came to, and a turn whose tokens come with its answer has its cost as it ends",LONG,async t=>{
  const say=text=>({update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text}}}),number=(used,cost)=>({update:{sessionUpdate:"usage_update",used,size:200_000,...(cost?{cost:{amount:cost,currency:"USD"}}:{})}});
  const w=await harnessWorld(t,"cursor",{prompts:[{steps:[number(12_000,.04),say("Checked.")]},{steps:[number(15_000),say("Checked.")]}]}),window=await w.open(),first=await w.send(window,w.draft("one",w.project));await w.ended(window,first.turnId);
  assert.deepEqual(costsOf(window,first.threadId).at(-1),{turn:{amount:.04,about:false},thread:{amount:.04,about:false,noPrice:0}});
  const second=await w.send(window,w.draft("two",{threadId:first.threadId}));await w.ended(window,second.turnId);
  assert.deepEqual(costsOf(window,first.threadId).at(-1),{turn:{amount:null,about:false},thread:{amount:.04,about:false,noPrice:1}});clean(window);
  const grok=await harnessWorld(t,"grok",{prompts:[{steps:[say("Checked.")],result:{_meta:{usage:{inputTokens:1_000_000,outputTokens:0}}}}]}),other=await grok.open(),turn=await grok.send(other,grok.draft("one",grok.project));await grok.ended(other,turn.turnId);
  assert.deepEqual(costsOf(other,turn.threadId),[{turn:{amount:2,about:true},thread:{amount:2,about:true,noPrice:0}}]);assert.equal(other.frames.some(frame=>frame.method==="thread/tokenUsage/updated"),false);
  assert.equal((await other.request("trebell/thread/view",{threadId:turn.threadId})).thread.cost.turn.amount,2);clean(other);
});

test("S3-79: a Codex thread's turns come to what their tokens cost at the public price, beside each word of Codex on them and as the thread opens",LONG,async t=>{
  const w=await codexWorld(cleanup=>t.after(cleanup),{models:[["gpt-5.6-sol",["low"],"low"]],steps:[{usage:100_000},{usage:100_000},{say:"Done.",phase:"final_answer"}]}),window=await w.open(),{threadId,turnId}=await w.send(window,w.draft("m1",w.project,{model:"gpt-5.6-sol"}));await w.ended(window,turnId);
  const costs=costsOf(window,threadId);near(costs.at(-1).turn.amount,1,"$5 for a million");near(costs.at(-1).thread.amount,1,"the thread");assert.deepEqual((await window.request("trebell/thread/view",{threadId})).thread.cost,costs.at(-1));
  // A price saved through Settings reaches it too.
  await w.api("/api/settings",{customModels:[{runtime:"codex",provider:null,id:"gpt-5.6-sol",inputPrice:10,outputPrice:10}]});await until(()=>costsOf(window,threadId).at(-1).thread.amount===2,"the person's price");
  // Records that go with age go from what the thread came to at once as well.
  const records=new TrebellStateStore(w.env);try{records.recordUsage({runtime:"codex",provider:"codex-default",model:"gpt-5.6-sol",threadId,turnId:"long-ago",at:Date.now()-100*86_400_000,usage:{totalTokens:100_000,inputTokens:100_000}})}finally{records.close()}
  await w.api("/api/settings",{customModels:[{runtime:"codex",provider:null,id:"gpt-5.6-sol",inputPrice:20,outputPrice:10}]});await until(()=>costsOf(window,threadId).at(-1).thread.amount===6,"the older turn");await w.api("/api/settings",{usageKeepDays:90});await until(()=>costsOf(window,threadId).at(-1).thread.amount===4,"without it");
  await fetch(w.url()+"/api/usage",{method:"DELETE"});await until(()=>costsOf(window,threadId).at(-1)===null,"cleared");clean(window);
});

test("USAGE-COUNT-01, S3-79: a thread is the sum of its turns by their models with its compactions, the last turn stands alone, and a turn that ran before a restart counts whole",()=>{
  const row=(record,turn,more={})=>({record_id:record,part:0,at:1,kind:"turn",runtime:"claude",provider:null,model:"claude-opus-5-5",turn_id:turn,speed:null,over_tokens:0,split:1,new_input:0,storing:0,stored:0,output:0,cost_usd:null,...more});
  let rows=[row("a","t1",{cost_usd:.5,at:5}),row("a:haiku","t1",{model:"claude-haiku-5-5",cost_usd:.25,at:5}),row("b","t2",{runtime:"native",provider:"hcnsec",model:"glm-5.3",new_input:10,at:9}),row("c","compaction:1",{kind:"compaction",runtime:"native",provider:"openai",model:"gpt-6-luna",new_input:1_000_000,at:12})],version=0;
  const told=[],prices={own:[],countAs:[]},costs=createThreadCosts({parts:()=>rows,version:()=>version,prices:()=>prices,tell:(...of)=>told.push(of)});
  assert.deepEqual(costs.of("th"),{turn:{amount:null,about:false},thread:{amount:.85,about:true,noPrice:1}});
  costs.runs("th","t1",{runtime:"claude",provider:"claude-default",model:"claude-opus-5-5",at:20,split:true,usage:{},cost:{amount:.125,currency:"USD"}});
  assert.deepEqual(costs.of("th"),{turn:{amount:.875,about:false},thread:{amount:.975,about:true,noPrice:1}},"what t1 used before and after");
  rows=[...rows,row("d","t1",{cost_usd:.125,at:21})];version++;costs.ended("th","t1");assert.deepEqual(told,[],"the record says what was told");
  assert.equal(createThreadCosts({parts:()=>[],version:()=>0,prices:()=>prices,tell(){}}).of("none"),null);
});
