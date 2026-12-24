// WIRE-HELLO-01 and WIRE-SUBMIT-01 to 05. A transcript reader is not a sender. Exercise the socket, the stored
// thread and the scripted ACP process together so a successful receipt alone cannot stand in for a delivered prompt.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { AcpAgentSession } from "../src/acp-agent-session.mjs";
import { AcpClient } from "../src/acp-client.mjs";
import { materializeAgentFork } from "../src/agent-relay.mjs";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { CheckpointService } from "../src/checkpoint-service.mjs";
import { createGuiServer } from "../src/gui-server.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { frameIssues, helloResult } from "../src/ui-protocol/index.mjs";
import { HARNESS_SENDERS } from "../src/relay-thread-view.mjs";
import { nextHello, openWindow, submissionEnd, submissionFrames, submitOf } from "./fixtures/next-window.mjs";
import { acpRelay, onCleanup, replyTo, scriptedAcp, select } from "./fixtures/scripted-acp.mjs";

const method="trebell/turn/submit",approval="item/tool/requestApproval",profile="cursor-default",other="cursor-other";
const readFeatures=["timeline","streamIdentity","segments","itemRead"],minimum=[...readFeatures,"submit"];
const model="parser-fast",row={id:model,name:"Parser Fast",provider:"cursor",agent:"Cursor",reasoningEfforts:["low","high"],serviceTiers:["fast"],modelOptions:[
  {id:"context",type:"select",choices:[{value:"300k"},{value:"1m"}]},{id:"thinking",type:"boolean"},
]};
const catalog={agentRuntime:"cursor",ready:true,models:[model],metadata:{agentRuntime:"cursor",provider:"cursor",models:[row]}};
const settings={agentRuntime:"cursor",agentRuntimeInstanceId:profile,activeEnvironmentId:null,continueThreadsAfterRestart:false,
  agentRuntimeInstances:[{kind:"cursor",id:other,enabled:true,displayName:"Other"}]};
// A window that can drive Cursor asks for it. The rules every harness shares are checked for all of them in harness-sends.test.mjs.
const asks=(answers=[])=>({...nextHello(answers),harnessSends:["cursor"]});
const profileOff={agentRuntimeInstances:[...settings.agentRuntimeInstances,{kind:"cursor",id:profile,enabled:false}]};
const say=text=>({update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text}}});
const sent=(log,method)=>log.filter(entry=>entry.method===method).map(entry=>entry.params);
const draft=(threadId,clientMessageId,patch={})=>submitOf({clientMessageId,target:{threadId},text:"Check parser.js",harness:"cursor",model,provider:null,permissionMode:"supervised",...patch});
const finish=async(window,accepted)=>(await submissionEnd(window,accepted.submissionId)).params;
const send=async(window,params)=>finish(window,await window.request(method,params));
const completed=async(window,turnId)=>(await window.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.id===turnId)).params.turn;
const blocked=async()=>{throw new Error("Only the scripted local harness is available.")};

async function project(t,scenario={}){
  const fx=await scriptedAcp(t,{
    initialize:{protocolVersion:1,agentCapabilities:{loadSession:true}},
    sessionNew:{configOptions:[
      select("mode","mode","agent",["agent","plan","ask"]),select("model","model","default",[["default","Auto"],[model,row.name]]),
      select("effort","thought_level","low",["low","high"]),select("fast","model_config","false",["false","true"]),
      select("context","model_config","300k",["300k","1m"]),select("thinking","thought_level","true",["false","true"]),
    ]},prompts:[{steps:[say("Checked.")]}],...scenario,
  });
  const env={...fx.env,TREBELL_HOME:join(fx.root,"home"),TREBELL_E2E_OFFLINE:"1",TREBELL_HISTORY_DISABLE_CLAUDE:"1"};
  delete env.CLAUDE_CONFIG_DIR;
  const cwd=join(fx.root,"parser project");await mkdir(cwd);await writeFile(join(cwd,"parser.js"),"export const offset=1;\n");
  const file=async(name,mime="text/plain")=>{const path=join(fx.root,name);await writeFile(path,"Notes\n");return {path,name,mime,size:6}};
  return {fx,env,cwd,file};
}

// Keep the manager's real profile lookup, including its fallback when the saved selection disappears. Neither
// discovery nor a failed start's recheck may reach the installed harness. Only the scripted executable can start.
function scriptedManager(t,manager,{fx,env}){
  const status=async instance=>({id:instance.id,name:instance.kind,available:["cursor","native"].includes(instance.kind),authenticated:true,version:"fixture"});
  const probe=t.mock.method(manager,"probe",status);
  t.mock.method(manager,"recheck",status);
  t.mock.method(manager,"executable",()=>process.execPath);
  t.mock.method(manager,"childEnv",()=>({...env}));
  const args=t.mock.method(manager,"acpArgs",instance=>{assert.equal(instance.kind,"cursor");return [...fx.args]});
  return {probe,args};
}
function seed(store,cwd,{runtime="cursor",instance=profile,stored=instance,environmentId=null}={}){
  const thread=store.create({runtime,cwd,providerSessionId:"prior-conversation",model:"default",providerMeta:{runtimeInstanceId:stored,environmentId,permissionProfile:"supervised"}});
  return store.update(thread.id,{runtimeInstanceId:instance}).id;
}
async function relayOn(t,{scenario,services={},options={}}={}){
  const folder=await project(t,scenario),{fx,env,cwd}=folder,state=new TrebellStateStore(env);
  let store;onCleanup(t,()=>{store?.close();state.close()});
  state.updateSettings(settings);state.touchProject(cwd,{environmentId:null});
  // The remote selection is only a marker. No host, transport or remote command exists in this test.
  const environments={get:id=>id==="away"?{id,type:"ssh"}:null};
  const runtimeManager=new AgentRuntimeManager({state,env,environments,runFn:blocked,fetchImpl:blocked});
  t.mock.method(runtimeManager,"models",blocked);
  const mocks=scriptedManager(t,runtimeManager,folder),asked=[],calls=[];
  const journal={record(){},recordProtocol(entry){if(entry.direction==="client")asked.push(entry)}};
  const operations={models:()=>catalog,cloneJob:()=>null,environmentAvailable:id=>Boolean(environments.get(id)),validateAttachments:()=>({}),
    checkpoint:()=>({id:"capture"}),linkCheckpoint:()=>({}),contextPacket:()=>({skipped:true}),...services};
  const submitServices=Object.fromEntries(Object.entries(operations).map(([name,run])=>[name,(...args)=>{calls.push([name,...args]);return run(...args)}]));
  const relay=await acpRelay(t,"cursor",fx,{runtimeManager,state,environments,journal,submitServices,harnessTextSegments:["cursor","grok"],harnessSends:HARNESS_SENDERS,...options});
  store=relay.threadStore;
  const open=async(hello=asks(),options)=>{const window=await openWindow(relay.url,hello,options);onCleanup(t,()=>window.close());return window};
  const threadId=seed(store,cwd);
  const untouched=async()=>{
    assert.deepEqual(asked.filter(entry=>["thread/start","turn/start","turn/steer","thread/queue/add"].includes(entry.method)),[]);
    assert.equal(mocks.probe.mock.callCount(),0);assert.deepEqual(await fx.log(),[]);assert.deepEqual(store.get(threadId).turns,[]);
  };
  return {...folder,...mocks,state,store,open,threadId,calls,asked,untouched,runtimeManager,environments};
}
async function refused(window,params,code){
  const end=await send(window,params);
  assert.equal(end.reason,"refused",JSON.stringify(end));assert.deepEqual(end.draft,params.draft);
  assert.deepEqual(frameIssues({method:"trebell/submission/failed",params:end},{from:"server"}),[]);
  if(code)assert.equal(end.error.code,code);
  const read=await window.request("trebell/submission/read",{submissionId:end.submissionId});
  assert.deepEqual([read.state,read.reason,read.error,read.draft],["failed","refused",end.error,params.draft]);
  return end;
}


