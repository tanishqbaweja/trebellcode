// WIRE-HELLO-01 and WIRE-SUBMIT-01 to WIRE-SUBMIT-05 for every harness but Native. Trebell Native is the active harness in all of them:
// a message runs in its own thread's harness and profile, or it does not run at all. Each check reads what the harness was really sent.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { HARNESS_SENDERS, harnessSendList } from "../src/relay-thread-view.mjs";
import { frameIssues, HELLO_FEATURES, helloResult } from "../src/ui-protocol/index.mjs";
import { resumeResult } from "../src/ui-protocol/timeline.mjs";
import { answerHello } from "../src/window-hello.mjs";
import { asking, harnessWorld, HARNESSES, onlyOnce, STEERED, SUBMIT } from "./fixtures/harness-world.mjs";
import { eventually } from "./fixtures/muse/relay-harness.mjs";
import { nextHello, submissionEnd, submissionFrames } from "./fixtures/next-window.mjs";
import { claudeResult } from "./fixtures/scripted-claude-sdk.mjs";

const starts=world=>world.requests.filter(entry=>entry.method==="turn/start").map(entry=>entry.params);
const messageOf=turn=>turn.items.find(item=>item.type==="userMessage");
const seed=(world,{instance=world.profile,stored=instance,environmentId=null,permission="supervised",session="prior-conversation"}={})=>{
  const thread=world.store.create({runtime:world.kind,cwd:world.cwd,model:world.model,providerSessionId:session,providerMeta:{runtimeInstanceId:stored,environmentId,permissionProfile:permission}});
  world.store.update(thread.id,{runtimeInstanceId:instance});return thread.id;
};
async function refuses(world,window,params,code){
  const end=await world.send(window,params);
  assert.equal(end.reason,"refused",JSON.stringify(end));assert.equal(end.error.code,code);assert.deepEqual(end.draft,params.draft);
  assert.deepEqual(frameIssues({method:"trebell/submission/failed",params:end},{from:"server"}),[]);
}

test("WIRE-HELLO-01: a window gets only the harnesses it asked for, that this server takes sends for and that it can also read",()=>{
  assert.deepEqual(HELLO_FEATURES,["timeline","streamIdentity","segments","phases","submit","threadFeed","itemRead","toolAccess","harnesses","jobs","connections","usage"]);
  const features=nextHello().accepts,options={features,version:"test",now:()=>1,segmentedHarnesses:new Set(["codex",...HARNESSES]),harnessSends:HARNESS_SENDERS};
  const hello=(asked,patch={},more={})=>answerHello({},{...nextHello(),...(asked===undefined?{}:{harnessSends:asked}),...more},{...options,...patch}).result;
  assert.deepEqual(hello([...HARNESS_SENDERS]).harnessSends,[...HARNESS_SENDERS]);
  assert.deepEqual(hello(["muse","cursor"]).harnessSends,["cursor","muse"]);
  assert.deepEqual(helloResult.parse(hello(["claude","native"])).harnessSends,["native","claude"]);
  for(const asked of [undefined,null,[],"cursor",["cursor","cursor"],["cursor","other"],["other"],[null]]){
    const answer=hello(asked);
    assert.equal(Object.hasOwn(answer,"harnessSends"),false,JSON.stringify(asked));assert.deepEqual(answer.features,features);assert.equal(answer.relayThreads.length,7);
  }
  // A server that runs no Codex gives none of it.
  const without=hello([...HARNESS_SENDERS],{segmentedHarnesses:new Set(HARNESSES)});assert.deepEqual([without.relayThreads.includes("codex"),without.harnessSends.includes("codex"),without.harnessSends.length],[false,false,7]);
  assert.equal(hello(["cursor"],{harnessSends:["grok"]}).harnessSends,undefined,"the server takes no sends for it");
  assert.equal(hello(["cursor"],{segmentedHarnesses:new Set(["grok"])}).harnessSends,undefined,"the window could not read what it starts");
  for(const missing of ["submit","timeline","segments","streamIdentity","itemRead"]){
    const accepts=features.filter(name=>name!==missing),answer=hello([...HARNESS_SENDERS],{},{accepts});
    assert.deepEqual(answer.harnessSends,missing==="submit"?undefined:["native"],missing);
  }
  const window={};
  const first=answerHello(window,nextHello(),options);
  assert.equal(answerHello(window,asking(),options),first,"a second hello cannot widen the first");
  const whole=hello([...HARNESS_SENDERS]);
  for(const bad of [{harnessSends:["other"]},{harnessSends:["codex"],relayThreads:["claude"]},{harnessSends:[]},{harnessSends:["cursor"],relayThreads:["grok"]},{features:features.filter(name=>name!=="submit")}])assert.equal(helloResult.safeParse({...whole,...bad}).success,false,JSON.stringify(bad));
  assert.deepEqual(harnessSendList(["cursor","native"]),["cursor","native"]);
});

