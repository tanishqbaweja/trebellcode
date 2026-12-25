import test from "node:test";
import assert from "node:assert/strict";
import { publicPrice } from "../src/model-prices.mjs";
import { ownPrice, promptLength, publicPriceOf, sumOfCosts, tokensByKind, turnCost, withRequest } from "../src/turn-cost.mjs";

const near=(actual,expected,label)=>assert.ok(Math.abs(actual-expected)<1e-12,`${label}: ${actual} is not ${expected}`);
const usage=(inputTokens,outputTokens,cachedInputTokens=0,cacheWriteInputTokens=0)=>({inputTokens,cachedInputTokens,cacheWriteInputTokens,outputTokens});
const AT=Date.parse("2026-12-25T10:00:00Z");
const native=(more={})=>({id:"native:th-41:tu-8",runtime:"native",provider:"meta",model:"muse-spark-1.3",at:AT,cost:null,billed:"use",split:true,usage:usage(42232,1170,33845),...more});
const own=(runtime,provider,id,[inputPrice,cacheWritePrice,cacheReadPrice,outputPrice])=>({id,name:null,runtime,provider,inputPrice,cacheWritePrice,cacheReadPrice,outputPrice});
// A maker whose long prompts and whose Fast cost twice as much, as the item's checks have it.
const MADE_UP={newInput:1,storing:null,stored:.1,output:10,long:{over:200_000,newInput:2,storing:null,stored:.2,output:15},fast:{newInput:2,storing:null,stored:.2,output:20,long:{over:200_000,newInput:4,storing:null,stored:.4,output:30}}};
const TWO_REQUESTS=[{speed:null,over:128_000,usage:usage(150_000,1000)},{speed:null,over:200_000,usage:usage(250_000,2000,150_000)}];
const made=price=>({listed:()=>price});

test("PROVIDER-PRICE-01 a, LEDGER-USAGE-28: a turn costs its tokens at the person's prices, each stored token once",()=>{
  const cost=turnCost(native(),{own:[own("native","meta","muse-spark-1.3",[.1,null,.002,.2])]});
  assert.equal(cost.amount.toFixed(5),"0.00114");assert.deepEqual([cost.about,cost.by],[true,"yours"]);
  near(cost.kinds.newInput,8387*.1/1e6,"new input");near(cost.kinds.stored,33845*.002/1e6,"stored");near(cost.kinds.output,1170*.2/1e6,"output");assert.equal(cost.kinds.storing,0);
});

test("PROVIDER-PRICE-01 b and c: each request counts whole at the price of its prompt's length and of its speed",()=>{
  const turn=native({parts:TWO_REQUESTS}),fast=native({parts:TWO_REQUESTS.map(part=>({...part,speed:"fast"}))});
  near(turnCost(turn,made(MADE_UP)).amount,.16+.26,"the item's own turn");
  near(turnCost(fast,made(MADE_UP)).amount,.84,"at Fast");
  near(turnCost(fast,made({...MADE_UP,fast:null})).amount,.42,"at Fast, with no price for it");
  near(turnCost(fast,made({...MADE_UP,fast:{...MADE_UP.fast,long:null}})).amount,(150_000*2+1000*20+100_000*2+150_000*.2+2000*20)/1e6,"at Fast, with none for a long prompt");
  near(turnCost(turn,made({...MADE_UP,long:null})).amount,(150_000+1000*10+100_000+150_000*.1+2000*10)/1e6,"with no price for a long prompt");
  // A price of the person's own is one for every length and speed.
  near(turnCost(fast,{...made(MADE_UP),own:[own("native","meta","muse-spark-1.3",[1,null,.1,10])]}).amount,(250_000+150_000*.1+3000*10)/1e6,"at the person's price");
});

test("PROVIDER-PRICE-01 d: what the harness said a turn cost goes before every price, and is not about",()=>{
  const turn={runtime:"claude",provider:"claude-default",model:"claude-opus-5-5",at:AT,usage:usage(6,800,30_000,2000),cost:{amount:.5,currency:"USD"}};
  const cost=turnCost(turn,{own:[own("claude",null,"claude-opus-5-5",[4,5,.2,20])]});
  assert.deepEqual([cost.amount,cost.about,cost.by,cost.kinds],[.5,false,"harness",null]);
  // A turn that named none counts at a price, and one in another currency than dollars cannot be told in them.
  const none=turnCost({...turn,cost:null},{own:[own("claude",null,"claude-opus-5-5",[1,null,null,2])]});
  near(none.amount,(32_006+800*2)/1e6,"Claude Code's own shape of a record, stored input at the price of new");assert.equal(none.by,"yours");
  assert.equal(turnCost({...turn,cost:{amount:9,currency:"EUR"},model:"unknown"}).amount,null);
  assert.deepEqual([turnCost({...turn,cost:{amount:0,currency:"USD"}}).amount,turnCost({...turn,cost:{amount:0,currency:"USD"}}).by],[0,"harness"]);
});

