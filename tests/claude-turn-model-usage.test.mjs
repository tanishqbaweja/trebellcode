// A Claude Code turn's tokens on the Usage page are what Claude Code ran for it, by model. Its result's own usage counts only the main
// loop's last part, so a turn's subagents (on Haiku, say), its compaction, Claude Code's other calls and the part a steer cut off were
// left out, and every turn was one record under one model. Claude Code's per-model totals (modelUsage) count all of them, from its
// process's start: what each model's totals grew by since the result before is the turn's use of it, recorded one row a model.
// A scripted SDK stands in for Claude Code: nothing is started or signed in.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket } from "ws";
import { attachAgentRelay } from "../src/agent-relay.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { ClaudeAgentSession, claudeTurnUsageRows } from "../src/claude-agent-session.mjs";
import { claudeResult, scriptedClaudeSdk } from "./fixtures/scripted-claude-sdk.mjs";

const OPUS="claude-opus-5-5",HAIKU="claude-haiku-5-5";
// One model's running totals in a result's modelUsage.
const totals=(input,output,cost,{cached=0,written=0}={})=>({inputTokens:input,outputTokens:output,cacheReadInputTokens:cached,cacheCreationInputTokens:written,webSearchRequests:0,costUSD:cost,contextWindow:200000,maxOutputTokens:32000});
const grew=(input,output,cost,{cached=0,written=0}={})=>({inputTokens:input,cacheCreationInputTokens:written,cacheReadInputTokens:cached,outputTokens:output,costUSD:cost});
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const close=(a,b)=>Math.abs(a-b)<1e-9;
// The message of the turn a message is steered into, which the part a steer cut off answers.
const REFACTOR="aaaaaaaa-0000-4000-8000-000000000002";

test("a turn's use of each model is what Claude Code's totals grew by: its subagents' model too, the part a steer cut off, and from zero in a new process",async()=>{
  let steered=null;
  const {sdk}=scriptedClaudeSdk({turn:async({message,index,emit,call})=>{
    // The next process (a changed setting started Claude Code again) counts from zero.
    if(call.index===1)return emit(claudeResult(message,{total_cost_usd:0.004,usage:{input_tokens:80,output_tokens:8},modelUsage:{[OPUS]:totals(80,8,0.004)}}));
    // A turn whose subagent ran on Haiku: the main loop's own usage counts Opus alone.
    if(index===0)return emit(claudeResult(message,{total_cost_usd:0.052,usage:{input_tokens:1000,output_tokens:100},modelUsage:{[OPUS]:totals(1000,100,0.05),[HAIKU]:totals(400,40,0.002)}}));
    // A turn a message is steered into: its first part ends cut off, and the part that takes the message up ends the turn.
    if(index===1)return new Promise(resolve=>{steered=resolve});
    if(index===2){
      steered();
      emit(claudeResult({uuid:REFACTOR},{subtype:"error_during_execution",is_error:true,terminal_reason:"aborted_tools",errors:["Interrupted"],total_cost_usd:0.06,usage:{input_tokens:300,output_tokens:20},modelUsage:{[OPUS]:totals(1300,120,0.06),[HAIKU]:totals(400,40,0.002)}}));
      return emit(claudeResult(message,{total_cost_usd:0.07,usage:{input_tokens:200,output_tokens:30},modelUsage:{[OPUS]:totals(1500,150,0.068),[HAIKU]:totals(400,40,0.002)}}));
    }
  }});
  const claude=new ClaudeAgentSession({cwd:"/repo",sdk,onUpdate:()=>{}});
  await claude.start();
  const first=await claude.prompt([{type:"text",text:"Summarize the packages"}]);
  assert.deepEqual(first.usageByModel,{[OPUS]:grew(1000,100,0.05),[HAIKU]:grew(400,40,0.002)},"the subagent's Haiku use as well");
  const second=claude.prompt([{type:"text",text:"Refactor the parser"}],{messageId:REFACTOR});
  for(let round=0;round<50&&!steered;round++)await tick();
  await claude.steer([{type:"text",text:"Keep the old names"}]);
  const both=await second;
  assert.equal(both.usageByModel[OPUS].inputTokens,500,"both parts of the steered turn: 300 and 200");
  assert.equal(both.usageByModel[OPUS].outputTokens,50);
  assert.ok(close(both.usageByModel[OPUS].costUSD,0.018));
  assert.equal(both.usageByModel[HAIKU],undefined,"a model that did not grow is no use of the turn's");
  claude.setPermissionMode("auto");
  const fresh=await claude.prompt([{type:"text",text:"Thanks"}]);
  assert.deepEqual(fresh.usageByModel,{[OPUS]:grew(80,8,0.004)},"a new process's totals start at zero");
  await claude.close();
});

test("a turn that failed carries its use of each model, which the relay records it by",async()=>{
  const {sdk}=scriptedClaudeSdk({turn:({message,emit})=>emit(claudeResult(message,{is_error:true,terminal_reason:"api_error",api_error_status:529,result:"API Error: 529 Overloaded",total_cost_usd:0.03,usage:{input_tokens:0,output_tokens:0},modelUsage:{[HAIKU]:totals(150000,900,0.03)}}))});
  const claude=new ClaudeAgentSession({cwd:"/repo",sdk,onUpdate:()=>{}});
  await claude.start();
  const failure=await claude.prompt([{type:"text",text:"Go on"}]).then(()=>null,error=>error);
  assert.match(failure.message,/529/);
  assert.deepEqual(failure.usageByModel,{[HAIKU]:grew(150000,900,0.03)},"Claude's compaction before the request that failed");
  await claude.close();
});

