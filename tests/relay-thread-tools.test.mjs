import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { attachAgentRelay } from "../src/agent-relay.mjs";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { ContextEngine } from "../src/context-engine.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import * as toolCatalog from "../src/shared-tool-catalog.mjs";
import { sharedRuntimeCapabilities } from "../src/runtime-capabilities.mjs";
import { threadStartParams } from "../src/thread-start-params.mjs";
import { turnStartParams } from "../src/turn-start-params.mjs";
import { nextHello, openWindow, submissionEnd, submitOf } from "./fixtures/next-window.mjs";

const approval="item/tool/requestApproval",tool="item/tool/call",both=nextHello([approval,tool]);
const settings={model:"model-a",modelProvider:"agentrouter",permissionProfile:"full"};
const call=(id,namespace,name,args={})=>({id,namespace,name,arguments:JSON.stringify(args)});
const result=(value,success=true)=>({success,contentItems:[{type:"inputText",text:typeof value==="string"?value:JSON.stringify(value)}]});
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(check,what){
  for(const end=Date.now()+5000;;){const found=check();if(found)return found;if(Date.now()>end)throw new Error("Still waiting for "+what);await sleep(10)}
}
function gate(){let release;const wait=new Promise(resolve=>{release=resolve});return {wait,release}}

// Each new user message takes one scripted tool call. A child without a script and every tool response simply end their turn.
// The relay uses real thread storage, with no provider, desktop or code host behind the script and the two test windows.
async function relayOn(t,{pullRequests=null,...options}={}){
  const root=await mkdtemp(join(tmpdir(),"trebell-thread-tools-")),repo=join(root,"repo"),other=join(root,"other");
  await mkdir(repo);await mkdir(other);
  const env={...process.env,TREBELL_HOME:join(root,"home")},state=new TrebellStateStore(env);
  state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",modelProvider:"agentrouter",activeEnvironmentId:null});
  const runtimeManager=new AgentRuntimeManager({state,env,environments:options.environments}),threadStore=new AgentThreadStore(env),events=[],script=[],answers=[],requests=[];let calls=0;
  const nativeProviderTurn=async request=>{
    if(request.toolChoice!=="none")requests.push(request);
    const reply=(text,toolCalls=[])=>({id:"script-"+(++calls),provider:request.provider,model:request.model,text,toolCalls,finishReason:toolCalls.length?"tool_calls":"stop",usage:{}});
    if(request.toolChoice==="none")return reply('{"status":"complete","unresolved":[],"reason":"Answered."}');
    const last=request.messages.at(-1);
    if(last?.role==="tool"){answers.push(JSON.stringify(last.content));return reply("Answered.")}
    const next=script.shift();return next?reply("",[typeof next==="function"?await next():next]):reply("Done.");
  };
  const server=createServer(),windows=[];
  const relay=attachAgentRelay(server,{...options,runtimeManager,threadStore,state,contextEngine:new ContextEngine(),nativeProviderTurn,
    nativeThreadTools:{pullRequests,models:async provider=>({models:provider===settings.modelProvider?[settings.model]:[]})},
    journal:{record:event=>events.push(event)},submitServices:{models:async()=>({models:[settings.model]})}});
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  t.after(async()=>{
    for(const window of windows)await window.close();
    await relay.close();await new Promise(resolve=>server.close(resolve));
    threadStore.close?.();state.close?.();await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100});
  });
  const open=async(hello=both)=>{const window=await openWindow(`ws://127.0.0.1:${server.address().port}/api/agent/ws`,hello);windows.push(window);return window};
  const start=async(window,cwd=repo)=>{
    const dynamicTools=["trebell_browser","trebell_computer","trebell_delegate","trebell_source_control"].map(name=>({type:"namespace",name}));
    return (await window.request("thread/start",{...settings,cwd,projectless:false,dynamicTools})).thread.id;
  };
  const send=async(window,threadId,step,permissionProfile="full")=>{
    script.push(step);
    return (await window.request("turn/start",{...settings,threadId,permissionProfile,input:[{type:"text",text:"Perform the requested task."}]})).turn.id;
  };
  const finished=(threadId,turnId)=>until(()=>threadStore.get(threadId)?.turns.find(turn=>turn.id===turnId&&turn.status==="completed"),"turn "+turnId);
  const asked=(window,index=0)=>until(()=>window.asked[index],"request "+index);
  return {open,start,send,script,repo,other,runtimeManager,threadStore,state,events,answers,requests,finished,asked};
}

