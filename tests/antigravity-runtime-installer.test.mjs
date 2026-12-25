// Trebell Code installs Antigravity's ACP runtime from the ACP registry's entry for this machine (antigravity-runtime-installer.mjs),
// and the runtime in place stays unchanged unless every step passes: the drive has room for the download and for each file it
// unpacks, the download has the SHA-256 the registry lists beside it (an entry without one is refused), it holds agy_acp_server with
// localharness_external beside it, and the new runtime starts and says it is antigravity-acp at the registry's version. The
// unpacked folder is then moved into place, not copied; on Windows a runtime a running chat
// holds is not replaced, and the person is told what frees it. Here the registry and the download are fakes, the
// archive a real zip that extract-zip unpacks, and the runtime started a stand-in for Antigravity's server (fixtures/
// antigravity-acp-agent.mjs, or fixtures/scripted-acp-agent.mjs for one that says it is another agent).
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { access, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateRawSync } from "node:zlib";
import extractZip from "extract-zip";
import { ACP_REGISTRY_URL, antigravityCopy, antigravityRegistryTarget, installAntigravityRuntime, readAntigravityInstall, removeAntigravityCopy, zipUnpackedBytes } from "../src/antigravity-runtime-installer.mjs";

const AGY=fileURLToPath(new URL("./fixtures/antigravity-acp-agent.mjs",import.meta.url)),SCRIPTED=fileURLToPath(new URL("./fixtures/scripted-acp-agent.mjs",import.meta.url));
const ARCHIVE="https://dl.google.com/agy-extensions/releases/windows/agy-acp-server-fixture-windows-x86_64.zip",MB=1048576;
const VERSION="1.4.3-fixture";// what the stand-in says it is (antigravity-acp-agent.mjs)
const RUNTIME={"agy_acp_server.exe":"stand-in server","localharness_external.exe":"stand-in helper"};
const sha256=bytes=>createHash("sha256").update(bytes).digest("hex");
const inside=(path,root)=>{const rel=relative(resolve(root),resolve(path));return Boolean(rel)&&!rel.startsWith("..")};
const gone=path=>access(path).then(()=>false,()=>true);

test("Antigravity ACP registry target matches supported platform/architecture names",()=>{
  assert.equal(antigravityRegistryTarget("win32","x64"),"windows-x86_64");
  assert.equal(antigravityRegistryTarget("win32","arm64"),"windows-aarch64");
  assert.equal(antigravityRegistryTarget("darwin","arm64"),"darwin-aarch64");
  assert.equal(antigravityRegistryTarget("linux","x64"),"linux-x86_64");
  assert.equal(antigravityRegistryTarget("freebsd","x64"),null);
});

// A zip of the files given ({name: text or bytes}), stored uncompressed, or deflated (deflate) as Google's archives are, as
// extract-zip reads one.
function zipOf(files,{deflate=false}={}){
  const parts=[],directory=[];let offset=0;
  for(const [name,text] of Object.entries(files)){
    const data=Buffer.from(text),stored=deflate?deflateRawSync(data):data,method=deflate?8:0,fileName=Buffer.from(name),crc=crc32(data);
    const local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(20,4);local.writeUInt16LE(method,8);local.writeUInt32LE(crc,14);local.writeUInt32LE(stored.length,18);local.writeUInt32LE(data.length,22);local.writeUInt16LE(fileName.length,26);
    const central=Buffer.alloc(46);central.writeUInt32LE(0x02014b50,0);central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);central.writeUInt16LE(method,10);central.writeUInt32LE(crc,16);central.writeUInt32LE(stored.length,20);central.writeUInt32LE(data.length,24);central.writeUInt16LE(fileName.length,28);central.writeUInt32LE(offset,42);
    parts.push(local,fileName,stored);directory.push(central,fileName);offset+=30+fileName.length+stored.length;
  }
  const centralBytes=Buffer.concat(directory),end=Buffer.alloc(22),count=Object.keys(files).length;
  end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(count,8);end.writeUInt16LE(count,10);end.writeUInt32LE(centralBytes.length,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...parts,centralBytes,end]);
}

