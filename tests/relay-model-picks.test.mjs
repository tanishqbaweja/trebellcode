import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { settingsPatch } from "../src/ui-protocol/coexist.mjs";
import { createGuiServer } from "../src/gui-server.mjs";

const cursor="cursor:openai:demo:large",other="cursor:openai:demo",native="native:openai:demo:large";
const effort="modelReasoningEfforts",tier="modelServiceTiers",options="modelOptionValues";
const change=(model,option)=>({model,option});
async function home(t){
  const root=await mkdtemp(join(tmpdir(),"trebell-relay-picks-"));
  t.after(()=>rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:100}));
  return {...process.env,TREBELL_HOME:root,TREBELL_E2E_OFFLINE:"1",TREBELL_HISTORY_DISABLE_CLAUDE:"1"};
}

// The picker uses classic model keys, including the provider in settings, not a Native default or the name
// a harness puts in the provider field of its model list. One stale page may hold all three original maps.
test("WIRE-COEXIST-02: a relay pick uses the harness's validation, including a named variant, and never changes another harness's model",async t=>{
  const env=await home(t),state=new TrebellStateStore(env);
  try{
    const initial=state.updateSettings({[effort]:{[native]:"high",[cursor]:"low"},[tier]:{[native]:"fast","codex:openai:demo":"priority"}});
    state.updateModelPicks({[effort]:{}},[cursor]);
    const keys={"claude:openai:demo":"high","grok:openai:demo":"medium","opencode::org/model":"Variant-A","muse:openai:spark":"ultra"};
    state.updateModelPicks({[effort]:{...initial[effort],...keys}},Object.keys(keys));
    state.updateModelPicks({[effort]:{[cursor]:"medium"}},[cursor]);
    state.updateModelPicks({[tier]:{[cursor]:"fast","claude:openai:demo":"fast"}},[cursor,"claude:openai:demo"]);
    state.updateModelPicks({[tier]:initial[tier]},[cursor]);
    const settings=state.settings();
    assert.deepEqual(settings[effort],{[native]:"high",[cursor]:"medium",...keys});
    assert.deepEqual(settings[tier],{...initial[tier],"claude:openai:demo":"fast"});
    assert.equal(settings.agentRuntime,initial.agentRuntime);assert.equal(settings.modelProvider,initial.modelProvider);
  }finally{state.close()}
});

test("WIRE-COEXIST-02: a stale Cursor context edit or reset cannot undo another window's thinking switch on the same model",async t=>{
  const env=await home(t),state=new TrebellStateStore(env);
  try{
    const original=state.updateSettings({[options]:{[cursor]:{context:"200k",thinking:"true"},[other]:{thinking:"true"}}})[options];
    state.updateModelPicks({[options]:{[cursor]:{thinking:"false"}}},[change(cursor,"thinking")]);
    state.updateModelPicks({[options]:{...original,[cursor]:{...original[cursor],context:"1m"}}},[change(cursor,"context")]);
    assert.deepEqual(state.settings()[options],{[cursor]:{thinking:"false",context:"1m"},[other]:{thinking:"true"}});
    state.updateModelPicks({[options]:{[cursor]:{thinking:"true"}}},[change(cursor,"context")]);
    assert.deepEqual(state.settings()[options][cursor],{thinking:"false"});
    state.updateModelPicks({[options]:{}},[change(cursor,"thinking")]);
    assert.deepEqual(state.settings()[options],{[other]:{thinking:"true"}});
  }finally{state.close()}
  const reopened=new TrebellStateStore(env);
  try{assert.deepEqual(reopened.settings()[options],{[other]:{thinking:"true"}})}finally{reopened.close()}
});

test("WIRE-COEXIST-02: scoped picks fail as a unit for an unsupported level, option or target",async t=>{
  const state=new TrebellStateStore(await home(t));
  try{
    const before=state.updateSettings({[effort]:{[native]:"medium"},[options]:{[cursor]:{context:"1m"}}});
    for(const [body,changed] of [
      [{[effort]:{[cursor]:"ultra"}},[native,cursor]],
      [{[effort]:{"muse::demo":"none"}},["muse::demo"]],
      [{[tier]:{}},["grok::demo"]],[{[effort]:{}},["antigravity::demo"]],[{[tier]:{"codex::demo":"not a tier"}},["codex::demo"]],
      [{[effort]:{}},["claude::"]],[{[effort]:{}},["unknown:openai:demo"]],
      [{[options]:{}},[cursor]],[{[options]:{}},[change(native,"thinking")]],
      [{[options]:{}},[change(cursor,"__proto__")]],[{[options]:{}},[change(cursor,"bad id")]],
      [{[options]:{}},[change(cursor,"context"),change(cursor,"constructor")]],
      [{[options]:{},agentRuntime:"cursor"},[change(cursor,"context")]],
      [{[options]:{[cursor]:null}},[change(cursor,"context")]],
      [{[options]:{[cursor]:{context:{}}}},[change(cursor,"context")]],
      [{[options]:{[cursor]:{context:"x".repeat(129)}}},[change(cursor,"context")]],
      [{[options]:{[cursor]:{context:""}}},[change(cursor,"context")]],
    ]){
      assert.throws(()=>state.updateModelPicks(body,changed),/Invalid model/);
      assert.deepEqual(state.settings(),before);
    }
  }finally{state.close()}
});

