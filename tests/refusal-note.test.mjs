// A refusal that says why, or that ends the turn (docs/ui-spec/05-requests.md REQUEST-REFUSE-01), in each harness: the ones that take a reason
// with a refusal give it to their agent, and for the others the relay sends it after the refusal, as a message.
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { attachAgentRelay } from "../src/agent-relay.mjs";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { ClaudeAgentSession } from "../src/claude-agent-session.mjs";
import { ContextEngine } from "../src/context-engine.mjs";
import { openCodeRefusal } from "../src/opencode-agent-session.mjs";
import { OpenCode2AgentSession } from "../src/opencode2-agent-session.mjs";
import { answerOf, refusalOf, saidWhy } from "../src/refusal-note.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { eventually, fakeOpenCode2Client } from "./fixtures/fake-opencode2-client.mjs";
import { openWindow } from "./fixtures/next-window.mjs";
import { claudeResult, scriptedClaudeSdk } from "./fixtures/scripted-claude-sdk.mjs";
import { acpRelay, onCleanup, scriptedAcp, select } from "./fixtures/scripted-acp.mjs";

const NOTE="Use yarn here, not npm.",slow={timeout:60_000};
const until=async(check,what,ms=20_000)=>{const end=Date.now()+ms;for(;;){const value=await check();if(value)return value;if(Date.now()>end)throw new Error("timed out waiting for "+what);await new Promise(resolve=>setTimeout(resolve,20))}};

test("REQUEST-REFUSE-01: only a refusal carries a note or a stop, and a note is cut at 4,000 characters",()=>{
  assert.deepEqual(refusalOf({decision:"decline",note:`  ${NOTE}  `,stop:true}),{decision:"decline",note:NOTE,stop:true});
  for(const decision of ["accept","acceptForSession"])assert.deepEqual(refusalOf({decision,note:NOTE,stop:true}),{decision,note:"",stop:false});
  assert.deepEqual([refusalOf(null),refusalOf({decision:"decline",note:7,stop:"yes"}),refusalOf({decision:"decline",note:"x".repeat(5000)}).note.length],[{decision:"decline",note:"",stop:false},{decision:"decline",note:"",stop:false},4000]);
  assert.deepEqual([answerOf("accept"),answerOf(null),answerOf({decision:"decline",note:NOTE})],[{decision:"accept",note:""},{decision:"decline",note:""},{decision:"decline",note:NOTE}]);
  assert.deepEqual([saidWhy("It did not run.",""),saidWhy("It did not run.",NOTE)],["It did not run.","It did not run. The user said: "+NOTE]);
  // An answer is checked against the wire's contract.
  const issues=result=>frameIssues({id:"agent-1",result},{from:"window",method:"item/tool/requestApproval"});
  assert.deepEqual([issues({decision:"decline",note:NOTE}),issues({decision:"decline",stop:true}),issues({decision:"accept"})],[[],[],[]]);assert.equal(issues({note:NOTE}).length,1);
});

// Trebell Native on a real relay. The model runs npm test once a turn and then answers.
async function native(t){
  const root=await mkdtemp(join(tmpdir(),"trebell-refusal-note-")),home=join(root,"home"),repo=join(root,"repo");await mkdir(repo,{recursive:true});
  const env={...process.env,TREBELL_HOME:home},state=new TrebellStateStore(env);state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",modelProvider:"agentrouter",activeEnvironmentId:null});
  const threadStore=new AgentThreadStore(env),results=[];let calls=0;
  const nativeProviderTurn=async request=>{
    const reply=(text,toolCalls=[])=>({id:"refusal-"+calls,provider:request.provider,model:request.model,text,toolCalls,finishReason:toolCalls.length?"tool_calls":"stop",usage:{}}),last=request.messages.at(-1);calls++;
    if(request.toolChoice==="none")return reply('{"status":"complete","unresolved":[],"reason":"Done."}');
    if(last?.role==="tool"){results.push(String(last.content));return reply("Then I leave it.")}
    return reply("",[{id:"run-"+calls,namespace:"trebell_terminal",name:"run",arguments:JSON.stringify({command:"npm",args:["test"],cwd:"."})}]);
  };
  const server=createServer((_req,res)=>{res.writeHead(404);res.end()}),relay=attachAgentRelay(server,{runtimeManager:new AgentRuntimeManager({state,env}),threadStore,terminals:{},state,contextEngine:new ContextEngine(),nativeProviderTurn,version:"test"});
  await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
  onCleanup(t,()=>rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250}));
  onCleanup(t,async()=>{await relay.close();await new Promise(resolve=>server.close(resolve))});
  const window=await openWindow(`ws://127.0.0.1:${server.address().port}/api/agent/ws`);onCleanup(t,()=>window.close());
  const {thread}=await window.request("thread/start",{model:"model-a",modelProvider:"agentrouter",cwd:repo,projectless:false,permissionProfile:"supervised",dynamicTools:[]});
  /** One turn whose approval gets the answer given: the turn as it ended, the request, and what the model was told. */
  const turn=async answer=>{
    const seen=window.asked.length,{turn}=await window.request("turn/start",{threadId:thread.id,model:"model-a",modelProvider:"agentrouter",permissionProfile:"supervised",input:[{type:"text",text:"Run npm test"}]});
    const asked=await until(()=>window.asked[seen],"the approval");window.reply(asked.id,answer);
    const ended=await window.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.id===turn.id);
    return {params:asked.params,status:ended.params.turn.status,row:threadStore.get(thread.id).turns.find(entry=>entry.id===turn.id).items.find(item=>item.tool==="run"),told:results.at(-1)};
  };
  return {turn,results};
}

