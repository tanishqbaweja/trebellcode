// A Claude Code thread's MCP servers go to Claude Code over stdin once it runs (setMcpServers), never on its command line
// (--mcp-config) where other local users can read the env values set for them, and where Claude Code
// exits at startup next to an administrator's managed-mcp.json. A registration that stalls is bounded, and a resumed conversation
// opens once more.
import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import * as claudeAgentSdk from "@anthropic-ai/claude-agent-sdk";
import { ClaudeAgentSession } from "../src/claude-agent-session.mjs";
import { createClaudeRepositoryMcp } from "../src/claude-repository-tools.mjs";
import { HarnessSessionLostError } from "../src/harness-session-lost.mjs";
import { claudeResult, fakeClaudeChildren, scriptedClaudeSdk } from "./fixtures/scripted-claude-sdk.mjs";

const SOURCE="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
// Re-pinned: a server has 15 s to start (it had 30), and Claude Code one round of starts and one more to answer for all of them, 30 s for
// the one server here (it had 2 minutes). A conversation then opens again without the person's servers, and its turn says so.
const TIMED_OUT="Claude Code did not finish starting this thread's MCP servers. Send the message again; if it keeps happening, check the MCP servers in Settings.";
const TOKEN="workspace-token-7f3a91";
const WORKSPACE={type:"stdio",command:"workspace-mcp",args:["--stdio"],env:{WORKSPACE_TOKEN:TOKEN}};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function until(check){for(let round=0;round<200&&!check();round++)await tick();assert.ok(check(),"the session got there")}
const repositoryMcp=()=>createClaudeRepositoryMcp({contextEngine:{searchSymbols:async()=>({data:[]}),fileRelations:async()=>({})},root:"/repo",version:"fixture"});

// Claude Code's side of the SDK's stdin and stdout, scripted. It answers the SDK's control requests, opens an MCP session with
// Trebell's in-process repository server as Claude Code does with a server it registered, and answers each user message with a
// reply and the result that ends the turn. Each process records its command line, environment, what the SDK wrote to its stdin and
// the server that answered.
function fakeClaudeProcess(spawned){
  return ({command,args,env})=>{
    const events=new EventEmitter(),stdin=new PassThrough(),stdout=new PassThrough(),lines=[],asked=new Map(),run={command,args,env,lines,server:null};
    const child={stdin,stdout,killed:false,exitCode:null,signalCode:null,on:events.on.bind(events),once:events.once.bind(events),off:events.off.bind(events),
      kill(signal){exit(null,signal);child.killed=true;return true}};
    const exit=(code,signal=null)=>{if(child.exitCode!==null)return;child.exitCode=code??0;stdout.end();events.emit("exit",code,signal)};
    spawned.push(run);
    const send=value=>stdout.write(JSON.stringify(value)+"\n");
    let asks=0;
    const askSdk=request=>{const id=`cli-${++asks}`;send({type:"control_request",request_id:id,request});return new Promise(resolve=>asked.set(id,resolve))};
    const answerTurn=async message=>{
      const server="trebell_repository";
      const opened=await askSdk({subtype:"mcp_message",server_name:server,message:{jsonrpc:"2.0",id:1,method:"initialize",params:{protocolVersion:"2025-06-18",capabilities:{},clientInfo:{name:"fake-claude",version:"0"}}}});
      run.server=opened.response?.mcp_response?.result?.serverInfo?.name||null;
      const sessionId=(args.find(arg=>arg.startsWith("--session-id="))||"").slice("--session-id=".length);
      send({type:"system",subtype:"init",session_id:sessionId,model:"claude-test",permissionMode:"default",tools:[],mcp_servers:[{name:server,status:"connected"},{name:"Workspace tools",status:"connected"}],slash_commands:[],agents:[],capabilities:[]});
      send({type:"assistant",uuid:"assistant-1",parent_tool_use_id:null,message:{id:"msg-1",content:[{type:"text",text:"Done."}]}});
      send(claudeResult(message,{result:"Done."}));
    };
    let buffer="";
    stdin.setEncoding("utf8");
    stdin.on("data",chunk=>{
      buffer+=chunk;let end;
      while((end=buffer.indexOf("\n"))>=0){
        const line=buffer.slice(0,end).trim();buffer=buffer.slice(end+1);if(!line)continue;
        const message=JSON.parse(line);lines.push(message);
        if(message.type==="control_response"){asked.get(message.response.request_id)?.(message.response);continue}
        if(message.type==="control_request"){
          const servers=message.request.subtype==="mcp_set_servers"?message.request.servers:null;
          send({type:"control_response",response:{subtype:"success",request_id:message.request_id,response:servers?{added:Object.keys(servers),removed:[],errors:{}}:{commands:[],agents:[],models:[]}}});
        }else if(message.type==="user")void answerTurn(message);
      }
    });
    // Claude Code exits once the SDK ends its input (close()).
    stdin.on("end",()=>exit(0));
    return child;
  };
}