for(const kind of HARNESSES){
  test(`WIRE-SUBMIT-01: a new ${kind} thread starts in its own harness while Trebell Native is the active one, once, and a second message continues it`,{timeout:90_000},async t=>{
    const world=await harnessWorld(t,kind),window=await world.open(),{store,draft,send,ended}=world;
    assert.deepEqual(window.hello.harnessSends,[kind]);
    const params=draft("opening",world.project,{permissionMode:"read-only"}),end=await send(window,params);
    assert.equal(end.state,"done",JSON.stringify(end));
    const turn=await ended(window,end.turnId);assert.equal(turn.status,"completed",turn.error?.message);
    const [thread]=store.list();
    assert.deepEqual([thread.runtime,thread.runtimeInstanceId,thread.providerMeta.runtimeInstanceId,thread.providerMeta.environmentId,thread.cwd,thread.providerMeta.permissionProfile],[kind,world.profile,world.profile,null,world.cwd,"read-only"]);
    assert.equal(messageOf(turn).clientId,"opening");
    assert.equal(world.seen[0].mode,"read-only");
    const steps=submissionFrames(window,end.submissionId).map(({params:{step,state}})=>[step,state]);
    for(const step of ["thread","checkpoint","turn"])assert.deepEqual(steps.filter(([name])=>name===step).at(-1),[step,"done"],JSON.stringify(steps));
    const next=await send(window,draft("second",{threadId:thread.id},{text:"Now check the tests."}));
    assert.equal((await ended(window,next.turnId)).status,"completed");
    const sent=await world.sent();onlyOnce(sent,"Check parser.js");onlyOnce(sent,"Now check the tests.");assert.equal(sent.length,2);
    // The same message sent again is answered with the turn it already has.
    const again=await send(window,draft("second",{threadId:thread.id},{text:"Now check the tests."}));
    assert.equal(again.turnId,next.turnId);assert.equal((await world.sent()).length,2);
    assert.deepEqual([world.state.settings().agentRuntime,world.state.settings().agentRuntimeInstanceId],["native","native-default"],"the active harness is left alone");
    assert.ok(starts(world).every(start=>start.model===world.model));
    for(const [name,...args] of world.asked.filter(([name])=>name==="models"))assert.deepEqual([name,args[0].harness,args[0].profile],["models",kind,world.profile]);
  });

  test(`WIRE-SUBMIT-01: only a window granted ${kind} can send there, and one without the grant starts nothing`,{timeout:60_000},async t=>{
    const world=await harnessWorld(t,kind),threadId=seed(world),others=HARNESSES.filter(name=>name!==kind);
    const reader=await world.open(nextHello()),other=await world.open(asking(others)),classic=await world.open(null);
    for(const [index,window] of [reader,other].entries()){
      await refuses(world,window,world.draft("no-grant-"+index,{threadId}),"harness-not-supported");
      await refuses(world,window,world.draft("no-new-"+index,world.project),"harness-not-supported");
    }
    await assert.rejects(classic.request(SUBMIT,world.draft("classic",{threadId})),{code:-32601});
    // The classic rule still holds for a window that names no harness: a thread waits for its own to be the active one.
    await assert.rejects(classic.request("turn/start",{threadId,input:[{type:"text",text:"Classic"}]}),/belongs to/);
    assert.deepEqual(world.launched,[]);assert.deepEqual(await world.sent(),[]);assert.equal(world.store.list().length,1);
  });

  test(`COMPOSER-QUEUE-01: a message queued for a running ${kind} turn starts by itself with the picks it was queued with, and tells no window of a submission`,{timeout:90_000},async t=>{
    const world=await harnessWorld(t,kind,{hold:true}),window=await world.open(),{store,draft,send,ended}=world;
    const first=await send(window,draft("first",world.project,{text:world.held}));assert.equal(first.state,"done",JSON.stringify(first));
    const {threadId}=first,queue=async(id,text,patch={})=>{
      const end=await send(window,draft(id,{threadId},{text,followUp:"queue",...patch}));
      assert.deepEqual([end.step,end.state],["queue","done"],JSON.stringify(end));return end;
    };
    const known=new Set([first.submissionId,(await queue("next","Then read the docs.",{thinking:"high",permissionMode:"edits"})).submissionId,(await queue("last","Then stop.")).submissionId]);
    const rows=(await window.request("thread/queue/list",{threadId})).data;
    assert.deepEqual(rows.map(row=>[row.clientMessageId,row.input[0].text]),[["next","Then read the docs."],["last","Then stop."]]);
    assert.equal((await world.sent()).filter(text=>text.includes("Then")).length,0,"nothing goes while the turn runs");
    const before=world.asked.length;
    await world.release(threadId);
    const done=async id=>(await window.waitFor(frame=>frame.method==="turn/completed"&&messageOf(frame.params.turn)?.clientId===id,60_000)).params.turn;
    assert.equal((await done("next")).status,"completed");assert.equal((await done("last")).status,"completed");
    const sent=await world.sent();onlyOnce(sent,"Then read the docs.");onlyOnce(sent,"Then stop.");
    assert.ok(sent.findIndex(text=>text.includes("docs"))<sent.findIndex(text=>text.includes("Then stop")),"in the order they were queued");
    const next=starts(world).find(start=>start.input[0].text==="Then read the docs.");
    assert.equal(next.permissionProfile,"edits");if(kind!=="antigravity")assert.equal(next.reasoningEffort,"high");
    assert.equal(world.seen.at(-2).mode,"edits");
    assert.deepEqual(world.asked.slice(before).filter(([name])=>name==="checkpoint").map(([,body])=>body.threadId),[threadId,threadId],"each queued message gets a checkpoint of its own");
    assert.deepEqual((await window.request("thread/queue/list",{threadId})).data,[]);
    const told=window.frames.filter(frame=>frame.method.startsWith("trebell/submission/")).map(frame=>frame.params.submissionId);
    assert.deepEqual([...new Set(told)].filter(id=>!known.has(id)),[],"no window hears of a submission it did not make");
    assert.equal(store.get(threadId).turns.length,3);
  });

  if(kind!=="antigravity")test(`COMPOSER-FOLLOW-01: ${STEERED.includes(kind)?`a message joins the running ${kind} turn once`:`${kind} says it cannot take a message into its running turn, and the turn goes on`}`,{timeout:90_000},async t=>{
    const world=await harnessWorld(t,kind,{hold:true}),window=await world.open(),{draft,send,ended}=world;
    const first=await send(window,draft("first",world.project,{text:world.held})),{threadId,turnId}=first;
    const params=draft("steer",{threadId},{text:"Skip the comments.",followUp:"steer"});
    if(!STEERED.includes(kind)){
      await refuses(world,window,params,"cannot-steer");await world.release(threadId);
      assert.equal((await ended(window,turnId)).status,"completed");
      assert.equal((await world.sent()).length,1);return;
    }
    const steered=await send(window,params);assert.deepEqual([steered.step,steered.turnId],["steer",turnId],JSON.stringify(steered));
    assert.equal((await send(window,params)).turnId,turnId,"sent again, it is answered with the turn it went into");
    if(kind!=="muse")await world.release(threadId);
    const turn=await ended(window,turnId);assert.equal(turn.status,"completed");
    assert.deepEqual(turn.items.filter(item=>item.type==="userMessage").map(item=>item.clientId),["first","steer"]);
    onlyOnce(await world.sent(),"Skip the comments.");
    assert.equal(world.store.get(threadId).turns.length,1);
  });

  test(`WIRE-SUBMIT-01: a ${kind} thread whose last turn failed, or was cut off by a restart of Trebell, takes the next message`,{timeout:90_000},async t=>{
    const world=await harnessWorld(t,kind),window=await world.open(),{draft,send,ended,store,model,profile,cwd}=world;
    const threads=["failed","cut off"].map(name=>{
      const {id}=store.create({runtime:kind,cwd,model,name,providerMeta:{runtimeInstanceId:profile,environmentId:null,permissionProfile:"supervised",projectless:false}});
      store.update(id,{runtimeInstanceId:profile});store.addTurn(id,{inputText:"Check the lexer."});return id;
    });
    store.finishTurn(threads[0],store.get(threads[0]).turns[0].id,{status:"failed",error:{message:"The provider gave up."}});store.reconcileRestart({continueAfterRestart:false});
    for(const [index,threadId] of threads.entries()){
      const end=await send(window,draft("again-"+index,{threadId}));assert.equal(end.state,"done",JSON.stringify(end));assert.equal((await ended(window,end.turnId)).status,"completed");
      assert.deepEqual(store.get(threadId).turns.map(turn=>turn.status),["failed","completed"]);
    }
  });

  test(`CONV-STOP-01: Stop ends the running ${kind} turn from a granted window and leaves the queue for the person`,{timeout:90_000},async t=>{
    const world=await harnessWorld(t,kind,{hold:true}),window=await world.open(),{draft,send,ended}=world;
    const {threadId,turnId}=await send(window,draft("first",world.project,{text:world.held}));
    await send(window,draft("waiting",{threadId},{text:"Not yet.",followUp:"queue"}));
    assert.deepEqual(await window.request("turn/interrupt",{threadId,turnId:"another-turn"}),{ok:false});
    await window.request("turn/interrupt",{threadId,turnId});
    assert.equal((await ended(window,turnId)).status,"cancelled");
    await new Promise(resolve=>setTimeout(resolve,150));
    assert.deepEqual((await window.request("thread/queue/list",{threadId})).data.map(row=>row.clientMessageId),["waiting"]);
    assert.equal((await world.sent()).some(text=>text.includes("Not yet.")),false);
  });

  test(`WIRE-SUBMIT-01: a ${kind} message never goes to another profile, a changed thread or another environment`,{timeout:60_000},async t=>{
    const world=await harnessWorld(t,kind),window=await world.open(),other=kind+"-other";
    for(const [name,identity] of Object.entries({"a profile that is gone":{instance:"gone"},"stored ids that disagree":{instance:world.profile,stored:other},"another environment":{environmentId:"away"}})){
      await refuses(world,window,world.draft(name,{threadId:seed(world,identity)}),"profile-unavailable");
    }
    // An older thread that never recorded where it works is where the app works now, as the classic window reads it.
    const older=seed(world),{environmentId,...rest}=world.store.get(older).providerMeta;assert.equal(environmentId,null);
    world.store.update(older,{providerMeta:rest});world.state.updateSettings({activeEnvironmentId:"away"});
    await refuses(world,window,world.draft("older",{threadId:older}),"profile-unavailable");
    world.state.updateSettings({activeEnvironmentId:null});
    await refuses(world,window,world.draft("named",world.project,{profile:"gone"}),"profile-unavailable");
    await refuses(world,window,world.draft("away",{project:{path:world.cwd,environmentId:"away"}}),"not-yet");
    const threadId=seed(world);
    await refuses(world,window,world.draft("switch",{threadId},{profile:other}),"profile-unavailable");
    world.turnOff();
    await refuses(world,window,world.draft("off",{threadId}),"profile-unavailable");
    assert.deepEqual(await world.sent(),[]);assert.deepEqual(world.launched,[]);assert.deepEqual(world.store.get(threadId).turns,[]);
  });

  test(`WIRE-SUBMIT-01: a ${kind} profile turned off, or a Stop, while the project is being captured keeps the draft and starts nothing`,{timeout:60_000},async t=>{
    for(const change of ["off","stop"]){
      const gate=Promise.withResolvers(),called=Promise.withResolvers();
      const world=await harnessWorld(t,kind,{services:{checkpoint:()=>{called.resolve();return gate.promise}}}),window=await world.open(),threadId=seed(world);
      const params=world.draft("held",{threadId}),accepted=await window.request(SUBMIT,params);
      const ended=window.waitFor(frame=>frame.method==="trebell/submission/failed"&&frame.params.submissionId===accepted.submissionId);
      await called.promise;
      if(change==="stop")assert.deepEqual(await window.request("trebell/submission/cancel",accepted),{cancelled:true});else world.turnOff();
      gate.resolve({id:"saved"});
      const {params:end}=await ended;
      assert.deepEqual([end.reason,end.error.code,end.draft],[change==="stop"?"cancelled":"refused",change==="stop"?"cancelled":"profile-unavailable",params.draft]);
      assert.deepEqual(await world.sent(),[]);assert.deepEqual(world.store.get(threadId).turns,[]);
    }
  });

  test(`WIRE-SUBMIT-01: a stricter access level holds for the ${kind} message it was sent with, from its start`,{timeout:60_000},async t=>{
    const world=await harnessWorld(t,kind),window=await world.open(),{draft,send,ended,store}=world;
    const opened=await send(window,draft("open",world.project,{permissionMode:"full"}));await ended(window,opened.turnId);
    const strict=await send(window,draft("strict",{threadId:opened.threadId},{permissionMode:"read-only",text:"Only look."}));await ended(window,strict.turnId);
    assert.deepEqual(world.seen.map(entry=>entry.mode),["full","read-only"]);
    assert.equal(store.get(opened.threadId).providerMeta.permissionProfile,"read-only");
  });
}

