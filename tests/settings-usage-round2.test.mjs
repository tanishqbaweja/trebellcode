// The person tour's Settings, Usage and Diagnostics findings (round 2, lane settings-usage), on the server's side:
// - a harness that is not installed is looked for again only when something changed, not at every Settings open, switch or key
//   save, and a harness found here answers its --version once until its file changes or Settings' Refresh asks (CL-A1-F-5, NAN-A1-25),
//   a harness row's key save or removal answered with the harness list, as the app sends it;
// - a profile on its API key has a usage card that says an API key has no plan limits, read without Claude Code's probe (CL-A1-11);
// - a refused compaction threshold names the field as Settings does, with grouped numbers (CL-A1-F-13);
// - a harness row on its API key with no key says to paste it below, not to go to the page the person is on (CL-A1-F-12);
// - a Native turn on a model whose list names no window does not read the whole list again before it starts (NAN-A1-17);
// - Diagnostics shows a relay harness's failed turns, also after many later protocol messages, and says what its log holds and where
//   Claude Code keeps its own, in the WSL or SSH environment it runs in too (CL-A1-10).
// Fakes only: stubbed CLI answers, empty files standing in for a binary, fixture keys, fresh folders.
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { basename, join } from "node:path";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { ProviderManager } from "../src/provider-manager.mjs";
import { createGuiServer } from "../src/gui-server.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";

async function freshRoot(t,prefix){const root=await mkdtemp(join(tmpdir(),prefix));t.after(()=>rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:100}));return root}
const state=settings=>({settings:()=>settings,updateSettings:patch=>Object.assign(settings,patch)});
const said=stdout=>({ok:true,code:0,error:null,stdout,stderr:""});

test("a harness that is not installed is looked for once per change, and a found one answers --version once until Refresh",{skip:process.platform!=="win32"&&"the lookup is Windows' (PATHEXT, cmd's not-found words)"},async t=>{
  const root=await freshRoot(t,"trebell-probe-rounds-"),home=join(root,"home"),bin=join(root,"bin");
  await mkdir(join(home,".local","bin"),{recursive:true});await mkdir(bin,{recursive:true});
  await writeFile(join(home,".local","bin","claude.exe"),"");
  const env={PATH:bin,PATHEXT:".COM;.EXE;.BAT;.CMD",SystemRoot:process.env.SystemRoot,USERPROFILE:home,HOME:home,LOCALAPPDATA:join(root,"local"),APPDATA:join(root,"roaming"),TREBELL_HOME:join(root,"trebell"),CODEX_HOME:join(root,"codex")};
  const runs=[];
  // cmd.exe's answer for a command that is not there, as cross-spawn starts one it cannot find; Claude Code signed in.
  const runFn=async(command,args)=>{
    const name=basename(String(command));runs.push(name+" "+args.join(" "));
    if(name==="claude.exe")return args[0]==="--version"?said("2.1.316 (Claude Code)\n"):said(JSON.stringify({loggedIn:true,authMethod:"claude.ai",apiProvider:"firstParty"}));
    if(name==="grok.exe")return args[0]==="--version"?said("grok 0.9.1\n"):said("You are logged in\n");
    return {ok:false,code:1,error:null,stdout:"",stderr:`'${name}' is not recognized as an internal or external command,\r\noperable program or batch file.\r\n`};
  };
  const settings={agentRuntime:"native",agentRuntimeInstanceId:"native-default",agentRuntimeInstances:[]};
  const manager=new AgentRuntimeManager({state:state(settings),env,runFn,platform:"win32",fetchImpl:async()=>{throw new Error("offline")}});
  const count=line=>runs.filter(item=>item===line).length,MISSING=["codex","cursor-agent","grok","opencode","muse"];
  // Settings' Agents & models opened three times (its list asks with x-trebell-catalogs: kept).
  for(let open=0;open<3;open++)await manager.snapshot({refresh:true,keepOpenCode:true});
  for(const name of MISSING)assert.equal(count(name+" --version"),1,name+" is looked for once while it is still not there");
  assert.equal(count("claude.exe --version"),1,"Claude Code's version is read once while its file stays as it was");
  assert.equal(count("claude.exe auth status"),3,"its sign-in is read at each open, as one made outside Trebell shows then");
  const listed=await manager.snapshot({refresh:true,keepOpenCode:true});
  assert.match(listed.statuses.find(item=>item.kind==="cursor").message,/^Cursor is not installed, or Trebell Code cannot find it\.$/);
  assert.equal(listed.statuses.find(item=>item.kind==="claude").version,"2.1.316 (Claude Code)");
  // A switch and a key's listing ask fresh, and start nothing for a harness that is still not there.
  await manager.probe("codex",{fresh:true});await manager.snapshot();
  for(const name of MISSING)assert.equal(count(name+" --version"),1,name+" after a switch and a mutation's listing");
  // Grok Build installed meanwhile: found where Trebell looks, it is asked at once.
  await mkdir(join(home,".grok","bin"),{recursive:true});await writeFile(join(home,".grok","bin","grok.exe"),"");
  const after=await manager.snapshot({refresh:true,keepOpenCode:true});
  assert.equal(count("grok.exe --version"),1);assert.equal(after.statuses.find(item=>item.kind==="grok").available,true);
  // Settings' Refresh asks every harness again.
  await manager.snapshot({refresh:true});
  for(const name of ["codex","cursor-agent","opencode","muse"])assert.equal(count(name+" --version"),2,name+" after Refresh");
  assert.equal(count("claude.exe --version"),2,"Claude Code's version after Refresh");
});

