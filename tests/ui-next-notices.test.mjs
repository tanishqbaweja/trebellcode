import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, request } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { bundledNotices } from "../scripts/bundled-notices.mjs";
import { createGuiServer } from "../src/gui-server.mjs";
import { listLicenses, licenseDetail, resetLicenseCache } from "../src/license-service.mjs";

// The libraries only the new UI uses are development dependencies, bundled into its build (ui-next/dist), so the desktop package
// carries none of them in node_modules, where the Licenses page reads the installed packages' notices. The build therefore writes the
// notices of every package it bundles into ui-next/dist (scripts/bundled-notices.mjs), and /api/licenses lists them beside the
// installed ones, marked as part of the new UI. The build here is the new UI's own config, as npm run ui-next:build makes it, into a
// folder of its own, with source maps, which tell what its scripts hold.
const repoRoot=fileURLToPath(new URL("..",import.meta.url));
const NOTICES="third-party-notices.json",COMPONENT="Bundled in the new UI";
const installed=name=>JSON.parse(readFileSync(join(repoRoot,"node_modules",name,"package.json"),"utf8"));
// The package.json of the package a file belongs to: the one in the folder under the last node_modules of its path.
function packageOf(path){
  const folder=/^(.*\/node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(path.replace(/\\/g,"/"))?.[1];
  return folder?JSON.parse(readFileSync(join(folder,"package.json"),"utf8")):null;
}

// The packages whose code or files the build's output holds, read from the output rather than by the plugin's rules: the sources its
// scripts' source maps name (a web worker's too), the files each emitted file was made from (the fonts), and Vite, whose module preload
// helper the page's script carries. The output keeps no record of a stylesheet that a stylesheet @imports or of a file a url() names, so
// beside these the notices may name only a package of a file the build read that is none of its modules; the plugin's own tests below
// show it names such a package only when its files reach the output. With minify false the build is the same but for the minifier, so
// its output holds all the code Rollup rendered, also code the minifier would take out as unused.
async function buildNewUi(outDir,{minify=true}={}){
  let root="";const emitted=[],readBeside=new Set(),imported=new Set();
  const add=(names,path)=>{const name=packageOf(path)?.name;if(name)names.add(name)};
  await build({configFile:join(repoRoot,"ui-next","vite.config.ts"),logLevel:"warn",build:{outDir,emptyOutDir:true,sourcemap:true,...minify?{}:{minify:false}},
    plugins:[{name:"read-build",enforce:"post",configResolved(config){root=config.root},generateBundle(_options,bundle){
      for(const output of Object.values(bundle))if(output.type==="asset")for(const name of output.originalFileNames||[])emitted.push(resolve(root,name));
      const modules=new Set([...this.getModuleIds()].map(id=>resolve(root,id.replace(/^\0/,"").replace(/\?.*$/s,""))));
      for(const path of modules)add(imported,path);
      for(const file of this.getWatchFiles()){const path=resolve(root,file.replace(/\?.*$/s,""));if(!modules.has(path))add(readBeside,path)}
    }}]});
  // Each package the output holds, and the package.json of each copy of it the output holds, by version: a package nested in another's
  // node_modules may be another version than the one installed at the top.
  const holds=new Set(),copies=new Map(),assets=join(outDir,"assets"),names=await readdir(assets);
  const hold=path=>{const pkg=packageOf(path);if(pkg){holds.add(pkg.name);copies.set(pkg.name,(copies.get(pkg.name)??new Map()).set(pkg.version,pkg))}};
  for(const path of emitted)hold(path);
  for(const name of names.filter(name=>name.endsWith(".map"))){
    const map=JSON.parse(await readFile(join(assets,name),"utf8"));
    for(const source of map.sources)hold(resolve(assets,map.sourceRoot||"",source));
  }
  for(const name of names.filter(name=>name.endsWith(".js")))if((await readFile(join(assets,name),"utf8")).includes('supports("modulepreload")'))holds.add("vite");
  return {holds:[...holds].sort(),copies,readBeside,imported};
}

async function freePort(){const server=createServer();await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));const port=server.address().port;await new Promise(resolve=>server.close(resolve));return port}
const noNetwork=async input=>{throw new Error("This test reaches no network: "+String(input?.url||input))};
function getJson(port,path){
  return new Promise((resolve,reject)=>{
    const req=request({host:"127.0.0.1",port,path,agent:false},res=>{const chunks=[];res.on("data",chunk=>chunks.push(chunk));res.once("end",()=>resolve({status:res.statusCode,body:JSON.parse(Buffer.concat(chunks).toString("utf8"))}))});
    req.once("error",reject);req.end();
  });
}