// A Trebell home of the test's own, with what each install there did: the registry and download requests, whether the download's
// body was read, and each start of the new runtime (its command, folder and launch environment, and what the stand-in logged).
async function home(t){
  const root=await mkdtemp(join(tmpdir(),"trebell-antigravity-install-")),holders=[];
  t.after(async()=>{for(const holder of holders)await stopProcess(holder);await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})});
  const runtimes=join(root,"trebell-home","agent-runtimes","antigravity");
  return {root,holders,runtimes,current:join(runtimes,"current"),temp:join(root,"tmp"),env:{TREBELL_HOME:join(root,"trebell-home")}};
}
async function stopProcess(child){
  if(child.exitCode!==null||child.signalCode!==null)return;
  const exited=new Promise(resolve=>child.once("exit",resolve));child.kill();await Promise.race([exited,new Promise(resolve=>setTimeout(resolve,5000))]);
}

// One install into the home: the registry lists entry fields (version, sha256, ...) over a windows-x86_64 entry for the zip of files,
// whose download says its size; the new runtime's start runs agent (with scenario or initialize) in place of agy_acp_server.exe.
async function install(fx,{files=RUNTIME,deflate=false,version=VERSION,entry={},scenario={},agent=AGY,initialize=null,freeBytes=()=>64*1024*MB,extractImpl=extractZip,answer=null,...more}={}){
  const bytes=zipOf(files,{deflate}),requests=[],download={read:false,cancelled:false},launches=[],stamp=Date.now()+"-"+Math.random().toString(36).slice(2);
  const scenarioPath=join(fx.root,`scenario-${stamp}.json`),logPath=join(fx.root,`agent-${stamp}.jsonl`);
  await writeFile(scenarioPath,JSON.stringify(agent===SCRIPTED?{initialize}:scenario));
  const registry={agents:[{id:"antigravity-acp",version,distribution:{binary:{"windows-x86_64":{archive:ARCHIVE,cmd:"./agy_acp_server.exe",sha256:sha256(bytes),...entry}}}}]};
  const fetchImpl=async(url,options)=>{
    requests.push(String(url));if(answer)return await answer({url:String(url),bytes,registry,signal:options?.signal});
    if(url===ACP_REGISTRY_URL)return {ok:true,json:async()=>registry};
    return {ok:true,status:200,headers:new Headers({"content-length":String(bytes.length)}),body:new ReadableStream({pull(controller){download.read=true;controller.enqueue(new Uint8Array(bytes));controller.close()},cancel(){download.cancelled=true}},{highWaterMark:0})};
  };
  const spawnProcess=({command,args,cwd,env,stdio})=>{
    launches.push({command,args,cwd,temp:env.TEMP,geminiHome:env.GEMINI_HOME,key:env.GEMINI_API_KEY??null});
    return spawn(process.execPath,[agent,...args],{cwd,env:{...env,TREBELL_AGY_SCENARIO:scenarioPath,TREBELL_AGY_LOG:logPath,TREBELL_ACP_SCENARIO:scenarioPath},stdio,windowsHide:true});
  };
  // The profile's launch environment, as the runtime manager gives it: Antigravity's home in Trebell and a saved key among it.
  const launchEnv={...process.env,TEMP:fx.temp,TMP:fx.temp,GEMINI_HOME:join(fx.root,"antigravity-home"),GEMINI_API_KEY:"AIzaSyTrebellFixtureKey0123456789abcdef"};
  let result=null,error=null;
  try{result=await installAntigravityRuntime({env:fx.env,fetchImpl,platform:"win32",arch:"x64",extractImpl,launchEnv,spawnProcess,freeBytes,...more})}catch(caught){error=caught}
  let logged=[];try{logged=(await readFile(logPath,"utf8")).trim().split("\n").filter(Boolean).map(line=>JSON.parse(line))}catch{}
  return {result,error,bytes,requests,download,launches,logged};
}
// What is left in the runtimes folder: current alone once an install has ended, never an install's or a replaced runtime's folder.
const leftovers=async fx=>(await readdir(fx.runtimes).catch(()=>[])).filter(name=>name!=="current");

