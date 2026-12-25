// What the turns of a time and a place used and cost, as Usage reads it in one answer (docs/ui-spec/10-usage.md USAGE-USED-01, USAGE-SAVED-01,
// USAGE-CHART-01 and USAGE-MODELS-01, 19-providers.md PROVIDER-LOOK-01 and PROVIDER-SAME-01, S3-74).
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { PRICES_AS_OF } from "../src/model-prices.mjs";
import { usageSummary } from "../src/usage-sums.mjs";
import { usageSummaryResult } from "../src/ui-protocol/index.mjs";

const DAY=86_400_000,NOW=Date.UTC(2026,11,24,14,5),near=(actual,expected,label="")=>assert.ok(Math.abs(actual-expected)<1e-9,`${label}: ${actual} is not ${expected}`);
const counts=(inputTokens,outputTokens=0,cachedInputTokens=0,cacheWriteInputTokens=0,reasoningOutputTokens=0)=>({totalTokens:inputTokens+outputTokens,inputTokens,cachedInputTokens,cacheWriteInputTokens,outputTokens,reasoningOutputTokens});
const own=(runtime,provider,id,[inputPrice,cacheWritePrice,cacheReadPrice,outputPrice],name=null)=>({id,name,runtime,provider,effort:null,serviceTier:null,inputPrice,cacheWritePrice,cacheReadPrice,outputPrice});
/** A home with records in it. turn(id, more): one of Trebell Native on GPT-6 Luna, ended now, unless it says otherwise. */
async function home(t){
  const dir=await mkdtemp(join(tmpdir(),"trebell-usage-sums-")),state=new TrebellStateStore({TREBELL_HOME:dir},{keepConnection:true});t.after(async()=>{state.close();await rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:100})});
  return {state,turn:(id,more={})=>state.recordUsage({runtime:"native",provider:"openai",model:"gpt-6-luna",threadId:"th",turnId:id,at:NOW,usage:counts(1000),...more}),
    async sums(more={}){const answer=await usageSummary({state,time:"30d",zone:"UTC",now:NOW,...more});usageSummaryResult.parse(answer);return answer}};
}

test("USAGE-USED-01 a and b: with no turn every sum is nought and the cost is nothing, and a time holds the turns of its own days alone",async t=>{
  const w=await home(t),none=await w.sums();
  assert.deepEqual([none.turns,none.tokens,none.cost,none.models,none.records],[0,{newInput:0,storing:0,stored:0,output:0,whole:0,thinking:0},{amount:0,about:false,onPlans:0,onPlansAbout:false},[],{count:0,firstAtMs:null,keepDays:null}]);
  assert.deepEqual([none.bars.length,none.bars.every(({harnesses})=>Object.keys(harnesses).length===0),none.places],[30,true,[]]);
  for(const days of [10,12,40])w.turn(`t${days}`,{at:NOW-days*DAY});
  assert.deepEqual(await Promise.all(["30d","7d","90d","all"].map(async time=>(await w.sums({time})).turns)),[2,0,3,3]);
  const all=await w.sums({time:"all"});assert.deepEqual([all.by,all.bars.length,all.fromMs,all.toMs,all.records],["day",41,Date.UTC(2026,10,14),NOW,{count:3,firstAtMs:NOW-40*DAY,keepDays:null}]);
});

test("USAGE-USED-01 c and h, LEDGER-USAGE-11, LEDGER-USAGE-28: every token counts once and by its kind, whichever way its harness's records hold it, and who does not say its thinking is named",async t=>{
  const w=await home(t);w.turn("a",{runtime:"claude",provider:"claude-default",model:"claude-opus-5-5",usage:counts(6,800,30_000,2000),cost:{amount:.5,currency:"USD"}});
  assert.deepEqual((await w.sums()).tokens,{newInput:6,storing:2000,stored:30_000,output:800,whole:0,thinking:0});
  w.turn("b",{runtime:"codex",provider:"codex-default",model:"gpt-6.2-sol",usage:counts(10_000,500,8000)});assert.deepEqual((await w.sums()).tokens,{newInput:2006,storing:2000,stored:38_000,output:1300,whole:0,thinking:0});
  w.turn("c",{runtime:"opencode",provider:"opencode-default",model:"opencode/free",usage:counts(1000,200,5000,0,300)});const sums=await w.sums();assert.deepEqual(sums.tokens,{newInput:3006,storing:2000,stored:43_000,output:1800,whole:0,thinking:300});
  assert.deepEqual([sums.turns,sums.noThinking],[3,["claude"]]);
});

