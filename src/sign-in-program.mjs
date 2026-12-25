import { homedir } from "node:os";
import { win32 } from "node:path";
import { JobFailure } from "./jobs.mjs";
import { signInAsks, signInSaid } from "./sign-in-output.mjs";
import { interactiveTerminalCommand } from "./terminal-command.mjs";
import { TerminalManager } from "./terminal-manager.mjs";

// A program's own sign-in as a slow action of the server (docs/ui-spec/17-harnesses.md HARNESS-SIGNIN-01, 18-connections.md CONNECT-HOSTS-01):
// it runs in a terminal of the server's own that no window lists and nothing stores, and the window gets what it asks of the person. The
// program opens its page and keeps its sign-in itself. What it prints goes nowhere from here but, at its end, one line without a page or code.

/** How often its output is looked at. What it asks for counts once two looks in a row read it alike, so nothing is taken half printed. */
const LOOK_MS=250;
/** So wide that no program breaks the address of its page over two lines. */
const COLUMNS=2000;
/** How long a sign-in has, and how long a program has until it gives a page or a code: some need half a minute to start. */
export const SIGN_IN_MS=10*60_000,SIGN_IN_PAGE_MS=60_000;
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));

/** Why a sign-in that ran out of its time ended. */
export const notFinished=ms=>{const minutes=Math.max(1,Math.round(ms/60_000));return new JobFailure(`It was not finished in ${minutes} minute${minutes===1?"":"s"}.`,{code:"not-finished",facts:{minutes}})};

// What a terminal starts for a program. On Windows a launcher and a command that only PATH finds need cmd.exe, whose line it takes whole.
function inTerminal(command,args,platform){
  if(platform!=="win32"||(win32.isAbsolute(command)&&/\.exe$/i.test(command)))return {shell:command,args};
  return {shell:process.env.COMSPEC||"cmd.exe",args:`/d /s /c "${interactiveTerminalCommand(command,args,{platform})}"`};
}

/**
 * Runs it for a job (act, jobs.mjs) with env as its whole environment, and gives how it ended: ok; asked, whether it asked the person for anything;
 * and said, its own words. It ends as failed with
 * no-page when nothing to go on came within pageMs, and with not-finished after allMs. Cancelled, it ends with everything it started.
 */
export async function signInWithProgram(act,{command,args,env,cwd=homedir(),serverEnv=process.env,platform=process.platform,pageMs=SIGN_IN_PAGE_MS,allMs=SIGN_IN_MS}){
  const terminals=new TerminalManager({env:serverEnv,persist:false}),begun=Date.now(),given=[],found={open:null,show:null};
  let output="",before="",pastes=false,asked=false,answered=false,waits=null;
  terminals.on("output",(_id,data)=>{output+=data});
  const stopped=new Promise((_resolve,reject)=>{act.signal.addEventListener("abort",()=>reject(act.signal.reason),{once:true})});stopped.catch(()=>{});
  const type=(id,text)=>terminals.write(id,text).catch(()=>{});
  try{
    const {id}=await terminals.create({cwd,cols:COLUMNS,rows:50,env,replaceEnv:true,endsTree:true,...inTerminal(command,args,platform)});
    const ended=terminals.waitForExit(id,{timeoutMs:allMs+60_000}).then(end=>({end}));
    for(;;){
      const came=await Promise.race([ended,stopped,...(waits?[waits]:[]),pause(LOOK_MS)]);
      if(came?.end){act.done();return {ok:came.end.exitCode===0,asked,said:signInSaid(output,given)}}
      if(came){
        // Its code goes to the program as if it were typed there, without anything that would steer a terminal.
        const text=came.value.replace(/\p{Cc}/gu,"").trim();given.push(text);
        waits=null;pastes=false;answered=true;output=before="";act.step("Checking the account");
        await type(id,text);await pause(50);await type(id,"\r");continue;
      }
      const asks=signInAsks(output),read=JSON.stringify(asks),steady=read===before;before=read;
      if(steady){
        found.open=asks.open??found.open;found.show=asks.show??found.show;pastes||=asks.paste;
        if(asks.enter){output=before="";await type(id,"\r")}
      }
      // Once it has a code it asks again only where it wants another.
      if(answered?pastes:found.open||found.show||pastes){
        const needs={...found,paste:pastes,opened:true};asked=true;
        if(waits)act.asks(needs);else{act.step("Waiting for the browser");waits=act.ask(needs).then(value=>({value}));waits.catch(()=>{})}
      }else if(!answered&&Date.now()-begun>pageMs)throw new JobFailure("It gave no page and no code.",{code:"no-page"});
      if(Date.now()-begun>allMs)throw notFinished(allMs);
    }
  }finally{await terminals.shutdown()}
}