test("an install checks the download against the registry's SHA-256, starts the new runtime once, and moves it into place",async t=>{
  const fx=await home(t);let unpacked=null;
  // The file extract-zip unpacked, to tell whether the installed one is it (moved) or a copy, by ids read as BigInts (as Numbers
  // two files' NTFS ids can be one).
  const extractImpl=async(archive,options)=>{await extractZip(archive,options);unpacked=await stat(join(options.dir,"agy_acp_server.exe"),{bigint:true})};
  const {result,error,requests,launches,logged}=await install(fx,{extractImpl});
  assert.equal(error,null,String(error?.message));
  assert.deepEqual(requests,[ACP_REGISTRY_URL,ARCHIVE]);
  assert.equal(result.version,VERSION);assert.equal(result.binary,join(fx.current,"agy_acp_server.exe"));
  assert.equal(await readFile(join(fx.current,"agy_acp_server.exe"),"utf8"),"stand-in server");
  assert.equal(await readFile(join(fx.current,"localharness_external.exe"),"utf8"),"stand-in helper");
  assert.equal((await stat(join(fx.current,"agy_acp_server.exe"),{bigint:true})).ino,unpacked.ino,"the unpacked file was moved into place, not copied");
  const metadata=await readAntigravityInstall({env:fx.env});
  assert.equal(metadata.source,"acp-registry");assert.equal(metadata.target,"windows-x86_64");assert.equal(metadata.version,VERSION);
  assert.match(metadata.sha256,/^[0-9a-f]{64}$/);
  assert.deepEqual(await leftovers(fx),[],"no install or replaced runtime folder is left");
  // Its one start: the new folder's server, run from that folder, before it was moved into place.
  assert.equal(launches.length,1,"the new runtime was started once");
  const [launch]=launches;
  assert.equal(basename(launch.command),"agy_acp_server.exe");assert.equal(launch.cwd,dirname(launch.command));
  assert.ok(inside(launch.command,fx.runtimes)&&!inside(launch.command,fx.current),`started from the install's own folder, not current: ${launch.command}`);
  assert.deepEqual(logged.map(item=>item.method),["initialize"],"the check asks initialize and nothing else");
  // In a throwaway home with no key, and unpacking into a Trebell-owned temp folder: all gone once it has stopped.
  assert.equal(launch.key,null,"no Gemini API key reaches the check");assert.equal(logged[0].keySet,false);assert.equal(logged[0].fileStorage,"1");
  assert.ok(basename(launch.geminiHome).startsWith("trebell-antigravity-check-"),`a throwaway home: ${launch.geminiHome}`);
  assert.equal(logged[0].geminiHome,launch.geminiHome);assert.ok(await gone(launch.geminiHome),"the throwaway home is removed");
  assert.ok(inside(launch.temp,join(fx.temp,"trebell-antigravity")),`unpacks into Trebell's run temp: ${launch.temp}`);
  assert.ok(await gone(launch.temp),"the run temp folder is removed");
});

test("a download whose SHA-256 is not the one the registry lists is refused, and the runtime in place is unchanged",async t=>{
  const fx=await home(t);
  const first=await install(fx);assert.equal(first.error,null,String(first.error?.message));
  const second=await install(fx,{version:"1.4.4-fixture",files:{...RUNTIME,"agy_acp_server.exe":"tampered server"},entry:{sha256:sha256("what the registry hashed")}});
  assert.equal(second.error?.message,"The Google Antigravity 1.4.4-fixture download is not the file its release lists, so it may be damaged or changed. Nothing was installed.");
  assert.equal(second.launches.length,0,"nothing downloaded was started");
  assert.equal(await readFile(join(fx.current,"agy_acp_server.exe"),"utf8"),"stand-in server");
  assert.equal((await readAntigravityInstall({env:fx.env})).version,VERSION);
  assert.deepEqual(await leftovers(fx),[]);
});

