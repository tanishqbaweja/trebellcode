// The first start on another Electron clears the GPU caches the earlier one left in the desktop app's profile (desktop/gpu-caches.mjs):
// after an update its Chromium can read them wrongly and paint parts of the window blank. These check what goes and what stays on the
// profiles the app can find (one a release from before this check used, one this Electron used, one another Electron used, a fresh
// one), what happens when a folder cannot be removed, and that desktop/main.mjs clears them before the app is ready and only in the
// instance that keeps the profile. main.mjs runs in a Node process of its own, with Electron, its updater, the GUI server and the
// login shell's read replaced by fakes (as desktop-window-start.test.mjs runs it): no Electron, server or shell is started.
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import * as fs from "node:fs";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { GPU_CACHE_FOLDERS, GPU_CACHE_MARKER, clearGpuCachesOnElectronChange } from "../desktop/gpu-caches.mjs";

const MAIN=fileURLToPath(new URL("../desktop/main.mjs",import.meta.url));
const AGENT_BROWSER="Partitions/trebell-agent-browser";

// A profile as Electron 45 leaves it, by path and content: its GPU caches at the top and in the Agent Browser's partition, and what
// else the app and Chromium keep there (the desktop settings, the key that encrypts cookies in Local State, Local Storage, cookies,
// the script and HTTP caches, SnapShots, and the partition's own storage and cookies).
const CACHE_FILES={
  "GPUCache/index":"gl programs","GPUCache/data_0":"gl programs","GrShaderCache/data_1":"skia shaders","ShaderCache/data_2":"shaders",
  "DawnGraphiteCache/index":"graphite pipelines","DawnWebGPUCache/index":"webgpu pipelines",
  "GPUPersistentCache/DawnGraphiteCache/E725BCB6X4Q4XYY2UCOLTSMFMBXRKZ74/cache.db":"persistent pipelines",
  [`${AGENT_BROWSER}/GPUCache/index`]:"gl programs",[`${AGENT_BROWSER}/DawnGraphiteCache/index`]:"graphite pipelines",[`${AGENT_BROWSER}/DawnWebGPUCache/index`]:"webgpu pipelines",
};
const KEPT_FILES={
  "desktop-prefs.json":JSON.stringify({zoomFactor:1.2,backgroundEnabled:true}),
  "Local State":JSON.stringify({os_crypt:{encrypted_key:"a made-up key"}}),
  "Preferences":"{}",
  "Local Storage/leveldb/000003.log":"local storage",
  "Session Storage/CURRENT":"MANIFEST-000001",
  "Network/Cookies":"cookies",
  "Code Cache/js/index":"compiled scripts",
  "Cache/Cache_Data/index":"http cache",
  "snapshots/1794720000000.json":"{}",
  [`${AGENT_BROWSER}/Network/Cookies`]:"agent browser cookies",
  [`${AGENT_BROWSER}/Local Storage/leveldb/000003.log`]:"agent browser local storage",
  [`${AGENT_BROWSER}/Preferences`]:"{}",
};

function tempRoot(t){
  const root=mkdtempSync(join(tmpdir(),"trebell-gpu-caches-"));
  t.after(()=>rmSync(root,{recursive:true,force:true,maxRetries:10,retryDelay:100}));
  return root;
}
function seed(folder,files){for(const [path,text] of Object.entries(files)){mkdirSync(dirname(join(folder,path)),{recursive:true});writeFileSync(join(folder,path),text)}}
// Every file under folder, by its path there with / between names, and its content.
function filesIn(folder){
  const out={};
  const walk=dir=>{for(const entry of readdirSync(dir,{withFileTypes:true})){const path=join(dir,entry.name);if(entry.isDirectory())walk(path);else out[relative(folder,path).split(sep).join("/")]=readFileSync(path,"utf8")}};
  if(existsSync(folder))walk(folder);
  return out;
}
function noCacheFolderLeft(userData){
  for(const folder of ["",`${AGENT_BROWSER}/`])for(const name of GPU_CACHE_FOLDERS)assert.equal(existsSync(join(userData,folder+name)),false,`${folder}${name} is still there`);
}
function warnings(){const list=[];return {list,warn:(...args)=>list.push(args.join(" "))}}