test("USAGE-USED-01 d and e, PROVIDER-PRICE-01, P-191: the cost says what is worked out, what plans cover and which turns have no price, and a price that is saved takes them out of that at once",async t=>{
  const w=await home(t),glm={harness:"native",provider:"hcnsec",id:"glm-5.3",name:"glm-5.3"};
  w.turn("a",{provider:"hcnsec",model:"glm-5.3",usage:counts(1_000_000,1_000_000),billed:"use"});let sums=await w.sums();assert.deepEqual([sums.cost,sums.noPrice],[{amount:null,about:false,onPlans:0,onPlansAbout:false},{turns:1,models:[glm]}],"a cost nobody knows is none, and no nought");
  w.turn("b",{runtime:"claude",provider:"claude-default",model:"claude-opus-5-5",usage:counts(10,20),cost:{amount:9.1,currency:"USD"},billed:"plan"});w.turn("c",{usage:counts(8_000_000,5_000_000),billed:"use"});
  sums=await w.sums();near(sums.cost.amount,9.1+.8+2.5);assert.deepEqual([sums.cost.about,sums.cost.onPlans,sums.cost.onPlansAbout,sums.noPrice.turns],[true,9.1,false,1]);
  w.turn("d",{runtime:"codex",provider:"codex-default",model:"gpt-6-luna",usage:counts(1_000_000),billed:"plan"});sums=await w.sums();near(sums.cost.onPlans,9.2);assert.equal(sums.cost.onPlansAbout,true);
  w.state.updateSettings({customModels:[own("native","hcnsec","glm-5.3",[.6,null,null,2.2],"GLM")]});sums=await w.sums();near(sums.cost.amount,9.1+3.3+.1+2.8);assert.deepEqual(sums.noPrice,{turns:0,models:[]});
  const row=sums.models.find(({id})=>id==="glm-5.3");assert.deepEqual([row.name,row.price],["GLM",{by:"yours",maker:null,newInput:.6,storing:null,stored:null,output:2.2}]);
});

test("USAGE-COUNT-01 h: a turn that came with one number is in the tokens alone, and no matter of a price",async t=>{
  const w=await home(t);w.turn("a",{runtime:"cursor",provider:"cursor-default",model:"auto",split:false,usage:{totalTokens:12_000,inputTokens:12_000}});const sums=await w.sums();
  assert.deepEqual([sums.tokens.whole,sums.tokens.newInput,sums.oneNumber,sums.noPrice,sums.cost.amount,sums.bars.at(-1).harnesses],[12_000,0,{turns:1,harnesses:["cursor"]},{turns:0,models:[]},null,{cursor:{tokens:12_000,cost:null,about:false,noPrice:1}}]);
});

test("USAGE-SAVED-01 a, b and c: what stored input saved is told from prices, less what storing it cost more, and names the models of which that cannot be known",async t=>{
  const w=await home(t);w.state.updateSettings({customModels:[own("native","openai","gpt-6-luna",[3,3.75,.3,1])]});
  w.turn("a",{usage:counts(100_000,0,0,100_000)});near((await w.sums()).saved.amount,-.075,"storing alone has saved nothing yet");
  w.turn("b",{usage:counts(1_000_000,0,1_000_000)});near((await w.sums()).saved.amount,2.7-.075);
  // Claude Code names one sum for a turn, and the public price of its model tells the difference. A model without one is named.
  w.turn("c",{runtime:"claude",provider:"claude-default",model:"claude-opus-5-5",usage:counts(0,0,1_000_000),cost:{amount:.2,currency:"USD"}});w.turn("d",{provider:"hcnsec",model:"glm-5.3",usage:counts(1000,0,1000)});
  const {saved}=await w.sums();near(saved.amount,2.625+3.8);assert.deepEqual(saved.unknown.map(({id})=>id),["glm-5.3"]);
  const empty=await home(t);empty.turn("e");assert.deepEqual((await empty.sums()).saved,{amount:null,unknown:[]},"with nothing stored there is nothing to say");
});

test("USAGE-USED-01 f, LEDGER-USAGE-6, LEDGER-USAGE-21: the places come with the sums, whichever is picked, and turns from before places were kept are this computer's",async t=>{
  const w=await home(t),places=id=>({"wsl-ubuntu":"Ubuntu"})[id]??null;w.turn("a",{environmentId:undefined});w.turn("b",{environmentId:"wsl-ubuntu"});w.turn("c",{environmentId:"gone"});
  const all=[{id:"local",name:null},{id:"gone",name:"gone"},{id:"wsl-ubuntu",name:"Ubuntu"}];
  for(const [place,turns] of [[null,3],["local",1],["wsl-ubuntu",1],["elsewhere",0]]){const sums=await w.sums({place,places});assert.deepEqual([sums.turns,sums.places],[turns,all],String(place))}
});

