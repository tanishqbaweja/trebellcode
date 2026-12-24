// What the new UI hears of Trebell Native's providers and their keys through /api/providers (docs/ui-spec/19-providers.md PROVIDER-CHOOSE-01,
// PROVIDER-KEY-01): each provider's key and its state on its own, a key tried before it is kept, a code for each refusal, and what a pick or
// a removed key does beside it. Every provider is a stand-in on this computer.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { pickOfProvider } from "../src/provider-answers.mjs";
import { onCleanup } from "./fixtures/scripted-acp.mjs";
import { providerStandIn, providerWorld } from "./fixtures/provider-stand-in.mjs";

const world=async(t,options)=>{const {providers:get,provider:post,...rest}=await providerWorld(step=>onCleanup(t,step),options);return {get,post,...rest}};
const of=(answer,id)=>answer.providers.find(item=>item.id===id);

test("PROVIDER-CHOOSE-01, LEDGER-NATIVE-13: the nine providers come in their order by their names, the makers' own marked, and each says how its key stands and how it did last",async t=>{
  const {get}=await world(t,{env:{GOOGLE_API_KEY:"gemini-good"},secrets:{anthropic:"anthropic-good"}}),answer=await get();
  assert.deepEqual(answer.providers.map(item=>[item.id,item.name,item.official]),[["openai","OpenAI API",true],["anthropic","Anthropic API",true],["gemini","Google Gemini API",true],["xai","xAI API",true],["meta","Meta Model API",true],["agentrouter","AgentRouter",false],["justworker","JustWorker.icu",false],["hcnsec","HCNSec.cn",false],["vyceai","VyceAi",false]]);
  assert.equal(answer.selected,"openai");
  assert.deepEqual(["openai","anthropic","gemini"].map(id=>{const {hasKey,keySource,keyVariable,test:did,usedBy}=of(answer,id);return {hasKey,keySource,keyVariable,did,usedBy}}),[
    {hasKey:false,keySource:null,keyVariable:null,did:null,usedBy:{native:true,profiles:[],shortTexts:false,threads:0}},
    {hasKey:true,keySource:"settings",keyVariable:null,did:null,usedBy:{native:false,profiles:[],shortTexts:false,threads:0}},
    {hasKey:true,keySource:"environment",keyVariable:"GOOGLE_API_KEY",did:null,usedBy:{native:false,profiles:[],shortTexts:false,threads:0}},
  ]);
  assert.doesNotMatch(JSON.stringify(answer),/-good/,"no key is in it");
});

test("PROVIDER-KEY-01, LEDGER-NATIVE-3, LEDGER-NATIVE-14: a key is kept once its provider answered to it, for that provider alone, and its models come with the answer",async t=>{
  const {post,kept,get,standIn}=await world(t),wrong=await post({provider:"xai",apiKey:"xai-wrong",select:false});
  assert.equal(wrong.status,400);assert.deepEqual({...wrong.body,error:null},{error:null,code:"key-refused",status:401,reason:"invalid x-api-key",kept:false});assert.deepEqual(await kept(),{});assert.equal(of(await get(),"xai").keyCheck.status,401);
  const saved=await post({provider:"xai",apiKey:"  xai-good\n",select:false});assert.equal(saved.status,200);
  assert.deepEqual([saved.body.selected,saved.body.provider.id,saved.body.provider.hasKey,saved.body.provider.keyCheck,saved.body.ready,saved.body.error],["openai","xai",true,null,true,null]);
  assert.deepEqual(saved.body.models,["grok-4.5","grok-4.7"]);assert.deepEqual(saved.body.metadata.models.find(row=>row.id==="grok-4.7").reasoningEfforts,["low","medium","high","xhigh"]);
  assert.deepEqual([saved.body.provider.test.ok,saved.body.provider.test.status,saved.body.provider.test.reason],[true,200,null]);assert.deepEqual(await kept(),{xai:"xai-good"});
  assert.deepEqual(standIn.asked.map(({provider,what,key})=>[provider,what,key]),[["xai","list","xai-wrong"],["xai","list","xai-good"]],"one request for each key, to that provider alone");
  assert.equal("agentSnapshot" in saved.body,false,"no harness is asked");assert.doesNotMatch(JSON.stringify([wrong.body,saved.body]),/xai-(?:good|wrong)/);
});

