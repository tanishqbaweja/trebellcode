import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CloneJobService, parseCloneProgress } from "../src/clone-job-service.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { git } from "../src/git-service.mjs";

test("clone progress parser keeps the furthest Git phase percentage",()=>{
  let state=parseCloneProgress("remote: Counting objects: 42% (42/100)\r",{progress:0,phase:"Starting"});
  assert.equal(state.progress,42);assert.equal(state.phase,"Counting objects");
  state=parseCloneProgress("Receiving objects: 18% (18/100)\r",state);
  assert.equal(state.progress,42);assert.equal(state.phase,"Receiving objects");
  state=parseCloneProgress("Resolving deltas: 87% (87/100)\r",state);
  assert.equal(state.progress,87);assert.equal(state.phase,"Resolving deltas");
});

test("background clone materializes atomically and persists project completion",{timeout:20000},async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-clone-home-"));
  const source=await mkdtemp(join(tmpdir(),"trebell-clone-source-"));
  const parent=await mkdtemp(join(tmpdir(),"trebell-clone-dest-"));
  const destination=join(parent,"widget");
  try{
    await git(source,["init"]);await git(source,["config","user.email","trebell@example.test"]);await git(source,["config","user.name","Trebell Test"]);
    await writeFile(join(source,"README.md"),"hello\n");await git(source,["add","README.md"]);await git(source,["commit","-m","first"]);
    const state=new TrebellStateStore({...process.env,TREBELL_HOME:home});const service=new CloneJobService({state});
    const started=await service.start({url:source,destination});assert.equal(started.status,"running");
    const finished=await service.wait(started.id,{timeoutMs:15000});assert.equal(finished.status,"completed");assert.equal(finished.progress,100);
    assert.equal((await stat(join(destination,"README.md"))).isFile(),true);
    const project=state.project(destination,null);assert.equal(project.cloneJob.status,"completed");assert.equal(project.cloneJob.progress,100);
    await assert.rejects(stat(project.cloneJob.tempPath));
  }finally{await Promise.all([rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250}),rm(source,{recursive:true,force:true,maxRetries:20,retryDelay:250}),rm(parent,{recursive:true,force:true,maxRetries:20,retryDelay:250})])}
});

// A Trebell started from a git hook, or from a shell that points git elsewhere, inherits GIT_INDEX_FILE (a pre-commit hook sets it),
// GIT_DIR and GIT_WORK_TREE. The Projects page's clone used to pass them to git clone, which wrote the new clone's index over that
// other repository's and left the clone with an empty one, or stopped as the work tree they name is there. Each clone now gets its
// own repository whole, and the other repository is as it was.
test("a clone job leaves the repository an inherited GIT_DIR, GIT_WORK_TREE or GIT_INDEX_FILE names as it was",{timeout:60000},async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-clone-inherited-home-")),source=await mkdtemp(join(tmpdir(),"trebell-clone-inherited-source-"));
  const other=await mkdtemp(join(tmpdir(),"trebell-clone-inherited-other-")),parent=await mkdtemp(join(tmpdir(),"trebell-clone-inherited-dest-"));
  const names=["GIT_DIR","GIT_WORK_TREE","GIT_INDEX_FILE"],saved=Object.fromEntries(names.map(name=>[name,process.env[name]]));
  const restore=()=>{for(const name of names)if(saved[name]===undefined)delete process.env[name];else process.env[name]=saved[name]};
  try{
    for(const [dir,file] of [[source,"x.txt"],[other,"y.txt"]]){
      await git(dir,["init"]);await git(dir,["config","user.email","trebell@example.test"]);await git(dir,["config","user.name","Trebell Test"]);
      await writeFile(join(dir,file),file+"\n");await git(dir,["add",file]);await git(dir,["commit","-m","first"]);
    }
    const otherIndex=(await git(other,["ls-files","--stage"])).stdout,otherHead=(await git(other,["rev-parse","HEAD"])).stdout;
    const state=new TrebellStateStore({...process.env,TREBELL_HOME:home});
    const inherited=[{GIT_INDEX_FILE:join(other,".git","index")},{GIT_DIR:join(other,".git"),GIT_WORK_TREE:other,GIT_INDEX_FILE:join(other,".git","index")}];
    for(const [index,variables] of inherited.entries()){
      const label=Object.keys(variables).join(", "),destination=join(parent,"widget-"+index);
      Object.assign(process.env,variables);
      const service=new CloneJobService({state,env:{...process.env,TREBELL_HOME:home}}),started=await service.start({url:source,destination});
      const finished=await service.wait(started.id,{timeoutMs:20000});
      restore();
      assert.equal(finished.status,"completed",label+": "+(finished.error||""));
      assert.match((await git(destination,["ls-files","--stage"])).stdout,/\tx\.txt$/m,label+": the clone's own index holds its files");
      assert.equal((await git(destination,["status","--porcelain"])).stdout,"",label+": and the clone shows no change");
      assert.equal((await git(other,["ls-files","--stage"])).stdout,otherIndex,label+": the other repository's index is as it was");
      assert.equal((await git(other,["rev-parse","HEAD"])).stdout,otherHead,label);
      assert.equal((await git(other,["status","--porcelain"])).stdout,"",label+": and it shows no change");
    }
  }finally{
    restore();
    await Promise.all([home,source,other,parent].map(dir=>rm(dir,{recursive:true,force:true,maxRetries:20,retryDelay:250})));
  }
});