test("WIRE-SUBMIT-01: plan mode, an agent and a new worktree are taken only where the harness and this window have them",{timeout:90_000},async t=>{
  for(const kind of HARNESSES){
    const world=await harnessWorld(t,kind),window=await world.open(),plans=["claude","cursor"].includes(kind);
    await refuses(world,window,world.draft("tree",world.project,{workspaceMode:"worktree"}),"not-yet");
    await refuses(world,window,world.draft("agent",world.project,{providerAgent:"nobody"}),"agent-not-offered");
    if(!plans)await refuses(world,window,world.draft("plan",world.project,{collaborationMode:"plan"}),"not-yet");
    assert.deepEqual(await world.sent(),[],kind);assert.deepEqual(world.store.list(),[],kind);
    if(plans){
      const end=await world.send(window,world.draft("plan",world.project,{collaborationMode:"plan"}));assert.equal(end.state,"done",JSON.stringify(end));
      assert.equal(starts(world).at(-1).collaborationMode.mode,"plan");assert.equal(world.store.get(end.threadId).settings.collaborationMode.mode,"plan");
      await world.ended(window,end.turnId);
    }
    if(kind==="opencode"){
      const end=await world.send(window,world.draft("known",world.project,{providerAgent:"plan"}));assert.equal(end.state,"done",JSON.stringify(end));
      assert.equal(starts(world).at(-1).agent,"plan");await world.ended(window,end.turnId);
    }
  }
});

