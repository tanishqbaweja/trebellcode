// A change that a harness takes with its next message (docs/ui-spec/19-providers.md PROVIDER-KEY-01, 17-harnesses.md HARNESS-KEPT-01), such as
// another key of the provider its profile runs on: the turn that runs ends as it began, and the message after it starts the harness again,
// in the same conversation.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { codexWorld, until } from "./fixtures/codex-world.mjs";
import { harnessWorld, onlyOnce } from "./fixtures/harness-world.mjs";
import { providerStandIn } from "./fixtures/provider-stand-in.mjs";
import { onCleanup } from "./fixtures/scripted-acp.mjs";

for(const kind of ["claude","cursor","opencode"])test(`PROVIDER-KEY-01, HARNESS-KEPT-01: a new key leaves the turn ${kind} works on to its end, and the next message starts ${kind} again and goes on in the same conversation`,{timeout:60_000},async t=>{
  const world=await harnessWorld(t,kind,{hold:true}),window=await world.open(),change=working=>world.relay.relay.closeRuntimeSessions(null,{instanceIds:[world.profile],working});
  const first=await world.send(window,world.draft("one",world.project));assert.equal(first.error,undefined,JSON.stringify(first.error));const {threadId}=first,started=world.launched.length;
  assert.equal(await change("goes-on"),0,"nothing that works is closed");await world.release(threadId);assert.equal((await world.ended(window,first.turnId)).status,"completed");
  const next=async(id,text)=>{const sent=await world.send(window,world.draft(id,{threadId},{text}));assert.equal(sent.error,undefined,JSON.stringify(sent.error));assert.equal((await world.ended(window,sent.turnId)).status,"completed")};
  await next("two","And the rest?");assert.equal(world.launched.length,started+1,"it started again for that message");onlyOnce(await world.sent(),"And the rest?");
  await next("three","Thank you.");assert.equal(world.launched.length,started+1,"and only once");
  // One that rests is closed at once, and starts again with the next message too.
  assert.equal(await change("goes-on"),1);await next("four","One more.");assert.equal(world.launched.length,started+2);
  assert.equal(world.store.get(threadId).turns.length,4);
});

test("PROVIDER-KEY-01 g: a key that is removed ends the turn of a harness that works on it",{timeout:60_000},async t=>{
  const world=await harnessWorld(t,"claude",{hold:true}),window=await world.open(),first=await world.send(window,world.draft("one",world.project));
  assert.equal(await world.relay.relay.closeRuntimeSessions(null,{instanceIds:[world.profile],working:"stops"}),1);assert.notEqual((await world.ended(window,first.turnId)).status,"completed");
});

test("PROVIDER-KEY-01 g, HARNESS-KEPT-01: another OpenAI key leaves the turn of a Codex profile on it to its end, the next message goes to a Codex that signed in with the new one, and a removed key stops the turn",{timeout:120_000},async t=>{
  const standIn=providerStandIn({keys:{openai:["openai-new"]}}),profile=(kind,more={})=>({id:kind+"-default",kind,displayName:kind,enabled:true,...more});
  const wait=[{say:"Reading it."},{wait:"go"},{say:"Checked."}];
  const w=await codexWorld(step=>onCleanup(t,step),{scripts:{"Check parser.js":wait,"Once more":[{say:"On it."},{wait:"never"}]}},{settings:{agentRuntimeInstances:[profile("native"),profile("codex"),profile("codex",{id:"codex-work",displayName:"Work",auth:"api-key"})]},options:{fetchFn:standIn.fetchFn}});
  const key=apiKey=>w.api("/api/providers",{provider:"openai",apiKey,select:false,apply:"next-message",answer:"native"}),openai=async()=>(await w.api("/api/providers")).providers.find(item=>item.id==="openai");
  assert.equal((await key("openai-good")).provider.hasKey,true);
  const window=await w.open(),on=(id,target,text)=>w.send(window,w.draft(id,target,{profile:"codex-work",text})),first=await on("one",w.project,"Check parser.js");assert.equal(first.error,undefined,JSON.stringify(first.error));
  await until(async()=>(await openai()).usedBy.threads===1,"the thread that works on the key");assert.deepEqual((await openai()).usedBy,{native:true,profiles:["codex-work"],shortTexts:false,threads:1});
  const saved=await key("openai-new");assert.deepEqual([saved.provider?.hasKey,saved.stoppedChats],[true,undefined],JSON.stringify(saved));await w.release("go");assert.equal((await w.ended(window,first.turnId)).status,"completed");
  const second=await on("two",{threadId:first.threadId},"Once more");assert.equal(second.error,undefined,JSON.stringify(second.error));
  const turns=await w.requests("turn/start");assert.equal(turns.length,2);assert.notEqual(turns[0].pid,turns[1].pid,"the next message goes to another Codex");
  assert.equal((await key("")).provider?.hasKey,false);assert.notEqual((await w.ended(window,second.turnId)).status,"completed");
  assert.doesNotMatch(await readFile(join(w.root,"requests.log"),"utf8"),/openai-(?:good|new)/);
});
