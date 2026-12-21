// Stop ends what the turn started, also the programs its command started on Windows, and names a message steered in that Claude
// Code never took; a Plan turn shows its plan once and ends there; the / menu leaves out Claude Code's internal commands and gives
// each a one-line summary (tour CL-A1-5, CL-A1-F-1, CL-A1-F-2, CL-A1-F-11).
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ClaudeAgentSession, CLAUDE_PLAN_CAPTURED } from "../src/claude-agent-session.mjs";
import { claudeSlashCommands, readClaudeCodeCapabilities } from "../src/claude-capabilities.mjs";
import { claudeResult, fakeClaudeChildren, scriptedClaudeSdk } from "./fixtures/scripted-claude-sdk.mjs";

const tick=()=>new Promise(resolve=>setImmediate(resolve));
const running=pid=>{try{process.kill(pid,0);return true}catch(error){return error.code==="EPERM"}};
async function until(check,ms=20_000){const end=Date.now()+ms;while(Date.now()<end){const value=await check();if(value)return value;await new Promise(resolve=>setTimeout(resolve,100))}return null}
function session(sdk,extra={}){
  const updates=[];
  const claude=new ClaudeAgentSession({cwd:process.cwd(),sdk,permissionMode:"supervised",onUpdate:({update})=>updates.push(update),onPermission:async()=>"accept",...extra});
  return Object.assign(claude,{updates});
}
const replyText=updates=>updates.filter(update=>update.sessionUpdate==="agent_message_chunk").map(update=>update.content.text).join("");

// A Claude Code on this machine whose command runs a program through a shell, as Claude Code's Bash runs node slow.js under Git
// Bash: the "Claude Code" process starts a shell process, which starts the slow program and says its id. Ending Claude Code alone (as
// Stop's close does) leaves the shell and the program running on Windows.
const FAKE_CLAUDE=`
const {spawn}=require("node:child_process"),{writeFileSync}=require("node:fs");
const inner='const {spawn}=require("node:child_process");const slow=spawn(process.execPath,["-e","setTimeout(()=>{},120000)"],{stdio:"ignore",windowsHide:true});process.stdout.write(String(slow.pid));setInterval(()=>{},1000)';
const shell=spawn(process.execPath,["-e",inner],{stdio:["ignore","pipe","ignore"],windowsHide:true});
shell.stdout.on("data",chunk=>writeFileSync(process.env.SLOW_PID_FILE,shell.pid+" "+String(chunk).trim()));
process.stdin.resume();process.stdin.on("end",()=>process.exit(0));
`;

test("Stop ends the program a command started, with the shell it runs under, once Claude Code has closed (Windows)",{skip:process.platform!=="win32"&&"Windows keeps a process running after the one that started it ends"},async()=>{
  const folder=await mkdtemp(join(tmpdir(),"trebell-claude-stop-")),script=join(folder,"fake-claude.cjs"),pidFile=join(folder,"slow.pid");
  await writeFile(script,FAKE_CLAUDE);
  let pids=[];
  try{
    // The abort that ends Claude Code reaches its process as an error event, which the SDK listens for.
    const spawnChild=(command,args,options)=>{const child=spawn(process.execPath,[script],{...options,env:{...process.env,SLOW_PID_FILE:pidFile}});child.on("error",()=>{});return child};
    const {sdk}=scriptedClaudeSdk({spawn:true,turn:({message,emit,signal})=>{
      if(message.priority==="now")return;
      emit({type:"assistant",parent_tool_use_id:null,uuid:"a-1",message:{id:"m-1",content:[{type:"tool_use",id:"bash-1",name:"Bash",input:{command:"node slow.js"}}]}});
      return new Promise(resolve=>signal.addEventListener("abort",resolve,{once:true}));
    }});
    const claude=session(sdk,{spawnChild,cwd:folder});await claude.start();
    const turn=claude.prompt([{type:"text",text:"Run node slow.js"}]);
    const said=await until(async()=>{try{return (await readFile(pidFile,"utf8")).trim()}catch{return null}});
    pids=String(said||"").split(" ").map(Number).filter(Boolean);
    assert.equal(pids.length,2,"the command's shell and program are running");
    assert.ok(pids.every(running));
    await claude.cancel();
    assert.equal((await turn).stopReason,"cancelled");
    assert.deepEqual(pids.filter(running),[],"nothing the command started runs on after Stop");
    await claude.close();
  }finally{
    for(const pid of pids)try{process.kill(pid)}catch{}
    await rm(folder,{recursive:true,force:true}).catch(()=>{});
  }
});