test("a registry entry without a SHA-256 is refused before anything is downloaded",async t=>{
  const fx=await home(t);
  for(const sha of [undefined,"","not-a-sha256"]){
    const {error,requests}=await install(fx,{entry:{sha256:sha}});
    assert.equal(error?.message,`The Google Antigravity ${VERSION} release for this computer lists no checksum, so Trebell Code cannot check its download. Nothing was installed.`);
    assert.deepEqual(requests,[ACP_REGISTRY_URL],"the archive is never requested");
  }
  assert.ok(await gone(fx.current));assert.deepEqual(await leftovers(fx),[]);
});

// Each says what is missing in plain words, without the program names Antigravity ships (L10-F-10).
test("a download without agy_acp_server, or without localharness_external beside it, is refused",async t=>{
  const fx=await home(t);
  const none=await install(fx,{files:{"README.txt":"no server here"}});
  assert.equal(none.error?.message,`The Google Antigravity ${VERSION} download is missing the program Antigravity runs. Nothing was installed.`);
  assert.equal(none.launches.length,0);
  const {error,launches}=await install(fx,{files:{"agy_acp_server.exe":"stand-in server"}});
  assert.equal(error?.message,`The Google Antigravity ${VERSION} download is missing a program Antigravity needs to run. Nothing was installed.`);
  // A helper elsewhere in the archive is not beside the server.
  const elsewhere=await install(fx,{files:{"agy_acp_server.exe":"stand-in server","helpers/localharness_external.exe":"stand-in helper"}});
  assert.equal(elsewhere.error?.message,error.message);
  assert.equal(launches.length+elsewhere.launches.length,0);assert.ok(await gone(fx.current));assert.deepEqual(await leftovers(fx),[]);
});

test("a downloaded runtime that says it is another agent, or another version, is refused, and the runtime in place is unchanged",async t=>{
  const fx=await home(t);
  const first=await install(fx);assert.equal(first.error,null,String(first.error?.message));
  const other=await install(fx,{version:"1.4.4-fixture",agent:SCRIPTED,initialize:{protocolVersion:1,agentCapabilities:{},agentInfo:{name:"other-agent",version:"1.4.4-fixture"}}});
  assert.equal(other.error?.message,"The downloaded Antigravity started as other-agent 1.4.4-fixture, not as Google Antigravity 1.4.4-fixture. Nothing was installed.");
  assert.equal(other.launches.length,1);
  const older=await install(fx,{version:"1.4.4-fixture"});// the stand-in says 1.4.3-fixture
  assert.equal(older.error?.message,"The downloaded Antigravity started as antigravity-acp 1.4.3-fixture, not as Google Antigravity 1.4.4-fixture. Nothing was installed.");
  const silent=await install(fx,{version:"1.4.4-fixture",agent:SCRIPTED,initialize:{protocolVersion:1,agentCapabilities:{}}});
  assert.equal(silent.error?.message,"The downloaded Antigravity did not say what it is when it started, so it may not be Google Antigravity 1.4.4-fixture. Nothing was installed.");
  assert.equal((await readAntigravityInstall({env:fx.env})).version,VERSION,"the runtime in place is unchanged");
  assert.deepEqual(await leftovers(fx),[]);
});