for(const [name,options] of [
  ["a bare relay",{harnessTextSegments:[],harnessSends:undefined,submitServices:{}}],
  ["a reader with submit services but no opt-in",{harnessSends:undefined}],
  ["a reader with no model service",{submitServices:{}}],
  ["a relay without a Cursor reader",{harnessTextSegments:["grok"]}],
  ["an invalid opt-in",{harnessSends:"cursor"}],
  ["another owner",{harnessSends:["grok"]}],
])test(`${name} cannot grant or take a Cursor send`,async t=>{
  const f=await relayOn(t,{options}),window=await f.open();
  assert.equal(Object.hasOwn(window.hello,"harnessSends"),false);
  if(window.hello.relayThreads?.includes("cursor"))assert.equal((await window.request("trebell/thread/view",{threadId:f.threadId})).thread.runtime,"cursor");
  await refused(window,{...draft(f.threadId,"no-grant"),harnessSends:["cursor"]},"harness-not-supported");
  assert.deepEqual(f.calls,[]);await f.untouched();
});

test("a Cursor grant stays on its own socket and a second hello cannot widen a partial handshake",async t=>{
  const f=await relayOn(t),full=await f.open({protocol:1,accepts:minimum,harnessSends:["cursor"]}),classic=await f.open(null);
  assert.deepEqual(full.hello.relayThreads,["cursor","grok"]);assert.deepEqual(full.hello.harnessSends,["cursor"]);
  assert.deepEqual(helloResult.parse(full.hello),full.hello);
  await assert.rejects(classic.request(method,draft(f.threadId,"classic")),{code:-32601});
  for(const missing of minimum){
    const partial=await f.open({protocol:1,accepts:minimum.filter(name=>name!==missing),harnessSends:["cursor"]});
    assert.equal(Object.hasOwn(partial.hello,"harnessSends"),false,missing);
    assert.deepEqual(await partial.request("trebell/hello",asks()),partial.hello);
    if(missing==="submit"){
      assert.deepEqual(partial.hello.relayThreads,full.hello.relayThreads);
      await assert.rejects(partial.request(method,draft(f.threadId,missing)),{code:-32601});
    }else await refused(partial,draft(f.threadId,missing),"harness-not-supported");
  }
  assert.deepEqual(f.calls,[]);await f.untouched();
});

