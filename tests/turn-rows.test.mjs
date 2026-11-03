// The rows of a turn tell the truth (tour NAN-A1-18, D214-4, NAN-A1-9, NAN-A1-F-3, CL-A1-9): a write waiting on its card names what it
// will do, and "Wrote" only once it is done; a Trebell Native command that exited non-zero reads failed; a fan-out worktree is named
// after the whole model id; a call that never ran is told to the model in plain words, safe to try again; and a Claude Code turn is
// filed under the model that ran it.
import test from "node:test";
import assert from "node:assert/strict";
import { activityRow, settledRow } from "../ui/src/activity-item.js";
import { activityItemStatus } from "../ui/src/activity-details.js";
import { completedItemStatus } from "../ui/src/tool-event-status.js";
import { worktreeNames } from "../ui/src/turn-support.js";
import { createNativeToolExecutor } from "../src/native-tool-executor.mjs";
import { nativePolicyContext } from "../src/native-configuration.mjs";
import { cutOffCall, turnWithCutOffCallsStopped } from "../src/agent-thread-store.mjs";
import { nativeRateLimitWaitMessage, trebellContextItem, turnModelFromUsage } from "../src/agent-relay.mjs";

const nativeWrite=(status,extra={})=>({type:"dynamicToolCall",id:"w3",namespace:"trebell_workspace",tool:"write_file",arguments:{path:"w3.txt",content:"three\n"},status,...extra});

test("a write waiting on its card reads Write w3.txt, waiting for approval, and Wrote only once it is done",()=>{
  const waiting=activityRow(nativeWrite("inProgress",{awaitingApproval:true}),{turnId:"t1"});
  assert.deepEqual([waiting.title,waiting.status],["Write w3.txt","awaitingApproval"]);
  const running=activityRow(nativeWrite("inProgress",{awaitingApproval:false}),{turnId:"t1"});
  assert.deepEqual([running.title,running.status],["Write w3.txt","running"]);
  const done=activityRow(nativeWrite("completed",{rawOutput:{path:"w3.txt",bytes:6}}),{turnId:"t1"});
  assert.deepEqual([done.title,done.status],["Wrote w3.txt","done"]);
  for(const status of ["failed","stopped","notRun","pending"])assert.equal(activityRow(nativeWrite(status),{turnId:"t1"}).title,"Write w3.txt",status);
  // An edit is named the same way, and an ACP call still pending on its card waits too.
  assert.equal(activityRow({type:"dynamicToolCall",id:"e1",namespace:"trebell_workspace",tool:"replace_text",arguments:{path:"a.js"},status:"inProgress"}).title,"Edit a.js");
  assert.equal(activityItemStatus({type:"commandExecution",id:"c1",status:"pending",awaitingApproval:true}),"awaitingApproval");
});

test("a Trebell Native command that exited non-zero reads failed, and one that exited 0 reads done",()=>{
  const run=(exitCode)=>({type:"dynamicToolCall",id:"r1",namespace:"trebell_terminal",tool:"run",arguments:{command:"node",args:["parse-kv.js","sample.env"]},status:"completed",rawOutput:{exitCode,stdout:"",stderr:exitCode?"TypeError":""}});
  assert.equal(activityRow(run(1),{turnId:"t1"}).status,"failed");
  assert.equal(activityRow(run(0),{turnId:"t1"}).status,"done");
  assert.equal(activityRow({...run(1),rawOutput:"exited 1"},{turnId:"t1"}).status,"done","an output with no exit code says nothing of one");
  // Another server's run is no command of Native's.
  assert.equal(activityRow({...run(1),namespace:"mcp_ci"},{turnId:"t1"}).status,"done");
});

