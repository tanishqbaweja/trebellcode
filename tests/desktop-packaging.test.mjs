import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createRequire } from "node:module";
import { promisify } from "node:util";
import { readFileSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { bundledPackageFolders } from "../scripts/bundled-notices.mjs";
import { desktopPackedSize, packagedPathFilter } from "../scripts/desktop-packed-size.mjs";

const execFileAsync=promisify(execFile),root=fileURLToPath(new URL("../",import.meta.url));

test("desktop packaging exposes native-host Windows macOS and Linux build targets",async()=>{
  const pkg=JSON.parse(await readFile(new URL("../package.json",import.meta.url),"utf8"));
  assert.equal(pkg.scripts["desktop:dist"],"npm run desktop:dist:windows");assert.match(pkg.scripts["desktop:dist:windows"],/--win nsis --x64/);assert.match(pkg.scripts["desktop:dist:mac"],/--mac dmg zip/);assert.match(pkg.scripts["desktop:dist:linux"],/--linux AppImage deb/);
  assert.deepEqual(pkg.build.mac,{target:["dmg","zip"],icon:"build/icon.icns",category:"public.app-category.developer-tools"});assert.deepEqual(pkg.build.linux,{target:["AppImage","deb"],icon:"build/icon.png",category:"Development"});
});

// Codex runs from the person's own install (src/paths.mjs codexBin), so the package carries no Codex of its own: no dependency on
// Codex's npm package under any name, none installed through another package, and no unpack rule for its platform builds.
test("desktop packaging carries no Codex of its own",async()=>{
  const [pkg,lock]=await Promise.all(["../package.json","../package-lock.json"].map(async path=>JSON.parse(await readFile(new URL(path,import.meta.url),"utf8"))));
  for(const field of ["dependencies","optionalDependencies","devDependencies","peerDependencies"])for(const [name,spec] of Object.entries(pkg[field]||{}))assert.doesNotMatch(`${name} ${spec}`,/@openai\/codex/,`${field} has ${name}`);
  for(const entry of pkg.build.asarUnpack)assert.doesNotMatch(entry,/@openai\//,`asarUnpack has ${entry}`);
  assert.deepEqual(Object.entries(lock.packages).filter(([path,entry])=>/(^|\/)node_modules\/@openai\/codex/.test(path)||/^@openai\/codex/.test(String(entry.name||""))).map(([path])=>path),[],"the lock installs a Codex package");
});

// Claude Code runs from the person's own install too: each query the app starts through the Claude Agent SDK names the person's
// claude (pathToClaudeCodeExecutable), and the SDK looks for the claude its platform build carries only for a query that names none.
// The platform builds stay installed for development, and the package leaves every one out, on every platform, while the SDK itself,
// whose query, tools and session reads the app uses, stays in. electron-builder matches a dependency's files by their path in the app,
// node_modules/<package>/<file>, against the files list's exclusions with its own minimatch and dot set, as here.
test("desktop packaging leaves out the Claude Agent SDK's platform builds and keeps the SDK",async()=>{
  const [pkg,sdk]=await Promise.all(["../package.json","../node_modules/@anthropic-ai/claude-agent-sdk/package.json"].map(async path=>JSON.parse(await readFile(new URL(path,import.meta.url),"utf8"))));
  const { Minimatch }=createRequire(createRequire(import.meta.url).resolve("app-builder-lib/package.json"))("minimatch");
  const exclusions=pkg.build.files.filter(entry=>entry.startsWith("!")).map(entry=>new Minimatch(entry.slice(1),{dot:true}));
  const leftOut=path=>exclusions.some(glob=>glob.match(path));
  const platformBuilds=Object.keys(sdk.optionalDependencies||{}).filter(name=>name.startsWith("@anthropic-ai/claude-agent-sdk-"));
  assert.ok(platformBuilds.length>0,"the SDK names no platform build");
  for(const name of platformBuilds){
    const claude=name.includes("-win32-")?"claude.exe":"claude";
    for(const path of [`node_modules/${name}`,`node_modules/${name}/${claude}`,`node_modules/${name}/package.json`,`node_modules/@anthropic-ai/claude-agent-sdk/node_modules/${name}/${claude}`])assert.ok(leftOut(path),`the package keeps ${path}`);
  }
  for(const path of ["node_modules/@anthropic-ai/claude-agent-sdk/package.json","node_modules/@anthropic-ai/claude-agent-sdk/sdk.mjs","node_modules/@anthropic-ai/sdk/package.json"])assert.equal(leftOut(path),false,`the package leaves out ${path}`);
});

test("desktop packaging ships and builds no vendored provider bridge",async()=>{
  const pkg=JSON.parse(await readFile(new URL("../package.json",import.meta.url),"utf8"));
  for(const entry of [...pkg.build.files,...pkg.build.asarUnpack])assert.doesNotMatch(entry,/^vendor\/|bridge/i,`packaged entry ${entry} ships a vendored bridge`);
  for(const [name,command] of Object.entries(pkg.scripts))assert.doesNotMatch(`${name} ${command}`,/bridge|vendor\//i,`script ${name} runs a bridge build`);
  for(const name of ["desktop:dir","desktop:dist:windows","desktop:dist:mac","desktop:dist:linux"])assert.match(pkg.scripts[name],/npm run ui:build && electron-builder /,`${name} must build the UI before electron-builder`);
  const release=await readFile(new URL("../scripts/make-windows-release.ps1",import.meta.url),"utf8"),npmRuns=[...release.matchAll(/Invoke-Native "npm" @\("run","([^"]+)"\)/g)].map(match=>match[1]);
  assert.ok(npmRuns.includes("prepare:icon")&&npmRuns.includes("ui:build"),"release script must prepare the icon and build the UI");
  for(const name of npmRuns)assert.ok(pkg.scripts[name],`release script runs missing npm script ${name}`);
});

test("icon materialization emits PNG ICO and a structurally valid 256px ICNS",async()=>{
  await execFileAsync(process.execPath,[fileURLToPath(new URL("../scripts/materialize-icon.mjs",import.meta.url))],{cwd:root,windowsHide:true});
  const [png,ico,icns]=await Promise.all([readFile(new URL("../build/icon.png",import.meta.url)),readFile(new URL("../build/icon.ico",import.meta.url)),readFile(new URL("../build/icon.icns",import.meta.url))]);
  assert.equal(png.subarray(0,8).toString("hex"),"89504e470d0a1a0a");assert.equal(png.readUInt32BE(16),256);assert.equal(png.readUInt32BE(20),256);assert.equal(ico.readUInt16LE(2),1);
  assert.equal(icns.subarray(0,4).toString("ascii"),"icns");assert.equal(icns.readUInt32BE(4),icns.length);assert.equal(icns.subarray(8,12).toString("ascii"),"ic08");assert.equal(icns.readUInt32BE(12),icns.length-8);assert.deepEqual(icns.subarray(16),png);
});

// The new UI's build is packed beside the classic's: the files list names it, electron-builder's matcher takes its files (its notices
// among them, which the Licenses page reads in the installed app) and not its sources, and every script that packs the app builds it
// first, as it builds the classic UI.
test("desktop packaging carries the new UI's build and builds it before packing",async()=>{
  const pkg=JSON.parse(await readFile(new URL("../package.json",import.meta.url),"utf8"));
  assert.ok(pkg.build.files.includes("ui-next/dist/**/*"),"the files list names ui-next/dist/**/*");
  const packed=packagedPathFilter(pkg);
  for(const path of ["ui-next/dist/index.html","ui-next/dist/assets/index-N3wU1x00.js","ui-next/dist/assets/index-N3wU1x00.css","ui-next/dist/assets/inter-latin-wght-normal-Dx4kXJAl.woff2","ui-next/dist/third-party-notices.json","ui-next/dist/trebell-code-icon.svg","ui/dist/index.html"])assert.ok(packed(path),`the package leaves out ${path}`);
  for(const path of ["ui-next/src/main.tsx","ui-next/vite.config.ts","ui-next/index.html","ui-next/e2e/shell.spec.js","ui/src/App.jsx"])assert.equal(packed(path),false,`the package takes ${path}`);
  for(const name of ["desktop:dir","desktop:dist:windows","desktop:dist:mac","desktop:dist:linux"]){
    const command=pkg.scripts[name],packs=command.indexOf("electron-builder ");
    for(const step of ["npm run ui:build && ","npm run ui-next:build && "]){const at=command.indexOf(step);assert.ok(at>=0&&at<packs,`${name} must run ${step.replace(/ && $/,"")} before electron-builder`)}
  }
  const release=await readFile(new URL("../scripts/make-windows-release.ps1",import.meta.url),"utf8");
  const builds=release.indexOf('Invoke-Native "npm" @("run","ui-next:build")'),packs=release.indexOf("$UnpackedBuild = Invoke-UnpackedWindowsBuild");
  assert.ok(builds>=0&&packs>=0&&builds<packs,"the release script must build the new UI before it packs the app");
});

// What the package takes in, worked out without building it (scripts/desktop-packed-size.mjs): the production dependencies as
// electron-builder collects them from the installed packages, and the files the list names, with both UIs built fresh into folders of
// their own, each filtered as electron-builder filters them. On a copy of the project on 2026-12-10 it came within 0.2% of what
// electron-builder packed into app.asar (130,716,094 bytes against 130,542,685, the same 251 packages): electron-builder rewrites the
// package.json files it packs. A library used only by the new UI's bundle is a development dependency, so the package does not carry
// it twice (docs/ui-spec/16-performance.md, PERF-BUDGET-04). The limit follows PERF-BUDGET-03: the size measured plus 5%, then it only
// goes down, or up by exactly a measured growth in a commit of its own whose subject says why, recorded here with the sizes.
// First measure (U1-3, 2026-12-10, on Windows): 124.7 MB in all, the production dependencies 117.4 MB (251 packages) and the listed
// files 7.3 MB, of which src 3.8 MB, the classic UI's build 2.4 MB and the new UI's 0.9 MB; the limit is 124.7 MB plus 5%.
const PACKED_LIMIT_MB=130.9;
const megabytes=bytes=>Number((bytes/1048576).toFixed(1));
async function filesUnder(dir){let count=0;for(const entry of await readdir(dir,{withFileTypes:true}))count+=entry.isDirectory()?await filesUnder(join(dir,entry.name)):1;return count}
// The packages the server, the desktop shell and the command line load, as their sources name them in an import, a require or a
// resolve.
async function packagesLoadedBy(dirs){
  const names=new Set();
  const visit=async dir=>{
    for(const entry of await readdir(dir,{withFileTypes:true})){
      const path=join(dir,entry.name);
      if(entry.isDirectory()){await visit(path);continue}
      if(!/\.[cm]?js$/.test(entry.name))continue;
      for(const [,name] of (await readFile(path,"utf8")).matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\bresolve\s*\(\s*|\bimport\s+)["'`]([^"'`.\/][^"'`]*)["'`]/g)){
        if(!name.startsWith("node:"))names.add(name.split("/").slice(0,name.startsWith("@")?2:1).join("/"));
      }
    }
  };
  for(const dir of dirs)await visit(join(root,dir));
  return names;
}

test("what the desktop package takes in stays within its recorded size, and no production dependency is the new UI's alone",{timeout:240_000},async t=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-packed-size-"));
  t.after(()=>rm(home,{recursive:true,force:true,maxRetries:30,retryDelay:100}));
  const { build }=await import("vite");
  const builds={"ui/dist":join(home,"ui-dist"),"ui-next/dist":join(home,"ui-next-dist")};
  // Each build as its script makes it, and the packages it bundles, read from its bundle and the files it read as the new UI's notices
  // are.
  const bundled={};
  for(const [folder,config] of [["ui/dist",join(root,"ui","vite.config.mjs")],["ui-next/dist",join(root,"ui-next","vite.config.ts")]]){
    let buildRoot="";
    await build({configFile:config,logLevel:"warn",build:{outDir:builds[folder],emptyOutDir:true},plugins:[{name:"read-bundled-packages",enforce:"post",configResolved(resolved){buildRoot=resolved.root},
      generateBundle(_options,bundle){
        const {folders}=bundledPackageFolders(bundle,{root:buildRoot,watchFiles:this.getWatchFiles(),moduleIds:[...this.getModuleIds()]});
        bundled[folder]=new Set(folders.map(dir=>JSON.parse(readFileSync(join(dir,"package.json"),"utf8")).name));
      }}]});
  }

  await t.test("its size",async()=>{
    const report=desktopPackedSize({root,builds});
    const listed=Object.fromEntries(Object.entries(report.listed.byEntry).map(([entry,size])=>[entry,megabytes(size.bytes)]));
    console.log("desktop package:",JSON.stringify({totalMB:megabytes(report.bytes),dependenciesMB:megabytes(report.dependencies.bytes),packages:report.dependencies.packages,listedMB:listed}));
    assert.deepEqual(report.dependencies.missing,[],"every production dependency is installed");
    // Both fresh builds are packed whole: every file each build wrote is counted under its entry.
    for(const [folder,dir] of Object.entries(builds))assert.equal(report.listed.byEntry[`${folder}/**/*`]?.files,await filesUnder(dir),`${folder} is packed whole`);
    assert.ok(megabytes(report.bytes)<=PACKED_LIMIT_MB,`the package takes in ${megabytes(report.bytes)} MB, over its limit of ${PACKED_LIMIT_MB} MB. The largest dependencies: ${report.dependencies.largest.slice(0,10).map(([name,bytes])=>`${name} ${megabytes(bytes)} MB`).join(", ")}`);
  });

  // A production dependency is carried in node_modules. One that only the new UI's bundle uses, which the classic UI's bundle and the
  // server, desktop and command line code do not, would be carried twice, so it belongs with the development dependencies.
  await t.test("no production dependency is used only by the new UI's bundle",async()=>{
    const pkg=JSON.parse(await readFile(new URL("../package.json",import.meta.url),"utf8"));
    assert.ok(bundled["ui-next/dist"].has("react")&&bundled["ui/dist"].has("react"),"both builds' packages are read");
    const loaded=await packagesLoadedBy(["src","desktop","bin"]);
    assert.ok(loaded.has("ws")&&loaded.has("@modelcontextprotocol/sdk"),"the server's packages are read");
    const newUiOnly=Object.keys({...pkg.dependencies,...pkg.optionalDependencies}).filter(name=>bundled["ui-next/dist"].has(name)&&!bundled["ui/dist"].has(name)&&!loaded.has(name));
    assert.deepEqual(newUiOnly,[],`production dependencies only the new UI's bundle uses: ${newUiOnly.join(", ")}. Make them development dependencies.`);
  });
});

// The measure counts what electron-builder takes: the project's dependencies and optional dependencies and theirs, each found as Node
// finds it, never a peer or development dependency, a package installed twice once, an optional one that is not installed not at all,
// and one whose files the files list leaves out with none of them; of each package, its files less those electron-builder leaves out of
// every dependency (a README or a test folder at the package's top, a changelog, type declarations); and the files the list names less
// its defaults (type declarations, .gitignore), with a build folder measured from the fresh build given for it in place of the
// checkout's.
test("the packed size counts the production packages and the listed files as electron-builder takes them",async t=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-packed-fixture-"));
  t.after(()=>rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100}));
  const put=async(path,content)=>{const text=typeof content==="number"?"x".repeat(content):JSON.stringify(content);await mkdir(dirname(join(root,path)),{recursive:true});await writeFile(join(root,path),text);return Buffer.byteLength(text)};
  const pkg={name:"fixture",version:"1.0.0",dependencies:{"run-dep":"1.0.0","left-out":"1.0.0"},optionalDependencies:{"not-installed":"1.0.0"},devDependencies:{"dev-dep":"1.0.0"},
    build:{directories:{output:"out",buildResources:"res"},files:["app/**/*","web/dist/**/*","package.json","!**/node_modules/left-out{,/**/*}"]}};
  const manifest=await put("package.json",pkg);
  const shared={name:"shared",version:"1.0.0"};
  const counted=[
    await put("node_modules/run-dep/package.json",{name:"run-dep",version:"1.0.0",dependencies:{inner:"2.0.0",shared:"1.0.0"},peerDependencies:{"peer-only":"1.0.0"}}),
    await put("node_modules/run-dep/index.js",101),
    await put("node_modules/run-dep/lib/README.md",103),
    await put("node_modules/run-dep/node_modules/inner/package.json",{name:"inner",version:"2.0.0",dependencies:{shared:"1.0.0"}}),
    await put("node_modules/run-dep/node_modules/inner/index.js",131),
    await put("node_modules/run-dep/node_modules/inner/node_modules/shared/package.json",shared),
    await put("node_modules/run-dep/node_modules/inner/node_modules/shared/index.js",223),
  ];
  // Left out: a README, a changelog and a test folder at run-dep's top and its type declarations; shared's second copy; the package
  // the files list leaves out; the development and the peer dependency.
  for(const [path,content] of [["node_modules/run-dep/README.md",107],["node_modules/run-dep/CHANGELOG.md",109],["node_modules/run-dep/test/check.js",113],
    ["node_modules/run-dep/lib/types.d.ts",127],["node_modules/run-dep/node_modules/shared/package.json",shared],["node_modules/run-dep/node_modules/shared/index.js",223],
    ["node_modules/left-out/package.json",{name:"left-out",version:"1.0.0"}],["node_modules/left-out/index.js",137],
    ["node_modules/dev-dep/package.json",{name:"dev-dep",version:"1.0.0"}],["node_modules/dev-dep/index.js",139],
    ["node_modules/peer-only/package.json",{name:"peer-only",version:"1.0.0"}],["node_modules/peer-only/index.js",141],
    ["app/types.d.ts",151],["app/.gitignore",157],["web/dist/stale.js",163],["web/src/page.js",167],["res/icon.png",173]])await put(path,content);
  const app=await put("app/main.js",149);
  const fresh=await mkdtemp(join(tmpdir(),"trebell-packed-build-"));
  t.after(()=>rm(fresh,{recursive:true,force:true,maxRetries:8,retryDelay:100}));
  await mkdir(join(fresh,"assets"));await writeFile(join(fresh,"index.html"),"y".repeat(179));await writeFile(join(fresh,"assets","page.js"),"y".repeat(181));
  const report=desktopPackedSize({root,builds:{"web/dist":fresh},platform:"win32"});
  const dependencies=counted.reduce((sum,bytes)=>sum+bytes,0);
  assert.equal(report.dependencies.bytes,dependencies);
  assert.deepEqual(report.dependencies.largest.map(([name])=>name).sort(),["inner@2.0.0","left-out@1.0.0","run-dep@1.0.0","shared@1.0.0"]);
  assert.equal(report.dependencies.packages,4);
  assert.deepEqual(report.dependencies.missing,[],"an optional package that is not installed is not missing");
  assert.deepEqual(report.listed.byEntry,{"app/**/*":{bytes:app,files:1},"web/dist/**/*":{bytes:179+181,files:2},"package.json":{bytes:manifest,files:1}});
  assert.equal(report.bytes,dependencies+app+179+181+manifest);
  // A dependency that is not installed is named.
  await rm(join(root,"node_modules","run-dep","node_modules","inner"),{recursive:true,force:true});
  assert.deepEqual(desktopPackedSize({root,builds:{"web/dist":fresh},platform:"win32"}).dependencies.missing,["inner (for node_modules/run-dep)"]);
});
