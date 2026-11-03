import test from "node:test";
import assert from "node:assert/strict";
import { prepareWorktree } from "../ui/src/turn-support.js";

// A send in New worktree mode opens the worktree it makes as a project (App's touchProject), and a project that answers puts its
// defaults in the composer for what the person did not pick since they asked for it (since). The worktree is the send's own
// workspace, so every pick made for that send stays: its access level went back to the project's default after the send, for the
// turns that follow in that thread.
test("a worktree made for a send keeps the access level, model and workspace mode picked for that send when its project opens",async()=>{
  const realFetch=globalThis.fetch,asked=[];
  globalThis.fetch=async(path,init={})=>{
    const url=String(path);asked.push(url);
    const answer=url.startsWith("/api/git/info")?{isGit:true,root:"/repo",branch:"main"}:url==="/api/git/action"?{result:{worktree:"/repo-trebell-model-a-1",setup:null}}:{};
    return new Response(JSON.stringify(answer),{status:200,headers:{"content-type":"application/json"}});
  };
  try{
    const opened=[];
    const deps={setWorktreeSetup:()=>{},setPanel:()=>{},showActionError:()=>{},worktreeCardErrors:new WeakSet(),touchProject:async(path,environmentId,options)=>{opened.push({path,options})}};
    const worktree=await prepareWorktree(deps,"/repo","model-a",{owns:()=>true});
    assert.equal(worktree,"/repo-trebell-model-a-1");
    assert.deepEqual(asked,["/api/git/info?path=%2Frepo","/api/git/action"]);
    assert.equal(opened.length,1);assert.equal(opened[0].path,"/repo-trebell-model-a-1");
    assert.equal(opened[0].options.since,-Infinity,"a pick made at any time before the send stays when the worktree's project answers");
    assert.equal(typeof opened[0].options.owns,"function");
  }finally{globalThis.fetch=realFetch}
});
