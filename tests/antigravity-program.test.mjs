// The Antigravity Google lists today: its own command line program (a plain .exe for Windows, a .tar.gz of the one file elsewhere) from the
// bucket Google's own installer uses. It is installed, checked, started and signed in to in its own way, beside the server it replaces
// (antigravity-runtime-installer.test.mjs). The list and the files come from a stand-in server on this computer, in place of the internet.
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { access, mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { antigravityEnvironment, antigravityHome, antigravitySignInState, signInAntigravityProfile } from "../src/antigravity-auth.mjs";
import { antigravityArgs, installedAntigravity } from "../src/antigravity-program.mjs";
import { ACP_REGISTRY_URL, installAntigravityRuntime, readAntigravityInstall, unpackProgram } from "../src/antigravity-runtime-installer.mjs";
import { acpSession, onCleanup, scriptedAcp, select } from "./fixtures/scripted-acp.mjs";

const SCRIPTED=fileURLToPath(new URL("./fixtures/scripted-acp-agent.mjs",import.meta.url)),MB=1048576,VERSION="1.6.2";
const BUCKET="https://storage.googleapis.com/antigravity-public/antigravity-cli/1.6.2-5702762789470208/";
const FORMS={
  windows:{platform:"win32",arch:"x64",target:"windows-x86_64",archive:BUCKET+"windows-x64/cli_windows_x64.exe",cmd:"./cli_windows_x64.exe",name:"agy.exe"},
  linux:{platform:"linux",arch:"x64",target:"linux-x86_64",archive:BUCKET+"linux-x64/cli_linux_x64.tar.gz",cmd:"./antigravity",name:"agy"},
  mac:{platform:"darwin",arch:"arm64",target:"darwin-aarch64",archive:BUCKET+"darwin-arm/cli_mac_arm64.tar.gz",cmd:"./antigravity",name:"agy"},
};
const sha256=bytes=>createHash("sha256").update(bytes).digest("hex"),gone=path=>access(path).then(()=>false,()=>true);
const says=(name="Antigravity ACP Server",version=VERSION)=>({protocolVersion:1,agentInfo:{name,version},agentCapabilities:{}});

// A tar of the entries given ([name, bytes, type]), as tar writes one.
function tarOf(entries){
  const blocks=entries.flatMap(([name,bytes,type="0"])=>{
    const header=Buffer.alloc(512);header.write(name,0,100);header.write("0000755\0",100);header.write(bytes.length.toString(8).padStart(11,"0")+"\0",124);header.write(type,156);header.write("ustar\0",257);
    return [header,bytes,Buffer.alloc((512-bytes.length%512)%512)];
  });
  return Buffer.concat([...blocks,Buffer.alloc(1024)]);
}
const program=Buffer.from("the program "+"x".repeat(200_000)),packed=form=>form.platform==="win32"?program:gzipSync(tarOf([["./",Buffer.alloc(0),"5"],["PaxHeader/antigravity",Buffer.from("30 mtime=1766360000.1234567890\n"),"x"],["antigravity",program]]));

async function world(t){
  const root=await mkdtemp(join(tmpdir(),"trebell-agy-program-"));onCleanup(t,()=>rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:100}));
  const env={TREBELL_HOME:join(root,"trebell-home")},runtimes=join(env.TREBELL_HOME,"agent-runtimes","antigravity");return {root,env,runtimes,current:join(runtimes,"current")};
}
// One install, with the list and its files on a server of this computer's. entry: more fields of this computer's entry.
async function install(t,w,form,{bytes=packed(form),entry={},version=VERSION,initialize=says("Antigravity ACP Server",version),freeBytes=()=>64*1024*MB}={}){
  const asked=[],launches=[],listed={archive:form.archive,cmd:form.cmd,sha256:sha256(bytes),args:["acp","--process-per-session"],...entry};
  const server=createServer((req,res)=>{asked.push(req.url);if(req.url==="/list")return res.end(JSON.stringify({agents:[{id:"antigravity-acp",version,distribution:{binary:{[form.target]:listed}}}]}));res.setHeader("content-length",bytes.length);res.end(bytes)});
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));onCleanup(t,()=>server.close());const at=`http://127.0.0.1:${server.address().port}`;
  const scenario=join(w.root,`scenario-${launches.length}-${Date.now()}.json`);await writeFile(scenario,JSON.stringify({initialize}));
  const spawnProcess=({command,args,cwd,env,stdio})=>{launches.push({command,args,cwd,env});return spawn(process.execPath,[SCRIPTED,...args],{cwd,env:{...env,TREBELL_ACP_SCENARIO:scenario},stdio,windowsHide:true})};
  const launchEnv={...process.env,GEMINI_API_KEY:"AIzaSyTrebellFixtureKey0123456789abcdef",AGY_ADC_AUTH:"true"};
  try{
    const result=await installAntigravityRuntime({env:w.env,platform:form.platform,arch:form.arch,launchEnv,spawnProcess,freeBytes,fetchImpl:(url,options)=>fetch(at+(url===ACP_REGISTRY_URL?"/list":new URL(url).pathname),options)});
    return {result,asked,launches,error:null};
  }catch(error){return {result:null,asked,launches,error}}
}
const leftovers=async w=>(await readdir(w.runtimes).catch(()=>[])).filter(name=>name!=="current");