// A Claude Code process (pid 4242) whose command runs a shell (5001) and its program (5002), as Windows lists them, with creation
// times around now; after Stop's close Claude Code is gone and the shell and program still run.
const FILETIME_1970=116444736000000000n,created=ms=>BigInt(ms)*10000n+FILETIME_1970;
function commandHost(){
  const events=[],ended=[],at=Date.now();let closed=false;
  const rows=()=>[...(closed?[]:[{pid:4242,ppid:1,created:created(at)}]),{pid:5001,ppid:4242,created:created(at+50)},{pid:5002,ppid:5001,created:created(at+60)}];
  const {spawnChild:fake}=fakeClaudeChildren();
  return {events,ended,
    options:{platform:"win32",spawnChild:(...args)=>Object.assign(fake(...args),{pid:4242}),listProcesses:async()=>{events.push("list");return rows()},endProcess:pid=>ended.push(pid)},
    sdk:scriptedClaudeSdk({spawn:true,control:{interrupt:()=>{events.push("interrupt");closed=true}},turn:({message,emit,signal})=>{
      if(message.priority==="now")return;
      emit({type:"assistant",parent_tool_use_id:null,uuid:"a-1",message:{id:"m-1",content:[{type:"tool_use",id:"bash-1",name:"Bash",input:{command:"node slow.js"}}]}});
      if(message.message.content.at(-1).text.includes("progress"))emit({type:"tool_progress",tool_use_id:"bash-1",tool_name:"Bash",parent_tool_use_id:null,elapsed_time_seconds:3,uuid:"p-1",session_id:"s"});
      return new Promise(resolve=>signal.addEventListener("abort",resolve,{once:true}));
    }}).sdk,
  };
}

// Re-pinned: a command is listed a second after it starts and at its progress reports, in the background; a Stop sends the interrupt
// without waiting for any listing (one it starts for a command too new to be listed runs beside the interrupt), and the listing after
// the close ends what is left (claude-bmp-stop-reopen.test.mjs times the listings).
test("a Stop during a command Claude Code reported progress for interrupts at once, using the tree listed then, and ends what is left of it",async()=>{
  for(const [text,order] of [["Run it, with progress",["list","stop","list","interrupt","list"]],["Run it",["stop","list","interrupt","list"]]]){
    const host=commandHost();
    const claude=session(host.sdk,host.options);await claude.start();
    const turn=claude.prompt([{type:"text",text}]);
    await until(async()=>claude.updates.some(update=>update.toolCallId==="bash-1"));
    if(order[0]==="list")await until(async()=>host.events.length>0);
    host.events.push("stop");await claude.cancel();
    assert.equal((await turn).stopReason,"cancelled");
    assert.deepEqual(host.events,order,text);
    assert.deepEqual(host.ended,[5001,5002],"the shell and its program end once Claude Code has closed");
    await claude.close();
  }
});

// A short command can be stopped before the delayed listing. Use stand-ins for every process, including the
// still-open child: on a failed first query the normal last query can still identify the family before close.
for(const scenario of ["first query failed","last query failed","wrong parent","late root","root exited","no evidence"])test(`Windows command Stop: ${scenario} keeps the same two bounded lookups and never trusts an unverified pid`,async()=>{
  const host=commandHost(),calls=[],at=Date.now(),child=host.options.spawnChild();
  const root={pid:4242,ppid:scenario==="wrong parent"?process.pid+1:process.pid,created:created(at+(scenario==="late root"?10_000:0))};
  const rows=[root,{pid:5001,ppid:4242,created:root.created+10n},{pid:5002,ppid:5001,created:root.created+20n}];
  const claude=session(host.sdk,{...host.options,treeDelayMs:60_000,spawnChild:()=>child,listProcesses:async({timeoutMs})=>{
    calls.push(timeoutMs);host.events.push("list");
    if(scenario==="last query failed"&&calls.length===1)return rows;
    if(scenario==="root exited")child.exit();
    if(calls.length===1||scenario==="last query failed"||scenario==="no evidence")throw new Error("Fixture listing unavailable");
    return rows;
  }});
  await claude.start();
  try{
    const turn=claude.prompt([{type:"text",text:"Run it"}]);
    assert.ok(await until(()=>claude.updates.some(update=>update.toolCallId==="bash-1")));
    await claude.cancel();assert.equal((await turn).stopReason,"cancelled");
    assert.deepEqual(host.ended,scenario==="first query failed"?[5001,5002]:[]);
    assert.equal(host.events[1],"interrupt","do not wait for the listing before interrupting");
    assert.ok(calls.length>=1&&calls.length<=2);assert.ok(calls.every(ms=>ms>0&&ms<=3000));
    if(scenario==="first query failed"||scenario==="last query failed")assert.equal(calls.length,2);
  }finally{await claude.close()}
});

