// Native's provider lanes (src/native-configuration.mjs: one per provider company) run through the one call site the app and the
// benchmark runner share (NativeAgentSession with the shared provider turn, src/native-provider-turn.mjs) over the real ProviderManager,
// with only the socket and fetch underneath scripted, so every byte a lane sends and everything its loop decides can be compared with
// what the tree before the Anthropic lane's fixes sent and decided: tests/fixtures/native-lane-parity.json holds that record, written
// by running this file against the tree of 2.1.6 (d335628d) with land-216's 86 commits picked onto it (ca610841 on branch land-217,
// node tests/fixtures/native-lane-recorder.mjs <out.json>), and tests/native-lane-parity.test.mjs compares. Its OpenAI and Meta
// scenarios are byte for byte what 2.1.6's own tree records: land-216 changed nothing they send or decide. The scenarios use only what
// that tree has, so the same file records both.
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { NativeAgentSession } from "../../src/native-agent-session.mjs";
import { nativeSessionSettings } from "../../src/native-configuration.mjs";
import { nativeProviderTurn } from "../../src/native-provider-turn.mjs";
import { OpenAiResponsesWebSocket } from "../../src/openai-responses-websocket.mjs";
import { ProviderManager } from "../../src/provider-manager.mjs";
import { functionCallItem, messageItem, reasoningItem, reply, scriptedTransport, stripTiming, usage } from "./native-benchmark-path-harness.mjs";

export const LANE_PARITY_FIXTURE_URL=new URL("./native-lane-parity.json",import.meta.url);
const KEY="lane-parity-fixture-key";
export const LANES={
  openai:{model:"gpt-6-luna",env:{OPENAI_API_KEY:KEY},transport:"ws"},
  meta:{model:"muse-spark-1.3-contributor",env:{META_API_KEY:KEY},transport:"https"},
  anthropic:{model:"claude-opus-5-5",env:{ANTHROPIC_API_KEY:KEY},transport:"anthropic"},
};
const TOOLS=[{type:"namespace",name:"trebell_terminal",description:"Terminal",tools:[{name:"run",description:"Run a command.",parameters:{type:"object",properties:{command:{type:"string"},args:{type:"array",items:{type:"string"}}},required:["command"]}}]}];
const SYSTEM="You are Trebell Native, a coding agent working in /workspace/lane.";
const DEVELOPER="Use trebell_repo for deterministic symbol and structural repository lookups when that is faster than manual exploration.";
// An earlier message of the thread, as the session keeps it: a tool call and its result, then the model's answer.
const EARLIER=[
  {role:"user",content:"List the files."},
  {role:"assistant",content:"",toolCalls:[{id:"call_prev_1",namespace:"trebell_terminal",name:"run",arguments:'{"command":"ls","args":[]}'}]},
  {role:"tool",toolCallId:"call_prev_1",content:"a.txt\n"},
  {role:"assistant",content:"There is one file, a.txt."},
];
// The same with an instruction Trebell added in the middle of it (a permission profile change), which OpenAI and Meta keep in place.
const EARLIER_WITH_NOTE=[...EARLIER.slice(0,3),{role:"developer",content:"Permission profile changed from Ask to Full access."},EARLIER[3]];