test("Claude Code gets the thread's MCP servers over stdin, never on its command line where other local users can read them",async()=>{
  const spawned=[],repository=await repositoryMcp(),cwd=await mkdtemp(join(tmpdir(),"trebell-claude-mcp-"));
  const claude=new ClaudeAgentSession({cwd,env:{PATH:process.env.PATH||""},sdk:claudeAgentSdk,spawnProcess:fakeClaudeProcess(spawned),onUpdate:()=>{},mcpServers:{trebell_repository:repository,"Workspace tools":WORKSPACE}});
  try{
    await claude.start();
    assert.equal((await claude.prompt([{type:"text",text:"Look around"}])).stopReason,"end_turn");
    assert.equal(spawned.length,1);
    const [{args,env,lines,server}]=spawned;
    assert.equal(args.includes("--mcp-config"),false,"no --mcp-config: the person's servers are not on the command line");
    assert.equal(JSON.stringify(args).includes(TOKEN),false,"nor the token set for one of them");
    assert.equal(JSON.stringify(env).includes(TOKEN),false,"nor in Claude Code's environment");
    const registration=lines.findIndex(line=>line.type==="control_request"&&line.request.subtype==="mcp_set_servers"),prompt=lines.findIndex(line=>line.type==="user");
    assert.ok(registration>=0,"the servers went over stdin");
    assert.deepEqual(lines[registration].request.servers,{trebell_repository:{type:"sdk",name:"trebell_repository"},"Workspace tools":WORKSPACE});
    assert.ok(registration<prompt,"before the first prompt, so its tools are there when the turn starts");
    // Trebell's own repository server, registered the same way, still answers Claude Code in this process.
    assert.equal(server,"trebell_repository");
  }finally{await claude.close();await rm(cwd,{recursive:true,force:true})}
});

test("the query opens without MCP servers and each process gets the whole map before its first prompt, Trebell's own servers in it",async()=>{
  const repository=await repositoryMcp(),{sdk,calls}=scriptedClaudeSdk();
  const claude=new ClaudeAgentSession({cwd:"/repo",sdk,onUpdate:()=>{},mcpServers:{trebell_repository:repository,"Workspace tools":WORKSPACE}});
  await claude.start();
  await claude.prompt([{type:"text",text:"one"}]);
  claude.setPermissionMode("auto");await claude.prompt([{type:"text",text:"two"}]);
  assert.equal(calls.length,2,"a changed policy opens a new process");
  for(const call of calls){
    assert.equal(Object.prototype.hasOwnProperty.call(call.options,"mcpServers"),false,"nothing for the SDK to put on the command line");
    assert.deepEqual(call.log.map(entry=>entry[0]),["setMcpServers","input"],"registered before the prompt reached Claude Code");
    const servers=call.log[0][1];
    assert.deepEqual(Object.keys(servers),["trebell_repository","Workspace tools"],"setMcpServers replaces the whole set, so every server goes each time");
    assert.equal(servers.trebell_repository.instance,repository.instance,"Trebell's in-process server itself");
    assert.deepEqual(servers["Workspace tools"],WORKSPACE);
  }
  await claude.close();
  // A thread with no MCP servers asks Claude Code nothing more.
  const {sdk:bare,calls:bareCalls}=scriptedClaudeSdk(),plain=new ClaudeAgentSession({cwd:"/repo",sdk:bare,onUpdate:()=>{}});
  await plain.start();await plain.prompt([{type:"text",text:"hi"}]);
  assert.deepEqual(bareCalls[0].log.map(entry=>entry[0]),["input"]);
  await plain.close();
});