test("a Stop while no command runs lists no processes, and one of a Claude Code elsewhere never does",async()=>{
  let listed=0;
  const {sdk}=scriptedClaudeSdk({turn:({signal})=>new Promise(resolve=>signal.addEventListener("abort",resolve,{once:true}))});
  const claude=session(sdk,{platform:"win32",listProcesses:async()=>{listed++;return []}});await claude.start();
  const turn=claude.prompt([{type:"text",text:"Think it over"}]);await tick();
  await claude.cancel();await turn;
  assert.equal(listed,0,"the model was writing: Stop waits for no listing");
  await claude.close();
});

// A turn that holds until Stop, whose steered message Claude Code has not taken (it waits in its queue behind the running command)
// unless take says so.
function steerScript({receipt,take=false}){
  return scriptedClaudeSdk({control:{interrupt:call=>receipt?.(call)},turn:({message,emit,signal})=>{
    if(message.priority==="now"){
      if(take)emit({type:"assistant",parent_tool_use_id:null,uuid:"a-steer",user_message_uuids:[message.uuid],message:{id:"m-steer",content:[{type:"text",text:"Taking it"}]}});
      return;
    }
    return new Promise(resolve=>signal.addEventListener("abort",resolve,{once:true}));
  }});
}

test("Stop names a steered message Claude Code still held in its queue as not taken, with its parts",async()=>{
  const id=randomUUID(),parts=[{type:"text",text:"Follow-up one: after that, say ONE-DONE."}];
  const {sdk}=steerScript({receipt:()=>({still_queued:[id]})});
  const claude=session(sdk);await claude.start();
  const turn=claude.prompt([{type:"text",text:"Run node slow.js"}]);await tick();
  assert.deepEqual(await claude.steer(parts,{messageId:id}),{accepted:true,pending:0});
  await claude.cancel();
  const outcome=await turn;
  assert.equal(outcome.stopReason,"cancelled");
  assert.deepEqual(outcome.notTaken,[{messageId:id,parts}],"the message never reached the model, so it is the person's again");
  await claude.close();
});

test("a steered message Claude Code took in is not named, and an older Claude Code's frames tell which it took",async()=>{
  for(const [receipt,take,expected] of [
    [()=>({still_queued:[]}),false,"none"],
    [()=>undefined,true,"none"],
    [()=>undefined,false,"one"],
  ]){
    const {sdk}=steerScript({receipt,take});
    const claude=session(sdk);await claude.start();
    const turn=claude.prompt([{type:"text",text:"Run node slow.js"}]);await tick();
    const id=randomUUID();await claude.steer([{type:"text",text:"and then?"}],{messageId:id});await tick();
    await claude.cancel();
    const outcome=await turn;
    assert.deepEqual((outcome.notTaken||[]).map(item=>item.messageId),expected==="none"?[]:[id]);
    await claude.close();
  }
});

test("a Plan turn shows the plan once and ends as a finished turn, without a second reply that repeats it",async()=>{
  const {sdk,calls}=scriptedClaudeSdk({turn:async({call,message,emit,options})=>{
    call.decision=await options.canUseTool("ExitPlanMode",{plan:"1. Read data.txt\n2. Print its first line"},{toolUseID:"plan-1"});
    // Claude Code ends a turn whose tool call was refused with an interrupt as an aborted one, and writes nothing more.
    if(call.decision.interrupt){emit({type:"result",subtype:"error_during_execution",is_error:true,terminal_reason:"aborted_tools",errors:["[Request interrupted by user for tool use]"],user_message_uuid:message.uuid,total_cost_usd:0,usage:{input_tokens:3,output_tokens:1}});return}
    emit({type:"assistant",parent_tool_use_id:null,uuid:"a-2",message:{id:"m-2",content:[{type:"text",text:"I've written the plan and shown it to you.\n\n1. Read data.txt\n2. Print its first line"}]}});
    emit(claudeResult(message));
  }});
  const claude=session(sdk);await claude.start();claude.setCollaborationMode("plan");
  const outcome=await claude.prompt([{type:"text",text:"Change count-lines.js so it also prints the first line of data.txt."}]);
  assert.deepEqual(calls[0].decision,{behavior:"deny",message:CLAUDE_PLAN_CAPTURED,interrupt:true,toolUseID:"plan-1"});
  assert.equal(outcome.stopReason,"end_turn","the turn that showed its plan is finished, not stopped");
  assert.equal(replyText(claude.updates),"1. Read data.txt\n2. Print its first line","the plan shows once");
  await claude.close();
});