test("the new UI's build writes the notices of every package it bundles, and /api/licenses lists them beside the installed packages, marked as the new UI's",{timeout:180_000},async t=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-next-notices-")),outDir=join(home,"ui-next-dist"),unminifiedDir=join(home,"ui-next-dist-unminified");
  t.after(()=>rm(home,{recursive:true,force:true,maxRetries:30,retryDelay:100}));
  const {holds,copies,imported}=await buildNewUi(outDir);
  // What Rollup rendered: the same config built again without the minifier. The notices follow Rollup's records, so they also name a
  // package whose code only the minifier takes out, such as devlop, whose empty checks the Markdown libraries call with arguments that
  // read properties: Rollup keeps those calls, as reading a property may have effects, and the minifier drops them. An extra notice is
  // harmless, while leaving out the notice of code that ships is not, so what the notices may name is checked against this build.
  const rendered=await buildNewUi(unminifiedDir,{minify:false});

  await t.test("the notices name every package the build's output holds, once, with its installed version, license and license text, and only packages whose code the build rendered or whose files it read",async()=>{
    // The scaffold's libraries: React (and the scheduler under it), the store, the icons and the three font packages, and Vite's helpers.
    for(const name of ["react","react-dom","scheduler","zustand","@phosphor-icons/react","@fontsource-variable/inter","@fontsource-variable/jetbrains-mono","@fontsource/gabarito","vite"])assert.ok(holds.includes(name),`the build's output holds ${name}`);
    const file=join(outDir,NOTICES);
    assert.ok(existsSync(file),`the build wrote no ${NOTICES}`);
    const {packages}=JSON.parse(await readFile(file,"utf8"));
    const names=packages.map(entry=>entry.name);
    assert.deepEqual(names,[...names].sort(),"the entries are in name order");
    assert.equal(new Set(packages.map(entry=>`${entry.name}@${entry.version}`)).size,packages.length,"one entry for each package");
    assert.deepEqual(holds.filter(name=>!names.includes(name)),[],"every package the build's output holds is listed");
    // The unminified build is a record of the same code: the minifier only takes code out, so each copy of a package the output holds is
    // one the unminified build holds too.
    assert.deepEqual(holds.filter(name=>!rendered.holds.includes(name)),[],"the unminified build holds every package the output holds");
    for(const [name,versions] of copies)for(const version of versions.keys())assert.ok(rendered.copies.get(name)?.has(version),`the unminified build holds ${name}@${version}`);
    assert.deepEqual(names.filter(name=>!rendered.holds.includes(name)&&!rendered.readBeside.has(name)),[],"no package is listed whose code the build did not render and whose files it did not read");
    // The notices follow what Rollup rendered, which the minifier does not change: the unminified build wrote the same ones.
    assert.deepEqual(JSON.parse(await readFile(join(unminifiedDir,NOTICES),"utf8")).packages,packages,"the unminified build wrote the same notices");
    for(const entry of packages){
      // The entry's facts are those of the copy whose code the build rendered: the Markdown renderer bundles escape-string-regexp from
      // mdast-util-find-and-replace's own node_modules, another version than the one installed at the top. A package the build rendered
      // no file of (Vite, whose helpers the build writes into the page's script) is the one installed at the top.
      const pkg=rendered.copies.has(entry.name)?rendered.copies.get(entry.name).get(entry.version):installed(entry.name);
      assert.ok(pkg,`${entry.name}@${entry.version} is a copy whose code the build rendered`);
      assert.equal(entry.version,pkg.version,entry.name);
      assert.equal(entry.license,typeof pkg.license==="string"?pkg.license:(pkg.license?.type||"Unknown"),entry.name);
      assert.equal(entry.homepage,pkg.homepage||pkg.repository?.url||null,entry.name);
      assert.ok(entry.text.trim().length>200,`${entry.name} has its license text`);
    }
    // The text is the package's own notice file, as the Licenses page shows an installed package's.
    const own=(name,file)=>readFileSync(join(repoRoot,"node_modules",name,file),"utf8").trim();
    const text=name=>packages.find(entry=>entry.name===name).text;
    assert.equal(text("zustand"),"LICENSE\n=======\n"+own("zustand","LICENSE"));
    assert.equal(text("@fontsource/gabarito"),"LICENSE\n=======\n"+own("@fontsource/gabarito","LICENSE"));
    assert.equal(text("vite"),"LICENSE.md\n==========\n"+own("vite","LICENSE.md"));
    assert.match(text("@fontsource/gabarito"),/SIL OPEN FONT LICENSE/i);
    // The libraries of the Markdown renderer, which the new UI imports, are in the build's output and listed.
    for(const name of ["react-markdown","remark-gfm","micromark"]){assert.ok(holds.includes(name),`the build's output holds ${name}`);assert.ok(names.includes(name),`${name} is listed`)}
    // A library the new UI does not import is not listed, though it is installed: each one here is installed, and no module of the build
    // comes from it. The classic UI draws its icons with lucide-react and highlights its code blocks with Prism.
    for(const name of ["lucide-react","prismjs","@base-ui/react"]){
      assert.equal(installed(name).name,name,`${name} is installed`);
      assert.ok(!imported.has(name),`no module of the build comes from ${name}`);
      assert.ok(!packages.some(entry=>entry.name===name),name);
    }
  });

  await t.test("/api/licenses lists them, marked as the new UI's, and /api/licenses/detail gives the text the build wrote",async t=>{
    const [port,appPort]=await Promise.all([freePort(),freePort()]);
    const gui=await createGuiServer({port,appPort,mock:true,fetchFn:noNetwork,env:{...process.env,TREBELL_HOME:join(home,"trebell"),TREBELL_UI_NEXT_DIST:outDir}});
    t.after(()=>gui.close());
    const {packages}=JSON.parse(await readFile(join(outDir,NOTICES),"utf8"));
    const list=await getJson(port,"/api/licenses");
    assert.equal(list.status,200);
    const ours=list.body.items.filter(item=>item.component===COMPONENT);
    assert.deepEqual(ours.map(item=>`${item.name}@${item.version}`).sort(),packages.map(entry=>`${entry.name}@${entry.version}`).sort());
    for(const item of ours){
      assert.deepEqual(Object.keys(item).sort(),["component","homepage","id","license","name","version"],item.id);
      assert.ok(!list.body.items.some(other=>other!==item&&other.id===item.id),`${item.id} is one entry's id`);
    }
    // Beside the installed packages, which keep their entries: React is both installed and bundled into the new UI.
    assert.ok(list.body.items.some(item=>item.name==="react"&&item.component==="Runtime dependency"));
    assert.ok(list.body.items.some(item=>item.name==="react"&&item.component===COMPONENT));
    assert.equal(list.body.total,list.body.items.length);
    const zustand=ours.find(item=>item.name==="zustand");
    const detail=await getJson(port,"/api/licenses/detail?id="+encodeURIComponent(zustand.id));
    assert.equal(detail.status,200);
    assert.deepEqual(detail.body,{...zustand,text:packages.find(entry=>entry.name==="zustand").text});
    // A search finds them by the mark.
    const searched=await getJson(port,"/api/licenses?q="+encodeURIComponent("new UI zustand"));
    assert.deepEqual(searched.body.items.map(item=>item.id),[zustand.id]);
  });
});

