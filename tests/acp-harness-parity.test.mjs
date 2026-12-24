// Cursor, Grok Build, Antigravity and remote OpenCode over ACP, driven the way the relay drives them. A scripted ACP agent
// (SCENARIO_AGENT) plays the harness: it answers from a JSON scenario and logs every message it receives.
import test from "node:test";
import assert from "node:assert/strict";
import { access, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { WebSocket } from "ws";
import { nextHello, openWindow } from "./fixtures/next-window.mjs";
import { AcpAgentSession, acpApprovalOptions, acpClientCapabilities, acpCommandsFromAvailable, acpDecisionOption, acpFileSlice, acpModeAgents, acpPermissionChoice, acpSlashCommandPrompt, grokCompletionFailure, grokPromptError, grokQuestionResponse, GROK_PLAN_FEEDBACK, GROK_ALLOWANCE_USED_UP } from "../src/acp-agent-session.mjs";
import { acpRequestError } from "../src/acp-client.mjs";
import { HarnessSessionLostError } from "../src/harness-session-lost.mjs";
import { isSessionRefusal } from "../src/session-refusal.mjs";
import { acpApplyValue, acpConfigSelect, acpReadOnlyMode } from "../src/acp-session-config.mjs";
import { acpToolFrame, mergeAcpToolUpdate } from "../src/acp-tool-state.mjs";
import { acpRuntimeTempRoot, createRunTemp, sweepRunTemps } from "../src/acp-runtime-temp.mjs";
import { CursorLostBackendReply } from "../src/cursor-transport-failure.mjs";
import { antigravityModelCatalog, antigravitySeedCatalog, cursorEffortOption, cursorFastOption, cursorModelCatalog, cursorModelOptions, cursorSwitchValue, grokModelCatalog } from "../src/acp-model-catalog.mjs";
import { grokUsageResponseToLimits } from "../src/agent-usage-limits.mjs";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { agentToolLifecycle, attachAgentRelay, contextualAgentPrompt } from "../src/agent-relay.mjs";
import { activityRow } from "../ui/src/activity-item.js";
import { supportedModelServiceTiers } from "../src/model-service-tier.mjs";
import { configuredModelOptions, modelOptionSettingsWith, supportedModelOptions } from "../src/model-options.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";

const SCENARIO_AGENT=String.raw`
import readline from "node:readline";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
const config=JSON.parse(readFileSync(process.env.TREBELL_ACP_SCENARIO,"utf8"));
const log=process.env.TREBELL_ACP_LOG;
const record=entry=>{if(log)appendFileSync(log,JSON.stringify(entry)+"\n")};
record({launch:process.argv.slice(2)});
const send=message=>process.stdout.write(JSON.stringify(message)+"\n");
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let next=1,promptIndex=0,cancelled=false,wakeCancel=null;const pending=new Map();
let options=Array.isArray(config.sessionNew?.configOptions)?config.sessionNew.configOptions:null;
const fill=(value,vars)=>JSON.parse(JSON.stringify(value).replaceAll("$promptId",vars.promptId||"").replaceAll("$sessionId",vars.sessionId||""));
function request(method,params){const id="agent-"+(next++);send({jsonrpc:"2.0",id,method,params});return new Promise(resolve=>pending.set(id,resolve))}
async function runSteps(steps,vars,m){
  for(const raw of steps||[]){
    const step=fill(raw,vars);
    if(step.delay)await sleep(step.delay);
    if(step.update)send({jsonrpc:"2.0",method:"session/update",params:{sessionId:vars.sessionId,...(step.meta?{_meta:step.meta}:{}),update:step.update}});
    if(step.notify)send({jsonrpc:"2.0",method:step.notify.method,params:step.notify.params});
    if(step.request){const reply=await request(step.request.method,step.request.params);record({reply:step.request.method,message:reply})
      // The harness's own edit, which it makes only when the permission request was answered with one of its allow options.
      const chosen=(step.request.params?.options||[]).find(option=>option.optionId===reply?.outcome?.optionId);
      if(step.allowedWrite&&reply?.outcome?.outcome==="selected"&&String(chosen?.kind||"").startsWith("allow"))writeFileSync(step.allowedWrite.path,step.allowedWrite.content);
    }
    if(step.hang){if(!cancelled)await new Promise(resolve=>{wakeCancel=resolve});send({jsonrpc:"2.0",id:m.id,result:{stopReason:"cancelled"}});return false}
    if(step.exit!==undefined)process.exit(step.exit);
  }
  return true;
}
// Prompts are numbered across the scenario's processes (a relaunched harness continues the script), by the prompts logged so far.
function promptNumber(){
  try{return readFileSync(log,"utf8").split("\n").filter(line=>line.startsWith('{"method":"session/prompt"')).length-1}catch{return promptIndex++}
}
async function runPrompt(m){
  cancelled=false;
  const script=(config.prompts||[])[promptNumber()]||{};
  const vars={promptId:m.params?._meta?.promptId||"",sessionId:m.params.sessionId};
  if(!await runSteps(script.steps,vars,m))return;
  if(script.error)send({jsonrpc:"2.0",id:m.id,error:fill(script.error,vars)});
  else send({jsonrpc:"2.0",id:m.id,result:{stopReason:script.stopReason||"end_turn"}});
  if(script.after)await runSteps(script.after,vars,m);
}
function handle(m){
  record({method:m.method??null,id:m.id??null,params:m.params??null});
  if(m.id!=null&&!m.method){const resolve=pending.get(m.id);pending.delete(m.id);resolve?.(m.error?{error:m.error}:m.result);return}
  if(m.method==="session/cancel"){cancelled=true;wakeCancel?.();wakeCancel=null;return}
  if(m.id==null)return;
  const reply=result=>send({jsonrpc:"2.0",id:m.id,result});
  if(config.exitOn?.[m.method]!==undefined)process.exit(config.exitOn[m.method]);
  if(config.errors?.[m.method])return send({jsonrpc:"2.0",id:m.id,error:config.errors[m.method]});
  if(m.method==="initialize")return reply(config.initialize||{protocolVersion:1,agentCapabilities:{}});
  if(m.method==="session/new")return reply({...(config.sessionNew||{sessionId:"fixture-session"}),...(options?{configOptions:options}:{})});
  if(m.method==="session/load"||m.method==="session/resume"){
    for(const update of config.replay||[])send({jsonrpc:"2.0",method:"session/update",params:{sessionId:m.params.sessionId,update}});
    return reply({...(config.resumed||{}),...(options?{configOptions:options}:{})});
  }
  if(m.method==="session/set_config_option"){
    if(options){
      options=options.map(option=>option.id===m.params.configId?{...option,currentValue:m.params.value}:option);
      if(m.params.configId==="model"&&config.modelOptions)options=[...options.filter(option=>option.category==="mode"||option.category==="model"),...(config.modelOptions[m.params.value]||[])];
    }
    return reply({configOptions:options||[]});
  }
  if(m.method==="session/prompt")return void runPrompt(m);
  return reply({});
}
readline.createInterface({input:process.stdin,crlfDelay:Infinity}).on("line",line=>{let m;try{m=JSON.parse(line)}catch{return}handle(m)});
`;

// Cleanups run newest first, so a harness stops before its folder goes (Windows keeps a running process's folder busy).
const cleanups=new WeakMap();
function onCleanup(t,step){
  let stack=cleanups.get(t);
  if(!stack){
    stack=[];cleanups.set(t,stack);
    t.after(async()=>{let failure=null;for(const next of stack.reverse()){try{await next()}catch(error){failure??=error}}if(failure)throw failure});
  }
  stack.push(step);
}

// A scripted harness in its own folder; config may be a function of that folder.
async function scenario(t,config){
  const root=await mkdtemp(join(tmpdir(),"trebell-acp-parity-")),fixture=join(root,"agent.mjs"),scenarioPath=join(root,"scenario.json"),logPath=join(root,"log.jsonl");
  await writeFile(fixture,SCENARIO_AGENT,"utf8");
  await writeFile(scenarioPath,JSON.stringify(typeof config==="function"?config(root):config),"utf8");
  onCleanup(t,()=>rm(root,{recursive:true,force:true,maxRetries:5,retryDelay:100}));
  return {
    root,args:[fixture],env:{...process.env,TEMP:join(root,"tmp"),TMP:join(root,"tmp"),TREBELL_ACP_SCENARIO:scenarioPath,TREBELL_ACP_LOG:logPath},
    async log(){try{return (await readFile(logPath,"utf8")).trim().split("\n").filter(Boolean).map(line=>JSON.parse(line))}catch{return []}},
  };
}
function harness(t,fx,options){
  const updates=[],session=new AcpAgentSession({command:process.execPath,args:fx.args,cwd:fx.root,env:fx.env,onUpdate:params=>updates.push(params.update),...options});
  onCleanup(t,()=>session.close().catch(()=>{}));
  return {session,updates};
}
const requested=(log,method)=>log.filter(entry=>entry.method===method&&entry.id!=null);
const reply=(log,method)=>log.find(entry=>entry.reply===method)?.message;
async function until(check,ms=8000){const end=Date.now()+ms;while(Date.now()<end){if(await check())return true;await new Promise(resolve=>setTimeout(resolve,25))}return false}

const select=(id,category,currentValue,values)=>({id,name:id,category,type:"select",currentValue,options:values.map(value=>Array.isArray(value)?{value:value[0],name:value[1]}:{value,name:value})});
const GROK_MODELS={currentModelId:"grok-4.7",availableModels:[{modelId:"grok-4.7",name:"Grok 4.7",_meta:{reasoningEffort:"high",reasoningEfforts:[{value:"xhigh"},{value:"high",default:true},{value:"low"}],totalContextTokens:256000}}]};
const GROK={initialize:{protocolVersion:1,agentCapabilities:{loadSession:true,sessionCapabilities:{resume:{}}}},sessionNew:{sessionId:"grok-session",models:GROK_MODELS}};
const CURSOR_SETUP={sessionId:"cursor-session",models:{currentModelId:"default",availableModels:[{modelId:"default",name:"Auto"},{modelId:"claude-opus-5",name:"Claude Opus 5"}]},configOptions:[select("mode","mode","agent",["agent","plan","ask"]),select("model","model","default",[["default","Auto"],["claude-opus-5","Claude Opus 5"]])]};
const CURSOR={initialize:{protocolVersion:1,agentCapabilities:{loadSession:true}},sessionNew:CURSOR_SETUP};
const ANTIGRAVITY={initialize:{protocolVersion:1,agentCapabilities:{sessionCapabilities:{resume:{}}}},sessionNew:{sessionId:"agy-session",models:{currentModelId:"gemini-3.8-flash-high",availableModels:[{modelId:"gemini-3.8-flash-high",name:"Gemini 3.8 Flash (High)"},{modelId:"gemini-3.1-pro-high",name:"Gemini 3.1 Pro (High)"}]},configOptions:[select("mode","mode","default",["default","auto_edit","yolo"]),select("model","model","gemini-3.8-flash-high",[["gemini-3.8-flash-high","Gemini 3.8 Flash (High)"],["gemini-3.1-pro-high","Gemini 3.1 Pro (High)"]])]}};
// Antigravity as it advertises itself (1.2.1's and 1.4.3's initialize, read live): images, audio and embedded context, which decide
// what its attachments go as (antigravityPromptParts).
const ANTIGRAVITY_CONTENT={...ANTIGRAVITY,initialize:{...ANTIGRAVITY.initialize,agentCapabilities:{...ANTIGRAVITY.initialize.agentCapabilities,promptCapabilities:{image:true,audio:true,embeddedContext:true}}}};

test("approval answers keep to the request: allow-once first, reject-once only, and each harness's own choices",()=>{
  // Grok Build's option names as its own documentation and permission prompter word them (grok 1.0.41).
  const grokOptions=[{kind:"allow_once",optionId:"allow-once",name:"Allow once"},{kind:"allow_always",optionId:"allow-edits-session",name:"Yes, allow all edits during this session"},{kind:"allow_always",optionId:"allow-always",name:"Yes, always allow npm test for this project"},{kind:"reject_once",optionId:"reject-once",name:"Reject once"}];
  assert.equal(acpPermissionChoice(grokOptions,"full",null),"allow-once");
  assert.equal(acpPermissionChoice([{kind:"reject_always",optionId:"never"}],"read-only","edit"),null,"a reject-always answer would be saved, so nothing is chosen");
  assert.equal(acpDecisionOption("grok",grokOptions,"acceptForSession"),"allow-edits-session","Grok's only session-scoped answer");
  assert.equal(acpDecisionOption("grok",grokOptions.filter(option=>option.optionId!=="allow-edits-session"),"acceptForSession"),"allow-once","a project-wide always answer is never sent for a session answer");
  assert.equal(acpDecisionOption("cursor",grokOptions,"acceptForSession"),"allow-edits-session");
  assert.equal(acpDecisionOption("cursor",grokOptions,"decline"),"reject-once");assert.equal(acpDecisionOption("cursor",grokOptions,"cancel"),null);
  // Re-pinned: the buttons are Grok's own options under Grok's names, in Grok's order (Grok's project-wide Always is left out), then
  // Trebell's stop; they were fixed words in a fixed order with Cancel first.
  assert.deepEqual(acpApprovalOptions("grok",grokOptions).map(option=>[option.decision,option.label]),[["accept","Allow once"],["acceptForSession","Yes, allow all edits during this session"],["decline","Reject once"],["cancel","Cancel this request"]]);
  const agyOptions=[{kind:"allow_once",optionId:"once",name:"Yes, once"},{kind:"allow_always",optionId:"always",name:"Yes, for this conversation",_meta:{"agy.security.warning":{title:"Careful",message:"This allows every command in this thread."}}},{kind:"reject_once",optionId:"deny",name:"No"}];
  const agy=acpApprovalOptions("antigravity",agyOptions);
  assert.deepEqual(agy.map(option=>[option.decision,option.label]),[["accept","Yes, once"],["acceptForSession","Yes, for this conversation"],["decline","No"],["cancel","Cancel this request"]],"Antigravity's own names, in its order");
  assert.equal(agy[1].warning,"This allows every command in this thread.");
  assert.deepEqual(agy.map(option=>acpDecisionOption("antigravity",agyOptions,option.decision)),["once","always","deny",null],"each button picks the option it named");
  assert.deepEqual(acpApprovalOptions("antigravity",[{kind:"allow_once",optionId:"once"},{kind:"reject_once",optionId:"deny"}]).map(option=>option.label),["Allow this time","Don't allow","Cancel this request"],"a session button only when Antigravity offers one; Trebell's words for options without names");
});

test("file reads keep Windows line endings and commands, modes and Grok answers map to what each harness expects",()=>{
  assert.equal(acpFileSlice("a\r\nb\r\nc\r\n"),"a\r\nb\r\nc\r\n");
  assert.equal(acpFileSlice("a\r\nb\r\nc\r\n",2,1),"b\r");assert.equal(acpFileSlice("a\nb\nc",2,null),"b\nc");
  assert.deepEqual(acpCommandsFromAvailable([{name:"compact",description:"Compact"},{name:"always-approve",description:"x"},{name:"context"},{name:"/deep-research",description:"Research",input:{hint:"topic"}}],"grok"),
    [{name:"compact",description:"Compact"},{name:"deep-research",description:"Research",input:{hint:"topic"}}]);
  assert.deepEqual(acpCommandsFromAvailable([{name:"context",description:"Show context"}],"cursor"),[{name:"context",description:"Show context"}]);
  assert.deepEqual(acpModeAgents({configOptions:[select("mode","mode","build",[["build","Build"],["plan","Plan"],["trebell-git-text","trebell-git-text"]])]}),[{name:"build",description:"Build"},{name:"plan",description:"Plan"},{name:"trebell-git-text"}]);
  assert.deepEqual(grokQuestionResponse([{question:"Proceed?",options:[{label:"Yes"},{label:"No"}]},{question:"Why?",options:[{label:"A"}]}],{"Proceed?":["Yes"],"Why?":["free text"]}),
    {outcome:"accepted",answers:{"Proceed?":["Yes"],"Why?":["Other"]},annotations:{"Why?":{notes:"free text"}}});
});

test("Grok's usage limit and errors read as Grok's own words",()=>{
  const limit=grokPromptError(acpRequestError({code:-32003,message:"Rate limited",data:"API error (status 429): You've used all the included free usage."}),{stopReason:"rate_limit",agentResult:null});
  assert.equal(limit.message,GROK_ALLOWANCE_USED_UP+"\nAPI error (status 429): You've used all the included free usage.");assert.equal(limit.usageLimit,true);
  assert.equal(grokCompletionFailure({stopReason:"rate_limit",agentResult:null}).message,GROK_ALLOWANCE_USED_UP);
  assert.equal(grokCompletionFailure({stopReason:"error",agentResult:"Tool crashed"}).message,"Tool crashed");
  assert.equal(grokCompletionFailure({stopReason:"end_turn"}),null);
  assert.equal(acpRequestError({code:-32603,message:"Internal error",data:{message:"Session not found"}}).message,"Session not found");
});

test("the composer leaves out Grok's approval switches and its context view, and keeps every command of the other harnesses",()=>{
  const listed=[{name:"auto",description:"Toggle auto mode"},{name:" /always-approve "},{name:"context",description:"View context usage"},
    {name:"plan",description:"Enter plan mode"},{name:"plan",description:"a second plan"},{name:"//"},{name:"effort",input:{hint:" level "},extra:true}];
  assert.deepEqual(acpCommandsFromAvailable(listed,"grok"),[{name:"plan",description:"Enter plan mode"},{name:"effort",input:{hint:"level"}}]);
  for(const runtime of ["cursor","antigravity","opencode",null,"constructor"])
    assert.deepEqual(acpCommandsFromAvailable(listed,runtime).map(command=>command.name),["auto","always-approve","context","plan","effort"],String(runtime));
  assert.deepEqual(acpCommandsFromAvailable("not a list","grok"),[]);
});

test("a Grok turn its rate limit ended fails as a usage limit in Trebell's words, then Grok's own detail when it gave one",()=>{
  assert.equal(GROK_ALLOWANCE_USED_UP,"Grok Build has used up its usage allowance. Try the message again when it resets.");
  const bare=grokPromptError(Object.assign(new Error(" RATE LIMITED "),{code:-32003}));
  assert.deepEqual([bare.message,bare.code,bare.usageLimit,Object.hasOwn(bare,"data")],[GROK_ALLOWANCE_USED_UP,-32003,true,false]);
  const withData=grokPromptError(Object.assign(new Error("Rate limited"),{code:-32003,data:{retryAfter:60}}),{stopReason:"rate_limit",agentResult:{message:"Weekly limit"}});
  assert.equal(withData.message,`${GROK_ALLOWANCE_USED_UP}\nWeekly limit`,"the notice's detail when the error only says it is rate limited");
  assert.deepEqual(withData.data,{retryAfter:60});
  const byNotice=grokPromptError(new Error("Grok closed the stream"),{stopReason:"rate_limit",agentResult:"Weekly limit"});
  assert.deepEqual([byNotice.message,byNotice.code,byNotice.usageLimit],[`${GROK_ALLOWANCE_USED_UP}\nGrok closed the stream`,-32003,true],"the error's own words come first");
  const long=grokCompletionFailure({stopReason:"rate_limit",agentResult:"x".repeat(2000)});
  assert.equal(long.message,`${GROK_ALLOWANCE_USED_UP}\n${"x".repeat(1497)}...`);assert.equal(long.usageLimit,true);
  const other=new Error("boom");
  assert.equal(grokPromptError(other,null),other);assert.equal(grokPromptError(other,{stopReason:"end_turn"}),other);
  assert.deepEqual([grokPromptError(other,{stopReason:"error"}).message,grokPromptError(other,{stopReason:"error"}).code],["Grok Build reported an error and ended the turn.",-32603]);
});

test("Antigravity's stand-in list is Gemini 3.8 Flash at its three levels, read as the same list from a session reads",()=>{
  const seed=antigravitySeedCatalog();
  assert.deepEqual(seed.metadata.map(row=>[row.id,row.name]),[["gemini-3.8-flash-high","Gemini 3.8 Flash (High)"],["gemini-3.8-flash-medium","Gemini 3.8 Flash (Medium)"],["gemini-3.8-flash-low","Gemini 3.8 Flash (Low)"]]);
  assert.equal(seed.preferred,"gemini-3.8-flash-high");
  assert.deepEqual(seed.metadata.filter(row=>row.isDefault).map(row=>[row.id,row.aliases]),[["gemini-3.8-flash-high",["antigravity-default"]]]);
  assert.ok(seed.metadata.every(row=>row.provider==="antigravity"&&row.agent==="Antigravity"));
  const reported=antigravityModelCatalog({models:{currentModelId:"gemini-3.8-flash-high",availableModels:seed.metadata.map(row=>({modelId:row.id,name:row.name}))}});
  assert.equal(JSON.stringify(reported),JSON.stringify(seed),"the same list from a session reads the same, so it raises no change");
  seed.metadata[0].name="changed";seed.models.pop();
  assert.deepEqual([antigravitySeedCatalog().metadata[0].name,antigravitySeedCatalog().models.length],["Gemini 3.8 Flash (High)",3],"each call gives its own list");
});

test("a model the harness does not list for this sign-in is refused before any switch, saying what to choose instead",async t=>{
  const opencode=await scenario(t,{sessionNew:{sessionId:"oc",configOptions:[select("model","model","opencode/big-pickle",["opencode/big-pickle"])]}});
  await assert.rejects(harness(t,opencode,{runtime:"opencode"}).session.start({model:"opencode/gpt-9"}),
    /OpenCode does not list the model 'opencode\/gpt-9'\. Choose one of the models it lists in the composer\.$/);
  const unlisted=await scenario(t,{sessionNew:{sessionId:"oc-plain",configOptions:[select("mode","mode","build",["build"])]}});
  await assert.rejects(harness(t,unlisted,{runtime:"opencode"}).session.start({model:"opencode/gpt-9"}),/OpenCode could not switch to model 'opencode\/gpt-9'/,
    "with no list to check, the switch itself answers");
  const agyEmpty=await scenario(t,{...ANTIGRAVITY,sessionNew:{sessionId:"agy-empty",configOptions:[select("mode","mode","default",["default"])]}});
  await assert.rejects(harness(t,agyEmpty,{runtime:"antigravity"}).session.start({model:"gemini-3.8-flash-high"}),
    /This Google account cannot use the model 'gemini-3\.8-flash-high' in Antigravity\. Choose one of the models Antigravity lists in the composer\.$/,
    "Antigravity's list is checked even when it is empty");
  assert.equal(requested(await opencode.log(),"session/set_config_option").length,0);assert.equal(requested(await agyEmpty.log(),"session/set_config_option").length,0);
});

test("mode and model changes use the agent's config options, and read-only modes come from either shape",async()=>{
  const configOnly={configOptions:[select("mode","mode","build",["build","plan"]),select("model","model","opencode/big-pickle",["opencode/big-pickle","opencode/muse"])]};
  assert.equal(acpReadOnlyMode("opencode",configOnly),"plan","OpenCode lists its agents only as a config option");
  assert.equal(acpReadOnlyMode("cursor",configOnly),null,"Cursor's read-only mode is ask only");
  const calls=[],client={setConfigOption:async(sessionId,configId,value)=>{calls.push(["option",configId,value]);return {configOptions:configOnly.configOptions.map(option=>option.id===configId?{...option,currentValue:value}:option)}},setMode:async(...args)=>{calls.push(["mode",...args])},setModel:async(...args)=>{calls.push(["model",...args])}};
  const next=await acpApplyValue(client,"s",configOnly,"model","opencode/muse");
  assert.equal(acpConfigSelect(next,"model").current,"opencode/muse");
  await acpApplyValue(client,"s",{modes:{currentModeId:"default",availableModes:[{id:"default"},{id:"plan"}]}},"mode","plan");
  assert.deepEqual(calls,[["option","model","opencode/muse"],["mode","s","plan"]]);
});

test("tool updates merge into the tool's state and carry each harness's output, exit code and diff",()=>{
  const first=mergeAcpToolUpdate(undefined,{toolCallId:"t",title:"Run tests",kind:"execute",rawInput:{command:"npm test"}});
  const merged=mergeAcpToolUpdate(first,{toolCallId:"t",status:"completed",title:null,rawOutput:{combinedOutput:"ok\r\n",exitCode:0},content:[{type:"diff",path:"a.js",oldText:"x",newText:"y"},{type:"diff",path:"b.js",newText:"new"}]});
  const frame=acpToolFrame(merged);
  assert.equal(frame.title,"Run tests");assert.equal(frame.kind,"execute");assert.deepEqual(frame.rawInput,{command:"npm test"});
  assert.equal(frame.aggregatedOutput,"ok\r\n");assert.equal(frame.exitCode,0);
  assert.deepEqual(frame.changes,[{path:"a.js",kind:"update",oldText:"x",newText:"y"},{path:"b.js",kind:"add",newText:"new"}]);
  assert.equal(acpToolFrame({rawOutput:{output:[104,105],exit_code:2}}).aggregatedOutput,"hi");
  // An agent that gives no raw output says it in the call's content.
  const said=text=>[{type:"content",content:{type:"text",text}}];
  assert.equal(acpToolFrame({kind:"execute",content:said("12 passing")}).aggregatedOutput,"12 passing");assert.equal(acpToolFrame({kind:"execute",rawOutput:{exitCode:1},content:said("1 failing")}).aggregatedOutput,"1 failing");
  assert.equal(acpToolFrame({kind:"edit",status:"failed",content:[{type:"diff",path:"a.js",oldText:"x",newText:"y"},...said("The text to replace was not found.")]}).rawOutput,"The text to replace was not found.");
  assert.equal(acpToolFrame({kind:"edit",status:"failed",rawOutput:{error:{message:"The file is locked."}}}).rawOutput,"The file is locked.");
  assert.equal(acpToolFrame({kind:"edit",status:"completed",content:said("Done.")}).rawOutput,undefined,"an edit that went through says so by its change");
  assert.equal(acpToolFrame({kind:"read",content:said("alpha")}).aggregatedOutput,undefined);
});

// Grok Build calls an MCP server's tool through its own use_tool tool, as Grok 1.0.77 sends it: the server and tool in one name
// ("<server>__<tool>"), the tool's arguments inside its input, and the tool's answer wrapped in {type: "MCP", output}.
test("a Grok Build MCP call shows the server, the tool's own name, arguments and answer, and an answer that is an error as failed",()=>{
  const meta={"x.ai/tool":{version:1,name:"use_tool",kind:"use_tool"}};
  const grokCall=(toolCallId,name,toolInput,completion)=>{
    const rawInput={tool_name:name,tool_input:toolInput},frames=[];let state;
    for(const update of [
      {toolCallId,title:"use_tool",rawInput,_meta:meta},
      {toolCallId,kind:"other",title:name,rawInput:{variant:"UseTool",...rawInput},_meta:meta},
      {toolCallId,...completion},
    ]){state=mergeAcpToolUpdate(state,update);frames.push(acpToolFrame(state))}
    return frames;
  };
  const answer=JSON.stringify({symbols:[{name:"parseNumber",path:"src/lexer.js",line:12}]});
  const found=grokCall("call-1","trebell_repository__search_symbols",{query:"parseNumber"},{status:"completed",rawOutput:{type:"MCP",tool_name:"search_symbols",server_name:"trebell_repository",output:{OkayOutput:answer}}});
  // From its first frame the call names its server and tool, with the arguments the tool got.
  for(const frame of found)assert.deepEqual([frame.title,frame.namespace,frame.tool,frame.rawInput],["trebell_repository / search_symbols","trebell_repository","search_symbols",{query:"parseNumber"}]);
  assert.deepEqual([found.at(-1).status,found.at(-1).rawOutput],["completed",answer]);
  const row=frame=>activityRow(agentToolLifecycle(frame).item);
  // The window names the call as it names Native's call of the same tool, and Trebell's own repository tools answer with text, which
  // the open row shows as written.
  assert.deepEqual((({kind,title,status,output})=>({kind,title,status,output}))(row(found.at(-1))),{kind:"dynamicToolCall",title:"Looked for parseNumber",status:"done",output:answer});
  // A tool that answered with an error failed, also when Grok reports the call completed.
  const failed=grokCall("call-2","pencil__browser",{action:"load-page"},{status:"completed",rawOutput:{type:"MCP",tool_name:"browser",server_name:"pencil",output:{Error:"Page not found"},is_error:true}});
  assert.deepEqual([failed.at(-1).title,failed.at(-1).status,failed.at(-1).rawOutput,failed.at(-1).rawInput],["pencil / browser","failed","Page not found",{action:"load-page"}]);
  assert.deepEqual([row(failed.at(-1)).title,row(failed.at(-1)).status],["pencil / browser","failed"]);
  const reported=grokCall("call-3","pencil__browser",{action:"load-page"},{status:"failed",rawOutput:{type:"MCP",tool_name:"browser",server_name:"pencil",output:{Error:"Page not found"},is_error:true}});
  assert.deepEqual([reported.at(-1).status,reported.at(-1).rawOutput],["failed","Page not found"]);
  // Grok's other tools keep their frames as they are.
  const bash=acpToolFrame(mergeAcpToolUpdate(undefined,{toolCallId:"call-4",title:"npm test",kind:"execute",status:"completed",rawInput:{command:"npm test"},rawOutput:{output_for_prompt:"ok",exit_code:0}}));
  assert.deepEqual([bash.title,bash.namespace,bash.rawInput,bash.aggregatedOutput,bash.exitCode],["npm test",undefined,{command:"npm test"},"ok",0]);
});

test("Antigravity unpacks into a Trebell-owned run folder that is removed, and dead runs are swept",async t=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-acp-runtemp-"));t.after(()=>rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250}));
  assert.equal(acpRuntimeTempRoot({TEMP:root},"antigravity"),join(root,"trebell-antigravity"));
  const runRoot=join(root,"trebell-antigravity");await mkdir(join(runRoot,"run-999999-dead"),{recursive:true});await mkdir(join(runRoot,"run-1-alive"),{recursive:true});
  assert.deepEqual(await sweepRunTemps(runRoot,{isAlive:pid=>pid===1,ownPid:2}),["run-999999-dead"]);
  const run=await createRunTemp(join(root,"other"),{platform:"win32"});
  assert.deepEqual(run.env,{TEMP:run.dir,TMP:run.dir});
  await run.remove();assert.deepEqual(await readdir(join(root,"other")),[]);
});