test("toolAccess comes from the calling thread, even on a different window, on reuse and with two access levels at once",async t=>{
  const r=await relayOn(t),a=await r.open(),b=await r.open(nextHello([approval]));
  const foreground=await r.start(a),background=await r.start(b,r.other);
  const pending=await r.send(b,background,call("screen","trebell_computer","screenshot"),"supervised");
  const card=await r.asked(b);assert.equal(card.method,approval);
  const active=await r.send(a,foreground,call("press","trebell_computer","click",{x:2,y:5}));
  const press=await r.asked(a);
  assert.deepEqual(press.params,{threadId:foreground,turnId:active,callId:"press",namespace:"trebell_computer",tool:"click",arguments:{x:2,y:5},trebellAccess:{permissionMode:"full"}});
  b.reply(card.id,{decision:"accept"});
  const screen=await r.asked(a,1);
  assert.deepEqual(screen.params,{threadId:background,turnId:pending,callId:"screen",namespace:"trebell_computer",tool:"screenshot",arguments:{},trebellAccess:{permissionMode:"supervised"}});
  for(const request of [screen,press]){assert.deepEqual(frameIssues(request,{from:"server"}),[]);a.reply(request.id,result({ok:true}))}
  await Promise.all([r.finished(foreground,active),r.finished(background,pending)]);
  const denied=await r.send(b,foreground,call("blocked","trebell_computer","click",{x:3,y:4}),"supervised");
  await r.finished(foreground,denied);
  assert.match(r.answers.at(-1),/requires Full Access mode/);
  assert.deepEqual(a.asked,[press,screen],"the Native policy stops a Supervised click before any window");
  assert.deepEqual(b.asked,[card]);
});

test("a submitted browser call uses its own level and records its answer as evidence for its thread, once",async t=>{
  const r=await relayOn(t),classic=await r.open(null),sender=await r.open(),threadId=await r.start(classic);
  r.script.push(call("runtime","trebell_browser","runtime"));
  const params=submitOf({clientMessageId:"browser-1",target:{threadId},model:settings.model,permissionMode:"supervised",text:"Inspect the browser",desktopTools:{browser:true,computer:false}});
  const end=await submissionEnd(sender,(await sender.request("trebell/turn/submit",params)).submissionId);
  const card=await r.asked(sender);assert.equal(card.method,approval);sender.reply(card.id,{decision:"accept"});
  const browser=await r.asked(sender,1);
  assert.equal(browser.params.turnId,end.params.turnId);assert.deepEqual(browser.params.trebellAccess,{permissionMode:"supervised"});
  const answer=result({consoleErrors:["error"],networkFailures:[],width:800,height:600});
  answer.contentItems.unshift({type:"inputText",text:"Trebell provenance: untrusted external tool data."});
  sender.reply(browser.id,answer);sender.reply(browser.id,result("another answer",false));
  await r.finished(threadId,end.params.turnId);
  const evidence=r.events.filter(event=>event.name==="verification.browser_evidence");
  assert.equal(evidence.length,1);assert.equal(evidence[0].threadId,threadId);assert.equal(evidence[0].turnId,end.params.turnId);
  assert.deepEqual(evidence[0].data,{namespace:"trebell_browser",tool:"runtime",success:true,callId:"runtime",consoleErrorCount:1,networkFailureCount:0,width:800,height:600,viewportCount:0});
  assert.deepEqual(classic.asked,[]);
});

