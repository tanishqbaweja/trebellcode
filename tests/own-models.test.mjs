import test from "node:test";
import assert from "node:assert/strict";
import { addsModel, withCustomModels } from "../src/custom-model-catalog.mjs";
import { withOwnModel } from "../src/own-models.mjs";
import { ownModelsResult } from "../src/ui-protocol/index.mjs";
import { providerStandIn, providerWorld } from "./fixtures/provider-stand-in.mjs";

// The models of the person's own, one changed at a time (docs/ui-spec/19-providers.md PROVIDER-OWN-01, S3-61). Prices are in price-rows.test.mjs.
const luna={harness:"codex",provider:null,id:"gpt-6-luna-preview"},entry=(more={})=>({id:luna.id,name:null,runtime:"codex",provider:null,effort:null,serviceTier:null,added:false,inputPrice:null,outputPrice:null,cacheReadPrice:null,cacheWritePrice:null,...more});
const change=(customModels,body,listed=null)=>withOwnModel({customModels},{of:luna,...body},{listed:()=>listed}).customModels,set=(customModels,fields,listed)=>change(customModels,{action:"set",fields},listed);

test("PROVIDER-OWN-01 a: a model is added by its ID with its name, level and speed, and only what a change names changes after that",()=>{
  const added=set([],{added:true,name:" Luna preview ",thinking:"low",speed:null});assert.deepEqual(added,[entry({added:true,name:"Luna preview",effort:"low"})]);
  assert.deepEqual(set(added,{speed:"fast"}),[entry({added:true,name:"Luna preview",effort:"low",serviceTier:"fast"})]);assert.deepEqual(set(added,{name:null,thinking:null}),[entry({added:true})]);
  // Another harness's model of the same ID, and one of another provider, are others.
  const beside=withOwnModel({customModels:added},{action:"set",of:{harness:"native",provider:"openai",id:luna.id},fields:{added:true}}).customModels;assert.deepEqual([beside.length,beside[0]],[2,added[0]]);
});

test("PROVIDER-OWN-01: another ID keeps everything in its place, and one that is on the list already gets the change there",()=>{
  const first=entry({id:"a",added:true}),one=entry({added:true,name:"Luna preview",effort:"low"}),last=entry({id:"b",added:true,name:"B",inputPrice:2});
  assert.deepEqual(set([first,one,last],{id:"gpt-6-luna-beta"}),[first,{...one,id:"gpt-6-luna-beta"},last]);
  assert.deepEqual(set([first,one,last],{id:"b",name:"Luna"}),[first,{...last,name:"Luna",effort:"low"}]);assert.deepEqual(set([one],{id:luna.id,name:"Same"}),[{...one,name:"Same"}]);
});

test("PROVIDER-OWN-01: a name, a level or a speed for a model its harness lists changes nothing else in the list, and an entry with nothing in it any more goes by itself",()=>{
  const named=set([],{name:"Luna"});assert.deepEqual(named,[entry({name:"Luna"})]);assert.deepEqual(set(named,{name:null}),[]);
  const catalog={models:[luna.id,"other"],metadata:{models:[{id:luna.id,name:"GPT-6 Luna",supportedReasoningEfforts:["low"]},{id:"other",name:"Other"}]}},shown=withCustomModels(catalog,{customModels:named,runtime:"codex"});
  assert.deepEqual([shown.models,shown.metadata.models[0]],[catalog.models,{id:luna.id,name:"Luna",supportedReasoningEfforts:["low"]}]);
});

test("PROVIDER-OWN-01 f: Remove takes a model the person added away with its price, and from one its harness lists the name, the level and the speed while its price stays",()=>{
  const whole={name:"Luna",effort:"low",serviceTier:"fast",inputPrice:1},other=entry({id:"other",added:true});
  assert.deepEqual(change([entry({...whole,added:true}),other],{action:"remove"}),[other]);assert.deepEqual(change([entry({...whole,added:true})],{action:"remove"},true),[entry({inputPrice:1})]);
  assert.deepEqual(change([entry(whole),other],{action:"remove"}),[entry({inputPrice:1}),other]);assert.deepEqual(change([entry({name:"Luna"})],{action:"remove"},true),[]);assert.deepEqual(change([other],{action:"remove"}),[other]);
});