test("a resumed conversation whose MCP registration stalls opens once more after the stalled process is closed, and the prompt goes there",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const {sdk:base,calls}=scriptedClaudeSdk({spawn:true,control:{setMcpServers:(servers,call)=>calls.indexOf(call)===0?new Promise(()=>{}):{added:Object.keys(servers),removed:[],errors:{}}}});
  const {spawnChild,children}=fakeClaudeChildren();
  const claude=new ClaudeAgentSession({cwd:"/repo",sdk:{...base,getSessionInfo:async()=>({sessionId:SOURCE})},spawnChild,onUpdate:()=>{},mcpServers:{"Workspace tools":WORKSPACE}});
  await claude.start({providerSessionId:SOURCE});
  const prompting=claude.prompt([{type:"text",text:"Continue"}]);
  await until(()=>calls[0]?.log.length===1);
  t.mock.timers.tick(29_999);await tick();
  assert.equal(calls.length,1,"Claude Code has 30 s to answer for one server");
  t.mock.timers.tick(1);
  await until(()=>calls.length===2);
  assert.equal(calls[0].closed,true,"the stalled process is closed first");
  assert.ok(children[0].exitCode!==null||children[0].signalCode!==null,"and it exited before the next opened");
  assert.equal((await prompting).stopReason,"end_turn");
  assert.deepEqual(calls.map(call=>call.options.resume),[SOURCE,SOURCE],"both resume the conversation");
  assert.deepEqual(calls.map(call=>call.inputs.length),[0,1],"the stalled process never took the prompt");
  assert.equal(calls.length,2,"exactly one reopen");
  await claude.close();
});

test("a second stall of an MCP registration, on a new conversation or a resumed one, fails the prompt saying what Claude Code did not finish",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const stalled={control:{setMcpServers:()=>new Promise(()=>{})}};
  // A new conversation's id may already name a transcript the stalled process started, so it opens once more under an id of its own,
  // which the thread is told, with Trebell's own server alone; a second stall there fails the prompt.
  const own={trebell_repository:await repositoryMcp(),"Workspace tools":WORKSPACE},{sdk,calls}=scriptedClaudeSdk(stalled),updates=[],fresh=new ClaudeAgentSession({cwd:"/repo",sdk,onUpdate:({update})=>updates.push(update),mcpServers:own});
  await fresh.start();
  const firstId=fresh.sessionId;
  const first=fresh.prompt([{type:"text",text:"hi"}]).then(()=>null,error=>error);
  await until(()=>calls[0]?.log.length===1);
  t.mock.timers.tick(30_000);
  await until(()=>calls[1]?.log.length===1);
  assert.equal(calls[0].closed,true,"the stalled process is closed first");
  assert.equal(calls[0].options.sessionId,firstId);
  assert.notEqual(fresh.sessionId,firstId,"the next opens under an id of its own");
  assert.deepEqual([calls[1].options.sessionId,calls[1].options.resume],[fresh.sessionId,undefined],"still a new conversation");
  assert.deepEqual(updates.filter(update=>update.sessionUpdate==="claude_session_renewed"),[{sessionUpdate:"claude_session_renewed",sessionId:fresh.sessionId}]);
  assert.deepEqual(calls.map(call=>Object.keys(call.log[0][1])),[["trebell_repository","Workspace tools"],["trebell_repository"]]);
  t.mock.timers.tick(30_000);
  const failure=await first;
  assert.equal(failure?.message,TIMED_OUT);
  assert.equal(calls.length,2,"exactly one more try");assert.ok(calls.every(call=>call.closed&&!call.inputs.length));
  await fresh.close();
  // A resumed one that stalls twice stops after its one reopen.
  const {sdk:base,calls:resumedCalls}=scriptedClaudeSdk({...stalled,spawn:true});
  const resumed=new ClaudeAgentSession({cwd:"/repo",sdk:{...base,getSessionInfo:async()=>({sessionId:SOURCE})},spawnChild:fakeClaudeChildren().spawnChild,onUpdate:()=>{},mcpServers:own});
  await resumed.start({providerSessionId:SOURCE});
  const second=resumed.prompt([{type:"text",text:"Continue"}]).then(()=>null,error=>error);
  await until(()=>resumedCalls[0]?.log.length===1);
  t.mock.timers.tick(30_000);
  await until(()=>resumedCalls[1]?.log.length===1);
  t.mock.timers.tick(30_000);
  assert.equal((await second)?.message,TIMED_OUT);
  assert.equal(resumedCalls.length,2);assert.ok(resumedCalls.every(call=>call.closed&&!call.inputs.length));
  await resumed.close();
});

