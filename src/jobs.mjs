import { randomUUID } from "node:crypto";
import { redactSecretText } from "./secret-redactor.mjs";
import { JOB_ENDS, JOB_KINDS } from "./ui-protocol/jobs.mjs";

// The slow actions the server runs to their end whatever the windows do (docs/ui-spec/09-settings.md SETTINGS-JOB-01, 15-wire.md WIRE-JOB-01): an
// install, a sign-in, giving back space. Each is a job, which every window can see and one can answer or cancel. The server keeps the last ended
// job of each kind and target until it stops, and nothing of one a restart cut off.

/** How often a job that goes on is told at most. A change of its state is told at once. */
const TOLD_MS=1_000;
/** How long the work of a cancelled job has to end before the job ends without it, and what still runs as the server stops. */
const CANCEL_MS=5_000,CLOSE_MS=3_000;
const ended=job=>JOB_ENDS.includes(job.state);
const key=(kind,target)=>JSON.stringify([kind,target&&typeof target==="object"?Object.entries(target).sort(([a],[b])=>a<b?-1:1):target]);
/** What a job that waits for the person tells the windows of it. */
const needsOf=({open=null,paste=false,show=null,opened=false,address=false}={})=>({open:open===null?null:webPage(open),paste:Boolean(paste),show:show===null?null:String(show),...(opened?{opened:true}:{}),...(address?{address:true}:{})});
const webPage=address=>{try{const url=new URL(String(address));return ["http:","https:"].includes(url.protocol)?url.href:null}catch{return null}};

/** Ends a job as failed with a code its chapter has words for, and what those words name. */
export class JobFailure extends Error{
  constructor(message,{code=null,facts=null}={}){super(message);this.code=code;this.facts=facts}
}
/** What cannot be done with a job: no-job, not-waiting, cannot-cancel, or an answer it cannot take, with a code of its action's chapter. */
export class JobRefused extends Error{
  constructor(code,message,status){super(message);this.code=code;this.status=status}
}