test("PROVIDER-PRICE-01: OpenCode says 0 for a model it knows no price of, so there a price counts, and without one its 0 stands",()=>{
  const turn=(model,amount)=>({runtime:"opencode",provider:null,model,at:AT,usage:usage(1_000_000,0),cost:{amount,currency:"USD"}});
  assert.deepEqual([turnCost(turn("openai/gpt-5.5",0)).amount,turnCost(turn("openai/gpt-5.5",0)).by],[5,"public"]);
  assert.deepEqual([turnCost(turn("local/qwen",0)).amount,turnCost(turn("local/qwen",0)).by],[0,"harness"]);
  assert.equal(turnCost(turn("local/qwen",0),{own:[own("opencode",null,"local/qwen",[.3,null,null,1])]}).by,"yours");
  assert.deepEqual([turnCost(turn("openai/gpt-5.5",.01)).amount,turnCost(turn("openai/gpt-5.5",.01)).by],[.01,"harness"]);
});

test("PROVIDER-PRICE-01 e and f, P-314, LEDGER-USAGE-9: the person's price counts for that model of that harness alone, for Trebell Native on that provider, and once it is taken back the public one does",()=>{
  const glm=native({provider:"hcnsec",model:"glm-5.3",usage:usage(1_000_000,1_000_000)}),price=own("native","hcnsec","glm-5.3",[.6,null,null,2.2]);
  assert.deepEqual([turnCost(glm).amount,turnCost(glm).by],[null,null]);
  near(turnCost(glm,{own:[price]}).amount,2.8,"once saved, for a turn of before");
  assert.equal(turnCost({...glm,provider:"agentrouter"},{own:[price]}).amount,null);
  assert.equal(turnCost({...glm,runtime:"muse",provider:"muse-default"},{own:[price]}).amount,null);
  const luna=native({provider:"openai",model:"gpt-6-luna"}),mine=own("native","openai","gpt-6-luna",[9,9,9,9]);
  assert.equal(turnCost(luna,{own:[mine]}).by,"yours");assert.equal(turnCost(luna,{own:[own("native","openai","gpt-6-luna",[null,null,.1,null])]}).by,"public","a price that names neither new input nor output is none");
  assert.equal(turnCost(luna).by,"public");
});

test("PROVIDER-PRICE-01 g, P-191: a public price counts on the day of the turn",()=>{
  const turn=day=>native({provider:"gemini",model:"gemini-3.8-flash",usage:usage(1_000_000,0),at:Date.parse(`${day}T12:00:00Z`)});
  near(turnCost(turn("2026-12-31")).amount,.75,"before");near(turnCost(turn("2027-01-01")).amount,1.5,"from its day on");
});

test("PROVIDER-PRICE-01 h and i, P-191: a public price counts on the maker's own interface and for a harness's model by its maker's ID, and never for a relay",()=>{
  const luna=publicPrice("gpt-6-luna",{at:AT}),of=(runtime,provider,model)=>publicPriceOf({runtime,provider,model,at:AT});
  assert.equal(of("native","openai","gpt-6-luna"),luna);assert.equal(of("codex","codex-default","gpt-6-luna"),luna);assert.equal(of("codex","codex-work","gpt-6-luna-20251001"),luna);
  assert.equal(of("codex","codex-default","gpt-6-luna-acme"),null);
  for(const relay of ["agentrouter","justworker","hcnsec","vyceai",null])assert.equal(of("native",relay,"gpt-6-luna"),null,String(relay));
  assert.equal(of("native","anthropic","gpt-6-luna"),null);
  // A price of the person's own for Trebell Native's model on Meta is not Muse Code's.
  const muse={runtime:"muse",provider:"muse-default",model:"muse-spark-1.3",at:AT,usage:usage(1_000_000,0)},price=own("native","meta","muse-spark-1.3",[.1,null,.002,.2]);
  assert.deepEqual([turnCost(muse,{own:[price]}).by,turnCost(muse,{own:[price]}).amount],["public",1.25]);
});

test("PROVIDER-SAME-01 b: a model without a price counts at the price of the one it counts as",()=>{
  const turn={runtime:"codex",provider:"codex-default",model:"gpt-6-luna-preview",at:AT,usage:usage(1_000_000,0)},as={harness:"codex",provider:null,model:"gpt-6-luna-preview",as:"gpt-6-luna"};
  assert.equal(turnCost(turn).amount,null);assert.deepEqual([turnCost(turn,{countAs:[as]}).amount,turnCost(turn,{countAs:[as]}).by],[.1,"public"]);
  assert.equal(turnCost(turn,{countAs:[{...as,harness:"cursor"}]}).amount,null);assert.equal(turnCost(turn,{countAs:[{...as,as:null}]}).amount,null);
  assert.equal(turnCost({...turn,cost:{amount:2,currency:"USD"}},{countAs:[as]}).amount,2);
});