test("PROVIDER-KEY-01 c: a provider that could not answer refuses no key, and the key in use goes on",async t=>{
  const standIn=providerStandIn({answers:{openai:({key})=>key==="openai-new"?standIn.json({error:{message:"The server is busy."}},503):null}}),{post,kept,get}=await world(t,{standIn,secrets:{openai:"openai-good"}});
  const busy=await post({provider:"openai",apiKey:"openai-new",select:false});assert.equal(busy.status,400);assert.deepEqual({...busy.body,error:null},{error:null,code:"key-not-tested",status:503,reason:"The server is busy.",kept:true});
  assert.deepEqual(await kept(),{openai:"openai-good"});assert.equal(of(await get(),"openai").keyCheck,null);
  standIn.answers.openai=()=>{throw Object.assign(new TypeError("fetch failed"),{cause:new Error("getaddrinfo ENOTFOUND api.openai.com")})};
  const away=await post({provider:"openai",apiKey:"openai-new",select:false});assert.deepEqual([away.body.code,away.body.status,away.body.reason],["key-not-tested",null,"Could not reach OpenAI API: getaddrinfo ENOTFOUND api.openai.com"]);
});

test("PROVIDER-KEY-01 e: a relay with one fixed model has its key tested where it serves a list, and keeps it untested where it serves none",async t=>{
  const {post,standIn}=await world(t);
  const untested=await post({provider:"hcnsec",apiKey:"hcnsec-any",select:false});assert.equal(untested.status,400,"the stand-in refuses a key it does not know");
  standIn.answers.hcnsec=()=>standIn.json({error:"not found"},404);
  const kept=await post({provider:"hcnsec",apiKey:"hcnsec-any",select:false});assert.equal(kept.status,200);assert.deepEqual(kept.body.models,["glm-5.3"]);assert.deepEqual([kept.body.provider.test.ok,kept.body.provider.test.status,kept.body.provider.test.reason],[null,404,null]);
});

test("SETTINGS-KEY-01: Test asks the provider again with the key in use, says how it did, and changes nothing",async t=>{
  const {post,kept,get,settings,standIn}=await world(t,{secrets:{anthropic:"anthropic-good"}}),works=await post({provider:"anthropic",test:true});
  assert.deepEqual([works.status,works.body.selected,works.body.provider.test.ok,works.body.models.length],[200,"openai",true,2]);assert.equal((await settings()).modelProvider,"openai");
  standIn.answers.anthropic=()=>standIn.json({error:{message:"This key was revoked."}},401);
  const gone=await post({provider:"anthropic",test:true});assert.equal(gone.status,200);assert.deepEqual([gone.body.provider.test.ok,gone.body.provider.test.reason,gone.body.models],[false,"This key was revoked.",[]]);
  assert.deepEqual(await kept(),{anthropic:"anthropic-good"},"it stays saved until the person replaces or removes it");assert.equal(of(await get(),"anthropic").test.ok,false,"and every window hears it");
});

test("PROVIDER-KEY-01 f, LEDGER-NATIVE-6: a variable's key names its variable and cannot be removed, a saved one takes its place, and it is back once that one goes",async t=>{
  const {post,get}=await world(t,{env:{META_API_KEY:"meta-good"}}),refused=await post({provider:"meta",apiKey:"",select:false});
  assert.deepEqual([refused.status,refused.body.code,refused.body.kept],[400,"key-from-variable",true]);
  const saved=await post({provider:"meta",apiKey:"meta-good",select:false});assert.deepEqual([saved.body.provider.keySource,saved.body.models],["settings",["muse-spark-1.3"]]);
  const back=await post({provider:"meta",apiKey:"",select:false});assert.deepEqual([back.status,back.body.provider.keySource,back.body.provider.keyVariable,back.body.models],[200,"environment","META_API_KEY",["muse-spark-1.3"]]);assert.equal(of(await get(),"meta").hasKey,true);
});

test("SETTINGS-KEY-01 c: a key file that cannot be read is named, no key is saved over it, and no provider is asked",async t=>{
  const {post,home,standIn}=await world(t,{secrets:"{ not json"}),refused=await post({provider:"openai",apiKey:"openai-good",select:false});
  assert.deepEqual([refused.status,refused.body.code,standIn.asked.length],[400,"keys-unreadable",0]);assert.ok(refused.body.error.includes(join(home,"provider-secrets.json")));assert.equal(await readFile(join(home,"provider-secrets.json"),"utf8"),"{ not json");
});

