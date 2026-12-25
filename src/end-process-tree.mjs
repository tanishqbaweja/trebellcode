import spawn from "cross-spawn";
import { placedCommand } from "./command-on-path.mjs";

// Ends a program that ran out of time, with everything it started. On Windows its whole tree is ended at once. Elsewhere it has to have been
// started in a process group of its own (detached): the group is asked to end, and what is left of it after graceMs is killed. It resolves
// once nothing of it is left, or once it has been killed.
// kill: how a signal is sent, which a test stands in for.
export async function endProcessTree(child,{graceMs=2000,platform=process.platform,kill=process.kill.bind(process)}={}){
  const pid=child?.pid;if(!pid)return;
  if(platform==="win32"){
    await new Promise(resolve=>{
      let settled=false;const done=()=>{if(settled)return;settled=true;resolve()};
      try{const killer=spawn(placedCommand("taskkill"),["/PID",String(pid),"/T","/F"],{windowsHide:true,stdio:"ignore"});killer.once("exit",done);killer.once("error",done);setTimeout(done,2000).unref?.()}catch{done()}
    });
    return;
  }
  // A child that was not given a group of its own is ended alone.
  const signal=name=>{try{kill(-pid,name)}catch{try{child.kill(name)}catch{}}};
  const left=()=>{try{kill(-pid,0);return true}catch(error){return error?.code==="EPERM"}};
  signal("SIGTERM");
  for(const end=Date.now()+graceMs;left()&&Date.now()<end;)await new Promise(resolve=>setTimeout(resolve,50));
  if(left())signal("SIGKILL");
}
