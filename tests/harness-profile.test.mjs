import test from "node:test";
import assert from "node:assert/strict";
import { harnessChoices, harnessProfile } from "../src/harness-profile.mjs";
import { HARNESS_SENDERS } from "../src/relay-thread-view.mjs";

// The profile a harness runs in, and where a new thread can run (COMPOSER-HARNESS-02). Both read the settings alone.
const profile=(kind,id=kind+"-default",extra={})=>({id,kind,displayName:id==="work"?"Work account":kind,...extra});
const instances=[profile("codex"),profile("claude"),profile("claude","work"),profile("claude","off",{enabled:false}),profile("cursor","second"),profile("grok","grok-default",{enabled:false}),profile("native")];

test("COMPOSER-HARNESS-02: a harness runs in the profile asked for, else the app's pick for it, else its own, else its first, and never in one that is turned off",()=>{
  const id=(harness,settings,requested)=>harnessProfile({instances,settings,harness,requested})?.id??null;
  assert.equal(id("claude"),"claude-default");
  assert.equal(id("claude",{agentRuntime:"claude",agentRuntimeInstanceId:"work"}),"work");
  assert.equal(id("claude",{agentRuntime:"cursor",agentRuntimeInstanceId:"work"}),"claude-default","another harness's pick is not this one's");
  assert.equal(id("claude",{agentRuntime:"claude",agentRuntimeInstanceId:"off"}),"claude-default");
  assert.equal(id("cursor"),"second");
  assert.equal(id("claude",{},"work"),"work");
  // A profile named by the person can be another account, so nothing takes its place.
  for(const named of ["off","gone","second"])assert.equal(id("claude",{agentRuntime:"claude",agentRuntimeInstanceId:"work"},named),null,named);
  assert.equal(id("grok"),null);assert.equal(id("muse"),null);
});

test("COMPOSER-HARNESS-02: a new thread can run in Trebell Native and in each harness with a profile that is on, its own first, and in no other",()=>{
  assert.deepEqual(harnessChoices({harnesses:HARNESS_SENDERS,instances,settings:{agentRuntime:"claude",agentRuntimeInstanceId:"work"}}),[
    {harness:"native",profiles:[]},
    {harness:"codex",profiles:[{id:"codex-default",name:"codex"}]},
    {harness:"claude",profiles:[{id:"work",name:"Work account"},{id:"claude-default",name:"claude"}]},
    {harness:"cursor",profiles:[{id:"second",name:"cursor"}]},
  ]);
  assert.deepEqual(harnessChoices({harnesses:HARNESS_SENDERS}),[{harness:"native",profiles:[]}]);
  // Two Claude Code profiles on one config folder can go on with each other's threads, and two Codex ones on one home. No other harness's can.
  const both=harnessChoices({harnesses:HARNESS_SENDERS,instances:[...instances,profile("cursor","third"),profile("codex","team")],compatible:item=>({claude:["claude-default","work"],codex:["codex-default","team"]})[item.kind]??["second","third"]});
  assert.deepEqual(both.flatMap(item=>item.profiles).map(item=>[item.id,item.continues]),[["codex-default",["team"]],["team",["codex-default"]],["claude-default",["work"]],["work",["claude-default"]],["second",undefined],["third",undefined]]);
});
