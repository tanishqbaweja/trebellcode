// Trebell Native on the real agent relay with a scripted provider: each of its model calls takes the next step of the test, which gets the
// request and gives the answer with what it used, as src/provider-turn.mjs reads one. No provider is asked.
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { attachAgentRelay, GUI_RELAY_TEXT_SEGMENTS } from "../../src/agent-relay.mjs";
import { AgentRuntimeManager } from "../../src/agent-runtime-manager.mjs";
import { AgentThreadStore } from "../../src/agent-thread-store.mjs";
import { ContextEngine } from "../../src/context-engine.mjs";
import { TrebellStateStore } from "../../src/trebell-state.mjs";
import { nextHello, openWindow } from "./next-window.mjs";

/** What a call used, as Native reads it: input is the whole prompt, with what was stored and stored for later in it. */
export const used=(inputTokens,outputTokens,more={})=>({inputTokens,outputTokens,totalTokens:inputTokens+outputTokens,...more});
/** An answer of the provider's. tier: the speed it says it ran at. */
export const answered=(text,usage,{toolCalls=[],tier=null}={})=>({text,toolCalls,finishReason:toolCalls.length?"tool_calls":"stop",usage,telemetry:{serviceTier:tier}});
export const readParser=id=>({id,namespace:"trebell_workspace",name:"read_file",arguments:JSON.stringify({path:"parser.mjs"})});
/** A call that waits until its turn is stopped. */
export const untilStopped=request=>new Promise((_resolve,reject)=>{request.signal.addEventListener("abort",()=>reject(Object.assign(new Error("aborted"),{name:"AbortError"})),{once:true})});

export async function nativeTurns(t,{provider="openai",model="gpt-6-luna",settings={},options={}}={}){
  const root=await mkdtemp(join(tmpdir(),"trebell-native-turns-")),repo=join(root,"repo");await mkdir(repo,{recursive:true});await writeFile(join(repo,"parser.mjs"),"export const offset=0;\n");
  const env={...process.env,TREBELL_HOME:join(root,"home")},state=new TrebellStateStore(env),store=new AgentThreadStore(env),steps=[],windows=[];
  state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",modelProvider:provider,activeEnvironmentId:null,...settings});
  let calls=0;
  const nativeProviderTurn=async request=>{const step=steps.shift();if(!step)throw new Error("An answer too many was asked for.");const value=await step(request);return {id:`answer-${++calls}`,provider:request.provider,model:request.model,...value}};
  const server=createServer((_request,response)=>{response.writeHead(404);response.end()});
  const relay=attachAgentRelay(server,{runtimeManager:new AgentRuntimeManager({state,env}),threadStore:store,terminals:{},state,contextEngine:new ContextEngine(),nativeProviderTurn,harnessTextSegments:GUI_RELAY_TEXT_SEGMENTS,version:"test",...options});
  await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
  const open=async(hello=nextHello())=>{const window=await openWindow(`ws://127.0.0.1:${server.address().port}/api/agent/ws`,hello);windows.push(window);return window};
  let closed=null;const close=()=>closed??=(async()=>{for(const window of windows)await window.close();await relay.close().catch(()=>{});await new Promise(resolve=>server.close(()=>resolve()));store.close?.();state.close()})();
  t.after(async()=>{await close();await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100})});
  const asked={model,modelProvider:provider,permissionProfile:"auto"};
  return {
    root,repo,env,state,store,relay,open,close,
    records:()=>state.usage({days:1,limit:5000}).records,
    /** Starts a turn, in a thread of its own unless one is named, and gives it with ended, its end in that window. */
    async start(window,script,{threadId=null,text="Check the parser"}={}){
      steps.push(...script);threadId??=(await window.request("thread/start",{...asked,cwd:repo,projectless:false,dynamicTools:[]})).thread.id;
      const {turn}=await window.request("turn/start",{...asked,threadId,input:[{type:"text",text}]});
      // A test that closes Trebell in the middle of a turn waits for no end of it.
      const ended=window.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.id===turn.id).then(frame=>frame.params.turn);ended.catch(()=>{});
      return {threadId,turnId:turn.id,ended};
    },
    /** How many steps of the script were not asked for yet. */
    left:()=>steps.length,
  };
}