test("a turn's records go one a model, the one it used most first, and keep the turn's whole cost",()=>{
  const rows=claudeTurnUsageRows({[HAIKU]:grew(400,40,0.002,{cached:600}),[OPUS]:grew(1000,100,0.05,{written:200}),"claude-sonnet-5-5":grew(0,0,0)},0.055);
  assert.deepEqual(rows.map(row=>row.model),[OPUS,HAIKU],"by cost, and a model that used nothing has none");
  assert.deepEqual(rows[1].usage,{totalTokens:1040,inputTokens:400,cachedInputTokens:600,cacheWriteInputTokens:0,outputTokens:40,reasoningOutputTokens:0});
  assert.equal(rows[0].usage.totalTokens,1300);
  assert.ok(close(rows[0].cost.amount,0.053),"what the models' own costs leave of the turn's goes on the first record");
  assert.ok(close(rows[1].cost.amount,0.002));assert.equal(rows[1].cost.currency,"USD");
  assert.deepEqual(claudeTurnUsageRows(undefined,0.01),[]);assert.deepEqual(claudeTurnUsageRows({},0.01),[]);
  // Tokens decide between models that cost nothing.
  assert.deepEqual(claudeTurnUsageRows({a:grew(10,1,0),b:grew(90,9,0)},null).map(row=>row.model),["b","a"]);
});

test("the relay records a Claude Code turn once a model, under the turn's own record the model it used most",{timeout:60000},async t=>{
  const records=[],root=await mkdtemp(join(tmpdir(),"trebell-claude-model-usage-"));
  const {sdk}=scriptedClaudeSdk({turn:({message,emit})=>emit(claudeResult(message,{total_cost_usd:0.052,usage:{input_tokens:1000,output_tokens:100},modelUsage:{[OPUS]:totals(1000,100,0.05),[HAIKU]:totals(400,40,0.002)}}))});
  const instance={id:"claude-default",kind:"claude",displayName:"Claude Code",enabled:true};
  const runtimeManager={
    instances:()=>[{...instance}],activeInstance:()=>({...instance}),activeRuntime:()=>"claude",compatibleInstanceIds:()=>[instance.id],
    probe:async()=>({id:instance.id,name:"Claude Code",available:true,authenticated:true,version:"fixture"}),
    runtimeCwd:cwd=>cwd,processSpawner:()=>null,remoteIo:()=>null,childEnv:()=>({...process.env}),executable:()=>"claude",
  };
  const threadStore=new AgentThreadStore({...process.env,TREBELL_HOME:join(root,"home")});
  const state={settings:()=>({activeEnvironmentId:null}),threadMeta:()=>({}),updateThreadMeta:(_id,patch)=>patch,recordUsage:record=>records.push(record)};
  const server=createServer((_req,res)=>{res.writeHead(404);res.end()});
  const relay=attachAgentRelay(server,{runtimeManager,threadStore,state,terminals:{},version:"test",claudeSdk:sdk});
  await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
  const ws=new WebSocket(`ws://127.0.0.1:${server.address().port}/api/agent/ws`);await new Promise((resolve,reject)=>{ws.once("open",resolve);ws.once("error",reject)});
  t.after(async()=>{try{ws.close()}catch{}await relay.close();await new Promise(resolve=>server.close(()=>resolve()));threadStore.close?.();await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100})});
  let id=0;const seen=[];ws.on("message",raw=>seen.push(JSON.parse(String(raw))));
  const rpc=(method,params={})=>{const requestId=++id;ws.send(JSON.stringify({id:requestId,method,params}));return requestId};
  const thread=threadStore.create({runtime:"claude",cwd:root,providerSessionId:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",model:"opus",providerMeta:{runtimeInstanceId:instance.id,permissionProfile:"supervised"}});
  threadStore.update(thread.id,{runtimeInstanceId:instance.id});
  rpc("turn/start",{threadId:thread.id,input:[{type:"text",text:"Summarize the packages"}]});
  for(let round=0;round<400&&!seen.some(message=>message.method==="turn/completed");round++)await new Promise(resolve=>setTimeout(resolve,25));
  const completed=seen.find(message=>message.method==="turn/completed");
  assert.equal(completed?.params.turn.status,"completed");
  for(let round=0;round<40&&records.length<2;round++)await tick();
  assert.deepEqual(records.map(record=>[record.id??null,record.model,record.usage.totalTokens]),[[null,OPUS,1100],[`claude:${thread.id}:${completed.params.turn.id}:${HAIKU}`,HAIKU,440]],"the turn's own record for Opus, one more for the subagent's Haiku");
  assert.ok(records.every(record=>record.turnId===completed.params.turn.id&&record.threadId===thread.id&&record.runtime==="claude"));
  assert.ok(close(records[0].cost.amount,0.05)&&close(records[1].cost.amount,0.002),"each with its own cost, the turn's whole between them");
});