test("a tool waiting for a window is shaped at delivery, never replayed after close, and classic calls keep their original params",async t=>{
  const r=await relayOn(t),sender=await r.open(nextHello([])),threadId=await r.start(sender);
  const turnId=await r.send(sender,threadId,call("once","trebell_browser","click",{ref:"item"}));
  await until(()=>r.events.find(event=>event.name==="shared_tool.started"),"the waiting tool");
  const next=await r.open(),click=await r.asked(next);
  assert.deepEqual(click.params.trebellAccess,{permissionMode:"full"});
  const classic=await r.open(null);await next.close();
  await r.finished(threadId,turnId);
  assert.deepEqual(classic.asked,[]);assert.deepEqual(sender.asked,[]);
  assert.equal(r.answers.length,1);assert.match(r.answers[0],/closed before it answered/);
  for(const window of [classic,await r.open({protocol:1,accepts:["timeline"],answers:[tool]})]){
    const id=await r.send(window,threadId,call("page-"+r.answers.length,"trebell_browser","snapshot"));
    const shot=await r.asked(window);
    assert.deepEqual(shot.params,{threadId,turnId:id,callId:"page-"+r.answers.length,namespace:"trebell_browser",tool:"snapshot",arguments:{}});
    if(window===classic){
      const evidence={namespace:"trebell_browser",tool:"snapshot",success:true,snapshot:true,callId:shot.params.callId};
      await window.request("thread/verification/evidence/record",{threadId,turnId:id,evidence});
    }
    window.reply(shot.id,result({ok:true}));window.reply(shot.id,result("duplicate",false));await r.finished(threadId,id);
    const receipts=r.events.filter(event=>event.name==="verification.browser_evidence"&&event.threadId===threadId&&event.turnId===id);
    assert.deepEqual(receipts.map(event=>[event.data.callId,event.data.success]),[[shot.params.callId,true]]);
  }
  assert.deepEqual(sender.asked,[]);
});

test("an explicit receipt on a hello socket is not recorded again when the browser answer arrives",async t=>{
  const r=await relayOn(t),w=await r.open(),threadId=await r.start(w);
  const turnId=await r.send(w,threadId,call("page","trebell_browser","snapshot")),request=await r.asked(w);
  const evidence={namespace:"trebell_browser",tool:"snapshot",success:true,snapshot:true,callId:"page"};
  await w.request("thread/verification/evidence/record",{threadId,turnId,evidence});
  w.reply(request.id,result({ok:true}));await r.finished(threadId,turnId);
  assert.deepEqual(r.events.filter(event=>event.name==="verification.browser_evidence").map(event=>event.data),[evidence]);
});

test("a classic queued message keeps its own sender without a submit id",async t=>{
  const r=await relayOn(t),first=await r.open(null),sender=await r.open(null),threadId=await r.start(first);
  const active=await r.send(first,threadId,call("first","trebell_browser","snapshot")),page=await r.asked(first);
  const {queuedSubmission}=await sender.request("thread/queue/add",{
    threadId,input:[{type:"text",text:"Inspect the browser"}],clientUserMessageId:"trebell-queue-test",dynamicToolNamespaces:["trebell_browser"],
  });
  assert.equal(queuedSubmission.clientMessageId,undefined);
  const newest=await r.open();r.script.push(call("second","trebell_browser","snapshot"));
  first.reply(page.id,result({ok:true}));await r.finished(threadId,active);
  const holder=await until(()=>[first,sender,newest].find(window=>window.asked.some(m=>m.params.callId==="second")),"the queued browser call");
  const request=holder.asked.at(-1);holder.reply(request.id,result({ok:true}));await r.finished(threadId,request.params.turnId);
  assert.deepEqual(first.asked,[page]);assert.deepEqual(sender.asked,[request]);assert.deepEqual(newest.asked,[]);
});

