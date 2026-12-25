// Prices in Settings (docs/ui-spec/19-providers.md PROVIDER-PRICE-01), on the server: which models it lists, what each counts at and who says so,
// and one model's price saved or taken back.
import test from "node:test";
import assert from "node:assert/strict";
import { withCustomModels } from "../src/custom-model-catalog.mjs";
import { PRICES_AS_OF } from "../src/model-prices.mjs";
import { withOwnModel } from "../src/own-models.mjs";
import { priceRows } from "../src/price-rows.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { modelPricesResult, ownModelsResult } from "../src/ui-protocol/index.mjs";
import { providerStandIn, providerWorld } from "./fixtures/provider-stand-in.mjs";

const LONG={timeout:60_000},DAY=86_400_000;
/** What models used, as state.usageGroups gives it: each with what tells its parts apart. named: 2 where its harness said a cost, 1 where that was 0. */
const ran=(runtime,provider,model,{split=1,cost=null,turns=1,...more}={})=>[{runtime,provider,model,speed:null,over_tokens:0,split},{step:20_800,named:0,cost_usd:cost,modelTurns:turns,last:1,new_input:1_000_000,storing:0,stored:0,output:0,...more}];
const usedBy=(...ran)=>({keys:new Map(ran.map(([of],key)=>[key,of])),groups:ran.map(([,group],key)=>({...group,key}))});
const own=(runtime,provider,id,more={})=>({id,name:null,runtime,provider,effort:null,serviceTier:null,inputPrice:1,outputPrice:null,cacheReadPrice:null,cacheWritePrice:null,...more});
const say=({rows})=>rows.map(({harness,provider,id,by})=>[harness,provider,id,by].join(" "));

test("PROVIDER-PRICE-01: the models that ran stand without a price first, then by what they cost, and after them the others the person set a price for",()=>{
  const answer=priceRows({used:usedBy(
    ran("native","openai","gpt-6-luna",{turns:7}),ran("claude",null,"claude-opus-5-5",{named:2,cost:4.1,turns:2}),ran("native","hcnsec","glm-5.3",{turns:3}),ran("native","hcnsec","glm-6",{turns:14}),
    ran("codex",null,"gpt-5.6-sol",{turns:1}),ran("cursor",null,"composer-2",{split:0,new_input:0,turns:40}),ran("grok",null,"grok-4.7",{named:2,cost:.5}),
  ),own:[own("native","openai","gpt-6-luna",{name:"Luna",inputPrice:3}),own("native","meta","muse-spark-1.3"),own("codex",null,"no-price",{inputPrice:null,name:"Mine"})]});
  assert.deepEqual(say(answer),["native hcnsec glm-6 ","native hcnsec glm-5.3 ","codex  gpt-5.6-sol public","claude  claude-opus-5-5 harness","native openai gpt-6-luna yours","grok  grok-4.7 harness","cursor  composer-2 ","native meta muse-spark-1.3 yours"]);
  const [glm,,sol,opus,luna,,composer]=answer.rows;
  assert.deepEqual(glm,{harness:"native",provider:"hcnsec",id:"glm-6",name:"glm-6",by:null,price:null,own:false,public:null,oneNumber:false,turns:14});
  assert.deepEqual([sol.name,sol.price],["GPT-5.6 Sol",{newInput:5,storing:6.25,stored:.5,output:30}]);
  // The harness's word goes first, and a price counts where it says nothing. The person's own name for a model stays beside their price.
  assert.deepEqual([opus.name,opus.own,opus.public.maker],["Claude Opus 5.5",false,"anthropic"]);
  assert.deepEqual([luna.name,luna.price,luna.own,luna.public.newInput,luna.public.long,luna.public.fast.newInput],["Luna",{newInput:3,storing:null,stored:null,output:null},true,.1,{over:272_000,newInput:.2,storing:.25,stored:.02,output:.75},.2]);
  assert.deepEqual([composer.oneNumber,answer.asOf,answer.more],[true,PRICES_AS_OF,0]);
});