test("WIRE-SUBMIT-02: a Grok Build thread due a compaction compacts in a turn of its own first, and the message then goes once",{timeout:60_000},async t=>{
  const full={autoCompactContext:true,autoCompactThresholdPercent:85},usage={tokenUsage:{last:{inputTokens:900},modelContextWindow:1000}};
  const world=await harnessWorld(t,"grok",{settings:full}),window=await world.open(),threadId=seed(world);world.store.update(threadId,usage);
  const end=await world.send(window,world.draft("after",{threadId}));assert.equal(end.state,"done",JSON.stringify(end));
  await world.ended(window,end.turnId);
  const sent=await world.sent();
  assert.equal(sent.length,2);assert.match(sent[0],/^\/compact/);assert.match(sent[1],/Check parser\.js/);
  assert.deepEqual(submissionFrames(window,end.submissionId).filter(frame=>frame.params.step==="compaction").map(frame=>frame.params.state),["running","done"]);
  // Stop while it compacts: that turn is stopped, and the draft comes back unsent.
  const held=await harnessWorld(t,"grok",{settings:full,hold:true}),other=await held.open(),second=seed(held);held.store.update(second,usage);
  const params=held.draft("stopped",{threadId:second}),accepted=await other.request(SUBMIT,params);
  await other.waitFor(frame=>frame.method==="turn/started"&&frame.params.threadId===second);
  assert.deepEqual(await other.request("trebell/submission/cancel",accepted),{cancelled:true});
  const [compaction]=held.store.get(second).turns;assert.equal((await held.ended(other,compaction.id)).status,"cancelled");
  assert.equal((await held.sent()).length,1);assert.equal(held.store.get(second).turns.length,1);
});

