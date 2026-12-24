// Who asks (docs/ui-spec/05-requests.md REQUEST-ASKER-01): a card a subagent caused names that subagent, also once the main agent has
// answered, and its answer goes back to the one that asked.
import test from "node:test";
import assert from "node:assert/strict";
import { askedBy } from "../src/approval-card.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { clean, codexWorld, until } from "./fixtures/codex-world.mjs";
import { harnessWorld } from "./fixtures/harness-world.mjs";
import { nextHello } from "./fixtures/next-window.mjs";
import { claudeResult } from "./fixtures/scripted-claude-sdk.mjs";

const APPROVAL="item/tool/requestApproval",QUESTION="item/tool/requestUserInput",slow={timeout:60_000};
const asked=(window,method=APPROVAL)=>until(()=>window.asked.find(request=>request.method===method&&!request.seen),"the window to be asked").then(request=>{request.seen=true;return request});

test("REQUEST-ASKER-01: the line names a subagent by what its harness calls it and what it was given to do",()=>{
  assert.equal(askedBy({name:"Explore",about:"Find where\noffsets are read"}),"Asked by the subagent Explore (Find where offsets are read).");
  assert.deepEqual([askedBy({name:"Atlas"}),askedBy({about:"Check the docs"}),askedBy()],["Asked by the subagent Atlas.","Asked by a subagent (Check the docs).","Asked by a subagent."]);
});

test("REQUEST-ASKER-01: Claude Code's subagent is named on its approval and its question, also when it asks after the main agent answered, and the main agent's own card names nobody",slow,async t=>{
  const told=[],later=Promise.withResolvers(),signal=new AbortController().signal,w=await harnessWorld(t,"claude",{turn:async({message,emit,options})=>{
    const can=(name,input,extra={})=>options.canUseTool(name,input,{toolUseID:"t"+told.length,signal,...extra}).then(result=>{told.push(result);return result});
    await can("Bash",{command:"npm test"});
    emit({type:"system",subtype:"task_started",task_id:"agent-7",task_type:"local_agent",subagent_type:"Explore",description:"Find where offsets are read",uuid:"u-1"});
    await can("Bash",{command:"npm run lint"},{agentID:"agent-7"});await can("AskUserQuestion",{questions:[{question:"Which folder?",header:"",options:[{label:"src",description:""}]}]},{agentID:"agent-7"});
    emit(claudeResult(message));later.promise.then(()=>can("Bash",{command:"npm run build"},{agentID:"agent-7"}));
  }}),window=await w.open({...nextHello([APPROVAL,QUESTION]),harnessSends:["claude"]}),{turnId}=await w.send(window,w.draft("m-1",w.project)),line="Asked by the subagent Explore (Find where offsets are read).";
  const own=await asked(window);assert.doesNotMatch(own.params.reason,/subagent/);window.reply(own.id,{decision:"accept"});
  const lint=await asked(window);assert.equal(lint.params.reason.split("\n")[0],line);assert.equal(lint.params.command,"npm run lint");window.reply(lint.id,{decision:"accept"});
  const question=await asked(window,QUESTION);assert.equal(question.params.trebellAsker,line);window.reply(question.id,{answers:{q1:{answers:["src"]}}});await w.ended(window,turnId);
  // The subagent works on in the background. There is no turn to stop, and its refusal still says why.
  later.resolve();const build=await asked(window);assert.equal(build.params.reason.split("\n")[0],line);assert.deepEqual(build.params.trebellRefusal,["note"]);window.reply(build.id,{decision:"decline",note:"Not now."});
  await until(()=>told.length===4,"its answer");assert.deepEqual(told.map(result=>result.behavior),["allow","allow","allow","deny"]);assert.match(told[3].message,/Not now\./);
  for(const frame of window.frames)assert.deepEqual(frameIssues(frame,{from:"server"}),[]);
});

test("REQUEST-ASKER-01, WIRE-CODEX-02: what a sub-agent of Codex's asks shows in the thread that spawned it, by the sub-agent's name, and the answer goes to the sub-agent",{timeout:90_000},async t=>{
  const w=await codexWorld(end=>t.after(end),{scripts:{Wait:[{agent:"Atlas",role:"explorer",runs:"npm test"},{say:"Done."}],Leave:[{agent:"Vega",runs:"npm run lint",goesOn:true},{say:"Done."}]}}),window=await w.open(),{threadId,turnId}=await w.send(window,w.draft("m-1",w.project,{text:"Wait"}));
  const card=await asked(window);assert.deepEqual([card.params.threadId,card.params.reason,card.params.command,card.params.trebellRefusal],[threadId,"Asked by the subagent Atlas (explorer).","npm test",undefined]);
  window.reply(card.id,{decision:"accept"});await w.ended(window,turnId);const [answer]=await w.answers();assert.deepEqual(answer.result,{decision:"accept"});assert.notEqual(answer.params.threadId,threadId,"the sub-agent's own thread");
  const next=await w.send(window,w.draft("m-2",{threadId},{text:"Leave"}));await w.ended(window,next.turnId);const late=await asked(window);assert.equal(late.params.reason,"Asked by the subagent Vega.");
  window.reply(late.id,{decision:"decline"});await until(async()=>(await w.answers()).length===2,"the second answer");assert.deepEqual((await w.answers())[1].result,{decision:"decline"});clean(window,frameIssues);
});
