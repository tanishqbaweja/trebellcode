// What the record of a turn holds, for each harness (docs/ui-spec/10-usage.md USAGE-COUNT-01, 19-providers.md S3-65): all it used until it ended,
// once, under the models that ran, apart by the price each request counts at, with its profile and what that is billed by.
import test from "node:test";
import assert from "node:assert/strict";
import { harnessBilling } from "../src/harness-auth.mjs";
import { OpenCodeTurnUse } from "../src/opencode-turn-use.mjs";
import { usageRecord } from "../src/ui-protocol/index.mjs";
import { codexWorld, until } from "./fixtures/codex-world.mjs";
import { harnessWorld } from "./fixtures/harness-world.mjs";
import { answered, nativeTurns, readParser, untilStopped, used } from "./fixtures/native-turns.mjs";

const LONG={timeout:60_000},counts=(inputTokens,outputTokens,cachedInputTokens=0,cacheWriteInputTokens=0)=>({inputTokens,cachedInputTokens,cacheWriteInputTokens,outputTokens});
const say=text=>({update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text}}});
const told=(world,...fields)=>world.state.usage({days:1}).records.map(record=>{usageRecord.parse(record);return Object.fromEntries(fields.map(name=>[name,record[name]]))});

test("USAGE-COUNT-01, S3-65, P-191: a Trebell Native turn's record holds its model calls apart by speed and by the length of their prompts, and is billed by use",LONG,async t=>{
  const w=await nativeTurns(t),window=await w.open();
  const turn=await w.start(window,[
    ()=>answered("",used(150_000,400,{cachedInputTokens:20_000}),{toolCalls:[readParser("r1")]}),()=>answered("",used(150_000,600),{toolCalls:[readParser("r2")]}),
    ()=>answered("",used(280_000,900,{cacheWriteInputTokens:10_000}),{toolCalls:[readParser("r3")],tier:"fast"}),()=>answered("It counts from the start of the line.",used(1000,100),{tier:"default"}),
  ]);
  assert.equal((await turn.ended).status,"completed");const [record,...more]=w.records();
  assert.deepEqual([more,record.id,record.runtime,record.provider,record.model,record.billed,record.profile,record.split,record.cost],[[],`native:${turn.threadId}:${turn.turnId}`,"native","openai","gpt-6-luna","use",null,true,null]);
  assert.deepEqual(record.usage,{totalTokens:583_000,inputTokens:581_000,cachedInputTokens:20_000,cacheWriteInputTokens:10_000,outputTokens:2000,reasoningOutputTokens:0});
  assert.deepEqual(record.parts,[{speed:null,over:128_000,usage:counts(300_000,1000,20_000)},{speed:"fast",over:272_000,usage:counts(280_000,900,0,10_000)},{speed:null,over:0,usage:counts(1000,100)}]);
});

test("USAGE-COUNT-01: a Trebell Native turn that was stopped, by force too, or failed counts what it had used, and one that failed before its first answer counts as a turn that used nothing",LONG,async t=>{
  const w=await nativeTurns(t),window=await w.open(),call=()=>answered("",used(1000,50),{toolCalls:[readParser("r1")]});
  const stopped=await w.start(window,[call,untilStopped]);await until(()=>w.left()===0,"its second call");
  await window.request("turn/interrupt",{threadId:stopped.threadId,turnId:stopped.turnId});assert.equal((await stopped.ended).status,"cancelled");
  // One whose provider never lets go of its call ends by force, and its record comes once the call does.
  let letGo;const held=new Promise(resolve=>{letGo=resolve}),forced=await w.start(window,[call,async()=>{await held;throw Object.assign(new Error("aborted"),{name:"AbortError"})}]);
  await until(()=>w.left()===0,"its second call");
  await window.request("turn/interrupt",{threadId:forced.threadId,turnId:forced.turnId});assert.deepEqual(await window.request("turn/forceStop",{threadId:forced.threadId,turnId:forced.turnId}),{ok:true,ended:true});letGo();
  await until(()=>w.records().some(record=>record.turnId===forced.turnId),"the forced turn's record");
  const failed=await w.start(window,[call,()=>{throw Object.assign(new Error("The model is gone."),{status:400})}]);assert.equal((await failed.ended).status,"failed");
  const none=await w.start(window,[()=>{throw Object.assign(new Error("The model is gone."),{status:400})}]);assert.equal((await none.ended).status,"failed");
  assert.deepEqual(new Map(w.records().map(record=>[record.turnId,[record.usage.totalTokens,record.parts]])),new Map([[none.turnId,[0,null]],...[failed,forced,stopped].map(({turnId})=>[turnId,[1050,[{speed:null,over:0,usage:counts(1000,50)}]]])]));
});