test("a call that did not run keeps that live, and its row says why",()=>{
  assert.equal(completedItemStatus({status:"notRun"}),"notRun");
  const row=activityRow({type:"commandExecution",id:"c1",command:"node slow.js",status:"notRun",aggregatedOutput:null,refusal:{status:"notRun",text:"Stopped before this was approved, so it did not run."}},{turnId:"t1"});
  assert.deepEqual([row.status,row.output],["notRun","Stopped before this was approved, so it did not run."]);
  assert.equal(settledRow(row).status,"notRun");
});

test("a stopped or failed turn's running calls are cut off too, and a completed turn's are left alone",()=>{
  const running={type:"commandExecution",id:"c1",command:"node slow.js",status:"inProgress"},pending={type:"dynamicToolCall",id:"d1",namespace:"agent",tool:"Edit",status:"pending"};
  assert.equal(cutOffCall(running),true);assert.equal(cutOffCall(pending),true);
  assert.equal(cutOffCall({...running,runsPastTurn:true}),false,"work that runs on past its turn is its own");
  assert.equal(cutOffCall({type:"reasoning",id:"r1",status:"inProgress"}),false);
  assert.deepEqual(turnWithCutOffCallsStopped({id:"t1",status:"cancelled",items:[running,pending]}).items.map(item=>item.status),["stopped","stopped"]);
  const completed={id:"t2",status:"completed",items:[running]};assert.equal(turnWithCutOffCallsStopped(completed),completed);
});

test("a fan-out worktree is named after the whole model id",()=>{
  const names=worktreeNames("C:/repo","claude-haiku-4-5-20251001","mvzkias3hc8");
  assert.equal(names.branch,"trebell/claude-haiku-4-5-20251001-mvzkias3hc8");
  assert.equal(names.path,"C:/repo-trebell-claude-haiku-4-5-20251001-mvzkias3hc8");
  assert.equal(worktreeNames("C:/repo","claude-haiku-5-5","s").branch,"trebell/claude-haiku-5-5-s");
  assert.equal(worktreeNames("C:/repo","accounts/fireworks/models/llama-v3p1-405b-instruct","s").branch,"trebell/llama-v3p1-405b-instruct-s","an id with a path is named by its model");
  assert.equal(worktreeNames("C:/repo","m".repeat(60),"s").branch,"trebell/"+"m".repeat(48)+"-s","a very long id is cut from its end");
  assert.equal(worktreeNames("C:/repo","","s").branch,"trebell/model-s");
});

// The app's executor: Supervised, its confirm the relay's, its MCP broker the thread's.
function appExecutor({confirm=null,mcpBroker=null}={}){
  return createNativeToolExecutor({
    root:"/workspace",repository:false,projectAvailable:true,environment:{},confirm,mcpBroker,
    policyContext:nativePolicyContext({permissionProfile:"supervised",workspace:"/workspace",projectAvailable:true}),
    executeShared:async()=>({path:"w30.txt",bytes:4}),
  });
}

test("a call whose approval wait ended without an answer is told to the model as not run, in words alone",async()=>{
  const words="Not run: the approval card was not answered, so nothing was done. It is safe to try again.";
  const executor=appExecutor({confirm:async()=>{throw new Error(words)}});
  assert.deepEqual(await executor({id:"w30",namespace:"trebell_workspace",name:"write_file",arguments:{path:"w30.txt",content:"x"}}),{success:false,error:words});
  // The relay's close says it in its own words, which the row reads too.
  const closed=appExecutor({confirm:async()=>{throw new Error("Trebell closed before this was approved, so it did not run.")}});
  assert.deepEqual(await closed({id:"w31",namespace:"trebell_workspace",name:"write_file",arguments:{path:"w31.txt",content:"x"}}),{success:false,error:"Trebell closed before this was approved, so it did not run."});
  // A call the person declined is declined, as before.
  const declined=appExecutor({confirm:async()=>"decline"});
  const refusal=await declined({id:"w32",namespace:"trebell_workspace",name:"write_file",arguments:{path:"w32.txt",content:"x"}});
  assert.equal(refusal.confirmationRequired,true);assert.equal(refusal.error,"Tool execution was not approved.");
});