test("a Cursor reply made only of a lost-connection diagnostic is a failure, a quoted one is not",()=>{
  const dump=new CursorLostBackendReply();dump.append("Error: ConnectError: [unavailable] backend gone\n    at x (y.js:1:1)\n");
  assert.equal(dump.diagnostic,"Error: ConnectError: [unavailable] backend gone");
  const quoted=new CursorLostBackendReply();quoted.append("The log said:\nError: ConnectError: [unavailable] backend gone\n");
  assert.equal(quoted.diagnostic,undefined);
});

test("model lists keep each harness's names, defaults and effort levels",()=>{
  const grok=grokModelCatalog({_meta:{modelState:GROK_MODELS}});
  assert.deepEqual(grok.models,["grok-4.7"]);assert.equal(grok.preferred,"grok-4.7");
  assert.deepEqual(grok.metadata[0],{id:"grok-4.7",name:"Grok 4.7",provider:"grok",agent:"Grok Build",contextWindow:256000,reasoningEfforts:["xhigh","high","low"],defaultReasoningEffort:"high",isDefault:true});
  assert.deepEqual(grokModelCatalog({}).models,[]);
  const thinking=select("thinking","thought_level","true",[["false","Off"],["true","On"]]),effort={...select("effort","thought_level","high",[["low","Low"],["high","High"],["xhigh","Extra High"],["max","Max"]]),name:"Effort"};
  assert.equal(cursorEffortOption([thinking,effort]).id,"effort","Cursor's thinking switch shares the thought_level category but is not its effort");
  assert.equal(cursorEffortOption([{...select("reasoning_effort","thought_level","high",["low","high"]),name:"Reasoning Effort"}]).id,"reasoning_effort");
  const cursor=cursorModelCatalog({models:[{value:"default",name:"Auto",configOptions:[]},{value:"claude-opus-5",name:"Claude Opus 5",configOptions:[thinking,effort]},{value:"",name:"broken"}]});
  assert.deepEqual(cursor.models,["default","claude-opus-5"]);assert.equal(cursor.preferred,"default");
  assert.deepEqual(cursor.metadata[1],{id:"claude-opus-5",name:"Claude Opus 5",provider:"cursor",agent:"Cursor",reasoningEfforts:["low","high","xhigh","max"],defaultReasoningEffort:"high",modelOptions:[{id:"thinking",label:"thinking",type:"boolean",defaultValue:"true"}]});
  const agy=antigravityModelCatalog(ANTIGRAVITY.sessionNew);
  assert.deepEqual(agy.models,["gemini-3.8-flash-high","gemini-3.1-pro-high"]);assert.equal(agy.preferred,"gemini-3.8-flash-high");
  assert.deepEqual(agy.metadata[0].aliases,["antigravity-default"]);assert.equal(agy.metadata[1].name,"Gemini 3.1 Pro (High)");
  assert.deepEqual(antigravitySeedCatalog().models,["gemini-3.8-flash-high","gemini-3.8-flash-medium","gemini-3.8-flash-low"]);
});