test("USAGE-COUNT-01 h: a turn whose harness gave one number for all its tokens has no cost, unless the harness named one",()=>{
  const turn={runtime:"cursor",provider:"cursor-default",model:"gpt-6-luna",at:AT,split:false,usage:usage(12_000,0)};
  assert.deepEqual(turnCost(turn),{amount:null,about:false,by:null,kinds:null,saved:null});
  assert.equal(turnCost(turn,{own:[own("cursor",null,"gpt-6-luna",[1,null,null,1])]}).amount,null);
  assert.equal(turnCost({...turn,cost:{amount:.02,currency:"USD"}}).amount,.02);
});

test("PROVIDER-PRICE-01: a turn that used nothing cost nothing, also on a model without a price",()=>{
  assert.deepEqual(turnCost(native({provider:"hcnsec",model:"glm-5.3",usage:usage(0,0)})),{amount:0,about:false,by:null,kinds:null,saved:0});
  assert.equal(turnCost(native({provider:"hcnsec",model:"glm-5.3",usage:usage(1,0)})).amount,null);assert.equal(turnCost(null).amount,null);
});

test("USAGE-SAVED-01 a and c: what stored input saved comes from prices, less what storing it cost more, also where the harness named the cost",()=>{
  const price={newInput:3,storing:3.75,stored:.3,output:15,long:null,fast:null},turn=native({usage:usage(1_100_000,0,1_000_000,100_000)});
  near(turnCost(turn,made(price)).saved,2.7-.075,"the item's own turn");
  const claude={runtime:"claude",provider:"claude-default",model:"claude-opus-5-5",at:AT,usage:usage(0,0,1_000_000),cost:{amount:.2,currency:"USD"}};
  assert.deepEqual([turnCost(claude).amount,turnCost(claude).about],[.2,false]);near(turnCost(claude).saved,3.8,"Claude Code's");
  assert.equal(turnCost({...claude,model:"claude-of-tomorrow"}).saved,null);assert.equal(turnCost(turn,made({...price,stored:null})).saved,null);
});

test("USAGE-USED-01 c and h, LEDGER-USAGE-28: a record's tokens read as one meaning of new, storing, stored and written, whichever harness made it",()=>{
  const claude={inputTokens:6,cachedInputTokens:30_000,cacheWriteInputTokens:2000,outputTokens:800,reasoningOutputTokens:0};
  assert.deepEqual(tokensByKind(claude,"claude"),{newInput:6,storing:2000,stored:30_000,output:800,thinking:0});
  assert.deepEqual(tokensByKind({inputTokens:10_000,cachedInputTokens:8000,outputTokens:500,reasoningOutputTokens:200},"codex"),{newInput:2000,storing:0,stored:8000,output:500,thinking:200});
  assert.deepEqual(tokensByKind({inputTokens:1000,cachedInputTokens:5000,outputTokens:200,reasoningOutputTokens:300},"opencode"),{newInput:1000,storing:0,stored:5000,output:500,thinking:300});
  assert.deepEqual(tokensByKind({inputTokens:100,cachedInputTokens:150},"native"),{newInput:0,storing:0,stored:150,output:0,thinking:0});
  assert.deepEqual(tokensByKind(null,"codex"),{newInput:0,storing:0,stored:0,output:0,thinking:0});
});

test("PROVIDER-PRICE-01 b, S3-65: a turn keeps its requests apart by speed and by the length of their prompts",()=>{
  assert.deepEqual([99_000,100_000,100_001,128_001,200_000,250_000,272_001,2_000_000].map(promptLength),[0,0,100_000,128_000,128_000,200_000,272_000,272_000]);
  const requests=[[usage(150_000,400),null],[usage(150_000,600),null],[usage(250_000,2000,150_000),null],[usage(150_000,100),"fast"]];
  const parts=requests.reduce((held,[each,speed])=>withRequest(held,each,speed),null);
  assert.deepEqual(parts,[{speed:null,over:128_000,usage:usage(300_000,1000)},{speed:null,over:200_000,usage:usage(250_000,2000,150_000)},{speed:"fast",over:128_000,usage:usage(150_000,100)}]);
});

test("USAGE-COUNT-01: several costs are one sum, about as soon as one part of it was worked out, and none when nobody knows any",()=>{
  assert.deepEqual(sumOfCosts([{amount:.5,about:false},{amount:null,about:false}]),{amount:.5,about:false});
  assert.deepEqual(sumOfCosts([{amount:.5,about:false},{amount:.25,about:true}]),{amount:.75,about:true});
  assert.deepEqual(sumOfCosts([{amount:null,about:false}]),{amount:null,about:false});assert.deepEqual(sumOfCosts([]),{amount:null,about:false});
  assert.equal(ownPrice({inputPrice:"",outputPrice:null}),null);assert.deepEqual(ownPrice({inputPrice:0,outputPrice:null}),{newInput:0,storing:null,stored:null,output:null});
});