test("WIRE-SUBMIT-03, LEDGER-CONV-69: Stop while Muse Code compacts before a message ends that compaction in Muse too, and the message sent again goes on with the conversation",{timeout:60_000},async t=>{
  const world=await harnessWorld(t,"muse",{settings:{autoCompactContext:true,autoCompactThresholdPercent:85},environment:{MUSE_FAKE_CONTEXT_USED:"943721",MUSE_FAKE_COMPACT:"hold"}}),window=await world.open(),{muse}=world.stand;
  const first=await world.send(window,world.draft("first",world.project)),{threadId}=first;await world.ended(window,first.turnId);
  const accepted=await window.request(SUBMIT,world.draft("second",{threadId},{text:"Go on."}));
  await eventually(async()=>(await muse.frames("session/compact")).length===1,"Muse's compaction");
  assert.deepEqual(await window.request("trebell/submission/cancel",accepted),{cancelled:true});
  world.state.updateSettings({autoCompactContext:false});
  const again=await world.send(window,world.draft("again",{threadId},{text:"Go on."}));assert.equal(again.state,"done",JSON.stringify(again));assert.equal((await world.ended(window,again.turnId)).status,"completed");
  assert.deepEqual([(await muse.hosts()).length,(await muse.frames("session/resume")).length,(await muse.frames("session/compact")).length],[2,1,1],"the host whose compaction was stopped is gone");
});

