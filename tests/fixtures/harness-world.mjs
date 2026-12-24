// Every harness Trebell drives through its agent relay, each behind its own scripted stand-in and all behind one shape, so a rule about
// sending a message is checked once for all of them. Trebell Native is the app's active harness throughout: a thread must run in its own.
// What reached a harness is read from the stand-in itself, never from Trebell's own account of it.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AcpAgentSession } from "../../src/acp-agent-session.mjs";
import * as agentRelay from "../../src/agent-relay.mjs";
import { ClaudeAgentSession } from "../../src/claude-agent-session.mjs";
import { MuseAgentSession } from "../../src/muse-agent-session.mjs";
import { OpenCodeAgentSession } from "../../src/opencode-agent-session.mjs";
import { OpenCode2AgentSession } from "../../src/opencode2-agent-session.mjs";
import { HARNESS_SENDERS } from "../../src/relay-thread-view.mjs";
import { TrebellStateStore } from "../../src/trebell-state.mjs";
import { startFakeOpenCode1, FAKE_OPENCODE1_MODEL } from "./fake-opencode1-server.mjs";
import { startFakeOpenCode2, writeFakeOpenCode2Serve } from "./fake-opencode2-server.mjs";
import { museRelay } from "./muse/relay-harness.mjs";
import { nextHello, openWindow, submissionEnd, submitOf } from "./next-window.mjs";
import { acpRelay, onCleanup, scriptedAcp, select } from "./scripted-acp.mjs";
import { claudeResult, scriptedClaudeSdk } from "./scripted-claude-sdk.mjs";

export const HARNESSES=Object.freeze(["claude","cursor","grok","opencode","antigravity","muse"]);
export const STEERED=Object.freeze(["claude","opencode","muse","grok"]);
// What Google's own Antigravity program (agy acp 1.6.2, signed out) says of itself. The stand-in is the server before it unless a test
// gives it this.
export const AGY_PROGRAM=Object.freeze({protocolVersion:1,agentInfo:{name:"Antigravity ACP Server",version:"1.6.2"},
  agentCapabilities:{loadSession:true,promptCapabilities:{image:true,audio:true,embeddedContext:true},sessionCapabilities:{resume:{},close:{},load:{},list:{},additionalDirectories:{},fork:{}},mcpCapabilities:{http:true},
    auth:{logout:{}},_meta:{antigravity:{tier:true,systemPrompt:{append:true},autoReview:true,turnUsage:true}}}});
export const SUBMIT="trebell/turn/submit";
export const asking=(kinds=HARNESSES)=>({...nextHello(),harnessSends:kinds});
const say=text=>({update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text}}});
const textOf=parts=>(Array.isArray(parts)?parts:[{type:"text",text:String(parts??"")}]).filter(part=>part?.type==="text").map(part=>part.text).join("\n");

