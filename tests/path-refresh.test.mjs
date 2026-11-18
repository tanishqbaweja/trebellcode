// A harness CLI installed while Trebell runs is found at Settings' next listing: the listing reads PATH again where installers write
// it (the registry's User and Machine PATH on Windows, the login shell's on macOS and Linux) and adds the folders the running PATH
// lacks, after its own (path-refresh.mjs, AgentRuntimeManager snapshot). The reads are stand-ins: no registry, shell or harness is
// read or started.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { addedPathFolders, readWindowsRegistryPath, refreshEnvironmentPath } from "../src/path-refresh.mjs";

test("the folders a PATH read adds are those the running PATH lacks, each once and as written, compared on Windows as Windows does",()=>{
  const running="C:\\Windows\\system32;C:\\Program Files\\Git\\cmd\\;\"C:\\Tools\\Quoted\"";
  assert.deepEqual(addedPathFolders(running,["c:\\windows\\System32;C:\\Program Files\\Git\\cmd;;C:\\Tools\\Quoted\\","C:\\Users\\ana\\AppData\\Local\\Microsoft\\WinGet\\Links;C:\\Users\\ana\\scoop\\shims;c:\\users\\ana\\scoop\\shims\\"],{platform:"win32"}),
    ["C:\\Users\\ana\\AppData\\Local\\Microsoft\\WinGet\\Links","C:\\Users\\ana\\scoop\\shims"],"case, a trailing backslash and quotes aside, and an empty entry is none");
  assert.deepEqual(addedPathFolders("/usr/bin:/bin",["/opt/homebrew/bin:/usr/bin:/Users/ana/.local/bin:/opt/homebrew/bin:","/USR/BIN"],{platform:"darwin"}),
    ["/opt/homebrew/bin","/Users/ana/.local/bin","/USR/BIN"],"elsewhere a folder's name is compared as written");
  assert.deepEqual(addedPathFolders("",[""],{platform:"linux"}),[]);
});

test("on Windows the registry's Machine and User PATH add their new folders after the running PATH's, under its own spelling of the name",async()=>{
  const env={Path:"C:\\Windows\\system32;C:\\Tools;",SystemRoot:"C:\\Windows"};
  const read=await refreshEnvironmentPath(env,{platform:"win32",readWindows:async({env:given})=>{assert.equal(given,env);return {machine:"C:\\Windows\\system32;C:\\Program Files\\Git\\cmd",user:"C:\\Tools;C:\\Users\\ana\\AppData\\Local\\Microsoft\\WinGet\\Links"}}});
  assert.deepEqual(read.added,["C:\\Program Files\\Git\\cmd","C:\\Users\\ana\\AppData\\Local\\Microsoft\\WinGet\\Links"]);
  assert.deepEqual(env,{Path:"C:\\Windows\\system32;C:\\Tools;C:\\Program Files\\Git\\cmd;C:\\Users\\ana\\AppData\\Local\\Microsoft\\WinGet\\Links",SystemRoot:"C:\\Windows"});
  // Nothing new: nothing changes.
  assert.deepEqual((await refreshEnvironmentPath(env,{platform:"win32",readWindows:async()=>({machine:"C:\\Tools",user:""})})).added,[]);
  assert.equal(env.Path,"C:\\Windows\\system32;C:\\Tools;C:\\Program Files\\Git\\cmd;C:\\Users\\ana\\AppData\\Local\\Microsoft\\WinGet\\Links");
});

test("on macOS and Linux the login shell's PATH adds its new folders, and other systems read nothing",async()=>{
  const env={PATH:"/usr/bin:/bin",SHELL:"/bin/zsh"},asked=[];
  const askShell=async options=>{asked.push(options);return {PATH:"/opt/homebrew/bin:/usr/bin:/bin:/Users/ana/.local/bin"}};
  assert.deepEqual((await refreshEnvironmentPath(env,{platform:"darwin",askShell})).added,["/opt/homebrew/bin","/Users/ana/.local/bin"]);
  assert.equal(env.PATH,"/usr/bin:/bin:/opt/homebrew/bin:/Users/ana/.local/bin");
  assert.deepEqual([asked[0].env,asked[0].names],[env,["PATH"]]);
  assert.ok(asked[0].timeoutMs>2000,"longer than the two seconds of the app's start");
  // A shell that gave nothing (it failed, or ran out of time) changes nothing.
  assert.deepEqual((await refreshEnvironmentPath(env,{platform:"linux",askShell:async()=>({})})).added,[]);
  assert.equal(env.PATH,"/usr/bin:/bin:/opt/homebrew/bin:/Users/ana/.local/bin");
  assert.deepEqual((await refreshEnvironmentPath(env,{platform:"freebsd",askShell:()=>{throw new Error("not asked")}})).added,[]);
});

