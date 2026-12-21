import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { turnWithSegments, turnWithoutTextSegments } from "../src/text-segments.mjs";
import { RESTART_CONTINUATION_PROMPT, RESTART_LOOP_MESSAGE } from "../src/restart-continuation.mjs";
import { acpRelay, scriptedAcp, select } from "./fixtures/scripted-acp.mjs";

const chunk=text=>({update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text}}});
const cursorSetup={initialize:{protocolVersion:1,agentCapabilities:{loadSession:true}},sessionNew:{sessionId:"cursor-session",configOptions:[select("mode","mode","agent",["agent","plan","ask"]),select("model","model","default",[["default","Auto"]])]}};
// The relay's state with restart continuation on or off, as Settings keeps it.
function continuationState(on){
  const meta=new Map();
  return {settings:()=>({activeEnvironmentId:null,continueThreadsAfterRestart:on}),threadMeta:id=>meta.get(id)||{},updateThreadMeta:(id,patch)=>{const next={...(meta.get(id)||{}),...patch};meta.set(id,next);return next}};
}
// The thread store as the next start reads it: the same home, read afresh.
const nextStart=fx=>new AgentThreadStore({...process.env,TREBELL_HOME:join(fx.root,"home")});
// The text parts of each prompt the harness was sent.
const promptTexts=async fx=>(await fx.log()).filter(entry=>entry.method==="session/prompt").map(entry=>entry.params.prompt.filter(part=>part.type==="text").map(part=>part.text));

// Trebell's quit closed every harness session first, which ended a running turn as stopped or failed, so restart continuation went
// on only after a crash, never after a quit or an update's install. With continuation on, the turn the quit cuts off stays in progress
// with its reply so far, and the next start continues it.
test("a turn Trebell's quit cuts off with restart continuation on is left for the next start to continue, with its reply so far",{timeout:60000},async t=>{
  const fx=await scriptedAcp(t,{...cursorSetup,prompts:[{steps:[chunk("Half of the plan")],hang:true}]});
  const {rpc,next,relay}=await acpRelay(t,"cursor",fx,{state:continuationState(true)});
  const started=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"});
  const said=next(message=>message.method==="item/agentMessage/delta");
  const {turn}=await rpc("turn/start",{threadId:started.thread.id,input:[{type:"text",text:"Plan the parser rework"}]});
  await said;
  await relay.close();
  const after=nextStart(fx);
  assert.deepEqual(after.reconcileRestart({continueAfterRestart:true}),[{threadId:started.thread.id,turnId:turn.id,runtime:"cursor"}],"the next start continues the turn");
  const stored=after.get(started.thread.id).turns.find(entry=>entry.id===turn.id);
  assert.equal(stored.status,"interrupted");
  assert.deepEqual(stored.items.filter(item=>item.type==="agentMessage").map(item=>item.text),["Half of the plan"],"with what the harness wrote before the quit");
  assert.equal(after.liveTurn(started.thread.id),null,"the live record is taken in");
});

// A harness can leave its stretch open right up to the relay's restart branch, unlike a Native provider whose abort closes it.
test("quit for restart closes the open relay stretch as commentary and clears it from the live record",{timeout:60_000},async t=>{
  const fx=await scriptedAcp(t,{...cursorSetup,prompts:[{steps:[chunk("Checking the parser")],hang:true}]});
  const {rpc,next,relay,threadStore}=await acpRelay(t,"cursor",fx,{state:continuationState(true),harnessTextSegments:["cursor"]});
  const {thread}=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"});
  const wrote=next(frame=>frame.method==="item/agentMessage/delta");
  const {turn}=await rpc("turn/start",{threadId:thread.id,input:[{type:"text",text:"Check the parser"}]});
  await wrote;
  assert.deepEqual(threadStore.get(thread.id).turns.at(-1).items.map(item=>item.type),["userMessage"]);
  await relay.close();
  const stored=threadStore.get(thread.id).turns.at(-1);
  assert.equal(stored.status,"inProgress");
  assert.deepEqual(stored.items.slice(1),[{type:"textSegment",id:`segment-${turn.id}-1`,phase:"commentary",text:"Checking the parser",reply:{itemId:`assistant-${turn.id}`,offset:0},superseded:null}]);
  assert.deepEqual(threadStore.liveTurn(thread.id),{turnId:turn.id,delivered:true,reply:"Checking the parser"});
  const after=nextStart(fx);
  try{
    after.reconcileRestart({continueAfterRestart:true});
    assert.deepEqual(after.get(thread.id).turns.at(-1).items.map(item=>item.type),["userMessage","textSegment","agentMessage"]);
    assert.equal(after.liveTurn(thread.id),null);
  }finally{after.close()}
});

