import { randomUUID } from "node:crypto";
import timers from "node:timers/promises";
import { isDeepStrictEqual } from "node:util";
import { attachmentName } from "./attachment-line.mjs";
import * as contextProvenance from "./context-provenance.mjs";
import { contextTaskAnchor, contextTaskText } from "./context-task.mjs";
import { modelOptionKey } from "./model-options.mjs";
import { runtimeHarnessLabel } from "./runtime-instructions.mjs";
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
// its queue or into the turn. In M1 only Trebell Native is taken; every harness comes with S2-3.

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
  };
}

// An error's words for the person: its first line, without a stack, and never empty (PRIN-VOICE-01).
function plain(error,fallback="The server could not do it."){
  const line=String(error?.message||error||"").split("\n").map(part=>part.trim()).find(Boolean)||"";
  return line.slice(0,600)||fallback;
}
const unreadable=message=>Object.assign(new Error(message),{code:-32602});
const noSubmission=id=>Object.assign(new Error(`This server has no submission ${String(id||"")||"(none named)"}.`),{code:-32602,rpcData:{reason:"no-submission"}});
// Thrown once a submission has ended (it failed, or a cancel ended it), so the steps after the one that ended it do nothing more.
class Ended extends Error{}

/**
 * The submissions of one agent socket's server. What the relay gives it:
 * - request(context, method, params, internal): a request served as the window's own would be, the submitting window's context with it,
 *   so the session a thread starts in answers its requests there; internal holds what only the server passes (the message's clientId,
 *   submitted for a turn whose requests go to that window, onSend for the turn/start's place among the thread's waiting sends, a queued
 *   follow-up's clientMessageId and compactSignal for a compaction the submit can stop).
 * - storedThread(id): the read-only view with the turns, to find a stored user message even after the submission expired.
 * - notify(context, method, params): a trebell/ frame to that window, when it is open and its hello switched submit on.
 * - activeRuntime(), threadOf(id) (the stored thread's record), lastTurnOf(id) ({id, status} of its last turn), starting(id) (whether
 *   a turn/start of the thread is on its way, whichever window sent it), settings(), threadMeta(id) and updateThreadMeta(id, patch):
 *   the relay's harness, threads and Trebell's state.
 * - services: what the classic window asks the GUI server's routes for as it sends, asked of the same code (src/gui-server.mjs gives its
 *   own): environmentAvailable(id) (a named profile is enabled), cloneJob({path, environmentId, id?}) (the project's clone, then its job
 *   by id), validateAttachments({paths, environmentId})
 *   (/api/attachments/validate), models({fresh}) (/api/models; fresh: read again, not a list kept from before), generalWorkspace(environmentId)
 *   (/api/general-workspace), gitInfo({path, environmentId}) (/api/git/info), contextPacket(body) (/api/context/packet),
 *   checkpoint(body) (POST /api/checkpoints) and linkCheckpoint(id, patch) (/api/checkpoints/link). A service left out is a step that
 *   does not run, as in the classic window's mock mode.
 */