// Retries only after a confirmed process exit: the stalled Claude Code is stuck connecting a server, so it may outlast the
// SDK's close. One still running is killed and the conversation opens again once it exited; one whose exit is never seen is not
// opened again, so two Claude Codes never resume one transcript at once.
test("a stalled resumed conversation opens again only once its stalled Claude Code has exited, killed if it outlasts the close",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const stalling=()=>scriptedClaudeSdk({spawn:true,control:{setMcpServers:(servers,call)=>call.index===0?new Promise(()=>{}):{added:Object.keys(servers),removed:[],errors:{}}}});
  const resumedSession=(sdk,spawnChild)=>new ClaudeAgentSession({cwd:"/repo",sdk:{...sdk,getSessionInfo:async()=>({sessionId:SOURCE})},spawnChild,onUpdate:()=>{},mcpServers:{"Workspace tools":WORKSPACE}});
  // Ignores its stdin's end, but a kill ends it.
  {
    const {sdk,calls}=stalling(),{spawnChild,children}=fakeClaudeChildren({exitsOnStdinEnd:false});
    const claude=resumedSession(sdk,spawnChild);await claude.start({providerSessionId:SOURCE});
    const prompting=claude.prompt([{type:"text",text:"Continue"}]);
    await until(()=>calls[0]?.log.length===1);
    t.mock.timers.tick(30_000);
    await until(()=>children[0].signals.length>0);
    assert.deepEqual(children[0].signals,["SIGKILL"],"killed once the close did not end it");
    await until(()=>calls.length===2);
    assert.equal((await prompting).stopReason,"end_turn");
    assert.equal(children[0].signalCode,"SIGKILL");assert.deepEqual(calls.map(call=>call.inputs.length),[0,1]);
    await claude.close();
  }
  // Never exits: the conversation is not opened again while it may still be running.
  {
    const {sdk,calls}=stalling(),{spawnChild,children}=fakeClaudeChildren({exitsOnStdinEnd:false,exitsOnKill:false});
    const claude=resumedSession(sdk,spawnChild);await claude.start({providerSessionId:SOURCE});
    const prompting=claude.prompt([{type:"text",text:"Continue"}]).then(()=>null,error=>error);
    await until(()=>calls[0]?.log.length===1);
    t.mock.timers.tick(30_000);
    await until(()=>children[0].signals.length>0);
    t.mock.timers.tick(9_999);await tick();
    assert.equal(calls.length,1,"it has 10 seconds to exit");
    t.mock.timers.tick(1);
    assert.equal((await prompting)?.message,TIMED_OUT);
    assert.equal(calls.length,1,"no second Claude Code on the conversation");
    await claude.close();
  }
});

// The same for a Claude Code started through spawnProcess (another environment's), which the SDK starts through its spawn hook as it
// would its own. Each process started notes how the first one stood then, so a second one started beside a stalled one that still
// runs shows; and while the stalled one never exits, no second one starts.
const stallingFirstRegistration=()=>scriptedClaudeSdk({spawn:true,control:{setMcpServers:(servers,call)=>call.index===0?new Promise(()=>{}):{added:Object.keys(servers),removed:[],errors:{}}}});
function spawnedElsewhere(fake){
  const firstAtStart=[];
  return {firstAtStart,spawnProcess:({command,args,cwd,env,signal})=>{const first=fake.children[0];firstAtStart.push(first?{exitCode:first.exitCode,signalCode:first.signalCode}:null);return fake.spawnChild(command,args,{cwd,env,signal})}};
}
const resumedElsewhere=(sdk,spawnProcess)=>new ClaudeAgentSession({cwd:"/repo",sdk,spawnProcess,onUpdate:()=>{},mcpServers:{"Workspace tools":WORKSPACE}});
test("a stalled resumed conversation on a Claude Code started through spawnProcess opens again only once that process has exited, killed if it outlasts the close",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  // Ignores the close, but a kill ends it.
  const {sdk,calls}=stallingFirstRegistration(),fake=fakeClaudeChildren({exitsOnStdinEnd:false}),{firstAtStart,spawnProcess}=spawnedElsewhere(fake);
  const claude=resumedElsewhere(sdk,spawnProcess);await claude.start({providerSessionId:SOURCE});
  const prompting=claude.prompt([{type:"text",text:"Continue"}]);
  await until(()=>calls[0]?.log.length===1);
  t.mock.timers.tick(30_000);
  await until(()=>calls.length===2);
  assert.deepEqual(firstAtStart[1],{exitCode:null,signalCode:"SIGKILL"},"the next Claude Code started once the stalled one had exited, killed");
  assert.deepEqual(fake.children[0].signals,["SIGKILL"],"killed once the close did not end it");
  assert.equal((await prompting).stopReason,"end_turn");
  assert.deepEqual(calls.map(call=>call.options.resume),[SOURCE,SOURCE]);assert.deepEqual(calls.map(call=>call.inputs.length),[0,1]);
  await claude.close();
});
test("a stalled resumed conversation on a Claude Code started through spawnProcess that never exits is not opened again, and the prompt says what did not finish",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const {sdk,calls}=stallingFirstRegistration(),fake=fakeClaudeChildren({exitsOnStdinEnd:false,exitsOnKill:false}),{spawnProcess}=spawnedElsewhere(fake);
  const claude=resumedElsewhere(sdk,spawnProcess);await claude.start({providerSessionId:SOURCE});
  const prompting=claude.prompt([{type:"text",text:"Continue"}]).then(result=>result,error=>error);
  await until(()=>calls[0]?.log.length===1);
  t.mock.timers.tick(30_000);
  await until(()=>calls.length>1||fake.children[0].signals.length>0);
  assert.equal(calls.length,1,"no second Claude Code while the stalled one runs");
  assert.deepEqual([fake.children[0].exitCode,fake.children[0].signalCode],[null,null],"it still runs");
  t.mock.timers.tick(10_000);
  assert.equal((await prompting)?.message,TIMED_OUT);
  assert.equal(calls.length,1,"no second Claude Code on the conversation");
  await claude.close();
});

