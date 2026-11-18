import { execFile } from "node:child_process";
import { askLoginShell } from "./login-shell-environment.mjs";

// A harness CLI installed while Trebell runs is put where the person's next shell finds it: its installer adds its folder to the PATH
// Windows keeps in the registry for the user or the machine (WinGet, Scoop, Volta and each CLI's own installer do), or on macOS and
// Linux to the login shell's profile. A running Trebell keeps the PATH it started with, so such a CLI was found only after a restart,
// and on macOS and Linux never, when the login shell had not answered in the two seconds the app gives it as it starts
// (login-shell-environment.mjs). refreshEnvironmentPath reads that PATH again and adds the folders the running PATH lacks after its own,
// which Settings' own listing of the harnesses does (AgentRuntimeManager snapshot): installing a CLI and pressing Refresh finds it.

// How long a read of the registry's PATH may take: Windows PowerShell's start takes 0.3-1 s here, longer on a cold or loaded machine.
const WINDOWS_READ_BOUND_MS=10_000;
// How long a login shell may take to give its PATH again: longer than the two seconds of the app's start, as no window waits for it
// here, so a profile that is slow to load still gives its PATH, to this listing or the next.
const SHELL_READ_BOUND_MS=20_000;

// The User and Machine PATH as Windows keeps them, each with the variables in it expanded as Windows expands them for a new process
// ([Environment]::GetEnvironmentVariable reads the registry's value and expands it), read through Windows PowerShell, hidden. It
// writes them as JSON in UTF-8, so a folder named in any script comes back as it is. run(file, args, options) stands in for execFile
// in tests and answers {stdout}.
const REGISTRY_PATH_SCRIPT="[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false);"+
  "[pscustomobject]@{machine=[Environment]::GetEnvironmentVariable('Path','Machine');user=[Environment]::GetEnvironmentVariable('Path','User')}|ConvertTo-Json -Compress";
const execFileAnswer=(file,args,options)=>new Promise((resolve,reject)=>{
  execFile(file,args,options,(error,stdout)=>error?reject(error):resolve({stdout:String(stdout)}));
});
export async function readWindowsRegistryPath({env=process.env,run=execFileAnswer,timeoutMs=WINDOWS_READ_BOUND_MS}={}){
  const root=String(env?.SystemRoot||env?.SYSTEMROOT||"").trim();
  const powershell=root?`${root}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`:"powershell.exe";
  const {stdout}=await run(powershell,["-NoLogo","-NoProfile","-NonInteractive","-Command",REGISTRY_PATH_SCRIPT],{windowsHide:true,timeout:timeoutMs,maxBuffer:1024*1024});
  const read=JSON.parse(String(stdout||"").trim()||"{}");
  return {machine:typeof read?.machine==="string"?read.machine:"",user:typeof read?.user==="string"?read.user:""};
}

// The name a PATH entry is compared by: on Windows without the quotes it may be written in, its trailing backslashes or its letters'
// case, as Windows looks folders up; elsewhere as written.
function folderKey(entry,windows){
  const text=String(entry||"").trim();
  return windows?text.replace(/^"(.*)"$/,"$1").replace(/[\\/]+$/,"").toLowerCase():text;
}
// The PATH variable's name in env as it is spelled there (Path on Windows), or PATH when there is none.
function pathName(env,windows){
  return windows?Object.keys(env||{}).find(name=>name.toUpperCase()==="PATH")||"PATH":"PATH";
}

// The folders of additions (PATH values, in order) that current lacks, each once, as written; a zero-length entry is none.
export function addedPathFolders(current,additions,{platform=process.platform}={}){
  const windows=platform==="win32",separator=windows?";":":",seen=new Set(String(current||"").split(separator).map(entry=>folderKey(entry,windows)).filter(Boolean));
  const added=[];
  for(const value of additions)for(const entry of String(value||"").split(separator)){
    const key=folderKey(entry,windows);
    if(!key||seen.has(key))continue;
    seen.add(key);added.push(entry.trim());
  }
  return added;
}

// Reads the PATH the person's next shell would get (the registry's on Windows, the login shell's on macOS and Linux) and adds the
// folders env's PATH lacks after its own, in env itself, the environment Trebell starts every process from. Resolves {added}: the
// folders added, none when the read failed or found nothing new. readWindows and askShell stand in for the reads in tests.
export async function refreshEnvironmentPath(env=process.env,{platform=process.platform,readWindows=readWindowsRegistryPath,askShell=askLoginShell}={}){
  const windows=platform==="win32";
  let additions=[];
  if(windows){
    const {machine,user}=await readWindows({env});
    additions=[machine,user];
  }else if(platform==="darwin"||platform==="linux"){
    const found=await askShell({env,names:["PATH"],timeoutMs:SHELL_READ_BOUND_MS});
    additions=[found?.PATH||""];
  }
  const name=pathName(env,windows),current=String(env?.[name]||""),added=addedPathFolders(current,additions,{platform});
  if(added.length)env[name]=[...(current?[current.replace(windows?/;+$/:/:+$/,"")]:[]),...added].join(windows?";":":");
  return {added};
}