test("a downloaded runtime that cannot start is refused, with the last line of what it said",async t=>{
  const fx=await home(t);
  // The stand-in reads initialize, writes its traceback and exits without an answer, as a runtime that fails as it starts does
  // (PyInstaller's own last line said after it).
  const {error,launches}=await install(fx,{scenario:{exitAt:"initialize",exitCode:3,stderr:"Traceback (most recent call last):\n  File \"main.py\", line 31\nValueError: Unexpected git description\n[PYI-45220:ERROR] Failed to execute script 'main' due to unhandled exception!\n"}});
  assert.equal(error?.message,`The downloaded Google Antigravity ${VERSION} could not start on this machine (ACP runtime exited code=3 signal=null: ValueError: Unexpected git description). Nothing was installed.`);
  assert.equal(launches.length,1);assert.ok(await gone(fx.current));assert.deepEqual(await leftovers(fx),[]);
  // One that exits for want of IPv6 sockets says how to turn IPv6 on, as its sessions do (antigravity-auth.mjs).
  const ipv6=await install(fx,{scenario:{exitAt:"initialize",exitCode:1,stderr:"OSError: [Errno 97] Address family not supported by protocol: AF_INET6\n"}});
  assert.match(ipv6.error?.message||"",/^Antigravity needs IPv6 socket support, which this machine does not give it\./);
  assert.ok(await gone(fx.current));assert.deepEqual(await leftovers(fx),[]);
});

test("a downloaded runtime whose PyInstaller loader fails says the loader's own reason, its only one",async t=>{
  const fx=await home(t);
  // agy_acp_server is a PyInstaller bundle: a loader that cannot unpack itself (a full or unwritable temp folder) writes only its
  // own "[PYI-<pid>:ERROR]" lines.
  const {error}=await install(fx,{scenario:{exitAt:"initialize",exitCode:1,stderr:"[PYI-5120:ERROR] Could not create temporary directory!\n"}});
  assert.equal(error?.message,`The downloaded Google Antigravity ${VERSION} could not start on this machine (ACP runtime exited code=1 signal=null: Could not create temporary directory!). Nothing was installed.`);
  // Its generic last line after a script's own reason still gives way to that reason.
  const both=await install(fx,{scenario:{exitAt:"initialize",exitCode:1,stderr:"[PYI-5121:WARNING] Unpacking took long\nOSError: [Errno 28] No space left on device\n[PYI-5121:ERROR] Failed to execute script 'main' due to unhandled exception!\n"}});
  assert.equal(both.error?.message,`The downloaded Google Antigravity ${VERSION} could not start on this machine (ACP runtime exited code=1 signal=null: OSError: [Errno 28] No space left on device). Nothing was installed.`);
  assert.ok(await gone(fx.current));assert.deepEqual(await leftovers(fx),[]);
});

test("a drive without room for the download and what it unpacks to is refused before the download is read, naming how much is needed",async t=>{
  const fx=await home(t);
  const {error,download,requests}=await install(fx,{freeBytes:()=>100*MB+12345});
  // A download of under 1 MB: 1 MB for it, 1 MB to unpack it, and the 512 MB kept free (re-pinned from 256: Trebell's own floor).
  assert.equal(error?.message,`Google Antigravity ${VERSION} needs 514 MB free on the drive that holds ${fx.runtimes} to install (its 1 MB download and at least as much again once unpacked, and 512 MB to spare), and 100 MB is free there. Free some space on that drive, then try again. Nothing was installed.`);
  assert.deepEqual(requests,[ACP_REGISTRY_URL,ARCHIVE]);
  assert.equal(download.read,false,"the download's body was not read");assert.equal(download.cancelled,true,"the download was cancelled");
  assert.ok(await gone(fx.current));assert.deepEqual(await leftovers(fx),[]);
});