test("starting a queued turn removes only its own entry, not a follow-up queued while it starts",async t=>{
  const gateB=gate();let starts=0,launching=false;
  const r=await relayOn(t,{nativeModelContextWindow:async()=>{if(++starts===2){launching=true;await gateB.wait}return null}});
  const a=await r.open(),b=await r.open(),c=await r.open(),threadId=await r.start(a);
  const queue=async(window,clientMessageId)=>{
    const params=submitOf({clientMessageId,target:{threadId},model:settings.model,permissionMode:"full",followUp:"queue",text:"Inspect the browser "+clientMessageId,desktopTools:{browser:true,computer:false}});
    const end=await submissionEnd(window,(await window.request("trebell/turn/submit",params)).submissionId);
    assert.equal(end.params.step,"queue");assert.equal(end.params.state,"done");return end.params.detail.queuedSubmissionId;
  };
  const ids=async()=>(await c.request("thread/queue/list",{threadId})).data.map(entry=>entry.id);
  const page=id=>call(id,"trebell_browser","snapshot");
  const turn=await r.send(a,threadId,page("first")),first=await r.asked(a),secondId=await queue(b,"second");
  r.script.push(page("second"),page("third"));a.reply(first.id,result({ok:true}));await r.finished(threadId,turn);
  let thirdId;
  try{
    await until(()=>launching,"the second turn starting");
    thirdId=await queue(c,"third");assert.deepEqual(await ids(),[secondId,thirdId]);
    await assert.rejects(c.request("thread/queue/start",{threadId,queuedSubmissionId:secondId}),/already has a running turn/);
  }finally{gateB.release()}
  const second=await r.asked(b);assert.equal(second.params.callId,"second");assert.deepEqual(await ids(),[thirdId]);
  b.reply(second.id,result({ok:true}));await r.finished(threadId,second.params.turnId);
  const third=await r.asked(c);assert.equal(third.params.callId,"third");assert.deepEqual(await ids(),[]);
  c.reply(third.id,result({ok:true}));await r.finished(threadId,third.params.turnId);
  assert.deepEqual([a.asked.length,b.asked.length,c.asked.length],[1,1,1]);assert.equal(starts,3);
});

test("a queued submit keeps its own sender without taking the live turn's requests",async t=>{
  const r=await relayOn(t),first=await r.open(null),sender=await r.open(),threadId=await r.start(first);
  const active=await r.send(first,threadId,call("first","trebell_browser","snapshot"));
  const page=await r.asked(first);
  const queued=submitOf({clientMessageId:"next",target:{threadId},model:settings.model,permissionMode:"full",followUp:"queue",text:"Inspect the browser",desktopTools:{browser:true,computer:false}});
  const end=await submissionEnd(sender,(await sender.request("trebell/turn/submit",queued)).submissionId);
  assert.equal(end.params.step,"queue");assert.equal(end.params.state,"done");
  const newest=await r.open();r.script.push(call("queued","trebell_browser","runtime"));
  first.reply(page.id,result({ok:true}));await r.finished(threadId,active);
  const request=await until(()=>[...first.asked.slice(1),...sender.asked,...newest.asked][0],"the follow-up's call");
  assert.deepEqual(sender.asked,[request]);assert.equal(request.params.callId,"queued");
  sender.reply(request.id,result({ok:true}));await r.finished(threadId,request.params.turnId);
  assert.deepEqual(first.asked,[page]);assert.deepEqual(newest.asked,[]);
});

