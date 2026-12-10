// What the desktop app's package takes in, worked out without building it: the production dependencies as electron-builder collects
// them from the installed packages, and the files package.json's build.files lists, each filtered by electron-builder's own rules
// (app-builder-lib 26: the app's files in fileMatcher.js, a dependency's files in util/NodeModuleCopyHelper.js), with electron-builder's
// own minimatch and the lists fileMatcher.js exports. The sizes are the files' own bytes, as app.asar and app.asar.unpacked hold them;
// Electron itself is not counted, and the package.json files electron-builder rewrites as it packs them (a few hundred bytes each)
// are counted as they are. tests/desktop-packaging.test.mjs holds the total to a recorded limit.
import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, join, relative, resolve } from "node:path";

const builderRequire=createRequire(createRequire(import.meta.url).resolve("app-builder-lib/package.json"));
const { Minimatch }=builderRequire("minimatch");
const { excludedNames, excludedExts }=builderRequire("./out/fileMatcher.js");

// What electron-builder leaves out of every dependency, from NodeModuleCopyHelper.js, which does not export them: these names anywhere
// in a package (its nested node_modules are packages of their own), these names at a package's top, and these extensions.
const MODULE_EXCLUDED_NAMES=new Set([".DS_Store","node_modules","CHANGELOG.md","ChangeLog","changelog.md","Changelog.md","Changelog","binding.gyp",".npmignore","node_gyp_bins",...excludedNames.split(",")]);
const MODULE_TOP_EXCLUDED_NAMES=new Set(["karma.conf.js",".coveralls.yml","README.md","readme.markdown","README","readme.md","Readme.md","Readme","readme","test","tests","__tests__","powered-test","example","examples",".bin"]);
const moduleExcludedExtensions=platform=>[".o",".obj",...excludedExts.split(",").map(extension=>"."+extension),".pdb",...(platform==="win32"?[]:[".dll",".exe"])];

const parse=pattern=>new Minimatch(pattern,{dot:true});
const hasMagic=pattern=>pattern.set.length>1||pattern.set[0].some(part=>typeof part!=="string");
// minimatch-all as electron-builder runs it: an inclusion is tried only while the path is not taken and an exclusion only while it is,
// so the last pattern that changes the answer decides; a folder is taken while it may still hold a file an inclusion takes.
function matchAll(patterns,path,isDirectory){
  let match=false;
  for(const pattern of patterns){if(match!==pattern.negate)continue;match=pattern.match(path,isDirectory&&!pattern.negate)}
  return match;
}

/**
 * Whether the package takes a path of the project (relative, with /), as electron-builder's matcher of the app's files decides from
 * build.files and its defaults: node_modules (packed as dependencies), the build resources and output folders, type declarations
 * and the other extensions and names it never packs.
 */
