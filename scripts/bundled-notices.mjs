// A Vite plugin that writes, when a UI is built, the notices of every third-party package bundled into the build: each package's name,
// version, declared license and license text, in third-party-notices.json beside the build's index.html. The libraries only the new UI
// (ui-next) uses are development dependencies, which the desktop package does not carry in node_modules, where the Licenses page reads
// the installed packages' notices; the page lists the new UI's packages from this file beside them (src/license-service.mjs).
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { isCSSRequest } from "vite";
import { NEW_UI_NOTICES, packageFacts, packageNotice } from "../src/license-service.mjs";

// A module or file of a package lies under node_modules: its package's folder is the one under the last node_modules of its path, so a
// package nested in another's node_modules is told apart from the one it sits in.
const PACKAGE_FOLDER=/^(.*\/node_modules\/(?:@[^/]+\/)?[^/]+)\//;
// Modules Vite writes into a build itself, under ids of their own: its module preload and dynamic import helpers (\0vite/...) and the
// CommonJS interop helpers of the CommonJS plugin it carries. Their code is Vite's, under Vite's license, whose file also holds the
// licenses of the code Vite carries.
const isViteModule=id=>id.startsWith("\0vite/")||id==="\0commonjsHelpers.js";
// A module's id or a file the build read, as the file's absolute path: Vite names an emitted file's sources relative to the build's root,
// and Rollup reports them under those names among the files the build read.
const filePath=(id,root)=>resolve(root,id.replace(/^\0/,"").replace(/\?.*$/s,"")).replace(/\\/g,"/");
// The modules of a chunk whose code or styles the output holds. Rollup lists in a chunk every module it put there, also one of which it
// rendered no code (renderedLength 0), such as a module that only re-exports another's code in a build that does not tree-shake, and
// the output holds nothing of such a module. A stylesheet's module is rendered as no code too, but Vite writes its styles into the
// stylesheet of the chunk that lists it, so it is kept whatever its length.
const heldModules=modules=>Object.entries(modules).filter(([id,module])=>module.renderedLength>0||isCSSRequest(id)).map(([id])=>id);

/**
 * The package folder a module of the bundle comes from: a path under node_modules, Vite's own folder for its helpers, null for the
 * project's own code, and undefined for a module of a plugin that names no file, which the notices cannot place.
 */
function packageFolder(id,{viteFolder}){
  const path=id.replace(/^\0/,"").replace(/\?.*$/s,"").replace(/\\/g,"/");
  const folder=PACKAGE_FOLDER.exec(path)?.[1];
  if(folder)return folder;
  if(isViteModule(id))return viteFolder();
  if(id.startsWith("\0"))return undefined;
  return null;
}

/**
 * What a build's output holds, read as a plugin's generateBundle sees the build: the folders of the packages it holds code, styles or
 * files of, the ids of modules it cannot place in a package, the files it writes that name no source the notices can follow, and the
 * script modules it read, which a worker's part keeps for the app's build.
 * - bundle is the bundle generateBundle gets, and root the build's (Vite's config.root).
 * - watchFiles and moduleIds are this.getWatchFiles() and this.getModuleIds() there: the files the build read and its modules. A file
 *   the build read that is no script module is placed too: Vite's CSS step writes the stylesheets a stylesheet @imports and the files
 *   its url()s name into the build's stylesheets, and reports them only as files the build read. A script module is not placed from
 *   there: it is a module of a chunk, placed as such, or one the bundle left out, whose code the output does not hold.
 * - rendered are the ids of the modules of every chunk the build rendered whose code or styles the chunk holds, as the plugin's
 *   renderChunk saw them. Vite folds a chunk of styles alone into the chunks that load it, which then list its stylesheet, and drops the
 *   chunk from the bundle in its own generateBundle (vite:css-post), which runs before a post plugin's, so the bundle no longer holds the
 *   modules whose styles that stylesheet holds. They are placed from here, as the modules of a chunk the bundle holds are, so one that
 *   names no package fails the build all the same.
 * - workers are what the builds of the app's web workers hold, as workerNotices keeps them.
 */
export function bundledPackageFolders(bundle,{root,watchFiles=[],moduleIds=[],rendered=[],workers=[]}){
  // Vite's folder as the build's root finds it, or else as this file finds it.
  let vite=null;
  const viteFolder=()=>vite??=dirname((()=>{try{return createRequire(join(root,"package.json")).resolve("vite/package.json")}catch{return createRequire(import.meta.url).resolve("vite/package.json")}})()).replace(/\\/g,"/");
  const folders=new Set(workers.flatMap(worker=>worker.folders)),unplaced=new Set(),unnamed=[];
  const place=id=>{const folder=packageFolder(id,{viteFolder});if(folder===undefined)unplaced.add(id.replace(/^\0/,"\\0"));else if(folder)folders.add(folder)};
  // A web worker's files, which Vite builds apart and writes into this build, each chunk's source map, whose sources are the chunk's
  // modules, and each stylesheet a chunk lists, which holds the styles of modules the build rendered, name no source of their own.
  const followed=new Set(workers.flatMap(worker=>worker.files));
  for(const output of Object.values(bundle)){
    // A chunk's modules are its code, those of which it holds code or styles; an emitted file (a stylesheet, a font, an image) names the
    // files it was made from.
    if(output.type==="chunk"){
      for(const id of heldModules(output.modules))place(id);
      if(output.sourcemapFileName)followed.add(output.sourcemapFileName);
      // Vite writes the styles of a chunk's modules into a stylesheet that names the chunk's facade module as its source, and a chunk
      // that is no one entry's own has no facade: a chunk that several entries share, or a dynamic entry's chunk that also exports to
      // the chunks it loads. The chunk lists that stylesheet (viteMetadata.importedCss), whose styles come from the modules placed
      // here, and the stylesheet of each chunk of styles alone that Vite folded into it, whose modules are placed with the rendered ones
      // below, as the bundle no longer holds that chunk.
      for(const name of output.viteMetadata?.importedCss??[])followed.add(name);
    }else if(output.originalFileNames?.length)for(const name of output.originalFileNames)place(filePath(name,root));
    else unnamed.push(output.fileName);
  }
  for(const id of rendered)place(id);
  const scripts=new Set([...moduleIds.filter(id=>!isCSSRequest(id)).map(id=>filePath(id,root)),...workers.flatMap(worker=>worker.scripts)]);
  for(const file of watchFiles){const path=filePath(file,root);if(!scripts.has(path))place(path)}
  return {folders:[...folders].sort(),unplaced:[...unplaced].sort(),unnamed:unnamed.filter(name=>!followed.has(name)).sort(),scripts:[...scripts]};
}