test("cancelling a clone job transitions to cancelled and clears its temp path",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-clone-cancel-home-"));
  const parent=await mkdtemp(join(tmpdir(),"trebell-clone-cancel-dest-"));
  try{
    let child=null;
    const spawnProcess=()=>{
      child=new EventEmitter();child.stdout=new PassThrough();child.stderr=new PassThrough();child.kill=()=>{queueMicrotask(()=>child.emit("close",null,"SIGTERM"));return true};return child;
    };
    const state=new TrebellStateStore({...process.env,TREBELL_HOME:home});const service=new CloneJobService({state,spawnProcess});
    const started=await service.start({url:"https://example.test/acme/widget.git",destination:join(parent,"widget")});
    child.stderr.write("Receiving objects: 12% (12/100)\r");
    await service.cancel(started.id);const finished=await service.wait(started.id,{timeoutMs:2000});
    assert.equal(finished.status,"cancelled");assert.equal(state.project(join(parent,"widget"),null).cloneJob.status,"cancelled");
  }finally{await Promise.all([rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250}),rm(parent,{recursive:true,force:true,maxRetries:20,retryDelay:250})])}
});

test("clone jobs never persist or surface credentials embedded in repository URLs",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-clone-redaction-home-")),parent=await mkdtemp(join(tmpdir(),"trebell-clone-redaction-dest-"));
  const password=["odd","clone","credential"].join("-"),queryCredential=["query","clone","credential"].join("-");
  const url=`https://runner:${password}@example.test/acme/widget.git?access_token=${queryCredential}`;let child=null,spawnArgs=null;const logs=[];
  try{
    const spawnProcess=(_command,args)=>{
      spawnArgs=[...args];child=new EventEmitter();child.stdout=new PassThrough();child.stderr=new PassThrough();child.kill=()=>true;
      queueMicrotask(()=>{child.stderr.write(`fatal: unable to access '${url}': denied\n`);child.emit("close",128,null)});return child;
    };
    const env={...process.env,TREBELL_HOME:home},state=new TrebellStateStore(env),service=new CloneJobService({state,env,spawnProcess,log:message=>logs.push(message)}),destination=join(parent,"widget");
    const started=await service.start({url,destination}),finished=await service.wait(started.id,{timeoutMs:2000});
    assert.equal(spawnArgs[2],url,"git must receive the original authenticated URL for the live clone attempt");
    assert.equal(finished.status,"failed");
    for(const value of [JSON.stringify(finished),JSON.stringify(state.project(destination,null).cloneJob),logs.join("\n")]){
      assert.doesNotMatch(value,new RegExp(password));assert.doesNotMatch(value,new RegExp(queryCredential));
    }
    assert.equal(state.project(destination,null).cloneJob.url,"https://example.test/acme/widget.git");
  }finally{await Promise.all([rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250}),rm(parent,{recursive:true,force:true,maxRetries:20,retryDelay:250})])}
});