test("a profile on its API key says it has no plan limits, and Claude Code's probe does not run for it",async t=>{
  const root=await freshRoot(t,"trebell-api-key-usage-");
  const env={PATH:"",HOME:join(root,"home"),USERPROFILE:join(root,"home"),TREBELL_HOME:join(root,"trebell"),CODEX_HOME:join(root,"codex"),ANTHROPIC_API_KEY:"",META_API_KEY:""};
  const providers=new ProviderManager({env});providers.setKey("anthropic","sk-ant-fixture-usage");providers.setKey("meta","meta-fixture-usage");
  const probes=[];
  const cache={load:async input=>{probes.push(input);return {account:{email:"person@example.test",subscriptionType:"max"},planUsage:{rate_limits_available:true,rate_limits:{five_hour:{utilization:40}}}}},drop(){}};
  const settings={agentRuntime:"claude",agentRuntimeInstanceId:"claude-default",agentRuntimeInstances:[
    {id:"claude-default",kind:"claude",displayName:"Claude Code",enabled:true,auth:"api-key"},
    {id:"muse-default",kind:"muse",displayName:"Muse Code",enabled:true,auth:"api-key"},
  ]};
  const manager=new AgentRuntimeManager({state:state(settings),env,providers,platform:"linux",claudeCapabilitiesCache:cache,runFn:async()=>({ok:false,code:null,error:"spawn ENOENT",stdout:"",stderr:""})});
  const claude=await manager.usageLimits("claude");
  assert.deepEqual([claude.windows,claude.unavailable],[[],{reason:"apiKey",message:"Claude Code runs on the Anthropic API key here. An API key has no plan limits: Anthropic bills each request made with it."}]);
  assert.equal(probes.length,0,"the person's own plan is not read for a profile on a key");
  const muse=await manager.usageLimits("muse");
  assert.deepEqual(muse.unavailable,{reason:"apiKey",message:"Muse Code runs on the Meta Model API key here. An API key has no plan limits: Meta bills each request made with it."});
});

test("a refused compaction threshold names the field and its numbers as the profile editor shows them",()=>{
  const settings={agentRuntime:"claude",agentRuntimeInstanceId:"claude-default",agentRuntimeInstances:[]};
  const manager=new AgentRuntimeManager({state:state(settings),env:{PATH:""},platform:"linux"});
  assert.throws(()=>manager.upsertInstance({id:"claude-second",kind:"claude",displayName:"Claude Code second",autoCompactWindow:"50"}),{message:"Compaction threshold must be a whole number from 100,000 to 1,000,000 tokens, or left blank."});
  assert.equal(manager.upsertInstance({id:"claude-second",kind:"claude",displayName:"Claude Code second",autoCompactWindow:"250000"}).autoCompactWindow,250_000);
});

