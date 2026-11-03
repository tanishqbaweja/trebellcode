import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { continuityAdditionalContext, continuityContextValue, continuitySnapshot, normalizeContinuityNotes } from "../src/continuity-state.mjs";
import { EventJournal } from "../src/event-journal.mjs";
import { agentToolLifecycle } from "../src/agent-relay.mjs";

test("continuity notes normalize bounded explicit state",()=>{
  const notes=normalizeContinuityNotes(null,{completedWork:"Built auth\nAdded tests",importantDecisions:["Keep JWT compatibility"],unknown:"ignored"},1000);
  assert.deepEqual(notes.completedWork,["Built auth","Added tests"]);assert.deepEqual(notes.importantDecisions,["Keep JWT compatibility"]);assert.equal(notes.updatedAt,1000);assert.equal(Object.prototype.hasOwnProperty.call(notes,"unknown"),false);
});

test("continuity snapshot merges explicit notes with factual verification and failures",()=>{
  const snapshot=continuitySnapshot({
    threadId:"thread-1",
    goal:{threadId:"thread-1",status:"active",objective:"Preserve the public API while fixing the parser."},
    thread:{id:"thread-1",runtime:"claude",cwd:"/repo",turns:[{id:"turn-1",status:"completed"},{id:"turn-2",status:"failed"}]},
    meta:{branch:"feature/x",continuityNotes:{completedWork:["Implemented parser"],unresolvedFailures:["Known flaky test"],importantDecisions:["Keep public API"],artifactsCreated:[],pendingNextActions:["Run smoke test"],updatedAt:1000},queuedSubmissions:[{input:[{type:"text",text:"Publish the package"}]}]},
    verificationRecords:[{status:"failed",risk:"high",assessment:{verified:false,summary:"Browser flow still fails"},updatedAt:2000}],
    checkpoints:[{label:"before fix",commit:"abc123",root:"/repo",createdAt:1500}],
    traces:[{status:"error",name:"error",data:{message:"Provider disconnected"},at:2500}],
  });
  assert.equal(snapshot.workspace.branch,"feature/x");assert.equal(snapshot.verification.status,"failed");assert.deepEqual(snapshot.completedTurnIds,["turn-1"]);
  assert.deepEqual(snapshot.unresolvedFailures,["Known flaky test"]);assert.ok(snapshot.recentFailures.includes("Provider disconnected"));
  assert.deepEqual(snapshot.artifactsCreated,[]);assert.deepEqual(snapshot.pendingNextActions,["Run smoke test"]);assert.equal(snapshot.meaningful,true);
  const value=continuityContextValue(snapshot);assert.match(value,/Persistent Trebell continuity state/);assert.match(value,/Active goal: Preserve the public API while fixing the parser/);assert.match(value,/Browser flow still fails/);assert.match(value,/Keep public API/);
  assert.match(value,/Recent failure evidence/);assert.match(value,/Provider disconnected/);
  const merged=continuityAdditionalContext({"trebell.goal":{kind:"application",value:"goal"}},snapshot);assert.equal(merged["trebell.goal"].value,"goal");assert.match(merged["trebell.continuity"].value,/Implemented parser/);
});

test("continuity preserves an explicit active goal without inventing one when absent",()=>{
  const snapshot=continuitySnapshot({
    threadId:"thread-goal",
    thread:{id:"thread-goal",cwd:"/repo",turns:[]},
    goal:{status:"active",objective:"Keep the parser API stable while fixing incremental invalidation."},
  });
  assert.equal(snapshot.objective,"Keep the parser API stable while fixing incremental invalidation.");
  assert.match(continuityContextValue(snapshot),/Active goal: Keep the parser API stable while fixing incremental invalidation/);
});

test("derived-only continuity does not invent an explicit-note update timestamp",()=>{
  const snapshot=continuitySnapshot({threadId:"thread-1",thread:{id:"thread-1",turns:[{id:"done",status:"completed"}]},meta:{}});
  assert.equal(snapshot.notes.updatedAt,0);assert.equal(snapshot.meaningful,true);assert.deepEqual(snapshot.completedTurnIds,["done"]);
});

