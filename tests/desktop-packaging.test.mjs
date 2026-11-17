import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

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