test("a new UI build without notices, or with a damaged notices file, leaves the installed packages' list as it is",async t=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-next-notices-none-"));
  t.after(()=>rm(home,{recursive:true,force:true,maxRetries:30,retryDelay:100}));
  resetLicenseCache();
  const missing=join(home,"missing"),damaged=join(home,"damaged");
  await mkdir(damaged,{recursive:true});
  await writeFile(join(damaged,NOTICES),JSON.stringify({packages:[{name:"zustand",version:"5.1.0",license:"MIT",homepage:null,text:"MIT"},{name:"",version:"1",license:"MIT",text:"x"},{name:"no-text",version:"1",license:"MIT"},"not an entry"]}));
  const installedOnly=await listLicenses({nextDist:missing});
  assert.ok(installedOnly.total>20);
  assert.equal(installedOnly.items.filter(item=>item.component===COMPONENT).length,0);
  const fromDamaged=(await listLicenses({nextDist:damaged})).items.filter(item=>item.component===COMPONENT);
  assert.deepEqual(fromDamaged.map(item=>item.name),["zustand"],"only whole entries are listed");
  assert.equal((await licenseDetail(fromDamaged[0].id,{nextDist:damaged})).text,"MIT");
  await assert.rejects(licenseDetail(fromDamaged[0].id,{nextDist:missing}),/not found/i);
});

