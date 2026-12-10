import { readdir, readFile } from "node:fs/promises";
import { basename, join, relative, resolve, sep } from "node:path";
import { packageRoot } from "./paths.mjs";

const NOTICE_FILES=["LICENSE","LICENSE.md","LICENSE.txt","LICENCE","LICENCE.md","COPYING","NOTICE","NOTICE.md"];
// A package whose npm release has no notice file of its own shows its source repository's, which Trebell ships unchanged in
// third-party-licenses/<package name>/ (THIRD_PARTY_NOTICES.md says from which release).
const SHIPPED_NOTICES=join(packageRoot,"third-party-licenses");
// The new UI's build (ui-next/dist) holds the notices of the packages bundled into it, written by scripts/bundled-notices.mjs when it is
// built. The libraries only the new UI uses are development dependencies, which the desktop package does not carry in node_modules, so
// the list takes the new UI's packages from that file and marks them as the new UI's, beside the installed packages.
export const NEW_UI_NOTICES="third-party-notices.json";
const NEW_UI_COMPONENT="Bundled in the new UI";
const NEW_UI_ID="new-ui:";
const DEFAULT_NEXT_DIST=join(packageRoot,"ui-next","dist");
let cache=null;

function safeInside(root,path){const rel=relative(resolve(root),resolve(path));return rel===""||(!rel.startsWith(".."+sep)&&rel!==".."&&!rel.startsWith("../")&&!rel.startsWith("..\\"))}
async function readJson(path){try{return JSON.parse(await readFile(path,"utf8"))}catch{return null}}
async function noticeText(dir){
  const parts=[];
  for(const name of NOTICE_FILES){
    try{const text=await readFile(join(dir,name),"utf8");if(text.trim())parts.push(`${name}\n${"=".repeat(name.length)}\n${text.trim()}`)}catch{}
  }
  return parts.join("\n\n");
}
/** What a package's package.json says of it, as the list shows it: its name, version, declared license and homepage. */
export function packageFacts(pkg){
  return {name:String(pkg.name),version:String(pkg.version||""),license:typeof pkg.license==="string"?pkg.license:(pkg.license?.type||"Unknown"),homepage:pkg.homepage||pkg.repository?.url||null};
}
/** The notice text of the package in dir: its own notice files, or else the one Trebell ships from its source repository; null when it has neither. */
export async function packageNotice(dir,name){
  const text=await noticeText(dir);if(text)return text;
  const shipped=join(SHIPPED_NOTICES,name),fromRepository=safeInside(SHIPPED_NOTICES,shipped)?await noticeText(shipped):"";
  return fromRepository?`This package's npm release has no LICENSE or NOTICE file; this notice is from its source repository and ships with Trebell Code.\n\n${fromRepository}`:null;
}
function componentFor(name,rootPackage){
  if(rootPackage.dependencies?.[name])return "Runtime dependency";
  if(rootPackage.optionalDependencies?.[name])return "Optional runtime dependency";
  if(rootPackage.devDependencies?.[name])return "Development dependency";
  return "Transitive dependency";
}
async function collectPackage(dir,rootPackage,records,seen){
  const pkg=await readJson(join(dir,"package.json"));if(!pkg?.name)return;
  const facts=packageFacts(pkg),key=`${facts.name}@${facts.version}`;if(!seen.has(key)){
    seen.add(key);records.push({id:key,name:facts.name,version:facts.version,license:facts.license,component:componentFor(pkg.name,rootPackage),directory:dir,homepage:facts.homepage});
  }
  const nested=join(dir,"node_modules");try{await scanNodeModules(nested,rootPackage,records,seen)}catch{}
}
async function scanNodeModules(dir,rootPackage,records,seen){
  const entries=await readdir(dir,{withFileTypes:true});
  for(const entry of entries){
    if(!entry.isDirectory()||entry.name.startsWith("."))continue;
    if(entry.name.startsWith("@")){
      let scoped=[];try{scoped=await readdir(join(dir,entry.name),{withFileTypes:true})}catch{}
      for(const child of scoped)if(child.isDirectory())await collectPackage(join(dir,entry.name,child.name),rootPackage,records,seen);
    }else await collectPackage(join(dir,entry.name),rootPackage,records,seen);
  }
}
async function build(){
  const rootPackage=await readJson(join(packageRoot,"package.json"))||{};const records=[],seen=new Set();
  try{await scanNodeModules(join(packageRoot,"node_modules"),rootPackage,records,seen)}catch{}
  records.sort((a,b)=>a.name.localeCompare(b.name)||a.version.localeCompare(b.version));
  return {records,rootPackage};
}
async function inventory(){if(!cache)cache=await build();return cache}
// The new UI's entries, read from its build each time, so a build made while the server runs is listed. An entry the file does not
// hold whole (a name, a version, a license and its text) is left out, and a missing or unreadable file gives none.
async function newUiRecords(nextDist){
  const notices=await readJson(join(nextDist,NEW_UI_NOTICES)),records=[],seen=new Set();
  for(const entry of Array.isArray(notices?.packages)?notices.packages:[]){
    if(!entry||typeof entry!=="object")continue;
    const {name,version,license,homepage,text}=entry;
    if(typeof name!=="string"||!name||typeof version!=="string"||typeof license!=="string"||typeof text!=="string"||!text.trim())continue;
    const id=`${NEW_UI_ID}${name}@${version}`;if(seen.has(id))continue;seen.add(id);
    records.push({id,name,version,license,component:NEW_UI_COMPONENT,homepage:typeof homepage==="string"&&homepage?homepage:null,text});
  }
  return records;
}
async function allRecords(nextDist){
  const {records}=await inventory();
  return [...records,...await newUiRecords(nextDist)].sort((a,b)=>a.name.localeCompare(b.name)||a.version.localeCompare(b.version));
}

export async function listLicenses({query="",nextDist=DEFAULT_NEXT_DIST}={}){
  const records=await allRecords(nextDist);const terms=String(query||"").trim().toLowerCase().split(/\s+/).filter(Boolean);
  const items=(terms.length?records.filter(item=>{const haystack=`${item.name} ${item.version} ${item.license} ${item.component}`.toLowerCase();return terms.every(term=>haystack.includes(term))}):records).map(({directory,text,...item})=>item);
  return {items,total:records.length,filtered:items.length};
}

export async function licenseDetail(id,{nextDist=DEFAULT_NEXT_DIST}={}){
  if(String(id).startsWith(NEW_UI_ID)){
    const item=(await newUiRecords(nextDist)).find(record=>record.id===id);if(!item)throw new Error("License entry was not found");
    return item;
  }
  const {records}=await inventory();const item=records.find(record=>record.id===id);if(!item)throw new Error("License entry was not found");
  if(!safeInside(packageRoot,item.directory))throw new Error("License path is outside the Trebell package");
  const text=await packageNotice(item.directory,item.name);
  const {directory,...publicItem}=item;
  return {...publicItem,text:text||`Declared license: ${item.license}\n\nThis package did not ship a separate LICENSE or NOTICE file in the installed application.`};
}

export function resetLicenseCache(){cache=null}