test("a harness row on its API key with no key says to paste it below, while its status elsewhere says where to add it",async t=>{
  const root=await freshRoot(t,"trebell-key-here-");
  const env={PATH:"",HOME:join(root,"home"),USERPROFILE:join(root,"home"),TREBELL_HOME:join(root,"trebell"),CODEX_HOME:join(root,"codex"),ANTHROPIC_API_KEY:"",OPENAI_API_KEY:"",GEMINI_API_KEY:"",XAI_API_KEY:"",GOOGLE_API_KEY:""};
  const settings={agentRuntime:"native",agentRuntimeInstanceId:"native-default",agentRuntimeInstances:[
    {id:"claude-default",kind:"claude",displayName:"Claude Code",enabled:true,auth:"api-key"},
    {id:"opencode-default",kind:"opencode",displayName:"OpenCode",enabled:true,auth:"api-key"},
  ]};
  const runFn=async(_command,args)=>args[0]==="--version"?said("2.1.316\n"):{ok:false,code:1,error:null,stdout:"",stderr:""};
  const manager=new AgentRuntimeManager({state:state(settings),env,providers:new ProviderManager({env}),runFn,platform:"linux"});
  const claude=await manager.probe("claude",{fresh:true});
  assert.equal(claude.keyMissing,true);
  assert.equal(claude.keyMissingHere,"Claude Code is set to run on the Anthropic API key, and Trebell Code has none. Paste it below, or choose Sign in.");
  assert.equal(claude.message,"Claude Code is set to run on the Anthropic API key, and Trebell Code has none. Add it under Claude Code in Settings → Agents & models, or set Claude Code to Sign in.");
  const opencode=await manager.probe("opencode",{fresh:true});
  assert.match(opencode.keyMissingHere,/^OpenCode is set to run on an .+ key, and Trebell Code has none\. Paste one below, or choose Sign in\.$/);
});

test("a Native turn's context window is read from the provider's list once per model, also for a model the list names none for",async()=>{
  const { nativeContextWindows }=await import("../src/native-context-windows.mjs");
  let clock=1_000;const reads=[];
  const lists={meta:{metadata:[{id:"muse-spark-1.3"}]},anthropic:{metadata:[{id:"claude-haiku-5-5",context_window:200_000}]}};
  const windows=nativeContextWindows({models:async provider=>{reads.push(provider);await new Promise(resolve=>setTimeout(resolve,5));return lists[provider]},now:()=>clock});
  // Three turns on Meta's model, the first two at once: one read, then none.
  assert.deepEqual(await Promise.all([windows.resolve({provider:"meta",model:"muse-spark-1.3"}),windows.resolve({provider:"meta",model:"muse-spark-1.3"})]),[null,null]);
  assert.equal(await windows.resolve({provider:"meta",model:"muse-spark-1.3"}),null);
  assert.deepEqual(reads,["meta"]);
  // Anthropic's names its window: read once, then kept.
  assert.equal(await windows.resolve({provider:"anthropic",model:"claude-haiku-5-5"}),200_000);
  assert.equal(await windows.resolve({provider:"anthropic",model:"claude-haiku-5-5"}),200_000);
  assert.deepEqual(reads,["meta","anthropic"]);
  // A catalog the app reads (the composer's list) that names the window serves the next turn with no read.
  windows.remember([{id:"muse-spark-1.3",context_window:131_072}],"meta");
  assert.equal(await windows.resolve({provider:"meta",model:"muse-spark-1.3"}),131_072);
  // An hour on, a model still unknown is asked again; a read that fails keeps nothing.
  assert.equal(await windows.resolve({provider:"meta",model:"muse-wonder-1.0"}),null);assert.equal(reads.length,3);
  clock+=60*60_000;
  assert.equal(await windows.resolve({provider:"meta",model:"muse-wonder-1.0"}),null);assert.equal(reads.length,4);
  const failing=nativeContextWindows({models:async()=>{reads.push("down");throw new Error("fetch failed")}});
  await assert.rejects(failing.resolve({provider:"meta",model:"m"}),/fetch failed/);await assert.rejects(failing.resolve({provider:"meta",model:"m"}),/fetch failed/);
  assert.equal(reads.filter(item=>item==="down").length,2);
});

