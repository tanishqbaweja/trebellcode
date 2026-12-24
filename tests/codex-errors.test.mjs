import test from "node:test";
import assert from "node:assert/strict";
import { CODEX_OPEN_ELSEWHERE, codexErrorAnswer } from "../src/codex-errors.mjs";
import { codexWorld } from "./fixtures/codex-world.mjs";

test("WIRE-CODEX-02: a chat another Codex writes to says so and where to close it, and every other error of Codex's stays its own",()=>{
  for(const message of ["thread 0198-a already has an active writer","failed to acquire thread writer lock C:\\x.lock: timed out waiting for the thread writer coordination lock; another Codex process may be suspended on this or another host"])
    assert.deepEqual(codexErrorAnswer({id:4,error:{code:-32600,message,data:{turn:1}}}),{id:4,error:{code:-32600,message:CODEX_OPEN_ELSEWHERE,data:{turn:1,codexMessage:message}}});
  for(const other of [{id:1,error:{code:-32600,message:"no active turn to steer"}},{id:2,error:{}},{id:3,result:{}}])assert.equal(codexErrorAnswer(other),other);
});

test("WIRE-CODEX-02, COMPOSER-SENT-01: a message to a chat that is open in another Codex fails in plain words in the new UI and in the classic, and the thread takes the next one",{timeout:90_000},async t=>{
  const w=await codexWorld(end=>t.after(end),{refuses:{words:"Busy",message:"thread 0198-a already has an active writer"},steps:[{say:"Done."}]}),window=await w.open();
  const first=await w.send(window,w.draft("m-1",w.project)),{threadId}=first;await w.ended(window,first.turnId);
  const failed=await w.send(window,w.draft("m-2",{threadId},{text:"Busy"}));assert.match(JSON.stringify(failed),new RegExp(CODEX_OPEN_ELSEWHERE.slice(0,60)));assert.doesNotMatch(JSON.stringify(window.frames),/active writer/);
  const classic=await w.classic(),{result:{thread}}=await classic.rpc("thread/start",{cwd:w.cwd,model:"gpt-6-astra"});
  assert.equal((await classic.rpc("turn/start",{threadId:thread.id,cwd:w.cwd,input:[{type:"text",text:"Busy"}]})).error.message,CODEX_OPEN_ELSEWHERE);
  const next=await w.send(window,w.draft("m-3",{threadId}));assert.equal((await w.ended(window,next.turnId)).status,"completed");
});
