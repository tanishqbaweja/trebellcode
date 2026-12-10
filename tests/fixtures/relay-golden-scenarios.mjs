// The scripted turns the relay's golden files hold (tests/relay-goldens.test.mjs), for recordRelayTurn (relay-golden-recorder.mjs). Each
// sets its harness up as the existing tests and e2e fixtures do, with their fakes: Trebell Native's provider answers call by call through
// the session's stream hook, as ui/e2e/native-stream-fixture.js scripts it; Claude Code's SDK is scripted (scripted-claude-sdk.mjs), as
// the Claude relay harness (ui/e2e/claude-relay-harness.js) drives it; and OpenCode 1.x is its fake server (fake-opencode1-server.mjs),
// as the OpenCode relay app (ui/e2e/opencode-relay-app.js) and opencode1-relay.mjs run it. Every id and text a script gives is fixed,
// so the frames differ between runs only where the relay, the thread store or a session makes an id or reads a clock.
// Each script moves the clock (tick) between the events of its turn, each time by a number of milliseconds no other tick of the script
// moves it, so the turn's start, a tool's start and end and the reply's end each read a moment of their own in the golden. A tick waits
// first for what the event before it does, the frame it makes or the fake's next call, so it falls between the same two events in
// every run.
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { AgentRuntimeManager } from "../../src/agent-runtime-manager.mjs";
import { AgentThreadStore } from "../../src/agent-thread-store.mjs";
import { ContextEngine } from "../../src/context-engine.mjs";
import { NATIVE_REPLY_STREAM } from "../../src/native-agent-session.mjs";
import { TrebellStateStore } from "../../src/trebell-state.mjs";
import { startFakeOpenCode1 } from "./fake-opencode1-server.mjs";
import { claudeResult, scriptedClaudeSdk } from "./scripted-claude-sdk.mjs";

// The project every turn works in: one file, which each turn's tool call reads or lists.
async function project(root){
  const repo=join(root,"repo");await mkdir(repo,{recursive:true});
  await writeFile(join(repo,"session.js"),"export class SessionManager { refresh(){ return true; } }\n","utf8");
  return repo;
}
const textOf=frame=>JSON.stringify(frame);

// Trebell Native: the model says what it will do, reads session.js and answers. Both calls stream through the session's hook. The first
// call's text shows as a draft until its tool call withdraws it; the answer's first part shows at once, the next waits for the relay's
// 50 ms batch, which the script ticks through, and the rest goes out with the final reply: the ticks after it add up to less than 50 ms.
// The hook reaches the relay as the session calls it, so a tick in a call falls between the same two events in every run. The read runs
// in the session between the two calls, after the relay stamps its start and before it stamps its end. The tool gateway reports the
// read's start to the relay's journal (Trebell's server gives the relay one), so the script ticks there and the read's end reads a
// moment of its own.
export const NATIVE_PREAMBLE="I will read session.js first, since the question is what the file exports and the file is short enough to read whole.\n\nThen I will say what its class does and how its one method answers.";
export const NATIVE_ANSWER=[
  "session.js exports one class, SessionManager, and nothing else: no functions, constants or default export sit beside it in the file, and nothing runs when it is imported.\n\n",
  "Its only method is refresh, ",
  "which takes no arguments ",
  "and always returns true, so a refresh never reports a failure.",
];
const nativeReply=(request,id,text,extra={})=>({id,provider:request.provider,model:request.model,text,toolCalls:[],finishReason:"stop",usage:{inputTokens:120,outputTokens:40,totalTokens:160},...extra});
export const nativeTurn={
  searchTerm:"SessionManager",
  async open({root}){
    const repo=await project(root),env={...process.env,TREBELL_HOME:join(root,"home")},state=new TrebellStateStore(env);
    state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",modelProvider:"openai",activeEnvironmentId:null});
    const runtimeManager=new AgentRuntimeManager({state,env}),threadStore=new AgentThreadStore(env),script=[];
    const nativeProviderTurn=async request=>{
      const step=script.shift();if(!step)throw new Error("unexpected provider call");
      const hook=request[NATIVE_REPLY_STREAM];return step(request,typeof hook==="function"?hook:()=>{});
    };
    // The relay's journal keeps nothing here: it hands each entry to the script (onJournal).
    let heard=null;const journal={record:entry=>heard?.(entry)};
    return {repo,script,onJournal:hear=>{heard=hear},relayOptions:{runtimeManager,threadStore,state,contextEngine:new ContextEngine(),nativeProviderTurn,journal},close(){threadStore.close?.();state.close?.()}};
  },
  async play({window,tick,repo,script,onJournal}){
    // The read takes 5 ms: the gateway's entry for its start reaches the journal while it runs.
    onJournal(entry=>{if(entry.name==="shared_tool.started"&&entry.data?.name==="read_file")tick(5)});
    const settings={model:"gpt-5.6",modelProvider:"openai",permissionProfile:"auto"};
    const {thread}=await window.request("thread/start",{...settings,cwd:repo,projectless:false,dynamicTools:[]});
    script.push(
      async(request,hook)=>{
        tick(3);hook({type:"text",delta:NATIVE_PREAMBLE});tick(4);hook({type:"tool_call"});tick(6);
        return nativeReply(request,"golden-reply-1",NATIVE_PREAMBLE,{toolCalls:[{id:"golden-read",namespace:"trebell_workspace",name:"read_file",arguments:JSON.stringify({path:"session.js"})}],finishReason:"tool_calls"});
      },
      async(request,hook)=>{
        const [first,second,third,fourth]=NATIVE_ANSWER;
        tick(7);hook({type:"text",delta:first});tick(8);hook({type:"text",delta:second});tick(50);
        hook({type:"text",delta:third});tick(9);hook({type:"text",delta:fourth});tick(11);
        return nativeReply(request,"golden-reply-2",NATIVE_ANSWER.join(""));
      },
    );
    tick(2);
    const completed=window.waitFor(frame=>frame.method==="turn/completed");
    await window.request("turn/start",{...settings,threadId:thread.id,input:[{type:"text",text:"What does session.js export?"}]});
    await completed;
    return thread.id;
  },
};