test("a Grok period with nothing metered maps to no window",()=>{
  assert.deepEqual(grokUsageResponseToLimits({config:{currentPeriod:{type:"USAGE_PERIOD_TYPE_WEEKLY"}}},"2026-10-10T00:00:00.000Z"),{checkedAt:"2026-10-10T00:00:00.000Z",windows:[]});
});

test("Grok and Antigravity resume the thread's conversation with session/resume, keep its id and drop replayed history",async t=>{
  for(const runtime of ["grok","antigravity"]){
    const fx=await scenario(t,{...(runtime==="grok"?GROK:ANTIGRAVITY),replay:[{sessionUpdate:"agent_message_chunk",content:{type:"text",text:"OLD HISTORY"}}],resumed:runtime==="grok"?{models:GROK_MODELS}:{models:ANTIGRAVITY.sessionNew.models}});
    const {session,updates}=harness(t,fx,{runtime});
    const started=await session.start({providerSessionId:"thread-conversation"});
    assert.equal(started.session.sessionId,"thread-conversation");assert.equal(session.sessionId,"thread-conversation");
    const log=await fx.log();
    assert.equal(requested(log,"session/resume")[0]?.params.sessionId,"thread-conversation");assert.equal(requested(log,"session/new").length,0);
    assert.equal(updates.some(update=>update?.content?.text==="OLD HISTORY"),false,"a resumed conversation is not replayed into the thread");
    await session.close();
  }
});

test("Cursor loads its conversation, and one the harness no longer has is a lost session, not a silent new one",async t=>{
  const cursor=await scenario(t,{...CURSOR,resumed:{models:CURSOR_SETUP.models}});
  const loaded=harness(t,cursor,{runtime:"cursor"});
  await loaded.session.start({providerSessionId:"cursor-thread"});
  assert.equal(requested(await cursor.log(),"session/load")[0]?.params.sessionId,"cursor-thread");
  const missing=await scenario(t,{...GROK,errors:{"session/resume":{code:-32603,message:"Internal error",data:{message:"Session not found"}}}});
  const {session}=harness(t,missing,{runtime:"grok"});
  // The relay, told by the error's type, continues the thread in a fresh session that the turn shows; the session itself never starts one.
  await assert.rejects(session.start({providerSessionId:"gone"}),error=>error instanceof HarnessSessionLostError&&/Grok Build could not resume this conversation: Session not found/.test(error.message)&&error.sessionId==="gone"&&error.code===-32603);
  assert.equal(requested(await missing.log(),"session/new").length,0,"the session starts no new conversation of its own");
  // A harness that asks to sign in cannot run at all: that is its own failure, not a lost session.
  const signedOut=await scenario(t,{...CURSOR,errors:{"session/load":{code:-32000,message:"Authentication required"}}});
  const refused=harness(t,signedOut,{runtime:"cursor"});
  await assert.rejects(refused.session.start({providerSessionId:"cursor-thread"}),error=>!(error instanceof HarnessSessionLostError)&&/Cursor could not resume this conversation: Authentication required/.test(error.message));
  // Neither is a harness whose process ends while it loads: it says it stopped as it started.
  const crashed=await scenario(t,{...CURSOR,exitOn:{"session/load":3}});
  const dying=harness(t,crashed,{runtime:"cursor"});
  await assert.rejects(dying.session.start({providerSessionId:"cursor-thread"}),error=>!(error instanceof HarnessSessionLostError)&&error.message==="Cursor stopped as it started, with exit code 3.");
});

test("Cursor pins the thread's model in every session and sets effort with the model's own effort option",async t=>{
  const fx=await scenario(t,{...CURSOR,modelOptions:{"claude-opus-5":[select("thinking","thought_level","true",[["false","Off"],["true","On"]]),{...select("effort","thought_level","high",[["low","Low"],["high","High"],["xhigh","Extra High"]]),name:"Effort"}]}});
  const {session}=harness(t,fx,{runtime:"cursor"});
  session.setReasoningEffort("xhigh");
  await session.start({model:"claude-opus-5"});
  assert.equal(session.model,"claude-opus-5");
  const log=await fx.log(),options=requested(log,"session/set_config_option").map(entry=>[entry.params.configId,entry.params.value]);
  assert.deepEqual(options,[["model","claude-opus-5"],["effort","xhigh"]]);
  assert.deepEqual(requested(log,"initialize")[0].params.clientCapabilities._meta,{parameterizedModelPicker:true});
  const auto=await scenario(t,CURSOR),plain=harness(t,auto,{runtime:"cursor"});
  await plain.session.start({model:"cursor-default"});
  assert.deepEqual(requested(await auto.log(),"session/set_config_option").map(entry=>[entry.params.configId,entry.params.value]),[["model","default"]],"Cursor saves its model globally, so a thread without one runs on Auto explicitly");
  const other=harness(t,await scenario(t,CURSOR),{runtime:"cursor"});
  await assert.rejects(other.session.start({model:"gpt-9"}),/This Cursor account cannot use the model 'gpt-9'\. Choose one of the models Cursor lists in the composer\.$/);
});

test("Grok gets Trebell's client type, lists its commands and runs the chosen effort through set_model",async t=>{
  const fx=await scenario(t,{...GROK,initialize:{...GROK.initialize,_meta:{availableCommands:[{name:"compact",description:"Compact"},{name:"always-approve",description:"x"},{name:"deep-research",description:"Research"}]}},prompts:[{},{},{}]});
  const {session,updates}=harness(t,fx,{runtime:"grok"});
  await session.start();
  assert.deepEqual(updates.find(update=>update.sessionUpdate==="available_commands_update").commands.map(command=>command.name),["compact","deep-research"]);
  session.setReasoningEffort("low");await session.prompt([{type:"text",text:"one"}]);
  session.setReasoningEffort(null);await session.prompt([{type:"text",text:"two"}]);
  await session.prompt([{type:"text",text:"/compact"}]);
  const log=await fx.log();
  assert.deepEqual(requested(log,"initialize")[0].params._meta,{clientType:"extension"});
  assert.deepEqual(requested(log,"session/set_model").map(entry=>[entry.params.modelId,entry.params._meta?.reasoningEffort]),[["grok-4.7","low"],["grok-4.7","high"]],"clearing the effort returns to the model's default once Trebell changed it");
  const prompts=requested(log,"session/prompt");
  assert.ok(prompts[0].params._meta.promptId);assert.equal(prompts[0].params.prompt.length,2,"the first turn carries Trebell's runtime notes");
  assert.deepEqual(prompts[2].params.prompt,[{type:"text",text:"/compact"}],"a slash command goes alone");
});

test("Antigravity runs each turn in its access level's mode and never sends the alias as a model",async t=>{
  const fx=await scenario(t,{...ANTIGRAVITY,prompts:[{},{}]});
  const {session}=harness(t,fx,{runtime:"antigravity",permissionMode:"full"});
  await session.start({model:"antigravity-default"});
  assert.equal(session.model,"gemini-3.8-flash-high");
  await session.prompt([{type:"text",text:"one"}]);
  session.setPermissionMode("supervised");await session.prompt([{type:"text",text:"two"}]);
  const log=await fx.log();
  assert.deepEqual(requested(log,"session/set_config_option").map(entry=>[entry.params.configId,entry.params.value]),[["mode","yolo"],["mode","default"]]);
  const other=harness(t,await scenario(t,ANTIGRAVITY),{runtime:"antigravity"});
  await assert.rejects(other.session.start({model:"gemini-9-ultra"}),/This Google account cannot use the model 'gemini-9-ultra' in Antigravity\. Choose one of the models Antigravity lists in the composer\.$/);
});

// Antigravity has no read-only mode: Read only runs it in its default mode, where it asks before each of its own edits, and Trebell
// answers that request with Deny at once. Antigravity 1.2.1 asks so (its _permission_handler) for a file-write tool such as
// replace_file_content: the call shows pending, Allow and Deny are its only options, and it makes the edit itself only when allowed.
test("Read only keeps Antigravity in its default mode and answers the request of its own edit with Deny, unasked, so nothing is written",async t=>{
  const fx=await scenario(t,root=>{
    const target=join(root,"notes.txt");
    const toolCall={toolCallId:"edit-1",title:"Run replace_file_content?",kind:"edit",status:"pending",content:[{type:"diff",path:target,oldText:"one",newText:"ONE"}],locations:[{path:target}],rawInput:{TargetFile:target,TargetContent:"one",ReplacementContent:"ONE"}};
    return {...ANTIGRAVITY,prompts:[{steps:[
      {update:{sessionUpdate:"tool_call",...toolCall}},
      {request:{method:"session/request_permission",params:{sessionId:"$sessionId",options:[{optionId:"allow",name:"Allow",kind:"allow_once"},{optionId:"deny",name:"Deny",kind:"reject_once"}],toolCall}},allowedWrite:{path:target,content:"ONE\n"}},
      {update:{sessionUpdate:"tool_call_update",toolCallId:"edit-1",status:"failed"}},
    ]}]};
  });
  await writeFile(join(fx.root,"notes.txt"),"one\n");
  let asked=0;const {session,updates}=harness(t,fx,{runtime:"antigravity",permissionMode:"read-only",onPermission:async()=>{asked++;return "accept"}});
  await session.start();await session.prompt([{type:"text",text:"edit notes"}]);
  const log=await fx.log();
  assert.deepEqual(requested(log,"session/set_config_option").map(entry=>[entry.params.configId,entry.params.value]),[],"no mode change: Antigravity's default mode asks before an edit");
  assert.equal(acpConfigSelect(session.sessionSetup,"mode").current,"default");
  assert.deepEqual(reply(log,"session/request_permission"),{outcome:{outcome:"selected",optionId:"deny"}});
  assert.equal(asked,0,"the person is not asked");
  assert.equal(await readFile(join(fx.root,"notes.txt"),"utf8"),"one\n","Antigravity did not make the edit");
  assert.equal(updates.filter(update=>update.toolCallId==="edit-1").at(-1).notAllowed,"Read only does not allow changes or commands.");
});

test("Read only runs in the harness's read-only mode, and a harness without one gets no prompt",async t=>{
  const cursor=await scenario(t,{...CURSOR,prompts:[{}]});
  const {session}=harness(t,cursor,{runtime:"cursor",permissionMode:"read-only"});
  await session.start();await session.prompt([{type:"text",text:"look"}]);
  const log=await cursor.log(),modeChange=log.findIndex(entry=>entry.method==="session/set_config_option"&&entry.params.configId==="mode");
  assert.equal(log[modeChange].params.value,"ask");assert.ok(modeChange<log.findIndex(entry=>entry.method==="session/prompt"));
  const plain=await scenario(t,{sessionNew:{sessionId:"oc",configOptions:[select("mode","mode","build",["build"])]}});
  const other=harness(t,plain,{runtime:"opencode",permissionMode:"read-only"});
  await other.session.start();
  // Trebell's own refusal (SessionRefusalError): the harness ran nothing, so the relay asks it nothing.
  await assert.rejects(other.session.prompt([{type:"text",text:"look"}]),error=>isSessionRefusal(error)&&/does not offer a read-only mode, so the turn was not sent/.test(error.message));
  assert.equal(requested(await plain.log(),"session/prompt").length,0);
});

test("Cursor's questions, plans and todos reach the user and get Cursor's answers",async t=>{
  const fx=await scenario(t,{...CURSOR,prompts:[{steps:[
    {request:{method:"cursor/ask_question",params:{toolCallId:"q",title:"Setup",questions:[{id:"lang",prompt:"Which language?",options:[{id:"js",label:"JavaScript"},{id:"py",label:"Python"}],allowMultiple:false}]}}},
    {request:{method:"cursor/create_plan",params:{toolCallId:"p",name:"Plan",plan:"# Plan\n\n1. Port it",todos:[{id:"t1",content:"Port it",status:"pending"}]}}},
    {request:{method:"cursor/update_todos",params:{toolCallId:"u",todos:[{id:"t1",status:"completed"}],merge:true}}},
    {notify:{method:"cursor/update_todos",params:{toolCallId:"n",todos:[{id:"t2",content:"Test it",status:"in_progress"}],merge:true}}},
  ]}]});
  const asked=[];const {session,updates}=harness(t,fx,{runtime:"cursor",onQuestion:async({input})=>{asked.push(input.questions);return {lang:["Python"]}}});
  await session.start();await session.prompt([{type:"text",text:"plan it"}]);
  const log=await fx.log();
  assert.equal(asked[0][0].question,"Which language?");
  assert.deepEqual(reply(log,"cursor/ask_question"),{outcome:{outcome:"answered",answers:[{questionId:"lang",selectedOptionIds:["py"]}]}});
  assert.deepEqual(reply(log,"cursor/create_plan"),{outcome:{outcome:"accepted"}});
  assert.ok(updates.some(update=>update.sessionUpdate==="agent_message_chunk"&&update.content.text.includes("# Plan")));
  assert.deepEqual(updates.filter(update=>update.sessionUpdate==="plan").map(update=>update.entries),[
    [{content:"Port it",status:"pending"}],
    [{content:"Port it",status:"completed"}],
    [{content:"Port it",status:"completed"},{content:"Test it",status:"in_progress"}],
  ]);
});

