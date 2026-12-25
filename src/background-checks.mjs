// What Trebell Code looks at by itself, how often, and when it rests (docs/ui-spec/09-settings.md SETTINGS-BACKGROUND-01). A turn, a queued
// message, a job and whatever a person or an agent asks for never wait for any of this.
const SECOND=1000,MINUTE=60*SECOND,HOUR=60*MINUTE,DAY=24*HOUR;
const PACES=Object.freeze({
  openPullRequests:{sparing:10*MINUTE,normal:MINUTE,full:30*SECOND},
  closedPullRequests:{sparing:HOUR,normal:10*MINUTE,full:10*MINUTE},
  projects:{sparing:30*MINUTE,normal:5*MINUTE,full:2*MINUTE},
  harnessVersions:{sparing:7*DAY,normal:DAY,full:6*HOUR},
  ownVersion:{sparing:DAY,normal:4*HOUR,full:4*HOUR},
});
export const BACKGROUND_PACES=Object.freeze(["sparing","normal","full"]);
export const BACKGROUND_CAME=Object.freeze({pace:"normal",rest:Object.freeze({battery:false,locked:false}),harnessVersions:true});

const isRecord=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
/** The setting with the fields posted in the place of those held, or null for what it does not take. A patch may name only what it changes. */
export function patchedBackgroundChecks(posted,held){
  if(!isRecord(posted)||!Object.keys(posted).every(key=>Object.hasOwn(BACKGROUND_CAME,key)))return null;
  const next={...BACKGROUND_CAME,...held,...posted,rest:{...BACKGROUND_CAME.rest,...held?.rest,...posted.rest}};
  const right=BACKGROUND_PACES.includes(next.pace)&&typeof next.harnessVersions==="boolean"&&(posted.rest===undefined||isRecord(posted.rest))
    &&Object.entries(next.rest).every(([key,value])=>Object.hasOwn(BACKGROUND_CAME.rest,key)&&typeof value==="boolean");
  return right?next:null;
}

/** How often one of them is due, by the settings. */
export const backgroundPace=(settings,name)=>PACES[name][(patchedBackgroundChecks(settings?.backgroundChecks??{},null)??BACKGROUND_CAME).pace];

/**
 * The checks and their clock. settings: the app's settings as they are now, read before each check. gapMs: how far apart two checks start that
 * are due at once. log: takes what a check failed with.
 */
export function createBackgroundChecks({settings,now=Date.now,later=setTimeout,forget=clearTimeout,gapMs=2*SECOND,log=()=>{}}){
  const checks=new Map(),power={battery:false,locked:false};let timer=null,free=0,closed=false;
  const held=()=>patchedBackgroundChecks(settings()?.backgroundChecks??{},null)??BACKGROUND_CAME;
  const resting=()=>{const {rest}=held();return rest.battery&&power.battery||rest.locked&&power.locked};
  const every=name=>PACES[name][held().pace];
  const wanted=name=>name!=="harnessVersions"||held().harnessVersions;
  const dueAt=check=>check.last===null?check.first:check.last+every(check.name);
  const next=()=>[...checks.values()].filter(({name})=>wanted(name)).sort((left,right)=>dueAt(left)-dueAt(right))[0]??null;
  /** Looks again at when the next check is due: after a change of the settings, of the power, or of the clock while the computer slept. */
  function look(){
    forget(timer);timer=null;const check=closed||resting()?null:next();if(!check)return;
    timer=later(run,Math.max(0,Math.max(dueAt(check),free)-now()));timer?.unref?.();
  }
  function run(){
    const check=closed||resting()?null:next(),at=now();
    if(check&&at>=dueAt(check)&&at>=free){
      check.last=at;free=at+gapMs;
      Promise.resolve().then(check.run).catch(error=>log(check.name,error));
    }
    look();
  }
  return {
    /** A check that runs by itself: its name in the table, what it does, and how long after now it runs the first time. */
    add(name,check,{firstMs=0}={}){checks.set(name,{name,run:check,first:now()+firstMs,last:null});look()},
    look,resting,every,
    /** How old what a check found may grow before it is looked for again by itself, or null while it is not looked for. */
    age:name=>wanted(name)&&!resting()?every(name):null,
    /** What the desktop app says of the computer: on battery, locked, or awake again. */
    power(says={}){for(const key of ["battery","locked"])if(typeof says[key]==="boolean")power[key]=says[key];look()},
    close(){closed=true;forget(timer);timer=null},
  };
}

// A read is stamped as it ends, so the next one at the same pace would find it a moment too young.
const SLACK=0.9;
/** The threads whose linked pull requests are to be read again: an open one or one not read yet at one pace, a closed one at another, a merged one never. */
export function linkedPullRequestsDue(threads,{now,every}){
  return Object.entries(threads).filter(([,meta])=>{
    const states=(meta?.attachments||[]).filter(item=>item?.attachmentType==="pull_request").map(({payload})=>String(payload?.snapshot?.state||payload?.state||"").toUpperCase());
    if(states.every(state=>state==="MERGED"))return false;
    const pace=every(states.some(state=>!state||state==="OPEN")?"openPullRequests":"closedPullRequests");
    return now-Number(meta.lastPullRequestSyncAt||0)>=pace*SLACK;
  }).map(([threadId])=>threadId);
}
/** How long after its last read the pull request of a thread's branch is read again. */
export const branchReviewEvery=(meta,every)=>every(["MERGED","CLOSED"].includes(String(meta?.branchPullRequest?.state||"").toUpperCase())?"closedPullRequests":"openPullRequests")*SLACK;