// Claude Code that Trebell starts on this machine runs hidden, its three streams piped, and the end of its stderr is kept: the SDK's
// error for a process it did not start itself has none, and a conversation Claude Code no longer has is told by it.
test("Claude Code started on this machine runs hidden, and a conversation it says it no longer has on stderr is a lost session",async()=>{
  // The real SDK starts it, writes to its stdin, reads its stdout and reports its exit: the CLI exits at once on a conversation it
  // cannot resume, saying so on stderr. A Claude home of the test's own: the SDK is not asked for transcripts on this machine.
  const {spawnChild:fakeSpawn,children}=fakeClaudeChildren({exitCode:1,stderr:`Error: No conversation found with session ID: ${SOURCE}\n`});
  const spawnChild=(command,args,options)=>{const child=fakeSpawn(command,args,options);setImmediate(()=>child.exit());return child};
  const claude=new ClaudeAgentSession({cwd:process.cwd(),command:process.execPath,env:{PATH:process.env.PATH||"",CLAUDE_CONFIG_DIR:join(tmpdir(),"trebell-claude-lost-session-fixture")},sdk:claudeAgentSdk,spawnChild,onUpdate:()=>{},capabilities:null});
  await claude.start({providerSessionId:SOURCE});
  const error=await claude.prompt([{type:"text",text:"Continue"}]).then(()=>null,failure=>failure);
  assert.equal(children.length,1);
  const {command,args,options}=children[0].started;
  assert.equal(command,process.execPath);assert.ok(args.includes(`--resume=${SOURCE}`),args.join(" "));
  assert.deepEqual([options.windowsHide,options.stdio],[true,["pipe","pipe","pipe"]],"hidden, its three streams piped");
  assert.ok(error instanceof HarnessSessionLostError,String(error?.message));
  assert.match(error.message,/^Claude Code could not resume this conversation: Claude Code process exited with code 1\. stderr: Error: No conversation found with session ID/);
  await claude.close();
});