test("a Plan turn that took a steered message in still ends at its plan",async()=>{
  let steered;const steeredIn=new Promise(resolve=>{steered=resolve});
  const {sdk}=scriptedClaudeSdk({turn:async({message,emit,options})=>{
    if(message.priority==="now"){steered();return}
    await steeredIn;
    const decision=await options.canUseTool("ExitPlanMode",{plan:"1. Read data.txt"},{toolUseID:"plan-2"});
    if(decision.interrupt)emit({type:"result",subtype:"error_during_execution",is_error:true,terminal_reason:"aborted_tools",errors:["[Request interrupted by user for tool use]"],user_message_uuids:[message.uuid],total_cost_usd:0,usage:{input_tokens:3,output_tokens:1}});
  }});
  const claude=session(sdk);await claude.start();claude.setCollaborationMode("plan");
  const turn=claude.prompt([{type:"text",text:"Plan the change."}]);await tick();
  await claude.steer([{type:"text",text:"Keep it short."}]);
  const outcome=await Promise.race([turn,new Promise(resolve=>setTimeout(()=>resolve({stopReason:"still running"}),3000))]);
  assert.equal(outcome.stopReason,"end_turn");
  await claude.close();
});

test("the / menu leaves out Claude Code's internal commands and gives each a one-line summary, in a new task and in a thread",async()=>{
  const long="Use this skill whenever you are about to create ANY chart, graph, plot, dashboard, or data visualization, in ANY output medium. Read it first.";
  const listed=[
    {name:"dataviz",description:long,argumentHint:""},
    {name:"__remote-workflow",description:"Run the workflow script delivered in this session environment (server-launched sessions only)",argumentHint:""},
    {name:"workflow-launch-exec",description:"Execute a server-launched workflow handoff (workflow_launch event sessions only)",argumentHint:""},
    {name:"compact",description:"Clear conversation history but keep a summary in context. Optional: pass instructions.",argumentHint:"<instructions>"},
  ];
  const shown=claudeSlashCommands(listed);
  assert.deepEqual(shown.map(row=>row.name),["dataviz","compact"]);
  // Re-pinned: each keeps its whole description, which the menu row clamps to one line and shows whole where the pointer rests.
  assert.equal(shown[0].description,long);
  assert.deepEqual(shown[1],{name:"compact",description:"Clear conversation history but keep a summary in context. Optional: pass instructions.",argumentHint:"<instructions>"});
  assert.equal(claudeSlashCommands([{name:"review",description:"Review\n  the   branch"}])[0].description,"Review the branch");
  assert.equal(claudeSlashCommands([{name:"context",description:"Show current context usage"}])[0].description,"Show current context usage");
  assert.deepEqual(claudeSlashCommands(["compact","__remote-workflow","review"]),["compact","review"]);
  // A new task's menu: the capability read's answer, which the model list hands the composer.
  const query=()=>({initializationResult:async()=>({commands:listed,agents:[],models:[]}),close(){}});
  const answer=await readClaudeCodeCapabilities({command:"claude",query,withPlanUsage:false,managedMcpExists:async()=>false});
  assert.deepEqual(answer.commands.map(row=>row.name),["dataviz","compact"]);
  // A thread's menu: the commands its Claude Code lists as it starts.
  const {sdk}=scriptedClaudeSdk({init:{slash_commands:["compact","__remote-workflow","workflow-launch-exec"]}});
  const claude=session(sdk);await claude.start();await claude.prompt([{type:"text",text:"hi"}]);
  const commands=claude.updates.filter(update=>update.sessionUpdate==="session_info_update"&&update.commands).at(-1).commands;
  assert.deepEqual(commands,["compact","workflow-launch-exec"],"a bare name says nothing of which sessions it is for, so only the internal name goes");
  await claude.close();
});
