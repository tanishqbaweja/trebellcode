import { lstat, readdir } from "node:fs/promises";
import { join, posix, resolve } from "node:path";
import { branchGoneReason, folderInTheWay, git, gitInfo, removeWorktree, restoreWorktree, worktreeTurn, worktreeTurnKey } from "./git-service.mjs";
import { statusPath } from "./workspace.mjs";

function key(path){const value=resolve(String(path||""));return process.platform==="win32"?value.toLowerCase():value}
function remoteKey(path){const value=posix.normalize(String(path||"").replace(/\\/g,"/"));return value.length>1?value.replace(/\/$/,""):value}
export function resolveCleanupPolicy(project,settings={}){return project?.worktreeCleanup??settings?.worktreeCleanup??{mode:"off"}}
// The words for a managed worktree made again with a folder left in its place moved aside, to aside: where the folder is comes first,
// as a row cut to its width shows the start of its text.
export const setAsideNotice=aside=>`The folder left where this worktree was is now at ${aside}, with everything in it. The worktree was made again in its place.`;

// ---- Work git status does not show ----------------------------------------------------------------------------------------
// git status, and git worktree remove when not forced (it runs git status itself), pass over three kinds of work, which a cleanup
// would delete with the rest of the tree: untracked files that status.showUntrackedFiles=no hides; edits to files marked
// skip-worktree or assume-unchanged; and a repository of its own among the ignored files, whose history may be nowhere else. A
// worktree that holds any of them is kept, and so is one where a check gets no answer from git. Each is read in the worktree's top
// folder, after the rules have chosen it.
async function hiddenWork(ops,root){
  const status=await ops.git(root,["status","--porcelain=v1","-b","--untracked-files=normal","--ignore-submodules=none"],{allowFailure:true});
  if(!status.ok)return "not_checked";
  if(status.stdout.split(/\r?\n/).slice(1).some(Boolean))return "dirty";
  return await flaggedEdits(ops,root)||await ops.nestedRepository(root);
}
// The edits to flagged files: git ls-files -v tags a skip-worktree file S and an assume-unchanged one with a lower-case letter. Each
// such file in the worktree is hashed as git would store it (git hash-object applies its filters and line endings) and compared
// with the index's copy. A sparse checkout flags every file outside its cone skip-worktree, and git itself takes the flag off one it
// finds on disk, so there only the assume-unchanged ones are compared. A flagged link, a flagged file git cannot hash (gone, or a
// folder now) and more flagged files than are worth hashing count as edits.
const FLAGGED_MOST=2000;
async function flaggedEdits(ops,root){
  const listed=await ops.git(root,["ls-files","-s","-v"],{allowFailure:true,maxBuffer:64*1024*1024});
  if(!listed.ok)return "not_checked";
  let flagged=[];
  for(const line of listed.stdout.split(/\r?\n/)){
    const match=/^(\S) (\d{6}) ([0-9a-f]+) \d\t(.+)$/.exec(line);
    if(match&&(match[1]==="S"||/^[a-z]$/.test(match[1]))&&match[2]!=="160000")flagged.push({tag:match[1],mode:match[2],id:match[3],path:statusPath(match[4])});
  }
  if(flagged.some(entry=>entry.tag==="S")&&String((await ops.git(root,["config","--type=bool","core.sparseCheckout"],{allowFailure:true})).stdout).trim()==="true")flagged=flagged.filter(entry=>entry.tag!=="S");
  if(!flagged.length)return null;
  if(flagged.length>FLAGGED_MOST||flagged.some(entry=>entry.mode==="120000"))return "hidden_changes";
  for(let start=0;start<flagged.length;){
    let end=start,length=0;
    while(end<flagged.length&&(end===start||length+flagged[end].path.length<16000)){length+=flagged[end].path.length+1;end++}
    const batch=flagged.slice(start,end),hashed=await ops.git(root,["hash-object","--",...batch.map(entry=>entry.path)],{allowFailure:true});
    const ids=hashed.ok?hashed.stdout.split(/\r?\n/).filter(Boolean):[];
    if(batch.some((entry,index)=>ids[index]!==entry.id))return "hidden_changes";
    start=end;
  }
  return null;
}
// A repository of its own among a local worktree's ignored files: a folder holding a .git (git's own sign of one), or HEAD, objects
// and refs (a bare one). The ignored folders git lists are walked without following a link (a junction or a symbolic link, which a
// remove takes out first and never deletes through), and no further once one is found. A walk past a million entries is not
// finished, and the worktree is kept.
async function localNestedRepository(root){
  const listed=await git(root,["ls-files","--others","--ignored","--exclude-standard","--directory","-z"],{allowFailure:true,maxBuffer:64*1024*1024});
  if(!listed.ok)return "not_checked";
  const folders=listed.stdout.split("\0").filter(path=>path.endsWith("/")).map(path=>join(root,path));
  for(let seen=0;folders.length;){
    const folder=folders.pop();let entries;
    try{entries=await readdir(folder,{withFileTypes:true})}catch{continue}
    seen+=entries.length;if(seen>1_000_000)return "not_checked";
    const named=new Map(entries.map(entry=>[entry.name.toLowerCase(),entry]));
    if(named.has(".git")||(named.get("head")?.isFile()&&named.get("objects")?.isDirectory()&&named.get("refs")?.isDirectory()))return "nested_repository";
    for(const entry of entries){
      const path=join(folder,entry.name);
      // readdir calls any reparse point a link on Windows: a OneDrive placeholder folder, say, is a folder to lstat.
      if(entry.isDirectory()||(entry.isSymbolicLink()&&(await lstat(path).catch(()=>null))?.isDirectory()))folders.push(path);
    }
  }
  return null;
}