test("WIRE-SUBMIT-06: a window that opens a thread while a message is on its way to it reads that message with its steps and hears of the rest, and has the draft back only once the window that sent it is gone",{timeout:90_000},async t=>{
  let gate=Promise.withResolvers();
  const world=await harnessWorld(t,"cursor",{services:{checkpoint:async()=>{await gate.promise;return {id:"capture"}}}}),threadId=seed(world),{draft,store}=world;
  const sender=await world.open(),view=async window=>{const {sending}=await window.request("trebell/thread/view",{threadId});return sending};
  const onItsWay=async(id,text)=>{
    const {submissionId}=await sender.request(SUBMIT,draft(id,{threadId},{text}));await sender.waitFor(frame=>frame.params?.submissionId===submissionId&&frame.params.step==="checkpoint"&&frame.params.state==="running");
    const other=await world.open(),read=await view(other);
    assert.deepEqual({...read,steps:null},{submissionId,clientMessageId:id,harness:"cursor",model:world.model,permissionMode:"supervised",draft:{text,attachments:[],contextChips:[]},steps:null});
    assert.equal(read.steps.find(entry=>entry.step==="checkpoint").state,"running");
    return {submissionId,other};
  };
  const first=await onItsWay("first","Check parser.js"),reader=await world.open({...nextHello(),accepts:HELLO_FEATURES.filter(name=>name!=="submit")});
  assert.equal(await view(reader),undefined,"a window that takes no submission's events reads none");
  gate.resolve();const end=await submissionEnd(first.other,first.submissionId);assert.equal(end.params.state,"done");
  const turn=await world.ended(first.other,end.params.turnId);assert.equal(messageOf(turn).clientId,"first","the turn's message is the one that was on its way");
  const from=frames=>frames.filter(frame=>frame.params.step!=="checkpoint"||frame.params.state!=="running").map(frame=>[frame.params.step,frame.params.state]);
  const heard=from(submissionFrames(first.other,first.submissionId)),sent=from(submissionFrames(sender,first.submissionId));
  assert.deepEqual(heard,sent.slice(-heard.length),"every step from where its read stood");assert.deepEqual(heard[0],["checkpoint","done"]);assert.equal(await view(sender),undefined);
  // Stopped from the window that only follows: the draft is the sender's.
  gate=Promise.withResolvers();const second=await onItsWay("second","And the lexer.");
  assert.deepEqual(await second.other.request("trebell/submission/cancel",{submissionId:second.submissionId}),{cancelled:true});
  assert.equal((await submissionEnd(sender,second.submissionId)).params.draft.text,"And the lexer.");assert.equal((await submissionEnd(second.other,second.submissionId)).params.draft,null);
  assert.equal(Object.hasOwn(await second.other.request("trebell/submission/read",{submissionId:second.submissionId}),"draft"),false);
  // Its sender gone, the draft goes to a window that still shows it.
  gate=Promise.withResolvers();const third=await onItsWay("third","And the docs.");await sender.close();
  assert.deepEqual(await third.other.request("trebell/submission/cancel",{submissionId:third.submissionId}),{cancelled:true});assert.equal((await submissionEnd(third.other,third.submissionId)).params.draft.text,"And the docs.");
  assert.equal(store.get(threadId).turns.length,1);
  for(const window of [first.other,second.other,third.other])for(const frame of window.frames)assert.deepEqual(frameIssues(frame,{from:"server"}),[],frame.method);
});