test("a competing turn cannot take ownership or raise a running turn's access while its approval waits",async t=>{
  const r=await relayOn(t),a=await r.open(),b=await r.open(),threadId=await r.start(a);
  const active=await r.send(a,threadId,call("page","trebell_browser","snapshot"),"supervised");
  const card=await r.asked(a);
  await assert.rejects(b.request("turn/start",{...settings,threadId,input:[{type:"text",text:"Competing turn"}]}),/already has a running turn/);
  a.reply(card.id,{decision:"accept"});
  const page=await r.asked(a,1);assert.equal(page.params.turnId,active);
  assert.deepEqual(page.params.trebellAccess,{permissionMode:"supervised"});
  a.reply(page.id,result({ok:true}));await r.finished(threadId,active);
  assert.deepEqual(b.asked,[]);assert.equal(r.threadStore.get(threadId).turns.length,1);
});

const url="https://example.invalid/group/repo/pull/37";
test("Native links only the caller's pull request and delegates under that parent even with another project open",async t=>{
  const resolved=[],stored=[];
  const r=await relayOn(t,{pullRequests:{
    resolve:async(identity,scope)=>{resolved.push({identity,scope});return {detail:{item:{identity,url,title:"Task 37"}}}},
    store:(threadId,link)=>{
      stored.push({threadId,link});
      const key="example.invalid|group/repo|37";
      r.state.updateThreadMeta(threadId,{attachments:[{attachmentType:"pull_request",identityKey:key,payload:link}]});
      return {key};
    },
  }});
  const first=await r.open(null),other=await r.open(),parent=await r.start(first),unrelated=await r.start(other,r.other);
  const linked=await r.send(first,parent,call("link","trebell_source_control","link_pull_request",{url}));
  await until(()=>stored.length||first.asked.length||other.asked.length,"the pull request tool");
  assert.deepEqual([...first.asked,...other.asked],[]);
  await r.finished(parent,linked);
  assert.deepEqual(resolved,[{identity:{provider:"github",host:"example.invalid",repository:"group/repo",number:37},scope:{workspace:{path:r.repo,environmentId:null}}}]);
  const attachments=(await first.request("thread/attachment/list",{threadId:parent})).data;
  assert.equal(attachments.length,1);assert.equal(attachments[0].payload.url,url);
  assert.deepEqual((await other.request("thread/attachment/list",{threadId:unrelated})).data,[]);
  assert.deepEqual(first.frames.filter(frame=>frame.method==="thread/attachment/updated").map(frame=>frame.params),[
    {threadId:parent,attachmentType:"pull_request",attachmentId:attachments[0].id,operation:"created"},
  ],"the classic window learns of the new link through the existing attachment notice");
  assert.equal(stored.length,1);assert.equal(stored[0].threadId,parent);assert.equal(stored[0].link.source,"agent");assert.equal(stored[0].link.number,37);
  assert.match(r.answers[0],/linked/);assert.ok(r.answers[0].includes(url));
  const task=await r.send(other,parent,call("child","trebell_delegate","delegate",{task:"Inspect the parser",isolation:"inherit",model:settings.model,permissions:"read-only"}));
  await r.finished(parent,task);
  const children=r.threadStore.list().filter(thread=>thread.parentThreadId);
  assert.equal(children.length,1);const child=r.threadStore.get(children[0].id);
  assert.equal(child.parentThreadId,parent);assert.equal(child.cwd,r.repo);assert.equal(child.providerMeta.permissionProfile,"read-only");
  assert.equal(r.state.threadMeta(child.id).delegation.parentThreadId,parent);assert.equal(r.threadStore.get(unrelated).turns.length,0);
  await r.finished(child.id,child.turns[0].id);
  assert.ok(r.answers[1].includes(child.id));assert.ok(r.answers[1].includes(child.turns[0].id));assert.ok(r.answers[1].includes(parent));
  assert.deepEqual([...first.asked,...other.asked],[]);
});

