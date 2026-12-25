import { createHash, randomUUID } from "node:crypto";
import timers from "node:timers/promises";
import { isDeepStrictEqual } from "node:util";
import { attachmentName } from "./attachment-line.mjs";
import * as contextProvenance from "./context-provenance.mjs";
import { contextTaskAnchor, contextTaskText } from "./context-task.mjs";
import { SECURITY_ACCESS } from "./codex-model-options.mjs";
import { configuredModelOptions, modelOptionKey } from "./model-options.mjs";
import { runtimeHarnessLabel } from "./runtime-instructions.mjs";
import { SessionRefusalError } from "./session-refusal.mjs";
import { sharedRuntimeCapabilities } from "./runtime-capabilities.mjs";
import * as sharedToolCatalog from "./shared-tool-catalog.mjs";
import { harnessThreadOptions, threadStartParams } from "./thread-start-params.mjs";
import { newThreadRecord } from "./thread-record.mjs";
import { turnInput, turnStartParams, turnToolNamespaces } from "./turn-start-params.mjs";
import { submitParams } from "./ui-protocol/submit.mjs";

// The person's send as one request (docs/ui-spec/15-wire.md WIRE-SUBMIT-01 to WIRE-SUBMIT-05). trebell/turn/submit names the draft,
// where it goes and how; the server answers at once with the submission's id and then does on the server what the classic window does
// itself as it sends (ui/src/App.jsx createThreadFor and startTurn): it starts the thread (thread/start, whose parameters
// src/thread-start-params.mjs builds) and writes its record, makes the checkpoint and asks for the repository context, and starts the
// turn (turn/start, from src/turn-start-params.mjs), so a submit and the classic window's send give the same parameters for the same
// input. Each step reaches the window that submitted as trebell/submission/phase; a submission that starts no turn ends with
// trebell/submission/failed and the draft, which goes back into the composer. A follow-up to Trebell Native's running turn goes into
// its queue or into the turn. A window granted harnessSends sends the same way to every harness it names: each thread runs in its own
// harness and profile, whichever one the app has active.

// How long a submission's outcome is kept after it ends, for a window that reads it after a reconnect (WIRE-SUBMIT-05). Its client id
// is kept as long, so the same submit sent again in that time is answered with its id and starts nothing new.
export const SUBMISSION_KEEP_MS=10*60_000;
// What a step that failed without ending the submission says: the turn goes on without what it would have made.
export const SUBMISSION_NOTICES=Object.freeze({
  compaction:"Automatic compaction failed. The message goes on with the context as it was.",
  compactionWait:"Trebell stopped waiting for automatic compaction after 45 seconds. The message goes on without it.",
  checkpoint:"Could not save a checkpoint, so this turn's file changes cannot be put back.",
  link:"Could not link the checkpoint to this turn. File restore may be unavailable after reloading.",
  context:"Could not build the repository context, so this turn goes without it.",
});
// An explicit null means this machine. Only older threads without a saved choice use the active environment.
export function threadEnvironmentId(thread,readSettings){
  const saved=thread?.providerMeta?.environmentId;
  return saved===undefined?readSettings()?.activeEnvironmentId??null:saved;
}
const SUBMIT_METHODS=Object.freeze(["trebell/turn/submit","trebell/submission/cancel","trebell/submission/read"]);
export const isSubmitMethod=method=>SUBMIT_METHODS.includes(method);
// How old a kept model catalog may be before it is read again behind the send that was given it (keptModelCatalog).
export const CATALOG_REREAD_MS=5*60_000;

/**
 * The model catalog a send's model is checked against (the GUI server's models service), kept for the harness and provider picked
 * (scope()). The classic window checks a send's model against the list it loaded and never waits for the provider as it sends, while a
 * provider's model list is a request to the provider that can take seconds, so a send waits for the list only when none is kept for the
 * harness and provider picked now, or when it asks for a fresh one (its model is not in the kept one). A kept catalog CATALOG_REREAD_MS
 * old is still given at once, and read again behind the send, one read at a time; a read that fails leaves it as it was until it is
 * tried again CATALOG_REREAD_MS later. A read lands only for the harness and provider it was read for while they are still the ones
 * picked, and never over a catalog read after it.
 * - models({fresh}): the catalog, read now when fresh.
 * - keep(scope, catalog): a catalog a window's own model list read (/api/models), kept for the next send.
 * - renew(change): puts change(catalog) in the kept one's place, as old as that was, when what was joined to it changed.
 * - known(): the kept catalog, or null. It reads nothing.
 */
export function keptModelCatalog({read,scope,now=()=>Date.now(),log=()=>{}}){
  let kept=null,reads=0,rereading=false;
  function take(at,catalog,order){if(at===scope()&&order>(kept?.order??0))kept={scope:at,catalog,order,triedAtMs:now()}}
  async function readNow(){const at=scope(),order=++reads,catalog=await read();take(at,catalog,order);return catalog}
  async function readAgain(at,order){
    try{take(at,await read(),order)}
    catch(error){log("Could not read the model list again, so sends are checked against the one read before: "+plain(error))}
    finally{rereading=false}
  }
  return {
    async models({fresh=false}={}){
      if(fresh||kept?.scope!==scope())return readNow();
      if(!rereading&&now()-kept.triedAtMs>=CATALOG_REREAD_MS){rereading=true;kept.triedAtMs=now();readAgain(kept.scope,++reads)}
      return kept.catalog;
    },
    keep(at,catalog){take(at,catalog,++reads)},
    renew(change){if(kept?.scope===scope())kept={...kept,catalog:change(kept.catalog)}},
    known:()=>kept?.scope===scope()?kept.catalog:null,
  };
}

// An error's words for the person: its first line, without a stack, and never empty (PRIN-VOICE-01).
function plain(error,fallback="The server could not do it."){
  const line=String(error?.message||error||"").split("\n").map(part=>part.trim()).find(Boolean)||"";
  return line.slice(0,600)||fallback;
}
// A reason with a sentence after it ends as a sentence itself, whether or not whoever gave it ended it.
const sentence=reason=>/[.!?]$/.test(reason)?reason:reason+".";
const unreadable=message=>Object.assign(new Error(message),{code:-32602});
const conflictingId=()=>unreadable("Another message was already sent under this message's id, so this one was not sent. Send it again.");
// The schema gives the target and draft a fixed field order. Bind the complete draft to this id and target, not to
// the current folder or the composer's later picks. Keep neither the draft nor the paths in the receipt.
const digest=value=>createHash("sha256").update(JSON.stringify(value)).digest("hex");
function receiptFor({clientMessageId,target,draft}){
  return {clientHash:digest(clientMessageId),sendHash:digest([clientMessageId,target,draft])};
}
const noSubmission=id=>Object.assign(new Error(`This server has no submission ${String(id||"")||"(none named)"}.`),{code:-32602,rpcData:{reason:"no-submission"}});
// Thrown once a submission has ended (it failed, or a cancel ended it), so the steps after the one that ended it do nothing more.
class Ended extends Error{}
// Before the message is saved this returns its draft. After that it ends the turn without a harness recheck.
class SelectionChanged extends SessionRefusalError{}