// Claude Code: it says what it will do, runs ls, reads the result and answers. Each of its messages waits for the frames the one before
// it made, since the session reads them from the SDK as they come.
const CLAUDE={id:"claude-default",kind:"claude",displayName:"Claude Code",enabled:true};
export const CLAUDE_ANSWER="The folder holds one file, session.js, which exports the SessionManager class.";
export const claudeTurn={
  searchTerm:"SessionManager",
  async open({root}){
    const repo=await project(root),claudeHome=join(root,"claude-config");await mkdir(claudeHome,{recursive:true});
    const env={...process.env,TREBELL_HOME:join(root,"home")},state=new TrebellStateStore(env);
    state.updateSettings({agentRuntime:"claude",agentRuntimeInstanceId:CLAUDE.id,activeEnvironmentId:null});
    // Claude Code gets a home of its own in the run's folder, as the Claude relay harness gives it.
    const runtimeManager={
      instances:()=>[{...CLAUDE}],activeInstance:()=>({...CLAUDE}),activeRuntime:()=>"claude",compatibleInstanceIds:()=>[CLAUDE.id],
      probe:async()=>({id:CLAUDE.id,name:"Claude Code",available:true,authenticated:true,version:"fixture"}),
      runtimeCwd:cwd=>cwd,processSpawner:()=>null,remoteIo:()=>null,childEnv:()=>({...process.env,CLAUDE_CONFIG_DIR:claudeHome}),executable:()=>"claude",
    };
    let played=null;const {sdk}=scriptedClaudeSdk({turn:call=>played(call)});
    const threadStore=new AgentThreadStore(env);
    return {repo,onTurn:play=>{played=play},relayOptions:{runtimeManager,threadStore,state,claudeSdk:sdk},close(){threadStore.close?.();state.close?.()}};
  },
  async play({window,tick,repo,onTurn}){
    let started=null;
    onTurn(async({message,emit})=>{
      // The turn's events wait for the window to have the answer to turn/start and the frame of the session's report (init), which the
      // SDK sends as it takes the message in.
      await started;await window.waitFor(frame=>frame.method==="thread/providerMetadata/updated"&&frame.params.update?.model==="claude-test");
      tick(3);
      emit({type:"assistant",uuid:"golden-assistant-1",parent_tool_use_id:null,message:{id:"msg_golden_1",model:"claude-test",usage:{input_tokens:20,output_tokens:5},content:[{type:"text",text:"I will list the folder first."},{type:"tool_use",id:"toolu_golden_ls",name:"Bash",input:{command:"ls",description:"List the folder"}}]}});
      await window.waitFor(frame=>frame.method==="item/started"&&frame.params.item?.id==="toolu_golden_ls");
      tick(4);
      emit({type:"user",uuid:"golden-user-1",parent_tool_use_id:null,message:{role:"user",content:[{type:"tool_result",tool_use_id:"toolu_golden_ls",content:"session.js"}]}});
      await window.waitFor(frame=>frame.method==="item/completed"&&frame.params.item?.id==="toolu_golden_ls");
      tick(6);
      emit({type:"assistant",uuid:"golden-assistant-2",parent_tool_use_id:null,message:{id:"msg_golden_2",model:"claude-test",usage:{input_tokens:30,output_tokens:8},content:[{type:"text",text:CLAUDE_ANSWER}]}});
      await window.waitFor(frame=>frame.method==="item/agentMessage/delta"&&textOf(frame).includes("which exports the SessionManager class"));
      tick(7);
      emit(claudeResult(message,{result:CLAUDE_ANSWER}));
    });
    const {thread}=await window.request("thread/start",{cwd:repo,model:"default",permissionProfile:"full"});
    tick(2);
    const completed=window.waitFor(frame=>frame.method==="turn/completed");
    started=window.request("turn/start",{threadId:thread.id,input:[{type:"text",text:"What is in this folder?"}]});
    await started;await completed;
    return thread.id;
  },
};