test("PROVIDER-PRICE-01: OpenCode's 0 for a model is no word against a price, a model that counts as another has that one's, and one without a price of its own says so",()=>{
  const {rows}=priceRows({used:usedBy(ran("opencode",null,"openai/gpt-5.5",{named:1,cost:0}),ran("opencode",null,"local/qwen",{named:1,cost:0}),ran("opencode",null,"anthropic/claude-opus-5-5",{named:2,cost:2}),ran("codex",null,"gpt-6-luna-preview")),
    countAs:[{harness:"codex",provider:null,model:"gpt-6-luna-preview",as:"gpt-6-luna"}]});
  assert.deepEqual(rows.map(({id,by,price,own:mine})=>[id,by,price?.newInput??null,mine]),[["openai/gpt-5.5","public",5,false],["anthropic/claude-opus-5-5","harness",4,false],["gpt-6-luna-preview","public",.1,false],["local/qwen","harness",null,false]]);
  // Once the person sets a price for it, that counts.
  assert.equal(priceRows({used:usedBy(ran("opencode",null,"local/qwen",{named:1,cost:0})),own:[own("opencode",null,"local/qwen")]}).rows[0].by,"yours");
});

test("PROVIDER-PRICE-01: Find a model has every model of the lists that were read, of the person's own and of the makers' prices, by name, ID, harness and provider",()=>{
  const lists=[{agentRuntime:"native",provider:"hcnsec",models:["glm-5.3","mine"],metadata:{models:[{id:"glm-5.3",name:"GLM 5.3"},{id:"mine",name:"mine",custom:true}]}},{agentRuntime:"codex",models:["gpt-6-luna"],metadata:{models:[{id:"gpt-6-luna",name:"GPT-6 Luna"}]}}];
  const find=words=>priceRows({used:usedBy(ran("claude",null,"claude-haiku-5-5",{named:2,cost:1})),own:[own("codex",null,"luna-mine",{inputPrice:null,name:"Mine"})],lists,find:words});
  assert.deepEqual(find("gpt-6 luna").rows.slice(0,2).map(({harness,provider,name,turns})=>[harness,provider,name,turns]),[["codex",null,"GPT-6 Luna",0],["native","openai","GPT-6 Luna",0]]);
  assert.deepEqual(say(find("hcnsec")),["native hcnsec glm-5.3 "]);assert.equal(find("hcnsec").rows[0].name,"GLM 5.3");
  assert.deepEqual(say(find("mine")),["codex  luna-mine "]);assert.deepEqual(find("nothing like it").rows,[]);
  // An exact name first, then those that begin with the letters. Only so many show.
  assert.equal(find("claude haiku 5.5").rows[0].harness,"claude");const many=find("g");assert.equal(many.rows.length,50);assert.ok(many.more>0);assert.ok(many.rows[0].name.toLowerCase().startsWith("g"));
});

test("PROVIDER-PRICE-01 f, PROVIDER-OWN-01 e: a price changes its own model alone and leaves a name, a level and every other model, and an entry that holds nothing more goes",()=>{
  const of={harness:"native",provider:"openai",id:"gpt-6-luna"},set=(customModels,price,listed=null)=>withOwnModel({customModels},{action:"set",of,fields:{price}},{listed:()=>listed}).customModels;
  const priced=set([],{newInput:.2,stored:.02,output:1.6});
  assert.deepEqual(priced,[{id:"gpt-6-luna",name:null,runtime:"native",provider:"openai",effort:null,serviceTier:null,added:false,inputPrice:.2,cacheWritePrice:null,cacheReadPrice:.02,outputPrice:1.6}]);
  assert.deepEqual(set(priced,null),[]);
  const named=[own("codex",null,"gpt-6-luna"),own("native","meta","gpt-6-luna"),own("native","openai","gpt-6-luna",{name:"Luna"})],after=set(named,null);
  assert.deepEqual(after.slice(0,2),named.slice(0,2));assert.deepEqual([after[2].name,after[2].inputPrice],["Luna",null]);
  // One the classic UI saved has no mark: while its harness may not list the model, the entry is what brings it into the pickers.
  const old=[own("native","openai","gpt-6-luna",{name:"gpt-6-luna"})];assert.equal(set(old,null,true).length,0);for(const listed of [false,null])assert.equal(set(old,null,listed).length,1);
});

