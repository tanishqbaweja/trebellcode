import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { writeFile } from "node:fs/promises";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { createGuiServer } from "../src/gui-server.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { onCleanup, scriptedAcp, select } from "./fixtures/scripted-acp.mjs";
import { EVERY_FEATURE, openWindow } from "./fixtures/timeline-window.mjs";

// S2-2: exercise the GUI server's own choice of relay options. Only the executable and its discovery are replaced.
// A bare test relay may still choose to publish the old merged stream to every client.
test("WIRE-STREAM-01: a GUI server gives a new window the live Cursor segment and a classic window the unmodified stream",{timeout:60_000},async t=>{
  const first="The parser handles ",last="two inputs.";
  const say=text=>({update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text}}});
  const fx=await scriptedAcp(t,{
    initialize:{protocolVersion:1,agentCapabilities:{loadSession:true}},
    sessionNew:{sessionId:"cursor-fixture",configOptions:[select("mode","mode","agent",["agent","plan","ask"]),select("model","model","default",[["default","Auto"]])]},
    prompts:[{steps:[say(first),{waitForRelease:true},say(last)]}],
  });
  const env={...fx.env,TREBELL_HOME:join(fx.root,"home"),TREBELL_E2E_OFFLINE:"1",TREBELL_HISTORY_DISABLE_CLAUDE:"1"};
  const state=new TrebellStateStore(env);
  try{state.updateSettings({agentRuntime:"cursor",agentRuntimeInstanceId:"cursor-default",activeEnvironmentId:null,continueThreadsAfterRestart:false})}
  finally{state.close()}
  const manager=AgentRuntimeManager.prototype;
  t.mock.method(manager,"probe",async instance=>({id:instance.id,name:instance.kind,available:instance.kind==="cursor",authenticated:true,version:"fixture"}));
  t.mock.method(manager,"executable",()=>process.execPath);
  t.mock.method(manager,"acpArgs",instance=>{assert.equal(instance.kind,"cursor");return [...fx.args]});
  const childEnv=manager.childEnv;
  t.mock.method(manager,"childEnv",function(instance,options){
    const values=childEnv.call(this,instance,options);
    return instance.kind==="cursor"?{...values,TREBELL_ACP_LOG:env.TREBELL_ACP_LOG,TREBELL_ACP_SCENARIO:env.TREBELL_ACP_SCENARIO}:values;
  });
  const gui=await createGuiServer({port:0,mock:true,mockAgentRelay:true,env,fetchFn:async()=>{throw new Error("No network for this test.")}});
  onCleanup(t,()=>gui.close());
  const url=`ws://127.0.0.1:${gui.server.address().port}/api/agent/ws`;
  const classic=await openWindow(url);onCleanup(t,()=>classic.close());
  const next=await openWindow(url,EVERY_FEATURE);onCleanup(t,()=>next.close());
  const {thread:{id:threadId,runtime}}=await classic.request("thread/start",{cwd:fx.root,permissionProfile:"supervised"});
  assert.equal(runtime,"cursor");
  const {turn:{id:turnId}}=await classic.request("turn/start",{threadId,input:[{type:"text",text:"Explain the parser."}]});
  const text=frame=>frame.method==="item/agentMessage/delta"&&frame.params.turnId===turnId;
  const itemId=`segment-${turnId}-1`;
  try{
    assert.deepEqual((await classic.waitFor(text)).params,{threadId,turnId,delta:first});
    assert.deepEqual((await next.waitFor(text)).params,{threadId,turnId,itemId,offset:0,delta:first});
    const read=await next.request("trebell/item/read",{threadId,turnId,itemId});
    assert.equal(read.open,true);assert.equal(read.item.text,first);
  }finally{await writeFile(env.TREBELL_ACP_SCENARIO+".released","",{flag:"wx"})}
  for(const window of [next,classic]){
    const {params:{turn}}=await window.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.id===turnId);
    assert.equal(turn.status,"completed");
    assert.equal(window.frames().filter(text).map(frame=>frame.params.delta).join(""),first+last);
    assert.deepEqual(turn.items.filter(item=>item.type==="textSegment"||item.type==="agentMessage").map(item=>[item.id,item.text]),[[window===next?itemId:`assistant-${turnId}`,first+last]]);
  }
});
