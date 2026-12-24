// A message sent into the running turn of a harness that speaks the Agent Client Protocol (COMPOSER-FOLLOW-01): Grok Build with a call of its
// own, Google's own Antigravity program with a prompt sent while one runs, and the Antigravity server before that program not at all.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AcpAgentSession } from "../src/acp-agent-session.mjs";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { AGY_PROGRAM, harnessWorld, onlyOnce } from "./fixtures/harness-world.mjs";

const say=text=>({update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text}}});
const words=turn=>turn.items.filter(item=>item.type==="userMessage").map(item=>[item.clientId,item.content[0].text]);
async function running(t,kind,script){
  const world=await harnessWorld(t,kind,script),window=await world.open(),first=await world.send(window,world.draft("first",world.project,{text:"Check the parser."}));
  const steer=(id,text,patch={})=>world.send(window,world.draft(id,{threadId:first.threadId},{text,followUp:"steer",...patch}));
  return {world,window,steer,threadId:first.threadId,turnId:first.turnId};
}

test("COMPOSER-FOLLOW-01: a message into a running Grok Build turn goes with Grok's own call as text, its picture named by its file, and a command is no message for a turn",{timeout:60_000},async t=>{
  const {world,window,steer,threadId,turnId}=await running(t,"grok",{prompts:[{steps:[say("Checking."),{waitForRelease:true},say(" Done.")]}],
    acp:{initialize:{protocolVersion:1,agentCapabilities:{loadSession:true,sessionCapabilities:{resume:{}}},_meta:{availableCommands:[{name:"compact",description:"Compact"}]}}}});
  const picture=join(world.cwd,"shot.png");await writeFile(picture,Buffer.from("iVBORw0KGgo=","base64"));
  const sent=await steer("more","Look at this too.",{attachments:[{path:picture,name:"shot.png",mime:"image/png",size:8}]});assert.deepEqual([sent.step,sent.turnId],["steer",turnId],JSON.stringify(sent));
  const [call]=(await world.stand.fx.log()).filter(entry=>entry.method==="_x.ai/interject");
  assert.deepEqual(call.params,{sessionId:"scripted-session",text:`Look at this too.\n\n[Image attachment "shot.png" at ${picture}]`});
  const refused=await steer("command","/compact");assert.equal(refused.error?.code,"not-steered",JSON.stringify(refused));assert.match(refused.error.message,/runs a command only as a message of its own/);
  await world.release();const turn=await world.ended(window,turnId);assert.equal(turn.status,"completed");
  assert.deepEqual(words(turn),[["first","Check the parser."],["more","Look at this too."]]);assert.equal(world.store.get(threadId).turns.length,1);
  assert.equal((await world.stand.fx.log()).filter(entry=>entry.method==="session/prompt").length,1,"nothing else starts a turn of its own");
});

test("COMPOSER-FOLLOW-01: a message its harness takes in the same breath as the turn's end stands in that turn, which ends after it",{timeout:60_000},async t=>{
  const {world,window,steer,threadId,turnId}=await running(t,"grok",{prompts:[{steps:[say("Checking."),{waitForRelease:true},say(" Done.")]}]});
  const take=AcpAgentSession.prototype.steer,pause=ms=>new Promise(resolve=>{setTimeout(resolve,ms)});
  // The turn's answer is there before Trebell reads the harness's yes to the message.
  t.mock.method(AcpAgentSession.prototype,"steer",async function(...args){const taken=await take.apply(this,args);await world.release();while(this.activePrompt)await pause(5);await pause(50);return taken});
  const sent=await steer("more","And the docs.");assert.deepEqual([sent.step,sent.turnId],["steer",turnId],JSON.stringify(sent));
  const turn=await world.ended(window,turnId),frames=window.frames.map(frame=>frame.method==="item/completed"&&frame.params.item.clientId==="more"?"message":frame.method==="turn/completed"?"end":null).filter(Boolean);
  assert.deepEqual(words(turn).map(([id])=>id),["first","more"]);assert.deepEqual(frames,["message","end"]);assert.equal(world.store.get(threadId).turns.length,1);
});

