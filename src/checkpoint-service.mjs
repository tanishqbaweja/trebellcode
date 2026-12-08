import { createHash, randomUUID } from "node:crypto";
import { isUtf8 } from "node:buffer";
import { dirname, isAbsolute, join, posix, relative, resolve, sep } from "node:path";
import { chmod, copyFile, lstat, mkdir, open, readdir, readFile, readlink, realpath, rename, rm, stat, symlink, utimes, writeFile } from "node:fs/promises";
import { trebellHome } from "./paths.mjs";
import { ASSUME_UNCHANGED, carryCandidates, entryName, entryTable, EXTENDED, indexClock, mergedIndex, nameList, sameEntries, seedIndex, SKIP_WORKTREE, STAGE, untrackedIndex, wholeTree } from "./checkpoint-index.mjs";
import { git, gitInfo } from "./git-service.mjs";
import { buildRuntimeEnvironment } from "./runtime-environment.mjs";

const CHECKPOINT_NESTED_REPO_MAX_CANDIDATES=64;
const NESTED_GIT_ENV_KEYS=["GIT_DIR","GIT_WORK_TREE","GIT_COMMON_DIR","GIT_INDEX_FILE","GIT_OBJECT_DIRECTORY","GIT_ALTERNATE_OBJECT_DIRECTORIES"];
const CHECKPOINT_GIT_ENV_KEYS=["EMAIL","GIT_AUTHOR_NAME","GIT_AUTHOR_EMAIL","GIT_COMMITTER_NAME","GIT_COMMITTER_EMAIL","GIT_CONFIG_GLOBAL","GIT_CONFIG_SYSTEM","GIT_CONFIG_NOSYSTEM","GIT_CEILING_DIRECTORIES","GIT_DISCOVERY_ACROSS_FILESYSTEM"];
// A checkpoint must outlive a crash or a power cut once Trebell records it. git config's core.fsync documents "committed" as the
// mode that hardens what git commit and similar commands write (today the objects and the refs), which is what a checkpoint's add,
// write-tree, commit-tree and update-ref write; core.fsyncMethod=fsync asks for a full flush of each file even when the person's
// own configuration chose a lighter one (writeout-only, or batch, which the documentation calls as safe as fsync only on some
// file systems).
const CHECKPOINT_DURABLE_WRITE=["-c","core.fsync=committed","-c","core.fsyncMethod=fsync"];
// A person's core.safecrlf=true makes git add refuse a file that git's line-ending conversion would not give back as it is (an LF file
// under core.autocrlf=true), so every checkpoint of such a repository failed and no turn there had one. Only add takes files into git,
// so a checkpoint's add runs as git's default lets it, with the same conversion and no such refusal (core.safecrlf=false, which also
// leaves out the warning nobody reads here). On this computer the setting goes in through the environment, which git reads as it reads
// -c, so the add's arguments keep the durable write's settings in front as every other write's do; over an environment, where each
// command is one line of arguments, it goes in as -c.
const CHECKPOINT_STAGE_CONFIG=Object.freeze({GIT_CONFIG_COUNT:"1",GIT_CONFIG_KEY_0:"core.safecrlf",GIT_CONFIG_VALUE_0:"false"});
const CHECKPOINT_REMOTE_STAGE=["-c","core.safecrlf=false"];
// With no user.name or user.email and a host name git cannot make an email from, commit-tree refuses, and every turn lost its
// file checkpoint (live tour, 2026-10-14). A checkpoint is Trebell's own ref, so that commit is made again under this identity;
// an identity the person has set (git config or GIT_AUTHOR_* / GIT_COMMITTER_*) still names every checkpoint it can.
const CHECKPOINT_FALLBACK_IDENTITY=["-c","user.name=Trebell Code","-c","user.email=checkpoints@trebell.invalid"];
const isMissingIdentityError=error=>/identity unknown|unable to auto-detect email address|empty ident name/i.test(String(error?.message||error||""));
// The restores that can still be taken back (undoRestore), and for how long: Edit from here takes one back within seconds.
const RESTORE_UNDO_KEEP_COUNT=8,RESTORE_UNDO_KEEP_MS=30*60_000;
// A person's submodule.recurse=true has git restore go into every submodule as --recurse-submodules would, writing over its files with
// the commit the checkpoint names for it, so the uncommitted work of a submodule the checkpoint did not capture was lost. A restore writes
// the repository's own files only; a submodule the checkpoint captured goes back in its own repository, by a restore of its own.
const RESTORE_TOP_ONLY=Object.freeze(["--no-recurse-submodules"]);
// A send waits for its checkpoint before its turn starts (App.jsx startTurn, turn-support.js startDetachedTurn), as do the verification
// turns the server and the relay start. It waits no longer than this: a capture still going then (a very large repository, a git that
// hangs, a lock another program keeps) no longer holds the turn, which runs without a checkpoint and says why, as one does after a
// capture that failed, and no Restore is offered for it. Nothing of such a capture is recorded (create).
const CHECKPOINT_CAPTURE_LIMIT_MS=30_000;
// How long a capture past its limit may go on hashing the files in the background (#captureLocal) before its git is ended: minutes, for
// a repository whose first capture takes that long, and a bound, so that a git that hangs does not run on.
const CHECKPOINT_BACKGROUND_LIMIT_MS=10*60_000;
// A capture's own files in Trebell's checkpoints folder (index-<id>, staged-<id>, compare-index-<id> and their locks) that no capture of
// this process uses and that are older than this were left by a Trebell or a git ended before it could remove them (#sweepStrays).
const STRAY_CAPTURE_FILE_AGE_MS=60*60_000;
const captureStopped=()=>new Error("The file capture was stopped, so this turn runs without a file checkpoint.");
// The ref that keeps what was staged when a checkpoint was taken on this computer, beside its checkpoint's own (ref).
const stagedRefOf=ref=>"refs/trebell/staged/"+String(ref).slice("refs/trebell/checkpoints/".length);
// What each ref a capture writes after its submodules is taken to need (#captureSubmodules): what the capture's own durable write took,
// at least REF_WRITE_LEAST_MS, with half again as much to spare, as git's times vary from one write to the next.
const REF_WRITE_LEAST_MS=25,REF_WRITE_MARGIN=1.5;
// The repositories whose last capture keeps its untracked entries for the next (#keepLastCapture): the ones captured most lately.
const LAST_CAPTURES_KEPT=32;
// What Trebell keeps of the file checkpoints: the newest CHECKPOINTS_KEPT (sqlite-state-collections) across every thread, each while
// its thread is there. A checkpoint's ref (refs/trebell/checkpoints/<id>) keeps its files in the repository, untracked ones too, so the
// ref goes with the checkpoint: one taken out past that number, or with the thread it belongs to, can no longer be restored, and git can
// then free what only that ref held (its gc does, once gc.pruneExpire has passed). A ref is deleted only while it still names the
// checkpoint's commit. A folder as a checkpoint's repository is compared: on this computer its resolved path (in either case on
// Windows), over an environment its path with forward slashes, normalized.
const folderKey=(path,environmentId)=>{
  if(environmentId)return posix.normalize(String(path||"").replace(/\\/g,"/")).replace(/(.)\/$/,"$1");
  const value=resolve(String(path||""));return process.platform==="win32"?value.toLowerCase():value;
};

// ---- Races: a checkpoint's Git command is run again only when it lost a race with another process, which passes by itself.
// Any other failure would come back the same.
// git 2.50.1 writes a failed system call on one line: what it was doing, then ": " and the C library's words for the error
// (usage.c's fmt_with_err), after "fatal: " or "error: ", perhaps closed by a full stop. Two errors are races, each after its
// own kind of step:
// - "File exists" (EEXIST) on making a lock: "Unable to create '<path>.lock'" (lockfile.c), behind "cannot lock ref '<ref>': "
//   for a ref (refs/files-backend.c). Someone else's git holds the lock: the person's own, an editor's or another checkpoint's.
// - "No such file or directory" (ENOENT) on reading a file git had just listed: "unable to stat '<path>'" (read-cache.c), or a
//   read call with the path in double quotes, open("<path>") and readlink("<path>") (object-file.c), and lstat or stat written
//   the same way. An agent, a build or a formatter removed it in between.
// A path may itself hold ": " (a repository in "/home/dev/my: project", a file "notes/q&a: today.md"), so the step can begin
// at the start of the line or after any ": " in it; the line counts when the rest of it from one of those places is the step.
const READING_CALLS=["open","readlink","lstat","stat"];
const isBlank=char=>/\s/.test(char);
// The text of what was thrown: an Error's message, or the value itself; "" for nothing.
const thrownText=error=>error?String(error.message||error):"";
// git's words are plain ASCII, so only A-Z are lowered: a Kelvin sign or a long s must not turn into a k or an s of them.
const asciiLowered=text=>text.replace(/[A-Z]+/g,run=>run.toLowerCase());
// The span from..to of line without the quotes around it, when it is a name in matching quotes (' or ") with something
// inside; null otherwise.
function insideQuotes(line,from,to){
  const quote=line[from];
  return to-from>=3&&(quote==="'"||quote==="\"")&&line[to-1]===quote?[from+1,to-1]:null;
}
// Making a lock: "unable to create " and the lock's name, quoted or bare, ending in ".lock" after at least one character.
function makesLock(line,from,to){
  const lead="unable to create ";
  if(!line.startsWith(lead,from))return false;
  const [start,stop]=insideQuotes(line,from+lead.length,to)||[from+lead.length,to];
  return stop-start>".lock".length&&line.startsWith(".lock",stop-".lock".length);
}
// Reading a listed file: "unable to stat " and the name in quotes, or a reading call, "(", the name in quotes and ")".
function readsListedFile(line,from,to){
  const stat="unable to stat ";
  if(line.startsWith(stat,from))return insideQuotes(line,from+stat.length,to)!==null;
  const call=READING_CALLS.find(name=>line.startsWith(name+"(",from));
  return Boolean(call)&&line[to-1]===")"&&insideQuotes(line,from+call.length+1,to-1)!==null;
}
// The step each race's error follows, by the words that end the line.
const RACE_ENDINGS=[[": file exists",makesLock],[": no such file or directory",readsListedFile]];
// Whether step matches line from one of the places a step can begin (the start, or after any ": ", blanks skipped) to stop.
// Each place is judged against the fixed end, so a line of megabytes is read in one pass.
function stepFrom(line,stop,step){
  for(let at=0;;){
    while(at<stop&&isBlank(line[at]))at++;
    if(at<stop&&step(line,at,stop))return true;
    const colon=line.indexOf(": ",at);
    if(colon<0||colon+2>=stop)return false;
    at=colon+2;
  }
}
function lineIsRace(line){
  // Full stops and blanks (a carriage return among them) at the end do not count; neither do blanks before the error's ": ".
  let end=line.length;
  while(end>0&&(line[end-1]==="."||isBlank(line[end-1])))end--;
  const ending=RACE_ENDINGS.find(([words])=>end>=words.length&&line.startsWith(words,end-words.length));
  if(!ending)return false;
  let stop=end-ending[0].length;
  while(stop>0&&isBlank(line[stop-1]))stop--;
  return stepFrom(line,stop,ending[1]);
}
// A failure may hold several lines (warnings, the failed call, a summary): one race among them is enough.
export function isTransientCheckpointGitError(error){
  return asciiLowered(thrownText(error)).split("\n").some(lineIsRace);
}