test("USAGE-CHART-01 a, c, d and f, USAGE-USED-01 i, LEDGER-USAGE-22: each bar has what every harness used and cost in it, on the window's own days and hours",async t=>{
  const w=await home(t);
  // 00:10 on 24 December in Nepal is 18:25 of the day before in UTC.
  w.turn("a",{at:Date.UTC(2026,11,23,18,25)});w.turn("b",{at:Date.UTC(2026,11,23,18,14),runtime:"codex",provider:"codex-default",usage:counts(500,100)});w.turn("c",{at:NOW,provider:"hcnsec",model:"glm-5.3"});
  const {bars}=await w.sums({time:"7d",zone:"Asia/Kathmandu"}),[before,today]=bars.slice(-2);
  assert.deepEqual([bars.length,new Date(today.startMs).toISOString(),Object.keys(before.harnesses),before.harnesses.codex.tokens],[7,"2026-12-23T18:15:00.000Z",["codex"],600]);
  assert.deepEqual([today.harnesses.native.tokens,today.harnesses.native.noPrice,today.harnesses.native.about],[2000,1,true]);near(today.harnesses.native.cost,.0001);
  const hours=await w.sums({time:"24h"});assert.deepEqual([hours.by,hours.bars.length,hours.bars.at(-1).startMs,hours.bars.at(-1).harnesses.native.tokens,hours.bars[3].harnesses.codex.tokens],["hour",24,Date.UTC(2026,11,24,14),1000,600]);
});

test("USAGE-MODELS-01 a and b, LEDGER-USAGE-1, LEDGER-USAGE-9, LEDGER-USAGE-20: each model of each harness has a row, for Trebell Native with its provider and at its price, and goes by the name it is known by",async t=>{
  const w=await home(t);w.state.updateSettings({customModels:[own("native","meta","muse-spark-1.3",[1,null,.1,10])]});const muse=counts(1_000_000,100_000);
  w.turn("a",{provider:"meta",model:"muse-spark-1.3",usage:muse});w.turn("b",{provider:"agentrouter",model:"muse-spark-1.3",usage:muse});w.turn("c",{runtime:"muse",provider:"muse-default",model:"muse-spark-1.3",usage:muse});
  w.turn("d",{runtime:"claude",provider:"claude-default",model:"haiku",usage:counts(1)});w.turn("e",{runtime:"claude",provider:"claude-default",model:null,usage:counts(1)});
  const {models}=await w.sums(),told=models.map(({harness,provider,id,name,cost})=>[harness,provider,id,name,cost.amount===null?null:Math.round(cost.amount*1e6)/1e6]);
  assert.deepEqual(told.slice(0,1),[["native","meta","muse-spark-1.3","Muse Spark 1.3",2]]);assert.equal(told.find(([harness])=>harness==="muse")[4]>0,true);assert.deepEqual(told.filter(([,,,,cost])=>cost===null).map(([harness,provider,,name])=>[harness,provider,name]),[["native","agentrouter","muse-spark-1.3"],["claude",null,"Haiku"],["claude",null,null]]);
});

test("PROVIDER-LOOK-01 a, b and d: a model's row holds what a closer look at it shows: its cost by kind, one sum where its harness names it, how many turns have none, and the last one's time",async t=>{
  const w=await home(t);w.state.updateSettings({customModels:[own("native","openai","gpt-6-luna",[.25,null,.025,2])]});
  w.turn("a",{usage:counts(2_200_000,100_000,2_000_000),at:NOW-DAY});w.turn("b",{runtime:"claude",provider:"claude-default",model:"claude-opus-5-5",usage:counts(1000,100),cost:{amount:4.1,currency:"USD"},billed:"plan"});
  w.turn("c",{provider:"hcnsec",model:"glm-5.3"});const {models}=await w.sums(),[opus,luna,glm]=models;
  assert.deepEqual([opus.cost,opus.price.by,opus.onPlan,opus.turns],[{amount:4.1,about:false,tokens:1100,kinds:null},"harness",1,1]);
  assert.deepEqual([luna.tokens,luna.turns,luna.noCost,luna.lastAtMs],[{newInput:200_000,storing:0,stored:2_000_000,output:100_000,whole:0},1,0,NOW-DAY]);near(luna.cost.amount,.3);for(const [kind,amount] of Object.entries({newInput:.05,storing:0,stored:.05,output:.2}))near(luna.cost.kinds[kind],amount,kind);
  assert.deepEqual([glm.cost,glm.noCost,glm.price],[{amount:null,about:false,tokens:0,kinds:null},1,null]);
  // Of a model's turns some can have a cost and others none.
  w.turn("d",{runtime:"opencode",provider:"opencode-default",model:"local/qwen",cost:{amount:.7,currency:"USD"}});w.turn("e",{runtime:"opencode",provider:"opencode-default",model:"local/qwen"});const qwen=(await w.sums()).models.find(({id})=>id==="local/qwen");assert.deepEqual([qwen.turns,qwen.noCost,qwen.cost.amount,qwen.cost.tokens],[2,1,.7,1000]);
  // A public price says whose it is, and of which day.
  w.turn("f",{runtime:"codex",provider:"codex-default",model:"gpt-6-sol"});const sums=await w.sums(),sol=sums.models.find(({id})=>id==="gpt-6-sol");assert.deepEqual([sol.price,sums.pricesAsOf],[{by:"public",maker:"openai",newInput:2,storing:2.5,stored:.2,output:10},PRICES_AS_OF]);
});