test("REQUEST-REFUSE-01: Trebell Native's model reads the person's note with the refusal, its step keeps it, a refusal without one says what it always did, and one with stop ends the turn",slow,async t=>{
  const fx=await native(t),noted=await fx.turn({decision:"decline",note:NOTE});
  assert.deepEqual(noted.params.trebellRefusal,["note","stop"]);
  assert.equal(noted.status,"completed");assert.ok(noted.told.includes("Tool execution was not approved. The user said: "+NOTE),noted.told);
  assert.deepEqual(noted.row.refusal,{status:"declined",text:"Not run: it was not approved. You said: "+NOTE});
  const plain=await fx.turn({decision:"decline"});
  assert.ok(plain.told.includes('"Tool execution was not approved."'),plain.told);assert.equal(plain.row.refusal.text,"Not run: it was not approved.");
  const told=fx.results.length,stopped=await fx.turn({decision:"decline",stop:true});
  assert.equal(stopped.status,"cancelled");assert.equal(fx.results.length,told,"the model is not asked again");
});

test("REQUEST-REFUSE-01: a harness that takes no reason with a refusal gets the refusal first and the note as the next message, and a stop with it ends the turn",slow,async t=>{
  const options=[{optionId:"once",name:"Allow",kind:"allow_once"},{optionId:"no",name:"Reject",kind:"reject_once"}],request={request:{method:"session/request_permission",params:{sessionId:"$sessionId",toolCall:{toolCallId:"c1",title:"npm test",kind:"execute",rawInput:{command:"npm test"}},options}}};
  const say=text=>({update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text}}});
  const fx=await scriptedAcp(t,{cancels:true,initialize:{protocolVersion:1,agentCapabilities:{}},sessionNew:{sessionId:"s-1",configOptions:[select("mode","mode","agent",["agent","plan","ask"]),select("model","model","default",[["default","Auto"]])]},prompts:[{steps:[request,say("I skip it.")]},{steps:[say("With yarn, then.")]},{steps:[request,{waitForRelease:true}]}]});
  // The server starts the queue of a harness it sends to, as it does for the new UI.
  const sends={submitServices:{models:()=>({models:[]})},harnessTextSegments:["cursor"],harnessSends:["cursor"]};
  const {ws,rpc,threadStore}=await acpRelay(t,"cursor",fx,sends),answers=[{decision:"decline",note:NOTE},{decision:"decline",stop:true}],asked=[];
  ws.on("message",raw=>{const message=JSON.parse(String(raw));if(message.method==="item/tool/requestApproval"){asked.push(message.params);ws.send(JSON.stringify({id:message.id,result:answers.shift()}))}});
  const {thread}=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"}),prompts=async()=>(await fx.log()).filter(entry=>entry.method==="session/prompt");
  await rpc("turn/start",{threadId:thread.id,input:[{type:"text",text:"Run the tests"}]});
  await until(async()=>(await prompts()).length===2&&threadStore.get(thread.id).turns.length===2&&threadStore.get(thread.id).turns[1].status==="completed","the note's own turn");
  assert.deepEqual(asked[0].trebellRefusal,["note","stop"]);
  const log=await fx.log(),answered=log.findIndex(entry=>entry.reply==="session/request_permission");
  assert.equal(log[answered].message.outcome.optionId,"no");assert.ok(answered<log.findLastIndex(entry=>entry.method==="session/prompt"));
  assert.match(JSON.stringify((await prompts())[1].params.prompt),/Use yarn here, not npm\./);
  const own=threadStore.get(thread.id).turns[1].items.find(item=>item.type==="userMessage");assert.match(JSON.stringify(own.content),/Use yarn here, not npm\./,"it stands in the thread as the person's message");
  const again=(await rpc("turn/start",{threadId:thread.id,input:[{type:"text",text:"Run them again"}]})).turn.id,status=()=>threadStore.get(thread.id).turns.find(turn=>turn.id===again)?.status;
  await until(()=>status()&&status()!=="inProgress","the stopped turn's end");
  assert.equal(status(),"cancelled");assert.ok((await fx.log()).some(entry=>entry.method==="session/cancel"));
  assert.equal((await prompts()).length,3,"nothing more is sent");
});

