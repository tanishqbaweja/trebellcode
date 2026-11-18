import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp,readFile,rm,writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
import { createGuiServer } from "../src/gui-server.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";

async function freePort(){
  const server=createServer();
  await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
  const port=server.address().port;
  await new Promise(resolve=>server.close(resolve));
  return port;
}

test("/api/state returns compact thread catalog while per-thread metadata stays complete",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-gui-state-catalog-")),env={...process.env,TREBELL_HOME:home};
  const [port,appPort]=await Promise.all([freePort(),freePort()]);
  let gui;
  try{
    const state=new TrebellStateStore(env);
    state.updateSettings({onboardingComplete:true});
    state.updateThreadMeta("thread-heavy",{
      runtime:"codex",runtimeInstanceId:"codex-default",provider:"openai",projectless:true,updatedAt:100,
      threadSnapshot:{id:"thread-heavy",name:"Heavy thread",preview:"Bootstrap should stay compact",cwd:"C:/repo",model:"model-a",updatedAt:100,createdAt:90,status:{type:"idle"},runtime:"codex",provider:"openai"},
      goal:{objective:"G".repeat(10000)},trebellQueue:[{id:"queued-1",input:[{type:"text",text:"Q".repeat(10000)}]}],
      trebellContext:{task:"T".repeat(10000),selectedFiles:[{path:"src/heavy.js",reason:"R".repeat(5000)}]},
      continuityNotes:{completedWork:["C".repeat(10000)]},reviewedFiles:Array.from({length:500},(_,index)=>"src/file-"+index+".js"),
    });
    gui=await createGuiServer({port,appPort,mock:true,env});

    const publicState=await fetch(gui.url+"/api/state").then(response=>response.json());
    const catalog=publicState.threadMeta["thread-heavy"];
    assert.equal(catalog.__catalogOnly,true);assert.equal(catalog.threadSnapshot.name,"Heavy thread");assert.equal(catalog.runtime,"codex");assert.equal(catalog.projectless,true);
    for(const heavy of ["goal","trebellQueue","trebellContext","continuityNotes","reviewedFiles"])assert.equal(Object.prototype.hasOwnProperty.call(catalog,heavy),false);

    const full=await fetch(gui.url+"/api/thread-meta?threadId=thread-heavy").then(response=>response.json());
    assert.equal(full.goal.objective.length,10000);assert.equal(full.trebellQueue[0].id,"queued-1");assert.equal(full.trebellContext.task.length,10000);assert.equal(full.reviewedFiles.length,500);
    assert.ok(JSON.stringify(publicState).length<JSON.stringify(full).length/2,"bootstrap state should remain materially smaller than one deliberately heavy full metadata record");
  }finally{if(gui)await gui.close();await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// A ui-state.json that is there but cannot be read leaves the store on defaults it never saves, and the app opened them like a first
// start (onboarding, no projects) with nothing on screen to say why. /api/state no longer gives them as the person's state: it answers
// 503 with what the app's startup failure shows, the file, why and what to do, and the file stays as it was.
test("/api/state names an unreadable ui-state.json and what to do instead of answering with defaults",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-gui-state-unreadable-")),env={...process.env,TREBELL_HOME:home},file=join(home,"ui-state.json");
  const [port,appPort]=await Promise.all([freePort(),freePort()]),broken='{"version":2,"projects":[{"id":"p1","path":"/repo"}],';
  let gui;
  try{
    await writeFile(file,broken);
    gui=await createGuiServer({port,appPort,mock:true,env});
    const response=await fetch(gui.url+"/api/state"),body=await response.json();
    assert.equal(response.status,503);assert.equal(body.code,"STATE_FILE_UNREADABLE");
    assert.deepEqual(body.unreadable,{path:file,reason:"it is not valid JSON"});
    assert.equal(body.error,`Trebell Code could not read ${file} (it is not valid JSON). That file holds your projects, environments and settings, so Trebell Code saves nothing over it. Fix the file, or move it away to start afresh, then quit Trebell Code and start it again.`);
    assert.equal(await readFile(file,"utf8"),broken,"the file is as it was");
  }finally{if(gui)await gui.close();await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});
