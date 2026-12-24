// What a running Claude Code is told of what the person picks (docs/ui-spec/15-wire.md WIRE-CLAUDE-01): another model, effort or speed
// reaches the process that runs, at rest and in the middle of a turn, and leaves its background work alone.
import test from "node:test";
import assert from "node:assert/strict";
import { CLAUDE_BACKGROUND_WORK_BLOCKS_CHANGE, ClaudeAgentSession } from "../src/claude-agent-session.mjs";
import { claudeResult, scriptedClaudeSdk } from "./fixtures/scripted-claude-sdk.mjs";

const say=text=>[{type:"text",text}],until=async check=>{for(let i=0;i<400&&!check();i++)await new Promise(resolve=>setTimeout(resolve,5));assert.ok(check())};
const told=call=>call.log.filter(([name])=>["setModel","applyFlagSettings","setPermissionMode","setMaxThinkingTokens"].includes(name));
const refused=async()=>{throw new Error("Unsupported control request subtype")};
function session(t,{sdk},options={}){
  const updates=[],claude=new ClaudeAgentSession({cwd:"/repo",sdk,onUpdate:params=>updates.push(params.update),...options});t.after(()=>claude.close());
  return Object.assign(claude,{updates,notices:()=>updates.filter(update=>String(update.toolCallId).startsWith("claude-notice:")).map(update=>update.title)});
}
// A turn that runs until it is let go, whose replies name the model that wrote them.
function heldTurn(){
  const gate=Promise.withResolvers(),reply=(emit,id,model)=>{emit({type:"stream_event",parent_tool_use_id:null,event:{type:"message_start",message:{id,model}}});emit({type:"assistant",uuid:"a-"+id,parent_tool_use_id:null,message:{id,model,content:[{type:"text",text:"Word."}]}})};
  return {gate,reply};
}

test("WIRE-CLAUDE-01: a message with another model, effort or speed goes to the Claude Code that runs, which is told each once, and its background work goes on",async t=>{
  const fake=scriptedClaudeSdk(),claude=session(t,fake);await claude.start({model:"opus"});await claude.prompt(say("Start the server"));
  fake.calls[0].emit({type:"system",subtype:"background_tasks_changed",tasks:[{task_id:"bg-1",description:"npm run dev"}]});await until(()=>claude.followsWork("bg-1"));
  await claude.setModel("sonnet");claude.setReasoningEffort("low");claude.setServiceTier("fast");await claude.prompt(say("Go on"));
  assert.deepEqual(told(fake.calls[0]),[["setModel","sonnet"],["applyFlagSettings",{effortLevel:"low",fastMode:true}]]);
  // Told once: the same picks say nothing more. Claude Code's own come back with no value.
  await claude.prompt(say("And on"));assert.equal(told(fake.calls[0]).length,2);
  await claude.setModel("default");claude.setReasoningEffort(null);claude.setServiceTier(null);await claude.prompt(say("As you like"));
  assert.deepEqual(told(fake.calls[0]).slice(2),[["setModel",undefined],["applyFlagSettings",{effortLevel:null,fastMode:null}]]);
  assert.equal(fake.calls.length,1);assert.equal(fake.calls[0].closed,false);assert.ok(claude.followsWork("bg-1"));
  // The access level is a matter of its start, which would end that work.
  claude.setPermissionMode("full");await claude.setModel("haiku");await assert.rejects(claude.prompt(say("All yours")),{message:CLAUDE_BACKGROUND_WORK_BLOCKS_CHANGE});
  assert.equal(fake.calls.length,1);assert.equal(told(fake.calls[0]).length,4,"nothing is told of a change that needs another start");
  fake.calls[0].emit({type:"system",subtype:"background_tasks_changed",tasks:[]});await until(()=>!claude.followsWork("bg-1"));await claude.prompt(say("All yours"));
  assert.deepEqual([fake.calls.length,fake.calls[1].options.model,fake.calls[1].options.permissionMode],[2,"haiku","bypassPermissions"]);
});

test("WIRE-CLAUDE-01: a Claude Code that does not take another model or effort is started again with it at rest, and never while its background work runs",async t=>{
  for(const control of [{setModel:refused},{applyFlagSettings:refused}]){
    const fake=scriptedClaudeSdk({control}),claude=session(t,fake);await claude.start({model:"opus"});await claude.prompt(say("One"));
    await claude.setModel("sonnet");claude.setReasoningEffort("low");await claude.prompt(say("Two"));
    assert.deepEqual(fake.calls.map(({options,closed})=>[options.model,options.effort,closed]),[["opus",undefined,true],["sonnet","low",false]]);
    fake.calls[1].emit({type:"system",subtype:"background_tasks_changed",tasks:[{task_id:"bg-1"}]});await until(()=>claude.followsWork("bg-1"));
    await claude.setModel("haiku");claude.setReasoningEffort("high");await assert.rejects(claude.prompt(say("Three")),{message:CLAUDE_BACKGROUND_WORK_BLOCKS_CHANGE});assert.ok(claude.followsWork("bg-1"));
  }
});