test("PROVIDER-CHOOSE-01 f: a pick takes the other harnesses' saved picks along under its name, and leaves Trebell Native's with the provider they were made for",async t=>{
  const settings={modelReasoningEfforts:{"claude:openai:claude-opus-5-5":"high","native:openai:gpt-6-luna":"low","codex:openai:gpt-6:mini":"medium","claude:anthropic:claude-opus-5-5":"low"},modelServiceTiers:{"cursor:openai:composer-2":"fast"},modelOptionValues:{"cursor:openai:composer-2":{context:"1m"},"cursor:xai:composer-2":{context:"300k"}}};
  const {post,settings:held}=await world(t,{settings,secrets:{anthropic:"anthropic-good"}}),picked=await post({provider:"anthropic"});
  assert.deepEqual([picked.status,picked.body.selected,picked.body.models],[200,"anthropic",["claude-haiku-5-5","claude-opus-5-5"]]);
  const now=await held();assert.equal(now.modelProvider,"anthropic");
  assert.deepEqual(now.modelReasoningEfforts,{"native:openai:gpt-6-luna":"low","claude:anthropic:claude-opus-5-5":"high","codex:anthropic:gpt-6:mini":"medium"});
  assert.deepEqual([now.modelServiceTiers,now.modelOptionValues],[{"cursor:anthropic:composer-2":"fast"},{"cursor:xai:composer-2":{context:"300k"},"cursor:anthropic:composer-2":{context:"1m"}}]);
  assert.deepEqual(picked.body.settings,{modelProvider:"anthropic",modelReasoningEfforts:now.modelReasoningEfforts,modelServiceTiers:now.modelServiceTiers,modelOptionValues:now.modelOptionValues},"a window takes them with the answer");
  assert.deepEqual(pickOfProvider({modelProvider:"openai"},"xai"),{modelProvider:"xai"});
});

test("LEDGER-NATIVE-14: a server started for tests saves a key without asking anyone and lists its stand-in models",async t=>{
  const {post,standIn}=await world(t,{mock:true}),saved=await post({provider:"meta",apiKey:"anything",select:false});
  assert.deepEqual([saved.status,saved.body.provider.hasKey,saved.body.provider.test.ok,standIn.asked.length],[200,true,true,0]);assert.ok(saved.body.models.length>0);
});

test("PROVIDER-KEY-01 i, WIRE-HARNESS-01, HARNESS-STATE-01: every window hears of Trebell Native's provider, its key and what the provider said as it refused one, and of another provider's key nothing",async t=>{
  const {post,open,standIn,ask}=await world(t,{settings:{modelProvider:"anthropic"}}),window=await open();
  const told=()=>window.frames.filter(frame=>frame.method==="trebell/harness/changed"&&frame.params.status?.kind==="native").map(({params:{status}})=>[status.provider,status.state,status.said]);
  const hears=async expected=>{await window.waitFor(()=>JSON.stringify(told().at(-1))===JSON.stringify(expected.at(-1)));assert.deepEqual(told(),expected)};
  const heard=[];const next=async status=>{heard.push(status);await hears(heard)};
  await post({provider:"xai",apiKey:"xai-good",select:false});await post({provider:"anthropic",apiKey:"anthropic-wrong",select:false});
  await post({provider:"anthropic",apiKey:"anthropic-good",select:false});await next(["anthropic","ready",null]);
  await post({provider:"anthropic",test:true});standIn.answers.anthropic=()=>standIn.json({error:{message:"This key was revoked."}},401);
  await post({provider:"anthropic",test:true});await next(["anthropic","key-refused","This key was revoked."]);
  const {harnessStatus,providerReady}=(await ask("/api/bootstrap")).body;assert.deepEqual([harnessStatus.state,harnessStatus.said,providerReady],["key-refused","This key was revoked.",true]);
  delete standIn.answers.anthropic;await post({provider:"anthropic",test:true});await next(["anthropic","ready",null]);
  await post({provider:"xai"});await next(["xai","ready",null]);await post({provider:"xai",apiKey:"",select:false});await next(["xai","no-key",null]);
  assert.doesNotMatch(JSON.stringify(window.frames),/-(?:good|wrong)\b/,"no key goes to a window");
});