test("USAGE-COUNT-01: a turn that goes on after Trebell Code was closed keeps what it used before beside what it uses after, each once",LONG,async t=>{
  const w=await nativeTurns(t,{settings:{continueThreadsAfterRestart:true}}),window=await w.open();
  const turn=await w.start(window,[()=>answered("",used(1000,50),{toolCalls:[readParser("r1")]}),untilStopped]);
  await until(()=>w.left()===0,"its second call");await w.close();
  const {TrebellStateStore}=await import("../src/trebell-state.mjs"),state=new TrebellStateStore(w.env),[record,...more]=state.usage({days:1}).records;
  assert.deepEqual([more,record.turnId,record.usage.totalTokens],[[],turn.turnId,1050]);assert.match(record.id,/:until-\d+$/,"the turn's own record is still to come");
  assert.equal(state.threadUsage(turn.threadId).totalTokens,1050);state.close();
});

test("USAGE-COUNT-01 a, P-273, LEDGER-USAGE-5: a Codex turn counts every request at the speed and the length it was made at, under the model that ran, for its profile",LONG,async t=>{
  const steps=[{usage:150_000},{usage:300_000},{tell:"model/rerouted",params:{fromModel:"gpt-6-astra",toModel:"gpt-5.6-sol",reason:"capacity"}},{usage:900},{say:"Done.",phase:"final_answer"}];
  const w=await codexWorld(cleanup=>t.after(cleanup),{steps}),window=await w.open(),{threadId,turnId}=await w.send(window,w.draft("m1",w.project,{speed:"priority"}));await w.ended(window,turnId);
  const {records}=await w.api("/api/usage?days=1"),[record,...more]=records;assert.deepEqual([more,record.model,record.provider,record.profile,record.split,record.usage.totalTokens],[[],"gpt-5.6-sol","codex-default","codex-default",true,450_900]);
  assert.deepEqual(record.parts,[{speed:"fast",over:128_000,usage:counts(150_000,0)},{speed:"fast",over:272_000,usage:counts(300_000,0)},{speed:"fast",over:0,usage:counts(900,0)}]);
  // Standard again, its requests count at the usual price.
  const second=await w.send(window,w.draft("m2",{threadId},{speed:"default"}));await w.ended(window,second.turnId);
  assert.ok((await w.api("/api/usage?days=1")).records.find(entry=>entry.turnId===second.turnId).parts.every(({speed})=>speed===null));
});

test("USAGE-COUNT-01 h: a harness that gives one number for a turn says so in its record, and its cost where it names one",LONG,async t=>{
  const number=(used,more={})=>({update:{sessionUpdate:"usage_update",used,size:200_000,...more}});
  const w=await harnessWorld(t,"cursor",{prompts:[{steps:[number(12_000),say("Checked.")]},{steps:[number(15_000,{cost:{amount:.04,currency:"USD"}}),say("Checked.")]}]}),window=await w.open();
  const first=await w.send(window,w.draft("one",w.project));await w.ended(window,first.turnId);const second=await w.send(window,w.draft("two",{threadId:first.threadId}));await w.ended(window,second.turnId);
  assert.deepEqual(told(w,"usage","split","cost","billed","profile").map(({usage,...rest})=>[usage.totalTokens,rest]),[[15_000,{split:false,cost:{amount:.04,currency:"USD"},billed:"plan",profile:"cursor-default"}],[12_000,{split:false,cost:null,billed:"plan",profile:"cursor-default"}]]);
});

