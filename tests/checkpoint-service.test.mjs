import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CheckpointService, isTransientCheckpointGitError } from "../src/checkpoint-service.mjs";
import { git } from "../src/git-service.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { CHECKPOINTS_KEPT } from "../src/sqlite-state-collections.mjs";

function gitCommand(args){
  let index=0;
  while(args[index]==="-c")index+=2;
  return args[index];
}

// What git (2.50.1) writes under a lock another process holds, as it wrote it with a lock file left in place before a git add and
// a git update-ref: the failed call, a blank line and its advice.
const GIT_LOCK_ADVICE="\n\nAnother git process seems to be running in this repository, e.g.\nan editor opened by 'git commit'. Please make sure all processes\nare terminated then try again. If it still fails, a git process\nmay have crashed in this repository earlier:\nremove the file manually to continue.";

test("checkpoint retry classification accepts only transient lock and disappearing-file races",()=>{
  const verdicts=[
    ["git add while another git holds the index",true,"fatal: Unable to create 'D:/work/atlas/.git/index.lock': File exists."+GIT_LOCK_ADVICE],
    ["a branch update while its ref is locked",true,"fatal: update_ref failed for ref 'refs/heads/main': cannot lock ref 'refs/heads/main': Unable to create 'D:/work/atlas/.git/refs/heads/main.lock': File exists."+GIT_LOCK_ADVICE],
    ["a file deleted while git add read it",true,"error: open(\"reports/q3.csv\"): No such file or directory\nerror: unable to index file 'reports/q3.csv'\nfatal: adding files failed"],
    ["a file deleted before git add looked at it",true,"fatal: unable to stat 'reports/q3.csv': No such file or directory"],
    ["a lock git may not create",false,"fatal: Unable to create 'D:/work/atlas/.git/index.lock': Permission denied"],
    ["an index git cannot write",false,"fatal: unable to write new index file"],
  ];
  for(const [what,transient,failure] of verdicts)assert.equal(isTransientCheckpointGitError(new Error(failure)),transient,what);
});

// Git writes a failed system call on one line: what it was doing, naming the file, then ": " and the system's error. A lock
// another process holds (EEXIST on a .lock) and a listed file deleted before Git read it (ENOENT on stat, lstat or open)
// pass on their own; anything else, or the same words split over two lines, would fail again.
test("a checkpoint runs Git again only after a held lock or a listed file that went away, read line by line in any case",()=>{
  const passing=[
    "fatal: Unable to create '/home/dev/shop/.git/index.lock': File exists.\n\nAnother git process seems to be running in this repository.",
    "error: cannot lock ref 'refs/trebell/checkpoints/t-42': Unable to create '/home/dev/shop/.git/refs/trebell/checkpoints/t-42.lock': File exists.",
    "fatal: Unable to create \"C:/work/shop/.git/index.lock\": File exists.",
    "fatal: unable to create /home/dev/shop/.git/index.lock: file exists",
    "fatal: Unable to create 'C:/work/shop/.git/index.lock': File exists.\r",
    "error: lstat(\"notes/today.md\"): No such file or directory",
    "warning: in the working copy of 'notes/a.md', LF will be replaced by CRLF\nerror: open(\"notes/today.md\"): No such file or directory\nerror: unable to index file 'notes/today.md'\nfatal: adding files failed",
    "FATAL: UNABLE TO STAT 'NOTES/TODAY.MD': NO SUCH FILE OR DIRECTORY",
    // A symbolic link removed between git listing it and reading where it points.
    "error: readlink(\"assets/logo.svg\"): No such file or directory\nerror: unable to index file 'assets/logo.svg'",
  ];
  const lasting=[
    "error: open(): No such file or directory",
    "error: unlink(\"notes/today.md\"): No such file or directory",
    "fatal: Unable to create '.lock': File exists",
    "fatal: Unable to create '/home/dev/shop/.git/index.lock': No such file or directory",
    "fatal: Unable to create '/home/dev/shop/.git/index': File exists",
    "fatal: Unable to create '/home/dev/shop/.git/index.lock':\nFile exists",
    "fatal: unable to stat 'notes/today.md':\nNo such file or directory",
    "fatal: cannot change to '/home/dev/gone': No such file or directory",
    "fatal: unable to stat: No such file or directory",
    "error: insufficient permission for adding an object to repository database .git/objects",
    // Only the letters A-Z are read in either case: a Kelvin sign or a long s, which a full case folding would make k or s,
    // is not one of Git's words.
    "fatal: Unable to create '/home/dev/shop/.git/index.loc\u212A': File exists",
    "fatal: unable to \u017Ftat 'notes/today.md': No such file or directory",
  ];
  for(const text of passing){
    assert.equal(isTransientCheckpointGitError(new Error(text)),true,text);
    assert.equal(isTransientCheckpointGitError(text),true,"thrown as a string: "+text);
  }
  for(const text of lasting)assert.equal(isTransientCheckpointGitError(new Error(text)),false,text);
  for(const value of [null,undefined,"",0,new Error(""),{message:""}])assert.equal(isTransientCheckpointGitError(value),false,String(value));
});

// A repository's path or a file's name can hold ": " itself, which is also what git writes between its step and the system's
// error: the race is still seen, from wherever in the line git's step begins, and a step that is no race still is not one.
test("a held lock or a vanished file is a race even when the repository's path or the file's name holds a colon and a space",()=>{
  const races=[
    "fatal: Unable to create '/home/dev/my: project/.git/index.lock': File exists.",
    "error: open(\"notes/meeting: monday.md\"): No such file or directory",
    "fatal: unable to stat 'notes/q&a: today.md': No such file or directory",
    "error: cannot lock ref 'refs/trebell/checkpoints/t-7': Unable to create '/srv/work: 2026/.git/refs/trebell/checkpoints/t-7.lock': File exists."+GIT_LOCK_ADVICE,
    "warning: in the working copy of 'plans/q4: draft.md', LF will be replaced by CRLF\nerror: readlink(\"assets/logo: dark.svg\"): No such file or directory\nerror: unable to index file 'assets/logo: dark.svg'",
  ];
  const notRaces=[
    "error: unlink(\"notes/meeting: monday.md\"): No such file or directory",
    "fatal: Unable to create '/home/dev/my: project/.git/index': File exists",
    "fatal: Unable to create '/home/dev/my: project/.git/index.lock': Permission denied",
    "fatal: cannot change to '/home/dev/my: project': No such file or directory",
    "fatal: unable to stat notes/meeting: monday.md: No such file or directory",
  ];
  for(const text of races)assert.equal(isTransientCheckpointGitError(new Error(text)),true,text);
  for(const text of notRaces)assert.equal(isTransientCheckpointGitError(new Error(text)),false,text);
  // The other lines of the same review, which keep their verdicts: a ref's lock, a lock line ended by CRLF, a bare lock name and a
  // stat call are races; a stat message whose name has no quotes is not one, as read-cache.c always quotes it.
  const kept=[
    [true,"error: cannot lock ref 'refs/trebell/checkpoints/t1': Unable to create '/srv/app/.git/refs/trebell/checkpoints/t1.lock': File exists."],
    [true,"fatal: Unable to create 'C:/Users/ana/app/.git/index.lock': File exists.\r\n\r\nAnother git process seems to be running in this repository, e.g."],
    [true,"fatal: Unable to create /srv/app/.git/index.lock: File exists."],
    [true,"error: stat(\"notes/today.md\"): No such file or directory"],
    [false,"error: unable to stat notes/today.md: No such file or directory"],
  ];
  for(const [race,text] of kept)assert.equal(isTransientCheckpointGitError(new Error(text)),race,text);
  // Many places a step could begin cost no more than one pass: about 1.6 million characters of ": " pieces before the error.
  const started=performance.now();
  assert.equal(isTransientCheckpointGitError(new Error("fatal: "+"x: ".repeat(530_000)+"unable to stat 'a.md': No such file or directory")),true);
  assert.equal(isTransientCheckpointGitError(new Error("fatal: "+"x: ".repeat(530_000)+"File exists")),false);
  const took=performance.now()-started;
  assert.ok(took<1000,`read in ${took.toFixed(1)} ms`);
});

// What a failed Git run wrote can be megabytes (the runner keeps up to 8 MiB). Reading it takes time in step with its length:
// 1.6 million characters of operations that never meet their error take a few milliseconds, where a check that went back over
// the rest of the line from each operation would take seconds.
test("a long Git failure is read in time in step with its length",()=>{
  // Each of the four calls git names as it fails, with its file but without the system's error, again and again over about
  // 400,000 characters of a line of its own.
  const calls=["fatal: Unable to create 'D:/work/atlas/.git/index.lock' ","fatal: unable to stat 'reports/q3.csv' ","error: lstat(\"reports/q3.csv\") ","error: open(\"reports/q3.csv\") "];
  const lines=calls.map(call=>call.repeat(Math.ceil(400_000/call.length)));
  const started=performance.now();
  assert.equal(isTransientCheckpointGitError(new Error(lines.join("\n"))),false);
  assert.equal(isTransientCheckpointGitError(new Error(lines.join(" ")+": No such file or directory")),true);
  const took=performance.now()-started;
  assert.ok(took<1000,`read in ${took.toFixed(1)} ms`);
});

