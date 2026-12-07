import test from "node:test";
import assert from "node:assert/strict";
import { appendFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { git, gitEnvironment, gitInfo, gitReason, commitAll, createBranch, createWorktree, pullRepo, pushRepo, removeWorktree, safeAutoPull, withoutInheritedRepository, worktreeSubmoduleArgs } from "../src/git-service.mjs";
import { sourceControlCommandEnvironment, sourceControlGitAction, sourceControlGitInfo, withSourceControlExecutor } from "../src/source-control-service.mjs";
import { workspaceDiff } from "../src/workspace.mjs";
import { withGermanColoredGit } from "./fixtures/git-catalog.mjs";

// Each test runs up to two dozen git commands, which take seconds each on a host that benchmarks load: the 20 s and 30 s bounds these
// tests had ran out there (on one CPU at idle priority every one did), though alone they pass in 3 to 25 s. The bound is a generous
// one for a stuck test, and git's own 120 s per command (git-service run) still ends a hung command. A folder git has just used can
// be held a moment longer on Windows, so the removal retries for longer too.
const UNDER_LOAD={timeout:300_000};
const RETRY={recursive:true,force:true,maxRetries:30,retryDelay:100};

// A git command stopped by its signal (a checkpoint capture ended as Trebell closes) was killed alone: git.exe in Git for Windows' cmd
// folder is a launcher whose child, mingw64\bin\git.exe, went on writing, as does whatever any git starts (a clean filter, a hook, an
// alias). Here an alias starts a process of its own that writes a file two seconds on. The stop ends it with git, before the command's
// failure comes back.
test("a git command stopped by its signal ends every process it started before its failure comes back",UNDER_LOAD,async()=>{
  const dir=await mkdtemp(join(tmpdir(),"trebell-git-stop-")),slashed=path=>path.replace(/\\/g,"/");
  try{
    await git(dir,["init"]);
    const script=join(dir,"late-writer.cjs"),pidFile=join(dir,"pid.txt"),marker=join(dir,"late.txt");
    await writeFile(script,`const fs=require("fs");fs.writeFileSync(process.argv[2],String(process.pid));setTimeout(()=>fs.writeFileSync(process.argv[3],"written after the stop"),2000);setTimeout(()=>{},10000);\n`);
    const stop=new AbortController();
    const running=git(dir,["-c",`alias.slow=!"${slashed(process.execPath)}" "${slashed(script)}" "${slashed(pidFile)}" "${slashed(marker)}"`,"slow"],{signal:stop.signal,allowFailure:true});
    for(const started=Date.now();!existsSync(pidFile)||!(await readFile(pidFile,"utf8")).trim();await new Promise(resolve=>setTimeout(resolve,50)))if(Date.now()-started>60_000)assert.fail("the alias's process never started");
    const pid=Number(await readFile(pidFile,"utf8"));
    stop.abort();
    assert.equal((await running).ok,false);
    assert.throws(()=>process.kill(pid,0),{code:"ESRCH"},"the process the alias started is gone when the failure comes back");
    await new Promise(resolve=>setTimeout(resolve,2500));
    assert.equal(existsSync(marker),false,"nothing the command started writes after the stop");
  }finally{await rm(dir,RETRY)}
});

test("a commit git refuses fails with git's reason, and a commit with nothing to commit says so",UNDER_LOAD,async()=>{
  const dir=await mkdtemp(join(tmpdir(),"trebell-commit-"));
  try{
    await git(dir,["init"]);await git(dir,["config","user.email","trebell@example.test"]);await git(dir,["config","user.name","Trebell Test"]);
    // Nothing staged yet, not even a first commit.
    await assert.rejects(()=>commitAll(dir,"Empty start"),{message:"Nothing to commit: the working tree has no changes."});
    await writeFile(join(dir,"a.txt"),"hello\n");await commitAll(dir,"First");
    // A pre-commit hook that refuses: its own words are the reason, and no commit is made.
    await writeFile(join(dir,".git","hooks","pre-commit"),"#!/bin/sh\necho 'the hook refuses this commit' >&2\nexit 1\n");
    await writeFile(join(dir,"a.txt"),"changed\n");
    await assert.rejects(()=>commitAll(dir,"Refused"),{message:"the hook refuses this commit"});
    assert.equal((await git(dir,["log","--format=%s"])).stdout.trim(),"First");
    await rm(join(dir,".git","hooks","pre-commit"));
    const committed=await commitAll(dir,"Accepted");
    assert.equal(committed.status.length,0);assert.equal((await git(dir,["log","-1","--format=%s"])).stdout.trim(),"Accepted");
    await assert.rejects(()=>commitAll(dir,"Nothing here"),{message:"Nothing to commit: the working tree has no changes."});
  }finally{await rm(dir,RETRY)}
});

// git follows a refusal with hint: lines for a person at a terminal (the commands to run next, the setting that turns the hint off).
// The Git panel shows the error after "Could not …", so it is git's reason alone.
// A Pull or a Push git refuses because the branch and its upstream have gone both ways gives its reason only in those hints, so each
// says it in plain words instead. A refused Push keeps git's other lines after it.
test("a refused branch name, Pull or Push fails with git's reason in plain words, without the hints git adds for a terminal",UNDER_LOAD,async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-git-hints-"));const origin=join(root,"origin.git"),work=join(root,"work"),peer=join(root,"peer");
  try{
    await git(root,["init","--bare","--initial-branch=main",origin]);
    await mkdir(work,{recursive:true});await git(work,["init","-b","main"]);await git(work,["config","user.email","trebell@example.test"]);await git(work,["config","user.name","Trebell Test"]);
    await writeFile(join(work,"shared.txt"),"base\n");await git(work,["add","shared.txt"]);await git(work,["commit","-m","Base"]);await git(work,["remote","add","origin",origin]);await git(work,["push","-u","origin","main"]);
    await git(root,["clone",origin,peer]);await git(peer,["config","user.email","peer@example.test"]);await git(peer,["config","user.name","Peer"]);
    await writeFile(join(peer,"shared.txt"),"base\npeer\n");await git(peer,["commit","-am","Peer"]);await git(peer,["push"]);
    // Committed on both sides, so the branch and origin/main have gone both ways.
    await writeFile(join(work,"shared.txt"),"base\nmine\n");await git(work,["commit","-am","Mine"]);await git(work,["fetch"]);
    await assert.rejects(()=>createBranch(work,"bad..name"),{message:"fatal: 'bad..name' is not a valid branch name"});
    await assert.rejects(()=>pullRepo(work),{message:"This branch and its upstream have diverged, each with commits the other does not have."});
    await assert.rejects(()=>pushRepo(work),error=>{
      assert.match(error.message,/^The branch on the remote holds commits that are not in this branch yet\. Bring them in first, then push\.\nTo .+\n ! \[rejected\] +\S+ -> main \(non-fast-forward\)\nerror: failed to push some refs to '.+'$/);
      return true;
    });
  }finally{await rm(root,RETRY)}
});