test("a profile a release from before this check used, with no marker, has its GPU caches cleared and keeps everything else",t=>{
  const userData=join(tempRoot(t),"desktop"),log=warnings();seed(userData,{...CACHE_FILES,...KEPT_FILES});
  assert.equal(clearGpuCachesOnElectronChange({userData,electronVersion:"45.3.2",warn:log.warn}),"cleared");
  assert.deepEqual(filesIn(userData),{...KEPT_FILES,[GPU_CACHE_MARKER]:"45.3.2"});
  noCacheFolderLeft(userData);
  assert.deepEqual(log.list,[]);
});

test("a profile whose GPU caches this Electron wrote is left as it is",t=>{
  const userData=join(tempRoot(t),"desktop"),files={...CACHE_FILES,...KEPT_FILES,[GPU_CACHE_MARKER]:"45.3.2"};seed(userData,files);
  assert.equal(clearGpuCachesOnElectronChange({userData,electronVersion:"45.3.2"}),"current");
  assert.deepEqual(filesIn(userData),files);
});

test("a profile another Electron used has its GPU caches cleared once, in the Agent Browser's partition too, and the marker then names this Electron",t=>{
  const userData=join(tempRoot(t),"desktop");seed(userData,{...CACHE_FILES,...KEPT_FILES,[GPU_CACHE_MARKER]:"38.8.6\n"});
  assert.equal(clearGpuCachesOnElectronChange({userData,electronVersion:"45.3.2"}),"cleared");
  assert.deepEqual(filesIn(userData),{...KEPT_FILES,[GPU_CACHE_MARKER]:"45.3.2"});
  noCacheFolderLeft(userData);
  // The caches Chromium then builds again stay at the next start on the same Electron.
  seed(userData,CACHE_FILES);
  assert.equal(clearGpuCachesOnElectronChange({userData,electronVersion:"45.3.2"}),"current");
  assert.deepEqual(filesIn(userData),{...CACHE_FILES,...KEPT_FILES,[GPU_CACHE_MARKER]:"45.3.2"});
});

test("a GPU cache folder that cannot be removed is left for the next start, which tries again, and nothing is thrown",t=>{
  const userData=join(tempRoot(t),"desktop"),log=warnings();seed(userData,{...CACHE_FILES,...KEPT_FILES,[GPU_CACHE_MARKER]:"38.8.6"});
  // ShaderCache answers as Windows does for a folder that holds a file another process has open.
  const busy=join(userData,"ShaderCache");
  const held={...fs,rmSync(path,options){if(path===busy)throw Object.assign(new Error(`EPERM: operation not permitted, rmdir '${path}'`),{code:"EPERM"});return fs.rmSync(path,options)}};
  assert.equal(clearGpuCachesOnElectronChange({userData,electronVersion:"45.3.2",fs:held,warn:log.warn}),"failed");
  assert.deepEqual(filesIn(userData),{...KEPT_FILES,"ShaderCache/data_2":"shaders",[GPU_CACHE_MARKER]:"38.8.6"},"the other caches are cleared and the marker still names the earlier Electron");
  assert.equal(log.list.length,1);assert.match(log.list[0],/ShaderCache/);assert.match(log.list[0],/EPERM/);
  assert.equal(clearGpuCachesOnElectronChange({userData,electronVersion:"45.3.2",warn:log.warn}),"cleared","the next start clears it");
  assert.deepEqual(filesIn(userData),{...KEPT_FILES,[GPU_CACHE_MARKER]:"45.3.2"});
  noCacheFolderLeft(userData);
});

test("a fresh profile only gets the marker, whether or not its folder is there yet",t=>{
  const root=tempRoot(t);
  for(const made of [false,true]){
    const userData=join(root,made?"made":"not-made");if(made)mkdirSync(userData);
    assert.equal(clearGpuCachesOnElectronChange({userData,electronVersion:"45.3.2"}),"cleared");
    assert.deepEqual(readdirSync(userData),[GPU_CACHE_MARKER]);
    assert.equal(readFileSync(join(userData,GPU_CACHE_MARKER),"utf8"),"45.3.2");
  }
});

