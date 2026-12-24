// A Codex turn that a limit or a model with no room ended (docs/ui-spec/15-wire.md WIRE-LIMIT-01), the whole way through the real server with a
// stand-in Codex (fixtures/codex-world.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { clean, codexWorld, texts, until } from "./fixtures/codex-world.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";

const world=(t,scenario,busyWaitsMs)=>codexWorld(end=>t.after(end),scenario,{options:{busyWaitsMs}}),slow={timeout:90_000};
const stored=async(window,threadId)=>(await window.request("thread/turns/list",{threadId,limit:10,sortDirection:"asc",itemsView:"full"})).data;
const BUSY={fail:"Selected model is at capacity. Please try a different model.",info:"serverOverloaded"},HALF={say:"Half of it.",phase:"commentary"};
const brief=turn=>[turn.status,turn.wentOn===true,turn.error?.message??null,(turn.retries||[]).map(retry=>[retry.state,/try (\d of \d)/.exec(retry.message)?.[1]]),texts(turn).map(([,words])=>words)];
const waiting=window=>window.waitFor(frame=>frame.method==="trebell/turn/retry"&&frame.params.retry.state==="running").then(frame=>frame.params.retry);

test("CONV-RETRY-01, WIRE-LIMIT-01 a: a Codex turn whose model has no room waits, says so and until when, and goes on by itself without a message of the person's, live and read back",slow,async t=>{
  const w=await world(t,{steps:[HALF,BUSY],goesOn:[[BUSY],[{say:"The other half."}]]},[40,40,40]),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project)),{threadId}=sent;
  const wait=await waiting(window);assert.match(wait.message,/^Selected model is at capacity\. Please try a different model\. Codex goes on by itself, try 1 of 3\.$/);assert.ok(wait.retryAtMs>=wait.startedAtMs);
  await window.waitFor(frame=>frame.method==="turn/completed"&&!frame.params.turn.wentOn);
  const ends=window.frames.filter(frame=>frame.method==="turn/completed").map(frame=>frame.params.turn),wanted=[["completed",true,null,[["recovered","1 of 3"]],["Half of it."]],["completed",true,null,[["recovered","2 of 3"]],[]],["completed",false,null,[],["The other half."]]];
  assert.deepEqual(ends.map(brief),wanted);assert.equal(ends[0].id,sent.turnId);assert.deepEqual((await stored(window,threadId)).map(brief),wanted);
  assert.deepEqual((await w.requests("turn/start")).map(({params})=>[params.input.length,params.turnTrigger??null]),[[1,null],[0,"trebell-carry-on"],[0,"trebell-carry-on"]]);
  // The thread read at work all the way.
  const said=window.frames.map(frame=>frame.method==="thread/status/changed"?frame.params.status.type:frame.method==="turn/completed"?frame.params.turn.wentOn?"on":"end":null).filter(Boolean);assert.deepEqual(said.slice(0,said.indexOf("end")).filter(word=>word==="idle"),[]);
  await w.restart();assert.deepEqual((await stored(await w.open(),threadId)).map(brief),wanted);clean(window,frameIssues);
});

test("WIRE-LIMIT-01 b: it gives up after its tries in a row, and a turn that got some work done starts the count afresh",slow,async t=>{
  const w=await world(t,{steps:[BUSY],goesOn:[[HALF,BUSY],[BUSY],[BUSY]]},[30,30]),window=await w.open(),{threadId}=await w.send(window,w.draft("m-1",w.project));
  const last=await window.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.status==="failed").then(frame=>frame.params.turn);
  assert.deepEqual([last.error,last.wentOn],[{message:"Selected model is at capacity. Please try a different model."},undefined]);
  const turns=await stored(window,threadId);assert.deepEqual(turns.map(turn=>turn.status),["completed","completed","completed","failed"]);assert.deepEqual(turns.map(turn=>brief(turn)[3][0]?.[1]??null),["1 of 2","1 of 2","2 of 2",null]);
  assert.equal((await w.requests("turn/start")).length,4);clean(window,frameIssues);
});

