// What a harness does before its first word (WIRE-SUBMIT-02, WIRE-PHASE-01): each real step of its start as it begins, the MCP servers it
// says are still starting, and one that did not start, which the thread names once with the harness's reason (CONV-NOTICE-01).
import test from "node:test";
import assert from "node:assert/strict";
import { NativeAgentSession } from "../src/native-agent-session.mjs";
import { harnessWorld } from "./fixtures/harness-world.mjs";
import { submissionEnd, submissionFrames } from "./fixtures/next-window.mjs";
import { claudeResult } from "./fixtures/scripted-claude-sdk.mjs";

const DOWN='The MCP server "docs" did not start: spawn ENOENT. Its tools are not available in this thread.',SIGN_IN='The MCP server "tickets" did not start: it needs you to sign in to it. Its tools are not available in this thread.';
const notices=world=>world.store.get(world.threadId).turns.map(turn=>turn.items.filter(item=>String(item.id).startsWith("harness-notice:")).map(item=>item.tool??item.title));
// A turn of OpenCode 2's, which goes on for a moment after its prompt.
const answered=async({sessionID,emit,reply})=>{
  await new Promise(resolve=>setTimeout(resolve,100));emit({type:"session.text.delta",data:{sessionID,assistantMessageID:"msg_a1",ordinal:0,delta:"Checked."}});reply("Checked.","msg_a1");emit({type:"session.execution.succeeded",data:{sessionID}});
};
async function twoTurns(t,kind,script){
  const world=await harnessWorld(t,kind,script),window=await world.open(),turns=[];
  for(const id of ["one","two"]){
    const {submissionId}=await window.request("trebell/turn/submit",world.draft(id,world.threadId?{threadId:world.threadId}:world.project,{startupProgress:true}));
    const end=(await submissionEnd(window,submissionId)).params;world.threadId=end.threadId;
    turns.push({id:end.turnId,turn:await world.ended(window,end.turnId),starts:submissionFrames(window,submissionId).flatMap(frame=>frame.params.detail?.startup??[]),
      phases:window.frames.filter(frame=>frame.method==="trebell/turn/phase"&&frame.params.turnId===end.turnId).map(frame=>frame.params.phase)});
  }
  return {world,turns};
}

for(const [name,kind,script,starts] of [["OpenCode 1","opencode",{},["check","initialize","create"]],["OpenCode 2","opencode",{version:2,onPrompt:answered},["check","launch","initialize","create"]],["Muse Code","muse",{},["check","launch","initialize","create"]]])
  test(`WIRE-SUBMIT-02: ${name} names each step of its start to the sender, once, and a session that runs none`,{timeout:90_000},async t=>{
    const {turns}=await twoTurns(t,kind,script);assert.deepEqual(turns.map(turn=>turn.starts),[starts,[]]);assert.deepEqual(turns.map(({turn})=>turn.status),["completed","completed"]);
  });

test("WIRE-PHASE-01, CONV-LIVE-02: Claude Code, which starts with its first message, names the steps of its start and the MCP servers it still starts in that turn, and a turn after it neither",{timeout:60_000},async t=>{
  let turn=0;const {turns}=await twoTurns(t,"claude",{init:()=>({mcp_servers:[{name:"docs",status:"pending"},{name:"files",status:"connected"}]}),control:{mcpServerStatus:()=>[{name:"docs",status:"connected"}]},
    turn:async({message,emit})=>{if(turn++===0)await new Promise(resolve=>setTimeout(resolve,50));emit({type:"assistant",uuid:`a-${turn}`,parent_tool_use_id:null,message:{id:`m-${turn}`,model:"claude-test",content:[{type:"text",text:"Done."}]}});await new Promise(resolve=>setTimeout(resolve,50));emit(claudeResult(message))}});
  const said=turns[0].phases.map(({kind,startup=null,servers=null})=>[kind,startup,servers]);
  assert.deepEqual(said.filter(([,startup])=>startup).map(([,startup])=>startup),["launch","create"]);assert.deepEqual(said.find(([,,servers])=>servers),["working",null,["docs"]]);assert.deepEqual(said.at(-1),["working",null,null]);
  assert.deepEqual(turns[1].phases.filter(phase=>phase.startup||phase.servers),[]);assert.deepEqual(turns[1].starts,[]);
});

const listed={docs:{status:"failed",error:"spawn ENOENT"},tickets:{status:"needs_auth"},files:{status:"connected"}};
for(const [name,kind,script] of [
  ["Claude Code","claude",{init:()=>({mcp_servers:[{name:"docs",status:"failed"},{name:"tickets",status:"needs-auth"},{name:"files",status:"connected"}]}),control:{mcpServerStatus:()=>[{name:"docs",status:"failed",error:"spawn ENOENT"},{name:"tickets",status:"needs-auth"},{name:"files",status:"connected"}]},turn:async({message,emit})=>{await new Promise(resolve=>setTimeout(resolve,100));emit(claudeResult(message))}}],
  ["OpenCode 1","opencode",{server:{routes:{"GET /mcp":({json})=>json(200,listed)}},onPrompt:async()=>{await new Promise(resolve=>setTimeout(resolve,100));return "Checked."}}],
  ["OpenCode 2","opencode",{version:2,onPrompt:answered,server:{routes:{"GET /api/mcp":({send})=>send(200,{location:{},data:Object.entries(listed).map(([server,status])=>({name:server,status}))})}}}],
])test(`CONV-NOTICE-01, LEDGER-CONV-62: a ${name} thread says once which MCP server did not start and why, and which needs a sign-in`,{timeout:90_000},async t=>{
  const {world}=await twoTurns(t,kind,script);assert.deepEqual(notices(world),[[DOWN,SIGN_IN],[]]);
});

test("CONV-NOTICE-01: Trebell Native says once which MCP server it could not start and why, and its model hears nothing of it",async()=>{
  const updates=[],asked=[];let failures=[{serverId:"d",serverName:"docs",error:"spawn ENOENT"}];
  const session=new NativeAgentSession({model:"gpt-test",provider:"agentrouter",executeTool:async()=>({success:true}),onUpdate:({update})=>updates.push(update),mcpFailures:()=>failures,
    providerTurn:async request=>{asked.push(JSON.stringify(request.messages));return {id:"r",provider:"agentrouter",model:"gpt-test",text:"Hi.",toolCalls:[],usage:{inputTokens:4,outputTokens:2,totalTokens:6}}}});
  const told=()=>updates.splice(0).filter(update=>update.sessionUpdate==="tool_call").map(update=>[update.title,update.rawOutput.level]);
  await session.prompt([{type:"text",text:"hello"}]);assert.deepEqual(told(),[[DOWN,"warning"]]);await session.prompt([{type:"text",text:"again"}]);assert.deepEqual(told(),[]);
  failures=[{serverId:"d",serverName:"docs",error:"exited with code 1"}];await session.prompt([{type:"text",text:"and again"}]);assert.deepEqual(told().map(([words])=>words),[DOWN.replace("spawn ENOENT","exited with code 1")]);
  assert.doesNotMatch(asked.join(""),/ENOENT|did not start/);await session.close();
});