// Stop pressed once that time is up, while the stalled process is still closing, finds no process and no turn of the prompt: the
// opening is marked, so no other Claude Code opens and the prompt, which never reached Claude Code, ends cancelled.
for(const resumed of [true,false])test(`Stop while a stalled MCP registration's process closes opens no other process and ends the prompt cancelled (${resumed?"a resumed":"a new"} conversation)`,async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  // The stalled process takes its time to exit: the SDK's return() waits on it.
  const stalling={control:{setMcpServers:(servers,call)=>call.index===0?new Promise(()=>{}):{added:Object.keys(servers),removed:[],errors:{}},return:call=>call.index===0?new Promise(()=>{}):undefined}};
  {
    const {sdk:base,calls}=scriptedClaudeSdk(stalling);
    const sdk={...base,...(resumed?{getSessionInfo:async()=>({sessionId:SOURCE})}:{})};
    const claude=new ClaudeAgentSession({cwd:"/repo",sdk,onUpdate:()=>{},mcpServers:{"Workspace tools":WORKSPACE}});
    await claude.start(resumed?{providerSessionId:SOURCE}:{});
    const prompting=claude.prompt([{type:"text",text:"Continue"}]).then(result=>result,error=>error);
    await until(()=>calls[0]?.log.length===1);
    t.mock.timers.tick(30_000);
    await until(()=>calls[0].closed);
    await claude.cancel();
    t.mock.timers.tick(5_000);
    const outcome=await prompting;
    assert.equal(outcome?.stopReason,"cancelled",`${resumed?"resumed":"new"}: ${outcome?.message||""}`);
    assert.equal(calls.length,1,`${resumed?"resumed":"new"}: no other Claude Code opened after Stop`);
    assert.equal(calls[0].inputs.length,0,"the prompt never reached Claude Code");
    // So no transcript holds it: the turn names no message an Edit from here could resume at, nor one that says the thread has turns.
    assert.deepEqual([outcome.providerMessageId??null,outcome.userMessageId??null],[null,null],`${resumed?"resumed":"new"}: no ids of a message Claude Code never got`);
    await claude.close();
  }
});

test("Claude Code that exits while it registers the servers ends the prompt as it would have, a conversation it lost as a lost session",async()=>{
  const lost=new Error(`Claude Code process exited with code 1. stderr: No conversation found with session ID: ${SOURCE}`);
  const {sdk:base}=scriptedClaudeSdk({control:{setMcpServers:(servers,call)=>{call.end(lost);return new Promise(()=>{})}}});
  const claude=new ClaudeAgentSession({cwd:"/repo",sdk:{...base,getSessionInfo:async()=>({sessionId:SOURCE})},onUpdate:()=>{},mcpServers:{"Workspace tools":WORKSPACE}});
  await claude.start({providerSessionId:SOURCE});
  await assert.rejects(claude.prompt([{type:"text",text:"Continue"}]),error=>error instanceof HarnessSessionLostError&&error.sessionId===SOURCE);
  await claude.close();
  // Stop while the servers register ends the prompt cancelled.
  const {sdk:slow,calls}=scriptedClaudeSdk({control:{setMcpServers:()=>new Promise(()=>{})}});
  const stopped=new ClaudeAgentSession({cwd:"/repo",sdk:slow,onUpdate:()=>{},mcpServers:{"Workspace tools":WORKSPACE}});
  await stopped.start();
  const prompting=stopped.prompt([{type:"text",text:"hi"}]);
  await until(()=>calls[0]?.log.length===1);
  await stopped.cancel();
  const outcome=await prompting;
  assert.equal(outcome.stopReason,"cancelled");
  assert.equal(calls[0].inputs.length,0);
  assert.deepEqual([outcome.providerMessageId??null,outcome.userMessageId??null],[null,null],"no ids of a message Claude Code never got");
  await stopped.close();
});