test("WIRE-LIMIT-01 c: Stop ends the wait and the turn, a message sent into it goes at once, and another model picked meanwhile takes over",slow,async t=>{
  const w=await world(t,{scripts:{"Check parser.js":[HALF,BUSY]},steps:[{say:"Done."}]},[60_000]),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project)),{threadId}=sent;
  await waiting(window);assert.deepEqual(await window.request("turn/interrupt",{threadId,turnId:sent.turnId}),{ok:true});
  await window.waitFor(frame=>frame.method==="thread/status/changed"&&frame.params.status.type==="idle");const stopped=await w.ended(window,sent.turnId);assert.deepEqual(brief(stopped),["cancelled",false,null,[["stopped","1 of 1"]],["Half of it."]]);assert.deepEqual(brief((await stored(window,threadId))[0]),brief(stopped));
  // A message steered into the wait.
  window.frames.length=0;const second=await w.send(window,w.draft("m-2",{threadId}));await waiting(window);
  const sooner=await w.send(window,w.draft("m-3",{threadId},{text:"Leave it at that",followUp:"steer"}));assert.notEqual(sooner.turnId,second.turnId);assert.deepEqual(texts(await w.ended(window,sooner.turnId)),[["final","Done."]]);
  assert.deepEqual([(await w.ended(window,second.turnId)).wentOn,(await w.requests("turn/start")).length],[true,3]);
  // Another model.
  window.frames.length=0;const third=await w.send(window,w.draft("m-4",{threadId}));await waiting(window);
  assert.equal((await window.request("thread/settings/update",{threadId,model:"gpt-5.6-sol",modelLabel:"GPT-5.6 Sol",effort:"low"})).changed,true);
  const next=await window.waitFor(frame=>frame.method==="turn/completed"&&!frame.params.turn.wentOn).then(frame=>frame.params.turn);assert.deepEqual([next.model,next.modelLabel,texts(next)],["gpt-5.6-sol","GPT-5.6 Sol",[["final","Done."]]]);
  const {params}=(await w.requests("turn/start")).at(-1);assert.deepEqual([params.model,params.effort,params.input],["gpt-5.6-sol","low",[]]);assert.equal((await w.ended(window,third.turnId)).wentOn,true);clean(window,frameIssues);
});

test("WIRE-LIMIT-01 d: a turn a used-up allowance ended names it and when it comes back, live and read back, and ends all the same when Codex cannot say",slow,async t=>{
  const resetsAt=Math.floor(Date.now()/1000)+7200,rateLimits={rateLimits:{limitId:"codex",primary:{usedPercent:100,windowDurationMins:300,resetsAt},secondary:{usedPercent:61,windowDurationMins:10080,resetsAt:resetsAt+400_000},credits:{hasCredits:false,unlimited:false,balance:"0"},rateLimitReachedType:"rate_limit_reached"}};
  const steps=[HALF,{fail:"You've hit your usage limit.",info:"usageLimitExceeded"}],w=await world(t,{steps,rateLimits}),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project)),{threadId}=sent;
  const wanted={message:"You've hit your usage limit. See Usage for your Codex limits.",usageLimit:true,limit:{windowMins:300,resetsAtMs:resetsAt*1000,more:"self"}};
  assert.deepEqual([(await w.ended(window,sent.turnId)).error,(await stored(window,threadId))[0].error],[wanted,wanted]);
  await w.script({steps});await w.restart();const again=await w.open(),next=await w.send(again,w.draft("m-2",{threadId}));
  const {limit:_,...plain}=wanted;assert.deepEqual((await w.ended(again,next.turnId)).error,plain);
  assert.deepEqual((await stored(again,threadId)).map(turn=>turn.error),[wanted,plain]);clean(window,frameIssues);clean(again,frameIssues);
});

test("WIRE-LIMIT-01, WIRE-CODEX-01: a wait ends with its app-server, and the turn fails as Codex said",slow,async t=>{
  const w=await world(t,{steps:[BUSY]},[60_000]),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project));await waiting(window);
  process.kill((await w.requests("turn/start")).at(-1).pid);
  const turn=await w.ended(window,sent.turnId);assert.deepEqual([turn.status,turn.error.message],["failed","Selected model is at capacity. Please try a different model."]);
  await until(async()=>(await window.request("trebell/thread/view",{threadId:sent.threadId})).thread.status.type!=="active","the thread to rest");
});