// Each stand-in: model, what the relay needs to run it, the texts it was sent in order, and release(), which lets a held turn end.
// Its own options let a test play the turns itself: Claude Code's turn, control and init (scripted-claude-sdk.mjs), OpenCode's onPrompt
// with version 2 for an OpenCode 2 server and its server's options (fake-opencode1-server.mjs, fake-opencode2-server.mjs), and an ACP harness's scenario (acp) or
// what is started in the scripted agent's place (launch, asked at each start for its args and env). modeArgs: the harness takes its access
// level as it is launched, as Cursor does, so another level starts it again.
const STANDS={
  async claude(t,{hold,turn=null,control={},init=null,env=null}){
    const gate=Promise.withResolvers(),got=[];
    const {sdk,calls}=scriptedClaudeSdk({control,init,turn:async frame=>{
      const {message,emit}=frame,at=got.push(textOf(message.message.content));
      if(turn)return turn(frame);
      // A message sent into the running turn joins it: it has no turn or answer of its own.
      if(message.priority==="now")return;
      if(hold&&at===1)await gate.promise;
      emit({type:"assistant",uuid:`answer-${at}`,parent_tool_use_id:null,message:{id:`msg-${at}`,model:"claude-test",content:[{type:"text",text:"Checked."}]}});
      emit(claudeResult(message));
    }});
    return {model:"claude-test",sent:async()=>got,release:()=>gate.resolve(),relay:{claudeSdk:sdk},manager:{executable:()=>"claude",...(env?{childEnv:()=>env}:{})},session:ClaudeAgentSession,calls};
  },
  async opencode(t,{hold,onPrompt=null,version=1,server={},cwd}){
    const gate=Promise.withResolvers(),got=[];
    if(version===2){
      // The thread's folder holds the `serve` stand-in, so the session runs OpenCode as a server of its own.
      await writeFakeOpenCode2Serve(cwd);
      const fake=await startFakeOpenCode2({...server,onPrompt:turn=>{got.push(String(turn.body?.text??""));return onPrompt?.({...turn,fake})}});
      onCleanup(t,()=>fake.close());
      return {model:FAKE_OPENCODE1_MODEL,sent:async()=>got,release(){},fake,session:OpenCode2AgentSession,calls:fake.calls,version:"2.0.24",manager:{childEnv:()=>({...process.env,FAKE_OPENCODE2_URL:fake.url})}};
    }
    const fake=await startFakeOpenCode1({...server,onPrompt:async turn=>{const {body}=turn,at=got.push(textOf(body.parts));if(onPrompt)return onPrompt({...turn,fake});if(hold&&at<=2)await (at===1||got.length>1?gate.promise:null);return "Checked."}});
    onCleanup(t,()=>fake.close());
    return {model:FAKE_OPENCODE1_MODEL,sent:async()=>got,release:()=>gate.resolve(),fake,profile:{serverUrl:fake.url},session:OpenCodeAgentSession,agents:[{name:"build"},{name:"plan"}],calls:fake.calls};
  },
  async muse(t,{environment={}}){
    const muse=await museRelay("trebell-muse-sends-",{environment});
    onCleanup(t,()=>muse.close());
    const read=async()=>(await readFile(muse.log,"utf8").catch(()=>"")).split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line).frame)
      .filter(frame=>["turn/start","turn/steer"].includes(frame?.method)).map(frame=>textOf(frame.params.input));
    return {model:"muse-wonder-1.0",sent:read,muse,session:MuseAgentSession};
  },
};
for(const kind of ["cursor","grok","antigravity"])STANDS[kind]=async(t,{hold,prompts,acp={},launch=null,modeArgs=false})=>{
  const model={cursor:"parser-fast",grok:"grok-4.7",antigravity:"gemini-3.8-flash-high"}[kind];
  const models={currentModelId:model,availableModels:[{modelId:model,name:"Review model",...(kind==="grok"?{_meta:{reasoningEffort:"high",reasoningEfforts:[{value:"low"},{value:"high",default:true}]}}:{})}]};
  const configOptions={
    cursor:[select("mode","mode","agent",["agent","plan","ask"]),select("model","model","default",[["default","Auto"],[model,"Review model"]]),select("effort","thought_level","low",["low","high"])],
    antigravity:[select("mode","mode","default",["default","auto_edit","yolo"]),select("model","model",model,[model])],grok:[],
  }[kind];
  const setup={...(kind==="cursor"?{}:{models}),configOptions};
  const fx=await scriptedAcp(t,{
    initialize:{protocolVersion:1,agentCapabilities:{loadSession:true,...(kind==="cursor"?{}:{sessionCapabilities:{resume:{}}})}},sessionNew:setup,sessionLoad:setup,sessionResume:setup,cancels:true,
    prompts:prompts||[{steps:[say("Checked."),...(hold?[{waitForRelease:true}]:[])]},{steps:[say("Checked again.")]},{steps:[say("Checked once more.")]}],...acp,
  });
  // Grok Build takes a message into its running turn with a call of its own.
  const sent=async()=>(await fx.log()).filter(entry=>entry.method==="session/prompt"||entry.method==="_x.ai/interject").map(entry=>entry.params.text??textOf(entry.params.prompt));
  // release(name) lets go of a step that waits for the release of that name.
  return {model,sent,release:name=>writeFile(join(fx.root,"scenario.json.released"+(name?"-"+name:"")),""),fx,manager:{executable:()=>process.execPath,acpArgs:(_instance,mode)=>launch?.().args??[...fx.args,...(modeArgs?[String(mode)]:[])],childEnv:()=>({...fx.env,...launch?.().env})},session:AcpAgentSession};
};

/**
 * The relay with one harness's stand-in behind it and Trebell Native active.
 * hold: the first turn stays open until release(threadId). services: more of the submit's services. settings: more settings.
 * shares: the harness's two profiles can go on with each other's threads. relayOptions: more of the relay's options. serverEnv: more of the server's own environment. What else is given goes to the stand-in
 * (STANDS).
 */