// Claude Code connects the MCP servers it loads from the person's own settings in the background unless MCP_CONNECTION_NONBLOCKING is
// false: a resumed conversation's first request could go out before they connected, and Claude Code then told the model they had
// disconnected. A query that resumes a conversation waits for them; a new one, which has no earlier tools to lose, does not.
test("a query that resumes a conversation waits for Claude Code's own MCP servers, unless the person set that themselves, and a new one does not",async()=>{
  const waits=call=>[call.options.resume??null,call.options.env.MCP_CONNECTION_NONBLOCKING];
  // A new conversation: its first query creates it, and the next process of it resumes it.
  {
    const {sdk,calls}=scriptedClaudeSdk(),claude=new ClaudeAgentSession({cwd:"/repo",env:{PATH:"/usr/bin"},sdk,onUpdate:()=>{}});
    await claude.start();await claude.prompt([{type:"text",text:"one"}]);
    claude.setPermissionMode("auto");await claude.prompt([{type:"text",text:"two"}]);
    assert.deepEqual(calls.map(waits),[[null,undefined],[claude.sessionId,"0"]]);
    await claude.close();
  }
  // A conversation resumed after a restart, and a fork of another thread's.
  {
    const {sdk:base,calls}=scriptedClaudeSdk(),claude=new ClaudeAgentSession({cwd:"/repo",env:{PATH:"/usr/bin"},sdk:{...base,getSessionInfo:async()=>({sessionId:SOURCE})},onUpdate:()=>{}});
    await claude.start({providerSessionId:SOURCE});await claude.prompt([{type:"text",text:"Continue"}]);
    assert.deepEqual(calls.map(waits),[[SOURCE,"0"]]);
    await claude.close();
    const {sdk,calls:forked}=scriptedClaudeSdk(),fork=new ClaudeAgentSession({cwd:"/repo",env:{PATH:"/usr/bin"},sdk,forkFromSessionId:SOURCE,onUpdate:()=>{}});
    await fork.start();await fork.prompt([{type:"text",text:"Go on from there"}]);
    assert.deepEqual([forked[0].options.forkSession,...waits(forked[0])],[true,SOURCE,"0"]);
    await fork.close();
  }
  // The person's own setting stays as they set it, whatever the case of its name.
  {
    const {sdk:base,calls}=scriptedClaudeSdk(),claude=new ClaudeAgentSession({cwd:"/repo",env:{PATH:"/usr/bin",mcp_connection_nonblocking:"true"},sdk:{...base,getSessionInfo:async()=>({sessionId:SOURCE})},onUpdate:()=>{}});
    await claude.start({providerSessionId:SOURCE});await claude.prompt([{type:"text",text:"Continue"}]);
    assert.deepEqual([calls[0].options.env.MCP_CONNECTION_NONBLOCKING,calls[0].options.env.mcp_connection_nonblocking],[undefined,"true"]);
    await claude.close();
  }
});

test("a new conversation whose MCP registration stalls once opens again under an id of its own, and the prompt goes there",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const {sdk,calls}=scriptedClaudeSdk({control:{setMcpServers:(servers,call)=>call.index===0?new Promise(()=>{}):{added:Object.keys(servers),removed:[],errors:{}}}});
  const updates=[],claude=new ClaudeAgentSession({cwd:"/repo",sdk,onUpdate:({update})=>updates.push(update),mcpServers:{"Workspace tools":WORKSPACE}});
  await claude.start();
  const firstId=claude.sessionId,prompting=claude.prompt([{type:"text",text:"hi"}]);
  await until(()=>calls[0]?.log.length===1);
  t.mock.timers.tick(29_999);await tick();
  assert.equal(calls.length,1,"Claude Code has 30 s to answer for one server");
  t.mock.timers.tick(1);
  const result=await prompting;
  assert.equal(result.stopReason,"end_turn");
  assert.deepEqual(calls.map(call=>call.inputs.length),[0,1],"the stalled process never took the prompt");
  assert.deepEqual(calls.map(call=>call.options.sessionId),[firstId,claude.sessionId]);assert.notEqual(claude.sessionId,firstId);
  assert.deepEqual(updates.filter(update=>update.sessionUpdate==="claude_session_renewed").map(update=>update.sessionId),[claude.sessionId],"the thread is told the id it goes by");
  // A fork does not: its id is the one its source's copy is made under.
  const {sdk:stalling,calls:forked}=scriptedClaudeSdk({control:{setMcpServers:()=>new Promise(()=>{})}});
  const fork=new ClaudeAgentSession({cwd:"/repo",sdk:stalling,forkFromSessionId:SOURCE,onUpdate:()=>{},mcpServers:{"Workspace tools":WORKSPACE}});
  await fork.start();
  const failing=fork.prompt([{type:"text",text:"Go on"}]).then(()=>null,error=>error);
  await until(()=>forked[0]?.log.length===1);
  t.mock.timers.tick(30_000);
  assert.equal((await failing)?.message,TIMED_OUT);
  assert.equal(forked.length,1);
  await claude.close();await fork.close();
});

