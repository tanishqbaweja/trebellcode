import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp,readFile,rm,writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createNativeSourceControl,createNativeSourceControlExecutor,sourceControlEnvironment,sourceControlEnvironmentKeys } from "../src/native-source-control.mjs";
import { sourceControlGitInfo,withSourceControlExecutor } from "../src/source-control-service.mjs";

const execFileAsync=promisify(execFile);
async function git(cwd,args){return execFileAsync("git",args,{cwd,windowsHide:true,encoding:"utf8"})}

test("Native source control performs bounded local Git actions inside the active project",async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-native-source-control-"));
  try{
    await git(root,["init"]);await git(root,["config","user.email","trebell-test@example.invalid"]);await git(root,["config","user.name","Trebell Test"]);
    await writeFile(join(root,"README.md"),"one\n","utf8");await git(root,["add","README.md"]);await git(root,["commit","-m","seed"]);
    const execute=createNativeSourceControl({root,environment:{...process.env,NATIVE_SC_SECRET:"do-not-leak"}});
    const status=await execute({name:"status",arguments:{}});assert.equal(status.isGit,true);assert.equal(status.status.length,0);
    const branched=await execute({name:"branch_create",arguments:{name:"trebell/native-test"}});assert.equal(branched.info.branch,"trebell/native-test");
    await writeFile(join(root,"README.md"),"two\n","utf8");const committed=await execute({name:"commit_all",arguments:{message:"Native source-control commit"}});assert.equal(committed.info.status.length,0);
    const body=await readFile(join(root,"README.md"),"utf8");assert.equal(body,"two\n");
    const subject=(await git(root,["log","-1","--pretty=%s"])).stdout.trim();assert.equal(subject,"Native source-control commit");
  }finally{await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// Every Native git tool reads the repository's Git info, branch_create twice. Through a local executor it is read from the
// repository's files, as the Git panel reads it, so it starts at most 2 git processes (7 ran one after another before), each
// through the executor, and gives the model the same answer as a remote environment's git-only read.
test("Native source control reads a local repository's Git info from its files with two git processes through its executor",async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-native-source-control-info-"));
  try{
    await git(root,["init","-b","main"]);await git(root,["config","user.email","trebell-test@example.invalid"]);await git(root,["config","user.name","Trebell Test"]);
    await writeFile(join(root,"README.md"),"one\n","utf8");await git(root,["add","README.md"]);await git(root,["commit","-m","seed"]);
    await git(root,["branch","feature"]);await git(root,["remote","add","origin","https://example.invalid/team/repo.git"]);await writeFile(join(root,"notes.txt"),"new\n","utf8");
    const executor=createNativeSourceControlExecutor({environment:{...process.env}});assert.equal(executor.local,true);
    const counted=base=>{const calls=[];return {calls,executor:{...base,run:(command,args,options)=>{calls.push([command,...args].join(" "));return base.run(command,args,options)}}}};
    const fast=counted(executor),info=await withSourceControlExecutor(fast.executor,()=>sourceControlGitInfo(root));
    assert.equal(info.isGit,true);assert.equal(info.branch,"main");assert.deepEqual(info.branches,["feature","main"]);assert.deepEqual(info.status,[{code:"??",path:"notes.txt"}]);
    assert.ok(fast.calls.length<=2,"git processes: "+fast.calls.join("; "));assert.ok(fast.calls.every(call=>call.startsWith("git ")),fast.calls.join("; "));
    const full=counted({...executor,local:false}),fullInfo=await withSourceControlExecutor(full.executor,()=>sourceControlGitInfo(root));
    assert.equal(full.calls.length,7,full.calls.join("; "));
    const answer=value=>({isGit:value.isGit,root:value.root,branch:value.branch,upstream:value.upstream,branches:value.branches,status:value.status,statusHeader:value.statusHeader,remotes:value.remotes,worktrees:value.worktrees});
    assert.deepEqual(answer(info),answer(fullInfo));
  }finally{await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

test("Native source-control executor keeps unrelated parent secrets out of Git subprocesses",async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-native-source-control-env-"));
  try{
    const executor=createNativeSourceControlExecutor({environment:{...process.env,NATIVE_SC_SECRET:"super-secret-source-control",GH_TOKEN:"github-cli-token",GITLAB_TOKEN:"gitlab-cli-token"}});
    const script='process.stdout.write(JSON.stringify({secret:process.env.NATIVE_SC_SECRET||null,gh:process.env.GH_TOKEN||null,gitlab:process.env.GITLAB_TOKEN||null,cwd:process.cwd()}))';
    const result=await executor.run(process.execPath,["-e",script],{cwd:root,timeout:5000,maxBuffer:64*1024});assert.equal(result.ok,true);
    const parsed=JSON.parse(result.stdout);assert.equal(parsed.secret,null);assert.equal(parsed.gh,null);assert.equal(parsed.gitlab,null);assert.equal(parsed.cwd,root);
  }finally{await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

test("Native source-control stdin execution does not expose forge credentials to unrelated executables",async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-native-source-control-stdin-"));
  try{
    const executor=createNativeSourceControlExecutor({environment:{...process.env,NATIVE_SC_SECRET:"hidden",AZURE_DEVOPS_EXT_PAT:"azure-cli-token"}});
    const source='let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>process.stdout.write(JSON.stringify({input:d,secret:process.env.NATIVE_SC_SECRET||null,azure:process.env.AZURE_DEVOPS_EXT_PAT||null})))';
    const result=await executor.runStdin(process.execPath,["-e",source],"payload",{cwd:root,timeout:5000,maxBuffer:64*1024});
    assert.equal(result.ok,true);const parsed=JSON.parse(result.stdout);assert.equal(parsed.input,"payload");assert.equal(parsed.secret,null);assert.equal(parsed.azure,null);
  }finally{await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

test("Native source-control environments scope forge credentials to their matching CLI",()=>{
  const environment={PATH:"/usr/bin",GH_TOKEN:"github",GITLAB_TOKEN:"gitlab",AZURE_DEVOPS_EXT_PAT:"azure",TOP_SECRET:"hidden"};
  const git=sourceControlEnvironment(environment,{platform:"linux",command:"git"});
  assert.equal(git.GH_TOKEN,undefined);assert.equal(git.GITLAB_TOKEN,undefined);assert.equal(git.AZURE_DEVOPS_EXT_PAT,undefined);assert.equal(git.TOP_SECRET,undefined);
  const github=sourceControlEnvironment(environment,{platform:"linux",command:"gh"});assert.equal(github.GH_TOKEN,"github");assert.equal(github.GITLAB_TOKEN,undefined);assert.equal(github.AZURE_DEVOPS_EXT_PAT,undefined);
  const gitlab=sourceControlEnvironment(environment,{platform:"linux",command:"glab"});assert.equal(gitlab.GITLAB_TOKEN,"gitlab");assert.equal(gitlab.GH_TOKEN,undefined);assert.equal(gitlab.AZURE_DEVOPS_EXT_PAT,undefined);
  const azure=sourceControlEnvironment(environment,{platform:"linux",command:"az"});assert.equal(azure.AZURE_DEVOPS_EXT_PAT,"azure");assert.equal(azure.GH_TOKEN,undefined);assert.equal(azure.GITLAB_TOKEN,undefined);
});

test("Native source-control executor brokers Bitbucket credentials without exposing unrelated parent secrets",async()=>{
  const executor=createNativeSourceControlExecutor({environment:{TREBELL_BITBUCKET_ACCESS_TOKEN:"bb-secret",NATIVE_SC_SECRET:"unrelated"}});
  assert.deepEqual(await executor.secretValues("source-control.bitbucket"),{TREBELL_BITBUCKET_ACCESS_TOKEN:"bb-secret"});
});

test("Native source-control results redact credential-bearing remote URLs before the model sees them",async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-native-source-control-redaction-"));
  try{
    await git(root,["init"]);await git(root,["remote","add","origin","https://alice:super-secret-token@example.invalid/acme/repo.git"]);
    const execute=createNativeSourceControl({root});const status=await execute({name:"status",arguments:{}});const serialized=JSON.stringify(status);
    assert.doesNotMatch(serialized,/alice:super-secret-token/);assert.match(serialized,/\[redacted\]@example\.invalid/);
  }finally{await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

test("Native remote source control forwards only the approved environment-name allowlist",async()=>{
  let launch=null;
  const environments={
    get:id=>id==="ssh-1"?{id:"ssh-1",name:"Build",type:"ssh",cwd:"/srv/app"}:null,
    executeArgv:async(id,options)=>{launch={id,options};return {exitCode:0,stdout:"ok",stderr:""}},
  };
  const executor=createNativeSourceControlExecutor({environments,environmentId:"ssh-1",environment:{TOP_SECRET:"hidden"},environmentNames:["PATH","HOME"]});
  const result=await executor.run("git",["status","--porcelain"],{cwd:"/srv/app",timeout:5000,maxBuffer:128*1024});assert.equal(result.ok,true);
  assert.equal(launch.id,"ssh-1");assert.deepEqual(launch.options.environmentNames,["PATH","HOME"]);assert.equal(Object.prototype.hasOwnProperty.call(launch.options,"environment"),false);
});

// git translates its messages ("hint:" among them) under the person's locale, and the Git panel and Native read git's English: git
// runs with its messages in English, here through its environment, on a remote host through env inside the host's isolation. Only the
// messages change: an LC_ALL here gives its value to the other categories, and the other commands keep the locale as it is.
test("Native source control runs git with its messages in English, here and on a remote host",async()=>{
  const environment={PATH:"/usr/bin",LANG:"de_DE.UTF-8",LC_ALL:"de_DE.UTF-8"};
  const local=sourceControlEnvironment(environment,{platform:"linux",command:"git"});
  assert.equal(local.LC_MESSAGES,"C");assert.equal(local.LC_ALL,undefined);assert.equal(local.LC_CTYPE,"de_DE.UTF-8");assert.equal(local.LANG,"de_DE.UTF-8");
  const github=sourceControlEnvironment(environment,{platform:"linux",command:"gh"});
  assert.equal(github.LC_MESSAGES,undefined);assert.equal(github.LC_ALL,"de_DE.UTF-8");
  const calls=[];
  const environments={
    get:id=>id==="ssh-1"?{id:"ssh-1",name:"Build",type:"ssh",cwd:"/srv/app"}:null,
    executeArgv:async(id,options)=>{calls.push(options);return {exitCode:0,stdout:"ok",stderr:""}},
    executeArgvInput:async(id,options)=>{calls.push(options);return {exitCode:0,stdout:"ok",stderr:""}},
  };
  const executor=createNativeSourceControlExecutor({environments,environmentId:"ssh-1",environment});
  await executor.run("git",["pull","--ff-only"],{cwd:"/srv/app"});await executor.run("gh",["pr","list"],{cwd:"/srv/app"});await executor.runStdin("git",["hash-object","--stdin"],"x",{cwd:"/srv/app"});
  assert.deepEqual([calls[0].command,calls[0].args],["env",["LC_ALL=","LC_MESSAGES=C","git","pull","--ff-only"]]);
  assert.deepEqual(calls[0].environmentNames,sourceControlEnvironmentKeys("git"),"the names git is given, as before");
  assert.equal(Object.prototype.hasOwnProperty.call(calls[0],"environment"),false,"no value of this machine's goes with it");
  assert.deepEqual([calls[1].command,calls[1].args],["gh",["pr","list"]]);
  assert.deepEqual([calls[2].command,calls[2].args,calls[2].input],["env",["LC_ALL=","LC_MESSAGES=C","git","hash-object","--stdin"],"x"]);
});

test("Native remote source-control scopes forge credentials by executable",async()=>{
  const calls=[];
  const environments={
    get:id=>id==="ssh-1"?{id:"ssh-1",name:"Build",type:"ssh",cwd:"/srv/app"}:null,
    executeArgv:async(id,options)=>{calls.push({kind:"run",id,options});return {exitCode:0,stdout:"ok",stderr:""}},
    executeArgvInput:async(id,options)=>{calls.push({kind:"stdin",id,options});return {exitCode:0,stdout:"ok",stderr:""}},
  };
  const executor=createNativeSourceControlExecutor({environments,environmentId:"ssh-1",environment:{TOP_SECRET:"hidden"}});
  await executor.run("git",["status"],{cwd:"/srv/app"});await executor.runStdin("glab",["api","projects"],"{}",{cwd:"/srv/app"});
  assert.equal(calls[0].id,"ssh-1");assert.deepEqual(calls[0].options.environmentNames,sourceControlEnvironmentKeys("git"));
  assert.equal(calls[0].options.environmentNames.includes("GH_TOKEN"),false);assert.equal(calls[0].options.environmentNames.includes("GITLAB_TOKEN"),false);assert.equal(calls[0].options.environmentNames.includes("AZURE_DEVOPS_EXT_PAT"),false);
  assert.equal(calls[1].id,"ssh-1");assert.deepEqual(calls[1].options.environmentNames,sourceControlEnvironmentKeys("glab"));
  assert.ok(calls[1].options.environmentNames.includes("GITLAB_TOKEN"));assert.equal(calls[1].options.environmentNames.includes("GH_TOKEN"),false);assert.equal(calls[1].options.environmentNames.includes("AZURE_DEVOPS_EXT_PAT"),false);
  assert.equal(calls[1].options.environmentNames.includes("TOP_SECRET"),false);
});

// A remote environment that records the deadline of each command it is asked to run, and answers every command as done.
function deadlineHost(){
  const timeouts=[];
  const environments={
    get:id=>id==="ssh-1"?{id:"ssh-1",name:"Build",type:"ssh",cwd:"/srv/app"}:null,
    executeArgv:async(id,options)=>{timeouts.push(options.timeoutMs);return {exitCode:0,stdout:"ok",stderr:""}},
    executeArgvInput:async(id,options)=>{timeouts.push(options.timeoutMs);return {exitCode:0,stdout:"ok",stderr:""}},
  };
  return {timeouts,environments};
}

// A checkout git is stopped half way through leaves files of both commits, so source control asks for no deadline (timeout 0,
// git-service NO_DEADLINE) for the commands that move the working tree, and the Git panel's executor (gui-server, noDeadline), whose
// actions the person can cancel, runs such a command until it ends (0 used to be taken as 1 s); a remote host, which stops any command
// after 5 minutes at most, is asked for that longest deadline.
test("the Git panel's source-control executor runs a command asked for no deadline until it ends, and as long as a remote host allows there",async()=>{
  const executor=createNativeSourceControlExecutor({environment:{...process.env},noDeadline:true});
  const slow=["-e","setTimeout(()=>process.stdout.write('done'),1500)"];
  const ran=await executor.run(process.execPath,slow,{cwd:process.cwd(),timeout:0});
  const ranWithInput=await executor.runStdin(process.execPath,slow,"",{cwd:process.cwd(),timeout:0});
  assert.deepEqual([ran.ok,ran.stdout,ranWithInput.ok,ranWithInput.stdout],[true,"done",true,"done"]);
  const {timeouts,environments}=deadlineHost();
  const remote=createNativeSourceControlExecutor({environments,environmentId:"ssh-1",environment:{},noDeadline:true});
  await remote.run("git",["switch","main"],{cwd:"/srv/app",timeout:0});await remote.run("git",["status"],{cwd:"/srv/app"});
  await remote.runStdin("git",["hash-object","--stdin"],"x",{cwd:"/srv/app",timeout:0});await remote.run("git",["fetch"],{cwd:"/srv/app",timeout:5000});
  assert.deepEqual(timeouts,[300_000,120_000,300_000,5000]);
});

// Native's tools have no Cancel: a command source control asks to run with no deadline keeps their longest, 120 s, as before, so a pull
// from a remote that never answers ends there. pull_ff, branch_switch and branch_create ask for none.
test("Native's source-control tools keep their 120 s deadline for the commands source control runs with none",async()=>{
  const {timeouts,environments}=deadlineHost();
  const executor=createNativeSourceControlExecutor({environments,environmentId:"ssh-1",environment:{}});
  await executor.run("git",["switch","main"],{cwd:"/srv/app",timeout:0});await executor.runStdin("git",["hash-object","--stdin"],"x",{cwd:"/srv/app",timeout:0});
  assert.deepEqual(timeouts,[120_000,120_000]);
  // git reaches the host as env LC_ALL= LC_MESSAGES=C git <args>.
  const asked=[],host={...environments,executeArgv:async(id,options)=>{asked.push([options.args.slice(3,5).join(" "),options.timeoutMs]);return {exitCode:0,stdout:options.args[4]==="--show-toplevel"?"/srv/app\n":"",stderr:""}}};
  const execute=createNativeSourceControl({root:"/srv/app",environments:host,environmentId:"ssh-1",environment:{}});
  for(const call of [{name:"pull_ff",arguments:{}},{name:"branch_switch",arguments:{name:"main"}},{name:"branch_create",arguments:{name:"topic",start_point:"main"}}])await execute(call);
  assert.deepEqual(asked.filter(([command])=>["pull --ff-only","switch main","checkout -b"].includes(command)),[["pull --ff-only",120_000],["switch main",120_000],["checkout -b",120_000]]);
});

// A pull whose fetch never gets an answer, as a stalled network leaves git waiting: the remote's upload-pack is a program that writes
// its process id and waits for ever (git runs it as a child of its fetch, which is a child of the pull). Each case removes its folder.
async function hangingPull(name){
  const root=await mkdtemp(join(tmpdir(),`trebell-native-${name}-`)),origin=join(root,"origin.git"),work=join(root,"work"),waiter=join(root,"waits.cjs"),pidFile=join(root,"waiting.pid");
  const slashes=path=>path.replace(/\\/g,"/");
  await git(root,["init","--bare","--initial-branch=main",origin]);
  await git(root,["init","-b","main",work]);await git(work,["config","user.email","trebell-test@example.invalid"]);await git(work,["config","user.name","Trebell Test"]);
  await writeFile(join(work,"README.md"),"one\n","utf8");await git(work,["add","README.md"]);await git(work,["commit","-m","seed"]);
  await git(work,["remote","add","origin",origin]);await git(work,["push","-u","origin","main"]);
  await writeFile(waiter,"require('fs').writeFileSync(process.argv[2],String(process.pid));setInterval(()=>{},60000);","utf8");
  await git(work,["config","remote.origin.uploadpack",`"${slashes(process.execPath)}" "${slashes(waiter)}" "${slashes(pidFile)}" #`]);
  const waitingPid=async()=>{for(let i=0;i<600;i++){const text=await readFile(pidFile,"utf8").catch(()=>"");if(text)return Number(text);await new Promise(resolve=>setTimeout(resolve,50))}throw new Error("the remote's upload-pack never started")};
  const alive=pid=>{try{process.kill(pid,0);return true}catch{return false}};
  const gone=async pid=>{for(let i=0;i<100&&alive(pid);i++)await new Promise(resolve=>setTimeout(resolve,50));return !alive(pid)};
  // How a pull ended (its error), or "still running" when it has not within ms. A pull still running is ended by close: once the
  // upload-pack is gone, git's fetch and pull fail and end.
  const outcome=(pulled,ms)=>Promise.race([pulled.then(()=>"pulled",error=>error),new Promise(resolve=>setTimeout(()=>resolve("still running"),ms))]);
  return {root,work,waitingPid,alive,gone,outcome,async close(pid){if(pid&&alive(pid))try{process.kill(pid)}catch{}await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}};
}

// The tool ends at its deadline (a short one here; 120 s in use), and with it every process git started for the pull.
test("Native pull_ff from a remote that never answers ends at its deadline, with git's whole process tree",{timeout:120_000},async()=>{
  const fixture=await hangingPull("deadline");let pid=null;
  try{
    const execute=createNativeSourceControl({root:fixture.work,longestMs:4000});
    const started=Date.now(),pulled=execute({name:"pull_ff",arguments:{}});pulled.catch(()=>{});
    pid=await fixture.waitingPid();assert.equal(fixture.alive(pid),true,"the remote's upload-pack waits");
    const ended=await fixture.outcome(pulled,60_000);
    assert.match(String(ended?.message||ended),/had not ended after 4 s, so it was stopped/,`the pull ended at its deadline, after ${Date.now()-started} ms`);
    assert.equal(await fixture.gone(pid),true,"the process git started for the pull's fetch is gone too");
  }finally{await fixture.close(pid)}
});

// Stop and Force stop abort the call's signal (and so does the session's close when Trebell quits): git is ended at once, with every
// process it started, instead of the turn waiting for a git that never ends.
test("a Stop ends Native's pull_ff at once, with git's whole process tree",{timeout:120_000},async()=>{
  const fixture=await hangingPull("stop");let pid=null;
  try{
    const execute=createNativeSourceControl({root:fixture.work}),stop=new AbortController();
    const pulled=execute({name:"pull_ff",arguments:{},signal:stop.signal});pulled.catch(()=>{});
    pid=await fixture.waitingPid();assert.equal(fixture.alive(pid),true,"the remote's upload-pack waits");
    const stopped=Date.now();stop.abort();
    const ended=await fixture.outcome(pulled,20_000);
    assert.equal(ended?.name,"AbortError",`the pull ended at the Stop (it ended with ${String(ended?.message||ended)} after ${Date.now()-stopped} ms)`);
    assert.equal(await fixture.gone(pid),true,"the process git started for the pull's fetch was ended with it");
  }finally{await fixture.close(pid)}
});
