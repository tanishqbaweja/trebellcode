// A computer of the test's own on which harnesses are installed and updated: its npm, its other package tools and the makers' own updaters are
// stood in for, and change nothing but files under its folder. No program of the real computer is started. What a package's launcher starts is
// a script for Node.js, never an empty file: Windows shows a message for a program it cannot run, on the screen of whoever runs the test.
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { AgentRuntimeManager } from "../../src/agent-runtime-manager.mjs";
import { createHarnessJobs } from "../../src/harness-jobs.mjs";
import { createHarnessSignIn } from "../../src/harness-sign-in.mjs";
import { Jobs } from "../../src/jobs.mjs";

export const said=stdout=>({ok:true,code:0,error:null,stdout,stderr:""}),failed=(stderr,code=1)=>({ok:false,code,error:null,stdout:"",stderr}),missing=command=>({ok:false,code:null,error:`spawn ${command} ENOENT`,stdout:"",stderr:""});
export const PACKAGES={claude:"@anthropic-ai/claude-code",codex:"@openai/codex",grok:"@xai-official/grok",opencode:"opencode-ai"};
const CODEX=new URL("./codex-app-server.mjs",import.meta.url).href;
const kindOf=name=>Object.keys(PACKAGES).find(kind=>PACKAGES[kind]===name),windows=process.platform==="win32";
export async function until(check,what,ms=15_000){for(const end=Date.now()+ms;;){const found=await check();if(found)return found;if(Date.now()>end)throw new Error("Still waiting for "+what);await new Promise(resolve=>setTimeout(resolve,5))}}

/** The folder of an npm prefix that holds the commands of its packages. */
export const npmBin=prefix=>windows?prefix:join(prefix,"bin");
/** Lays a harness out in an npm prefix as npm does: its package with its version, and the launcher of its command, which starts script with Node.js. */
export async function npmPackage(prefix,kind,version,script="process.exitCode=1;\n"){
  const name=PACKAGES[kind],folder=join(prefix,...(windows?[]:["lib"]),"node_modules",...name.split("/")),at=join(folder,"bin",kind+".mjs");await mkdir(join(folder,"bin"),{recursive:true});
  await writeFile(join(folder,"package.json"),JSON.stringify({name,version}));await writeFile(at,script);
  if(windows)return void await writeFile(join(prefix,kind+".cmd"),`@"${process.execPath}" "%~dp0node_modules\\${name.replaceAll("/","\\")}\\bin\\${kind}.mjs" %*\r\n`);
  const program=join(folder,"bin",kind);await writeFile(program,`#!/bin/sh\nexec "${process.execPath}" "${at}" "$@"\n`,{mode:0o755});
  await mkdir(npmBin(prefix),{recursive:true});await rm(join(npmBin(prefix),kind),{force:true});await symlink(program,join(npmBin(prefix),kind));
}
/**
 * here: the harnesses npm put there, by their version. newest: what npm's registry names of each. npm: whether npm is on it. answers: what other
 * programs answer, by their name, as a function of their arguments and options that gives a result. signInTimes: how long a sign-in may take.
 */
