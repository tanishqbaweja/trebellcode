// A Codex turn one of the person's hooks stopped ends with the hook's own words for why (Codex's hook/completed for a run that
// stopped), which Codex's end of the turn leaves out: the thread says the turn was stopped, and now says by which hook and why. The
// server runs in mock mode with a fake Codex app-server (fixtures/codex-gui-fake.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { codexHookStopText } from "../src/codex-stop-reason.mjs";
import { startCodexGui, until } from "./fixtures/codex-gui-fake.mjs";

// A hook run as Codex reports it (its HookRunSummary).
const run=(fields={})=>({id:"hook-run-1",eventName:"userPromptSubmit",source:"project",status:"stopped",handlerType:"command",executionMode:"sync",scope:"turn",sourcePath:"/repo/.codex/hooks.json",displayOrder:0,startedAt:1,completedAt:2,durationMs:40,statusMessage:null,entries:[{kind:"stop",text:"Commit messages must name a ticket."}],...fields});

test("a hook's stop reads as whose hook it is, the event it ran on, and what it said",()=>{
  assert.equal(codexHookStopText(run()),"The project's UserPromptSubmit hook stopped this turn: Commit messages must name a ticket.");
  assert.equal(codexHookStopText(run({source:"user",eventName:"stop"})),"Your Stop hook stopped this turn: Commit messages must name a ticket.");
  assert.equal(codexHookStopText(run({source:"cloudManagedConfig",eventName:"preToolUse"})),"A PreToolUse hook (cloud managed config) stopped this turn: Commit messages must name a ticket.");
  assert.equal(codexHookStopText(run({source:"unknown",entries:[{kind:"warning",text:"Slow"},{kind:"stop",text:"  Two\nlines "},{kind:"stop",text:"and more"}]})),"A UserPromptSubmit hook stopped this turn: Two lines and more","only its stop entries, as one line");
  assert.equal(codexHookStopText(run({entries:[]})),"The project's UserPromptSubmit hook stopped this turn.","a stop with no words still says which hook");
  assert.equal(codexHookStopText({status:"stopped"}),"A hook stopped this turn.");
  assert.ok(codexHookStopText(run({entries:[{kind:"stop",text:"x".repeat(2000)}]})).length<=600);
});

test("the end of a turn a hook stopped carries the hook's reason to the window, and other hook runs leave turns as Codex ends them",async()=>{
  const fixture=await startCodexGui("trebell-hook-stop-"),{upstream}=fixture,threadId="hook-thread";
  try{
    await fixture.thread(threadId);
    const window=await fixture.window();await window.request("initialize",{clientInfo:{name:"hook-stop"}});
    const ends=()=>window.notifications("turn/completed").map(item=>item.params.turn);
    const turn=async()=>{const id=(await window.request("turn/start",{threadId,input:[]})).turn.id;upstream.notify("turn/started",{threadId,turn:{id,status:"inProgress",items:[]}});return id};
    // A hook run of the turn that stopped it: Codex ends the turn interrupted, with no word of why.
    const first=await turn();
    upstream.notify("hook/completed",{threadId,turnId:first,run:run()});
    upstream.notify("turn/completed",{threadId,turn:{id:first,status:"interrupted",items:[],error:null}});
    assert.ok(await until(()=>ends().length===1));
    assert.deepEqual(ends()[0].error,{message:"The project's UserPromptSubmit hook stopped this turn: Commit messages must name a ticket."});
    assert.equal(ends()[0].status,"interrupted","the turn still reads stopped");
    // A hook that ran and let the turn go on, and one that blocked a tool call, change nothing.
    const second=await turn();
    upstream.notify("hook/completed",{threadId,turnId:second,run:run({status:"completed",entries:[]})});
    upstream.notify("hook/completed",{threadId,turnId:second,run:run({id:"hook-run-2",eventName:"preToolUse",status:"blocked",entries:[{kind:"feedback",text:"Not that file"}]})});
    upstream.notify("turn/completed",{threadId,turn:{id:second,status:"completed",items:[],error:null}});
    assert.ok(await until(()=>ends().length===2));assert.equal(ends()[1].error,null);
    // A thread's own hook names no turn: its stop is the running turn's.
    const third=await turn();
    upstream.notify("hook/completed",{threadId,turnId:null,run:run({id:"hook-run-3",eventName:"sessionStart",source:"user",scope:"thread",entries:[{kind:"stop",text:"Outside working hours."}]})});
    upstream.notify("turn/completed",{threadId,turn:{id:third,status:"interrupted",items:[],error:null}});
    assert.ok(await until(()=>ends().length===3));
    assert.equal(ends()[2].error?.message,"Your SessionStart hook stopped this turn: Outside working hours.");
    // Codex's own error for the turn stays as Codex gave it.
    const fourth=await turn();
    upstream.notify("hook/completed",{threadId,turnId:fourth,run:run({id:"hook-run-4"})});
    upstream.notify("turn/completed",{threadId,turn:{id:fourth,status:"failed",items:[],error:{message:"Codex's own reason"}}});
    assert.ok(await until(()=>ends().length===4));assert.deepEqual(ends()[3].error,{message:"Codex's own reason"});
  }finally{await fixture.close()}
});