// ---- An index read whole (git's gitformat-index; checkpoint-index.mjs reads the ones a capture makes without copying an entry): its
// entries, each with its offset, flags, mode and name, and its extensions, or null for one it cannot read so, trying both hash sizes and
// trusting only a walk that ends exactly at the checksum. A restore reads the repository's own index so, to find its flagged files.
function readIndex(buffer){
  if(buffer.length<12||buffer.toString("latin1",0,4)!=="DIRC")return null;
  const version=buffer.readUInt32BE(4),count=buffer.readUInt32BE(8);
  if(version<2||version>4)return null;
  const walk=hashSize=>{
    const entries=[];let offset=12,previous=Buffer.alloc(0);
    for(let index=0;index<count;index++){
      let at=offset+40+hashSize;if(at+2>buffer.length)return null;
      const flags=buffer.readUInt16BE(at),flagsAt=at;at+=2;let ext=0,extAt=-1,name,next;
      if(flags&EXTENDED){if(version<3||at+2>buffer.length)return null;ext=buffer.readUInt16BE(at);extAt=at;at+=2}
      if(version===4){
        let byte=buffer[at++],drop=byte&127;
        while(byte&128){if(at>=buffer.length)return null;byte=buffer[at++];drop=(drop+1)*128+(byte&127)}
        const end=buffer.indexOf(0,at);if(end<0||drop>previous.length)return null;
        name=Buffer.concat([previous.subarray(0,previous.length-drop),buffer.subarray(at,end)]);next=end+1;
      }else{
        const length=flags&0xfff,end=length<0xfff?at+length:buffer.indexOf(0,at);if(end<0||end>=buffer.length)return null;
        name=buffer.subarray(at,end);next=offset+((end-offset+8)&~7);
      }
      entries.push({source:buffer,at:offset,flagsAt,extAt,flags,ext,mode:buffer.readUInt32BE(offset+24),name});
      previous=name;offset=next;
    }
    const entriesEnd=offset,extensions=[];
    while(offset+8<=buffer.length-hashSize){const end=offset+8+buffer.readUInt32BE(offset+4);extensions.push({name:buffer.toString("latin1",offset,offset+4),at:offset,end});offset=end}
    return offset===buffer.length-hashSize?{version,hashSize,entries,entriesEnd,extensions}:null;
  };
  return walk(20)??walk(32);
}
// The time on the clock of the file system a folder is on, read from a file made and removed there; null when none can be made (a
// folder that cannot be written).
async function folderTime(folder){
  const probe=join(folder,"trebell-clock-"+randomUUID());
  try{await writeFile(probe,"",{flag:"wx"});return (await stat(probe)).mtimeMs}
  catch{return null}
  finally{await rm(probe,{force:true}).catch(()=>{})}
}

// A path in the worktree as a restore may find it: its lstat, or null when nothing is there.
const lstatOrNull=path=>lstat(path).catch(error=>{if(error?.code==="ENOENT"||error?.code==="ENOTDIR")return null;throw error});
// One path of a worktree, kept before a restore: a file's own bytes (copied to copyPath) and mode, a symbolic link's target, or that it
// is absent. A folder (a submodule) is not kept (skip).
async function keepFile(root,rel,copyPath){
  const path=join(root,rel),info=await lstatOrNull(path);
  if(!info)return {rel};
  if(info.isSymbolicLink())return {rel,link:await readlink(path)};
  if(!info.isFile())return {rel,skip:true};
  await copyFile(path,copyPath);
  return {rel,copy:copyPath,mode:info.mode};
}
// Whether a kept path already is as it was kept: the same bytes and executable bit, the same link, or still absent.
async function isKept(root,file){
  if(file.skip)return true;
  const path=join(root,file.rel),info=await lstatOrNull(path);
  if(!file.copy&&file.link==null)return !info;
  if(!info)return false;
  if(file.link!=null)return info.isSymbolicLink()&&await readlink(path)===file.link;
  if(!info.isFile()||(info.mode&0o111)!==(file.mode&0o111)||info.size!==(await stat(file.copy)).size)return false;
  const [current,kept]=await Promise.all([readFile(path),readFile(file.copy)]);
  return current.equals(kept);
}
const listed=items=>items.slice(0,3).join(", ")+(items.length>3?` and ${items.length-3} more`:"");
// A path's state as a write would change it: its kind, size, modification time and file id, or absent.
const fileState=info=>info?[info.isSymbolicLink()?"link":info.isFile()?"file":"other",info.size,info.mtimeMs,info.ino].join(":"):"absent";
async function putFileBack(root,file){
  const path=join(root,file.rel),info=await lstatOrNull(path);
  // A link or a file that is not to be there goes first: a copy onto a link would write through it.
  if(info&&(!file.copy||info.isSymbolicLink()))await rm(path,{force:true});
  if(file.copy){await mkdir(dirname(path),{recursive:true});await copyFile(file.copy,path);await chmod(path,file.mode&0o777).catch(()=>{})}
  else if(file.link!=null){await mkdir(dirname(path),{recursive:true});await symlink(file.link,path)}
}

// The lines git update-index --index-info takes to set each path git diff-index --cached -z (its output, diff) names as the tree it was
// run against holds it: the tree's mode and object for a path there, and a mode of zeros, which takes the path out, for one it lacks.
function indexInfo(diff){
  const fields=String(diff||"").split("\0"),entries=[];
  for(let at=0;at+1<fields.length;at+=2){const [mode="",,oid=""]=fields[at].slice(1).split(" ");entries.push((/^0+$/.test(mode)?"0 "+"0".repeat(oid.length):mode+" "+oid)+"\t"+fields[at+1])}
  return entries;
}

// Edit from here puts a checkpoint's files back only where nothing but the work of the thread that made it can be lost: a worktree
// Trebell made and still keeps, which that thread still works in and no other thread works in, whether in the folder itself, in a
// folder inside it or in one that holds it. Anything else is refused before a file is read or written, in words the window shows
// after "Could not restore the files, so the conversation was not changed: ".
const NOT_RESTORED={
  threadMoved:"This thread no longer works in the folder its checkpoint was taken in.",
  notOwnWorktree:"Files go back only in a worktree Trebell made for the thread, and this folder is not one. Go back in the conversation only, and leave the files as they are.",
  folderShared:"Another thread also works in this folder, so putting the files back could undo its changes. Go back in the conversation only, and leave the files as they are.",
};
// Whether a way from one folder to another (path.relative's answer) stays in it: the same folder, or one below it.
const staysInside=(way,{sep:mark,isAbsolute:absolute})=>way===""||(way!==".."&&!way.startsWith(".."+mark)&&!absolute(way));
// How a restore tells folders apart. On this computer a folder is its real path (links and junctions followed), a folder that is gone
// has none, and every thread and project counts. Over an environment a folder is its path written with forward slashes and
// normalized, without a slash at its end unless it is the root, and only the threads and projects on that environment count.
function folderRules(environmentId){
  if(!environmentId)return {name:path=>path?realpath(path).catch(()=>null):null,paths:{relative,sep,isAbsolute},counts:()=>true};
  return {
    name:path=>{const plain=posix.normalize(String(path||"").replace(/\\/g,"/"));return plain.length>1&&plain.endsWith("/")?plain.slice(0,-1):plain},
    paths:posix,
    counts:item=>(item?.environmentId||null)===environmentId,
  };
}
// The folder a checkpoint's files can go back to (environmentId: the environment its files are reached over, or none on this
// computer). The checks run in this order, and the first that fails is the answer: the thread asking is the one that made the
// checkpoint, its folder is still there, the thread still works in it, it is a worktree Trebell keeps, and no other thread is in it.
async function restorableFolder(state,checkpoint,threadId,environmentId){
  if(!threadId||checkpoint.threadId!==threadId)throw new Error("Checkpoint file restore is allowed only from the thread that created this checkpoint.");
  const rules=folderRules(environmentId),folder=await rules.name(checkpoint.root);
  if(!folder)throw new Error("Checkpoint repository is unavailable");
  const thread=state.threadMeta?.(threadId)||{};
  if(!rules.counts(thread)||await rules.name(thread.cwd)!==folder)throw new Error(NOT_RESTORED.threadMoved);
  const kept=(state.projects?.()||[]).filter(project=>project?.managedWorktree&&!project.managedWorktree.cleanedAt&&rules.counts(project));
  if(!(await Promise.all(kept.map(project=>rules.name(project.path)))).includes(folder))throw new Error(NOT_RESTORED.notOwnWorktree);
  const others=Object.entries(state.listThreadMeta?.()||{}).filter(([id,other])=>id!==threadId&&other?.cwd&&!other.deletedAt&&rules.counts(other));
  for(const place of await Promise.all(others.map(([,other])=>rules.name(other.cwd)))){
    if(place&&(staysInside(rules.paths.relative(folder,place),rules.paths)||staysInside(rules.paths.relative(place,folder),rules.paths)))throw new Error(NOT_RESTORED.folderShared);
  }
  return folder;
}