test("WIRE-CLAUDE-01, CONV-NOTICE-01: a pick in the middle of a turn reaches it, the turn says which model goes on, and neither model's reply is called Claude Code's own choice",async t=>{
  const {gate,reply}=heldTurn(),fake=scriptedClaudeSdk({init:{model:"claude-opus-5-5"},turn:async({message,index,emit})=>{
    if(index===0){reply(emit,"m-1","claude-opus-5-5");await gate.promise;reply(emit,"m-2","claude-opus-5-5");reply(emit,"m-3","claude-sonnet-5")}
    emit(claudeResult(message));
  }}),claude=session(t,fake);
  await claude.start({model:"opus"});assert.equal(await claude.goOnWith({model:"sonnet"}),false,"no turn runs");assert.deepEqual([claude.model,fake.calls.length],["opus",0]);
  const turn=claude.prompt(say("Fix it"));await until(()=>claude.updates.some(update=>update.sessionUpdate==="agent_message_chunk"));
  assert.equal(await claude.goOnWith({model:"claude-sonnet-5",modelLabel:"Claude Sonnet 5",effort:"high",serviceTier:null}),true);
  assert.deepEqual(told(fake.calls[0]),[["setModel","claude-sonnet-5"],["applyFlagSettings",{effortLevel:"high"}]]);assert.deepEqual(claude.notices(),["From here on Claude Code works with Claude Sonnet 5."]);
  gate.resolve();await turn;assert.equal(claude.notices().length,1);
  // The next message with the same picks finds them there.
  await claude.setModel("claude-sonnet-5");claude.setReasoningEffort("high");await claude.prompt(say("Next"));assert.deepEqual([fake.calls.length,told(fake.calls[0]).length,claude.notices().length],[1,2,1]);
});

test("WIRE-CLAUDE-01: a pick a running Claude Code does not take leaves the turn and the session as they were, and two picks in a row end as the last one",async t=>{
  const {gate}=heldTurn(),turn=async({message,emit})=>{await gate.promise;emit(claudeResult(message))},old=scriptedClaudeSdk({control:{setModel:refused,applyFlagSettings:refused},turn}),claude=session(t,old);
  await claude.start({model:"opus"});const running=claude.prompt(say("Fix it"));await until(()=>claude.sessionId&&old.calls[0]?.inputs.length===1);await new Promise(resolve=>setTimeout(resolve,20));
  assert.equal(await claude.goOnWith({model:"sonnet",effort:"low"}),false);assert.deepEqual([claude.model,claude.reasoningEffort,claude.notices()],["opus",null,[]]);
  const slow=scriptedClaudeSdk({control:{setModel:async()=>{await new Promise(resolve=>setTimeout(resolve,20))}},turn}),other=session(t,slow);await other.start({model:"opus"});const second=other.prompt(say("Fix it"));await until(()=>slow.calls[0]?.inputs.length===1);await new Promise(resolve=>setTimeout(resolve,20));
  assert.deepEqual(await Promise.all([other.goOnWith({model:"sonnet",modelLabel:"Sonnet"}),other.goOnWith({model:"haiku",modelLabel:"Haiku"})]),[true,true]);
  assert.deepEqual(told(slow.calls[0]).map(([,model])=>model),["sonnet","haiku"]);assert.equal(other.model,"haiku");assert.deepEqual(other.notices(),["Sonnet","Haiku"].map(name=>`From here on Claude Code works with ${name}.`));
  gate.resolve();await Promise.all([running,second]);
});

test("COMPOSER-EFFORT-01 f: None turns Claude Code's thinking off, as it starts and while it runs, and another level turns it on again in the same Claude Code",async t=>{
  const fake=scriptedClaudeSdk(),claude=session(t,fake);await claude.start({model:"claude-opus-5"});claude.setReasoningEffort("none");await claude.prompt(say("Which year is it?"));
  assert.deepEqual([fake.calls[0].options.thinking,fake.calls[0].options.effort],[{type:"disabled"},undefined]);
  claude.setReasoningEffort("high");await claude.prompt(say("Plan it"));claude.setReasoningEffort("none");await claude.prompt(say("Now quick"));claude.setReasoningEffort(null);await claude.prompt(say("As you like"));
  assert.deepEqual(told(fake.calls[0]),[["setMaxThinkingTokens",null,"summarized"],["applyFlagSettings",{effortLevel:"high"}],["setMaxThinkingTokens",0],["applyFlagSettings",{effortLevel:null}],["setMaxThinkingTokens",null,"summarized"]]);assert.equal(fake.calls.length,1);
  const plain=scriptedClaudeSdk(),other=session(t,plain);await other.start();await other.prompt(say("hi"));assert.deepEqual(plain.calls[0].options.thinking,{type:"adaptive",display:"summarized"});
});

test("COMPOSER-EFFORT-01 g: Ultracode is on from Claude Code's start or while it runs, whatever the level, and off again",async t=>{
  const fake=scriptedClaudeSdk(),claude=session(t,fake);await claude.start();claude.setReasoningEffort("medium");claude.setModelOptions({ultracode:"true"});await claude.prompt(say("Port the parser"));
  assert.deepEqual([fake.calls[0].options.settings.ultracode,fake.calls[0].options.effort],[true,"medium"]);claude.setModelOptions(undefined);await claude.prompt(say("Thanks"));claude.setModelOptions({ultracode:"true"});await claude.prompt(say("The rest too"));
  assert.deepEqual(told(fake.calls[0]),[["applyFlagSettings",{ultracode:null}],["applyFlagSettings",{ultracode:true}]]);assert.equal(fake.calls.length,1);
  const plain=scriptedClaudeSdk(),other=session(t,plain);await other.start();await other.prompt(say("hi"));assert.equal(Object.hasOwn(plain.calls[0].options.settings,"ultracode"),false,"nothing is said of it until it is picked");
});