// One provider reply in the lane's own wire shape: Responses events (OpenAI over the WebSocket, Meta over a stream) or an Anthropic
// Messages body. A reply is {text} or {call:[id,command]} or {empty:true} or {refusalPart} (OpenAI's Responses refusal content part).
// thinking: on Anthropic, the reply holds thinking blocks as Claude Opus 5.5's recorded replies of 2026-11-08 do (empty text under the
// default display, an opaque signature, usage.output_tokens_details.thinking_tokens): one first, and with a call a progress block right
// before it; "redacted" adds a redacted_thinking block. Other lanes' replies hold their reasoning item as always.
let replyCounter=0;
const laneSignature=(n,k)=>"EqQBCkYIBxgCKkB"+String(n)+"x"+String(k)+"Lane".repeat(24);
function laneReply(lane,step){
  const n=++replyCounter,transport=LANES[lane].transport,tokens=usage(2000+n,40,1024,8);
  if(transport==="anthropic"){
    const content=step.text?[{type:"text",text:step.text}]:step.call?[{type:"tool_use",id:step.call[0],name:"trebell_terminal__run",input:{command:step.call[1],args:[]}}]:[];
    if(step.thinking){
      if(step.call)content.unshift({type:"thinking",thinking:"",signature:laneSignature(n,2)});
      if(step.thinking==="redacted")content.unshift({type:"redacted_thinking",data:"EmwKAhgBEgy"+String(n)+"Redacted".repeat(12)});
      content.unshift({type:"thinking",thinking:"",signature:laneSignature(n,1)});
    }
    return {anthropic:true,body:{id:"msg_lane_"+n,type:"message",role:"assistant",model:LANES.anthropic.model,content,stop_reason:step.call?"tool_use":"end_turn",usage:{input_tokens:20,cache_creation_input_tokens:0,cache_read_input_tokens:1980+n,output_tokens:40,...(step.thinking?{output_tokens_details:{thinking_tokens:18}}:{})}}};
  }
  const parts=[reasoningItem(0,"rs_lane_"+n)];
  if(step.text)parts.push(messageItem(1,"msg_lane_"+n,lane==="openai"?"final_answer":null,[step.text]));
  if(step.call)parts.push(functionCallItem(1,"fc_lane_"+n,step.call[0],"trebell_terminal__run",JSON.stringify({command:step.call[1],args:[]})));
  if(step.refusalPart){
    const id="msg_lane_"+n,item={id,type:"message",role:"assistant",status:"completed",content:[{type:"refusal",refusal:step.refusalPart}]};
    parts.push({item,events:[
      {type:"response.output_item.added",output_index:1,item:{...item,status:"in_progress",content:[]}},
      {type:"response.content_part.added",output_index:1,item_id:id,content_index:0,part:{type:"refusal",refusal:""}},
      {type:"response.refusal.delta",output_index:1,item_id:id,content_index:0,delta:step.refusalPart},
      {type:"response.refusal.done",output_index:1,item_id:id,content_index:0,refusal:step.refusalPart},
      {type:"response.content_part.done",output_index:1,item_id:id,content_index:0,part:{type:"refusal",refusal:step.refusalPart}},
      {type:"response.output_item.done",output_index:1,item},
    ]});
  }
  return reply(transport,"resp_lane_"+n,parts,tokens);
}