test("ACP tool cards keep their title and kind to the end, with the command's output and the edit's diff",async t=>{
  const fx=await scenario(t,{...CURSOR,prompts:[{steps:[
    {update:{sessionUpdate:"tool_call",toolCallId:"cmd",title:"`echo trebell-probe`",kind:"execute",status:"pending",rawInput:{command:"echo trebell-probe"}}},
    {update:{sessionUpdate:"tool_call_update",toolCallId:"cmd",status:"in_progress"}},
    {update:{sessionUpdate:"tool_call_update",toolCallId:"cmd",status:"completed",rawOutput:{exitCode:0,stdout:"trebell-probe\n",stderr:""}}},
    {update:{sessionUpdate:"tool_call",toolCallId:"agy",title:"echo PARITY",kind:"execute",status:"pending"}},
    {update:{sessionUpdate:"tool_call_update",toolCallId:"agy",status:"completed",rawOutput:{commandLine:"echo PARITY",exitCode:0,combinedOutput:"PARITY\r\n"}}},
    {update:{sessionUpdate:"tool_call",toolCallId:"edit",title:"Edit File",kind:"edit",status:"pending"}},
    {update:{sessionUpdate:"tool_call_update",toolCallId:"edit",status:"completed",content:[{type:"diff",path:"notes.txt",oldText:"alpha\n",newText:"alpha\nbeta\n"}]}},
  ]}]});
  const {rpc,next,threadStore}=await relayHarness(t,"cursor",fx);
  const started=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"});
  const completed=next(message=>message.method==="turn/completed");
  await rpc("turn/start",{threadId:started.thread.id,input:[{type:"text",text:"go"}]});await completed;
  const items=threadStore.get(started.thread.id).turns.at(-1).items,item=id=>items.find(entry=>entry.id===id);
  assert.deepEqual([item("cmd").type,item("cmd").command,item("cmd").status,item("cmd").aggregatedOutput,item("cmd").exitCode],["commandExecution","`echo trebell-probe`","completed","trebell-probe\n",0]);
  assert.deepEqual([item("agy").type,item("agy").command,item("agy").aggregatedOutput,item("agy").exitCode],["commandExecution","echo PARITY","PARITY\r\n",0],"Antigravity's completion carries only status and rawOutput");
  assert.equal(item("edit").type,"fileChange");assert.deepEqual(item("edit").changes,[{path:"notes.txt",kind:"update",oldText:"alpha\n",newText:"alpha\nbeta\n"}]);
});

test("Grok's questions and plan exits get Trebell's answers, and Antigravity's choices are questions, never approvals",async t=>{
  const grok=await scenario(t,{...GROK,prompts:[{steps:[
    {request:{method:"_x.ai/ask_user_question",params:{method:"x.ai/ask_user_question",params:{questions:[{question:"Proceed?",options:[{label:"Yes"},{label:"No"}]}]}}}},
    {request:{method:"_x.ai/exit_plan_mode",params:{planContent:"# Plan\nShip it"}}},
  ]}]});
  const g=harness(t,grok,{runtime:"grok",onQuestion:async()=>({"Proceed?":["Yes"]})});
  await g.session.start();await g.session.prompt([{type:"text",text:"go"}]);
  const log=await grok.log();
  assert.deepEqual(reply(log,"_x.ai/ask_user_question"),{outcome:"accepted",answers:{"Proceed?":["Yes"]}});
  assert.deepEqual(reply(log,"_x.ai/exit_plan_mode"),{outcome:"abandoned",feedback:GROK_PLAN_FEEDBACK});
  assert.ok(g.updates.some(update=>update.sessionUpdate==="agent_message_chunk"&&update.content.text.includes("Ship it")));
  const agy=await scenario(t,{...ANTIGRAVITY,prompts:[{steps:[{request:{method:"session/request_permission",params:{sessionId:"$sessionId",toolCall:{toolCallId:"interaction_1",title:"Which database?"},options:[{optionId:"pg",name:"Postgres",kind:"allow_once"},{optionId:"sqlite",name:"SQLite",kind:"allow_once"}]}}}]}]});
  let permissions=0;
  const a=harness(t,agy,{runtime:"antigravity",permissionMode:"full",onPermission:async()=>{permissions++;return "accept"},onQuestion:async({input})=>({[input.questions[0].id]:["SQLite"]})});
  await a.session.start();await a.session.prompt([{type:"text",text:"set up"}]);
  assert.deepEqual(reply(await agy.log(),"session/request_permission"),{outcome:{outcome:"selected",optionId:"sqlite"}});
  assert.equal(permissions,0,"even full access never answers Antigravity's question for the user");
});

test("Grok Auto sends what Grok asks about to the user with Grok's choices",async t=>{
  // A project-wide answer first: the session button is still Grok's edits-for-this-session option.
  const options=[{optionId:"allow-once",kind:"allow_once",name:"Allow once"},{optionId:"always",kind:"allow_always",name:"Enable always-approve mode"},{optionId:"allow-edits-session",kind:"allow_always",name:"Yes, allow all edits during this session"},{optionId:"reject-once",kind:"reject_once",name:"Reject once"}];
  const fx=await scenario(t,{...GROK,prompts:[{steps:[{request:{method:"session/request_permission",params:{sessionId:"$sessionId",toolCall:{toolCallId:"t1",title:"Edit a.js",kind:"edit"},options}}}]}]});
  const seen=[];const {session}=harness(t,fx,{runtime:"grok",permissionMode:"auto",onPermission:async request=>{seen.push(request);return "acceptForSession"}});
  await session.start();await session.prompt([{type:"text",text:"edit"}]);
  // Re-pinned: Grok's own options in Grok's order, then Trebell's stop (was Cancel, Decline, session, Approve in Trebell's order).
  assert.equal(seen[0].askUser,true);assert.deepEqual(seen[0].approvalOptions.map(option=>`${option.decision}: ${option.label}`),["accept: Allow once","acceptForSession: Yes, allow all edits during this session","decline: Reject once","cancel: Cancel this request"]);
  assert.deepEqual(reply(await fx.log(),"session/request_permission"),{outcome:{outcome:"selected",optionId:"allow-edits-session"}});
});

// Antigravity has no reviewer of its own in its default mode, so Trebell looks at each step it asks about; Cursor's --auto-review has let
// the routine ones through already. A request names only what changed since the call's last frame, so the command can be in that one.
test("REQUEST-LEVEL-02: in Auto Antigravity's routine steps go on and the others come to the person, and whatever Cursor asks about does",async t=>{
  const options=[{optionId:"allow",name:"Allow",kind:"allow_once"},{optionId:"deny",name:"Deny",kind:"reject_once"}];
  const run=(toolCallId,command,extra={})=>({toolCallId,title:"Run command?",kind:"execute",status:"pending",rawInput:command,...extra});
  const calls=root=>[
    run("test",{CommandLine:"npm test",Cwd:root}),run("push",{CommandLine:"npm test && git push",Cwd:root}),run("unnamed",{Explanation:"Tidy up"}),
    {toolCallId:"edit",title:"Run replace_file_content?",kind:"edit",content:[{type:"diff",path:join(root,"notes.txt"),oldText:"one",newText:"ONE"}],rawInput:{TargetFile:join(root,"notes.txt")}},
    {toolCallId:"hook",title:"Run write_to_file?",kind:"edit",rawInput:{TargetFile:join(root,".git","hooks","pre-commit"),CodeContent:"x"}},
    {toolCallId:"outside",title:"Run write_to_file?",kind:"edit",rawInput:{TargetFile:join(root,"..","elsewhere.txt"),CodeContent:"x"}},
    {toolCallId:"tool",title:"Run create_issue?",kind:"other",rawInput:{title:"Bug"}},
  ];
  const agy=await scenario(t,root=>({...ANTIGRAVITY,prompts:[{steps:calls(root).map(toolCall=>({request:{method:"session/request_permission",params:{sessionId:"$sessionId",toolCall,options}}}))}]}));
  const asked=[],{session}=harness(t,agy,{runtime:"antigravity",permissionMode:"auto",onPermission:async request=>{asked.push([request.params.toolCall.toolCallId,request.askUser]);return "decline"}});
  await session.start();await session.prompt([{type:"text",text:"go"}]);
  assert.deepEqual(asked,[["push",false],["unnamed",false],["hook",false],["tool",false]],"the person is asked about these alone");
  assert.deepEqual((await agy.log()).filter(entry=>entry.reply==="session/request_permission").map(entry=>entry.message.outcome.optionId),["allow","deny","deny","allow","deny","deny","deny"]);
  const cursor=await scenario(t,{...CURSOR,prompts:[{steps:[
    {update:{sessionUpdate:"tool_call",toolCallId:"c1",title:"`npm test`",kind:"execute",status:"pending",rawInput:{command:"npm test"}}},
    {request:{method:"session/request_permission",params:{sessionId:"$sessionId",toolCall:{toolCallId:"c1",title:"`npm test`"},options}}},
  ]}]});
  const seen=[],own=harness(t,cursor,{runtime:"cursor",permissionMode:"auto",onPermission:async request=>{seen.push([request.askUser,request.params.toolCall.kind,request.params.toolCall.rawInput.command]);return "accept"}});
  await own.session.start();await own.session.prompt([{type:"text",text:"go"}]);
  assert.deepEqual(seen,[[true,"execute","npm test"]],"with the command its call named before");
});

test("REQUEST-LEVEL-01: at Auto-accept edits an ACP harness's edit passes when its call names a file of the project, before the request or in it",async t=>{
  const options=[{optionId:"once",kind:"allow_once"},{optionId:"no",kind:"reject_once"}],ask=toolCall=>({request:{method:"session/request_permission",params:{sessionId:"$sessionId",toolCall,options}}});
  const fx=await scenario(t,root=>({...GROK,prompts:[{steps:[
    {update:{sessionUpdate:"tool_call",toolCallId:"e1",title:"Edit a.js",kind:"edit",status:"pending",rawInput:{file_path:join(root,"a.js"),old_string:"1",new_string:"2"}}},ask({toolCallId:"e1",title:"Edit a.js",kind:"edit"}),
    ask({toolCallId:"e2",title:"Edit b.js",kind:"edit",locations:[{path:join(root,"b.js")}]}),
    ask({toolCallId:"e3",title:"Edit the file",kind:"edit"}),ask({toolCallId:"r1",title:"npm test",kind:"execute",rawInput:{command:"npm test"}}),
  ]}]}));
  const asked=[],{session}=harness(t,fx,{runtime:"grok",permissionMode:"edits",onPermission:async request=>{asked.push(request.params.toolCall.toolCallId);return "decline"}});
  await session.start();await session.prompt([{type:"text",text:"edit"}]);
  assert.deepEqual(asked,["e3","r1"],"an edit that names no file, and a command");
  assert.deepEqual((await fx.log()).filter(entry=>entry.reply==="session/request_permission").map(entry=>entry.message.outcome.optionId),["once","once","no","no"]);
});

test("a Grok usage limit fails the turn with the limit message and Grok's detail",async t=>{
  const fx=await scenario(t,{...GROK,prompts:[{steps:[{notify:{method:"_x.ai/session/prompt_complete",params:{sessionId:"$sessionId",promptId:"$promptId",stopReason:"rate_limit",agentResult:null}}}],error:{code:-32003,message:"Rate limited",data:"API error (status 429): You've used all the included free usage."}}]});
  const {session}=harness(t,fx,{runtime:"grok"});
  await session.start();
  await assert.rejects(session.prompt([{type:"text",text:"hi"}]),error=>error.usageLimit===true&&error.message===GROK_ALLOWANCE_USED_UP+"\nAPI error (status 429): You've used all the included free usage.");
});

test("Grok's answer after a finished turn opens a wake turn that its turn_completed ends",async t=>{
  const fx=await scenario(t,{...GROK,prompts:[{after:[
    {delay:150,meta:{promptId:"task-completed-7"},update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text:"Background task finished."}}},
    {delay:50,notify:{method:"_x.ai/session_notification",params:{sessionId:"$sessionId",update:{sessionUpdate:"turn_completed",prompt_id:"task-completed-7",stop_reason:"end_turn"}}}},
  ]}]});
  const wakes=[];const {session}=harness(t,fx,{runtime:"grok",onWakeTurn:promise=>wakes.push(promise)});
  await session.start();await session.prompt([{type:"text",text:"start a background task"}]);
  assert.ok(await until(()=>wakes.length===1));
  assert.deepEqual(await wakes[0],{stopReason:"end_turn"});assert.equal(session.busy,false);
});

test("Stop answers a waiting approval as cancelled with Grok's Ctrl+C marker and stops Grok once the turn settles",async t=>{
  const fx=await scenario(t,{...GROK,prompts:[{steps:[{request:{method:"session/request_permission",params:{sessionId:"$sessionId",toolCall:{toolCallId:"t1",title:"Run tests",kind:"execute"},options:[{optionId:"once",kind:"allow_once"},{optionId:"no",kind:"reject_once"}]}}},{hang:true}]}]});
  let asked;const waiting=new Promise(resolve=>{asked=resolve});
  const {session}=harness(t,fx,{runtime:"grok",onPermission:()=>{asked();return new Promise(()=>{})}});
  await session.start();
  const running=session.prompt([{type:"text",text:"test"}]);
  await waiting;session.cancel();
  assert.deepEqual(await running,{stopReason:"cancelled"});
  assert.ok(await until(()=>session.dead&&session.client.closed),"Grok's process is stopped so its background tasks end too");
  const log=await fx.log();
  assert.deepEqual(reply(log,"session/request_permission"),{outcome:{outcome:"cancelled"}});
  assert.deepEqual(log.find(entry=>entry.method==="session/cancel").params._meta,{cancelTrigger:"ctrl_c"});
});

test("a harness that exits mid-turn fails the turn and leaves a dead session behind",async t=>{
  const fx=await scenario(t,{prompts:[{steps:[{exit:3}]}]});
  const {session,updates}=harness(t,fx,{runtime:"opencode"});
  await session.start();
  await assert.rejects(session.prompt([{type:"text",text:"hi"}]));
  assert.equal(session.dead,true);assert.ok(updates.some(update=>update.sessionUpdate==="runtime_error"));
});

// Re-pinned: Antigravity was offered the client's writes, which wrote the whole file it sent (making missing folders) with no second
// card, and Read only refused. Offered them, Antigravity swapped its own edits, which its rows show as diffs, for whole-file writes
// through the client, which show none. It is now offered reads only: a write it asks for anyway is refused as one it was not offered,
// writing nothing and asking no one, Read only too.
test("Antigravity is offered the client's reads but not its writes: a write it asks for is refused unasked and writes nothing, and a read keeps Windows line endings",async t=>{
  const fx=await scenario(t,root=>({...ANTIGRAVITY,prompts:[{steps:[
    {request:{method:"fs/write_text_file",params:{sessionId:"$sessionId",path:join(root,"new","dir","a.txt"),content:"hello"}}},
    {request:{method:"fs/read_text_file",params:{sessionId:"$sessionId",path:join(root,"crlf.txt"),line:2,limit:1}}},
  ]}]}));
  await writeFile(join(fx.root,"crlf.txt"),"one\r\ntwo\r\nthree\r\n","utf8");
  let permissions=0;const {session}=harness(t,fx,{runtime:"antigravity",onPermission:async()=>{permissions++;return "accept"}});
  await session.start();await session.prompt([{type:"text",text:"write"}]);
  const log=await fx.log();
  assert.deepEqual(requested(log,"initialize")[0].params.clientCapabilities.fs,{readTextFile:true,writeTextFile:false});
  assert.equal(reply(log,"fs/write_text_file").error?.code,-32601,"a write Antigravity was not offered");
  await assert.rejects(access(join(fx.root,"new","dir","a.txt")));assert.equal(permissions,0);
  assert.deepEqual(reply(log,"fs/read_text_file"),{content:"two\r"});
  const readOnly=await scenario(t,root=>({...ANTIGRAVITY,prompts:[{steps:[{request:{method:"fs/write_text_file",params:{sessionId:"$sessionId",path:join(root,"blocked.txt"),content:"x"}}}]}]}));
  const other=harness(t,readOnly,{runtime:"antigravity",permissionMode:"read-only"});
  await other.session.start();await other.session.prompt([{type:"text",text:"write"}]);
  assert.equal(reply(await readOnly.log(),"fs/write_text_file").error?.code,-32601);
  await assert.rejects(access(join(readOnly.root,"blocked.txt")));
});