// The same check accompanies an ordinary send, a queued one and the continuation of a saved submit. A fork may keep its profile only
// in providerMeta. Capture the thread's own once, so a later change of its record cannot send the message anywhere else.
export function harnessSendCheck(thread,harnessReady){
  const destination={runtime:thread.runtime,id:thread.id,cwd:thread.cwd,instanceId:thread.runtimeInstanceId??thread.providerMeta?.runtimeInstanceId};
  return ()=>{
    if(!harnessReady(destination))throw new SelectionChanged(`This thread's ${runtimeHarnessLabel(destination.runtime)} profile is turned off or gone, or the thread works somewhere this window cannot send to yet. The message was not sent.`);
  };
}

/**
 * The submissions of one agent socket's server. What the relay gives it:
 * - request(context, method, params, internal): a request served as the window's own would be, the submitting window's context with it,
 *   so the session a thread starts in answers its requests there; internal holds what only the server passes (the message's clientId,
 *   submitted for a turn whose requests go to that window, onSend for the turn/start's place among the thread's waiting sends, a queued
 *   follow-up's clientMessageId and compactSignal for a compaction the submit can stop).
 * - storedThread(id): the read-only view with the turns, to find a stored user message even after the submission expired.
 * - storedSubmit(clientHash, openingClientId): the receipt saved with a message or queue entry. For a new thread it
 *   names a turn only if that turn still holds the opening message.
 * - notify(context, method, params): a trebell/ frame to that window, when it is open and its hello switched submit on.
 * - activeRuntime(), threadOf(id) (the stored thread's record), lastTurnOf(id) ({id, status} of its last turn), starting(id) (whether
 *   a turn/start of the thread is on its way, whichever window sent it), settings(), threadMeta(id) and updateThreadMeta(id, patch):
 *   the relay's harness, threads and Trebell's state.
 * - harnesses: the other harnesses a granted window can send to, or null. ready(destination) checks a thread's stored owner, profile,
 *   environment and folder and any running session; profile(runtime, id) is the profile a new thread starts in (the one asked for, or
 *   the harness's own when none is), null without one; turnEnd(threadId, turnId, signal) waits for a turn to end. For Codex,
 *   prepare(threadId) follows a thread that works before anything is read of it, and modes(profile) gives Codex's own working modes.
 * - services: what the classic window asks the GUI server's routes for as it sends, asked of the same code (src/gui-server.mjs gives its
 *   own): environmentAvailable(id) (a named profile is enabled), cloneJob({path, environmentId, id?}) (the project's clone, then its job
 *   by id), validateAttachments({paths, environmentId})
 *   (/api/attachments/validate), models({fresh}) (/api/models; fresh: read again, not a list kept from before), generalWorkspace(environmentId)
 *   (/api/general-workspace), gitInfo({path, environmentId}) (/api/git/info), contextPacket(body) (/api/context/packet),
 *   checkpoint(body) (POST /api/checkpoints) and linkCheckpoint(id, patch) (/api/checkpoints/link). A service left out is a step that
 *   does not run, as in the classic window's mock mode.
 */