export function packagedPathFilter(pkg){
  const config=pkg.build||{},buildResources=config.directories?.buildResources||"build",output=config.directories?.output||"dist";
  const patterns=(config.files||[]).filter(entry=>typeof entry==="string").map(entry=>entry.replace(/\\/g,"/").replace(/^\.\//,""));
  if(!patterns.includes("package.json"))patterns.push("package.json");
  const first=[];
  const nodeModules=patterns.findIndex(pattern=>!pattern.startsWith("!")&&(pattern.includes("/node_modules")||pattern.includes("node_modules/")));
  if(nodeModules!==-1)patterns.splice(nodeModules,0,"!**/node_modules/**");else first.push("!**/node_modules/**");
  first.push(`!${buildResources}{,/**/*}`,`!${output}{,/**/*}`);
  let insertAt=0;for(let index=patterns.length-1;index>=0;index--)if(patterns[index].startsWith("**/")){insertAt=index+1;break}
  patterns.splice(insertAt,0,...first);
  patterns.push(`!**/*.{${excludedExts},pdb}`,"!**/._*","!**/electron-builder.{yaml,yml,json,json5,toml,ts}",`!**/{${excludedNames}}`,"!.yarn{,/**/*}","!.editorconfig","!.yarnrc.yml");
  const parsed=patterns.flatMap(pattern=>{const glob=parse(pattern);return !pattern.includes(".")&&!hasMagic(glob)?[glob,parse(`${pattern}/**/*`)]:[glob]});
  return (path,isDirectory=false)=>{
    if(path==="node_modules")return false;
    return matchAll(parsed,path.endsWith("/node_modules")?path+"/":path,isDirectory);
  };
}

// A dependency's files, less what electron-builder leaves out of every dependency and what the files list's exclusions name, matched
// as node_modules/<package>/<file> as electron-builder matches them.
function dependencyFiles(dir,path,{excluded,extensions},top=true){
  let bytes=0,files=0;
  for(const entry of readdirSync(dir,{withFileTypes:true})){
    const name=entry.name;
    if(MODULE_EXCLUDED_NAMES.has(name)||name.startsWith("._")||extensions.some(extension=>name.endsWith(extension)))continue;
    if(top&&MODULE_TOP_EXCLUDED_NAMES.has(name))continue;
    if(dir.endsWith("build")){if(name==="gyp-mac-tool"||name==="Makefile"||name.endsWith(".mk")||name.endsWith(".gypi")||name.endsWith(".Makefile"))continue}
    else if(dir.endsWith("Release")&&(name===".deps"||name==="obj.target"))continue;
    const child=`${path}/${name}`;
    if(excluded(child))continue;
    const stat=lstatSync(join(dir,name));
    if(stat.isDirectory()){const inner=dependencyFiles(join(dir,name),child,{excluded,extensions},false);bytes+=inner.bytes;files+=inner.files}
    else if(stat.isFile()){bytes+=stat.size;files++}
  }
  return {bytes,files};
}

// The folder Node finds a package in from the folder of the package that names it: that folder's node_modules, then each enclosing
// folder's, up to the project's.
function findPackage(from,name,root){
  for(let dir=from;;dir=dirname(dir)){
    if(basename(dir)!=="node_modules"&&existsSync(join(dir,"node_modules",name,"package.json")))return join(dir,"node_modules",name);
    if(dir===root||dirname(dir)===dir)return null;
  }
}

// The production dependencies as electron-builder collects them: the project's dependencies and optional dependencies, then each one's,
// never a peer or development dependency, each found as Node finds it from the package that names it. A package, a name at a version,
// is taken once however many copies are installed, as electron-builder packs one copy of it; an optional one that is not installed
// (another platform's build) is left out, and a dependency that is not installed is named in missing.
function productionPackages(project,pkg){
  const root=resolve(project),taken=new Map(),missing=[];
  const visit=(dir,own)=>{
    for(const [field,optional] of [["dependencies",false],["optionalDependencies",true]])for(const name of Object.keys(own[field]||{})){
      const found=findPackage(dir,name,root);
      if(!found){if(!optional)missing.push(`${name} (for ${relative(root,dir).replace(/\\/g,"/")||"the project"})`);continue}
      const manifest=JSON.parse(readFileSync(join(found,"package.json"),"utf8")),key=`${name}@${manifest.version}`;
      if(taken.has(key))continue;
      taken.set(key,{name,version:String(manifest.version||""),dir:found});
      visit(found,manifest);
    }
  };
  visit(root,pkg);
  return {packages:[...taken.values()],missing:missing.sort()};
}

/**
 * The bytes the package takes in from the project at root. builds maps a listed build folder (ui/dist, ui-next/dist) to a fresh build
 * of it, which is measured in its place, so the measure does not depend on what an earlier build left in the checkout. platform is
 * the one the package is built for: electron-builder keeps .dll and .exe files of dependencies only for Windows.
 */
export function desktopPackedSize({root,builds={},platform=process.platform}){
  const pkg=JSON.parse(readFileSync(join(root,"package.json"),"utf8"));
  // Each package's files as electron-builder places it, at node_modules/<name>, where the files list's exclusions are matched.
  const exclusions=(pkg.build?.files||[]).filter(entry=>typeof entry==="string"&&entry.startsWith("!")).map(entry=>parse(entry.slice(1)));
  const options={excluded:path=>exclusions.some(glob=>glob.match(path)),extensions:moduleExcludedExtensions(platform)};
  const {packages,missing}=productionPackages(root,pkg);
  const dependencies={bytes:0,files:0,packages:packages.length,missing,largest:[]};
  for(const {name,version,dir} of packages){
    const path=`node_modules/${name}`,size=options.excluded(path)?{bytes:0,files:0}:dependencyFiles(dir,path,options);
    dependencies.bytes+=size.bytes;dependencies.files+=size.files;dependencies.largest.push([`${name}@${version}`,size.bytes]);
  }
  dependencies.largest.sort((a,b)=>b[1]-a[1]);
  // The listed files, each counted under the first entry of build.files that takes it.
  const packs=packagedPathFilter(pkg),entries=(pkg.build?.files||[]).filter(entry=>typeof entry==="string"&&!entry.startsWith("!")).map(entry=>[entry,parse(entry)]);
  const listed={bytes:0,files:0,byEntry:{}};
  const count=(path,size)=>{
    const entry=entries.find(([,glob])=>glob.match(path))?.[0]??path;
    const total=listed.byEntry[entry]??={bytes:0,files:0};
    total.bytes+=size;total.files++;listed.bytes+=size;listed.files++;
  };
  const walk=(dir,path)=>{
    for(const entry of readdirSync(dir,{withFileTypes:true})){
      const child=path?`${path}/${entry.name}`:entry.name;
      if(Object.hasOwn(builds,child))continue;
      const stat=lstatSync(join(dir,entry.name));
      if(stat.isDirectory()){if(packs(child,true))walk(join(dir,entry.name),child)}
      else if(stat.isFile()&&packs(child))count(child,stat.size);
    }
  };
  walk(root,"");
  for(const [path,dir] of Object.entries(builds))if(packs(path,true))walk(dir,path);
  return {bytes:dependencies.bytes+listed.bytes,dependencies,listed};
}
