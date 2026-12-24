// An additional reply capability is separate from the original Cursor-only grant. The client asks explicitly;
// a view-only socket and previous clients do not acquire another way of starting a turn.
import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { frameIssues, helloResult } from "../src/ui-protocol/index.mjs";
import { acpRelay, scriptedAcp, select, onCleanup } from "./fixtures/scripted-acp.mjs";
import { nextHello, openWindow, submitOf, submissionEnd, submissionFrames } from "./fixtures/next-window.mjs";

const submit="trebell/turn/submit";
const message=text=>({update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text}}});
const refused=async()=>{throw new Error("Use the scripted ACP process only.")};
const calls=(log,name)=>log.filter(item=>item.method===name).map(item=>item.params);
const supported=["grok","antigravity"];
const optIn=(kinds=supported)=>({...nextHello(),acpReplies:kinds});

async function fixture(t,kind,patch={}){
  const grok=kind==="grok",model=grok?"grok-4.7":"gemini-3.8-flash-high",profile=kind+"-review";
  const models={currentModelId:model,availableModels:[{modelId:model,name:"Review model",...(grok?{_meta:{reasoningEffort:"high",reasoningEfforts:[{value:"low"},{value:"high",default:true}]}}:{})}]};
  const configOptions=grok?[]:[select("mode","mode","default",["default","auto_edit","yolo"]),select("model","model",model,[model])];
  const fx=await scriptedAcp(t,{
    initialize:{protocolVersion:1,agentCapabilities:{loadSession:true,sessionCapabilities:{resume:{}}}},
    sessionNew:{models,configOptions},sessionResume:{models,configOptions},
    prompts:[{steps:[message("First answer.")]},{steps:[message("Second answer.")]}],
  });
  const env={...fx.env,TREBELL_HOME:join(fx.root,"home"),TREBELL_E2E_OFFLINE:"1",TREBELL_HISTORY_DISABLE_CLAUDE:"1"};
  const state=new TrebellStateStore(env);
  onCleanup(t,()=>state.close());
  state.updateSettings({agentRuntime:kind,agentRuntimeInstanceId:profile,agentRuntimeInstances:[{kind,id:profile,enabled:true,displayName:"Review"}],activeEnvironmentId:null,continueThreadsAfterRestart:false});
  state.touchProject(fx.root,{environmentId:null});
  const manager=new AgentRuntimeManager({state,env,runFn:refused,fetchImpl:refused});
  const status=async instance=>({id:instance.id,name:kind,available:instance.kind===kind,authenticated:true,version:"fixture"});
  t.mock.method(manager,"probe",status);t.mock.method(manager,"recheck",status);
  t.mock.method(manager,"models",refused);t.mock.method(manager,"executable",()=>process.execPath);
  t.mock.method(manager,"childEnv",()=>({...env}));
  const launches=[];
  t.mock.method(manager,"acpArgs",instance=>{assert.equal(instance.id,profile);launches.push(instance.id);return [...fx.args]});
  const records=[],journal={record(){},recordProtocol(entry){if(entry.direction==="client")records.push(entry)}};
  const row={id:model,name:"Review model",provider:kind,...(grok?{reasoningEfforts:["low","high"]}:{})};
  const catalog={agentRuntime:kind,ready:true,models:[model],metadata:{agentRuntime:kind,provider:kind,models:[row]}};
  const relay=await acpRelay(t,kind,fx,{runtimeManager:manager,state,journal,harnessTextSegments:["cursor",...supported],relaySubmit:["cursor"],acpReplies:supported,
    submitServices:{models:()=>catalog,cloneJob:()=>null,checkpoint:()=>({id:"capture"}),linkCheckpoint:()=>({}),contextPacket:()=>({skipped:true}),...patch}});
  const thread=relay.threadStore.create({runtime:kind,cwd:fx.root,model,providerSessionId:"existing-session",providerMeta:{runtimeInstanceId:profile,environmentId:null,permissionProfile:"supervised"}});
  relay.threadStore.update(thread.id,{runtimeInstanceId:profile});
  const open=async hello=>{const window=await openWindow(relay.url,hello);onCleanup(t,()=>window.close());return window};
  const draft=(id,patch={})=>submitOf({clientMessageId:id,target:{threadId:thread.id},harness:kind,provider:null,model,permissionMode:"supervised",text:"Check the parser",...patch});
  return {fx,state,model,profile,launches,records,open,draft,threadId:thread.id,store:relay.threadStore};
}

