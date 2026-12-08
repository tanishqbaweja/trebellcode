import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { basename, delimiter, dirname, isAbsolute, join, posix, resolve } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { lstat, mkdir, readFile, readdir, readlink, realpath, rename, rmdir, stat, symlink } from "node:fs/promises";
import { homedir } from "node:os";

const execFileAsync=promisify(execFile);

// git follows a refusal with hint: lines for a person at a terminal: the commands to run next and the setting that turns the hint
// off ("Disable this message with …"). A failure says git's reason without them; one that is all hints keeps them. A color git was
// set to give its hints (color.advice=always) is taken off first, so they are known as hints too.
// Some refusals the Git panel meets often give their reason only in those hints, or only as commands to type, so these say it in
// plain words instead: a Pull from a branch that has diverged or has no upstream, and anything from no branch at all.
const PLAIN_REASONS=[
  {test:/^fatal: Not possible to fast-forward, aborting\.$/m,reason:"This branch and its upstream have diverged, each with commits the other does not have."},
  {test:/^There is no tracking information for the current branch\.$/m,reason:"This branch has no upstream yet. Push it first to create one."},
  {test:/^(?:fatal: )?You are not currently on a branch\.$/m,reason:"Not on a branch: switch to a branch first."},
];
// A Push that the branch on the remote is ahead of. git push reports each ref on a line of its own (git-push(1), OUTPUT):
// " <flag> <summary> <from> -> <to> (<reason>)". A ref git did not send at all has the flag "!" and the summary "[rejected]", and two
// of git's reasons for that mean the branch on the remote holds commits the pushed one lacks: "non-fast-forward" (this branch is
// behind it or has diverged from it) and "fetch first" (commits this repository has not even fetched). git says so only in its
// hints, so the Git panel says it in plain words, ahead of git's own lines, which name the branch and the remote.
const REMOTE_AHEAD_REASONS=new Set(["non-fast-forward","fetch first"]);
const REMOTE_AHEAD="The branch on the remote holds commits that are not in this branch yet. Bring them in first, then push.";
const remoteAheadLine=line=>line.startsWith(" ! [rejected] ")&&line.endsWith(")")&&REMOTE_AHEAD_REASONS.has(line.slice(line.lastIndexOf("(")+1,-1));
export function gitReason(text){
  const all=String(text??"").replace(/\x1b\[[0-9;]*[A-Za-z]/g,"").replace(/\r\n?/g,"\n").trim(),lines=all.split("\n");
  const reason=lines.filter(line=>!line.startsWith("hint:")).join("\n").trim()||all;
  if(lines.some(remoteAheadLine))return REMOTE_AHEAD+"\n"+reason;
  return PLAIN_REASONS.find(item=>item.test.test(all))?.reason??reason;
}
// The variables that name a repository for git in place of the one it finds from its working folder. A git hook sets GIT_DIR (and
// a pre-commit hook GIT_INDEX_FILE), and a shell can set any of them, so a Trebell started from either would have git read that
// repository for every project.
const REPOSITORY_LOCATION=new Set(["GIT_DIR","GIT_WORK_TREE","GIT_INDEX_FILE","GIT_COMMON_DIR","GIT_OBJECT_DIRECTORY","GIT_ALTERNATE_OBJECT_DIRECTORIES"]);
// env without the repository variables this process inherited, for any command that works in a project's repository: git, and the
// code-host CLIs (gh, glab and the others find the repository and its remotes by running git). One a caller set to a value of its
// own (a checkpoint's separate index) stays. Names are matched in any case, as Windows reads them.
export function withoutInheritedRepository(env=process.env){
  const next={...env};
  for(const name of Object.keys(next))if(REPOSITORY_LOCATION.has(name.toUpperCase())&&next[name]===process.env[name])delete next[name];
  return next;
}
// git writes its messages in English, the C locale's, whatever locale the person's own is: the Git panel is in English, and
// gitReason reads git's English, "hint:" among it (git translates that too). Only the messages change: an LC_ALL, which would
// override LC_MESSAGES, gives its value to the other categories instead, so file names, sorting and dates in a hook stay as they were.
// The repository variables this process inherited are left out (withoutInheritedRepository), so git finds each project's own
// repository.
export function gitEnvironment(env=process.env){
  const next=withoutInheritedRepository(env);
  if(next.LC_ALL){for(const name of ["LC_CTYPE","LC_COLLATE","LC_NUMERIC","LC_TIME","LC_MONETARY"])if(!next[name])next[name]=next.LC_ALL;delete next.LC_ALL}
  next.LC_MESSAGES="C";
  return next;
}
// A command that moves the working tree to other commits runs until git ends: a switch, a branch made at another commit, a pull and
// a worktree add. git writes their files one by one, so one stopped half way (a large repository's, or one with Git LFS files to
// download, can take minutes) left a working tree holding files of both commits. Every other command keeps the 120 s deadline
// (timeout 0 is none).
export const NO_DEADLINE=Object.freeze({timeout:0});
// What an action fails with once its cancel has ended its git (signal's reason when that is one).
export function gitCancelled(signal){
  const reason=signal?.reason;if(reason?.name==="AbortError")return reason;
  const error=new Error("The Git action was cancelled.");error.name="AbortError";return error;
}
// Ends a process with every process it started. git starts processes of its own (a pull its fetch, a fetch its transport and what that
// starts: sh, ssh, a credential helper), and those outlived a git stopped alone, still waiting on the remote. On Windows taskkill ends
// the tree while its first process is there to find the others by (/t /f); elsewhere the process runs in a process group of its own
// (spawned detached), which is ended whole. Settles once taskkill has ended, 5 s at most.
export function endProcessTree(child,{platform=process.platform}={}){
  const pid=Number(child?.pid),alone=()=>{try{child?.kill?.("SIGKILL")}catch{}};
  if(!Number.isInteger(pid)||pid<=0){alone();return Promise.resolve()}
  if(platform!=="win32"){try{process.kill(-pid,"SIGKILL")}catch{alone()}return Promise.resolve()}
  return new Promise(resolve=>{
    const done=()=>{clearTimeout(timer);alone();resolve()},timer=setTimeout(done,5000);timer.unref?.();
    try{const killer=spawn("taskkill",["/pid",String(pid),"/t","/f"],{windowsHide:true,stdio:"ignore"});killer.once("error",done);killer.once("close",done)}catch{done()}
  });
}
// A command run as execFile runs it (its output as text; an error carrying its output and exit code when it fails, or when its output
// outgrows maxBuffer; input, text it reads on its standard input, which then ends), as a process tree of its own: its deadline (timeout, 0 for none), an output past maxBuffer and an abort of signal
// end the whole tree (endProcessTree), and an abort fails with gitCancelled's AbortError once the tree is ended.
export function runProcessTree(command,args,{cwd,env=process.env,timeout=0,maxBuffer=8*1024*1024,signal=null,input=null}={}){
  return new Promise((resolve,reject)=>{
    if(signal?.aborted){reject(gitCancelled(signal));return}
    let child;
    try{child=spawn(command,args,{cwd,env,windowsHide:true,stdio:[input!=null?"pipe":"ignore","pipe","pipe"],detached:process.platform!=="win32"})}
    catch(error){reject(Object.assign(error,{stdout:"",stderr:""}));return}
    const out={stdout:"",stderr:""},line=[command,...args].join(" ");
    let ended=null,killing=null,settled=false,closeTimer=null;
    const finish=(error,value)=>{
      if(settled)return;settled=true;clearTimeout(timer);clearTimeout(closeTimer);signal?.removeEventListener?.("abort",onAbort);
      error?reject(Object.assign(error,{stdout:out.stdout,stderr:out.stderr})):resolve(value);
    };
    const failure=(message,fields)=>Object.assign(new Error(message),fields);
    // The tree is ended, then the run settles when its output closes, or 5 s after the tree was ended when something still holds it.
    const end=why=>{
      if(ended||settled)return;ended=why;
      killing=endProcessTree(child).then(()=>{if(settled)return;closeTimer=setTimeout(()=>{child.stdout?.destroy?.();child.stderr?.destroy?.();closed(null,"SIGKILL")},5000);closeTimer.unref?.()});
    };
    const closed=async(code,killedBy)=>{
      if(killing)await killing;
      if(ended==="abort")return finish(gitCancelled(signal));
      if(ended==="timeout")return finish(failure(`Command failed: ${line}\n${out.stderr}`,{killed:true,code:null,signal:killedBy||"SIGKILL"}));
      if(ended)return finish(failure(`${ended} maxBuffer length exceeded`,{code:"ERR_CHILD_PROCESS_STDIO_MAXBUFFER"}));
      if(code===0)return finish(null,{stdout:out.stdout,stderr:out.stderr});
      finish(failure(`Command failed: ${line}\n${out.stderr}`,{code:code??null,killed:false,signal:killedBy||null}));
    };
    for(const name of ["stdout","stderr"]){
      child[name].setEncoding("utf8");
      child[name].on("data",chunk=>{
        if(ended)return;const next=out[name]+chunk;
        if(Buffer.byteLength(next,"utf8")<=maxBuffer){out[name]=next;return}
        out[name]=Buffer.from(next,"utf8").subarray(0,maxBuffer).toString("utf8");end(name);
      });
    }
    const timer=timeout>0?setTimeout(()=>end("timeout"),timeout):null;
    const onAbort=()=>end("abort");
    child.once("error",error=>finish(error));
    child.once("close",closed);
    // A command that never starts or ends before reading it all leaves the pipe broken: its own failure says why.
    if(input!=null){child.stdin.on("error",()=>{});child.stdin.end(input)}
    signal?.addEventListener?.("abort",onAbort,{once:true});
  });
}
// git is run by execFile, or, with a signal (an action a person can cancel; a checkpoint capture that Trebell stops as it closes or
// past its bound), as a process tree of its own that the abort or its deadline ends whole (runProcessTree): git.exe in Git for
// Windows' cmd folder is a launcher whose child does the work, and a filter's or a hook's processes run under any git, so ending the
// process Node started is not enough. Such a run fails only once its tree is gone, so whatever its caller then removes is not
// written again behind it. A cancelled run fails with its AbortError, so the action stops there and its caller can tell a cancel
// from git's own refusal; where failures are allowed (a checkpoint capture's commands), it answers as a failed run instead, once
// its tree is gone.
// input: text the command reads on its standard input, which then ends (git update-ref --stdin, check-ignore --stdin).
async function run(command,args,{cwd,env=process.env,timeout=120000,maxBuffer=8*1024*1024,allowFailure=false,signal=null,input=null}={}){
  const options={cwd,env:command==="git"?gitEnvironment(env):withoutInheritedRepository(env),windowsHide:true,timeout,maxBuffer};
  try{
    let result;
    if(signal)result=await runProcessTree(command,args,{...options,signal,input});
    else{
      const running=execFileAsync(command,args,options);
      // A command that never starts or ends before reading it all leaves the pipe broken: its own failure says why.
      if(input!=null){running.child.stdin.on("error",()=>{});running.child.stdin.end(input)}
      result=await running;
    }
    return {ok:true,stdout:result.stdout||"",stderr:result.stderr||""};
  }catch(error){
    if(error?.name==="AbortError"&&!allowFailure)throw error;
    if(!allowFailure) throw new Error(gitReason(error.stderr||error.stdout||error.message||String(error)));
    return {ok:false,stdout:error.stdout||"",stderr:error.stderr||error.message||"",code:error.code??1};
  }
}
export async function git(cwd,args,opts={}){ return run("git",args,{cwd,...opts}); }

// The repository part of a folder's gitInfo (root, branch, branches, upstream, remotes, worktrees) is kept while the files git reads
// it from are unchanged, for at most 30 s: HEAD from the git dir (so a linked worktree or a submodule reads its own), and config,
// packed-refs, refs/heads, refs/remotes (the upstream needs its ref) and worktrees from the common dir. git replaces a ref through a
// lock file in its own folder, which changes that folder's modification time, so every folder below the refs (a commit on
// feature/x, a new branch in it) counts too. The worktree list reads the main worktree's HEAD from the common dir, and in worktrees
// the folder (a worktree added or removed) and each worktree's HEAD and gitdir (its path, which git worktree move and repair write
// in place), but not each worktree's folder: that is a linked worktree's git dir, which holds its index, and every status that may
// write the index (the full read's, an agent's git add) creates and removes the index lock there. A reftable repository
// (--ref-format=reftable, the default planned for Git 3) keeps every ref, HEAD among them, in a reftable folder instead, where git
// replaces tables.list on each update: the common dir's holds the branches and the main worktree's HEAD, and each linked
// worktree's folder has its own for its HEAD; .git/HEAD and refs/heads are stubs that never change. A warm poll then runs only git
// status, which is read every time. The stats run in parallel off the event loop (about 900 of them with 300 worktrees), and a
// linked worktree's reftable only where the common dir has one.
// A caller's own env (a checkpoint's) can point git elsewhere, so only calls without one are kept.
const GIT_INFO_REUSE_MS=30_000;
const STATUS_ARGS=["status","--porcelain=v1","-b"];
const repositoryParts=new Map();
// The folder asked about and each one above it below the root: git looks in each for a repository of its own (a .git, or a bare
// repository's HEAD) before it reaches the root, so a git init, a clone or a new worktree there makes the next poll read everything.
function foldersBelowRoot(base,root){
  const folders=[],top=resolve(root),same=process.platform==="win32"?(a,b)=>a.toLowerCase()===b.toLowerCase():(a,b)=>a===b;
  for(let folder=base;!same(folder,top);){folders.push(folder);const parent=dirname(folder);if(parent===folder)break;folder=parent}
  return folders;
}
async function repositorySignature(gitDir,commonDir,base,root){
  const add=async(path,depth=0)=>{
    let info;try{info=await stat(path)}catch{return "-"}
    const part=info.mtimeMs+":"+info.size+":"+info.ino;if(depth<=0||!info.isDirectory())return part;
    let entries=[];try{entries=await readdir(path,{withFileTypes:true})}catch{}
    return [part,...await Promise.all(entries.filter(entry=>entry.isDirectory()).map(entry=>add(join(path,entry.name),depth-1)))].join("|");
  };
  const all=(...parts)=>Promise.all(parts).then(list=>list.join("|"));
  const worktrees=join(commonDir,"worktrees"),commonTables=await add(join(commonDir,"reftable","tables.list"));
  let linked=[];try{linked=(await readdir(worktrees,{withFileTypes:true})).filter(entry=>entry.isDirectory())}catch{}
  return all(
    add(join(gitDir,"HEAD")),add(join(gitDir,"config.worktree")),add(join(commonDir,"config")),add(join(commonDir,"packed-refs")),
    add(join(commonDir,"refs","heads"),16),add(join(commonDir,"refs","remotes"),16),add(join(commonDir,"HEAD")),add(worktrees),
    ...linked.map(entry=>all(entry.name,add(join(worktrees,entry.name,"HEAD")),add(join(worktrees,entry.name,"gitdir")),commonTables==="-"?"":add(join(worktrees,entry.name,"reftable","tables.list")))),
    add(join(gitDir,"reftable","tables.list")),commonTables,
    ...foldersBelowRoot(base,root).map(folder=>all(add(join(folder,".git")),add(join(folder,"HEAD")))),
  );
}
// A warm poll's status never takes git's optional index lock, so a poll every 3.5 s does not hold the lock an agent's git add or
// commit needs (git fails at once when it is held) or rewrite the index and wake file watchers. The full read, at most 30 s apart,
// lets status take it: a file written again with the same content (a build, a formatter, a copy) differs from its index entry only
// in its times, and git reads and hashes it on every status until one that may write the index records them.
const statusOptions=opts=>({...opts,env:{...(opts.env||process.env),GIT_OPTIONAL_LOCKS:"0"},allowFailure:true});
function gitInfoResult(base,part,statusRes){
  const statusLines=statusRes.stdout.split(/\r?\n/).filter(Boolean);
  return {
    isGit:true,cwd:base,root:part.root,branch:part.branch,
    upstream:part.upstream,
    branches:[...part.branches],
    status:statusLines.slice(1).map(line=>({code:line.slice(0,2),path:line.slice(3)})),
    statusHeader:statusLines[0]||"",
    remotes:part.remotes.map(item=>({...item})),worktrees:part.worktrees.map(item=>({...item})),
  };
}

// A cold read takes the repository part from the git dir's own files, read the way git reads them, and asks git only for what the
// files leave open: reftable refs, config this strict reading does not take (an include, URL rewriting, an unusual line, config from
// outside the repository that names remotes or branches), an upstream whose short name git would spell otherwise, a worktree
// whose gitdir is relative, a symbolic-ref chain longer than three, and a read during which packed-refs changed. A field left
// undefined below is git's to answer. Every read is asynchronous: a repository with 300 worktrees has 600 admin files.
const readText=path=>readFile(path,"utf8").catch(()=>null);
const byteOrder=(a,b)=>Buffer.compare(Buffer.from(a),Buffer.from(b));
const gitBool=value=>value===null||(value!==undefined&&/^(true|yes|on|[1-9]\d*)$/i.test(String(value).trim()));
const symref=text=>text!==null&&text.startsWith("ref:")?text.slice(4).trim():null;
// git's check_refname_format: no component starting with ".", no "..", control characters, space, ~ ^ : ? * [ \ or "@{", no component
// ending in ".lock", no empty component, no trailing "/" or ".".
const BAD_REF=/(^|\/)\.|\.\.|[\x00-\x20\x7f~^:?*[\\]|@\{|\.lock(\/|$)|\/\/|^\/|[/.]$/;
// git's value syntax: quotes toggle, \\ \" \n \t \b are escapes, an unquoted # or ; starts a comment, and unquoted blanks are kept
// inside the value and dropped at its ends. undefined where git reports an error or the value continues on the next line.
function configValue(raw){
  let out="",blank="",quote=false;
  for(let i=0;i<raw.length;i++){
    const c=raw[i];
    if(!quote&&(c==="#"||c===";"))break;
    if(!quote&&(c===" "||c==="\t"||c==="\r")){if(out)blank+=c;continue}
    out+=blank;blank="";
    if(c==="\\"){const escaped={"\\":"\\",'"':'"',n:"\n",t:"\t",b:"\b"}[raw[++i]];if(escaped===undefined)return undefined;out+=escaped}
    else if(c==='"')quote=!quote;
    else out+=c;
  }
  return quote?undefined:out;
}
// [section] and [section "subsection"] headers, key = value entries (a key alone is git's true) and comments. A legacy
// [section.sub] header, a key after a header on its line, a value git rejects or continues, a valueless remote, branch or url key,
// or an include makes the file odd.
function parseGitConfig(text){
  const entries=[];let section=null,subsection="",odd=false;
  for(const line of (text||"").replace(/^\uFEFF/,"").split(/\r?\n/)){
    const m=line.match(/^[ \t]*(?:\[([A-Za-z0-9-]+)(?:[ \t]+"((?:[^"\\]|\\.)*)")?\][ \t]*(?:[#;].*)?|([A-Za-z][A-Za-z0-9-]*)[ \t]*(?:=(.*))?|[#;].*)?$/);
    if(!m){odd=true;continue}
    if(m[1]){section=m[1].toLowerCase();subsection=(m[2]??"").replace(/\\(.)/g,"$1");odd||=section==="include"||section==="includeif";continue}
    if(!m[3])continue;
    const value=m[4]===undefined?null:configValue(m[4]);
    if(section===null||value===undefined||(value===null&&/^(remote|branch|url)$/.test(section))){odd=true;continue}
    entries.push({section,subsection,key:m[3].toLowerCase(),value});
  }
  return {entries,odd};
}
function configView(entries){
  const values=(section,subsection,key)=>entries.filter(e=>e.section===section&&e.subsection===subsection&&e.key===key).map(e=>e.value);
  return {entries,values,last:(...key)=>values(...key).at(-1)};
}
let systemConfig;
// The system config of the git on PATH: <prefix>/etc/gitconfig (Git for Windows: <install>/etc/gitconfig), /etc/gitconfig for /usr.
function systemConfigPath(){
  if(systemConfig!==undefined)return systemConfig;systemConfig="/etc/gitconfig";
  for(const dir of String(process.env.PATH||"").split(delimiter)){
    if(!dir||!existsSync(join(dir,process.platform==="win32"?"git.exe":"git")))continue;
    let prefix=dirname(dir);if(/^(mingw32|mingw64|clangarm64)$/i.test(basename(prefix)))prefix=dirname(prefix);
    if(process.platform==="win32"||prefix!=="/usr")systemConfig=join(prefix,"etc","gitconfig");break;
  }
  return systemConfig;
}
// git's home folder: HOME, or where HOME is unset on Windows, HOMEDRIVE plus HOMEPATH while that folder exists and USERPROFILE
// otherwise, as Git for Windows sets it at startup (a server not started from Git Bash has no HOME).
async function gitHome(env){
  if(env.HOME)return env.HOME;
  if(process.platform==="win32"){
    if(env.HOMEDRIVE&&env.HOMEPATH&&await stat(env.HOMEDRIVE+env.HOMEPATH).then(info=>info.isDirectory(),()=>false))return env.HOMEDRIVE+env.HOMEPATH;
    if(env.USERPROFILE)return env.USERPROFILE;
  }
  return homedir();
}
// Config from outside the repository (git -c, the global and system files) that configures a remote or a branch, rewrites URLs or
// includes other files leaves remotes and the upstream to git; branch.sort and the like do not.
async function outsideConfig(env){
  if(env.GIT_CONFIG_PARAMETERS||Number(env.GIT_CONFIG_COUNT)>0)return true;
  const home=await gitHome(env),files=env.GIT_CONFIG_GLOBAL!==undefined?[env.GIT_CONFIG_GLOBAL]:[env.XDG_CONFIG_HOME?join(env.XDG_CONFIG_HOME,"git","config"):join(home,".config","git","config"),join(home,".gitconfig")];
  if(!gitBool(env.GIT_CONFIG_NOSYSTEM))files.push(env.GIT_CONFIG_SYSTEM??systemConfigPath(),process.platform==="win32"&&env.PROGRAMDATA?join(env.PROGRAMDATA,"Git","config"):"");
  const texts=await Promise.all(files.filter(Boolean).map(readText));
  return texts.some(text=>{if(!text)return false;const {entries,odd}=parseGitConfig(text);return odd||entries.some(e=>e.section==="url"||((e.section==="remote"||e.section==="branch")&&e.subsection))});
}
// The loose refs below a folder as git lists them: entries starting with "." and lock files are not refs.
async function looseRefNames(dir,prefix=""){
  let entries=[];try{entries=await readdir(dir,{withFileTypes:true})}catch{}
  const lists=await Promise.all(entries.filter(entry=>!entry.name.startsWith(".")&&!entry.name.endsWith(".lock")).map(entry=>entry.isDirectory()?looseRefNames(join(dir,entry.name),prefix+entry.name+"/"):entry.isFile()?[prefix+entry.name]:[]));
  return lists.flat();
}
function mapFetchRef(source,fetchSpecs){
  for(let spec of fetchSpecs){spec=spec.replace(/^\+/,"");const [from,to]=spec.split(":");if(!from||!to)continue;
    const star=from.indexOf("*");if(star<0){if(from===source)return to;continue}
    const before=from.slice(0,star),after=from.slice(star+1);if(!source.startsWith(before)||!source.endsWith(after))continue;
    const middle=source.slice(before.length,source.length-after.length);return to.replace("*",middle);
  }
  return null;
}
// git remote -v: remotes by name, each with its first url to fetch from and every pushurl (or else every url) to push to; a remote
// with no url is its bare name, as git prints it. An empty url (which resets the list) is git's to read.
function directRemotes(config){
  const names=[...new Set(config.entries.filter(e=>e.section==="remote"&&e.subsection).map(e=>e.subsection))].sort(byteOrder),out=[];
  for(const name of names){
    const urls=config.values("remote",name,"url"),push=config.values("remote",name,"pushurl");if([...urls,...push].includes(""))return undefined;
    out.push(urls.length?{name,url:urls[0],kind:"fetch"}:{raw:name+"\t"});for(const url of push.length?push:urls)out.push({name,url,kind:"push"});
  }
  return out;
}
const parseRemotes=text=>text.split(/\r?\n/).filter(Boolean).map(line=>{const m=line.match(/^(\S+)\t(.*) \((fetch|push)\)(?: \[[^\]]*\])?$/);return m?{name:m[1],url:m[2],kind:m[3]}:{raw:line}});
// packed-refs holds "<id> <ref>" lines (a "^<id>" line peels the tag above it). Only branches and remote-tracking refs are read
// whole: tags are most of a big file (50,000 of them took about 30 ms of the event loop as one parse), and the few other names the
// upstream check asks about are found by name.
const HEX=/^[0-9a-fA-F]+$/;
function packedBranchesAndRemotes(text,size){
  const refs=new Map();
  for(let start=0;start<text.length;){
    let end=text.indexOf("\n",start);if(end<0)end=text.length;
    const name=start+size+1;
    if(text.charCodeAt(start+size)===32&&(text.startsWith("refs/heads/",name)||text.startsWith("refs/remotes/",name))){
      const id=text.slice(start,start+size);if(HEX.test(id))refs.set(text.slice(name,text[end-1]==="\r"?end-1:end),id.toLowerCase());
    }
    start=end+1;
  }
  return refs;
}
function packedLine(text,ref,size){
  for(let at=text.indexOf(" "+ref);at>=0;at=text.indexOf(" "+ref,at+1)){
    const start=at-size,end=at+1+ref.length;
    if(start<0||(start>0&&text[start-1]!=="\n")||(end<text.length&&text[end]!=="\n"&&text[end]!=="\r"))continue;
    const id=text.slice(start,at);if(HEX.test(id))return id.toLowerCase();
  }
  return null;
}
const fileStamp=path=>stat(path).then(info=>info.mtimeMs+":"+info.size+":"+info.ino,()=>"-");
// git's @{upstream}: branch.<name>.remote (the last) and .merge (the first), the merge ref mapped through that remote's fetch
// refspecs (taken as it is for remote "."), and only while that ref exists; named as rev-parse --abbrev-ref names it.
async function directUpstream(config,branch,resolveRef){
  if(!branch)return null;
  const remote=config.last("branch",branch,"remote"),merge=config.values("branch",branch,"merge")[0];if(!remote||!merge)return null;
  const specs=remote==="."?[]:config.values("remote",remote,"fetch");
  if(specs.some(spec=>spec.startsWith("^"))||(remote==="."&&!merge.startsWith("refs/")))return undefined;
  const ref=remote==="."?merge:mapFetchRef(merge,specs);if(!ref||!await resolveRef(ref))return null;
  const start=["refs/remotes/","refs/heads/"].find(prefix=>ref.startsWith(prefix));if(!start)return undefined;
  const short=ref.slice(start.length),others=["refs/","refs/tags/","refs/heads/","refs/remotes/"].map(prefix=>prefix+short).concat("refs/remotes/"+short+"/HEAD").filter(name=>name!==ref);
  return (await Promise.all(others.map(name=>resolveRef(name)))).some(Boolean)?undefined:short;
}
// git's fspathcmp as a sort key: bytes, ASCII case folded under core.ignoreCase, and on Windows a directory separator (either one)
// before any other character, as Git for Windows compares paths.
function pathSortKey(path,lower){
  const bytes=Buffer.from(lower?path.replace(/[A-Z]/g,c=>c.toLowerCase()):path);
  if(process.platform==="win32")for(let i=0;i<bytes.length;i++)if(bytes[i]===47||bytes[i]===92)bytes[i]=0;
  return bytes;
}
// git worktree list: the main worktree first, at the common dir's real path without its /.git (git's own spelling, which is how the
// root is spelled; a bare repository lists only that), then each worktrees/<id> whose gitdir file names a folder, by path as git
// sorts them. A relative gitdir (worktree.useRelativePaths) is git's to resolve.
async function directWorktrees(commonDir,commonPath,config,headOf){
  const bare=gitBool(config.last("core","","bare")),lower=gitBool(config.last("core","","ignorecase"));
  const mainState=bare?{bare:true}:await headOf(join(commonDir,"HEAD"));if(!mainState)return undefined;
  const main={path:commonPath.replace(/\/\.git$/,"").replace(/\/\.$/,""),...mainState};
  const admin=join(commonDir,"worktrees");let ids=[];try{ids=(await readdir(admin,{withFileTypes:true})).filter(entry=>entry.isDirectory()).map(entry=>entry.name)}catch{}
  const linked=await Promise.all(ids.map(async id=>{
    const [gitdir,state]=await Promise.all([readText(join(admin,id,"gitdir")),headOf(join(admin,id,"HEAD"))]);
    const path=(gitdir||"").replace(/\s+$/,"").replace(/\/\.git$/,"");
    return !path?null:isAbsolute(path)&&state?{key:pathSortKey(path,lower),entry:{path,...state}}:undefined;
  }));
  if(linked.includes(undefined))return undefined;
  return [main,...linked.filter(Boolean).sort((a,b)=>Buffer.compare(a.key,b.key)).map(item=>item.entry)];
}
// git reads loose refs before packed-refs, so a git pack-refs (gc --auto and maintenance run one) never hides a ref: it writes the
// new packed-refs before it deletes the loose files. These reads go the other way, so a read during which packed-refs changed is
// git's to answer.
async function directRepository(gitDir,commonDir,commonPath,env){
  const packedPath=join(commonDir,"packed-refs"),packedStamp=await fileStamp(packedPath);
  const [configText,headText,packedText,ownTables,commonTables,outside,legacy]=await Promise.all([
    readText(join(commonDir,"config")),readText(join(gitDir,"HEAD")),readText(packedPath),
    readText(join(gitDir,"reftable","tables.list")),readText(join(commonDir,"reftable","tables.list")),outsideConfig(env),
    Promise.all(["remotes","branches"].map(name=>readdir(join(commonDir,name)).then(list=>list.length>0,()=>false))).then(list=>list.some(Boolean)),
  ]);
  // config.worktree counts only with extensions.worktreeConfig, as in git.
  let {entries,odd}=parseGitConfig(configText);
  if(gitBool(configView(entries).last("extensions","","worktreeconfig"))){const own=parseGitConfig(await readText(join(gitDir,"config.worktree")));entries=[...entries,...own.entries];odd||=own.odd}
  const config=configView(entries),out={},ownRules=!odd&&!outside&&!legacy;
  if(ownRules&&!entries.some(e=>e.section==="url"))out.remotes=directRemotes(config);
  if(ownTables!==null||commonTables!==null)return out;
  const size=/^sha256$/i.test(config.last("extensions","","objectformat")??"")?64:40,zero="0".repeat(size),idPattern=new RegExp(`^[0-9a-fA-F]{${size}}(?!\\S)`);
  const packed=packedBranchesAndRemotes(packedText||"",size),packedId=name=>name.startsWith("refs/heads/")||name.startsWith("refs/remotes/")?packed.get(name)||null:packedText?packedLine(packedText,name,size):null;
  const loose=new Map(),looseHeads=new Set(await looseRefNames(join(commonDir,"refs","heads"))),idOf=text=>{const id=idPattern.exec(text)?.[0].toLowerCase();return id&&id!==zero?id:null};
  const looseText=name=>{if(!loose.has(name))loose.set(name,readText(join(commonDir,...name.split("/"))));return loose.get(name)};
  // A loose ref (an object id, or ref: another ref) hides its packed-refs line; null where git's reading finds no object id. A branch
  // with no loose file is not opened.
  const resolveRef=async(name,depth=0)=>{
    if(depth>5||BAD_REF.test(name))return null;
    if(name.startsWith("refs/heads/")&&!looseHeads.has(name.slice(11)))return packedId(name);
    const text=await looseText(name),target=symref(text);
    return text===null?packedId(name):target!==null?resolveRef(target,depth+1):idOf(text);
  };
  // The ref a symbolic ref ends at, as git follows it: HEAD naming refs/heads/master, which holds "ref: refs/heads/main" (a branch
  // alias made with git symbolic-ref), is on main. packed-refs holds no symbolic refs. A chain longer than three, or a name git
  // rejects, is git's to answer (undefined).
  const finalRef=async(name,depth=0)=>{
    if(depth>3||BAD_REF.test(name))return undefined;
    if(name.startsWith("refs/heads/")&&!looseHeads.has(name.slice(11)))return name;
    const target=symref(await looseText(name));
    return target===null?name:finalRef(target,depth+1);
  };
  // A worktree's HEAD as git worktree list prints it: its commit (all zeros on an unborn branch) and the ref it ends at, without
  // refs/heads/.
  const headOf=async file=>{
    const text=await readText(file),ref=symref(text);if(ref===null)return {head:(text!==null&&idOf(text))||zero};
    const end=await finalRef(ref);return end===undefined?undefined:{head:await resolveRef(ref)||zero,branch:end.replace(/^refs\/heads\//,"")};
  };
  const headRef=symref(headText),headEnd=headRef===null?null:await finalRef(headRef);
  if(headEnd!==undefined)out.branch=headEnd?.startsWith("refs/heads/")?headEnd.slice(11):null;
  const names=new Set([...looseHeads,...[...packed.keys()].filter(ref=>ref.startsWith("refs/heads/")).map(ref=>ref.slice(11))]);
  out.branches=(await Promise.all([...names].map(async name=>await resolveRef("refs/heads/"+name)?name:null))).filter(Boolean).sort(byteOrder);
  if(ownRules&&out.branch!==undefined)out.upstream=await directUpstream(config,out.branch,resolveRef);
  if(!odd)out.worktrees=await directWorktrees(commonDir,commonPath,config,headOf);
  return await fileStamp(packedPath)===packedStamp?out:{};
}
function parseWorktrees(text){
  const worktrees=[];let current=null;
  for(const line of text.split(/\r?\n/)){if(line.startsWith("worktree ")){if(current)worktrees.push(current);current={path:line.slice(9)}}else if(current&&line.startsWith("HEAD "))current.head=line.slice(5);else if(current&&line.startsWith("branch "))current.branch=line.slice(7).replace(/^refs\/heads\//,"");else if(current&&line==="bare")current.bare=true}
  if(current)worktrees.push(current);
  return worktrees;
}

// Why git could not read a folder that is there, when it is not that the folder is no repository (git says that in its own words): git
// that could not start (missing, spawn's ENOENT) or that failed with words of its own (a repository it refuses, a git that crashes).
// gitError carries git's reason, so the Git panel says Git is missing or not working instead of offering to initialize a repository in
// a folder git cannot run in. Nothing for a folder git reads as no repository, or one that is not there (spawn's ENOENT too).
export function gitProblemFrom(result){
  const said=String(result?.stderr||result?.stdout||"").trim();
  if(/not a git repository/i.test(said))return {};
  return {gitError:{missing:result?.code==="ENOENT"||/\bENOENT\b|command not found|: not found$|^env: .+: No such file or directory$/im.test(said),reason:said||"git could not run."}};
}
async function gitProblem(base,result){return await stat(base).then(info=>info.isDirectory(),()=>false)?gitProblemFrom(result):{}}
// gitFn runs each git command (tests count them through it); fresh reads the repository part again.
export async function gitInfo(cwd,{gitFn=git,fresh=false,...opts}={}){
  const base=resolve(cwd),cacheable=!opts.env,known=cacheable?repositoryParts.get(base):null;
  if(known&&!fresh&&Date.now()-known.at<GIT_INFO_REUSE_MS&&await repositorySignature(known.gitDir,known.commonDir,base,known.root)===known.signature){
    const statusRes=await gitFn(known.root,STATUS_ARGS,statusOptions(opts));
    if(statusRes.ok)return gitInfoResult(base,known,statusRes);
  }
  const rootRes=await gitFn(base,["rev-parse","--show-toplevel","--absolute-git-dir","--git-common-dir"],{...opts,allowFailure:true});
  if(!rootRes.ok){repositoryParts.delete(base);return {isGit:false,cwd:base,root:null,branch:null,branches:[],status:[],remotes:[],worktrees:[],...await gitProblem(base,rootRes)}}
  const [root,gitDir="",commonLine=""]=rootRes.stdout.split(/\r?\n/).map(line=>line.trim());
  const commonDir=commonLine?resolve(base,commonLine):"",direct=isAbsolute(gitDir)&&!!commonDir,ask=args=>gitFn(root,args,{...opts,allowFailure:true});
  const statusPromise=ask(STATUS_ARGS);
  // Read before the repository part, so a change while it is read makes the next poll read everything again.
  const signature=cacheable&&direct?await repositorySignature(gitDir,commonDir,base,root):null;
  // git prints the common dir relative to the folder only in the main worktree, where it is the git dir.
  const read=direct?await directRepository(gitDir,commonDir,isAbsolute(commonLine)?commonLine:gitDir,opts.env||process.env):{};
  const [branchRes,branchesRes,remoteRes,worktreeRes,upstreamRes]=await Promise.all([
    read.branch===undefined&&ask(["branch","--show-current"]),
    !read.branches&&ask(["for-each-ref","--format=%(refname:short)","refs/heads"]),
    !read.remotes&&ask(["remote","-v"]),
    !read.worktrees&&ask(["worktree","list","--porcelain"]),
    read.upstream===undefined&&ask(["rev-parse","--abbrev-ref","--symbolic-full-name","@{u}"]),
  ]);
  const part={root,branch:branchRes?branchRes.stdout.trim()||null:read.branch,upstream:upstreamRes?(upstreamRes.ok?upstreamRes.stdout.trim():null):read.upstream,
    branches:branchesRes?branchesRes.stdout.split(/\r?\n/).filter(Boolean):read.branches,remotes:remoteRes?parseRemotes(remoteRes.stdout):read.remotes,worktrees:worktreeRes?parseWorktrees(worktreeRes.stdout):read.worktrees};
  const statusRes=await statusPromise;
  if(signature)repositoryParts.set(base,{...part,at:Date.now(),gitDir,commonDir,signature});else repositoryParts.delete(base);
  return gitInfoResult(base,part,statusRes);
}

export async function cloneRepository(url,destination){
  const dest=resolve(destination);
  await mkdir(dirname(dest),{recursive:true});
  await run("git",["clone",url,dest],{cwd:dirname(dest),timeout:10*60_000,maxBuffer:16*1024*1024});
  return gitInfo(dest,{fresh:true});
}
export async function initializeRepository(cwd){
  const target=resolve(cwd);await mkdir(target,{recursive:true});
  await git(target,["init"]);return gitInfo(target,{fresh:true});
}
// gitFn runs git for these actions (tests see how through it). An action that runs until git ends can be cancelled: signal's abort ends
// git's whole process tree (runProcessTree) and fails the action with an AbortError.
const untilEnded=signal=>signal?{...NO_DEADLINE,signal}:NO_DEADLINE;
export async function createBranch(cwd,name,{checkout=true,startPoint=null,gitFn=git,signal=null}={}){
  const args=checkout?["switch","-c",name]:["branch",name];
  if(startPoint) args.push(startPoint);
  await gitFn(cwd,args,checkout?untilEnded(signal):{}); return gitInfo(cwd,{fresh:true});
}
export async function switchBranch(cwd,name,{gitFn=git,signal=null}={}){ await gitFn(cwd,["switch",name],untilEnded(signal)); return gitInfo(cwd,{fresh:true}); }
// git add -A takes every file of an unfinished merge as resolved, whatever it holds, so a Commit would record the conflict markers
// git wrote into one. The files git still lists as unmerged are read as git diff shows them (diff.relative off, so a project in a
// subfolder sees the whole repository, as add -A stages it; a working-tree-encoding file in UTF-8, as git compares it), with each
// line's mark for the two sides. One whose lines added by the merge (not lines both sides had) still include a <<<<<<< and a
// >>>>>>> line has conflicts left; a lone ======= is not enough, since a heading's underline is one too.
export const UNMERGED_DIFF_ARGS=Object.freeze(["-c","diff.relative=false","-c","core.quotePath=false","diff","--no-color","--no-ext-diff","--no-textconv","--diff-filter=U"]);
export function filesWithConflictMarkers(diff){
  const found=[];let file=null,marks=0,opening=false,closing=false;
  const finish=()=>{if(file!==null&&opening&&closing)found.push(file)};
  for(const line of String(diff||"").split("\n")){
    const header=/^diff --(?:cc|combined) (.+)$/.exec(line);
    if(header||line.startsWith("diff --git ")){finish();file=header?header[1]:null;marks=0;opening=closing=false;continue}
    const hunk=/^(@{3,}) /.exec(line);if(hunk){marks=hunk[1].length-1;continue}
    if(file===null||!marks)continue;
    const sides=line.slice(0,marks),text=line.slice(marks);
    if(sides.length<marks||!sides.includes("+")||sides.includes("-"))continue;
    if(/^<{7,}(?: |\r?$)/.test(text))opening=true;
    else if(/^>{7,}(?: |\r?$)/.test(text))closing=true;
  }
  finish();
  return found;
}
// Why a Commit stops on those files, naming the first five.
export function conflictMarkersReason(files){
  const named=files.slice(0,5),more=files.length-named.length;
  const list=more?named.join(", ")+" and "+more+" more file"+(more===1?"":"s"):named.length>1?named.slice(0,-1).join(", ")+" and "+named.at(-1):named[0];
  return list+" still "+(files.length===1?"has":"have")+" merge conflict markers (<<<<<<<, =======, >>>>>>>). Resolve "+(files.length===1?"the conflict":"the conflicts")+" there, then commit.";
}
// A commit git refuses (a hook, say) fails with git's own words; with nothing staged git would print a status listing instead, so
// that case is named here. A merge in progress (MERGE_HEAD) is concluded even so, as git commit does: its conflicts resolved by
// keeping this branch's side leave the index as HEAD has it, and the merge commit is still what finishes it. Files that still hold
// conflict markers stop it before anything is staged.
export async function commitAll(cwd,message){
  const marked=filesWithConflictMarkers((await git(cwd,[...UNMERGED_DIFF_ARGS],{maxBuffer:64*1024*1024})).stdout);
  if(marked.length)throw new Error(conflictMarkersReason(marked));
  await git(cwd,["add","-A"]);
  if((await git(cwd,["diff","--cached","--quiet"],{allowFailure:true})).ok&&!(await git(cwd,["rev-parse","-q","--verify","MERGE_HEAD"],{allowFailure:true})).ok)throw new Error("Nothing to commit: the working tree has no changes.");
  await git(cwd,["commit","-m",message]);
  return gitInfo(cwd,{fresh:true});
}
export async function fetchRepo(cwd){ await git(cwd,["fetch","--all","--prune"]); return gitInfo(cwd,{fresh:true}); }
export async function pullRepo(cwd,{gitFn=git,signal=null}={}){ await gitFn(cwd,["pull","--ff-only"],untilEnded(signal)); return gitInfo(cwd,{fresh:true}); }
// The remote git is set to push a branch to when nothing else names one, as git push goes (git-config(1), branch.<name>.pushRemote and
// remote.pushDefault): the branch's pushRemote, else remote.pushDefault, else the branch's own remote (branch.<name>.remote, but not
// "." for a branch that tracks a local one), else origin. In a fork, where origin is the project's repository and the person's own fork
// is set to be pushed to, a new branch goes to the fork. With none of them a push has nowhere to go: the first remote git listed was
// taken, which could be the project's where the person meant their fork, so the push is refused, saying how to name one.
export async function branchPushRemote(cwd,branch,remotes=[],{gitFn=git}={}){
  for(const key of [`branch.${branch}.pushRemote`,"remote.pushDefault",`branch.${branch}.remote`]){
    const set=await gitFn(cwd,["config","--get",key],{allowFailure:true});
    const name=set.ok?String(set.stdout).trim():"";
    if(name&&name!==".")return name;
  }
  if(remotes.some(remote=>remote?.name==="origin"))return "origin";
  throw new Error(`Git is not set to push ${branch} to any remote, and this repository has no remote named origin. Name the remote to push to as remote.pushDefault, or as the branch's pushRemote, or add origin, then push again.`);
}
// The branch's remote as its config names it (branch.<name>.remote), "" when none does. "." is this repository: the branch tracks
// another local branch.
export async function branchRemote(cwd,branch,{gitFn=git}={}){
  const set=await gitFn(cwd,["config","--get",`branch.${branch}.remote`],{allowFailure:true});
  return set.ok?String(set.stdout).trim():"";
}
// A Push's git push arguments for the repository gitInfo read (info). A branch with no upstream yet (setUpstream) is published to the
// remote git is set to push it to (branchPushRemote) and tracks what it pushed there. A branch that tracks another local branch is
// published there too and keeps tracking that branch: git push alone would push it into that branch of this repository, which git
// refuses for a branch of another name. Any other branch goes where git push sends it.
export async function pushArguments(cwd,info,{setUpstream=false,gitFn=git}={}){
  if(!info?.branch)return ["push"];
  const tracksLocalBranch=await branchRemote(cwd,info.branch,{gitFn})===".";
  if(!setUpstream&&!tracksLocalBranch)return ["push"];
  return ["push",...(tracksLocalBranch?[]:["-u"]),await branchPushRemote(cwd,info.branch,info.remotes||[],{gitFn}),info.branch];
}
export async function pushRepo(cwd,{setUpstream=false,gitFn=git}={}){
  const info=await gitInfo(cwd);
  await gitFn(cwd,await pushArguments(cwd,info,{setUpstream,gitFn})); return gitInfo(cwd,{fresh:true});
}
// An automatic pull fetches from the branch's own remote (branch.<name>.remote), not from the first part of its upstream's name: git
// spells the upstream remotes/origin/main while a local branch is named origin/main, which named a remote called remotes.
export async function safeAutoPull(cwd,{gitFn=git}={}){
  let info=await gitInfo(cwd);
  if(!info.isGit) return {ok:false,reason:"not_git",info};
  if(info.status.length) return {ok:false,reason:"dirty",info};
  if(!info.upstream) return {ok:false,reason:"no_upstream",info};
  if(!info.branch)return {ok:false,reason:"detached",info};
  const remote=await branchRemote(info.root,info.branch,{gitFn});if(!remote||remote===".")return {ok:false,reason:"invalid_upstream",info};
  const fetched=await gitFn(info.root,["fetch",remote,"--prune"],{allowFailure:true,timeout:120000});
  if(!fetched.ok)return {ok:false,reason:"fetch_failed",error:(fetched.stderr||fetched.stdout||"Git fetch failed").trim(),info};
  info=await gitInfo(info.root);
  if(info.status.length)return {ok:false,reason:"dirty",info};
  let defaultBranch=null;
  // The remote's default branch from the full name its HEAD points to: git shortens refs/remotes/origin/main to remotes/origin/main
  // too while a local branch is named origin/main.
  const head=await gitFn(info.root,["symbolic-ref","refs/remotes/"+remote+"/HEAD"],{allowFailure:true}),target=head.ok?head.stdout.trim():"",tracked="refs/remotes/"+remote+"/";
  if(target.startsWith(tracked))defaultBranch=target.slice(tracked.length);
  if(!defaultBranch){
    const shown=await gitFn(info.root,["remote","show",remote],{allowFailure:true,timeout:120000});
    defaultBranch=shown.ok?(shown.stdout.match(/^\s*HEAD branch:\s*(\S+)\s*$/m)?.[1]||null):null;
  }
  if(!defaultBranch)return {ok:false,reason:"default_branch_unknown",info};
  if(info.branch!==defaultBranch)return {ok:false,reason:"not_default_branch",defaultBranch,info};
  const counts=await gitFn(info.root,["rev-list","--left-right","--count",info.upstream+"...HEAD"],{allowFailure:true});
  if(!counts.ok)return {ok:false,reason:"compare_failed",error:(counts.stderr||counts.stdout||"Could not compare upstream").trim(),defaultBranch,info};
  const [behindRaw,aheadRaw]=counts.stdout.trim().split(/\s+/);const behind=Number(behindRaw)||0,ahead=Number(aheadRaw)||0;
  if(ahead>0)return {ok:false,reason:"local_commits",ahead,behind,defaultBranch,info};
  if(behind===0)return {ok:true,changed:false,ahead,behind,defaultBranch,info};
  // The fast-forward to the upstream just fetched is git's alone, here: a git pull would fetch again, with no deadline, and a stalled
  // network would hold it, and the sweep of every project's automatic pull with it. It moves the working tree, so it runs until git
  // ends (a sweep never waits for one project's for long: auto-pull-service).
  await gitFn(info.root,["merge","--ff-only","@{upstream}"],NO_DEADLINE);
  return {ok:true,changed:true,ahead:0,behind,defaultBranch,info:await gitInfo(info.root,{fresh:true})};
}
export function worktreeSubmoduleArgs(mode="recursive"){
  if(mode==="none")return null;
  return mode==="top-level"?["submodule","update","--init"]:["submodule","update","--init","--recursive"];
}
// git worktree add and remove are not safe at once in one repository: each reads every worktree's admin folder (.git/worktrees/<id>),
// and one that reads the folder of an add still writing it fails ("failed to read .git/worktrees/<id>/commondir"), as a model of a
// multi-model send did. So the adds and removes of a repository take turns, one at a time in the order asked, a failed one letting the
// next go, in a queue keyed by its common git dir (worktreeTurnKey), which its linked worktrees share. Repositories apart do not wait
// for each other. An add here holds its turn for git's bookkeeping, up to the new worktree's HEAD, not for its checkout
// (addWorktreeInTurn): in a repository of 6,000 files an add took 6.6 s, 6.4 s of it the checkout, so with whole adds in turns the
// third model of a send waited for two checkouts (its worktree made after 20 s, where three made at once took 13.5 s each). A remove,
// here or in a remote environment, and an add in a remote environment or through source control hold the turn for the whole git
// command, so an add waits while git deletes a removed worktree's whole tree, ignored files such as node_modules among them: in a
// repository of 6,000 files, an add asked 0.3 s into a cleanup's remove was made after 15.4 to 18.5 s, against 10.9 to 11.6 s without
// turns. A remove that set the tree aside to delete it after its turn lost changes git keeps: its own check found none, through a git
// status that read another work tree, one the worktree's config named. Any check before git's remove must run as git runs it, with
// GIT_DIR=<worktree>/.git and GIT_WORK_TREE=<worktree>. The submodule update after an add, which can take minutes, waits for no turn.
const worktreeTurns=new Map();
export function worktreeTurn(key,task){
  const turn=(worktreeTurns.get(key)||Promise.resolve()).then(()=>task()),done=turn.then(()=>{},()=>{});
  worktreeTurns.set(key,done);done.then(()=>{if(worktreeTurns.get(key)===done)worktreeTurns.delete(key)});
  return turn;
}
// The common git dir of the repository at cwd as a real path (on Windows in either case), or for a repository on another host
// (remote, its git run by gitFn there) its path there.
export async function worktreeTurnKey(cwd,{gitFn=git,remote=false}={}){
  const res=await gitFn(cwd,["rev-parse","--git-common-dir"],{allowFailure:true}).catch(()=>null),dir=res?.ok&&String(res.stdout).trim()||".git";
  if(remote)return "remote:"+posix.resolve("/",String(cwd),dir);
  const path=resolve(cwd,dir),real=await realpath(path).catch(()=>path);
  return process.platform==="win32"?real.toLowerCase():real;
}
const inWorktreeTurn=async(root,task)=>worktreeTurn(await worktreeTurnKey(root),task);
// The admin folder git names in a linked worktree's .git file ("gitdir: <folder>"), which it writes in full before the checkout.
const LINKED_GIT_FILE=/^gitdir: (.+)\r?\n/;
const namedAdminFolder=async tree=>LINKED_GIT_FILE.exec(await readFile(join(tree,".git"),"utf8").catch(()=>""))?.[1]?.trim()||null;
// Whether git has written the admin folder that the linked worktree at dest names up to the worktree's HEAD: the commondir another add
// or remove reads, and the HEAD another add reads to refuse a branch a worktree has checked out. From 2.44 git writes that HEAD once, in
// full, after commondir. git 2.43 and older (macOS's own git, Ubuntu 24.04's, Debian 12's) write a placeholder HEAD of zeros before
// commondir, and the real one from a git symbolic-ref (update-ref for a commit) they run after it: another add reads the placeholder as
// a detached HEAD and checks out the same branch beside it. With reftable refs (2.45 and later) the HEAD file is a stub, written after
// the admin folder's reftable folder (so that folder is looked for once HEAD is read), and the worktree's HEAD is in once git has
// written reftable/tables.list. HEAD is read in one synchronous call, so it is open only while it is read: an asynchronous read keeps
// it open from one turn of the server's event loop to the next, and git for Windows before 2.48 cannot rename a file over one another
// handle holds open, trying for about 0.1 s, so with the loop stalled that long between turns (a synchronous save of the server's
// state, say) the rename of HEAD.lock over the placeholder that git 2.43 and older make could fail, and the add with it.
export async function worktreeHeadWritten(dest){
  const named=await namedAdminFolder(dest);if(!named)return false;
  const admin=resolve(dest,named),common=await stat(join(admin,"commondir")).catch(()=>null);if(!(common?.size>0))return false;
  let head="";try{head=readFileSync(join(admin,"HEAD"),"utf8")}catch{}
  if(/^0*\s*$/.test(head))return false;
  return !await stat(join(admin,"reftable")).catch(()=>null)||Boolean(await stat(join(admin,"reftable","tables.list")).catch(()=>null));
}
// An add's turn ends once worktreeHeadWritten holds, or when git ends before that. The checkout and the post-checkout hook that follow,
// all of git's own add, run after the turn, beside the next add, and so does git's deletion of the new worktree when its checkout
// fails: another add or remove that reads its admin folder as it goes could fail on it, in a window of microseconds that no run has
// made fail.
async function worktreeAdminWritten(dest,ended){
  let over=false;ended.then(()=>{over=true});
  while(!over&&!await worktreeHeadWritten(dest))await new Promise(next=>setTimeout(next,10));
}
// A worktree add (add, which starts git) in its repository's turn (turn runs a task in it): the turn ends once git has written the new
// worktree's admin folder at dest (worktreeAdminWritten) or git has ended, and the add's result comes when git ends. Source control's
// add on this machine takes its turn so too.
export async function addInWorktreeTurn(turn,dest,add){
  let added;
  await turn(()=>{added=add();const ended=added.then(()=>{},()=>{});return Promise.race([ended,worktreeAdminWritten(dest,ended)])});
  return added;
}
function addWorktreeInTurn(root,dest,args,gitFn=git,signal=null){
  return addInWorktreeTurn(task=>inWorktreeTurn(root,task),dest,()=>gitFn(root,args,untilEnded(signal)));
}
// The submodule update after an add is part of it: a cancel ends it too.
const submoduleBounds=signal=>({timeout:10*60_000,maxBuffer:16*1024*1024,...(signal?{signal}:{})});
// ---- A new worktree's branch. runGit runs git in the branch's repository with the arguments it is given, and answers as run does with
// allowFailure (ok, stdout, stderr and the exit code).
// Whether a branch named name is there, as git finds one when it makes a new branch: rev-parse --verify on its full ref name, which on a
// drive that ignores letter case also finds a branch whose name differs only in case (Feature for feature), since the file git keeps it
// in under refs/heads answers to either name, and git refuses the new branch for it too. git says no with exit code 1; any other answer
// (git failed otherwise, a connection to an environment dropped) throws, so nothing is made over a branch Trebell could not see.
export async function branchThere(name,runGit){
  const found=await runGit(["rev-parse","--verify","-q","refs/heads/"+name]).catch(error=>({ok:false,code:null,stderr:error?.message||String(error)}));
  if(found?.ok)return true;
  if(Number(found?.code)===1)return false;
  throw new Error(`Could not tell whether a branch named ${name} is already there, so no worktree was made: ${gitReason(found?.stderr||found?.stdout||"git did not answer")}`);
}
// A branch name the person typed (Source Control's New worktree) is made as typed or not at all: one a branch already has stops the add,
// in Trebell's words for git's own refusal, before git makes anything.
export async function typedBranchName(name,runGit){
  const typed=String(name||"");
  if(await branchThere(typed,runGit))throw new Error(`A branch named ${typed} already exists. Choose another name for the new worktree's branch.`);
  return typed;
}
// The name for a new branch Trebell names itself (a task's or a delegated agent's worktree, a revert's), free of every branch the
// person has. git keeps each branch as a file under refs/heads, and one name cannot be a file and a folder at once, so a branch whose
// name is a folder of the new one's (trebell, for trebell/claude-1a2b) makes git refuse it, as does one inside it
// (trebell/claude-1a2b/x). Every worktree Trebell makes is on a branch trebell/<name>, so a branch named trebell refused them all. A
// name blocked so is given with its slashes as dashes (trebell-claude-1a2b), and one there already (branchThere), or blocked so still,
// with a number after it. A listing git does not give (a connection to an environment dropped) shows no name to be free, so it fails.
export async function freeBranchName(name,runGit){
  const asked=String(name||""),parts=asked.split("/"),folders=parts.slice(0,-1).map((_,end)=>"refs/heads/"+parts.slice(0,end+1).join("/"));
  const branches=async patterns=>{
    const listed=await runGit(["for-each-ref","--format=%(refname)",...patterns]).catch(error=>({ok:false,stderr:error?.message||String(error)}));
    if(!listed?.ok)throw new Error(`Could not read the repository's branches to name the new branch ${asked}: ${gitReason(listed?.stderr||listed?.stdout||"git did not answer")}`);
    return String(listed.stdout||"").split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
  };
  const blocks=(found,candidate)=>found.some(ref=>ref==="refs/heads/"+candidate||ref.startsWith("refs/heads/"+candidate+"/"));
  const held=await branches([...folders,"refs/heads/"+asked]);
  const folderHeld=folders.some(folder=>held.includes(folder));
  if(!folderHeld&&!blocks(held,asked)&&!await branchThere(asked,runGit))return asked;
  const base=folderHeld?parts.join("-"):asked,taken=await branches(["refs/heads/"+base+"*"]);
  for(let count=1;count<100;count++){const candidate=count===1?base:base+"-"+count;if(!blocks(taken,candidate)&&!await branchThere(candidate,runGit))return candidate}
  throw new Error(`No free name was found for the new branch ${asked}.`);
}
// The commit a new branch starts at (startPoint, or HEAD without one), read before the add, so that a failed add takes back only a
// branch still at it (takeBackBranch). null when git cannot name it: then the add fails before it makes any branch.
export async function branchStart(startPoint,runGit){
  const found=await runGit(["rev-parse","--verify","-q",(startPoint||"HEAD")+"^{commit}"]).catch(()=>null);
  const commit=found?.ok?String(found.stdout||"").trim():"";
  return /^[0-9a-f]{40}([0-9a-f]{24})?$/.test(commit)?commit:null;
}
// A branch a failed add made, taken back. It was not there before the add (branchThere), so it goes only while it is still at the
// commit it started at (update-ref -d with that commit: a branch moved since, or one that was never this add's, stays) and no worktree
// has it checked out (one a worktree that could not be removed still has stays with it). Never git branch -D, which deletes whatever
// branch answers to the name: on a drive that ignores letter case, the person's Feature for a new feature.
export async function takeBackBranch(name,start,runGit){
  if(!name||!start)return;
  const listed=await runGit(["worktree","list","--porcelain"]).catch(()=>null);
  if(!listed?.ok||parseWorktrees(String(listed.stdout||"")).some(item=>item.branch===name))return;
  await runGit(["update-ref","-d","refs/heads/"+name,start]).catch(()=>{});
}
// What a failed add made, taken back. git makes the new branch before it looks at the folder and keeps it when the add then fails (a
// folder already there and not empty, a checkout that failed or ran past its time), and a submodule update that fails after the add
// leaves the whole worktree, with no project to clean it up. made: what the add was the first to make, the worktree only when the folder
// it went to held nothing before it (one that held anything is the person's, and stays; an empty one held nothing of theirs and goes
// with the worktree, as git's own failed add takes it) and the branch, from start (takeBackBranch). The worktree goes forced, as it holds
// only what the add checked out and the update fetched, and so does the lock git's own add puts on it while it runs ("initializing"),
// left by an add stopped part-way; then the branch, which git keeps while any worktree has it checked out.
async function takeBackWorktreeAdd(root,dest,{branch=null,start=null,worktree=false}={}){
  if(worktree){
    const listed=await git(root,["worktree","list","--porcelain"],{allowFailure:true});
    const entry=listed.stdout.split(/\r?\n\r?\n/).map(block=>block.split(/\r?\n/)).find(lines=>lines[0]?.startsWith("worktree ")&&samePath(lines[0].slice(9),dest));
    if(entry){
      if(entry.includes("locked initializing"))await git(root,["worktree","unlock",dest],{allowFailure:true});
      await inWorktreeTurn(root,()=>removeWorktreeKeepingLinks(root,dest,{force:true,gitFn:(dir,args,options)=>git(dir,args,{timeout:180000,...options})}));
    }
  }
  await takeBackBranch(branch,start,args=>git(root,args,{allowFailure:true}));
}
const samePath=(a,b)=>{const one=resolve(String(a)),two=resolve(String(b));return process.platform==="win32"?one.toLowerCase()===two.toLowerCase():one===two};
// Whether a folder holds anything: one that is there but cannot be read counts as holding something.
const holdsAnything=async path=>existsSync(path)&&(await readdir(path).catch(()=>null))?.length!==0;
// A new worktree at path, on a new branch from baseBranch (HEAD without one). A branch name the person typed is made as typed or not at
// all (typedBranchName); only a name Trebell made itself (freeName: a task's or a delegated agent's) gives way to a free one
// (freeBranchName). The answer names the branch made. One that fails leaves nothing it made behind (takeBackWorktreeAdd).
export async function createWorktree(cwd,{branch,path,baseBranch=null,submodules="recursive",freeName=false,gitFn=git,signal=null}){
  const info=await gitInfo(cwd);
  if(!info.isGit) throw new Error("Workspace is not a Git repository");
  const dest=resolve(path),runGit=args=>git(info.root,args,{allowFailure:true});
  const name=branch?await (freeName?freeBranchName:typedBranchName)(branch,runGit):null,start=name?await branchStart(baseBranch,runGit):null;
  const folderHeld=await holdsAnything(dest);
  const args=["worktree","add"];
  if(name){ args.push("-b",name); }
  args.push(dest);
  if(baseBranch) args.push(baseBranch);
  try{
    await addWorktreeInTurn(info.root,dest,args,gitFn,signal);
    const submoduleArgs=worktreeSubmoduleArgs(submodules);
    if(submoduleArgs)await git(dest,submoduleArgs,submoduleBounds(signal));
  }catch(error){await takeBackWorktreeAdd(info.root,dest,{branch:name,start,worktree:!folderHeld}).catch(()=>{});throw error}
  return {worktree:dest,...(name?{branch:name}:{}),submodules:submodules||"recursive",info:await gitInfo(info.root,{fresh:true})};
}
// The words for a worktree that cannot be made again because its branch is gone.
export const branchGoneReason=branch=>`The worktree's branch ${branch} no longer exists, so its worktree cannot be made again.`;
// A managed worktree made again where it was, on its branch, once it is gone (a cleanup removed it, or it was lost some other way). A
// worktree lost otherwise leaves two things that make git refuse an add into its folder, and once git has, they are cleared and the add
// runs again: a folder still there and not empty (what a removal could not delete, such as an ignored node_modules, or a checkout whose
// admin folder is gone), which is moved aside beside it with everything in it (setFolderAside; the answer's setAside names it), only
// when git refused the add for it (folderInTheWay), and the entry git keeps for a worktree whose folder was deleted by hand, which git
// worktree remove clears once no folder is there. An add that still fails (the branch checked out in another worktree, say) moves the
// folder back where it was, so the person finds it as they left it. A branch deleted since cannot be checked out again, and the failure
// says so.
export async function restoreWorktree(cwd,{branch,path,submodules="recursive",gitFn=git,signal=null}){
  const info=await gitInfo(cwd);if(!info.isGit)throw new Error("Source workspace is not a Git repository");
  const dest=resolve(path);const branchName=String(branch||"").trim();if(!branchName)throw new Error("Managed worktree branch is missing");
  const add=()=>addWorktreeInTurn(info.root,dest,["worktree","add",dest,branchName],gitFn,signal);
  let setAside=null;
  try{await add()}
  catch(error){
    if(error?.name==="AbortError")throw error;// a cancel stops the action: nothing is moved aside or added again
    if(!(await git(info.root,["rev-parse","--verify","-q","refs/heads/"+branchName],{allowFailure:true})).ok)throw new Error(branchGoneReason(branchName),{cause:error});
    if(folderInTheWay(error))setAside=await setFolderAside(dest);
    const registered=parseWorktrees((await git(info.root,["worktree","list","--porcelain"],{allowFailure:true})).stdout).some(item=>samePath(item.path,dest));
    if(!setAside&&!registered)throw error;
    if(registered)await inWorktreeTurn(info.root,()=>git(info.root,["worktree","remove","--force",dest],{allowFailure:true,timeout:180000}));
    try{await add()}
    catch(again){
      if(!setAside)throw again;
      const back=await rename(setAside,dest).then(()=>true,()=>false);
      throw new Error(back?again.message:`${again.message}\nThe folder that was where the worktree was is now ${setAside}.`,{cause:again});
    }
  }
  const submoduleArgs=worktreeSubmoduleArgs(submodules);if(submoduleArgs)await git(dest,submoduleArgs,submoduleBounds(signal));
  return {worktree:dest,submodules,...(setAside?{setAside}:{}),info:await gitInfo(info.root,{fresh:true})};
}
// Whether git refused a worktree add because its folder is there and not empty: "'<folder>' already exists".
export const folderInTheWay=error=>/already exists/.test(String(error?.message||error||""));
// A folder left where a worktree is made again, not empty: moved to a free name beside it (<folder>.left-<time>), so nothing in it is
// lost. Its new path, or null when no such folder is there (git adds into an empty one).
async function setFolderAside(dest){
  const entries=await readdir(dest).catch(()=>null);if(!entries?.length)return null;
  const aside=dest+".left-"+Date.now().toString(36);
  try{await rename(dest,aside)}catch(error){throw new Error(`A folder is still where the worktree was (${dest}), and it could not be moved aside: ${error.message}`,{cause:error})}
  return aside;
}
// The links in a tree to a folder, found without going into any: each whose target is a path on a drive (a junction's always is,
// and Node's lstat tells a junction from a directory symbolic link no more than readdir does; a relative or \\server one is a symbolic
// link) and is a folder or is not there (git takes a junction to nothing for a folder too). Eight walkers read at once, each taking
// the next thing left to read, a link (its lstat, readlink and stat) before a folder (its readdir); one that finds nothing left waits
// while another reads, which may leave more, and they end once nothing is left and none reads. The walk keeps only what is left to
// read. Read so, a pnpm-like tree of 6,003 folders and 6,100 junctions took 0.7 s where one read at a time took 4.2 s, and a copy of
// this repository's node_modules (2,460 folders) 0.2 s where it took 0.5 s.
async function treeFolderLinks(tree){
  const found=[],folders=[tree],links=[],idle=[];let reading=0;
  const walker=async()=>{for(;;){
    const link=links.pop(),dir=link===undefined?folders.pop():undefined;
    if(link===undefined&&dir===undefined){if(!reading)return;await new Promise(wake=>idle.push(wake));continue}
    reading++;
    try{
      if(dir!==undefined){
        let entries=[];try{entries=await readdir(dir,{withFileTypes:true})}catch{}
        for(const entry of entries){const path=join(dir,entry.name);if(entry.isDirectory())folders.push(path);else if(entry.isSymbolicLink())links.push(path)}
        continue;
      }
      // readdir calls any reparse point a link on Windows: a OneDrive placeholder folder, say, is a folder to lstat.
      const info=await lstat(link).catch(()=>null);if(info?.isDirectory()){folders.push(link);continue}
      const target=info?.isSymbolicLink()&&await readlink(link).catch(()=>null);if(!target||!/^[A-Za-z]:[\\/]/.test(target))continue;
      const into=await stat(link).catch(()=>null);if(!into||into.isDirectory())found.push({path:link,target,live:Boolean(into)});
    }finally{reading--;if(folders.length||links.length||!reading)for(const wake of idle.splice(0))wake()}
  }};
  await Promise.all(Array.from({length:8},walker));
  return found;
}
// git's refusals before it deletes anything (builtin/worktree.c remove_worktree), checked as git checks them on the tree with its links,
// each in git's words: a lock (forced or not: Trebell never forces twice), then unless forced a submodule checked out (its git dir in
// the worktree's admin folder, modules/, or a .git of its own at a submodule the worktree's index names) and the changes git status
// shows, run as git runs it (GIT_DIR=<worktree>/.git and GIT_WORK_TREE=<worktree>, in the worktree).
async function worktreeRemoveRefusal(tree,dest,{force,gitFn}){
  const named=await readFile(join(tree,".git"),"utf8").catch(()=>""),admin=named.startsWith("gitdir: ")?resolve(tree,named.slice(8).replace(/[\r\n]+$/,"")):null;
  const lock=admin&&await readFile(join(admin,"locked"),"utf8").catch(()=>null);
  if(lock!=null)return lock.trim()?`fatal: cannot remove a locked working tree, lock reason: ${lock.trim()}\nuse 'remove -f -f' to override or unlock first`:"fatal: cannot remove a locked working tree;\nuse 'remove -f -f' to override or unlock first";
  if(force)return null;
  const own=["--git-dir="+join(tree,".git"),"--work-tree="+tree],submodules="fatal: working trees containing submodules cannot be moved or removed";
  if(admin&&(await stat(join(admin,"modules")).catch(()=>null))?.isDirectory())return submodules;
  const index=await gitFn(tree,[...own,"ls-files","--stage","-z"],{allowFailure:true,maxBuffer:256*1024*1024});if(!index.ok)return index.stderr||index.stdout;
  for(const entry of index.stdout.split("\0"))if(entry.startsWith("160000 ")&&(await gitFn(tree,["rev-parse","--resolve-git-dir",join(tree,entry.slice(entry.indexOf("\t")+1),".git")],{allowFailure:true})).ok)return submodules;
  const status=await gitFn(tree,[...own,"status","--porcelain","--ignore-submodules=none"],{allowFailure:true});
  if(status.stdout)return `fatal: '${dest}' contains modified or untracked files, use --force to delete it`;
  return status.ok?null:`${status.stderr}fatal: failed to run 'git status' on '${dest}', code ${status.code}`;
}
// rmdir takes a link to a folder out as a link, never what it points to. One to a folder that cannot be taken out (another program
// holding it, say) would be gone into, so those already out go back, nothing is removed, and the reason names any that could not go
// back, which the worktree, still there and in use, is then without; one to nothing can stay.
async function takeLinksOut(found){
  const taken=[];
  for(const link of found){
    try{await rmdir(link.path);taken.push(link)}
    catch(error){if(link.live&&await lstat(link.path).then(()=>true,()=>false)){const lost=await putLinksBack(taken);return {taken:[],failure:[`Could not take the link ${link.path} out of the worktree before removing it: ${error.message}`,...lost].join("\n")}}}
  }
  return {taken};
}
// Each link back where it was, to the same target, as a junction: every link taken out may be one, and a junction needs no developer
// mode (an absolute directory symbolic link comes back as a junction to the same folder). The ones that cannot go back, in words.
const putLinksBack=links=>Promise.all(links.map(link=>symlink(link.target,link.path,"junction").then(()=>null,error=>`Could not put back the link ${link.path}: ${error.message}`))).then(lost=>lost.filter(Boolean));
// git for Windows deletes a worktree it removes by walking its folders, and it takes a junction (what mklink /J, npm link, pnpm and
// yarn make for a folder) for a folder: it went into one and deleted what its target held before the junction, a node_modules linked
// to another checkout's or a linked library's source, forced or not (an ignored node_modules stops no remove). One whose target was
// gone, or that its walk reached after deleting its target in the same tree, made it fail ("Directory not empty") once it had deleted
// the rest and the worktree's admin entry. A symbolic link it deletes as a link, as POSIX git deletes every link. So on Windows a
// remove takes the links to a folder out of the tree (treeFolderLinks) before git deletes the rest, once git's own refusals have been
// checked on the tree as it is (worktreeRemoveRefusal). A tree without such a link, a folder with no .git file in it (the main
// worktree, a plain folder: git refuses those before it deletes anything) and git elsewhere remove as before. The walk runs in the
// repository's turn, as git's deletion does, so no add or remove in the repository comes between them: in a tree of 24,739 files in
// 2,460 folders (a copy of this repository's node_modules) it took 0.2 s, where git's remove of the tree took 7 to 16 s, and taking
// out a pnpm-like tree's 6,100 junctions, one at a time, about 4 s more. dest is as git is given it (relative to root), gitFn runs
// git, and the outcome is a result ({ok, stdout, stderr, code}), git's refusals in its words.
export async function removeWorktreeKeepingLinks(root,dest,{force=false,gitFn=git}={}){
  const remove=args=>gitFn(root,["worktree","remove",...args,dest],{allowFailure:true}),asked=force?["--force"]:[];
  if(process.platform!=="win32"||!root)return remove(asked);
  const tree=await realpath(resolve(root,dest)).catch(()=>null),dotGit=tree&&await stat(join(tree,".git")).then(info=>info.isDirectory()?"folder":"file",error=>error?.code==="ENOENT"?"none":"file");
  if(dotGit!=="file")return remove(asked);
  const found=await treeFolderLinks(tree);if(!found.length)return remove(asked);
  const refused=await worktreeRemoveRefusal(tree,dest,{force,gitFn});if(refused)return {ok:false,stdout:"",stderr:refused,code:128};
  const {taken,failure}=await takeLinksOut(found);if(failure)return {ok:false,stdout:"",stderr:failure,code:1};
  if(!taken.length)return remove(asked);
  // Forced: git's checks have passed on the tree as it was, and without its links one git tracks would read as deleted.
  const result=await remove(["--force"]);
  // git refuses with 128 before it deletes anything (a lock taken meanwhile, a .git it cannot read); once it has begun it ends with
  // 255, the admin entry deleted too, and the links stay out of what is left.
  if(!result.ok&&result.code===128&&existsSync(join(tree,".git"))){const lost=await putLinksBack(taken);if(lost.length)return {...result,stderr:[String(result.stderr).trimEnd(),...lost].join("\n")}}
  return result;
}
export async function removeWorktree(cwd,path,{force=false}={}){
  const info=await gitInfo(cwd);
  const result=await inWorktreeTurn(info.root||resolve(cwd),()=>removeWorktreeKeepingLinks(info.root,resolve(path),{force,gitFn:(dir,args,options)=>git(dir,args,{timeout:180000,...options})}));
  if(!result.ok)throw new Error(gitReason(result.stderr||result.stdout));
  return gitInfo(info.root,{fresh:true});
}
export async function sourceControlDiagnostics(cwd){
  const [gitVersion,ghVersion,ghAuth]=await Promise.all([
    run("git",["--version"],{cwd,allowFailure:true}),
    run("gh",["--version"],{cwd,allowFailure:true}),
    run("gh",["auth","status"],{cwd,allowFailure:true}),
  ]);
  return {
    git:{installed:gitVersion.ok,version:(gitVersion.stdout||gitVersion.stderr).split(/\r?\n/)[0]||null},
    github:{installed:ghVersion.ok,version:(ghVersion.stdout||"").split(/\r?\n/)[0]||null,authenticated:ghAuth.ok,detail:(ghAuth.stdout||ghAuth.stderr).trim()},
  };
}
export async function listPullRequests(cwd){
  const result=await run("gh",["pr","list","--limit","50","--json","number,title,state,isDraft,url,headRefName,baseRefName,author,reviewDecision,statusCheckRollup"],{cwd,allowFailure:true,maxBuffer:4*1024*1024});
  if(!result.ok) return {ok:false,error:(result.stderr||result.stdout).trim(),items:[]};
  try{return {ok:true,items:JSON.parse(result.stdout)}}catch{return {ok:false,error:"Could not parse gh output",items:[]}}
}
export async function createPullRequest(cwd,{title,body="",base=null,draft=false}){
  const args=["pr","create","--title",title,"--body",body];
  if(base) args.push("--base",base);
  if(draft) args.push("--draft");
  const result=await run("gh",args,{cwd});
  return {url:result.stdout.trim()};
}

export async function pullRequestDetail(cwd,number){
  const result=await run("gh",["pr","view",String(number),"--json","number,title,body,state,isDraft,url,headRefName,baseRefName,author,reviewDecision,statusCheckRollup,comments,reviews,files,commits"],{cwd,allowFailure:true,maxBuffer:8*1024*1024});
  if(!result.ok) return {ok:false,error:(result.stderr||result.stdout).trim(),item:null};
  try{return {ok:true,item:JSON.parse(result.stdout)}}catch{return {ok:false,error:"Could not parse gh output",item:null}}
}
export async function commentOnPullRequest(cwd,number,body){
  const result=await run("gh",["pr","comment",String(number),"--body",body],{cwd});
  return {ok:true,url:result.stdout.trim()};
}
export async function reviewPullRequest(cwd,number,{event="COMMENT",body=""}={}){
  const flag=event==="APPROVE"?"--approve":event==="REQUEST_CHANGES"?"--request-changes":"--comment";
  const args=["pr","review",String(number),flag];
  if(body) args.push("--body",body);
  await run("gh",args,{cwd});
  return {ok:true};
}
export async function mergePullRequest(cwd,number,{method="squash",auto=false}={}){
  const flag=method==="merge"?"--merge":method==="rebase"?"--rebase":"--squash";
  const args=["pr","merge",String(number),flag];
  if(auto) args.push("--auto"); else args.push("--delete-branch");
  const result=await run("gh",args,{cwd});
  return {ok:true,output:(result.stdout||result.stderr).trim()};
}

export async function updatePullRequestBranch(cwd,number,{rebase=true}={}){
  const args=["pr","update-branch",String(number)];
  if(rebase) args.push("--rebase");
  const result=await run("gh",args,{cwd,allowFailure:true,maxBuffer:4*1024*1024});
  if(!result.ok) throw new Error((result.stderr||result.stdout||"Could not update PR branch").trim());
  return {ok:true,output:(result.stdout||result.stderr).trim()};
}