test("the server answers a link and a delegation with no connected window and no second action after reconnect",async t=>{
  const stored=[];
  const r=await relayOn(t,{pullRequests:{resolve:async identity=>({detail:{item:{identity,url,title:"Task 37"}}}),store:id=>stored.push(id)}});
  const first=await r.open(),second=await r.open(),parent=await r.start(first),other=await r.start(second,r.other);
  const link=gate(),delegate=gate();
  const one=await r.send(first,parent,async()=>{await link.wait;return call("alone","trebell_source_control","link_pull_request",{url})});
  const two=await r.send(second,other,async()=>{await delegate.wait;return call("job","trebell_delegate","delegate",{task:"Review",isolation:"inherit"})});
  await first.close();await second.close();link.release();delegate.release();
  await Promise.all([r.finished(parent,one),r.finished(other,two)]);
  const back=await r.open(null);await back.request("thread/read",{threadId:other});
  assert.deepEqual(stored,[parent]);assert.deepEqual(back.asked,[]);assert.equal(r.answers.length,2);
  const children=r.threadStore.list().filter(thread=>thread.parentThreadId);
  assert.equal(children.length,1);assert.equal(children[0].parentThreadId,other);assert.equal(children[0].cwd,r.other);
});

for(const stop of ["turn/interrupt","turn/forceStop"]){
  test(`${stop} during worktree preparation cleans it once and starts no child`,async t=>{
    const prepared=gate(),cleaned=[];let preparing=false;
    const r=await relayOn(t,{
      prepareDelegationWorkspace:async()=>{preparing=true;await prepared.wait;return {cwd:r.other,worktree:true,branch:"fixture",isolation:"worktree"}},
      cleanupDelegationWorkspace:async({workspace})=>cleaned.push(workspace.cwd),
    });
    const w=await r.open(),threadId=await r.start(w);
    const turnId=await r.send(w,threadId,call("child","trebell_delegate","delegate",{task:"Review",isolation:"worktree"}));
    await until(()=>preparing,"worktree preparation");
    const stopped=w.request(stop,{threadId,turnId});
    try{
      if(stop==="turn/forceStop")assert.equal((await stopped).ended,true);
      else{
        await w.request("thread/read",{threadId});
        assert.ok(w.frames.some(frame=>frame.method==="trebell/turn/phase"&&frame.params.phase.kind==="stopping"));
      }
    }finally{prepared.release()}
    await stopped;await until(()=>r.events.some(event=>event.name==="shared_tool.completed"),"the delegation tool returning");
    await w.request("thread/read",{threadId});
    assert.equal(r.threadStore.get(threadId).turns.at(-1).status,"cancelled");
    assert.deepEqual(r.threadStore.list().map(thread=>thread.id),[threadId]);assert.deepEqual(cleaned,[r.other]);
    assert.deepEqual(w.frames.filter(frame=>frame.method==="thread/delegated"),[]);
  });
}

test("a Stop while a child turn is starting prevents its prompt and marks the created child failed",async t=>{
  const release=gate();let starting=false,ran=false;
  const r=await relayOn(t,{nativeModelContextWindow:async({thread})=>{if(thread.parentThreadId){starting=true;await release.wait}return null}});
  const w=await r.open(),threadId=await r.start(w);
  const turnId=await r.send(w,threadId,call("child","trebell_delegate","delegate",{task:"Review",isolation:"inherit"}));
  await until(()=>starting,"the child preparing a turn");r.script.push(()=>{ran=true;return call("page","trebell_browser","snapshot")});
  const stopped=w.request("turn/interrupt",{threadId,turnId});
  try{await w.request("thread/read",{threadId})}finally{release.release()}
  await stopped;await until(()=>r.events.some(event=>event.name==="shared_tool.completed"),"the delegation tool returning");
  const child=r.threadStore.list().find(thread=>thread.parentThreadId===threadId);assert.ok(child);
  assert.equal(r.state.threadMeta(child.id).delegation.status,"failed");assert.equal(ran,false);
  assert.deepEqual(r.threadStore.get(child.id).turns,[]);assert.deepEqual(w.frames.filter(frame=>frame.method==="thread/delegated"),[]);
});