test("COMPOSER-FOLLOW-01: a message into a running Antigravity turn is a prompt sent while it runs, and the turn ends once both are answered",{timeout:60_000},async t=>{
  const {world,window,steer,turnId}=await running(t,"antigravity",{prompts:[{steps:[say("Checking."),{waitForRelease:true}],stopReason:"end_turn"},{steps:[{waitForRelease:"late"},say(" And the docs.")]}],acp:{initialize:AGY_PROGRAM}});
  const sent=await steer("more","Read the docs too.");assert.deepEqual([sent.step,sent.turnId],["steer",turnId],JSON.stringify(sent));
  const prompts=(await world.stand.fx.log()).filter(entry=>entry.method==="session/prompt");assert.equal(prompts.length,2);assert.deepEqual(prompts[1].params.prompt,[{type:"text",text:"Read the docs too."}]);
  await world.release();assert.equal(world.store.get(sent.threadId).turns.at(-1).status,"inProgress","the message still waits for its answer");
  await world.stand.release("late");const turn=await world.ended(window,turnId);assert.equal(turn.status,"completed");assert.deepEqual(words(turn).map(([id])=>id),["first","more"]);
  assert.match(turn.items.filter(item=>item.type==="textSegment").map(item=>item.text).join(""),/Checking\.[\s\S]*And the docs\./);
});

test("COMPOSER-FOLLOW-01: a message the running Antigravity cannot take comes back, and the turn goes on",{timeout:60_000},async t=>{
  const {world,window,steer,turnId}=await running(t,"antigravity",{prompts:[{steps:[say("Checking."),{waitForRelease:true}]},{error:{code:-32602,message:"The audio is too long."}}],acp:{initialize:AGY_PROGRAM}});
  const refused=await steer("more","Listen to this.");assert.equal(refused.error?.code,"not-steered",JSON.stringify(refused));assert.match(refused.error.message,/The audio is too long/);
  await world.release();const turn=await world.ended(window,turnId);assert.equal(turn.status,"completed");assert.deepEqual(words(turn).map(([id])=>id),["first"]);
});

test("COMPOSER-FOLLOW-01: the Antigravity server before Google's program takes no message into a turn, so it waits in the queue and goes next",{timeout:60_000},async t=>{
  const {world,window,steer,threadId,turnId}=await running(t,"antigravity",{hold:true});
  const queued=await steer("more","Read the docs too.");assert.deepEqual([queued.step,queued.state],["queue","done"],JSON.stringify(queued));
  assert.deepEqual((await window.request("thread/queue/list",{threadId})).data.map(row=>row.clientMessageId),["more"]);
  await world.release();assert.equal((await world.ended(window,turnId)).status,"completed");
  const next=(await window.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.id!==turnId)).params.turn;assert.deepEqual(words(next),[["more","Read the docs too."]]);
  onlyOnce(await world.sent(),"Read the docs too.");
});

test("COMPOSER-FOLLOW-01: a classic window hears that the Antigravity server before Google's program takes no message into a turn, so it queues one, and that the program takes it",async t=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-agy-capabilities-"));t.after(()=>rm(root,{recursive:true,force:true}));
  const manager=new AgentRuntimeManager({env:{TREBELL_HOME:root},platform:"win32"}),current=join(root,"agent-runtimes","antigravity","current");
  const says=()=>{const {steering,usageReporting,contextReporting,rewind,compaction}=manager.capabilities("antigravity");return {steering,usageReporting,contextReporting,rewind,compaction}};
  await mkdir(current,{recursive:true});await writeFile(join(current,"agy_acp_server.exe"),"the server");assert.deepEqual(says(),{steering:false,usageReporting:false,contextReporting:false,rewind:true,compaction:true});
  await writeFile(join(current,"agy.exe"),"the program");assert.deepEqual(says(),{steering:true,usageReporting:true,contextReporting:true,rewind:true,compaction:true});
});
