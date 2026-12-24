import test from "node:test";
import assert from "node:assert/strict";
import { MODEL_PRICES, PRICE_PAGES, PRICES_AS_OF, PROMPT_LENGTHS, pricedModel, publicPrice } from "../src/model-prices.mjs";
import { MODEL_PROVIDERS } from "../src/provider-manager.mjs";

const at=day=>Date.parse(`${day}T12:00:00Z`);
const four=({newInput,storing,stored,output})=>[newInput,storing,stored,output];

test("PROVIDER-PRICE-01: every public price names its maker's own page and the day it was read, and no maker but those Trebell Native asks itself is in the list",()=>{
  const official=Object.values(MODEL_PROVIDERS).filter(provider=>provider.official).map(({id})=>id).sort();
  assert.deepEqual([...new Set(MODEL_PRICES.map(({provider})=>provider))].sort(),official);
  assert.deepEqual(Object.keys(PRICE_PAGES).sort(),official);
  for(const {page,read} of Object.values(PRICE_PAGES)){assert.match(page,/^https:\/\//);assert.match(read,/^\d{4}-\d{2}-\d{2}$/);assert.ok(PRICES_AS_OF<=read)}
  for(const row of MODEL_PRICES)assert.equal(new URL(row.page).host,new URL(PRICE_PAGES[row.provider].page).host,row.model);
});

test("PROVIDER-PRICE-01: a price is a number of dollars or none, another length is one a turn's record knows, and a model's rows stand in the order of their days",()=>{
  const last=new Map();
  for(const {provider,model,from,long,fast,...row} of MODEL_PRICES){
    const sets=[row,long,fast,fast?.long].filter(Boolean);
    for(const set of sets){
      assert.ok(set.newInput>0&&set.output>0,`${model} has a price for new input and output`);
      for(const price of [set.storing,set.stored])assert.ok(price===null||price>0,model);
      // What a provider still had costs less than what is new, and what it keeps for later never less.
      assert.ok(set.stored===null||set.stored<set.newInput,model);assert.ok(set.storing===null||set.storing>=set.newInput,model);
    }
    for(const set of [long,fast?.long])if(set)assert.ok(PROMPT_LENGTHS.includes(set.over),model);
    const key=`${provider}/${model}`,before=last.get(key);
    assert.ok(before===undefined||(before??"")<from,`${key} has its rows in the order of their days`);last.set(key,from);
  }
});

test("PROVIDER-PRICE-01: the prices are those of the makers' pages",()=>{
  const now=at("2026-12-25"),of=(id,maker)=>publicPrice(id,{maker,at:now});
  assert.deepEqual(four(of("gpt-6.2-sol","openai")),[2,2.5,.1,10]);
  assert.deepEqual([of("gpt-6.2-sol").long.over,four(of("gpt-6.2-sol").long)],[272_000,[4,5,.2,15]]);
  assert.deepEqual([four(of("gpt-6.2-sol").fast),four(of("gpt-6.2-sol").fast.long)],[[4,5,.2,20],[8,10,.4,30]]);
  assert.deepEqual([four(of("claude-opus-5-5","anthropic")),four(of("claude-opus-5-5").fast),of("claude-opus-5-5").long],[[4,5,.2,20],[8,10,.4,40],null]);
  assert.deepEqual([of("claude-haiku-5-5").long.over,four(of("claude-haiku-5-5")),four(of("claude-haiku-5-5").long)],[100_000,[.1,.125,.01,.5],[.5,.625,.05,2.5]]);
  assert.deepEqual([four(of("grok-4.7","xai")),four(of("grok-4.7").long)],[[2,null,.5,6],[4,null,1,12]]);
  assert.deepEqual([four(of("muse-ember-1.0","meta")),four(of("muse-ember-1.0").long)],[[.1,null,.004,.5],[.3,null,.012,1.5]]);
  assert.deepEqual([of("gpt-5.5").fast.long,of("gpt-5.4-nano").fast,of("claude-opus-4-8").fast],[null,null,null]);
});

test("PROVIDER-PRICE-01 g: a price that changes counts from its day on, and a name with no known price before a day has none till then",()=>{
  const flash=day=>four(publicPrice("gemini-3.8-flash",{at:at(day)}));
  assert.deepEqual([flash("2026-06-01"),flash("2026-12-31"),flash("2027-01-01"),flash("2027-03-01")],[[.75,null,.075,3.75],[.75,null,.075,3.75],[1.5,null,.15,7.5],[1.5,null,.15,7.5]]);
  assert.equal(publicPrice("gemini-4-argon",{at:at("2026-12-14")}),null);
  assert.deepEqual(four(publicPrice("gemini-4-argon",{at:at("2026-12-15")})),four(publicPrice("gemini-4-carbon",{at:at("2026-12-15")})));
});

test("PROVIDER-PRICE-01 h: a model is known by its maker's ID, letter case, the maker's name in front, a date at the end and [1m] aside, and by nothing that only looks like it",()=>{
  const luna="gpt-6-luna",names=id=>pricedModel(id)?.rows[0].model??null;
  for(const id of [luna,"GPT-6-Luna","openai/gpt-6-luna","gpt-6-luna-20251001","gpt-6-luna-2025-10-01"])assert.equal(names(id),luna,id);
  assert.equal(names("claude-opus-5-5[1m]"),"claude-opus-5-5");assert.equal(names("claude-haiku-4-5-20251001"),"claude-haiku-4-5");
  assert.equal(names("models/gemini-4-carbon"),"gemini-4-carbon");assert.equal(names("grok-4.7-latest"),"grok-4.7");
  for(const id of ["gpt-6-luna-acme","luna","anthropic/gpt-6-luna","openrouter/openai/gpt-6-luna","acme/gpt-6-luna","glm-5.3","",null])assert.equal(names(id),null,String(id));
  // Trebell Native asks one maker, whose own model it has to be.
  assert.equal(pricedModel(luna,"anthropic"),null);assert.equal(pricedModel("openai/gpt-6-luna","anthropic"),null);assert.equal(pricedModel(luna,"openai").provider,"openai");
});
