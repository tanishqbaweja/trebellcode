import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { createWorktree, git, gitInfo } from "../src/git-service.mjs";
import { inspectManagedWorktree, WorktreeCleanupService } from "../src/worktree-cleanup.mjs";

const execFileAsync=promisify(execFile);

async function fixture(name){
  const home=await mkdtemp(join(tmpdir(),`trebell-cleanup-${name}-`));const root=join(home,"repo"),worktree=join(home,"worktree");
  await import("node:fs/promises").then(fs=>fs.mkdir(root,{recursive:true}));
  await git(root,["init"]);await git(root,["config","user.email","trebell@example.test"]);await git(root,["config","user.name","Trebell Test"]);
  await writeFile(join(root,"base.txt"),"base");await git(root,["add","base.txt"]);await git(root,["commit","-m","base"]);
  const info=await gitInfo(root);const baseBranch=info.branch;const branch=`trebell-${name}`;
  await createWorktree(root,{branch,path:worktree,baseBranch,submodules:"none"});
  const env={...process.env,TREBELL_HOME:join(home,"state")};const state=new TrebellStateStore(env);
  state.updateSettings({worktreeCleanup:{mode:"custom",rules:{worktreeAfterDays:null,worktreeOnMerge:false,worktreeOnDelete:false,worktreeUnchanged:true}}});
  const project=state.touchProject(worktree,{managedWorktree:{root,branch,baseBranch,submodules:"none",createdAt:Date.now()}});
  return {home,root,worktree,branch,baseBranch,state,project};
}