// The Vite plugin itself: what it does with a bundled package that has no license text, with a module it cannot place, and with a file
// that names no source.
test("the notices plugin fails the build for a bundled package with no license text, for a module it cannot place in a package and for a file whose sources it cannot follow",async t=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-notices-plugin-"));
  t.after(()=>rm(home,{recursive:true,force:true,maxRetries:30,retryDelay:100}));
  const app=join(home,"app"),silent=join(app,"node_modules","silent-package"),licensed=join(app,"node_modules","@scope","licensed");
  await mkdir(silent,{recursive:true});await mkdir(licensed,{recursive:true});
  await writeFile(join(silent,"package.json"),JSON.stringify({name:"silent-package",version:"1.0.0",license:"MIT",type:"module",main:"index.js"}));
  await writeFile(join(silent,"index.js"),"export const silent='silent';\n");
  await writeFile(join(licensed,"package.json"),JSON.stringify({name:"@scope/licensed",version:"2.0.0",license:{type:"ISC"},homepage:"https://example.invalid/licensed",type:"module",main:"index.js"}));
  await writeFile(join(licensed,"index.js"),"export const licensed='licensed';\n");
  await writeFile(join(licensed,"LICENSE"),"ISC License\n\nCopyright (c) Licensed contributors\n");
  const entry=async source=>{await writeFile(join(app,"main.js"),source);return join(app,"main.js")};
  const run=async(source,plugins=[],options={})=>build({root:app,logLevel:"silent",configFile:false,plugins:[bundledNotices(),...plugins],
    build:{outDir:join(home,"out"),emptyOutDir:true,lib:{entry:await entry(source),formats:["es"],fileName:"main"},rollupOptions:{external:[]},...options}});
  const useLicensed='import { licensed } from "@scope/licensed";\nconsole.log(licensed);\n';

  await run(useLicensed);
  const {packages}=JSON.parse(await readFile(join(home,"out",NOTICES),"utf8"));
  assert.deepEqual(packages,[{name:"@scope/licensed",version:"2.0.0",license:"ISC",homepage:"https://example.invalid/licensed",text:"LICENSE\n=======\nISC License\n\nCopyright (c) Licensed contributors"}]);
  // A chunk's source map names no source of its own, but its sources are the chunk's modules: the build passes, with the same notices.
  await run(useLicensed,[],{sourcemap:true});
  assert.ok((await readdir(join(home,"out"))).some(name=>name.endsWith(".map")),"the build wrote a source map");
  assert.deepEqual(JSON.parse(await readFile(join(home,"out",NOTICES),"utf8")).packages,packages);

  await assert.rejects(run('import { silent } from "silent-package";\nconsole.log(silent);\n'),/bundles packages that have no license text: silent-package@1\.0\.0\./);
  const virtualModule={name:"virtual-module",resolveId:id=>id==="virtual:made-up"?"\0made-up-module":null,load:id=>id==="\0made-up-module"?"export const made='made';":null};
  await assert.rejects(run('import { made } from "virtual:made-up";\nconsole.log(made);\n',[virtualModule]),/come from no package the notices can name: \\0made-up-module\./);
  // A plugin that writes a file into the build without naming what it was made from: the notices cannot tell which packages it holds.
  const unnamedFile={name:"unnamed-file",generateBundle(){this.emitFile({type:"asset",fileName:"extra.js",source:"export const extra='extra';\n"})}};
  await assert.rejects(run(useLicensed,[unnamedFile]),/files that name no source the notices can follow: extra\.js\./);
});