test("continuity formats structured verification summaries and preserves missing or failed evidence for the same-agent loop",()=>{
  const snapshot=continuitySnapshot({
    threadId:"thread-verify",
    verificationRecords:[{
      status:"incomplete",risk:"medium",updatedAt:3000,
      assessment:{verified:false,summary:{required:4,passed:1,failed:1,blocked:0,missing:2},missing:[{id:"visual",reason:"No screenshot yet."},{id:"browser_runtime",reason:"Console not checked."}],failures:[{id:"tests",reason:"Command exited with code 1."}]},
    }],
  });
  assert.equal(snapshot.verification.summary,"1/4 required checks passed · 1 failed · 2 missing");
  assert.deepEqual(snapshot.verification.missing,["No screenshot yet.","Console not checked."],"a step the record does not describe is named by why alone, not by its id");
  assert.deepEqual(snapshot.verification.failures,["Command exited with code 1."]);
  const value=continuityContextValue(snapshot);
  assert.doesNotMatch(value,/\[object Object\]/);assert.match(value,/Verification still required/);assert.match(value,/- No screenshot yet/);assert.match(value,/Verification failures/);assert.match(value,/- Command exited with code 1/);
});

test("continuity preserves blocked restart recovery and uncertain tool state",()=>{
  const snapshot=continuitySnapshot({
    threadId:"thread-recovery",
    thread:{id:"thread-recovery",cwd:"/repo",runtime:"native",turns:[{id:"turn-1",status:"interrupted"}],recovery:{pending:false,blocked:true,turnId:"turn-1",reason:"uncertain_tool_action",message:"A tool may already have completed.",uncertainTools:[{id:"tool-1",namespace:"trebell_browser",tool:"click",status:"inProgress"}] }},
    meta:{},
  });
  assert.equal(snapshot.recovery.blocked,true);assert.deepEqual(snapshot.recovery.uncertainTools,["trebell_browser/click · inProgress"]);assert.ok(snapshot.unresolvedFailures.includes("A tool may already have completed."));assert.ok(snapshot.pendingNextActions.some(item=>/Inspect the uncertain restart-time tool/i.test(item)));
  const value=continuityContextValue(snapshot);assert.match(value,/Restart recovery: blocked/i);assert.match(value,/trebell_browser\/click · inProgress/);assert.match(value,/before repeating any side effect/i);
});

// NAN-A1-F-1: a queued follow-up is the person's until it is sent (they can still edit or remove it), so the model never reads it in
// the continuity of the turns before it.
test("a follow-up the person queued never reaches the model in the continuity block",()=>{
  const snapshot=continuitySnapshot({
    threadId:"thread-q",thread:{id:"thread-q",cwd:"/repo",turns:[{id:"turn-1",status:"completed"}]},
    meta:{queuedSubmissions:[{id:"q2",input:[{type:"text",text:"QUEUE-TWO then delete the build folder"}]}],trebellQueue:[{id:"q3",input:[{type:"text",text:"QUEUE-THREE"}]}],continuityNotes:{pendingNextActions:["Run the smoke test"],updatedAt:5}},
  });
  assert.deepEqual(snapshot.pendingNextActions,["Run the smoke test"]);
  const value=continuityContextValue(snapshot);
  assert.doesNotMatch(JSON.stringify(snapshot)+value,/QUEUE-TWO|QUEUE-THREE|build folder/);assert.doesNotMatch(value,/queue/i);
  assert.match(value,/Pending next actions:\n- Run the smoke test/);
});

