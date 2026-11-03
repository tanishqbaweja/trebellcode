import test from "node:test";
import assert from "node:assert/strict";
import { openCode1Relay } from "./fixtures/opencode1-relay.mjs";

// An OpenCode 1.x approval the window leaves unanswered. The relay took a card off the screen after five minutes and told OpenCode it
// was not answered in time, so a person who stepped away came back to no card to answer (tour NAN-A1-19). An approval card now waits
// until it is answered, its turn is stopped or its session closes: OpenCode is told nothing meanwhile, and the person's answer, however
// late, is the one it gets. The real relay and OpenCode 1.x session run against the fake OpenCode 1.x server
// (tests/fixtures/fake-opencode1-server.mjs), on mocked timers for the time that passes.

// Polls on setImmediate, which mocked timers leave alone, while the relay and the fake server talk over the network.
async function settled(check,{turns=200_000,message="condition was not met"}={}){
  for(let turn=0;turn<turns;turn++){const value=check();if(value)return value;await new Promise(resolve=>setImmediate(resolve))}
  throw new Error(message);
}

test("an OpenCode 1.x approval left unanswered for half an hour still waits for the person, whose late answer OpenCode gets",async t=>{
  const relay=await openCode1Relay(t,{onPrompt:async({sessionID,emit,answered})=>{
    emit({type:"permission.asked",properties:{id:"per_deploy",sessionID,permission:"bash",patterns:["npm run deploy"],metadata:{},always:[]}});
    await answered("per_deploy");return "I did not deploy the docs site.";
  }});
  t.mock.timers.enable({apis:["setTimeout"]});
  await relay.rpc("turn/start",{threadId:relay.threadId,input:[{type:"text",text:"Deploy the docs site"}]});
  const approval=await settled(()=>relay.messages.find(message=>message.method==="item/tool/requestApproval"),{message:"the window was not asked"});
  t.mock.timers.tick(30*60_000);
  for(let turn=0;turn<2000;turn++)await new Promise(resolve=>setImmediate(resolve));
  assert.equal(relay.fake.called("POST /permission/per_deploy/reply").length,0,"OpenCode is told nothing while the card waits");
  assert.equal(relay.messages.some(message=>message.method==="serverRequest/resolved"),false,"the card stays on the window");
  t.mock.timers.reset();
  // The person comes back and declines it: OpenCode gets their answer, and the turn goes on to OpenCode's reply.
  relay.ws.send(JSON.stringify({id:approval.id,result:{decision:"decline"}}));
  const reply=await settled(()=>relay.fake.called("POST /permission/per_deploy/reply")[0]?.body,{message:"OpenCode was not told"});
  assert.equal(reply.reply,"reject");
  assert.doesNotMatch(String(reply.message||""),/not answered in time/);
  assert.equal((await relay.completed()).turn.status,"completed");
});
