// Which release an update of a harness may go to, and which tool it runs (docs/ui-spec/17-harnesses.md HARNESS-UPDATE-01, HARNESS-VERSION-01, S3-23, S3-33;
// src/harness-updates.mjs). The computer and what is out are said in words here: nothing is started or asked.
import test from "node:test";
import assert from "node:assert/strict";
import { harnessInstallOwner, installTool, startedOpenCode } from "../src/harness-install-plan.mjs";
import { entry, HARNESS_RELEASES } from "../src/harness-releases.mjs";
import { createHarnessUpdates, everyRelease, npmWaiting, releaseToOffer } from "../src/harness-updates.mjs";

const NOW=Date.parse("2026-12-25T12:00:00Z"),DAY=86_400_000,PACKAGE={claude:"@anthropic-ai/claude-code",codex:"@openai/codex",grok:"@xai-official/grok"};
const ok=stdout=>({ok:true,stdout});
/** at: the program's path. out: what is out of each package, its newest first. npm: what npm answers to its settings. there: the tools that can be started. */
function world({platform="win32",env={USERPROFILE:"C:\\Users\\ada",LOCALAPPDATA:"C:\\Users\\ada\\AppData\\Local"},out={},times={},npm="before=null\nmin-release-age=null\nmin-release-age-exclude=",there=["npm","bun","pnpm","vp","yarn","volta","brew","winget","mise"],releases=HARNESS_RELEASES,pnpm="10.20.0",scripts={}}={}){
  const ran=[],kept=new Map(),packageOf=(kind,version)=>kind==="opencode"?/^2\./.test(version)?"@opencode/cli":"opencode-ai":PACKAGE[kind],read=path=>scripts[path]??"";
  const updates=createHarnessUpdates({platform,env,releases,now:()=>NOW,nameOf:kind=>({claude:"Claude Code",codex:"Codex",grok:"Grok Build",opencode:"OpenCode"})[kind],packageOf,
    ownerOf:(instance,version)=>{const real=instance.at,paths={found:real,binary:real,real};return {...harnessInstallOwner(instance.kind,{paths,packageName:packageOf(instance.kind,version),command:instance.kind,platform,env,codexHome:"C:\\Users\\ada\\.codex",grokHome:"C:\\Users\\ada\\.grok",exists:path=>/npm\\(?:codex|claude|opencode)\.cmd$/.test(path),read,list:()=>[]}),...paths}},
    newest:(instance,version)=>{const name=packageOf(instance.kind,version);return {key:name,from:"npm",read:async()=>out[name]?.[0]??null}},
    kept:async(key,{read,fresh})=>{if(!kept.has(key)||fresh)kept.set(key,await Promise.resolve().then(read).catch(()=>null));return kept.get(key)},
    run:async(command,args)=>{ran.push([command,...args].join(" "));if(command==="pnpm")return ok(pnpm+"\n");if(args[0]==="config")return ok(npm);const name=args[1];return ok(JSON.stringify({versions:out[name],time:{created:"2025-01-01T00:00:00Z",...times}}))},
    outOf:async name=>Object.fromEntries((out[name]??[]).map(version=>[version,null])),present:command=>there.includes(command),held:()=>false});
  return {ran,updates,find:(kind,at,current,options)=>updates.find({kind,at},current,options)};
}
const seen=({current,latest,newer,canUpdate,by,tool,command,held})=>({current,latest,newer,canUpdate,by,tool,command,held});
const HOME="C:\\Users\\ada",LOCAL=HOME+"\\AppData\\Local",NPM=HOME+"\\AppData\\Roaming\\npm";