export async function harnessWorld(t,kind,{hold=false,services={},settings={},prompts=null,environment={},harnessSends=HARNESS_SENDERS,relayOptions={},serverEnv={},shares=false,...script}={}){
  const root=await mkdtemp(join(tmpdir(),`trebell-sends-${kind}-`));
  onCleanup(t,()=>rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:100}));
  const cwd=join(root,"parser project");await mkdir(cwd);await writeFile(join(cwd,"parser.js"),"export const offset=1;\n");
  const stand=await STANDS[kind](t,{hold,prompts,environment,cwd,...script}),profile=kind+"-default";
  // Two profiles, so a send that fell back to another one of its harness would be seen.
  const profiles=stand.muse?null:[{id:profile,kind,displayName:kind,enabled:true,...stand.profile},{id:kind+"-other",kind,displayName:"Other",enabled:true,...stand.profile},{id:"native-default",kind:"native",enabled:true}];
  let state=stand.muse?.state;
  if(!state){const env={...process.env,TREBELL_HOME:join(root,"home")};delete env.CLAUDE_CONFIG_DIR;state=new TrebellStateStore(env);onCleanup(t,()=>state.close())}
  state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",activeEnvironmentId:null,continueThreadsAfterRestart:false,...settings});
  const launched=[],seen=[];
  const manager=stand.muse?.manager||{
    instances:()=>profiles.map(item=>({...item})),activeInstance:()=>({...profiles.at(-1)}),activeRuntime:()=>state.settings().agentRuntime,compatibleInstanceIds:()=>shares?profiles.filter(item=>item.kind===kind).map(item=>item.id):[profile],
    probe:async instance=>{launched.push(instance.id);return {id:instance.id,name:kind,available:true,authenticated:true,version:stand.version||"fixture"}},
    runtimeCwd:folder=>folder,processSpawner:()=>null,remoteIo:()=>null,childEnv:()=>({}),executable:()=>process.execPath,authMethod:()=>"sign-in",env:{TREBELL_HOME:join(root,"home"),...serverEnv},...stand.manager,
  };
  // The access level each message ran with, as its own session held it when the message went.
  const prompt=stand.session.prototype.prompt,levels=stand.session.prototype.setPermissionMode;let lastLevel=null;
  t.mock.method(stand.session.prototype,"setPermissionMode",function(mode){lastLevel=mode;return levels.apply(this,arguments)});
  t.mock.method(stand.session.prototype,"prompt",function(...args){seen.push({mode:this.permissionMode??lastLevel});return prompt.apply(this,args)});
  const row={id:stand.model,name:"Review model",provider:kind,reasoningEfforts:["low","high"]},asked=[],requests=[];
  const catalog=()=>({agentRuntime:kind,ready:true,models:[stand.model],metadata:{agentRuntime:kind,provider:kind,models:[row]},...(stand.agents?{inventory:{agents:stand.agents}}:{})});
  const operations={models:catalog,cloneJob:()=>null,validateAttachments:()=>({}),gitInfo:()=>({isGit:false}),checkpoint:()=>({id:"capture"}),linkCheckpoint:()=>({}),
    contextPacket:()=>({skipped:true}),generalWorkspace:async()=>({path:cwd,environmentId:null}),environmentAvailable:()=>true,...services};
  const submitServices=Object.fromEntries(Object.entries(operations).map(([name,run])=>[name,(...args)=>{asked.push([name,...args]);return run(...args)}]));
  const journal={record(){},recordProtocol(entry){if(entry.direction==="client")requests.push(entry)}};
  const relay=await acpRelay(t,kind,{root},{runtimeManager:manager,state,journal,submitServices,harnessTextSegments:agentRelay.GUI_RELAY_TEXT_SEGMENTS,harnessSends,...stand.relay,...relayOptions});
  onCleanup(t,()=>relay.threadStore.close());
  const store=relay.threadStore;
  const open=async(hello=asking([kind]),options)=>{const window=await openWindow(relay.url,hello,options);onCleanup(t,()=>window.close());return window};
  const draft=(id,target,patch={})=>submitOf({clientMessageId:id,target,harness:kind,model:stand.model,provider:null,permissionMode:"supervised",text:"Check parser.js",...patch});
  const send=async(window,params)=>(await submissionEnd(window,(await window.request(SUBMIT,params)).submissionId)).params;
  const ended=(window,turnId)=>window.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.id===turnId).then(frame=>frame.params.turn);
  return {
    kind,root,cwd,state,store,relay,open,draft,send,ended,launched,seen,asked,requests,profile,model:stand.model,stand,catalog,
    project:{project:{path:cwd,environmentId:null}},
    sent:async()=>(await stand.sent()).filter(Boolean),
    /** Ends the first turn. Muse Code's stand-in holds one until a message joins it, so another window gives it one. */
    async release(threadId){
      if(!stand.muse)return stand.release();
      const running=store.get(threadId).turns.findLast(turn=>turn.status==="inProgress");
      await relay.rpc("turn/steer",{threadId,expectedTurnId:running.id,input:[{type:"text",text:"Carry on."}]});
    },
    /** The words of a first message that Muse Code's stand-in keeps open. */
    held:"Check parser.js and hold until steered",
    /** Turns a profile off, as Settings does. */
    turnOff(id=profile){
      if(stand.muse)state.updateSettings({agentRuntimeInstances:state.settings().agentRuntimeInstances.map(item=>item.id===id?{...item,enabled:false}:item)});
      else profiles.find(item=>item.id===id).enabled=false;
    },
    methods:()=>requests.map(entry=>entry.method),
  };
}
export function onlyOnce(texts,words){assert.equal(texts.filter(text=>text.includes(words)).length,1,`${JSON.stringify(words)} reached the harness once: ${JSON.stringify(texts)}`)}
