import pty from "node-pty";
import { readNdjsonLines } from "./ndjson-lines.mjs";
import { listWindowsProcesses, terminalTree, liveTerminalTree, treeLeft } from "./windows-process-tree.mjs";
import { shortenWindowsExitWait } from "./windows-pty-exit.mjs";

const sessions=new Map();
// How long, at most, a project action's programs on its console have from their close event to end, before what is left of its
// process tree is ended.
const GRACE_MS=2000;

// Closes a terminal's pseudo-console on Windows (ClosePseudoConsole), once, through node-pty's own call for it rather than its
// kill. That kill also ended every program on the console about 200 ms later (its console-list agent, a process it forks, which
// a worker without a console would show in a console window of its own) and closed the console's output pipe, so only the program
// attached last got its close event in time. Now each program on the console gets its close event in turn, the last attached first
// (CTRL_CLOSE_EVENT: SIGHUP in Node, SIGTERM in Go, so a docker compose up stops its containers and a server runs its shutdown hook),
// Windows ends one that has not exited 5 s after its event, and the console host goes once they have, also when the worker has
// exited by then. A program started off the console (Notepad, a browser) is not reached and runs on, as when a terminal tab closes.
// The console's output is read until the console host closes it, as ClosePseudoConsole asks, so the terminal's exit comes once the
// programs on it have ended (a Stop answers then, not while a program still runs its shutdown hook), and node-pty's reader for it (a
// worker thread, which stays until it is disposed) goes after that exit. Marked closed (consoleClosed), the console keeps node-pty's
// own second of idle output before that exit, where a terminal whose program ends by itself waits a tenth of one, and at least a
// quarter of a second from the program's exit (windows-pty-exit.mjs).
// The input pipe is closed too: once the shell has gone node-pty no longer closes the console, and its console host stayed until the
// worker exited.
function closeConsole(term){
  if(term.consoleClosed)return;term.consoleClosed=true;
  const agent=term._agent;
  if(agent?._useConpty===true&&agent._useConptyDll===false&&typeof agent._ptyNative?.kill==="function"){
    try{agent._ptyNative.kill(agent._pty,false)}catch{}
    term.onExit(()=>{try{agent._conoutSocketWorker?.dispose()}catch{}});
  }else try{term.kill()}catch{}
  try{agent?._inSocket?.destroy()}catch{}
}
// Snapshot a project action while the shell and its program still link their children. The manager needs the same
// evidence if the worker dies. A short command can finish before the listing, and never waits for it to return.
function captureAction(term){
  const exited=new Promise(resolve=>term.onExit(()=>resolve([])));
  const listed=listWindowsProcesses({timeoutMs:3000}).then(rows=>terminalTree(term,rows),()=>[]);
  return Promise.race([exited,listed]).then(tree=>{term.startTree=tree;return tree});
}