// git reports each ref of a push on a line of its own (git-push(1), OUTPUT): " <flag> <summary> <from> -> <to> (<reason>)". Only a ref
// git did not send ("!", "[rejected]") for one of its two reasons that mean the branch on the remote is ahead ("non-fast-forward",
// "fetch first") gets the plain words, ahead of git's own lines; any other refusal keeps git's lines alone.
const REMOTE_AHEAD="The branch on the remote holds commits that are not in this branch yet. Bring them in first, then push.";
test("only a ref git rejected because the branch on the remote is ahead gets the plain words, ahead of git's own lines",()=>{
  const push=(line,hints=["hint: Updates were rejected because the remote contains work that you do not","hint: have locally."])=>["To /srv/origin.git",line,"error: failed to push some refs to '/srv/origin.git'",...hints].join("\n");
  const kept=line=>["To /srv/origin.git",line,"error: failed to push some refs to '/srv/origin.git'"].join("\n");
  for(const reason of ["non-fast-forward","fetch first"]){
    const line=` ! [rejected]        main -> main (${reason})`;
    assert.equal(gitReason(push(line)),REMOTE_AHEAD+"\n"+kept(line));
    assert.equal(gitReason(push(line).replace(/\n/g,"\r\n")),REMOTE_AHEAD+"\n"+kept(line),"Windows line ends");
    assert.equal(gitReason(push(line.replace("[rejected]","\x1b[31m[rejected]").replace("main -> main","main -> main\x1b[m"))),REMOTE_AHEAD+"\n"+kept(line),"in color");
  }
  for(const line of [" ! [rejected]        v1 -> v1 (already exists)"," ! [rejected]        main -> main (stale info)"," ! [rejected]        main -> main (needs force)",
    " ! [remote rejected] main -> main (pre-receive hook declined)"," ! [remote rejected] main -> main (fetch first)"," ! [rejected]        main -> main (fetch first) and more"])
    assert.equal(gitReason(push(line)),kept(line),line);
  // A push of two refs, one of them up to date and one rejected, says it once.
  const two=["To /srv/origin.git"," = [up to date]      dev -> dev"," ! [rejected]        main -> main (non-fast-forward)","error: failed to push some refs to '/srv/origin.git'"].join("\n");
  assert.equal(gitReason(two),REMOTE_AHEAD+"\n"+two);
});

// A peer pushed a commit this repository has not fetched: git refuses with "fetch first", and the Push says so in plain words.
test("a Push the remote is ahead of with commits not fetched yet says so in plain words, before git's lines",UNDER_LOAD,async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-git-fetch-first-"));const origin=join(root,"origin.git"),work=join(root,"work"),peer=join(root,"peer");
  try{
    await git(root,["init","--bare","--initial-branch=main",origin]);
    await mkdir(work,{recursive:true});await git(work,["init","-b","main"]);await git(work,["config","user.email","trebell@example.test"]);await git(work,["config","user.name","Trebell Test"]);
    await writeFile(join(work,"a.txt"),"base\n");await git(work,["add","a.txt"]);await git(work,["commit","-m","Base"]);await git(work,["remote","add","origin",origin]);await git(work,["push","-u","origin","main"]);
    await git(root,["clone",origin,peer]);await git(peer,["config","user.email","peer@example.test"]);await git(peer,["config","user.name","Peer"]);
    await writeFile(join(peer,"b.txt"),"peer\n");await git(peer,["add","b.txt"]);await git(peer,["commit","-m","Peer"]);await git(peer,["push"]);
    await writeFile(join(work,"c.txt"),"mine\n");await git(work,["add","c.txt"]);await git(work,["commit","-m","Mine"]);
    await assert.rejects(()=>pushRepo(work),error=>{
      const [first,...rest]=error.message.split("\n");
      assert.equal(first,REMOTE_AHEAD);
      assert.ok(rest.some(line=>/^ ! \[rejected\] +main -> main \(fetch first\)$/.test(line)),error.message);
      assert.equal(rest.some(line=>line.startsWith("hint:")),false);
      return true;
    });
  }finally{await rm(root,RETRY)}
});

// A branch made in the Git panel has no upstream until its first push, and HEAD can be on no branch at all. git then gives its reason
// as commands to type ("git pull <remote> <branch>", "git branch --set-upstream-to=…", "git push origin HEAD:<name-of-remote-branch>")
// with no hint: line to take off, so each of these says it in plain words instead.
test("a Pull from a branch with no upstream, or a Pull or Push from no branch at all, says why in plain words instead of commands to type",UNDER_LOAD,async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-git-no-upstream-"));const origin=join(root,"origin.git"),work=join(root,"work");
  try{
    await git(root,["init","--bare","--initial-branch=main",origin]);
    await mkdir(work,{recursive:true});await git(work,["init","-b","main"]);await git(work,["config","user.email","trebell@example.test"]);await git(work,["config","user.name","Trebell Test"]);
    await writeFile(join(work,"a.txt"),"a\n");await git(work,["add","a.txt"]);await git(work,["commit","-m","Base"]);await git(work,["remote","add","origin",origin]);await git(work,["push","-u","origin","main"]);
    await createBranch(work,"feature/no-upstream");
    await assert.rejects(()=>pullRepo(work),{message:"This branch has no upstream yet. Push it first to create one."});
    await git(work,["switch","--detach","HEAD"]);
    await assert.rejects(()=>pullRepo(work),{message:"Not on a branch: switch to a branch first."});
    await assert.rejects(()=>pushRepo(work),{message:"Not on a branch: switch to a branch first."});
  }finally{await rm(root,RETRY)}
});

// git translates its messages, "hint:" among them, and colors its hints when its config says so: the person's own locale and config
// reach it. gitReason reads git's English, and the panel is in English, so git answers in English whatever the locale says; a hint
// in color is still a hint.
test("a refusal reads the same under a German locale and with hints in color",UNDER_LOAD,async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-git-locale-"));const work=join(root,"work");
  try{
    await mkdir(work,{recursive:true});await git(work,["init","-b","main"]);await git(work,["config","user.email","trebell@example.test"]);await git(work,["config","user.name","Trebell Test"]);
    await writeFile(join(work,"a.txt"),"a\n");await git(work,["add","a.txt"]);await git(work,["commit","-m","Base"]);
    await withGermanColoredGit(join(root,"locale"),async()=>{
      await assert.rejects(()=>createBranch(work,"bad..name"),{message:"fatal: 'bad..name' is not a valid branch name"});
      await assert.rejects(()=>pullRepo(work),{message:"This branch has no upstream yet. Push it first to create one."});
    });
  }finally{await rm(root,RETRY)}
});

// The Git panel's Commit in a merge stopped on a conflict that the person resolved by keeping this branch's side: the index then
// matches HEAD, and the commit still concludes the merge, as git commit does.
test("a commit concludes a merge whose conflicts were resolved by keeping this branch's side",UNDER_LOAD,async()=>{
  const dir=await mkdtemp(join(tmpdir(),"trebell-merge-commit-"));
  try{
    await git(dir,["init","--initial-branch=main"]);await git(dir,["config","user.email","trebell@example.test"]);await git(dir,["config","user.name","Trebell Test"]);
    await writeFile(join(dir,"notes.txt"),"base\n");await commitAll(dir,"Base");
    await git(dir,["switch","-c","other"]);await writeFile(join(dir,"notes.txt"),"theirs\n");await commitAll(dir,"Theirs");
    await git(dir,["switch","main"]);await writeFile(join(dir,"notes.txt"),"ours\n");await commitAll(dir,"Ours");
    const merge=await git(dir,["merge","other"],{allowFailure:true});
    assert.equal(merge.ok,false,"the merge stopped on its conflict");
    assert.match((await git(dir,["status","--porcelain"])).stdout,/^UU notes\.txt/m);
    await writeFile(join(dir,"notes.txt"),"ours\n");
    const committed=await commitAll(dir,"Merge other, keeping ours");
    assert.equal(committed.status.length,0);
    assert.equal((await git(dir,["rev-list","--parents","-n","1","HEAD"])).stdout.trim().split(" ").length,3,"HEAD is a merge commit");
    assert.equal((await git(dir,["log","-1","--format=%s"])).stdout.trim(),"Merge other, keeping ours");
    assert.equal((await git(dir,["rev-parse","-q","--verify","MERGE_HEAD"],{allowFailure:true})).ok,false,"the merge is concluded");
    // With the merge concluded, nothing is left to commit, and Commit says so again.
    await assert.rejects(()=>commitAll(dir,"Nothing here"),{message:"Nothing to commit: the working tree has no changes."});
  }finally{await rm(dir,RETRY)}
});