test("PROVIDER-OWN-01 d: what is no price is refused by its field, with nothing changed",()=>{
  const change=(price,of={harness:"codex",provider:null,id:"gpt-6-luna"})=>()=>withOwnModel({customModels:[]},{action:"set",of,fields:{price}});
  for(const value of [-1,"2",Number.NaN,Number.POSITIVE_INFINITY])assert.throws(change({newInput:1,output:value}),{code:"bad-price",field:"output",message:"A price is a number of 0 or more."});
  for(const price of [{},{stored:1},[],7])assert.throws(change(price),{code:"no-price",field:"price",message:"Fill in new input, output or both."});
  assert.throws(change({newInput:1},{harness:"codex",id:" "}),{code:"no-id",field:"id"});assert.throws(change({newInput:1},{harness:"native",provider:"elsewhere",id:"m"}),{code:"no-model"});for(const change of [{action:"swap",fields:{price:null}},{action:"set",fields:{colour:"red"}},{action:"set",fields:{}},{action:"set"}])assert.throws(()=>withOwnModel({},{of:{harness:"codex",id:"m"},...change}),{code:"no-change"});
});

test("LEDGER-SET-46: a price alone brings no model into a list, and a price beside a name still gives the list that name",()=>{
  const catalog={models:["gpt-6-luna"],metadata:{models:[{id:"gpt-6-luna",name:"GPT-6 Luna"}]}},join=customModels=>withCustomModels(catalog,{customModels,runtime:"codex"});
  assert.deepEqual(join([own("codex",null,"gpt-old",{added:false})]),catalog);assert.deepEqual(join([own("codex",null,"gpt-old",{added:true})]).models,["gpt-6-luna","gpt-old"]);
  assert.equal(join([own("codex",null,"gpt-6-luna",{added:false,name:"Luna"})]).metadata.models[0].name,"Luna");
});

test("PROVIDER-PRICE-01 e, P-191: over the wire a price saved for a model counts for its turns from before at once, the list says whose it is, and taken back the public one stands there again",LONG,async t=>{
  const w=await providerWorld(cleanup=>t.after(cleanup),{standIn:providerStandIn(),secrets:{openai:"openai-good"}}),records=new TrebellStateStore({...process.env,TREBELL_HOME:w.home});t.after(()=>records.close());
  const now=Date.now(),turn=(id,provider,model,at,usage)=>records.recordUsage({runtime:"native",provider,model,threadId:"th",turnId:id,at,usage});
  turn("t1","hcnsec","glm-5.3",now-DAY,{totalTokens:1_100_000,inputTokens:1_000_000,outputTokens:100_000});turn("t2","openai","gpt-6-luna",now,{totalTokens:10,inputTokens:10});turn("t0","openai","gpt-6-sol",now-91*DAY,{totalTokens:10,inputTokens:10});
  const prices=async(find="")=>(await w.ask("/api/model-prices"+(find&&`?find=${encodeURIComponent(find)}`))).body,save=(of,price)=>w.ask("/api/own-models",{action:"set",of,fields:{price}}),glm={harness:"native",provider:"hcnsec",id:"glm-5.3"};
  assert.deepEqual(say(await prices()),["native hcnsec glm-5.3 ","native openai gpt-6-luna public"]);
  for(const find of ["","gpt"])modelPricesResult.parse(await prices(find));
  const refused=await save(glm,{newInput:-1});assert.deepEqual([refused.status,refused.body.code,refused.body.field],[400,"bad-price","newInput"]);assert.deepEqual((await w.settings()).customModels,[]);
  const saved=await save(glm,{newInput:.6,output:2.2});assert.equal(saved.status,200);ownModelsResult.parse(saved.body);assert.deepEqual(saved.body.customModels,(await w.settings()).customModels);
  const [first]=(await prices()).rows;assert.deepEqual([first.id,first.by,first.own,first.price],["glm-5.3","yours",true,{newInput:.6,storing:null,stored:null,output:2.2}]);
  // A list that was read has its models found, and the makers' own are found without one.
  assert.deepEqual(say(await prices("sol")).filter(row=>row.startsWith("native openai gpt-6-sol")),["native openai gpt-6-sol public"]);
  await w.ask("/api/models?harness=native&provider=vyceai");assert.deepEqual((await prices("qwen")).rows,[]);
  await w.provider({provider:"vyceai",apiKey:"vyceai-good",apply:"next-message"});await w.ask("/api/models?harness=native&provider=vyceai");assert.deepEqual(say(await prices("qwen")),["native vyceai qwen-5 "]);
  assert.equal((await save(glm,null)).status,200);assert.deepEqual((await w.settings()).customModels,[]);assert.equal((await prices()).rows[0].by,null);
});