test("remote clone jobs run Git and finalization inside the selected environment",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-clone-remote-home-"));
  try{
    const calls=[];let child=null;
    const environments={
      get:id=>id==="ssh-a"?{id:"ssh-a",name:"Remote",type:"ssh",cwd:"/srv"}:null,
      executeArgv:async(id,options)=>{
        calls.push({kind:"exec",id,...options});
        if(options.command==="test")return {exitCode:1,stdout:"",stderr:""};
        return {exitCode:0,stdout:"",stderr:""};
      },
      spawnArgv:(id,options)=>{
        calls.push({kind:"spawn",id,...options});child=new EventEmitter();child.stdout=new PassThrough();child.stderr=new PassThrough();child.kill=()=>true;
        queueMicrotask(()=>{child.stderr.write("Receiving objects: 64% (64/100)\r");child.emit("close",0,null)});
        return child;
      },
    };
    const state=new TrebellStateStore({...process.env,TREBELL_HOME:home});const service=new CloneJobService({state,environments});
    const started=await service.start({url:"git@example.test:acme/widget.git",destination:"/srv/projects/widget",environmentId:"ssh-a"});
    const finished=await service.wait(started.id,{timeoutMs:2000});
    assert.equal(finished.status,"completed");
    const spawned=calls.find(call=>call.kind==="spawn");assert.equal(spawned.id,"ssh-a");assert.equal(spawned.command,"git");assert.equal(spawned.cwd,"/srv/projects");assert.equal(spawned.args[0],"clone");
    assert.equal(calls.some(call=>call.kind==="exec"&&call.command==="mv"&&call.args.at(-1)==="/srv/projects/widget"),true);
    assert.equal(state.project("/srv/projects/widget","ssh-a").cloneJob.status,"completed");
  }finally{await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// A remote that takes the request and never answers holds git on the transfer, through its HTTP helper (git-remote-http, a child of
// git on Windows). Cancel ends the whole process tree within a few seconds: the remote sees its connection close, the partial folder
// is removed and the job says cancelled.
test("cancelling a clone that a remote holds ends git and its helper and removes the partial folder",{timeout:40000},async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-clone-held-home-")),parent=await mkdtemp(join(tmpdir(),"trebell-clone-held-dest-"));
  const sockets=new Set();let asked=null;const reached=new Promise(resolve=>{asked=resolve});
  const remote=createServer(request=>{sockets.add(request.socket);asked()});
  await new Promise((resolve,reject)=>remote.listen(0,"127.0.0.1",resolve).once("error",reject));
  try{
    const env={...process.env,TREBELL_HOME:home,GIT_TERMINAL_PROMPT:"0",GCM_INTERACTIVE:"never"},state=new TrebellStateStore(env),service=new CloneJobService({state,env});
    const destination=join(parent,"slow-repo"),started=await service.start({url:`http://127.0.0.1:${remote.address().port}/slow-repo.git`,destination});
    await reached;
    const {tempPath}=state.project(destination,null).cloneJob;
    assert.equal((await stat(tempPath)).isDirectory(),true,"git made the partial folder");
    const held=[...sockets].map(socket=>new Promise(resolve=>socket.destroyed?resolve():socket.once("close",resolve)));
    const cancelledAt=Date.now();await service.cancel(started.id);
    const finished=await service.wait(started.id,{timeoutMs:8000});
    assert.equal(finished.status,"cancelled");
    assert.ok(Date.now()-cancelledAt<6000,`cancel took ${Date.now()-cancelledAt} ms`);
    await Promise.race([Promise.all(held),new Promise((_,reject)=>setTimeout(()=>reject(new Error("the remote still holds a connection from git")),2000))]);
    await assert.rejects(stat(tempPath));
    assert.equal(state.project(destination,null).cloneJob.status,"cancelled");
  }finally{
    for(const socket of sockets)socket.destroy();
    await new Promise(resolve=>remote.close(resolve));
    await Promise.all([rm(home,{recursive:true,force:true,maxRetries:30,retryDelay:100}),rm(parent,{recursive:true,force:true,maxRetries:30,retryDelay:100})]);
  }
});
