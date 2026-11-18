import { existsSync, readFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, win32 } from "node:path";
import { commandOnPath } from "./command-on-path.mjs";
import { windowsForwardedCommand } from "./windows-command-shim.mjs";

// How the Azure CLI (az) starts on Windows. It has no az.exe there: the MSI puts a launcher in <install>\wbin\az.cmd, the ZIP one in
// <install>\bin\az.cmd and pip one in the Scripts folder of the Python it installs into, each starting that install's own Python on
// the azure.cli module (the MSI's and the ZIP's run python.exe -IBm azure.cli %*, after setting AZ_INSTALLER, which az reads to know
// how it was installed: az upgrade and its update notices go by it). Node starts no launcher without cmd.exe (a bare az is not found,
// and az.cmd's full path fails with EINVAL), and cmd.exe ends a command at a line break, which a pull request's description has. So
// Trebell starts that Python itself, as the launcher would, with the launcher's AZ_INSTALLER and -X utf8 besides: the launcher's -I
// makes Python ignore PYTHONUTF8 and PYTHONIOENCODING, and az would otherwise write its answers in the ANSI code page, which has no
// letter for most of the world's text. A launcher Trebell does not know runs through cmd.exe (throughShell), each argument that holds
// a line break given to az in a file of its own (withLineBreaksInFiles). Off Windows az is a program and runs as it is.

const AS_IT_IS=Object.freeze({command:"az",args:Object.freeze([]),env:Object.freeze({}),throughShell:false});

// The Python an az launcher runs: the python.exe of the install the launcher's folder (wbin, bin or Scripts) is in, when that
// install's Lib\site-packages holds azure\cli, in the install or beside the launcher (a virtual environment keeps its python.exe in
// Scripts). null for any other file.
function azureCliPython(launcher,{exists}){
  if(!/\.(?:cmd|bat)$/i.test(launcher))return null;
  const folder=win32.dirname(launcher),install=win32.dirname(folder);
  if(!["wbin","bin","scripts"].includes(win32.basename(folder).toLowerCase()))return null;
  if(!exists(win32.join(install,"Lib","site-packages","azure","cli")))return null;
  return [win32.join(install,"python.exe"),win32.join(folder,"python.exe")].find(path=>exists(path))||null;
}

// What the launcher sets AZ_INSTALLER to (SET AZ_INSTALLER=MSI, its quotes and case as cmd.exe takes them), or null.
export function launcherAzureInstaller(text){
  return /^[ \t]*@?set[ \t]+"?AZ_INSTALLER=([A-Za-z0-9_-]+)"?[ \t]*$/im.exec(String(text||""))?.[1]||null;
}

// How az starts here: {command, args (before az's own), env (added to the environment), throughShell}. env is the environment az
// runs with, whose PATH and PATHEXT find it. An az that is not found runs as az, whose start then fails as a missing command does.
export function azureCliLaunch({env=process.env,platform=process.platform,exists=existsSync,read=path=>readFileSync(path,"utf8")}={}){
  if(platform!=="win32")return AS_IT_IS;
  let found=commandOnPath("az",{env,platform,exists});
  if(!found)return AS_IT_IS;
  // A Scoop shim forwards to the launcher of the ZIP it installed.
  const forwarded=windowsForwardedCommand(found,{platform,env,read});
  if(forwarded&&exists(forwarded))found=forwarded;
  if(/\.(?:exe|com)$/i.test(found))return {command:found,args:[],env:{},throughShell:false};
  const python=azureCliPython(found,{exists});
  if(python){
    let text="";try{text=String(read(found)??"")}catch{}
    const installer=launcherAzureInstaller(text);
    return {command:python,args:["-X","utf8","-IBm","azure.cli"],env:installer?{AZ_INSTALLER:installer}:{},throughShell:false};
  }
  return {command:found,args:[],env:{},throughShell:/\.(?:cmd|bat)$/i.test(found)};
}

// Runs callback with args in which each argument that holds a line break is "@<file>", a file of its own holding it, which az reads
// in its place (az takes any argument that starts with @ as the file it names). The files are gone once callback settles.
export async function withLineBreaksInFiles(args,callback){
  if(!args.some(arg=>/[\r\n]/.test(String(arg))))return callback(args);
  const folder=await mkdtemp(join(tmpdir(),"trebell-az-"));
  try{
    const given=[];
    for(const [index,arg] of args.entries()){
      if(!/[\r\n]/.test(String(arg))){given.push(arg);continue}
      const file=join(folder,`argument-${index}.txt`);
      await writeFile(file,String(arg),{encoding:"utf8",mode:0o600});given.push("@"+file);
    }
    return await callback(given);
  }finally{await rm(folder,{recursive:true,force:true}).catch(()=>{})}
}
