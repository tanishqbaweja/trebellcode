// Chromium keeps the shaders the GPU compiled, and other graphics state, in cache folders of the app's profile (Electron's userData
// folder). An Electron update can leave caches there that its newer Chromium reads wrongly, and windows then paint parts of the app
// blank (scroll areas, icons) at every start until those folders are gone. So the first start on another Electron removes them, and
// Chromium builds them again as it draws. A small file next to them names the Electron they were last cleared for.
import * as nodeFs from "node:fs";
import { join } from "node:path";

// Electron 45 writes all six at the top of the profile, and GPUCache, DawnGraphiteCache and DawnWebGPUCache again in the folder of
// each saved session partition (Partitions/trebell-agent-browser, the Agent Browser's). Electron 38 wrote those three in both places,
// and Electron 45 goes on using them as they are when nothing removes them. Only these folders are removed: settings, keys, Local
// Storage, cookies and the rest of each partition stay as they are.
export const GPU_CACHE_FOLDERS=Object.freeze(["GPUCache","GrShaderCache","ShaderCache","DawnGraphiteCache","DawnWebGPUCache","GPUPersistentCache"]);
export const GPU_CACHE_MARKER="gpu-caches-electron.txt";

// It has to run before the app is ready: by the time it is, Chromium has ShaderCache and GPUPersistentCache open, and Windows refuses
// to remove a folder that holds an open file. A profile without the marker is cleared too, since a release from before this check used
// it; a fresh one has nothing to remove and only gets the marker. When a folder cannot be removed the marker stays as it was, so the
// next start tries again. Nothing here throws, so the app starts whatever happens to its caches. Returns what was done: "skipped" (no
// profile or no Electron, as in plain Node), "current", "cleared" or "failed".
export function clearGpuCachesOnElectronChange({userData,electronVersion,fs=nodeFs,warn=console.warn}={}){
  if(!userData||!electronVersion)return "skipped";
  try{
    const marker=join(userData,GPU_CACHE_MARKER);
    let clearedFor=null;try{clearedFor=fs.readFileSync(marker,"utf8").trim()}catch{}
    if(clearedFor===electronVersion)return "current";
    let failed=0;
    for(const folder of [userData,...partitionFolders(userData,fs)])for(const name of GPU_CACHE_FOLDERS){
      const path=join(folder,name);
      try{fs.rmSync(path,{recursive:true,force:true})}
      catch(error){failed++;warn(`Trebell Code could not clear the GPU cache ${path} for Electron ${electronVersion} and tries again at its next start: ${reason(error)}`)}
    }
    if(failed)return "failed";
    fs.mkdirSync(userData,{recursive:true});
    fs.writeFileSync(marker,electronVersion,"utf8");
    return "cleared";
  }catch(error){
    warn(`Trebell Code could not check its GPU caches for Electron ${electronVersion}: ${reason(error)}`);
    return "failed";
  }
}

// The folder of each saved session partition, which Electron keeps in Partitions. A link there is not followed.
function partitionFolders(userData,fs){
  try{return fs.readdirSync(join(userData,"Partitions"),{withFileTypes:true}).filter(entry=>entry.isDirectory()).map(entry=>join(userData,"Partitions",entry.name))}
  catch{return []}
}

function reason(error){return error?.code||error?.message||String(error)}