for(const [name,form] of Object.entries(FORMS))test(`Google's own program for ${name} is installed as it is listed today: checked, started once as an agent in a home of its own, then put in place under one name`,async t=>{
  const w=await world(t),{result,error,asked,launches}=await install(t,w,form);assert.equal(error,null,String(error?.message));
  assert.deepEqual(asked,["/list",new URL(form.archive).pathname]);assert.equal(result.binary,join(w.current,form.name));assert.ok((await readFile(result.binary)).equals(program),"the program is whole");
  const [{command,args,cwd,env},...more]=launches;assert.equal(more.length,0);assert.equal(basename(command),form.name);assert.equal(cwd,dirname(command));
  assert.deepEqual(args.slice(0,3),["acp","--process-per-session","--gemini-dir"]);assert.ok(basename(args[3]).startsWith("trebell-antigravity-check-"));assert.ok(await gone(args[3]),"its throwaway home is gone");
  assert.deepEqual([env.GEMINI_API_KEY,env.AGY_ADC_AUTH,env.AGY_CLI_FORCE_FILE_TOKEN_STORAGE,env.AGY_CLI_DISABLE_AUTO_UPDATE],[undefined,undefined,"true","true"],"no key and no switch of the person's reaches it, and it neither uses their keychain nor updates itself");
  const {version,source,sha256:sum}=await readAntigravityInstall({env:w.env});assert.deepEqual([version,source,sum],[VERSION,"acp-registry",sha256(packed(form))]);assert.deepEqual(await leftovers(w),[]);
  assert.equal(installedAntigravity(w.env,form.platform),result.binary);assert.deepEqual(antigravityArgs(result.binary,{home:"/home/agy",platform:form.platform}),["acp","--process-per-session","--gemini-dir","/home/agy"]);
});