// Each scenario: the earlier messages, the person's prompt, the replies in order, and finishReason overrides by provider turn (a
// finish reason a lane's adapter could give, put on the normalized response the loop reads).
export const LANE_SCENARIOS={
  // An instruction in the middle of the earlier message, then the loop's required-tool recovery after the model's final text.
  midconversation_instructions:{earlier:EARLIER_WITH_NOTE,prompt:"Use trebell_terminal/run to print ok.",steps:[{text:"Done. Nothing else to run."},{call:["call_req_1","node"]},{text:"Ran it; it printed ok."}]},
  // No instruction after the conversation started: a tool call and its answer.
  plain_tool_then_answer:{earlier:EARLIER,prompt:"Show the file's size.",steps:[{call:["call_size_1","wc"]},{text:"a.txt is 6 bytes."}]},
  refusal_finish_on_tool_call:{earlier:EARLIER,prompt:"Run the scan.",steps:[{call:["call_scan_1","nmap"]},{text:"The scan finished."}],finishReasons:{0:"refusal"}},
  refusal_finish_on_text:{earlier:EARLIER,prompt:"Explain the exploit.",steps:[{text:"I can explain part of it"}],finishReasons:{0:"refusal"}},
  refusal_finish_empty:{earlier:EARLIER,prompt:"Go on.",steps:[{empty:true},{text:"Here is the summary."}],finishReasons:{0:"refusal"}},
  content_filter_on_tool_call:{earlier:EARLIER,prompt:"Run the scan.",steps:[{call:["call_scan_2","nmap"]},{text:"The scan finished."}],finishReasons:{0:"content_filter"}},
  content_filter_empty:{earlier:EARLIER,prompt:"Go on.",steps:[{empty:true},{text:"Here is the summary."}],finishReasons:{0:"content_filter"}},
  // OpenAI's own refusal shape on the Responses API: a refusal content part instead of output text.
  responses_refusal_part:{earlier:EARLIER,prompt:"Go on.",steps:[{refusalPart:"I can't help with that."},{text:"Here is the summary."}],lanes:["openai","meta"]},
  // The session's other loop call, a compaction after the turn (as the window's Compact runs it): an ordinary brief, and a brief whose
  // finish reason is "refusal".
  compaction_after_turn:{earlier:EARLIER,prompt:"Show the file's size.",steps:[{text:"a.txt is 6 bytes."},{text:"Goal: report a.txt's size. Done: it is 6 bytes."}],compact:true},
  compaction_refusal:{earlier:EARLIER,prompt:"Show the file's size.",steps:[{text:"a.txt is 6 bytes."},{text:"Goal: report a.txt's si"}],finishReasons:{1:"refusal"},compact:true},
  // Scenarios of the Anthropic lane's fixes of 2026-11-09 (thinking kept and sent back, the turn cap of a turn that names none), which
  // every lane runs. A tool loop of three replies, each with thinking (one with a redacted block too).
  thinking_tool_loop:{earlier:EARLIER,prompt:"Count the lines of a.txt, then its words.",steps:[{call:["call_lines_1","wc"],thinking:true},{call:["call_words_1","wc"],thinking:"redacted"},{text:"a.txt has 1 line and 1 word.",thinking:true}]},
  // An action reply cut at the turn's output cap (finish reason "length", no call), so the loop asks again with no cap of its own.
  relaxed_retry_after_cut:{earlier:EARLIER,prompt:"Work out the size of a.txt.",steps:[{text:"Let me work through",thinking:true},{call:["call_cut_1","wc"],thinking:true},{text:"a.txt is 6 bytes.",thinking:true}],finishReasons:{0:"length"}},
  // A second message in the same session, whose request carries the first message's replies.
  thinking_follow_up:{earlier:EARLIER,prompt:"Show the file's size.",steps:[{call:["call_size_3","wc"],thinking:true},{text:"a.txt is 6 bytes.",thinking:true},{text:"It has one line.",thinking:true}],followUp:"And its line count?"},
  // The same, with the thread moved to another provider and back between the two messages.
  provider_switch:{earlier:EARLIER,prompt:"Show the file's size.",steps:[{call:["call_size_4","wc"],thinking:true},{text:"a.txt is 6 bytes.",thinking:true},{text:"It has one line.",thinking:true}],switchProvider:true,followUp:"And its line count?"},
  // A compaction that keeps the last four messages after its brief, then a second message.
  compaction_keeps_recent:{earlier:EARLIER,prompt:"Show the file's size.",steps:[{call:["call_size_2","wc"],thinking:true},{text:"a.txt is 6 bytes.",thinking:true},{text:"Goal: report a.txt's size. Done: it is 6 bytes.",thinking:true},{text:"It has one line.",thinking:true}],compact:true,compactRecent:4,followUp:"And its line count?"},
};
// The replies a scenario's run gets on a lane, in order (the Anthropic ones as Messages bodies), for tests that compare a request with them.
export function laneScenarioReplies(lane,name){replyCounter=0;const replies=LANE_SCENARIOS[name].steps.map(step=>laneReply(lane,step));replyCounter=0;return replies}
export const laneScenarioNames=lane=>Object.entries(LANE_SCENARIOS).filter(([,scenario])=>!scenario.lanes||scenario.lanes.includes(lane)).map(([name])=>name);

function plain(value){return value===undefined?null:stripTiming(JSON.parse(JSON.stringify(value)))}