test("COMPOSER-QUEUE-01: a queued message whose profile was turned off stays in the queue and says why",{timeout:60_000},async t=>{
  const world=await harnessWorld(t,"claude",{hold:true}),window=await world.open(),{draft,send,ended}=world;
  const {threadId,turnId}=await send(window,draft("first",world.project));
  await send(window,draft("waiting",{threadId},{text:"Later.",followUp:"queue"}));
  world.turnOff();await world.release();await ended(window,turnId);
  const {params}=await window.waitFor(frame=>frame.method==="error"&&frame.params.threadId===threadId);
  assert.match(params.message,/Claude Code follow-up: .*profile is turned off/);
  assert.deepEqual((await window.request("thread/queue/list",{threadId})).data.map(row=>row.clientMessageId),["waiting"]);
  assert.equal((await world.sent()).length,1);
});

// Muse Code writes a report of its own on the host it started at the thread's level. That host cannot run another level's message.
test("COMPOSER-QUEUE-01: a message sent now from the queue at another access level while Muse Code writes its report stays queued and says why, never reaches that host, and goes by itself at its own level afterwards",{timeout:120_000},async t=>{
  const world=await harnessWorld(t,"muse",{environment:{MUSE_FAKE_WORKFLOW_MS:"40",MUSE_FAKE_REPORT_HOLD:"1"}}),window=await world.open(),{draft,send,ended,store}=world;
  const first=await send(window,draft("first",world.project,{permissionMode:"full",text:"Please run workflow alpha-beta"})),{threadId}=first;await ended(window,first.turnId);
  const {params:{turn:report}}=await window.waitFor(frame=>frame.method==="turn/started"&&frame.params.threadId===threadId&&frame.params.turn.id!==first.turnId);
  const queued=await send(window,draft("supervised",{threadId},{text:"Now with approvals.",followUp:"queue"}));assert.equal(queued.step,"queue",JSON.stringify(queued));
  const rows=async()=>(await window.request("thread/queue/list",{threadId})).data,[row]=await rows();
  assert.deepEqual(await window.request("thread/queue/delete",{threadId,queuedSubmissionId:row.id,expectedInput:row.input,forSteer:true}),{deleted:true});
  const transfer={threadId,input:row.input,fromQueuedSubmissionId:row.id};
  await assert.rejects(window.request("turn/steer",{...transfer,expectedTurnId:report.id}),error=>/stays queued/.test(error.data?.queued)&&!/stays queued/.test(error.message));
  await window.request("thread/queue/add",transfer);
  assert.deepEqual((await rows()).map(item=>[item.clientMessageId,item.send.permissionMode]),[["supervised","supervised"]]);
  assert.equal((await world.sent()).some(text=>text.includes("Now with approvals.")),false);
  assert.equal(store.get(threadId).turns.at(-1).status,"inProgress","the report goes on");
  await world.release(threadId);
  const {params:{turn}}=await window.waitFor(frame=>frame.method==="turn/completed"&&messageOf(frame.params.turn)?.clientId==="supervised",60_000);
  assert.equal(turn.status,"completed");onlyOnce(await world.sent(),"Now with approvals.");
  assert.equal(starts(world).at(-1).permissionProfile,"supervised");assert.equal(store.get(threadId).providerMeta.permissionProfile,"supervised");assert.deepEqual(await rows(),[]);
});