test("a program is fetched only over https from the bucket, the product and the version Google lists it under, and nothing else on that host or in the list counts",async t=>{
  const w=await world(t),form=FORMS.windows,file="windows-x64/cli_windows_x64.exe",number="5702762789470208";
  const elsewhere=[
    BUCKET.replace("https:","http:")+file,`https://storage.googleapis.com/someone-else/antigravity-cli/1.6.2-${number}/${file}`,`https://storage.googleapis.com/antigravity-public/antigravity-hub/1.6.2-${number}/${file}`,
    `https://storage.googleapis.com/antigravity-public/antigravity-cli/1.6.1-${number}/${file}`,`https://storage.googleapis.com/antigravity-public/antigravity-cli/1.6.2-${number}/../../../someone-else/${file}`,
    `https://storage.googleapis.com/antigravity-public/antigravity-cli/1x6x2-${number}/${file}`,`https://storage.googleapis.com.example.com/antigravity-public/antigravity-cli/1.6.2-${number}/${file}`,`https://antigravity-public.storage.googleapis.com/antigravity-cli/1.6.2-${number}/${file}`,
    BUCKET.replace("https://","https://someone@")+file,BUCKET.replace(".com/",".com:8443/")+file,BUCKET+file+"?alt=other",BUCKET+"windows-x64/setup.exe","https://dl.google.com.example.com/agy.zip","https://example.com/cli_windows_x64.exe",
  ];
  for(const archive of elsewhere){
    const {error,asked,launches}=await install(t,w,form,{entry:{archive}});
    assert.equal(error?.message,"The Antigravity download is not on Google's download site, so Trebell Code did not download it.",archive);assert.deepEqual([asked,launches.length],[["/list"],0],archive);
  }
  for(const cmd of ["./setup.exe","./cli_windows_x64.exe.cmd","cmd.exe"])assert.equal((await install(t,w,form,{entry:{cmd}})).error?.message,"The Antigravity release names a program Trebell Code does not expect, so nothing was installed.",cmd);
  const other=await install(t,w,form,{entry:{args:["--dangerously-skip-permissions"]}});assert.equal(other.error,null);assert.deepEqual(other.launches[0].args.slice(0,3),["acp","--process-per-session","--gemini-dir"],"the list's own arguments are not taken");
});

test("a program with no checksum in the list, or another than the file's, is never started, nor is one that says it is something else",async t=>{
  const w=await world(t),form=FORMS.windows,none=await install(t,w,form,{entry:{sha256:undefined}});
  assert.equal(none.error?.message,"The Google Antigravity 1.6.2 release for this computer lists no checksum, so Trebell Code cannot check its download. Nothing was installed.");assert.deepEqual(none.asked,["/list"]);
  const wrong=await install(t,w,form,{entry:{sha256:sha256("another file")}});assert.match(wrong.error?.message,/^The Google Antigravity 1\.6\.2 download is not the file its release lists/);assert.equal(wrong.launches.length,0);
  for(const [initialize,said] of [[says("antigravity-acp"),"antigravity-acp 1.6.2"],[says(undefined,"1.6.1"),"Antigravity ACP Server 1.6.1"]])assert.equal((await install(t,w,form,{initialize})).error?.message,`The downloaded Antigravity started as ${said}, not as Google Antigravity 1.6.2. Nothing was installed.`);
  assert.ok(await gone(w.current));assert.deepEqual(await leftovers(w),[]);
});

test("the room a program needs is its own size, and what an archive of one unpacks to",async t=>{
  const w=await world(t),plain=await install(t,w,FORMS.windows,{freeBytes:()=>100*MB});assert.match(plain.error?.message,/needs 513 MB free on the drive that holds .+ to install \(its 1 MB download, and 512 MB to spare\)/);
  const big=Buffer.alloc(5*MB),bytes=gzipSync(tarOf([["antigravity",big]])),form=FORMS.linux,room=await install(t,w,form,{bytes,freeBytes:()=>514.5*MB});
  assert.match(room.error?.message,/needs 518 MB free on the drive that holds .+ to install \(its 1 MB download and the 5 MB it unpacks to, and 512 MB to spare\)/);assert.equal(room.launches.length,0);
  const other=await install(t,w,form,{bytes:gzipSync(tarOf([["README.md",Buffer.from("no program")]]))});assert.equal(other.error?.message,"The Google Antigravity 1.6.2 download is missing the program Antigravity runs. Nothing was installed.");
  // The name of an entry is only compared: where it says it goes counts for nothing.
  const archive=join(w.root,"odd.tar.gz"),out=join(w.root,"out");await writeFile(archive,gzipSync(tarOf([["../../elsewhere/antigravity",program]])));
  assert.equal(await unpackProgram(archive,"antigravity",out),true);assert.ok((await readFile(out)).equals(program));assert.ok(await gone(join(w.root,"..","elsewhere")));
  await writeFile(archive,gzipSync(tarOf([["antigravity",program]]).subarray(0,100_000)));await assert.rejects(unpackProgram(archive,"antigravity",join(w.root,"cut")),/ends in the middle of its program/);
});

