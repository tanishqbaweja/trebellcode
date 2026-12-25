import { existsSync, readdirSync, statSync } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import { posix, win32 } from "node:path";

// Windows looks for a program under every ending of PATHEXT in every folder of PATH. Asking the disk for each of them made one look a thousand
// questions, and a check of all harnesses takes a few dozen looks: seconds in which the server answered nobody (PERF-P12). So the names in a folder are
// read once and used for the looks that follow. Neither answer is an old one: a program found by them is still looked at itself, and before one is said
// to be missing each folder is asked whether anything was put into it since.
const KEPT_MS=10_000;
const listings=new Map(),reading=new Map(),asked=new Set();
const namesOf=entries=>new Set(entries.map(name=>name.toLowerCase()));
// A folder that is not there holds nothing. One that cannot be listed may hold a program all the same, so each name is asked for there.
const unlisted=error=>["ENOENT","ENOTDIR"].includes(error?.code)?new Set():null;
// Nothing of what one turn of the server's does can change a folder without a wait, so a folder is asked once in each.
const askedNow=folder=>{if(!asked.size)setImmediate(()=>asked.clear());asked.add(folder)};
const keep=(folder,changed,names)=>{listings.set(folder,{at:performance.now(),changed,names});askedNow(folder);return names};
const held=folder=>{const kept=listings.get(folder);return kept&&performance.now()-kept.at<KEPT_MS?kept:null};
const changedAt=folder=>{try{return statSync(folder).mtimeMs}catch{return null}};
/** The names in a folder, in lower case, or null for one that cannot be listed. exact: as it is at this moment, or else as it was up to ten seconds ago. */
function listed(folder,exact){
  const kept=held(folder);if(kept&&(!exact||asked.has(folder)))return kept.names;
  const changed=changedAt(folder);if(kept&&kept.changed===changed){askedNow(folder);return kept.names}
  let names;try{names=namesOf(readdirSync(folder))}catch(error){names=unlisted(error)}
  return keep(folder,changed,names);
}
/** Lets go of what was read of the folders, once a job has put something into one of them or taken it out. */
export function forgetPathFolders(){listings.clear();asked.clear()}

// Windows spells the variable Path, and a copy of its environment keeps that spelling.
const valueOf=(env,name)=>env?.[name]??env?.[Object.keys(env??{}).find(key=>key.toUpperCase()===name)];
function foldersOf(env,windows){
  const folders=String((windows?valueOf(env,"PATH"):env?.PATH)||"").split(windows?";":":");
  // An entry may stand in quotes there, which are none of its name.
  return [...new Set(windows?folders.map(folder=>folder.replace(/^"(.*)"$/,"$1")):folders)].filter(Boolean);
}
/** Reads the folders of a PATH while everything else goes on, so that the looks that follow find them read. */
export async function readPathFolders({env=process.env,platform=process.platform}={}){
  if(platform!=="win32"||process.platform!=="win32")return;
  const read=async folder=>{
    const changed=await stat(folder).then(found=>found.mtimeMs,()=>null),kept=held(folder);
    if(kept?.changed!==changed||!kept)keep(folder,changed,await readdir(folder).then(namesOf,unlisted));
  };
  await Promise.all(foldersOf(env,true).map(folder=>{
    if(!reading.has(folder))reading.set(folder,read(folder).finally(()=>reading.delete(folder)));
    return reading.get(folder);
  }));
}

// {found: where it runs from, or null; named: whether a folder holds something of that name at all}. The Store's aliases are named and cannot be looked at.
function look(command,{env=process.env,platform=process.platform,exists=existsSync}={}){
  const value=String(command||"").trim();if(!value)return {found:null,named:false};
  const windows=platform==="win32",paths=windows?win32:posix;
  const extensions=windows?String(valueOf(env,"PATHEXT")||".COM;.EXE;.BAT;.CMD").split(";").filter(Boolean):[];
  const candidates=base=>windows&&!extensions.some(extension=>base.toLowerCase().endsWith(extension.toLowerCase()))?extensions.map(extension=>base+extension):[base];
  if(/[\\/]/.test(value)){const found=candidates(value).find(candidate=>exists(candidate))||null;return {found,named:Boolean(found)}}
  const names=candidates(value),folders=foldersOf(env,windows);
  const through=exact=>{
    let named=false;
    for(const folder of folders){
      const there=exact===null?null:listed(folder,exact);
      for(const name of names){
        if(there&&!there.has(name.toLowerCase()))continue;
        named||=Boolean(there);
        const candidate=paths.join(folder,name);if(exists(candidate))return {found:candidate,named:true};
      }
    }
    return {found:null,named};
  };
  // Another system than this one, or a stand-in for its disk, has no folders that could be read here.
  if(!windows||process.platform!=="win32"||exists!==existsSync)return through(null);
  const first=through(false);return first.found?first:through(true);
}
/** Where a command runs from, as cross-spawn finds it: the path itself, or the first match on PATH (with PATHEXT on Windows). null where it is not there. */
export function commandOnPath(command,options){return look(command,options).found}
/**
 * A command as it is handed to cross-spawn: on Windows by the place it was found in, which spares cross-spawn and Windows a search of their own each, and
 * never takes a file of that name in the folder it runs in. One that was not found keeps its name.
 */
export function placedCommand(command,env=process.env,platform=process.platform){return platform!=="win32"||/[\\/]/.test(command)?command:commandOnPath(command,{env,platform})??command}
/** Whether starting a command by its name could only say that it is not there. */
export function nowhereOnPath(command,{env=process.env,platform=process.platform}={}){
  if(platform!=="win32"||process.platform!=="win32"||/[\\/]/.test(command))return false;
  const {found,named}=look(command,{env,platform});return !found&&!named&&foldersOf(env,true).every(folder=>listings.get(folder)?.names);
}