test("WIRE-COEXIST-02, LEDGER-COMP-67: a Codex model keeps its level and its speed, Standard too, which is a pick of its own there",async t=>{
  const state=new TrebellStateStore(await home(t)),key="codex:openai:gpt-6-astra";
  try{
    state.updateModelPicks({[effort]:{[key]:"xhigh"}},[key]);state.updateModelPicks({[tier]:{[key]:"priority"}},[key]);
    assert.deepEqual([state.settings()[effort][key],state.settings()[tier][key]],["xhigh","priority"]);
    state.updateModelPicks({[tier]:{[key]:"default"}},[key]);state.updateModelPicks({[effort]:{}},[key]);
    assert.deepEqual([state.settings()[effort]?.[key],state.settings()[tier][key]],[undefined,"default"]);
  }finally{state.close()}
});

test("WIRE-COEXIST-02: neither the model limit nor a model's option limit can discard a choice made in another window",async t=>{
  const state=new TrebellStateStore(await home(t));
  try{
    const full=Object.fromEntries(Array.from({length:16},(_,n)=>["setting"+n,"on"]));
    const all=Object.fromEntries(Array.from({length:499},(_,n)=>["cursor::demo-"+n,{context:"1m"}]));
    const before=state.updateSettings({[options]:{...all,[cursor]:full}});
    assert.equal(Object.keys(before[options]).length,500);
    assert.throws(()=>state.updateModelPicks({[options]:{[other]:{context:"1m"}}},[change(other,"context")]),/500/);
    assert.throws(()=>state.updateModelPicks({[options]:{[cursor]:{context:"1m"}}},[change(cursor,"context")]),/16/);
    assert.deepEqual(state.settings(),before);
    const result=state.updateModelPicks({[options]:{[cursor]:{context:"1m"}}},[change(cursor,"context"),change(cursor,"setting1")]);
    assert.equal(Object.keys(result[options][cursor]).length,16);
    assert.equal(result[options][cursor].setting1,undefined);assert.equal(result[options][cursor].context,"1m");
    assert.equal(result[options][cursor].setting10,"on");
  }finally{state.close()}
});

test("WIRE-COEXIST-02: one typed option map is a settings request but a mixed write or an invalid option is not",()=>{
  for(const values of [{},{[cursor]:{context:"200k",thinking:"false"}}])assert.deepEqual(settingsPatch.parse({[options]:values}),{[options]:values});
  for(const values of [null,[],{[cursor]:"fast"},{[cursor]:{context:""}},{[cursor]:{context:88}},{[cursor]:{"bad id":"on"}}])assert.equal(settingsPatch.safeParse({[options]:values}).success,false);
  assert.equal(settingsPatch.safeParse({[options]:{},[effort]:{}}).success,false);
  assert.equal(settingsPatch.safeParse({[options]:{},defaultPermissionMode:"full"}).success,false);
});

test("the GUI applies only the named relay option, never a stale sibling or an unrelated setting",async t=>{
  const env=await home(t),state=new TrebellStateStore(env);
  try{state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",[options]:{[cursor]:{thinking:"false"}}})}finally{state.close()}
  const gui=await createGuiServer({port:0,mock:true,env,fetchFn:async()=>{throw new Error("No external requests")}});
  try{
    const url=`http://127.0.0.1:${gui.server.address().port}/api/settings`;
    const post=body=>fetch(url,{method:"POST",headers:{"content-type":"application/json","x-trebell-model-picks":encodeURIComponent(JSON.stringify([change(cursor,"context")]))},body:JSON.stringify(body)});
    const patch={[options]:{[cursor]:{context:"1m",thinking:"true"}}};
    const saved=await post(patch);assert.equal(saved.status,200);
    const current=await saved.json();assert.deepEqual(current[options][cursor],{context:"1m",thinking:"false"});
    const failed=await post({...patch,agentRuntime:"cursor"});assert.equal(failed.status,400);
    const result=await (await fetch(url)).json();assert.equal(result.agentRuntime,"native");assert.deepEqual(result[options],current[options]);
  }finally{await gui.close()}
});