test("an existing Cursor thread gets the classic turn choices, full evidence and ordered files, then streams a paused command",{timeout:30_000},async t=>{
  const toolCall={toolCallId:"check",title:"Run parser checks",kind:"execute",rawInput:{command:"check-parser"}};
  const steps=[say("Checking."),{request:{method:"session/request_permission",params:{sessionId:"$sessionId",toolCall,options:[
    {optionId:"once",kind:"allow_once",name:"Allow"},{optionId:"no",kind:"reject_once",name:"Decline"},
  ]}}},{update:{sessionUpdate:"tool_call",...toolCall,status:"in_progress",rawOutput:{stdout:"first\n",stderr:""}}},{waitForRelease:true},
  {update:{sessionUpdate:"tool_call_update",toolCallId:"check",status:"completed",rawOutput:{stdout:"first\nlast\n",stderr:""}}},say("Done.")];
  const packet={id:"parser",items:[{path:"parser.js"}],tokenEstimate:42,instructionInjection:"Keep the public API.",untrustedInjection:"Full evidence: export const offset=1;"};
  const f=await relayOn(t,{scenario:{prompts:[{steps},{steps:[say("Read it.")]}]},services:{contextPacket:()=>packet}});
  const {threadId,cwd,fx}=f,classic=await f.open(null,{answer:()=>({decision:"decline"})});
  const next=await f.open(asks([approval]),{answer:message=>message.method===approval?{decision:"accept"}:undefined});
  const files=[await f.file("last.txt"),await f.file("image.PNG","image/png"),await f.file("first.txt")],paths=files.map(file=>file.path);
  f.state.updateSettings({autoCompactContext:true,modelReasoningEfforts:{["cursor::"+model]:"low"},modelServiceTiers:{["cursor::"+model]:"fast"},modelOptionValues:{["cursor::"+model]:{context:"300k",thinking:"true"}}});
  f.store.update(threadId,{model,tokenUsage:{last:{inputTokens:900},modelContextWindow:1000}});
  const params=draft(threadId,"ordered",{attachments:files,contextChips:[{type:"mention",path:"parser.js"},{type:"mention",path:paths[0]}],
    thinking:"high",speed:"fast",modelOptions:{context:"1m",thinking:"false"},collaborationMode:"plan",cwd:fx.root});
  const sending=next.request(method,params),accepted=await sending;
  let turnId;
  try{
    const end=await finish(next,accepted);turnId=end.turnId;
    assert.deepEqual([end.step,end.state,end.threadId],["turn","done",threadId],JSON.stringify(end));
    const phases=submissionFrames(next,accepted.submissionId);
    assert.ok(next.order.indexOf(phases[0])>next.order.findIndex(message=>message.id===sending.requestId));
    assert.deepEqual(phases.map(frame=>[frame.params.step,frame.params.state]),[
      ["files","running"],["files","done"],["checkpoint","running"],["context","running"],["checkpoint","done"],["context","done"],["turn","running"],["turn","done"],
    ]);
    assert.equal(phases.find(frame=>frame.params.step==="context"&&frame.params.state==="done").params.detail.files,1);
    const call=name=>f.calls.find(([step])=>step===name)?.slice(1);
    assert.deepEqual(call("cloneJob"),[{path:cwd,environmentId:null}]);
    assert.deepEqual(call("validateAttachments"),[{paths,environmentId:null}]);
    assert.deepEqual(call("checkpoint"),[{cwd,threadId,label:params.draft.text,environmentId:null}]);
    assert.deepEqual(call("linkCheckpoint"),["capture",{turnId}]);
    const [{signal,...context}]=call("contextPacket");assert.equal(signal.aborted,false);
    assert.deepEqual(context,{path:cwd,environmentId:null,task:params.draft.text,userTask:params.draft.text,focusPaths:[...paths,"parser.js"],tokensUsed:900,contextWindow:1000,deliveryProjection:null});
    const kept=f.state.threadMeta(threadId).trebellContext;
    assert.deepEqual([kept.runtime,kept.delivery,kept.untrustedInjection],["cursor","promptPreamble",packet.untrustedInjection]);
    const input=[{type:"text",text:params.draft.text,textElements:[]},{type:"mention",name:files[0].name,path:paths[0]},{type:"localImage",path:paths[1]},{type:"mention",name:files[2].name,path:paths[2]}];
    assert.deepEqual(sent(f.asked,"turn/start"),[{threadId,cwd,model,modelLabel:row.name,agent:null,permissionProfile:"supervised",reasoningEffort:"high",serviceTier:"fast",modelOptions:params.modelOptions,
      collaborationMode:{mode:"plan",settings:{model,reasoning_effort:null,developer_instructions:null}},approvalPolicy:"on-request",
      sandboxPolicy:{type:"workspaceWrite",writableRoots:[cwd],networkAccess:true,excludeTmpdirEnvVar:false,excludeSlashTmp:false},input,
      additionalContext:{"trebell.repo_instructions":{kind:"application",value:packet.instructionInjection},"trebell.repo_evidence":{kind:"untrusted",value:packet.untrustedInjection}},
    }]);
    assert.deepEqual(sent(f.asked,"thread/start"),[]);assert.deepEqual(sent(f.asked,"thread/compact/start"),[]);
    await next.waitFor(frame=>frame.method==="item/commandExecution/outputDelta"&&frame.params.turnId===turnId);
    const view=await next.request("trebell/thread/view",{threadId}),live=view.liveTurn;
    assert.deepEqual([live.id,live.status,live.model,live.modelLabel,live.permissionProfile,view.collaborationMode.mode],[turnId,"inProgress",model,row.name,"supervised","plan"]);
    assert.deepEqual(live.items.map(item=>item.type),["userMessage","context","textSegment","commandExecution"]);
    assert.equal(live.items[0].clientId,params.clientMessageId);assert.deepEqual(live.items[0].content.slice(1),input.slice(1));
    assert.deepEqual([live.items[3].status,live.items[3].aggregatedOutput],["inProgress","first\n"]);
    assert.deepEqual(next.asked.map(message=>[message.method,message.params.threadId]),[[approval,threadId]]);assert.deepEqual(classic.asked,[]);
    const log=await fx.log();assert.equal(replyTo(log,"session/request_permission").outcome.optionId,"once");
    assert.deepEqual(sent(log,"session/load").map(item=>[item.cwd,item.sessionId]),[[cwd,"prior-conversation"]]);
    assert.deepEqual(sent(log,"session/new"),[]);assert.deepEqual(sent(log,"authenticate"),[]);
    const [prompt]=sent(log,"session/prompt");assert.equal(prompt.sessionId,"prior-conversation");
    const parts=prompt.prompt;assert.deepEqual(parts.map(part=>part.type),["text","text","resource_link","image","resource_link","text"]);
    assert.ok(parts[0].text.includes(packet.untrustedInjection));assert.ok(parts[0].text.includes(packet.instructionInjection));
    assert.equal(parts[1].text,params.draft.text);assert.deepEqual([fileURLToPath(parts[2].uri),fileURLToPath(parts[4].uri)],[paths[0],paths[2]]);
    assert.deepEqual(parts[3],{type:"image",mimeType:"image/png",data:Buffer.from("Notes\n").toString("base64")});
    assert.match(parts.at(-1).text,/Cursor harness using model Parser Fast/);
    assert.doesNotMatch(JSON.stringify(parts),/Trebell Native|Trebell repository seed|trebell_terminal/);
    await refused(next,draft(threadId,"competing",{permissionMode:"full"}),"turn-running");
    await refused(next,draft(threadId,"live-steer",{followUp:"steer"}),"cannot-steer");
    assert.deepEqual((await next.request("thread/queue/list",{threadId})).data,[]);
    assert.equal(f.store.get(threadId).providerMeta.permissionProfile,"supervised");
  }finally{await writeFile(fx.env.TREBELL_ACP_SCENARIO+".released","")}
  const turn=await completed(next,turnId),old=await completed(classic,turnId);
  assert.equal(turn.status,"completed");assert.equal(turn.items.find(item=>item.id==="check").aggregatedOutput,"first\nlast\n");
  assert.deepEqual(turn.items.filter(item=>item.type==="textSegment").map(item=>item.text),["Checking.","Done."]);
  assert.deepEqual(old.items.filter(item=>item.type==="agentMessage").map(item=>item.text),["Checking.\n\nDone."]);
  assert.equal(classic.frames.some(frame=>frame.method.startsWith("trebell/")),false);
  // Cursor does not expose an agent picker. Read only overrides Plan and a cleared Speed turns Fast off.
  const again=await send(next,draft(threadId,"look",{permissionMode:"read-only",collaborationMode:"plan"}));
  assert.equal(again.step,"turn");assert.equal((await completed(next,again.turnId)).permissionProfile,"read-only");
  const start=sent(f.asked,"turn/start")[1];assert.deepEqual([start.reasoningEffort,start.serviceTier,start.modelOptions,start.sandboxPolicy],[null,null,{},{type:"readOnly",networkAccess:false}]);
  const changes=(await fx.log()).filter(entry=>["session/set_config_option","session/prompt"].includes(entry.method));
  assert.deepEqual(changes.map(({method,params})=>method==="session/prompt"?"prompt":`${params.configId}=${params.value}`),
    ["model="+model,"mode=plan","effort=high","fast=true","context=1m","thinking=false","prompt","mode=ask","fast=false","prompt"]);
  const [instance,permission,path]=f.args.mock.calls[0].arguments;
  assert.deepEqual([instance.id,permission,path],[profile,"supervised",cwd]);
});