export class Jobs{
  #entries=new Map();#changed;#now;#env;
  /** changed(job): a job's new state for the windows. */
  constructor({changed=()=>{},now=Date.now,env=process.env}={}){this.#changed=changed;this.#now=now;this.#env=env}

  /**
   * Starts a slow action and gives its job, or the job that already runs of this kind for this target. together: what it shares with other jobs, a
   * program or the database, or several such: those that share one run one after the other; its step while it waits is waiting(job), the last
   * one before it. batch: {id, number, all}, which of how many started together it is. self: Trebell Code started it by itself. begun(): called as a
   * new one begins, not for one that runs already. over(): called as it ends, however it does. run(act) does the work and gives the result. act:
   * - step(words): what it does now. percent(share): how far it is, which never goes back.
   * - wait(words, promise): it waits for something other than the person, and goes on with what the promise gives.
   * - ask({open, paste, show, opened, address, check}): it waits for the person, and goes on with the code they gave, or with null once done() was
   *   called. opened: its program has opened the page itself. address: it takes the address the browser ended on in place of a code. check(value):
   *   throws a JobRefused for an answer that it cannot take, and it goes on waiting.
   * - asks(needs): what it waits for has changed, while it waits.
   * - done(): what it asked for came another way. signal: aborts when it is cancelled. stoppable(can): whether it can be cancelled from now on.
   */
  start({kind,target=null,step=null,canCancel=false,together=null,waiting=()=>null,batch=null,self=false,begun=()=>{},over=()=>{},run}){
    if(!JOB_KINDS.includes(kind))throw new Error(`No such job: ${kind}`);
    const own=key(kind,target),live=[...this.#entries.values()].filter(entry=>!ended(entry.job)),same=live.find(entry=>entry.key===own);
    if(same)return this.#given(same);
    const shared=[together??[]].flat(),others=live.filter(entry=>entry.together.some(name=>shared.includes(name))),before=others.at(-1)??null;
    const entry={key:own,together:shared,step,over,cancel:new AbortController(),answer:null,check:null,toldAt:0,timer:null,settled:null,
      job:{id:`job-${randomUUID()}`,kind,target,state:before?"waiting":"running",step:before?waiting(this.#given(before)):step,percent:null,startedAtMs:this.#now(),endedAtMs:null,canCancel,needs:null,result:null,error:null,...(batch?{batch}:{}),...(self?{self}:{})}};
    // The last of its kind and target that ended gives way to this one.
    for(const [id,old] of this.#entries)if(old.key===own)this.#entries.delete(id);
    this.#entries.set(entry.job.id,entry);begun();this.#tell(entry);
    // One that is cancelled while it waits for another ends at once.
    const cancelled=new Promise(resolve=>{entry.cancel.signal.addEventListener("abort",resolve,{once:true})});
    entry.settled=Promise.race([Promise.all(others.map(({settled})=>settled)),cancelled]).then(()=>this.#run(entry,run));
    return this.#given(entry);
  }
  /** A job once it has ended, or null for one that is not known. */
  async end(id){const entry=this.#entries.get(id);await entry?.settled;return entry?this.#given(entry):null}
  /** The jobs that run, and the last one that ended for each kind and target. */
  list(){return [...this.#entries.values()].map(entry=>this.#given(entry))}
  /** The person's code for a job that waits for one. It goes to the program and is kept nowhere. */
  answer(id,value){
    const entry=this.#entry(id);if(entry.job.state!=="needs-you")throw new JobRefused("not-waiting","This does not wait for an answer.",409);
    const given=String(value??"");entry.check?.(given);entry.answer?.(given);return this.#given(entry);
  }
  cancel(id){
    const entry=this.#entry(id);if(ended(entry.job))return this.#given(entry);
    if(!entry.job.canCancel)throw new JobRefused("cannot-cancel","This cannot be stopped.",409);
    entry.cancel.abort();return this.#given(entry);
  }
  /** The server stops: what runs is told to, has CLOSE_MS to, and nothing more is said of it. */
  close(){
    this.#changed=()=>{};for(const entry of this.#entries.values()){clearTimeout(entry.timer);if(!ended(entry.job))entry.cancel.abort()}
    return Promise.race([Promise.allSettled([...this.#entries.values()].map(entry=>entry.settled)),new Promise(resolve=>{setTimeout(resolve,CLOSE_MS).unref?.()})]);
  }

  #entry(id){const entry=this.#entries.get(String(id??""));if(!entry)throw new JobRefused("no-job","No such job.",404);return entry}
  #given(entry){return structuredClone(entry.job)}
  async #run(entry,run){
    const {signal}=entry.cancel,set=patch=>{if(!ended(entry.job))this.#set(entry,patch)};
    const stopped=new Promise((_resolve,reject)=>{if(signal.aborted)reject(signal.reason);else signal.addEventListener("abort",()=>reject(signal.reason),{once:true})});stopped.catch(()=>{});
    const act={
      signal,
      step:words=>set({step:words}),
      percent:share=>{const value=Math.min(100,Math.max(entry.job.percent??0,Math.round(Number(share)||0)));if(value!==entry.job.percent)set({percent:value})},
      async wait(words,promise){const {step}=entry.job;set({state:"waiting",step:words});const given=await Promise.race([promise,stopped]);set({state:"running",step});return given},
      async ask(needs={}){
        const given=new Promise(resolve=>{entry.answer=resolve});entry.check=needs.check??null;set({state:"needs-you",needs:needsOf(needs)});
        try{return await Promise.race([given,stopped])}finally{entry.answer=entry.check=null;set({state:"running",needs:null})}
      },
      asks(needs){if(entry.job.state!=="needs-you")return;entry.check=needs.check??null;const next=needsOf(needs);if(JSON.stringify(next)!==JSON.stringify(entry.job.needs))set({needs:next})},
      done:()=>entry.answer?.(null),
      stoppable:can=>{if(entry.job.canCancel!==Boolean(can))set({canCancel:Boolean(can)})},
    };
    let end;
    try{
      if(signal.aborted)throw signal.reason;
      if(entry.job.state==="waiting")set({state:"running",step:entry.step});
      const late=new Promise((_resolve,reject)=>{signal.addEventListener("abort",()=>{setTimeout(()=>reject(signal.reason),CANCEL_MS).unref?.()},{once:true})});
      const result=await Promise.race([run(act),late])??null;end={state:signal.aborted?"cancelled":"done",result,...(entry.job.percent===null||signal.aborted?{}:{percent:100})};
    }catch(error){
      end=signal.aborted?{state:"cancelled"}:{state:"failed",error:{code:typeof error?.code==="string"&&error instanceof JobFailure?error.code:null,message:redactSecretText(String(error?.message||error),{environment:this.#env}).trim()||"It did not say why.",...(error?.facts?{facts:error.facts}:{})}};
    }
    try{entry.over()}catch(error){console.warn("A job's end was not taken in:",error?.message||error)}
    this.#set(entry,{...end,step:null,needs:null,canCancel:false,endedAtMs:this.#now()});
  }
  #set(entry,patch){
    const {state,needs}=entry.job;Object.assign(entry.job,patch);
    if(entry.job.state!==state||entry.job.needs!==needs)return this.#tell(entry);
    const wait=entry.toldAt+TOLD_MS-this.#now();if(wait<=0)return this.#tell(entry);
    entry.timer??=setTimeout(()=>this.#tell(entry),wait);entry.timer.unref?.();
  }
  #tell(entry){clearTimeout(entry.timer);entry.timer=null;entry.toldAt=this.#now();this.#changed(this.#given(entry))}
}

/** GET and POST /api/jobs. body: what was posted, read only for a POST. */
export async function answerJobs(jobs,method,body){
  if(method==="GET")return {status:200,value:{jobs:jobs.list()}};
  try{
    const {action,id,value}=await body();
    if(action==="answer")return {status:200,value:{job:jobs.answer(id,value)}};
    if(action==="cancel")return {status:200,value:{job:jobs.cancel(id)}};
    return {status:400,value:{error:"A job is answered or cancelled."}};
  }catch(error){return {status:error instanceof JobRefused?error.status:400,value:{error:error.message,...(error instanceof JobRefused?{code:error.code}:{})}}}
}
