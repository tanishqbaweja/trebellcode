import test from "node:test";
import assert from "node:assert/strict";
import { requestTurnVerificationPlan, settledPlanRows, verificationPlanEvent, verificationStepWords } from "../ui/src/turn-verification.js";

test("turn verification retries only the checkpoint-link race and returns the persisted plan",async()=>{
  const calls=[],sleeps=[];
  const result=await requestTurnVerificationPlan({
    threadId:"thread-1",turnId:"turn-1",retries:3,
    request:async(path,options)=>{
      calls.push({path,options});
      if(calls.length<3)return {supported:false,reason:"checkpoint_unavailable"};
      return {supported:true,record:{id:"verification-1",turnId:"turn-1",risk:"medium",assessment:{summary:{required:3}}},nextAction:{action:"verify",nextStep:{id:"diagnostics",kind:"diagnostics"}},changedPaths:["ui/App.jsx"]};
    },
    sleep:async ms=>sleeps.push(ms),
  });
  assert.equal(calls.length,3);assert.deepEqual(sleeps,[100,200]);
  assert.deepEqual(calls[0].options.body,{threadId:"thread-1",turnId:"turn-1"});
  assert.equal(result.record.id,"verification-1");
  const event=verificationPlanEvent(result,"turn-1");
  assert.equal(event.status,"incomplete");assert.equal(event.title,"Verification planned · medium risk · 3 required checks · left to you: checking the changed files for errors");
  // It comes once the turn has ended, and reads on that turn's card as a notice of it after the steps it judged (notice 2).
  assert.equal(event.turnId,"turn-1");assert.equal(event.notice,2);
});

test("a turn whose checks already ran shows the assessment's outcome, not a waiting plan",()=>{
  const plan=(status,summary,nextAction={action:"complete"})=>verificationPlanEvent({record:{id:"verification-2",risk:"low",assessment:{status,summary}},nextAction},"turn-2");
  const verified=plan("verified",{required:2,passed:2,failed:0,blocked:0,missing:0});
  assert.equal(verified.title,"Verified · low risk · 2 required checks passed");assert.equal(verified.status,"done");assert.equal(verified.raw.outcome,"verified");
  assert.equal(plan("verified",{required:0}).title,"Verified · low risk · no required checks");
  const failed=plan("failed",{required:3,passed:2,failed:1,blocked:0,missing:0},{action:"repair",nextStep:{id:"targeted_tests"}});
  assert.equal(failed.title,"Verification failed · low risk · 1 of 3 required checks failed");assert.equal(failed.status,"failed");
  const blocked=plan("blocked",{required:2,passed:1,failed:0,blocked:1,missing:0},{action:"verify",nextStep:{id:"browser_interaction",kind:"browser"}});
  assert.equal(blocked.title,"Verification blocked · low risk · 1 of 2 required checks blocked · left to you: trying it in a browser");assert.equal(blocked.status,"warning");
  const partial=plan("incomplete",{required:3,passed:1,failed:0,blocked:0,missing:2},{action:"verify",nextStep:{id:"targeted_tests",kind:"tests"}});
  assert.equal(partial.title,"Verification planned · low risk · 3 required checks · 1 passed · next: running the tests");assert.equal(partial.status,"incomplete");
});

test("turn verification stays quiet when no verification record is needed",async()=>{
  const noChanges={supported:true,changedPaths:[],record:null,nextAction:{action:"complete"}};
  assert.equal(verificationPlanEvent(noChanges,"turn-1"),null);
  let calls=0;
  const unsupported=await requestTurnVerificationPlan({threadId:"thread-1",turnId:"turn-1",retries:3,request:async()=>{calls++;return {supported:false,reason:"not_git"}}});
  assert.equal(calls,1);assert.equal(unsupported.reason,"not_git");
});

test("a step reads in plain words for what it checks, never as its id",()=>{
  assert.equal(verificationStepWords({id:"focused_behavior",kind:"behavioral"}),"trying the changed behavior");
  assert.equal(verificationStepWords({id:"project_tests",kind:"tests"}),"running the tests");
  assert.equal(verificationStepWords({id:"typecheck",kind:"command"}),"running a command");
  assert.equal(verificationStepWords({id:"build",kind:"command",command:"npm run build"}),"running npm run build");
  assert.equal(verificationStepWords({id:"integration",kind:"integration"}),"checking the systems the change affects");assert.equal(verificationStepWords({id:"diff_review",kind:"review"}),"reviewing the changes");assert.equal(verificationStepWords(null),"one more check");
  const behavior=verificationPlanEvent({record:{id:"v",risk:"low",assessment:{status:"incomplete",summary:{required:1,missing:1}}},nextAction:{action:"verify",nextStep:{id:"focused_behavior",kind:"behavioral"}}},"turn-3");
  assert.equal(behavior.title,"Verification planned · low risk · 1 required check · next: trying the changed behavior");assert.doesNotMatch(behavior.title,/focused_behavior/);
});

