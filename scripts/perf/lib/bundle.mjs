// Builds a UI with a Vite config, the classic UI's (ui/vite.config.mjs) unless another is named (the new UI's is
// ui-next/vite.config.ts), plus source maps, for profile attribution, into the run directory, and reports the bundle: what
// index.html loads before the app can run (entry script, its static imports and CSS), found under the build's base (/ for the
// classic, /next/ for the new UI), each chunk's raw, gzip and brotli bytes, the largest modules in the initial chunks, and the
// lazy chunks.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync, brotliCompressSync, constants } from "node:zlib";

export async function buildUi({repoRoot,outDir,configFile=join(repoRoot,"ui","vite.config.mjs")}){
  const { build }=await import("vite");
  const modules={};let base="/";
  const started=performance.now();
  await build({
    configFile,logLevel:"warn",
    build:{outDir,emptyOutDir:true,sourcemap:true},
    plugins:[{name:"perf-chunk-modules",configResolved(config){base=config.base},generateBundle(_options,bundle){
      for(const [file,chunk] of Object.entries(bundle)){
        if(chunk.type!=="chunk")continue;
        modules[file]={isEntry:chunk.isEntry,isDynamicEntry:chunk.isDynamicEntry,imports:chunk.imports,dynamicImports:chunk.dynamicImports,
          modules:Object.entries(chunk.modules).map(([id,info])=>({id:id.replace(/\\/g,"/").replace(/^.*?(node_modules\/|ui(?:-next)?\/src\/)/,"$1"),bytes:info.renderedLength})).sort((a,b)=>b.bytes-a.bytes)};
      }
    }}],
  });
  return {buildMs:Math.round(performance.now()-started),modules,base};
}

const sizes=buffer=>({raw:buffer.length,gzip:gzipSync(buffer,{level:9}).length,brotli:brotliCompressSync(buffer,{params:{[constants.BROTLI_PARAM_QUALITY]:11}}).length});
const kb=value=>Number((value/1024).toFixed(1));

// base is the build's (buildUi gives it): index.html names the files it loads first under it, as <base>assets/<file>.
export function bundleReport({outDir,modules,base="/"}){
  const assets=join(outDir,"assets"),files=readdirSync(assets).filter(name=>!name.endsWith(".map"));
  const html=readFileSync(join(outDir,"index.html"),"utf8");
  const under=(base+"assets/").replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const referenced=[...html.matchAll(new RegExp(`(?:src|href)="${under}([^"]+)"`,"g"))].map(match=>match[1]);
  // The initial set: what index.html names plus the static imports of those scripts, transitively.
  const initial=new Set(referenced);const queue=[...referenced];
  while(queue.length){const file=queue.shift();for(const next of modules["assets/"+file]?.imports||[]){const name=next.replace(/^assets\//,"");if(!initial.has(name)){initial.add(name);queue.push(name)}}}
  // A page that names no script under the base would measure 0 KB and pass any budget: a wrong base, or a build that names its
  // files otherwise, fails here instead.
  if(![...initial].some(name=>name.endsWith(".js")))throw new Error(`The first-load set is empty: ${join(outDir,"index.html")} names no script under ${base}assets/`);
  const rows=files.map(name=>{const buffer=readFileSync(join(assets,name)),size=sizes(buffer);return {file:name,kind:name.endsWith(".css")?"css":name.endsWith(".js")?"js":"asset",initial:initial.has(name),rawKB:kb(size.raw),gzipKB:kb(size.gzip),brotliKB:kb(size.brotli)}}).sort((a,b)=>b.rawKB-a.rawKB);
  const total=(filter)=>{const pick=rows.filter(filter);return {files:pick.length,rawKB:kb(pick.reduce((s,r)=>s+r.rawKB*1024,0)),gzipKB:kb(pick.reduce((s,r)=>s+r.gzipKB*1024,0)),brotliKB:kb(pick.reduce((s,r)=>s+r.brotliKB*1024,0))}};
  const initialModules=[];for(const name of initial){const info=modules["assets/"+name];if(!info)continue;for(const module of info.modules)initialModules.push({chunk:name,...module})}
  initialModules.sort((a,b)=>b.bytes-a.bytes);
  const byPackage={};for(const module of initialModules){const key=/^node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(module.id)?.[1]||module.id.split("/").slice(0,3).join("/");byPackage[key]=(byPackage[key]||0)+module.bytes}
  const fonts=rows.filter(row=>/\.(woff2?|ttf)$/.test(row.file));
  return {
    initialJs:total(row=>row.initial&&row.kind==="js"),initialCss:total(row=>row.initial&&row.kind==="css"),lazyJs:total(row=>!row.initial&&row.kind==="js"),fonts:total(row=>/\.(woff2?|ttf)$/.test(row.file)),
    files:rows,initialTopModules:initialModules.slice(0,30).map(module=>({...module,kB:kb(module.bytes)})),
    initialByPackageKB:Object.fromEntries(Object.entries(byPackage).sort((a,b)=>b[1]-a[1]).slice(0,25).map(([key,value])=>[key,kb(value)])),
    lazyChunks:rows.filter(row=>!row.initial&&row.kind==="js").map(row=>({file:row.file,rawKB:row.rawKB,gzipKB:row.gzipKB,topModules:(modules["assets/"+row.file]?.modules||[]).slice(0,5).map(module=>module.id)})),
    fontFiles:fonts.length,distBytes:files.reduce((sum,name)=>sum+statSync(join(assets,name)).size,0),
  };
}