// OpenCode 1.x: it says what it will do, runs ls and answers. Each event the fake server sends waits for the frame it makes before the
// next goes, since the events and the prompt's answer reach the session on connections of their own. The prompt reaches the fake
// while the relay still answers turn/start, so the turn's events wait for the window to have that answer.
export const OPENCODE_ANSWER="The folder holds one file, session.js, which exports the SessionManager class.";
export const openCodeTurn={
  searchTerm:"SessionManager",
  async open({root}){
    const repo=await project(root);let played=null;
    const fake=await startFakeOpenCode1({onPrompt:turn=>played(turn)});
    const instance={id:"opencode-default",kind:"opencode",displayName:"OpenCode",enabled:true,serverUrl:fake.url};
    const runtimeManager={
      instances:()=>[{...instance}],activeInstance:()=>({...instance}),activeRuntime:()=>"opencode",compatibleInstanceIds:()=>[instance.id],
      probe:async()=>({id:instance.id,name:"OpenCode",available:true,authenticated:true,version:"1.18.32"}),
      runtimeCwd:cwd=>cwd,processSpawner:()=>null,remoteIo:()=>null,childEnv:()=>({...process.env}),executable:()=>"opencode",
    };
    const meta=new Map(),state={settings:()=>({activeEnvironmentId:null}),threadMeta:id=>meta.get(id)||{},updateThreadMeta:(id,patch)=>{const next={...(meta.get(id)||{}),...patch};meta.set(id,next);return next},recordUsage:()=>{}};
    const threadStore=new AgentThreadStore({...process.env,TREBELL_HOME:join(root,"home")});
    return {repo,fake,onPrompt:play=>{played=play},relayOptions:{runtimeManager,threadStore,state},async close(){await fake.close();threadStore.close?.()}};
  },
  async play({window,tick,repo,onPrompt}){
    let started=null;
    onPrompt(async({messageID,part})=>{
      await started;tick(3);
      part({id:"prt_golden_intro",type:"text",text:"I will list the folder first."});
      await window.waitFor(frame=>textOf(frame).includes("list the folder first"));
      tick(4);
      part({id:"prt_golden_ls",type:"tool",tool:"bash",callID:"call_golden_ls",state:{status:"running",input:{command:"ls"},time:{start:1}}});
      await window.waitFor(frame=>textOf(frame).includes("call_golden_ls"));
      tick(6);
      part({id:"prt_golden_ls",type:"tool",tool:"bash",callID:"call_golden_ls",state:{status:"completed",input:{command:"ls"},output:"session.js\n",title:"ls",metadata:{},time:{start:1,end:2}}});
      await window.waitFor(frame=>frame.method==="item/completed"&&textOf(frame).includes("call_golden_ls"));
      tick(7);
      // The answer's part is the one the prompt's answer names, as OpenCode's own streamed parts are.
      part({id:`prt_${messageID}`,type:"text",text:OPENCODE_ANSWER});
      await window.waitFor(frame=>textOf(frame).includes("which exports the SessionManager class"));
      tick(9);
      return OPENCODE_ANSWER;
    });
    const {thread}=await window.request("thread/start",{cwd:repo,approvalPolicy:"on-request",sandbox:"workspace-write"});
    tick(2);
    const completed=window.waitFor(frame=>frame.method==="turn/completed");
    started=window.request("turn/start",{threadId:thread.id,input:[{type:"text",text:"What is in this folder?"}]});
    await started;await completed;
    return thread.id;
  },
};
