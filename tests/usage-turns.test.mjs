// The latest turns, a model that counts as another, and what the windows hear of both (docs/ui-spec/10-usage.md USAGE-TURNS-01 and USAGE-WINDOW-01,
// 19-providers.md PROVIDER-SAME-01, 15-wire.md WIRE-USAGE-02, S3-66 and S3-75).
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { countableModels, withCountAs } from "../src/models-count-as.mjs";
import { modelNames } from "../src/model-names.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { usageTurns } from "../src/usage-turns.mjs";
import { countableModelsResult, frameIssues, modelsCountAsResult, usageSummaryResult, usageTurnsResult } from "../src/ui-protocol/index.mjs";
import { nextHello, openWindow } from "./fixtures/next-window.mjs";
import { providerWorld } from "./fixtures/provider-stand-in.mjs";

const LONG={timeout:60_000},DAY=86_400_000,NOW=Date.UTC(2026,11,24,14,5),counts=(inputTokens,outputTokens=0,cachedInputTokens=0,cacheWriteInputTokens=0)=>({totalTokens:inputTokens+outputTokens,inputTokens,cachedInputTokens,cacheWriteInputTokens,outputTokens,reasoningOutputTokens:0});
const CLAUDE={runtime:"claude",provider:"claude-default",threadId:"th-41"},usd=amount=>({amount,currency:"USD"});
async function home(t){
  const dir=await mkdtemp(join(tmpdir(),"trebell-usage-turns-")),state=new TrebellStateStore({TREBELL_HOME:dir},{keepConnection:true});t.after(async()=>{state.close();await rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:100})});
  return {state,keep:(more={})=>state.recordUsage({runtime:"native",provider:"openai",model:"gpt-6-luna",threadId:"th",at:NOW,usage:counts(1000),...more}),async turns(more={}){const answer=await usageTurns({state,time:"30d",zone:"UTC",now:NOW,titleOf:id=>({"th-41":"Fix the parser's offsets",th:""})[id]??null,...more});usageTurnsResult.parse(answer);return answer}};
}

test("USAGE-TURNS-01 a, LEDGER-USAGE-3, LEDGER-USAGE-4: a turn is one row with each model it used, the one it used most first, and its cost is that of both",async t=>{
  const w=await home(t);w.keep({...CLAUDE,turnId:"tu-8",id:"claude:th-41:tu-8:claude-haiku-5-5",model:"claude-haiku-5-5",usage:counts(600,400),cost:usd(.0025)});w.keep({...CLAUDE,turnId:"tu-8",model:"claude-opus-5-5",usage:{...counts(900,2000,56_000,2000),totalTokens:60_900},cost:usd(.05)});
  const answer=await w.turns();answer.turns[0].cost.amount=Math.round(answer.turns[0].cost.amount*1e6)/1e6;
  assert.deepEqual(answer,{all:1,turns:[{id:"th-41:tu-8",kind:"turn",threadId:"th-41",turnId:"tu-8",title:"Fix the parser's offsets",atMs:NOW,place:"local",harness:"claude",profile:"claude-default",tokens:61_900,cost:{amount:.0525,about:false},models:[
    {id:"claude-opus-5-5",name:"Claude Opus 5.5",provider:null,tokens:{newInput:900,storing:2000,stored:56_000,output:2000,whole:0},cost:{amount:.05,about:false},counts:"itself",as:null},
    {id:"claude-haiku-5-5",name:"Claude Haiku 5.5",provider:null,tokens:{newInput:600,storing:0,stored:0,output:400,whole:0},cost:{amount:.0025,about:false},counts:"itself",as:null}]}]});
});

test("USAGE-TURNS-01 b, c and d, LEDGER-USAGE-6: the newest 100 stand there with how many there are, a cost has the parts that are known, and each says where it ran and what it is",async t=>{
  const w=await home(t);for(let index=0;index<103;index++)w.keep({turnId:`t${index}`,at:NOW-DAY-index*60_000});let answer=await w.turns();
  assert.deepEqual([answer.all,answer.turns.length,answer.turns[0].turnId,answer.turns[99].turnId],[103,100,"t0","t99"]);
  w.keep({turnId:"two",at:NOW-60_000});w.keep({turnId:"two",id:"x",model:"nobody-knows",at:NOW-60_000});w.keep({turnId:"there",environmentId:"wsl-1",at:NOW-120_000});w.keep({turnId:"compaction:c1",kind:"compaction",threadId:"deleted",at:NOW-180_000});
  answer=await w.turns();const [two,there,compaction]=answer.turns;assert.deepEqual([answer.all,two.cost,two.models.map(({cost})=>cost.amount===null)],[106,{amount:.0001,about:true},[false,true]]);
  assert.deepEqual([there.place,there.kind,compaction.kind,compaction.title],["wsl-1","turn","compaction",null]);
  const only=await w.turns({place:"wsl-1"});assert.deepEqual([only.all,only.turns.map(({turnId})=>turnId)],[1,["there"]]);assert.deepEqual([(await w.turns({time:"24h"})).all,(await w.turns({place:"nowhere"})).turns],[3,[]]);
});

