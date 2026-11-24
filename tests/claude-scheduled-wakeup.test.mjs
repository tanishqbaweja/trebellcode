// Claude Code's /loop can schedule Claude's own next turn up to an hour ahead (ScheduleWakeup). The wake-up lives only in Claude Code's
// process and is no background task, so Trebell's release of an idle Claude Code after 30 minutes ended it with the process, and a
// loop paced 30 to 60 minutes apart stopped without a word. The process is now held until the wake-up fires, and an idle window
// after. A scripted SDK stands in for Claude Code: nothing is started or signed in.
import test from "node:test";
import assert from "node:assert/strict";
import { ClaudeAgentSession } from "../src/claude-agent-session.mjs";
import { claudeResult, scriptedClaudeSdk } from "./fixtures/scripted-claude-sdk.mjs";

const MINUTE=60_000;
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function settle(){for(let round=0;round<20;round++)await tick()}
// Claude's ScheduleWakeup call and Claude Code's answer to it: the time it fires, or the loop ended (stop).
function wakeupFrames(id,{delaySeconds=0,stop=false}={}){
  const input=stop?{stop:true}:{delaySeconds,reason:"The build takes about 45 minutes",prompt:"/loop check the nightly build",noop:false};
  const result=stop?{scheduledFor:0,clampedDelaySeconds:0,wasClamped:false,stopped:true,cancelledWakeups:0}:{scheduledFor:Date.now()+delaySeconds*1000,clampedDelaySeconds:delaySeconds,wasClamped:false};
  return [
    {type:"assistant",uuid:"a-"+id,parent_tool_use_id:null,message:{id:"m-"+id,content:[{type:"tool_use",id,name:"ScheduleWakeup",input}]}},
    {type:"user",uuid:"u-"+id,parent_tool_use_id:null,message:{role:"user",content:[{type:"tool_result",tool_use_id:id,content:stop?"Loop ended.":"Wakeup scheduled."}]},tool_use_result:result},
  ];
}

test("a wake-up Claude scheduled keeps the idle Claude Code past its release until it fires, and a loop that ended lets it go",async t=>{
  t.mock.timers.enable({apis:["setTimeout","Date"],now:Date.parse("2026-11-24T10:00:00Z")});
  const {sdk,calls}=scriptedClaudeSdk({turn:({message,emit})=>{for(const frame of wakeupFrames("wake-1",{delaySeconds:45*60}))emit(frame);emit(claudeResult(message))}});
  const wakes=[],claude=new ClaudeAgentSession({cwd:"/repo",sdk,onUpdate:()=>{},onWakeTurn:promise=>wakes.push(promise)});
  await claude.start();
  await claude.prompt([{type:"text",text:"/loop check the nightly build"}]);
  t.mock.timers.tick(31*MINUTE);await settle();
  assert.equal(calls[0].closed,false,"held past the 30 minutes of idle: the wake-up fires in 45");
  // The wake-up fires: Claude Code starts Claude's turn itself, and this one ends the loop.
  t.mock.timers.tick(14*MINUTE);
  for(const frame of wakeupFrames("wake-2",{stop:true}))calls[0].emit(frame);
  calls[0].emit({type:"result",subtype:"success",is_error:false,result:"The build passed; the loop is done.",total_cost_usd:0,usage:{input_tokens:3,output_tokens:1}});
  await settle();
  assert.equal(wakes.length,1,"the wake-up's turn ran in the same Claude Code");
  assert.equal((await wakes[0]).stopReason,"end_turn");
  t.mock.timers.tick(29*MINUTE);await settle();
  assert.equal(calls[0].closed,false,"an idle window after the loop's last turn, as after any turn");
  t.mock.timers.tick(MINUTE);await settle();
  assert.equal(calls[0].closed,true,"with no wake-up left, idle release as before");
  await claude.close();
});

test("a wake-up whose result came with other results is timed from its call's delay, within Claude Code's bounds",async t=>{
  t.mock.timers.enable({apis:["setTimeout","Date"],now:Date.parse("2026-11-24T10:00:00Z")});
  const {sdk,calls}=scriptedClaudeSdk({turn:({message,emit})=>{
    const [call]=wakeupFrames("wake-1",{delaySeconds:2*3600});
    emit({...call,message:{...call.message,content:[...call.message.content,{type:"tool_use",id:"read-1",name:"Read",input:{file_path:"/repo/build.log"}}]}});
    // Both results in one message: Claude Code gives no structured result then.
    emit({type:"user",uuid:"u-both",parent_tool_use_id:null,message:{role:"user",content:[{type:"tool_result",tool_use_id:"read-1",content:"ok"},{type:"tool_result",tool_use_id:"wake-1",content:"Wakeup scheduled."}]}});
    emit(claudeResult(message));
  }});
  const claude=new ClaudeAgentSession({cwd:"/repo",sdk,onUpdate:()=>{}});
  await claude.start();
  await claude.prompt([{type:"text",text:"/loop check the nightly build"}]);
  // Asked two hours, Claude Code keeps it within an hour: the process is held for that hour and an idle window, not two hours. (The
  // mocked clock reads the end of a tick while its timers run, so the idle release is passed first.)
  t.mock.timers.tick(31*MINUTE);await settle();
  assert.equal(calls[0].closed,false);
  t.mock.timers.tick(58*MINUTE);await settle();
  assert.equal(calls[0].closed,false);
  t.mock.timers.tick(MINUTE);await settle();
  assert.equal(calls[0].closed,true);
  await claude.close();
});