test("a download that unpacks to more than the drive has room for is refused once it is in, before any file is written, naming all the install needs",async t=>{
  const fx=await home(t);
  // A deflated archive of about 5 KB that unpacks to 5 MB, as Google's unpack to 1.8 (Windows) to 3.5 (macOS) times their size.
  const files={...RUNTIME,"data.bin":Buffer.alloc(5*MB-30)},extracted=[];
  const extractImpl=async(archive,options)=>{extracted.push(archive);return extractZip(archive,options)};
  // Room for the download and as much again, as the size the download says allows for, but not for what it unpacks to: the drive
  // has 200 MB once the download is in.
  let reads=0;
  const short=await install(fx,{files,deflate:true,extractImpl,freeBytes:()=>reads++===0?64*1024*MB:200*MB+4321});
  assert.equal(short.error?.message,`Google Antigravity ${VERSION} needs 518 MB free on the drive that holds ${fx.runtimes} to install (its 1 MB download and the 5 MB it unpacks to, and 512 MB to spare), and 200 MB is free there. Free some space on that drive, then try again. Nothing was installed.`);
  assert.deepEqual(extracted,[],"no file was written: the sizes come from the archive's central directory");
  assert.equal(short.launches.length,0);assert.ok(await gone(fx.current));assert.deepEqual(await leftovers(fx),[]);
  // 515 MB free passes the estimate before the download (twice its 1 MB and 512 MB), and the whole amount is still named after it.
  const close=await install(fx,{files,deflate:true,extractImpl,freeBytes:()=>515*MB});
  assert.equal(close.error?.message,`Google Antigravity ${VERSION} needs 518 MB free on the drive that holds ${fx.runtimes} to install (its 1 MB download and the 5 MB it unpacks to, and 512 MB to spare), and 515 MB is free there. Free some space on that drive, then try again. Nothing was installed.`);
  assert.deepEqual(extracted,[]);
  // With room for it all, it installs.
  const room=await install(fx,{files,deflate:true,extractImpl,freeBytes:()=>518*MB});
  assert.equal(room.error,null,String(room.error?.message));assert.equal(extracted.length,1);
  assert.equal((await stat(join(fx.current,"data.bin"))).size,5*MB-30);
});

test("what a zip unpacks to is read from its central directory, ZIP64's records and sizes too",async t=>{
  const fx=await home(t),plain=join(fx.root,"plain.zip"),zip64=join(fx.root,"zip64.zip");
  await writeFile(plain,zipOf({...RUNTIME,"data.bin":Buffer.alloc(3*MB)},{deflate:true}));
  assert.equal(await zipUnpackedBytes(plain),3*MB+30);
  // One entry of 5 GB (named in its ZIP64 extra field), counted through the ZIP64 end record its locator names.
  const name=Buffer.from("agy_acp_server.exe"),data=Buffer.from("stand-in"),big=5*1024*MB;
  const local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(45,4);local.writeUInt32LE(data.length,18);local.writeUInt32LE(data.length,22);local.writeUInt16LE(name.length,26);
  const extra=Buffer.alloc(20);extra.writeUInt16LE(1,0);extra.writeUInt16LE(16,2);extra.writeBigUInt64LE(BigInt(big),4);extra.writeBigUInt64LE(BigInt(data.length),12);
  const central=Buffer.alloc(46);central.writeUInt32LE(0x02014b50,0);central.writeUInt16LE(45,4);central.writeUInt16LE(45,6);central.writeUInt32LE(0xffffffff,20);central.writeUInt32LE(0xffffffff,24);central.writeUInt16LE(name.length,28);central.writeUInt16LE(extra.length,30);
  const records=Buffer.concat([local,name,data]),directory=Buffer.concat([central,name,extra]),directoryAt=records.length,zip64End=directoryAt+directory.length;
  const end64=Buffer.alloc(56);end64.writeUInt32LE(0x06064b50,0);end64.writeBigUInt64LE(44n,4);end64.writeUInt16LE(45,12);end64.writeUInt16LE(45,14);end64.writeBigUInt64LE(1n,24);end64.writeBigUInt64LE(1n,32);end64.writeBigUInt64LE(BigInt(directory.length),40);end64.writeBigUInt64LE(BigInt(directoryAt),48);
  const locator=Buffer.alloc(20);locator.writeUInt32LE(0x07064b50,0);locator.writeBigUInt64LE(BigInt(zip64End),8);locator.writeUInt32LE(1,16);
  const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(0xffff,8);end.writeUInt16LE(0xffff,10);end.writeUInt32LE(0xffffffff,12);end.writeUInt32LE(0xffffffff,16);
  await writeFile(zip64,Buffer.concat([records,directory,end64,locator,end]));
  assert.equal(await zipUnpackedBytes(zip64),big);
  await writeFile(join(fx.root,"not.zip"),"not a zip");
  await assert.rejects(zipUnpackedBytes(join(fx.root,"not.zip")),/no zip central directory/);
});