// The routes by which a package reaches a build other than as a module of a chunk or the source of an emitted file: a stylesheet that a
// stylesheet @imports and a file that a stylesheet's url() names, which Vite's CSS step writes into the stylesheet it emits, and a web
// worker's code, which Vite bundles in a build of its own and writes into the app's build as a file that names no source, or inlines
// into a chunk. A library the app imports but whose code the bundle leaves out is not listed.
test("the notices plugin lists the packages a stylesheet's @import or url() or a web worker brings into the build, and none whose code the bundle leaves out",async t=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-notices-routes-"));
  t.after(()=>rm(home,{recursive:true,force:true,maxRetries:30,retryDelay:100}));
  const app=join(home,"app"),out=join(home,"out");
  const put=async(path,text)=>{await mkdir(dirname(join(app,path)),{recursive:true});await writeFile(join(app,path),text)};
  // Each library's code or styles carry a mark of its own, so the output shows where each one went.
  const libraries={
    "plain-lib":["index.js","export const plain='plain-lib-mark';\n"],
    "css-only-reset":["reset.css","html{box-sizing:border-box}*,*::before,*::after{box-sizing:inherit}\n"],
    "url-only-icons":["dot.svg",'<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><rect width="1" height="1" fill="#0a7"/></svg>\n'],
    "worker-only-lib":["index.js","export const work=value=>'worker-only-lib-mark '+value;\n"],
    "inline-worker-lib":["index.js","export const hello='inline-worker-lib-mark';\n"],
    "dropped-lib":["index.js","export const unused=()=>'dropped-lib-mark';\n"],
    "worker-dropped-lib":["index.js","export const unusedInWorker=()=>'unused-in-worker-mark';\n"],
  };
  for(const [name,[file,source]] of Object.entries(libraries)){
    // The dropped libraries say they have no side effects, so a bundle leaves out their modules once none of their code is used.
    await put(`node_modules/${name}/package.json`,JSON.stringify({name,version:"1.0.0",license:"MIT",type:"module",main:file,...name.includes("dropped")?{sideEffects:false}:{}}));
    await put(`node_modules/${name}/${file}`,source);
    await put(`node_modules/${name}/LICENSE`,`MIT License\n\nCopyright (c) ${name} contributors\n`);
  }
  await put("style.css",'@import "css-only-reset/reset.css";\nbody{background:url("url-only-icons/dot.svg")}\n');
  await put("worker.js",'import { work } from "worker-only-lib";\nimport { unusedInWorker } from "worker-dropped-lib";\nself.onmessage=event=>self.postMessage(work(event.data));\n');
  await put("inline-worker.js",'import { hello } from "inline-worker-lib";\nself.postMessage(hello);\n');
  await put("main.js",['import "./style.css";','import { plain } from "plain-lib";','import { unused } from "dropped-lib";','import InlineWorker from "./inline-worker.js?worker&inline";',
    'const worker=new Worker(new URL("./worker.js",import.meta.url),{type:"module"});','worker.postMessage(plain);','new InlineWorker();',''].join("\n"));
  await put("index.html",'<!doctype html><html><head><script type="module" src="/main.js"></script></head><body></body></html>\n');
  await build({root:app,logLevel:"silent",configFile:false,plugins:[bundledNotices()],build:{outDir:out,emptyOutDir:true}});

  // Each library took its route: the reset's rules and the inlined icon are in the build's stylesheet, the worker's library is in the
  // worker's file, the inline worker's is in the app's chunk, and the dropped libraries' code is nowhere.
  const assets=join(out,"assets"),files={};
  for(const name of await readdir(assets))files[name]=await readFile(join(assets,name),"utf8");
  const holding=mark=>Object.keys(files).filter(name=>files[name].includes(mark));
  const [stylesheet]=holding("box-sizing:inherit");
  assert.match(stylesheet??"",/^index-.*\.css$/,"the reset's rules are in the build's stylesheet");
  assert.match(files[stylesheet],/url\("?data:image\/svg\+xml/,"the icon is inlined into the stylesheet");
  assert.deepEqual(holding("worker-only-lib-mark").map(name=>/^worker-.*\.js$/.test(name)),[true],"the worker's library is in the worker's own file");
  assert.deepEqual(holding("inline-worker-lib-mark").map(name=>/^index-.*\.js$/.test(name)),[true],"the inline worker's library is in the app's chunk");
  assert.deepEqual(holding("plain-lib-mark").map(name=>/^index-.*\.js$/.test(name)),[true],"the plain library is in the app's chunk");
  for(const mark of ["dropped-lib-mark","unused-in-worker-mark"])assert.deepEqual(holding(mark),[],`${mark} is nowhere in the build`);

  const {packages}=JSON.parse(await readFile(join(out,NOTICES),"utf8"));
  assert.deepEqual(packages.map(entry=>entry.name),["css-only-reset","inline-worker-lib","plain-lib","url-only-icons","vite","worker-only-lib"]);
  for(const entry of packages.filter(entry=>entry.name!=="vite"))assert.deepEqual(entry,{name:entry.name,version:"1.0.0",license:"MIT",homepage:null,text:`LICENSE\n=======\nMIT License\n\nCopyright (c) ${entry.name} contributors`});
});

// Rollup lists in a chunk every module it put there, also one of which it rendered no code. In a build that does not tree-shake, a
// package that only re-exports another's code is listed in the chunk that holds that code, in a chunk of its own when the app loads it
// lazily, and in a web worker's chunk alike, though the output holds nothing of it. The notices name the packages whose code the output
// holds, not the ones that only passed it on.
test("the notices plugin names no package of which the output holds no code, though Rollup lists its module in a chunk of the app or of a web worker",async t=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-notices-no-code-"));
  t.after(()=>rm(home,{recursive:true,force:true,maxRetries:30,retryDelay:100}));
  const app=join(home,"app"),out=join(home,"out");
  const put=async(path,text)=>{await mkdir(dirname(join(app,path)),{recursive:true});await writeFile(join(app,path),text)};
  // The libraries with code carry a mark of their own, so the output shows where their code went.
  const libraries={
    "code-lib":"export const code='app-code-mark';\n",
    "reexport-lib":'export { code } from "code-lib";\n',
    "lazy-reexport-lib":'export { code } from "code-lib";\n',
    "worker-code-lib":"export const work=value=>'worker-code-mark '+value;\n",
    "worker-reexport-lib":'export { work } from "worker-code-lib";\n',
  };
  for(const [name,source] of Object.entries(libraries)){
    await put(`node_modules/${name}/package.json`,JSON.stringify({name,version:"1.0.0",license:"MIT",type:"module",main:"index.js"}));
    await put(`node_modules/${name}/index.js`,source);
    await put(`node_modules/${name}/LICENSE`,`MIT License\n\nCopyright (c) ${name} contributors\n`);
  }
  await put("worker.js",'import { work } from "worker-reexport-lib";\nself.onmessage=event=>self.postMessage(work(event.data));\n');
  await put("main.js",['import { code } from "reexport-lib";','console.log(code);','export const later=()=>import("lazy-reexport-lib").then(module=>module.code);',
    'const worker=new Worker(new URL("./worker.js",import.meta.url),{type:"module"});','worker.postMessage(code);',''].join("\n"));
  await put("index.html",'<!doctype html><html><head><script type="module" src="/main.js"></script></head><body></body></html>\n');
  // Each module Rollup lists in a chunk of the app or of the worker, with the length of the code it rendered of it.
  const listed=[];
  const recorder={name:"record-modules",enforce:"post",renderChunk(_code,chunk){
    for(const [id,module] of Object.entries(chunk.modules))listed.push({id:id.replace(/\\/g,"/"),chunk:chunk.fileName,length:module.renderedLength});
    return null;
  }};
  await build({root:app,logLevel:"silent",configFile:false,plugins:[recorder,bundledNotices()],worker:{plugins:()=>[recorder],rollupOptions:{treeshake:false}},
    build:{outDir:out,emptyOutDir:true,sourcemap:true,rollupOptions:{treeshake:false}}});

  // The build has the shape this test is about: Rollup lists each re-exporting package's module with no code rendered, in three
  // different chunks, and the output holds the code of the packages they re-export.
  const lengths=name=>listed.filter(entry=>entry.id.endsWith(`/node_modules/${name}/index.js`));
  const chunks=new Set();
  for(const name of ["reexport-lib","lazy-reexport-lib","worker-reexport-lib"]){
    assert.deepEqual(lengths(name).map(entry=>entry.length),[0],`Rollup lists ${name} in one chunk, with no code rendered`);
    chunks.add(lengths(name)[0].chunk);
  }
  assert.equal(chunks.size,3,"the three are listed in three chunks");
  for(const name of ["code-lib","worker-code-lib"])assert.ok(lengths(name).length>0&&lengths(name).every(entry=>entry.length>0),`Rollup renders ${name}'s code`);
  const assets=join(out,"assets"),files={};
  for(const name of await readdir(assets))files[name]=await readFile(join(assets,name),"utf8");
  const holding=mark=>Object.keys(files).filter(name=>!name.endsWith(".map")&&files[name].includes(mark));
  assert.deepEqual(holding("app-code-mark").map(name=>/^index-.*\.js$/.test(name)),[true],"the app's chunk holds code-lib's code");
  assert.deepEqual(holding("worker-code-mark").map(name=>/^worker-.*\.js$/.test(name)),[true],"the worker's file holds worker-code-lib's code");
  // The source maps name the files whose code each script holds: none of a re-exporting package. A worker's map names its sources
  // relative to another folder than the app's maps do, so each package is told by the folder under the last node_modules of the path.
  const sources=new Set();
  for(const name of Object.keys(files).filter(name=>name.endsWith(".map")))for(const source of JSON.parse(files[name]).sources)sources.add(/\/node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(source.replace(/\\/g,"/"))?.[1]);
  for(const name of ["code-lib","worker-code-lib"])assert.ok(sources.has(name),`a source map names ${name}`);
  for(const name of ["reexport-lib","lazy-reexport-lib","worker-reexport-lib"])assert.ok(!sources.has(name),`no source map names ${name}`);

  const {packages}=JSON.parse(await readFile(join(out,NOTICES),"utf8"));
  assert.deepEqual(packages.map(entry=>entry.name),["code-lib","vite","worker-code-lib"]);
});

