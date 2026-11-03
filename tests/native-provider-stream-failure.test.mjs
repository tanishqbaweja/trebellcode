import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket } from "ws";
import { attachAgentRelay, nativeProviderBusyWaitMessage } from "../src/agent-relay.mjs";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { ContextEngine } from "../src/context-engine.mjs";
import { nativeProviderServerFailure } from "../src/native-agent-loop.mjs";
import { plainProviderFailure } from "../src/provider-failure-words.mjs";
import { ProviderManager } from "../src/provider-manager.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";

// A provider that fails inside a stream it had begun (an error event after its 200) reports no HTTP status, only the error's type:
// Anthropic's overloaded_error is its 529 in a stream, and api_error its 500. A Native turn that such a failure ends says so in the
// words the same failure gets with a status, and the retry rows before it and the words it ends with say the same thing.
const sse=events=>events.map(event=>`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join("");
const anthropicFailing=error=>sse([{type:"message_start",message:{id:"msg_fixture",type:"message",role:"assistant",model:"claude-haiku-5-5",content:[],usage:{input_tokens:10,output_tokens:1}}},{type:"error",error}]);
function anthropicManager(root,error){
  return new ProviderManager({env:{TREBELL_HOME:root,ANTHROPIC_API_KEY:"anthropic-fixture-key"},fetchFn:async url=>String(url).endsWith("/messages")?new Response(anthropicFailing(error),{status:200,headers:{"content-type":"text/event-stream"}}):Response.json({data:[]})});
}

test("the words a Native turn ends with agree with its retry rows, for a status and for a failure inside the provider's stream",()=>{
  const anthropic={provider:"Anthropic API"};
  // A failure inside the stream, by its type.
  assert.equal(plainProviderFailure("Overloaded",{...anthropic,code:"overloaded_error",serverFailure:true}),"Anthropic API is overloaded right now: Overloaded. Try again in a few minutes.");
  assert.equal(plainProviderFailure("Internal server error",{...anthropic,code:"api_error",serverFailure:true}),"Anthropic API answered with a server error: Internal server error. Try again in a few minutes.");
  assert.equal(plainProviderFailure("Number of requests has exceeded your rate limit",{...anthropic,code:"rate_limit_error"}),"Anthropic API is limiting requests right now: Number of requests has exceeded your rate limit. Try again in a minute.");
  assert.equal(plainProviderFailure("The server is shutting down.",{provider:"Meta Model API",code:"server_shutting_down",serverFailure:true}),"Meta Model API answered with a server error: The server is shutting down. Try again in a few minutes.");
  // A stream failure of the provider's own servers whose type is not known by name is said by its mark.
  assert.equal(plainProviderFailure("Meta Model API Responses stream failed.",{provider:"Meta Model API",code:"meta_stream_error",serverFailure:true}),"Meta Model API answered with a server error: Meta Model API Responses stream failed. Try again in a few minutes.");
  // Any other failure keeps its own words: a refusal inside the stream, or one with no provider named.
  assert.equal(plainProviderFailure("The request was blocked by the content policy.",{provider:"Meta Model API",code:"content_policy_violation"}),"The request was blocked by the content policy.");
  assert.equal(plainProviderFailure("Overloaded",{code:"overloaded_error"}),"Overloaded");
  assert.equal(plainProviderFailure("Overloaded"),"Overloaded");
  // The same failure with a status: the provider answered with a server error, so it is not said that it cannot be reached.
  assert.equal(plainProviderFailure('Anthropic API HTTP 500: {"type":"error","error":{"type":"api_error","message":"Internal server error"}}'),"Anthropic API answered with a server error (HTTP 500): Internal server error. Try again in a few minutes.");
  assert.equal(plainProviderFailure('Anthropic API HTTP 529: {"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}'),"Anthropic API is overloaded right now (HTTP 529): Overloaded. Try again in a few minutes.");
  // Each retry row and the words the turn ends with if the waits run out say the same thing.
  for(const [data,row,end] of [
    [{status:500},"Anthropic API answered with a server error (HTTP 500).",'Anthropic API HTTP 500: {"error":{"message":"Internal server error"}}'],
    [{status:529},"Anthropic API is overloaded (HTTP 529).",'Anthropic API HTTP 529: {"error":{"message":"Overloaded"}}'],
    [{status:503},"Anthropic API cannot be reached (HTTP 503).",'Anthropic API HTTP 503: {"error":{"message":"Service unavailable"}}'],
    [{status:502},"Anthropic API cannot be reached (HTTP 502).","Anthropic API HTTP 502: <html>Bad gateway</html>"],
  ]){
    const said=nativeProviderBusyWaitMessage("Anthropic API",{...data,delayMs:30_000}),ended=plainProviderFailure(end);
    assert.equal(said,row+" Trying again in 30 s.");
    assert.ok(ended.startsWith(row.replace(/ \(HTTP \d+\)\.$/,"").replace(" is overloaded"," is overloaded right now").replace(" cannot be reached"," cannot be reached right now")),ended);
  }
  for(const [code,row] of [["overloaded_error","Anthropic API is overloaded."],["api_error","Anthropic API answered with a server error."]])assert.equal(nativeProviderBusyWaitMessage("Anthropic API",{code,delayMs:2_000}),row+" Trying again in 2 s.");
});

test("a Native turn that Anthropic's overload inside its stream ends says Anthropic is overloaded, in the words of its HTTP 529",async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-stream-overload-")),home=join(root,"home"),repo=join(root,"repo");await mkdir(repo,{recursive:true});
  const env={...Object.fromEntries(Object.entries(process.env).filter(([name])=>!/API_KEY$/.test(name))),TREBELL_HOME:home};
  const state=new TrebellStateStore(env);state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",activeEnvironmentId:null,modelProvider:"anthropic"});
  const runtimeManager=new AgentRuntimeManager({state,env}),threadStore=new AgentThreadStore(env);
  const cases=[[{type:"overloaded_error",message:"Overloaded"},"Anthropic API is overloaded right now: Overloaded. Try again in a few minutes."],[{type:"api_error",message:"Internal server error"},"Anthropic API answered with a server error: Internal server error. Try again in a few minutes."]];
  let current=null;const seen=[];
  // The provider manager reads Anthropic's stream as the app does; the error it throws is sent to the turn once (the loop's waits
  // for it are tested in native-agent-loop.test.mjs and below), so the turn ends on it at once.
  const nativeProviderTurn=async request=>{
    const manager=anthropicManager(join(root,"provider-"+seen.length),current);
    try{return await manager.turn("anthropic",{model:request.model,messages:request.messages,tools:[],maxOutputTokens:1024,signal:request.signal},{streamChat:true,onStream:()=>{}})}
    catch(error){seen.push({message:error.message,code:error.code??null,status:error.status??null,serverFailure:nativeProviderServerFailure(error)});delete error.retryable;throw error}
    finally{manager.close?.()}
  };
  const server=createServer((_req,res)=>{res.writeHead(404);res.end()}),relay=attachAgentRelay(server,{runtimeManager,threadStore,terminals:{},state,contextEngine:new ContextEngine(),nativeProviderTurn,version:"test"});
  await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
  const ws=new WebSocket(`ws://127.0.0.1:${server.address().port}/api/agent/ws`);await new Promise((resolve,reject)=>{ws.once("open",resolve);ws.once("error",reject)});
  let id=0;const pending=new Map(),completions=[],waiters=[];
  ws.on("message",raw=>{
    const message=JSON.parse(String(raw));
    if(message.id!=null&&pending.has(message.id)){const target=pending.get(message.id);pending.delete(message.id);message.error?target.reject(new Error(message.error.message)):target.resolve(message.result);return}
    if(message.method==="turn/completed"){completions.push(message.params.turn);for(const waiter of waiters.splice(0))waiter()}
  });
  const request=(method,params)=>new Promise((resolve,reject)=>{const requestId=++id;pending.set(requestId,{resolve,reject});ws.send(JSON.stringify({id:requestId,method,params}))});
  const completed=async turnId=>{for(const started=Date.now();Date.now()-started<60_000;){const found=completions.find(turn=>turn.id===turnId);if(found)return found;await new Promise(resolve=>{waiters.push(resolve);setTimeout(resolve,500)})}throw new Error("the turn did not end")};
  try{
    const thread=(await request("thread/start",{model:"claude-haiku-5-5",modelProvider:"anthropic",cwd:repo,projectless:false,permissionProfile:"auto",dynamicTools:[]})).thread;
    for(const [error,words] of cases){
      current=error;
      const turn=(await request("turn/start",{threadId:thread.id,model:"claude-haiku-5-5",modelProvider:"anthropic",permissionProfile:"auto",input:[{type:"text",text:"Say ready."}]})).turn;
      const ended=await completed(turn.id);
      assert.equal(ended.status,"failed");assert.equal(ended.error?.message,words);
      assert.equal(threadStore.get(thread.id).turns.find(item=>item.id===turn.id).error?.message,words,"the stored turn reads the same after a reload");
    }
    // The error each stream gave: its type as the code, no status, and a failure of Anthropic's own servers.
    assert.deepEqual(seen,[{message:"Overloaded",code:"overloaded_error",status:null,serverFailure:true},{message:"Internal server error",code:"api_error",status:null,serverFailure:true}]);
  }finally{try{ws.close()}catch{}await relay.close();await new Promise(resolve=>server.close(()=>resolve()));await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100})}
});