test("USAGE-COUNT-01, S3-65: Grok Build's and Antigravity's turns keep their tokens by kind, and Antigravity's its calls apart by their length",LONG,async t=>{
  const grok=await harnessWorld(t,"grok",{prompts:[{steps:[say("Checked.")],result:{_meta:{usage:{inputTokens:4200,cachedReadTokens:3000,outputTokens:300}}}},{steps:[say("Checked.")],result:{_meta:{usage:{totalTokens:900}}}}]}),window=await grok.open();
  const first=await grok.send(window,grok.draft("one",grok.project));await grok.ended(window,first.turnId);const second=await grok.send(window,grok.draft("two",{threadId:first.threadId}));await grok.ended(window,second.turnId);
  assert.deepEqual(told(grok,"split","parts","usage").map(({split,parts,usage})=>[split,parts,usage.totalTokens]),[[false,null,900],[true,null,4500]]);
  const call=(...usage)=>({update:{sessionUpdate:"token_usage",usage:{totalTokens:usage[0]+usage[1],inputTokens:usage[0],outputTokens:usage[1],cachedReadTokens:usage[2]??0}}});
  const agy=await harnessWorld(t,"antigravity",{prompts:[{steps:[call(210_000,200,1000),call(12_000,50),say("Checked.")]}]}),other=await agy.open(),turn=await agy.send(other,agy.draft("one",agy.project));await agy.ended(other,turn.turnId);
  assert.deepEqual(told(agy,"split","parts"),[{split:true,parts:[{speed:null,over:200_000,usage:counts(210_000,200,1000)},{speed:null,over:0,usage:counts(12_000,50)}]}]);
});

test("USAGE-COUNT-01, S3-65: a Muse Code turn keeps its model steps apart by the length of their prompts",LONG,async t=>{
  const w=await harnessWorld(t,"muse"),window=await w.open(),turn=await w.send(window,w.draft("one",w.project,{text:"This one fills the context"}));await w.ended(window,turn.turnId);
  const [record]=w.stand.muse.usage;assert.equal(record.turnId,turn.turnId);assert.deepEqual([record.runtime,record.split,record.billed],["muse",true,"plan"]);
  assert.ok(record.parts.length>0);for(const [name,total] of [["inputTokens","inputTokens"],["outputTokens","outputTokens"],["cachedInputTokens","cachedInputTokens"]])assert.equal(record.parts.reduce((sum,part)=>sum+part.usage[name],0),record.usage[total],name);
});

const tokens=(input,output,read=0,write=0,reasoning=0)=>({input,output,reasoning,cache:{read,write}});
test("USAGE-COUNT-01, P-279: an OpenCode turn counts each of its steps with its cost, and its subagent's under the model that ran it, where its answer has the last step alone",LONG,async t=>{
  const w=await harnessWorld(t,"opencode",{server:{routes:{"GET /session/ses_child":({json})=>json(200,{id:"ses_child",parentID:"ses_main"})}},onPrompt:async({body,sessionID,messageID,emit,part})=>{
    const step=(cost,...of)=>part({type:"step-finish",reason:"stop",cost,tokens:tokens(...of)});
    if(/again/.test(JSON.stringify(body.parts)))return {text:"Done.",tokens:tokens(7,3)};
    step(.01,1000,50,0,100);step(.02,200,60,1100,0,20);
    emit({type:"message.updated",properties:{sessionID:"ses_child",info:{id:"msg_child",sessionID:"ses_child",role:"assistant",providerID:"opencode",modelID:"grok-code"}}});
    const child={id:"prt_child",sessionID:"ses_child",messageID:"msg_child",type:"step-finish",reason:"stop",cost:.001,tokens:tokens(500,40)};
    emit({type:"message.part.updated",properties:{sessionID:"ses_child",part:child}});emit({type:"message.part.updated",properties:{sessionID:"ses_child",part:child}});
    step(.03,300,70,1300);await new Promise(resolve=>setTimeout(resolve,150));return {text:"Done.",tokens:tokens(300,70,1300)};
  }}),window=await w.open(),{threadId,turnId}=await w.send(window,w.draft("one",w.project));await w.ended(window,turnId);
  const rows=told(w,"id","model","usage","cost","split","turnId");assert.ok(rows.every(row=>row.turnId===turnId&&row.split));
  assert.deepEqual(new Map(rows.map(({id,model,usage,cost})=>[id,[model,usage,cost.amount]])),new Map([
    [`opencode:${threadId}:${turnId}`,["opencode/big-pickle",{totalTokens:4200,inputTokens:1500,cachedInputTokens:2400,cacheWriteInputTokens:100,outputTokens:180,reasoningOutputTokens:20},.06]],
    [`opencode:${threadId}:${turnId}:opencode/grok-code`,["opencode/grok-code",{totalTokens:540,inputTokens:500,cachedInputTokens:0,cacheWriteInputTokens:0,outputTokens:40,reasoningOutputTokens:0},.001]]]));
  // The meter's total is the turn's, and its context the last step of the thread's own model.
  assert.deepEqual([w.store.get(threadId).tokenUsage.total.inputTokens,w.store.get(threadId).tokenUsage.last.inputTokens],[2000,1600]);
  // The next turn starts anew. One whose steps no event told counts by its answer.
  const second=await w.send(window,w.draft("two",{threadId},{text:"And again"}));await w.ended(window,second.turnId);
  assert.deepEqual(told(w,"turnId","usage","cost").filter(row=>row.turnId===second.turnId).map(({usage,cost})=>[usage.totalTokens,cost]),[[10,null]]);
});