test("PROVIDER-OWN-01 g: one the classic UI saved counts as added while its harness is not known to list it",()=>{
  const {added,...old}=entry();for(const [saved,listed,adds] of [[old,null,true],[old,false,true],[old,true,false],[{...old,inputPrice:1},null,true],[{...old,inputPrice:1},true,false],[{...old,inputPrice:1},false,true],[{...old,added:true},null,true],[{...old,added:false},false,false]])assert.equal(addsModel(saved,listed),adds,JSON.stringify([saved,listed]));
  for(const listed of [false,null])assert.deepEqual(change([{...old,name:"Mine",inputPrice:1}],{action:"remove"},listed),[]);assert.deepEqual(change([{...old,name:"Mine",inputPrice:1}],{action:"remove"},true),[entry({inputPrice:1})]);
});

test("PROVIDER-OWN-01 c, LEDGER-NATIVE-8: an ID that is empty, or an OpenCode model without its provider, is refused at its field with nothing changed, also as a new ID, and one that is saved already is left alone",()=>{
  const sonnet={harness:"opencode",provider:null,id:"sonnet"},refusal={code:"needs-provider",field:"id",message:"An OpenCode model needs its provider in front, as in provider/model."};
  for(const id of ["sonnet","/sonnet","anthropic/"])assert.throws(()=>withOwnModel({},{action:"set",of:{...sonnet,id},fields:{added:true}}),refusal);assert.throws(()=>change([entry()],{action:"set",fields:{id:"  "}}),{code:"no-id",field:"id",message:"Type the model's ID."});
  const good=withOwnModel({},{action:"set",of:{...sonnet,id:"anthropic/sonnet"},fields:{added:true}});assert.equal(good.customModels[0].id,"anthropic/sonnet");assert.throws(()=>withOwnModel(good,{action:"set",of:{...sonnet,id:"anthropic/sonnet"},fields:{id:"sonnet"}}),refusal);
  const old={customModels:[{id:"sonnet",name:"sonnet",runtime:"opencode",provider:null}]};assert.equal(withOwnModel(old,{action:"set",of:sonnet,fields:{name:"Sonnet"}}).customModels[0].name,"Sonnet");
  for(const fields of [{thinking:"not a level"},{added:"yes"}])assert.throws(()=>set([],fields),{code:"no-change"});assert.throws(()=>withOwnModel({},{action:"set",of:{harness:"claude",provider:null,id:"opus"},fields:{thinking:"low"}}),{code:"no-change",field:"thinking"});
});

test("PROVIDER-OWN-01 a, b and g: over the wire a change of one model shows in the lists that were read before, whichever UI made it, and asks no provider again",{timeout:60_000},async t=>{
  const standIn=providerStandIn(),w=await providerWorld(cleanup=>t.after(cleanup),{standIn,secrets:{openai:"openai-good",vyceai:"vyceai-good"}}),reads=()=>standIn.asked.filter(({url})=>/\/models(\?|$)/.test(url)).length;
  const list=async(provider,kept="&kept=1")=>{const {body}=await w.ask(`/api/models?harness=native&provider=${provider}${kept}`);return body.metadata.models.map(({id,name,custom})=>[id,name??id,custom===true])},change=async(provider,body)=>{const answer=await w.ask("/api/own-models",{...body,of:{harness:"native",provider,id:body.id}});if(answer.status===200)ownModelsResult.parse(answer.body);return answer};
  const before=await list("vyceai",""),[known,shown]=before[0];await list("openai","");const asked=reads();assert.ok(asked>0);
  await change("vyceai",{id:known,action:"set",fields:{name:"Mine"}});await change("vyceai",{id:"brand-new",action:"set",fields:{added:true,name:"Brand new"}});
  assert.deepEqual(await list("vyceai"),[[known,"Mine",false],...before.slice(1),["brand-new","Brand new",true]]);assert.equal((await list("openai")).some(([,,custom])=>custom),false,"another provider's list stays as it was");
  await w.ask("/api/settings",{customModels:[{id:"from-classic",name:"from-classic",runtime:"native",provider:"vyceai",effort:null,serviceTier:null}]});assert.deepEqual(await list("vyceai"),[[known,shown,false],...before.slice(1),["from-classic","from-classic",true]]);
  await change("vyceai",{id:"from-classic",action:"remove"});assert.deepEqual(await list("vyceai"),before);assert.equal(reads(),asked);
  const refused=await change("vyceai",{id:" ",action:"set",fields:{added:true}});assert.deepEqual([refused.status,refused.body.code,refused.body.field],[400,"no-id","id"]);
});