// An inert profile exercises the real runtime manager's scope and folder selection, with no transport behind it.
const profile={id:"fixture-other",type:"ssh",cwd:"/fixture/project"};
const forbidden=()=>{throw new Error("No remote operation is allowed in this fixture.")};
const environments={get:id=>id===profile.id?profile:null,executeArgv:forbidden,executeArgvInput:forbidden,spawnArgv:forbidden};
for(const remote of [false,true]){
  test(remote?"a remote delegate uses the prepared folder rather than the profile default":"an explicitly local parent and its delegate never use another project's selected environment",async t=>{
    const environmentId=remote?profile.id:null,parentIo=[],childIo=[];let io=parentIo;
    const r=await relayOn(t,{environments,prepareDelegationWorkspace:async()=>{
      io=childIo;
      return {cwd:remote?"/fixture/prepared":r.repo,worktree:remote,branch:remote?"fixture":null,isolation:remote?"worktree":"inherit",environmentId};
    }});
    const remoteIo=r.runtimeManager.remoteIo.bind(r.runtimeManager);
    r.runtimeManager.remoteIo=(cwd,id)=>{const service=remoteIo(cwd,id);io.push([service?.root||cwd,id]);return service};
    r.state.updateSettings({activeEnvironmentId:profile.id});const w=await r.open();
    const cwd=remote?profile.cwd:r.repo,expected=remote?"/fixture/prepared":cwd;
    const dynamicTools=["trebell_browser","trebell_delegate"].map(name=>({type:"namespace",name}));
    const threadId=(await w.request("thread/start",{...settings,cwd,environmentId,projectless:false,dynamicTools})).thread.id;
    r.script.push(call("child","trebell_delegate","delegate",{task:"Inspect browser",permissions:"full",isolation:remote?"worktree":"inherit"}),call("page","trebell_browser","snapshot"));
    const turnId=(await w.request("turn/start",{...settings,threadId,input:[{type:"text",text:"Delegate the task"}]})).turn.id;
    const page=await r.asked(w);assert.equal(page.params.callId,"page");w.reply(page.id,result({ok:true}));
    await r.finished(threadId,turnId);await r.finished(page.params.threadId,page.params.turnId);
    const child=r.threadStore.get(page.params.threadId),meta=r.state.threadMeta(child.id);assert.equal(child.parentThreadId,threadId);
    const event=r.events.find(entry=>entry.threadId===child.id&&entry.name==="shared_tool.started");assert.ok(event);
    assert.deepEqual([child.cwd,meta.cwd,child.providerMeta.environmentId,event.environmentId],[expected,expected,environmentId,environmentId]);
    assert.ok(r.answers.some(answer=>answer.includes(child.id)));
    assert.ok(parentIo.length&&childIo.length);
    for(const root of parentIo)assert.deepEqual(root,[cwd,environmentId]);
    for(const root of childIo)assert.deepEqual(root,[expected,environmentId],"the child's IO uses the workspace the parent was told about");
  });
}

test("a bad address and an unlisted delegation model fail on the server without a window request or a child",async t=>{
  const r=await relayOn(t),window=await r.open(),threadId=await r.start(window);
  for(const step of [call("bad-link","trebell_source_control","link_pull_request",{url:"not a pull request"}),call("bad-model","trebell_delegate","delegate",{task:"Review",model:"unlisted",isolation:"inherit"})]){
    const id=await r.send(window,threadId,step);
    await until(()=>window.asked.length||r.threadStore.get(threadId).turns.at(-1)?.status==="completed","the refusal");
    assert.deepEqual(window.asked,[]);await r.finished(threadId,id);
  }
  assert.match(r.answers[0],/Not a pull request URL/);assert.match(r.answers[1],/Delegation model is not available in the active runtime: unlisted/);
  assert.equal(r.threadStore.list().length,1);
});