const LOCAL_OPS=Object.freeze({key,git,gitInfo,removeWorktree,restoreWorktree,nestedRepository:localNestedRepository});

// What a session keeps of a remote git's output. The environment manager drops the rest without a word and keeps the exit code, and
// takes carriage returns and zero bytes out of what it keeps and white space off its end, so an output within a few KB of the cap
// counts as cut: as a failure, as a local git's output past its buffer is, since the lines past the cut (flagged files, say) were
// never read.
const REMOTE_GIT_OUTPUT=8*1024*1024,REMOTE_CUT_MARGIN=4096;
// A bare repository (a file HEAD beside the folders objects and refs) in the ignored folders given as arguments, looked for on a
// remote host as the local walk looks: find gives each HEAD without following a link, and the script says "bare" for one beside the
// two folders, then "walked" once all were looked through. A find that cannot finish (a folder gone or one it cannot read) exits 1.
const REMOTE_BARE_REPOSITORY_SCRIPT=[
  "h=$(find \"$@\" -type f -name HEAD) || exit 1",
  "printf '%s\\n' \"$h\" | while IFS= read -r f; do p=${f%HEAD}; if [ -n \"$f\" ] && [ -d \"${p}objects\" ] && [ -d \"${p}refs\" ]; then printf 'bare\\n'; break; fi; done",
  "printf 'walked\\n'",
].join("\n");
// A folder left where a remote worktree is made again, moved aside on its host as git-service's setFolderAside moves one here: it says
// "moved" once a folder that holds anything is at its new name (the second argument), nothing for no such folder, and exits 1 for a
// move that fails.
const REMOTE_SET_ASIDE_SCRIPT=`if [ -d "$1" ] && [ -n "$(ls -A "$1" 2>/dev/null)" ]; then mv -- "$1" "$2" || exit 1; echo moved; fi`;
async function refSha(ops,cwd,ref){const result=await ops.git(cwd,["rev-parse",ref],{allowFailure:true});return result.ok?result.stdout.trim():null}
async function isAncestor(ops,cwd,ancestor,descendant){const result=await ops.git(cwd,["merge-base","--is-ancestor",ancestor,descendant],{allowFailure:true});return result.ok}