test("a Cursor send that this window or Cursor cannot do is refused before anything starts, and one for another harness never reaches Cursor",async t=>{
  const f=await relayOn(t),window=await f.open();assert.deepEqual(window.hello.harnessSends,["cursor"]);
  const targets=["native","grok"].map(runtime=>seed(f.store,f.cwd,{runtime,instance:runtime+"-default"}));
  const unsupported=[
    [{workspaceMode:"worktree"},"not-yet"],[{goal:{objective:"Check the parser"}},"not-yet"],[{collaborationMode:"unknown"},"not-yet"],
    [{followUp:"steer"},"steer-refused"],[{providerAgent:"other-agent"},"agent-not-offered"],
    ...targets.map(threadId=>[{target:{threadId}},"harness-not-supported"]),
    ...["native","codex","claude","grok","opencode","muse","antigravity"].map(harness=>[{harness},"harness-not-supported"]),
  ];
  for(const [index,[patch,code]] of unsupported.entries())await refused(window,draft(f.threadId,`unsupported-${index}`,patch),code);
  f.state.updateSettings({agentRuntime:"grok",agentRuntimeInstanceId:"grok-default"});
  await refused(window,draft(targets[1],"reader-only",{harness:"grok"}),"harness-not-supported");
  // Only the agent's own check reads Cursor's list.
  assert.deepEqual(f.calls.filter(([name])=>name!=="models"),[]);await f.untouched();
  assert.equal(f.store.list().length,3);assert.deepEqual((await window.request("thread/queue/list",{threadId:f.threadId})).data,[]);
});

test("a fallback profile, conflicting stored ids and another environment cannot take the draft, whichever profile is active",async t=>{
  const f=await relayOn(t),window=await f.open(),file=await f.file("local.txt");assert.deepEqual(window.hello.harnessSends,["cursor"]);
  for(const [label,identity,selection] of [
    ["unowned",{instance:null},{}],["other-meta",{stored:other},{}],["other-meta-active",{stored:other},{agentRuntimeInstanceId:other}],
    ["other-top-level",{instance:other,stored:profile},{}],["missing",{instance:"gone"},{agentRuntimeInstanceId:"gone"}],
    ["disabled",{instance:other},{agentRuntimeInstanceId:other,agentRuntimeInstances:[{kind:"cursor",id:other,enabled:false}]}],
    ["off",{},profileOff],["off-but-active",{},{...profileOff,agentRuntimeInstanceId:profile}],
    ["away",{environmentId:"away"},{activeEnvironmentId:"away"}],["unavailable",{environmentId:"missing"},{activeEnvironmentId:"missing"}],
  ]){
    f.state.updateSettings({...settings,...selection});
    const threadId=seed(f.store,f.cwd,identity),before=f.store.get(threadId);
    await refused(window,draft(threadId,label,{attachments:[file],permissionMode:"full"}),"profile-unavailable");
    assert.deepEqual(f.store.get(threadId),before,label);
  }
  assert.deepEqual(f.calls.filter(([name])=>name!=="environmentAvailable"),[]);await f.untouched();
});

test("a wrong or failed catalog cannot authorize Cursor even when it contains the selected id",async t=>{
  let offered;
  const f=await relayOn(t,{services:{models:()=>offered}}),window=await f.open();
  for(const [index,patch] of [{models:[]},{agentRuntime:"native"},{ready:false},{error:"Listing failed"}].entries()){
    offered={...catalog,...patch};
    const failure=await refused(window,draft(f.threadId,"catalog-"+index),"model-not-offered");
    assert.equal(failure.threadId,f.threadId);assert.doesNotMatch(failure.error.message,/Trebell Native/);
  }
  assert.ok(f.calls.length>=4&&f.calls.every(([name])=>name==="models"));await f.untouched();
});

// The app's active harness can change at any time in any window. It decides nothing about a message on its way: the thread's own does.
for(const [name,change] of [["profile",{agentRuntimeInstanceId:other}],["harness",{agentRuntime:"native",agentRuntimeInstanceId:"native-default"}],["environment",{activeEnvironmentId:"away"}]]){
  test(`switching the app's active ${name} while the project is captured leaves a Cursor message on its own profile`,async t=>{
    const held=Promise.withResolvers();
    const f=await relayOn(t,{services:{checkpoint:()=>held.promise}}),window=await f.open();
    const accepted=await window.request(method,draft(f.threadId,"switch-"+name));
    try{
      const first=await window.waitFor(frame=>frame.params?.submissionId===accepted.submissionId);
      assert.deepEqual([first.params.step,first.params.state],["checkpoint","running"]);
      f.state.updateSettings(change);
    }finally{held.resolve({id:"held"})}
    const end=await finish(window,accepted);assert.equal(end.state,"done",JSON.stringify(end));
    assert.equal((await completed(window,end.turnId)).status,"completed");
    assert.deepEqual(f.args.mock.calls.map(call=>call.arguments[0].id),[profile]);
    assert.equal(sent(await f.fx.log(),"session/prompt").length,1);
  });
}

function pauseSetup(t){
  const reached=Promise.withResolvers(),held=Promise.withResolvers(),start=AcpAgentSession.prototype.start;
  t.mock.method(AcpAgentSession.prototype,"start",async function(...args){
    const setup=await start.apply(this,args);reached.resolve();await held.promise;return setup;
  });
  return {release:held.resolve,wait:end=>Promise.race([reached.promise,end.then(result=>assert.fail("Ended before setup: "+JSON.stringify(result)))])};
}
for(const action of ["cancel","profile switched off"])test(`a Cursor send cannot escape a late ${action} during setup`,{timeout:30_000},async t=>{
  const gate=pauseSetup(t),f=await relayOn(t),window=await f.open(),params=draft(f.threadId,"setup");
  const accepted=await window.request(method,params),pending=finish(window,accepted);
  try{
    await gate.wait(pending);
    assert.equal((await window.request("trebell/submission/read",accepted)).step,"turn");
    if(action==="cancel")assert.deepEqual(await window.request("trebell/submission/cancel",accepted),{cancelled:true});
    else f.state.updateSettings(profileOff);
  }finally{gate.release()}
  const end=await pending;
  assert.deepEqual([end.threadId,end.draft],[f.threadId,params.draft]);
  if(action==="cancel")assert.equal(end.reason,"cancelled");
  else assert.deepEqual([end.reason,end.error.code],["refused","profile-unavailable"]);
  assert.deepEqual(f.store.get(f.threadId).turns,[]);assert.deepEqual(sent(await f.fx.log(),"session/prompt"),[]);
  assert.equal(window.frames.some(frame=>frame.method==="turn/started"),false);
  // A later send has to be able to use the thread after that start has drained, without also delivering the old one.
  f.state.updateSettings(settings);
  const again=await send(window,draft(f.threadId,"later",{text:"Only this message."}));
  assert.equal(again.step,"turn");assert.equal((await completed(window,again.turnId)).status,"completed");
  const prompts=sent(await f.fx.log(),"session/prompt");assert.equal(prompts.length,1);
  assert.ok(prompts[0].prompt.some(part=>part.text==="Only this message."));
  assert.deepEqual(f.store.get(f.threadId).turns.map(turn=>turn.items[0].clientId),["later"]);
});

