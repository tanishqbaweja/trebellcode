// The harness programs of a computer, stood in for where Trebell checks them, so that no test starts one the computer really has. A program
// that is not named in answers is not there.
import { basename } from "node:path";
import { runHarnessProgram } from "../../src/agent-runtime-manager.mjs";

export const said=stdout=>({ok:true,code:0,error:null,stdout,stderr:""});
export const missing=Object.freeze({ok:false,code:null,error:"spawn ENOENT",stdout:"",stderr:""});
export const ranOut=Object.freeze({ok:false,code:null,error:"probe timed out",stdout:"",stderr:""});
export const ended=stderr=>({ok:false,code:1,error:null,stdout:"",stderr});
/**
 * answers: what a program answers, by its name and first word ("claude --version"): a result, or a function that is given its limit, all its
 * words and how it was started, and gives one, or nothing for a program that is not there. real: programs that run after all, by their path. ran: what was asked, each with its limit. run goes to the server as harnessRun.
 */
export function harnessPrograms(answers={},real=[]){
  const ran=[];
  return {ran,answers,run:async(command,args=[],options={})=>{
    if(real.includes(command))return runHarnessProgram(command,args,options);
    const asked=`${basename(command).replace(/\.(?:exe|cmd|bat)$/i,"")} ${args[0]}`,answer=answers[asked];ran.push([asked,options.timeoutMs]);
    return (typeof answer==="function"?await answer(options.timeoutMs,args,options):answer)??missing;
  }};
}