test("the ACP reply opt-in cannot widen an older window or grant a send on a partial or remote reader",async t=>{
  const f=await fixture(t,"grok"),enabled=await f.open(optIn());
  assert.deepEqual(enabled.hello.acpReplies,supported);assert.deepEqual(helloResult.parse(enabled.hello),enabled.hello);
  for(const bad of [[],"grok",["grok","grok"],["native"],["grok","cursor"],["codex"],[null]]){
    const view=await f.open(optIn(bad));assert.equal(view.hello.acpReplies,undefined);
    assert.deepEqual(view.hello.relayThreads,enabled.hello.relayThreads);
    assert.deepEqual(await view.request("trebell/hello",optIn()),view.hello);
    assert.equal(helloResult.safeParse({...enabled.hello,acpReplies:bad}).success,false);
  }
  for(const missing of ["submit","segments","timeline","streamIdentity","itemRead"]){
    const hello=optIn();hello.accepts=hello.accepts.filter(name=>name!==missing);
    assert.equal((await f.open(hello)).hello.acpReplies,undefined);
  }
  f.state.updateSettings({activeEnvironmentId:"away"});
  assert.equal((await f.open(optIn())).hello.acpReplies,undefined);
  assert.equal((await submissionEnd(enabled,(await enabled.request(submit,f.draft("stale"))).submissionId)).params.reason,"refused");
  assert.deepEqual(await f.fx.log(),[]);assert.deepEqual(f.launches,[]);
});

test("a Grok reply cannot start a separate automatic command through an ordinary send grant",{timeout:30_000},async t=>{
  const f=await fixture(t,"grok"),owner=await f.open(optIn(["grok"]));
  f.state.updateSettings({autoCompactContext:true,autoCompactThresholdPercent:85});
  f.store.update(f.threadId,{tokenUsage:{last:{inputTokens:900},modelContextWindow:1000}});
  const params=f.draft("needs-compaction"),end=await submissionEnd(owner,(await owner.request(submit,params)).submissionId);
  assert.equal(end.params.reason,"refused");assert.equal(end.params.error.code,"not-yet");
  assert.deepEqual(end.params.draft,params.draft);assert.deepEqual(calls(f.records,"thread/compact/start"),[]);
  assert.deepEqual(f.store.get(f.threadId).turns,[]);assert.deepEqual(await f.fx.log(),[]);
});

