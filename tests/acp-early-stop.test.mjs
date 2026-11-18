import test from "node:test";
import assert from "node:assert/strict";
import { earlyStopFailure } from "../src/agent-relay.mjs";
import { acpRelay, scriptedAcp, select } from "./fixtures/scripted-acp.mjs";

const chunk=text=>({update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text}}});

// An ACP turn its harness ended at the model's output limit (max_tokens) or at its own limit of model requests for one turn
// (max_turn_requests) read as completed, so a reply cut short read as a whole answer. Each now fails with its reason in plain words,
// keeping what the harness wrote, and a refusal says that the harness's next turn leaves the message out, as ACP says it does.
test("an ACP turn cut off by an output or request limit, or refused, fails with its reason and keeps its reply so far",{timeout:60000},async t=>{
  const fx=await scriptedAcp(t,{initialize:{protocolVersion:1,agentCapabilities:{loadSession:true}},sessionNew:{sessionId:"cursor-session",configOptions:[select("mode","mode","agent",["agent","plan","ask"]),select("model","model","default",[["default","Auto"]])]},prompts:[
    {steps:[chunk("The first half of the answer")],stopReason:"max_tokens"},
    {steps:[chunk("Checked three of the five files")],stopReason:"max_turn_requests"},
    {steps:[],stopReason:"refusal"},
    {steps:[chunk("A whole answer.")],stopReason:"end_turn"},
  ]});
  const {rpc,next,threadStore}=await acpRelay(t,"cursor",fx);
  const started=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"});
  const send=async text=>{
    const completed=next(message=>message.method==="turn/completed");
    await rpc("turn/start",{threadId:started.thread.id,input:[{type:"text",text}]});
    const turn=(await completed).params.turn,stored=threadStore.get(started.thread.id).turns.find(entry=>entry.id===turn.id);
    return {status:turn.status,error:turn.error?.message||null,reply:stored.items.find(item=>item.type==="agentMessage")?.text||null,storedStatus:stored.status};
  };
  assert.deepEqual(await send("Explain the parser"),{status:"failed",error:"Cursor stopped writing at the model's output token limit, so the reply is cut off.",reply:"The first half of the answer",storedStatus:"failed"});
  assert.deepEqual(await send("Check the five files"),{status:"failed",error:"Cursor stopped the turn at its limit of model requests for one turn, so the work may be unfinished.",reply:"Checked three of the five files",storedStatus:"failed"});
  assert.deepEqual(await send("Something it refuses"),{status:"failed",error:"Cursor refused this message, so its next turn will not include it.",reply:null,storedStatus:"failed"});
  assert.deepEqual(await send("Explain it whole"),{status:"completed",error:null,reply:"A whole answer.",storedStatus:"completed"},"a turn that ends as it should still completes");
});

test("only an output limit, a request limit and a refusal end a turn early",()=>{
  for(const reason of ["end_turn","cancelled",undefined,null,"","something_new"])assert.equal(earlyStopFailure(reason,"Grok Build"),null,String(reason));
  assert.match(earlyStopFailure("max_tokens","Grok Build"),/^Grok Build stopped writing at the model's output token limit/);
  assert.match(earlyStopFailure("refusal"),/^The agent refused this message/,"a harness with no name is the agent");
});