test("a drive that runs short while the download unpacks is refused before the file that would not fit, naming how much it needs",async t=>{
  const fx=await home(t);
  // Room for the download, then 200 MB once unpacking starts.
  const {error,launches}=await install(fx,{freeBytes:path=>basename(path)==="extracted"?200*MB:64*1024*MB});
  assert.equal(error?.message,`Google Antigravity ${VERSION} needs 513 MB free on the drive that holds ${fx.runtimes} to unpack agy_acp_server.exe (1 MB for it, and 512 MB to spare), and 200 MB is free there. Free some space on that drive, then try again. Nothing was installed.`);
  assert.equal(launches.length,0);assert.ok(await gone(fx.current));assert.deepEqual(await leftovers(fx),[]);
  // A drive that fills anyway says so in words, not as ENOSPC.
  const full=await install(fx,{extractImpl:async()=>{throw Object.assign(new Error("ENOSPC: no space left on device, write"),{code:"ENOSPC"})}});
  assert.equal(full.error?.message,`The drive that holds ${fx.runtimes} ran out of space while Trebell Code installed Google Antigravity ${VERSION}. Free some space on that drive, then try again. Nothing was installed.`);
  assert.deepEqual(await leftovers(fx),[]);
});

test("a drive whose free space cannot be read does not stop the install",async t=>{
  const fx=await home(t);
  const {error}=await install(fx,{freeBytes:()=>{throw Object.assign(new Error("statfs is not supported here"),{code:"ENOSYS"})}});
  assert.equal(error,null,String(error?.message));assert.equal((await readAntigravityInstall({env:fx.env})).version,VERSION);
});

// That archiving the chat frees the runtime, as the refusal says, is antigravity-runtime-in-use.test.mjs's check, through the relay.
test("on Windows, a runtime a running Antigravity chat holds is not replaced, and the install says what frees it",async t=>{
  if(process.platform!=="win32")return t.skip("only Windows keeps a folder a running process holds from being renamed");
  const fx=await home(t);
  const first=await install(fx);assert.equal(first.error,null,String(first.error?.message));
  // A chat's Antigravity runs from current, as Trebell starts it (its process folder is the runtime's).
  const chat=spawn(process.execPath,["-e","setInterval(()=>{},1000)"],{cwd:fx.current,windowsHide:true,stdio:"ignore"});fx.holders.push(chat);
  await new Promise((resolve,reject)=>{chat.once("spawn",resolve);chat.once("error",reject)});
  const before=(await readAntigravityInstall({env:fx.env})).installedAt;
  const held=await install(fx);
  assert.equal(held.error?.message,`Google Antigravity ${VERSION} was downloaded and checked, but the Antigravity runtime in use could not be replaced: an Antigravity chat used since Trebell Code started still runs it, and Stop does not end that. Archive or delete those Antigravity chats, which also ends what they left running, or quit Trebell Code (from its tray icon too), then try again. Nothing was installed.`);
  assert.equal(held.launches.length,1,"it was checked first");
  assert.equal((await readAntigravityInstall({env:fx.env})).installedAt,before,"the runtime in place is unchanged");
  assert.deepEqual(await leftovers(fx),[]);
  // Once the chat has stopped, the install goes through.
  await stopProcess(chat);
  const retried=await install(fx);
  assert.equal(retried.error,null,String(retried.error?.message));assert.notEqual((await readAntigravityInstall({env:fx.env})).installedAt,before);
  assert.deepEqual(await leftovers(fx),[]);
});