// git add -A takes a file of an unfinished merge as resolved whatever it holds, so the Git panel's Commit, and source control's for
// Native and the other environments, stop while a file git still lists as unmerged holds conflict markers, a UTF-16 one too, and
// stage nothing. A file resolved by hand (its markers gone, not added yet) commits, a heading underline of ======= in it included.
test("a commit stops while a merge still has conflict markers, and goes once they are resolved",UNDER_LOAD,async()=>{
  const dir=await mkdtemp(join(tmpdir(),"trebell-merge-markers-"));
  try{
    await git(dir,["init","--initial-branch=main"]);await git(dir,["config","user.email","trebell@example.test"]);await git(dir,["config","user.name","Trebell Test"]);
    await writeFile(join(dir,".gitattributes"),"*.u16 text working-tree-encoding=UTF-16LE-BOM eol=lf\n");
    const utf16=text=>Buffer.concat([Buffer.from([0xff,0xfe]),Buffer.from(text,"utf16le")]);
    const both=async side=>{await writeFile(join(dir,"notes.txt"),side+"\n");await writeFile(join(dir,"doc.md"),"Title\n=====\n"+side+"\n");await writeFile(join(dir,"wide.u16"),utf16("one\n"+side+"\n"))};
    await both("base");await commitAll(dir,"Base");
    await git(dir,["switch","-c","other"]);await both("theirs");await commitAll(dir,"Theirs");
    await git(dir,["switch","main"]);await both("ours");await commitAll(dir,"Ours");
    assert.equal((await git(dir,["merge","other"],{allowFailure:true})).ok,false,"the merge stopped on its conflicts");
    assert.match((await readFile(join(dir,"wide.u16"))).toString("utf16le"),/<{7} HEAD/,"git wrote markers into the UTF-16 file too");
    const reason="doc.md, notes.txt and wide.u16 still have merge conflict markers (<<<<<<<, =======, >>>>>>>). Resolve the conflicts there, then commit.";
    await assert.rejects(()=>commitAll(dir,"Merge other"),{message:reason});
    await assert.rejects(()=>sourceControlGitAction(dir,{action:"commit",message:"Merge other"}),{message:reason});
    assert.match((await git(dir,["status","--porcelain"])).stdout,/^UU notes\.txt/m,"nothing was staged");
    assert.equal((await git(dir,["log","-1","--format=%s"])).stdout.trim(),"Ours","no commit was made");
    await writeFile(join(dir,"notes.txt"),"ours and theirs\n");await writeFile(join(dir,"doc.md"),"Title\n=======\nboth\n");
    await assert.rejects(()=>commitAll(dir,"Merge other"),{message:"wide.u16 still has merge conflict markers (<<<<<<<, =======, >>>>>>>). Resolve the conflict there, then commit."});
    await writeFile(join(dir,"wide.u16"),utf16("one\nboth\n"));
    await commitAll(dir,"Merge other");
    assert.equal((await git(dir,["rev-list","--parents","-n","1","HEAD"])).stdout.trim().split(" ").length,3,"HEAD is a merge commit");
    assert.equal((await git(dir,["show","HEAD:doc.md"])).stdout,"Title\n=======\nboth\n");
  }finally{await rm(dir,RETRY)}
});

test("Git service reports status and branch operations",UNDER_LOAD,async()=>{
  const dir=await mkdtemp(join(tmpdir(),"trebell-git-"));
  try{
    await git(dir,["init"]);
    await git(dir,["config","user.email","trebell@example.test"]);
    await git(dir,["config","user.name","Trebell Test"]);
    await writeFile(join(dir,"a.txt"),"hello");
    await git(dir,["add","a.txt"]);
    await git(dir,["commit","-m","init"]);
    let info=await gitInfo(dir);
    assert.equal(info.isGit,true);
    assert.equal(info.status.length,0);
    await createBranch(dir,"feature-test");
    info=await gitInfo(dir);
    assert.equal(info.branch,"feature-test");
  }finally{await rm(dir,RETRY);}
});

test("worktree submodule policy maps to exact Git commands",()=>{
  assert.deepEqual(worktreeSubmoduleArgs("recursive"),["submodule","update","--init","--recursive"]);
  assert.deepEqual(worktreeSubmoduleArgs("top-level"),["submodule","update","--init"]);
  assert.equal(worktreeSubmoduleArgs("none"),null);
  assert.deepEqual(worktreeSubmoduleArgs("unexpected"),["submodule","update","--init","--recursive"]);
});

test("worktree creation records the selected submodule policy",UNDER_LOAD,async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-worktree-root-"));
  const worktree=root+"-child";
  try{
    await git(root,["init"]);await git(root,["config","user.email","trebell@example.test"]);await git(root,["config","user.name","Trebell Test"]);
    await writeFile(join(root,"file.txt"),"base");await git(root,["add","file.txt"]);await git(root,["commit","-m","base"]);
    const created=await createWorktree(root,{branch:"trebell-test-worktree",path:worktree,submodules:"none"});
    assert.equal(created.worktree,worktree);assert.equal(created.submodules,"none");assert.equal((await gitInfo(worktree)).branch,"trebell-test-worktree");
  }finally{await rm(worktree,RETRY).catch(()=>{});await rm(root,RETRY)}
});

// A branch named trebell blocks every trebell/... branch (git keeps a branch as a file under refs/heads, and one name cannot be a file
// and a folder at once), so it refused every new worktree. A worktree on a branch Trebell names (freeName: a task's, a delegated
// agent's) takes a free name, and the answer says which.
test("a branch named trebell no longer stops a new worktree, which takes a free name and says which",UNDER_LOAD,async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-worktree-blocked-")),first=root+"-first",second=root+"-second",plain=root+"-plain";
  try{
    await git(root,["init"]);await git(root,["config","user.email","trebell@example.test"]);await git(root,["config","user.name","Trebell Test"]);
    await writeFile(join(root,"file.txt"),"base\n");await git(root,["add","file.txt"]);await git(root,["commit","-m","base"]);
    await git(root,["branch","trebell"]);
    const created=await createWorktree(root,{branch:"trebell/model-1a2b",path:first,submodules:"none",freeName:true});
    assert.equal(created.branch,"trebell-model-1a2b");assert.equal((await gitInfo(first)).branch,"trebell-model-1a2b");
    // A free name another branch already has gets a number after it.
    const again=await createWorktree(root,{branch:"trebell/model-1a2b",path:second,submodules:"none",freeName:true});
    assert.equal(again.branch,"trebell-model-1a2b-2");assert.equal((await gitInfo(second)).branch,"trebell-model-1a2b-2");
    // A name nothing blocks is the one made.
    await git(root,["branch","-D","trebell"]);
    assert.equal((await createWorktree(root,{branch:"trebell/model-3c4d",path:plain,submodules:"none",freeName:true})).branch,"trebell/model-3c4d");
  }finally{for(const tree of [first,second,plain])await rm(tree,RETRY).catch(()=>{});await rm(root,RETRY)}
});