test("the server installed before Google's program goes on as it was, with its own arguments and sign-in, until an update puts the program in its place, which needs a sign-in of its own",async t=>{
  const w=await world(t),home=antigravityHome(w.env),server=join(w.current,"agy_acp_server.exe");
  await mkdir(w.current,{recursive:true});await writeFile(server,"the server");await mkdir(join(home,"antigravity-acp"),{recursive:true});
  await writeFile(join(home,"antigravity-acp","settings.json"),JSON.stringify({auth:{type:"oauth-personal"}}));await writeFile(join(home,"antigravity-acp","acp_token.json"),"fixture");
  assert.equal(installedAntigravity(w.env,"win32"),server);assert.deepEqual(antigravityArgs(server,{home,platform:"win32"}),[]);assert.deepEqual(antigravityArgs(server.replace(/exe$/,"par"),{home,platform:"linux"}),["--uid="]);
  const state=()=>antigravitySignInState({env:w.env,platform:"win32"});assert.equal((await state()).signedIn,true);
  const {error}=await install(t,w,FORMS.windows);assert.equal(error,null,String(error?.message));assert.equal(installedAntigravity(w.env,"win32"),join(w.current,"agy.exe"));assert.ok(await gone(server));
  assert.deepEqual(await state(),{method:null,token:false,signedIn:false});
});

test("a sign-in to Google's program is noted once it went through, and forgotten when the program says it is signed out",{timeout:60_000},async t=>{
  const w=await world(t),platform=process.platform,binary=join(w.current,platform==="win32"?"agy.exe":"agy");await mkdir(w.current,{recursive:true});await writeFile(binary,"the program");
  const fx=await scriptedAcp(t,{initialize:{...says(),authMethods:[{id:"oauth-personal",name:"Continue with Google"}]},signIn:{methodId:"oauth-personal"},sessionNew:{configOptions:[select("model","model","gemini-4-carbon",["gemini-4-carbon"])]}});
  const manager=new AgentRuntimeManager({env:{...process.env,...w.env}}),instance=manager.instances().find(item=>item.kind==="antigravity"),env=antigravityEnvironment({...fx.env},{home:antigravityHome(w.env)});
  const runtimes={env:w.env,platform,executable:()=>manager.executable(instance),childEnv:()=>env,acpArgs:()=>fx.args,rememberAcpSessionModels(){}};
  assert.deepEqual(manager.acpArgs(instance),["acp","--process-per-session","--gemini-dir",antigravityHome(w.env)]);
  const state=()=>antigravitySignInState({env:w.env,platform});assert.equal((await state()).signedIn,false);
  runtimes.executable=()=>process.execPath;const signed=await signInAntigravityProfile(runtimes,instance);assert.deepEqual([signed.methodId,signed.changed],["oauth-personal",true]);assert.deepEqual(await state(),{method:"oauth-personal",token:true,signedIn:true});
  // The note does not outlive the sign-in: a session the program refuses for want of one takes it away.
  const out=await scriptedAcp(t,{initialize:says(),signIn:{methodId:"oauth-personal"}}),{session}=acpSession(t,out,{runtime:"antigravity",env:{...out.env,GEMINI_HOME:antigravityHome(w.env)}});
  await assert.rejects(session.start(),/Antigravity is not signed in/);assert.equal((await state()).signedIn,false);
});

test("a thread that ran on one of the server's models, one for each Thinking level, goes on with that model in Google's program",{timeout:60_000},async t=>{
  const fx=await scriptedAcp(t,{initialize:says(),sessionNew:{configOptions:[select("model","model","gemini-4-carbon",["gemini-4-carbon","gemini-3.8-flash"])]}});
  const start=async model=>{const {session}=acpSession(t,fx,{runtime:"antigravity"});await session.start({model});return session.model};
  assert.equal(await start("gemini-3.8-flash-high"),"gemini-3.8-flash");assert.equal(await start("gemini-4-carbon"),"gemini-4-carbon");await assert.rejects(start("gemini-9-high"),/cannot use the model 'gemini-9-high'/);
});