for(const kind of supported){
  test(`a reader of ${kind}, old hello and other profile stay passive until an exact reply is possible`,{timeout:30_000},async t=>{
    const f=await fixture(t,kind),classic=await f.open(null);
    const old=await f.open(nextHello()),other=await f.open(optIn(supported.filter(item=>item!==kind)));
    assert.deepEqual(old.hello.relaySubmit,["cursor"]);assert.equal(old.hello.acpReplies,undefined);
    for(const [i,window] of [old,other].entries()){
      assert.equal((await window.request("trebell/thread/view",{threadId:f.threadId})).thread.runtime,kind);
      const {params}=await submissionEnd(window,(await window.request(submit,f.draft("old-"+i))).submissionId);
      assert.equal(params.reason,"refused");assert.equal(params.error.code,"harness-not-supported");
    }
    const next=await f.open(optIn([kind]));assert.deepEqual(next.hello.acpReplies,[kind]);
    await assert.rejects(classic.request(submit,f.draft("classic")),{code:-32601});
    for(const [index,patch] of [{followUp:"steer"},{followUp:"queue"},{target:{general:true}},{collaborationMode:"plan"},{providerAgent:"unexpected"}].entries()){
      const {params}=await submissionEnd(next,(await next.request(submit,f.draft("unsupported-"+index,patch))).submissionId);
      assert.equal(params.reason,"refused");
    }
    f.state.updateSettings({agentRuntimeInstanceId:kind+"-default"});
    const mismatch=await submissionEnd(next,(await next.request(submit,f.draft("wrong"))).submissionId);
    assert.equal(mismatch.params.reason,"refused");assert.equal(mismatch.params.error.code,"harness-switching");
    assert.deepEqual(f.launches,[]);assert.deepEqual(await f.fx.log(),[]);assert.deepEqual(f.store.get(f.threadId).turns,[]);
  });
  for(const change of ["profile","cancel"])test(`a ${kind} reply blocked at the checkpoint respects a late ${change}`,{timeout:30_000},async t=>{
    const gate=Promise.withResolvers(),called=Promise.withResolvers();
    const f=await fixture(t,kind,{checkpoint:async()=>{called.resolve();return gate.promise}}),owner=await f.open(optIn());
    const params=f.draft("held"),accepted=await owner.request(submit,params),end=submissionEnd(owner,accepted.submissionId);
    try{
      await Promise.race([called.promise,end.then(frame=>assert.fail(JSON.stringify(frame.params)))]);
      if(change==="cancel")assert.deepEqual(await owner.request("trebell/submission/cancel",accepted),{cancelled:true});
      else f.state.updateSettings({agentRuntimeInstanceId:kind+"-default"});
    }finally{gate.resolve({id:"saved"})}
    const result=(await end).params;
    assert.deepEqual([result.reason,result.draft],[change==="cancel"?"cancelled":"refused",params.draft]);
    assert.deepEqual(f.store.get(f.threadId).turns,[]);assert.deepEqual(await f.fx.log(),[]);
  });
  test(`a local ${kind} reply uses its own resumed session, access and model choices exactly once`,{timeout:30_000},async t=>{
    const f=await fixture(t,kind),owner=await f.open(optIn([kind])),viewer=await f.open(nextHello()),classic=await f.open(null);
    const grok=kind==="grok";
    const params=f.draft("first",grok?{thinking:"low"}:{permissionMode:"edits"});
    const accepted=await owner.request(submit,params),end=await submissionEnd(owner,accepted.submissionId);
    assert.equal(end.params.state,"done",JSON.stringify(end.params));
    assert.deepEqual(await owner.request(submit,params),accepted);
    const completed=async(window,id)=>(await window.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.id===id)).params.turn;
    const first=await completed(owner,end.params.turnId);assert.equal(first.status,"completed");
    assert.deepEqual(first.items.filter(item=>item.type==="textSegment").map(item=>[item.text,item.phase]),[["First answer.","final"]]);
    assert.equal(first.items[0].clientId,params.clientMessageId);assert.equal(first.permissionProfile,params.permissionMode);
    assert.deepEqual((await completed(viewer,first.id)).items,first.items);
    assert.equal((await completed(classic,first.id)).items.some(item=>item.type==="textSegment"),false);
    assert.deepEqual(submissionFrames(viewer,accepted.submissionId),[]);
    for(const frame of submissionFrames(owner,accepted.submissionId))assert.deepEqual(frameIssues(frame,{from:"server"}),[]);
    const next=await owner.request(submit,f.draft("second")),again=await submissionEnd(owner,next.submissionId);
    assert.equal(again.params.state,"done");assert.equal((await completed(owner,again.params.turnId)).status,"completed");
    const log=await f.fx.log(),starts=calls(f.records,"turn/start");
    assert.equal(starts.length,2);assert.deepEqual(starts.map(entry=>entry.model),[f.model,f.model]);
    assert.deepEqual(calls(log,"session/resume").map(entry=>entry.sessionId),["existing-session"]);
    assert.deepEqual(calls(log,"session/prompt").map(entry=>entry.sessionId),["existing-session","existing-session"]);
    for(const name of ["authenticate","session/new","session/load"])assert.deepEqual(calls(log,name),[]);
    if(grok)assert.deepEqual(calls(log,"session/set_model").map(entry=>entry._meta?.reasoningEffort),["low","high"]);
    else assert.deepEqual(calls(log,"session/set_config_option").filter(item=>item.configId==="mode").map(item=>item.value),["auto_edit","default"]);
    for(const start of starts)for(const key of ["modelProvider","serviceTier","modelOptions","collaborationMode"])assert.equal(Object.hasOwn(start,key),false,key);
  });
}