// A branch name the person typed (Source Control's New worktree) is made as typed or not at all. One a branch already has stops the add
// before git makes anything, in Trebell's words: no other name stands in for it. On a drive that ignores letter case the person's
// Feature answers to feature too (git refused the add for it, and the failed add's take-back, git branch -D feature, deleted Feature
// with the work only it held); on one that does not, feature is a branch of its own. Only a name Trebell made itself gives way to a
// free one.
test("a typed branch name a branch already has, in any letter case the drive matches, stops a new worktree before git makes anything",UNDER_LOAD,async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-worktree-typed-")),tree=root+"-tree",free=root+"-free";
  try{
    await git(root,["init","-b","main"]);await git(root,["config","user.email","trebell@example.test"]);await git(root,["config","user.name","Trebell Test"]);
    await writeFile(join(root,"file.txt"),"base\n");await git(root,["add","file.txt"]);await git(root,["commit","-m","base"]);
    await git(root,["checkout","-b","Feature"]);await writeFile(join(root,"file.txt"),"the person's unmerged work\n");await git(root,["commit","-am","work on Feature"]);await git(root,["checkout","main"]);
    const work=(await git(root,["rev-parse","Feature"])).stdout.trim(),ignoresCase=existsSync(join(root,".git","refs","heads","feature"));
    const branches=async()=>(await git(root,["for-each-ref","--format=%(refname)","refs/heads"])).stdout.trim().split(/\r?\n/).sort();
    if(ignoresCase){
      await assert.rejects(()=>createWorktree(root,{branch:"feature",path:tree,submodules:"none"}),{message:"A branch named feature already exists. Choose another name for the new worktree's branch."});
      assert.equal(existsSync(tree),false,"no worktree was made");assert.deepEqual(await branches(),["refs/heads/Feature","refs/heads/main"]);
    }else{
      assert.equal((await createWorktree(root,{branch:"feature",path:tree,submodules:"none"})).branch,"feature");
      await git(root,["worktree","remove","--force",tree]);await git(root,["branch","-d","feature"]);
    }
    assert.equal((await git(root,["rev-parse","refs/heads/Feature"])).stdout.trim(),work,"the person's branch keeps its work");
    // The same name in the same case: refused as typed, with no Feature-2 made in its place.
    await assert.rejects(()=>createWorktree(root,{branch:"Feature",path:tree,submodules:"none"}),{message:"A branch named Feature already exists. Choose another name for the new worktree's branch."});
    assert.equal(existsSync(tree),false);assert.deepEqual(await branches(),["refs/heads/Feature","refs/heads/main"]);
    // A name Trebell made itself takes a free one.
    assert.equal((await createWorktree(root,{branch:"Feature",path:free,submodules:"none",freeName:true})).branch,"Feature-2");
    assert.equal((await git(root,["rev-parse","refs/heads/Feature"])).stdout.trim(),work);
  }finally{for(const folder of [tree,free])await rm(folder,RETRY).catch(()=>{});await rm(root,RETRY)}
});

// git makes the new branch before it looks at the folder, and kept it when the add then failed: a failed add takes it back, and leaves
// the folder git refused, which is the person's, as it was.
test("a worktree add git refuses leaves no branch behind, and the folder it refused as it was",UNDER_LOAD,async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-worktree-refused-")),busy=root+"-busy";
  try{
    await git(root,["init"]);await git(root,["config","user.email","trebell@example.test"]);await git(root,["config","user.name","Trebell Test"]);
    await writeFile(join(root,"file.txt"),"base\n");await git(root,["add","file.txt"]);await git(root,["commit","-m","base"]);
    await mkdir(busy,{recursive:true});await writeFile(join(busy,"keep.txt"),"the person's\n");
    await assert.rejects(()=>createWorktree(root,{branch:"trebell/model-busy",path:busy,submodules:"none"}),/already exists/);
    assert.equal((await git(root,["branch","--list","trebell*"])).stdout,"","no branch is left behind");
    assert.equal(await readFile(join(busy,"keep.txt"),"utf8"),"the person's\n");
    assert.equal((await git(root,["worktree","list","--porcelain"])).stdout.includes("model-busy"),false);
  }finally{await rm(busy,RETRY).catch(()=>{});await rm(root,RETRY)}
});

// A submodule update that fails after the add (its source gone, a network down) left the whole worktree and its branch, with no
// project to clean them up: both go. So they do when the add went into a folder that was there but empty (one the person picked for
// it), which held nothing of theirs: that folder was kept as the person's, and with it the worktree and the branch it had checked out.
for(const folder of ["none","an empty one"])test(`a worktree whose submodule update fails leaves neither the worktree nor its branch behind, with ${folder} where it went`,UNDER_LOAD,async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-worktree-submodule-failed-")),repo=join(root,"repo"),source=join(root,"library"),tree=join(root,"repo-trebell-model");
  try{
    if(folder!=="none")await mkdir(tree);
    await mkdir(source,{recursive:true});await git(source,["init"]);await git(source,["config","user.email","trebell@example.test"]);await git(source,["config","user.name","Trebell Test"]);
    await writeFile(join(source,"lib.txt"),"library\n");await git(source,["add","."]);await git(source,["commit","-m","library"]);
    await mkdir(repo,{recursive:true});await git(repo,["init"]);await git(repo,["config","user.email","trebell@example.test"]);await git(repo,["config","user.name","Trebell Test"]);
    await writeFile(join(repo,"file.txt"),"base\n");await git(repo,["add","."]);await git(repo,["commit","-m","base"]);
    await git(repo,["-c","protocol.file.allow=always","submodule","add",source,"vendor/library"]);await git(repo,["commit","-m","library"]);
    await rm(source,RETRY);
    await assert.rejects(()=>createWorktree(repo,{branch:"trebell/model-sub",path:tree,submodules:"recursive"}));
    assert.equal((await git(repo,["worktree","list","--porcelain"])).stdout.includes("repo-trebell-model"),false,"git lists no such worktree");
    assert.equal(await readFile(join(tree,"file.txt"),"utf8").catch(()=>null),null,"its folder is gone");
    assert.equal((await git(repo,["branch","--list","trebell*"])).stdout,"","and so is its branch");
  }finally{await rm(root,RETRY)}
});

