import test from "node:test";
import assert from "node:assert/strict";
import { acpRelay, scriptedAcp } from "./fixtures/scripted-acp.mjs";

const GROK={initialize:{protocolVersion:1,agentCapabilities:{loadSession:true}},sessionNew:{sessionId:"grok-session"}};

// A turn its harness ended on a usage limit failed with words alone, so the window could not tell it from any other failure and sent
// the follow-ups queued behind it, each into the same limit. The turn's error says so (usageLimit), stored and as the window hears it.
test("a relay turn that a usage limit ended says so in its error, stored and sent, and one that failed otherwise does not",{timeout:60000},async t=>{
  const fx=await scriptedAcp(t,{...GROK,prompts:[{steps:[],error:{code:-32003,message:"Rate limited"}},{steps:[],error:{code:-32603,message:"The model is unavailable"}}]});
  const {rpc,next,threadStore}=await acpRelay(t,"grok",fx);
  const started=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"});
  const send=async text=>{
    const said=next(message=>message.method==="error"&&!message.params.willRetry),completed=next(message=>message.method==="turn/completed");
    await rpc("turn/start",{threadId:started.thread.id,input:[{type:"text",text}]});
    const turn=(await completed).params.turn,stored=threadStore.get(started.thread.id).turns.find(entry=>entry.id===turn.id);
    return {error:(await said).params.usageLimit??null,turn:turn.error?.usageLimit??null,stored:stored.error?.usageLimit??null,status:stored.status};
  };
  assert.deepEqual(await send("Refactor the parser"),{error:true,turn:true,stored:true,status:"failed"});
  assert.deepEqual(await send("Try once more"),{error:null,turn:null,stored:null,status:"failed"});
});