// Re-pinned: Antigravity was offered writes too (writeTextFile true).
test("only Antigravity is offered the client's files, to read, and no harness its terminal; other requests are refused without a second approval",async t=>{
  assert.deepEqual(acpClientCapabilities("antigravity").fs,{readTextFile:true,writeTextFile:false});
  for(const runtime of ["antigravity","grok","cursor","opencode"])assert.equal(acpClientCapabilities(runtime).terminal,false,runtime);
  for(const runtime of ["grok","cursor","opencode"])assert.deepEqual(acpClientCapabilities(runtime).fs,{readTextFile:false,writeTextFile:false},runtime);
  assert.deepEqual(acpClientCapabilities("cursor")._meta,{parameterizedModelPicker:true});
  // OpenCode's ACP server writes an approved edit through the client as well as itself; supervised, that was a second card.
  const fx=await scenario(t,root=>({initialize:{protocolVersion:1,agentCapabilities:{loadSession:true}},sessionNew:{sessionId:"ses_remote"},prompts:[{steps:[
    {request:{method:"fs/write_text_file",params:{sessionId:"$sessionId",path:join(root,"edit.txt"),content:"proposed"}}},
    {request:{method:"fs/read_text_file",params:{sessionId:"$sessionId",path:join(root,"README.md")}}},
    {request:{method:"terminal/create",params:{sessionId:"$sessionId",command:"echo hi",args:[]}}},
  ]}]}));
  let permissions=0;const {session}=harness(t,fx,{runtime:"opencode",permissionMode:"supervised",onPermission:async()=>{permissions++;return "accept"}});
  await session.start();await session.prompt([{type:"text",text:"edit"}]);
  const log=await fx.log();
  assert.deepEqual(requested(log,"initialize")[0].params.clientCapabilities.fs,{readTextFile:false,writeTextFile:false});
  assert.equal(requested(log,"initialize")[0].params.clientCapabilities.terminal,false);
  for(const method of ["fs/write_text_file","fs/read_text_file","terminal/create"])assert.equal(reply(log,method).error?.code,-32601,method);
  assert.equal(permissions,0,"no approval card for a write the harness makes itself");
  await assert.rejects(access(join(fx.root,"edit.txt")));
});

test("Antigravity is granted Trebell's attachments folder, its client files stay inside the roots through links, and text attachments are embedded",async t=>{
  const fx=await scenario(t,root=>({...ANTIGRAVITY_CONTENT,prompts:[{steps:[
    {request:{method:"fs/read_text_file",params:{sessionId:"$sessionId",path:join(root,"attachments","1-ab-pasted-context.txt")}}},
    {request:{method:"fs/read_text_file",params:{sessionId:"$sessionId",path:join(root,"outside","secret.txt")}}},
    {request:{method:"fs/read_text_file",params:{sessionId:"$sessionId",path:join(root,"work","link","secret.txt")}}},
    {request:{method:"fs/write_text_file",params:{sessionId:"$sessionId",path:join(root,"work","link","planted.txt"),content:"x"}}},
  ]}]}));
  const work=join(fx.root,"work"),attachments=join(fx.root,"attachments"),outside=join(fx.root,"outside");
  await mkdir(work,{recursive:true});await mkdir(outside,{recursive:true});
  await writeFile(join(outside,"secret.txt"),"outside","utf8");
  // A junction needs no privilege on Windows; elsewhere the type is ignored and a folder link is made.
  await symlink(outside,join(work,"link"),"junction");
  const {session}=harness(t,fx,{runtime:"antigravity",cwd:work,attachmentsDir:attachments,permissionMode:"full"});
  await session.start();
  await writeFile(join(attachments,"1-ab-pasted-context.txt"),"The secret word is PERIWINKLE.\n","utf8");
  await writeFile(join(attachments,"2-cd-report.pdf"),"%PDF-1.4","utf8");
  const pasted=join(attachments,"1-ab-pasted-context.txt"),pdf=join(attachments,"2-cd-report.pdf");
  await session.prompt([{type:"text",text:"what is the secret word?"},{type:"resource_link",uri:pathToFileURL(pasted).href,name:"1-ab-pasted-context.txt"},{type:"resource_link",uri:pathToFileURL(pdf).href,name:"2-cd-report.pdf"}]);
  const log=await fx.log();
  assert.deepEqual(requested(log,"session/new")[0].params.additionalDirectories,[attachments],"the attachments folder is granted");
  const sent=requested(log,"session/prompt")[0].params.prompt;
  assert.deepEqual(sent[1],{type:"resource",resource:{uri:pathToFileURL(pasted).href,mimeType:"text/plain",text:"The secret word is PERIWINKLE.\n"}},"the pasted text goes as embedded content");
  assert.deepEqual(sent[2],{type:"resource_link",uri:pathToFileURL(pdf).href,name:"2-cd-report.pdf",mimeType:"application/pdf"},"a PDF stays a link, as a document");
  const replies=log.filter(entry=>entry.reply==="fs/read_text_file").map(entry=>entry.message);
  assert.deepEqual(replies[0],{content:"The secret word is PERIWINKLE.\n"},"a file in the attachments folder is served");
  assert.equal(replies[1].error?.code,-32602,"a file outside the workspace and the attachments folder is refused");
  assert.equal(replies[2].error?.code,-32602,"a link inside the workspace does not reach outside it");
  // Re-pinned: a write through the link was refused as outside the roots (-32602); no write is offered now.
  assert.equal(reply(log,"fs/write_text_file").error?.code,-32601,"nor does a write through it");
  await assert.rejects(access(join(outside,"planted.txt")));
  const resumed=harness(t,fx,{runtime:"antigravity",cwd:work,attachmentsDir:attachments});
  await resumed.session.start({providerSessionId:"agy-session"});
  assert.deepEqual(requested(await fx.log(),"session/resume")[0].params.additionalDirectories,[attachments],"a resumed session is granted it too");
  const grok=await scenario(t,GROK);const other=harness(t,grok,{runtime:"grok",attachmentsDir:attachments});
  await other.session.start();
  assert.equal("additionalDirectories" in requested(await grok.log(),"session/new")[0].params,false,"only Antigravity is granted it");
});

test("Grok and Cursor model lists come from the harness and Antigravity's from its sessions",{skip:process.platform!=="win32"&&"uses a Windows .cmd launcher"},async t=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-acp-models-"));onCleanup(t,()=>rm(root,{recursive:true,force:true,maxRetries:5,retryDelay:100}));
  const fixture=join(root,"grok.mjs"),launcher=join(root,"grok.cmd");
  await writeFile(fixture,String.raw`
import readline from "node:readline";
const args=process.argv.slice(2),send=message=>process.stdout.write(JSON.stringify(message)+"\n");
if(args[0]==="--version")process.stdout.write("grok 1.0.0-fixture\n");
else if(args[0]==="models")process.stdout.write("You are logged in with grok.com.\n");
else readline.createInterface({input:process.stdin}).on("line",line=>{const m=JSON.parse(line);
  if(m.method==="initialize")send({jsonrpc:"2.0",id:m.id,result:{protocolVersion:1,agentCapabilities:{},_meta:{clientTypeSeen:m.params._meta?.clientType,modelState:${JSON.stringify(GROK_MODELS)},availableCommands:[{name:"compact",description:"Compact the context"},{name:"always-approve",description:"x"},{name:"deep-research",description:"Research",input:{hint:"topic"}}]}}});
  else if(m.id!=null)send({jsonrpc:"2.0",id:m.id,result:{}});
});
`,"utf8");
  await writeFile(launcher,["@echo off",`"${process.execPath}" "${fixture}" %*`,""].join("\r\n"),"utf8");
  const env={...process.env,TREBELL_HOME:join(root,"home")};delete env.XAI_API_KEY;
  const manager=new AgentRuntimeManager({state:new TrebellStateStore(env),env,platform:"win32"});
  const grok=manager.upsertInstance({id:"grok-fixture",kind:"grok",displayName:"Grok fixture",binaryPath:launcher});
  const listed=await manager.models(grok);
  assert.equal(listed.error,undefined);assert.deepEqual(listed.models,["grok-4.7"]);assert.equal(listed.preferred,"grok-4.7");
  assert.deepEqual(listed.metadata[0].reasoningEfforts,["xhigh","high","low"]);assert.equal(listed.metadata[0].contextWindow,256000);
  // The same initialize answer fills a new chat's slash menu before its thread exists.
  assert.deepEqual(listed.inventory,{commands:[{name:"compact",description:"Compact the context"},{name:"deep-research",description:"Research",input:{hint:"topic"}}]});
  // Antigravity is built in (one profile); a launcher that only answers --version keeps the listing from starting anything.
  const agyLauncher=join(root,"agy.cmd");await writeFile(agyLauncher,["@echo off","echo 1.2.1",""].join("\r\n"),"utf8");
  const agy=manager.upsertInstance({id:"antigravity-default",kind:"antigravity",displayName:"Antigravity",binaryPath:agyLauncher});
  manager.rememberAcpSessionModels(agy,ANTIGRAVITY.sessionNew);
  const agyModels=await manager.models(agy);
  assert.equal(agyModels.source,"session");assert.deepEqual(agyModels.models,["gemini-3.8-flash-high","gemini-3.1-pro-high"]);assert.equal(agyModels.preferred,"gemini-3.8-flash-high");
});

// A remote environment's reader serves the client's file reads, the only file work a harness does through the client now: no harness
// is offered fs/write_text_file, so the writer it had is gone, with the text reader that only a reader without bytes needed.
test("a remote environment's reader gives a file's bytes from inside its workspace, refuses a path outside it before anything runs there, and has no writer",async()=>{
  const calls=[],profile={id:"ssh-fixture",type:"ssh",cwd:"/srv/app"};
  const environments={get:id=>id===profile.id?profile:null,executeArgv:async(id,options)=>{calls.push(options);return {exitCode:0,stdout:Buffer.from("hi").toString("base64"),stderr:""}}};
  const remoteIo=new AgentRuntimeManager({state:{settings:()=>({activeEnvironmentId:"ssh-fixture"})},environments}).remoteIo("/srv/app","ssh-fixture");
  assert.deepEqual(await remoteIo.readBytes("new/dir/a.txt"),Buffer.from("hi"));
  assert.deepEqual([calls[0].command,calls[0].args],["base64",["/srv/app/new/dir/a.txt"]]);
  await assert.rejects(remoteIo.readBytes("../outside.txt"),/outside the active remote workspace/);
  assert.equal(calls.length,1,"the refused path never reached the environment");
  assert.deepEqual(Object.keys(remoteIo).filter(key=>/^(?:read|write)/.test(key)),["readBytes"]);
});

// An image, an archive or any other file of binary data came back from a read as broken text, which filled the model's context with
// nothing it could read. A file that holds a NUL byte, as no text does, is refused saying so, on this machine and in a remote
// environment. Any other is served as text as before, a byte-order mark and all, and one in an encoding other than UTF-8 (Latin-1,
// Windows-1252) with a replacement character for each byte UTF-8 cannot read, as it was before.
test("a file Antigravity reads through the client is refused when it holds binary data, a NUL byte, and served as text otherwise, one in an encoding other than UTF-8 too, here and in a remote environment",async t=>{
  // A PNG's signature, then its first chunk's length (13, as four bytes) and type.
  const PNG=Buffer.from("89504e470d0a1a0a0000000d49484452","hex");
  const files={"image.png":PNG,"data.bin":Buffer.from([0x61,0x00,0x62]),"latin1.txt":Buffer.from([0x63,0x61,0x66,0xe9]),"cp1252.txt":Buffer.from([0x93,0x68,0x69,0x94]),"notes.txt":Buffer.from("\uFEFFcafé\nline two\n","utf8")};
  const served=[{content:"caf\uFFFD"},{content:"\uFFFDhi\uFFFD"},{content:"\uFEFFcafé\nline two\n"}];
  const reads=pathOf=>({...ANTIGRAVITY,prompts:[{steps:Object.keys(files).map(name=>({request:{method:"fs/read_text_file",params:{sessionId:"$sessionId",path:pathOf(name)}}}))}]});
  const refused=path=>({code:-32602,message:`${path} holds binary data, not text, so Trebell does not serve it as text.`});
  const fx=await scenario(t,root=>reads(name=>join(root,name)));
  for(const [name,bytes] of Object.entries(files))await writeFile(join(fx.root,name),bytes);
  const local=harness(t,fx,{runtime:"antigravity"});
  await local.session.start();await local.session.prompt([{type:"text",text:"read them"}]);
  const replies=(await fx.log()).filter(entry=>entry.reply==="fs/read_text_file").map(entry=>entry.message);
  assert.deepEqual(replies.slice(0,2).map(answer=>({code:answer.error?.code,message:answer.error?.message})),["image.png","data.bin"].map(name=>refused(join(fx.root,name))));
  assert.deepEqual(replies.slice(2),served);
  // A remote environment's reader gives the file's bytes, as base64 carried them, which are judged the same way.
  const profile={id:"ssh-fixture",type:"ssh",cwd:"/srv/app"},remoteFiles=Object.fromEntries(Object.entries(files).map(([name,bytes])=>[`/srv/app/${name}`,bytes]));
  const environments={get:id=>id===profile.id?profile:null,executeArgv:async(_id,options)=>({exitCode:0,stdout:remoteFiles[options.args[0]].toString("base64"),stderr:""})};
  const remoteIo=new AgentRuntimeManager({state:{settings:()=>({activeEnvironmentId:"ssh-fixture"})},environments}).remoteIo("/srv/app","ssh-fixture");
  assert.deepEqual(await remoteIo.readBytes("image.png"),PNG);
  const remote=await scenario(t,()=>reads(name=>`/srv/app/${name}`));
  const far=harness(t,remote,{runtime:"antigravity",cwd:"/srv/app",processCwd:remote.root,remoteIo});
  await far.session.start();await far.session.prompt([{type:"text",text:"read them"}]);
  const remoteReplies=(await remote.log()).filter(entry=>entry.reply==="fs/read_text_file").map(entry=>entry.message);
  assert.deepEqual(remoteReplies.slice(0,2).map(answer=>answer.error?.code),[-32602,-32602]);
  assert.deepEqual(remoteReplies.slice(2),served);
});

test("a slash command the harness lists goes alone, without Trebell's working context or runtime notes",async t=>{
  const evidence={"trebell.repo_evidence":{kind:"untrusted",value:"src/a.js: export const a=1;"}};
  const command=await contextualAgentPrompt([{type:"text",text:"/deep-research ACP slash commands"}],evidence,{runtime:"grok"});
  const ordinary=await contextualAgentPrompt([{type:"text",text:"/tmp is full, clean it"}],evidence,{runtime:"grok"});
  assert.equal(command.length,2,"the relay puts its fenced context before the user's text");
  const names=new Set(["deep-research"]);
  assert.deepEqual(acpSlashCommandPrompt(command,names),[{type:"text",text:"/deep-research ACP slash commands"}]);
  assert.equal(acpSlashCommandPrompt(ordinary,names),null,"text that only looks like a command keeps its context");
  assert.deepEqual(acpSlashCommandPrompt([{type:"text",text:"/compact"}],new Set()),[{type:"text",text:"/compact"}],"a lone slash text is a command");
  assert.equal(acpSlashCommandPrompt([{type:"text",text:"Run /deep-research later"}],names),null);
  const fx=await scenario(t,{...GROK,initialize:{...GROK.initialize,_meta:{availableCommands:[{name:"deep-research",description:"Research"}]}},prompts:[{},{}]});
  const {session}=harness(t,fx,{runtime:"grok"});
  await session.start();
  await session.prompt(command);await session.prompt(ordinary);
  const prompts=requested(await fx.log(),"session/prompt");
  assert.deepEqual(prompts[0].params.prompt,[{type:"text",text:"/deep-research ACP slash commands"}],"Grok runs a command only when the message starts with it");
  assert.equal(prompts[1].params.prompt.length,3,"the next ordinary turn keeps the context and gets the runtime notes the command skipped");
  assert.match(prompts[1].params.prompt[0].text,/src\/a\.js/);assert.equal(prompts[1].params.prompt[1].text,"/tmp is full, clean it");
});