test("a reconnect during setup reclaims the same submission and a competing draft cannot take its turn",{timeout:30_000},async t=>{
  const gate=pauseSetup(t),f=await relayOn(t),first=await f.open(),next=await f.open();
  const params=draft(f.threadId,"lost-answer"),accepted=await first.request(method,params);
  try{
    const running=await first.waitFor(frame=>frame.params?.submissionId===accepted.submissionId&&(frame.params.step==="turn"||frame.params.reason));
    assert.equal(running.params.state,"running");await first.close();
    const again=await next.request(method,params);assert.deepEqual(again,accepted);
    await assert.rejects(next.request(method,{...params,draft:{...params.draft,text:"Changed draft"}}),{code:-32602});
    await refused(next,draft(f.threadId,"competing",{permissionMode:"full"}),"turn-running");
    assert.equal((await next.request("trebell/submission/read",again)).state,"running");
  }finally{gate.release()}
  const end=await finish(next,accepted);assert.equal(end.step,"turn");
  assert.equal((await completed(next,end.turnId)).status,"completed");assert.deepEqual(await next.request(method,params),accepted);
  assert.equal(sent(f.asked,"turn/start").length,1);assert.equal(sent(await f.fx.log(),"session/prompt").length,1);
  assert.deepEqual(f.store.get(f.threadId).turns.map(turn=>[turn.items[0].clientId,turn.permissionProfile]),[[params.clientMessageId,"supervised"]]);
});

test("a scripted model setup error returns the draft without a message, checkpoint link or prompt",{timeout:30_000},async t=>{
  const f=await relayOn(t,{scenario:{errors:{"session/set_config_option":{code:-32602,message:"The model was refused."}}}});
  const window=await f.open(),params=draft(f.threadId,"setup-error"),end=await send(window,params);
  assert.deepEqual([end.reason,end.error.code,end.threadId,end.draft],["error","turn-not-started",f.threadId,params.draft]);
  assert.match(end.error.message,/model was refused/);assert.doesNotMatch(end.error.message,/\n|\bat \S+:\d+/);
  assert.deepEqual(submissionFrames(window,end.submissionId).slice(-2).map(({params})=>params.state||params.reason),["failed","error"]);
  assert.equal(f.calls.some(([name])=>name==="linkCheckpoint"),false);assert.deepEqual(f.store.get(f.threadId).turns,[]);
  const log=await f.fx.log();assert.equal(sent(log,"session/load").length,1);assert.deepEqual(sent(log,"session/prompt"),[]);
});

// ACP can still be setting options after the relay saved the user message. The receipt then belongs to a real
// turn, but the draft must not leave this process if the selection changes before the final prompt write.
test("a profile turned off during Cursor's option writes fails the saved turn and cannot deliver it on retry",{timeout:30_000},async t=>{
  const f=await relayOn(t),window=await f.open(),reached=Promise.withResolvers(),hold=Promise.withResolvers();
  const setOption=AcpAgentSession.prototype.setConfigOption;
  t.mock.method(AcpAgentSession.prototype,"setConfigOption",async function(id,value){
    const result=await setOption.call(this,id,value);
    if(id==="effort"){reached.resolve();await hold.promise}
    return result;
  });
  const params=draft(f.threadId,"late-options",{thinking:"high"}),accepted=await window.request(method,params);
  const end=await finish(window,accepted);assert.equal(end.step,"turn");
  try{
    await reached.promise;
    assert.equal(f.store.get(f.threadId).turns[0].items[0].clientId,params.clientMessageId);
    f.state.updateSettings(profileOff);
  }finally{hold.resolve()}
  const turn=await completed(window,end.turnId);assert.equal(turn.status,"failed");assert.match(turn.error.message,/profile/i);
  f.state.updateSettings(settings);
  assert.deepEqual(await window.request(method,params),accepted);
  assert.deepEqual(sent(await f.fx.log(),"session/prompt"),[]);assert.equal(sent(f.asked,"turn/start").length,1);
});

// Use the GUI's actual relay options and services. Its model cache can outlive a profile switch, and its receipt
// must outlive the server. Only discovery, the harness executable and the file capture in this non-Git folder are scripted.
async function guiFixture(t,selection){
  const folder=await project(t),{env,cwd}=folder,state=new TrebellStateStore(env),store=new AgentThreadStore(env);
  let threadId;
  try{
    state.updateSettings({...settings,modelProvider:"openai",...selection});state.touchProject(cwd,{environmentId:null});
    threadId=seed(store,cwd);
  }finally{store.close();state.close()}
  const {probe,args}=scriptedManager(t,AgentRuntimeManager.prototype,folder);
  const models=t.mock.method(AgentRuntimeManager.prototype,"models",async instance=>{
    assert.equal(instance.kind,"cursor");
    const listed=instance.id===other?{...row,id:"default",name:"Previous profile"}:row;
    return {models:[listed.id],metadata:[listed],preferred:listed.id,source:"fixture"};
  });
  const capture=t.mock.method(CheckpointService.prototype,"create",async function(body){return this.state.addCheckpoint({...body,id:"capture",root:body.cwd})});
  let gui;const windows=[];
  async function stop(){for(const window of windows.splice(0))await window.close();await gui?.close();gui=null}
  onCleanup(t,stop);
  async function start(hello=asks()){
    gui=await createGuiServer({port:0,env,mock:true,mockAgentRelay:true,fetchFn:blocked,harnessRun:blocked});
    const base=`http://127.0.0.1:${gui.server.address().port}`,url=base.replace(/^http:/,"ws:")+"/api/agent/ws";
    const api=async(path,body)=>{
      const response=await fetch(base+path,body?{method:"POST",headers:{origin:base,"content-type":"application/json"},body:JSON.stringify(body)}:{});
      assert.equal(response.status,200,path);return response.json();
    };
    const window=await openWindow(url,hello);windows.push(window);
    const classic=await openWindow(url);windows.push(classic);
    return {window,classic,api};
  }
  return {...folder,start,stop,threadId,capture,launches:()=>args.mock.calls.map(call=>call.arguments[0].id),checks:()=>[probe.mock.callCount(),models.mock.callCount(),capture.mock.callCount()]};
}