test("a profile folder that cannot be used never stops the app from starting",t=>{
  // A file where the profile folder should be: nothing can be removed or written under it.
  const userData=join(tempRoot(t),"desktop"),log=warnings();writeFileSync(userData,"not a folder");
  assert.equal(clearGpuCachesOnElectronChange({userData,electronVersion:"45.3.2",warn:log.warn}),"failed");
  assert.equal(readFileSync(userData,"utf8"),"not a folder");
  assert.ok(log.list.length>0,"it says why");
});

test("with no Electron, as in plain Node, the profile is left as it is",t=>{
  const userData=join(tempRoot(t),"desktop"),files={...CACHE_FILES,...KEPT_FILES};seed(userData,files);
  assert.equal(clearGpuCachesOnElectronChange({userData,electronVersion:undefined}),"skipped");
  assert.deepEqual(filesIn(userData),files);
});

// Hooks that give the process Electron's version and resolve "electron" and "electron-updater" to the fakes, and the GUI server and
// login-shell modules main.mjs imports.
const HOOKS=String.raw`
import { registerHooks } from "node:module";
const fakes=JSON.parse(process.env.TREBELL_DESKTOP_FAKES);
Object.defineProperty(process.versions,"electron",{value:process.env.TREBELL_FAKE_ELECTRON,enumerable:true});
registerHooks({resolve(specifier,context,nextResolve){
  if(specifier==="electron")return {url:fakes.electron,format:"module",shortCircuit:true};
  if(specifier==="electron-updater")return {url:fakes.updater,format:"commonjs",shortCircuit:true};
  const resolved=nextResolve(specifier,context);
  if(resolved.url.endsWith("/src/gui-server.mjs"))return {url:fakes.gui,format:"module",shortCircuit:true};
  if(resolved.url.endsWith("/src/login-shell-environment.mjs"))return {url:fakes.loginShell,format:"module",shortCircuit:true};
  return resolved;
}});
`;
// Electron as far as main.mjs's start goes, with the profile in the app data folder unless main.mjs names another. When main.mjs
// asks for the app to be ready, or quits as a second launch does, the fake prints the files the profile holds then (what Chromium
// finds as it opens its caches) and the process ends. TREBELL_FAKE_SECOND_LAUNCH=1 makes another instance hold the profile.
const ELECTRON=String.raw`
import { EventEmitter } from "node:events";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
function filesIn(folder){
  const out={};
  const walk=dir=>{for(const entry of readdirSync(dir,{withFileTypes:true})){const path=join(dir,entry.name);if(entry.isDirectory())walk(path);else out[relative(folder,path).split(sep).join("/")]=readFileSync(path,"utf8")}};
  if(existsSync(folder))walk(folder);
  return out;
}
function report(at){process.stdout.write("RESULT "+JSON.stringify({at,userData:app.paths.userData,files:filesIn(app.paths.userData)})+"\n",()=>process.exit(0))}
class App extends EventEmitter{
  isPackaged=false;paths={home:process.env.USERPROFILE,userData:join(process.env.APPDATA,"Trebell Code")};
  setPath(name,value){this.paths[name]=value}getPath(name){return this.paths[name]}getVersion(){return "0.0.0-test"}
  requestSingleInstanceLock(){return process.env.TREBELL_FAKE_SECOND_LAUNCH!=="1"}setAppUserModelId(){}getLoginItemSettings(){return {openAtLogin:false}}setLoginItemSettings(){}
  quit(){report("quit")}
  whenReady(){report("ready");return new Promise(()=>{})}
}
export const app=new App();
export class BrowserWindow extends EventEmitter{static getAllWindows(){return []}}
export const ipcMain={handle(){},on(){}};
export const shell={openExternal:async()=>{}};
export const dialog={showOpenDialog:async()=>({canceled:true,filePaths:[]})};
export class Notification{static isSupported(){return false}}
export class Tray extends EventEmitter{setToolTip(){}setContextMenu(){}destroy(){}}
export const Menu={buildFromTemplate:template=>template};
export const nativeImage={createFromDataURL:()=>({isEmpty:()=>false,resize(){return this}})};
export const desktopCapturer={getSources:async()=>[]};
export const screen={getPrimaryDisplay:()=>({workAreaSize:{width:1600,height:1000},scaleFactor:1})};
export const clipboard={readText:()=>"",writeText(){}};
export const globalShortcut={register:()=>true,unregister(){}};
export const powerMonitor={on(){},off(){},isOnBatteryPower:()=>false,getSystemIdleState:()=>"active"};
`;
const UPDATER="module.exports={autoUpdater:{on(){},checkForUpdates:async()=>null}};\n";
const GUI_SERVER="export async function createGuiServer(){return new Promise(()=>{})}\n";
const LOGIN_SHELL="export async function hydrateLoginShellEnvironment(){return {}}\n";