// A Quit can end many terminals together. Share a simultaneous lookup, but never use a pre-close lookup to
// decide what is still running after close, or a lookup that began before this particular terminal started.
const listings=new Map();
function sharedListing(stage,started){
  let current=listings.get(stage);
  const at=Date.now();
  if(!current||current.at<started||at-current.at>100){
    current={at,rows:listWindowsProcesses({timeoutMs:3000}).catch(()=>null)};
    listings.set(stage,current);
    current.rows.finally(()=>{if(listings.get(stage)===current)listings.delete(stage)});
  }
  return current.rows;
}
// The PTY can report exit before the last tree check. Keep that work alive across Quit even when sessions has
// already forgotten the console. A normal tab or sign-in never owns a detached program.
const ending=new Set();
function end(term){
  if(term.ending)return term.ending;
  const work=endProgram(term);
  term.ending=work;ending.add(work);work.finally(()=>ending.delete(work));
  return work;
}
async function endProgram(term){
  if(process.platform!=="win32"){try{term.kill()}catch{}return}
  if(!term.endsTree){closeConsole(term);return}
  const exited=new Promise(resolve=>term.onExit(()=>resolve()));
  const rows=await sharedListing("before",term.startedTo);
  // Only processes verified immediately before the close can identify children that appeared during it.
  const tree=rows?liveTerminalTree(term,rows):null;
  closeConsole(term);
  let timer=null;await Promise.race([exited,new Promise(resolve=>{timer=setTimeout(resolve,GRACE_MS)})]);clearTimeout(timer);
  const later=await sharedListing("after",term.startedTo);
  // Liveness alone cannot distinguish a reused process id. Never force an unverified process.
  if(!later)return;
  const left=tree?treeLeft(tree,later):liveTerminalTree(term,later);
  for(const row of left)try{process.kill(row.pid)}catch{}
}
function send(value){ process.stdout.write(JSON.stringify(value)+"\n"); }
function reply(rid,result){ send({type:"response",rid,ok:true,result}); }
function fail(rid,error){ send({type:"response",rid,ok:false,error:error instanceof Error?error.message:String(error)}); }
function shellSpec(){
  if(process.platform==="win32") return {file:process.env.COMSPEC||"powershell.exe",args:[]};
  return {file:process.env.SHELL||"/bin/bash",args:[]};
}
async function handle(msg){
  const {rid,action}=msg;
  try{
    if(action==="create"){
      const spec=shellSpec();
      const baseEnv=msg.replaceEnv?{}:process.env;
      const startedFrom=Date.now();
      const term=pty.spawn(msg.shell||spec.file,msg.args||spec.args,{
        name:"xterm-256color",cols:msg.cols||120,rows:msg.rows||32,cwd:msg.cwd||process.cwd(),
        env:{...baseEnv,...(msg.env||{}),TERM:"xterm-256color"},
      });
      // When its shell started (it starts within the spawn), so that a later process that gets its pid is not taken for it.
      Object.assign(term,{startedFrom,startedTo:Date.now(),endsTree:Boolean(msg.endsTree)});
      // On Windows its exit is reported once its console's output has been idle a tenth of a second, and no sooner than a quarter of
      // a second after its program's exit, not node-pty's second.
      if(process.platform==="win32")shortenWindowsExitWait(term);
      sessions.set(msg.id,term);
      term.onData(data=>send({type:"output",id:msg.id,data}));
      term.onExit(({exitCode,signal})=>{sessions.delete(msg.id);send({type:"exit",id:msg.id,exitCode,signal});});
      const {startedTo,endsTree}=term;
      if(process.platform==="win32"&&endsTree){term.workerPid=process.pid;term.capture=captureAction(term)}
      // Acknowledge the spawn before output arrives. The manager records that output even while the lookup runs.
      reply(rid,{pid:term.pid,startedFrom,startedTo});
    }else if(action==="startupTree"){
      const tree=await sessions.get(msg.id)?.capture??[];
      reply(rid,tree.map(({pid,ppid,created})=>[pid,ppid,String(created)]));
    }else if(action==="write"){
      const term=sessions.get(msg.id); if(!term) throw new Error("Terminal session not found");
      term.write(msg.data||""); reply(rid,{ok:true});
    }else if(action==="resize"){
      const term=sessions.get(msg.id); if(!term) throw new Error("Terminal session not found");
      term.resize(Math.max(2,msg.cols||120),Math.max(2,msg.rows||32)); reply(rid,{ok:true});
    }else if(action==="kill"){
      const term=sessions.get(msg.id); if(term) await end(term); sessions.delete(msg.id); reply(rid,{ok:true});
    }else if(action==="shutdown"){
      await Promise.all([...ending,...[...sessions.values()].map(end)]);
      sessions.clear(); reply(rid,{ok:true}); setTimeout(()=>process.exit(0),20);
    }else throw new Error("Unknown action");
  }catch(error){ fail(rid,error); }
}
// The server's end of stdin closed: the server is gone (it crashed, or something ended it before its shutdown), so its terminals
// and the programs they run end with it, as on its shutdown, instead of running on with nothing left to stop them (a test run that
// was cut short left a project action's dev server running for a day). On Windows the worker is detached (terminal-manager.mjs), so
// that it outlives a server that dies and gets here. The terminals get up to 2 s to end, 12 s on Windows, where a project action's
// tree is listed and its programs get their grace period first.
function ownerGone(){
  // The server's end of stdout and stderr is gone too: a terminal's exit told to it fails on the closed pipe, which must not end the
  // worker before the other terminals' programs have ended.
  process.stdout.on("error",()=>{});process.stderr.on("error",()=>{});
  const ended=[...sessions.values()].map(term=>Promise.all([new Promise(resolve=>term.onExit(()=>resolve())),end(term)]));
  sessions.clear();
  Promise.race([Promise.all([...ended,...ending]),new Promise(resolve=>setTimeout(resolve,process.platform==="win32"?12000:2000))]).then(()=>process.exit(0));
}
// The server's messages are JSON lines split on "\n" alone: readline also split one at a U+2028 or U+2029 in a person's input, and
// the input went nowhere. Its end, or a failure or close of the pipe, is the server gone.
readNdjsonLines(process.stdin,line=>{
  try{handle(JSON.parse(line));}catch(error){send({type:"workerError",error:String(error)})}
},{onEnd:ownerGone});