async function freePort(){const server=createServer();await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));const port=server.address().port;await new Promise(resolve=>server.close(resolve));return port}
test("Diagnostics shows a relay harness's failed turns and says what its log holds, and where Claude Code keeps its own",async t=>{
  // One hook ends the server, then removes its folders: its database is open until it closes.
  const root=await mkdtemp(join(tmpdir(),"trebell-diagnostics-log-")),home=join(root,"home"),claudeHome=join(root,"claude");let gui=null;
  t.after(async()=>{await gui?.close();await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:100})});
  await mkdir(home,{recursive:true});await mkdir(claudeHome,{recursive:true});
  const env={...process.env,TREBELL_HOME:home,CODEX_HOME:join(root,"codex"),CLAUDE_CONFIG_DIR:claudeHome,OPENAI_API_KEY:"",ANTHROPIC_API_KEY:"",HARBOR_TELEMETRY:"0"};
  const settings=new TrebellStateStore(env);settings.updateSettings({agentRuntime:"claude",agentRuntimeInstanceId:"claude-default",onboardingComplete:true});settings.close?.();
  // What the relay recorded of a failed Claude Code turn, and of another harness's, as the journal keeps the relay's error events.
  // 250 protocol messages of Claude Code's later turns come after its failure, as a session's do (each is a runtime event too).
  const at=Date.now()-5_000,line=(runtime,message,offset,name="error")=>JSON.stringify({id:"fixture-"+runtime+offset,at:at+offset,runtime,provider:null,environmentId:null,threadId:"thread-"+runtime,turnId:"turn-"+runtime,category:"runtime",name,status:null,data:name==="error"?{message}:{}});
  const later=Array.from({length:250},(_,index)=>line("claude",null,10+index,index%2?"item/completed":"item/started"));
  await writeFile(join(home,"events.jsonl"),[line("claude","Claude Code process exited with code 1",0),line("native","Anthropic API answered 400: the conversation must end with a user message.",1),...later].join("\n")+"\n");
  const [port,appPort]=await Promise.all([freePort(),freePort()]);
  gui=await createGuiServer({port,appPort,mock:true,env});
  const read=async()=>(await fetch(gui.url+"/api/diagnostics")).json();
  const claude=await read();
  assert.deepEqual(claude.logs.map(entry=>entry.stream+": "+entry.text),["Claude Code: Claude Code process exited with code 1\n"]);
  assert.equal(claude.logNote,`Claude Code's failed turns and Trebell Code's messages about it show here. Claude Code keeps its own record of each session in ${join(claudeHome,"projects")}.`);
  await fetch(gui.url+"/api/settings",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({agentRuntime:"native",agentRuntimeInstanceId:"native-default"})});
  const native=await read();
  assert.deepEqual(native.logs.map(entry=>entry.stream+": "+entry.text),["Trebell Native: Anthropic API answered 400: the conversation must end with a user message.\n"]);
  assert.equal(native.logNote,"Trebell Native runs inside Trebell Code: its provider errors and failed turns show here, with Trebell Code's own messages.");
});

test("Claude Code's own record of its sessions is named where it runs: here, or in the WSL or SSH environment it runs in",async()=>{
  const { claudeSessionsPlace }=await import("../src/gui-server.mjs");
  const here=join(tmpdir(),"claude-config");
  assert.equal(claudeSessionsPlace({configDir:here}),join(here,"projects"));
  assert.equal(claudeSessionsPlace({}),join(homedir(),".claude","projects"));
  // In an environment the local config folder is not where it runs: its own home there, or the profile's folder as written for it.
  assert.equal(claudeSessionsPlace({configDir:here,environment:{type:"wsl",name:"Ubuntu-24.04"}}),"~/.claude/projects in Ubuntu-24.04");
  assert.equal(claudeSessionsPlace({homePath:"/home/person/.claude-work/",configDir:here,environment:{type:"ssh",name:"build box"}}),"/home/person/.claude-work/projects in build box");
  assert.equal(claudeSessionsPlace({configDir:here,environment:{type:"local",name:"Local machine"}}),join(here,"projects"));
});

