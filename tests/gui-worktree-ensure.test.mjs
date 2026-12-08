import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createGuiServer } from "../src/gui-server.mjs";

async function freePort(){const server=createServer();await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));const port=server.address().port;await new Promise(resolve=>server.close(resolve));return port}

// A managed worktree pinned to a WSL or SSH host is made again on that host when the Projects page asks for it by its environment. The
// server asked for it as a worktree of this computer, where no such project is, so nothing was made. Here the host does not answer
// (nothing listens on its port), so the attempt fails there and says so; asked without the environment, there is still nothing here.
test("a lost managed worktree of an environment is made again on that environment when asked by it",{timeout:120_000},async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-worktree-ensure-"));
  const env={...process.env,TREBELL_HOME:home,TREBELL_HISTORY_DISABLE_CLAUDE:"1",OPENAI_API_KEY:"",ANTHROPIC_API_KEY:"",GEMINI_API_KEY:"",GOOGLE_API_KEY:""};
  const [port,appPort,hostPort]=await Promise.all([freePort(),freePort(),freePort()]);
  let gui=null;
  try{
    gui=await createGuiServer({port,appPort,mock:true,env});
    const post=(path,body)=>fetch(gui.url+path,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}).then(async response=>({status:response.status,body:await response.json()}));
    assert.equal((await post("/api/environments",{id:"quiet-host",type:"ssh",name:"Quiet host",host:"127.0.0.1",port:hostPort})).status,200);
    const path="/srv/app-trebell-model-1a2b";
    assert.equal((await post("/api/projects",{path,environmentId:"quiet-host",managedWorktree:{root:"/srv/app",branch:"trebell/model-1a2b",baseBranch:"main",submodules:"none",createdAt:1,cleanedAt:2,cleanupReason:"unchanged"}})).status,200);
    const onHost=await post("/api/worktree/ensure",{path,environmentId:"quiet-host"});
    assert.equal(onHost.status,400,"the host was asked: "+JSON.stringify(onHost.body));assert.ok(onHost.body.error);
    assert.deepEqual(await post("/api/worktree/ensure",{path}),{status:200,body:{restored:false}},"there is no such project on this computer");
  }finally{
    if(gui)await gui.close();
    await rm(home,{recursive:true,force:true,maxRetries:30,retryDelay:100});
  }
});
