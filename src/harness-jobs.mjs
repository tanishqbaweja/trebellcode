import { randomUUID } from "node:crypto";
import { InstallFailure } from "./harness-install-failure.mjs";
import { JobFailure } from "./jobs.mjs";

// Installing, updating and removing the harnesses of this computer as jobs (docs/ui-spec/17-harnesses.md HARNESS-INSTALL-01, HARNESS-UPDATE-01;
// S3-22, S3-24). What a harness is installed with and which command runs is the manager's (agent-runtime-manager.mjs). Here is what goes on
// around it: one at a time where two would write to the same place, and a program changed only once nothing here runs it.

/** How often a job looks whether the turns it waits for have ended. */
const LOOK_MS=500;
const turns=count=>`Waiting for ${count} turn${count===1?"":"s"} to end`;

/**
 * jobs: the server's slow actions. runtimes: its AgentRuntimeManager. use: what runs in profiles of a harness here:
 * - working(instances): how many threads work in them, or have a message on its way there;
 * - close(instances): closes what rests in them, and has what works close once that ends;
 * - changed(instances): they run another program from now on, so the lists kept of the one before go.
 */
export function createHarnessJobs({jobs,runtimes,use,platform=process.platform}){
  // Where a program that runs cannot be replaced. A message sent while a job waits goes out all the same, to the program that is there.
  const quietIn=instances=>({
    async done(act){
      let working=use.working(instances);if(!working)return;
      const ended=(async()=>{
        while(working&&!act.signal.aborted){
          await new Promise(resolve=>setTimeout(resolve,LOOK_MS));
          const left=use.working(instances);if(left&&left!==working)act.step(turns(left));working=left;
        }
      })();
      await act.wait(turns(working),ended);
    },
    // Nothing is closed before nothing works any more, and what comes at that moment is waited for again.
    async free(){if(use.working(instances))return false;await use.close(instances);return use.working(instances)===0},
  });
  const waiting=({target})=>`Waiting for ${runtimes.nameOf(target.harness)}`;
  // Why it did not work, as the window words it, with what the program said.
  const failure=error=>error instanceof InstallFailure?new JobFailure(error.said??error.message,{code:error.code,facts:error.facts}):error;
  // What goes on with each profile's program and what waits for it, in the order they go: the profile says the first of them.
  const going=new Map(),of=id=>going.get(id)??[];
  const show=instances=>{for(const instance of instances)runtimes.setWork([instance],of(instance.id)[0]?.work??null)};
  // work: install, update or remove. Every profile that runs the program is told of it, and asked again once it ended, however it did.
  function start(instance,work,{step,together,batch=null,self=false,run}){
    const shared=runtimes.onSameProgram(instance),mine={work,job:null};
    const job=jobs.start({kind:`harness.${work}`,target:{harness:instance.kind,profile:instance.id},step,canCancel:true,together:[`harness:${instance.kind}`,...together],waiting,batch,self,over:()=>{for(const {id} of shared)going.set(id,of(id).filter(each=>each!==mine));show(shared)},run:async act=>{
      try{return await run(act,shared)}
      catch(error){throw act.signal.aborted?error:failure(error)}
      finally{await runtimes.askAfresh(shared,instance.id)}
    }});
    // A second press gives the job that goes on already.
    if(!of(instance.id).some(each=>each.job===job.id)){mine.job=job.id;for(const {id} of shared)going.set(id,[...of(id),mine]);show(shared)}
    return job;
  }
  /** Installs a harness that is not here, or updates one that is. version: the release to put in place of the newest. self: no person pressed for it. */
  function install(instance,{version=null,batch=null,self=false}={}){
    const {kind}=instance,here=runtimes.isHere(instance),{installWith}=runtimes.installWay(kind),update=runtimes.knownStatus(instance).update,by=here?update?update.by:"npm":installWith;
    // A tool that keeps many programs writes to one folder for all of them, so what it installs waits for what it installed before.
    const shared=["own","launcher","installer","download",null].includes(by)?[]:[`tool:${by}`];
    return start(instance,here?"update":"install",{
      step:by==="download"?"Downloading":`${here?"Updating":"Installing"} with ${runtimes.toolName(kind,by)}`,together:[...shared,...(batch?[`batch:${batch.id}`]:[])],batch,self,
      run:async(act,shared)=>{
        const installed=await runtimes.installFor(instance,{version,act,quiet:here&&platform==="win32"?quietIn(shared):null});
        // Elsewhere the threads go on with the program they have in memory, and take the new one with their next message.
        if(platform!=="win32")await use.close(shared);
        await use.changed(shared);return {version:installed.version??installed.targetVersion};
      },
    });
  }
  /** Every harness with a newer version that can be put in place, one after the other. */
  function updateAll(){
    const all=runtimes.toUpdate(),id=randomUUID();
    return all.map((instance,at)=>install(instance,{batch:{id,number:at+1,all:all.length}}));
  }
  /** Takes away the copy that Trebell Code downloaded itself. */
  function remove(instance){
    return start(instance,"remove",{step:"Removing",together:[],run:async(act,shared)=>{
      const {copy}=runtimes.knownStatus(instance);await runtimes.removeCopy(instance,{act,quiet:quietIn(shared)});await use.changed(shared);return {bytes:copy?.bytes??0};
    }});
  }
  const profile=({runtime,instanceId})=>{
    const all=runtimes.instances(),found=all.find(item=>item.id===instanceId&&(!runtime||item.kind===runtime))??(instanceId?null:all.find(item=>item.kind===runtime));
    if(!found||found.kind==="native")throw new Error("There is no such harness here.");
    return found;
  };
  return {
    install,updateAll,remove,
    /** What POST /api/agent-runtimes asks for with "job": true. */
    start({action,version,...asked}){
      if(action==="update-all")return {jobs:updateAll()};
      if(asked.environmentId!=null)throw new Error("Trebell Code installs a harness as a job on this computer alone.");
      if(action==="remove")return {job:remove(profile(asked))};
      if(action==="install")return {job:install(profile(asked),{version:/^\d+(?:\.\d+){2}[\w.+-]*$/.test(String(version??""))?String(version):null})};
      throw new Error("A harness is installed, updated or removed.");
    },
  };
}
