// A Vite plugin that writes, when a UI is built, the notices of every third-party package bundled into the build: each package's name,
// version, declared license and license text, in third-party-notices.json beside the build's index.html. The libraries only the new UI
// (ui-next) uses are development dependencies, which the desktop package does not carry in node_modules, where the Licenses page reads
// the installed packages' notices; the page lists the new UI's packages from this file beside them (src/license-service.mjs).
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { NEW_UI_NOTICES, packageFacts, packageNotice } from "../src/license-service.mjs";

// A module or file of a package lies under node_modules: its package's folder is the one under the last node_modules of its path, so a
// package nested in another's node_modules is told apart from the one it sits in.
const PACKAGE_FOLDER=/^(.*\/node_modules\/(?:@[^/]+\/)?[^/]+)\//;
// Modules Vite writes into a build itself, under ids of their own: its module preload and dynamic import helpers (\0vite/...) and the
// CommonJS interop helpers of the CommonJS plugin it carries. Their code is Vite's, under Vite's license, whose file also holds the
// licenses of the code Vite carries.
const isViteModule=id=>id.startsWith("\0vite/")||id==="\0commonjsHelpers.js";

/**
 * The package folder a module of the bundle comes from: a path under node_modules, Vite's own folder for its helpers, null for the
 * project's own code, and undefined for a module of a plugin that names no file, which the notices cannot place.
 */
function packageFolder(id,{root,viteFolder}){
  const path=id.replace(/^\0/,"").replace(/\?.*$/s,"").replace(/\\/g,"/");
  const folder=PACKAGE_FOLDER.exec(path)?.[1];
  if(folder)return folder;
  if(isViteModule(id))return viteFolder();
  if(id.startsWith("\0"))return undefined;
  return null;
}

/**
 * The folders of the packages a bundle (as a plugin's generateBundle gets it) holds code, styles or files of, and the ids of modules it
 * cannot place in a package. root is the build's (Vite's config.root), which an emitted file's source names are relative to.
 */
export function bundledPackageFolders(bundle,{root}){
  // Vite's folder as the build's root finds it, or else as this file finds it.
  let vite=null;
  const viteFolder=()=>vite??=dirname((()=>{try{return createRequire(join(root,"package.json")).resolve("vite/package.json")}catch{return createRequire(import.meta.url).resolve("vite/package.json")}})()).replace(/\\/g,"/");
  const folders=new Set(),unplaced=new Set();
  const place=id=>{const folder=packageFolder(id,{root,viteFolder});if(folder===undefined)unplaced.add(id.replace(/^\0/,"\\0"));else if(folder)folders.add(folder)};
  for(const output of Object.values(bundle)){
    // A chunk's modules are its code; an emitted file (a stylesheet, a font, an image) names the files it was made from.
    if(output.type==="chunk")for(const id of Object.keys(output.modules))place(id);
    else for(const name of output.originalFileNames||[])place(resolve(root,name).replace(/\\/g,"/"));
  }
  return {folders:[...folders].sort(),unplaced:[...unplaced].sort()};
}

export function bundledNotices({fileName=NEW_UI_NOTICES}={}){
  let root=process.cwd();
  return {
    name:"trebell-bundled-notices",
    apply:"build",
    // After Vite's own plugins, so the bundle it reads holds every chunk and every file the build writes.
    enforce:"post",
    configResolved(config){root=config.root},
    async generateBundle(_options,bundle){
      const {folders,unplaced}=bundledPackageFolders(bundle,{root});
      if(unplaced.length)this.error(`The build holds modules that come from no package the notices can name: ${unplaced.join(", ")}. Make scripts/bundled-notices.mjs place them, so their license is listed.`);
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