test("the registry's PATH is read through Windows PowerShell, hidden, as JSON in UTF-8",async()=>{
  const runs=[];
  const run=async(file,args,options)=>{runs.push({file,args,options});return {stdout:JSON.stringify({machine:"C:\\Windows;C:\\Program Files\\Café",user:null})+"\r\n"}};
  assert.deepEqual(await readWindowsRegistryPath({env:{SystemRoot:"D:\\Windows"},run}),{machine:"C:\\Windows;C:\\Program Files\\Café",user:""});
  assert.equal(runs[0].file,"D:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe");
  assert.deepEqual(runs[0].args.slice(0,4),["-NoLogo","-NoProfile","-NonInteractive","-Command"]);
  assert.match(runs[0].args[4],/GetEnvironmentVariable\('Path','Machine'\)/);assert.match(runs[0].args[4],/GetEnvironmentVariable\('Path','User'\)/);assert.match(runs[0].args[4],/UTF8Encoding/);
  assert.equal(runs[0].options.windowsHide,true);
});

// Settings' listing (snapshot with refresh) reads PATH again beside its status checks, and checks again a harness they did not find
// once PATH has folders it did not have: Grok Build here, installed into a folder only the read adds.
test("Settings' own listing finds a harness installed after Trebell started, in a folder only PATH's new read names",async t=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-path-refresh-"));t.after(()=>rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250}));
  const reads=[];let pending=null;
  const refreshPath=async(env,options)=>{reads.push(options.platform);await pending;env.PATH+=":/opt/grok/bin";return {added:["/opt/grok/bin"]}};
  // grok answers only where the PATH it runs with names its folder.
  const runFn=async(_command,args,options)=>!String(options.env.PATH).split(":").includes("/opt/grok/bin")
    ?{ok:false,code:null,error:"spawn grok ENOENT",stdout:"",stderr:""}
    :{ok:true,code:0,error:null,stdout:args[0]==="models"?"You are logged in.\n":"grok 1.0.41 (4220f3b224a6)\n",stderr:""};
  const settings={agentRuntimeInstances:[]};
  const manager=new AgentRuntimeManager({state:{settings:()=>settings,updateSettings:patch=>Object.assign(settings,patch)},env:{PATH:"/usr/bin",HOME:home,TREBELL_HOME:join(home,"trebell")},platform:"linux",runFn,fetchImpl:async()=>new Response("{}",{status:404}),refreshPath});
  const grok=list=>list.statuses.find(status=>status.kind==="grok");
  // The read answers after the checks began: the one that did not find grok is asked again.
  let answer;pending=new Promise(resolve=>{answer=resolve});setTimeout(()=>answer(),50);
  const listed=grok(await manager.snapshot({refresh:true}));
  assert.deepEqual([listed.installed,listed.version],[true,"grok 1.0.41 (4220f3b224a6)"]);
  assert.deepEqual(reads,["linux"]);
  // The listings that answer a switch or a save read nothing again.
  await manager.snapshot();assert.deepEqual(reads,["linux"]);
});

test("a PATH read that does not answer holds Settings' listing for three seconds at most, and the next listing starts no second read",async t=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-path-refresh-slow-"));t.after(()=>rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250}));
  let reads=0;const refreshPath=()=>{reads++;return new Promise(()=>{})};
  const manager=new AgentRuntimeManager({state:{settings:()=>({agentRuntimeInstances:[]})},env:{PATH:"/usr/bin",HOME:home,TREBELL_HOME:join(home,"trebell")},platform:"linux",
    runFn:async()=>({ok:false,code:null,error:"spawn ENOENT",stdout:"",stderr:""}),fetchImpl:async()=>new Response("{}",{status:404}),refreshPath});
  const started=Date.now();await manager.snapshot({refresh:true});const took=Date.now()-started;
  assert.ok(took>=2900&&took<8000,`the listing answered in ${took} ms`);
  await manager.snapshot({refresh:true});
  assert.equal(reads,1,"the read on its way serves the next listing too");
});

// The wiring runs only in Electron: the desktop app's server, whose environment is its own process's, reads PATH again at Settings'
// listings; a mock or offline server (the end-to-end tests') never reads the machine's.
test("the desktop app's server reads PATH again at Settings' listings, and a mock or offline one does not",()=>{
  const main=readFileSync(new URL("../desktop/main.mjs",import.meta.url),"utf8"),at=main.indexOf("function guiServerOptions(){");
  assert.ok(at>0);assert.match(main.slice(at,main.indexOf("\n}\n",at)),/\n\s*pathRefresh:true,/);
  const server=readFileSync(new URL("../src/gui-server.mjs",import.meta.url),"utf8");
  assert.match(server,/,pathRefresh=false\}=\{\}\)\{/,"off unless asked for");
  assert.match(server,/new AgentRuntimeManager\(\{[^\n]*refreshPath:pathRefresh&&!mock&&!offlineE2E\?refreshEnvironmentPath:null,/);
});