test("a stretch closed since the last live save replaces its stale prefix, not the continuation's reply",async t=>{
  const fx=await scriptedAcp(t,cursorSetup),store=nextStart(fx),thread=store.create({runtime:"cursor",cwd:fx.root,providerSessionId:"cursor-session"});
  const {id}=store.addTurn(thread.id,{inputText:"Read"}),original=`assistant-${id}`;
  const open={type:"textSegment",id:`segment-${id}-1`,text:"Reading",phase:null,reply:null,superseded:null};
  assert.ok(store.keepLiveTurn(thread.id,id,{delivered:true,reply:open.text,items:[{...open,startedAtMs:1700000000000}]}));
  store.addItem(thread.id,id,{...open,text:"Reading the fixture.",phase:"commentary",reply:{itemId:original,offset:0}},{at:1});
  store.addItem(thread.id,id,{type:"commandExecution",command:"list",status:"completed",id:"list"});
  store.close();
  const after=nextStart(fx);
  try{
    after.reconcileRestart({continueAfterRestart:true});
    const cut=after.get(thread.id).turns.at(-1),shown=turnWithSegments(cut);
    assert.deepEqual(shown.items.map(item=>item.id),[`user-${id}`,open.id,"list"]);
    assert.deepEqual(shown.items[1].reply,{itemId:original+"-restart1",offset:0});
    assert.equal(shown.items[1].startedAtMs,undefined);
    assert.equal(turnWithoutTextSegments(cut).items.at(-1).text,"Reading the fixture.");
    after.restartTurn(thread.id,id);
    after.addItem(thread.id,id,{type:"agentMessage",id:original,text:"Finished."});
    assert.deepEqual(turnWithSegments(after.finishTurn(thread.id,id)).items.filter(item=>item.text).map(item=>item.text),["Reading the fixture.","Finished."]);
  }finally{after.close()}
});

// With continuation off the quit ends the turn as before: the next start finds nothing to continue.
test("a turn Trebell's quit cuts off with restart continuation off ends as its closed session ends it",{timeout:60000},async t=>{
  const fx=await scriptedAcp(t,{...cursorSetup,prompts:[{steps:[chunk("Half of the plan")],hang:true}]});
  const {rpc,next,relay}=await acpRelay(t,"cursor",fx,{state:continuationState(false)});
  const started=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"});
  const said=next(message=>message.method==="item/agentMessage/delta");
  const {turn}=await rpc("turn/start",{threadId:started.thread.id,input:[{type:"text",text:"Plan the parser rework"}]});
  await said;
  await relay.close();
  const after=nextStart(fx);
  assert.deepEqual(after.reconcileRestart({continueAfterRestart:false}),[]);
  const stored=after.get(started.thread.id).turns.find(entry=>entry.id===turn.id);
  assert.notEqual(stored.status,"inProgress");
  assert.deepEqual(stored.items.filter(item=>item.type==="agentMessage").map(item=>item.text),["Half of the plan"]);
});

// A turn's reply streamed only into memory until the turn ended, so a crash lost it. It goes into the stored turn as it streams, and
// the next start keeps it in the turn as a reply of its own, which the continuation's reply goes after.
test("the reply a turn streams is kept as it streams, and a crash leaves it in the turn",{timeout:60000},async t=>{
  const fx=await scriptedAcp(t,{...cursorSetup,prompts:[{steps:[chunk("Read the grammar. "),{wait:300},chunk("Now the lexer.")],hang:true}]});
  const {rpc,next}=await acpRelay(t,"cursor",fx,{state:continuationState(true),liveReplySaveMs:100});
  const started=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"});
  const said=next(message=>message.method==="item/agentMessage/delta"&&message.params.delta==="Now the lexer.");
  const {turn}=await rpc("turn/start",{threadId:started.thread.id,input:[{type:"text",text:"Plan the parser rework"}]});
  await said;await new Promise(resolve=>setTimeout(resolve,500));
  // What a crash leaves: the stored thread, read as the next start reads it.
  const crashed=nextStart(fx);
  assert.deepEqual(crashed.liveTurn(started.thread.id),{turnId:turn.id,delivered:true,reply:"Read the grammar. Now the lexer."});
  assert.deepEqual(crashed.reconcileRestart({continueAfterRestart:true}).map(item=>item.turnId),[turn.id]);
  const stored=crashed.get(started.thread.id).turns.find(entry=>entry.id===turn.id);
  assert.deepEqual(stored.items.filter(item=>item.type==="agentMessage").map(item=>[item.id,item.text]),[[`assistant-${turn.id}-restart1`,"Read the grammar. Now the lexer."]]);
});