test("Cursor's Fast switch follows the composer's speed after the model, and stays as it is until a turn names one",async t=>{
  const fastSelect=current=>({...select("fast","model_config",current,[["false","Off"],["true","On"]]),name:"Fast"});
  assert.equal(cursorFastOption([select("context","model_config","300k",["300k","1m"]),fastSelect("false")]).id,"fast");
  assert.equal(cursorFastOption([{...select("fast","thought_level","false",["false","true"]),name:"Fast"}]),null,"only Cursor's model_config switch is its Fast mode");
  assert.equal(cursorSwitchValue(fastSelect("false"),true),"true");assert.equal(cursorSwitchValue({id:"fast",type:"boolean"},false),false);
  const catalog=cursorModelCatalog({models:[{value:"default",name:"Auto",configOptions:[]},{value:"claude-opus-5",name:"Claude Opus 5",configOptions:[fastSelect("false")]}]});
  assert.deepEqual(supportedModelServiceTiers("cursor",null,"claude-opus-5",catalog.metadata[1]),["fast"],"the composer's Speed picker offers Fast for the model");
  assert.deepEqual(supportedModelServiceTiers("cursor",null,"default",catalog.metadata[0]),[]);
  const fx=await scenario(t,{...CURSOR,modelOptions:{"claude-opus-5":[fastSelect("false")]},prompts:[{},{}]});
  const {session}=harness(t,fx,{runtime:"cursor"});
  session.setServiceTier("fast");
  await session.start({model:"claude-opus-5"});
  await session.prompt([{type:"text",text:"one"}]);
  session.setServiceTier(null);await session.prompt([{type:"text",text:"two"}]);
  const changes=log=>requested(log,"session/set_config_option").map(entry=>[entry.params.configId,entry.params.value]);
  assert.deepEqual(changes(await fx.log()),[["model","claude-opus-5"],["fast","true"],["fast","false"]],"Standard turns Fast off again; an unchanged speed sends nothing");
  const untouched=await scenario(t,{...CURSOR,modelOptions:{"claude-opus-5":[fastSelect("true")]}});
  const other=harness(t,untouched,{runtime:"cursor"});
  await other.session.start({model:"claude-opus-5"});
  assert.deepEqual(changes(await untouched.log()),[["model","claude-opus-5"]]);
});

test("Cursor's other model settings (context, thinking) are listed per model, kept per model, and set after the model only once picked",async t=>{
  const opus=[
    {...select("effort","thought_level","high",["low","medium","high","max"]),name:"Effort"},
    {...select("fast","model_config","false",[["false","Off"],["true","On"]]),name:"Fast"},
    {...select("context","model_config","300k",[["300k","300K"],["1m","1M"]]),name:"Context"},
    {...select("thinking","thought_level","true",[["false","Off"],["true","On"]]),name:"Thinking"},
  ];
  assert.deepEqual(cursorModelOptions(opus),[
    {id:"context",label:"Context",type:"select",choices:[{value:"300k",label:"300K"},{value:"1m",label:"1M"}],defaultValue:"300k"},
    {id:"thinking",label:"Thinking",type:"boolean",defaultValue:"true"},
  ],"effort and Fast keep their own pickers; a true/false choice is a switch");
  assert.deepEqual(cursorModelOptions([select("model","model","default",["default"]),{id:"max",name:"Max",category:"model_config",type:"boolean",currentValue:false}]),[{id:"max",label:"Max",type:"boolean",defaultValue:"false"}]);
  const catalog=cursorModelCatalog({models:[{value:"default",name:"Auto",configOptions:[]},{value:"claude-opus-5",name:"Claude Opus 5",configOptions:opus}]});
  assert.equal(catalog.metadata[0].modelOptions,undefined);
  const offered=supportedModelOptions(catalog.metadata[1]);
  assert.deepEqual(offered.map(option=>[option.id,option.type,option.choices.map(choice=>choice.label),option.defaultValue]),[["context","select",["300K","1M"],"300k"],["thinking","boolean",["On","Off"],"true"]]);
  // The picks are kept per runtime, provider and model; a pick the model no longer offers is not sent.
  let settings={modelOptionValues:modelOptionSettingsWith({},"cursor","openai","claude-opus-5","context","1m")};
  settings={modelOptionValues:modelOptionSettingsWith(settings,"cursor","openai","claude-opus-5","thinking","false")};
  assert.deepEqual(settings.modelOptionValues,{"cursor:openai:claude-opus-5":{context:"1m",thinking:"false"}});
  assert.deepEqual(configuredModelOptions({modelOptionValues:{"cursor:openai:claude-opus-5":{context:"2m",thinking:"false",gone:"x"}}},"cursor","openai","claude-opus-5",catalog.metadata[1]),{thinking:"false"});
  assert.deepEqual(modelOptionSettingsWith(settings,"cursor","openai","claude-opus-5","thinking",""),{"cursor:openai:claude-opus-5":{context:"1m"}});
  const home=await mkdtemp(join(tmpdir(),"trebell-model-options-"));onCleanup(t,()=>rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250}));
  const store=new TrebellStateStore({...process.env,TREBELL_HOME:home});
  assert.deepEqual(store.settings().modelOptionValues,{});
  assert.deepEqual(store.updateSettings({modelOptionValues:{"cursor:openai:claude-opus-5":{context:" 1m ",thinking:false,"bad id":"x",empty:""},"cursor:openai:auto":"fast","cursor:openai:none":{}}}).modelOptionValues,{"cursor:openai:claude-opus-5":{context:"1m",thinking:"false"}});
  // A session sets the picked settings after the model, only where they differ, and leaves the others as Cursor has them.
  const fx=await scenario(t,{...CURSOR,modelOptions:{"claude-opus-5":opus},prompts:[{},{}]});
  const {session}=harness(t,fx,{runtime:"cursor"});
  session.setModelOptions({context:"1m",thinking:"false",unknown:"x"});
  await session.start({model:"claude-opus-5"});
  await session.prompt([{type:"text",text:"one"}]);
  session.setModelOptions({context:"1m"});await session.prompt([{type:"text",text:"two"}]);
  const changes=requested(await fx.log(),"session/set_config_option").map(entry=>[entry.params.configId,entry.params.value]);
  assert.deepEqual(changes,[["model","claude-opus-5"],["context","1m"],["thinking","false"]]);
});

test("remote OpenCode starts on the thread's model and runs each turn as the chosen agent through its config options",async t=>{
  const configOptions=[select("model","model","opencode/big-pickle",[["opencode/big-pickle","Big Pickle"],["opencode/muse","Muse"]]),select("mode","mode","build",[["build","build"],["plan","plan"]])];
  const fx=await scenario(t,{initialize:{protocolVersion:1,agentCapabilities:{loadSession:true}},sessionNew:{sessionId:"ses_remote",configOptions},prompts:[{steps:[{update:{sessionUpdate:"available_commands_update",availableCommands:[{name:"review",description:"Review changes"}]}}]},{}]});
  const {session,updates}=harness(t,fx,{runtime:"opencode"});
  const started=await session.start({model:"opencode/muse"});
  assert.equal(session.model,"opencode/muse","the model OpenCode reports back is the one Trebell records");
  assert.equal(started.session.models,undefined,"OpenCode over ACP sends only config options");
  assert.deepEqual(updates.find(update=>update.sessionUpdate==="config_option_update").agents,[{name:"build"},{name:"plan"}]);
  await session.prompt([{type:"text",text:"plan it"}],{agent:"plan"});
  await session.prompt([{type:"text",text:"build it"}],{agent:null});
  const log=await fx.log(),order=log.filter(entry=>entry.method==="session/set_config_option"||entry.method==="session/prompt").map(entry=>entry.method==="session/prompt"?"prompt":`${entry.params.configId}=${entry.params.value}`);
  assert.deepEqual(order,["model=opencode/muse","mode=plan","prompt","mode=build","prompt"]);
  assert.equal(requested(log,"session/set_model").length+requested(log,"session/set_mode").length,0,"OpenCode lists no models or modes objects");
  assert.deepEqual(updates.find(update=>update.sessionUpdate==="available_commands_update").commands,[{name:"review",description:"Review changes"}]);
});

test("a remote OpenCode model list is a throwaway session's model option, whose current value is OpenCode's default",async t=>{
  const fx=await scenario(t,{initialize:{protocolVersion:1,agentCapabilities:{loadSession:true}},sessionNew:{sessionId:"ses_probe",configOptions:[select("model","model","opencode/big-pickle",[["opencode/muse","Muse"],["opencode/big-pickle","Big Pickle"]]),select("mode","mode","build",["build","plan"])]}});
  const profile={id:"ssh-opencode",type:"ssh",cwd:"/srv/app"},executes=[],spawns=[];
  const environments={
    get:id=>id===profile.id?profile:null,
    executeArgv:async(_id,options)=>{executes.push(options.args);return options.args[0]==="--version"?{exitCode:0,stdout:"1.18.32\n",stderr:""}:{exitCode:options.args[0]==="session"?0:1,stdout:"",stderr:""}},
    // The remote shell is played by the local scenario agent.
    spawnArgv:(_id,options)=>{spawns.push(options.args);return spawn(process.execPath,fx.args,{env:fx.env,stdio:options.stdio,windowsHide:true})},
  };
  const manager=new AgentRuntimeManager({state:{settings:()=>({activeEnvironmentId:profile.id})},environments,env:{...process.env,TREBELL_HOME:join(fx.root,"home")}});
  const listed=await manager.models("opencode");
  assert.equal(listed.error,undefined);assert.equal(listed.source,"live");
  assert.deepEqual(listed.models,["opencode/muse","opencode/big-pickle"]);assert.equal(listed.preferred,"opencode/big-pickle","the composer starts on OpenCode's own default");
  assert.equal(listed.metadata.find(row=>row.id==="opencode/muse").name,"Muse");
  assert.deepEqual(spawns,[["acp"]]);
  assert.deepEqual(executes.find(args=>args[0]==="session"),["session","delete","ses_probe"],"the listing session is deleted afterwards");
});

// The relay with a scripted harness: approvals, Stop, Antigravity revert and Grok /compact.
function scenarioRuntimeManager(kind,fx){
  const instance={id:`${kind}-default`,kind,displayName:kind,enabled:true};
  return {
    instances:()=>[{...instance}],activeInstance:()=>({...instance}),activeRuntime:()=>kind,compatibleInstanceIds:()=>[instance.id],
    probe:async()=>({id:instance.id,name:kind,available:true,authenticated:true,version:"fixture"}),
    // Like Cursor's and Grok's, the scripted harness takes its permission mode as a launch argument.
    runtimeCwd:cwd=>cwd,processSpawner:()=>null,remoteIo:()=>null,childEnv:()=>({...fx.env}),executable:()=>process.execPath,acpArgs:(_instance,mode)=>[...fx.args,"--trebell-mode",String(mode)],
    // Trebell's home (attachments, tool outputs) stays inside the scenario.
    env:{...process.env,TREBELL_HOME:join(fx.root,"home")},
  };
}
function memoryState(){
  const meta=new Map();
  return {settings:()=>({activeEnvironmentId:null}),threadMeta:id=>meta.get(id)||{},updateThreadMeta:(id,patch)=>{const next={...(meta.get(id)||{}),...patch};meta.set(id,next);return next}};
}
async function relayHarness(t,kind,fx,{runtimeManager=scenarioRuntimeManager(kind,fx)}={}){
  const threadStore=new AgentThreadStore({...process.env,TREBELL_HOME:join(fx.root,"home")});
  const server=createServer((_req,res)=>{res.writeHead(404);res.end()}),relay=attachAgentRelay(server,{runtimeManager,threadStore,terminals:{},state:memoryState(),version:"test"});
  await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
  const ws=new WebSocket("ws://127.0.0.1:"+server.address().port+"/api/agent/ws");await new Promise((resolve,reject)=>{ws.once("open",resolve);ws.once("error",reject)});
  ws.send(JSON.stringify({method:"initialized"}));
  onCleanup(t,async()=>{try{ws.close()}catch{}await relay.close();await new Promise(resolve=>server.close(()=>resolve()))});
  let id=0;
  const rpc=(method,params={})=>new Promise((resolve,reject)=>{
    const requestId=++id;const onMessage=raw=>{const message=JSON.parse(String(raw));if(message.id!==requestId)return;ws.off("message",onMessage);message.error?reject(new Error(message.error.message)):resolve(message.result)};
    ws.on("message",onMessage);ws.send(JSON.stringify({id:requestId,method,params}));
  });
  const next=(predicate,ms=15_000)=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{ws.off("message",onMessage);reject(new Error("timed out waiting for a relay message"))},ms);
    const onMessage=raw=>{const message=JSON.parse(String(raw));if(!predicate(message))return;clearTimeout(timer);ws.off("message",onMessage);resolve(message)};
    ws.on("message",onMessage);
  });
  return {ws,rpc,next,threadStore};
}

// The person reads what the agent wants to do, not only the title it gave the request (P-003).
for(const [kind,setup] of [["cursor",CURSOR],["grok",GROK],["antigravity",ANTIGRAVITY]])test(`REQUEST-APPROVAL-01: a request of ${kind} shows the command it wants to run, also one its call named before, and the lines it wants to change`,async t=>{
  const options=[{optionId:"once",name:"Allow",kind:"allow_once"},{optionId:"no",name:"Reject",kind:"reject_once"}],ask=toolCall=>({request:{method:"session/request_permission",params:{sessionId:"$sessionId",toolCall,options}}});
  const fx=await scenario(t,root=>({...setup,prompts:[{steps:[
    {update:{sessionUpdate:"tool_call",toolCallId:"c1",title:"Run the checks",kind:"execute",status:"pending",rawInput:kind==="antigravity"?{CommandLine:"git push \u202Eorigin",Cwd:root}:{command:"git push \u202Eorigin"}}},ask({toolCallId:"c1",title:"Run the checks"}),
    ask({toolCallId:"e1",title:"Edit the notes",kind:"edit",content:[{type:"diff",path:join(root,"notes.txt"),oldText:"one\n",newText:"ONE\n"}],locations:[{path:join(root,"notes.txt")}]}),
    ask({toolCallId:"w1",title:"Write the notes",kind:"edit",rawInput:{TargetFile:join(root,"notes.txt"),CodeContent:"two\n"}}),
  ]}]}));
  await writeFile(join(fx.root,"notes.txt"),"one\n");
  const {ws,rpc,next}=await relayHarness(t,kind,fx),asked=[];
  ws.on("message",raw=>{const message=JSON.parse(String(raw));if(message.method==="item/tool/requestApproval"){asked.push(message.params);ws.send(JSON.stringify({id:message.id,result:{decision:"decline"}}))}});
  const {thread}=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"}),done=next(message=>message.method==="turn/completed");
  await rpc("turn/start",{threadId:thread.id,input:[{type:"text",text:"go"}]});await done;
  const [command,edit,write]=asked,lines=[{path:"notes.txt",kind:"update",movePath:null,added:1,removed:1,lines:["-one","+ONE"],more:0}];
  assert.deepEqual([command.reason,command.command,command.trebellCommand],["Run the checks","git push [U+202E right-to-left override]origin",["git push ",{hidden:"right-to-left override",code:"U+202E"},"origin"]]);
  assert.deepEqual([edit.reason,edit.trebellFileChanges,edit.command],["Edit the notes",lines,undefined]);
  assert.deepEqual(write.trebellFileChanges,[{...lines[0],lines:["-one","+two"]}],"a whole new text is shown as what it changes in the file that is there");
});

test("An ACP form keeps the relay's thread when classic closes, even if the harness gives another id",async t=>{
  const method="mcpServer/elicitation/request",params={sessionId:"$sessionId",message:"Which board?",requestedSchema:{type:"object"}};
  const steps=[params,{...params,threadId:"not-the-owner"}].map(params=>({request:{method:"session/elicitation",params}}));
  const fx=await scenario(t,{...GROK,prompts:[{steps}]});
  const {ws,rpc,next}=await relayHarness(t,"grok",fx);
  await rpc("initialize",{clientInfo:{name:"trebell-code",title:"Trebell Code",version:"test"},capabilities:{experimentalApi:true}});
  ws.send(JSON.stringify({method:"initialized",params:{}}));
  const {thread}=await rpc("thread/start",{cwd:fx.root});
  const waiting=next(message=>message.method===method);
  await rpc("turn/start",{threadId:thread.id,input:[{type:"text",text:"pick a board"}]});
  const asked=await waiting;
  const other=await openWindow(ws.url,nextHello([method]));
  onCleanup(t,()=>other.close());
  assert.deepEqual(other.asked,[]);
  ws.close();
  assert.ok(await until(()=>other.asked.length===1));
  assert.deepEqual(other.asked[0],asked);
  assert.equal(asked.params.serverName,"Grok Build");
  assert.equal(asked.params.threadId,thread.id);
  other.reply(asked.id,{action:"cancel"});
  assert.ok(await until(()=>other.asked.length===2));
  assert.equal(other.asked[1].params.threadId,thread.id);
  other.reply(other.asked[1].id,{action:"cancel"});
  await other.waitFor(frame=>frame.method==="turn/completed"&&frame.params.threadId===thread.id);
});