test("PROVIDER-SAME-01 a, b and c: a model that counts as another is in that one's row and at its price, for past turns too, and one that is left out is in no sum, bar or row",async t=>{
  const w=await home(t),same=(model,as)=>({harness:"codex",provider:null,model,as}),codex={runtime:"codex",provider:"codex-default"};
  for(const [id,model] of [["a","gpt-6-luna-preview"],["b","gpt-6-luna-preview"],["c","gpt-6-luna"],["d","test-model"]])w.turn(id,{...codex,model,usage:counts(1_000_000)});
  const rows=async()=>{const {models,turns,noPrice}=await w.sums();return [turns,noPrice.turns,models.map(({id,turns,cost,countedIn})=>[id,turns,cost.amount===null?null:Math.round(cost.amount*1e4)/1e4,countedIn])]};
  assert.deepEqual(await rows(),[4,3,[["gpt-6-luna",1,.1,[]],["gpt-6-luna-preview",2,null,[]],["test-model",1,null,[]]]]);
  w.state.state.settings.modelsCountAs=[same("gpt-6-luna-preview","gpt-6-luna"),same("test-model",null)];
  assert.deepEqual(await rows(),[3,0,[["gpt-6-luna",3,.3,["gpt-6-luna-preview"]]]]);assert.equal((await w.sums()).bars.at(-1).harnesses.codex.tokens,3_000_000);
  // A cost its harness named stays what it is.
  w.turn("e",{...codex,model:"gpt-6-luna-preview",usage:counts(1),cost:{amount:5,currency:"USD"}});near((await w.sums()).cost.amount,5.3);
  w.state.state.settings.modelsCountAs=[];assert.equal((await w.sums()).models.length,3);
});

test("USAGE-USED-01: a turn that runs is in the hour that runs with what it used so far, and one that has a record of its first part already counts once",async t=>{
  const w=await home(t);w.turn("half",{turnId:"b"});
  const running=[{id:"x",runtime:"native",provider:"openai",model:"gpt-6-luna",threadId:"th",turnId:"a",at:NOW,usage:counts(2_000_000),billed:"use"},{id:"y",runtime:"native",provider:"openai",model:"gpt-6-luna",threadId:"th",turnId:"b",at:NOW,usage:counts(10),counts:false}];
  const sums=await w.sums({time:"24h",running});assert.deepEqual([sums.turns,sums.tokens.newInput,sums.bars.at(-1).harnesses.native.tokens],[2,2_001_010,2_001_010]);assert.equal((await w.sums({time:"24h",running,place:"wsl-1"})).turns,0);
});

test("USAGE-USED-01 g: what tells parts apart is read once for a long time, and again where a later piece has another",async t=>{
  const w=await home(t);for(const [day,model] of [[70,"gpt-6-luna"],[30,"gpt-6-sol"],[2,"gpt-6-luna"]])w.turn(`t${day}`,{at:NOW-day*DAY,model});const whole=w.state.usageGroups({from:0,to:NOW+1}),first=w.state.usageGroups({from:NOW-80*DAY,to:NOW-60*DAY});
  assert.equal(w.state.usageGroups({from:NOW-10*DAY,to:NOW+1,keys:first.keys}).keys,first.keys);const few=new Map([...whole.keys].filter(([,{model}])=>model==="gpt-6-luna")),again=w.state.usageGroups({from:NOW-40*DAY,to:NOW-20*DAY,keys:few});assert.notEqual(again.keys,few);assert.equal(again.keys.get(again.groups[0].key).model,"gpt-6-sol");
  assert.deepEqual((await w.sums({time:"90d"})).models.map(({id,turns})=>[id,turns]),[["gpt-6-sol",1],["gpt-6-luna",2]]);
});

test("USAGE-USED-01 g: a long time is added up in pieces, and the server's other work goes on between them",async t=>{
  const w=await home(t);for(let day=0;day<400;day+=5)w.turn(`t${day}`,{at:NOW-day*DAY});
  let others=0,on=true;const beat=()=>{others++;if(on)setImmediate(beat)};setImmediate(beat);const sums=await w.sums({time:"all"});on=false;
  assert.deepEqual([sums.turns,sums.bars.length],[80,396]);assert.ok(others>=20,`only ${others} turns of the loop`);
});