// The runner's side: a lock still held at the third run fails the checkpoint with Git's words after two waits, and a file that
// went away while add read it is read again once, so the checkpoint is made.
test("a checkpoint's Git command runs at most three times, 75 ms apart, and a file gone during add is staged again",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-checkpoint-race-"));
  const state={addCheckpoint:item=>({...item,createdAt:1}),checkpoints:()=>[],updateCheckpoint:()=>null};
  const serviceFor=(onAdd,sleeps)=>new CheckpointService({
    state,env:{...process.env,TREBELL_HOME:home},
    gitInfoFn:async()=>({isGit:true,root:"/home/dev/shop"}),
    sleepFn:async ms=>{sleeps.push(ms)},
    gitFn:async(_cwd,args)=>{
      const command=gitCommand(args);
      if(command==="rev-parse")return {ok:true,stdout:"/home/dev/shop\n.git/index\nhead42\n",stderr:""};
      if(command==="read-tree"||command==="update-ref")return {ok:true,stdout:"",stderr:""};
      if(command==="add")return onAdd();
      if(command==="write-tree")return {ok:true,stdout:"tree42\n",stderr:""};
      if(command==="commit-tree")return {ok:true,stdout:"commit42\n",stderr:""};
      throw new Error("unexpected git "+args.join(" "));
    },
  });
  try{
    let held=0;const heldSleeps=[];
    const lockHeld=serviceFor(()=>{held++;throw new Error("fatal: Unable to create '/home/dev/shop/.git/index.lock': File exists.")},heldSleeps);
    await assert.rejects(()=>lockHeld.create({cwd:"/home/dev/shop",threadId:"thread-held"}),{message:"fatal: Unable to create '/home/dev/shop/.git/index.lock': File exists."});
    assert.equal(held,3);assert.deepEqual(heldSleeps,[75,75]);
    let reads=0;const goneSleeps=[];
    const fileGone=serviceFor(()=>{reads++;if(reads===1)throw new Error("error: open(\"notes/today.md\"): No such file or directory\nerror: unable to index file 'notes/today.md'\nfatal: adding files failed");return {ok:true,stdout:"",stderr:""}},goneSleeps);
    const checkpoint=await fileGone.create({cwd:"/home/dev/shop",threadId:"thread-gone"});
    assert.equal(checkpoint.supported,true);assert.equal(reads,2);assert.deepEqual(goneSleeps,[75]);
  }finally{await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

test("checkpoint capture retries a transient Git failure without restarting the whole capture",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-checkpoint-retry-"));
  const calls=[];const sleeps=[];let addAttempts=0;
  const state={addCheckpoint:item=>({...item,createdAt:1}),checkpoints:()=>[],updateCheckpoint:()=>null};
  const gitFn=async(_cwd,args)=>{
    calls.push([...args]);
    const command=gitCommand(args);
    if(command==="rev-parse")return {ok:true,stdout:"/repo\n.git/index\nhead123\n",stderr:""};
    if(command==="read-tree")return {ok:true,stdout:"",stderr:""};
    if(command==="add"){
      addAttempts++;
      if(addAttempts===1)throw new Error("fatal: Unable to create '/repo/.git/trebell-checkpoint.index.lock': File exists."+GIT_LOCK_ADVICE);
      return {ok:true,stdout:"",stderr:""};
    }
    if(command==="write-tree")return {ok:true,stdout:"tree123\n",stderr:""};
    if(command==="commit-tree")return {ok:true,stdout:"commit123\n",stderr:""};
    if(command==="update-ref")return {ok:true,stdout:"",stderr:""};
    throw new Error("unexpected git "+args.join(" "));
  };
  try{
    const service=new CheckpointService({
      state,env:{...process.env,TREBELL_HOME:home},gitFn,
      gitInfoFn:async()=>({isGit:true,root:"/repo"}),
      sleepFn:async ms=>{sleeps.push(ms)},
    });
    const checkpoint=await service.create({cwd:"/repo",threadId:"thread-1",label:"Before edit"});
    assert.equal(checkpoint.supported,true);
    assert.equal(addAttempts,2);
    assert.deepEqual(sleeps,[75]);
    assert.equal(calls.filter(args=>gitCommand(args)==="read-tree").length,1);
    assert.equal(calls.filter(args=>gitCommand(args)==="write-tree").length,1);
  }finally{await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// A send waits for its checkpoint before its turn starts, no longer than the capture's limit (here 250 ms): a capture still going then
// (a git hashing a very large repository, one that hangs) no longer holds the turn, and the answer says the turn runs without a
// checkpoint. Nothing of it is recorded, and it is not killed: it goes on in the background only to hash the files, so the
// repository's next capture starts from them, with no write-tree, commit or ref after. One such capture of a repository goes on at a
// time: one that starts meanwhile waits for it, its own limit running, and one more that reaches its limit then is stopped. Trebell
// closing ends a capture still going, its git told to stop, and settles once it has ended.
test("a capture past its time limit no longer holds the turn and records nothing, going on only to hash the files, one at a time in a repository",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-checkpoint-limit-"));
  try{
    let recorded=0;const calls=[],adds=[];
    const state={addCheckpoint:item=>{recorded++;return {...item,createdAt:1}},checkpoints:()=>[],updateCheckpoint:()=>null};
    // Each add goes on until the test ends it, as a git hashing a large repository does, or until it is stopped.
    const gitFn=async(_cwd,args,options={})=>{
      const command=gitCommand(args);calls.push(command);
      if(command==="rev-parse")return {ok:true,stdout:"/repo\n.git/index\nhead42\n",stderr:""};
      if(command==="add")return new Promise((resolve,reject)=>{adds.push({signal:options.signal,end:()=>resolve({ok:true,stdout:"",stderr:""})});options.signal.addEventListener("abort",()=>reject(new Error("killed")),{once:true})});
      if(command==="write-tree")return {ok:true,stdout:"tree42\n",stderr:""};
      if(command==="commit-tree")return {ok:true,stdout:"commit42\n",stderr:""};
      return {ok:true,stdout:"",stderr:""};
    };
    const env={...process.env,TREBELL_HOME:home},service=new CheckpointService({state,env,gitFn,captureLimitMs:250});
    const started=performance.now();
    await assert.rejects(()=>service.create({cwd:"/repo",threadId:"thread-slow"}),{message:"Capturing the files took longer than 0.25 seconds, so this turn runs without a file checkpoint."});
    const took=performance.now()-started;
    assert.ok(took>=240&&took<5000,`answered after ${took.toFixed(0)} ms`);
    assert.equal(adds.length,1);assert.equal(adds[0].signal.aborted,false,"the add goes on in the background");
    await assert.rejects(()=>service.create({cwd:"/repo",threadId:"thread-waiting"}),/took longer than 0\.25 seconds/);
    assert.equal(adds.length,1,"a capture that started meanwhile waited, and started no add of its own");
    calls.length=0;adds[0].end();await new Promise(resolve=>setTimeout(resolve,200));
    assert.equal(calls.some(command=>["write-tree","commit-tree","update-ref"].includes(command)),false,"the add that ends late leads to no write-tree, commit or ref: "+calls.join(" "));
    assert.equal(recorded,0,"no checkpoint is recorded");
    // Two captures of one repository reach their limit together: one goes on, the other is stopped.
    adds.length=0;
    await Promise.all([1,2].map(turn=>assert.rejects(()=>service.create({cwd:"/repo",threadId:"thread-"+turn}),/took longer than 0\.25 seconds/)));
    assert.equal(adds.length,2);assert.deepEqual(adds.map(add=>add.signal.aborted).sort(),[false,true],"one add goes on and the other is stopped");
    // Trebell closing stops the one still going, and settles once it has ended; no capture starts after.
    await service.close();
    assert.equal(adds.every(add=>add.signal.aborted),true,"the add still going was told to stop");
    await assert.rejects(()=>service.create({cwd:"/repo",threadId:"thread-after"}),{message:"The file capture was stopped, so this turn runs without a file checkpoint."});
    assert.equal(recorded,0);
  }finally{await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// With git itself: a repository whose untracked files each take a second to hash (a clean filter, as a very large repository takes
// minutes) never got a checkpoint, as every capture was stopped at its limit with its work thrown away. The capture past its limit
// now hashes them in the background and keeps them for the next, which gets its checkpoint within its limit, and the stopped capture
// leaves no ref.
test("a repository whose capture takes longer than its limit gets its checkpoint on a later turn",{timeout:240_000},async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-checkpoint-limit-filter-")),home=join(root,"home"),repo=join(root,"repo");
  try{
    await mkdir(repo,{recursive:true});
    await git(repo,["init"]);await git(repo,["config","user.email","trebell@example.test"]);await git(repo,["config","user.name","Trebell Test"]);
    await writeFile(join(repo,"tracked.txt"),"base\n");await git(repo,["add","."]);await git(repo,["commit","-m","Base"]);
    await git(repo,["config","filter.slow.clean","sleep 1; cat"]);await writeFile(join(repo,".gitattributes"),"*.slow filter=slow\n");
    // Files the person wrote a while before the turns, as theirs are.
    const before=new Date(Date.now()-120_000);
    for(let at=0;at<6;at++){await writeFile(join(repo,`data-${at}.slow`),`untracked data ${at}\n`);await utimes(join(repo,`data-${at}.slow`),before,before)}
    await utimes(join(repo,".gitattributes"),before,before);
    const env={...process.env,TREBELL_HOME:home},state=new TrebellStateStore(env),service=new CheckpointService({state,env,captureLimitMs:3000});
    const started=performance.now();
    await assert.rejects(()=>service.create({cwd:repo,threadId:"thread-filter"}),{message:"Capturing the files took longer than 3 seconds, so this turn runs without a file checkpoint."});
    assert.ok(performance.now()-started<5000,"answered at the limit, not when the filter ends");
    assert.deepEqual(state.checkpoints(),[],"no checkpoint recorded");
    for(const waiting=Date.now();!(await readdir(join(home,"checkpoints")).catch(()=>[])).some(name=>/^last-[0-9a-f]+\.index$/.test(name));await new Promise(resolve=>setTimeout(resolve,200)))
      if(Date.now()-waiting>90_000)assert.fail("the capture past its limit kept nothing for the next one");
    const checkpoint=await service.create({cwd:repo,threadId:"thread-filter"});
    assert.equal(checkpoint.supported,true);assert.equal(state.checkpoints().length,1);
    assert.equal((await git(repo,["show",checkpoint.commit+":data-5.slow"])).stdout,"untracked data 5\n");
    assert.equal((await git(repo,["for-each-ref","--format=%(refname)","refs/trebell"])).stdout.trim(),checkpoint.ref+"\nrefs/trebell/staged/"+checkpoint.id,"the stopped capture left no ref: the ones there are this checkpoint's and the one keeping what was staged");
    await service.close();state.close();
  }finally{await rm(root,{recursive:true,force:true,maxRetries:40,retryDelay:250})}
});

// A ref write is never cut short: a stop that landed while git wrote the checkpoint's ref left the ref, which no checkpoint names, or its
// lock in the person's repository. A write still going at the limit ends, and the ref then goes again, only while it still names the
// capture's commit; nothing is recorded.
test("a checkpoint ref write still going at the limit is let end, and its ref goes again",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-checkpoint-limit-ref-"));
  try{
    const removed=[];let written=null,recorded=0;
    const gitFn=async(_cwd,args,options={})=>{
      const command=gitCommand(args);
      if(command==="rev-parse")return {ok:true,stdout:"/repo\n.git/index\nhead42\n",stderr:""};
      if(command==="write-tree")return {ok:true,stdout:"tree42\n",stderr:""};
      if(command==="commit-tree")return {ok:true,stdout:"commit42\n",stderr:""};
      if(command==="update-ref"&&args.includes("-d")){removed.push(args.slice(args.indexOf("update-ref")));return {ok:true,stdout:"",stderr:""}}
      // The write takes half a second, past the limit.
      if(command==="update-ref"){written={args:args.slice(args.indexOf("update-ref")+1),input:options.input,signal:options.signal};return new Promise(resolve=>setTimeout(()=>resolve({ok:true,stdout:"",stderr:""}),500))}
      return {ok:true,stdout:"",stderr:""};
    };
    const state={addCheckpoint:item=>{recorded++;return item},checkpoints:()=>[],updateCheckpoint:()=>null};
    await assert.rejects(()=>new CheckpointService({state,env:{...process.env,TREBELL_HOME:home},gitFn,captureLimitMs:250}).create({cwd:"/repo",threadId:"thread-slow-ref"}),/took longer than 0\.25 seconds/);
    assert.ok(written,"the write had started");assert.equal(written.signal,undefined,"nothing can stop the write once it has started");
    assert.deepEqual(removed,[],"the ref is not deleted under the write");
    await new Promise(resolve=>setTimeout(resolve,600));
    // One transaction (update-ref --stdin) creates the ref, and only it: the repository has no index here, so nothing staged is kept.
    assert.deepEqual(written.args,["--stdin"]);
    const [verb,ref,commit]=String(written.input).trim().split(" ");
    assert.equal(verb,"create");assert.match(ref,/^refs\/trebell\/checkpoints\//);assert.equal(commit,"commit42");assert.equal(written.input,`create ${ref} commit42\n`);
    assert.deepEqual(removed,[["update-ref","-d",ref,"commit42"]],"the ref goes again once written, only while it names the capture's commit");
    assert.equal(recorded,0,"no checkpoint is recorded");
  }finally{await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// The same with git itself: a reference-transaction hook that takes two seconds holds the ref write (a slow disk, a scanner holding
// the file). The write ends, the ref goes again, and the repository is left with neither the ref nor its lock.
test("a real checkpoint whose ref write is still going at the limit leaves neither its ref nor a lock in the repository",{timeout:120_000},async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-checkpoint-limit-hook-")),home=join(root,"home"),repo=join(root,"repo");
  try{
    await mkdir(repo,{recursive:true});
    await git(repo,["init"]);await git(repo,["config","user.email","trebell@example.test"]);await git(repo,["config","user.name","Trebell Test"]);
    await writeFile(join(repo,"tracked.txt"),"base\n");await git(repo,["add","."]);await git(repo,["commit","-m","Base"]);await writeFile(join(repo,"notes.txt"),"untracked\n");
    await writeFile(join(repo,".git","hooks","reference-transaction"),"#!/bin/sh\nif [ \"$1\" = prepared ]; then sleep 2; fi\nexit 0\n",{mode:0o755});
    const env={...process.env,TREBELL_HOME:home},state=new TrebellStateStore(env),service=new CheckpointService({state,env,captureLimitMs:1000});
    await assert.rejects(()=>service.create({cwd:repo,threadId:"thread-hook"}),/took longer than 1 second/);
    const left=async()=>({refs:(await git(repo,["for-each-ref","--format=%(refname)","refs/trebell"])).stdout.trim(),locks:(await readdir(join(repo,".git","refs"),{recursive:true})).filter(name=>name.endsWith(".lock"))});
    let now=await left();
    for(const waiting=Date.now();now.refs||now.locks.length;now=await left()){if(Date.now()-waiting>60_000)break;await new Promise(resolve=>setTimeout(resolve,250))}
    assert.deepEqual(now,{refs:"",locks:[]},"neither the ref nor its lock is left");
    assert.deepEqual(state.checkpoints(),[],"no checkpoint recorded");
    await service.close();state.close();
  }finally{await rm(root,{recursive:true,force:true,maxRetries:40,retryDelay:250})}
});

// Trebell closing ends a capture still hashing in the background with every process its git started, and settles only once they are
// gone and the capture's files are removed: nothing is written in Trebell's home behind it (a git left running wrote the capture's
// index there after the capture had removed it). Capture files a Trebell or a git ended earlier left behind go once they are old; a
// recent one, which another capture may be using, and anything else in the folder stay.
test("closing ends a capture still hashing and leaves nothing of it in Trebell's home, and old capture files left there go",{timeout:240_000},async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-checkpoint-close-")),home=join(root,"home"),repo=join(root,"repo"),dir=join(home,"checkpoints");
  try{
    await mkdir(repo,{recursive:true});
    await git(repo,["init"]);await git(repo,["config","user.email","trebell@example.test"]);await git(repo,["config","user.name","Trebell Test"]);
    await writeFile(join(repo,"tracked.txt"),"base\n");await git(repo,["add","."]);await git(repo,["commit","-m","Base"]);
    await git(repo,["config","filter.slow.clean","sleep 1; cat"]);await writeFile(join(repo,".gitattributes"),"*.slow filter=slow\n");
    for(let at=0;at<8;at++)await writeFile(join(repo,`data-${at}.slow`),`untracked data ${at}\n`);
    const old=new Date(Date.now()-2*60*60_000),id=()=>crypto.randomUUID();
    await mkdir(join(dir,"undo-"+id()),{recursive:true});
    const stale=["index-"+id(),"index-"+id()+".lock","staged-"+id(),"compare-index-"+id()],fresh="index-"+id(),kept=["other.txt",fresh];
    for(const name of [...stale,...kept]){await writeFile(join(dir,name),"left\n");if(name!==fresh)await utimes(join(dir,name),old,old)}
    const env={...process.env,TREBELL_HOME:home},state=new TrebellStateStore(env),service=new CheckpointService({state,env,captureLimitMs:1000});
    await assert.rejects(()=>service.create({cwd:repo,threadId:"thread-close"}),/took longer than 1 second/);
    await service.close();
    const captureFiles=async()=>(await readdir(dir)).filter(name=>/^(index|staged|compare-index|last)-/.test(name)&&!kept.includes(name)).sort();
    assert.deepEqual(await captureFiles(),[],"the capture's files are gone, and so are the old ones");
    await new Promise(resolve=>setTimeout(resolve,3000));
    assert.deepEqual(await captureFiles(),[],"and nothing is written there after");
    for(const name of kept)assert.equal(await readFile(join(dir,name),"utf8"),"left\n",name+" stays");
    assert.equal((await readdir(dir)).filter(name=>name.startsWith("undo-")).length,1,"an undo folder stays");
    assert.deepEqual(state.checkpoints(),[]);state.close();
  }finally{await rm(root,{recursive:true,force:true,maxRetries:40,retryDelay:250})}
});

// Over an environment each command gets only the time the capture has left, and a capture past its limit stops there too: the add
// that ends late leads to no further command but the removal of the capture's temporary folder.
test("over an environment a capture past its time limit is stopped, each command given only the time left",async()=>{
  const calls=[];let release=null;
  const state={addCheckpoint:()=>{throw new Error("nothing may be recorded")}};
  const environments={
    get:()=>({id:"ssh-1",type:"ssh",cwd:"/srv/repo"}),
    executeArgv:async(_id,request)=>{
      calls.push(request);
      if(request.command==="mktemp")return {exitCode:0,stdout:"/tmp/trebell-checkpoint.slow\n"};if(request.command==="rm")return {exitCode:0,stdout:""};
      const args=request.command==="env"?request.args.slice(2):request.args,command=gitCommand(args);
      if(command==="rev-parse"&&args.includes("--show-toplevel"))return {exitCode:0,stdout:"/srv/repo\n"};
      if(command==="branch")return {exitCode:0,stdout:"main\n"};
      if(command==="rev-parse")return {exitCode:0,stdout:"head123\n"};
      if(command==="add")return new Promise(resolve=>{release=()=>resolve({exitCode:0,stdout:""})});
      return {exitCode:0,stdout:"x\n"};
    },
  };
  const started=performance.now();
  await assert.rejects(()=>new CheckpointService({state,environments,captureLimitMs:2000}).create({cwd:"/srv/repo",threadId:"thread-remote-slow",environmentId:"ssh-1"}),/took longer than 2 seconds/);
  assert.ok(performance.now()-started<6000);
  const add=calls.find(request=>request.command==="env"&&request.args.includes("add"));
  assert.ok(add.timeoutMs<=2000,"the add is given no more than the time left: "+add.timeoutMs);
  const before=calls.length;release();await new Promise(resolve=>setTimeout(resolve,100));
  assert.deepEqual(calls.slice(before).map(request=>request.command),["rm"],"only the temporary folder's removal follows the late add");
});

test("local checkpoint Git processes receive a bounded environment instead of unrelated parent secrets",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-checkpoint-env-")),gitEnvironments=[],infoEnvironments=[];
  const parentEnv={
    PATH:process.env.PATH||"/usr/bin",HOME:home,USERPROFILE:home,TREBELL_HOME:home,
    CHECKPOINT_PRIVATE_TOKEN:"must-not-reach-git",
    GIT_AUTHOR_NAME:"Checkpoint Author",GIT_AUTHOR_EMAIL:"checkpoint@example.test",
  };
  const state={addCheckpoint:item=>({...item,createdAt:1}),checkpoints:()=>[],updateCheckpoint:()=>null};
  const gitFn=async(_cwd,args,options={})=>{
    gitEnvironments.push(options.env||null);const command=gitCommand(args);
    if(command==="rev-parse")return {ok:true,stdout:"/repo\n.git/index\nhead123\n",stderr:""};
    if(command==="read-tree"||command==="add"||command==="update-ref")return {ok:true,stdout:"",stderr:""};
    if(command==="write-tree")return {ok:true,stdout:"tree123\n",stderr:""};
    if(command==="commit-tree")return {ok:true,stdout:"commit123\n",stderr:""};
    throw new Error("unexpected git "+args.join(" "));
  };
  const service=new CheckpointService({
    state,env:parentEnv,gitFn,
    gitInfoFn:async(_cwd,options={})=>{infoEnvironments.push(options.env||null);return {isGit:true,root:"/repo"}},
  });
  try{
    const checkpoint=await service.create({cwd:"/repo",threadId:"thread-safe-env"});
    // The root comes from the checkpoint's own rev-parse, which runs with the same bounded environment.
    assert.equal(checkpoint.supported,true);assert.equal(infoEnvironments.length,0);
    for(const environment of [...infoEnvironments,...gitEnvironments]){
      assert.ok(environment);assert.equal(environment.CHECKPOINT_PRIVATE_TOKEN,undefined);
      assert.equal(environment.PATH,parentEnv.PATH);assert.equal(environment.HOME,home);
      assert.equal(environment.GIT_AUTHOR_NAME,"Checkpoint Author");assert.equal(environment.GIT_AUTHOR_EMAIL,"checkpoint@example.test");
    }
    assert.ok(gitEnvironments.some(environment=>typeof environment.GIT_INDEX_FILE==="string"&&environment.GIT_INDEX_FILE.includes("index-")));
    assert.ok(gitEnvironments.some(environment=>environment.GIT_INDEX_FILE===undefined));
  }finally{await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

test("checkpoint capture does not retry non-transient Git failures",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-checkpoint-fail-"));let addAttempts=0,sleepCalls=0;
  const service=new CheckpointService({
    state:{addCheckpoint:item=>item},
    env:{...process.env,TREBELL_HOME:home},
    gitInfoFn:async()=>({isGit:true,root:"/repo"}),
    sleepFn:async()=>{sleepCalls++},
    gitFn:async(_cwd,args)=>{
      const command=gitCommand(args);
      if(command==="rev-parse")return {ok:true,stdout:"/repo\n.git/index\nhead123\n",stderr:""};
      if(command==="read-tree")return {ok:true,stdout:"",stderr:""};
      if(command==="add"){addAttempts++;throw new Error("fatal: unable to write new index file")}
      throw new Error("unexpected git "+args.join(" "));
    },
  });
  try{
    await assert.rejects(()=>service.create({cwd:"/repo"}),/unable to write new index file/);
    assert.equal(addAttempts,1);
    assert.equal(sleepCalls,0);
  }finally{await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

test("checkpoint capture skips unborn nested repositories but records committed nested repositories",async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-checkpoint-nested-"));
  const home=join(root,"trebell-home"),repo=join(root,"repo");
  try{
    await mkdir(repo,{recursive:true});
    await git(repo,["init"]);
    await git(repo,["config","user.email","trebell@example.test"]);await git(repo,["config","user.name","Trebell Test"]);
    await writeFile(join(repo,"tracked.txt"),"tracked\n");await git(repo,["add","tracked.txt"]);await git(repo,["commit","-m","Base"]);
    const originalIndex=await readFile(join(repo,".git","index"));
    const emptyNested=join(repo,"scratch","empty [repo]");await mkdir(emptyNested,{recursive:true});await git(emptyNested,["init"]);
    await writeFile(join(emptyNested,"private.txt"),"do not capture\n");
    const committedNested=join(repo,"committed");await mkdir(committedNested,{recursive:true});await git(committedNested,["init"]);
    await git(committedNested,["config","user.email","trebell@example.test"]);await git(committedNested,["config","user.name","Trebell Test"]);
    await git(committedNested,["commit","--allow-empty","-m","Nested base"]);
    const nestedHead=(await git(committedNested,["rev-parse","HEAD"])).stdout.trim();
    await writeFile(join(repo,"untracked.txt"),"new\n");
    const state={addCheckpoint:item=>({...item,createdAt:1}),checkpoints:()=>[],updateCheckpoint:()=>null};
    const checkpoint=await new CheckpointService({state,env:{...process.env,TREBELL_HOME:home}}).create({cwd:repo,threadId:"thread-nested"});
    assert.equal(checkpoint.supported,true);
    assert.equal((await git(repo,["show",checkpoint.commit+":untracked.txt"])).stdout,"new\n");
    assert.equal((await git(repo,["ls-tree","-r",checkpoint.commit,"--","scratch/empty [repo]"])).stdout,"");
    assert.match((await git(repo,["ls-tree",checkpoint.commit,"--","committed"])).stdout,new RegExp("160000 commit "+nestedHead+"\\s+committed"));
    assert.deepEqual(await readFile(join(repo,".git","index")),originalIndex);
    assert.equal(await readFile(join(emptyNested,"private.txt"),"utf8"),"do not capture\n");
  }finally{await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

test("checkpoint nested-repository recovery refuses excessive candidates before probing them",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-checkpoint-cap-"));let nestedProbes=0;
  const candidates=Array.from({length:65},(_,index)=>"empty-"+index+"/").join("\0")+"\0";
  const service=new CheckpointService({
    state:{addCheckpoint:item=>item},
    env:{...process.env,TREBELL_HOME:home},
    gitInfoFn:async()=>({isGit:true,root:"/repo"}),
    gitFn:async(cwd,args)=>{
      if(cwd!=="/repo")nestedProbes++;
      const command=gitCommand(args);
      if(command==="rev-parse")return {ok:true,stdout:"/repo\n.git/index\nhead123\n",stderr:""};
      if(command==="read-tree")return {ok:true,stdout:"",stderr:""};
      if(command==="add")throw new Error("error: 'empty-0/' does not have a commit checked out\nfatal: adding files failed");
      if(command==="ls-files")return {ok:true,stdout:candidates,stderr:""};
      throw new Error("unexpected git "+args.join(" "));
    },
  });
  try{
    await assert.rejects(()=>service.create({cwd:"/repo"}),/does not have a commit checked out/);
    assert.equal(nestedProbes,0);
  }finally{await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

test("checkpoint objects and refs request fsync before state publication",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-checkpoint-fsync-"));const calls=[];let published=false;
  const state={addCheckpoint:item=>{published=true;return {...item,createdAt:1}},checkpoints:()=>[],updateCheckpoint:()=>null};
  const gitFn=async(_cwd,args)=>{
    assert.equal(published,false,"checkpoint state must not publish before Git finishes");
    calls.push([...args]);const command=gitCommand(args);
    if(command==="rev-parse")return {ok:true,stdout:"/repo\n.git/index\nhead123\n",stderr:""};
    if(command==="read-tree"||command==="add"||command==="update-ref")return {ok:true,stdout:"",stderr:""};
    if(command==="write-tree")return {ok:true,stdout:"tree123\n",stderr:""};
    if(command==="commit-tree")return {ok:true,stdout:"commit123\n",stderr:""};
    throw new Error("unexpected git "+args.join(" "));
  };
  try{
    await new CheckpointService({state,env:{...process.env,TREBELL_HOME:home},gitFn,gitInfoFn:async()=>({isGit:true,root:"/repo"})}).create({cwd:"/repo"});
    assert.equal(published,true);
    for(const command of ["add","write-tree","commit-tree","update-ref"]){
      const args=calls.find(item=>gitCommand(item)===command);assert.ok(args,command+" was called");
      assert.equal(args[0],"-c");assert.equal(args[1],"core.fsync=committed");
      assert.equal(args[2],"-c");assert.equal(args[3],"core.fsyncMethod=fsync");
      assert.equal(args[4],command);
    }
  }finally{await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

test("checkpoint change inspection compares against the captured tree without blaming pre-existing untracked files",async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-checkpoint-diff-"));
  const home=join(root,"home"),repo=join(root,"repo");
  try{
    await mkdir(repo,{recursive:true});await git(repo,["init"]);await git(repo,["config","user.email","trebell@example.test"]);await git(repo,["config","user.name","Trebell Test"]);
    await writeFile(join(repo,"tracked.txt"),"base\n");await git(repo,["add","tracked.txt"]);await git(repo,["commit","-m","Base"]);
    await writeFile(join(repo,"preexisting.txt"),"already here\n");
    const env={...process.env,TREBELL_HOME:home},state=new TrebellStateStore(env),service=new CheckpointService({state,env});
    const checkpoint=await service.create({cwd:repo,threadId:"thread-diff",label:"Before turn"});
    const checkpointPaths=(await git(repo,["ls-tree","-r","--name-only",checkpoint.commit])).stdout.split(/\r?\n/).filter(Boolean);
    assert.ok(checkpointPaths.includes("preexisting.txt"),"checkpoint must capture pre-existing untracked files before diffing the turn");
    await writeFile(join(repo,"tracked.txt"),"changed\n");
    await writeFile(join(repo,"new-after-turn.txt"),"new\n");
    const changed=await service.changedPaths(checkpoint.id,{threadId:"thread-diff"});
    assert.deepEqual(changed.paths,["new-after-turn.txt","tracked.txt"]);
    await assert.rejects(()=>service.changedPaths(checkpoint.id,{threadId:"wrong-thread"}),/thread that created/i);
    await writeFile(join(repo,"tracked.txt"),"base\n");await rm(join(repo,"new-after-turn.txt"));
    assert.deepEqual((await service.changedPaths(checkpoint.id,{threadId:"thread-diff"})).paths,[]);
  }finally{await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

test("a repository with no git identity still gets its checkpoint, under Trebell's own identity, and a set identity keeps naming it",async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-checkpoint-identity-"));
  const home=join(root,"home"),repo=join(root,"repo"),globalConfig=join(root,"gitconfig");
  try{
    // A global config with user.useConfigOnly, written by git itself: git then takes no name or email it was not given, as when
    // it cannot make an email from a host name with no domain.
    await git(root,["config","--file",globalConfig,"user.useConfigOnly","true"]);
    const parent=Object.fromEntries(Object.entries(process.env).filter(([key])=>!/^(EMAIL|GIT_(AUTHOR|COMMITTER)_(NAME|EMAIL))$/.test(key)));
    const env={...parent,TREBELL_HOME:home,GIT_CONFIG_GLOBAL:globalConfig,GIT_CONFIG_NOSYSTEM:"1"};
    const repoGit=args=>git(repo,args,{env});
    await mkdir(repo,{recursive:true});await repoGit(["init"]);
    await writeFile(join(repo,"tracked.txt"),"base\n");await repoGit(["add","tracked.txt"]);
    await repoGit(["-c","user.name=Fixture","-c","user.email=fixture@example.test","commit","-m","Base"]);
    await assert.rejects(()=>repoGit(["commit-tree","HEAD^{tree}","-m","probe"]),/identity unknown|auto-detection is disabled/i);
    const service=new CheckpointService({state:new TrebellStateStore(env),env});
    const anonymous=await service.create({cwd:repo,threadId:"thread-identity",label:"Before turn"});
    assert.equal(anonymous.supported,true);
    assert.equal((await repoGit(["log","-1","--format=%an <%ae>|%cn <%ce>",anonymous.commit])).stdout.trim(),"Trebell Code <checkpoints@trebell.invalid>|Trebell Code <checkpoints@trebell.invalid>");
    assert.equal((await repoGit(["rev-parse",anonymous.ref])).stdout.trim(),anonymous.commit);
    await repoGit(["config","user.name","Person"]);await repoGit(["config","user.email","person@example.test"]);
    const named=await service.create({cwd:repo,threadId:"thread-identity",label:"Before second turn"});
    assert.equal((await repoGit(["log","-1","--format=%an <%ae>",named.commit])).stdout.trim(),"Person <person@example.test>");
  }finally{await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

test("a checkpoint commit that fails for any reason but identity is not made again",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-checkpoint-commit-fail-"));
  const commits=[];
  const gitFn=async(_cwd,args)=>{
    const command=gitCommand(args);
    if(command==="rev-parse")return {ok:true,code:0,stdout:"/repo\n.git/index\nabc123\n",stderr:""};
    if(command==="write-tree")return {ok:true,code:0,stdout:"tree123\n",stderr:""};
    if(command==="commit-tree"){commits.push([...args]);throw new Error("fatal: unable to write new object: No space left on device")}
    return {ok:true,code:0,stdout:"",stderr:""};
  };
  try{
    const service=new CheckpointService({state:{addCheckpoint:item=>item,checkpoints:()=>[],updateCheckpoint:()=>null},env:{TREBELL_HOME:home},gitFn});
    await assert.rejects(()=>service.create({cwd:"/repo"}),/No space left on device/);
    assert.equal(commits.length,1);assert.ok(!commits[0].includes("user.name=Trebell Code"));
  }finally{await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// core.safecrlf=true, a person's own setting, makes git add refuse an LF file that core.autocrlf=true would write back with CRLF, and
// it refused every checkpoint of such a repository: each turn there ran without one. The checkpoint takes the files as git's default
// would, and Edit from here puts them back.
test("a repository whose own config sets core.safecrlf=true still gets its checkpoints, and a restore puts their files back",async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-checkpoint-safecrlf-"));
  const home=join(root,"home"),repo=join(root,"repo"),worktree=join(root,"worktree");
  try{
    await mkdir(repo,{recursive:true});
    await git(repo,["init"]);await git(repo,["config","user.email","trebell@example.test"]);await git(repo,["config","user.name","Trebell Test"]);
    await git(repo,["checkout","-b","main"]);await writeFile(join(repo,"tracked.txt"),"base\n");await git(repo,["add","."]);await git(repo,["commit","-m","Base"]);
    await git(repo,["branch","feature"]);await git(repo,["worktree","add",worktree,"feature"]);
    await git(repo,["config","core.autocrlf","true"]);await git(repo,["config","core.safecrlf","true"]);
    await writeFile(join(worktree,"tracked.txt"),"checkpoint\n");await writeFile(join(worktree,"notes.txt"),"new notes\n");
    // git itself refuses these files, here in an index of its own.
    await assert.rejects(()=>git(worktree,["add","-A"],{env:{...process.env,GIT_INDEX_FILE:join(root,"probe-index")}}),/LF would be replaced by CRLF/);
    const env={...process.env,TREBELL_HOME:home},state=new TrebellStateStore(env);
    state.touchProject(worktree,{managedWorktree:{root:repo,branch:"feature",baseBranch:"main",submodules:"none",createdAt:Date.now()}});
    state.updateThreadMeta("thread-owner",{cwd:worktree,archived:false});
    const service=new CheckpointService({state,env});
    const checkpoint=await service.create({cwd:worktree,threadId:"thread-owner",label:"Before change"});
    assert.equal(checkpoint.supported,true);
    assert.equal((await git(worktree,["show",checkpoint.commit+":tracked.txt"])).stdout,"checkpoint\n");
    assert.equal((await git(worktree,["show",checkpoint.commit+":notes.txt"])).stdout,"new notes\n");
    await writeFile(join(worktree,"tracked.txt"),"turn work\n");await rm(join(worktree,"notes.txt"));
    assert.equal((await service.restore(checkpoint.id,{threadId:"thread-owner"})).ok,true);
    // core.autocrlf=true writes the files back with CRLF, as git's own checkout does.
    const text=async name=>(await readFile(join(worktree,name),"utf8").catch(()=>null))?.replace(/\r\n/g,"\n")??null;
    assert.equal(await text("tracked.txt"),"checkpoint\n");assert.equal(await text("notes.txt"),"new notes\n");
  }finally{await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// Over an environment the add's command line carries the same setting, so a host whose repository sets core.safecrlf=true gets its
// checkpoints too.
test("over an environment a checkpoint's add runs with core.safecrlf=false",async()=>{
  const adds=[],state={addCheckpoint:item=>({...item,createdAt:1})};
  const environments={
    get:()=>({id:"ssh-1",type:"ssh",cwd:"/srv/repo"}),
    executeArgv:async(_id,request)=>{
      if(request.command==="mktemp")return {exitCode:0,stdout:"/tmp/trebell-checkpoint.crlf\n"};if(request.command==="rm")return {exitCode:0,stdout:""};
      const args=request.command==="env"?request.args.slice(2):request.args,command=gitCommand(args);
      if(command==="rev-parse"&&args.includes("--show-toplevel"))return {exitCode:0,stdout:"/srv/repo\n"};
      if(command==="branch")return {exitCode:0,stdout:"main\n"};
      if(command==="rev-parse")return {exitCode:0,stdout:"head123\n"};
      if(command==="add"){adds.push(args);return {exitCode:0,stdout:""}}
      if(command==="read-tree"||command==="update-ref")return {exitCode:0,stdout:""};
      if(command==="write-tree")return {exitCode:0,stdout:"tree123\n"};if(command==="commit-tree")return {exitCode:0,stdout:"commit123\n"};
      throw new Error(`unexpected remote command ${request.command} ${request.args.join(" ")}`);
    },
  };
  const checkpoint=await new CheckpointService({state,environments}).create({cwd:"/srv/repo",threadId:"thread-remote",environmentId:"ssh-1"});
  assert.equal(checkpoint.supported,true);assert.equal(adds.length,1);
  const at=adds[0].indexOf("core.safecrlf=false");
  assert.ok(at>0&&adds[0][at-1]==="-c"&&at<adds[0].indexOf("add"),"the setting comes before the add: "+adds[0].join(" "));
});

test("remote checkpoints capture, diff, and restore through the pinned environment without local filesystem access",async()=>{
  const checkpoints=[],calls=[],metas={"thread-remote":{cwd:"/srv/repo",environmentId:"ssh-1"}};
  const state={
    addCheckpoint:item=>{const stored={...item,createdAt:1};checkpoints.unshift(stored);return structuredClone(stored)},
    checkpoints:()=>structuredClone(checkpoints),updateCheckpoint:(id,patch)=>{const item=checkpoints.find(entry=>entry.id===id);if(!item)return null;Object.assign(item,patch);return structuredClone(item)},
    threadMeta:id=>metas[id]||{},listThreadMeta:()=>structuredClone(metas),projects:()=>[{path:"/srv/repo",environmentId:"ssh-1",managedWorktree:{root:"/srv/source",branch:"feature",createdAt:1,cleanedAt:null}}],
  };
  const environments={
    get:id=>id==="ssh-1"?{id:"ssh-1",type:"ssh",cwd:"/srv/repo"}:null,
    executeArgv:async(id,request)=>{
      assert.equal(id,"ssh-1");calls.push(structuredClone(request));
      if(request.command==="mktemp")return {exitCode:0,stdout:"/tmp/trebell-checkpoint.fixture\n",stderr:""};
      if(request.command==="rm")return {exitCode:0,stdout:"",stderr:""};
      if(request.command==="test")return {exitCode:1,stdout:"",stderr:""};
      const args=request.command==="env"?request.args.slice(2):request.args,command=gitCommand(args);
      if(command==="rev-parse"&&args.includes("--show-toplevel"))return {exitCode:0,stdout:"/srv/repo\n",stderr:""};
      if(command==="branch")return {exitCode:0,stdout:"feature\n",stderr:""};
      if(command==="rev-parse")return {exitCode:0,stdout:"head123\n",stderr:""};
      if(["read-tree","add","update-ref","update-index","restore"].includes(command))return {exitCode:0,stdout:"",stderr:""};
      if(command==="write-tree")return {exitCode:0,stdout:"tree123\n",stderr:""};
      if(command==="commit-tree")return {exitCode:0,stdout:"commit123\n",stderr:""};
      if(command==="diff-files")return {exitCode:0,stdout:"src/a.js\0",stderr:""};
      if(command==="ls-files")return {exitCode:0,stdout:"new-after-turn.txt\0",stderr:""};
      if(command==="ls-tree")return {exitCode:0,stdout:"src/a.js\0preexisting.txt\0",stderr:""};
      throw new Error(`unexpected remote command ${request.command} ${request.args.join(" ")}`);
    },
  };
  const service=new CheckpointService({state,environments,env:{}}),checkpoint=await service.create({cwd:"/srv/repo",threadId:"thread-remote",environmentId:"ssh-1",label:"Before remote edit"});
  assert.equal(checkpoint.supported,true);assert.equal(checkpoint.environmentId,"ssh-1");assert.equal(checkpoint.root,"/srv/repo");assert.equal(checkpoint.commit,"commit123");
  const changed=await service.changedPaths(checkpoint.id,{threadId:"thread-remote"});assert.deepEqual(changed.paths,["new-after-turn.txt","src/a.js"]);assert.equal(changed.root,"/srv/repo");
  const restored=await service.restore(checkpoint.id,{threadId:"thread-remote"});assert.equal(restored.ok,true);assert.equal(restored.info.root,"/srv/repo");
  assert.ok(calls.some(call=>call.command==="env"&&call.args[0].startsWith("GIT_INDEX_FILE=/tmp/trebell-checkpoint.fixture/index")&&call.args.includes("read-tree")));
  // The restore goes into no submodule there either, whatever the host's submodule.recurse says.
  const restore=calls.find(call=>call.command==="git"&&gitCommand(call.args)==="restore");
  assert.ok(restore?.args.includes("--no-recurse-submodules"),JSON.stringify(restore));
  assert.ok(calls.some(call=>call.command==="rm"&&call.cwd==="/srv/repo"&&call.args.at(-1)==="new-after-turn.txt"));
  assert.equal(calls.some(call=>/^[A-Za-z]:\\/.test(String(call.cwd||""))),false,"remote checkpoints must not fall back to local Windows paths");
});

// What a refused file restore says; the window shows it after "Could not restore the files, so the conversation was not changed: ".
const THREAD_MOVED="This thread no longer works in the folder its checkpoint was taken in.";
const NOT_OWN_WORKTREE="Files go back only in a worktree Trebell made for the thread, and this folder is not one. Go back in the conversation only, and leave the files as they are.";
const FOLDER_SHARED="Another thread also works in this folder, so putting the files back could undo its changes. Go back in the conversation only, and leave the files as they are.";

test("remote checkpoint restore refuses shared workspaces just like local restore",async()=>{
  const checkpoint={id:"remote-shared",threadId:"thread-remote",root:"/srv/repo",commit:"commit123",environmentId:"ssh-1"};
  const state={checkpoints:()=>[checkpoint],threadMeta:()=>({cwd:"/srv/repo",environmentId:"ssh-1"}),projects:()=>[{path:"/srv/repo",environmentId:"ssh-1"}],listThreadMeta:()=>({"thread-remote":{cwd:"/srv/repo",environmentId:"ssh-1"}})};
  const environments={get:()=>({id:"ssh-1",type:"ssh"}),executeArgv:async()=>{throw new Error("remote command should not run before isolation is proven")}};
  await assert.rejects(()=>new CheckpointService({state,environments}).restore("remote-shared",{threadId:"thread-remote"}),{message:NOT_OWN_WORKTREE});
});

test("remote checkpoint capture skips an unborn nested repository instead of abandoning the checkpoint",async()=>{
  const calls=[],state={addCheckpoint:item=>({...item,createdAt:1})};let stageAttempts=0;
  const environments={
    get:()=>({id:"ssh-1",type:"ssh",cwd:"/srv/repo"}),
    executeArgv:async(_id,request)=>{
      calls.push(structuredClone(request));if(request.command==="mktemp")return {exitCode:0,stdout:"/tmp/trebell-checkpoint.nested\n"};if(request.command==="rm")return {exitCode:0,stdout:""};if(request.command==="test")return {exitCode:0,stdout:""};
      const args=request.command==="env"?request.args.slice(2):request.args,command=gitCommand(args);
      if(command==="rev-parse"&&args.includes("--show-toplevel"))return {exitCode:0,stdout:request.cwd+"\n"};
      if(command==="branch")return {exitCode:0,stdout:"main\n"};
      if(command==="rev-parse"&&String(request.cwd||"").replace(/\/$/,"")==="/srv/repo/scratch/empty")return {exitCode:1,stdout:"",stderr:"fatal: Needed a single revision"};
      if(command==="rev-parse")return {exitCode:0,stdout:"head123\n"};
      if(command==="read-tree"||command==="update-ref")return {exitCode:0,stdout:""};
      if(command==="add"){
        stageAttempts++;if(stageAttempts===1)return {exitCode:128,stdout:"",stderr:"error: 'scratch/empty/' does not have a commit checked out\nfatal: adding files failed"};
        assert.ok(args.includes(":(exclude,literal)scratch/empty/"));return {exitCode:0,stdout:""};
      }
      if(command==="ls-files")return {exitCode:0,stdout:"scratch/empty/\0"};
      if(command==="write-tree")return {exitCode:0,stdout:"tree123\n"};if(command==="commit-tree")return {exitCode:0,stdout:"commit123\n"};
      throw new Error(`unexpected remote command ${request.command} ${request.args.join(" ")}`);
    },
  };
  const checkpoint=await new CheckpointService({state,environments}).create({cwd:"/srv/repo",threadId:"thread-remote",environmentId:"ssh-1"});
  assert.equal(checkpoint.supported,true);assert.equal(stageAttempts,2);assert.ok(calls.some(call=>call.command==="test"&&call.args.at(-1)==="/srv/repo/scratch/empty/.git"));
});

test("file rewind restores only an isolated managed worktree and refuses sibling ownership",async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-checkpoint-isolation-"));
  const home=join(root,"home"),repo=join(root,"repo"),worktree=join(root,"worktree");
  try{
    await mkdir(repo,{recursive:true});
    await git(repo,["init"]);await git(repo,["config","user.email","trebell@example.test"]);await git(repo,["config","user.name","Trebell Test"]);
    await git(repo,["checkout","-b","main"]);await writeFile(join(repo,"file.txt"),"base\n");await git(repo,["add","."]);await git(repo,["commit","-m","Base"]);
    await git(repo,["branch","feature"]);await git(repo,["worktree","add",worktree,"feature"]);
    const env={...process.env,TREBELL_HOME:home};const state=new TrebellStateStore(env);
    state.touchProject(worktree,{managedWorktree:{root:repo,branch:"feature",baseBranch:"main",submodules:"none",createdAt:Date.now()}});
    state.updateThreadMeta("thread-owner",{cwd:worktree,archived:false});
    const service=new CheckpointService({state,env});
    await writeFile(join(worktree,"file.txt"),"checkpoint\n");
    const checkpoint=await service.create({cwd:worktree,threadId:"thread-owner",label:"Before change"});
    await writeFile(join(worktree,"file.txt"),"later\n");
    await service.restore(checkpoint.id,{threadId:"thread-owner"});
    assert.equal(await readFile(join(worktree,"file.txt"),"utf8"),"checkpoint\n");

    await writeFile(join(worktree,"file.txt"),"sibling work\n");
    state.updateThreadMeta("thread-sibling",{cwd:worktree,archived:true});
    await assert.rejects(()=>service.restore(checkpoint.id,{threadId:"thread-owner"}),{message:FOLDER_SHARED});
    assert.equal(await readFile(join(worktree,"file.txt"),"utf8"),"sibling work\n");

    state.updateThreadMeta("thread-sibling",{deletedAt:Date.now()});
    const nested=join(worktree,"nested-owner");await mkdir(nested,{recursive:true});
    state.updateThreadMeta("thread-nested",{cwd:nested,archived:false});
    await assert.rejects(()=>service.restore(checkpoint.id,{threadId:"thread-owner"}),{message:FOLDER_SHARED});
    assert.equal(await readFile(join(worktree,"file.txt"),"utf8"),"sibling work\n");
  }finally{await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

test("file rewind refuses ordinary shared project directories and checkpoint cross-thread use",async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-checkpoint-shared-"));const home=join(root,"home"),repo=join(root,"repo");
  try{
    await mkdir(repo,{recursive:true});await git(repo,["init"]);await git(repo,["config","user.email","trebell@example.test"]);await git(repo,["config","user.name","Trebell Test"]);
    await writeFile(join(repo,"file.txt"),"base\n");await git(repo,["add","."]);await git(repo,["commit","-m","Base"]);
    const env={...process.env,TREBELL_HOME:home};const state=new TrebellStateStore(env);
    state.touchProject(repo,{});state.updateThreadMeta("thread-owner",{cwd:repo});
    const service=new CheckpointService({state,env});const checkpoint=await service.create({cwd:repo,threadId:"thread-owner"});
    await assert.rejects(()=>service.restore(checkpoint.id,{threadId:"thread-other"}),/thread that created/i);
    await assert.rejects(()=>service.restore(checkpoint.id,{threadId:"thread-owner"}),{message:NOT_OWN_WORKTREE});
  }finally{await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// Each refusal names its own reason, and a refused restore leaves the files as the turn left them. A thread that was deleted, or
// whose folder is gone, works nowhere any more and does not hold a restore back.
test("a refused file restore says why: the thread moved, another thread works in a folder holding the worktree, or the worktree was cleaned up",async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-checkpoint-refusals-"));
  const home=join(root,"home"),repo=join(root,"repo"),worktree=join(root,"worktree"),elsewhere=join(root,"elsewhere");
  try{
    await mkdir(repo,{recursive:true});await mkdir(elsewhere,{recursive:true});
    await git(repo,["init"]);await git(repo,["config","user.email","trebell@example.test"]);await git(repo,["config","user.name","Trebell Test"]);
    await git(repo,["checkout","-b","main"]);await writeFile(join(repo,"file.txt"),"base\n");await git(repo,["add","."]);await git(repo,["commit","-m","Base"]);
    await git(repo,["branch","feature"]);await git(repo,["worktree","add",worktree,"feature"]);
    const env={...process.env,TREBELL_HOME:home},state=new TrebellStateStore(env);
    const kept={root:repo,branch:"feature",baseBranch:"main",submodules:"none",createdAt:Date.now()};
    state.touchProject(worktree,{managedWorktree:kept});state.updateThreadMeta("thread-owner",{cwd:worktree});
    const service=new CheckpointService({state,env});
    await writeFile(join(worktree,"file.txt"),"checkpoint\n");
    const checkpoint=await service.create({cwd:worktree,threadId:"thread-owner"});
    await writeFile(join(worktree,"file.txt"),"turn work\n");
    const refused=async message=>{
      await assert.rejects(()=>service.restore(checkpoint.id,{threadId:"thread-owner"}),{message});
      assert.equal(await readFile(join(worktree,"file.txt"),"utf8"),"turn work\n","a refused restore leaves the files as they are");
    };
    state.updateThreadMeta("thread-owner",{cwd:elsewhere});await refused(THREAD_MOVED);
    state.updateThreadMeta("thread-owner",{cwd:worktree});
    state.updateThreadMeta("thread-around",{cwd:root});await refused(FOLDER_SHARED);
    state.updateThreadMeta("thread-around",{deletedAt:Date.now()});
    state.updateThreadMeta("thread-gone",{cwd:join(await realpath(worktree),"removed-folder")});
    state.touchProject(worktree,{managedWorktree:{...kept,cleanedAt:Date.now()}});await refused(NOT_OWN_WORKTREE);
    state.touchProject(worktree,{managedWorktree:kept});
    await service.restore(checkpoint.id,{threadId:"thread-owner"});
    assert.equal(await readFile(join(worktree,"file.txt"),"utf8"),"checkpoint\n","a deleted thread and one whose folder is gone do not hold the restore back");
  }finally{await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// Over an environment the same reasons, told apart by the environment too: a thread, a kept worktree or another thread counts only
// on the checkpoint's own environment. Nothing runs there before the checks pass, and once they do, the restore runs in the folder
// as the checks wrote it.
test("over an environment a refused file restore says why before any command runs, and only threads and worktrees on that environment count",async()=>{
  const checkpoint={id:"remote-reasons",threadId:"thread-remote",root:"/srv/repo/",commit:"commit123",environmentId:"ssh-1"};
  const kept={path:"/srv/repo",environmentId:"ssh-1",managedWorktree:{root:"/srv/main",createdAt:1,cleanedAt:null}};
  const owner={cwd:"/srv/repo",environmentId:"ssh-1"};
  const restoreWith=async({threads,projects=[kept]})=>{
    const calls=[],state={checkpoints:()=>[checkpoint],threadMeta:id=>threads[id],projects:()=>projects,listThreadMeta:()=>threads};
    const environments={get:id=>({id,type:"ssh"}),executeArgv:async(_id,request)=>{calls.push(request);throw new Error("the restore went on to its first remote command")}};
    const error=await new CheckpointService({state,environments}).restore(checkpoint.id,{threadId:"thread-remote"}).then(()=>null,failure=>failure);
    return {message:error?.message,folder:calls[0]?.cwd??null};
  };
  assert.deepEqual(await restoreWith({threads:{"thread-remote":{cwd:"/srv/repo",environmentId:"ssh-2"}}}),{message:THREAD_MOVED,folder:null});
  assert.deepEqual(await restoreWith({threads:{"thread-remote":{cwd:"/srv/other",environmentId:"ssh-1"}}}),{message:THREAD_MOVED,folder:null});
  assert.deepEqual(await restoreWith({threads:{"thread-remote":owner},projects:[{...kept,environmentId:"ssh-2"}]}),{message:NOT_OWN_WORKTREE,folder:null});
  assert.deepEqual(await restoreWith({threads:{"thread-remote":owner},projects:[{...kept,managedWorktree:{...kept.managedWorktree,cleanedAt:2}}]}),{message:NOT_OWN_WORKTREE,folder:null});
  assert.deepEqual(await restoreWith({threads:{"thread-remote":owner,"thread-around":{cwd:"/srv",environmentId:"ssh-1"}}}),{message:FOLDER_SHARED,folder:null});
  assert.deepEqual(await restoreWith({threads:{"thread-remote":owner,"thread-inside":{cwd:"/srv/repo/packages/a",environmentId:"ssh-1"}}}),{message:FOLDER_SHARED,folder:null});
  assert.deepEqual(await restoreWith({threads:{"thread-remote":{cwd:"\\srv\\repo\\",environmentId:"ssh-1"},"thread-elsewhere":{cwd:"/srv/repo",environmentId:"ssh-2"},"thread-next-door":{cwd:"/srv/repo2",environmentId:"ssh-1"}}}),{message:"the restore went on to its first remote command",folder:"/srv/repo"});
});

// A managed worktree owned by one thread, its checkpoint, and then work done after it: a tracked file changed, one deleted, one
// staged, and an untracked file added. snapshot() reads what a person would check: each file's bytes, git status and the staged diff.
async function rewindWorktree(prefix){
  const root=await mkdtemp(join(tmpdir(),prefix));
  const home=join(root,"home"),repo=join(root,"repo"),worktree=join(root,"worktree");
  await mkdir(repo,{recursive:true});
  await git(repo,["init"]);await git(repo,["config","user.email","trebell@example.test"]);await git(repo,["config","user.name","Trebell Test"]);
  await git(repo,["checkout","-b","main"]);
  for(const [name,text] of [["kept.txt","base\n"],["edited.txt","base\n"],["deleted.txt","base\n"],["staged.txt","base\n"]])await writeFile(join(repo,name),text);
  await git(repo,["add","."]);await git(repo,["commit","-m","Base"]);
  await git(repo,["branch","feature"]);await git(repo,["worktree","add",worktree,"feature"]);
  const env={...process.env,TREBELL_HOME:home};const state=new TrebellStateStore(env);
  state.touchProject(worktree,{managedWorktree:{root:repo,branch:"feature",baseBranch:"main",submodules:"none",createdAt:Date.now()}});
  state.updateThreadMeta("thread-owner",{cwd:worktree,archived:false});
  await writeFile(join(worktree,"edited.txt"),"checkpoint\n");
  const checkpointState={state,env,worktree,root};
  checkpointState.later=async()=>{
    await writeFile(join(worktree,"edited.txt"),"later work\n");await rm(join(worktree,"deleted.txt"));
    await writeFile(join(worktree,"staged.txt"),"staged work\n");await git(worktree,["add","staged.txt"]);
    await writeFile(join(worktree,"untracked.txt"),"new file\n");
  };
  checkpointState.snapshot=async()=>{
    const files={};
    for(const name of ["kept.txt","edited.txt","deleted.txt","staged.txt","untracked.txt"])files[name]=await readFile(join(worktree,name),"utf8").catch(()=>null);
    const status=(await git(worktree,["status","--porcelain=v1","--untracked-files=all"])).stdout;
    const staged=(await git(worktree,["diff","--cached","--name-status"])).stdout;
    return {files,status,staged};
  };
  return checkpointState;
}

// A restore that fails part-way (git restore wrote some files and then stopped, as on a file another program holds open) puts every
// file back as it was before the attempt, untracked and staged ones too, and says so.
test("a file restore that fails part-way puts every file back as it was before the attempt",async()=>{
  const fixture=await rewindWorktree("trebell-checkpoint-partial-");
  try{
    const plain=new CheckpointService({state:fixture.state,env:fixture.env});
    const checkpoint=await plain.create({cwd:fixture.worktree,threadId:"thread-owner",label:"Before change"});
    await fixture.later();const before=await fixture.snapshot();
    let failed=false;
    const gitFn=async(cwd,args,options)=>{
      const result=await git(cwd,args,options);
      if(!failed&&gitCommand(args)==="restore"&&args.includes(checkpoint.commit)){failed=true;throw new Error("error: unable to unlink old 'edited.txt': Permission denied")}
      return result;
    };
    const service=new CheckpointService({state:fixture.state,env:fixture.env,gitFn});
    const error=await service.restore(checkpoint.id,{threadId:"thread-owner"}).then(()=>null,caught=>caught);
    assert.equal(failed,true,"the restore wrote the files before it failed");
    assert.deepEqual(await fixture.snapshot(),before,"the files, git status and the staged changes are as they were");
    assert.match(String(error?.message),/unable to unlink old 'edited\.txt'/);assert.equal(error.filesPutBack,true,"the failure says the files were put back");
  }finally{await rm(fixture.root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// Edit from here restores the files and then rewinds the conversation. A rewind the harness refuses takes the restore back
// (undoRestore): every file is as it was before Edit from here, untracked and staged ones too, and the undo is used up.
test("a file restore taken back puts every file back as it was before it, and only once",async()=>{
  const fixture=await rewindWorktree("trebell-checkpoint-undo-");
  try{
    const service=new CheckpointService({state:fixture.state,env:fixture.env});
    const checkpoint=await service.create({cwd:fixture.worktree,threadId:"thread-owner",label:"Before change"});
    await fixture.later();const before=await fixture.snapshot();
    const restored=await service.restore(checkpoint.id,{threadId:"thread-owner"});
    assert.equal(restored.ok,true);assert.ok(restored.undoId,"the restore can be taken back");
    assert.equal(await readFile(join(fixture.worktree,"edited.txt"),"utf8"),"checkpoint\n");
    assert.equal(await readFile(join(fixture.worktree,"untracked.txt"),"utf8").catch(()=>null),null);
    await assert.rejects(()=>service.undoRestore(restored.undoId,{threadId:"thread-other"}),/no longer|thread/i);
    const undone=await service.undoRestore(restored.undoId,{threadId:"thread-owner"});
    assert.equal(undone.ok,true);
    assert.deepEqual(await fixture.snapshot(),before,"the files, git status and the staged changes are as they were");
    await assert.rejects(()=>service.undoRestore(restored.undoId,{threadId:"thread-owner"}),/no longer/i);
    assert.deepEqual(await fixture.snapshot(),before);
  }finally{await rm(fixture.root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// A restore taken back gives every file its own bytes back: the files it changed are kept as they are on disk, not through git's
// line-ending conversion. core.autocrlf=input (a common global setting) stored a CRLF file with LF endings and wrote it back with
// LF; autocrlf=true (Git for Windows' default) wrote an LF file back with CRLF.
async function lineEndingWorktree(autocrlf){
  const root=await mkdtemp(join(tmpdir(),"trebell-checkpoint-eol-"));
  const home=join(root,"home"),repo=join(root,"repo"),worktree=join(root,"worktree");
  await mkdir(repo,{recursive:true});
  await git(repo,["init"]);await git(repo,["config","user.email","trebell@example.test"]);await git(repo,["config","user.name","Trebell Test"]);
  await git(repo,["config","core.autocrlf",autocrlf]);
  await git(repo,["checkout","-b","main"]);
  await writeFile(join(repo,"edited.txt"),"base\n");
  await git(repo,["add","."]);await git(repo,["commit","-m","Base"]);
  await git(repo,["branch","feature"]);await git(repo,["worktree","add",worktree,"feature"]);
  const env={...process.env,TREBELL_HOME:home};const state=new TrebellStateStore(env);
  state.touchProject(worktree,{managedWorktree:{root:repo,branch:"feature",baseBranch:"main",submodules:"none",createdAt:Date.now()}});
  state.updateThreadMeta("thread-owner",{cwd:worktree,archived:false});
  return {root,worktree,state,env};
}
for(const [autocrlf,eol] of [["input","\r\n"],["true","\n"]]){
  test(`a file restore taken back gives each file its own bytes back (core.autocrlf=${autocrlf}, a file written with ${JSON.stringify(eol)})`,async()=>{
    const fixture=await lineEndingWorktree(autocrlf);
    try{
      const service=new CheckpointService({state:fixture.state,env:fixture.env});
      const checkpoint=await service.create({cwd:fixture.worktree,threadId:"thread-owner",label:"Before change"});
      // Work after the checkpoint, in the line endings the person's editor or tool wrote.
      await writeFile(join(fixture.worktree,"edited.txt"),`later work${eol}second line${eol}`);
      await writeFile(join(fixture.worktree,"notes.txt"),`new notes${eol}more${eol}`);
      const bytes=async()=>({edited:await readFile(join(fixture.worktree,"edited.txt"),"latin1").catch(()=>null),notes:await readFile(join(fixture.worktree,"notes.txt"),"latin1").catch(()=>null)});
      const before=await bytes();
      const restored=await service.restore(checkpoint.id,{threadId:"thread-owner"});
      assert.ok(restored.undoId);
      assert.equal((await bytes()).notes,null,"the restore removed the file the checkpoint lacks");
      await service.undoRestore(restored.undoId,{threadId:"thread-owner"});
      const after=await bytes();
      console.log("before:",JSON.stringify(before),"after:",JSON.stringify(after));
      assert.deepEqual(after,before,"every file is put back byte for byte");
    }finally{await rm(fixture.root,{recursive:true,force:true,maxRetries:8,retryDelay:100})}
  });
}

// A restore that stops on a file another program holds (it may be read, not deleted or replaced, as a program that uses a file holds
// it on Windows) puts every other file and the staged state back, and counts the held file, which never changed, as put back.
function holdOpen(path){
  return new Promise((resolve,reject)=>{
    const script=`$f=[System.IO.File]::Open('${path.replace(/'/g,"''")}',[System.IO.FileMode]::Open,[System.IO.FileAccess]::Read,[System.IO.FileShare]::Read);[Console]::Out.WriteLine('held');[Console]::Out.Flush();[void][Console]::In.ReadLine();$f.Close()`;
    const child=spawn("powershell.exe",["-NoProfile","-NonInteractive","-Command",script],{windowsHide:true,stdio:["pipe","pipe","pipe"]});
    let held=false;
    child.stdout.on("data",chunk=>{if(!held&&String(chunk).includes("held")){held=true;resolve({release:()=>new Promise(done=>{if(child.exitCode!=null)return done();child.once("exit",done);child.stdin.end("\n")})})}});
    child.once("error",reject);child.once("exit",code=>{if(!held)reject(new Error("the holder exited "+code))});
  });
}
test("a file restore that stops on a file another program holds puts every file and the staged state back",{skip:process.platform!=="win32"&&"Windows file sharing only",timeout:180_000},async()=>{
  const fixture=await rewindWorktree("trebell-checkpoint-held-");
  let holder=null;
  try{
    const service=new CheckpointService({state:fixture.state,env:fixture.env});
    const checkpoint=await service.create({cwd:fixture.worktree,threadId:"thread-owner",label:"Before change"});
    await fixture.later();const before=await fixture.snapshot();
    holder=await holdOpen(join(fixture.worktree,"edited.txt"));
    const error=await service.restore(checkpoint.id,{threadId:"thread-owner"}).then(()=>null,caught=>caught);
    await holder.release();holder=null;
    const after=await fixture.snapshot();
    console.log("error:",error?.message,"filesPutBack:",error?.filesPutBack,"after:",JSON.stringify(after));
    assert.ok(error,"the restore stopped on the held file");
    assert.deepEqual(after,before,"the files, git status and the staged changes are as they were");
    assert.equal(error.filesPutBack,true,"the failure says the files were put back");
  }finally{if(holder)await holder.release();await rm(fixture.root,{recursive:true,force:true,maxRetries:8,retryDelay:100})}
});

// Taking a restore back that cannot write a file another program holds says so and stays kept; taken back again once the file is free,
// it puts that file back too, and names no file as changed since the restore (the ones the first try put back are as they were).
test("a file restore taken back while a file is held can be taken back again once it is free",{skip:process.platform!=="win32"&&"Windows file sharing only",timeout:180_000},async()=>{
  const fixture=await rewindWorktree("trebell-checkpoint-undo-held-");
  let holder=null;
  try{
    const service=new CheckpointService({state:fixture.state,env:fixture.env});
    const checkpoint=await service.create({cwd:fixture.worktree,threadId:"thread-owner",label:"Before change"});
    await fixture.later();const before=await fixture.snapshot();
    const restored=await service.restore(checkpoint.id,{threadId:"thread-owner"});
    holder=await holdOpen(join(fixture.worktree,"edited.txt"));
    await assert.rejects(()=>service.undoRestore(restored.undoId,{threadId:"thread-owner"}),/Could not put every file back as it was: edited\.txt/);
    await holder.release();holder=null;
    const undone=await service.undoRestore(restored.undoId,{threadId:"thread-owner"});
    console.log("undo again:",JSON.stringify(undone));
    assert.deepEqual(undone,{ok:true},"no file is named as changed since the restore");
    assert.deepEqual(await fixture.snapshot(),before,"the files, git status and the staged changes are as they were");
  }finally{if(holder)await holder.release();await rm(fixture.root,{recursive:true,force:true,maxRetries:8,retryDelay:100})}
});

// A turn that starts while the files go back (Codex starts a goal's next turn by itself) works on them meanwhile. The restore removes
// only the untracked files it kept, so the turn's new file stays, and taking the restore back puts back only what the restore changed
// that nobody changed since: the turn's edit to a file the restore wrote stays too.
test("a file restore and its undo leave what a turn writes meanwhile as the turn left it",async()=>{
  const fixture=await rewindWorktree("trebell-checkpoint-turn-work-");
  try{
    const plain=new CheckpointService({state:fixture.state,env:fixture.env});
    const checkpoint=await plain.create({cwd:fixture.worktree,threadId:"thread-owner",label:"Before change"});
    await fixture.later();const before=await fixture.snapshot();
    const output=join(fixture.worktree,"turn-output.txt");
    // The turn writes a file of its own as git restore finishes, before the restore's clean-up.
    const gitFn=async(cwd,args,options)=>{const result=await git(cwd,args,options);if(gitCommand(args)==="restore"&&args.includes(checkpoint.commit))await writeFile(output,"written by the turn\n");return result};
    const service=new CheckpointService({state:fixture.state,env:fixture.env,gitFn});
    const restored=await service.restore(checkpoint.id,{threadId:"thread-owner"});
    assert.equal(await readFile(join(fixture.worktree,"untracked.txt"),"utf8").catch(()=>null),null,"the restore removed the untracked file it kept");
    assert.equal(await readFile(output,"utf8").catch(()=>null),"written by the turn\n","the turn's new file is still there after the restore");
    // The turn then changes a file the restore wrote.
    await writeFile(join(fixture.worktree,"staged.txt"),"the turn's edit\n");
    const undone=await service.undoRestore(restored.undoId,{threadId:"thread-owner"});
    const after=await fixture.snapshot();
    console.log("undo:",JSON.stringify(undone),"after:",JSON.stringify(after.files));
    assert.equal(await readFile(output,"utf8").catch(()=>null),"written by the turn\n","the turn's new file is still there after the undo");
    assert.equal(after.files["staged.txt"],"the turn's edit\n","the file the turn changed since the restore keeps its change");
    assert.deepEqual({...after.files,"staged.txt":before.files["staged.txt"]},before.files,"every other file is as it was before the restore");
    assert.deepEqual(undone.changedSince,["staged.txt"],"the undo names the file it left as the turn left it");
  }finally{await rm(fixture.root,{recursive:true,force:true,maxRetries:8,retryDelay:100})}
});

// ---- What Trebell keeps: the newest checkpoints, each while its thread is there. A checkpoint's ref keeps its files in the
// repository, untracked ones too, so the ref goes with a checkpoint Trebell no longer keeps, and only then.
const refsIn=async repo=>(await git(repo,["for-each-ref","--format=%(refname) %(objectname)","refs/trebell/checkpoints"])).stdout.split(/\r?\n/).filter(Boolean).sort();
async function keptRepository(prefix){
  const root=await mkdtemp(join(tmpdir(),prefix)),home=join(root,"home"),repo=join(root,"repo");
  await mkdir(repo,{recursive:true});
  await git(repo,["init"]);await git(repo,["config","user.email","trebell@example.test"]);await git(repo,["config","user.name","Trebell Test"]);
  await writeFile(join(repo,"tracked.txt"),"base\n");await git(repo,["add","."]);await git(repo,["commit","-m","Base"]);
  return {root,home,repo,env:{...process.env,TREBELL_HOME:home}};
}

// A state that keeps the newest two checkpoints, as Trebell keeps the newest CHECKPOINTS_KEPT.
function stateKeeping(count,extra={}){
  const kept=[];
  return {kept,state:{
    addCheckpoint:(item,dropped)=>{const stored={...item,createdAt:Date.now()};kept.unshift(stored);const past=kept.splice(count);if(dropped)dropped.push(...past);return structuredClone(stored)},
    checkpoints:()=>structuredClone(kept),updateCheckpoint:()=>null,projects:()=>[],...extra,
  }};
}

test("a checkpoint past the ones Trebell keeps has its ref deleted, and a kept one or one moved since never does",async()=>{
  const fixture=await keptRepository("trebell-checkpoint-kept-");
  try{
    const {kept,state}=stateKeeping(2),service=new CheckpointService({state,env:fixture.env});
    const made=[];
    for(const text of ["one","two","three"]){await writeFile(join(fixture.repo,"untracked.txt"),text+"\n");made.push(await service.create({cwd:fixture.repo,threadId:"thread-kept"}))}
    await service.refsForgotten();
    assert.deepEqual(kept.map(item=>item.id),[made[2].id,made[1].id]);
    assert.deepEqual(await refsIn(fixture.repo),[made[1],made[2]].map(item=>item.ref+" "+item.commit).sort(),"only the kept checkpoints keep refs");
    // A ref pointed elsewhere since (by hand, or another program) is not the checkpoint's any more, and stays.
    await git(fixture.repo,["update-ref",made[1].ref,"HEAD"]);const head=(await git(fixture.repo,["rev-parse","HEAD"])).stdout.trim();
    made.push(await service.create({cwd:fixture.repo,threadId:"thread-kept"}));await service.refsForgotten();
    assert.deepEqual(await refsIn(fixture.repo),[made[1].ref+" "+head,made[2].ref+" "+made[2].commit,made[3].ref+" "+made[3].commit].sort());
    // With its ref gone, nothing holds the first checkpoint's files: git's own gc may free them.
    assert.equal((await git(fixture.repo,["for-each-ref","--contains",made[0].commit])).stdout,"");
  }finally{await rm(fixture.root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

test("a deleted thread's checkpoints leave what Trebell keeps with their refs, and another thread's stay",async()=>{
  const fixture=await keptRepository("trebell-checkpoint-thread-gone-");
  try{
    const state=new TrebellStateStore(fixture.env),service=new CheckpointService({state,env:fixture.env});
    const gone=[await service.create({cwd:fixture.repo,threadId:"thread-gone"}),await service.create({cwd:fixture.repo,threadId:"thread-gone"})];
    const stays=await service.create({cwd:fixture.repo,threadId:"thread-stays"});
    await service.forgetThread("thread-gone");
    assert.deepEqual(state.checkpoints("thread-gone"),[]);assert.deepEqual(state.checkpoints().map(item=>item.id),[stays.id]);
    assert.deepEqual(await refsIn(fixture.repo),[stays.ref+" "+stays.commit],"only the remaining thread's ref is left");
    await assert.rejects(()=>service.restore(gone[0].id,{threadId:"thread-gone"}),/Checkpoint not found/);
    state.close();
  }finally{await rm(fixture.root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// A thread's managed worktree may be gone by the time its checkpoints go (a cleanup removed it): its refs are deleted through the
// repository the worktree was made from, which holds the same refs.
test("a checkpoint whose worktree is gone has its ref deleted through the repository the worktree was made from",async()=>{
  const fixture=await keptRepository("trebell-checkpoint-tree-gone-"),worktree=join(fixture.root,"worktree");
  try{
    await git(fixture.repo,["branch","feature"]);await git(fixture.repo,["worktree","add",worktree,"feature"]);
    const state=new TrebellStateStore(fixture.env);
    state.touchProject(worktree,{managedWorktree:{root:fixture.repo,branch:"feature",baseBranch:"main",submodules:"none",createdAt:Date.now()}});
    const service=new CheckpointService({state,env:fixture.env});
    const checkpoint=await service.create({cwd:worktree,threadId:"thread-tree"});
    assert.deepEqual(await refsIn(fixture.repo),[checkpoint.ref+" "+checkpoint.commit]);
    await git(fixture.repo,["worktree","remove","--force",worktree]);
    await service.forgetThread("thread-tree");
    assert.deepEqual(await refsIn(fixture.repo),[]);
    state.close();
  }finally{await rm(fixture.root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// Trebell's own store keeps the newest CHECKPOINTS_KEPT and names each one it takes out, so its ref can go too.
test("the state store names each checkpoint it takes out past the ones it keeps, and a deleted thread's",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-checkpoint-store-kept-"));
  try{
    const state=new TrebellStateStore({...process.env,TREBELL_HOME:home}),dropped=[];
    for(let index=0;index<CHECKPOINTS_KEPT;index++)state.addCheckpoint({id:"kept-"+index,threadId:index%2?"thread-a":"thread-b",root:"/repo",commit:"c"+index,ref:"refs/trebell/checkpoints/kept-"+index,createdAt:1000+index},dropped);
    assert.deepEqual(dropped,[],"none is taken out while there are no more than it keeps");
    state.addCheckpoint({id:"newest",threadId:"thread-a",root:"/repo",commit:"cn",ref:"refs/trebell/checkpoints/newest",createdAt:5000},dropped);
    assert.deepEqual(dropped.map(item=>item.id),["kept-0"],"the oldest goes, and is named");
    assert.equal(state.checkpoints().length,CHECKPOINTS_KEPT);
    const removed=state.removeThreadCheckpoints("thread-a");
    assert.equal(removed.length,CHECKPOINTS_KEPT/2+1);assert.ok(removed.every(item=>item.threadId==="thread-a"));
    assert.deepEqual(state.checkpoints("thread-a"),[]);assert.equal(state.checkpoints("thread-b").length,CHECKPOINTS_KEPT/2-1);
    state.close();
  }finally{await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// ---- What a capture reads. A clean filter that notes each .txt file git reads into an index (add -A runs it for every file it hashes,
// so for one whose stat data does not match its entry) shows which files a capture read; git may read one twice (to compare it with
// its entry, then to add it), so each is named once. settle() waits past the second git's last index was written in, so no entry is
// racily clean (one git compares by content).
const settle=()=>new Promise(resolve=>setTimeout(resolve,1200));
async function readingRepository(prefix){
  const root=await mkdtemp(join(tmpdir(),prefix)),home=join(root,"home"),repo=join(root,"repo"),log=join(root,"reads.log"),script=join(root,"note.sh");
  await mkdir(repo,{recursive:true});
  await writeFile(script,`echo "$1" >> '${log.replace(/\\/g,"/")}'\nexec cat\n`);
  const repoGit=args=>git(repo,args);
  await repoGit(["init"]);await repoGit(["config","user.email","trebell@example.test"]);await repoGit(["config","user.name","Trebell Test"]);
  await repoGit(["config","filter.note.clean",`sh '${script.replace(/\\/g,"/")}' %f`]);await writeFile(join(repo,".gitattributes"),"*.txt filter=note\n");
  const env={...process.env,TREBELL_HOME:home},state={addCheckpoint:item=>({...item,createdAt:Date.now()}),checkpoints:()=>[],updateCheckpoint:()=>null,projects:()=>[]};
  // Each file git reads here starts the filter's shell, so a capture takes many times what it takes without the filter, the more so
  // under load at idle priority: the capture's time limit, which these tests do not look at, is set past what they reach.
  return {root,repo,git:repoGit,service:new CheckpointService({state,env,captureLimitMs:300_000}),
    reads:async()=>[...new Set((await readFile(log,"utf8").catch(()=>"")).split(/\r?\n/).filter(Boolean))].sort(),
    forget:()=>rm(log,{force:true}),
    show:async(commit,name)=>(await repoGit(["show",commit+":"+name])).stdout};
}

// An index with an entry flagged assume-unchanged or skip-worktree (outside a sparse checkout) does not seed the capture: the capture
// reads HEAD afresh, as the checkpoint's tree must equal a fresh read of HEAD and add -A (perf-budget-processes B8), so it reads every
// file, and the flagged files' changes are in the checkpoint.
test("a repository index with flagged entries is read afresh from HEAD, and the flagged files' changes are in the checkpoint",async()=>{
  const r=await readingRepository("trebell-checkpoint-flagged-");
  try{
    for(let index=0;index<12;index++)await writeFile(join(r.repo,`file-${index}.txt`),"base "+index+"\n");
    await r.git(["add","."]);await r.git(["commit","-m","Base"]);
    await settle();await r.git(["status","--porcelain"]);
    await r.git(["update-index","--assume-unchanged","file-0.txt"]);await r.git(["update-index","--skip-worktree","file-1.txt"]);
    await writeFile(join(r.repo,"file-0.txt"),"flagged assume-unchanged, and changed\n");await writeFile(join(r.repo,"file-1.txt"),"flagged skip-worktree, and changed\n");
    await r.forget();
    const checkpoint=await r.service.create({cwd:r.repo,threadId:"thread-flagged"});
    assert.deepEqual(await r.reads(),Array.from({length:12},(_,index)=>`file-${index}.txt`).sort(),"every file is read, as a fresh read of HEAD reads them");
    assert.equal(await r.show(checkpoint.commit,"file-0.txt"),"flagged assume-unchanged, and changed\n");
    assert.equal(await r.show(checkpoint.commit,"file-1.txt"),"flagged skip-worktree, and changed\n");
    assert.equal(await r.show(checkpoint.commit,"file-7.txt"),"base 7\n");
    assert.equal((await r.git(["ls-files","-v","file-0.txt","file-1.txt"])).stdout,"h file-0.txt\nS file-1.txt\n","the repository's own index keeps its flags");
  }finally{await rm(r.root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// A sparse checkout's skip-worktree entries are the files it leaves out: they keep their flag, the capture keeps them as HEAD has them,
// and only the files that changed in the checkout are read.
test("a sparse checkout's capture keeps the files it leaves out as HEAD has them and reads only what changed",async()=>{
  const r=await readingRepository("trebell-checkpoint-sparse-");
  try{
    for(const folder of ["in","out"]){await mkdir(join(r.repo,folder));for(let index=0;index<6;index++)await writeFile(join(r.repo,folder,`file-${index}.txt`),folder+" "+index+"\n")}
    await r.git(["add","."]);await r.git(["commit","-m","Base"]);await r.git(["sparse-checkout","set","in"]);
    await settle();await r.git(["status","--porcelain"]);
    await writeFile(join(r.repo,"in","file-2.txt"),"changed in the checkout\n");
    await r.forget();
    const checkpoint=await r.service.create({cwd:r.repo,threadId:"thread-sparse"});
    assert.deepEqual(await r.reads(),["in/file-2.txt"]);
    assert.equal(await r.show(checkpoint.commit,"in/file-2.txt"),"changed in the checkout\n");
    assert.equal(await r.show(checkpoint.commit,"out/file-4.txt"),"out 4\n","a file the checkout leaves out is kept as HEAD has it");
  }finally{await rm(r.root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// Untracked files were hashed on every capture: the index a capture starts from (the repository's own, reset to HEAD) has none. The
// last capture's index keeps them with their stat data, so the next capture reads only those that changed. One ignored since, or gone,
// is not in the next checkpoint.
test("a capture reads only the untracked files that changed since the repository's last capture",async()=>{
  const r=await readingRepository("trebell-checkpoint-untracked-");
  try{
    await writeFile(join(r.repo,"tracked.txt"),"base\n");await r.git(["add","."]);await r.git(["commit","-m","Base"]);
    const untracked=Array.from({length:8},(_,index)=>`untracked-${index}.txt`);
    for(const name of untracked)await writeFile(join(r.repo,name),"untracked "+name+"\n");
    await settle();await r.git(["status","--porcelain"]);await r.forget();
    const first=await r.service.create({cwd:r.repo,threadId:"thread-untracked"});
    assert.deepEqual(await r.reads(),[...untracked].sort(),"the first capture reads each untracked file");
    await settle();await r.forget();
    await writeFile(join(r.repo,"untracked-3.txt"),"changed since the first capture\n");
    const second=await r.service.create({cwd:r.repo,threadId:"thread-untracked"});
    assert.deepEqual(await r.reads(),["untracked-3.txt"],"the second reads only the one that changed");
    assert.equal(await r.show(second.commit,"untracked-3.txt"),"changed since the first capture\n");
    assert.equal(await r.show(second.commit,"untracked-6.txt"),"untracked untracked-6.txt\n");
    assert.equal(await r.show(first.commit,"untracked-3.txt"),"untracked untracked-3.txt\n");
    await writeFile(join(r.repo,".gitignore"),"untracked-5.txt\n");await rm(join(r.repo,"untracked-6.txt"));
    const third=await r.service.create({cwd:r.repo,threadId:"thread-untracked"});
    const names=(await r.git(["ls-tree","-r","--name-only",third.commit])).stdout.split(/\r?\n/).filter(Boolean);
    assert.equal(names.includes("untracked-5.txt"),false,"a file ignored since is not kept");
    assert.equal(names.includes("untracked-6.txt"),false,"nor one gone since");
    assert.ok(names.includes("untracked-3.txt")&&names.includes(".gitignore"));
  }finally{await rm(r.root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// Untracked files are mostly newer than the repository's own index, which git writes only when the person's own git does. Judged by
// that index's time, every one of them was read again on every capture (here through a clean filter, as a repository whose capture
// takes longer than its limit reads them), so such a repository never got its checkpoint. A carried entry is judged by its own
// capture's clock, and the next capture reads none of them.
test("untracked files newer than the repository's own index are not read again by the next capture",async()=>{
  const r=await readingRepository("trebell-checkpoint-newer-untracked-");
  try{
    // The tracked file is a second older than the repository's index, so no capture reads it for being as new as that index.
    await writeFile(join(r.repo,"tracked.txt"),"base\n");await settle();await r.git(["add","."]);await r.git(["commit","-m","Base"]);
    await settle();
    const untracked=Array.from({length:6},(_,index)=>`newer-${index}.txt`);
    for(const name of untracked)await writeFile(join(r.repo,name),"untracked "+name+"\n");
    await settle();await r.forget();
    await r.service.create({cwd:r.repo,threadId:"thread-newer"});
    assert.deepEqual(await r.reads(),[...untracked].sort(),"the first capture reads each untracked file");
    const dir=join(r.root,"home","checkpoints");
    for(const waiting=Date.now();!(await readdir(dir)).some(name=>/^last-[0-9a-f]+\.index$/.test(name));await new Promise(resolve=>setTimeout(resolve,100)))if(Date.now()-waiting>30_000)assert.fail("nothing was kept");
    await settle();await r.forget();
    const second=await r.service.create({cwd:r.repo,threadId:"thread-newer"});
    assert.deepEqual(await r.reads(),[],"the next capture reads none of them again");
    assert.equal(await r.show(second.commit,"newer-4.txt"),"untracked newer-4.txt\n");
  }finally{await rm(r.root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// The objects the last capture's untracked files name can be gone (git prunes what no checkpoint holds any more): the capture then
// starts again without them, and the checkpoint still has every file.
test("a capture whose last untracked files' objects are gone starts again without them",async()=>{
  const r=await readingRepository("trebell-checkpoint-untracked-gone-");
  try{
    await writeFile(join(r.repo,"tracked.txt"),"base\n");await r.git(["add","."]);await r.git(["commit","-m","Base"]);
    await writeFile(join(r.repo,"notes.txt"),"untracked notes\n");await writeFile(join(r.repo,"draft.txt"),"untracked draft\n");
    await settle();
    const first=await r.service.create({cwd:r.repo,threadId:"thread-gone-objects"});
    await r.git(["update-ref","-d",first.ref]);await r.git(["prune","--expire=now"]);
    const notes=(await r.git(["hash-object","notes.txt"])).stdout.trim();
    await assert.rejects(()=>r.git(["cat-file","-e",notes]),"the untracked file's object is gone");
    const second=await r.service.create({cwd:r.repo,threadId:"thread-gone-objects"});
    assert.equal(await r.show(second.commit,"notes.txt"),"untracked notes\n");assert.equal(await r.show(second.commit,"draft.txt"),"untracked draft\n");
  }finally{await rm(r.root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// A file written again in the same tick of the worktree's clock as the last capture read it, at the same size, has the stat data the
// entry kept for it has: only git's racy check (an entry as new as its index file is compared by content) finds the change, and that
// check was made against the clock of Trebell's home, where the index file is. A worktree on a network share or a WSL path whose clock
// lags Trebell's then had the change missed: here the worktree's clock is most of a year behind, on a file system that keeps whole
// seconds, so the file and the capture that read it both have 10:00:05. The check is made against the worktree's own clock now.
test("an untracked file written again in the tick the last capture read it is captured again, on a worktree whose clock lags Trebell's",async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-checkpoint-clock-")),home=join(root,"home"),repo=join(root,"repo"),notes=join(root,"repo","notes.txt");
  try{
    await mkdir(repo,{recursive:true});
    await git(repo,["init"]);await git(repo,["config","user.email","trebell@example.test"]);await git(repo,["config","user.name","Trebell Test"]);
    await writeFile(join(repo,"tracked.txt"),"base\n");await git(repo,["add","."]);await git(repo,["commit","-m","Base"]);
    const tick=new Date("2026-01-05T10:00:05Z");let clock=tick.getTime();
    await writeFile(notes,"AAAA first version of the notes\n");await utimes(notes,tick,tick);
    const state={addCheckpoint:item=>({...item,createdAt:Date.now()}),checkpoints:()=>[],updateCheckpoint:()=>null};
    const service=new CheckpointService({state,env:{...process.env,TREBELL_HOME:home},captureLimitMs:300_000,folderTimeFn:async()=>clock});
    const first=await service.create({cwd:repo,threadId:"thread-clock"});
    assert.equal((await git(repo,["show",first.commit+":notes.txt"])).stdout,"AAAA first version of the notes\n");
    // Written again in that second, at the same size: the file system gives it the same time.
    await writeFile(notes,"BBBB other version of the notes\n");await utimes(notes,tick,tick);clock+=60_000;
    const second=await service.create({cwd:repo,threadId:"thread-clock"});
    assert.equal((await git(repo,["show",second.commit+":notes.txt"])).stdout,"BBBB other version of the notes\n");
    await service.close();
  }finally{await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// What a repository's last capture keeps for the next is its untracked entries only, with the time on the worktree's clock its add -A
// read them after: it kept its whole index, tens of megabytes in a large repository, for each of 32 repositories. The time is read from a
// file made and removed in the repository's own git folder, so nothing of it stays there.
// What a capture keeps for the repository's next is kept after its answer, so the turn does not wait for it (it reads the whole index
// and finds the untracked entries in it), and the next capture of that repository waits for it instead, to start from it.
test("a capture keeps what it read for the next after its answer, and the next capture of the repository waits for that",async()=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-checkpoint-keep-after-"));
  try{
    const calls=[];let release=null;
    const gitFn=async(_cwd,args)=>{
      const command=gitCommand(args);calls.push(command);
      if(command==="rev-parse")return {ok:true,stdout:"/repo\n.git/index\nhead42\n",stderr:""};
      if(command==="write-tree")return {ok:true,stdout:"tree42\n",stderr:""};
      if(command==="commit-tree")return {ok:true,stdout:"commit42\n",stderr:""};
      return {ok:true,stdout:"",stderr:""};
    };
    const state={addCheckpoint:item=>({...item,createdAt:1}),checkpoints:()=>[],updateCheckpoint:()=>null};
    // The keeping: done once the test lets it.
    const keepLastFn=()=>new Promise(resolve=>{release=resolve});
    const service=new CheckpointService({state,env:{...process.env,TREBELL_HOME:home},gitFn,captureLimitMs:10_000,folderTimeFn:async()=>Date.now(),keepLastFn});
    const first=await service.create({cwd:"/repo",threadId:"thread-keep"});
    assert.equal(first.supported,true,"the checkpoint is answered while what it keeps is still being kept");assert.ok(release,"the keeping had begun");
    const reads=()=>calls.filter(command=>command==="read-tree").length,second=service.create({cwd:"/repo",threadId:"thread-keep"});
    await new Promise(resolve=>setTimeout(resolve,300));
    assert.equal(reads(),1,"the next capture waits for it");
    release();
    assert.equal((await second).supported,true);assert.equal(reads(),2);
    release?.();await service.close();
  }finally{await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

test("a repository's last capture keeps only its untracked entries for the next, and leaves nothing in the git folder",async()=>{
  const r=await readingRepository("trebell-checkpoint-last-entries-");
  try{
    for(let index=0;index<12;index++)await writeFile(join(r.repo,`file-${index}.txt`),"base "+index+"\n");
    await r.git(["add","."]);await r.git(["commit","-m","Base"]);
    await writeFile(join(r.repo,"notes.txt"),"untracked notes\n");await mkdir(join(r.repo,"drafts"));await writeFile(join(r.repo,"drafts","one.txt"),"untracked draft\n");
    await settle();
    await r.service.create({cwd:r.repo,threadId:"thread-last-entries"});
    // They are kept after the capture's answer, so the turn does not wait for it.
    const dir=join(r.root,"home","checkpoints"),lastFiles=async()=>(await readdir(dir)).filter(name=>/^last-[0-9a-f]+\.index$/.test(name));
    for(const waiting=Date.now();!(await lastFiles()).length;await new Promise(resolve=>setTimeout(resolve,100)))if(Date.now()-waiting>30_000)assert.fail("nothing was kept");
    const kept=await lastFiles();
    assert.equal(kept.length,1);
    const file=await readFile(join(dir,kept[0]));
    assert.equal(file.readUInt32BE(8),2,"two entries, the untracked files'");
    assert.ok(file.includes("drafts/one.txt")&&file.includes("notes.txt")&&!file.includes("file-3.txt"));
    assert.deepEqual((await readdir(join(r.repo,".git"))).filter(name=>name.startsWith("trebell-")),[],"no file is left in the git folder");
  }finally{await rm(r.root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// ---- What a restore does to the index. It set the index to the checkpoint's whole tree, so every file there, untracked ones too, was
// left staged. A checkpoint now records what was staged when it was taken, and a restore puts the index back to that: git status reads
// as it read then.
test("a restore leaves staged only what was staged when the checkpoint was taken, and says the index is as recorded",async()=>{
  const fixture=await rewindWorktree("trebell-checkpoint-staged-");
  try{
    // The person's own work before the turn: one file staged, one changed and not staged (edited.txt), one untracked.
    await writeFile(join(fixture.worktree,"staged.txt"),"staged by the person\n");await git(fixture.worktree,["add","staged.txt"]);
    await writeFile(join(fixture.worktree,"untracked.txt"),"the person's notes\n");
    const service=new CheckpointService({state:fixture.state,env:fixture.env}),atCheckpoint=await fixture.snapshot();
    const checkpoint=await service.create({cwd:fixture.worktree,threadId:"thread-owner",label:"Before change"});
    // The turn stages an edit of its own, changes the staged file again and removes the untracked one.
    await writeFile(join(fixture.worktree,"kept.txt"),"the turn's edit\n");await git(fixture.worktree,["add","kept.txt"]);
    await writeFile(join(fixture.worktree,"staged.txt"),"the turn's work\n");await rm(join(fixture.worktree,"untracked.txt"));
    const restored=await service.restore(checkpoint.id,{threadId:"thread-owner"});
    assert.equal(restored.index,"as recorded");
    assert.deepEqual(await fixture.snapshot(),atCheckpoint,"the files, git status and the staged changes are as they were at the checkpoint");
  }finally{await rm(fixture.root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// A checkpoint taken before Trebell recorded the index has none to put back: the restore writes the files and leaves the index as it
// found it, and says so.
test("a restore of a checkpoint with no recorded index leaves the index as it found it, and says so",async()=>{
  const fixture=await rewindWorktree("trebell-checkpoint-index-found-");
  try{
    const service=new CheckpointService({state:fixture.state,env:fixture.env});
    const checkpoint=await service.create({cwd:fixture.worktree,threadId:"thread-owner",label:"Before change"});
    fixture.state.updateCheckpoint(checkpoint.id,{index:null});
    await fixture.later();
    const index=(await git(fixture.worktree,["ls-files","-s"])).stdout;
    const restored=await service.restore(checkpoint.id,{threadId:"thread-owner"});
    assert.equal(restored.index,"as found");
    assert.equal((await git(fixture.worktree,["ls-files","-s"])).stdout,index,"the index holds what it held before the restore");
    assert.equal(await readFile(join(fixture.worktree,"edited.txt"),"utf8"),"checkpoint\n");
    assert.equal(await readFile(join(fixture.worktree,"staged.txt"),"utf8"),"base\n");
    assert.equal(await readFile(join(fixture.worktree,"untracked.txt"),"utf8").catch(()=>null),null);
  }finally{await rm(fixture.root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// git restore passes over a file flagged skip-worktree, so one the turn changed stayed changed; a file flagged assume-unchanged it
// writes, but the files kept before a restore left it out, so taking the restore back could not give the turn's work back. Both go
// back now, keep their flags, and come back with the undo.
test("a restore puts back files flagged skip-worktree or assume-unchanged, keeps their flags, and its undo gives the turn's work back",async()=>{
  const fixture=await rewindWorktree("trebell-checkpoint-flagged-restore-");
  try{
    await git(fixture.worktree,["update-index","--skip-worktree","kept.txt"]);await git(fixture.worktree,["update-index","--assume-unchanged","deleted.txt"]);
    const service=new CheckpointService({state:fixture.state,env:fixture.env});
    const checkpoint=await service.create({cwd:fixture.worktree,threadId:"thread-owner",label:"Before change"});
    await writeFile(join(fixture.worktree,"kept.txt"),"the turn's work\n");await writeFile(join(fixture.worktree,"deleted.txt"),"the turn's work\n");
    const before=await fixture.snapshot();
    const restored=await service.restore(checkpoint.id,{threadId:"thread-owner"});
    assert.equal(await readFile(join(fixture.worktree,"kept.txt"),"utf8"),"base\n","the skip-worktree file goes back");
    assert.equal(await readFile(join(fixture.worktree,"deleted.txt"),"utf8"),"base\n","the assume-unchanged file goes back");
    assert.equal((await git(fixture.worktree,["ls-files","-v","kept.txt","deleted.txt"])).stdout,"h deleted.txt\nS kept.txt\n","both keep their flags");
    await service.undoRestore(restored.undoId,{threadId:"thread-owner"});
    assert.deepEqual(await fixture.snapshot(),before,"the undo gives every file back as the turn left it");
  }finally{await rm(fixture.root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// A submodule's files were not in the checkpoint (its tree names only the submodule's commit), so a change in them neither was kept nor
// went back. The checkpoint now captures each checked-out submodule in its own repository, under the same ref, and a restore puts its
// files back; the undo gives the turn's work back, and the submodule's ref goes with the checkpoint.
test("a restore puts back the files of a submodule the checkpoint captured, and its undo gives the turn's work back",{timeout:240_000},async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-checkpoint-submodule-")),home=join(root,"home"),source=join(root,"library"),repo=join(root,"repo"),worktree=join(root,"worktree");
  try{
    await mkdir(source,{recursive:true});await git(source,["init"]);await git(source,["config","user.email","trebell@example.test"]);await git(source,["config","user.name","Trebell Test"]);
    await writeFile(join(source,"lib.txt"),"library\n");await git(source,["add","."]);await git(source,["commit","-m","library"]);
    await mkdir(repo,{recursive:true});await git(repo,["init"]);await git(repo,["config","user.email","trebell@example.test"]);await git(repo,["config","user.name","Trebell Test"]);
    await git(repo,["checkout","-b","main"]);await writeFile(join(repo,"top.txt"),"top\n");await git(repo,["add","."]);await git(repo,["commit","-m","top"]);
    await git(repo,["-c","protocol.file.allow=always","submodule","add",source,"vendor/library"]);await git(repo,["commit","-m","library"]);
    await git(repo,["branch","feature"]);await git(repo,["worktree","add",worktree,"feature"]);
    await git(worktree,["-c","protocol.file.allow=always","submodule","update","--init"]);
    const env={...process.env,TREBELL_HOME:home},state=new TrebellStateStore(env);
    state.touchProject(worktree,{managedWorktree:{root:repo,branch:"feature",baseBranch:"main",submodules:"top-level",createdAt:Date.now()}});
    state.updateThreadMeta("thread-owner",{cwd:worktree,archived:false});
    const library=join(worktree,"vendor","library"),files=async()=>({lib:await readFile(join(library,"lib.txt"),"utf8").catch(()=>null),notes:await readFile(join(library,"notes.txt"),"utf8").catch(()=>null),added:await readFile(join(library,"added.txt"),"utf8").catch(()=>null)});
    // The person's work in the submodule before the turn: a change to its file, and an untracked file.
    await writeFile(join(library,"lib.txt"),"the person's change\n");await writeFile(join(library,"notes.txt"),"the person's notes\n");
    const service=new CheckpointService({state,env}),atCheckpoint=await files();
    const checkpoint=await service.create({cwd:worktree,threadId:"thread-owner",label:"Before change"});
    assert.deepEqual(checkpoint.submodules?.map(sub=>sub.path),["vendor/library"]);
    assert.equal((await git(library,["for-each-ref","--format=%(refname)","refs/trebell/checkpoints"])).stdout.trim(),checkpoint.ref,"the submodule keeps the checkpoint's ref");
    // The turn changes the submodule's file, adds one and removes the untracked one.
    await writeFile(join(library,"lib.txt"),"the turn's work\n");await writeFile(join(library,"added.txt"),"added by the turn\n");await rm(join(library,"notes.txt"));
    const turn=await files();
    const restored=await service.restore(checkpoint.id,{threadId:"thread-owner"});
    assert.deepEqual(await files(),atCheckpoint,"the submodule's files are as they were at the checkpoint");
    await service.undoRestore(restored.undoId,{threadId:"thread-owner"});
    assert.deepEqual(await files(),turn,"the undo gives the turn's work back");
    await service.forgetThread("thread-owner");
    assert.equal((await git(library,["for-each-ref","refs/trebell/checkpoints"])).stdout,"","the submodule's ref goes with the checkpoint");
    state.close();
  }finally{await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// A person's submodule.recurse=true took git restore into every submodule, as --recurse-submodules does, and it wrote the commit the
// checkpoint names over the submodule's files: the uncommitted work of a submodule the checkpoint did not capture (one taken before
// Trebell captured submodules, or one with nothing to capture) was lost, and the undo could not give it back. A restore now goes into a
// submodule only when the checkpoint captured it.
test("a person's submodule.recurse=true does not take a restore into a submodule the checkpoint did not capture",{timeout:240_000},async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-checkpoint-submodule-recurse-")),home=join(root,"home"),source=join(root,"library"),repo=join(root,"repo"),worktree=join(root,"worktree");
  try{
    await mkdir(source,{recursive:true});await git(source,["init"]);await git(source,["config","user.email","trebell@example.test"]);await git(source,["config","user.name","Trebell Test"]);
    await writeFile(join(source,"lib.txt"),"library\n");await git(source,["add","."]);await git(source,["commit","-m","library"]);
    await mkdir(repo,{recursive:true});await git(repo,["init"]);await git(repo,["config","user.email","trebell@example.test"]);await git(repo,["config","user.name","Trebell Test"]);
    await git(repo,["checkout","-b","main"]);await writeFile(join(repo,"top.txt"),"top\n");await git(repo,["add","."]);await git(repo,["commit","-m","top"]);
    await git(repo,["-c","protocol.file.allow=always","submodule","add",source,"vendor/library"]);await git(repo,["commit","-m","library"]);
    await git(repo,["branch","feature"]);await git(repo,["worktree","add",worktree,"feature"]);
    await git(worktree,["-c","protocol.file.allow=always","submodule","update","--init"]);
    await git(repo,["config","submodule.recurse","true"]);
    const env={...process.env,TREBELL_HOME:home},state=new TrebellStateStore(env);
    state.touchProject(worktree,{managedWorktree:{root:repo,branch:"feature",baseBranch:"main",submodules:"top-level",createdAt:Date.now()}});
    state.updateThreadMeta("thread-owner",{cwd:worktree,archived:false});
    const library=join(worktree,"vendor","library"),head=(await git(library,["rev-parse","HEAD"])).stdout;
    await writeFile(join(worktree,"top.txt"),"top at the checkpoint\n");
    const service=new CheckpointService({state,env});
    const checkpoint=await service.create({cwd:worktree,threadId:"thread-owner",label:"Before change"});
    state.updateCheckpoint(checkpoint.id,{submodules:undefined});
    // After the checkpoint the turn edits top.txt, and the person changes the library in its submodule and has not committed it.
    await writeFile(join(worktree,"top.txt"),"the turn's edit\n");await writeFile(join(library,"lib.txt"),"the person's uncommitted library work\n");
    const restored=await service.restore(checkpoint.id,{threadId:"thread-owner"});
    assert.equal(await readFile(join(worktree,"top.txt"),"utf8"),"top at the checkpoint\n","the repository's own files go back");
    assert.equal(await readFile(join(library,"lib.txt"),"utf8"),"the person's uncommitted library work\n","the submodule keeps the person's work");
    assert.equal((await git(library,["rev-parse","HEAD"])).stdout,head,"and stays at its commit");
    await service.undoRestore(restored.undoId,{threadId:"thread-owner"});
    assert.equal(await readFile(join(worktree,"top.txt"),"utf8"),"the turn's edit\n");
    assert.equal(await readFile(join(library,"lib.txt"),"utf8"),"the person's uncommitted library work\n");
    state.close();
  }finally{await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// Every checked-out submodule was captured in its own repository on every turn, so a repository with many submodules waited seconds
// for checkpoints of submodules with nothing in them, and one with forty got none in time. Only a submodule with work of its own is
// captured now: git status marks one with modified tracked files M and one with untracked files U. Here forty submodules, two of them
// changed, one each way.
test("a capture goes into only the submodules with work of their own, here two of forty",{timeout:600_000},async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-checkpoint-many-submodules-")),home=join(root,"home"),source=join(root,"library"),repo=join(root,"repo");
  try{
    await mkdir(source,{recursive:true});await git(source,["init"]);await git(source,["config","user.email","trebell@example.test"]);await git(source,["config","user.name","Trebell Test"]);
    await writeFile(join(source,"lib.txt"),"library\n");await git(source,["add","."]);await git(source,["commit","-m","library"]);
    await mkdir(repo,{recursive:true});await git(repo,["init"]);await git(repo,["config","user.email","trebell@example.test"]);await git(repo,["config","user.name","Trebell Test"]);
    await writeFile(join(repo,"top.txt"),"top\n");await git(repo,["add","."]);await git(repo,["commit","-m","top"]);
    for(let at=0;at<40;at++)await git(repo,["-c","protocol.file.allow=always","submodule","add",source,`vendor/lib-${String(at).padStart(2,"0")}`]);
    await git(repo,["commit","-m","forty libraries"]);
    await writeFile(join(repo,"vendor","lib-07","lib.txt"),"the person's change\n");await writeFile(join(repo,"vendor","lib-31","notes.txt"),"the person's notes\n");
    await writeFile(join(repo,"top.txt"),"top, edited\n");
    const env={...process.env,TREBELL_HOME:home},state=new TrebellStateStore(env),service=new CheckpointService({state,env});
    const checkpoint=await service.create({cwd:repo,threadId:"thread-many"});
    assert.deepEqual(checkpoint.submodules?.map(sub=>sub.path),["vendor/lib-07","vendor/lib-31"]);
    assert.equal((await git(join(repo,"vendor","lib-07"),["show",checkpoint.submodules[0].commit+":lib.txt"])).stdout,"the person's change\n");
    assert.equal((await git(join(repo,"vendor","lib-31"),["show",checkpoint.submodules[1].commit+":notes.txt"])).stdout,"the person's notes\n");
    for(const path of ["vendor/lib-00","vendor/lib-39"])assert.equal((await git(join(repo,path),["for-each-ref","refs/trebell"])).stdout,"",path+" has no checkpoint ref");
    await service.close();state.close();
  }finally{await rm(root,{recursive:true,force:true,maxRetries:40,retryDelay:250})}
});

// The refs of a capture with submodules are written once the submodules are captured, one a repository, so the time kept for them grows
// with how many there are, at what this capture's own durable writes took: a fixed second was not enough for dozens, and the capture
// ran past its limit with no checkpoint at all. A submodule still being captured when only that time is left goes on without this
// checkpoint. Here every durable write takes 100 ms and thirty submodules are changed: the checkpoint comes within its limit, with as
// many of them as fit.
test("the time a capture keeps for its refs grows with how many submodules it captured, so its checkpoint comes within its limit",{timeout:120_000},async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-checkpoint-ref-time-")),home=join(root,"home"),repo=join(root,"repo"),paths=[];
  try{
    await mkdir(repo,{recursive:true});await writeFile(join(repo,".gitmodules"),"");
    for(let at=0;at<30;at++){const path=`vendor/lib-${String(at).padStart(2,"0")}`;paths.push(path);await mkdir(join(repo,path),{recursive:true});await writeFile(join(repo,path,".git"),"gitdir: elsewhere\n")}
    const slowly=answer=>new Promise(resolve=>setTimeout(()=>resolve(answer),100)),refs=[];let recorded=0;
    const gitFn=async(cwd,args)=>{
      const command=gitCommand(args);
      if(command==="rev-parse"&&args.includes("--show-toplevel"))return {ok:true,stdout:cwd+"\n.git/index\nhead42\n",stderr:""};
      if(command==="status")return {ok:true,stdout:cwd===repo?paths.map(path=>`1 .M S.M. 160000 160000 160000 ${"1".repeat(40)} ${"1".repeat(40)} ${path}\0`).join(""):"",stderr:""};
      if(command==="write-tree")return {ok:true,stdout:"tree42\n",stderr:""};
      if(command==="commit-tree")return slowly({ok:true,stdout:"commit42\n",stderr:""});
      if(command==="update-ref"&&!args.includes("-d")){refs.push(cwd);return slowly({ok:true,stdout:"",stderr:""})}
      return {ok:true,stdout:"",stderr:""};
    };
    const state={addCheckpoint:item=>{recorded++;return {...item,createdAt:1}},checkpoints:()=>[],updateCheckpoint:()=>null};
    const service=new CheckpointService({state,env:{...process.env,TREBELL_HOME:home},gitFn,captureLimitMs:4000});
    const started=performance.now(),checkpoint=await service.create({cwd:repo,threadId:"thread-refs"});
    assert.ok(performance.now()-started<4000,"the checkpoint came within its limit");
    assert.equal(recorded,1);assert.ok(checkpoint.submodules.length>=1&&checkpoint.submodules.length<30,"as many submodules as fit: "+checkpoint.submodules.length);
    assert.equal(refs.length,checkpoint.submodules.length+1,"one ref a repository");
    await service.close();
  }finally{await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// An environment whose commands run on this computer as an SSH host's run there, with the environment manager's answers: executeArgv
// takes the NUL bytes out of what a command writes, and executeArgvInput gives a command its input and answers as the command wrote.
// The few commands a checkpoint runs besides git (mktemp, cp, test, rm) are done here.
function hostOnThisComputer(temporary){
  const git=(args,{cwd,env=process.env,input=""})=>new Promise(resolve=>{
    const child=spawn("git",args,{cwd,env,windowsHide:true});let stdout="",stderr="";
    child.stdout.on("data",chunk=>{stdout+=chunk});child.stderr.on("data",chunk=>{stderr+=chunk});
    child.on("close",code=>resolve({exitCode:code,stdout,stderr}));child.stdin.end(input);
  });
  const run=async({command,args=[],cwd,input=""})=>{
    if(command==="mktemp"){await mkdir(temporary,{recursive:true});return {exitCode:0,stdout:(await mkdtemp(join(temporary,"checkpoint-"))).replace(/\\/g,"/")+"\n",stderr:""}}
    if(command==="rm"){await rm(args.at(-1),{recursive:true,force:true});return {exitCode:0,stdout:"",stderr:""}}
    if(command==="cp"){try{await writeFile(args.at(-1),await readFile(args.at(-2)));return {exitCode:0,stdout:"",stderr:""}}catch(error){return {exitCode:1,stdout:"",stderr:error.message}}}
    if(command==="test")return {exitCode:await readFile(args.at(-1)).then(()=>0,error=>error.code==="EISDIR"?0:1),stdout:"",stderr:""};
    if(command==="env"){const named=args.filter(arg=>/^[A-Z_]+=/.test(arg));return git(args.slice(named.length+1),{cwd,env:{...process.env,...Object.fromEntries(named.map(arg=>[arg.slice(0,arg.indexOf("=")),arg.slice(arg.indexOf("=")+1)]))},input})}
    if(command==="git")return git(args,{cwd,input});
    throw new Error("unexpected command "+command);
  };
  return {
    get:id=>id==="ssh-1"?{id,type:"ssh",cwd:temporary}:null,
    executeArgv:async(_id,request)=>{const result=await run(request);return {...result,stdout:result.stdout.replace(/\0/g,""),stderr:result.stderr.replace(/\0/g,"")}},
    executeArgvInput:async(_id,request)=>run(request),
  };
}

// Over an environment a checkpoint recorded no index, so a restore there left whatever the turn had staged staged. It records what was
// staged now, as it does on this computer, and a restore there puts it back and says so ("as recorded").
test("over an environment a restore leaves staged only what was staged when the checkpoint was taken",{timeout:120_000},async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-checkpoint-remote-index-")),repo=join(root,"repo").replace(/\\/g,"/");
  try{
    await mkdir(repo,{recursive:true});
    await git(repo,["init"]);await git(repo,["config","user.email","trebell@example.test"]);await git(repo,["config","user.name","Trebell Test"]);
    for(const name of ["kept.txt","staged.txt","edited.txt"])await writeFile(join(repo,name),"base\n");
    await git(repo,["add","."]);await git(repo,["commit","-m","Base"]);
    // The person's own work before the turn: one file staged, one changed and not staged.
    await writeFile(join(repo,"staged.txt"),"staged by the person\n");await git(repo,["add","staged.txt"]);await writeFile(join(repo,"edited.txt"),"edited, not staged\n");
    const checkpoints=[],metas={"thread-remote":{cwd:repo,environmentId:"ssh-1"}};
    const state={
      addCheckpoint:item=>{const stored={...item,createdAt:Date.now()};checkpoints.unshift(stored);return structuredClone(stored)},
      checkpoints:()=>structuredClone(checkpoints),updateCheckpoint:()=>null,threadMeta:id=>metas[id]||{},listThreadMeta:()=>structuredClone(metas),
      projects:()=>[{path:repo,environmentId:"ssh-1",managedWorktree:{root:repo,branch:"main",createdAt:1,cleanedAt:null}}],
    };
    const snapshot=async()=>({index:(await git(repo,["ls-files","-s"])).stdout,status:(await git(repo,["status","--porcelain"])).stdout});
    const atCheckpoint=await snapshot();
    const service=new CheckpointService({state,environments:hostOnThisComputer(join(root,"tmp")),env:{...process.env,TREBELL_HOME:join(root,"home")}});
    const checkpoint=await service.create({cwd:repo,threadId:"thread-remote",environmentId:"ssh-1"});
    assert.match(String(checkpoint.index),/^[0-9a-f]{40}$/,"the checkpoint records what was staged");
    // The turn stages an edit of its own and changes the staged file again.
    await writeFile(join(repo,"kept.txt"),"the turn's edit\n");await git(repo,["add","kept.txt"]);await writeFile(join(repo,"staged.txt"),"the turn's work\n");
    const restored=await service.restore(checkpoint.id,{threadId:"thread-remote"});
    assert.equal(restored.index,"as recorded");
    assert.deepEqual(await snapshot(),atCheckpoint,"the files, git status and the staged changes are as they were at the checkpoint");
    await service.close();
  }finally{await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});
