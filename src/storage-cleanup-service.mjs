import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { lstat, readdir, realpath, rm, stat } from "node:fs/promises";
import { trebellHome } from "./paths.mjs";
import { isDocumentTextPath } from "./document-text.mjs";
import { STEPS_FROM_BYTES } from "./thread-database.mjs";

const DAY_MS=24*60*60*1000;

function retentionDays(value){
  if(value==null||value==="")return null;
  const numeric=Math.trunc(Number(value));
  return Number.isFinite(numeric)&&numeric>=1?Math.min(3650,numeric):null;
}

function inside(root,target){
  const rel=relative(root,target);
  return rel===""||(!isAbsolute(rel)&&rel!==".."&&!rel.startsWith(".."+sep));
}

function referencedAttachmentPaths(state){
  const refs=new Set();
  for(const stash of state.listStashes?.()||[]){
    for(const path of stash?.attachments||[])if(path)refs.add(resolve(String(path)));
    for(const chip of stash?.contextChips||[])if(chip?.path)refs.add(resolve(String(chip.path)));
  }
  // A message still in its thread's queue goes with its files.
  for(const meta of Object.values(state.listThreadMeta?.()||{}))for(const message of meta?.queuedSubmissions||[])for(const part of message?.input||[])if(part?.path)refs.add(resolve(String(part.path)));
  return refs;
}
const reasonOf=error=>String(error?.message||error);
/** Lets the server answer in between, after each thread that takes long to read. */
const pause=()=>new Promise(resolve=>setImmediate(resolve));

export class StorageCleanupService{
  /**
   * database and threads: the thread database (thread-database.mjs) and its threads, for the rule that deletes old steps. spared(threadId): a thread
   * that rule leaves alone, a pinned one or one whose turn runs. usageGone(): usage records were deleted for their age.
   */
  constructor({state,env=process.env,terminals=null,worktreeCleanup=null,database=null,threads=null,spared=()=>false,usageGone=()=>{},log=()=>{}}={}){
    this.state=state;this.env=env;this.terminals=terminals;this.worktreeCleanup=worktreeCleanup;this.database=database;this.threads=threads;this.spared=spared;this.usageGone=usageGone;this.log=log;
  }

  settings(){
    const raw=this.state.settings?.().storageCleanup||{};
    return {
      attachmentsAfterDays:retentionDays(raw.attachmentsAfterDays),
      terminalHistoryAfterDays:retentionDays(raw.terminalHistoryAfterDays),
      ...(retentionDays(raw.stepsAfterDays)===null?{}:{stepsAfterDays:retentionDays(raw.stepsAfterDays)}),
    };
  }