// CL-A1-4: the turn whose file write the person declined, as the journal kept it (tour CL-A1, Claude Code). Before: "Recent failure
// evidence: - item/completed" and the pre-turn checkpoint listed as "Artifacts created: Create a file data.txt ... · commit 1983ae58".
test("failure evidence says what failed and that a card was declined, and no checkpoint is listed as an artifact the work created",()=>{
  const item=(id,type,tool)=>({name:"item/completed",status:"failed",turnId:"t1",data:{item:{id,type,status:"failed",...(tool?{tool}:{}),exitCode:null,durationMs:null,success:null}}});
  const traces=[
    item("toolu_read","dynamicToolCall","Read"),
    {name:"turn/completed",status:"failed",turnId:"t0",data:{turn:{id:"t0",status:"failed",durationMs:1000}}},
    {name:"turn/completed",status:"failed",turnId:"t2",data:{turn:{id:"t2",status:"failed",durationMs:1000}}},
    {name:"error",status:null,turnId:"t2",data:{message:"Claude Code takes PNG, JPEG, GIF and WebP images, not 'image/bmp'."}},
    item("toolu_bash","commandExecution"),
    {name:"permission.resolved",status:"decline",turnId:"t1",data:{toolCallId:"toolu_bash",title:"Bash",kind:"execute",decision:"decline",policyDecision:"CONFIRM"}},
    item("toolu_write","fileChange"),
    {name:"permission.resolved",status:"decline",turnId:"t1",data:{toolCallId:"toolu_write",title:"Write",kind:"edit",decision:"decline",policyDecision:"CONFIRM"}},
    {name:"item/completed",status:"failed",turnId:"t3",data:{item:{id:"cmd",type:"commandExecution",status:"failed",command:["node","count-lines.js"],exitCode:1}}},
    {name:"shared_tool.completed",status:"failed",turnId:"t4",data:{namespace:"trebell_workspace",name:"write_file",success:false,error:"The path is outside the workspace."}},
    {name:"native.tool.failed",status:"failed",turnId:"t4",data:{namespace:"trebell_workspace"}},
  ];
  const snapshot=continuitySnapshot({
    threadId:"thread-d",thread:{id:"thread-d",cwd:"/repo",turns:[{id:"t1",status:"completed"}]},meta:{},traces,
    checkpoints:[{label:"Create a file data.txt in this project with the three lines alpha, beta and gamm",commit:"1983ae58e0ad58a6f6fbe939cfae3b16e2613e82",root:"/repo",turnId:"t1",createdAt:1}],
  });
  assert.deepEqual(snapshot.recentFailures,["The Read call failed.","A turn failed.","Claude Code takes PNG, JPEG, GIF and WebP images, not 'image/bmp'.","The person declined a command.","The person declined a file change.","The command `node count-lines.js` failed with exit code 1.","The path is outside the workspace."],"a record with nothing to say of its failure is left out");
  assert.deepEqual(snapshot.artifactsCreated,[]);
  const value=continuityContextValue(snapshot);
  assert.doesNotMatch(value,/item\/completed|turn\/completed|native\.tool\.failed|Artifacts created|data\.txt|1983ae58|commit/);
  assert.match(value,/Recent failure evidence:\n- The Read call failed\./);
});

// D214-3: a check turn's continuity names its checks by what they check, never by the planner's step ids, which the model repeated
// ("Verification step focused_behavior passed").
test("the verification a continuity block carries names each check in words, never by its step id",()=>{
  const plan={risk:"low",steps:[{id:"diagnostics",kind:"diagnostics",required:true},{id:"focused_behavior",kind:"behavioral",required:true},{id:"diff_review",kind:"review",required:true}]};
  const snapshot=continuitySnapshot({threadId:"thread-v",verificationRecords:[{status:"incomplete",risk:"low",updatedAt:9,plan,assessment:{verified:false,summary:{required:3,passed:1,missing:2},missing:[{id:"focused_behavior",reason:"No evidence was recorded for this required step."},{id:"diff_review",reason:"No evidence was recorded for this required step."}]}}]});
  assert.deepEqual(snapshot.verification.missing,["trying the changed behavior · No evidence was recorded for this required step.","reviewing the changes · No evidence was recorded for this required step."]);
  assert.doesNotMatch(continuityContextValue(snapshot),/focused_behavior|diff_review|diagnostics/);
});

