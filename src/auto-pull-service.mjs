// A project's pull that has not ended after waitMs (a fast-forward whose checkout is held, by a filter such as Git LFS's downloading what
// it checks out) goes on by itself, and the sweep goes on to the next project: one project's pull never holds the sweep, nor every sweep
// after it (gui-server's autoPullRunning). running keeps the pulls still going, by project, from one sweep to the next: a project whose
// pull is still going is not pulled again until it ends (still_running), and its end is logged as a sweep's would be.
export const AUTO_PULL_WAIT_MS=3*60_000;
const LATE=Symbol("late");
export async function sweepAutoPullProjects({state,pullProject,log=()=>{},running=new Map(),waitMs=AUTO_PULL_WAIT_MS}={}){
  if(!state||typeof state.projects!=="function"||typeof state.projectSettings!=="function")throw new Error("Auto-pull state is required");
  if(typeof pullProject!=="function")throw new Error("Auto-pull project runner is required");
  const summary={eligible:0,updated:0,skipped:0,failed:0,results:[]};
  const logged=(project,result)=>{
    if(result?.ok&&result?.changed)log("Updated "+project.path+" from "+(result.defaultBranch||"default branch"));
    else if(result?.reason&&["fetch_failed","compare_failed"].includes(result.reason))log("Skipped "+project.path+": "+result.reason+(result.error?": "+result.error:""));
  };
  const failure=(project,error)=>log("Auto-pull failed for "+project.path+": "+(error.message||String(error)));
  for(const project of state.projects()){
    const enabled=Boolean(state.projectSettings(project.path,project.environmentId||null).effective.autoPull);
    if(!enabled)continue;
    summary.eligible++;
    const entry={projectId:project.id||null,path:project.path,environmentId:project.environmentId||null},key=(project.environmentId||"")+"\u0000"+project.path;
    if(running.has(key)){summary.skipped++;summary.results.push({...entry,ok:false,reason:"still_running"});continue}
    const pull=Promise.resolve().then(()=>pullProject(project));running.set(key,pull);
    pull.then(()=>{},()=>{}).then(()=>{if(running.get(key)===pull)running.delete(key)});
    let timer;
    try{
      const result=await Promise.race([pull,new Promise(resolve=>{timer=setTimeout(()=>resolve(LATE),waitMs);timer.unref?.()})]);
      if(result===LATE){
        summary.skipped++;summary.results.push({...entry,ok:false,reason:"still_running"});
        log("Still pulling "+project.path+" after "+Math.round(waitMs/1000)+" s: the sweep goes on, and the pull ends on its own.");
        pull.then(late=>logged(project,late),error=>failure(project,error));
        continue;
      }
      summary.results.push({...entry,...result});
      if(result?.ok&&result?.changed)summary.updated++;else summary.skipped++;
      logged(project,result);
    }catch(error){
      summary.failed++;summary.results.push({...entry,ok:false,reason:"error",error:error.message||String(error)});
      failure(project,error);
    }finally{clearTimeout(timer)}
  }
  return summary;
}