test("a call to an MCP server that is not connected is told to the model as not run and safe to try again",async()=>{
  const definition={namespace:"mcp_docs",name:"search",source:"mcp",inputSchema:{type:"object",properties:{}},policy:{kind:"read",riskLevel:"low",reversibility:"reversible",externalSideEffect:false,idempotent:true},requirements:{},rawDefinition:{serverId:"docs",serverName:"docs",toolName:"search"}};
  for(const message of ["Not connected","Native MCP server is not connected.","MCP stdio transport is not connected."]){
    const mcpBroker={toolDefinition:()=>definition,invocationDefinition:()=>null,call:async()=>{throw new Error(message)}};
    const result=await appExecutor({mcpBroker,confirm:async()=>"accept"})({id:"m1",namespace:"mcp_docs",name:"search",arguments:{}});
    assert.deepEqual(result,{success:false,error:"Not run: the MCP server \"docs\" is not connected, so the call never reached it. Nothing was done, and it is safe to try again once the server is connected."},message);
  }
  // A failure from the server itself is the server's.
  const mcpBroker={toolDefinition:()=>definition,invocationDefinition:()=>null,call:async()=>{throw new Error("search index missing")}};
  const failed=await appExecutor({mcpBroker,confirm:async()=>"accept"})({id:"m2",namespace:"mcp_docs",name:"search",arguments:{}});
  assert.equal(failed.error,"search index missing");assert.equal(failed.retrySafe,true,"an idempotent read is still safe to retry");
});

test("a Claude Code turn is filed under the model that ran it, counted from its process's running totals",()=>{
  const session={};
  const usage=(sonnet,haiku)=>({...(sonnet?{"claude-sonnet-5-5":{inputTokens:sonnet,outputTokens:sonnet/10,cacheReadInputTokens:0,cacheCreationInputTokens:0,costUSD:sonnet/1000}}:{}),...(haiku?{"claude-haiku-5-5":{inputTokens:haiku,outputTokens:haiku/10,cacheReadInputTokens:0,cacheCreationInputTokens:0,costUSD:haiku/5000}}:{})});
  // Plan mode with Haiku picked: Claude Code ran Sonnet.
  assert.equal(turnModelFromUsage(session,usage(3000,0)),"claude-sonnet-5-5");
  // The next turns ran Haiku: Sonnet's total did not grow, so they are Haiku's, though Sonnet's total is larger.
  assert.equal(turnModelFromUsage(session,usage(3000,500)),"claude-haiku-5-5");
  assert.equal(turnModelFromUsage(session,usage(3000,900)),"claude-haiku-5-5");
  // A new process counts from zero.
  assert.equal(turnModelFromUsage(session,usage(200,0)),"claude-sonnet-5-5");
  assert.equal(turnModelFromUsage(session,null),null);assert.equal(turnModelFromUsage(session,usage(200,0)),null,"nothing grew");
});

test("the rate-limit row and the context row say what happened in Trebell's words",()=>{
  assert.equal(nativeRateLimitWaitMessage({delayMs:15_000},"anthropic"),"Waiting on Anthropic API, which is limiting requests right now. Trying again in 15 s.");
  assert.equal(nativeRateLimitWaitMessage({delayMs:200},"unknown"),"Waiting on the model provider, which is limiting requests right now. Trying again in 1 s.");
  const evidence={"trebell.repo_evidence":{kind:"untrusted",value:"x"}};
  assert.deepEqual(trebellContextItem(evidence,{id:"p1",items:[{}],tokenEstimate:42}),{type:"context",id:"context-p1",status:"completed",title:"Trebell context · 1 file · ~42 tokens",files:1,tokens:42});
  assert.equal(trebellContextItem(evidence,{id:"p2",items:[],tokenEstimate:0}),null,"nothing added, no row");
  assert.equal(trebellContextItem({},{id:"p3",items:[{}],tokenEstimate:9}),null,"a message sent without it has none");
});
