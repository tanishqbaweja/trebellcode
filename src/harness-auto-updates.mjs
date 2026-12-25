import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { readJsonObjectFile, writeJsonFile } from "./json-file.mjs";
import { trebellHome } from "./paths.mjs";

// Harnesses that keep themselves up to date (docs/ui-spec/17-harnesses.md HARNESS-AUTO-01, S3-25). After a look for new releases, look() goes through the
// programs that have a newer one. Each is updated in every way as Update does it (harness-jobs.mjs), once the release has been out for three days and no
// agent is at work. When a release was first seen and what became of it stays in a file of its own, so that a restart neither begins the three days anew nor
// tries again what has failed three times.

const DAY=86_400_000,OUT_FOR=3*DAY,TRIES=3;
/** How often it looks whether the agents that are at work have ended, and how long after something new is known it looks, as several checks end at once. */
const LOOK_AGAIN=60_000,SOON=1000;
// A timer waits no longer than this, some 24 days.
const LONGEST=2**31-1;

/**
 * runtimes: the server's AgentRuntimeManager. update(instance): starts Update for a profile and gives its job once that has ended. atWork(): how many threads
 * of any harness have a turn, a request that waits for the person or work in the background. wanted(): whether the switch is on and new versions are looked
 * for. resting(): whether Trebell Code rests (SETTINGS-BACKGROUND-01).
 */
export function createHarnessAutoUpdates({runtimes,update,atWork,wanted,resting=()=>false,env=process.env,now=Date.now,later=setTimeout,forget=clearTimeout}){
  const path=join(trebellHome(env),"harness-updates.json"),read=readJsonObjectFile(path),programs=read.value;let timer=null,running=false,closed=false;
  // A file that cannot be read is left as it is, and one that cannot be written costs only what a restart would have known.
  const save=()=>{if(!read.unreadable)try{mkdirSync(dirname(path),{recursive:true});writeJsonFile(path,programs,{mode:0o600})}catch{}};
  const wake=ms=>{forget(timer);timer=closed||ms===null?null:later(()=>void look(),Math.min(Math.max(ms,0),LONGEST));timer?.unref?.()};
  function known(instance,version){
    const id=runtimes.programOf(instance),held=programs[id];if(held?.version===version)return held;
    programs[id]={version,seenAtMs:now(),tries:0,...(held?.updated?{updated:held.updated}:{})};save();return programs[id];
  }
  // auto: when a newer release comes by itself, what it waits for, or why it could not be put in place. then: when that is another answer, or null.
  function fate(instance){
    const held=known(instance,runtimes.knownStatus(instance).update.latest),{outAtMs=null,asks=false}=runtimes.releaseOf(instance),from=Math.max((outAtMs??held.seenAtMs)+OUT_FOR,held.notBeforeMs??0),again=held.failed&&held.failed.atMs+DAY;
    // What can ask for a password, or for Windows' permission, needs a person there.
    if(asks)return {auto:{waits:"press"},then:null};
    if(held.failed&&(held.tries>=TRIES||now()<again))return {auto:held.failed,then:held.tries>=TRIES?null:again};
    return now()<from?{auto:{fromMs:from},then:from}:{auto:{waits:"work"},then:null};
  }
  /** Goes through what is newer: says of each when it comes, and starts the first that is due. One at a time, and nothing while an agent is at work. */
  function look(){
    if(closed||running)return;
    if(!wanted()){runtimes.setAuto([]);return wake(null)}
    const all=runtimes.toUpdate().map(instance=>({instance,...fate(instance)}));runtimes.setAuto(all);
    const due=all.find(({auto})=>auto.waits==="work"),days=all.flatMap(({then})=>then??[]);
    if(due&&!resting()&&atWork()===0)return void put(due.instance);
    wake(due?LOOK_AGAIN:days.length?Math.min(...days)-now():null);
  }
  async function put(instance){
    running=true;const {latest}=runtimes.knownStatus(instance).update,held=known(instance,latest);
    try{
      const job=await update(instance);
      if(job?.state==="done"){delete held.failed;held.updated={version:String(job.result?.version??latest),atMs:now()}}
      else if(job?.state==="failed"){const {code,message,facts}=job.error;held.tries++;held.failed={failed:message,code,...(facts?{facts}:{}),atMs:now()}}
      // Whoever cancelled it did not want it now.
      else held.notBeforeMs=now()+DAY;
      save();
    }catch(error){held.notBeforeMs=now()+DAY;console.warn("A harness could not be updated by itself:",error?.message||error)}
    finally{running=false;look()}
  }
  return {
    look,
    /** Something new is known of a harness: it is looked through soon. */
    soon(){if(!running&&wanted())wake(SOON)},
    /** The release a program got by itself, with the time. */
    updatedOf:instance=>programs[runtimes.programOf(instance)]?.updated??null,
    close(){closed=true;forget(timer)},
  };
}