function runMain(root,env){
  const file=(name,text)=>{const path=join(root,name);writeFileSync(path,text,"utf8");return pathToFileURL(path).href};
  const fakes={electron:file("electron.mjs",ELECTRON),updater:file("electron-updater.cjs",UPDATER),gui:file("gui-server.mjs",GUI_SERVER),loginShell:file("login-shell.mjs",LOGIN_SHELL)};
  const hooks=file("hooks.mjs",HOOKS);
  const base={PATH:process.env.PATH,PATHEXT:process.env.PATHEXT,SystemRoot:process.env.SystemRoot,WINDIR:process.env.WINDIR,TEMP:root,TMP:root,TMPDIR:root,HOME:root,USERPROFILE:root,
    APPDATA:join(root,"appdata"),LOCALAPPDATA:join(root,"localappdata"),TREBELL_DESKTOP_FAKES:JSON.stringify(fakes),TREBELL_FAKE_ELECTRON:"45.3.2"};
  return new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,["--import",hooks,MAIN],{cwd:root,env:{...base,...env},windowsHide:true,stdio:["ignore","pipe","pipe"]});
    let stdout="",stderr="";child.stdout.on("data",chunk=>{stdout+=chunk});child.stderr.on("data",chunk=>{stderr+=chunk});
    const timer=setTimeout(()=>{child.kill();reject(new Error("desktop/main.mjs did not finish within 30 s\n"+stderr))},30_000);
    child.once("error",error=>{clearTimeout(timer);reject(error)});
    child.once("exit",code=>{
      clearTimeout(timer);const line=stdout.split(/\r?\n/).find(item=>item.startsWith("RESULT "));
      if(!line)return reject(new Error(`desktop/main.mjs exited with code ${code} and printed no result\n${stdout}\n${stderr}`));
      resolve(JSON.parse(line.slice("RESULT ".length)));
    });
  });
}

test("desktop/main.mjs clears the GPU caches an earlier Electron left in its profile before the app is ready, and keeps the rest",async t=>{
  const root=tempRoot(t),home=join(root,"trebell"),userData=join(home,"desktop");seed(userData,{...CACHE_FILES,...KEPT_FILES,[GPU_CACHE_MARKER]:"38.8.6"});
  const result=await runMain(root,{TREBELL_HOME:home});
  assert.deepEqual(result,{at:"ready",userData,files:{...KEPT_FILES,[GPU_CACHE_MARKER]:"45.3.2"}});
});

test("an installed app's profile in the app data folder, used by a release from before this check, has its GPU caches cleared before the app is ready",async t=>{
  const root=tempRoot(t),userData=join(root,"appdata","Trebell Code");seed(userData,{...CACHE_FILES,...KEPT_FILES});
  const result=await runMain(root,{TREBELL_HOME:undefined});
  assert.deepEqual(result,{at:"ready",userData,files:{...KEPT_FILES,[GPU_CACHE_MARKER]:"45.3.2"}});
});

test("a second launch, which quits for the app already running, leaves the GPU caches that app has open alone",async t=>{
  const root=tempRoot(t),home=join(root,"trebell"),userData=join(home,"desktop"),files={...CACHE_FILES,...KEPT_FILES,[GPU_CACHE_MARKER]:"38.8.6"};seed(userData,files);
  const result=await runMain(root,{TREBELL_HOME:home,TREBELL_FAKE_SECOND_LAUNCH:"1"});
  assert.deepEqual(result,{at:"quit",userData,files});
});
