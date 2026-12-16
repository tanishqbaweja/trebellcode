// A new thread's Trebell record (its thread meta) as the window that starts it writes it: the folder, the environment, the Git branch,
// whether it is a General chat, the Active section, not archived, and the catalog's snapshot of the thread, by which the thread list
// and the other harnesses' views show it. The classic window writes it from ui/src/App.jsx (persistThreadWorkspaceContext, with
// catalogMetaPatch of ui/src/thread-catalog.js, which loads in its first bundle); the server's submit (src/turn-submit.mjs) writes the
// same record from here, and tests/turn-submit-record.test.mjs holds the two to one answer.

const RUNTIMES=new Set(["native","codex","claude","opencode","cursor","grok","antigravity","muse"]);
const text=(value,max=4000)=>String(value??"").trim().slice(0,max);
function runtimeOf(value,fallback=null){const key=String(value||"").trim().toLowerCase();return RUNTIMES.has(key)?key:fallback}
// The catalog's times are seconds; a value past 1e11 is milliseconds, and a thread with none reads as now.
function epoch(value){const number=Number(value),seconds=Number.isFinite(number)&&number>0?(number>1e11?number/1000:number):0;return seconds>0?seconds:Date.now()/1000}
// A running thread is listed idle: the catalog keeps no turn running.
function catalogStatus(status){
  const type=typeof status==="string"?status:status?.type;
  if(!type||type==="active")return {type:"idle"};
  return typeof status==="object"?{...status,type}:{type};
}

/** The catalog's snapshot of a thread and the fields it is listed by (catalogMetaPatch's answer). runtime: the harness the thread is
 * started on when the thread names none; provider: Trebell Native's model provider; runtimeInstanceId: its runtime profile. */
export function threadCatalogPatch(thread,{runtime=null,provider=null,runtimeInstanceId=null}={}){
  if(!thread?.id)return {};
  const owner=runtimeOf(thread?.trebellRuntime||thread?.runtime,runtime);
  const snapshot={
    id:String(thread.id),
    name:text(thread.name,500)||null,
    preview:text(thread.preview,1000)||null,
    cwd:text(thread.cwd,4000)||null,
    model:text(thread.model,500)||null,
    updatedAt:epoch(thread.updatedAt),
    createdAt:epoch(thread.createdAt||thread.updatedAt),
    status:catalogStatus(thread.status),
    section:thread.section?.id||thread.section?.name?{id:text(thread.section?.id||thread.section?.name,300),name:text(thread.section?.name||thread.section?.id,300)}:null,
    projectId:text(thread.projectId,500)||null,
    runtime:owner,
    provider:text(provider,200)||null,
  };
  return {runtime:snapshot.runtime,provider:snapshot.provider,runtimeInstanceId:runtimeInstanceId||thread?.runtimeInstanceId||thread?.providerMeta?.runtimeInstanceId||null,model:snapshot.model,threadSnapshot:snapshot};
}

/** The record of a thread the person just started (thread/start's thread): cwd, the folder it works in; environmentId, the environment
 * it runs in; branch, the folder's Git branch (null outside Git); projectless, a General chat; runtime and provider, its harness and
 * Native's model provider. */
export function newThreadRecord(thread,{cwd,environmentId=null,branch=null,projectless=false,runtime=null,provider=null}={}){
  return {
    cwd:String(cwd),environmentId:environmentId??null,branch:branch||null,projectless:Boolean(projectless),sectionName:"Active",archived:false,
    ...threadCatalogPatch(thread,{runtime:runtimeOf(runtime),provider,runtimeInstanceId:thread?.runtimeInstanceId||thread?.providerMeta?.runtimeInstanceId||null}),
  };
}