export function createTurnSubmissions({request,notify,activeRuntime,threadOf,lastTurnOf,storedThread=threadOf,starting=()=>false,settings=()=>({}),threadMeta=()=>({}),updateThreadMeta=()=>{},services={},log=()=>{},now=()=>Date.now(),newId=randomUUID,keepMs=SUBMISSION_KEEP_MS,schedule=setImmediate}){
  const submissions=new Map(),byClientId=new Map(),expiries=new Set();let closed=false;

  // ---- The submission's record, its events and its end
  // A submission that ended sends nothing more: its end is its last event.
  function stepEvent(record,step,state,{turnId=null,detail=null}={}){
    if(record.state!=="running")return;
    record.step=step;
    const kept={step,state,...(detail?{detail}:{})},at=record.steps.findIndex(entry=>entry.step===step);
    if(at<0)record.steps.push(kept);else record.steps[at]=kept;
    notify(record.window,"trebell/submission/phase",{submissionId:record.id,step,state,atMs:now(),...(record.threadId?{threadId:record.threadId}:{}),...(turnId?{turnId}:{}),...(detail?{detail}:{})});
  }
  function ended(record,state){
    record.state=state;record.endedAtMs=now();record.settle();
    // After expiry the stored user message can still identify a resend to the same thread.
    const expiry=setTimeout(()=>{expiries.delete(expiry);submissions.delete(record.id);if(byClientId.get(record.clientMessageId)===record.id)byClientId.delete(record.clientMessageId)},keepMs);
    expiry.unref?.();expiries.add(expiry);
  }
  function fail(record,{reason="error",code,message,files=null}){
    if(record.state!=="running")return;
    record.reason=reason;record.error={code,message,...(files?{files}:{})};
    notify(record.window,"trebell/submission/failed",{submissionId:record.id,threadId:record.threadId??null,reason,error:record.error,draft:record.asked.draft});
    ended(record,"failed");
  }
  const refuse=(record,code,message)=>fail(record,{reason:"refused",code,message});
  function done(record){if(record.state==="running")ended(record,"done")}
  // A Stop pressed for the submission before its turn existed: nothing more is done (WIRE-SUBMIT-03).
  const cancelled=record=>fail(record,{reason:"cancelled",code:"cancelled",message:"Stop was pressed before the turn started, so the message was not sent."});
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
  // The tools the window has where the thread works, as the classic window's specializedToolAvailability gives them: the desktop's
  // own (only a desktop window answers the browser and computer tools), source control in a project, delegation where the harness
  // takes Trebell's dynamic tools.
  const availability=(asked,projectless,capabilities)=>({browser:asked.desktopTools.browser,computer:asked.desktopTools.computer,sourceControl:!projectless,delegation:Boolean(capabilities.delegation&&capabilities.dynamicTools)});
  // The settings the turn reads Thinking and Speed from, with the submit's own picks for its model: the composer sends what it shows,
  // which wins over what another window saved meanwhile, and no pick is the model's own level.
  function pickedSettings(asked,provider){
    const saved=settings()||{},key=modelOptionKey("native",provider,asked.model),efforts={...(saved.modelReasoningEfforts||{})},tiers={...(saved.modelServiceTiers||{})};
    if(asked.thinking)efforts[key]=asked.thinking;else delete efforts[key];
    if(asked.speed)tiers[key]=asked.speed;else delete tiers[key];
    return {...saved,modelReasoningEfforts:efforts,modelServiceTiers:tiers};
  }
  const draftPaths=draft=>draft.attachments.map(file=>file.path);
  // The files the repository context is asked to start from: the attached ones, then the mentions picked (repositoryFocusPaths).
  const focusPaths=draft=>[...new Set([...draftPaths(draft),...draft.contextChips.map(chip=>chip.path)])];
  // A turn runs in the thread, or one is under way and does not exist yet: a turn/start on its way (a window's own send while its
  // harness starts or its files are read, a queued follow-up's), or a submission of the thread that has not started its turn yet.
  function busy(threadId,record){
    const last=lastTurnOf(threadId);if(last?.status==="inProgress")return {turnId:String(last.id)};
    if(starting(threadId))return {turnId:null};
    for(const other of submissions.values())if(other!==record&&other.state==="running"&&other.threadId===threadId&&!other.followUp)return {turnId:null};
    return null;
  }

  // ---- The steps
  // A switch during a wait must not send work to another harness or treat an unavailable environment as local.
  function checkRuntime(record,environmentId){
    checkCancel(record);
    const active=activeRuntime();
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
    try{await untilCancelled(record,services.validateAttachments({paths:draftPaths(draft),environmentId}))}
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
  async function newThread(record,{model,provider,cwd,projectless,environmentId,capabilities}){
    const {asked}=record;
    stepEvent(record,"thread","running");
    const params=threadStartParams({model,provider,agentRuntime:"native",cwd,projectless,permissionMode:asked.permissionMode,providerAgent:asked.providerAgent,taskText:asked.draft.text,availability:availability(asked,projectless,capabilities),runtimeCapabilities:capabilities,toolCatalog:sharedToolCatalog,projectId:null});
    // A project in an environment other than the one Trebell has active names its own; the classic window only ever sends to the active
    // one, and so sends none.
    if(environmentId!==undefined&&(environmentId??null)!==(settings()?.activeEnvironmentId??null))params.environmentId=environmentId??null;
    let thread;
    // Unlike a read, a start can already have created the thread. Keep its id for the returned draft even if Stop came meanwhile.
    try{thread=(await request(record.window,"thread/start",params))?.thread}
    catch(error){checkCancel(record);stepEvent(record,"thread","failed");fail(record,{code:"thread-not-started",message:plain(error)});throw new Ended()}
    if(thread?.id)record.threadId=String(thread.id);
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
    try{await untilCancelled(record,updateThreadMeta(thread.id,newThreadRecord(thread,{cwd,environmentId,branch,projectless,runtime:"native",provider})))}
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
    let packet,problem;
    try{packet=await services.contextPacket({path:cwd,task,focusPaths:focusPaths(record.asked.draft),environmentId:environmentId||null,tokensUsed:usage?.last?.inputTokens??null,contextWindow:usage?.modelContextWindow??null,deliveryProjection:"seed",userTask:text,signal:record.abort.signal})}
    catch(error){problem=plain(error)}
    // The checkpoint's notice comes first. A send stopped before it uses this packet keeps neither the packet nor its error.
    await capture;
    if(stopped(record))return null;
    if(problem){
      await keep({trebellContextError:{message:problem,at:now(),runtime:"native"}});
      if(!stopped(record))stepEvent(record,"context","failed",{detail:{notice:SUBMISSION_NOTICES.context}});
      return null;
    }
    if(packet?.skipped){
      await keep({trebellContextPressure:{...(packet.budget||{}),at:now(),skipped:true},trebellContextError:null});
      if(!stopped(record))stepEvent(record,"context","skipped");
      return packet;
    }
    const delivered=contextProvenance.repositoryContextDeliveryPacket(packet,{seedOnly:true});
    await keep({trebellContext:{...delivered,userTask:text,queryTask:task,continuityTask,runtime:"native",delivery:"promptPreamble"},trebellContextError:null,trebellContextPressure:null});
    if(!stopped(record))stepEvent(record,"context","done",{detail:{files:Array.isArray(delivered.items)?delivered.items.length:0}});
    return delivered;
  }
  async function turnStep(record,{thread,model,provider,metadata,cwd,projectless,capabilities,checkpoint,packet}){
    const {asked}=record;
    stepEvent(record,"turn","running");
    const params=turnStartParams({threadId:thread.id,model,provider,agentRuntime:"native",cwd,permissionMode:asked.permissionMode,providerAgent:asked.providerAgent,settings:pickedSettings(asked,provider),metadata,codexThread:null,collaborationModes:[],collaborationMode:asked.collaborationMode||"default",input:turnInput("native",asked.draft.text,draftPaths(asked.draft)),text:asked.draft.text,availability:availability(asked,projectless,capabilities),runtimeCapabilities:capabilities,contextPacket:packet,contextProvenance,goalContext:null,additionalContext:null,toolAllowlist:null});
    record.phase="starting";
    // submitted: the turn's requests go to the window that submitted it (WIRE-REQUEST-01).
    let turn;
    try{turn=(await request(record.window,"turn/start",params,{clientId:record.clientMessageId,submitted:true,onSend:send=>{record.send=send}}))?.turn}
    catch(error){
      // A cancel while turn/start was on its way that came before the turn existed: no turn started.
      if(record.cancelRequested){cancelled(record);throw new Ended()}
      stepEvent(record,"turn","failed");fail(record,{code:"turn-not-started",message:plain(error)});throw new Ended();
    }
    if(!turn?.id){stepEvent(record,"turn","failed");fail(record,{code:"turn-not-started",message:"The harness started no turn."});throw new Ended()}
    record.turnId=String(turn.id);record.phase="started";
    // A cancel that came while turn/start was on its way and found the turn named stops it at once (WIRE-SUBMIT-03); one that came
    // before the turn existed ended it cancelled as it began.
    if(record.cancelRequested){
      record.interrupted=true;
      if(turn.status==="inProgress")request(record.window,"turn/interrupt",{threadId:thread.id,turnId:record.turnId}).catch(error=>log("Could not stop a cancelled submission's turn: "+plain(error)));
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
    try{queued=(await request(record.window,"thread/queue/add",{threadId:thread.id,input:turnInput("native",text,draftPaths(asked.draft)),clientUserMessageId:"trebell-queue-"+newId(),dynamicToolNamespaces:turnToolNamespaces(text,availability(asked,projectless,capabilities),capabilities)},{clientMessageId:record.clientMessageId}))?.queuedSubmission}
    catch(error){stepEvent(record,"queue","failed");fail(record,{code:"not-queued",message:plain(error)});return}
    if(!queued?.id){stepEvent(record,"queue","failed");fail(record,{code:"not-queued",message:"The thread's queue did not take the message."});return}
    stepEvent(record,"queue","done",{detail:{queuedSubmissionId:String(queued.id)}});done(record);
  }
  // A follow-up sent into the running turn (COMPOSER-FOLLOW-01), shown there as the person's message under its client id.
  async function steerStep(record,thread,turnId,capabilities){
    const {asked}=record;
    if(!capabilities.steering)return refuse(record,"cannot-steer",`${harnessName("native")} cannot take a message into its running turn. Queue it instead.`);
    stepEvent(record,"steer","running");
    let steered;
    try{steered=await request(record.window,"turn/steer",{threadId:thread.id,expectedTurnId:turnId,input:turnInput("native",asked.draft.text,draftPaths(asked.draft)),...harnessThreadOptions("native",{permissionMode:asked.permissionMode})},{clientId:record.clientMessageId})}
    catch(error){
      stepEvent(record,"steer","failed");
      const last=lastTurnOf(thread.id);
      if(last?.status!=="inProgress"||String(last.id)!==turnId)return refuse(record,"steer-refused","The turn ended before the message went in, so it was not sent. Send it again as a new message.");
      return fail(record,{code:"not-steered",message:plain(error)});
    }
    record.turnId=String(steered?.turnId||turnId);
    stepEvent(record,"steer","done",{turnId:record.turnId});done(record);
  }

  // ---- The send, from the submit to its end
  // The catalog row of the model a send starts its turn with. The model must be one the harness lists, as the classic window's send
  // checks (assertTurnModel); its catalog row names it. A catalog kept from before that does not list it is read again (fresh), as a
  // model added since may be the one picked. A model that is not listed, or a list that cannot be read, refuses the submission.
  async function turnModel(record){
    const {asked}=record;
    if(!services.models)return null;
    const listed=catalog=>Array.isArray(catalog?.models)&&catalog.models.includes(asked.model);
    let catalog;
    try{
      catalog=await services.models();checkCancel(record);
      if(!listed(catalog))catalog=await services.models({fresh:true});
    }catch(error){checkCancel(record);refuse(record,"model-not-offered",`Trebell could not list Trebell Native's models: ${plain(error)} Send the message again once they load.`);return null}
    checkCancel(record);
    if(!listed(catalog)){
      const reason=Array.isArray(catalog?.models)&&catalog.models.length||!catalog?.error?`Trebell Native does not list the model ${asked.model||"(none selected)"}. Choose one of its models and send it again.`:`Trebell Native has no usable model: ${plain(catalog.error)} Send the message again once a model is offered.`;
      refuse(record,"model-not-offered",reason);return null;
    }
    return (Array.isArray(catalog?.metadata?.models)?catalog.metadata.models:[]).find(item=>item?.id===asked.model)||null;
  }
  async function run(record){
    checkCancel(record);
    const {asked}=record;
    if(asked.harness!=="native")return refuse(record,"harness-not-supported",`Only Trebell Native takes messages from this window for now, so this message to ${harnessName(asked.harness)} was not sent. Send it from the classic window.`);
    if(asked.workspaceMode!=="current")return refuse(record,"not-yet","A new worktree cannot be made from this window yet. Send the message in This folder, or from the classic window.");
    if(asked.goal!=null)return refuse(record,"not-yet","A goal cannot be set from this window yet. Send the message without one, or from the classic window.");
    const capabilities=sharedRuntimeCapabilities("native"),provider=asked.provider||settings()?.modelProvider||null;
    const target=asked.target,checksFiles=asked.draft.attachments.length&&services.validateAttachments;
    let thread=null,cwd,projectless,environmentId,checked=false;
    if("threadId" in target){
      thread=threadOf(target.threadId);
      if(!thread)return fail(record,{code:"thread-missing",message:"This thread is no longer there, so the message was not sent."});
      if(thread.runtime!=="native")return refuse(record,"harness-not-supported",`This thread belongs to ${harnessName(thread.runtime)}, and only Trebell Native takes messages from this window for now. Continue it from the classic window.`);
      record.threadId=String(thread.id);cwd=thread.cwd;projectless=Boolean(thread.providerMeta?.projectless);environmentId=threadEnvironmentId(thread,settings);
      // A restart or expiry loses the submission, but not a message already stored in this particular thread. Acknowledge the
      // original turn before looking at the queue, current harness, files or model, which may all have changed since it started.
      const taken=storedThread(record.threadId)?.turns?.findLast(turn=>turn.items?.some(item=>item.type==="userMessage"&&item.clientId===record.clientMessageId));
      if(taken?.id){
        record.turnId=String(taken.id);record.phase="started";
        stepEvent(record,"turn","done",{turnId:record.turnId});return done(record);
      }
      // Stop can leave a follow-up in the durable queue even when the thread is idle. Only the queue starts that message.
      const queue=threadMeta(record.threadId)?.queuedSubmissions;
      const pending=Array.isArray(queue)&&queue.find(item=>item?.clientMessageId===record.clientMessageId);
      if(pending?.id){
        stepEvent(record,"queue","done",{detail:{queuedSubmissionId:String(pending.id)}});return done(record);
      }
    }else if(target.project){
      cwd=target.project.path;projectless=false;environmentId=target.project.environmentId;
    }else{
      projectless=true;environmentId=settings()?.activeEnvironmentId??null;
    }
    checkRuntime(record,environmentId);
    if(thread){
      // A running turn's follow-up takes the thread's settings, not the submit's model. It does check its files. If the turn
      // ends during that check a queue send goes as an ordinary turn and a steer cannot go into a different turn.
      let running=busy(record.threadId,record);
      if(running&&!asked.followUp)return refuse(record,"turn-running","A turn is running in this thread. Queue the message or steer it into the turn, or send it once the turn ends.");
      if(asked.followUp==="steer"&&running&&!running.turnId)return refuse(record,"steer-refused","The turn had not started yet, so the message did not go into it. Send it again once the turn runs, or queue it.");
      if(running){
        record.followUp=true;
        if(checksFiles){
          await filesStep(record,environmentId);checked=true;checkRuntime(record,environmentId);
          const current=busy(record.threadId,record);
          running=asked.followUp==="steer"&&current?.turnId!==running.turnId?null:current;
        }
        if(running)return asked.followUp==="queue"?queueStep(record,thread,{projectless,capabilities}):steerStep(record,thread,running.turnId,capabilities);
        record.followUp=false;
      }
      if(asked.followUp==="steer")return refuse(record,"steer-refused","The turn ended before the message went in, so it was not sent. Send it again as a new message.");
    }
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
    const compacted=thread&&capabilities.compaction&&await compactStep(record,thread);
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
      if(!(error instanceof Ended))log("A submission failed: "+(error?.stack||String(error)));
      if(record.state==="running"){if(record.cancelRequested)cancelled(record);else fail(record,{code:"failed",message:plain(error)})}
    }
    // A submission that went nowhere still ends, so its read, a cancel and a submit sent again have their answer.
    if(record.state==="running")fail(record,{code:"failed",message:"The server could not send the message."});
  }

  // ---- The window's requests
  /** trebell/turn/submit: answered at once with the submission's id; the send runs after the answer has gone. */
  function submit(context,params){
    if(closed)throw new Error("The server is stopping.");
    const parsed=submitParams.safeParse(params);
    if(!parsed.success)throw unreadable("The send's params could not be read: "+parsed.error.issues.map(issue=>`${issue.path.join(".")||"params"} ${issue.message}`).join("; "));
    const asked=parsed.data;
    if(!asked.draft.text.trim()&&!asked.draft.attachments.length)throw unreadable("The draft is empty: it holds no text and no file.");
    // The same submit again (after a reconnect, or an answer that never came) is answered with the submission it started, which goes
    // on: its events from here reach the window that asked again. It is the same message only when it goes to the same place with the
    // same draft, whatever the composer's picks are by then: the client id is the window's own (a count of its sends since the page
    // loaded), so another window's message can come under an id already taken. That one is refused at once and starts nothing, and the
    // submission that took the id goes on for its own window.
    const known=submissions.get(byClientId.get(asked.clientMessageId));
    if(known){
      if(!isDeepStrictEqual(known.asked.target,asked.target)||!isDeepStrictEqual(known.asked.draft,asked.draft))throw unreadable("Another message was already sent under this message's id, so this one was not sent. Send it again.");
      known.window=context;return {submissionId:known.id};
    }
    let settle;const record={
      id:"sub-"+newId(),clientMessageId:asked.clientMessageId,asked,window:context,state:"running",phase:"preparing",step:null,steps:[],threadId:null,turnId:null,
      followUp:false,cancelRequested:false,interrupted:false,send:null,abort:new AbortController(),reason:null,error:null,endedAtMs:null,
      ended:new Promise(resolve=>{settle=resolve}),
    };
    record.settle=settle;
    submissions.set(record.id,record);byClientId.set(record.clientMessageId,record.id);
    schedule(()=>{start(record)});
    return {submissionId:record.id};
  }
  const recordOf=params=>{const record=submissions.get(String(params?.submissionId||""));if(!record)throw noSubmission(params?.submissionId);return record};
  /** trebell/submission/cancel (WIRE-SUBMIT-03): before turn/start, the submission ends cancelled with its draft; while turn/start is on
   * its way, the turn it names is stopped at once; once the turn exists, the window stops it with turn/interrupt. */
  async function cancel(_context,params){
    const record=recordOf(params);
    if(record.state==="failed")return {cancelled:record.reason==="cancelled"};
    if(record.state==="done"||record.phase==="started")return {cancelled:false,...(record.turnId?{turnId:record.turnId}:{})};
    record.cancelRequested=true;record.abort.abort();
    // turn/start is on its way: it ends where it is, before its turn exists, or ends the turn it made as it began.
    if(record.phase==="starting")record.send?.interrupt();
    await record.ended;
    if(record.state==="failed")return {cancelled:record.reason==="cancelled"};
    return record.interrupted?{cancelled:true,interrupted:true,turnId:record.turnId}:{cancelled:false,...(record.turnId?{turnId:record.turnId}:{})};
  }
  /** trebell/submission/read (WIRE-SUBMIT-05): how a submission went, as its events said it. */
  function read(_context,params){
    const record=recordOf(params);
    const steps=record.steps.map(entry=>({...entry,...(entry.detail?{detail:{...entry.detail}}:{})}));
    // During the concurrent reads the checkpoint can still be holding up a context that already answered.
    const step=steps.find(entry=>entry.state==="running")?.step||record.step;
    const answer={submissionId:record.id,state:record.state,...(record.state==="running"&&step?{step}:{}),threadId:record.threadId??null,...(record.turnId?{turnId:record.turnId}:{}),steps};
    return record.state==="failed"?{...answer,reason:record.reason,error:{...record.error},draft:record.asked.draft}:answer;
  }
  return {
    submit,cancel,read,
    /** Whether a submission of the thread is under way (the feed's starting, WIRE-FEED-03). */
    underWay:threadId=>[...submissions.values()].some(record=>record.state==="running"&&record.threadId===String(threadId||"")),
    // The feed can show the first message while the checkpoint runs. A failed or cancelled draft never becomes a saved title.
    startingInput(threadId){
      for(const record of submissions.values())if(record.state==="running"&&!record.followUp&&record.threadId===threadId){
        const {draft}=record.asked;return turnInput("native",draft.text,draftPaths(draft));
      }
      return null;
    },
    close(){closed=true;for(const expiry of expiries)clearTimeout(expiry);expiries.clear();for(const record of submissions.values())record.abort.abort()},
  };
}
