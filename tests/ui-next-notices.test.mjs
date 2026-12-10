import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, request } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { bundledNotices } from "../scripts/bundled-notices.mjs";
import { createGuiServer } from "../src/gui-server.mjs";
import { listLicenses, licenseDetail, resetLicenseCache } from "../src/license-service.mjs";

// The libraries only the new UI uses are development dependencies, bundled into its build (ui-next/dist), so the desktop package
// carries none of them in node_modules, where the Licenses page reads the installed packages' notices. The build therefore writes the
// notices of every package it bundles into ui-next/dist (scripts/bundled-notices.mjs), and /api/licenses lists them beside the
// installed ones, marked as part of the new UI. The build here is the new UI's own config, as npm run ui-next:build makes it, into a
// folder of its own.
const repoRoot=fileURLToPath(new URL("..",import.meta.url));
const NOTICES="third-party-notices.json",COMPONENT="Bundled in the new UI";
const installed=name=>JSON.parse(readFileSync(join(repoRoot,"node_modules",name,"package.json"),"utf8"));

// The packages whose code, styles or fonts the build's output holds, read from the bundle itself: the package folder under the last
// node_modules of each module and each emitted file's source, and Vite's own helpers (its module preload and import helpers) as Vite.
function bundledPackageNames(bundle,root){
  const names=new Set();
  const place=id=>{
    const path=id.replace(/^\0/,"").replace(/\?.*$/,"").replace(/\\/g,"/");
    const folder=/^(.*\/node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(path)?.[1];
    if(folder)names.add(JSON.parse(readFileSync(join(folder,"package.json"),"utf8")).name);
    else if(id.startsWith("\0vite/")||id==="\0commonjsHelpers.js")names.add("vite");
  };
  for(const output of Object.values(bundle)){
    if(output.type==="chunk")for(const id of Object.keys(output.modules))place(id);
    else for(const name of output.originalFileNames||[])place(resolve(root,name));
  }
  return [...names].sort();
}

async function buildNewUi(outDir){
  let root="",names=[];
  await build({configFile:join(repoRoot,"ui-next","vite.config.ts"),logLevel:"warn",build:{outDir,emptyOutDir:true},
    plugins:[{name:"read-bundled-packages",enforce:"post",configResolved(config){root=config.root},generateBundle(_options,bundle){names=bundledPackageNames(bundle,root)}}]});
  return names;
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
  const home=await mkdtemp(join(tmpdir(),"trebell-next-notices-")),outDir=join(home,"ui-next-dist");
  t.after(()=>rm(home,{recursive:true,force:true,maxRetries:30,retryDelay:100}));
  const bundled=await buildNewUi(outDir);

  await t.test("the notices name each bundled package once, with its installed version, license and license text, and nothing else",async()=>{
    // The scaffold's libraries: React (and the scheduler under it), the store, the icons and the three font packages, and Vite's helpers.
    for(const name of ["react","react-dom","scheduler","zustand","@phosphor-icons/react","@fontsource-variable/inter","@fontsource-variable/jetbrains-mono","@fontsource/gabarito","vite"])assert.ok(bundled.includes(name),`the build bundles ${name}`);
    const file=join(outDir,NOTICES);
    assert.ok(existsSync(file),`the build wrote no ${NOTICES}`);
    const {packages}=JSON.parse(await readFile(file,"utf8"));
    assert.deepEqual(packages.map(entry=>entry.name),bundled,"one entry for each bundled package, in name order");
    for(const entry of packages){
      const pkg=installed(entry.name);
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
    // A library the new UI does not import is not listed, though it is installed.
    for(const name of ["lucide-react","react-markdown","@base-ui/react"])assert.ok(!packages.some(entry=>entry.name===name),name);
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

// The Vite plugin itself: what it does with a bundled package that has no license text, and with a module it cannot place.
test("the notices plugin fails the build for a bundled package with no license text and for a module it cannot place in a package",async t=>{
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
  const run=async(source,plugins=[])=>build({root:app,logLevel:"silent",configFile:false,plugins:[bundledNotices(),...plugins],
    build:{outDir:join(home,"out"),emptyOutDir:true,lib:{entry:await entry(source),formats:["es"],fileName:"main"},rollupOptions:{external:[]}}});

  await run('import { licensed } from "@scope/licensed";\nconsole.log(licensed);\n');
  const {packages}=JSON.parse(await readFile(join(home,"out",NOTICES),"utf8"));
  assert.deepEqual(packages,[{name:"@scope/licensed",version:"2.0.0",license:"ISC",homepage:"https://example.invalid/licensed",text:"LICENSE\n=======\nISC License\n\nCopyright (c) Licensed contributors"}]);

  await assert.rejects(run('import { silent } from "silent-package";\nconsole.log(silent);\n'),/bundles packages that have no license text: silent-package@1\.0\.0\./);
  const virtualModule={name:"virtual-module",resolveId:id=>id==="virtual:made-up"?"\0made-up-module":null,load:id=>id==="\0made-up-module"?"export const made='made';":null};
  await assert.rejects(run('import { made } from "virtual:made-up";\nconsole.log(made);\n',[virtualModule]),/come from no package the notices can name: \\0made-up-module\./);
});