// A turn whose continuation keeps ending in another restart (Trebell crashing as it goes on) was queued again at every start. It is
// continued three times within five minutes at most, a count the thread keeps across the restarts, and then left to the person.
test("a turn is continued after a restart three times within five minutes at most, and then left to the person",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-restart-loop-"));
  try{
    const store=new AgentThreadStore({...process.env,TREBELL_HOME:home});
    const thread=store.create({runtime:"cursor",cwd:home,providerSessionId:"cursor-session"}),turn=store.addTurn(thread.id,{inputText:"Rework the parser"});
    for(const restart of [1,2,3]){
      assert.deepEqual(store.reconcileRestart({continueAfterRestart:true}).map(item=>item.turnId),[turn.id],`restart ${restart} continues the turn`);
      // The continuation starts, and Trebell stops again before it ends.
      assert.equal(store.restartTurn(thread.id,turn.id).status,"inProgress");
    }
    assert.equal(store.get(thread.id).recovery.continuations.length,3);
    assert.deepEqual(store.reconcileRestart({continueAfterRestart:true}),[],"the fourth restart within five minutes does not continue it");
    const looped=store.get(thread.id);
    assert.deepEqual([looped.turns.at(-1).status,looped.turns.at(-1).error.message,looped.recovery.pending,looped.recovery.reason,looped.status.type],["interrupted",RESTART_LOOP_MESSAGE,false,"restart_loop","systemError"]);
    // Continuations that started more than five minutes ago no longer count.
    const old=Date.now()-6*60_000;
    store.update(thread.id,{status:{type:"active",activeFlags:[]},recovery:{...looped.recovery,blocked:false,continuations:[old,old+1,old+2]}});
    store.restartTurn(thread.id,turn.id);
    assert.deepEqual(store.reconcileRestart({continueAfterRestart:true}).map(item=>item.turnId),[turn.id],"a turn whose earlier continuations are past the window goes on");
    assert.equal(store.get(thread.id).recovery.continuations.length,1);
    // A turn that ends leaves no count behind for the thread's next turn.
    store.restartTurn(thread.id,turn.id);store.finishTurn(thread.id,turn.id,{status:"completed"});
    const next=store.addTurn(thread.id,{inputText:"Now the lexer"});
    assert.deepEqual(store.reconcileRestart({continueAfterRestart:true}).map(item=>item.turnId),[next.id]);
    assert.deepEqual(store.get(thread.id).recovery.continuations,[]);
  }finally{await rm(home,{recursive:true,force:true,maxRetries:10,retryDelay:100})}
});

// Restart continuation sent a bare "Continue where you left off.", which read as an order to redo the last step, and sent it also for a
// message the harness had never taken in, which then went on from the message before it. A message the harness took in goes on with
// words that say the turn was cut off and to check what its commands did; one it never took in is sent again, as the thread keeps it.
test("restart continuation says the turn was cut off, and sends a message the harness never took in again as the thread keeps it",{timeout:60000},async t=>{
  const fx=await scriptedAcp(t,{...cursorSetup,prompts:[{steps:[chunk("Checked the lexer.")]},{steps:[chunk("Planned it.")]}]});
  const store=nextStart(fx);
  const taken=store.create({runtime:"cursor",cwd:fx.root,providerSessionId:"cursor-session",name:"Taken"}),takenTurn=store.addTurn(taken.id,{inputText:"Check the lexer",delivered:false});
  store.keepLiveTurn(taken.id,takenTurn.id,{delivered:true});
  const unsent=store.create({runtime:"cursor",cwd:fx.root,providerSessionId:"cursor-session",name:"Unsent"}),unsentTurn=store.addTurn(unsent.id,{inputText:"Plan the parser rework",delivered:false});
  assert.equal(store.liveTurn(taken.id)?.delivered,true,"the taken message's turn says so in its live record");assert.equal(store.liveTurn(unsent.id),null);
  assert.deepEqual(store.reconcileRestart({continueAfterRestart:true}).map(item=>item.turnId).sort(),[takenTurn.id,unsentTurn.id].sort());
  assert.equal(store.get(taken.id).turns[0].delivered,true,"which the next start keeps in the turn");assert.equal(store.get(unsent.id).turns[0].delivered,false);
  const {ws,next,threadStore}=await acpRelay(t,"cursor",fx,{state:continuationState(true)});
  const ended=new Set(),both=next(message=>{if(message.method==="turn/completed")ended.add(message.params.turn.id);return ended.size===2},30_000);
  ws.send(JSON.stringify({method:"initialized"}));
  await both;
  const sent=await promptTexts(fx);
  assert.equal(sent.length,2);
  const requests=sent.map(parts=>parts.filter(text=>text===RESTART_CONTINUATION_PROMPT||text==="Plan the parser rework")).sort();
  assert.deepEqual(requests,[["Plan the parser rework"],[RESTART_CONTINUATION_PROMPT]],"the taken message's turn is continued with the words, and the unsent message goes again: "+JSON.stringify(sent));
  assert.ok(sent.flat().every(text=>!text.includes("Continue where you left off.")));
  for(const [thread,turn] of [[taken,takenTurn],[unsent,unsentTurn]])assert.equal(threadStore.get(thread.id).turns.find(entry=>entry.id===turn.id).status,"completed");
  for(const thread of [taken,unsent])assert.equal(threadStore.liveTurn(thread.id),null,"a turn's live record ends with it");
});