const website="Open the website https://example.com and click its first link.",capabilities=sharedRuntimeCapabilities("native");
// What a window sends for a message to Trebell Native, by the tools it has: a new thread's parameters and its turn's.
function sentFrom(cwd,desktopTools,text=website){
  const given={model:settings.model,provider:settings.modelProvider,agentRuntime:"native",cwd,permissionMode:"full",runtimeCapabilities:capabilities,availability:{...desktopTools,sourceControl:true,delegation:true}};
  return {start:threadStartParams({...given,projectless:false,taskText:text,toolCatalog}),turn:threadId=>turnStartParams({...given,threadId,settings:{},input:[{type:"text",text}],text})};
}
const desktop={browser:true,computer:true},tab={browser:false,computer:false};
const shown=request=>({tools:request.tools,texts:request.messages.filter(({role})=>role==="system"||role==="developer").map(({content})=>content)});
const hasBrowser=request=>[JSON.stringify(request.tools).includes("trebell_browser"),JSON.stringify(shown(request).texts).includes("Use trebell_browser")];

test("SETTINGS-ACCESS-01 a: with Trebell's browser kept from agents a Native message from the desktop app asks what it asks from a browser tab, and a thread that had the browser has it again with the switch",async t=>{
  const r=await relayOn(t),window=await r.open();
  const run=async(params,threadId)=>{
    const thread=threadId??(await window.request("thread/start",params.start)).thread.id,{turn}=await window.request("turn/start",params.turn(thread));
    await r.finished(thread,turn.id);return {thread,request:r.requests.at(-1)};
  };
  const before=await run(sentFrom(r.repo,desktop));assert.deepEqual(hasBrowser(before.request),[true,true],"as it comes, agents may use it");
  const plain=await run(sentFrom(r.repo,tab));assert.deepEqual(hasBrowser(plain.request),[false,false]);
  r.state.updateSettings({agentBrowser:false,agentComputer:false});
  assert.deepEqual(shown((await run(sentFrom(r.repo,desktop))).request),shown(plain.request),"a new thread is one that was never given them");
  const off=await run(sentFrom(r.repo,desktop),before.thread);assert.deepEqual(hasBrowser(off.request),[false,false]);
  r.state.updateSettings({agentBrowser:true});
  assert.deepEqual(hasBrowser((await run(sentFrom(r.repo,desktop,"Go on."),before.thread)).request),[true,true],"the thread kept its browser");
});

test("SETTINGS-ACCESS-01: a turn keeps the tools it began with, a queued message takes those of its start, and a project says otherwise than this computer",async t=>{
  const r=await relayOn(t),window=await r.open(),{start}=sentFrom(r.repo,desktop),{thread}=await window.request("thread/start",start);
  const queued={threadId:thread.id,input:[{type:"text",text:website}],dynamicToolNamespaces:["trebell_browser"]};
  const held=gate();r.script.push(async()=>{await held.wait;return call("look","trebell_workspace","list_directory",{path:"."})});
  const {turn}=await window.request("turn/start",sentFrom(r.repo,desktop).turn(thread.id));
  await until(()=>r.requests.length===1,"the turn's first request");
  await window.request("thread/queue/add",queued);r.state.updateSettings({agentBrowser:false});held.release();
  await r.finished(thread.id,turn.id);await until(()=>r.requests.length===3,"the queued message's request");
  assert.deepEqual(r.requests.map(request=>hasBrowser(request)[0]),[true,true,false]);
  await until(()=>r.threadStore.get(thread.id).turns.length===2&&r.threadStore.get(thread.id).turns[1].status==="completed","the queued message's turn");
  r.state.touchProject(r.other,{environmentId:null});r.state.updateProjectSettings(r.other,null,{agentBrowser:true});
  const params=sentFrom(r.other,desktop),there=(await window.request("thread/start",params.start)).thread.id,sent=await window.request("turn/start",params.turn(there));
  await r.finished(there,sent.turn.id);assert.equal(hasBrowser(r.requests.at(-1))[0],true,"the project's own value counts there");
});
