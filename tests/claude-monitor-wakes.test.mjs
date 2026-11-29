// A Claude Code Monitor reports its command's output line by line, and each line wakes Claude for a turn of its own. Every such turn
// sent the window's "finished" alert, so a Monitor that printed 50 lines sent 50. A turn Claude starts itself while its background work
// runs on, and that no end of that work set off, only answers the work's progress: it is marked so (progressWake), and the window sends
// no alert for it. The turn after the work ends reports that end, as before. A scripted SDK stands in for Claude Code.
import test from "node:test";
import assert from "node:assert/strict";
import { ClaudeAgentSession } from "../src/claude-agent-session.mjs";
import { claudeResult, scriptedClaudeSdk } from "./fixtures/scripted-claude-sdk.mjs";

const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function until(check){for(let round=0;round<200&&!check();round++)await tick();assert.ok(check(),"the session got there")}
const MONITOR={task_id:"monitor-1",task_type:"local_bash",description:"Watch the build log"};
const OTHER={task_id:"shell-2",task_type:"local_bash",description:"Run the slow tests"};
const tasks=(...list)=>({type:"system",subtype:"background_tasks_changed",tasks:list,uuid:"tasks-"+list.length,session_id:"s"});
const ended=task=>({type:"system",subtype:"task_notification",task_id:task.task_id,status:"completed",output_file:"",summary:`${task.description} ended`,uuid:"end-"+task.task_id,session_id:"s"});
// Claude's ScheduleWakeup call and Claude Code's answer to it: the wake-up fires delaySeconds from now.
const wakeup=(id,delaySeconds)=>[
  {type:"assistant",uuid:"a-"+id,parent_tool_use_id:null,message:{id:"m-"+id,content:[{type:"tool_use",id,name:"ScheduleWakeup",input:{delaySeconds,reason:"The build takes a while",prompt:"/loop check the build"}}]}},
  {type:"user",uuid:"u-"+id,parent_tool_use_id:null,message:{role:"user",content:[{type:"tool_result",tool_use_id:id,content:"Wakeup scheduled."}]},tool_use_result:{scheduledFor:Date.now()+delaySeconds*1000,clampedDelaySeconds:delaySeconds,wasClamped:false}},
];

// A session whose first turn starts background work (running), and wake(text) that has Claude say something on its own afterwards.
async function watching(...running){
  let send=null;
  const {sdk}=scriptedClaudeSdk({turn:({message,emit})=>{send=emit;emit(tasks(...running));emit(claudeResult(message))}});
  const wakes=[],claude=new ClaudeAgentSession({cwd:"/repo",sdk,onUpdate:()=>{},onWakeTurn:promise=>wakes.push(promise)});
  await claude.start();
  const own=await claude.prompt([{type:"text",text:"Watch the build log"}]);
  const wake=async(text,before=[])=>{
    const count=wakes.length;
    send({type:"assistant",uuid:"a-"+count,parent_tool_use_id:null,message:{id:"m-"+count,content:[{type:"text",text}]}});
    for(const frame of before)send(frame);
    send({type:"result",subtype:"success",is_error:false,result:text,total_cost_usd:0,usage:{input_tokens:1,output_tokens:1}});
    await until(()=>wakes.length===count+1);
    return wakes[count];
  };
  return {claude,own,wake,send:frame=>send(frame)};
}

test("a turn Claude starts itself for a Monitor's line, while the Monitor runs on, is a progress wake; the one that reports its end is not",async()=>{
  const {claude,own,wake,send}=await watching(MONITOR);
  assert.equal(own.progressWake,undefined,"the person's own turn is no wake");
  assert.equal((await wake("The build is at 50%.")).progressWake,true);
  assert.equal((await wake("The build is at 90%.")).progressWake,true);
  // The Monitor's command exits: Claude Code ends its task, says so, and wakes Claude to report it.
  send(tasks());send(ended(MONITOR));
  assert.equal((await wake("The build finished.")).progressWake,undefined,"an end is reported");
  // With no background work running, a turn Claude starts itself (a wake-up it scheduled) is no progress of any.
  assert.equal((await wake("Checked the build again.")).progressWake,undefined);
  await claude.close();
});

test("an end of one of two background tasks is reported, and one that ends while Claude answers a line makes that turn a report",async()=>{
  const {claude,wake,send}=await watching(MONITOR,OTHER);
  assert.equal((await wake("The build is at 10%.")).progressWake,true);
  // The slow tests end while the Monitor runs on: the turn that reports them is no progress wake.
  send(tasks(MONITOR));send(ended(OTHER));
  assert.equal((await wake("The slow tests passed.")).progressWake,undefined);
  assert.equal((await wake("The build is at 60%.")).progressWake,true,"what ended was reported once");
  // The Monitor ends while Claude answers its line: that turn is a report.
  assert.equal((await wake("The build is done.",[tasks()])).progressWake,undefined);
  await claude.close();
  // A task's notification alone says it ended, before Claude Code's list does.
  const alone=await watching(MONITOR);
  alone.send(ended(MONITOR));
  assert.equal((await alone.wake("The build finished.")).progressWake,undefined);
  await alone.claude.close();
});

// A wake-up Claude scheduled (ScheduleWakeup, as /loop paces itself) can fire while a Monitor runs on: the turn it starts is Claude's own
// next step, not an answer to a line of the Monitor, and its end is announced. The wake-up is spent with it, so the next line is progress.
test("the turn that starts once a wake-up Claude scheduled is due is no progress wake, though a Monitor runs on, and the next line's is",async t=>{
  t.mock.timers.enable({apis:["Date"],now:Date.parse("2026-11-28T10:00:00Z")});
  const {claude,wake}=await watching(MONITOR);
  // Claude answers a line of the Monitor and schedules its own look at the build in 10 minutes.
  assert.equal((await wake("The build is at 20%; I will look again in 10 minutes.",wakeup("wake-1",10*60))).progressWake,true);
  t.mock.timers.tick(9*60_000);
  assert.equal((await wake("The build is at 40%.")).progressWake,true,"a line before the wake-up is due");
  t.mock.timers.tick(60_000);
  assert.equal((await wake("Ten minutes on, the build is at 70%.")).progressWake,undefined,"the wake-up's own turn");
  assert.equal((await wake("The build is at 90%.")).progressWake,true,"the wake-up is spent");
  await claude.close();
});