test("USAGE-COUNT-01: an OpenCode 2 turn counts its own steps, never what the whole session took so far, and a step whose event was missed by the message OpenCode keeps",LONG,async t=>{
  let turn=0;
  const w=await harnessWorld(t,"opencode",{version:2,onPrompt:async({sessionID,emit,reply,fake})=>{
    turn++;const id=`msg_a${turn}`,step=(message,cost,of)=>{emit({type:"session.step.started",data:{sessionID,assistantMessageID:message,agent:"build",model:{providerID:"opencode",id:"big-pickle"},started:1}});emit({type:"session.step.ended",data:{sessionID,assistantMessageID:message,finish:"stop",cost,tokens:of}})};
    step(id,.01*turn,tokens(100*turn,10));emit({type:"session.usage.updated",data:{sessionID,cost:9,tokens:tokens(900_000,9000)}});
    if(turn===2)fake.messages?.push({id:"msg_missed",type:"assistant",model:{providerID:"opencode",id:"big-pickle"},cost:.005,tokens:tokens(40,4),content:[]});
    reply("Done.",id);emit({type:"session.execution.succeeded",data:{sessionID}});
  }}),window=await w.open(),first=await w.send(window,w.draft("one",w.project));await w.ended(window,first.turnId);const second=await w.send(window,w.draft("two",{threadId:first.threadId}));await w.ended(window,second.turnId);
  const rows=told(w,"turnId","model","usage","cost").reverse().map(({model,usage,cost})=>[model,usage.totalTokens,Math.round(cost.amount*1000)]);
  assert.deepEqual(rows,[["opencode/big-pickle",110,10],["opencode/big-pickle",w.stand.fake.messages?254:210,w.stand.fake.messages?25:20]]);
});

test("USAGE-COUNT-01: a step of OpenCode's counts once, whoever tells of it and however late",()=>{
  const use=new OpenCodeTurnUse();assert.equal(use.take(),null);
  use.step({id:"p1",message:"m1",model:"a/b",tokens:tokens(10,1),cost:.1});use.step({id:"p1",message:"m1",model:"a/b",tokens:tokens(12,1),cost:.2});use.message({id:"m1",model:"a/b",tokens:tokens(12,1),cost:.2});
  use.message({id:"m2",model:"a/b",tokens:tokens(5,1),cost:.3});use.step({id:"p2",message:"m2",model:"a/b",tokens:tokens(5,1),cost:.3});use.message({id:"m3",model:"a/b",tokens:null});
  assert.deepEqual([use.size,use.sum()],[2,{tokens:tokens(17,2),cost:.5}]);assert.deepEqual(use.take().map(({model,usage,cost})=>[model,usage.totalTokens,cost.amount]),[["a/b",19,.5]]);
  use.step({id:"p1",message:"m1",tokens:tokens(12,1),cost:.2});assert.equal(use.take(),null,"a late word on an ended turn's step");
});

test("S3-65: a turn is billed by use on a key or a cloud's service, by the plan on a harness's own sign-in, and nobody guesses where it is not known",()=>{
  const by=(kind,account=null,more={})=>harnessBilling({id:"p",kind,...more},account);
  for(const kind of ["claude","codex","grok","muse","antigravity","opencode"])assert.equal(by(kind,null,{auth:"api-key"}),"use",kind);
  for(const kind of ["cursor","grok","muse","antigravity"])assert.equal(by(kind),"plan",kind);
  assert.deepEqual([by("codex",{type:"chatgpt"}),by("codex",{type:"apiKey"}),by("codex",{type:"amazonBedrock"}),by("codex",{type:null}),by("codex")],["plan","use","use",null,null]);
  assert.deepEqual([by("claude",{loggedIn:true,authMethod:"claude.ai",apiProvider:"firstParty",subscriptionType:"max"}),by("claude",{loggedIn:true,apiProvider:"bedrock"}),by("claude",{loggedIn:true,apiProvider:"firstParty",apiKeySource:"ANTHROPIC_API_KEY"}),by("claude",{type:"endpoint",label:"An address of your own"}),by("claude")],["plan","use","use",null,null]);
  assert.deepEqual([by("opencode"),by("someone-else"),harnessBilling(null)],[null,null,null]);
});
