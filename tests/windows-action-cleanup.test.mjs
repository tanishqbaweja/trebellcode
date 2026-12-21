import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { join } from "node:path";
import * as trees from "../src/windows-process-tree.mjs";

// Exercise the manager and its real wire protocol together without any actual PTY, process lookup, timer or signal.
// The program and its shell are gone by the time the manager can list a crashed worker's surviving programs.
const source=file=>readFileSync(new URL("../src/"+file,import.meta.url),"utf8").replace(/^import .*$/gm,"").replace("export class ","class ").replaceAll("import.meta.url",JSON.stringify(import.meta.url));
const worker=source("terminal-worker.mjs"),manager=source("terminal-manager.mjs");
const epoch=116444736000000000n;
const row=(pid,ppid,ms)=>({pid,ppid,created:epoch+BigInt(ms)*10000n+1n});
const shell=row(11,7,1000),program=row(21,11,1010),detached=row(31,21,1015),initial=[shell,program,detached];
const later=[detached,row(21,4,2000),row(41,21,2010),row(51,31,2020)];
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const sorted=events=>events.filter(event=>typeof event==="number").sort((a,b)=>a-b);
function fixture({launch=initial,before=initial,after=later,managerRows=later,quiet=false}={}){
  const events=[],wire=[],listeners=[],commands=[],child=new EventEmitter();
  let exited=false,closed=false,dead=false,started=false;
  function exit(){if(exited)return;exited=true;for(const fn of listeners)fn({exitCode:0,signal:null})}
  const term={pid:11,onData(){},onExit:fn=>listeners.push(fn),kill(){events.push("close");closed=true;if(quiet)exit()}};
  let incoming,outgoing,ownerGone;
  const fakeProcess={platform:"win32",pid:7,versions:{},env:{},cwd:()=>"work",execPath:"runtime",stdin:{},stderr:new EventEmitter(),
    stdout:Object.assign(new EventEmitter(),{write(line){wire.push(JSON.parse(line));if(!dead)queueMicrotask(()=>outgoing(line))}}),
    kill(pid,signal){if(signal===0)return true;events.push(pid)},exit(){events.push("worker-exit")}};
  const readNdjsonLines=(stream,fn,options)=>{if(stream===fakeProcess.stdin){incoming=fn;ownerGone=options.onEnd}else outgoing=fn};
  const read=async (result,where,options)=>{
    events.push(where);assert.ok(options.timeoutMs>0&&options.timeoutMs<=3000);
    const rows=await result;if(!rows)throw new Error("listing expired");return rows;
  };
  function spawn(file){
    if(file!=="runtime"){events.push("unchecked taskkill");const proc=new EventEmitter();queueMicrotask(()=>proc.emit("exit"));return proc}
    return child;
  }
  const clock={now:()=>1000};
  const common={...trees,process:fakeProcess,readNdjsonLines,spawn,Date:clock,performance:clock,URL,EventEmitter,join,Buffer,
    setTimeout(fn,ms){if(ms===2000){events.push("grace");return setImmediate(fn)}return {unref(){}}},clearTimeout:clearImmediate};
  Object.assign(child,{pid:7,stdout:{},stderr:new EventEmitter(),stdin:Object.assign(new EventEmitter(),{write(line){commands.push(JSON.parse(line));queueMicrotask(()=>incoming(line))}}),kill(){dead=true}});
  runInNewContext(worker,{...common,pty:{spawn:()=>term},shortenWindowsExitWait(){},listWindowsProcesses:opts=>closed?read(after,"after",opts):started?read(before,"before",opts):read(launch,"launch",opts)});
  const Manager=runInNewContext(manager+"\nTerminalManager",{...common,trebellHome:()=>"test",randomUUID:()=>"session",fileURLToPath:()=>"worker",listWindowsProcesses:opts=>read(managerRows,"recheck",opts)});
  const terminals=new Manager({persist:false});
  return {terminals,events,wire,commands,exit,ownerGone,
    async start(endsTree=true){const result=await terminals.create({cwd:"work",endsTree});started=true;return result},
    async loseWorker(){dead=true;child.emit("exit");await tick();await tick()},
  };
}

test("a worker lost on Run leaves the manager enough ancestry to end a verified detached grandchild, not the reused parent",async()=>{
  const f=fixture();const session=await f.start();
  assert.equal(session.pid,11);assert.equal(session.running,true);
  assert.equal(JSON.stringify(f.terminals.list()).includes(String(detached.created)),false,"ownership is private");
  await f.loseWorker();
  assert.equal(f.terminals.snapshot(session.id).running,false);
  assert.deepEqual(sorted(f.events),[31,51]);assert.ok(!f.events.includes("unchecked taskkill"));
  assert.equal(f.events.filter(event=>event==="launch").length,1);
});