const notices=updates=>updates.filter(update=>String(update.toolCallId).startsWith("harness-notice:")).map(update=>update.title);
const down=(name,why="")=>`The MCP server "${name}" did not start${why&&": "+why}. Its tools are not available in this thread.`,SLOW="it took longer than 15 seconds. MCP_TIMEOUT in the profile's environment variables gives a slow server longer";
test("WIRE-CLAUDE-01: a server that does not start holds a turn up for 15 seconds at most, or as long as the person set, and the thread says once which it goes on without and why, never with a secret Claude Code's words repeat",async()=>{
  const errors={jira:"MCP server \"jira\" connection timed out after 15000ms",docs:`401 for https://docs.example (Authorization: Bearer ${TOKEN})`},{sdk,calls}=scriptedClaudeSdk({control:{setMcpServers:servers=>({added:Object.keys(servers),removed:[],errors})}}),updates=[];
  const claude=new ClaudeAgentSession({cwd:"/repo",env:{PATH:"x"},sdk,onUpdate:({update})=>updates.push(update),mcpServers:{jira:WORKSPACE,docs:{type:"http",url:"https://docs.example"},ok:WORKSPACE}});
  await claude.start();await claude.prompt([{type:"text",text:"hi"}]);assert.equal(calls[0].options.env.MCP_TIMEOUT,"15000");
  assert.deepEqual([notices(updates)[0],notices(updates).length],[down("jira",SLOW),2]);assert.match(notices(updates)[1],/^The MCP server "docs" did not start: 401 for https:\/\/docs\.example/);assert.equal(JSON.stringify(updates).includes(TOKEN),false,"what is set for a server is said nowhere");
  // Another process says it only when it is something else.
  claude.setPermissionMode("auto");await claude.prompt([{type:"text",text:"on"}]);assert.deepEqual([calls.length,notices(updates).length],[2,2]);errors.docs="connection refused";claude.setPermissionMode("supervised");await claude.prompt([{type:"text",text:"on"}]);
  assert.deepEqual(notices(updates).slice(2),[down("docs","connection refused")]);await claude.close();
  // One of the person's own settings, which Claude Code starts itself and lists with each turn.
  const list=[{name:"notes",status:"failed"},{name:"wiki",status:"pending"},{name:"mail",status:"needs-auth"}],mine=scriptedClaudeSdk({init:()=>({mcp_servers:list})}),heard=[],plain=new ClaudeAgentSession({cwd:"/repo",sdk:mine.sdk,onUpdate:({update})=>heard.push(update)});
  await plain.start();await plain.prompt([{type:"text",text:"hi"}]);await until(()=>notices(heard).length===2);assert.deepEqual(notices(heard),[down("notes"),down("mail","it needs you to sign in to it")]);await plain.close();
  for(const name of ["MCP_TIMEOUT",...(process.platform==="win32"?["mcp_timeout"]:[])]){const other=scriptedClaudeSdk(),slow=new ClaudeAgentSession({cwd:"/repo",env:{[name]:"60000"},sdk:other.sdk,onUpdate:()=>{},mcpServers:{jira:WORKSPACE}});await slow.start();await slow.prompt([{type:"text",text:"hi"}]);assert.deepEqual(Object.entries(other.calls[0].options.env).filter(([key])=>/^mcp_timeout$/i.test(key)),[[name,"60000"]]);await slow.close()}
});

test("WIRE-CLAUDE-01: the turn names the servers that are still starting after a second, and one whose start never ends goes on without the person's servers and says which",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const {sdk,calls}=scriptedClaudeSdk({control:{setMcpServers:(servers,call)=>call.index===0?new Promise(()=>{}):{added:Object.keys(servers),removed:[],errors:{}}}}),updates=[],starting=()=>updates.filter(update=>update.sessionUpdate==="startup"&&update.servers).map(update=>update.servers);
  const many=Object.fromEntries(["a","b","c","d"].map(name=>[name,WORKSPACE])),claude=new ClaudeAgentSession({cwd:"/repo",sdk,onUpdate:({update})=>updates.push(update),mcpServers:{trebell_repository:await repositoryMcp(),...many}});await claude.start();
  const prompting=claude.prompt([{type:"text",text:"hi"}]);await until(()=>calls[0]?.log.length===1);t.mock.timers.tick(999);await tick();assert.deepEqual(starting(),[]);t.mock.timers.tick(1);await tick();assert.deepEqual(starting(),[["a","b","c","d"]]);
  // Four local servers are two rounds of starts.
  t.mock.timers.tick(43_999);await tick();assert.equal(calls.length,1);t.mock.timers.tick(1);assert.equal((await prompting).stopReason,"end_turn");
  assert.deepEqual([calls.length,Object.keys(calls[1].log[0][1]),calls[1].inputs.length,starting().at(-1)],[2,["trebell_repository"],1,[]]);assert.deepEqual(notices(updates),["a","b","c","d"].map(name=>down(name,SLOW)));await claude.close();
});