// Over an environment the add runs through source control: the same free name past a branch named trebell, and the same branch taken
// back when git refuses the add, only while it is at the commit it started at (update-ref -d with that commit), never with git branch -D.
test("over an environment a worktree add takes a free name past a branch named trebell, and one git refuses takes its branch back",async()=>{
  const calls=[];let refuse=false;
  const ok=stdout=>({ok:true,code:0,stdout,stderr:""}),start="1".repeat(40);
  const executor={run:async(command,args)=>{
    calls.push(command+" "+args.join(" "));
    if(args[0]==="rev-parse"&&args[1]==="--show-toplevel")return ok("/srv/app\n");
    if(args[0]==="rev-parse"&&args[1]==="--git-common-dir")return ok(".git\n");
    // No branch has either new name, and main is at start.
    if(args[0]==="rev-parse"&&args[1]==="--verify")return args[3]==="main^{commit}"?ok(start+"\n"):{ok:false,code:1,stdout:"",stderr:""};
    if(args[0]==="branch"&&args[1]==="--show-current")return ok("main\n");
    if(args[0]==="status")return ok("## main\n");
    if(args[0]==="worktree"&&args[1]==="list")return ok("worktree /srv/app\nHEAD abc\nbranch refs/heads/main\n");
    if(args[0]==="for-each-ref"&&args.includes("refs/heads/trebell"))return ok("refs/heads/trebell\n");
    if(args[0]==="worktree"&&args[1]==="add"&&refuse)return {ok:false,code:128,stdout:"",stderr:"fatal: '/srv/app-busy' already exists\n"};
    return ok("");
  }};
  const made=await withSourceControlExecutor(executor,()=>sourceControlGitAction("/srv/app",{action:"worktree-create",name:"trebell/model-a",path:"/srv/app-trebell-model-a",startPoint:"main",freeName:true}));
  assert.equal(made.branch,"trebell-model-a");assert.equal(made.startCommit,start);assert.ok(calls.includes("git worktree add -b trebell-model-a /srv/app-trebell-model-a main"),calls.join("\n"));
  refuse=true;
  await assert.rejects(()=>withSourceControlExecutor(executor,()=>sourceControlGitAction("/srv/app",{action:"worktree-create",name:"trebell/model-b",path:"/srv/app-busy",startPoint:"main",freeName:true})),/already exists/);
  assert.ok(calls.includes("git update-ref -d refs/heads/trebell-model-b "+start),calls.join("\n"));
  assert.equal(calls.some(call=>/ branch -D /.test(call)),false,calls.join("\n"));
});