test("HARNESS-UPDATE-01 a, LEDGER-HARN-20: a Claude Code of npm's and a Grok Build of WinGet's have Update with their tool's own command, a current Codex has none, and an OpenCode in a folder nothing explains is named with its path",async()=>{
  const w=world({out:{"@anthropic-ai/claude-code":["2.1.331"],"@xai-official/grok":["1.0.42"],"@openai/codex":["0.181.0"],"opencode-ai":["1.18.40"]}});
  const claude=await w.find("claude",NPM+"\\node_modules\\@anthropic-ai\\claude-code\\bin\\claude.exe","2.1.330");
  assert.deepEqual(seen(claude),{current:"2.1.330",latest:"2.1.331",newer:true,canUpdate:true,by:"npm",tool:"npm",command:`npm install -g --prefix ${NPM} --allow-scripts=@anthropic-ai/claude-code @anthropic-ai/claude-code@2.1.331`,held:null});
  const grok=await w.find("grok",LOCAL+"\\Microsoft\\WinGet\\Packages\\xAI.GrokBuild_Microsoft.Winget.Source_8wekyb3d8bbwe\\grok.exe","1.0.41");
  assert.deepEqual(seen(grok),{current:"1.0.41",latest:"1.0.42",newer:true,canUpdate:true,by:"winget",tool:"WinGet",command:"winget upgrade --id xAI.GrokBuild --exact",held:null});
  assert.deepEqual([grok.step.command,grok.step.args,grok.step.pinned,grok.asks],["winget",["upgrade","--id","xAI.GrokBuild","--exact","--silent","--accept-source-agreements","--accept-package-agreements","--disable-interactivity"],false,true]);
  const codex=await w.find("codex",NPM+"\\node_modules\\@openai\\codex\\vendor\\codex.exe","0.181.0");assert.deepEqual([codex.latest,codex.newer],["0.181.0",false]);
  const opencode=await w.find("opencode","D:\\tools\\opencode.exe","1.18.32");assert.deepEqual([seen(opencode),opencode.binary,opencode.step],[{current:"1.18.32",latest:"1.18.40",newer:true,canUpdate:false,by:null,tool:null,command:null,held:null},"D:\\tools\\opencode.exe",null]);
});

test("HARNESS-UPDATE-01 j and P-203: each other tool runs its own command for the release that is offered, where it can be started, and pnpm is told to run the package's script only from 10.4 on",async()=>{
  const out={"opencode-ai":["1.18.40"],"@anthropic-ai/claude-code":["2.1.331"]},run=async(at,options={},kind="claude",current="2.1.330")=>{const w=world({out,...options}),found=await w.find(kind,at,current);return [found.by,found.canUpdate,found.command]};
  assert.deepEqual(await run(HOME+"\\.bun\\bin\\opencode.exe",{},"opencode","1.18.32"),["bun",true,"bun add -g opencode-ai@1.18.40"]);
  assert.deepEqual(await run(LOCAL+"\\pnpm\\claude.exe"),["pnpm",true,"pnpm add -g --allow-build=@anthropic-ai/claude-code @anthropic-ai/claude-code@2.1.331"]);
  assert.deepEqual(await run(LOCAL+"\\pnpm\\claude.exe",{pnpm:"10.3.0"}),["pnpm",true,"pnpm add -g @anthropic-ai/claude-code@2.1.331"]);
  assert.deepEqual(await run(LOCAL+"\\vite-plus\\bin\\claude.exe"),["vite-plus",true,"vp install -g @anthropic-ai/claude-code@2.1.331"]);
  assert.deepEqual(await run(LOCAL+"\\Yarn\\bin\\claude.exe"),["yarn",true,"yarn global add @anthropic-ai/claude-code@2.1.331"]);
  assert.deepEqual(await run("C:\\Program Files\\Volta\\volta-shim.exe"),["volta",true,"volta install @anthropic-ai/claude-code@2.1.331"]);
  const mac={platform:"darwin",env:{HOME:"/Users/ada"}};assert.deepEqual(await run("/opt/homebrew/Caskroom/claude-code/2.1.330/claude",mac),["homebrew",true,"brew upgrade --cask claude-code"]);
  assert.deepEqual(await run("/opt/homebrew/Cellar/opencode/1.18.32/bin/opencode",mac,"opencode","1.18.32"),["homebrew",true,"brew upgrade opencode"]);
  assert.deepEqual(await run("/Users/ada/.local/share/mise/installs/claude/2.1.330/claude",mac),["mise",true,"mise upgrade claude"]);
  assert.deepEqual(await run("/Users/ada/.local/share/mise/installs/npm-anthropic-ai-claude-code/2.1.330/bin/claude",{...mac}),["mise",true,"mise upgrade npm-anthropic-ai-claude-code"]);
  // Without the tool the command is the person's to run.
  assert.deepEqual(await run(HOME+"\\.bun\\bin\\claude.exe",{there:["npm"]}),["bun",false,"bun add -g @anthropic-ai/claude-code@2.1.331"]);
});

test("P-203: mise's own name for a tool is the one it wrote down beside it, and a name that is none is not used",()=>{
  const at="/Users/ada/.local/share/mise/installs/npm-anthropic-ai-claude-code/2.1.330/bin/claude",folder="/Users/ada/.local/share/mise/installs/npm-anthropic-ai-claude-code",name=files=>installTool({method:"manual",by:"mise"},{paths:{real:at},read:path=>files[path]??""}).name;
  assert.equal(name({[folder+"/.mise.backend.toml"]:'short = "npm:@anthropic-ai/claude-code"\nexplicit_backend = true\n'}),"npm:@anthropic-ai/claude-code");
  assert.equal(name({[folder+"/.mise.backend"]:"npm:@anthropic-ai/claude-code\nnpm:@anthropic-ai/claude-code\n1\n"}),"npm:@anthropic-ai/claude-code");
  assert.equal(name({}),"npm-anthropic-ai-claude-code");assert.equal(name({[folder+"/.mise.backend"]:"--help; rm\n"}),null);
  assert.equal(installTool({method:"manual",by:"mise"},{paths:{real:"/opt/homebrew/Cellar/mise/2026.10.1/bin/mise"},read:()=>""}).name,null,"a shim does not say");
});