test("one tick is enough to reject a new holder of a remembered process number on worker exit",async()=>{
  const replacement={...detached,created:detached.created+1n,ppid:1};
  for(const managerRows of [[replacement,row(51,31,2020)],null]){
    const f=fixture({managerRows});await f.start();await f.loseWorker();
    assert.ok(!f.events.includes("unchecked taskkill"));assert.deepEqual(sorted(f.events),[]);
  }
});

test("a lost worker ends only a verified interactive shell, not its detached windows or an unrelated shell",async()=>{
  for(const current of [shell,{...shell,ppid:8},row(11,7,8000),null]){
    const f=fixture({managerRows:current?[current,program,detached]:[]});await f.start(false);
    assert.deepEqual(f.events,[],"a tab starts without listing processes");
    await f.loseWorker();assert.ok(!f.events.includes("unchecked taskkill"));
    assert.deepEqual(sorted(f.events),current===shell?[11]:[]);
  }
});

test("Stop with an expired first lookup gives the console its close event and checks the startup tree again",async()=>{
  const f=fixture({before:null});await f.start();await f.terminals.close("session");await tick();await tick();
  assert.ok(!f.events.includes("unchecked taskkill"));
  assert.deepEqual(f.events.filter(event=>typeof event==="string"),["launch","before","close","grace","after"]);
  assert.deepEqual(sorted(f.events),[31,51]);
});

test("no successful lookup means close the console but never signal a remembered number",async()=>{
  for(const options of [{launch:null,before:null,after:null},{after:null}]){
    const f=fixture(options);await f.start();await f.terminals.close("session");await tick();await tick();
    assert.ok(f.events.includes("close"));assert.ok(!f.events.includes("unchecked taskkill"));assert.deepEqual(sorted(f.events),[]);
  }
});

test("a quiet console's exit cannot let Quit discard the worker's final detached-child check",async()=>{
  let release;const waiting=new Promise(resolve=>{release=resolve});
  const f=fixture({after:waiting,quiet:true});await f.start();await f.terminals.stop("session");
  let done=false;const quit=f.terminals.shutdown().then(()=>{done=true});await tick();
  const early=done;release(later);await quit;await tick();
  assert.equal(early,false,"the worker's shutdown is not answered while the last listing is in flight");
  assert.deepEqual(sorted(f.events),[31,51]);assert.equal(f.events.filter(event=>event==="close").length,1);
});

test("a short action keeps its output and exit without waiting on a slow startup listing",async()=>{
  let release;const waiting=new Promise(resolve=>{release=resolve});
  const f=fixture({launch:waiting});let answered=false;
  const ready=f.start().then(session=>{answered=true;return session});await tick();f.exit();await tick();
  const immediate=answered;release(initial);await ready;
  assert.ok(immediate);assert.equal(f.terminals.snapshot("session").running,false);
  await f.loseWorker();assert.deepEqual(sorted(f.events),[]);assert.ok(!f.events.includes("unchecked taskkill"));
});

test("a reused parent seen before close cannot reclaim its unrelated child when the replacement disappears",async()=>{
  const replacement=row(21,4,2000),other=row(41,21,2010);
  for(const before of [[shell,detached,replacement,other],[shell,detached],null]){
    const f=fixture({before,after:[detached,other]});await f.start();await f.terminals.close("session");await tick();await tick();
    assert.deepEqual(sorted(f.events),[31]);
  }
  const f=fixture({managerRows:[detached,other]});await f.start();await f.loseWorker();
  assert.deepEqual(sorted(f.events),[31],"an old parent number alone also proves nothing after worker exit");
});

test("Quit waits for the manager's fresh check after the worker is gone and keeps the shell identity until then",async()=>{
  let release;const waiting=new Promise(resolve=>{release=resolve});
  const f=fixture({managerRows:waiting});await f.start(false);await f.loseWorker();
  let done=false;const quit=f.terminals.shutdown().then(()=>{done=true});await tick();
  const early=done;release(initial);await quit;await tick();
  assert.equal(early,false);assert.deepEqual(sorted(f.events),[11]);assert.equal(f.terminals.snapshot("session").pid,null);
});

test("Close during the first lookup cannot turn Run into a missing session or bring back a closed tab",async()=>{
  let release;const waiting=new Promise(resolve=>{release=resolve});
  const f=fixture({launch:waiting,quiet:true});const started=f.start();await tick();
  const [shown]=f.terminals.list();assert.equal(shown.id,"session");
  await f.terminals.close(shown.id);release(initial);const session=await started;await tick();
  assert.equal(session?.id,shown.id);assert.equal(session.running,false);assert.equal(f.terminals.snapshot(shown.id),null);
});

test("closing a normal tab never starts a tree listing or affects a detached program",async()=>{
  const f=fixture();await f.start(false);await f.terminals.close("session");await tick();
  assert.deepEqual(f.events,["close"]);
});