// Antigravity's sign-in settings (auth.type, kept beside the agent's own) are antigravity-auth.mjs's: tests/antigravity-api-key.test.mjs.

test("HARNESS-INSTALL-01 b, LEDGER-HARN-1: each reason an Antigravity is refused has its code, a drive without room its sizes too, and nothing is left behind",async t=>{
  const fx=await home(t),small=()=>100*MB;let reads=0;
  const refused=async(options,code,facts=null)=>{const {error}=await install(fx,options);assert.deepEqual([error?.code,error?.facts],[code,facts],String(error?.message));assert.deepEqual(await leftovers(fx),[]);assert.ok(await gone(fx.current))};
  await refused({entry:{sha256:"0".repeat(64)}},"bad-download");await refused({entry:{sha256:undefined}},"bad-download");await refused({entry:{archive:"https://example.com/agy.zip"}},"bad-download");await refused({files:{"readme.txt":"x"}},"bad-download");
  await refused({freeBytes:small},"no-room",{neededMb:514,freeMb:100,folder:fx.runtimes});
  await refused({files:{...RUNTIME,"data.bin":Buffer.alloc(5*MB-30)},deflate:true,freeBytes:()=>reads++===0?64*1024*MB:200*MB+4321},"no-room",{neededMb:518,freeMb:200,folder:fx.runtimes});
  await refused({agent:SCRIPTED,initialize:{protocolVersion:1,agentInfo:{name:"another",version:"1"}}},"bad-download");await refused({scenario:{exitAt:"initialize",exitCode:3,stderr:"ValueError: no\n"}},"did-not-start");
  await refused({answer:()=>{throw new TypeError("fetch failed")}},"offline");await refused({answer:({url,registry})=>url===ACP_REGISTRY_URL?{ok:true,json:async()=>registry}:{ok:false,status:503}},"offline");await refused({arch:"ia32"},"not-for-here");
});

test("HARNESS-INSTALL-01: a job hears each step of the download with its share, can stop it until all of it is in, and changes the copy in use only once that is free",async t=>{
  const fx=await home(t),told=[],stop=new AbortController(),act={signal:stop.signal,step:words=>told.push(words),percent:share=>told.push(Math.round(share)),stoppable:can=>told.push(can)};let free=false;
  const swapped=await install(fx,{act,swap:async run=>{told.push("asked");assert.ok(await gone(fx.current));free=true;await run()}});assert.equal(swapped.error,null,String(swapped.error?.message));assert.equal(free,true);
  assert.deepEqual(told,["Downloading",100,false,"Unpacking","Checking that it starts","asked"]);assert.deepEqual(await antigravityCopy({env:fx.env}),{version:VERSION,bytes:(await stat(join(fx.current,"install.json"))).size+RUNTIME["agy_acp_server.exe"].length+RUNTIME["localharness_external.exe"].length});
  // Stopped half way, it leaves the copy in use as it is.
  const half=await install(fx,{act,version:"1.4.4-fixture",answer:({url,registry,signal})=>url===ACP_REGISTRY_URL?{ok:true,json:async()=>registry}:{ok:true,status:200,headers:new Headers({"content-length":"1000"}),
    body:new ReadableStream({pull(controller){controller.enqueue(new Uint8Array(500));signal.addEventListener("abort",()=>controller.error(signal.reason));setTimeout(()=>stop.abort(),20)}},{highWaterMark:0})}});
  assert.equal(half.error?.name,"AbortError",String(half.error));assert.deepEqual(await leftovers(fx),[]);assert.equal((await readAntigravityInstall({env:fx.env})).version,VERSION);
  await removeAntigravityCopy({env:fx.env,platform:"win32"});assert.ok(await gone(fx.current));assert.deepEqual(await leftovers(fx),[]);assert.equal(await antigravityCopy({env:fx.env}),null);await removeAntigravityCopy({env:fx.env});
});