// Over an environment too a typed name is made as typed or not at all, and nothing is made over a branch Trebell could not see: a
// branch listing that gets no answer (a dropped connection) let the asked name through, git refused the add for the person's branch of
// that name, and the take-back deleted it with git branch -D. Now the person's branch stops the add before git makes anything, and so
// does a check or a listing that does not answer.
test("over an environment a typed name a branch has, or a branch check or listing that gets no answer, stops the add and deletes no branch",async()=>{
  const calls=[],person="2".repeat(40);
  const ok=stdout=>({ok:true,code:0,stdout,stderr:""}),dropped={ok:false,code:255,stdout:"",stderr:"ssh: connection reset\n"};
  const executor={run:async(command,args)=>{
    calls.push(command+" "+args.join(" "));
    if(args[0]==="rev-parse"&&args[1]==="--show-toplevel")return ok("/srv/app\n");
    if(args[0]==="rev-parse"&&args[1]==="--git-common-dir")return ok(".git\n");
    if(args[0]==="rev-parse"&&args[1]==="--verify")return args[3]==="refs/heads/release"?ok(person+"\n"):args[3]==="refs/heads/other"?dropped:{ok:false,code:1,stdout:"",stderr:""};
    if(args[0]==="branch"&&args[1]==="--show-current")return ok("main\n");
    if(args[0]==="status")return ok("## main\n");
    if(args[0]==="worktree"&&args[1]==="list")return ok("worktree /srv/app\nHEAD abc\nbranch refs/heads/main\n");
    if(args[0]==="for-each-ref")return dropped;
    if(args[0]==="worktree"&&args[1]==="add")return {ok:false,code:128,stdout:"",stderr:"fatal: a branch named 'release' already exists\n"};
    return ok("");
  }};
  const create=(name,extra={})=>withSourceControlExecutor(executor,()=>sourceControlGitAction("/srv/app",{action:"worktree-create",name,path:"/srv/app-"+name.replace(/\//g,"-"),startPoint:"main",...extra}));
  await assert.rejects(()=>create("release"),{message:"A branch named release already exists. Choose another name for the new worktree's branch."});
  await assert.rejects(()=>create("other"),{message:"Could not tell whether a branch named other is already there, so no worktree was made: ssh: connection reset"});
  await assert.rejects(()=>create("trebell/model-x",{freeName:true}),{message:"Could not read the repository's branches to name the new branch trebell/model-x: ssh: connection reset"});
  assert.equal(calls.some(call=>/ worktree add | branch -D | update-ref /.test(call)),false,calls.join("\n"));
});

test("non-forced worktree removal preserves dirty delegated work for inspection",UNDER_LOAD,async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-dirty-worktree-root-")),worktree=root+"-child";
  try{
    await git(root,["init"]);await git(root,["config","user.email","trebell@example.test"]);await git(root,["config","user.name","Trebell Test"]);
    await writeFile(join(root,"file.txt"),"base\n");await git(root,["add","file.txt"]);await git(root,["commit","-m","base"]);
    await createWorktree(root,{branch:"trebell-dirty-worktree",path:worktree,submodules:"none"});
    await writeFile(join(worktree,"file.txt"),"setup changed this before failing\n");
    await assert.rejects(()=>removeWorktree(root,worktree),/modified|changes|force/i);
    assert.equal(await readFile(join(worktree,"file.txt"),"utf8"),"setup changed this before failing\n");
    await removeWorktree(root,worktree,{force:true});
  }finally{await rm(worktree,RETRY).catch(()=>{});await rm(root,RETRY)}
});

test("safe auto-pull updates only a clean default branch with no local commits",UNDER_LOAD,async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-autopull-"));const origin=join(root,"origin.git"),seed=join(root,"seed"),checkout=join(root,"checkout");
  try{
    await mkdir(seed,{recursive:true});
    await git(root,["init","--bare","--initial-branch=main",origin]);
    await git(seed,["init","-b","main"]);await git(seed,["config","user.email","trebell@example.test"]);await git(seed,["config","user.name","Trebell Test"]);
    await writeFile(join(seed,"value.txt"),"one\n");await git(seed,["add","value.txt"]);await git(seed,["commit","-m","one"]);await git(seed,["remote","add","origin",origin]);await git(seed,["push","-u","origin","main"]);
    await git(root,["clone",origin,checkout]);await git(checkout,["config","user.email","trebell@example.test"]);await git(checkout,["config","user.name","Trebell Test"]);
    await writeFile(join(seed,"value.txt"),"two\n");await git(seed,["add","value.txt"]);await git(seed,["commit","-m","two"]);await git(seed,["push"]);
    const pulled=await safeAutoPull(checkout);assert.equal(pulled.ok,true);assert.equal(pulled.changed,true);assert.equal(pulled.defaultBranch,"main");assert.equal(await readFile(join(checkout,"value.txt"),"utf8"),"two\n");
    await git(checkout,["switch","-c","feature"]);await git(checkout,["branch","--set-upstream-to=origin/main","feature"]);
    const feature=await safeAutoPull(checkout);assert.equal(feature.ok,false);assert.equal(feature.reason,"not_default_branch");
    await git(checkout,["switch","main"]);await writeFile(join(checkout,"local.txt"),"local\n");await git(checkout,["add","local.txt"]);await git(checkout,["commit","-m","local"]);
    const ahead=await safeAutoPull(checkout);assert.equal(ahead.ok,false);assert.equal(ahead.reason,"local_commits");assert.equal(ahead.ahead,1);
  }finally{await rm(root,RETRY)}
});

// A cold gitInfo reads the repository part from the git dir's files. Each test below builds a repository the way a person or a tool
// leaves one and compares that part with git's own answers, asked the way gitInfo asked before (one command per field); the remote
// lines are read whole, so a URL with a space or a partial clone's filter is a remote, not a raw line.
async function gitsOwnAnswer(dir,opts={}){
  const ask=args=>git(dir,args,{allowFailure:true,...opts});
  const branch=(await ask(["branch","--show-current"])).stdout.trim()||null,upstream=await ask(["rev-parse","--abbrev-ref","--symbolic-full-name","@{u}"]);
  const branches=(await ask(["for-each-ref","--format=%(refname:short)","refs/heads"])).stdout.split(/\r?\n/).filter(Boolean);
  const remotes=(await ask(["remote","-v"])).stdout.split(/\r?\n/).filter(Boolean).map(line=>{const m=line.match(/^(\S+)\t(.*) \((fetch|push)\)(?: \[[^\]]*\])?$/);return m?{name:m[1],url:m[2],kind:m[3]}:{raw:line}});
  const worktrees=[];let current=null;
  for(const line of (await ask(["worktree","list","--porcelain"])).stdout.split(/\r?\n/)){if(line.startsWith("worktree ")){if(current)worktrees.push(current);current={path:line.slice(9)}}else if(current&&line.startsWith("HEAD "))current.head=line.slice(5);else if(current&&line.startsWith("branch "))current.branch=line.slice(7).replace(/^refs\/heads\//,"");else if(current&&line==="bare")current.bare=true}
  if(current)worktrees.push(current);
  return {branch,upstream:upstream.ok?upstream.stdout.trim():null,branches,remotes,worktrees};
}
const repositoryPart=({branch,upstream,branches,remotes,worktrees})=>({branch,upstream,branches,remotes,worktrees});
const sameAsGit=async(dir,label,opts={})=>assert.deepEqual(repositoryPart(await gitInfo(dir,{fresh:true,...opts})),await gitsOwnAnswer(dir,opts),label);
const gitCommands=async(dir,opts={})=>{const calls=[];await gitInfo(dir,{fresh:true,...opts,gitFn:(cwd,args,options)=>{calls.push(args[0]);return git(cwd,args,options)}});return calls};
async function committedRepository(dir,{branch="main",init=[]}={}){
  await mkdir(dir,{recursive:true});await git(dir,["init","-q","-b",branch,...init]);
  await git(dir,["config","user.email","trebell@example.test"]);await git(dir,["config","user.name","Trebell Test"]);
  await writeFile(join(dir,"a.txt"),"a\n");await git(dir,["add","a.txt"]);await git(dir,["commit","-qm","a"]);
}

// The Git panel finds the folder's own worktree by its root (a detached one shows its commit), so paths are git's, forward slashes
// on Windows, in git's order. A bare repository's own folder comes first and only as bare; a separate git dir is listed where git
// lists it; a relative gitdir is git's to resolve.
test("gitInfo lists worktrees as git worktree list does: paths, order, unborn and detached heads, bare and separate git dirs",UNDER_LOAD,async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-worktrees-")),main=join(root,"main");
  try{
    await mkdir(main);await git(main,["init","-q","-b","main"]);
    assert.equal((await gitInfo(main,{fresh:true})).worktrees[0].head,"0".repeat(40),"an unborn branch has git's all-zeros commit");await sameAsGit(main,"unborn");
    await git(main,["config","user.email","trebell@example.test"]);await git(main,["config","user.name","Trebell Test"]);
    await writeFile(join(main,"a.txt"),"a\n");await git(main,["add","a.txt"]);await git(main,["commit","-qm","a"]);
    // The admin folders (named after each folder) sort the other way round from the paths.
    await git(main,["worktree","add","-q","-b","late",join(root,"aaa","zzz-wt")]);await git(main,["worktree","add","-q","-b","early",join(root,"zzz","aaa-wt")]);
    const detached=join(root,"detached");await git(main,["worktree","add","-q","--detach",detached]);
    // Git for Windows sorts a directory separator before any other character (w/x, "w b", w-c, W_d), and folds case under ignoreCase.
    for(const name of ["w b","w-c",join("w","x"),"W_d"])await git(main,["worktree","add","-q","--detach",join(root,name)]);
    assert.deepEqual(await gitCommands(main),["rev-parse","status"]);
    await git(main,["config","core.ignoreCase",process.platform==="win32"?"false":"true"]);await sameAsGit(main,"core.ignoreCase the other way");
    await git(main,["config","core.ignoreCase",process.platform==="win32"?"true":"false"]);
    await sameAsGit(main,"main checkout");await sameAsGit(detached,"detached linked worktree");
    const info=await gitInfo(detached,{fresh:true});
    assert.equal(info.worktrees.find(item=>item.path===info.root)?.head,(await git(detached,["rev-parse","HEAD"])).stdout.trim(),"the detached worktree finds itself by its root");
    if(process.platform==="win32")await sameAsGit(main.toLowerCase(),"the main checkout asked about in another letter case");
    if((await git(main,["worktree","add","-q","--relative-paths","-b","relative",join(root,"relative")],{allowFailure:true})).ok)await sameAsGit(main,"a worktree with a relative gitdir");
    const bare=join(root,"bare.git"),bareLinked=join(root,"bare-wt");
    await git(root,["clone","-q","--bare",main,bare]);await git(bare,["worktree","add","-q",bareLinked,"late"]);await sameAsGit(bareLinked,"a bare repository's linked worktree");
    const separate=join(root,"separate"),separateLinked=join(root,"separate-wt");
    await committedRepository(separate,{init:["--separate-git-dir",join(root,"separate.git")]});await git(separate,["worktree","add","-q","-b","side",separateLinked]);
    await sameAsGit(separate,"a separate git dir");await sameAsGit(separateLinked,"a separate git dir's linked worktree");
  }finally{await rm(root,RETRY)}
});

// Push sets the upstream and auto-pull fetches only where git has one: none once the remote-tracking ref is gone (Fetch prunes a
// merged pull request's branch) or where no fetch refspec maps the merge ref, the first of two merge values, and a reftable
// repository's too.
test("gitInfo's upstream is git's @{upstream}",UNDER_LOAD,async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-upstream-")),origin=join(root,"origin.git"),clone=join(root,"clone");
  try{
    await git(root,["init","-q","--bare","-b","main",origin]);await committedRepository(clone);
    await git(clone,["remote","add","origin",origin]);await git(clone,["push","-q","-u","origin","main"]);await sameAsGit(clone,"main tracks origin/main");
    await git(clone,["switch","-q","-c","feature"]);await git(clone,["push","-q","-u","origin","feature"]);
    assert.equal((await gitInfo(clone,{fresh:true})).upstream,"origin/feature");
    await git(origin,["branch","-D","feature"]);await git(clone,["fetch","-q","--prune"]);
    assert.equal((await gitInfo(clone,{fresh:true})).upstream,null,"the tracking ref is gone");await sameAsGit(clone,"the tracking ref is gone");
    await git(clone,["remote","add","narrow",origin]);await git(clone,["config","remote.narrow.fetch","+refs/heads/main:refs/remotes/narrow/main"]);await git(clone,["fetch","-q","narrow"]);
    const tracking=async(name,remote,...merges)=>{
      await git(clone,["switch","-q","-c",name,"main"]);await git(clone,["config","branch."+name+".remote",remote]);
      for(const merge of merges)await git(clone,["config","--add","branch."+name+".merge",merge]);
      await sameAsGit(clone,name);
    };
    // An unmapped merge ref has no upstream even where a tracking ref of that name exists, and a refspec into another namespace
    // names the ref it maps to.
    await git(clone,["update-ref","refs/remotes/narrow/feat","main"]);
    await git(clone,["remote","add","renamed",origin]);await git(clone,["config","remote.renamed.fetch","+refs/heads/*:refs/remotes/elsewhere/*"]);await git(clone,["fetch","-q","renamed"]);
    await tracking("narrow-main","narrow","refs/heads/main");await tracking("narrow-topic","narrow","refs/heads/feat");await tracking("renamed-main","renamed","refs/heads/main");
    assert.equal((await gitInfo(clone,{fresh:true})).upstream,"elsewhere/main");
    await tracking("url-remote","https://example.invalid/r.git","refs/heads/main");await tracking("unknown-remote","nosuch","refs/heads/main");
    await tracking("two-merges","origin","refs/heads/main","refs/heads/feature");await tracking("gone","origin","refs/heads/feature");
    await tracking("local",".","refs/heads/main");
    // A local branch named like the tracking ref makes git spell the upstream remotes/origin/main. git for-each-ref calls that branch
    // heads/origin/main; the branch list keeps origin/main, the name git switch takes.
    await git(clone,["branch","origin/main","main"]);await git(clone,["switch","-q","main"]);
    const ambiguous=await gitInfo(clone,{fresh:true});assert.equal(ambiguous.upstream,"remotes/origin/main");assert.equal(ambiguous.upstream,(await gitsOwnAnswer(clone)).upstream);
    assert.ok(ambiguous.branches.includes("origin/main"));
    const table=join(root,"table");
    if((await git(root,["init","-q","--ref-format=reftable","-b","main",table],{allowFailure:true})).ok){
      await git(table,["config","user.email","trebell@example.test"]);await git(table,["config","user.name","Trebell Test"]);
      await writeFile(join(table,"t.txt"),"t\n");await git(table,["add","t.txt"]);await git(table,["commit","-qm","t"]);
      await git(table,["remote","add","origin",origin]);await git(table,["push","-q","-u","origin","main:table-main"]);
      assert.equal((await gitInfo(table,{fresh:true})).upstream,"origin/table-main");await sameAsGit(table,"a reftable repository");
    }
  }finally{await rm(root,RETRY)}
});

// The branch picker lists what git for-each-ref lists: not a lock file (git holds refs/heads/<name>.lock while it writes a ref) nor
// a file that is no ref (empty, garbage, a bad name, desktop.ini), loose refs over packed ones, in git's byte order.
test("gitInfo's branches are git for-each-ref's",UNDER_LOAD,async()=>{
  const dir=await mkdtemp(join(tmpdir(),"trebell-branches-"));
  try{
    await committedRepository(dir);
    for(const name of ["packed/deep","alpha","Zeta","u-\u{1F680}","u-\uFF01"])await git(dir,["branch",name]);
    await git(dir,["pack-refs","--all"]);await git(dir,["branch","-D","alpha"]);await git(dir,["branch","loose"]);
    const head=(await git(dir,["rev-parse","HEAD"])).stdout.trim(),heads=join(dir,".git","refs","heads");
    for(const [name,text] of [["main.lock",head+"\n"],["empty-ref",""],["garbage","not a ref\n"],["desktop.ini","[.ShellClassInfo]\n"],["main~",head+"\n"],["zeros","0".repeat(40)+"\n"]])await writeFile(join(heads,name),text);
    await sameAsGit(dir,"branches");assert.deepEqual(await gitCommands(dir),["rev-parse","status"]);
    // A loose ref hides its packed line: main's new commit (packed main still names the old one), and a broken loose file over a
    // packed branch.
    await rm(join(heads,"main.lock"));await writeFile(join(dir,"b.txt"),"b\n");await git(dir,["add","b.txt"]);await git(dir,["commit","-qm","b"]);await writeFile(join(heads,"Zeta"),"not a ref\n");
    const info=await gitInfo(dir,{fresh:true});assert.equal(info.worktrees[0].head,(await git(dir,["rev-parse","HEAD"])).stdout.trim());assert.ok(!info.branches.includes("Zeta"));
    await sameAsGit(dir,"loose refs over packed ones");
  }finally{await rm(dir,RETRY)}
});

// A branch alias (git symbolic-ref refs/heads/master refs/heads/main) checked out is main to git: its upstream, its worktree entry,
// and Push's -u (set only without an upstream). An alias of a remote-tracking ref is no branch.
test("gitInfo follows a branch alias to the branch git names",UNDER_LOAD,async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-alias-")),origin=join(root,"origin.git"),clone=join(root,"clone");
  try{
    await git(root,["init","-q","--bare","-b","main",origin]);await committedRepository(clone);
    await git(clone,["remote","add","origin",origin]);await git(clone,["push","-q","-u","origin","main"]);
    await git(clone,["symbolic-ref","refs/heads/master","refs/heads/main"]);await git(clone,["checkout","-q","master"]);
    const info=await gitInfo(clone,{fresh:true});assert.equal(info.branch,"main");assert.equal(info.upstream,"origin/main");assert.equal(info.worktrees[0].branch,"main");
    await sameAsGit(clone,"HEAD on an alias of main");
    const linked=join(root,"linked");await git(clone,["worktree","add","-q","-b","side",linked]);await git(linked,["symbolic-ref","HEAD","refs/heads/master"]);
    await sameAsGit(linked,"a linked worktree on the alias");await sameAsGit(clone,"the main checkout lists it");
    await git(clone,["symbolic-ref","refs/heads/tracking","refs/remotes/origin/main"]);await git(clone,["symbolic-ref","HEAD","refs/heads/tracking"]);
    assert.equal((await gitInfo(clone,{fresh:true})).branch,null);await sameAsGit(clone,"HEAD on an alias of a remote-tracking ref");
  }finally{await rm(root,RETRY)}
});

