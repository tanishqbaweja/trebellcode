import { createWorktree, removeWorktree, takeBackBranch } from "./git-service.mjs";

function normalizeSubmodules(value){return ["recursive","top-level","none"].includes(String(value||""))?String(value):"recursive"}

// A delegated agent's worktree, on a branch Trebell names (freeName: one a branch already has or blocks gives way to a free one).
export async function createDelegationWorktree({
  sourceCwd,environmentId=null,branch,path,baseBranch=null,submodules="recursive",
  createLocal=createWorktree,removeLocal=removeWorktree,runRemoteGit=null,executeRemoteArgv=null,
}={}){
  const mode=normalizeSubmodules(submodules);
  if(!environmentId)return createLocal(sourceCwd,{branch,path,baseBranch,submodules:mode,freeName:true});
  if(typeof runRemoteGit!=="function")throw new Error("Remote delegation worktrees require a remote Git executor");
  let created=false,made=branch,start=null;
  try{
    const result=await runRemoteGit({action:"worktree-create",name:branch,path,startPoint:baseBranch,freeName:true});created=true;made=result?.branch||branch;start=result?.startCommit||null;
    if(mode!=="none"){
      if(typeof executeRemoteArgv!=="function")throw new Error("Remote delegation submodule setup requires a remote command executor");
      const args=["submodule","update","--init"];if(mode==="recursive")args.push("--recursive");
      const update=await executeRemoteArgv({command:"git",args,cwd:path,timeoutMs:300000,maxOutput:2*1024*1024});
      if(Number(update?.exitCode)!==0)throw new Error(String(update?.stderr||update?.stdout||"Remote worktree submodule setup failed").trim());
    }
    return {worktree:path,branch:made,info:result?.info||null,output:result?.output||"",remote:true};
  }catch(error){
    // The worktree the setup failed in goes, and then its branch, which the add made for it, while it is still at the commit it started
    // at and no worktree has it checked out (takeBackBranch: one whose worktree stayed stays too).
    if(created){
      await runRemoteGit({action:"worktree-remove",path,force:true}).catch(()=>{});
      if(typeof executeRemoteArgv==="function")await takeBackBranch(made,start,async args=>{
        const ran=await executeRemoteArgv({command:"git",args,cwd:sourceCwd,timeoutMs:30000,maxOutput:1024*1024});
        return {ok:Number(ran?.exitCode)===0&&!ran?.timedOut,code:Number(ran?.exitCode),stdout:String(ran?.stdout||""),stderr:String(ran?.stderr||"")};
      }).catch(()=>{});
    }
    throw error;
  }
}

export async function cleanupDelegationWorktree({sourceCwd,worktreePath,environmentId=null,removeLocal=removeWorktree,runRemoteGit=null}={}){
  if(!worktreePath)return {ok:true,skipped:true};
  if(environmentId){
    if(typeof runRemoteGit!=="function")throw new Error("Remote delegation worktree cleanup requires a remote Git executor");
    return runRemoteGit({action:"worktree-remove",path:worktreePath,force:true});
  }
  return removeLocal(sourceCwd,worktreePath,{force:true});
}