test("HARNESS-UPDATE-01 d and P-259: npm told to wait seven days offers the newest release it takes and names the day of the newer one, its list of exceptions counts, and a date it is held at names no day",async()=>{
  const ago=days=>new Date(NOW-days*DAY).toISOString(),out={"@openai/codex":["0.183.0","0.182.0","0.181.0","0.184.0-alpha.1"]},times={"0.183.0":ago(2),"0.182.0":ago(9),"0.181.0":ago(30),"0.184.0-alpha.1":ago(1)};
  const at=NPM+"\\node_modules\\@openai\\codex\\vendor\\codex.exe",find=async(npm,current="0.181.0")=>{const w=world({out,times,npm});return await w.find("codex",at,current)};
  const waits=await find("before=null\nmin-release-age=7\nmin-release-age-exclude=");assert.deepEqual([waits.latest,waits.newer,waits.held],["0.182.0",true,{version:"0.183.0",fromMs:NOW+5*DAY}]);
  const newest=await find("before=null\nmin-release-age=7\nmin-release-age-exclude=","0.182.0");assert.deepEqual([newest.latest,newest.newer,newest.held.version],["0.182.0",false,"0.183.0"]);
  for(const excluded of ["@openai/codex","left-pad,@openai/*"])assert.deepEqual([(await find(`before=null\nmin-release-age=7\nmin-release-age-exclude=${excluded}`)).latest],["0.183.0"]);
  const dated=await find(`before=${new Date(NOW-20*DAY).toString()}\nmin-release-age=null\nmin-release-age-exclude=`);assert.deepEqual([dated.latest,dated.newer,dated.held],["0.181.0",false,{version:"0.183.0",fromMs:null}]);
  // An npm that does not know the setting takes what is newest, with one question to it.
  const w=world({out,times,npm:"undefined"}),plain=await w.find("codex",at,"0.181.0");assert.deepEqual([plain.latest,plain.held,w.ran],["0.183.0",null,["npm config get before min-release-age min-release-age-exclude"]]);
  assert.equal(npmWaiting("before=null\nmin-release-age=0\nmin-release-age-exclude=","x"),null);
});

test("HARNESS-VERSION-01 a, d, P-204 and P-276: an update goes to no release with a known fault, a tool that takes only the newest has none then, and one that runs such a release gets the release that is named in its place",async()=>{
  const releases={...HARNESS_RELEASES,codex:entry("Codex",[0,117,0],{older:"broken",faults:{"0.183.0":"0.182.0"}})},out={"@openai/codex":["0.183.0","0.182.0","0.181.0"]},at=NPM+"\\node_modules\\@openai\\codex\\vendor\\codex.exe",own=HOME+"\\.codex\\packages\\standalone\\current\\codex.exe";
  const w=world({out,releases}),before=await w.find("codex",at,"0.181.0");assert.deepEqual([before.latest,before.newer,before.held],["0.182.0",true,null]);assert.match(before.command,/@openai\/codex@0\.182\.0$/);
  const newest=await w.find("codex",own,"0.181.0");assert.deepEqual([newest.by,newest.latest,newest.newer],["own",null,false],"codex update would bring the one with the fault");
  const back=await w.find("codex",at,"0.183.0");assert.deepEqual([back.latest,back.newer,back.canUpdate,back.step.args.at(-1)],["0.182.0",true,true,"@openai/codex@0.182.0"]);
  const byHand=await w.find("codex",own,"0.183.0");assert.deepEqual([byHand.latest,byHand.newer,byHand.canUpdate,byHand.command],["0.182.0",true,false,null],"Codex's own update takes no version");
  const claude=world({out:{"@anthropic-ai/claude-code":["2.1.331"]},releases:{...HARNESS_RELEASES,claude:entry("Claude Code",[2,1,276],{older:"unknown",faults:{"2.1.330":"2.1.331"}})}}),named=await claude.find("claude",HOME+"\\.local\\bin\\claude.exe","2.1.330");assert.deepEqual(named.step.args,["install","2.1.331"]);
  const old=await w.find("codex",at,"0.110.0");assert.deepEqual([old.latest,old.newer],["0.182.0",true]);
});