export async function runLaneScenario(lane,name){
  const scenario=LANE_SCENARIOS[name],settings=LANES[lane];if(!scenario||!settings)throw new Error("Unknown lane scenario "+lane+"/"+name);
  replyCounter=0;
  const replies=scenario.steps.map(step=>laneReply(lane,step));
  const home=await mkdtemp(join(tmpdir(),"trebell-lane-parity-"));
  const record={requestOrder:[],wsConnections:[],wsPayloads:[],fetches:[],events:[],toolCalls:[],finishReasons:[],result:null,error:null,messages:null};
  let fetchFn,RecordingSocket=null,remaining;
  if(settings.transport==="anthropic"){
    const queue=[...replies];
    fetchFn=async(url,init={})=>{
      const headers={};for(const [key,value] of Object.entries(init.headers||{}))headers[key]=key.toLowerCase()==="user-agent"?"<TREBELL_USER_AGENT>":value;
      record.fetches.push({url:String(url),method:init.method||"GET",headers,body:typeof init.body==="string"?init.body:null});record.requestOrder.push("https");
      const item=queue.shift();if(!item)throw new Error("Unexpected Anthropic request #"+record.fetches.length);
      return Response.json(item.body);
    };
    remaining=()=>queue.length;
  }else{
    const scripted=scriptedTransport({replies},record);fetchFn=scripted.fetchFn;RecordingSocket=scripted.RecordingSocket;remaining=scripted.remaining;
  }
  const manager=new ProviderManager({env:{TREBELL_HOME:home,...settings.env},fetchFn,...(RecordingSocket?{openAiResponsesWebSocketFactory:options=>new OpenAiResponsesWebSocket({...options,WebSocketClass:RecordingSocket})}:{})});
  let turns=0;
  const session=new NativeAgentSession({
    cwd:"/workspace/lane",provider:lane,model:settings.model,...nativeSessionSettings({provider:lane,model:settings.model}),
    tools:TOOLS,permissionMode:"full",
    onEvent:event=>record.events.push(plain(event)),
    executeTool:async call=>{record.toolCalls.push(plain({id:call.id,namespace:call.namespace,name:call.name,arguments:call.arguments}));return {success:true,exitCode:0,stdout:"ok\n",stderr:""}},
    initialMessages:[{role:"system",content:SYSTEM},{role:"developer",content:DEVELOPER},...scenario.earlier],
    providerTurn:async request=>{
      const index=turns++,response=await nativeProviderTurn(manager,{...request,provider:lane,model:settings.model});
      const override=scenario.finishReasons?.[index];
      record.finishReasons.push(override||response?.finishReason||null);
      return override?{...response,finishReason:override}:response;
    },
  });
  try{
    await session.start({providerSessionId:"lane-parity",model:settings.model});
    try{record.result=plain(await session.prompt([{type:"text",text:scenario.prompt}]))}
    catch(error){record.error=plain({message:String(error?.message||error),code:error?.code??null})}
    if(scenario.compact){
      const recentMessages=scenario.compactRecent?session.messages.slice(-scenario.compactRecent):[];
      try{record.compaction=plain(await session.compact({maxOutputTokens:1024,recentMessages}))}
      catch(error){record.compaction=plain({error:{message:String(error?.message||error),code:error?.code??null}})}
    }
    if(scenario.switchProvider){const other=lane==="anthropic"?"openai":"anthropic";session.setProvider(other);session.setProvider(lane)}
    if(scenario.followUp){
      try{record.followUp=plain(await session.prompt([{type:"text",text:scenario.followUp}]))}
      catch(error){record.followUp=plain({error:{message:String(error?.message||error),code:error?.code??null}})}
    }
    record.messages=plain(session.messages);
    record.unusedReplies=remaining();
    return record;
  }finally{
    await session.close().catch(()=>{});manager.close();
    await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:50});
  }
}

// The record the parity test compares: every OpenAI and Meta scenario, which must stay 2.1.6's, and three Anthropic ones: with no
// instruction after the conversation started (2.1.6's bytes as well), and the two the Anthropic lane's fixes change (an instruction
// after the model's final text, a stopped response with a tool call), whose 2.1.6 record shows the comparison sees a change.
export const RECORDED={openai:laneScenarioNames("openai"),meta:laneScenarioNames("meta"),anthropic:["plain_tool_then_answer","midconversation_instructions","refusal_finish_on_tool_call","thinking_tool_loop","relaxed_retry_after_cut","thinking_follow_up","provider_switch","compaction_keeps_recent"]};

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const out={};
  for(const [lane,names] of Object.entries(RECORDED))for(const name of names)out[lane+"/"+name]=await runLaneScenario(lane,name);
  await writeFile(process.argv[2],JSON.stringify(out,null,1)+"\n","utf8");
  console.log(Object.keys(out).length+" scenarios written to "+process.argv[2]);
}