// The records as the app journals them: the relay's permission records (agent-relay.mjs permission()) and its emits, which
// event-journal.mjs keeps, with each call's item built by agentToolLifecycle as the relay builds it.
async function journaled(write){
  const home=await mkdtemp(join(tmpdir(),"trebell-continuity-"));
  const journal=new EventJournal({TREBELL_HOME:home,HOME:home},{maxRecords:100,maxBytes:256*1024});
  try{write(journal);await journal.flush();return journal.list({threadId:"thread-j",limit:80})}
  finally{await journal.close();await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
}
const emitted=(journal,runtime,method,params)=>journal.recordProtocol({runtime,direction:"runtime",method,params:{threadId:"thread-j",...params}});
const resolved=(journal,turnId,toolCallId,policyDecision)=>journal.record({runtime:"claude",threadId:"thread-j",turnId,category:"policy",name:"permission.resolved",status:"decline",data:{toolCallId,title:"Write",kind:"edit",optionKinds:["allow_once","reject_once"],decision:"decline",policyDecision}});
const completed=(journal,runtime,turnId,update)=>emitted(journal,runtime,"item/completed",{turnId,item:agentToolLifecycle({sessionUpdate:"tool_call_update",...update}).item,completedAtMs:1});

test("a refused call is said as declined only when the person was asked, and as not allowed when its access level or a rule refused it",async()=>{
  const traces=await journaled(journal=>{
    // Claude Code in Read-only: the relay refuses its write unasked (REJECT), and its row says why.
    resolved(journal,"t1","toolu_w","REJECT");
    completed(journal,"claude","t1",{toolCallId:"toolu_w",kind:"edit",title:"Write",status:"failed",locations:[{path:"/repo/a.txt"}],notAllowed:"Read-only does not allow changing files."});
    // Claude Code in Supervised: the person declined its card (CONFIRM).
    resolved(journal,"t2","toolu_x","CONFIRM");
    completed(journal,"claude","t2",{toolCallId:"toolu_x",kind:"edit",title:"Write",status:"failed",locations:[{path:"/repo/b.txt"}],declined:true});
    // Native: the person declined its card. Its approval journals no permission record; the call's item says it was declined.
    completed(journal,"native","t3",{toolCallId:"call_1",namespace:"trebell_workspace",tool:"write_file",status:"failed",rawOutput:{success:false,error:"The call was not approved."},declined:true});
    // A call whose item does not say (a record kept before items did) goes by its permission record.
    resolved(journal,"t4","toolu_y","REJECT");
    emitted(journal,"claude","item/completed",{turnId:"t4",item:{id:"toolu_y",type:"commandExecution",status:"failed",command:"Command"}});
  });
  const snapshot=continuitySnapshot({threadId:"thread-j",traces});
  assert.deepEqual([...snapshot.recentFailures].sort(),[
    "A command was not allowed by this thread's access level or a rule.",
    "A file change was not allowed by this thread's access level or a rule.",
    "The person declined a file change.",
    "The person declined the write_file call.",
  ]);
});

test("a failed turn is said in its own words, else as a failed turn, and a wait or a retry is not a failure",async()=>{
  const traces=await journaled(journal=>{
    // Codex: a retry notice, then its failure in its own words (error.message, willRetry false), then the failed turn.
    emitted(journal,"codex","error",{turnId:"t9",error:{message:"Reconnecting... 1/5"},willRetry:true});
    emitted(journal,"codex","error",{turnId:"t9",error:{message:"stream disconnected before completion"},willRetry:false});
    emitted(journal,"codex","turn/completed",{turn:{id:"t9",status:"failed",durationMs:500}});
    // Native: the relay's notice that the provider has not answered yet, then a turn that failed with nothing else said of it.
    emitted(journal,"native","error",{turnId:"t5",willRetry:true,waiting:true,error:{message:"OpenAI has not answered yet."}});
    emitted(journal,"native","turn/completed",{turn:{id:"t5",status:"failed",durationMs:500}});
  });
  assert.deepEqual([...continuitySnapshot({threadId:"thread-j",traces}).recentFailures].sort(),["A turn failed.","stream disconnected before completion"]);
  // An error record with nothing to say does not hide its turn's failure.
  const quiet=continuitySnapshot({threadId:"thread-q",traces:[{name:"error",status:null,turnId:"t7",data:{}},{name:"turn/completed",status:"failed",turnId:"t7",data:{turn:{id:"t7",status:"failed",durationMs:500}}}]});
  assert.deepEqual(quiet.recentFailures,["A turn failed."]);
});