async function inspectManagedWorktreeWithOps(project,{settings={},activePaths=[],referencedPaths=[],reason=null,now=Date.now()}={},ops=LOCAL_OPS){
  const managed=project?.managedWorktree;if(!managed?.root||!managed?.branch)return {eligible:false,reason:"not_managed"};
  const policy=resolveCleanupPolicy(project,settings);if(policy?.mode!=="custom")return {eligible:false,reason:"cleanup_off",policy};
  const pathKeyFn=ops.key||key,rules=policy.rules||{},pathKey=pathKeyFn(project.path),active=new Set(activePaths.map(pathKeyFn)),referenced=new Set(referencedPaths.map(pathKeyFn));
  if(managed.cleanedAt)return {eligible:false,reason:"already_cleaned",policy};
  if(active.has(pathKey))return {eligible:false,reason:"active",policy};
  if(reason==="thread-delete"&&rules.worktreeOnDelete&&referenced.has(pathKey))return {eligible:false,reason:"threads_remain",policy};
  const info=await ops.gitInfo(project.path);if(!info.isGit)return {eligible:false,reason:"missing_or_not_git",policy};
  if(info.status.length)return {eligible:false,reason:"dirty",policy};
  const rootInfo=await ops.gitInfo(managed.root);if(!rootInfo.isGit)return {eligible:false,reason:"source_missing",policy};
  if(!rootInfo.worktrees.some(item=>pathKeyFn(item.path)===pathKey))return {eligible:false,reason:"not_registered",policy};
  const triggers=[];
  if(reason==="thread-delete"&&rules.worktreeOnDelete&&!referenced.has(pathKey))triggers.push("thread_deleted");
  if(rules.worktreeAfterDays!=null){const cutoff=Number(rules.worktreeAfterDays)*86400000;if(now-Number(project.lastOpenedAt||managed.createdAt||now)>=cutoff)triggers.push("inactive")}
  const base=managed.baseBranch||null;
  if(base){
    const [headSha,baseSha]=await Promise.all([refSha(ops,project.path,"HEAD"),refSha(ops,project.path,base)]);
    if(headSha&&baseSha){
      if(rules.worktreeUnchanged){const ahead=await ops.git(project.path,["rev-list","--count",`${base}..HEAD`],{allowFailure:true});if(ahead.ok&&Number(ahead.stdout.trim())===0)triggers.push("unchanged")}
      if(rules.worktreeOnMerge&&headSha!==baseSha&&await isAncestor(ops,project.path,"HEAD",base))triggers.push("merged");
    }
  }
  if(!triggers.length)return {eligible:false,reason:"no_rule_matched",policy};
  const hidden=await hiddenWork(ops,info.root||project.path);if(hidden)return {eligible:false,reason:hidden,triggers,policy};
  return {eligible:true,reason:triggers[0],triggers,policy,info};
}
export async function inspectManagedWorktree(project,options={}){return inspectManagedWorktreeWithOps(project,options,LOCAL_OPS)}