test("HARNESS-UPDATE-01: an OpenCode stays in its line, one past what works goes back to the last line that does, and its own script's is told who installed it, also behind a small script that only starts it (P-252)",async()=>{
  const out={"opencode-ai":["1.18.40"],"@opencode/cli":["2.2.5"]},own=HOME+"\\.opencode\\bin\\opencode.exe",w=world({out});
  const one=await w.find("opencode",own,"1.18.32");assert.deepEqual([one.by,one.tool,one.latest,one.step.args],["own","OpenCode","1.18.40",["upgrade","1.18.40","--method","curl"]]);
  const two=await w.find("opencode",NPM+"\\node_modules\\@opencode\\cli\\bin\\opencode.exe","2.0.24");assert.deepEqual([two.latest,two.step.args.at(-1)],["2.2.5","@opencode/cli@2.2.5"]);
  const late=await w.find("opencode",NPM+"\\node_modules\\@opencode\\cli\\bin\\opencode.exe","3.1.0");assert.deepEqual([late.latest,late.newer,late.step.args.at(-1)],["2.2.5",true,"@opencode/cli@2.2.5"]);
  const home="/home/ada",at=home+"/bin/opencode",script='#!/bin/sh\n# the one I use\nexec "$HOME/.opencode/bin/opencode" "$@"\n',read=()=>script;assert.equal(startedOpenCode(at,{home,platform:"linux",read}),home+"/.opencode/bin/opencode");
  for(const other of ['#!/bin/sh\ncd /srv\nexec "$HOME/.opencode/bin/opencode" "$@"\n','#!/bin/sh\nexec "$HOME/.opencode/bin/opencode" --print-logs "$@"\n','#!/bin/sh\nexec "/srv/.opencode/bin/opencode" "$@"\n','#!/bin/sh\nexec "$HOME/.opencode/bin/opencode" "$@" && rm -rf "$HOME"\n',""])assert.equal(startedOpenCode(at,{home,platform:"linux",read:()=>other}),null,other);
  assert.equal(startedOpenCode("C:\\bin\\opencode.cmd",{home:HOME,platform:"win32",read:()=>'@echo off\r\n"%USERPROFILE%\\.opencode\\bin\\opencode.exe" %*\r\n'}),HOME+"\\.opencode\\bin\\opencode.exe");
});

test("HARNESS-UPDATE-01: a tool that had nothing newer to give says so until its maker's next release, and only for that program",async()=>{
  const out={"@xai-official/grok":["1.0.42"]},w=world({out}),at=LOCAL+"\\Microsoft\\WinGet\\Packages\\xAI.GrokBuild_Microsoft.Winget.Source_8wekyb3d8bbwe\\grok.exe";
  assert.equal((await w.find("grok",at,"1.0.41")).canUpdate,true);w.updates.hadNothing({kind:"grok",at},"1.0.41","1.0.42");const late=await w.find("grok",at,"1.0.41");assert.deepEqual([late.newer,late.canUpdate,late.toolBehind],[true,false,true]);
  assert.equal((await w.find("grok",NPM+"\\node_modules\\@xai-official\\grok\\bin\\grok.exe","1.0.41")).toolBehind,undefined);
  out["@xai-official/grok"]=["1.0.43"];const next=await w.find("grok",at,"1.0.41",{fresh:true});assert.deepEqual([next.latest,next.canUpdate,next.toolBehind],["1.0.43",true,undefined]);
});

test("HARNESS-UPDATE-01: of the releases that are out, a prerelease, one past the channel's newest, one of another line and one that was taken back are never offered",()=>{
  const out=everyRelease(JSON.stringify({versions:["1.0.0","1.2.0","1.3.0","2.0.0","1.4.0-beta.1"],time:{"1.0.0":"2026-01-01T00:00:00Z","1.2.0":"2026-02-01T00:00:00Z","1.2.5":"2026-02-03T00:00:00Z","1.3.0":"2026-03-01T00:00:00Z"}}));
  assert.deepEqual(Object.keys(out),["1.0.0","1.2.0","1.3.0","2.0.0"]);assert.equal(out["2.0.0"],null);
  assert.equal(releaseToOffer(out,{latest:"1.2.0"}).version,"1.2.0");assert.equal(releaseToOffer(out,{latest:"2.0.0",line:1}).version,"1.3.0");assert.equal(releaseToOffer(out,{latest:"2.0.0",line:1,works:version=>version!=="1.3.0"}).version,"1.2.0");assert.equal(releaseToOffer({},{}).version,null);
});