test("Stop withdraws an ACP harness's waiting approval card and answers the harness as cancelled",async t=>{
  const fx=await scenario(t,{...GROK,prompts:[{steps:[{request:{method:"session/request_permission",params:{sessionId:"$sessionId",toolCall:{toolCallId:"t1",title:"Run tests",kind:"execute",rawInput:{command:"npm test"}},options:[{optionId:"once",kind:"allow_once"},{optionId:"no",kind:"reject_once"}]}}},{hang:true}]}]});
  const {rpc,next}=await relayHarness(t,"grok",fx);
  const started=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"}),threadId=started.thread.id;
  const approval=next(message=>message.method==="item/tool/requestApproval");
  await rpc("turn/start",{threadId,input:[{type:"text",text:"run the tests"}]});
  const request=await approval;
  // Re-pinned: Grok's options here have no names, so they read in Trebell's words, in Grok's order, then the stop.
  assert.deepEqual(request.params.approvalOptions.map(option=>option.label),["Allow this time","Don't allow","Cancel this request"]);
  assert.deepEqual([request.params.reason,request.params.trebellTitle,request.params.command],["Run tests",undefined,"npm test"],"an ACP harness's card keeps the card's own title and its harness's words, and shows the command");
  const resolved=next(message=>message.method==="serverRequest/resolved"),completed=next(message=>message.method==="turn/completed");
  await rpc("turn/interrupt",{threadId});
  assert.deepEqual((await resolved).params,{requestId:request.id,threadId});
  assert.equal((await completed).params.turn.status,"cancelled");
  assert.ok(await until(async()=>reply(await fx.log(),"session/request_permission")));
  assert.deepEqual(reply(await fx.log(),"session/request_permission"),{outcome:{outcome:"cancelled"}});
});

// A harness may run a call it calls pending: Antigravity's commands and Cursor's edits go from pending to completed with nothing in
// between. One its turn was stopped or failed with may have run, so it ends stopped, in the thread and in the open window before the
// turn's end, where it read "not run" (the ACP client marks a turn's unfinished calls cancelled). A call still pending once its turn
// completed did not run; work that runs on past its turn (runsPastTurn) is left to its own updates.
test("a call still pending when its turn is stopped or fails ends stopped before the turn's end, and one its completed turn never started stays pending",async t=>{
  const pending=(toolCallId,title,kind,extra={})=>({update:{sessionUpdate:"tool_call",toolCallId,title,kind,status:"pending",...extra}});
  const fx=await scenario(t,{...GROK,prompts:[
    {steps:[pending("edit","Edit File","edit"),pending("agent","Workflow · alpha","other",{runsPastTurn:true}),{hang:true}]},
    {steps:[pending("echo","echo PARITY","execute")],error:{code:-32603,message:"Internal error",data:{message:"The connection to the model dropped."}}},
    {steps:[pending("lint","npm run lint","execute")]},
  ]});
  const {ws,rpc,next,threadStore}=await relayHarness(t,"grok",fx);
  const started=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"}),threadId=started.thread.id;
  const sent=[];ws.on("message",raw=>{const message=JSON.parse(String(raw));if(message.method==="item/completed"||message.method==="turn/completed")sent.push(message)});
  // What the window was told of each call by the turn's end, and the turn's status: the completions before turn/completed, then its status.
  // stopAt: the call whose start the person sees before pressing Stop.
  const ended=async(start,stopAt=null)=>{
    const first=sent.length,began=stopAt?next(message=>message.method==="item/started"&&message.params.item?.id===stopAt):null,completed=next(message=>message.method==="turn/completed");
    await rpc("turn/start",{threadId,input:[{type:"text",text:start}]});
    if(stopAt){await began;await rpc("turn/interrupt",{threadId})}
    const turn=(await completed).params.turn,before=sent.slice(first,sent.indexOf(sent.find((message,index)=>index>=first&&message.method==="turn/completed")));
    return {status:turn.status,told:before.filter(message=>message.method==="item/completed").map(message=>[message.params.item.id,message.params.item.status])};
  };
  const stored=()=>Object.fromEntries(threadStore.get(threadId).turns.flatMap(turn=>turn.items).filter(item=>item.type!=="userMessage"&&item.type!=="agentMessage").map(item=>[item.id,item.status]));
  assert.deepEqual(await ended("edit the notes","agent"),{status:"cancelled",told:[["edit","stopped"]]},"the stopped turn's pending edit ends stopped; the workflow's agent is left to its own updates");
  assert.deepEqual(await ended("run it"),{status:"failed",told:[["echo","stopped"]]});
  assert.deepEqual(await ended("lint it"),{status:"completed",told:[]},"a completed turn leaves its call pending, which the window reads as not run");
  assert.deepEqual(stored(),{edit:"stopped",agent:"pending",echo:"stopped",lint:"pending"});
});

// A build before the relay ended such calls stopped stored them pending in their stopped or failed turn, and a turn a Trebell restart
// ended (interrupted, or failed) kept them so too: every read of the thread gives them stopped, as the relay ends them now, whichever
// read the window opens the thread with. A call its completed turn never started stays pending (the window reads it not run), and
// work that runs on past its turn is left to its own updates. The stored thread is left as it was.
test("a call an earlier build stored pending in a turn that was stopped, failed or cut off by a restart reads stopped in every read of the thread",async t=>{
  const fx=await scenario(t,{...GROK,prompts:[]});
  const {rpc,threadStore}=await relayHarness(t,"grok",fx);
  const thread=threadStore.create({runtime:"grok",cwd:fx.root,providerSessionId:"grok-session"});
  const pending=(id,extra={})=>({type:"commandExecution",id,command:"Run "+id,cwd:"",processId:null,source:"agent",status:"pending",commandActions:[],aggregatedOutput:null,exitCode:null,durationMs:null,...extra});
  const ended=(status,items)=>{const turn=threadStore.addTurn(thread.id,{inputText:"turn "+status,items});threadStore.finishTurn(thread.id,turn.id,{status});return turn.id};
  const ids=[
    ended("cancelled",[{type:"fileChange",id:"edit",status:"pending",changes:[{path:"notes.txt",kind:"edit"}]},pending("agent",{runsPastTurn:true}),pending("ran",{status:"completed",aggregatedOutput:"ok"})]),
    ended("failed",[pending("echo")]),ended("interrupted",[pending("deploy")]),ended("completed",[pending("lint")]),
  ];
  const statuses=items=>Object.fromEntries((items||[]).filter(item=>item.type!=="userMessage").map(item=>[item.id,item.status]));
  const byTurn=turns=>Object.fromEntries((turns||[]).map(turn=>[turn.id,statuses(turn.items)]));
  const read={[ids[0]]:{edit:"stopped",agent:"pending",ran:"completed"},[ids[1]]:{echo:"stopped"},[ids[2]]:{deploy:"stopped"},[ids[3]]:{lint:"pending"}};
  const entries=(await rpc("thread/items/list",{threadId:thread.id,sortDirection:"asc"})).data,oneTurn={};
  for(const id of ids)oneTurn[id]=statuses((await rpc("thread/items/list",{threadId:thread.id,turnId:id,sortDirection:"desc"})).data.map(entry=>entry.item));
  assert.deepEqual({
    "thread/read":byTurn((await rpc("thread/read",{threadId:thread.id})).thread.turns),
    "thread/resume":byTurn((await rpc("thread/resume",{threadId:thread.id})).thread.turns),
    "thread/turns/list":byTurn((await rpc("thread/turns/list",{threadId:thread.id,sortDirection:"asc",itemsView:"full"})).data),
    "thread/items/list":Object.fromEntries(ids.map(id=>[id,statuses(entries.filter(entry=>entry.turnId===id).map(entry=>entry.item))])),
    "thread/items/list of one turn":oneTurn,
  },{"thread/read":read,"thread/resume":read,"thread/turns/list":read,"thread/items/list":read,"thread/items/list of one turn":read});
  assert.deepEqual(byTurn(threadStore.get(thread.id).turns),{[ids[0]]:{edit:"pending",agent:"pending",ran:"completed"},[ids[1]]:{echo:"pending"},[ids[2]]:{deploy:"pending"},[ids[3]]:{lint:"pending"}},"the stored thread is left as it was");
});

test("an ACP harness's call the person declined, which then failed, reads as declined, and one its access level refused as not allowed, not failed (L10-F-4)",async t=>{
  const options=[{optionId:"once",kind:"allow_once"},{optionId:"no",kind:"reject_once"}];
  const fx=await scenario(t,root=>({...GROK,prompts:[{steps:[
    {update:{sessionUpdate:"tool_call",toolCallId:"t1",title:"rm -rf build",kind:"execute",status:"pending",rawInput:{command:"rm -rf build"}}},
    {request:{method:"session/request_permission",params:{sessionId:"$sessionId",toolCall:{toolCallId:"t1",title:"rm -rf build",kind:"execute",rawInput:{command:"rm -rf build"}},options}}},
    {update:{sessionUpdate:"tool_call_update",toolCallId:"t1",status:"failed",rawOutput:"Permission denied by user"}},
    {update:{sessionUpdate:"tool_call",toolCallId:"t2",title:"npm test",kind:"execute",status:"pending",rawInput:{command:"npm test"}}},
    {update:{sessionUpdate:"tool_call_update",toolCallId:"t2",status:"failed",rawOutput:{exitCode:1,stdout:"",stderr:"1 failing"}}},
    // A command in a folder outside the project, which Trebell's access level refuses without a card.
    {update:{sessionUpdate:"tool_call",toolCallId:"t3",title:"cat notes.txt",kind:"execute",status:"pending",rawInput:{command:"cat notes.txt",cwd:join(root,"..","elsewhere")}}},
    {request:{method:"session/request_permission",params:{sessionId:"$sessionId",toolCall:{toolCallId:"t3",title:"cat notes.txt",kind:"execute",rawInput:{command:"cat notes.txt",cwd:join(root,"..","elsewhere")}},options}}},
    {update:{sessionUpdate:"tool_call_update",toolCallId:"t3",status:"failed",rawOutput:"Permission denied"}},
  ]}]}));
  const {ws,rpc,next,threadStore}=await relayHarness(t,"grok",fx);
  const started=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"}),threadId=started.thread.id;
  const approval=next(message=>message.method==="item/tool/requestApproval"),completed=next(message=>message.method==="turn/completed");
  await rpc("turn/start",{threadId,input:[{type:"text",text:"clean the build"}]});
  const request=await approval;ws.send(JSON.stringify({id:request.id,result:{decision:"decline"}}));
  assert.equal((await completed).params.turn.status,"completed");
  const items=threadStore.get(threadId).turns.at(-1).items.filter(item=>item.type==="commandExecution");
  assert.deepEqual(items.map(item=>[item.command,item.status,item.refusal?.status??null]),[["rm -rf build","failed","declined"],["npm test","failed",null],["cat notes.txt","failed","notAllowed"]],"the declined call says so; a call that ran and failed still failed");
  assert.deepEqual(items.map(item=>item.refusal?.text??null),["Not run: it was not approved.",null,"Not run: it is outside the project folder, which this access level does not allow."],"each says why it did not run, in the person's words");
});

test("in Grok Auto the requests Grok asks about reach the user even when Trebell's policy would allow them",async t=>{
  const fx=await scenario(t,{...GROK,prompts:[{steps:[{request:{method:"session/request_permission",params:{sessionId:"$sessionId",toolCall:{toolCallId:"t1",title:"Read src/a.js",kind:"read"},options:[{optionId:"once",kind:"allow_once"},{optionId:"no",kind:"reject_once"}]}}}]}]});
  const {ws,rpc,next}=await relayHarness(t,"grok",fx);
  const started=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"never",sandbox:"workspace-write"});
  const approval=next(message=>message.method==="item/tool/requestApproval"),completed=next(message=>message.method==="turn/completed");
  await rpc("turn/start",{threadId:started.thread.id,input:[{type:"text",text:"read it"}]});
  const request=await approval;ws.send(JSON.stringify({id:request.id,result:{decision:"accept"}}));
  assert.equal((await completed).params.turn.status,"completed");
  assert.deepEqual(reply(await fx.log(),"session/request_permission"),{outcome:{outcome:"selected",optionId:"once"}});
});

test("a new access level relaunches Grok in that mode and resumes the same conversation; a dead process does the same",async t=>{
  const fx=await scenario(t,{...GROK,prompts:[{},{},{steps:[{exit:1}]},{}]});
  const {rpc,next,threadStore}=await relayHarness(t,"grok",fx);
  const started=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"}),threadId=started.thread.id;
  const turn=async(params,text)=>{const completed=next(message=>message.method==="turn/completed");await rpc("turn/start",{threadId,input:[{type:"text",text}],...params});return (await completed).params.turn.status};
  assert.equal(await turn({},"one"),"completed");
  assert.equal(await turn({approvalPolicy:"never",sandbox:"workspace-write"},"two"),"completed");
  assert.equal(await turn({},"three"),"failed","the process exits mid-turn");
  assert.equal(await turn({},"four"),"completed","the next turn starts Grok again");
  const log=await fx.log();
  assert.deepEqual(log.filter(entry=>entry.launch).map(entry=>entry.launch.at(-1)),["supervised","auto","auto"]);
  assert.deepEqual(requested(log,"session/resume").map(entry=>entry.params.sessionId),["grok-session","grok-session"]);
  assert.equal(requested(log,"session/new").length,1,"the conversation is never started over");
  assert.ok(requested(log,"session/prompt").every(entry=>entry.params.sessionId==="grok-session"));
  assert.equal(threadStore.get(threadId).providerSessionId,"grok-session");
});

// What a prompt sent as text, its working context with it, and the row a turn keeps for the conversation its prompt handed over.
const sentText=entry=>entry.params.prompt.map(part=>typeof part.text==="string"?part.text:"").join("\n");
const handoffRow=turn=>turn?.items?.find(item=>item.type==="sessionHandoff")||null;

test("an Antigravity revert cuts the thread and the next turn starts a fresh Antigravity session, handed the conversation the thread kept",async t=>{
  const fx=await scenario(t,{...ANTIGRAVITY,prompts:[{},{},{}]});
  const {rpc,next,threadStore}=await relayHarness(t,"antigravity",fx);
  const started=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"}),threadId=started.thread.id;
  const turns=[];
  for(const text of ["first","second"]){const completed=next(message=>message.method==="turn/completed");turns.push((await rpc("turn/start",{threadId,input:[{type:"text",text}]})).turn);await completed}
  const reverted=next(message=>message.method==="thread/reverted");
  const result=await rpc("thread/revert",{threadId,beforeTurnId:turns[1].id});await reverted;
  assert.deepEqual(result.thread.turns.map(turn=>turn.id),[turns[0].id]);assert.equal(threadStore.get(threadId).providerSessionId,"");
  const completed=next(message=>message.method==="turn/completed");await rpc("turn/start",{threadId,input:[{type:"text",text:"again"}]});await completed;
  const log=await fx.log();
  assert.equal(requested(log,"session/new").length,2,"the next turn runs in a new Antigravity session");assert.equal(requested(log,"session/resume").length,0);
  // The new session is handed the turns the thread kept, the one it went back past left out.
  const sent=sentText(requested(log,"session/prompt").at(-1));
  assert.match(sent,/handed over because this thread went back to an earlier message and continues in a new Antigravity session/);
  assert.match(sent,/\[turn 1 · user\]\nfirst/);assert.doesNotMatch(sent,/second/);
  assert.equal(handoffRow(threadStore.get(threadId).turns.at(-1))?.title,"This thread went back to an earlier message, so it continues in a new Antigravity session with the earlier messages handed over.");
  assert.equal(threadStore.get(threadId).providerMeta.historyHandoff.status,"delivered");
});