// Vite writes the styles of each chunk's modules into a stylesheet of the chunk's own and names the chunk's facade module as the
// stylesheet's source. A chunk that is no one entry's own has no facade: a chunk that several pages share, and a page's chunk that must
// also export to the chunks the page loads, which the page's module alone cannot speak for. A chunk of styles alone that several pages
// share is folded into the pages' chunks, which take its stylesheet as theirs, and is then dropped from the bundle. Each such stylesheet
// names no source, but the chunks that load it list it, and the modules of its styles are theirs or the folded chunk's, which the
// notices place as the build rendered them.
test("the notices plugin follows the stylesheet of a chunk that is no entry's own, which names no source, by the chunks that list it, and still fails the build for such a stylesheet that no chunk lists",async t=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-notices-chunk-styles-"));
  t.after(()=>rm(home,{recursive:true,force:true,maxRetries:30,retryDelay:100}));
  const app=join(home,"app"),out=join(home,"out");
  const put=async(path,text)=>{await mkdir(dirname(join(app,path)),{recursive:true});await writeFile(join(app,path),text)};
  // Each library's code or styles carry a mark of its own, so the output shows where each one went.
  const libraries={
    "shared-code-lib":["index.js","export const code='shared-code-lib-mark';\n"],
    "shared-styles-lib":["style.css",".shared-styles-lib-mark{color:teal}\n"],
    "page-styles-lib":["style.css",".page-styles-lib-mark{color:navy}\n"],
    "styles-only-lib":["style.css",".styles-only-lib-mark{color:olive}\n"],
  };
  for(const [name,[file,source]] of Object.entries(libraries)){
    await put(`node_modules/${name}/package.json`,JSON.stringify({name,version:"1.0.0",license:"MIT",type:"module",main:file}));
    await put(`node_modules/${name}/${file}`,source);
    await put(`node_modules/${name}/LICENSE`,`MIT License\n\nCopyright (c) ${name} contributors\n`);
  }
  // Two pages that the app loads apart use one module with code and styles, which therefore goes into a chunk they share.
  await put("shared.js",'import "shared-styles-lib/style.css";\nimport { code } from "shared-code-lib";\nexport const shared=()=>code;\n');
  await put("first.js",'import { shared } from "./shared.js";\nexport const first=()=>shared()+" first";\n');
  await put("second.js",'import { shared } from "./shared.js";\nexport const second=()=>shared()+" second";\n');
  // A page loads a part of its own, and both use a helper. The helper is loaded with the page, before the part, so it stays in the
  // page's chunk, which then exports it to the part's chunk and so is not the facade of the page's module alone.
  await put("helper.js","export const helper=value=>'helper-mark '+value;\n");
  await put("page.js",'import "page-styles-lib/style.css";\nimport { helper } from "./helper.js";\nexport const page=()=>import("./part.js").then(module=>module.part(helper("page")));\n');
  await put("part.js",'import { helper } from "./helper.js";\nexport const part=value=>helper(value);\n');
  // Two more pages share a library's stylesheet and nothing else.
  await put("third.js",'import "styles-only-lib/style.css";\nexport const third=()=>"third";\n');
  await put("fourth.js",'import "styles-only-lib/style.css";\nexport const fourth=()=>"fourth";\n');
  await put("main.js",["first","second","third","fourth"].map(name=>`import("./${name}.js").then(module=>console.log(module.${name}()));`).concat('import("./page.js").then(module=>module.page()).then(console.log);','').join("\n"));
  await put("index.html",'<!doctype html><html><head><script type="module" src="/main.js"></script></head><body></body></html>\n');
  // The chunks and the files of the build as the notices read them: each chunk's facade module, its modules and the stylesheets it
  // lists, and the sources each file names.
  const chunks=[],sources={};
  const readBundle={name:"read-bundle",enforce:"post",generateBundle(_options,bundle){
    for(const output of Object.values(bundle)){
      if(output.type==="chunk")chunks.push({fileName:output.fileName,facade:output.facadeModuleId,modules:Object.keys(output.modules).map(id=>id.replace(/\\/g,"/")),stylesheets:[...output.viteMetadata.importedCss]});
      else sources[output.fileName]=output.originalFileNames;
    }
  }};
  const options={root:app,logLevel:"silent",configFile:false,build:{outDir:out,emptyOutDir:true}};
  await build({...options,plugins:[bundledNotices(),readBundle]});

  // The build has the shapes this test is about. The shared chunk and the page's chunk are no module's facade, the chunk of styles alone
  // is gone from the bundle, and the stylesheet that holds each library's styles names no source and is listed by the chunks that load
  // it.
  const chunkWith=end=>chunks.find(chunk=>chunk.modules.some(id=>id.endsWith(end)));
  const [shared,page,third,fourth]=["/shared.js","/page.js","/third.js","/fourth.js"].map(chunkWith);
  assert.equal(shared.facade,null,"the shared chunk is no module's facade");
  assert.equal(page.facade,null,"the page's chunk is not its module's facade");
  assert.equal(chunkWith("/styles-only-lib/style.css"),undefined,"the chunk of styles alone is folded into the pages that load it");
  const assets=join(out,"assets"),files={};
  for(const name of await readdir(assets))files[`assets/${name}`]=await readFile(join(assets,name),"utf8");
  const holding=mark=>Object.keys(files).filter(name=>files[name].includes(mark));
  assert.deepEqual(holding("shared-code-lib-mark"),[shared.fileName],"the shared library's code is in the shared chunk");
  for(const [mark,listedBy] of [["shared-styles-lib-mark",[shared]],["page-styles-lib-mark",[page]],["styles-only-lib-mark",[third,fourth]]]){
    const found=holding(mark);
    assert.equal(found.length,1,`${mark} is in one file`);
    assert.match(found[0],/\.css$/,`${mark} is in a stylesheet`);
    assert.deepEqual(sources[found[0]],[],`${found[0]} names no source`);
    for(const chunk of listedBy)assert.ok(chunk.stylesheets.includes(found[0]),`${chunk.fileName} lists ${found[0]}`);
  }

  // The notices name each library whose code or styles the build holds.
  const {packages}=JSON.parse(await readFile(join(out,NOTICES),"utf8"));
  assert.deepEqual(packages.map(entry=>entry.name),["page-styles-lib","shared-code-lib","shared-styles-lib","styles-only-lib","vite"]);
  for(const entry of packages.filter(entry=>entry.name!=="vite"))assert.deepEqual(entry,{name:entry.name,version:"1.0.0",license:"MIT",homepage:null,text:`LICENSE\n=======\nMIT License\n\nCopyright (c) ${entry.name} contributors`});

  // What the notices follow is a chunk's list, not a file's type: a stylesheet that a plugin writes without naming its source, which no
  // chunk lists, still fails the build.
  const unlistedStylesheet={name:"unlisted-stylesheet",generateBundle(){this.emitFile({type:"asset",fileName:"extra.css",source:".extra{color:red}\n"})}};
  await assert.rejects(build({...options,plugins:[bundledNotices(),unlistedStylesheet]}),/files that name no source the notices can follow: extra\.css\./);

  // The folded chunk of styles alone is gone from the bundle by the time the notices read it, so they must place its modules as the build
  // rendered them. A stylesheet that a plugin serves itself is no file the build read, so nothing else places it: served from a package's
  // file, the notices list the package, as they do when the build reads the file, and served under an id of the plugin's own, which names
  // no package, it fails the build, as it does in a chunk with code. In both builds below a plugin serves the stylesheet that the third and
  // fourth pages import.

  // What a build rendered, what its bundle holds when the notices read it (the recorder is listed before the notices, so it reads first)
  // and the files it read.
  const recorder=()=>{
    const seen={rendered:[],bundled:[],read:[]},slash=id=>id.replace(/\\/g,"/");
    return {seen,plugin:{name:"record-build",enforce:"post",
      renderChunk(_code,chunk){seen.rendered.push(...Object.keys(chunk.modules).map(slash));return null},
      generateBundle(_options,bundle){
        for(const output of Object.values(bundle))if(output.type==="chunk")seen.bundled.push(...Object.keys(output.modules).map(slash));
        seen.read=this.getWatchFiles().map(slash);
      }}};
  };
  await t.test("the notices name the package of a stylesheet that a plugin serves from the package's own file in a chunk of styles alone that Vite folds away",async()=>{
    const servedFile={name:"served-file",load:id=>id.replace(/\\/g,"/").endsWith("/node_modules/styles-only-lib/style.css")?readFile(id,"utf8"):null};
    const {seen,plugin}=recorder();
    await build({...options,plugins:[servedFile,plugin,bundledNotices()]});
    const stylesheet=seen.rendered.find(id=>id.endsWith("/node_modules/styles-only-lib/style.css"));
    assert.ok(stylesheet,"the build rendered the library's stylesheet");
    assert.ok(!seen.bundled.includes(stylesheet),"the chunk of styles alone is gone from the bundle");
    assert.deepEqual(seen.read.filter(file=>file.includes("/node_modules/styles-only-lib/")),[],"the build read no file of the library");
    const styled=[];
    for(const name of await readdir(assets))if((await readFile(join(assets,name),"utf8")).includes("styles-only-lib-mark"))styled.push(name);
    assert.equal(styled.length,1,"the library's styles are in the build");
    const {packages}=JSON.parse(await readFile(join(out,NOTICES),"utf8"));
    assert.deepEqual(packages.map(entry=>entry.name),["page-styles-lib","shared-code-lib","shared-styles-lib","styles-only-lib","vite"]);
  });
  await t.test("a stylesheet that a plugin serves under an id of its own, in a chunk of styles alone that Vite folds away, fails the build",async()=>{
    const madeUp={name:"made-up-stylesheet",enforce:"pre",resolveId:id=>id==="styles-only-lib/style.css"?"\0made-up-styles.css":null,load:id=>id==="\0made-up-styles.css"?".made-up-styles-mark{color:maroon}\n":null};
    const {seen,plugin}=recorder();
    await assert.rejects(build({...options,plugins:[madeUp,plugin,bundledNotices()]}),/come from no package the notices can name: \\0made-up-styles\.css\./);
    assert.ok(seen.rendered.includes("\0made-up-styles.css"),"the build rendered the made-up stylesheet");
    assert.ok(!seen.bundled.includes("\0made-up-styles.css"),"the chunk of styles alone is gone from the bundle");
  });
});