  async #attachmentFiles(){
    const root=join(trebellHome(this.env),"attachments");
    let rootStat;try{rootStat=await lstat(root)}catch{return {root,files:[]}}
    if(!rootStat.isDirectory()||rootStat.isSymbolicLink())return {root,files:[]};
    const realRoot=await realpath(root).catch(()=>null);if(!realRoot)return {root,files:[]};
    const entries=await readdir(realRoot,{withFileTypes:true}).catch(()=>[]);
    const files=[];
    for(const entry of entries){
      if(!entry.isFile()||entry.isSymbolicLink?.())continue;
      const path=join(realRoot,entry.name);
      const target=await realpath(path).catch(()=>null);if(!target||!inside(realRoot,target))continue;
      const info=await stat(target).catch(()=>null);if(!info?.isFile())continue;
      files.push({path:target,size:info.size,mtimeMs:info.mtimeMs});
    }
    return {root:realRoot,files};
  }

  /** Whether any rule is set that a cleaning goes by: one of these, or one for worktrees, for all or for a project that has one. */
  #ruled(){
    const all=this.state.settings?.()??{},managed=(this.state.projects?.()||[]).filter(project=>project?.managedWorktree&&!project.managedWorktree.cleanedAt);
    const own=managed.map(project=>this.state.projectSettings?.(project.path,project.environmentId||null)?.effective?.worktreeCleanup);
    return Object.values(this.settings()).some(days=>days!==null)||(all.usageKeepDays??null)!==null||[all.worktreeCleanup,...own].some(policy=>policy?.mode==="custom"&&Object.values(policy.rules||{}).some(rule=>rule!==null&&rule!==false));
  }
  /** What of the thread database the figures say. stepsWait: the rule for old steps waits, because the database is still small. */
  async #kept(){const database=await this.database.held();return {database,usage:this.database.usage(),ruled:this.#ruled(),stepsWait:database.bytes<=STEPS_FROM_BYTES}}
  async snapshot(){
    const {files}=await this.#attachmentFiles();
    const terminalSessions=this.terminals?.list?.()||[];
    const stopped=terminalSessions.filter(item=>!item.running);
    return {
      settings:this.settings(),
      attachments:{count:files.length,bytes:files.reduce((sum,item)=>sum+Number(item.size||0),0)},
      terminalHistory:{count:stopped.length,total:terminalSessions.length},
      worktrees:{managed:(this.state.projects?.()||[]).filter(project=>project?.managedWorktree&&!project.managedWorktree.cleanedAt).length},
      ...(this.database?await this.#kept():{}),
    };
  }
  /** How many threads a rule of so many days would take steps from now: none while the database is small. */
  async stepsDue(days,now=Date.now()){
    const after=retentionDays(days);let threads=0;
    if(after!==null&&this.database&&(await this.database.held()).bytes>STEPS_FROM_BYTES)for(const thread of this.database.unused(after,now)){if(!this.spared(thread.id)&&this.database.hasSteps(thread))threads++;await pause()}
    return {threads};
  }

  async #cleanAttachments(days,now){
    if(days==null)return {removed:0,bytes:0,enabled:false};
    const cutoff=now-days*DAY_MS;
    const protectedPaths=referencedAttachmentPaths(this.state);
    const {files}=await this.#attachmentFiles();
    // The text extracted from an uploaded document (<file>.txt, document-text.mjs) stays while the upload does and goes with it.
    const byPath=new Map(files.map(file=>[file.path,file])),extracted=file=>file.path.endsWith(".txt")&&isDocumentTextPath(file.path.slice(0,-4))&&byPath.has(file.path.slice(0,-4));
    let removed=0,bytes=0,error=null;
    for(const file of files){
      if(extracted(file)||file.mtimeMs>=cutoff||protectedPaths.has(resolve(file.path)))continue;
      try{await rm(file.path,{force:true});removed++;bytes+=Number(file.size||0)}catch(failure){error=reasonOf(failure);continue}
      const text=isDocumentTextPath(file.path)?byPath.get(file.path+".txt"):null;
      if(text)try{await rm(text.path,{force:true});removed++;bytes+=Number(text.size||0)}catch{}
    }
    if(removed)this.log("cleaned "+removed+" stale attachment"+(removed===1?"":"s"));
    return {removed,bytes,enabled:true,...(error?{error}:{})};
  }
  // Thread by thread, so that a turn that runs meanwhile writes in between. One that has a turn or is pinned by then is left alone.
  async #cleanSteps(days,now,signal){
    const done={removed:0,threads:0};if(days==null||!this.database||(await this.database.held()).bytes<=STEPS_FROM_BYTES)return done;
    for(const {id,through} of this.database.unused(days,now)){
      if(signal?.aborted)break;if(this.spared(id))continue;
      const removed=this.threads.takeSteps(id,{through,atMs:now});this.database.stepsTaken(id,now);if(removed){done.removed+=removed;done.threads++}await pause();
    }
    if(done.removed)this.log(`deleted ${done.removed} old step${done.removed===1?"":"s"} of ${done.threads} thread${done.threads===1?"":"s"}`);
    return done;
  }

  #cleanTerminalHistory(days,now){
    if(days==null||!this.terminals?.pruneStopped)return {removed:0,enabled:false};
    const result=this.terminals.pruneStopped({before:now-days*DAY_MS});
    if(result.removed)this.log("cleaned "+result.removed+" stopped terminal histor"+(result.removed===1?"y":"ies"));
    return {...result,enabled:true};
  }

  // What each turn used and cost, once it is older than the time it is kept for (USAGE-HISTORY-01).
  async #cleanUsage(now,signal){
    const removed=await this.state.cleanUsage?.({now,signal})??0;
    if(removed){this.log(`deleted ${removed} old usage record${removed===1?"":"s"}`);this.usageGone()}
    return {removed};
  }

  async sweep({now=Date.now(),reason=null,signal=null}={}){
    const settings=this.settings();
    const [worktrees,attachments]=await Promise.all([
      this.worktreeCleanup?.sweep?this.worktreeCleanup.sweep({now,reason}).catch(error=>({removed:0,results:[],error:error.message||String(error)})):Promise.resolve({removed:0,results:[]}),
      this.#cleanAttachments(settings.attachmentsAfterDays,now),
    ]);
    const terminalHistory=this.#cleanTerminalHistory(settings.terminalHistoryAfterDays,now);
    const steps=await this.#cleanSteps(settings.stepsAfterDays??null,now,signal).catch(error=>({removed:0,threads:0,error:reasonOf(error)}));
    const usage=await this.#cleanUsage(now,signal).catch(error=>({removed:0,error:reasonOf(error)}));
    return {at:now,settings,worktrees,attachments,terminalHistory,...(steps.removed||steps.error?{steps}:{}),...(usage.removed||usage.error?{usage}:{})};
  }
  /** The same as a job (storage.clean): what went of each kind, and what of it could not be cleaned, with why. */
  async clean({signal=null}={}){
    const {worktrees,attachments,terminalHistory,steps={removed:0},usage={removed:0}}=await this.sweep({reason:"manual",signal});
    const failed=[["worktrees",worktrees.error??worktrees.results?.find(result=>result?.error)?.error],["files",attachments.error],["steps",steps.error],["usage",usage.error]].filter(([,reason])=>reason).map(([what,reason])=>({what,reason}));
    return {files:attachments.removed,bytes:attachments.bytes,terminals:terminalHistory.removed,worktrees:worktrees.removed??0,steps:steps.removed,usage:usage.removed,failed};
  }
}

