// The pictures of each harness's tools on the real relay (docs/ui-spec/15-wire.md WIRE-PICTURE-01): the item names them, the thread keeps
// them, and no window gets them as text.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { harnessWorld } from "./fixtures/harness-world.mjs";
import { nextHello, openWindow } from "./fixtures/next-window.mjs";
import { claudeResult } from "./fixtures/scripted-claude-sdk.mjs";
import { attachAgentRelay } from "../src/agent-relay.mjs";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { ContextEngine } from "../src/context-engine.mjs";
import { createPictureStore } from "../src/tool-pictures.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";

const PNG="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",WHERE=`data:image/png;base64,${PNG}`;
const kept=(store,threadId,id)=>createPictureStore(dirname(store.path)).file(threadId,id)?.file;

const update=value=>({update:value}),say=text=>update({sessionUpdate:"agent_message_chunk",content:{type:"text",text}});
const HARNESSES={
  "Claude Code":["claude",{turn:async({message,emit})=>{
    emit({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-1",content:[{type:"tool_use",id:"shot",name:"Read",input:{file_path:"shot.png"}}]}});
    emit({type:"user",parent_tool_use_id:null,message:{role:"user",content:[{type:"tool_result",tool_use_id:"shot",content:[{type:"image",source:{type:"base64",media_type:"image/png",data:PNG}}]}]}});emit(claudeResult(message));
  }}],
  "OpenCode 1.x":["opencode",{onPrompt:async({part})=>{part({type:"tool",tool:"browser_screenshot",callID:"shot",state:{status:"completed",input:{},output:"Taken.",title:"Screenshot",metadata:{},attachments:[{id:"f",type:"file",mime:"image/png",url:WHERE}],time:{start:1,end:2}}});await new Promise(resolve=>setTimeout(resolve,60));return "Done."}}],
  "OpenCode 2":["opencode",{version:2,onPrompt:async({sessionID,emit,reply})=>{
    emit({type:"session.tool.input.started",data:{sessionID,id:"shot",name:"browser_screenshot"}});emit({type:"session.tool.called",data:{sessionID,id:"shot",input:{}}});
    emit({type:"session.tool.success",data:{sessionID,id:"shot",content:[{type:"text",text:"Taken."},{type:"file",uri:WHERE,mime:"image/png",name:"shot.png"}],executed:true}});
    emit({type:"session.text.delta",data:{sessionID,assistantMessageID:"msg_a1",ordinal:0,delta:"Done."}});reply("Done.","msg_a1");emit({type:"session.execution.succeeded",data:{sessionID}});
  }}],
  Cursor:["cursor",{prompts:[{steps:[update({sessionUpdate:"tool_call",toolCallId:"shot",title:"Take a screenshot",kind:"other",status:"in_progress"}),update({sessionUpdate:"tool_call_update",toolCallId:"shot",status:"completed",content:[{type:"content",content:{type:"image",data:PNG,mimeType:"image/png"}}]}),say("Done.")]}]}],
};
for(const [name,[kind,script]] of Object.entries(HARNESSES))test(`WIRE-PICTURE-01 a: a picture a tool of ${name}'s answered with is a file of its thread, named by the call, live and as the thread is read`,async t=>{
  const w=await harnessWorld(t,kind,script),window=await w.open(),{threadId,turnId}=await w.send(window,w.draft("m-1",w.project)),turn=await w.ended(window,turnId);
  const call=turn.items.find(item=>item.pictures);assert.equal(call?.pictures.length,1,JSON.stringify(turn.items).slice(0,600));
  assert.deepEqual(readFileSync(kept(w.store,threadId,call.pictures[0].id)),Buffer.from(PNG,"base64"));
  const read=await window.request("thread/read",{threadId,includeTurns:true});assert.deepEqual(read.thread.turns[0].items.find(item=>item.id===call.id).pictures,call.pictures);
  for(const told of [window.frames,read])assert.equal(JSON.stringify(told).includes(PNG),false,"never as text");
  await window.request("thread/delete",{threadId});assert.equal(kept(w.store,threadId,call.pictures[0].id),undefined,"it goes with its thread");
});

test("WIRE-PICTURE-01 a: a picture Cursor made, which it tells of apart from the call that made it, is that call's",async t=>{
  const made={toolCallId:"draw",description:"A plan",filePath:"H:/work/plan.png"},call=(status,more={})=>update({sessionUpdate:status==="in_progress"?"tool_call":"tool_call_update",toolCallId:"draw",title:"Generate image",kind:"other",status,...more});
  for(const told of [{request:{method:"cursor/generate_image",params:made}},{notify:{method:"cursor/generate_image",params:made}}])for(const steps of [[call("in_progress"),told,call("completed")],[call("in_progress"),call("completed"),told]]){
    const w=await harnessWorld(t,"cursor",{prompts:[{steps:[...steps,say("Done.")]}]}),window=await w.open(),{turnId}=await w.send(window,w.draft("m-1",w.project)),turn=await w.ended(window,turnId);
    const item=turn.items.find(entry=>entry.id==="draw");assert.deepEqual([item.status,item.pictures],["completed",[{path:"H:/work/plan.png"}]],JSON.stringify(steps));
  }
});

test("WIRE-PICTURE-01 a: a picture that Trebell Native looked at is kept with its thread, and Native's own record of the call stays whole for the model",async t=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-native-picture-")),repo=join(root,"repo");await mkdir(repo);await writeFile(join(repo,"pixel.png"),Buffer.from(PNG,"base64"));
  const env={...process.env,TREBELL_HOME:join(root,"home")},state=new TrebellStateStore(env);state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",modelProvider:"agentrouter",activeEnvironmentId:null});
  const threadStore=new AgentThreadStore(env),usage={inputTokens:4,outputTokens:1,totalTokens:5};let calls=0;
  const nativeProviderTurn=async ({provider,model})=>({id:"n"+(++calls),provider,model,usage,...(calls===1?{text:"",toolCalls:[{id:"look",namespace:"trebell_workspace",name:"read_file",arguments:'{"path":"pixel.png","as_image":true}'}],finishReason:"tool_calls"}:{text:"One pixel.",toolCalls:[],finishReason:"stop"})});
  const server=createServer((_req,res)=>res.writeHead(404).end()),relay=attachAgentRelay(server,{runtimeManager:new AgentRuntimeManager({state,env}),threadStore,terminals:{},state,contextEngine:new ContextEngine(),nativeProviderTurn,version:"test"});
  server.listen(0,"127.0.0.1");await once(server,"listening");const window=await openWindow(`ws://127.0.0.1:${server.address().port}/api/agent/ws`,nextHello());
  t.after(async()=>{await window.close();await relay.close();await new Promise(resolve=>server.close(resolve));threadStore.close();state.close();await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:100})});
  const {thread}=await window.request("thread/start",{model:"model-a",modelProvider:"agentrouter",cwd:repo,projectless:false,permissionProfile:"auto",dynamicTools:[]});
  const {turn}=await window.request("turn/start",{threadId:thread.id,model:"model-a",modelProvider:"agentrouter",permissionProfile:"auto",input:[{type:"text",text:"Look at pixel.png"}]});
  const ended=(await window.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.id===turn.id)).params.turn,call=ended.items.find(item=>item.tool==="read_file");
  assert.equal(call?.pictures?.length,1,JSON.stringify(ended.items).slice(0,1500));assert.ok(existsSync(kept(threadStore,thread.id,call.pictures[0].id)));assert.equal(JSON.stringify(call).includes(PNG),false);
  assert.ok(JSON.stringify(threadStore.get(thread.id).turns[0].items).includes(PNG),"what a later start of the thread gives the model");
});