export class WorktreeCleanupService{
  constructor({state,environments=null,getUsage=()=>({activePaths:[],referencedPaths:[]}),log=()=>{}}={}){this.state=state;this.environments=environments;this.getUsage=getUsage;this.log=log}
  async #remoteGit(project,cwd,args,{allowFailure=false,timeoutMs=120000}={}){
    const result=await this.environments.executeArgv(project.environmentId,{command:"git",args,cwd,timeoutMs,maxOutput:REMOTE_GIT_OUTPUT}),exitCode=Number(result?.exitCode),stdout=String(result?.stdout||"");
    const cut=Buffer.byteLength(stdout,"utf8")>=REMOTE_GIT_OUTPUT-REMOTE_CUT_MARGIN,ok=Number.isFinite(exitCode)&&exitCode===0&&!result?.timedOut&&!cut,normalized={ok,stdout,stderr:String(result?.stderr||""),code:Number.isFinite(exitCode)?exitCode:1};
    if(!ok&&!allowFailure)throw new Error(cut?"git wrote more than the 8 MB Trebell reads from "+cwd+".":(normalized.stderr||normalized.stdout||"git failed").trim());return normalized;
  }
  // A bare repository among a remote worktree's ignored folders (REMOTE_BARE_REPOSITORY_SCRIPT): the folders go about 16000
  // characters at a time, under any host's limit on a command line, each from the worktree's top folder. A walk that does not say it
  // looked through them all (it could not finish, or it ran out of time) keeps the worktree.
  async #remoteBareRepository(project,root,folders){
    for(let start=0;start<folders.length;){
      let end=start,length=0;
      while(end<folders.length&&(end===start||length+folders[end].length<16000)){length+=folders[end].length+3;end++}
      const result=await this.environments.executeArgv(project.environmentId,{command:"sh",args:["-c",REMOTE_BARE_REPOSITORY_SCRIPT,"sh",...folders.slice(start,end).map(path=>"./"+path)],cwd:root,timeoutMs:120000,maxOutput:64*1024});
      const said=String(result?.stdout||"").split(/\r?\n/);
      if(said.includes("bare"))return "nested_repository";
      if(Number(result?.exitCode)!==0||result?.timedOut||!said.includes("walked"))return "not_checked";
      start=end;
    }
    return null;
  }
  async #remoteGitInfo(project,cwd){
    const rootRes=await this.#remoteGit(project,cwd,["rev-parse","--show-toplevel"],{allowFailure:true});if(!rootRes.ok)return {isGit:false,cwd,root:null,branch:null,status:[],worktrees:[]};
    const root=rootRes.stdout.trim(),branchRes=await this.#remoteGit(project,root,["branch","--show-current"],{allowFailure:true}),statusRes=await this.#remoteGit(project,root,["status","--porcelain=v1","-b"],{allowFailure:true}),worktreeRes=await this.#remoteGit(project,root,["worktree","list","--porcelain"],{allowFailure:true});
    const statusLines=statusRes.stdout.split(/\r?\n/).filter(Boolean),worktrees=[];let current=null;
    for(const line of worktreeRes.stdout.split(/\r?\n/)){if(line.startsWith("worktree ")){if(current)worktrees.push(current);current={path:line.slice(9)}}else if(current&&line.startsWith("HEAD "))current.head=line.slice(5);else if(current&&line.startsWith("branch "))current.branch=line.slice(7).replace(/^refs\/heads\//,"")}
    if(current)worktrees.push(current);return {isGit:true,cwd,root,branch:branchRes.stdout.trim()||null,status:statusLines.slice(1).map(line=>({code:line.slice(0,2),path:line.slice(3)})),statusHeader:statusLines[0]||"",worktrees};
  }
  // A remote worktree add or remove waits its turn in its repository's queue, as the local ones and source control's do (git-service
  // worktreeTurn).
  async #remoteWorktreeTurn(project,root,task){return worktreeTurn(await worktreeTurnKey(root,{gitFn:(cwd,args,options)=>this.#remoteGit(project,cwd,args,options),remote:true}),task)}
  #ops(project){
    if(!project?.environmentId)return LOCAL_OPS;
    const profile=this.environments?.get?.(project.environmentId);
    if(!profile)throw new Error("Pinned worktree environment could not be found");
    if(profile.type==="local")return LOCAL_OPS;
    return {
      key:remoteKey,
      git:(cwd,args,options={})=>this.#remoteGit(project,cwd,args,options),
      gitInfo:cwd=>this.#remoteGitInfo(project,cwd),
      removeWorktree:async(root,path,{force=false}={})=>{const args=["worktree","remove"];if(force)args.push("--force");args.push(path);await this.#remoteWorktreeTurn(project,root,()=>this.#remoteGit(project,root,args,{timeoutMs:180000}));return this.#remoteGitInfo(project,root)},
      // As git-service's restoreWorktree: an add git refuses is followed by the same checks on the host (the branch still there, a folder
      // git refused the add for moved aside, git's entry for a lost worktree removed), the add runs again, and the folder goes back
      // where it was when that add fails too.
      restoreWorktree:async(root,{branch,path,submodules="recursive"}={})=>{
        const add=()=>this.#remoteWorktreeTurn(project,root,()=>this.#remoteGit(project,root,["worktree","add",path,branch],{timeoutMs:180000}));
        let setAside=null;
        try{await add()}
        catch(error){
          if(!(await this.#remoteGit(project,root,["rev-parse","--verify","-q","refs/heads/"+branch],{allowFailure:true})).ok)throw new Error(branchGoneReason(branch),{cause:error});
          if(folderInTheWay(error)){
            const aside=remoteKey(path)+".left-"+Date.now().toString(36);
            const moved=await this.environments.executeArgv(project.environmentId,{command:"sh",args:["-c",REMOTE_SET_ASIDE_SCRIPT,"sh",path,aside],cwd:root,timeoutMs:120000,maxOutput:4096});
            if(Number(moved?.exitCode)!==0||moved?.timedOut)throw new Error("A folder is still where the worktree was ("+path+"), and it could not be moved aside: "+String(moved?.stderr||moved?.stdout||"the move failed").trim(),{cause:error});
            if(String(moved?.stdout||"").split(/\r?\n/).includes("moved"))setAside=aside;
          }
          const listed=await this.#remoteGit(project,root,["worktree","list","--porcelain"],{allowFailure:true});
          const registered=listed.stdout.split(/\r?\n/).some(line=>line.startsWith("worktree ")&&remoteKey(line.slice(9))===remoteKey(path));
          if(!setAside&&!registered)throw error;
          if(registered)await this.#remoteWorktreeTurn(project,root,()=>this.#remoteGit(project,root,["worktree","remove","--force",path],{allowFailure:true,timeoutMs:180000}));
          try{await add()}
          catch(again){
            if(!setAside)throw again;
            const back=await this.environments.executeArgv(project.environmentId,{command:"mv",args:["--",setAside,path],cwd:root,timeoutMs:120000,maxOutput:4096}).catch(()=>null);
            throw new Error(Number(back?.exitCode)===0&&!back?.timedOut?again.message:`${again.message}\nThe folder that was where the worktree was is now ${setAside}.`,{cause:again});
          }
        }
        if(submodules!=="none"){const args=["submodule","update","--init"];if(submodules!=="top-level")args.push("--recursive");await this.#remoteGit(project,path,args,{timeoutMs:300000})}
        return {worktree:path,submodules,...(setAside?{setAside}:{}),info:await this.#remoteGitInfo(project,root)};
      },
      // On another host git itself finds a repository of its own among the ignored files: a dry run of git clean names it on a
      // "Would skip repository" line (git there follows no symbolic link). Only "Would remove" lines are nothing at stake, so a line
      // worded otherwise (git in another language) keeps the worktree too. git clean does not take a bare repository for one, though,
      // and names the ignored folder that holds it "Would remove <folder>/", so each such folder is looked through for one.
      nestedRepository:async root=>{
        const dry=await this.#remoteGit(project,root,["clean","-n","-d","-X"],{allowFailure:true});
        if(!dry.ok)return "not_checked";
        const lines=dry.stdout.split(/\r?\n/).filter(Boolean);
        if(lines.some(line=>!line.startsWith("Would remove ")))return "nested_repository";
        return this.#remoteBareRepository(project,root,lines.map(line=>statusPath(line.slice("Would remove ".length))).filter(path=>path.endsWith("/")));
      },
    };
  }
  #pathKey(path,environmentId=null){const profile=environmentId?this.environments?.get?.(environmentId):null;return environmentId&&profile?.type!=="local"?remoteKey(path):key(path)}
  async inspect(project,options={}){const usage=this.getUsage();const scoped=this.state.projectSettings(project.path,project.environmentId||null);return inspectManagedWorktreeWithOps(project,{settings:{...this.state.settings(),worktreeCleanup:scoped.effective.worktreeCleanup},...usage,...options},this.#ops(project))}
  async cleanupProject(project,{reason=null,now=Date.now()}={}){
    const inspection=await this.inspect(project,{reason,now});if(!inspection.eligible)return {removed:false,projectId:project.id,path:project.path,...inspection};
    await this.#ops(project).removeWorktree(project.managedWorktree.root,project.path,{force:false});
    const updated=this.state.touchProject(project.path,{environmentId:project.environmentId||null,managedWorktree:{...project.managedWorktree,cleanedAt:Date.now(),cleanupReason:inspection.reason}});
    this.log(`cleaned worktree ${project.path} (${inspection.reason})`);return {removed:true,projectId:project.id,path:project.path,reason:inspection.reason,triggers:inspection.triggers,project:updated};
  }
  async sweep({reason=null,path=null,now=Date.now()}={}){
    const results=[];
    for(const project of this.state.projects()){
      if(!project.managedWorktree)continue;if(path&&this.#pathKey(project.path,project.environmentId||null)!==this.#pathKey(path,project.environmentId||null))continue;
      try{results.push(await this.cleanupProject(project,{reason,now}))}catch(error){results.push({removed:false,projectId:project.id,path:project.path,reason:"error",error:error.message||String(error)})}
    }
    return {results,removed:results.filter(item=>item.removed).length};
  }
  async ensure(path,environmentId=null){
    const project=this.state.projects().find(item=>(item.environmentId||null)===(environmentId||null)&&this.#pathKey(item.path,environmentId)===this.#pathKey(path,environmentId));if(!project?.managedWorktree)return {restored:false,project};
    const ops=this.#ops(project),info=await ops.gitInfo(project.path);
    if(info.isGit){
      if(project.managedWorktree.cleanedAt){const updated=this.state.touchProject(project.path,{environmentId:project.environmentId||null,managedWorktree:{...project.managedWorktree,cleanedAt:null,cleanupReason:null}});return {restored:false,reconciled:true,project:updated}}
      return {restored:false,project};
    }
    const restored=await ops.restoreWorktree(project.managedWorktree.root,{branch:project.managedWorktree.branch,path:project.path,submodules:project.managedWorktree.submodules});
    if(restored?.setAside)this.log(`made worktree ${project.path} again; the folder left there is now ${restored.setAside}`);
    const updated=this.state.touchProject(project.path,{environmentId:project.environmentId||null,managedWorktree:{...project.managedWorktree,cleanedAt:null,cleanupReason:null}});
    // What the thread or the Projects page that asked says: where the folder left in the worktree's place is now.
    return {restored:true,project:updated,result:restored,...(restored?.setAside?{notice:setAsideNotice(restored.setAside)}:{})};
  }
}
