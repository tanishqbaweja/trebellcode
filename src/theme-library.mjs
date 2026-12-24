import { createHash } from "node:crypto";
import { Archive } from "./document-zip.mjs";
import { parseThemeJson, readTheme } from "./theme-reading.mjs";

// Themes others made, from Open VSX, a public library of free extensions for editors (docs/ui-spec/09-settings.md SETTINGS-LIBRARY-01, S3-15).
// It is asked only while a person searches it. Of a package nothing is run and nothing kept but the colours of its themes.

const LIBRARY="https://open-vsx.org",PAGE=24;
export const LIBRARY_LIMITS=Object.freeze({packageBytes:20*1024*1024,themes:30});
const ID=/^([\w-]{1,100})\.([\w-]{1,200})$/;
/** Why the library gave nothing: away (no answer), gone (it has no such package), too-large, too-many, no-colours or damaged. */
export class LibraryFailed extends Error{constructor(code,message){super(message);this.code=code}}

async function ask(fetchImpl,url,{timeoutMs=15_000,bytes=2*1024*1024}={}){
  let response;try{response=await fetchImpl(url,{headers:{accept:"*/*"},signal:AbortSignal.timeout(timeoutMs)})}catch(error){throw new LibraryFailed("away",error?.name==="TimeoutError"?"The library did not answer in time.":String(error?.cause?.message||error?.message||error))}
  if(response.status===404)throw new LibraryFailed("gone","The library has no such theme.");
  if(!response.ok)throw new LibraryFailed("away",`The library answered with ${response.status}.`);
  if(Number(response.headers?.get?.("content-length"))>bytes)throw new LibraryFailed("too-large","The package is too large.");
  // A length that is not given, or not true, is counted as it comes.
  const pieces=[];let size=0;
  for await(const piece of response.body??[]){size+=piece.length;if(size>bytes)throw new LibraryFailed("too-large","The package is too large.");pieces.push(piece)}
  return Buffer.concat(pieces);
}
const json=async(fetchImpl,url,options)=>{const text=(await ask(fetchImpl,url,options)).toString("utf8");try{return JSON.parse(text)}catch{throw new LibraryFailed("away","The library's answer could not be read.")}};
const address=(id,rest="")=>{const [,maker,name]=ID.exec(id)??[];if(!maker)throw new LibraryFailed("gone","The library has no such theme.");return `${LIBRARY}/api/${maker}/${name}${rest}`};
const licenceOf=manifest=>typeof manifest?.license==="string"&&manifest.license.trim()?manifest.license.trim().slice(0,80):null;
const themesOf=manifest=>(Array.isArray(manifest?.contributes?.themes)?manifest.contributes.themes:[]).filter(entry=>typeof entry?.path==="string");

// What a version's own package.json says, kept while the server runs: a version never changes.
const manifests=new Map();
async function manifestOf(fetchImpl,id,version){
  const key=id+"@"+version;if(manifests.has(key))return manifests.get(key);
  const read=(async()=>parseThemeJson((await ask(fetchImpl,address(id,`/${encodeURIComponent(version)}/file/package.json`),{timeoutMs:8_000})).toString("utf8")))().catch(()=>null);
  manifests.set(key,read);if(manifests.size>500)manifests.delete(manifests.keys().next().value);
  const manifest=await read;if(!manifest)manifests.delete(key);
  return manifest;
}

/**
 * One page of the library: the most downloaded with no words, else the best matches. The library counts sets of icons as themes too, which its
 * search does not tell apart: each entry's package.json does, and names the licence. next: where the page after it begins, or null.
 */
export async function searchThemes({query="",from=0,fetchImpl=globalThis.fetch}={}){
  const words=String(query).trim().slice(0,200),themes=[];let at=Math.max(0,Math.trunc(Number(from))||0),total=0;
  // A page that lost many sets of icons is filled from the next of the library's, three at most.
  for(let read=0;read<3&&themes.length<PAGE;read++){
    const search=new URLSearchParams({category:"Themes",size:String(PAGE),offset:String(at),sortBy:words?"relevance":"downloadCount",sortOrder:"desc",...(words?{query:words}:{})});
    const answer=await json(fetchImpl,`${LIBRARY}/api/-/search?${search}`),found=Array.isArray(answer?.extensions)?answer.extensions:[];total=Number(answer?.totalSize)||0;
    const pages=await Promise.all(found.map(async item=>{
      const id=`${item.namespace}.${item.name}`,version=String(item.version??"");if(!ID.test(id)||!version)return null;
      const manifest=await manifestOf(fetchImpl,id,version);if(manifest&&!themesOf(manifest).length)return null;
      return {id,name:String(item.displayName||item.name).slice(0,120),by:String(item.namespace),about:String(item.description??"").trim().slice(0,300),downloads:Number(item.downloadCount)||0,licence:licenceOf(manifest),version};
    }));
    themes.push(...pages.filter(Boolean));at+=found.length;
    if(!found.length||at>=total){at=null;break}
  }
  return {themes,total,next:at};
}

/** The colour themes of one package, in the shape of customThemes with where they came from. */
export async function fetchThemes({id,fetchImpl=globalThis.fetch}={}){
  const entry=await json(fetchImpl,address(String(id))),version=String(entry?.version??""),files=entry?.files??{};
  if(!String(files.download??"").startsWith(LIBRARY+"/"))throw new LibraryFailed("gone","The library has no such theme.");
  const [packed,sum]=await Promise.all([ask(fetchImpl,files.download,{timeoutMs:120_000,bytes:LIBRARY_LIMITS.packageBytes}),String(files.sha256??"").startsWith(LIBRARY+"/")?ask(fetchImpl,files.sha256).then(text=>text.toString("utf8").trim().slice(0,64).toLowerCase()):null]);
  if(sum&&createHash("sha256").update(packed).digest("hex")!==sum)throw new LibraryFailed("damaged","The package is not the one the library lists.");
  try{
    const archive=new Archive(packed),manifest=parseThemeJson(archive.read("extension/package.json")?.toString("utf8")),listed=themesOf(manifest);
    if(listed.length>LIBRARY_LIMITS.themes)throw new LibraryFailed("too-many",`The package holds more than ${LIBRARY_LIMITS.themes} themes.`);
    const from={library:"open-vsx",id:String(id),version,licence:licenceOf(manifest)},themes=[];
    for(const [at,{label,path,uiTheme}] of listed.entries()){
      const name=String(label??"").startsWith("%")||!label?`${manifest.displayName||manifest.name||id} ${at+1}`:String(label),text=archive.read("extension/"+path.replace(/^\.?\//,""));
      if(!text)continue;
      try{
        const {theme,partial}=readTheme(text.toString("utf8"),{id:`${id}.${at+1}`,name});
        // The list says what a theme was made for, whatever its file leaves out.
        themes.push({...theme,name:name.slice(0,80),...(uiTheme?{appearance:uiTheme==="vs"||uiTheme==="hc-light"?"light":"dark"}:{}),from,...(partial?{partial:true}:{})});
      }catch{/* One file that is no theme leaves the others. */}
    }
    if(!themes.length)throw new LibraryFailed("no-colours","The package holds no colour theme.");
    return {themes};
  }catch(error){throw error instanceof LibraryFailed?error:new LibraryFailed("damaged","The package could not be read.")}
}