test("USAGE-TURNS-01: a turn that runs stands with what it used so far, with what it used before a restart in one row",async t=>{
  const w=await home(t),runs=(turnId,more={})=>({id:turnId,runtime:"native",provider:"openai",model:"gpt-6-luna",threadId:"th",turnId,at:NOW,usage:counts(50),...more});w.keep({turnId:"cut",id:"native:th:cut:until-1",at:NOW-DAY});
  const {all,turns}=await w.turns({running:[runs("new"),runs("cut",{counts:false}),runs("else",{environmentId:"wsl-1"})],place:"local"});assert.deepEqual([all,turns.map(({turnId,tokens,atMs})=>[turnId,tokens,atMs])],[2,[["cut",1050,NOW],["new",50,NOW]]]);
});

test("PROVIDER-SAME-01 a to d: one entry is set, changed in its place and taken away, no chain comes about, and the latest turns say what a model counts as",async t=>{
  const of=(model,harness="codex",provider=null)=>({harness,provider,model}),change=(held,action,model,as)=>withCountAs({modelsCountAs:held},{action,of:model,as}).modelsCountAs,preview={...of("gpt-6-luna-preview"),as:"gpt-6-luna"};
  assert.deepEqual(change([],"set",of("gpt-6-luna-preview"),"gpt-6-luna"),[preview]);const native={...of("gpt-6-luna-preview","native","openai"),as:null};assert.deepEqual(change([preview,native],"set",of("gpt-6-luna-preview"),"gpt-6-sol"),[{...preview,as:"gpt-6-sol"},native]);
  assert.deepEqual(change([preview,native],"remove",of("gpt-6-luna-preview")),[native]);
  for(const [model,as,code,field] of [[of("x"),"gpt-6-luna-preview","counts-as-other","as"],[of("gpt-6-luna"),"y","others-count-as","model"],[of("gpt-6-luna"),null,"others-count-as","model"],[of("x"),"x","no-target","as"],[of("x")," ","no-target","as"],[of(""),"y","no-model","model"],[of("x","elsewhere"),"y","no-model","model"],[of("x","native","nowhere"),"y","no-model","model"]])assert.throws(()=>change([preview],"set",model,as),{code,field},JSON.stringify([model,as]));
  assert.throws(()=>change([preview],"set",of("x"),"gpt-6-luna-preview"),{message:"gpt-6-luna-preview counts as another model itself."});assert.throws(()=>change([preview],"set",of("gpt-6-luna"),"y"),{message:"gpt-6-luna-preview counts as this model already."});
  const w=await home(t);w.keep({turnId:"a",runtime:"codex",provider:"codex-default",model:"gpt-6-luna-preview"});w.keep({turnId:"b",runtime:"codex",provider:"codex-default",model:"test-model",at:NOW-1});w.state.updateSettings({modelsCountAs:[preview,{...of("test-model"),as:null}]});
  assert.deepEqual((await w.turns()).turns.map(({models:[{name,counts,as}]})=>[name,counts,as]),[["gpt-6-luna-preview","as","GPT-6 Luna"],["test-model","not",null]]);
});

test("PROVIDER-SAME-01: a pick can be about every model that ran or that the person added, and it can count as any other its harness or provider is known to have",()=>{
  const own=[{runtime:"native",provider:"meta",id:"muse-spark-1.3",name:"Spark",inputPrice:1}],lists=[{agentRuntime:"codex",provider:null,models:["gpt-6-luna","gpt-6-sol"]}];
  const models=countableModels({used:[{runtime:"codex",provider:"codex-default",model:"gpt-6-luna-preview"},{runtime:"codex",provider:"codex-work",model:"gpt-6-luna-preview"},{runtime:"codex",provider:"codex-default",model:null},{runtime:"codex",provider:"codex-default",model:"gpt-6-sol"}],own,lists,nameOf:modelNames({own,lists})});
  assert.deepEqual(models.filter(({harness})=>harness==="codex"),[["gpt-6-luna","GPT-6 Luna",false],["gpt-6-sol","GPT-6 Sol",true],["gpt-6-luna-preview","gpt-6-luna-preview",true]].map(([id,name,mine])=>({harness:"codex",provider:null,id,name,mine})));
  assert.deepEqual(models.filter(({provider,mine})=>provider==="meta"&&mine).map(({id,name})=>[id,name]),[["muse-spark-1.3","Spark"]]);assert.ok(models.some(({provider,id,mine})=>provider==="openai"&&id==="gpt-6-luna"&&!mine));
  // What an entry names has its name there too, whether anything else knows it or not.
  assert.deepEqual(countableModels({countAs:[{harness:"codex",provider:null,model:"old",as:"gpt-6-astra"},{harness:"codex",provider:null,model:"test",as:null}],nameOf:modelNames()}).filter(({harness})=>harness==="codex").map(({id,name,mine})=>[id,name,mine]),[["gpt-6-astra","GPT-6 Astra",false],["old","old",false],["test","test",false]]);
});