test("the GUI checks the models of the thread's own profile, not the active one's, and recovers a lost answer after restart",{timeout:60_000},async t=>{
  const f=await guiFixture(t,{agentRuntimeInstanceId:other}),{threadId}=f,before=await f.start();
  assert.deepEqual(before.window.hello.harnessSends,["cursor"]);
  assert.deepEqual(before.window.hello.relayThreads.toSorted(),["antigravity","claude","cursor","grok","muse","opencode"]);
  assert.deepEqual((await before.api("/api/models")).models,["default"],"the active profile offers another model");
  await refused(before.window,draft(threadId,"stale",{model:"default"}),"model-not-offered");
  assert.equal(f.capture.mock.callCount(),0);assert.deepEqual(await f.fx.log(),[]);
  const file=await f.file("saved.txt"),params=draft(threadId,"lost-gui",{attachments:[file]});
  // Observe the turn from the other window. The retry knows only the original submit, not its assigned ids.
  const original=await before.window.request(method,params);
  const {params:{turn}}=await before.classic.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.items.some(item=>item.clientId===params.clientMessageId));
  assert.deepEqual([turn.status,turn.model,turn.modelLabel],["completed",model,row.name]);
  assert.deepEqual((await before.api("/api/checkpoints?threadId="+threadId)).checkpoints.map(item=>[item.id,item.turnId]),[["capture",turn.id]]);
  assert.equal((await before.api("/api/thread-meta?threadId="+threadId)).trebellContext.runtime,"cursor");
  await f.stop();await rm(file.path);
  const {window,classic}=await f.start(),checks=f.checks();assert.deepEqual(window.hello.harnessSends,["cursor"]);
  await assert.rejects(window.request("trebell/submission/read",original),error=>error.data?.reason==="no-submission");
  await assert.rejects(window.request(method,{...params,draft:{...params.draft,attachments:[]}}),{code:-32602});
  const [accepted,duplicate]=await Promise.all([window.request(method,params),window.request(method,params)]);
  assert.deepEqual(duplicate,accepted);assert.notEqual(accepted.submissionId,original.submissionId);
  const end=await finish(window,accepted);
  assert.deepEqual([end.step,end.state,end.threadId,end.turnId],["turn","done",threadId,turn.id]);
  assert.deepEqual(await window.request("trebell/submission/read",accepted),{...accepted,state:"done",threadId,turnId:turn.id,steps:[{step:"turn",state:"done"}]});
  assert.deepEqual((await window.request("thread/read",{threadId})).thread.turns.map(item=>item.id),[turn.id]);
  assert.equal(classic.frames.some(frame=>frame.method==="turn/started"),false);assert.deepEqual(f.checks(),checks);
  const log=await f.fx.log();assert.equal(sent(log,"session/load").length,1);assert.equal(sent(log,"session/prompt").length,1);
});

// A fork that reached the relay during the cold start waits on the same session. Its snapshot still says Edits.
// Neither the stored access level nor the harness's own answer to an edit can use that stale permission.
test("a classic fork waiting for Cursor startup cannot relax a read-only send to Edits",{timeout:30_000},async t=>{
  const gate=pauseSetup(t),toolCall={toolCallId:"edit",title:"Edit parser.js",kind:"edit",rawInput:{path:"parser.js"}};
  const request={method:"session/request_permission",params:{sessionId:"$sessionId",toolCall,options:[
    {optionId:"yes",name:"Allow",kind:"allow_once"},{optionId:"no",name:"Decline",kind:"reject_once"},
  ]}};
  const f=await relayOn(t,{scenario:{prompts:[{steps:[{request},say("Checked.")]}]}}),{threadId}=f;
  f.store.update(threadId,{providerMeta:{...f.store.get(threadId).providerMeta,permissionProfile:"edits"}});
  const next=await f.open(asks([approval]),{answer:()=>({decision:"decline"})}),classic=await f.open(null);
  const pending=send(next,draft(threadId,"no-edits",{permissionMode:"read-only"}));
  let fork;
  try{
    await gate.wait(pending);
    fork=classic.request("thread/fork",{threadId}).catch(error=>error);
    await classic.request("thread/read",{threadId,includeTurns:false});
    assert.equal(sent(f.asked,"thread/fork").length,1);
  }finally{gate.release()}
  assert.equal((await fork).code,-32601,"the scripted harness does not offer forks");
  const end=await pending;assert.equal(end.step,"turn");const turn=await completed(next,end.turnId),log=await f.fx.log();
  assert.deepEqual([turn.status,turn.permissionProfile,f.store.get(threadId).providerMeta.permissionProfile],["completed","read-only","read-only"]);
  assert.deepEqual([replyTo(log,request.method).outcome.optionId,sent(log,"session/set_config_option").filter(item=>item.configId==="mode").map(item=>item.value)],["no",["ask"]]);
  assert.equal(sent(log,"session/prompt").length,1);assert.deepEqual(next.asked,[]);
});

// A real fork stores its owner inside providerMeta. Lose the prompt after the GUI has saved its receipt but
// before ACP receives it. The first profile in the list is not the fork's owner, even if the owner disappears.
for(const missing of [false,true])test(`a lost Cursor prompt on a fork ${missing?"fails closed without its profile":"continues only through the saved profile"}`,{timeout:30_000},async t=>{
  const owner={id:"cursor-owner",kind:"cursor",enabled:true,displayName:"Owner"};
  const f=await guiFixture(t,{agentRuntimeInstances:[...settings.agentRuntimeInstances,owner],agentRuntimeInstanceId:owner.id,continueThreadsAfterRestart:true});
  const store=new AgentThreadStore(f.env);let threadId;
  try{
    const source=store.get(f.threadId);
    const {thread}=materializeAgentFork(store,{...source,runtimeInstanceId:owner.id,providerMeta:{...source.providerMeta,runtimeInstanceId:owner.id}},{providerSessionId:"cursor-fork"});
    assert.deepEqual([thread.runtimeInstanceId,thread.providerMeta.runtimeInstanceId],[undefined,owner.id]);threadId=thread.id;
  }finally{store.close()}
  const before=await f.start(),lost=Promise.withResolvers(),close=AcpAgentSession.prototype.close;
  const prompt=t.mock.method(AcpAgentSession.prototype,"prompt",()=>lost.promise);
  const closing=t.mock.method(AcpAgentSession.prototype,"close",function(){lost.resolve({stopReason:"cancelled"});return close.call(this)});
  const params=draft(threadId,"lost-fork",{text:"Continue only on the saved profile"});let end;
  try{
    end=await send(before.window,params);assert.equal(end.step,"turn");assert.deepEqual(f.launches(),[owner.id]);
    assert.equal(prompt.mock.callCount(),1);assert.deepEqual(sent(await f.fx.log(),"session/prompt"),[]);
  }finally{await f.stop();prompt.mock.restore();closing.mock.restore()}
  if(missing){
    const state=new TrebellStateStore(f.env);
    try{state.updateSettings({agentRuntimeInstances:settings.agentRuntimeInstances,agentRuntimeInstanceId:other})}finally{state.close()}
  }
  const {window}=await f.start(),turn=await completed(window,end.turnId),log=await f.fx.log();
  assert.deepEqual(f.launches(),missing?[owner.id]:[owner.id,owner.id]);
  assert.equal(turn.status,missing?"failed":"completed");
  assert.deepEqual(sent(log,"session/load").map(item=>item.sessionId),missing?["cursor-fork"]:["cursor-fork","cursor-fork"]);
  assert.deepEqual(sent(log,"session/prompt").map(item=>item.prompt.some(part=>part.text===params.draft.text)),missing?[]:[true]);
  assert.equal((await send(window,params)).turnId,end.turnId);assert.equal((await window.request("thread/read",{threadId})).thread.turns.length,1);
});