export class CheckpointService{
  #undos=new Map();#forgetting=Promise.resolve();
  // The captures running (create), the one capture of each repository going on in the background (#claimBackground), each
  // repository's last capture being kept after its answer (#captureLocal), the ids whose files in Trebell's checkpoints folder are in
  // use, and when that folder was last swept (#sweepStrays).
  #captures=new Set();#background=new Map();#keeping=new Map();#inUse=new Set();#swept=0;#closed=false;
  // folderTimeFn: the time on the clock of the file system a folder is on (folderTime), which a capture's racy check is judged by.
  // keepLastFn: what keeps a capture's untracked entries for the repository's next capture, after the capture's answer (given
  // {indexPath, lastPath, tracked, clock}): #keepLastCapture, unless a test holds it.
  constructor({state,env=process.env,gitFn=git,gitInfoFn=gitInfo,environments=null,sleepFn=ms=>new Promise(resolve=>setTimeout(resolve,ms)),captureLimitMs=CHECKPOINT_CAPTURE_LIMIT_MS,folderTimeFn=folderTime,keepLastFn=null}={}){
    this.state=state;this.env=env;this.gitFn=gitFn;this.gitInfoFn=gitInfoFn;this.environments=environments;this.sleepFn=sleepFn;this.captureLimitMs=captureLimitMs;this.folderTimeFn=folderTimeFn;
    this.keepLastFn=keepLastFn||(({indexPath,lastPath,tracked,clock})=>this.#keepLastCapture(indexPath,lastPath,{tracked,clock}));
  }
  // options.signal: a capture's, so a stopped capture starts no further git command and one it started is ended with every process it
  // started (git-service run).
  async #captureGit(cwd,args,options={}){
    let lastError=null;
    for(let attempt=0;attempt<3;attempt++){
      options.signal?.throwIfAborted();
      try{return await this.gitFn(cwd,args,options)}
      catch(error){
        lastError=error;
        if(attempt>=2||options.signal?.aborted||!isTransientCheckpointGitError(error))throw error;
        await this.sleepFn(75);
      }
    }
    throw lastError;
  }
  #durable(args){return [...CHECKPOINT_DURABLE_WRITE,...args]}
  async #commitTree(run,args){
    try{return await run(this.#durable(args))}
    catch(error){if(!isMissingIdentityError(error))throw error;return run([...CHECKPOINT_FALLBACK_IDENTITY,...this.#durable(args)])}
  }
  #localGitEnv(overrides={}){return {...buildRuntimeEnvironment("native",{parent:this.env,approved:CHECKPOINT_GIT_ENV_KEYS}),...overrides}}
  #remoteProfile(environmentId){return environmentId?this.environments?.get?.(environmentId)||null:null}
  #usesRemoteIo(environmentId){return Boolean(environmentId&&this.#remoteProfile(environmentId)?.type!=="local")}
  // bound: a capture's {signal,deadline}: a command starts only while the capture runs, and gets no more than the time it has left.
  async #remoteExec(environmentId,{command,args=[],cwd=null,allowFailure=false,timeoutMs=120000,maxOutput=8*1024*1024,bound=null}={}){
    if(!this.#remoteProfile(environmentId))throw new Error("Remote checkpoint environment is unavailable");
    if(bound){bound.signal.throwIfAborted();timeoutMs=Math.max(1000,Math.min(timeoutMs,bound.deadline-Date.now()))}
    const result=await this.environments.executeArgv(environmentId,{command,args,cwd,timeoutMs,maxOutput});
    const exitCode=Number(result?.exitCode),ok=Number.isFinite(exitCode)&&exitCode===0&&!result?.timedOut,normalized={ok,stdout:String(result?.stdout||""),stderr:String(result?.stderr||""),code:Number.isFinite(exitCode)?exitCode:1};
    if(!ok&&!allowFailure)throw new Error((normalized.stderr||normalized.stdout||`${command} failed`).trim());
    return normalized;
  }
  // A command over an environment that reads its standard input, or whose output holds NUL bytes, which executeArgv's answer drops:
  // the environment's executeArgvInput, whose output comes as it was written. null for an environment that has none.
  async #remoteRaw(environmentId,{command,args=[],cwd=null,input="",timeoutMs=120000,maxOutput=16*1024*1024}){
    if(typeof this.environments?.executeArgvInput!=="function")return null;
    const result=await this.environments.executeArgvInput(environmentId,{command,args,cwd,input,timeoutMs,maxOutput});
    const exitCode=Number(result?.exitCode);
    return {ok:Number.isFinite(exitCode)&&exitCode===0&&!result?.timedOut,stdout:String(result?.stdout||""),stderr:String(result?.stderr||""),code:Number.isFinite(exitCode)?exitCode:1};
  }
  async #remoteGit(environmentId,cwd,args,{allowFailure=false,indexPath=null,bound=null}={}){
    const command=indexPath?"env":"git",argv=indexPath?[`GIT_INDEX_FILE=${indexPath}`,"git",...args]:args;
    return this.#remoteExec(environmentId,{command,args:argv,cwd,allowFailure,bound});
  }
  async #remoteGitInfo(environmentId,cwd,bound=null){
    const base=String(cwd||"").trim(),root=await this.#remoteGit(environmentId,base,["rev-parse","--show-toplevel"],{allowFailure:true,bound});
    if(!root.ok)return {isGit:false,cwd:base,root:null};
    const branch=await this.#remoteGit(environmentId,root.stdout.trim(),["branch","--show-current"],{allowFailure:true,bound});
    return {isGit:true,cwd:base,root:root.stdout.trim(),branch:branch.stdout.trim()||null};
  }
  async #remoteTempDir(environmentId,cwd,bound=null){
    const created=await this.#remoteExec(environmentId,{command:"mktemp",args:["-d","-t","trebell-checkpoint.XXXXXX"],cwd,bound});
    const path=created.stdout.trim();if(!path)throw new Error("Remote checkpoint temporary directory was empty");return path;
  }
  async #cleanupRemoteTemp(environmentId,path,cwd){
    if(!path)return;await this.#remoteExec(environmentId,{command:"rm",args:["-rf","--",path],cwd,allowFailure:true,timeoutMs:30000,maxOutput:64*1024}).catch(()=>{});
  }
  // The add that hashes the files may run as long as a capture in the background may (CHECKPOINT_BACKGROUND_LIMIT_MS), not git's usual
  // two minutes: the turn waits for it no longer than its limit anyway.
  async #stageCheckpoint(root,indexEnv,signal){
    const stageArgs=["add","-A","--","."],childEnv={...indexEnv,...CHECKPOINT_STAGE_CONFIG},timeout=CHECKPOINT_BACKGROUND_LIMIT_MS;
    let stageError;
    try{return await this.#captureGit(root,this.#durable(stageArgs),{env:childEnv,signal,timeout})}
    catch(error){
      stageError=error;
      if(!/does not have a commit checked out/i.test(String(error?.message||error||"")))throw error;
    }
    const untracked=await this.#captureGit(root,["ls-files","--others","--exclude-standard","-z","--","."],{env:childEnv,signal});
    const candidates=String(untracked.stdout||"").split("\0").filter(entry=>entry.endsWith("/"));
    if(candidates.length>CHECKPOINT_NESTED_REPO_MAX_CANDIDATES)throw stageError;
    const nestedEnv=this.#localGitEnv();for(const key of NESTED_GIT_ENV_KEYS)delete nestedEnv[key];
    const exclusions=[];
    for(const entry of candidates){
      const nestedCwd=join(root,entry);
      try{await stat(join(nestedCwd,".git"))}catch{continue}
      signal?.throwIfAborted();
      const head=await this.gitFn(nestedCwd,["rev-parse","--verify","HEAD"],{allowFailure:true,env:nestedEnv,signal});
      if(!head.ok)exclusions.push(":(exclude,literal)"+entry);
    }
    if(!exclusions.length)throw stageError;
    return this.#captureGit(root,this.#durable([...stageArgs,...exclusions]),{env:childEnv,signal,timeout});
  }
  async #stageRemoteCheckpoint(environmentId,root,indexPath,bound=null){
    const stageArgs=["add","-A","--","."],stage=args=>[...CHECKPOINT_REMOTE_STAGE,...this.#durable(args)];
    let stageError;
    try{return await this.#remoteGit(environmentId,root,stage(stageArgs),{indexPath,bound})}
    catch(error){stageError=error;if(!/does not have a commit checked out/i.test(String(error?.message||error||"")))throw error}
    const untracked=await this.#remoteGit(environmentId,root,["ls-files","--others","--exclude-standard","-z","--","."],{indexPath,bound});
    const candidates=String(untracked.stdout||"").split("\0").filter(entry=>entry.endsWith("/"));
    if(candidates.length>CHECKPOINT_NESTED_REPO_MAX_CANDIDATES)throw stageError;
    const exclusions=[];
    for(const entry of candidates){
      const nestedCwd=posix.join(root,entry),gitMarker=posix.join(nestedCwd,".git");
      const marker=await this.#remoteExec(environmentId,{command:"test",args:["-e",gitMarker],cwd:root,allowFailure:true,maxOutput:1024,bound});if(!marker.ok)continue;
      const head=await this.#remoteGit(environmentId,nestedCwd,["rev-parse","--verify","HEAD"],{allowFailure:true,bound});if(!head.ok)exclusions.push(":(exclude,literal)"+entry);
    }
    if(!exclusions.length)throw stageError;
    return this.#remoteGit(environmentId,root,stage([...stageArgs,...exclusions]),{indexPath,bound});
  }
  // A capture's refs in each repository it captured (each submodule's, then its own), written one repository after another: the
  // checkpoint's (ref) naming its commit and, when it recorded what was staged, the staged ref (stagedRef) naming that tree, which
  // keeps the staged files' objects for a restore (#putIndexBack), both in one git update-ref --stdin, one transaction. A ref write is
  // never stopped once it has started: a stop that landed while git wrote one left the ref, which no checkpoint names, or its lock in the
  // person's repository. The writes stop between repositories once the turn no longer waits for the capture (late); then, and when a
  // write fails, each ref written goes again, only while it still names what the capture wrote, with the locks of the failed write
  // (<ref>.lock, which only this capture makes) where one was left, so nothing of a capture no checkpoint names stays in a repository.
  // refs: each repository's [folder, commit, staged tree or null].
  async #writeLocalRefs(ref,refs,baseEnv,late){
    const stagedRef=stagedRefOf(ref),named=([,commit,staged])=>[[ref,commit],...(staged?[[stagedRef,staged]]:[])];
    const takeBack=async entry=>{for(const [name,value] of named(entry))await this.gitFn(entry[0],["update-ref","-d",name,value],{env:baseEnv,allowFailure:true}).catch(()=>{})};
    const written=[];
    try{
      for(const entry of refs){
        if(late.aborted)break;
        await this.#captureGit(entry[0],this.#durable(["update-ref","--stdin"]),{env:baseEnv,input:named(entry).map(([name,value])=>`create ${name} ${value}\n`).join("")});
        written.push(entry);
      }
    }catch(error){
      const failed=refs[written.length];
      for(const entry of [...written,failed])await takeBack(entry);
      const common=await this.gitFn(failed[0],["rev-parse","--git-common-dir"],{env:baseEnv,allowFailure:true}).catch(()=>null),dir=String(common?.stdout||"").trim();
      if(common?.ok&&dir)for(const [name] of named(failed))await rm(resolve(failed[0],dir,...name.split("/"))+".lock",{force:true}).catch(()=>{});
      throw error;
    }
    if(!late.aborted)return;
    for(const entry of written)await takeBack(entry);
    throw captureStopped();
  }
  // The same over an environment: the ref is written only while the turn still waits, with the whole time a ref write may take rather
  // than what the capture has left, and goes again when the turn no longer waits by its end or the write fails.
  async #writeRemoteRef(environmentId,root,ref,commit,signal){
    signal.throwIfAborted();
    const takeBack=async()=>{
      await this.#remoteGit(environmentId,root,["update-ref","-d",ref,commit],{allowFailure:true}).catch(()=>{});
      const common=await this.#remoteGit(environmentId,root,["rev-parse","--git-common-dir"],{allowFailure:true}).catch(()=>null),dir=String(common?.stdout||"").trim();
      if(common?.ok&&dir)await this.#remoteExec(environmentId,{command:"rm",args:["-f","--",posix.join(posix.isAbsolute(dir)?dir:posix.join(root,dir),ref)+".lock"],cwd:root,allowFailure:true,timeoutMs:30000,maxOutput:64*1024}).catch(()=>{});
    };
    try{await this.#remoteGit(environmentId,root,this.#durable(["update-ref",ref,commit]))}
    catch(error){await takeBack();throw error}
    if(signal.aborted){await this.#remoteGit(environmentId,root,["update-ref","-d",ref,commit],{allowFailure:true}).catch(()=>{});throw captureStopped()}
  }
  // What the person had staged over an environment, as #indexTree has it here: a copy of the repository's own index (at copy) written as a
  // tree, so the repository's index is neither locked nor written. null when there is none to copy or git cannot write it (a merge with
  // conflicts); a restore then leaves the index as it finds it.
  async #remoteIndexTree(environmentId,root,copy,bound){
    try{
      const found=await this.#remoteGit(environmentId,root,["rev-parse","--git-path","index"],{allowFailure:true,bound}),path=found.stdout.trim();
      if(!found.ok||!path)return null;
      if(!(await this.#remoteExec(environmentId,{command:"cp",args:["--",posix.isAbsolute(path)?path:posix.join(root,path),copy],cwd:root,allowFailure:true,maxOutput:64*1024,bound})).ok)return null;
      const written=await this.#remoteGit(environmentId,root,this.#durable(["write-tree"]),{indexPath:copy,allowFailure:true,bound});
      return written.ok&&/^[0-9a-f]{40}([0-9a-f]{24})?$/.test(written.stdout.trim())?written.stdout.trim():null;
    }catch(error){bound?.signal?.throwIfAborted();return null}
  }
  async #createRemote({cwd,threadId=null,label=null,environmentId},bound){
    const info=await this.#remoteGitInfo(environmentId,cwd,bound);if(!info.isGit)return {supported:false,reason:"not_git",environmentId};
    const id=randomUUID(),tmpDir=await this.#remoteTempDir(environmentId,info.root,bound),indexPath=posix.join(tmpDir,"index");
    try{
      const head=await this.#remoteGit(environmentId,info.root,["rev-parse","HEAD"],{allowFailure:true,bound});
      const indexTree=await this.#remoteIndexTree(environmentId,info.root,posix.join(tmpDir,"staged"),bound);
      if(head.ok)await this.#remoteGit(environmentId,info.root,["read-tree","HEAD"],{indexPath,bound});else await this.#remoteGit(environmentId,info.root,["read-tree","--empty"],{indexPath,bound});
      await this.#stageRemoteCheckpoint(environmentId,info.root,indexPath,bound);
      const tree=(await this.#remoteGit(environmentId,info.root,this.#durable(["write-tree"]),{indexPath,bound})).stdout.trim();
      const commitTree=args=>this.#commitTree(gitArgs=>this.#remoteGit(environmentId,info.root,gitArgs,{bound}),args).then(made=>made.stdout.trim());
      const args=["commit-tree",tree,"-m",label||"Trebell Code checkpoint"];if(head.ok)args.push("-p",head.stdout.trim());
      // What was staged rides on the checkpoint as its last parent, as it does here (#captureLocal).
      if(indexTree)args.push("-p",await commitTree(["commit-tree",indexTree,...(head.ok?["-p",head.stdout.trim()]:[]),"-m","Trebell Code checkpoint: the staged files"]));
      const commit=await commitTree(args),ref=`refs/trebell/checkpoints/${id}`;
      await this.#writeRemoteRef(environmentId,info.root,ref,commit,bound.signal);
      const dropped=[],item=this.state.addCheckpoint({id,threadId,root:info.root,commit,ref,label:label||null,environmentId,...(indexTree?{index:indexTree}:{})},dropped);
      this.#forgetRefs(dropped);
      return {supported:true,...item};
    }finally{await this.#cleanupRemoteTemp(environmentId,tmpDir,info.root)}
  }
  async #createLocal({cwd,threadId=null,label=null,environmentId=null},bound){
    const baseEnv=this.#localGitEnv(),captured=await this.#captureLocal(cwd,label,baseEnv,bound);
    if(!captured)return {supported:false,reason:"not_git"};
    const {id,root,commit,index,submodules}=captured,ref=`refs/trebell/checkpoints/${id}`;
    // Each submodule captured gets the checkpoint's ref in its own repository, which keeps its commit as the checkpoint's ref keeps the
    // rest.
    await this.#writeLocalRefs(ref,[...submodules.map(sub=>[sub.root,sub.commit,sub.index||null]),[root,commit,index||null]],baseEnv,bound.late);
    const kept=submodules.map(({path,commit:at,index:staged})=>({path,commit:at,...(staged?{index:staged}:{})}));
    const dropped=[],item=this.state.addCheckpoint({id,threadId,root,commit,ref,label:label||null,environmentId:environmentId||null,...(index?{index}:{}),...(kept.length?{submodules:kept}:{})},dropped);
    this.#forgetRefs(dropped);
    return {supported:true,...item};
  }
  // The refs of checkpoints Trebell no longer keeps go after those asked before, in the background: no turn waits for them.
  #forgetRefs(items){
    if(!items?.length)return this.#forgetting;
    return this.#forgetting=this.#forgetting.then(()=>this.#deleteRefs(items)).catch(()=>{});
  }
  // Settles once the refs asked to go so far are gone, or could not be deleted.
  refsForgotten(){return this.#forgetting}
  // A deleted thread's checkpoints leave what Trebell keeps, with their refs. Settles once those are gone.
  forgetThread(threadId){return this.#forgetRefs(threadId?this.state.removeThreadCheckpoints?.(String(threadId))||[]:[])}
  // The refs of each repository go in one git update-ref --stdin, each delete naming the ref's commit, so a ref moved since stays; a
  // batch git refuses (one of them moved) goes again ref by ref. A checkpoint's folder that is gone (a managed worktree cleaned up) is
  // reached through the repository its worktree was made from, which holds the same refs.
  async #deleteRefs(items){
    const groups=new Map(),add=(environmentId,root,ref,commit)=>{
      const key=JSON.stringify([environmentId,folderKey(root,environmentId)]);
      if(!groups.has(key))groups.set(key,{environmentId,root,refs:[]});
      groups.get(key).refs.push({ref,commit});
    };
    for(const item of items){
      if(!item?.root||!item.commit||!String(item.ref||"").startsWith("refs/trebell/checkpoints/"))continue;
      const environmentId=item.environmentId||null;add(environmentId,item.root,item.ref,item.commit);
      // What was staged keeps its own ref beside the checkpoint's on this computer (#writeLocalRefs); over an environment it is a parent
      // of the checkpoint's commit, which goes with it.
      const local=!this.#usesRemoteIo(environmentId);
      if(local&&item.index)add(environmentId,item.root,stagedRefOf(item.ref),item.index);
      // A submodule the checkpoint captured keeps the same refs in its own repository.
      for(const sub of Array.isArray(item.submodules)?item.submodules:[])if(sub?.path&&sub.commit){
        add(environmentId,join(item.root,sub.path),item.ref,sub.commit);
        if(local&&sub.index)add(environmentId,join(item.root,sub.path),stagedRefOf(item.ref),sub.index);
      }
    }
    for(const {environmentId,root,refs} of groups.values()){
      const folders=[root,...(this.state.projects?.()||[]).filter(project=>project?.managedWorktree?.root&&(project.environmentId||null)===environmentId&&folderKey(project.path,environmentId)===folderKey(root,environmentId)).map(project=>project.managedWorktree.root)];
      await (this.#usesRemoteIo(environmentId)?this.#deleteRemoteRefs(environmentId,folders,refs):this.#deleteLocalRefs(folders,refs)).catch(()=>{});
    }
  }
  async #deleteLocalRefs(folders,refs){
    const env=this.#localGitEnv();
    for(const folder of folders){
      if(!(await this.gitFn(folder,["rev-parse","--git-common-dir"],{env,allowFailure:true}).catch(()=>null))?.ok)continue;
      const batch=await this.gitFn(folder,["update-ref","--stdin"],{env,allowFailure:true,input:refs.map(({ref,commit})=>`delete ${ref} ${commit}\n`).join("")}).catch(()=>null);
      if(!batch?.ok)for(const {ref,commit} of refs)await this.gitFn(folder,["update-ref","-d",ref,commit],{env,allowFailure:true}).catch(()=>{});
      return;
    }
  }
  async #deleteRemoteRefs(environmentId,folders,refs){
    for(const folder of folders){
      if(!(await this.#remoteGit(environmentId,folder,["rev-parse","--git-common-dir"],{allowFailure:true}).catch(()=>null))?.ok)continue;
      for(const {ref,commit} of refs)await this.#remoteGit(environmentId,folder,["update-ref","-d",ref,commit],{allowFailure:true}).catch(()=>{});
      return;
    }
  }
  // The checkpoint taken before a turn, or {supported:false} outside a git repository. The turn waits for it no longer than
  // captureLimitMs (CHECKPOINT_CAPTURE_LIMIT_MS): a capture still going then fails in words the window shows after "Could not create
  // file checkpoint; file restore for this turn is unavailable: ", the answer coming at the limit even while a step no signal stops (a
  // file read on a drive that stalls) still waits. Nothing of such a capture is recorded: one on this computer goes on in the
  // background only to hash the files for the repository's next capture (#captureLocal), and one over an environment stops. Every
  // capture is ended as Trebell closes (close), and one in the background once it has had CHECKPOINT_BACKGROUND_LIMIT_MS.
  async create({cwd,threadId=null,label=null,environmentId=null}){
    if(environmentId&&!this.#remoteProfile(environmentId))throw new Error("Checkpoint environment is unavailable");
    if(this.#closed)throw captureStopped();
    const limit=this.captureLimitMs,late=new AbortController(),stop=new AbortController(),request={cwd,threadId,label,environmentId};
    // detached: the captures of submodules that went on in the background without this checkpoint (#captureSubmodules), which the
    // capture's end waits for.
    const detached=[],bound={late:late.signal,stop:stop.signal,deadline:Date.now()+limit,detached};
    const capture=this.#usesRemoteIo(environmentId)?this.#createRemote(request,{signal:AbortSignal.any([late.signal,stop.signal]),deadline:bound.deadline}):this.#createLocal(request,bound);
    const running={late,stop,done:capture.then(()=>{},()=>{}).then(()=>Promise.all(detached))},backstop=setTimeout(()=>stop.abort(),limit+CHECKPOINT_BACKGROUND_LIMIT_MS);
    backstop.unref?.();this.#captures.add(running);
    running.done.then(()=>{clearTimeout(backstop);this.#captures.delete(running)});
    let timer=null;
    const over=new Promise((_resolve,reject)=>{timer=setTimeout(()=>{late.abort();reject(new Error(`Capturing the files took longer than ${limit/1000} second${limit===1000?"":"s"}, so this turn runs without a file checkpoint.`))},limit)});
    try{return await Promise.race([capture,over])}finally{clearTimeout(timer)}
  }
  // Every capture ended as Trebell closes, each git with every process it started, and nothing more recorded; settles once each capture
  // has ended and removed its files.
  async close(){
    this.#closed=true;
    for(const running of this.#captures){running.late.abort();running.stop.abort()}
    await Promise.all([...this.#captures].map(running=>running.done));
  }
  // The one capture of a repository (key) going on in the background: null when another already is, else the function that ends its
  // turn, which a capture of the repository that starts meanwhile waits for (#captureLocal).
  #claimBackground(key){
    if(this.#background.has(key))return null;
    let release;const done=new Promise(resolve=>{release=resolve});this.#background.set(key,done);
    return ()=>{if(this.#background.get(key)===done)this.#background.delete(key);release()};
  }
  // index-<id>, staged-<id> and compare-index-<id> files (their locks too, and a last capture's file being made, index-<id>.last) in
  // Trebell's own checkpoints folder that no capture of this process uses and that are older than STRAY_CAPTURE_FILE_AGE_MS: what a
  // capture left when Trebell or its git was ended before it could remove them. Looked for at most once in that time. Nothing else in
  // the folder is touched: an undo-<id> folder can hold the bytes of files a restore could not put back.
  async #sweepStrays(dir){
    const now=Date.now();if(now-this.#swept<STRAY_CAPTURE_FILE_AGE_MS)return;this.#swept=now;
    for(const name of await readdir(dir).catch(()=>[])){
      const id=/^(?:index|staged|compare-index)-([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?:\.lock|\.last)?$/.exec(name)?.[1];
      if(!id||this.#inUse.has(id))continue;
      const info=await stat(join(dir,name)).catch(()=>null);
      if(info?.isFile()&&now-info.mtimeMs>STRAY_CAPTURE_FILE_AGE_MS)await rm(join(dir,name),{force:true}).catch(()=>{});
    }
  }
  // The worktree as it is, as a commit of every file add -A takes (tracked and untracked ones, not ignored ones), with the root and the
  // path of the repository's own index; null outside a git repository. Nothing records it: create() gives it a ref and a checkpoint.
  // bound: the capture's {late, stop, deadline}. Once stop aborts, git is ended with every process it started. Once late aborts (the
  // turn no longer waits for the capture), the capture goes on only to hash the files into its index, which it keeps as the
  // repository's last capture, so the next one starts from it (#keepLastCapture), and ends without a commit: a repository whose capture
  // takes longer than the limit still gets its checkpoints on the turns after. One capture of a repository goes on so at a time
  // (#claimBackground): another past its limit then is stopped, and one that starts meanwhile waits for it, its own limit running.
  // deadline: when the capture has to be done, by which the submodules it goes into must be (#captureSubmodules).
  async #captureLocal(cwd,label,baseEnv,{late,stop,deadline,detached}){
    // One rev-parse gives the root, the repository's own index and HEAD; an unborn branch prints the first two and exits 1.
    const found=await this.gitFn(cwd,["rev-parse","--show-toplevel","--git-path","index","--verify","-q","HEAD"],{allowFailure:true,env:baseEnv,signal:stop});
    const [root="",repositoryIndex="",headLine=""]=String(found.stdout||"").split(/\r?\n/).map(line=>line.trim());
    if(!root||!repositoryIndex||(!found.ok&&found.code!==1)) return null;
    const info={root},head={ok:found.ok&&Boolean(headLine),stdout:headLine},key=folderKey(root,null);
    // A capture of this repository going on in the background, or one keeping what it read for the next, is waited for: what it keeps is
    // what this capture starts from.
    for(let running;(running=this.#background.get(key)||this.#keeping.get(key))&&!late.aborted;)await Promise.race([running,new Promise(resolve=>late.addEventListener("abort",resolve,{once:true}))]);
    if(late.aborted)throw captureStopped();
    const own=new AbortController(),signal=AbortSignal.any([stop,own.signal]);
    let release=null;
    const onLate=()=>{if(!release)release=this.#claimBackground(key);if(!release)own.abort()};
    late.addEventListener("abort",onLate,{once:true});
    // The submodules with work of their own (#changedSubmodules), asked while the repository's own files are hashed.
    const changedSubmodules=lstatOrNull(join(info.root,".gitmodules")).then(found=>found?this.#changedSubmodules(info.root,baseEnv,signal):new Set(),()=>new Set());
    const id=randomUUID();this.#inUse.add(id);
    const tmpDir=join(trebellHome(this.env),"checkpoints");
    const indexPath=join(tmpDir,`index-${id}`),lastPath=this.#lastCaptureIndex(info.root);
    const childEnv={...baseEnv,GIT_INDEX_FILE:indexPath};
    const source=resolve(cwd,repositoryIndex);
    // Whether the repository is a sparse checkout, asked only of an index whose flagged entries are all skip-worktree (seedIndex). Only
    // git's "true" lets such an index seed the capture: add -A leaves the files a sparse checkout leaves out as HEAD has them, with the
    // flag or without it, and anywhere else the flag keeps add -A from reading a file that changed, so the capture reads HEAD afresh.
    const sparse=()=>this.gitFn(info.root,["config","--type=bool","core.sparseCheckout"],{allowFailure:true,env:baseEnv,signal}).then(answer=>answer.ok&&String(answer.stdout||"").trim()==="true",()=>false);
    // seconds: the repository index's time, to the second; clock: the time on the worktree's own clock before add -A reads the files,
    // which the index being made is judged by and the untracked entries this capture keeps are judged by next time (#carryUntracked);
    // tracked: the index read-tree made from HEAD, whose names are the tracked files (#keepLastCapture); staged: the repository's own
    // index as the capture first read it, whose tree is what was staged (#indexTree).
    let carried=false,seconds=null,clock=null,tracked=null,staged=null;
    // git trusts an entry's stat data only when the entry is older than the index file it reads, and compares the content of one as
    // new as that file (racily clean: written again in the same second, at the same size). The copy takes the repository index's time,
    // to the second and read before the content, so those entries are compared as git status compares them.
    const prepare=async carry=>{
      const known=await stat(source).catch(()=>null);seconds=known?Math.floor(known.mtimeMs/1000):null;
      const bytes=known?await readFile(source).catch(()=>null):null;staged??=bytes;
      const seed=head.ok&&bytes?await seedIndex(bytes,sparse).then(async buffer=>{
        if(!buffer)return false;
        await writeFile(indexPath,buffer);await utimes(indexPath,seconds,seconds);return true;
      }).catch(()=>rm(indexPath,{force:true}).then(()=>false,()=>false)):false;
      if(seed)await this.#captureGit(info.root,["read-tree","--reset","HEAD"],{env:childEnv,signal});
      else if(head.ok) await this.#captureGit(info.root,["read-tree","HEAD"],{env:childEnv,signal}); else await this.#captureGit(info.root,["read-tree","--empty"],{env:childEnv,signal});
      await this.#versionTwo(info.root,indexPath,childEnv,signal);
      tracked=await readFile(indexPath).then(entryTable,()=>null);
      // Taken in the folder of the repository's own index, the clock git judges its tracked files by; else that index's time, earlier.
      clock=await Promise.resolve().then(()=>this.folderTimeFn(dirname(source))).catch(()=>null)??known?.mtimeMs??null;
      carried=carry&&Boolean(tracked)&&await this.#carryUntracked(info.root,indexPath,lastPath,childEnv,signal,tracked);
      // add -A judges every entry by the index file's time, which is now on the worktree's clock: the files read-tree already compared
      // with the repository index's time, and the carried ones, whose own capture's clock judged them (#carryUntracked).
      if(clock!=null)await utimes(indexPath,clock/1000,clock/1000).catch(()=>{});
      await this.#stageCheckpoint(info.root,childEnv,signal);
      // Past the limit the files are hashed, and no tree is made of them.
      return late.aborted?null:(await this.#captureGit(info.root,this.#durable(["write-tree"]),{env:childEnv,signal})).stdout.trim();
    };
    // Past the limit, once the files are hashed: the index kept for the next capture, and nothing more made. A capture that ends in
    // time keeps it after its answer (keeping), so the turn does not wait for it, and its files go once it is kept.
    const keep=()=>this.keepLastFn({indexPath,lastPath,tracked,clock});
    const endLate=async()=>{await keep();throw captureStopped()};
    let keeping=null;
    try{
      await mkdir(tmpDir,{recursive:true});
      let tree;
      try{tree=await prepare(true)}
      catch(error){
        // An object a carried entry names can be gone (git prunes one no checkpoint holds any more): the capture starts again without
        // the last capture's files, whose index goes.
        if(!carried||signal.aborted)throw error;
        await rm(lastPath,{force:true}).catch(()=>{});
        tree=await prepare(false);
      }
      if(late.aborted)return await endLate();
      const indexTree=await this.#indexTree(info.root,staged,tracked,baseEnv,signal,join(tmpDir,`staged-${id}`));
      if(late.aborted)return await endLate();
      const commitTree=args=>this.#commitTree(gitArgs=>this.#captureGit(info.root,gitArgs,{env:childEnv,signal}),args).then(made=>made.stdout.trim());
      const args=["commit-tree",tree,"-m",label||"Trebell Code checkpoint"];
      if(head.ok) args.push("-p",head.stdout.trim());
      // What was staged is kept by a ref of its own, written with the checkpoint's (#writeLocalRefs).
      // The checkpoint's commit, a durable write, timed: each ref written after the submodules takes about as long (#captureSubmodules).
      const writing=performance.now(),commit=await commitTree(args),writeMs=performance.now()-writing;
      if(late.aborted)return await endLate();
      const submodules=await this.#captureSubmodules(info.root,await changedSubmodules,indexPath,label,baseEnv,{late,stop:signal,deadline,detached},writeMs);
      if(late.aborted)return await endLate();
      if(detached){
        const kept=keeping=keep();this.#keeping.set(key,kept);
        kept.then(()=>{if(this.#keeping.get(key)===kept)this.#keeping.delete(key)});
      }else await keep();
      return {id,root:info.root,commit,...(indexTree?{index:indexTree}:{}),submodules,repositoryIndex:source};
    }finally{
      late.removeEventListener("abort",onLate);
      // git has ended by now (git-service run waits for every process a stopped command started), so nothing writes these again.
      const cleanUp=async()=>{
        await changedSubmodules;
        for(const path of [indexPath,indexPath+".lock",indexPath+".last"])await rm(path,{force:true}).catch(()=>{});
        this.#inUse.delete(id);release?.();
        await this.#sweepStrays(tmpDir);
      };
      if(keeping)detached.push(keeping.then(cleanUp,cleanUp));else await cleanUp();
    }
  }
  // Where a repository's last capture keeps its untracked entries (#keepLastCapture): one file a folder, named by the folder as Trebell
  // compares one.
  #lastCaptureIndex(root){return join(trebellHome(this.env),"checkpoints","last-"+createHash("sha1").update(folderKey(root,null)).digest("hex").slice(0,20)+".index")}
  // A capture's index of version 4 (a repository with index.version=4 or feature.manyFiles) written again as version 2, the one Trebell
  // reads entries from in place (checkpoint-index entryTable); git keeps an index's version when it writes the index again.
  async #versionTwo(root,indexPath,childEnv,signal){
    const header=Buffer.alloc(8),handle=await open(indexPath,"r").catch(()=>null);if(!handle)return;
    try{await handle.read(header,0,8,0)}finally{await handle.close()}
    if(header.toString("latin1",0,4)==="DIRC"&&header.readUInt32BE(4)===4)await this.#captureGit(root,["update-index","--index-version","2"],{env:childEnv,signal});
  }
  // What the repository's next capture starts from (#carryUntracked): this capture's untracked entries, the ones the index read-tree
  // made from HEAD lacks (tracked), with their stat data and clock, the time on the worktree's own clock before add -A read them, in a
  // file of their own (checkpoint-index untrackedIndex) a few kilobytes for most repositories, where the whole index was tens of
  // megabytes in a large one, found with no git process. It is written whole, then put in place; only the LAST_CAPTURES_KEPT
  // repositories captured most lately keep theirs, and one that cannot be made leaves the one before it, whose entries carry their own
  // clock.
  async #keepLastCapture(indexPath,lastPath,{tracked,clock}){
    const made=indexPath+".last";
    try{
      if(clock==null||!tracked)return;
      const table=await readFile(indexPath).then(entryTable);if(!table||table.hashSize!==tracked.hashSize)return;
      await writeFile(made,await untrackedIndex(table,tracked,clock));await rename(made,lastPath);
    }catch{return}
    finally{await rm(made,{force:true}).catch(()=>{})}
    const dir=dirname(lastPath),kept=(await readdir(dir).catch(()=>[])).filter(name=>/^last-[0-9a-f]+\.index$/.test(name));
    if(kept.length<=LAST_CAPTURES_KEPT)return;
    const dated=await Promise.all(kept.map(async name=>({name,at:(await stat(join(dir,name)).catch(()=>null))?.mtimeMs??0})));
    for(const {name} of dated.sort((a,b)=>b.at-a.at).slice(LAST_CAPTURES_KEPT))await rm(join(dir,name),{force:true}).catch(()=>{});
  }
  // The last capture's untracked entries (its own file at lastPath, carryCandidates) taken into the index being made, with their stat
  // data, so add -A reads only the files that changed: only those git would add now (one ignored since is left out, git check-ignore).
  // For untracked files Trebell relies on git's own stat rules, the ones git applies to the person's tracked files: a file written again
  // with its size kept and an older modification time put back (as cp -p, tar or unzip can leave it) is taken as unchanged, as git
  // takes a tracked file so changed. What git does find is a file written again as it was read, in the same tick of its file system's
  // clock (racily clean), by comparing an entry's time with the time its stat data was read after. For a carried entry that is its own
  // capture's clock, read from a file made in the repository's git folder just before that capture's add -A, so that it ticks as coarsely
  // as the worktree's times do (a second, or two on FAT): an entry not older than it loses its times here and is read again. The clock of
  // Trebell's home, where the index file is, is never the one: it can be another drive, a network share or a WSL path whose clock lags or
  // leads the worktree's; nor is the repository index's time, older than most untracked files, which made add -A read every one of them
  // again on every capture. Whether any entry was taken.
  // current: the index read-tree made, at indexPath.
  async #carryUntracked(root,indexPath,lastPath,childEnv,signal,current){
    const last=await readFile(lastPath).then(entryTable,()=>null),since=last?indexClock(last):null;if(!last?.count||since==null)return false;
    const candidates=await carryCandidates(current,last);if(!candidates.length)return false;
    const checked=await this.#captureGit(root,["check-ignore","-z","--stdin","--no-index"],{env:childEnv,signal,allowFailure:true,input:nameList(last,candidates)});
    // check-ignore exits 1 when it finds none ignored, and 128 when it cannot tell.
    if(!checked.ok&&checked.code!==1)return false;
    const ignored=new Set(String(checked.stdout||"").split("\0").filter(Boolean)),kept=candidates.filter(({entry})=>!ignored.has(entryName(last,entry).toString("utf8")));
    if(!kept.length)return false;
    for(const {entry} of kept){
      const at=last.at[entry],read=last.buffer.readUInt32BE(at+8)*1000+last.buffer.readUInt32BE(at+12)/1e6;
      if(read>=since)last.buffer.fill(0,at,at+16);
    }
    const parts=mergedIndex(current,last,kept),handle=await open(indexPath,"w");
    try{for(let at=0;at<parts.length;at+=512)await handle.writev(parts.slice(at,at+512))}finally{await handle.close()}
    return true;
  }
  // The repository's own index (bytes, as the capture read it) as a tree: what the person had staged when the checkpoint was taken,
  // which a restore puts back (#putIndexBack). With nothing staged (the index holds what HEAD holds, checkpoint-index sameEntries) it is
  // HEAD's tree, which the index read-tree made from HEAD names (tracked, wholeTree), and no git process is started for it. Else it is
  // written from a copy (at copy), so the repository's own index is neither locked nor written. null for an index git cannot write a
  // tree of (a merge with conflicts), and for no index file at all: then a restore leaves the index as it is.
  async #indexTree(root,bytes,tracked,baseEnv,signal,copy){
    if(!bytes)return null;
    if(tracked&&await sameEntries(await entryTable(bytes),tracked)){const head=wholeTree(tracked);if(head)return head}
    try{
      await writeFile(copy,bytes);
      const written=await this.#captureGit(root,this.#durable(["write-tree"]),{env:{...baseEnv,GIT_INDEX_FILE:copy},signal,allowFailure:true});
      return written.ok&&String(written.stdout||"").trim()||null;
    }finally{await rm(copy,{force:true}).catch(()=>{});await rm(copy+".lock",{force:true}).catch(()=>{})}
  }
  // The submodules of the repository at root that hold work of their own, as git status --porcelain=v2 marks them: S, then M for
  // modified tracked files or U for untracked ones (C alone, a submodule at another commit and nothing else, is not work of its own).
  // --ignore-submodules=none sees past a submodule's own ignore setting, the repository's own untracked files are not looked for, and
  // the repository's index is not written (GIT_OPTIONAL_LOCKS=0). null when git cannot tell.
  async #changedSubmodules(root,baseEnv,signal){
    const status=await this.gitFn(root,["status","--porcelain=v2","-z","--no-renames","--ignore-submodules=none","--untracked-files=no"],{env:{...baseEnv,GIT_OPTIONAL_LOCKS:"0"},signal,allowFailure:true,maxBuffer:64*1024*1024}).catch(()=>null);
    if(!status?.ok)return null;
    const changed=new Set();
    for(const record of String(status.stdout||"").split("\0")){
      // "1 <XY> <sub> <mH> <mI> <mW> <hH> <hI> <path>", or for an unmerged path "u <XY> <sub> <m1> <m2> <m3> <mW> <h1> <h2> <h3> <path>".
      const kind=record.slice(0,2),fields=record.split(" "),sub=fields[2]||"",at=kind==="1 "?8:kind==="u "?10:-1;
      if(at>0&&sub[0]==="S"&&(sub[2]==="M"||sub[3]==="U"))changed.add(fields.slice(at).join(" "));
    }
    return changed;
  }
  // The submodules with work of their own (changed, #changedSubmodules; with no answer, every one the capture's index at indexPath
  // names) that are checked out in the worktree just captured, each captured in its own repository as the worktree was: the checkpoint's
  // tree names only the commit a submodule is at, so a change in its files was neither kept nor put back. One with nothing of its own is
  // not captured, and a restore leaves it as it is. Each is {path (from root), root, commit, index}, a submodule's own submodules after
  // it. The refs are written once every submodule is captured, one a repository (#writeLocalRefs), so the time kept for them before the
  // deadline grows with how many there are, each taking about what this capture's own durable write took (writeMs). A submodule is begun
  // only while there is time for it and every ref; one still going when that time is up is left out of this checkpoint and goes on in
  // the background, as a capture past its limit does, so it is quick the next time (detached, which the capture's end waits for).
  async #captureSubmodules(root,changed,indexPath,label,baseEnv,{late,stop,deadline,detached},writeMs){
    let paths=changed?[...changed].sort((a,b)=>Buffer.compare(Buffer.from(a),Buffer.from(b))):null;
    if(!paths){
      const index=readIndex(await readFile(indexPath).catch(()=>Buffer.alloc(0)));if(!index)return [];
      paths=index.entries.filter(entry=>(entry.mode&0o170000)===0o160000&&!(entry.flags&STAGE)&&isUtf8(entry.name)).map(entry=>entry.name.toString("utf8"));
    }
    const perRef=Math.max(REF_WRITE_LEAST_MS,writeMs)*REF_WRITE_MARGIN,found=[];
    for(const path of paths){
      // Room for this submodule's ref and every one before it, the repository's own among them.
      const until=deadline-(found.length+2)*perRef;
      if(late.aborted||Date.now()>=until)break;
      const subRoot=join(root,path);
      if(!await lstatOrNull(join(subRoot,".git")))continue;
      const cut=new AbortController(),relay=()=>cut.abort(),timer=setTimeout(()=>cut.abort(),until-Date.now()),left=new Promise(resolve=>cut.signal.addEventListener("abort",()=>resolve(null),{once:true}));
      late.addEventListener("abort",relay,{once:true});
      const capture=this.#captureLocal(subRoot,label,baseEnv,{late:cut.signal,stop,deadline:until,detached});
      detached?.push(capture.then(()=>{},()=>{}));
      try{
        const sub=await Promise.race([capture,left]);
        if(sub?.commit)found.push({path,root:sub.root,commit:sub.commit,...(sub.index?{index:sub.index}:{})},...sub.submodules.map(inner=>({...inner,path:path+"/"+inner.path})));
      }catch(error){if(stop.aborted)throw error}
      finally{clearTimeout(timer);late.removeEventListener("abort",relay)}
    }
    return found;
  }
  list(threadId=null){return this.state.checkpoints(threadId);}
  link(id,patch){return this.state.updateCheckpoint(id,patch);}
  async #changedPathsRemote(cp){
    const environmentId=cp.environmentId,info=await this.#remoteGitInfo(environmentId,cp.root);if(!info.isGit)throw new Error("Checkpoint repository is unavailable");
    const tmpDir=await this.#remoteTempDir(environmentId,info.root),indexPath=posix.join(tmpDir,"index");
    try{
      await this.#remoteGit(environmentId,info.root,["read-tree",cp.commit],{indexPath});
      await this.#remoteGit(environmentId,info.root,["update-index","--refresh"],{indexPath,allowFailure:true});
      const modified=await this.#remoteGit(environmentId,info.root,["diff-files","--name-only","-z","--"],{indexPath});
      const untracked=await this.#remoteGit(environmentId,info.root,["ls-files","--others","--exclude-standard","-z","--"],{indexPath});
      const checkpointTree=await this.#remoteGit(environmentId,info.root,["ls-tree","-r","--name-only","-z",cp.commit]);
      const normalizePaths=value=>String(value||"").split("\0").map(item=>item.replace(/\\/g,"/").trim()).filter(Boolean),trackedAtCheckpoint=new Set(normalizePaths(checkpointTree.stdout));
      const paths=[...new Set([...normalizePaths(modified.stdout),...normalizePaths(untracked.stdout).filter(path=>!trackedAtCheckpoint.has(path))])].sort((a,b)=>a.localeCompare(b));
      return {checkpoint:cp,root:info.root,paths};
    }finally{await this.#cleanupRemoteTemp(environmentId,tmpDir,info.root)}
  }
  async changedPaths(id,{threadId=null}={}){
    const cp=this.state.checkpoints().find(item=>item.id===id);
    if(!cp)throw new Error("Checkpoint not found");
    if(threadId&&cp.threadId!==threadId)throw new Error("Checkpoint change inspection is allowed only from the thread that created this checkpoint.");
    if(this.#usesRemoteIo(cp.environmentId))return this.#changedPathsRemote(cp);
    const baseEnv=this.#localGitEnv(),info=await this.gitInfoFn(cp.root,{env:baseEnv});
    if(!info.isGit)throw new Error("Checkpoint repository is unavailable");
    const tmpDir=join(trebellHome(this.env),"checkpoints");
    await mkdir(tmpDir,{recursive:true});
    const indexPath=join(tmpDir,`compare-index-${randomUUID()}`);
    const childEnv={...baseEnv,GIT_INDEX_FILE:indexPath};
    try{
      await this.#captureGit(info.root,["read-tree",cp.commit],{env:childEnv});
      await this.gitFn(info.root,["update-index","--refresh"],{env:childEnv,allowFailure:true});
      const [modified,untracked,checkpointTree]=await Promise.all([
        this.#captureGit(info.root,["diff-files","--name-only","-z","--"],{env:childEnv}),
        this.#captureGit(info.root,["ls-files","--others","--exclude-standard","-z","--"],{env:childEnv}),
        this.#captureGit(info.root,["ls-tree","-r","--name-only","-z",cp.commit],{env:childEnv}),
      ]);
      const normalizePaths=value=>String(value||"").split("\0").map(item=>item.replace(/\\/g,"/").trim()).filter(Boolean);
      const trackedAtCheckpoint=new Set(normalizePaths(checkpointTree.stdout));
      const paths=[...new Set([
        ...normalizePaths(modified.stdout),
        ...normalizePaths(untracked.stdout).filter(path=>!trackedAtCheckpoint.has(path)),
      ])].sort((a,b)=>a.localeCompare(b));
      return {checkpoint:cp,root:info.root,paths};
    }finally{
      await rm(indexPath,{force:true}).catch(()=>{});
      await rm(indexPath+".lock",{force:true}).catch(()=>{});
    }
  }
  // The files of a checkpoint reached over an environment go back in root, the folder restorableFolder answered: git restore writes
  // them without staging them, and goes into no submodule (RESTORE_TOP_ONLY). Then the index: one the checkpoint recorded is put back as
  // it was (#putRemoteIndexBack), so only what was staged then is staged ("as recorded"); with none recorded, or an environment that
  // cannot take the list of entries on its input, it stays as the restore found it ("as found").
  async #restoreRemote(cp,root){
    const environmentId=cp.environmentId,info=await this.#remoteGitInfo(environmentId,root);if(!info.isGit)throw new Error("Checkpoint repository is unavailable");
    await this.#remoteGit(environmentId,root,["restore","--source",cp.commit,"--worktree",...RESTORE_TOP_ONLY,"--","."]);
    const trackedAtCheckpoint=new Set(String((await this.#remoteGit(environmentId,root,["ls-tree","-r","--name-only","-z",cp.commit])).stdout||"").split("\0").filter(Boolean));
    const untracked=String((await this.#remoteGit(environmentId,root,["ls-files","--others","--exclude-standard","-z"])).stdout||"").split("\0").filter(Boolean);
    for(const rel of untracked){if(trackedAtCheckpoint.has(rel))continue;await this.#remoteExec(environmentId,{command:"rm",args:["-rf","--",rel],cwd:root,allowFailure:true,timeoutMs:30000,maxOutput:64*1024})}
    const recorded=Boolean(cp.index)&&await this.#putRemoteIndexBack(environmentId,root,cp.index);
    return {ok:true,checkpoint:cp,index:recorded?"as recorded":"as found",info:await this.#remoteGitInfo(environmentId,root)};
  }
  // #putIndexBack over an environment: whether the index now holds what it held when the checkpoint was taken.
  async #putRemoteIndexBack(environmentId,root,indexTree){
    const diff=await this.#remoteRaw(environmentId,{command:"git",args:["diff-index","--cached","-z","--no-renames",indexTree,"--"],cwd:root});
    if(!diff?.ok)return false;
    const entries=indexInfo(diff.stdout);if(!entries.length)return true;
    return Boolean((await this.#remoteRaw(environmentId,{command:"git",args:["update-index","-z","--index-info"],cwd:root,input:entries.join("\0")+"\0"}))?.ok);
  }
  // The worktree made to match a checkpoint (cp: its commit, and the index it recorded) for every path git does not ignore, through a
  // copy of the index the restore found, so the repository's own index is not written there: each file the commit holds is written as
  // it holds it, one flagged assume-unchanged or (outside a sparse checkout, which leaves its skip-worktree files out) skip-worktree
  // too, and a tracked file it lacks is removed, as is each untracked file it lacks that was kept (#keepTree) before. A file that
  // appeared since (a turn that started meanwhile wrote it) stays, and a file that could not be removed fails the restore. Then the
  // index: one the checkpoint recorded is put back as it was (#putIndexBack), so only what was staged then is staged; with none
  // recorded (a checkpoint taken before Trebell recorded it) it stays as the restore found it.
  async #restoreLocalTree(root,cp,baseEnv,kept){
    const copy=join(kept.dir,"index-"+randomUUID());
    try{
      if(kept.index)await writeFile(copy,kept.index);
      await this.gitFn(root,["restore","--source",cp.commit,"--worktree",...RESTORE_TOP_ONLY,...(kept.sparse?[]:["--ignore-skip-worktree-bits"]),"--","."],{env:{...baseEnv,GIT_INDEX_FILE:copy}});
    }finally{await rm(copy,{force:true}).catch(()=>{});await rm(copy+".lock",{force:true}).catch(()=>{})}
    const tracked=new Set(String((await this.gitFn(root,["ls-tree","-r","--name-only","-z",cp.commit],{env:baseEnv})).stdout||"").split("\0").filter(Boolean)),failed=[];
    for(const file of kept.files)if(file.untracked&&!tracked.has(file.rel))await rm(join(root,file.rel),{force:true}).catch(error=>failed.push(file.rel+" ("+(error?.code||error?.message||error)+")"));
    if(failed.length)throw new Error("Could not remove "+listed(failed)+".");
    if(cp.index)await this.#putIndexBack(root,cp.index,baseEnv);
  }
  // The repository's index made to hold what it held when the checkpoint was taken (indexTree, the tree of it): each entry that differs
  // from that is set as it was then, or taken out, and every other entry stays as it is, with its flags and the stat data git keeps
  // for it.
  async #putIndexBack(root,indexTree,baseEnv){
    const entries=indexInfo((await this.#captureGit(root,["diff-index","--cached","-z","--no-renames",indexTree,"--"],{env:baseEnv,maxBuffer:64*1024*1024})).stdout);
    if(entries.length)await this.#captureGit(root,["update-index","-z","--index-info"],{env:baseEnv,input:entries.join("\0")+"\0"});
  }
  // What a restore to a commit can change in the repository at root, kept before it so that it can be put back exactly: every path whose
  // index entry differs from the commit's (diff-index --cached), whose file differs from its index entry by stat or content (diff-files,
  // not refreshed, so a file touched since the index last read it counts too), every untracked file, and every file flagged
  // assume-unchanged, or skip-worktree outside a sparse checkout, which diff-files passes over and the restore writes all the same: each
  // copied as it is on disk (no line-ending conversion or clean filter, as a commit of them had), into dir under names from prefix, or
  // noted as absent; and the index's own bytes. A nested repository (an untracked folder with its own .git, which ls-files names with a
  // slash) cannot be kept.
  async #keepTree(root,commit,baseEnv,dir,prefix){
    const paths=async args=>String((await this.#captureGit(root,args,{env:baseEnv})).stdout||"").split("\0").filter(Boolean);
    const [indexPath,staged,changed,untracked,sparse]=await Promise.all([
      this.#captureGit(root,["rev-parse","--git-path","index"],{env:baseEnv}).then(found=>resolve(root,String(found.stdout||"").trim())),
      paths(["diff-index","--cached","--name-only","-z","--no-renames",commit,"--"]),
      paths(["diff-files","--name-only","-z","--no-renames","--"]),
      paths(["ls-files","--others","--exclude-standard","-z","--"]),
      this.gitFn(root,["config","--type=bool","core.sparseCheckout"],{env:baseEnv,allowFailure:true}).then(answer=>answer.ok&&String(answer.stdout||"").trim()==="true",()=>false),
    ]);
    const index=await readFile(indexPath).catch(error=>{if(error?.code==="ENOENT")return null;throw error});
    const flagged=(index&&readIndex(index)?.entries||[]).filter(entry=>!(entry.flags&STAGE)&&(entry.flags&ASSUME_UNCHANGED||!sparse&&entry.ext&SKIP_WORKTREE)&&isUtf8(entry.name)).map(entry=>entry.name.toString("utf8"));
    const untrackedFiles=new Set(untracked),files=[];
    for(const rel of new Set([...staged,...changed,...untracked,...flagged]))if(!rel.endsWith("/"))files.push({...await keepFile(root,rel,join(dir,prefix+files.length)),untracked:untrackedFiles.has(rel)});
    return {root,files,indexPath,index,sparse};
  }
  // The repository's own files (#keepTree), and those of each submodule the restore goes into (nested, added by restore), kept for a
  // while: Edit from here takes a restore back only when the rewind that follows it is refused.
  async #keepLocal(root,commit,threadId,baseEnv){
    const id=randomUUID(),dir=join(trebellHome(this.env),"checkpoints","undo-"+id);
    await mkdir(dir,{recursive:true});
    let tree;
    try{tree=await this.#keepTree(root,commit,baseEnv,dir,"")}
    catch(error){await rm(dir,{recursive:true,force:true}).catch(()=>{});throw error}
    const now=Date.now(),kept={id,threadId,dir,...tree,nested:[],keptAt:now};
    for(const entry of [...this.#undos.values()])if(now-entry.keptAt>RESTORE_UNDO_KEEP_MS)this.#forget(entry);
    this.#undos.set(kept.id,kept);
    while(this.#undos.size>RESTORE_UNDO_KEEP_COUNT)this.#forget(this.#undos.values().next().value);
    return kept;
  }
  #forget(kept){this.#undos.delete(kept.id);void rm(kept.dir,{recursive:true,force:true}).catch(()=>{})}
  // Every kept file as it was (its own bytes and mode, a link, or absent), then the index's own bytes, in the repository and in each
  // submodule kept with it, going on past one that cannot be put back (another program holds it); a file that already is as it was (the
  // restore could not replace it) counts as put back. A restore that went through noted each file as it left it (restored): one changed
  // since then (a turn's own work) is left as it is. Answers the files that could not be put back (failed) and the ones left
  // (changedSince), each named from the repository's own folder.
  async #putBack(kept){
    const failed=[],changedSince=[];
    for(const tree of [kept,...kept.nested]){
      const named=rel=>tree===kept?rel:tree.path+"/"+rel;
      for(const file of tree.files){
        try{
          if(await isKept(tree.root,file))continue;
          if(tree.restored&&fileState(await lstatOrNull(join(tree.root,file.rel)))!==tree.restored.get(file.rel)){changedSince.push(named(file.rel));continue}
          await putFileBack(tree.root,file);
        }catch(error){failed.push(named(file.rel)+" ("+(error?.code||error?.message||error)+")")}
      }
      try{if(tree.index)await writeFile(tree.indexPath,tree.index);else await rm(tree.indexPath,{force:true})}
      catch(error){failed.push((tree===kept?"the index":"the index of "+tree.path)+" ("+(error?.code||error?.message||error)+")")}
    }
    return {failed,changedSince};
  }
  // The files go back to the checkpoint, or stay exactly as they were: a restore that fails part-way (git restore wrote some files
  // and stopped, a file could not be removed) puts back what it changed, and the error says whether that worked (filesPutBack). The
  // answer's undoId takes the restore back (undoRestore), and its index says what the repository's index is now: the one the
  // checkpoint recorded ("as recorded"), or, for a checkpoint that recorded none, the one the restore found ("as found"). Each submodule
  // the checkpoint captured (submodules) goes back too, in its own repository, when it is still checked out there; one it did not
  // capture is left as it is.
  async restore(id,{threadId=null}={}){
    const cp=this.state.checkpoints().find(item=>item.id===id);
    if(!cp) throw new Error("Checkpoint not found");
    const remote=this.#usesRemoteIo(cp.environmentId),folder=await restorableFolder(this.state,cp,threadId,remote?cp.environmentId:null);
    if(remote)return this.#restoreRemote(cp,folder);
    const baseEnv=this.#localGitEnv(),info=await this.gitInfoFn(cp.root,{env:baseEnv});
    if(!info.isGit) throw new Error("Checkpoint repository is unavailable");
    const kept=await this.#keepLocal(cp.root,cp.commit,threadId,baseEnv);
    try{
      for(const [at,sub] of (Array.isArray(cp.submodules)?cp.submodules:[]).entries()){
        const subRoot=join(cp.root,sub.path);if(!sub?.commit||!await lstatOrNull(join(subRoot,".git")))continue;
        kept.nested.push({...await this.#keepTree(subRoot,sub.commit,baseEnv,kept.dir,"s"+at+"-"),dir:kept.dir,path:sub.path,checkpoint:sub});
      }
    }catch(error){this.#forget(kept);throw error}
    const trees=[kept,...kept.nested];
    try{
      await this.#restoreLocalTree(cp.root,cp,baseEnv,kept);
      for(const tree of kept.nested)await this.#restoreLocalTree(tree.root,tree.checkpoint,baseEnv,tree);
      for(const tree of trees){tree.restored=new Map();for(const file of tree.files)tree.restored.set(file.rel,fileState(await lstatOrNull(join(tree.root,file.rel))))}
    }catch(error){
      for(const tree of trees)tree.restored=null;
      const message=error?.message||String(error),{failed}=await this.#putBack(kept);
      if(failed.length){this.#undos.delete(kept.id);throw Object.assign(new Error(message+" Putting the files back as they were failed too, for "+listed(failed)+"; their bytes are kept in "+kept.dir+".",{cause:error}),{filesPutBack:false})}
      this.#forget(kept);
      throw Object.assign(new Error(message,{cause:error}),{filesPutBack:true});
    }
    return {ok:true,checkpoint:cp,undoId:kept.id,index:cp.index?"as recorded":"as found",info:await this.gitInfoFn(cp.root,{env:baseEnv})};
  }
  // Takes a restore back, once: every file as it was before it, the index too, except a file changed since the restore (a turn that
  // started meanwhile), which keeps that change and is named (changedSince). Edit from here does so when the harness refuses the
  // rewind that follows the restore, so the files never stay at the checkpoint with the conversation as it was.
  async undoRestore(undoId,{threadId=null}={}){
    const kept=this.#undos.get(String(undoId||""));
    if(!kept)throw new Error("The files from before this restore are no longer kept.");
    if(!threadId||kept.threadId!==threadId)throw new Error("A restore can be taken back only from the thread that made it.");
    // One that could not put every file back stays kept, so it can be taken back again.
    const {failed,changedSince}=await this.#putBack(kept);
    if(failed.length)throw new Error("Could not put every file back as it was: "+listed(failed)+".");
    this.#forget(kept);
    return {ok:true,...(changedSince.length?{changedSince}:{})};
  }
}