test("S3-66, S3-74, S3-75, WIRE-USAGE-02 b and d, USAGE-WINDOW-01 f: over the wire a turn that ends is in the sums and the latest turns by its thread's name, and the windows with the feature hear of it, once in two seconds at most",LONG,async t=>{
  const w=await providerWorld(cleanup=>t.after(cleanup),{settings:{modelProvider:"anthropic"},secrets:{anthropic:"anthropic-good"}}),url=w.url.replace(/^http/,"ws")+"/api/agent/ws",usage=await openWindow(url,nextHello()),without=await openWindow(url,{...nextHello(),accepts:nextHello().accepts.filter(feature=>feature!=="usage")});t.after(()=>Promise.all([usage.close(),without.close()]));
  const told=window=>window.frames.filter(({method})=>method==="trebell/usage/changed"),read=async(what,more="")=>(await w.ask(`/api/usage/${what}?time=24h&zone=Asia/Kathmandu${more}`)).body;
  assert.deepEqual([(await read("summary")).turns,(await read("turns"))],[0,{all:0,turns:[]}]);const {threadId,turnId}=await w.send(usage,"m1",w.project,{model:"claude-opus-5-5",provider:"anthropic"});await w.ended(usage,turnId);
  const sums=await read("summary"),{turns:[turn]}=await read("turns");usageSummaryResult.parse(sums);assert.deepEqual([sums.turns,sums.models[0].name,sums.places],[1,"Claude Opus 5.5",[{id:"local",name:null}]]);assert.deepEqual([turn.threadId,turn.turnId,turn.title,turn.harness],[threadId,turnId,"Hello.","native"]);
  await usage.waitFor(({method})=>method==="trebell/usage/changed");for(const frame of told(usage))assert.deepEqual([frame.params,frameIssues(frame,{from:"server"})],[{records:true},[]]);
  // Five changes at once are told twice at most, the last one after the others.
  const before=told(usage).length;for(let index=0;index<5;index++)await w.ask("/api/own-models",{action:"set",of:{harness:"native",provider:"anthropic",id:"claude-opus-5-5"},fields:{price:{newInput:index+1}}});
  await new Promise(resolve=>setTimeout(resolve,2300));assert.ok([1,2].includes(told(usage).length-before),`${told(usage).length-before} frames`);assert.deepEqual(told(without),[]);
  const set=await w.ask("/api/models-count-as",{action:"set",of:{harness:"native",provider:"anthropic",model:"claude-opus-5-5"},as:null});modelsCountAsResult.parse(set.body);assert.deepEqual([set.status,(await read("summary")).turns,(await read("turns")).turns[0].models[0].counts],[200,0,"not"]);
  const refused=await w.ask("/api/models-count-as",{action:"set",of:{harness:"native",provider:"anthropic",model:"x"},as:"claude-opus-5-5"});assert.deepEqual([refused.status,refused.body],[400,{error:"Claude Opus 5.5 is left out of the totals itself.",code:"counts-as-other",field:"as"}]);
  const countable=(await w.ask("/api/models-count-as")).body;countableModelsResult.parse(countable);assert.deepEqual([countable.modelsCountAs,countable.models.filter(({mine})=>mine).map(({id})=>id)],[set.body.modelsCountAs,["claude-opus-5-5"]]);
  // The setting changes on its own route alone.
  await w.ask("/api/settings",{modelsCountAs:[]});assert.equal((await w.settings()).modelsCountAs.length,1);
  for(const wrong of ["time=2d","zone=Middle/Earth"])assert.equal((await w.ask(`/api/usage/summary?${wrong}`)).status,400);
  await usage.request("thread/delete",{threadId});assert.equal((await read("turns")).turns[0].title,null);
});