// The app's own sequence for a harness row's key (SettingsPage saveHarnessKey): POST /api/providers with select:false, whose answer
// brings the harness list. Settings' open lists with x-trebell-catalogs: kept; its Refresh (no header) asks every harness again.
test("a key saved or removed on a harness row lists the harnesses without looking again for one that is not installed",{skip:process.platform!=="win32"&&"the lookup is Windows' (PATHEXT, cmd's not-found words)"},async t=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-key-save-probes-")),home=join(root,"home"),bin=join(root,"bin");let gui=null;
  t.after(async()=>{await gui?.close();await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:100})});
  await mkdir(join(home,".local","bin"),{recursive:true});await mkdir(bin,{recursive:true});await writeFile(join(home,".local","bin","claude.exe"),"");
  // TREBELL_E2E_OFFLINE: no host discovery and, where harnessRun is not taken, no harness program starts.
  const env={PATH:bin,PATHEXT:".COM;.EXE;.BAT;.CMD",SystemRoot:process.env.SystemRoot,USERPROFILE:home,HOME:home,LOCALAPPDATA:join(root,"local"),APPDATA:join(root,"roaming"),TEMP:root,TMP:root,TREBELL_HOME:join(root,"trebell"),CODEX_HOME:join(root,"codex"),CLAUDE_CONFIG_DIR:join(root,"claude"),ANTHROPIC_API_KEY:"",OPENAI_API_KEY:"",HARBOR_TELEMETRY:"0",TREBELL_E2E_OFFLINE:"1"};
  const settings=new TrebellStateStore(env);
  settings.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",onboardingComplete:true,agentRuntimeInstances:[{id:"claude-default",kind:"claude",displayName:"Claude Code",enabled:true,auth:"api-key"}]});settings.close?.();
  const runs=[];
  const harnessRun=async(command,args)=>{
    const name=basename(String(command));runs.push(name+" "+args.join(" "));
    if(name==="claude.exe")return args[0]==="--version"?said("2.1.316 (Claude Code)\n"):said(JSON.stringify({loggedIn:true,authMethod:"api_key",apiProvider:"firstParty"}));
    return {ok:false,code:1,error:null,stdout:"",stderr:`'${name}' is not recognized as an internal or external command,\r\noperable program or batch file.\r\n`};
  };
  const [port,appPort]=await Promise.all([freePort(),freePort()]);
  gui=await createGuiServer({port,appPort,mock:true,env,harnessRun});
  const call=async(path,init={})=>{const res=await fetch(gui.url+path,{...init,headers:{"content-type":"application/json",...init.headers}});assert.equal(res.status,200,path);return res.json()};
  const count=line=>runs.filter(item=>item===line).length,MISSING=["codex","cursor-agent","grok","opencode","muse"];
  const opened=await call("/api/agent-runtimes",{headers:{"x-trebell-catalogs":"kept"}});
  for(const name of MISSING)assert.equal(count(name+" --version"),1,name+" is looked for at Settings' open");
  assert.equal(opened.statuses.find(item=>item.kind==="claude").keyMissing,true);
  // Save key, then Remove key, on Claude Code's row: each answer lists the harnesses, Claude Code read again with its key or without.
  const saved=await call("/api/providers",{method:"POST",body:JSON.stringify({provider:"anthropic",apiKey:"sk-ant-fixture-row-key",select:false})});
  assert.ok(saved.agentSnapshot?.statuses?.length,"the answer brings the harness list");
  assert.notEqual(saved.agentSnapshot.statuses.find(item=>item.kind==="claude").keyMissing,true,"Claude Code is read again with the key saved");
  const removed=await call("/api/providers",{method:"POST",body:JSON.stringify({provider:"anthropic",apiKey:"",select:false})});
  assert.equal(removed.agentSnapshot.statuses.find(item=>item.kind==="claude").keyMissing,true,"and again with it removed");
  for(const name of MISSING)assert.equal(count(name+" --version"),1,name+" is not looked for again by a key's save or removal");
  assert.equal(count("claude.exe --version"),1,"Claude Code's version is not read again while its file stays as it was");
  // Settings' Refresh does ask every harness again (the listing the row made after a key before).
  await call("/api/agent-runtimes");
  for(const name of MISSING)assert.equal(count(name+" --version"),2,name+" after Refresh");
});