// A big packed-refs is mostly tags, so the cold read keeps only its branch and remote-tracking lines; the upstream's spelling still
// sees a packed tag of the same name.
test("gitInfo reads a packed-refs file of many tags as git does",UNDER_LOAD,async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-packed-")),origin=join(root,"origin.git"),clone=join(root,"clone");
  try{
    await git(root,["init","-q","--bare","-b","main",origin]);await committedRepository(clone);
    await git(clone,["remote","add","origin",origin]);await git(clone,["push","-q","-u","origin","main"]);await git(clone,["branch","topic"]);
    await git(clone,["pack-refs","--all"]);
    const head=(await git(clone,["rev-parse","HEAD"])).stdout.trim(),packed=join(clone,".git","packed-refs");
    await appendFile(packed,Array.from({length:5000},(_,i)=>`${head} refs/tags/t${String(i).padStart(5,"0")}\n`).join(""));
    await sameAsGit(clone,"5,000 packed tags");assert.deepEqual(await gitCommands(clone),["rev-parse","status"]);
    await git(clone,["tag","origin/main"]);await git(clone,["pack-refs","--all"]);
    assert.equal((await gitInfo(clone,{fresh:true})).upstream,"remotes/origin/main");await sameAsGit(clone,"a packed tag named like the upstream");
  }finally{await rm(root,RETRY)}
});