// A turn's message counts as taken in once the harness says so, or once it works on the turn, so a turn cut off later is continued.
test("a turn's message counts as taken in once the harness works on the turn",{timeout:60000},async t=>{
  const fx=await scriptedAcp(t,{...cursorSetup,prompts:[{steps:[{wait:400},chunk("Working on it.")],hang:true}]});
  const {rpc,next,threadStore}=await acpRelay(t,"cursor",fx,{state:continuationState(true)});
  const started=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"});
  const said=next(message=>message.method==="item/agentMessage/delta");
  const {turn}=await rpc("turn/start",{threadId:started.thread.id,input:[{type:"text",text:"Plan the parser rework"}]});
  assert.equal(threadStore.get(started.thread.id).turns.find(entry=>entry.id===turn.id).delivered,false,"not before the harness has it");
  assert.equal(threadStore.liveTurn(started.thread.id),null);
  await said;
  assert.equal(threadStore.liveTurn(started.thread.id)?.delivered,true,"the turn's live record says the harness has it");
});

// A live record's write whose rename failed (Windows refuses a rename onto a file another program holds open) left its .tmp beside the
// record. A failed write takes it away.
test("a live record's write that fails leaves no .tmp behind",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-live-tmp-"));
  try{
    const store=new AgentThreadStore({...process.env,TREBELL_HOME:home});
    const thread=store.create({runtime:"cursor",cwd:home,providerSessionId:"cursor-session"}),turn=store.addTurn(thread.id,{inputText:"Plan the parser rework",delivered:false});
    // A folder where the record goes refuses the rename onto it.
    const folder=join(home,"live-turns"),record=join(folder,thread.id+".json");await mkdir(record,{recursive:true});
    assert.equal(store.keepLiveTurn(thread.id,turn.id,{reply:"Half of the plan",delivered:true}),false,"the write fails");
    assert.deepEqual(await readdir(folder),[thread.id+".json"],"and leaves nothing of its own");
    await rm(record,{recursive:true,force:true});
    assert.equal(store.keepLiveTurn(thread.id,turn.id,{reply:"Half of the plan",delivered:true}),true);
    assert.deepEqual(await readdir(folder),[thread.id+".json"]);
  }finally{await rm(home,{recursive:true,force:true,maxRetries:10,retryDelay:100})}
});

// A thread deleted while its turn ran kept its live record: the turn's end, which drops it, found no thread to end. The delete drops it,
// and a save on its way for the deleted thread writes nothing.
test("a thread's delete drops its live record, and a save for it on its way writes nothing",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-live-delete-"));
  try{
    const store=new AgentThreadStore({...process.env,TREBELL_HOME:home});
    const thread=store.create({runtime:"cursor",cwd:home,providerSessionId:"cursor-session"}),turn=store.addTurn(thread.id,{inputText:"Plan the parser rework",delivered:false});
    const record=join(home,"live-turns",thread.id+".json");
    assert.equal(store.keepLiveTurn(thread.id,turn.id,{reply:"Half of the plan",delivered:true}),true);assert.equal(existsSync(record),true);
    assert.equal(store.delete(thread.id),true);
    assert.equal(existsSync(record),false,"the record goes with its thread");
    store.keepLiveTurn(thread.id,turn.id,{reply:"Half of the plan, and more",delivered:true});
    assert.equal(existsSync(record),false,"a save that comes after the delete writes nothing");
    assert.equal(new AgentThreadStore({...process.env,TREBELL_HOME:home}).liveTurn(thread.id),null);
  }finally{await rm(home,{recursive:true,force:true,maxRetries:10,retryDelay:100})}
});
