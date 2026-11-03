// The requests a fixed Native conversation sends to each provider, as the bytes that go on the wire: two messages with a tool call
// each, an access level changed between them, a compaction, and a second thread. tests/native-request-bytes.test.mjs compares their
// hashes with the ones the same scenario gave before the Anthropic lane's round-2 fixes, so a change meant for Anthropic is shown to
// leave every other provider's requests (OpenAI's over its WebSocket and over HTTPS, Meta's, xAI's, Gemini's) byte for byte as they were.
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NativeAgentSession } from "../src/native-agent-session.mjs";
import { nativeProviderTurn } from "../src/native-provider-turn.mjs";
import { ProviderManager } from "../src/provider-manager.mjs";

const TOOLS=[{type:"namespace",name:"trebell_workspace",description:"Workspace files",tools:[{name:"read_file",description:"Read a file",parameters:{type:"object",properties:{path:{type:"string"}},required:["path"],additionalProperties:false}}]}];
const INITIAL=[{role:"system",content:"You are Trebell Native, a coding agent."},{role:"developer",content:"Developer guidance for the scenario."}];
const USAGE={input_tokens:120,input_tokens_details:{cached_tokens:40},output_tokens:12,output_tokens_details:{reasoning_tokens:4},total_tokens:132};
const sse=events=>new Response(events.map(event=>`data: ${JSON.stringify(event)}\n\n`).join("")+"data: [DONE]\n\n",{headers:{"content-type":"text/event-stream"}});
const hash=text=>createHash("sha256").update(text).digest("hex");

// The n-th reply: a read_file call to begin each message, then text.
function responsesReply(model,n,call){
  const output=call?[{type:"function_call",id:"fc_"+n,call_id:"call_"+n,name:"trebell_workspace__read_file",arguments:JSON.stringify({path:"src/a.mjs"}),status:"completed"}]
    :[{type:"message",id:"msg_"+n,role:"assistant",status:"completed",content:[{type:"output_text",text:"Reply "+n+".",annotations:[]}]}];
  return {id:"resp_"+n,object:"response",status:"completed",model,output,usage:USAGE};
}
function chatReply(model,n,call){
  return {id:"chat_"+n,object:"chat.completion",model,choices:[{index:0,finish_reason:call?"tool_calls":"stop",message:{role:"assistant",content:call?"":"Reply "+n+".",...(call?{tool_calls:[{id:"call_"+n,type:"function",function:{name:"trebell_workspace__read_file",arguments:JSON.stringify({path:"src/a.mjs"})}}]}:{})}}],usage:{prompt_tokens:120,completion_tokens:12,total_tokens:132}};
}
function anthropicReply(model,n,call){
  return {id:"msg_"+n,type:"message",role:"assistant",model,stop_reason:call?"tool_use":"end_turn",content:call?[{type:"tool_use",id:"toolu_"+n,name:"trebell_workspace__read_file",input:{path:"src/a.mjs"}}]:[{type:"text",text:"Reply "+n+"."}],usage:{input_tokens:120,output_tokens:12}};
}

export const SCENARIO_LANES=Object.freeze({
  "openai-websocket":{provider:"openai",model:"gpt-6-luna"},
  "openai-https":{provider:"openai",model:"gpt-6-luna",env:{TREBELL_OPENAI_RESPONSES_WEBSOCKET:"0"}},
  meta:{provider:"meta",model:"muse-spark-1.3"},
  xai:{provider:"xai",model:"grok-4.7"},
  gemini:{provider:"gemini",model:"gemini-3.8-flash"},
  anthropic:{provider:"anthropic",model:"claude-haiku-5-5"},
});

// Every request body of the scenario on one lane, as sent (a string), in order.
export async function scenarioRequests(lane){
  const {provider,model,env={}}=SCENARIO_LANES[lane],root=mkdtempSync(join(tmpdir(),"trebell-request-bytes-")),sent=[];
  // A reply with a call begins each message (the last request was a user message); compaction, with no tools, gets text.
  const wantsCall=body=>{
    const tools=Array.isArray(body.tools)&&body.tools.length>0;if(!tools)return false;
    if(Array.isArray(body.input))return body.input.at(-1)?.type!=="function_call_output";
    const last=body.messages?.at(-1);
    if(provider==="anthropic")return !(Array.isArray(last?.content)&&last.content.some(block=>block?.type==="tool_result"));
    return last?.role!=="tool";
  };
  const reply=body=>{
    const n=sent.length,call=wantsCall(body);
    if(provider==="anthropic")return Response.json(anthropicReply(body.model,n,call));
    if(provider==="gemini")return Response.json(chatReply(body.model,n,call));
    const response=responsesReply(body.model,n,call);
    return body.stream?sse([{type:"response.created",response:{...response,status:"in_progress",output:[]}},{type:"response.completed",response}]):Response.json(response);
  };
  const fetchFn=async(url,init={})=>{
    if(!String(init.method||"GET").toUpperCase().startsWith("POST"))return Response.json({data:[{id:model}]});
    sent.push(String(init.body||""));return reply(JSON.parse(String(init.body||"{}")));
  };
  const websocket=()=>({
    connectionState:()=>({open:true,generation:1}),close(){},
    async request(body){const text=JSON.stringify(body);sent.push(text);return {response:responsesReply(body.model,sent.length-1,wantsCall(body)),requestBytes:Buffer.byteLength(text),telemetry:{}}},
  });
  const keys={openai:"OPENAI_API_KEY",meta:"META_API_KEY",xai:"XAI_API_KEY",gemini:"GEMINI_API_KEY",anthropic:"ANTHROPIC_API_KEY"};
  const manager=new ProviderManager({env:{TREBELL_HOME:root,[keys[provider]]:"scenario-key-fixture",...env},fetchFn,openAiResponsesWebSocketFactory:websocket,nowFn:()=>Date.UTC(2026,10,3)});
  const thread=id=>new NativeAgentSession({provider,model,tools:TOOLS,permissionMode:"supervised",initialMessages:INITIAL,
    providerTurn:request=>nativeProviderTurn(manager,request),executeTool:async call=>({success:true,path:String(call.arguments?.path||""),content:"export const a=1;\n"})});
  try{
    const first=thread("first");await first.start({providerSessionId:"scenario-first",model});
    await first.prompt([{type:"text",text:"Read src/a.mjs and say what it exports."}]);
    first.setPermissionMode("full");
    await first.prompt([{type:"text",text:"Read it once more."}]);
    await first.compact({deterministicContext:"Active goal: read src/a.mjs"});
    const second=thread("second");await second.start({providerSessionId:"scenario-second",model});
    await second.prompt([{type:"text",text:"Read src/a.mjs."}]);
    return sent;
  }finally{manager.close();rmSync(root,{recursive:true,force:true})}
}

export async function scenarioHashes(){
  const out={};
  for(const lane of Object.keys(SCENARIO_LANES)){const sent=await scenarioRequests(lane);out[lane]={requests:sent.length,sha256:hash(sent.join("\n"))}}
  return out;
}

if(process.argv[1]&&import.meta.url.endsWith(process.argv[1].replaceAll("\\","/").split("/").pop()))console.log(JSON.stringify(await scenarioHashes(),null,2));