// With no HOME (a server not started from Git Bash), Git for Windows reads the global config from HOMEDRIVE plus HOMEPATH while that
// folder exists, so a URL rule there is git's to apply.
test("gitInfo finds the global config where Git for Windows looks without HOME",{...UNDER_LOAD,skip:process.platform!=="win32"},async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-home-")),home=join(root,"share"),dir=join(root,"repo");
  try{
    await mkdir(home);await writeFile(join(home,".gitconfig"),'[url "https://share.example.invalid/"]\n\tinsteadOf = hshare:\n');
    await committedRepository(dir);await git(dir,["remote","add","origin","hshare:owner/repo.git"]);
    const env=Object.fromEntries(Object.entries(process.env).filter(([name])=>!/^(HOME|GIT_CONFIG_GLOBAL|XDG_CONFIG_HOME)$/i.test(name)));
    Object.assign(env,{HOMEDRIVE:home.slice(0,2),HOMEPATH:home.slice(2)});
    assert.equal((await gitInfo(dir,{fresh:true,env})).remotes[0].url,"https://share.example.invalid/owner/repo.git");await sameAsGit(dir,"HOMEDRIVE and HOMEPATH",{env});
  }finally{await rm(root,RETRY)}
});

// The Projects page groups and heads projects by the first fetch URL. git's value syntax applies to every value (git clone of a
// Windows path writes its backslashes escaped); config.worktree counts only with extensions.worktreeConfig; URL rewriting and
// config this strict reading does not take are git's to answer.
test("gitInfo's remotes are git remote -v's",UNDER_LOAD,async()=>{
  const dir=await mkdtemp(join(tmpdir(),"trebell-remotes-")),config=join(dir,".git","config");
  try{
    await committedRepository(dir);
    await git(dir,["remote","add","win","H:\\temp\\nospace\\x.git"]);await git(dir,["remote","add","spaced","H:/Some Folder/repo.git"]);
    await git(dir,["config","remote.two.url","https://example.invalid/one.git"]);await git(dir,["config","--add","remote.two.url","https://example.invalid/two.git"]);
    await git(dir,["config","remote.pushed.url","https://example.invalid/fetch.git"]);await git(dir,["config","remote.pushed.pushurl","https://example.invalid/push.git"]);
    await git(dir,["config","remote.nourl.fetch","+refs/heads/*:refs/remotes/nourl/*"]);
    await appendFile(config,'[remote "hash"]\n\turl = https://example.invalid/c#d.git\n\tpushurl = "https://example.invalid/a #b" ; a comment\n');
    await sameAsGit(dir,"remotes read from the files");assert.deepEqual(await gitCommands(dir),["rev-parse","status"]);
    await writeFile(join(dir,".git","config.worktree"),'[remote "wtonly"]\n\turl = https://example.invalid/wt.git\n');await sameAsGit(dir,"config.worktree without the extension");
    await git(dir,["config","extensions.worktreeConfig","true"]);await sameAsGit(dir,"config.worktree with the extension");
    await git(dir,["config","url.https://rewritten.example.invalid/.insteadOf","short:"]);await git(dir,["remote","add","rewritten","short:owner/repo.git"]);await sameAsGit(dir,"insteadOf");
    await git(dir,["config","--remove-section","url.https://rewritten.example.invalid/"]);
    const global=join(dir,"global.gitconfig");await writeFile(global,'[url "https://global.example.invalid/"]\n\tinsteadOf = gshort:\n');await git(dir,["remote","add","global","gshort:owner/repo.git"]);
    await sameAsGit(dir,"insteadOf in the global config",{env:{...process.env,GIT_CONFIG_GLOBAL:global}});
    await appendFile(config,'[remote "inline"] url = https://example.invalid/inline.git\n[remote.legacy]\n\turl = https://example.invalid/legacy.git\n');await sameAsGit(dir,"a key on a header line and a legacy header");
  }finally{await rm(dir,RETRY)}
});

// A Trebell started from a git hook, or from a shell that points git elsewhere, inherits GIT_DIR, GIT_WORK_TREE and GIT_INDEX_FILE.
// Each project still reads and commits to its own repository, through the Git panel's calls, source control's and the Diff tab's;
// a value a caller sets itself, such as a checkpoint's separate index, stays.
test("an inherited GIT_DIR, GIT_WORK_TREE or GIT_INDEX_FILE points no project's git at another repository",UNDER_LOAD,async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-git-inherited-")),project=join(root,"project"),other=join(root,"other");
  const names=["GIT_DIR","GIT_WORK_TREE","GIT_INDEX_FILE"],saved=Object.fromEntries(names.map(name=>[name,process.env[name]]));
  try{
    for(const [dir,branch] of [[project,"project-branch"],[other,"other-branch"]]){
      await mkdir(dir);await git(dir,["init","-b",branch]);await git(dir,["config","user.email","trebell@example.test"]);await git(dir,["config","user.name","Trebell Test"]);
      await writeFile(join(dir,"a.txt"),branch+"\n");await git(dir,["add","a.txt"]);await git(dir,["commit","-m","start"]);
    }
    await writeFile(join(project,"a.txt"),"project edited\n");
    Object.assign(process.env,{GIT_DIR:join(other,".git"),GIT_WORK_TREE:other,GIT_INDEX_FILE:join(other,".git","index")});
    const info=await gitInfo(project,{fresh:true});
    assert.equal(info.branch,"project-branch");assert.deepEqual(info.status.map(item=>item.code+" "+item.path),[" M a.txt"]);
    assert.equal((await sourceControlGitInfo(project)).branch,"project-branch","source control's git reads the project too");
    assert.match((await workspaceDiff(project)).diff,/^\+project edited$/m,"the Diff tab shows the project's change");
    await commitAll(project,"Project change");
    assert.equal((await git(project,["log","-1","--format=%s"])).stdout.trim(),"Project change");
    assert.equal((await git(other,["log","-1","--format=%s"])).stdout.trim(),"start","the other repository got no commit");
    const own=gitEnvironment({...process.env,GIT_INDEX_FILE:join(root,"own-index")});
    assert.equal(own.GIT_INDEX_FILE,join(root,"own-index"));assert.equal(own.GIT_DIR,undefined);assert.equal(own.GIT_WORK_TREE,undefined);
    // The code-host CLIs source control runs (gh, glab, tea, fj, az) find the repository and its remotes by running git, so they get
    // none of the three either; git's English messages are for git alone.
    for(const command of ["gh","glab","tea","fj","az"]){
      const environment=sourceControlCommandEnvironment(command);
      for(const name of names)assert.equal(environment[name],undefined,command+" "+name);
      assert.equal(environment.LC_MESSAGES,process.env.LC_MESSAGES,command+" keeps the person's message language");
    }
    const forGit=sourceControlCommandEnvironment("git");
    for(const name of names)assert.equal(forGit[name],undefined,"git "+name);
    assert.equal(forGit.LC_MESSAGES,"C");
    assert.equal(withoutInheritedRepository({...process.env,GIT_INDEX_FILE:join(root,"own-index")}).GIT_INDEX_FILE,join(root,"own-index"),"a value of a caller's own stays");
  }finally{
    for(const name of names)if(saved[name]===undefined)delete process.env[name];else process.env[name]=saved[name];
    await rm(root,RETRY);
  }
});