test("replacing a managed host under the same environment id and folder cannot reuse its Cursor session or list",{timeout:30_000},async t=>{
  const f=await relayOn(t),window=await f.open(),classic=await f.open(null),environmentId="away";
  // Both hosts are labels. Even the classic warm-up uses only the local scripted child and no remote I/O.
  let host="first";
  f.environments.get=id=>id===environmentId?{type:"ssh",id,host,cwd:f.cwd}:null;
  t.mock.method(f.runtimeManager,"processSpawner",()=>null);t.mock.method(f.runtimeManager,"remoteIo",()=>null);
  f.state.updateSettings({activeEnvironmentId:environmentId});
  const threadId=seed(f.store,f.cwd,{environmentId});
  const {turn}=await classic.request("turn/start",{threadId,model,input:[{type:"text",text:"Classic warm-up"}]});
  assert.equal((await completed(classic,turn.id)).status,"completed");
  host="second";
  await refused(window,draft(threadId,"same-name"),"profile-unavailable");
  const later=await f.open();
  await refused(later,draft(threadId,"new-window"),"profile-unavailable");
  assert.equal(f.calls.some(([name])=>name==="models"),false);assert.equal(sent(await f.fx.log(),"session/prompt").length,1);
  assert.equal(f.store.get(threadId).turns.length,1);
});

// Hold the actual local response, rather than betting on the length of a process start. The next operation
// cannot happen until the test has checked the working line, and the harness still receives its normal RPC.
function holdSetupReply(t,operation){
  const ready=Promise.withResolvers(),gate=Promise.withResolvers(),request=AcpClient.prototype.request;
  t.mock.method(AcpClient.prototype,"request",async function(name,...args){
    const result=await request.call(this,name,...args);
    if(name===operation){ready.resolve();await gate.promise}
    return result;
  });
  return {release:gate.resolve,ready:ready.promise,wait:end=>Promise.race([ready.promise,end.then(result=>assert.fail("No held setup: "+JSON.stringify(result)))])};
}
const operations=(window,accepted)=>submissionFrames(window,accepted.submissionId).flatMap(frame=>{
  if(!frame.params.detail?.startup)return [];
  assert.deepEqual(frameIssues(frame,{from:"server"}),[]);
  assert.deepEqual([frame.params.step,frame.params.state,frame.params.turnId,Object.keys(frame.params.detail)],["turn","running",undefined,["startup"]]);
  return [frame.params.detail.startup];
});
const watching=(threadId,clientMessageId)=>draft(threadId,clientMessageId,{startupProgress:true});

test("WIRE-SUBMIT-02: the startup field is a bounded operation on a running turn step only",()=>{
  const frame=(startup,patch={})=>({method:"trebell/submission/phase",params:{threadId:"t",submissionId:"s",step:"turn",state:"running",atMs:1,detail:{startup},...patch}});
  for(const value of ["check","launch","initialize","authenticate","create","load","resume","model"])assert.deepEqual(frameIssues(frame(value),{from:"server"}),[]);
  for(const message of [frame("arbitrary service output"),frame({url:"fixture"}),frame(null),frame("check",{state:"done"}),frame("load",{step:"checkpoint"}),frame("launch",{turnId:"later"}),frame("model",{threadId:null})]){
    assert.ok(frameIssues(message,{from:"server"}).length,JSON.stringify(message));
  }
  const invalid={id:1,method,params:draft("t","bad",{startupProgress:"launch"})};
  assert.ok(frameIssues(invalid,{from:"window"}).length);
});

test("WIRE-SUBMIT-02: a cold launch and its real setup reach only the sender, a warm reuse has none",{timeout:30_000},async t=>{
  const gate=holdSetupReply(t,"session/load"),f=await relayOn(t),owner=await f.open(),viewer=await f.open(),classic=await f.open(null);
  const {threadId}=f,params=watching(threadId,"startup"),accepted=await owner.request(method,params);
  let read,early;
  try{
    await gate.ready;
    read=await owner.request("trebell/submission/read",accepted);
    early=operations(owner,accepted);
    assert.equal(owner.frames.some(frame=>frame.method==="turn/started"),false);
    assert.deepEqual(sent(await f.fx.log(),"session/prompt"),[]);
    // Knowing a submission id lets a viewer read it, never steal live events from a window still connected.
    await viewer.request("trebell/submission/read",{...accepted,clientMessageId:params.clientMessageId});
  }finally{gate.release()}
  const end=await finish(owner,accepted);assert.equal((await completed(owner,end.turnId)).status,"completed");
  assert.equal(read.step,"turn");
  assert.deepEqual(read.steps.filter(step=>step.step==="turn"),[{step:"turn",state:"running",detail:{startup:"load"}}]);
  assert.deepEqual(early,["check","launch","initialize","load"]);
  assert.deepEqual(operations(owner,accepted),["check","launch","initialize","load","model"]);
  assert.deepEqual(submissionFrames(viewer,accepted.submissionId),[]);assert.deepEqual(submissionFrames(classic,accepted.submissionId),[]);
  const again=await owner.request(method,watching(threadId,"warm")),next=await finish(owner,again);
  assert.equal((await completed(owner,next.turnId)).status,"completed");assert.deepEqual(operations(owner,again),[]);
  const log=await f.fx.log();assert.equal(sent(log,"initialize").length,1);assert.equal(sent(log,"session/prompt").length,2);
  assert.doesNotMatch(JSON.stringify([log,sent(f.asked,"turn/start")]),/startupProgress|onStartup/);
});

for(const [name,scenario,expected,calls] of [
  ["load after an authentication request",{initialize:{protocolVersion:1,agentCapabilities:{loadSession:true},authMethods:[{id:"fixture_login",name:"Fixture"}]},signIn:{methodId:"fixture_login"}},["check","launch","initialize","load","authenticate","load","model"],["initialize","session/load","authenticate","session/load"]],
  ["resume instead of load",{initialize:{protocolVersion:1,agentCapabilities:{sessionCapabilities:{resume:{}}}}},["check","launch","initialize","resume","model"],["initialize","session/resume"]],
  ["a fresh session after the old one was lost",{errors:{"session/load":{code:-32603,message:"Conversation no longer available"}}},["check","launch","initialize","load","launch","initialize","create","model"],["initialize","session/load","initialize","session/new"]],
])test(`WIRE-SUBMIT-02: Cursor startup reports ${name} only when the scripted operation runs`,{timeout:30_000},async t=>{
  const f=await relayOn(t,{scenario}),owner=await f.open(),accepted=await owner.request(method,watching(f.threadId,"operations"));
  const end=await finish(owner,accepted);assert.equal(end.state,"done",JSON.stringify(end));
  assert.equal((await completed(owner,end.turnId)).status,"completed");
  const log=await f.fx.log();
  assert.deepEqual(log.map(item=>item.method).filter(method=>["initialize","session/new","session/load","session/resume","authenticate"].includes(method)),calls);
  assert.equal(sent(log,"session/prompt").length,1);assert.deepEqual(operations(owner,accepted),expected);
});