test("REQUEST-REFUSE-01: a harness that takes messages into a running turn gets the refusal first and the note right after it, in the same turn",slow,async t=>{
  const options=[{optionId:"once",name:"Allow",kind:"allow_once"},{optionId:"no",name:"Reject",kind:"reject_once"}],request={request:{method:"session/request_permission",params:{sessionId:"$sessionId",toolCall:{toolCallId:"c1",title:"npm test",kind:"execute",rawInput:{command:"npm test"}},options}}};
  const fx=await scriptedAcp(t,{initialize:{protocolVersion:1,agentCapabilities:{}},sessionNew:{sessionId:"s-1",models:{currentModelId:"grok-build",availableModels:[]}},prompts:[{steps:[request,{waitForRelease:true}]}]});
  const {ws,rpc,threadStore}=await acpRelay(t,"grok",fx,{submitServices:{models:()=>({models:[]})},harnessTextSegments:["grok"],harnessSends:["grok"]});
  ws.on("message",raw=>{const message=JSON.parse(String(raw));if(message.method==="item/tool/requestApproval")ws.send(JSON.stringify({id:message.id,result:{decision:"decline",note:NOTE}}))});
  const {thread}=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"});await rpc("turn/start",{threadId:thread.id,input:[{type:"text",text:"Run the tests"}]});
  await until(async()=>(await fx.log()).some(entry=>entry.method==="_x.ai/interject"),"the note in the turn");
  const log=await fx.log(),answered=log.findIndex(entry=>entry.reply==="session/request_permission"),told=log.findIndex(entry=>entry.method==="_x.ai/interject");
  assert.equal(log[answered].message.outcome.optionId,"no");assert.ok(answered<told);assert.equal(log[told].params.text,NOTE);
  await writeFile(join(fx.root,"scenario.json.released"),"");await until(()=>threadStore.get(thread.id).turns[0]?.status==="completed","the turn's end");
  assert.equal(threadStore.get(thread.id).turns.length,1);assert.equal((await fx.log()).filter(entry=>entry.method==="session/prompt").length,1);
});

test("REQUEST-REFUSE-01: Claude Code's and OpenCode's agents read the note in the refusal's own words",async()=>{
  const asked=[],{sdk,calls}=scriptedClaudeSdk({turn:({message,emit})=>emit(claudeResult(message))}),claude=new ClaudeAgentSession({cwd:"/repo",sdk,permissionMode:"supervised",onUpdate:()=>{},onPermission:async request=>{asked.push(request);return {decision:"decline",note:NOTE}}});
  await claude.start();await claude.prompt([{type:"text",text:"go"}]);
  const denied=await calls.at(-1).options.canUseTool("Bash",{command:"npm test"},{toolUseID:"t-1",suggestions:[]});
  assert.deepEqual([asked[0].takesNote,denied.behavior,denied.message,denied.interrupt],[true,"deny","The user denied this tool call in Trebell Code, so it did not run. The user said: "+NOTE,undefined]);
  await claude.close();
  assert.deepEqual(openCodeRefusal("decline",{action:"bash",resources:["npm test"],note:NOTE}),{reason:`The bash request (npm test) was declined. The user said: ${NOTE}`,note:`The bash request (npm test) was declined. The user said: ${NOTE} Do not retry it as it was.`});
  assert.match(openCodeRefusal("decline",{action:"bash",resources:["npm test"]}).note,/was declined\. Do not retry it; continue without it/);
  const fake=fakeOpenCode2Client(),session=new OpenCode2AgentSession({cwd:"/repo",serverUrl:"http://127.0.0.1:9",loadClient:fake.loadClient,onUpdate:()=>{},permissionMode:"supervised",onPermission:async()=>({decision:"decline",note:NOTE})});
  await session.start({});
  try{
    fake.emit({type:"permission.asked",data:{id:"per_1",sessionID:"ses_main",action:"shell",resources:["npm test"],save:[],metadata:{command:"npm test"}}});
    await eventually(()=>fake.called("permission.reply").length===1);
    assert.deepEqual(fake.called("permission.reply")[0],{sessionID:"ses_main",requestID:"per_1",decision:"reject",message:`The shell request (npm test) was declined. The user said: ${NOTE}`});
    assert.match(fake.called("session.synthetic")[0].text,/The user said: Use yarn here, not npm\./);
  }finally{await session.close()}
});
