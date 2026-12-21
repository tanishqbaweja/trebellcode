import { execFile } from "node:child_process";
import { constants, setPriority } from "node:os";
import { posix, win32 } from "node:path";
import { fileURLToPath } from "node:url";

// A process's creation time as Windows keeps it (a FILETIME: 100 ns steps since 1601), in ms since 1970.
const FILETIME_1970=116444736000000000n;
export const fileTimeMs=created=>Number((BigInt(created)-FILETIME_1970)/10000n);

// A system executable cannot open a file inside Electron's archive. Use the unpacked copy in the installed app,
// and the file beside this module in a source checkout. Never look in the terminal's working folder.
export function windowsSnapshotPath(modulePath,resources){
  const path=modulePath.startsWith("/")?posix:win32;
  const folder=path.dirname(modulePath),app=path.dirname(folder);
  const packaged=resources&&path.relative(path.join(resources,"app.asar"),app)==="";
  const src=packaged?path.join(app+".unpacked","src"):folder;
  return path.join(src,"windows-process-snapshot.js");
}

// Both readers finish with a count, so even a successful exit with truncated output cannot supply a partial tree.
function readRows(output){
  const lines=output.split(/\r?\n/),rows=[],seen=new Set();
  if(lines.pop()!==""||lines.pop()!==String(lines.length))throw new Error("Incomplete Windows process listing");
  for(const line of lines){
    const match=/^(\d{1,10}) (\d{1,10}) (\d{1,20})$/.exec(line);
    if(!match)throw new Error("Invalid Windows process row");
    const pid=Number(match[1]),ppid=Number(match[2]),created=BigInt(match[3]);
    if(pid>0xffffffff||ppid>0xffffffff||created>0xffffffffffffffffn||seen.has(pid))throw new Error("Invalid Windows process identity");
    seen.add(pid);
    if(pid)rows.push({pid,ppid,created});
  }
  if(!rows.length)throw new Error("The process listing was empty");
  return rows;
}

function snapshot(file,args,timeout){
  return new Promise((resolve,reject)=>{
    const lister=execFile(file,args,{windowsHide:true,timeout,maxBuffer:16*1024*1024},(error,stdout,stderr)=>{
      if(error||stderr)return reject(new Error("Windows process listing failed"));
      try{resolve(readRows(stdout))}catch(error){reject(error)}
    });
    // A terminal worker can be running at idle priority. Its listing still has to finish before Stop's deadline.
    try{setPriority(lister.pid,constants.priority.PRIORITY_NORMAL)}catch{}
  });
}

// Both readers ask the same local provider. If Windows Script Host is unavailable or disabled, use the original
// PowerShell reader with only the time left, not a second timeout. Neither reader needs a command line or name.
export async function listWindowsProcesses({timeoutMs=3000}={}){
  const root=process.env.SystemRoot;
  if(!/^[a-z]:[\\/]/i.test(root??""))throw new Error("Windows system directory unavailable");
  const system=win32.join(root,"System32"),deadline=performance.now()+timeoutMs;
  // The terminal worker runs Electron as Node, which need not expose the main process's resourcesPath.
  const resources=process.resourcesPath??(process.versions.electron?win32.join(win32.dirname(process.execPath),"resources"):null);
  const script=windowsSnapshotPath(fileURLToPath(import.meta.url),resources);
  try{return await snapshot(win32.join(system,"cscript.exe"),["//Nologo","//B","//E:JScript",script],timeoutMs)}
  catch(error){
    const left=Math.floor(deadline-performance.now());
    if(left<1)throw error;
    const command="$ErrorActionPreference='Stop'; $n=0; Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,CreationDate | ForEach-Object { $n++; ''+$_.ProcessId+' '+$_.ParentProcessId+' '+$(if($_.CreationDate){$_.CreationDate.ToFileTimeUtc()}else{0}) }; $n";
    return snapshot(win32.join(system,"WindowsPowerShell","v1.0","powershell.exe"),["-NoLogo","-NoProfile","-NonInteractive","-Command",command],left);
  }
}

function byParent(rows){const children=new Map();for(const row of rows){const list=children.get(row.ppid);if(list)list.push(row);else children.set(row.ppid,[row])}return children}

// The process tree of a shell in one listing: the shell (pid, created between from and to, ms since 1970: around the terminal's
// start, so a later process that got the pid of a shell that has gone is not taken for it), then each process whose parent is in
// the tree and that was created after that parent (an older process names a parent whose pid was later reused). Empty when the
// shell is not running.
export function processTree(rows,{pid,from=-Infinity,to=Infinity}){
  const root=rows.find(row=>row.pid===pid&&row.created>0n&&fileTimeMs(row.created)>=from&&fileTimeMs(row.created)<=to);
  if(!root)return [];
  const children=byParent(rows),tree=[root],seen=new Set([root]);
  for(let index=0;index<tree.length;index++)for(const child of children.get(tree[index].pid)||[])if(!seen.has(child)&&child.created>=tree[index].created){seen.add(child);tree.push(child)}
  return tree;
}

// A terminal's shell is a direct child of its worker. Without the worker, the spawn window or the creation
// time, a number alone is never evidence that the process belongs to this terminal.
export function terminalTree({pid,workerPid,startedFrom,startedTo,endsTree},rows){
  if(!(workerPid>0)||!Number.isFinite(startedFrom)||!Number.isFinite(startedTo))return [];
  const tree=processTree(rows,{pid,from:startedFrom-1000,to:startedTo+1000});
  if(tree[0]?.ppid!==workerPid)return [];
  return endsTree?tree:[tree[0]];
}

// Startup evidence can be much older than the two snapshots around Stop. A missing parent could have been
// replaced and that replacement gone too. Only a parent still identifiable in this listing can add new children.
// A detached program we already saw remains identifiable even after its entire parent chain has exited.
export function liveTerminalTree(session,rows){
  const known=session.startTree;
  if(!session.endsTree||!known?.length)return terminalTree(session,rows);
  const now=new Map(rows.map(row=>[row.pid,row.created]));
  return treeLeft(known.filter(row=>row.created>0n&&now.get(row.pid)===row.created),rows);
}

// What of a tree listed before runs in a later listing: each process of the tree that still runs (the same pid and creation time:
// a later process that got the pid of one that has gone is not it), and each process started since by one of the tree's, or by one
// of those: its parent's pid, created after that parent and, when a later process now holds the parent's pid, before that one (it
// can only have been started by the parent while that ran).
export function treeLeft(tree,rows){
  const now=new Map(rows.map(row=>[row.pid,row])),children=byParent(rows),members=[...tree],left=[],seen=new Set(tree.map(row=>row.pid+":"+row.created));
  for(const row of tree)if(row.created>0n&&now.get(row.pid)?.created===row.created)left.push(row);
  for(let index=0;index<members.length;index++){
    const parent=members[index],holder=now.get(parent.pid),reused=holder&&holder.created!==parent.created?holder.created:null;
    if(!parent.created||reused===0n)continue;
    for(const child of children.get(parent.pid)||[]){
      const key=child.pid+":"+child.created;
      if(seen.has(key)||child.created<parent.created||(reused!==null&&child.created>=reused))continue;
      seen.add(key);members.push(child);left.push(child);
    }
  }
  return left;
}