export function createTurnSubmissions({request,notify,isOpen=()=>true,activeRuntime,threadOf,lastTurnOf,storedThread=threadOf,storedSubmit=()=>null,starting=()=>false,settings=()=>({}),threadMeta=()=>({}),updateThreadMeta=()=>{},harnesses=null,services={},log=()=>{},now=()=>Date.now(),newId=randomUUID,keepMs=SUBMISSION_KEEP_MS,schedule=setImmediate}){
  const submissions=new Map(),byClientId=new Map(),expiries=new Set();let closed=false;

  // ---- The submission's record, its events and its end
  // A submission that ended sends nothing more: its end is its last event.
  function stepEvent(record,step,state,{turnId=null,detail=null}={}){
    if(record.state!=="running")return;
    record.step=step;
    const kept={step,state,...(detail?{detail}:{})},at=record.steps.findIndex(entry=>entry.step===step);
    if(at<0)record.steps.push(kept);else record.steps[at]=kept;
    for(const window of told(record))notify(window,"trebell/submission/phase",{submissionId:record.id,step,state,atMs:now(),...(record.threadId?{threadId:record.threadId}:{}),...(turnId?{turnId}:{}),...(detail?{detail}:{})});
  }
  // The windows a submission's events go to: the one that sent it, and those that read its thread while it was on its way
  // (WIRE-SUBMIT-06). The first of them still open has the draft if it comes back.
  const told=record=>record.queued?[]:[record.window,...record.followers].filter(isOpen);
  function ended(record,state){
    record.state=state;record.endedAtMs=now();record.settle();
    // After expiry the stored user message can still identify a resend to the same thread.
    const expiry=setTimeout(()=>{expiries.delete(expiry);submissions.delete(record.id);if(byClientId.get(record.clientMessageId)===record.id)byClientId.delete(record.clientMessageId)},keepMs);
    expiry.unref?.();expiries.add(expiry);
  }
  function fail(record,{reason="error",code,message,files=null}){
    if(record.state!=="running")return;
    record.reason=reason;record.error={code,message,...(files?{files}:{})};
    told(record).forEach((window,index)=>notify(window,"trebell/submission/failed",{submissionId:record.id,threadId:record.threadId??null,reason,error:record.error,draft:index?null:record.asked.draft}));
    ended(record,"failed");
  }
  const refuse=(record,code,message)=>fail(record,{reason:"refused",code,message});
  function done(record){if(record.state==="running")ended(record,"done")}
  // A Stop pressed for the submission before its turn existed: nothing more is done (WIRE-SUBMIT-03).
  const cancelled=record=>fail(record,{reason:"cancelled",code:"cancelled",message:"Stop was pressed before the turn started."});
  // A cancel ends the wait at once, even if the step's service is still busy.
  async function untilCancelled(record,promise){
    const {signal}=record.abort;
    let stop;
    const cancelled=new Promise((_,reject)=>{stop=()=>reject(new Ended());if(signal.aborted)stop();else signal.addEventListener("abort",stop,{once:true})});
    try{return await Promise.race([promise,cancelled])}finally{signal.removeEventListener("abort",stop)}
  }
  const checkCancel=record=>{if(record.abort.signal.aborted)throw new Ended()};
  // A submission that ended, or that a cancel (or the server's stop) is ending: a step it had under way does nothing more, keeps
  // nothing in the thread's record, and what it answers to the abort is no failure of its own (WIRE-SUBMIT-03).
  const stopped=record=>record.state!=="running"||record.cancelRequested||record.abort.signal.aborted;

  // ---- What the send is made of
  const harnessName=runtime=>runtimeHarnessLabel(runtime);
  const turnModes=[{mode:"default"},{mode:"plan"}];
  // A granted send runs in its own harness, never the one the app happens to have active.
  const own=record=>record.granted?{delegatedRuntime:record.asked.harness}:{};
  // What the harness does as it starts, on the step that waits for it, for a window that asked to be told.
  const reportsStart=(record,step)=>record.relay&&record.asked.startupProgress?{onStartup:startup=>{
    // A late report cannot open a step again that has ended.
    if(stopped(record)||record.send?.stopped||record.steps.find(entry=>entry.step===step)?.state!=="running")return;
    record.checkSelection?.();
    stepEvent(record,step,"running",{detail:{startup}});
  }}:{};
  // The tools the window has where the thread works, as the classic window's specializedToolAvailability gives them: the desktop's
  // own (only a desktop window answers the browser and computer tools), source control in a project, delegation where the harness
  // takes Trebell's dynamic tools.
  const availability=(asked,projectless,capabilities)=>({browser:asked.desktopTools.browser,computer:asked.desktopTools.computer,sourceControl:!projectless,delegation:Boolean(capabilities.delegation&&capabilities.dynamicTools)});
  // The settings the turn reads Thinking and Speed from, with the submit's own picks for its model: the composer sends what it shows,
  // which wins over what another window saved meanwhile, and no pick is the model's own level.
  function pickedSettings(asked,provider){
    const saved=settings()||{},key=modelOptionKey(asked.harness,provider,asked.model),efforts={...(saved.modelReasoningEfforts||{})},tiers={...(saved.modelServiceTiers||{})};
    if(asked.thinking)efforts[key]=asked.thinking;else delete efforts[key];
    if(asked.speed)tiers[key]=asked.speed;else delete tiers[key];
    const picks={...saved,modelReasoningEfforts:efforts,modelServiceTiers:tiers};
    // Only the options the model offers survive turnStartParams. An empty pick must not revive another window's choices.
    if(["cursor","codex","claude"].includes(asked.harness))picks.modelOptionValues={[key]:asked.modelOptions};
    return picks;
  }
  const draftPaths=draft=>draft.attachments.map(file=>file.path);
  // Codex opens a file from the line of the message that names it, a document's with the file its text was put in (the file check's answer).
  // Every other harness gets an item for each file, and so does a queue, which keeps a message as every harness's is kept.
  // skill: the one of Codex's the message starts with, which Codex reads as `$name` in the words with the skill beside them.
  function messageInput({asked:{harness,draft},texts,skill=null},{queued=false}={}){
    const words=skill?`$${skill.name}${skill.rest}`:draft.text;
    if(harness!=="codex"||queued)return turnInput(queued?"queue":harness,words,draftPaths(draft));
    const names=new Map(draft.attachments.map(file=>[file.path,attachmentName(file.name.trim()||file.path)]));
    return [...turnInput(harness,words,draftPaths(draft),{displayName:path=>names.get(path)??attachmentName(path),textPath:path=>texts.get(path)??null}),...(skill?[{type:"skill",name:skill.name,path:skill.path}]:[])];
  }
  // The level and tier a Codex turn names. Codex goes on with those of the turn before, so a level nobody picked is said too: the thread's
  // own while it stays on its model, else the model's. A tier nobody picked is the thread's, or the person's Codex settings', to say.
  const codexChoices=(asked,thread,metadata)=>({threadId:thread.id,model:asked.model,effort:asked.thinking??(thread.model===asked.model?thread.settings?.effort:null)??metadata?.defaultReasoningEffort??null,serviceTier:asked.speed??null});
  // What another harness's queued message starts with. Its thread holds only some of the composer's picks.
  const queuedPicks=({model,thinking,speed,modelOptions,permissionMode,collaborationMode,providerAgent,desktopTools})=>({model,thinking,speed,modelOptions,permissionMode,collaborationMode,providerAgent,desktopTools});
  const queuedDraft=input=>({
    text:(input||[]).filter(part=>part?.type==="text").map(part=>String(part.text??"")).join("\n"),
    attachments:(input||[]).filter(part=>part?.path).map(({path,name})=>({path:String(path),name:String(name||path),mime:"",size:0})),contextChips:[],
  });
  // The files the repository context is asked to start from: the attached ones, then the mentions picked (repositoryFocusPaths).
  const focusPaths=draft=>[...new Set([...draftPaths(draft),...draft.contextChips.map(chip=>chip.path)])];
  // A turn runs in the thread, or one is under way and does not exist yet: a turn/start on its way (a window's own send while its
  // harness starts or its files are read, a queued follow-up's), or a submission of the thread that has not started its turn yet.
  function busy(threadId,record){
    const last=lastTurnOf(threadId);if(last?.status==="inProgress")return {turnId:last.id==null?null:String(last.id)};
    if(starting(threadId))return {turnId:null};
    for(const other of submissions.values())if(other!==record&&other.state==="running"&&other.threadId===threadId&&!other.followUp)return {turnId:null};
    return null;
  }

  // ---- The steps
  // A switch during a wait must not send work to another harness or treat an unavailable environment as local.
  function checkRuntime(record,environmentId){
    checkCancel(record);
    if(record.relay)return record.checkSelection?.();
    const active=record.granted?"native":activeRuntime();
    if(active!=="native"){
      refuse(record,"harness-switching",`Trebell runs ${harnessName(active)} now, not Trebell Native. Send the message again once Trebell Native is the harness.`);
      throw new Ended();
    }
    if(environmentId&&services.environmentAvailable&&!services.environmentAvailable(environmentId)){
      refuse(record,"not-connected","The selected environment is unavailable. Enable it or choose another environment and send again.");
      throw new Ended();
    }
  }
  // Only a project whose clone has not completed has a clone step. Follow that job, not a retry started while we waited.
  async function cloneStep(record,path,environmentId){
    const project={path,environmentId};
    const read=async where=>{
      try{return await services.cloneJob(where)}
      catch(error){log("Could not read a project's clone: "+plain(error));return {status:"failed"}}
    };
    let job=await read(project);checkCancel(record);
    if(!job||job.status==="completed")return;
    stepEvent(record,"clone","running");
    const id=job.id;
    while(job?.status==="running"||job?.status==="cancelling"){
      await timers.setTimeout(400,null,{signal:record.abort.signal});
      checkRuntime(record,environmentId);
      job=await read({...project,id});checkCancel(record);
    }
    if(job?.status!=="completed"){
      stepEvent(record,"clone","failed");
      refuse(record,"clone-failed",`The repository clone ${job?.status==="cancelled"?"was cancelled":"failed"}. Retry the clone before sending.`);
      throw new Ended();
    }
    stepEvent(record,"clone","done");
  }
  // Match the paths the check names to the draft's own files. The composer shows their names, not the paths of their saved copies.
  async function filesStep(record,environmentId){
    const {draft}=record.asked;
    stepEvent(record,"files","running");
    try{for(const file of (await untilCancelled(record,services.validateAttachments({paths:draftPaths(draft),environmentId})))?.files||[])if(file?.textPath)record.texts.set(String(file.path),String(file.textPath))}
    catch(error){
      if(stopped(record))throw new Ended();
      const missing=error?.missingPaths?.length>0,paths=new Set(missing?error.missingPaths:error?.unreadablePaths);
      const named=draft.attachments.filter(file=>paths.has(file.path));
      const files=(named.length?named:draft.attachments).map(file=>attachmentName(file.name.trim()||file.path).replace(/[\r\n]/g," "));
      const what=files.length===1?`The attached file ${files[0]}`:`${files.length} attached files (${files.join(", ")})`;
      const issue=missing?(files.length===1?"is gone":"are gone"):"could not be read";
      stepEvent(record,"files","failed");
      fail(record,{reason:"refused",code:missing?"files-missing":"files-unreadable",files,message:`${what} ${issue}. Attach ${files.length===1?"it":"them"} again or remove ${files.length===1?"it":"them"} to send.`});
      throw new Ended();
    }
    checkCancel(record);stepEvent(record,"files","done");
  }
  // Use the last input reading, not the turn's total. The classic window waits 45 seconds for Native and goes on with the old
  // reading after a failed wait. Only a successful compaction makes the reading too old for the context packet (WW-SEND-7).
  async function compactStep(record,thread){
    // The preceding turn can finish while this follow-up checks its files. Read the count it just left, not the submit's snapshot.
    const saved=settings(),usage=threadOf(thread.id)?.tokenUsage,windowSize=Number(usage?.modelContextWindow),used=Number(usage?.last?.inputTokens);
    const threshold=Math.max(70,Math.min(95,Number(saved?.autoCompactThresholdPercent)||85));
    if(saved?.autoCompactContext!==true||!Number.isFinite(windowSize)||windowSize<=0||!Number.isFinite(used)||used/windowSize*100<threshold)return false;
    stepEvent(record,"compaction","running");
    if(record.relay)return harnessCompaction(record,thread);
    const late=new AbortController(),compactSignal=AbortSignal.any([record.abort.signal,late.signal]);
    let timer;
    try{
      const limit=new Promise((_,reject)=>{timer=setTimeout(()=>{late.abort();reject(new Error("Compaction wait ended."))},45_000)});
      await untilCancelled(record,Promise.race([request(record.window,"thread/compact/start",{threadId:thread.id},{compactSignal}),limit]));
      checkCancel(record);stepEvent(record,"compaction","done");return true;
    }catch(error){
      if(stopped(record))throw new Ended();
      stepEvent(record,"compaction","failed",{detail:{notice:late.signal.aborted?SUBMISSION_NOTICES.compactionWait:SUBMISSION_NOTICES.compaction}});
      return false;
    }finally{clearTimeout(timer)}
  }
  // Another harness compacts its own conversation, for as long as that takes, as the classic window waits for it. Grok Build does it in a
  // turn of its own, which must end before the message can start one. A Stop meanwhile ends the compaction in the harness too, in its turn
  // or, as Muse Code's, between turns, where the Stop names the thread alone.
  async function harnessCompaction(record,thread){
    let turnId=null;
    try{
      const answer=await untilCancelled(record,request(record.window,"thread/compact/start",{threadId:thread.id},{...own(record),automatic:true}));
      if(answer?.skipped){stepEvent(record,"compaction","skipped");return false}
      turnId=answer?.turn?.id?String(answer.turn.id):null;
      const ended=turnId?await untilCancelled(record,harnesses.turnEnd(thread.id,turnId,record.abort.signal)):null;
      checkCancel(record);
      if(ended&&ended.status!=="completed")throw new Error("The compaction turn did not finish.");
      stepEvent(record,"compaction","done");return true;
    }catch(error){
      if(stopped(record)){
        if(!closed)request(record.window,"turn/interrupt",{threadId:thread.id,...(turnId?{turnId}:{})},own(record)).catch(failure=>log("Could not stop a compaction: "+plain(failure)));
        throw new Ended();
      }
      log("A compaction before a send failed: "+plain(error));
      stepEvent(record,"compaction","failed",{detail:{notice:SUBMISSION_NOTICES.compaction}});return false;
    }
  }
  async function newThread(record,{model,provider,cwd,projectless,environmentId,capabilities}){
    const {asked}=record;
    stepEvent(record,"thread","running");
    const params=threadStartParams({model,provider,agentRuntime:asked.harness,cwd,projectless,permissionMode:asked.permissionMode,providerAgent:asked.providerAgent,taskText:asked.draft.text,availability:availability(asked,projectless,capabilities),runtimeCapabilities:capabilities,toolCatalog:sharedToolCatalog,projectId:null});
    // A project in an environment other than the one Trebell has active names its own; the classic window only ever sends to the active
    // one, and so sends none.
    // Codex's own approval and sandbox settings cannot tell every access level apart.
    if(record.relay)Object.assign(params,{runtimeInstanceId:record.profile,environmentId:null,...(asked.harness==="codex"?{permissionProfile:asked.permissionMode}:{})});
    else if(environmentId!==undefined&&(environmentId??null)!==(settings()?.activeEnvironmentId??null))params.environmentId=environmentId??null;
    let thread;
    // Unlike a read, a start can already have created the thread. Keep its id for the returned draft even if Stop came meanwhile.
    try{thread=(await request(record.window,"thread/start",params,{...own(record),...reportsStart(record,"thread")}))?.thread}
    catch(error){checkCancel(record);stepEvent(record,"thread","failed");fail(record,{code:"thread-not-started",message:plain(error)});throw new Ended()}
    if(thread?.id){
      record.threadId=String(thread.id);
      if(record.relay)record.checkSelection=harnessSendCheck(thread,harnesses.ready);
    }
    checkRuntime(record,environmentId);
    if(!thread?.id){stepEvent(record,"thread","failed");fail(record,{code:"thread-not-started",message:"The harness started no thread."});throw new Ended()}
    await writeRecord(record,thread,{cwd,projectless,provider});
    checkCancel(record);stepEvent(record,"thread","done");
    return thread;
  }
  // The thread's record (WW-NEW-8), as the classic window writes it once its thread has started: a record that cannot be written leaves
  // the thread and its send as they are, as the classic's note does.
  async function writeRecord(record,thread,{cwd,projectless,provider}){
    const environmentId=thread.providerMeta?.environmentId??null;let branch=null;
    if(!projectless&&services.gitInfo){
      try{const info=await untilCancelled(record,services.gitInfo({path:String(cwd),environmentId}));branch=info?.isGit?info.branch||null:null}
      catch(error){checkCancel(record);log("Could not read the new thread's Git branch: "+plain(error))}
    }
    checkCancel(record);
    try{await untilCancelled(record,updateThreadMeta(thread.id,newThreadRecord(thread,{cwd,environmentId,branch,projectless,runtime:record.asked.harness,provider})))}
    catch(error){checkCancel(record);log("Could not save the new thread's record: "+plain(error))}
  }
  async function checkpointStep(record,thread,cwd,environmentId){
    if(!services.checkpoint)return null;
    stepEvent(record,"checkpoint","running");
    try{
      const made=await services.checkpoint({cwd,threadId:thread.id,environmentId,label:record.asked.draft.text.slice(0,80)});
      if(stopped(record))return null;
      // Outside a Git repository there is nothing to put back: the step is skipped and says nothing more.
      if(!made?.id||made.supported===false){stepEvent(record,"checkpoint","skipped");return null}
      stepEvent(record,"checkpoint","done");return made;
    }catch(error){
      if(!stopped(record))stepEvent(record,"checkpoint","failed",{detail:{notice:SUBMISSION_NOTICES.checkpoint}});
      log("A submission's checkpoint failed: "+plain(error));return null;
    }
  }
  // The repository context, as the classic window asks for it (turn-support.js prepareTurnContext): the message's task, or the last
  // task's with a message that only continues it, the files it starts from, the context the thread used last, and the seed Trebell
  // Native takes. What it made, or that it was skipped or failed, is kept in the thread's record, where the turn's context step reads it.
  async function contextStep(record,thread,cwd,environmentId,capture,compacted){
    if(!services.contextPacket)return null;
    stepEvent(record,"context","running");
    const text=String(record.asked.draft.text||""),kept=threadMeta(thread.id)?.trebellContext||{},previous=kept.continuityTask||kept.userTask||kept.task||"";
    const task=contextTaskText(text,previous),continuityTask=contextTaskAnchor(text,previous),usage=compacted?null:threadOf(thread.id)?.tokenUsage;
    // What the record keeps of it is for the thread's inspector: a write that fails leaves the packet to the turn, as the classic's does.
    const keep=async patch=>{try{await updateThreadMeta(thread.id,patch)}catch(error){log("Could not save a send's repository context in its thread's record: "+plain(error))}};
    // Only Native asks for a seed. A relay turn carries the same evidence the classic composer puts in its prompt.
    const runtime=record.asked.harness,seedOnly=runtime==="native";
    let packet,problem;
    try{packet=await services.contextPacket({path:cwd,task,focusPaths:focusPaths(record.asked.draft),environmentId:environmentId||null,tokensUsed:usage?.last?.inputTokens??null,contextWindow:usage?.modelContextWindow??null,deliveryProjection:seedOnly?"seed":null,userTask:text,signal:record.abort.signal})}
    catch(error){problem=plain(error)}
    // The checkpoint's notice comes first. A send stopped before it uses this packet keeps neither the packet nor its error.
    await capture;
    if(stopped(record))return null;
    record.checkSelection?.();
    if(problem){
      await keep({trebellContextError:{message:problem,at:now(),runtime}});
      if(!stopped(record))stepEvent(record,"context","failed",{detail:{notice:SUBMISSION_NOTICES.context}});
      return null;
    }
    if(packet?.skipped){
      await keep({trebellContextPressure:{...(packet.budget||{}),at:now(),skipped:true},trebellContextError:null});
      if(!stopped(record))stepEvent(record,"context","skipped");
      return packet;
    }
    const delivered=contextProvenance.repositoryContextDeliveryPacket(packet,{seedOnly});
    await keep({trebellContext:{...delivered,userTask:text,queryTask:task,continuityTask,runtime,delivery:runtime==="codex"?"additionalContext":"promptPreamble"},trebellContextError:null,trebellContextPressure:null});
    if(!stopped(record))stepEvent(record,"context","done",{detail:{files:Array.isArray(delivered.items)?delivered.items.length:0}});
    return delivered;
  }
  async function turnStep(record,{thread,model,provider,metadata,cwd,projectless,capabilities,checkpoint,packet}){
    const {asked}=record;
    stepEvent(record,"turn","running");
    const params=turnStartParams({threadId:thread.id,model,provider,agentRuntime:asked.harness,cwd,permissionMode:asked.permissionMode,providerAgent:asked.providerAgent,
      settings:pickedSettings(asked,provider),metadata,codexThread:asked.harness==="codex"?codexChoices(asked,thread,metadata):null,collaborationModes:record.relay&&capabilities.collaborationModes?(asked.harness==="codex"&&await harnesses.modes?.(record.profile))||turnModes:[],collaborationMode:asked.collaborationMode||"default",
      input:messageInput(record),text:asked.draft.text,availability:availability(asked,projectless,capabilities),
      runtimeCapabilities:capabilities,contextPacket:packet,contextProvenance,goalContext:null,additionalContext:null,toolAllowlist:null});
    if(asked.harness==="codex"){
      const access=configuredModelOptions(pickedSettings(asked,provider),"codex",provider,model,metadata||{})[SECURITY_ACCESS];
      Object.assign(params,{permissionProfile:asked.permissionMode,modelLabel:metadata?.name||null},access?{[SECURITY_ACCESS]:access}:{});
    }
    checkCancel(record);record.phase="starting";
    // A reconnect can replace the sending window during startup. Only the relay sees this guard and the sender.
    // A queued message's questions go to the window that queued it, which the queue keeps (queuedSubmissionId).
    const guarded=record.relay?{checkSelection:record.checkSelection,...(record.queued?{queuedSubmissionId:record.queued.id}:{sender:()=>record.window})}:{};
    let turn;
    try{turn=(await request(record.window,"turn/start",params,{clientId:record.clientMessageId,submitReceipt:record.receipt,submitted:true,onSend:send=>{record.send=send},...guarded,...own(record),...reportsStart(record,"turn")}))?.turn}
    catch(error){
      // A cancel while turn/start was on its way that came before the turn existed: no turn started.
      if(record.cancelRequested){cancelled(record);throw new Ended()}
      if(error instanceof SelectionChanged)throw error;
      stepEvent(record,"turn","failed");fail(record,{code:"turn-not-started",message:plain(error)});throw new Ended();
    }
    if(!turn?.id){stepEvent(record,"turn","failed");fail(record,{code:"turn-not-started",message:"The harness started no turn."});throw new Ended()}
    record.turnId=String(turn.id);record.turn=turn;record.phase="started";
    // A cancel that came while turn/start was on its way and found the turn named stops it at once (WIRE-SUBMIT-03); one that came
    // before the turn existed ended it cancelled as it began.
    if(record.cancelRequested){
      record.interrupted=true;
      if(turn.status==="inProgress")request(record.window,"turn/interrupt",{threadId:thread.id,turnId:record.turnId},own(record)).catch(error=>log("Could not stop a cancelled submission's turn: "+plain(error)));
    }
    // The turn exists even if its checkpoint disappeared before the link. Give its notice with the turn's one final event.
    let detail=null;
    if(checkpoint?.id&&services.linkCheckpoint){
      try{if(await services.linkCheckpoint(checkpoint.id,{turnId:record.turnId})===null)detail={notice:SUBMISSION_NOTICES.link}}
      catch(error){detail={notice:SUBMISSION_NOTICES.link};log("Could not link a submission's checkpoint to its turn: "+plain(error))}
    }
    stepEvent(record,"turn","done",{turnId:record.turnId,detail});done(record);
  }
  // A follow-up that waits in the thread's queue, to start as a turn of its own once the running turn completes (COMPOSER-QUEUE-01).
  // Its queued entry keeps the message's client id, which its turn's message stores when it starts, and an id of the kind the classic's
  // own queue gives a follow-up (clientUserMessageId), under which a classic window is told the message as the server starts it: the
  // classic shows a message the server started only under such an id (App.jsx saveNativeQueuedFollowup). It is added in the same moment
  // the running turn was found: a turn that ends after that starts it from the queue.
  async function queueStep(record,thread,{projectless,capabilities}){
    const {asked}=record,text=asked.draft.text;
    stepEvent(record,"queue","running");
    let queued;
    try{queued=(await request(record.window,"thread/queue/add",{threadId:thread.id,input:messageInput(record,{queued:true}),clientUserMessageId:"trebell-queue-"+newId(),dynamicToolNamespaces:turnToolNamespaces(text,availability(asked,projectless,capabilities),capabilities)},{clientMessageId:record.clientMessageId,submitReceipt:record.receipt,...own(record),...(record.relay?{send:queuedPicks(asked)}:{})}))?.queuedSubmission}
    catch(error){stepEvent(record,"queue","failed");fail(record,{code:"not-queued",message:plain(error)});return}
    if(!queued?.id){stepEvent(record,"queue","failed");fail(record,{code:"not-queued",message:"The thread's queue did not take the message."});return}
    stepEvent(record,"queue","done",{detail:{queuedSubmissionId:String(queued.id)}});done(record);
  }
  // A harness can say that a turn is over a moment before the server has that turn's end.
  const NO_TURN=/\bno (?:active|running|such) turn\b|\bturn changed\b/i;
  async function turnOver(record,threadId,turnId,error){
    for(let left=NO_TURN.test(plain(error))?60:0;;left--){
      const last=lastTurnOf(threadId);if(last?.status!=="inProgress"||String(last.id)!==turnId)return true;
      if(left<=0)return false;
      await untilCancelled(record,new Promise(resolve=>{setTimeout(resolve,25).unref?.()}));
    }
  }
  // A follow-up sent into the running turn (COMPOSER-FOLLOW-01), shown there as the person's message under its client id. Answers "missed"
  // when that turn was over before the harness took it, and "queue" when the program that runs takes none.
  async function steerStep(record,thread,turnId,capabilities){
    const {asked}=record;
    if(!capabilities.steering)return refuse(record,"cannot-steer",`${harnessName(asked.harness)} cannot take a message into its running turn. Queue it instead.`);
    stepEvent(record,"steer","running");
    let steered;
    try{steered=await request(record.window,"turn/steer",{threadId:thread.id,expectedTurnId:turnId,input:messageInput(record),...harnessThreadOptions(asked.harness,{permissionMode:asked.permissionMode}),...(asked.harness==="codex"?{permissionProfile:asked.permissionMode}:{})},{clientId:record.clientMessageId,submitReceipt:record.receipt,...own(record)})}
    catch(error){
      if(await turnOver(record,thread.id,turnId,error))return "missed";
      // The harness's program takes none, whatever its kind can (an older Antigravity): the message waits for the next turn.
      if(error?.rpcData?.cannotSteer){stepEvent(record,"steer","skipped");return "queue"}
      stepEvent(record,"steer","failed");return fail(record,{code:"not-steered",message:plain(error)});
    }
    record.turnId=String(steered?.turnId||turnId);
    stepEvent(record,"steer","done",{turnId:record.turnId});done(record);
  }
  // A message whose turn was over by the time it came goes next (COMPOSER-FOLLOW-01). Behind a turn the person stopped, or one that failed,
  // nothing starts by itself, as with the queue: the message comes back to them.
  function goesNext(record){
    const status=lastTurnOf(record.threadId)?.status;
    if(status==="completed"||status==="inProgress"){stepEvent(record,"steer","skipped");return true}
    refuse(record,"steer-refused",`The turn ${status==="cancelled"?"was stopped":status==="failed"?"failed":"ended"} before the message went in, so it was not sent. Send it again as a new message.`);return false;
  }

  // ---- The send, from the submit to its end
  // The catalog row of the model a send starts its turn with. The model must be one the harness lists, as the classic window's send
  // checks (assertTurnModel); its catalog row names it. A catalog kept from before that does not list it is read again (fresh), as a
  // model added since may be the one picked. A model that is not listed, or a list that cannot be read, refuses the submission.
  async function turnModel(record){
    const {asked}=record;
    if(!services.models)return null;
    const label=harnessName(asked.harness);
    const listed=catalog=>Array.isArray(catalog?.models)&&catalog.models.includes(asked.model)&&(!record.relay||(
      catalog.agentRuntime===asked.harness&&catalog.ready===true&&!catalog.error&&(catalog.metadata?.agentRuntime??asked.harness)===asked.harness));
    let catalog;
    try{
      // A granted send asks for its own harness and profile. Any other is checked against the list of the harness that is active, but for
      // Trebell Native on another provider than the one picked, whose own list counts.
      const elsewhere=asked.harness==="native"&&record.provider&&record.provider!==settings()?.modelProvider;
      const of=record.granted||elsewhere?{harness:asked.harness,profile:record.profile,provider:record.provider??null}:null;
      catalog=await (of?services.models(of):services.models());checkCancel(record);record.checkSelection?.();
      if(!listed(catalog))catalog=await services.models({...of,fresh:true});
    }catch(error){
      checkCancel(record);record.checkSelection?.();
      refuse(record,"model-not-offered",`Trebell could not list ${label}'s models: ${sentence(plain(error))} Send the message again once they load.`);return null;
    }
    checkCancel(record);record.checkSelection?.();
    if(!listed(catalog)){
      const reason=Array.isArray(catalog?.models)&&catalog.models.length||!catalog?.error?`${label} does not list the model ${asked.model||"(none selected)"}. Choose one of its models and send it again.`:`${label} has no usable model: ${sentence(plain(catalog.error))} Send the message again once a model is offered.`;
      refuse(record,"model-not-offered",reason);return null;
    }
    const agents=catalog.inventory?.agents;
    if(record.relay&&asked.providerAgent&&!(Array.isArray(agents)&&agents.some(agent=>String(agent?.name??agent?.id??agent)===asked.providerAgent))){
      refuse(record,"agent-not-offered",`${label} does not offer the agent ${asked.providerAgent}. Choose another one and send the message again.`);return null;
    }
    return (Array.isArray(catalog?.metadata?.models)?catalog.metadata.models:[]).find(item=>item?.id===asked.model)||null;
  }
  // Look for the stored message first. A stopped turn can leave an entry in the queue, even while idle.
  function existingTake(threadId,clientId,turnId=null){
    const taken=storedThread(threadId)?.turns?.findLast(turn=>(!turnId||turn.id===turnId)&&turn.items?.some(item=>item.type==="userMessage"&&item.clientId===clientId));
    if(taken?.id)return {threadId,turnId:String(taken.id)};
    const queue=threadMeta(threadId)?.queuedSubmissions;
    const pending=Array.isArray(queue)&&queue.find(item=>item?.clientMessageId===clientId);
    return pending?.id?{threadId,queuedSubmissionId:String(pending.id)}:null;
  }
  function acknowledge(record,{threadId,turnId,queuedSubmissionId}){
    record.threadId=threadId;
    if(turnId){record.turnId=turnId;record.phase="started";stepEvent(record,"turn","done",{turnId})}
    else stepEvent(record,"queue","done",{detail:{queuedSubmissionId}});
    done(record);
  }
  async function run(record){
    checkCancel(record);
    const {asked}=record;
    if(asked.harness!=="native"&&!record.relay)return refuse(record,"harness-not-supported",`This window cannot send to ${harnessName(asked.harness)}. Send the message from the classic window.`);
    if(asked.workspaceMode!=="current")return refuse(record,"not-yet","A new worktree cannot be made from this window yet. Send the message in This folder, or from the classic window.");
    if(asked.goal!=null)return refuse(record,"not-yet","A goal cannot be set from this window yet. Send the message without one, or from the classic window.");
    if(record.assignment&&!asked.target.threadId)return acknowledge(record,record.assignment);
    // A message to Trebell Native that names no provider goes to the thread's own, a new thread to the one picked in Settings (WIRE-SUBMIT-01).
    const capabilities=sharedRuntimeCapabilities(asked.harness),own="threadId" in asked.target&&!record.relay?threadOf(asked.target.threadId)?.providerMeta?.modelProvider:null;
    const provider=record.provider=record.relay?null:asked.provider||own||settings()?.modelProvider||null;
    const target=asked.target,checksFiles=asked.draft.attachments.length&&services.validateAttachments;
    let thread=null,cwd,projectless,environmentId,checked=false;
    if(record.relay){
      const mode=asked.collaborationMode??"default";
      if(mode!=="default"&&!(mode==="plan"&&capabilities.collaborationModes))return refuse(record,"not-yet",`${harnessName(asked.harness)} has no ${mode} mode here. Choose another mode and send the message again.`);
      if(asked.draft.attachments.length&&!checksFiles)return refuse(record,"not-connected","This server cannot check the attachments. Send from the classic window.");
    }
    if("threadId" in target){
      // Codex's threads live with Codex: one that works is followed first, so what runs in it is known.
      if(record.relay)await untilCancelled(record,Promise.resolve(harnesses.prepare?.(target.threadId)));
      thread=threadOf(target.threadId);
      if(!thread)return fail(record,{code:"thread-missing",message:"This thread is no longer there, so the message was not sent."});
      if(thread.runtime!==asked.harness)return refuse(record,"harness-not-supported",`This thread belongs to ${harnessName(thread.runtime)}. Reopen it with that harness before sending.`);
      record.threadId=String(thread.id);cwd=thread.cwd;projectless=Boolean(thread.providerMeta?.projectless);environmentId=threadEnvironmentId(thread,settings);
      // Older messages and queued entries have no receipt. Keep checking this particular thread for those too.
      const taken=record.assignment||(record.queued?null:existingTake(record.threadId,record.clientMessageId));
      if(taken)return acknowledge(record,taken);
      if(record.relay){
        record.checkSelection=harnessSendCheck(thread,harnesses.ready);
        record.profile=thread.runtimeInstanceId??thread.providerMeta?.runtimeInstanceId??null;
        projectless||=Boolean(threadMeta(thread.id)?.projectless);
        if(asked.profile&&asked.profile!==record.profile)return refuse(record,"profile-unavailable",`This thread runs in another ${harnessName(asked.harness)} profile. Reopen it, then send the message again.`);
      }
    }else if(target.project){
      cwd=target.project.path;projectless=false;environmentId=target.project.environmentId;
    }else{
      projectless=true;environmentId=settings()?.activeEnvironmentId??null;
    }
    if(record.relay&&!thread){
      const name=harnessName(asked.harness);
      if((environmentId??null)!==null)return refuse(record,"not-yet",`${name} cannot start in another environment from this window yet. Pick a project on this computer, or use the classic window.`);
      const place=projectless?null:{path:cwd,environmentId:null};record.profile=harnesses.profile(asked.harness,asked.profile??null,place);
      if(!record.profile&&harnesses.off?.(place).includes(asked.harness))return refuse(record,"profile-unavailable",`${name} is switched off for new threads ${place?"of this project":"here"}. Pick another harness, or switch it on in Settings.`);
      if(!record.profile)return refuse(record,"profile-unavailable",`${name} has no profile turned on${asked.profile?" under that name":""}. Turn one on in Settings, then send the message again.`);
    }
    checkRuntime(record,environmentId);
    if(asked.harness==="codex"&&services.codexSkill){
      record.skill=await untilCancelled(record,Promise.resolve(services.codexSkill({text:asked.draft.text,folder:thread?.cwd??cwd??null})).catch(()=>null));
      checkRuntime(record,environmentId);
    }
    if(thread){
      // A running turn's follow-up takes the thread's settings, not the submit's model. It does check its files. If the turn
      // ends during that check it goes as an ordinary turn, and a steer never goes into a different turn: it waits behind that one.
      let running=busy(record.threadId,record);
      // A turn that a restart cut off is continued first. A thread whose last turn failed takes the next message as any other does, and one
      // whose state is not known takes nothing.
      if(record.relay&&!running&&harnesses.recovering(record.threadId))return refuse(record,"turn-running","Trebell is still continuing this thread's last turn after a restart. Send the message again once that turn has ended.");
      if(record.relay&&!running&&!["idle","systemError"].includes(thread.status?.type))return refuse(record,"not-connected",`Reopen the ${harnessName(asked.harness)} thread and check its status before sending.`);
      if(running&&!asked.followUp)return refuse(record,"turn-running","A turn is running in this thread. Queue the message or steer it into the turn, or send it once the turn ends.");
      if(asked.followUp==="steer"&&running&&!running.turnId)return refuse(record,"steer-refused","The turn had not started yet, so the message did not go into it. Send it again once the turn runs, or queue it.");
      let steer=asked.followUp==="steer";
      if(running){
        record.followUp=true;const meant=running.turnId;
        if(checksFiles){
          await filesStep(record,environmentId);checked=true;checkRuntime(record,environmentId);
          running=busy(record.threadId,record);
        }
        if(steer&&running?.turnId===meant){
          const went=await steerStep(record,thread,meant,capabilities);
          if(went==="queue")return queueStep(record,thread,{projectless,capabilities});
          if(went!=="missed")return;
          checkRuntime(record,environmentId);running=busy(record.threadId,record);
        }
        if(steer&&!goesNext(record))return;
        steer=false;
        if(running)return queueStep(record,thread,{projectless,capabilities});
        record.followUp=false;
      }
      if(steer&&!goesNext(record))return;
    }
    // A window can queue a message before it has read the harness's models. One that names none goes to the thread's own (WIRE-SUBMIT-01).
    if(thread&&!asked.model)asked.model=threadOf(thread.id)?.model??null;
    // Only a send that starts a turn checks its model, before it makes anything (a thread, a General chat's folder).
    const metadata=await untilCancelled(record,turnModel(record));
    if(record.state!=="running")return;
    checkRuntime(record,environmentId);
    if(!projectless&&services.cloneJob){
      await untilCancelled(record,cloneStep(record,cwd,environmentId));
      checkRuntime(record,environmentId);
    }
    if(!checked&&checksFiles)await filesStep(record,environmentId);
    checkRuntime(record,environmentId);
    const compacted=thread&&capabilities.compaction===true&&await compactStep(record,thread);
    checkRuntime(record,environmentId);
    if(!thread&&projectless){
      if(!services.generalWorkspace)return fail(record,{code:"no-general-folder",message:"This server has no folder for General chats, so the message was not sent."});
      try{const general=await untilCancelled(record,services.generalWorkspace(environmentId));cwd=general.path;environmentId=general.environmentId??null}
      catch(error){checkCancel(record);return fail(record,{code:"no-general-folder",message:`Could not prepare the General chat's folder: ${plain(error)}`})}
      checkRuntime(record,environmentId);
    }
    if(!thread)thread=await newThread(record,{model:asked.model,provider,cwd,projectless,environmentId,capabilities});
    checkRuntime(record,environmentId);
    // Start both reads together. As in the classic window, use the context only once the checkpoint has answered (LEDGER-PERF-45).
    let checkpoint=null,packet=null;
    if(!projectless){
      const capture=checkpointStep(record,thread,cwd,environmentId);
      const context=contextStep(record,thread,cwd,environmentId,capture,compacted);
      [checkpoint,packet]=await untilCancelled(record,Promise.all([capture,context]));
    }
    checkRuntime(record,environmentId);
    await turnStep(record,{thread,model:asked.model,provider,metadata,cwd,projectless,capabilities,checkpoint,packet});
  }
  async function start(record){
    try{await run(record)}
    catch(error){
      if(error instanceof SelectionChanged)return refuse(record,"profile-unavailable",error.message);
      if(!(error instanceof Ended))log("A submission failed: "+(error?.stack||String(error)));
      if(record.state==="running"){if(record.cancelRequested)cancelled(record);else fail(record,{code:"failed",message:plain(error)})}
    }
    // A submission that went nowhere still ends, so its read, a cancel and a submit sent again have their answer.
    if(record.state==="running")fail(record,{code:"failed",message:"The server could not send the message."});
  }

  function newRecord(asked,fields){
    let settle;const record={
      relay:false,granted:false,receipt:null,assignment:null,queued:null,profile:null,texts:new Map(),
      id:"sub-"+newId(),clientMessageId:asked.clientMessageId,asked,state:"running",phase:"preparing",step:null,steps:[],threadId:null,turnId:null,turn:null,
      followers:new Set(),followUp:false,cancelRequested:false,interrupted:false,send:null,abort:new AbortController(),reason:null,error:null,endedAtMs:null,
      ended:new Promise(resolve=>{settle=resolve}),...fields,
    };
    record.settle=settle;submissions.set(record.id,record);
    return record;
  }
  // Another harness's queued message starts as a send of its own: with a checkpoint, the repository context and the picks it was queued
  // with, in the thread's own profile. The queue and the turn's own frames say what happens, so no window is told of a submission.
  async function startQueued(window,threadId,row){
    const thread=threadOf(threadId);
    const asked={clientMessageId:row.clientMessageId||newId(),target:{threadId},draft:queuedDraft(row.input),harness:thread.runtime,provider:null,profile:null,workspaceMode:"current",goal:null,followUp:null,...row.send};
    const record=newRecord(asked,{window,relay:true,granted:true,queued:row,threadId});
    await start(record);
    if(record.state==="failed")throw Object.assign(new Error(record.error.message),{code:-32602});
    return {turn:record.turn};
  }

  // ---- The window's requests
  /** trebell/turn/submit: answered at once with the submission's id; the send runs after the answer has gone. */
  function submit(context,params){
    if(closed)throw new Error("The server is stopping.");
    const parsed=submitParams.safeParse(params);
    if(!parsed.success)throw unreadable("The send's params could not be read: "+parsed.error.issues.map(issue=>`${issue.path.join(".")||"params"} ${issue.message}`).join("; "));
    const asked=parsed.data;
    if(!asked.draft.text.trim()&&!asked.draft.attachments.length)throw unreadable("The draft is empty: it holds no text and no file.");
    // The grant belongs to the socket that sends. One that only reads must not take over a send during its setup.
    const granted=harnesses!==null&&context?.hello?.harnessSends?.includes(asked.harness)===true,relay=granted&&asked.harness!=="native";
    const known=submissions.get(byClientId.get(asked.clientMessageId));
    if(known){
      if(known.relay!==relay||known.asked.harness!==asked.harness||!isDeepStrictEqual(known.asked.target,asked.target)||!isDeepStrictEqual(known.asked.draft,asked.draft))throw conflictingId();
      known.window=context;return {submissionId:known.id};
    }
    // Check before claiming the id or scheduling any work. A saved id can only acknowledge a take. In particular,
    // removing a queue row, even temporarily for Send now, does not let another submit create it again.
    const receipt=receiptFor(asked),opening=!asked.target.threadId;
    const saved=storedSubmit(receipt.clientHash,opening?asked.clientMessageId:null);
    let assignment=null;
    if(saved){
      if(saved.sendHash!==receipt.sendHash||!saved.threadId||(opening?!saved.turnId:saved.threadId!==asked.target.threadId))throw conflictingId();
      assignment=opening||saved.taken?saved:existingTake(saved.threadId,asked.clientMessageId,saved.turnId);
      if(!assignment)throw unreadable("This message is no longer in the thread or its queue, so it was not sent again.");
    }
    const record=newRecord(asked,{window:context,relay,granted,receipt,assignment});
    byClientId.set(record.clientMessageId,record.id);
    schedule(()=>{start(record)});
    return {submissionId:record.id};
  }
  const recordOf=params=>{const record=submissions.get(String(params?.submissionId||""));if(!record)throw noSubmission(params?.submissionId);return record};
  /** trebell/submission/cancel (WIRE-SUBMIT-03): before turn/start, the submission ends cancelled with its draft; while turn/start is on
   * its way, the turn it names is stopped at once; once the turn exists, the window stops it with turn/interrupt. */
  async function cancel(_context,params){
    const record=recordOf(params);
    if(record.state==="failed")return {cancelled:record.reason==="cancelled"};
    if(record.assignment)return {cancelled:false,...(record.assignment.turnId?{turnId:record.assignment.turnId}:{})};
    if(record.state==="done"||record.phase==="started")return {cancelled:false,...(record.turnId?{turnId:record.turnId}:{})};
    record.cancelRequested=true;record.abort.abort();
    // turn/start is on its way: it ends where it is, before its turn exists, or ends the turn it made as it began.
    if(record.phase==="starting")record.send?.interrupt();
    await record.ended;
    if(record.state==="failed")return {cancelled:record.reason==="cancelled"};
    return record.interrupted?{cancelled:true,interrupted:true,turnId:record.turnId}:{cancelled:false,...(record.turnId?{turnId:record.turnId}:{})};
  }
  /** trebell/submission/read (WIRE-SUBMIT-05): how a submission went, as its events said it. */
  function read(context,params){
    const record=recordOf(params);
    // The original window may have received its receipt before disconnecting. A normal read is passive;
    // the matching client id and a fresh grant let only a disconnected sender resume its remaining events.
    if(record.relay&&record.state==="running"&&record.clientMessageId===params.clientMessageId&&
      context?.hello?.harnessSends?.includes(record.asked.harness)&&!isOpen(record.window))record.window=context;
    const steps=record.steps.map(entry=>({...entry,...(entry.detail?{detail:{...entry.detail}}:{})}));
    // During the concurrent reads the checkpoint can still be holding up a context that already answered.
    const step=steps.find(entry=>entry.state==="running")?.step||record.step;
    const answer={submissionId:record.id,state:record.state,...(record.state==="running"&&step?{step}:{}),threadId:record.threadId??null,...(record.turnId?{turnId:record.turnId}:{}),steps};
    // The draft is the sender's, unless its window is gone.
    const owner=record.window===context||!isOpen(record.window);
    return record.state==="failed"?{...answer,reason:record.reason,error:{...record.error},...(owner?{draft:record.asked.draft}:{})}:answer;
  }
  return {
    submit,cancel,read,startQueued,
    /** Whether a submission of the thread is under way (the feed's starting, WIRE-FEED-03). */
    underWay:threadId=>[...submissions.values()].some(record=>record.state==="running"&&record.threadId===String(threadId||"")),
    /** What is on its way to these harness profiles, or with null to any harness: the thread of each message, or its own id before it has one. */
    onWayTo:profiles=>[...submissions.values()].filter(record=>record.state==="running"&&(!profiles||record.profile&&profiles.has(String(record.profile)))).map(record=>String(record.threadId??record.id)),
    // A message on its way to a thread, for a window that reads the thread meanwhile (WIRE-SUBMIT-06): what it says, what it goes with and
    // its steps so far. That window hears of the rest as the sender does.
    onItsWay(context,threadId){
      const record=[...submissions.values()].find(item=>item.state==="running"&&!item.followUp&&!item.queued&&item.threadId===String(threadId||""));
      if(!record)return null;
      if(record.window!==context)record.followers.add(context);
      const {harness,model,permissionMode,draft}=record.asked;
      return {submissionId:record.id,clientMessageId:record.clientMessageId,harness,model:model??null,permissionMode,draft,steps:record.steps.map(entry=>({...entry}))};
    },
    // The feed can show the first message while the checkpoint runs. A failed or cancelled draft never becomes a saved title.
    startingInput(threadId){
      for(const record of submissions.values())if(record.state==="running"&&!record.followUp&&record.threadId===threadId){
        const {harness,draft}=record.asked;return turnInput(harness,draft.text,draftPaths(draft));
      }
      return null;
    },
    close(){closed=true;for(const expiry of expiries)clearTimeout(expiry);expiries.clear();for(const record of submissions.values())record.abort.abort()},
  };
}
