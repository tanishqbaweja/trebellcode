import test from "node:test";
import assert from "node:assert/strict";
import childProcess from "node:child_process";
import os from "node:os";
import { readFileSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { win32 } from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import * as processes from "../src/windows-process-tree.mjs";
import { packagedPathFilter } from "../scripts/desktop-packed-size.mjs";

// The launcher and clock are stand-ins. No system commands are run or priorities changed here.
const system="D:\\Windows\\System32",host=system+"\\cscript.exe",powershell=system+"\\WindowsPowerShell\\v1.0\\powershell.exe";
const helper=new URL("../src/windows-process-snapshot.js",import.meta.url);
const rows="0 0 0\r\n8 0 134080555550000001\r\n9 8 134080555550000002\r\n12 8 0\r\n4\r\n";
const expected=[{pid:8,ppid:0,created:134080555550000001n},{pid:9,ppid:8,created:134080555550000002n},{pid:12,ppid:8,created:0n}];
async function listing(replies,body,{root="D:\\Windows"}={}){
  const calls=[],priorities=[],oldRoot=process.env.SystemRoot,exec=childProcess.execFile,priority=os.setPriority;
  const clock=Object.getOwnPropertyDescriptor(performance,"now");let time=100;
  try{
    process.env.SystemRoot=root;
    Object.defineProperty(performance,"now",{configurable:true,value:()=>time});
    os.setPriority=(pid,level)=>priorities.push([pid,level]);
    childProcess.execFile=(file,args,options,callback)=>{
      calls.push({file,args,options});
      const reply=replies[calls.length-1];
      if(!reply)throw new Error("Unexpected extra lookup");
      if(reply.throws)throw new Error("Host unavailable");
      queueMicrotask(()=>{time+=reply.elapsed??0;callback(reply.error??null,reply.output??"",reply.stderr??"")});
      return {pid:700+calls.length};
    };
    syncBuiltinESMExports();
    await body({calls,priorities,read:()=>processes.listWindowsProcesses()});
  }finally{
    childProcess.execFile=exec;os.setPriority=priority;syncBuiltinESMExports();
    if(clock)Object.defineProperty(performance,"now",clock);else delete performance.now;
    if(oldRoot===undefined)delete process.env.SystemRoot;else process.env.SystemRoot=oldRoot;
  }
}

test("the Windows listing uses the app's local helper, hidden and at normal priority, and keeps adjacent FILETIMEs exact",async()=>{
  await listing([{output:rows}],async({calls,read,priorities})=>{
    const result=await read();
    assert.deepEqual(calls.map(call=>call.file),[host]);
    const [{args,options}]=calls;
    assert.deepEqual(args,["//Nologo","//B","//E:JScript",fileURLToPath(helper)]);
    assert.equal(options.windowsHide,true);assert.ok(!options.shell);assert.equal(options.maxBuffer,16*1024*1024);assert.equal(options.timeout,3000);
    assert.deepEqual(priorities,[[701,os.constants.priority.PRIORITY_NORMAL]]);
    assert.deepEqual(result,expected);
  });
});

test("a disabled, missing or incomplete Windows helper falls back to a fresh local listing within the same deadline",async()=>{
  for(const failure of [{throws:true},{error:new Error("Host disabled")},{stderr:"Unavailable",output:rows},{output:""},{output:"8 0 1\n9 8 2\n"},{output:"8 0 1\n2\n"},{output:"0 0 0\n1\n"},{output:"8 0 1\n9 8 ?\n2\n"},{output:"8 0 1\n8 0 2\n2\n"},{output:"4294967296 0 1\n1\n"}]){
    await listing([{...failure,elapsed:125},{output:rows}],async({calls,read,priorities})=>{
      const result=await read();
      assert.deepEqual(calls.map(call=>call.file),[host,powershell]);
      const {args,options}=calls[1];
      assert.equal(options.windowsHide,true);assert.ok(!options.shell);assert.equal(options.timeout,failure.throws?3000:2875);
      assert.deepEqual(args.slice(0,4),["-NoLogo","-NoProfile","-NonInteractive","-Command"]);
      assert.match(args[4],/Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,CreationDate/);
      assert.match(args[4],/ToFileTimeUtc/);assert.doesNotMatch(args[4],/CommandLine|ComputerName|ExecutionPolicy/i);
      assert.deepEqual(priorities.at(-1),[702,os.constants.priority.PRIORITY_NORMAL]);
      assert.deepEqual(result,expected);
    });
  }
});

test("the Windows listing never returns a partial fallback or allows an expired deadline to start an unlimited lookup",async()=>{
  await listing([{elapsed:3000,error:new Error("Timed out")}],async({calls,read})=>{
    await assert.rejects(read);assert.deepEqual(calls.map(call=>call.file),[host]);
  });
  await listing([{output:"not available"},{output:"8 0 1\n9 8 2\n"}],async({calls,read})=>{
    await assert.rejects(read);assert.deepEqual(calls.map(call=>call.file),[host,powershell]);
  });
  for(const root of ["","relative","\\\\other\\system"]){
    await listing([{output:rows}],async({calls,read})=>{await assert.rejects(read);assert.deepEqual(calls,[])},{root});
  }
});

test("only the packaged script next to the Windows process module is unpacked for the system host",()=>{
  const pkg=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8"));
  const path="src/windows-process-snapshot.js";
  assert.ok(packagedPathFilter(pkg)(path));assert.ok(pkg.build.asarUnpack.includes(path));
  assert.deepEqual(pkg.build.asarUnpack.filter(entry=>entry.startsWith("src/")),[path]);
  const app="D:\\apps\\Work space\\resources\\app.asar",name=win32.basename(path);
  assert.equal(processes.windowsSnapshotPath(win32.join(app,"src","windows-process-tree.mjs"),win32.dirname(app)),win32.join(app+".unpacked","src",name));
  const ordinary="D:\\projects\\app.asar\\workspace\\src";
  assert.equal(processes.windowsSnapshotPath(win32.join(ordinary,"windows-process-tree.mjs")),win32.join(ordinary,name));
});

test("a source folder called app.asar never redirects the host to a sibling checkout",()=>{
  for(const app of ["D:\\projects\\app.asar","D:\\projects\\resources\\app.asar"]){
    const module=win32.join(app,"src","windows-process-tree.mjs"),local=win32.join(app,"src","windows-process-snapshot.js");
    assert.equal(processes.windowsSnapshotPath(module),local);
    assert.equal(processes.windowsSnapshotPath(module,"D:\\another\\resources"),local);
  }
});

test("a partial last process id resembling the row count does not stand in for the final line",async()=>{
  const cut="8 0 1\n12 8 2\n2";
  await listing([{output:cut},{output:rows}],async({calls,read})=>{
    const result=await read();assert.deepEqual(calls.map(call=>call.file),[host,powershell]);assert.deepEqual(result,expected);
  });
  await listing([{error:new Error("disabled")},{output:cut}],async({read})=>{await assert.rejects(read)});
});

test("the snapshot reads only local numeric ancestry and creation, including a missing creation time",()=>{
  const program=readFileSync(helper,"utf8");
  const source=[{ProcessId:0,ParentProcessId:0,CreationDate:null},{ProcessId:8,ParentProcessId:0,CreationDate:"one"},{ProcessId:9,ParentProcessId:8,CreationDate:"two"}];
  let at=0;
  const written=[],times={one:"134080555550000001",two:"134080555550000002"};
  const service={ExecQuery(query,language,flags){
    assert.equal(query,"SELECT ProcessId, ParentProcessId, CreationDate FROM Win32_Process");
    assert.equal(language,"WQL");assert.equal(flags,48);return source;
  }};
  runInNewContext(program,{
    GetObject(name){assert.equal(name,"winmgmts:root\\cimv2");return service},
    ActiveXObject:function(name){assert.equal(name,"WbemScripting.SWbemDateTime");this.GetFileTime=function(local){assert.equal(local,false);return times[this.Value]}},
    Enumerator:function(items){assert.equal(items,source);return {atEnd:()=>at===source.length,moveNext:()=>at++,item:()=>source[at]}},
    WScript:{StdOut:{Write:value=>written.push(value)}},
  });
  assert.deepEqual(written,["0 0 0\n8 0 134080555550000001\n9 8 134080555550000002\n3\n"]);
});

test("an unknown creation time cannot identify a shell or be used as a link to its later children",()=>{
  const shell=expected[0],unknown={...shell,created:0n};
  assert.deepEqual(processes.processTree([unknown,expected[1]],{pid:shell.pid}),[]);
  assert.deepEqual(processes.treeLeft([unknown],[unknown,expected[1]]),[]);
  assert.deepEqual(processes.treeLeft([shell],[unknown,expected[1]]),[]);
  assert.deepEqual(processes.treeLeft([shell],[{...shell,created:shell.created+1n},expected[1]]),[]);
});
