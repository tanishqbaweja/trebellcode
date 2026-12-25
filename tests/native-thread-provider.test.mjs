// A thread of Trebell Native keeps the provider it runs on, whatever is picked in Settings (docs/ui-spec/19-providers.md PROVIDER-CHOOSE-01,
// PROVIDER-KEY-01; 15-wire.md WIRE-SUBMIT-01), and what it sends for a message is the same whichever provider that is.
import test from "node:test";
import assert from "node:assert/strict";
import { onCleanup } from "./fixtures/scripted-acp.mjs";
import { providerStandIn, providerWorld } from "./fixtures/provider-stand-in.mjs";

const SECRETS={openai:"openai-good",anthropic:"anthropic-good",xai:"xai-good"},OPUS="claude-opus-5-5";
const world=(t,options={})=>providerWorld(step=>onCleanup(t,step),{secrets:SECRETS,...options});
/** What was sent, without what differs from one run to the next: the folder it runs in, and the ids. */
const sent=({standIn,root},provider)=>standIn.of(provider,"turn").map(({body,url})=>[url,JSON.stringify(body).replaceAll(JSON.stringify(root).slice(1,-1),"<root>").replaceAll(root.replaceAll("\\","/"),"<root>").replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g,"<id>")]);

test("PROVIDER-CHOOSE-01 c, WIRE-SUBMIT-01: a message to a thread that names no provider goes to the thread's own, a new thread to the one picked, and a named one moves the thread",{timeout:60_000},async t=>{
  const w=await world(t),window=await w.open(),first=await w.send(window,"one",w.project,{model:OPUS,provider:"anthropic"});assert.equal(first.error,undefined,JSON.stringify(first.error));
  const {threadId}=first;assert.equal((await w.ended(window,first.turnId)).status,"completed");
  assert.equal((await w.provider({provider:"xai"})).body.selected,"xai");
  const second=await w.send(window,"two",{threadId},{model:OPUS,provider:null});assert.equal(second.error,undefined,JSON.stringify(second.error));await w.ended(window,second.turnId);
  assert.deepEqual([w.standIn.of("anthropic","turn").length,w.standIn.of("xai","turn").length],[2,0]);
  const fresh=await w.send(window,"three",w.project,{model:"grok-4.7",provider:null});assert.equal(fresh.error,undefined,JSON.stringify(fresh.error));await w.ended(window,fresh.turnId);assert.equal(w.standIn.of("xai","turn").length,1);
  const moved=await w.send(window,"four",{threadId},{model:"grok-4.7",provider:"xai"});assert.equal(moved.error,undefined,JSON.stringify(moved.error));await w.ended(window,moved.turnId);
  const {thread}=await window.request("thread/read",{threadId,includeTurns:false});assert.equal(thread.providerMeta.modelProvider,"xai");
  // Every window hears of it once, as the thread changed to it.
  assert.deepEqual(window.frames.filter(({method,params})=>method==="thread/providerMetadata/updated"&&params.type==="modelProvider").map(({params})=>[params.threadId,params.update]),[[threadId,"xai"]]);assert.deepEqual([w.standIn.of("anthropic","turn").length,w.standIn.of("xai","turn").length],[2,2]);
});

test("PRIN-NATIVE-01: a thread on another provider than the one picked sends that provider, byte for byte, what it sends while that provider is picked",{timeout:120_000},async t=>{
  const records=[];
  for(const picked of ["anthropic","xai"]){
    const w=await world(t,{settings:{modelProvider:picked}}),window=await w.open(),first=await w.send(window,"one",w.project,{model:OPUS,provider:"anthropic",text:"Read parser.js.",thinking:"high"});assert.equal(first.error,undefined,JSON.stringify(first.error));
    await w.ended(window,first.turnId);const second=await w.send(window,"two",{threadId:first.threadId},{model:OPUS,provider:picked==="anthropic"?"anthropic":null,text:"And the offset?",thinking:"high"});await w.ended(window,second.turnId);
    records.push(sent(w,"anthropic"));assert.equal(w.standIn.of("xai","turn").length,0);
  }
  assert.ok(records[0].length>=2);assert.deepEqual(records[1],records[0]);
});

test("PROVIDER-KEY-01 g: removing a key names the threads that work on it and stops them, and leaves a thread on another provider alone",{timeout:60_000},async t=>{
  const standIn=providerStandIn();let release;const held=new Promise(resolve=>{release=resolve});
  const waits=({what,signal})=>what==="turn"?new Promise((resolve,reject)=>{signal?.addEventListener("abort",()=>reject(signal.reason),{once:true});void held.then(()=>resolve(null))}):null;
  standIn.answers.anthropic=waits;standIn.answers.xai=waits;
  const w=await world(t,{standIn}),window=await w.open(),on=async(id,model,provider)=>{const sent=await w.send(window,id,w.project,{model,provider});assert.equal(sent.error,undefined,JSON.stringify(sent.error));return sent};
  const opus=await on("one",OPUS,"anthropic"),grok=await on("two","grok-4.7","xai");
  const threads=async()=>Object.fromEntries((await w.providers()).providers.map(item=>[item.id,item.usedBy.threads]).filter(([,count])=>count));assert.deepEqual(await threads(),{anthropic:1,xai:1});
  const removed=await w.provider({provider:"anthropic",apiKey:"",select:false});assert.deepEqual([removed.status,removed.body.provider.hasKey,removed.body.stoppedChats],[200,false,1]);
  assert.equal((await w.ended(window,opus.turnId)).status,"cancelled");assert.deepEqual(await threads(),{xai:1});release();assert.equal((await w.ended(window,grok.turnId)).status,"completed");
});

test("PROVIDER-KEY-01 f: a saved key that goes where a variable holds one too stops nothing",{timeout:60_000},async t=>{
  const standIn=providerStandIn();let release;const held=new Promise(resolve=>{release=resolve});standIn.answers.anthropic=({what})=>what==="turn"?held.then(()=>null):null;
  const w=await world(t,{standIn,env:{ANTHROPIC_API_KEY:"anthropic-good"}}),window=await w.open(),turn=await w.send(window,"one",w.project,{model:OPUS,provider:"anthropic"});
  const removed=await w.provider({provider:"anthropic",apiKey:"",select:false});assert.deepEqual([removed.status,removed.body.provider.keySource,removed.body.stoppedChats],[200,"environment",undefined]);
  release();assert.equal((await w.ended(window,turn.turnId)).status,"completed");
});

test("PROVIDER-KEY-01 i: a turn whose key its provider no longer takes makes that key read refused, until a test works",{timeout:60_000},async t=>{
  const standIn=providerStandIn();standIn.answers.anthropic=({what})=>what==="turn"?standIn.json({type:"error",error:{type:"authentication_error",message:"invalid x-api-key"}},401):null;
  const w=await world(t,{standIn}),window=await w.open(),turn=await w.send(window,"one",w.project,{model:OPUS,provider:"anthropic"});assert.equal((await w.ended(window,turn.turnId)).status,"failed");
  const state=async()=>{const {test:did,hasKey}=(await w.providers()).providers.find(item=>item.id==="anthropic");return [hasKey,did.ok,did.status,did.reason]};
  assert.deepEqual(await state(),[true,false,401,"invalid x-api-key"]);await w.provider({provider:"anthropic",test:true});assert.deepEqual(await state(),[true,true,200,null]);
});