test("WIRE-SUBMIT-05: an accepted Cursor send follows its returning window through an ordinary read, never a passive reader",{timeout:30_000},async t=>{
  const gate=holdSetupReply(t,"initialize"),f=await relayOn(t),first=await f.open(),viewer=await f.open(),later=await f.open();
  const params=watching(f.threadId,"returning"),accepted=await first.request(method,params);
  try{
    await gate.ready;
    await first.close();
    const snapshot=await viewer.request("trebell/submission/read",accepted);
    assert.deepEqual(snapshot.steps.at(-1),{step:"turn",state:"running",detail:{startup:"initialize"}});
    await viewer.request("trebell/submission/read",{...accepted,clientMessageId:"unrelated"});
    const downgraded=await f.open({protocol:1,accepts:["submit"]});
    await downgraded.request("trebell/submission/read",{...accepted,clientMessageId:params.clientMessageId});
    const read=await later.request("trebell/submission/read",{...accepted,clientMessageId:params.clientMessageId});
    assert.deepEqual(read,snapshot);
    assert.deepEqual(submissionFrames(downgraded,accepted.submissionId),[]);
  }finally{gate.release()}
  const end=await finish(later,accepted);assert.equal((await completed(later,end.turnId)).status,"completed");
  assert.deepEqual(operations(later,accepted),["load","model"]);assert.deepEqual(submissionFrames(viewer,accepted.submissionId),[]);
  assert.equal(sent(f.asked,method).length,1);assert.equal(sent(await f.fx.log(),"session/prompt").length,1);
});

for(const action of ["cancel","a profile turned off"])test(`WIRE-SUBMIT-02: ${action} during initialize cannot leak late operations to a stale Cursor send`,{timeout:30_000},async t=>{
  const gate=holdSetupReply(t,"initialize"),f=await relayOn(t),owner=await f.open(),accepted=await owner.request(method,watching(f.threadId,"stale")),pending=finish(owner,accepted);
  try{
    await gate.wait(pending);
    if(action==="cancel")assert.deepEqual(await owner.request("trebell/submission/cancel",accepted),{cancelled:true});
    else f.state.updateSettings(profileOff);
  }finally{gate.release()}
  const end=await pending;assert.equal(end.reason,action==="cancel"?"cancelled":"refused");
  f.state.updateSettings(settings);
  const again=await send(owner,draft(f.threadId,"replacement"));assert.equal(again.step,"turn",JSON.stringify(again));
  assert.equal((await completed(owner,again.turnId)).status,"completed");
  assert.deepEqual(operations(owner,accepted),["check","launch","initialize"]);
  assert.deepEqual(operations(owner,again),[]);assert.equal(sent(await f.fx.log(),"session/prompt").length,1);
});

test("a Native submit still works with submit alone and never touches the Cursor fixture",{timeout:30_000},async t=>{
  const f=await guiFixture(t,{agentRuntime:"native",agentRuntimeInstanceId:"native-default"}),{window,classic}=await f.start({protocol:1,accepts:["submit"]});
  assert.equal(Object.hasOwn(window.hello,"harnessSends"),false);
  const params=submitOf({clientMessageId:"native-control",target:{general:true},text:"Check the inputs",provider:"openai",model:"test/coding-fast"});
  const end=await send(window,params);assert.equal(end.step,"turn",JSON.stringify(end));
  const turn=await completed(classic,end.turnId);assert.equal(turn.status,"completed");
  assert.ok(turn.items.some(item=>item.type==="agentMessage"&&item.text.startsWith("Mock Trebell Native reply:")));
  assert.deepEqual(await f.fx.log(),[]);
});

// A thread's composer lists its own profile's models. Another profile can be active, before the read or by the time it answers.
test("WIRE-COEXIST-02: a harness's model list is its named profile's own, whichever is active, and never another's when that one is off",{timeout:30_000},async t=>{
  const f=await guiFixture(t,{agentRuntimeInstanceId:other}),{api}=await f.start();
  const url=(harness,named)=>"/api/models?"+new URLSearchParams({harness,...(named?{profile:named}:{})});
  const own=await api(url("cursor",profile));
  assert.deepEqual([own.models,own.ready,own.agentRuntime,own.agentRuntimeInstanceId],[[model],true,"cursor",profile]);
  assert.deepEqual((await api("/api/models")).models,["default"],"the list without a harness is still the active one's");
  assert.equal((await api(url("cursor"))).agentRuntimeInstanceId,other,"without a name it is the app's pick for that harness");
  await api("/api/settings",{agentRuntime:"native",agentRuntimeInstanceId:"native-default"});
  assert.equal((await api(url("cursor"))).agentRuntimeInstanceId,profile,"and with another harness active, the harness's own profile");
  assert.equal((await api(url("native"))).agentRuntime,"native");
  // What a new thread can run in comes from the settings, with no harness asked or started for it.
  const asked=f.checks()[1],{harnesses}=await api("/api/harnesses");assert.equal(f.checks()[1],asked);
  assert.deepEqual(harnesses.map(item=>item.harness),["native","claude","cursor","grok","opencode","antigravity","muse"]);
  assert.deepEqual(harnesses.find(item=>item.harness==="cursor").profiles.map(item=>item.id),[profile,other]);
  const gate=Promise.withResolvers(),called=Promise.withResolvers(),manager=AgentRuntimeManager.prototype,models=manager.models;
  const held=t.mock.method(manager,"models",async function(...args){const value=await models.apply(this,args);called.resolve();await gate.promise;return value});
  const waiting=api(url("cursor",profile));
  try{await called.promise;await api("/api/settings",{agentRuntime:"cursor",agentRuntimeInstanceId:other})}finally{gate.resolve()}
  assert.deepEqual((await waiting).models,[model],"a switch meanwhile does not change whose list it is");held.mock.restore();
  const before=f.checks()[1];
  await api("/api/settings",profileOff);
  for(const named of [profile,"gone"]){
    const none=await api(url("cursor",named));
    assert.deepEqual([none.models,none.ready,none.agentRuntimeInstanceId],[[],false,undefined],named);assert.match(none.error,/turned off or gone/);
  }
  assert.equal(f.checks()[1],before,"no other profile was asked");
  assert.deepEqual(await f.fx.log(),[]);
});