export async function harnessComputer(t,{here={},newest={},npm=true,answers={},instances=[],settings={},signInTimes={},quiet=false,platform=process.platform,fetch=async()=>new Response("",{status:503}),releases,now=Date.now}={}){
  const root=await mkdtemp(join(tmpdir(),"trebell-harness-computer-"));t.after(()=>rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:100}));
  const prefix=windows?join(root,"AppData","Roaming","npm"):join(root,"npm-global"),modules=windows?join(prefix,"node_modules"):join(prefix,"lib","node_modules"),bin=npmBin(prefix);
  const file=async(path,text="",mode)=>{await mkdir(dirname(path),{recursive:true});await writeFile(path,text,mode?{mode}:{})};
  const world={root,prefix,ran:[],npm,newest,answers,working:0,npmFails:null};
  // Codex is started to read its account. No other program is: each answers through run below.
  world.put=(kind,version)=>npmPackage(prefix,kind,version,kind==="codex"?`process.argv.splice(2,0,${JSON.stringify(root)});await import(${JSON.stringify(CODEX)});\n`:undefined);
  // One that something else than npm put at a place of the test's own, under root. It is never started: run answers for it.
  world.placed=new Map();world.place=async(version,...path)=>{const at=join(root,...path);await file(at,"",0o755);world.placed.set(at.toLowerCase(),version);return at};
  world.version=async kind=>JSON.parse(await readFile(join(modules,...PACKAGES[kind].split("/"),"package.json"),"utf8").catch(()=>"{}")).version??null;
  await file(join(root,"scenario.json"),"{}");for(const [kind,version] of Object.entries(here))await world.put(kind,version);
  const runNpm=async args=>{
    if(!world.npm)return missing("npm");
    if(args[0]==="--version")return said("11.6.0\n");
    if(args[0]==="config")return said(world.npmSettings??"");
    if(args[0]==="view"&&args.includes("time"))return said(JSON.stringify(world.releases[kindOf(args[1])]));
    if(args[0]==="view"){const kind=kindOf(args[1].replace(/(?!^)@.*$/,""));return kind&&world.newest[kind]?said(JSON.stringify(world.newest[kind])+"\n"):failed("npm error code E404\nnpm error 404 Not Found")}
    const [,name,version]=/^(@?[^@]+)(?:@(.+))?$/.exec(args.at(-1)),kind=kindOf(name),failure=await world.npmFails?.(kind);
    if(failure)return failure;
    await world.put(kind,version??world.newest[kind]);return said("added 1 package in 9s\n");
  };
  const run=async(command,args=[],options={})=>{
    const name=basename(command).replace(/\.(?:exe|cmd|bat)$/i,"");world.ran.push([name,...args].join(" "));
    if(name==="npm")return await runNpm(args);
    const own=await world.answers[name]?.(args,options);if(own)return own;
    if(!PACKAGES[name])return missing(name);
    const version=world.placed.get(String(command).toLowerCase())??await world.version(name);if(args[0]==="--version")return version?said(`${version}\n`):missing(name);
    return said(name==="grok"?"You are logged in to Grok Build.\n":JSON.stringify({loggedIn:true}));
  };
  const env={...process.env,PATH:bin,HOME:join(root,"home"),USERPROFILE:join(root,"home"),APPDATA:join(root,"AppData","Roaming"),LOCALAPPDATA:join(root,"AppData","Local"),ProgramFiles:join(root,"Program Files"),TREBELL_HOME:join(root,"trebell")};
  for(const name of Object.keys(env))if(/^(?:BUN_INSTALL|PNPM_HOME|VP_HOME|CODEX_HOME|GROK_HOME|CLAUDE_CONFIG_DIR|VOLTA_HOME|MISE_.*)$/i.test(name))delete env[name];
  world.settings={agentRuntime:"native",harnessesOff:["antigravity","cursor","muse"],agentRuntimeInstances:instances,...settings};world.env=env;
  world.manager=new AgentRuntimeManager({state:{settings:()=>world.settings,updateSettings:patch=>Object.assign(world.settings,patch)},env,platform,now,runFn:run,fetchImpl:fetch,claudeCapabilitiesCache:{load:async()=>({models:[],commands:[]}),drop(){}},claudeManagedFolder:join(root,"managed"),...(releases?{releases}:{}),refreshPath:async()=>({added:await world.path?.()??[]})});
  // OpenCode's list would start its program.
  world.manager.openCodeCatalogReader=async()=>({models:["anthropic/claude"],metadata:[],preferred:"anthropic/claude",connectedProviders:["anthropic"],inventory:{commands:[],skills:[],agents:[]}});
  world.told=[];world.used=[];world.jobs=new Jobs({changed:job=>world.told.push(job),env});t.after(()=>world.jobs.close());
  const use={...Object.fromEntries(["close","changed","stop"].map(name=>[name,async list=>{const ids=list.map(({id})=>id);world.used.push([name,...ids]);if(name==="changed")world.manager.forgetProbes(ids);if(name==="stop"){const stopped=world.working;world.working=0;return stopped}}])),working:()=>world.working};
  world.harnesses=createHarnessJobs({jobs:world.jobs,runtimes:world.manager,use,platform:quiet?"win32":"linux"});
  world.account=createHarnessSignIn({jobs:world.jobs,runtimes:world.manager,use,serverEnv:env,times:signInTimes});
  world.profile=kind=>world.manager.instances().find(item=>item.id===kind+"-default");
  world.status=kind=>world.manager.knownStatus(world.profile(kind));
  /** Every harness asked, with its newest version read. */
  world.checked=async(...kinds)=>{for(const kind of kinds)await world.manager.checkAgain(kind+"-default");await until(()=>kinds.every(kind=>world.status(kind).update?.latest||!world.newest[kind]||world.status(kind).state==="not-installed"),"the newest versions")};
  world.press=(kind,more)=>world.harnesses.start({action:"install",runtime:kind,instanceId:kind+"-default",environmentId:null,...more}).job;
  world.job=id=>world.jobs.list().find(job=>job.id===id);
  world.end=async job=>await until(()=>{const now=world.job(job.id);return now?.endedAtMs?now:null},"the end of "+job.kind);
  /** The lines of npm's installs alone. */
  world.installed=()=>world.ran.filter(line=>line.startsWith("npm install")).map(line=>line.split(" ").at(-1));
  return world;
}