test("an Antigravity turn's pasted text reaches it as embedded content, in a session granted Trebell's attachments folder",async t=>{
  const fx=await scenario(t,{...ANTIGRAVITY_CONTENT,prompts:[{}]});
  const {rpc,next}=await relayHarness(t,"antigravity",fx);
  const attachments=join(fx.root,"home","attachments"),pasted=join(attachments,"1-ab-pasted-context.txt");
  await mkdir(attachments,{recursive:true});await writeFile(pasted,"crash report line\n","utf8");
  const started=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"}),threadId=started.thread.id;
  const completed=next(message=>message.method==="turn/completed");
  await rpc("turn/start",{threadId,input:[{type:"text",text:"what crashed?"},{type:"mention",name:"1-ab-pasted-context.txt",path:pasted}]});
  assert.equal((await completed).params.turn.status,"completed");
  const log=await fx.log();
  assert.deepEqual(requested(log,"session/new")[0].params.additionalDirectories,[attachments],"the relay grants Trebell's own attachments folder");
  const sent=requested(log,"session/prompt")[0].params.prompt;
  assert.ok(sent.some(part=>part.type==="resource"&&part.resource.uri===pathToFileURL(pasted).href&&part.resource.text==="crash report line\n"),"the pasted text is embedded");
  assert.equal(sent.some(part=>part.type==="resource_link"),false);
});

test("a Grok revert cuts the thread and the next turn starts a fresh Grok session, handed the conversation the thread kept; one back to the start hands none",async t=>{
  const fx=await scenario(t,{...GROK,prompts:[{},{},{},{}]});
  const {rpc,next,threadStore}=await relayHarness(t,"grok",fx);
  const started=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"}),threadId=started.thread.id;
  const turns=[];
  for(const text of ["first","second"]){const completed=next(message=>message.method==="turn/completed");turns.push((await rpc("turn/start",{threadId,input:[{type:"text",text}]})).turn);await completed}
  const reverted=next(message=>message.method==="thread/reverted");
  const result=await rpc("thread/revert",{threadId,beforeTurnId:turns[1].id});await reverted;
  assert.deepEqual(result.thread.turns.map(turn=>turn.id),[turns[0].id]);assert.equal(threadStore.get(threadId).providerSessionId,"");
  assert.deepEqual(requested(await fx.log(),"session/close").map(entry=>entry.params.sessionId),["grok-session"],"the reverted conversation's session is closed");
  const completed=next(message=>message.method==="turn/completed");await rpc("turn/start",{threadId,input:[{type:"text",text:"again"}]});
  assert.equal((await completed).params.turn.status,"completed");
  const log=await fx.log();
  assert.equal(requested(log,"session/new").length,2,"the next turn runs in a new Grok session");assert.equal(requested(log,"session/resume").length,0,"the reverted conversation is not resumed");
  const sent=sentText(requested(log,"session/prompt").at(-1));
  assert.match(sent,/handed over because this thread went back to an earlier message and continues in a new Grok Build session/);
  assert.match(sent,/\[turn 1 · user\]\nfirst/);assert.doesNotMatch(sent,/second/);
  assert.equal(handoffRow(threadStore.get(threadId).turns.at(-1))?.title,"This thread went back to an earlier message, so it continues in a new Grok Build session with the earlier messages handed over.");
  await assert.rejects(rpc("thread/revert",{threadId,beforeTurnId:"missing-turn"}),/Grok Build revert target turn was not found/);
  // Back to before its first turn, the thread keeps nothing to hand over, and the next turn starts with nothing but its own message.
  const toStart=next(message=>message.method==="thread/reverted");
  await rpc("thread/revert",{threadId,beforeTurnId:threadStore.get(threadId).turns[0].id});await toStart;
  assert.equal(threadStore.get(threadId).providerMeta.historyHandoff,undefined);
  const fresh=next(message=>message.method==="turn/completed");await rpc("turn/start",{threadId,input:[{type:"text",text:"anew"}]});
  assert.equal((await fresh).params.turn.status,"completed");
  assert.doesNotMatch(sentText(requested(await fx.log(),"session/prompt").at(-1)),/handed over because/);
  assert.equal(handoffRow(threadStore.get(threadId).turns.at(-1)),null);
});

test("a changed Antigravity model list is announced once to its listeners, which can stop listening",()=>{
  const manager=new AgentRuntimeManager({state:{settings:()=>({activeEnvironmentId:null})},env:{...process.env}}),agy={id:"antigravity-default",kind:"antigravity"},heard=[];
  const stop=manager.onModelsChanged(change=>heard.push(change));
  manager.rememberAcpSessionModels(agy,ANTIGRAVITY.sessionNew);
  assert.deepEqual(heard,[{runtime:"antigravity",instanceId:"antigravity-default",environmentId:null}],"the account's list replaces the stand-in list");
  manager.rememberAcpSessionModels(agy,ANTIGRAVITY.sessionNew);
  assert.equal(heard.length,1,"the same list again changes nothing");
  manager.rememberAcpSessionModels({id:"grok-default",kind:"grok"},ANTIGRAVITY.sessionNew);
  assert.equal(heard.length,1,"only Antigravity reports its list from sessions");
  stop();
  manager.rememberAcpSessionModels(agy,{configOptions:[select("model","model","gemini-3.1-pro-high",[["gemini-3.1-pro-high","Gemini 3.1 Pro (High)"]])]});
  assert.equal(heard.length,1);
});

test("an Antigravity session's model list reaches the open app as a models update, also when its model option changes",async t=>{
  const changed=[select("mode","mode","default",["default","auto_edit","yolo"]),select("model","model","gemini-3.8-flash-high",[["gemini-3.8-flash-high","Gemini 3.8 Flash (High)"],["gemini-3.1-pro-high","Gemini 3.1 Pro (High)"],["gemini-4-pro","Gemini 4 Pro"]])];
  const fx=await scenario(t,{...ANTIGRAVITY,prompts:[{steps:[{update:{sessionUpdate:"config_option_update",configOptions:changed}}]}]});
  const models=new AgentRuntimeManager({state:{settings:()=>({activeEnvironmentId:null})},env:{...process.env,TREBELL_HOME:join(fx.root,"home")}});
  const runtimeManager={...scenarioRuntimeManager("antigravity",fx),onModelsChanged:listener=>models.onModelsChanged(listener),rememberAcpSessionModels:(...args)=>models.rememberAcpSessionModels(...args)};
  const {rpc,next}=await relayHarness(t,"antigravity",fx,{runtimeManager});
  const listed=next(message=>message.method==="agentRuntime/models/updated");
  const started=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"});
  assert.deepEqual((await listed).params,{runtime:"antigravity",instanceId:"antigravity-default",environmentId:null});
  const relisted=next(message=>message.method==="agentRuntime/models/updated"),completed=next(message=>message.method==="turn/completed");
  await rpc("turn/start",{threadId:started.thread.id,input:[{type:"text",text:"hi"}]});
  assert.deepEqual((await relisted).params,{runtime:"antigravity",instanceId:"antigravity-default",environmentId:null});
  await completed;
});

test("Grok compacts with its own /compact command, run as a turn that records the compaction",async t=>{
  const fx=await scenario(t,{...GROK,prompts:[{steps:[{update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text:"Context compacted."}}}]}]});
  const {rpc,next,threadStore}=await relayHarness(t,"grok",fx);
  const started=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"}),threadId=started.thread.id;
  const compacted=next(message=>message.method==="thread/compacted"),completed=next(message=>message.method==="turn/completed");
  const result=await rpc("thread/compact/start",{threadId});
  assert.equal(result.ok,true);await compacted;assert.equal((await completed).params.turn.status,"completed");
  assert.deepEqual(requested(await fx.log(),"session/prompt")[0].params.prompt,[{type:"text",text:"/compact"}]);
  assert.ok(threadStore.get(threadId).turns.at(-1).items.some(item=>item.type==="contextCompaction"));
});

test("a remote OpenCode thread compacts with OpenCode's /compact and reverts into a fresh session on its ACP server",async t=>{
  const configOptions=[select("model","model","opencode/big-pickle",[["opencode/big-pickle","Big Pickle"]]),select("mode","mode","build",[["build","build"],["plan","plan"]])];
  const fx=await scenario(t,{initialize:{protocolVersion:1,agentCapabilities:{loadSession:true}},sessionNew:{sessionId:"ses_remote",configOptions},prompts:[{},{},{},{}]});
  // OpenCode in a remote environment runs `opencode acp` through the remote shell, played here by the scenario agent.
  const runtimeManager={...scenarioRuntimeManager("opencode",fx),
    processSpawner:()=>options=>spawn(process.execPath,fx.args,{env:fx.env,stdio:options.stdio,windowsHide:true}),
    remoteIo:cwd=>({root:String(cwd||"/srv/app"),readBytes:async()=>Buffer.alloc(0),spawn:()=>{throw new Error("no remote terminals here")}}),
  };
  const {rpc,next,threadStore}=await relayHarness(t,"opencode",fx,{runtimeManager});
  const started=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"}),threadId=started.thread.id;
  assert.equal(started.thread.providerSessionId,"ses_remote");
  const turns=[];
  for(const text of ["first","second"]){const completed=next(message=>message.method==="turn/completed");turns.push((await rpc("turn/start",{threadId,input:[{type:"text",text}]})).turn);await completed}
  const compacted=next(message=>message.method==="thread/compacted"),compactDone=next(message=>message.method==="turn/completed");
  assert.equal((await rpc("thread/compact/start",{threadId})).ok,true);
  await compacted;assert.equal((await compactDone).params.turn.status,"completed");
  assert.deepEqual(requested(await fx.log(),"session/prompt").at(-1).params.prompt,[{type:"text",text:"/compact"}],"OpenCode's ACP server runs /compact as its session summary");
  assert.ok(threadStore.get(threadId).turns.at(-1).items.some(item=>item.type==="contextCompaction"));
  const reverted=next(message=>message.method==="thread/reverted");
  const result=await rpc("thread/revert",{threadId,beforeTurnId:turns[1].id});await reverted;
  assert.deepEqual(result.thread.turns.map(turn=>turn.id),[turns[0].id]);assert.equal(threadStore.get(threadId).providerSessionId,"");
  const completed=next(message=>message.method==="turn/completed");await rpc("turn/start",{threadId,input:[{type:"text",text:"again"}]});
  assert.equal((await completed).params.turn.status,"completed");
  const log=await fx.log();
  assert.equal(requested(log,"session/new").length,2,"the next turn runs in a new OpenCode session");assert.equal(requested(log,"session/load").length,0);
});

test("turn/start brings the composer's effort, speed and Cursor model settings to Cursor after the thread's model",async t=>{
  const opus=[
    {...select("effort","thought_level","medium",["low","medium","high"]),name:"Effort"},
    {...select("fast","model_config","false",[["false","Off"],["true","On"]]),name:"Fast"},
    {...select("context","model_config","300k",[["300k","300K"],["1m","1M"]]),name:"Context"},
    {...select("thinking","thought_level","true",[["false","Off"],["true","On"]]),name:"Thinking"},
  ];
  const fx=await scenario(t,{...CURSOR,modelOptions:{"claude-opus-5":opus},prompts:[{},{}]});
  const {rpc,next}=await relayHarness(t,"cursor",fx);
  const started=await rpc("thread/start",{cwd:fx.root,model:"claude-opus-5",approvalPolicy:"on-request",sandbox:"workspace-write"}),threadId=started.thread.id;
  const turn=async params=>{const completed=next(message=>message.method==="turn/completed");await rpc("turn/start",{threadId,model:"claude-opus-5",input:[{type:"text",text:"go"}],...params});return (await completed).params.turn.status};
  assert.equal(await turn({reasoningEffort:"high",serviceTier:"fast",modelOptions:{context:"1m",thinking:"false"}}),"completed");
  assert.equal(await turn({reasoningEffort:null,serviceTier:null,modelOptions:{}}),"completed");
  const log=await fx.log(),order=log.filter(entry=>entry.method==="session/set_config_option"||entry.method==="session/prompt").map(entry=>entry.method==="session/prompt"?"prompt":`${entry.params.configId}=${entry.params.value}`);
  assert.deepEqual(order,["model=claude-opus-5","effort=high","fast=true","context=1m","thinking=false","prompt","fast=false","prompt"],"a setting the next turn does not pick stays as it is, and Standard turns Fast off");
});

test("Cursor runs a Plan turn in its plan mode and any other turn in its agent mode, with Read only in its ask mode",async t=>{
  const fx=await scenario(t,{...CURSOR,prompts:[{},{},{}]});
  const {session,updates}=harness(t,fx,{runtime:"cursor"});
  await session.start();
  session.setCollaborationMode("plan");await session.prompt([{type:"text",text:"plan it"}],{agent:"ask"});
  session.setCollaborationMode("default");await session.prompt([{type:"text",text:"build it"}]);
  session.setCollaborationMode("plan");session.setPermissionMode("read-only");await session.prompt([{type:"text",text:"look"}]);
  const log=await fx.log(),order=log.filter(entry=>entry.method==="session/set_config_option"||entry.method==="session/prompt").map(entry=>entry.method==="session/prompt"?"prompt":`${entry.params.configId}=${entry.params.value}`);
  assert.deepEqual(order,["model=default","mode=plan","prompt","mode=agent","prompt","mode=ask","prompt"],"Cursor's plan or agent mode; an agent name is not a Cursor mode");
  assert.equal(updates.some(update=>Array.isArray(update.agents)),false,"Cursor's modes are not offered as agents");
  const planless=await scenario(t,{...CURSOR,sessionNew:{...CURSOR_SETUP,configOptions:[select("mode","mode","agent",["agent","ask"]),CURSOR_SETUP.configOptions[1]]}});
  const other=harness(t,planless,{runtime:"cursor"});
  await other.session.start();other.session.setCollaborationMode("plan");
  await assert.rejects(other.session.prompt([{type:"text",text:"plan it"}]),error=>isSessionRefusal(error)&&/does not offer a plan mode, so the turn was not sent/.test(error.message));
  assert.equal(requested(await planless.log(),"session/prompt").length,0);
});

test("Cursor threads offer the composer's Plan mode, remember it per thread and run it in Cursor's plan mode",async t=>{
  const fx=await scenario(t,{...CURSOR,prompts:[{},{},{}]});
  const {rpc,next,threadStore}=await relayHarness(t,"cursor",fx);
  assert.deepEqual((await rpc("collaborationMode/list",{})).data.map(item=>item.mode),["default","plan"]);
  const started=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"}),threadId=started.thread.id;
  const turn=async params=>{const completed=next(message=>message.method==="turn/completed");await rpc("turn/start",{threadId,input:[{type:"text",text:"go"}],...params});return (await completed).params.turn.status};
  assert.equal(await turn({collaborationMode:{mode:"plan",settings:{model:"default"}}}),"completed");
  assert.equal(threadStore.get(threadId).settings.collaborationMode.mode,"plan");
  assert.equal(await turn({}),"completed","a turn that names no mode keeps the thread's");
  assert.equal((await rpc("thread/resume",{threadId})).collaborationMode.mode,"plan","reopening the thread shows its Plan mode");
  assert.equal(await turn({collaborationMode:{mode:"default",settings:{model:"default"}}}),"completed");
  const modes=requested(await fx.log(),"session/set_config_option").filter(entry=>entry.params.configId==="mode").map(entry=>entry.params.value);
  assert.deepEqual(modes,["plan","agent"],"the second Plan turn is already in plan mode");
});