test("unchanged managed worktree cleans and restores on demand",{timeout:120_000},async()=>{
  const f=await fixture("unchanged");
  try{
    const service=new WorktreeCleanupService({state:f.state});const cleaned=await service.sweep();
    assert.equal(cleaned.removed,1);assert.equal((await gitInfo(f.worktree)).isGit,false);
    const persisted=f.state.projects().find(item=>item.path===f.worktree);assert.ok(persisted.managedWorktree.cleanedAt);assert.equal(persisted.managedWorktree.cleanupReason,"unchanged");
    const restored=await service.ensure(f.worktree);assert.equal(restored.restored,true);assert.equal((await gitInfo(f.worktree)).branch,f.branch);assert.equal(f.state.projects().find(item=>item.path===f.worktree).managedWorktree.cleanedAt,null);
  }finally{await rm(f.home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// The sweep runs at startup and hourly, its remove not forced: an ignored node_modules stops no remove, and git for Windows went into a
// junction there and emptied the folder it points to. The junction's target is in the fixture's own folder.
test("the sweep removes an unchanged managed worktree and leaves the folder a junction in its ignored node_modules points to",{timeout:120_000},async()=>{
  const f=await fixture("junction"),shared=join(f.home,"shared");
  try{
    await writeFile(join(f.root,".git","info","exclude"),"node_modules/\n");await mkdir(join(shared,"pkg"),{recursive:true});await writeFile(join(shared,"pkg","index.js"),"keep\n");
    await mkdir(join(f.worktree,"node_modules"));await symlink(shared,join(f.worktree,"node_modules","pkg-linked"),"junction");
    const cleaned=await new WorktreeCleanupService({state:f.state}).sweep();
    assert.equal(cleaned.removed,1,JSON.stringify(cleaned.results));assert.equal(existsSync(f.worktree),false,"the worktree is gone");
    assert.deepEqual(readdirSync(shared),["pkg"]);assert.equal(readFileSync(join(shared,"pkg","index.js"),"utf8"),"keep\n","the linked folder is as it was");
  }finally{await rm(f.home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

test("dirty and active managed worktrees are never cleaned",{timeout:120_000},async()=>{
  const dirty=await fixture("dirty");
  try{
    await writeFile(join(dirty.worktree,"dirty.txt"),"keep me");const service=new WorktreeCleanupService({state:dirty.state});const result=await service.sweep();
    assert.equal(result.removed,0);assert.equal(result.results[0].reason,"dirty");assert.equal((await gitInfo(dirty.worktree)).isGit,true);
  }finally{await rm(dirty.home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
  const active=await fixture("active");
  try{
    const service=new WorktreeCleanupService({state:active.state,getUsage:()=>({activePaths:[active.worktree],referencedPaths:[active.worktree]})});const result=await service.sweep();
    assert.equal(result.removed,0);assert.equal(result.results[0].reason,"active");assert.equal((await gitInfo(active.worktree)).isGit,true);
  }finally{await rm(active.home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

test("merged and thread-delete rules are conservative",{timeout:120_000},async()=>{
  const f=await fixture("merged");
  try{
    await writeFile(join(f.worktree,"feature.txt"),"feature");await git(f.worktree,["add","feature.txt"]);await git(f.worktree,["commit","-m","feature"]);
    await git(f.root,["merge","--no-ff",f.branch,"-m","merge feature"]);
    const mergedProject={...f.state.projects().find(item=>item.path===f.worktree),worktreeCleanup:{mode:"custom",rules:{worktreeAfterDays:null,worktreeOnMerge:true,worktreeOnDelete:false,worktreeUnchanged:false}}};
    const merged=await inspectManagedWorktree(mergedProject,{settings:f.state.settings()});assert.equal(merged.eligible,true);assert.ok(merged.triggers.includes("merged"));
    const deleteProject={...mergedProject,worktreeCleanup:{mode:"custom",rules:{worktreeAfterDays:null,worktreeOnMerge:false,worktreeOnDelete:true,worktreeUnchanged:false}}};
    const blocked=await inspectManagedWorktree(deleteProject,{settings:f.state.settings(),reason:"thread-delete",referencedPaths:[f.worktree]});assert.equal(blocked.eligible,false);assert.equal(blocked.reason,"threads_remain");
    const allowed=await inspectManagedWorktree(deleteProject,{settings:f.state.settings(),reason:"thread-delete",referencedPaths:[]});assert.equal(allowed.eligible,true);assert.ok(allowed.triggers.includes("thread_deleted"));
  }finally{await rm(f.home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

test("inactivity cleanup accepts only the configured retention window",{timeout:120_000},async()=>{
  const f=await fixture("age");
  try{
    const project={...f.state.projects().find(item=>item.path===f.worktree),lastOpenedAt:Date.now()-31*86400000,worktreeCleanup:{mode:"custom",rules:{worktreeAfterDays:30,worktreeOnMerge:false,worktreeOnDelete:false,worktreeUnchanged:false}}};
    const old=await inspectManagedWorktree(project,{settings:f.state.settings(),now:Date.now()});assert.equal(old.eligible,true);assert.ok(old.triggers.includes("inactive"));
    const recent=await inspectManagedWorktree({...project,lastOpenedAt:Date.now()-5*86400000},{settings:f.state.settings(),now:Date.now()});assert.equal(recent.eligible,false);assert.equal(recent.reason,"no_rule_matched");
  }finally{await rm(f.home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

test("remote managed worktree cleanup and restore stay inside the pinned environment",async()=>{
  const root="/srv/repo",worktree="/srv/repo-trebell-feature",environmentId="ssh-1",calls=[];let removed=false;
  let project={id:"remote-project",path:worktree,environmentId,lastOpenedAt:Date.now(),worktreeCleanup:{mode:"custom",rules:{worktreeAfterDays:null,worktreeOnMerge:false,worktreeOnDelete:false,worktreeUnchanged:true}},managedWorktree:{root,branch:"feature",baseBranch:"main",submodules:"none",createdAt:Date.now(),cleanedAt:null,cleanupReason:null}};
  const state={
    settings:()=>({}),projectSettings:()=>({effective:{worktreeCleanup:project.worktreeCleanup}}),projects:()=>[structuredClone(project)],
    touchProject:(_path,patch)=>{project={...project,...patch,managedWorktree:patch.managedWorktree?{...patch.managedWorktree}:project.managedWorktree};return structuredClone(project)},
  };
  const environments={
    get:id=>id===environmentId?{id,type:"ssh",cwd:root}:null,
    executeArgv:async(id,request)=>{
      assert.equal(id,environmentId);calls.push(structuredClone(request));
      // The one command that is not git: the walk of the ignored folder git clean names (node_modules/) for a bare repository, in the
      // worktree on the remote host.
      if(request.command==="sh"){assert.equal(request.cwd,worktree);assert.deepEqual(request.args.slice(2),["sh","./node_modules/"]);return {exitCode:0,stdout:"walked\n",stderr:""}}
      assert.equal(request.command,"git");const args=request.args||[],command=args[0];
      if(command==="rev-parse"&&args[1]==="--show-toplevel"){
        if(removed&&request.cwd===worktree)return {exitCode:128,stdout:"",stderr:"not a git repository"};
        return {exitCode:0,stdout:(request.cwd===worktree?worktree:root)+"\n",stderr:""};
      }
      if(command==="branch")return {exitCode:0,stdout:(request.cwd===worktree?"feature":"main")+"\n",stderr:""};
      if(command==="status")return {exitCode:0,stdout:`## ${request.cwd===worktree?"feature":"main"}\n`,stderr:""};
      if(command==="worktree"&&args[1]==="list")return {exitCode:0,stdout:`worktree ${root}\nHEAD rootsha\nbranch refs/heads/main\n\n${removed?"":`worktree ${worktree}\nHEAD same-sha\nbranch refs/heads/feature\n\n`}`,stderr:""};
      if(command==="rev-parse")return {exitCode:0,stdout:"same-sha\n",stderr:""};
      if(command==="rev-list")return {exitCode:0,stdout:"0\n",stderr:""};
      // The checks for work git status does not show: no flagged file, and nothing but ignored files git would remove.
      if(command==="ls-files")return {exitCode:0,stdout:"H 100644 base-sha 0\tbase.txt\n",stderr:""};
      if(command==="clean"){assert.deepEqual(args,["clean","-n","-d","-X"]);return {exitCode:0,stdout:"Would remove node_modules/\n",stderr:""}}
      if(command==="worktree"&&args[1]==="remove"){assert.equal(request.cwd,root);assert.equal(args.at(-1),worktree);removed=true;return {exitCode:0,stdout:"",stderr:""}}
      if(command==="worktree"&&args[1]==="add"){assert.equal(request.cwd,root);assert.deepEqual(args.slice(0,4),["worktree","add",worktree,"feature"]);removed=false;return {exitCode:0,stdout:"",stderr:""}}
      throw new Error(`unexpected remote git ${args.join(" ")} in ${request.cwd}`);
    },
  };
  const service=new WorktreeCleanupService({state,environments});
  const cleaned=await service.sweep();assert.equal(cleaned.removed,1);assert.equal(removed,true);assert.ok(project.managedWorktree.cleanedAt);assert.equal(project.managedWorktree.cleanupReason,"unchanged");
  const restored=await service.ensure(worktree,environmentId);assert.equal(restored.restored,true);assert.equal(removed,false);assert.equal(project.managedWorktree.cleanedAt,null);
  assert.equal(calls.some(call=>/^[A-Za-z]:\\/.test(String(call.cwd||""))),false,"remote cleanup must not reinterpret remote paths as local Windows paths");
});

test("named local worktree environments keep local Git mechanics",{timeout:120_000},async()=>{
  const f=await fixture("named-local");
  try{
    const managed={...f.project.managedWorktree},project=f.state.touchProject(f.worktree,{environmentId:"local-named",managedWorktree:managed});let environmentExecutions=0;
    const environments={get:id=>id==="local-named"?{id,type:"local",cwd:f.worktree}:null,executeArgv:async()=>{environmentExecutions++;throw new Error("named local worktrees should use local Git")}};
    const inspection=await new WorktreeCleanupService({state:f.state,environments}).inspect(project);assert.equal(inspection.eligible,true);assert.ok(inspection.triggers.includes("unchanged"));assert.equal(environmentExecutions,0);
  }finally{await rm(f.home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// git status, and git worktree remove when not forced, pass over edits to a file marked skip-worktree or assume-unchanged, untracked
// files that status.showUntrackedFiles=no hides, and a repository of its own among the ignored files, so a cleanup would have deleted
// them with the tree. Each keeps the worktree now, and says why; a flagged file left as it is and a link to a repository do not.
test("a cleanup keeps a worktree with work git status does not show",{timeout:240_000},async()=>{
  const kept=async(name,prepare,reason)=>{
    const f=await fixture(name);
    try{
      await prepare(f);
      const result=await new WorktreeCleanupService({state:f.state}).sweep();
      assert.equal(result.removed,0,name+": "+JSON.stringify(result.results));assert.equal(result.results[0].reason,reason,name);
      assert.equal((await gitInfo(f.worktree)).isGit,true,name+": the worktree is still there");
    }finally{await rm(f.home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
  };
  await kept("skip-worktree",async f=>{await git(f.worktree,["update-index","--skip-worktree","base.txt"]);await writeFile(join(f.worktree,"base.txt"),"local only")},"hidden_changes");
  await kept("assume-unchanged",async f=>{await git(f.worktree,["update-index","--assume-unchanged","base.txt"]);await writeFile(join(f.worktree,"base.txt"),"local only")},"hidden_changes");
  await kept("hidden-untracked",async f=>{await git(f.worktree,["config","status.showUntrackedFiles","no"]);await writeFile(join(f.worktree,"notes.txt"),"keep me")},"dirty");
  await kept("ignored-repository",async f=>{
    await writeFile(join(f.root,".git","info","exclude"),"vendor/\n");await mkdir(join(f.worktree,"vendor","lib"),{recursive:true});
    await git(join(f.worktree,"vendor","lib"),["init"]);
  },"nested_repository");
  await kept("ignored-bare-repository",async f=>{
    await writeFile(join(f.root,".git","info","exclude"),"mirrors/\n");await mkdir(join(f.worktree,"mirrors"),{recursive:true});
    await git(join(f.worktree,"mirrors"),["init","--bare","tool.git"]);
  },"nested_repository");
  // A flagged file as it is in the index, and an ignored folder that only links to a repository (npm link), stop no cleanup.
  const f=await fixture("flagged-unchanged"),library=join(f.home,"library");
  try{
    await git(f.worktree,["update-index","--assume-unchanged","base.txt"]);
    await writeFile(join(f.root,".git","info","exclude"),"node_modules/\n");await mkdir(library);await git(library,["init"]);
    await mkdir(join(f.worktree,"node_modules"));await symlink(library,join(f.worktree,"node_modules","library"),process.platform==="win32"?"junction":"dir");
    const result=await new WorktreeCleanupService({state:f.state}).sweep();
    assert.equal(result.removed,1,JSON.stringify(result.results));assert.equal(existsSync(f.worktree),false);
    assert.equal((await gitInfo(library)).isGit,true,"the linked repository is as it was");
  }finally{await rm(f.home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// In a remote environment git itself names a repository of its own among the ignored files ("Would skip repository" from a dry run
// of git clean), and a line git words otherwise keeps the worktree too.
test("a remote managed worktree with a repository of its own among its ignored files is kept",async()=>{
  const root="/srv/repo",worktree="/srv/repo-trebell-feature",environmentId="ssh-1";let removed=false,dry="";
  const project={id:"remote-project",path:worktree,environmentId,lastOpenedAt:Date.now(),worktreeCleanup:{mode:"custom",rules:{worktreeAfterDays:null,worktreeOnMerge:false,worktreeOnDelete:false,worktreeUnchanged:true}},managedWorktree:{root,branch:"feature",baseBranch:"main",submodules:"none",createdAt:Date.now(),cleanedAt:null,cleanupReason:null}};
  const state={settings:()=>({}),projectSettings:()=>({effective:{worktreeCleanup:project.worktreeCleanup}}),projects:()=>[structuredClone(project)],touchProject:()=>structuredClone(project)};
  const environments={
    get:id=>id===environmentId?{id,type:"ssh",cwd:root}:null,
    executeArgv:async(_id,request)=>{
      const args=request.args||[],command=args[0];
      // The walk of the ignored folders git clean would remove, for a bare repository: none in node_modules/.
      if(request.command==="sh"){assert.deepEqual(args.slice(2),["sh","./node_modules/"]);return {exitCode:0,stdout:"walked\n",stderr:""}}
      if(command==="rev-parse"&&args[1]==="--show-toplevel")return {exitCode:0,stdout:(request.cwd===worktree?worktree:root)+"\n",stderr:""};
      if(command==="branch")return {exitCode:0,stdout:"feature\n",stderr:""};
      if(command==="status")return {exitCode:0,stdout:"## feature\n",stderr:""};
      if(command==="worktree"&&args[1]==="list")return {exitCode:0,stdout:`worktree ${root}\nHEAD rootsha\nbranch refs/heads/main\n\nworktree ${worktree}\nHEAD same-sha\nbranch refs/heads/feature\n\n`,stderr:""};
      if(command==="rev-parse")return {exitCode:0,stdout:"same-sha\n",stderr:""};
      if(command==="rev-list")return {exitCode:0,stdout:"0\n",stderr:""};
      if(command==="ls-files")return {exitCode:0,stdout:"",stderr:""};
      if(command==="clean")return {exitCode:0,stdout:dry,stderr:""};
      if(command==="worktree"&&args[1]==="remove"){removed=true;return {exitCode:0,stdout:"",stderr:""}}
      throw new Error(`unexpected remote git ${args.join(" ")}`);
    },
  };
  const service=new WorktreeCleanupService({state,environments});
  for(const [said,reason] of [["Would skip repository vendor/lib\nWould remove node_modules/\n","nested_repository"],["Würde Verzeichnis node_modules/ entfernen\n","nested_repository"]]){
    dry=said;const result=await service.sweep();
    assert.equal(result.removed,0);assert.equal(result.results[0].reason,reason,said);assert.equal(removed,false);
  }
  dry="Would remove node_modules/\nWould remove .env\n";
  assert.equal((await service.sweep()).removed,1,"ignored files alone stop no cleanup");assert.equal(removed,true);
});

// The shell a remote environment runs its commands in: sh, or on Windows the one Git for Windows ships.
async function posixShell(){
  if(process.platform!=="win32")return "sh";
  const sh=join(dirname(dirname(dirname((await execFileAsync("git",["--exec-path"],{windowsHide:true})).stdout.trim()))),"bin","sh.exe");
  return existsSync(sh)?sh:null;
}

// git clean does not take a bare repository (HEAD, objects and refs, no .git) for a repository of its own: it names the ignored folder
// that holds one "Would remove", however deep the repository is, so a remote worktree with a mirror among its ignored files was
// removed with it. Each such folder is now walked on the host for one, as the local walk looks; a walk that cannot finish keeps the
// worktree. The environment manager keeps 8 MB of an output and drops the rest without a word, so a check whose output came to that
// (git ls-files -s -v on a large repository, its flagged files past the cut never compared) counts as not checked.
test("a remote managed worktree with a bare repository in its ignored folders, or a check cut short, is kept",{timeout:120_000},async t=>{
  const shell=await posixShell();if(!shell){t.skip("no POSIX shell to run the remote walk in");return}
  const host=await mkdtemp(join(tmpdir(),"trebell-cleanup-remote-bare-")),root="/srv/repo",worktree="/srv/repo-trebell-feature",environmentId="ssh-1";
  const project={id:"remote-project",path:worktree,environmentId,lastOpenedAt:Date.now(),worktreeCleanup:{mode:"custom",rules:{worktreeAfterDays:null,worktreeOnMerge:false,worktreeOnDelete:false,worktreeUnchanged:true}},managedWorktree:{root,branch:"feature",baseBranch:"main",submodules:"none",createdAt:Date.now(),cleanedAt:null,cleanupReason:null}};
  const state={settings:()=>({}),projectSettings:()=>({effective:{worktreeCleanup:project.worktreeCleanup}}),projects:()=>[structuredClone(project)],touchProject:()=>structuredClone(project)};
  let removed=false,dry="",listed="",walked=[];
  // git answers as the lane's remote tests have it answer; the walk runs for real, through sh, in a folder that stands for the
  // worktree on the host.
  const environments={
    get:id=>id===environmentId?{id,type:"ssh",cwd:root}:null,
    executeArgv:async(_id,request)=>{
      const args=request.args||[],command=args[0];
      if(request.command==="sh"){
        assert.equal(request.cwd,worktree);walked.push(args.slice(3));
        return execFileAsync(shell,args,{cwd:host,windowsHide:true}).then(result=>({exitCode:0,...result}),error=>({exitCode:error.code??1,stdout:error.stdout||"",stderr:error.stderr||""}));
      }
      if(command==="rev-parse"&&args[1]==="--show-toplevel")return {exitCode:0,stdout:(request.cwd===worktree?worktree:root)+"\n",stderr:""};
      if(command==="branch")return {exitCode:0,stdout:"feature\n",stderr:""};
      if(command==="status")return {exitCode:0,stdout:"## feature\n",stderr:""};
      if(command==="worktree"&&args[1]==="list")return {exitCode:0,stdout:`worktree ${root}\nHEAD rootsha\nbranch refs/heads/main\n\nworktree ${worktree}\nHEAD same-sha\nbranch refs/heads/feature\n\n`,stderr:""};
      if(command==="rev-parse")return {exitCode:0,stdout:"same-sha\n",stderr:""};
      if(command==="rev-list")return {exitCode:0,stdout:"0\n",stderr:""};
      // As much of the listing as a session keeps (runProcess): its first maxOutput bytes, carriage returns and white space at its end
      // taken off.
      if(command==="ls-files")return {exitCode:0,stdout:Buffer.from(listed).subarray(0,request.maxOutput).toString("utf8").replace(/\r/g,"").trimEnd(),stderr:""};
      if(command==="clean")return {exitCode:0,stdout:dry,stderr:""};
      if(command==="worktree"&&args[1]==="remove"){removed=true;return {exitCode:0,stdout:"",stderr:""}}
      throw new Error(`unexpected remote git ${args.join(" ")}`);
    },
  };
  try{
    for(const folder of ["mirrors","build/cache","node_modules/pkg","café"])await mkdir(join(host,folder),{recursive:true});
    await writeFile(join(host,"node_modules","pkg","index.js"),"module.exports = 1;\n");await writeFile(join(host,"café","notes.txt"),"notes\n");
    await git(join(host,"mirrors"),["init","--bare","tool.git"]);await git(join(host,"build","cache"),["init","--bare","deep.git"]);
    const service=new WorktreeCleanupService({state,environments});
    const sweep=async(said,reason)=>{dry=said;walked=[];const result=await service.sweep();assert.equal(result.removed,0,said);assert.equal(result.results[0].reason,reason,said);assert.equal(removed,false,said)};
    await sweep("Would remove mirrors/\nWould remove .env\n","nested_repository");
    await sweep("Would remove node_modules/\nWould remove build/\n","nested_repository");
    assert.deepEqual(walked,[["./node_modules/","./build/"]],"the folders git clean names, from the worktree's top folder");
    await sweep("Would remove node_modules/\nWould remove gone/\n","not_checked");
    // A check whose output came to the 8 MB a session keeps.
    listed="H 100644 0123456789abcdef0123456789abcdef01234567 0\tsrc/file.txt\n".repeat(160_000);
    await sweep("Would remove node_modules/\n","not_checked");
    listed="";dry="Would remove node_modules/\nWould remove \"caf\\303\\251/\"\nWould remove .env\n";walked=[];
    assert.equal((await service.sweep()).removed,1,"ignored folders without a repository stop no cleanup");assert.equal(removed,true);
    assert.deepEqual(walked,[["./node_modules/","./café/"]],"a folder git quotes is walked by its name");
  }finally{await rm(host,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

test("managed worktrees never fall back local when their pinned environment disappeared",async()=>{
  const project={id:"missing-env",path:"/srv/worktree",environmentId:"gone",managedWorktree:{root:"/srv/repo",branch:"feature",baseBranch:"main",createdAt:1},worktreeCleanup:{mode:"custom",rules:{worktreeUnchanged:true}}};
  const state={settings:()=>({}),projectSettings:()=>({effective:{worktreeCleanup:project.worktreeCleanup}})};
  await assert.rejects(()=>new WorktreeCleanupService({state,environments:{get:()=>null}}).inspect(project),/environment could not be found/i);
});

// A thread's managed worktree that went missing some other way than Trebell's own cleanup is made again too. A folder deleted by hand
// leaves git's entry for it, which made git refuse the add ("a missing but already registered worktree").
test("a managed worktree deleted by hand, which git still lists, is made again",{timeout:120_000},async()=>{
  const f=await fixture("deleted-by-hand");
  try{
    await rm(f.worktree,{recursive:true,force:true,maxRetries:20,retryDelay:100});
    assert.ok((await git(f.root,["worktree","list","--porcelain"])).stdout.includes("prunable"),"git still lists the folder it lost");
    const restored=await new WorktreeCleanupService({state:f.state}).ensure(f.worktree);
    assert.equal(restored.restored,true);assert.equal((await gitInfo(f.worktree)).branch,f.branch);
    assert.equal(readFileSync(join(f.worktree,"base.txt"),"utf8"),"base");
  }finally{await rm(f.home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// A removal that could not delete everything (an ignored node_modules, say) leaves a folder git refuses to add into. It is moved aside
// beside the worktree, with everything in it, and the worktree is made again where it was.
test("a folder left where a managed worktree was is moved aside with everything in it, and the worktree made again",{timeout:120_000},async()=>{
  const f=await fixture("left-folder");
  try{
    await mkdir(join(f.worktree,"node_modules","pkg"),{recursive:true});await writeFile(join(f.worktree,"node_modules","pkg","index.js"),"module.exports=1;\n");
    // What a removal stopped part-way leaves: the checkout and git's entry gone, node_modules still there.
    await rm(join(f.worktree,"base.txt"));await rm(join(f.worktree,".git"));await git(f.root,["worktree","prune"]);
    const restored=await new WorktreeCleanupService({state:f.state}).ensure(f.worktree);
    assert.equal(restored.restored,true);assert.equal((await gitInfo(f.worktree)).branch,f.branch);
    assert.equal(readFileSync(join(f.worktree,"base.txt"),"utf8"),"base");
    const aside=restored.result.setAside;
    assert.ok(aside&&dirname(aside)===dirname(f.worktree),"the folder was moved beside the worktree: "+aside);
    assert.equal(readFileSync(join(aside,"node_modules","pkg","index.js"),"utf8"),"module.exports=1;\n","with everything in it");
    // The thread or the Projects page that asked says where the folder is now.
    assert.equal(restored.notice,"The folder left where this worktree was is now at "+aside+", with everything in it. The worktree was made again in its place.");
  }finally{await rm(f.home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// A worktree whose branch was deleted cannot be made again: its work on that branch is not anywhere git can check out. The failure
// says so, in place of git's "invalid reference".
test("a managed worktree whose branch was deleted is not made again, and the failure says why",{timeout:120_000},async()=>{
  const f=await fixture("branch-gone");
  try{
    await git(f.root,["worktree","remove","--force",f.worktree]);await git(f.root,["branch","-D",f.branch]);
    await assert.rejects(()=>new WorktreeCleanupService({state:f.state}).ensure(f.worktree),{message:`The worktree's branch ${f.branch} no longer exists, so its worktree cannot be made again.`});
    assert.equal(existsSync(f.worktree),false);
  }finally{await rm(f.home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// The same over an environment: an add git refuses is followed by the same checks on the host, the folder left there moved aside
// and git's entry for the lost worktree removed, and the add then goes through.
test("over an environment a lost managed worktree whose folder or entry is still there is made again",async()=>{
  const root="/srv/repo",worktree="/srv/repo-trebell-feature",environmentId="ssh-1",calls=[];let adds=0;
  let project={id:"remote-project",path:worktree,environmentId,lastOpenedAt:Date.now(),managedWorktree:{root,branch:"feature",baseBranch:"main",submodules:"none",createdAt:Date.now(),cleanedAt:null,cleanupReason:null}};
  const state={settings:()=>({}),projectSettings:()=>({effective:{}}),projects:()=>[structuredClone(project)],touchProject:(_path,patch)=>{project={...project,...patch};return structuredClone(project)}};
  const environments={
    get:id=>id===environmentId?{id,type:"ssh",cwd:root}:null,
    executeArgv:async(id,request)=>{
      calls.push(structuredClone(request));const args=request.args||[];
      if(request.command==="sh"){assert.equal(args[3],worktree);assert.ok(args[4].startsWith(worktree+".left-"));return {exitCode:0,stdout:"moved\n",stderr:""}}
      const command=args[0];
      if(command==="rev-parse"&&args[1]==="--show-toplevel")return request.cwd===worktree&&adds<2?{exitCode:128,stdout:"",stderr:"not a git repository"}:{exitCode:0,stdout:(request.cwd===worktree?worktree:root)+"\n",stderr:""};
      if(command==="rev-parse"&&args[1]==="--git-common-dir")return {exitCode:0,stdout:".git\n",stderr:""};
      if(command==="rev-parse"&&args.includes("refs/heads/feature"))return {exitCode:0,stdout:"abc\n",stderr:""};
      if(command==="branch")return {exitCode:0,stdout:"main\n",stderr:""};
      if(command==="status")return {exitCode:0,stdout:"## main\n",stderr:""};
      if(command==="worktree"&&args[1]==="add"){adds++;return adds===1?{exitCode:128,stdout:"",stderr:`fatal: '${worktree}' already exists\n`}:{exitCode:0,stdout:"",stderr:""}}
      if(command==="worktree"&&args[1]==="list")return {exitCode:0,stdout:`worktree ${root}\nHEAD abc\nbranch refs/heads/main\n\nworktree ${worktree}\nHEAD abc\nbranch refs/heads/feature\nprunable gitdir file points to non-existent location\n\n`,stderr:""};
      if(command==="worktree"&&args[1]==="remove")return {exitCode:0,stdout:"",stderr:""};
      throw new Error(`unexpected remote ${request.command} ${args.join(" ")} in ${request.cwd}`);
    },
  };
  const restored=await new WorktreeCleanupService({state,environments}).ensure(worktree,environmentId);
  assert.equal(restored.restored,true);assert.equal(adds,2,"the add went through the second time");
  const order=calls.map(call=>call.command==="sh"?"set aside":call.args.slice(0,2).join(" ")).filter(step=>/^(set aside|worktree (add|remove))$/.test(step));
  assert.deepEqual(order,["worktree add","set aside","worktree remove","worktree add"]);
  assert.deepEqual(calls.find(call=>call.args?.[1]==="remove").args,["worktree","remove","--force",worktree]);
  assert.ok(restored.result.setAside.startsWith(worktree+".left-"));
});

// A lost worktree whose branch git will not check out there (it is checked out in another worktree) cannot be made again. Its folder,
// which git refused first ("already exists") and which was moved aside for the add to run again, was left beside it under another name
// although the worktree was not made: it goes back where it was, with everything in it, and the failure is git's.
test("a lost managed worktree that still cannot be made again leaves the folder in its place where it was",{timeout:120_000},async()=>{
  const f=await fixture("aside-back");
  try{
    await mkdir(join(f.worktree,"node_modules","pkg"),{recursive:true});await writeFile(join(f.worktree,"node_modules","pkg","index.js"),"module.exports=1;\n");
    await rm(join(f.worktree,"base.txt"));await rm(join(f.worktree,".git"));await git(f.root,["worktree","prune"]);
    // The worktree's branch is checked out in another worktree meanwhile.
    await git(f.root,["worktree","add",f.worktree+"-other",f.branch]);
    await assert.rejects(()=>new WorktreeCleanupService({state:f.state}).ensure(f.worktree),/already (checked out|used by worktree)/);
    assert.equal(readFileSync(join(f.worktree,"node_modules","pkg","index.js"),"utf8"),"module.exports=1;\n","the folder is where it was, with everything in it");
    assert.deepEqual(readdirSync(dirname(f.worktree)).filter(name=>name.includes(".left-")),[],"and nothing is left beside it");
  }finally{await rm(f.home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// The same over an environment: the folder moved aside on the host goes back when the add that follows fails too.
test("over an environment a lost managed worktree that still cannot be made again moves the folder in its place back",async()=>{
  const root="/srv/repo",worktree="/srv/repo-trebell-feature",environmentId="ssh-1",calls=[];
  const project={id:"remote-project",path:worktree,environmentId,lastOpenedAt:Date.now(),managedWorktree:{root,branch:"feature",baseBranch:"main",submodules:"none",createdAt:Date.now(),cleanedAt:null,cleanupReason:null}};
  const state={settings:()=>({}),projectSettings:()=>({effective:{}}),projects:()=>[structuredClone(project)],touchProject:()=>{throw new Error("nothing may be recorded")}};
  let adds=0;
  const environments={
    get:id=>id===environmentId?{id,type:"ssh",cwd:root}:null,
    executeArgv:async(_id,request)=>{
      calls.push(structuredClone(request));const args=request.args||[];
      if(request.command==="sh")return {exitCode:0,stdout:"moved\n",stderr:""};
      if(request.command==="mv")return {exitCode:0,stdout:"",stderr:""};
      const command=args[0];
      if(command==="rev-parse"&&args[1]==="--show-toplevel")return request.cwd===worktree?{exitCode:128,stdout:"",stderr:"not a git repository"}:{exitCode:0,stdout:root+"\n",stderr:""};
      if(command==="rev-parse"&&args[1]==="--git-common-dir")return {exitCode:0,stdout:".git\n",stderr:""};
      if(command==="rev-parse"&&args.includes("refs/heads/feature"))return {exitCode:0,stdout:"abc\n",stderr:""};
      if(command==="worktree"&&args[1]==="add"){adds++;return adds===1?{exitCode:128,stdout:"",stderr:`fatal: '${worktree}' already exists\n`}:{exitCode:128,stdout:"",stderr:"fatal: 'feature' is already used by worktree at '/srv/elsewhere'\n"}}
      if(command==="worktree"&&args[1]==="list")return {exitCode:0,stdout:`worktree ${root}\nHEAD abc\nbranch refs/heads/main\n\n`,stderr:""};
      throw new Error(`unexpected remote ${request.command} ${args.join(" ")} in ${request.cwd}`);
    },
  };
  await assert.rejects(()=>new WorktreeCleanupService({state,environments}).ensure(worktree,environmentId),/already used by worktree/);
  const aside=calls.find(call=>call.command==="sh").args[4];
  assert.ok(aside.startsWith(worktree+".left-"));
  assert.deepEqual(calls.filter(call=>call.command==="mv").map(call=>call.args),[["--",aside,worktree]],"the folder goes back where it was");
});