test("a check turn whose check was not allowed names no next check: its row says checking stopped",()=>{
  const stopped=verificationPlanEvent({stopped:"not-approved",record:{id:"v2",risk:"low",assessment:{status:"incomplete",summary:{required:1,missing:1}}},nextAction:{action:"verify",nextStep:{id:"focused_behavior",kind:"behavioral"}}},"check-turn");
  assert.equal(stopped.title,"Verification planned · low risk · 1 required check · checking stopped");assert.equal(stopped.status,"incomplete");assert.doesNotMatch(stopped.title,/next:/);
});

// NAN-A1-20 and D214-6: a one-file write on Native, and a Muse Code task, ended with "Verification planned · low risk · 1 required
// check · next: one more check" that no check ever followed: a review step, which no check turn takes.
test("a plan row names a check no check turn takes in words, as left to the person",()=>{
  const review=verificationPlanEvent({record:{id:"v-r",risk:"low",assessment:{status:"incomplete",summary:{required:1,missing:1}}},nextAction:{action:"verify",nextStep:{id:"diff_review",kind:"review"}}},"turn-r");
  assert.equal(review.title,"Verification planned · low risk · 1 required check · left to you: reviewing the changes");assert.doesNotMatch(review.title,/one more check|next:|diff_review/);
  const visual=verificationPlanEvent({record:{id:"v-v",risk:"medium",assessment:{status:"incomplete",summary:{required:4,passed:2,missing:2}}},nextAction:{action:"verify",nextStep:{id:"visual",kind:"visual"}}},"turn-v");
  assert.equal(visual.title,"Verification planned · medium risk · 4 required checks · 2 passed · left to you: checking how it looks");
  // A check Trebell runs in a check turn of its own stays "next:".
  const command=verificationPlanEvent({record:{id:"v-c",risk:"low",assessment:{status:"incomplete",summary:{required:1,missing:1}}},nextAction:{action:"verify",nextStep:{id:"static_check",kind:"command",command:"npm run lint"}}},"turn-c");
  assert.equal(command.title,"Verification planned · low risk · 1 required check · next: running npm run lint");
});

// D214-5: the main card kept a grey "Verification planned · ... · next: trying the changed behavior" after its check passed; only
// the check's own card said Verified.
test("a check turn's reading settles the plan rows of the turns before it that waited on it",()=>{
  const plan=verificationPlanEvent({record:{id:"rec-1",risk:"low",assessment:{status:"incomplete",summary:{required:2,passed:1,missing:1}}},nextAction:{action:"verify",nextStep:{id:"focused_behavior",kind:"behavioral"}}},"turn-1");
  assert.equal(plan.title,"Verification planned · low risk · 2 required checks · 1 passed · next: trying the changed behavior");
  const started={id:"verification-auto-continue-rec-1-focused_behavior",kind:"verification",title:"Automatic check · trying the changed behavior",status:"done",raw:{recordId:"rec-1",turnId:"turn-2"}};
  const other={...verificationPlanEvent({record:{id:"rec-0",risk:"low",assessment:{status:"incomplete",summary:{required:1,missing:1}}},nextAction:{action:"verify",nextStep:{id:"diff_review",kind:"review"}}},"turn-0")};
  const rows=[other,{id:"step-1",kind:"commandExecution",title:"node count-keys.js",status:"done"},plan,started];
  const verified=verificationPlanEvent({continuation:true,sourceRecordId:"rec-1",rootRecordId:"rec-1",record:{id:"rec-2",risk:"low",assessment:{status:"verified",summary:{required:2,passed:2}}},nextAction:{action:"complete"}},"turn-2");
  const settled=settledPlanRows(rows,verified);
  assert.equal(settled[2].title,"Verified · low risk · 2 required checks passed · checked after this turn");assert.equal(settled[2].status,"done");
  assert.equal(settled[0],other,"another chain's row is left as it is");assert.equal(settled[1],rows[1]);assert.equal(settled[3],started);
  // A chain that goes on keeps the earlier row waiting, on the check that comes next; one that stopped says so; and nothing to settle
  // gives back the same rows.
  const more=verificationPlanEvent({continuation:true,rootRecordId:"rec-1",record:{id:"rec-3",risk:"low",assessment:{status:"incomplete",summary:{required:3,passed:2,missing:1}}},nextAction:{action:"verify",nextStep:{id:"targeted_tests",kind:"tests"}}},"turn-2");
  assert.deepEqual(settledPlanRows([plan],more).map(row=>[row.title,row.status]),[["Verification planned · low risk · 3 required checks · 2 passed · next: running the tests","incomplete"]]);
  const stopped=verificationPlanEvent({continuation:true,rootRecordId:"rec-1",stopped:"not-approved",record:{id:"rec-4",risk:"low",assessment:{status:"incomplete",summary:{required:2,passed:1,missing:1}}},nextAction:{action:"verify",nextStep:{id:"focused_behavior",kind:"behavioral"}}},"turn-2");
  assert.equal(settledPlanRows([plan],stopped)[0].title,"Verification planned · low risk · 2 required checks · 1 passed · checking stopped");
  assert.equal(settledPlanRows(rows,plan),rows);assert.equal(settledPlanRows(rows,verificationPlanEvent({record:{id:"x",assessment:{status:"verified"}}},"t")),rows);
});
