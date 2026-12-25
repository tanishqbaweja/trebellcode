// Every model provider as a stand-in on this computer, given to the GUI server as its fetch: the list of models a key opens, and what comes
// of a turn's request. No test reaches a provider, and every key here is made up.
import { createServer } from "node:http";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { commandOnPath } from "../../src/command-on-path.mjs";
import { createGuiServer } from "../../src/gui-server.mjs";
import { MODEL_PROVIDERS } from "../../src/provider-manager.mjs";
import { TrebellStateStore } from "../../src/trebell-state.mjs";
import { harnessPrograms } from "./harness-programs.mjs";
import { nextHello, openWindow, submissionEnd, submitOf } from "./next-window.mjs";

const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{"content-type":"application/json"}});
const events=list=>new Response(list.map(event=>`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join(""),{status:200,headers:{"content-type":"text/event-stream"}});
/** An answer of Anthropic's to a turn, as a stream where the request asks for one. */
const anthropicReply=({model,stream},text)=>!stream?json({id:"msg_1",type:"message",role:"assistant",model,content:[{type:"text",text}],stop_reason:"end_turn",usage:{input_tokens:9,output_tokens:3}}):events([
  {type:"message_start",message:{id:"msg_1",type:"message",role:"assistant",model,content:[],usage:{input_tokens:9,output_tokens:0}}},
  {type:"content_block_start",index:0,content_block:{type:"text",text:""}},{type:"content_block_delta",index:0,delta:{type:"text_delta",text}},{type:"content_block_stop",index:0},
  {type:"message_delta",delta:{stop_reason:"end_turn"},usage:{output_tokens:3}},{type:"message_stop"},
]);
/** A reply on the Responses interface, which xAI and Meta speak, as a stream where the request asks for one. */
const responsesReply=({model,stream},text)=>{
  const item={id:"m1",type:"message",role:"assistant",status:"completed",content:[{type:"output_text",text,annotations:[]}]},response={id:"resp_1",object:"response",model,status:"completed",output:[item],usage:{input_tokens:9,output_tokens:3,total_tokens:12}};
  return !stream?json(response):events([{type:"response.created",response:{...response,status:"in_progress",output:[]}},{type:"response.output_item.added",output_index:0,item:{...item,content:[]}},{type:"response.output_text.delta",item_id:"m1",output_index:0,content_index:0,delta:text},{type:"response.output_item.done",output_index:0,item},{type:"response.completed",response}]);
};
const LISTS={
  openai:[{id:"gpt-6-luna",created:1790000000},{id:"gpt-6-sol",created:1789000000}],
  anthropic:[{id:"claude-opus-5-5",display_name:"Claude Opus 5.5",created_at:"2026-09-01T00:00:00Z"},{id:"claude-haiku-5-5",display_name:"Claude Haiku 5.5",created_at:"2026-08-01T00:00:00Z"}],
  gemini:[{id:"gemini-3.8-flash"}],xai:[{id:"grok-4.7",created:1789000000,capabilities:{reasoning_effort:["low","medium","high","xhigh"]}},{id:"grok-4.5",created:1780000000,capabilities:{reasoning_effort:["low","medium","high"]}}],
  meta:[{id:"muse-spark-1.3"},{id:"muse-image-1"},{id:"muse-voice-transcribe"}],agentrouter:[{id:"deepseek-v4"}],vyceai:[{id:"qwen-5"}],
};

/**
 * keys: the keys each provider takes, besides "<provider>-good". asked: what was asked, in order: {provider, what: "list" or "turn", key, body}.
 * answers[provider] = ({what, key, times}) => a Response, or null for the usual one, plays a provider that does otherwise. lists: a provider's
 * own list in place of the usual.
 */
export function providerStandIn({keys={},lists={},answers={}}={}){
  const asked=[],state={lists:{...LISTS,...lists},answers:{...answers}};
  const takes=(provider,key)=>key===provider+"-good"||(keys[provider]||[]).includes(key);
  async function fetchFn(input,init={}){
    const url=String(input?.url||input),provider=Object.values(MODEL_PROVIDERS).find(item=>url.startsWith(item.baseUrl));
    if(!provider)throw new Error("No stand-in for "+url);
    const headers=new Headers(init.headers),key=headers.get("x-api-key")||String(headers.get("authorization")||"").replace(/^Bearer /,""),what=/\/(?:models|language-models)(?:\?|$)/.test(url)?"list":"turn";
    const body=init.body?JSON.parse(String(init.body)):null,call={provider:provider.id,what,key,body,url};asked.push(call);
    const other=await state.answers[provider.id]?.({...call,times:asked.filter(item=>item.provider===provider.id&&item.what===what).length,signal:init.signal});if(other)return other;
    if(!takes(provider.id,key))return json({error:{type:"authentication_error",message:"invalid x-api-key"}},401);
    if(what==="list")return provider.staticModels&&!state.lists[provider.id]?json({error:"not found"},404):json({data:state.lists[provider.id]});
    return provider.id==="anthropic"?anthropicReply(body,"Done."):responsesReply(body,"Done.");
  }
  return {fetchFn,asked,answers:state.answers,lists:state.lists,json,of:(provider,what)=>asked.filter(item=>item.provider===provider&&(!what||item.what===what))};
}

// Every variable a provider's key is read from, empty, so only what a test sets counts.
const NO_KEYS=Object.fromEntries(Object.values(MODEL_PROVIDERS).flatMap(({envKey,envKeys})=>envKeys||[envKey]).map(name=>[name,""]));
async function freePort(){const server=createServer();await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));const {port}=server.address();await new Promise(resolve=>server.close(resolve));return port}

/**
 * The real GUI server with every provider played by a stand-in (providerStandIn) and Trebell Native as the app's harness. cleanup: runs a
 * function once the test ends. env and settings: more of the server's. secrets: what provider-secrets.json holds, an object or its text. files: other
 * files that are there as it starts, their texts by name. programs: what a harness's program answers (harnessPrograms). None of this computer's own is
 * found or started.
 */
export async function providerWorld(cleanup,{env={},settings={},secrets=null,files={},standIn=providerStandIn(),mock=false,programs={}}={}){
  const root=await mkdtemp(join(tmpdir(),"trebell-providers-")),home=join(root,"home"),cwd=join(root,"parser");
  for(const folder of [home,cwd,join(root,"codex")])await mkdir(folder);
  await writeFile(join(cwd,"parser.js"),"export const offset=1;\n");
  const git=commandOnPath("git"),PATH=[...(process.platform==="win32"?[join(process.env.SystemRoot,"System32")]:["/usr/bin","/bin"]),...(git?[dirname(git)]:[])].join(delimiter);
  const serverEnv={...Object.fromEntries(Object.entries(process.env).filter(([name])=>name.toUpperCase()!=="PATH")),PATH,TREBELL_HOME:home,CODEX_HOME:join(root,"codex"),TREBELL_HISTORY_DISABLE_CLAUDE:"1",TREBELL_GUI_MOCK:"",TREBELL_E2E_OFFLINE:"",...NO_KEYS,...env};delete serverEnv.CLAUDE_CONFIG_DIR;
  if(secrets!==null)await writeFile(join(home,"provider-secrets.json"),typeof secrets==="string"?secrets:JSON.stringify(secrets));
  for(const [name,text] of Object.entries(files))await writeFile(join(home,name),text);
  const state=new TrebellStateStore(serverEnv);state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",activeEnvironmentId:null,onboardingComplete:true,...settings});state.touchProject(cwd,{environmentId:null});state.close();
  const [port,appPort]=await Promise.all([freePort(),freePort()]),gui=await createGuiServer({port,appPort,mock,env:serverEnv,fetchFn:standIn.fetchFn,harnessRun:harnessPrograms(programs).run}),windows=[];
  cleanup(async()=>{for(const window of windows)await window.close().catch(()=>{});await gui.close();await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:100})});
  const ask=async(path,body)=>{const response=await fetch(gui.url+path,body===undefined?{}:{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});return {status:response.status,body:await response.json()}};
  return {
    root,home,cwd,standIn,url:gui.url,project:{project:{path:cwd,environmentId:null}},ask,
    /** What /api/providers says, and its answer to a window of the new UI. */
    providers:async()=>(await ask("/api/providers")).body,provider:body=>ask("/api/providers",{answer:"native",...body}),
    settings:async()=>(await ask("/api/settings")).body,
    /** The keys that are saved. */
    kept:async()=>JSON.parse(await readFile(join(home,"provider-secrets.json"),"utf8").catch(()=>"{}")),
    async open(){const window=await openWindow(gui.url.replace(/^http/,"ws")+"/api/agent/ws",nextHello());windows.push(window);return window},
    /** Sends as the composer does, and gives the submission's end. */
    send:async(window,id,target,patch={})=>{const {submissionId}=await window.request("trebell/turn/submit",submitOf({clientMessageId:id,target,harness:"native",permissionMode:"supervised",text:"Hello.",...patch}));return (await submissionEnd(window,submissionId)).params},
    ended:(window,turnId)=>window.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.id===turnId).then(frame=>frame.params.turn),
  };
}