/**
 * Reads the build a plugin's generateBundle sees (context is its this), with the modules of the chunks it rendered and the web workers
 * it builds, and fails the build for a module the notices cannot place in a package or a file whose sources they cannot follow, so no
 * package's license is left out unseen. A worker's build is taken when the build read the worker's source file: Vite reports each
 * worker's files to the build that starts it, so a worker whose files it did not report leaves the worker's own files unfollowed, which
 * fails the build.
 */
function readBuild(context,bundle,{root,workerBuilds,rendered}){
  const watchFiles=context.getWatchFiles(),read=new Set(watchFiles.map(file=>filePath(file,root)));
  const entries=new Set(Object.values(bundle).filter(output=>output.type==="chunk"&&output.facadeModuleId).map(output=>filePath(output.facadeModuleId,root)));
  const workers=[...workerBuilds].filter(([entry])=>read.has(entry)&&!entries.has(entry)).map(([,worker])=>worker);
  const found=bundledPackageFolders(bundle,{root,watchFiles,moduleIds:[...context.getModuleIds()],rendered,workers});
  if(found.unplaced.length)context.error(`The build holds modules that come from no package the notices can name: ${found.unplaced.join(", ")}. Make scripts/bundled-notices.mjs place them, so their license is listed.`);
  if(found.unnamed.length)context.error(`The build writes files that name no source the notices can follow: ${found.unnamed.join(", ")}. Make scripts/bundled-notices.mjs account for them, so the licenses of the packages they hold are listed.`);
  return {...found,entries,workers};
}

/**
 * The plugin as it runs in the build of one web worker: Vite builds each worker apart, with the plugins of its worker.plugins, and
 * writes the worker's files into the app's build as files that name no source. This part reads the worker's bundle as the app's is read
 * and keeps what it holds by the worker's source file (workerBuilds, shared with the app's part), with the names of the files it writes
 * and its script modules, which the app's build read too but whose code it does not hold.
 */
function workerNotices(workerBuilds){
  let root=process.cwd(),rendered=new Set();
  return {
    name:"trebell-bundled-notices-worker",
    enforce:"post",
    configResolved(config){root=config.root},
    // The modules of each chunk the worker's build renders, kept as the app's part keeps them.
    renderStart(){rendered=new Set()},
    renderChunk(_code,chunk){for(const id of heldModules(chunk.modules))rendered.add(id);return null},
    generateBundle(_options,bundle){
      const {folders,scripts,entries,workers}=readBuild(this,bundle,{root,workerBuilds,rendered:[...rendered]});
      const record={folders,scripts,files:[...Object.keys(bundle),...workers.flatMap(worker=>worker.files)]};
      for(const entry of entries)workerBuilds.set(entry,record);
    },
  };
}

export function bundledNotices({fileName=NEW_UI_NOTICES}={}){
  let root=process.cwd(),rendered=new Set();
  const workerBuilds=new Map();
  return {
    name:"trebell-bundled-notices",
    apply:"build",
    // After Vite's own plugins, so the bundle it reads holds every chunk and every file the build writes.
    enforce:"post",
    // Vite adds these plugins to each web worker's build: a worker's code is bundled by a build of its own, which the app's plugins do
    // not see.
    config:()=>({worker:{plugins:()=>[workerNotices(workerBuilds)]}}),
    configResolved(config){root=config.root},
    // The modules of each chunk as the build renders it, those of which it holds code or styles, which generateBundle places: Vite drops
    // a chunk of styles alone from the bundle before then. They are kept for one output at a time, as Vite writes a build's outputs one
    // after another.
    renderStart(){rendered=new Set()},
    renderChunk(_code,chunk){for(const id of heldModules(chunk.modules))rendered.add(id);return null},
    async generateBundle(_options,bundle){
      const {folders}=readBuild(this,bundle,{root,workerBuilds,rendered:[...rendered]});
      const packages=new Map(),silent=[];
      for(const folder of folders){
        const facts=packageFacts(JSON.parse(readFileSync(join(folder,"package.json"),"utf8"))),key=`${facts.name}@${facts.version}`;
        if(packages.has(key))continue;
        const text=await packageNotice(folder,facts.name);
        if(text===null)silent.push(key);
        else packages.set(key,{...facts,text});
      }
      if(silent.length)this.error(`The build bundles packages that have no license text: ${silent.join(", ")}. Ship each one's notice from its source repository in third-party-licenses/<package name>/, as THIRD_PARTY_NOTICES.md says.`);
      const sorted=[...packages.values()].sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:a.version<b.version?-1:a.version>b.version?1:0);
      this.emitFile({type:"asset",fileName,source:JSON.stringify({packages:sorted},null,2)+"\n"});
    },
  };
}