test("COMPOSER-QUEUE-01, LEDGER-COMP-87: a queued message whose new session cannot start keeps why for every window that reads the queue, until it starts, changes or goes",{timeout:60_000},async t=>{
  const world=await harnessWorld(t,"cursor",{modeArgs:true,acp:{live:true},prompts:[{steps:[{update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text:"First."}}},{waitForRelease:true}]},{steps:[]}]}),window=await world.open();
  const lost={code:-32603,message:"Internal error",data:{message:'Session "gone" not found'}},full={code:-32603,message:"Internal error",data:{message:"No space left on device, token sk-proj-abcdefghijklmnopqrstuvwxyz0123456789"}};
  const change=async errors=>{const file=join(world.stand.fx.root,"scenario.json");await writeFile(file,JSON.stringify({...JSON.parse(await readFile(file,"utf8")),errors}))};
  const first=await world.send(window,world.draft("first",world.project)),{threadId}=first,row=async(from=window)=>(await from.request("thread/queue/list",{threadId})).data[0];
  const queued=await world.send(window,world.draft("then",{threadId},{text:"Then this",permissionMode:"read-only",followUp:"queue"}));assert.equal(queued.state,"done",JSON.stringify(queued));
  await change({"session/load":lost,"session/new":full});await world.release(threadId);await world.ended(window,first.turnId);
  await eventually(async()=>Boolean((await row()).notStarted),"the queue says why");
  const {notStarted,id,input}=await row(await world.open());assert.match(notStarted,/^No space left on device/);assert.doesNotMatch(notStarted,/sk-proj/,"a key in the harness's words is masked");
  assert.equal(Object.hasOwn(await row(await world.open(null)),"notStarted"),false,"a classic window reads the row as before");
  await window.request("thread/queue/update",{threadId,queuedSubmissionId:id,input:[{type:"text",text:"Then this instead"}],expectedInput:input});assert.equal((await row()).notStarted,undefined,"an edited message has not failed");
  await assert.rejects(window.request("thread/queue/start",{threadId,queuedSubmissionId:id}),/No space left on device/);assert.match((await row()).notStarted,/^No space left on device/);
  await change({"session/load":lost});await window.request("thread/queue/start",{threadId,queuedSubmissionId:id});assert.equal(await row(),undefined);assert.equal(world.store.get(threadId).turns.length,2);
});

test("WIRE-USAGE-01: the answer that opens a thread carries its newest reading, that of a turn still running included, and a classic window's the one its last ended turn left",{timeout:60_000},async t=>{
  const gates=[Promise.withResolvers(),Promise.withResolvers()];
  const asks=(emit,id,input)=>emit({type:"stream_event",parent_tool_use_id:null,event:{type:"message_start",message:{id,usage:{input_tokens:input,cache_creation_input_tokens:0,cache_read_input_tokens:0,output_tokens:1}}}});
  const world=await harnessWorld(t,"claude",{control:{getContextUsage:()=>({rawMaxTokens:200_000,maxTokens:200_000,totalTokens:0,percentage:0,isAutoCompactEnabled:true})},turn:async({message,index,emit})=>{
    asks(emit,`one-${index}`,40_000*(index+1));await gates[index].promise;emit(claudeResult(message,{usage:{input_tokens:40_000*(index+1),cache_creation_input_tokens:0,cache_read_input_tokens:0,output_tokens:20}}));
  }});
  const window=await world.open(),classic=await world.open(null),first=await world.send(window,world.draft("first",world.project)),{threadId}=first;
  const next=async()=>(await (await world.open()).request("trebell/thread/view",{threadId})).thread.tokenUsage,old=async()=>(await classic.request("thread/read",{threadId,includeTurns:false})).thread.tokenUsage;
  const reads=async input=>eventually(async()=>(await next())?.last.inputTokens===input,`a reading of ${input}`);
  await reads(40_000);assert.equal((await old())??null,null);gates[0].resolve();await world.ended(window,first.turnId);await reads(40_000);assert.equal((await old()).last.inputTokens,40_000);
  const second=await world.send(window,world.draft("second",{threadId},{text:"And the lexer."}));await reads(80_000);assert.equal((await old()).last.inputTokens,40_000);
  const answer=await (await world.open()).request("trebell/thread/view",{threadId});assert.deepEqual([answer.thread.tokenUsage.modelContextWindow,resumeResult.safeParse(answer).success],[200_000,true]);
  gates[1].resolve();await world.ended(window,second.turnId);assert.equal((await old()).last.inputTokens,80_000);
});
