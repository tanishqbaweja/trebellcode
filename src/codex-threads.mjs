import { randomUUID } from "node:crypto";
import { askedBy } from "./approval-card.mjs";
import { answerMessage, askedQuestions } from "./asked-questions.mjs";
import { attachmentName } from "./attachment-line.mjs";
import { codexLimitReached, codexPause } from "./codex-limits.mjs";
import { codexErrorNotice, codexThreadSettings } from "./codex-messages.mjs";
import { codexReviewerFor } from "./codex-policy-adapter.mjs";
import { ensureRuntimeProject, normalizedPath } from "./codex-projects.mjs";
import { codexDenial, codexMessageQuestions, codexUnanswered, codexWindowRequest } from "./codex-requests.mjs";
import { codexItem, codexTurn, createCodexTimeline, withNotices } from "./codex-timeline.mjs";
import { guardianDeniedEvent } from "./guardian-denied-event.mjs";
import { CARRY_ON_TRIGGER, RESTART_TRIGGER } from "./restart-continuation.mjs";
import { compactThreadSnapshot } from "./thread-snapshot.mjs";
import { turnInput } from "./turn-start-params.mjs";

// The Codex threads of the new UI (docs/ui-spec/15-wire.md WIRE-CODEX-01 to WIRE-CODEX-03). Codex keeps its threads in app-servers of its own,
// one per thread that works, and speaks its own protocol. The server follows a thread for the windows: it is one more window on the Codex
// relay (src/codex-relay.mjs connect), so every rule that holds for a window's Codex messages holds for these, and it gives the windows the
// timeline every other harness's threads come in (src/codex-timeline.mjs).
//
// A thread that does not run is only read, from the catalog app-server, which starts nothing. It is followed once a turn of it runs, or to
// send to it. A followed thread left idle is let go, and its app-server stops when no other window follows it.

const IDLE_MS=10*60_000,SWEEP_MS=60_000,ANSWER_MS=60_000,START_MS=150_000,EXIT_WORDS_MS=300,GONE_MS=5000,TURNS_READ=20,PROJECT_MS=5000,REFRESH_MS=60_000,LIST_PAGES=5,LIMITS_MS=3000;
// How long Codex may wait for MCP servers that are not ready as a thread starts, and how long Trebell waits for the person's Codex settings.
const SERVERS_GRACE_MS=10_000,SETTINGS_MS=1500,MODELS_MS=10*60_000;
// How long a turn waits, each time in a row, before it goes on by itself once a model has room again.
const BUSY_WAITS_MS=[15_000,30_000,60_000,120_000];
const text=value=>String(value??"").trim();
const seconds=ms=>Math.floor(ms/1000);
const fault=(message,code=-32000,rpcData=null)=>Object.assign(new Error(message),{code,...(rpcData?{rpcData}:{})});
const unreadable=message=>fault(message,-32602);
// Codex's own ways of saying it does not know the method, for an older one that keeps no pages.
const noMethod=error=>error?.code===-32601||/method not found|unknown variant/i.test(error?.message||"");
const notLoaded=error=>/thread (?:is )?not (?:found|loaded)/i.test(error?.message||"");
// Codex stores a thread with its first message: one that never got any has nothing there to archive or delete.
const neverStored=error=>/no rollout found/i.test(error?.message||"");
const plainly=error=>text(error?.message||error).replace(/\s+/g," ");

/**
 * connect: the relay's own window; read(threadId, method, params): a request to the catalog app-server of the thread's profile;
 * runs(threadId): whether the server saw a turn of the thread start on an app-server that still lives; ended(threadId): why its app-server
 * went, in words, or null; loaded(threadId): whether it has one now; switchProfile(threadId, instanceId): the thread goes on in another
 * profile of the same Codex home; deleted(threadId): Trebell's own records of a deleted thread go; project(cwd): Trebell's project of a
 * folder; profile(): the profile Codex's threads are listed for; atHand(): whether Codex runs already; documentTexts(paths): of files the
 * person attached, {path, textPath} for each whose text was put in a file. servers: the person's MCP servers for Codex's threads, or null (what a
 * thread is handed as Codex loads it, below). state: the threads' records; notes: what Codex does not keep of a
 * turn (src/codex-turn-notes.mjs).
 * send(method, params): a frame for every window that reads Codex threads; ask({threadId, turnId, method, params, permissionMode}):
 * {answer, cancel}, one request of the person, which waits for a window that can take it. touch(threadId): what the thread feed shows of it
 * changed; turnEnded(threadId, turn): its queue may go on; cost(threadId): what the thread's turns came to, or null.
 */
export function createCodexThreads({connect,read,runs=()=>false,ended=()=>null,loaded=()=>false,switchProfile=null,deleted=()=>{},project=()=>null,profile=()=>null,atHand=()=>false,documentTexts=null,servers=null,state,notes,send,ask,touch=()=>{},turnEnded=()=>{},cost=()=>null,version="0.0.0",now=()=>Date.now(),log=()=>{},env=process.env,newId=randomUUID,idleMs=IDLE_MS,sweepMs=SWEEP_MS,busyWaitsMs=BUSY_WAITS_MS}){
  const follows=new Map(),starting=new Map(),taken=new Map(),initialize={
    clientInfo:{name:"trebell-code",title:"Trebell Code",version},
    capabilities:{experimentalApi:true,mcpServerOpenaiFormElicitation:true,extensions:{"openai/form":{},"openai/elicitation":{form:{}}}},
  };
  let closing=false;

  // ---- The thread's record
  const metaOf=threadId=>state.threadMeta(threadId)||{};
  const owns=threadId=>{const meta=metaOf(threadId);return text(meta.runtime||meta.threadSnapshot?.runtime).toLowerCase()==="codex"&&!meta.deletedAt};
  const running=threadId=>follows.get(threadId)?.timeline?.running()??null;
  function record(threadId){
    const meta=metaOf(threadId),kept=meta.threadSnapshot||{},settings=meta.codexSettings||{},follow=follows.get(threadId),usage=follow?.usage??notes.latest(threadId,"usage");
    const active=running(threadId)!==null||runs(threadId);
    return {
      id:threadId,runtime:"codex",providerSessionId:threadId,runtimeInstanceId:meta.runtimeInstanceId||null,cwd:text(meta.cwd)||text(kept.cwd)||null,
      model:settings.model||kept.model||null,name:kept.name||null,preview:kept.preview||null,createdAt:Number(kept.createdAt)||0,updatedAt:Number(kept.updatedAt)||0,
      // Codex says a thread is idle a moment after it ended the turn: whether one runs is known from the turns.
      status:active?{type:"active",activeFlags:[]}:{type:follow?.status?.type==="systemError"?"systemError":"idle"},archived:Boolean(meta.archived),section:kept.section?.id?{id:text(kept.section.id),name:kept.section.name||null}:null,
      // The mode, level and tier the thread goes on with until a turn names others.
      settings:{collaborationMode:{mode:settings.mode||"default"},effort:settings.effort||null,serviceTier:settings.serviceTier||null},
      providerMeta:{environmentId:meta.environmentId??null,runtimeInstanceId:meta.runtimeInstanceId||null,projectless:meta.projectless===true,permissionProfile:meta.permissionProfile||"supervised"},
      ...(usage?{tokenUsage:usage}:{}),turns:[],
    };
  }
  // The catalog's copy of the thread, which every list of threads reads. Only what changed is written.
  function snapshot(threadId,patch){
    const kept=metaOf(threadId).threadSnapshot||{},next=compactThreadSnapshot({...kept,id:threadId,runtime:"codex",...patch});
    if(JSON.stringify(next)!==JSON.stringify(compactThreadSnapshot(kept)))state.updateThreadMeta(threadId,{threadSnapshot:next});
  }
  // An older Codex names no section: the one kept here stays.
  const listed=(thread,kept={})=>({name:thread.name??null,preview:thread.preview??null,cwd:thread.cwd??null,model:thread.model??null,createdAt:thread.createdAt||0,updatedAt:thread.updatedAt||0,status:{type:"idle"},section:thread.section===undefined?kept.section??null:thread.section,projectId:thread.projectId??null});
  function settle(threadId,source){
    const settings=codexThreadSettings(threadId,source);if(!settings)return;
    const mode=(source.threadSettings??source).collaborationMode?.mode,kept={model:settings.model,effort:settings.effort||null,serviceTier:settings.serviceTier||null,mode:mode==="plan"?"plan":"default"};
    if(JSON.stringify(metaOf(threadId).codexSettings)===JSON.stringify(kept))return;
    state.updateThreadMeta(threadId,{codexSettings:kept});
    send("thread/settings/updated",{threadId,model:kept.model,settings:record(threadId).settings});
  }

  // ---- What the person's own Codex settings and Codex's models say
  // Codex's settings for the folder, as Codex reads them, kept for a minute. Null where Codex does not say in time: then nothing is added to
  // what it is asked.
  const settingsRead=new Map(),modelsRead=new Map();
  function remembered(reads,key,forMs,ask){
    let held=reads.get(key);if(held&&now()-held.at<=forMs)return held.answer;
    held={at:now(),answer:ask().catch(()=>null)};reads.set(key,held);
    held.answer.then(answer=>{if(answer===null&&reads.get(key)===held)reads.delete(key)});return held.answer;
  }
  function ownSettings(instanceId,cwd,{environmentId=null,ask=()=>read(null,"config/read",{includeLayers:false,...(cwd?{cwd}:{})},{instanceId})}={}){
    const answer=remembered(settingsRead,JSON.stringify([instanceId||null,environmentId||null,cwd||null]),REFRESH_MS,()=>ask().then(given=>given?.config??null));
    return Promise.race([answer,new Promise(resolve=>{setTimeout(resolve,SETTINGS_MS,null).unref?.()})]);
  }
  // Codex gives MCP servers a second before a thread's first answer is written without their tools. One that is fetched as it starts takes
  // longer. A person who set that time in Codex keeps it.
  const patience=(own,given)=>own&&own.mcp_optional_startup_grace_ms==null&&(Object.keys(own.mcp_servers||{}).length||Object.keys(given?.servers??{}).length)?{mcp_optional_startup_grace_ms:SERVERS_GRACE_MS}:{};
  // Codex is handed the person's own servers as it loads a thread (CONNECT-REACH-01), and keeps to those as long as it has the thread. handedTo: what
  // each thread was given, whose addresses end with its app-server (servers.keep).
  const handedTo=new Map(),handOut=(environmentId,own)=>servers?.give({environmentId:environmentId||null,taken:Object.keys(own?.mcp_servers||{})})??null;
  const loadedWith=(own,given)=>{const config={...patience(own,given),...given?.servers};return Object.keys(config).length?{config}:{}};
  function handOver(threadId,given){if(given){handedTo.set(threadId,given);servers.keep(threadId,given)}}
  // A thread that is due others than it was loaded with is let go first, so that the message that comes loads it with them.
  async function withServersOfNow(threadId){
    if(!servers?.has(threadId)||runs(threadId)||running(threadId)!==null)return;
    const given=handedTo.get(threadId);if(!(given&&!given.closed?given.due():servers.wanted(metaOf(threadId).environmentId||null)))return;
    follows.get(threadId)?.window.close();await servers.letGo(threadId);
  }
  // A model that takes no sound reads a recording as any other file: the message names each file it has. Codex would refuse the sound, and keep it
  // in the thread for every later message to stumble over.
  async function forEars(threadId,input,model){
    if(!input?.some(part=>part?.type==="localAudio"))return input;
    const rows=await remembered(modelsRead,metaOf(threadId).runtimeInstanceId||null,MODELS_MS,async()=>{
      const all=[];let cursor=null;
      for(let page=0;page<LIST_PAGES;page++){const answer=await read(threadId,"model/list",{limit:100,includeHidden:true,...(cursor?{cursor}:{})});all.push(...(answer?.data||[]));cursor=answer?.nextCursor||null;if(!cursor)break}
      return all;
    });
    return rows?.find(row=>text(row?.id||row?.model)===text(model))?.inputModalities?.includes("audio")?input:input.filter(part=>part?.type!=="localAudio");
  }
  // Codex reads a thread from its archive but neither goes on with one nor copies it. One another of its apps put there comes out first; one
  // archived here stays until the person brings it back.
  async function outOfArchive(threadId,work){
    try{return await work()}
    catch(error){
      if(!/\bis archived\b/i.test(error?.message||"")||metaOf(threadId).archived)throw error;
      await read(threadId,"thread/unarchive",{threadId}).catch(()=>{throw error});return work();
    }
  }

  // ---- A window of the server's own on the thread's app-server
  function open(){
    // held: messages wait here while something they build on is still read. Null: each applies as it comes.
    const follow={threadId:null,timeline:null,held:[],calls:new Map(),asks:new Map(),resolved:new Set(),usedAt:now(),busy:0,status:null,usage:null,begun:new Set(),waiters:new Set(),closed:false,ready:null,wait:null,tries:0};
    follow.window=connect({initialize,onMessage:message=>receive(follow,message),onClose:()=>closed(follow)});
    return follow;
  }
  function call(follow,method,params={},{timeoutMs=ANSWER_MS}={}){
    if(follow.closed)return Promise.reject(fault("Codex stopped before it could answer. Try again."));
    // Two connections must never share an id: a new thread's app-server is named by the id of the request that starts it.
    const id="trebell-"+newId();
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{follow.calls.delete(id);reject(fault(`Codex did not answer in ${Math.round(timeoutMs/1000)} s (${method}).`))},timeoutMs);timer.unref?.();
      follow.calls.set(id,{resolve,reject,timer});follow.window.send({id,method,params});
    });
  }
  async function using(follow,work){follow.busy++;try{return await work()}finally{follow.busy--;follow.usedAt=now()}}

  function receive(follow,message){
    if(message.id!=null&&!message.method){
      const waiting=follow.calls.get(message.id);if(!waiting)return;
      follow.calls.delete(message.id);clearTimeout(waiting.timer);
      if(message.error)waiting.reject(fault(message.error.message||"Codex refused the request.",Number(message.error.code)||-32000));else waiting.resolve(message.result);
      return;
    }
    const about=message.params?.threadId??message.params?.conversationId;
    // An app-server runs its threads' sub-agents too, and Trebell tells every window of every thread.
    if(follow.threadId!==null&&about!=null&&String(about)!==follow.threadId){
      // What a sub-agent of this thread asks is asked here, by its name: its own thread has no window (REQUEST-ASKER-01).
      if(message.id!=null&&spawnedBy(String(about),follow.threadId)){
        const {agentNickname:name,agentRole:role}=metaOf(String(about));
        return void answer(follow,message,askedBy({name,about:role})).catch(error=>log("A Codex request could not be answered: "+plainly(error)));
      }
      if(message.method==="serverRequest/resolved"&&spawnedBy(String(about),follow.threadId))return withdraw(follow,message.params?.requestId);
      if(message.id!=null)follow.window.send({id:message.id,error:{code:-32601,message:`Unsupported Trebell client request: ${message.method}`}});
      return;
    }
    if(message.id!=null)return void answer(follow,message).catch(error=>log("A Codex request could not be answered: "+plainly(error)));
    if(message.method==="serverRequest/resolved")return withdraw(follow,message.params?.requestId);
    if(follow.held){follow.held.push(message);return}
    apply(follow,message);
  }
  // Whether a thread is a sub-agent's that this thread, or one it spawned, started.
  function spawnedBy(threadId,parent){
    let id=metaOf(threadId).parentThreadId;for(let depth=0;id&&depth<8;depth++){if(String(id)===parent)return true;id=metaOf(String(id)).parentThreadId}
    return false;
  }
  function release(follow){
    while(follow.held?.length){const message=follow.held.shift();if(apply(follow,message,true)===false)return}
    follow.held=null;
  }
  // Applies one notification. Answers false when it has to wait for a page first: it goes back in front of the ones held behind it.
  function apply(follow,message,held=false){
    const {method,params={}}=message,{threadId,timeline}=follow;
    if(method==="turn/completed"&&params.turn?.id&&params.turn.id===timeline.running()&&!timeline.whole()){
      follow.held=[message,...(held?follow.held:[])];
      // The turn was joined on its way, so its end is told with the steps from before too.
      newestTurn(follow,2).then(turns=>timeline.fill(turns.find(turn=>turn.id===params.turn.id)?.items||[]),()=>timeline.fill([])).finally(()=>{if(!follow.closed)release(follow)});
      return false;
    }
    if(method==="turn/completed"&&params.turn?.id&&params.turn.id===timeline.running()&&params.turn.status==="failed"){
      const {turn}=params,pause=codexPause(turn.error);
      // Which allowance is used up is Codex's to say, and the turn's end says it.
      if(pause==="plan"&&turn.error.limit===undefined){
        const told=limit=>{turn.error={...turn.error,limit}};follow.held=[message,...(held?follow.held:[])];
        call(follow,"account/rateLimits/read",{excludeResetCreditDetails:true},{timeoutMs:LIMITS_MS}).then(answer=>told(codexLimitReached(answer,{now:now()})),()=>told(null)).finally(()=>{if(!follow.closed)release(follow)});
        return false;
      }
      if((pause==="busy"||pause==="rate")&&waitToGoOn(follow,turn))return;
    }
    switch(method){
      case "turn/started":waitsNoMore(follow);follow.begun.add(String(params.turn?.id));leaveRefused(follow);break;
      case "item/autoApprovalReview/completed":if(params.review?.status==="denied")void refused(follow,params).catch(error=>log("A refused Codex step could not be allowed: "+plainly(error)));break;
      case "item/completed":{const questions=codexMessageQuestions(params.item);if(questions.length)queueMicrotask(()=>void askOpen(follow,{turnId:params.turnId,itemId:params.item.id,questions}).catch(error=>log("A Codex question could not be asked: "+plainly(error))));break}
      case "thread/status/changed":follow.status=params.status;break;
      case "thread/name/updated":snapshot(threadId,{name:params.threadName??params.name??null});send("thread/name/updated",{threadId,name:params.threadName??params.name??null});touch(threadId);return;
      case "thread/settings/updated":settle(threadId,params);return;
      case "thread/section/changed":void sectioned(threadId,params.sectionId).catch(()=>{});return;
      case "thread/reverted":send("thread/reverted",{threadId});return;
      case "thread/archived":follow.archived=true;follow.usedAt=0;touch(threadId);return;
      case "thread/closed":case "thread/deleted":follow.usedAt=0;touch(threadId);return;
    }
    emit(follow,timeline.take(message));
    for(const wake of [...follow.waiters])wake();
  }
  function emit(follow,frames){
    const {threadId}=follow;
    for(const {method,params} of frames){
      const turnId=params.turnId??params.turn?.id;
      // What Codex will not say of this turn later is kept before a window hears it.
      if(method==="turn/started"){notes.keep(threadId,turnId,{model:params.turn.model,modelLabel:params.turn.modelLabel??null,permissionProfile:params.turn.permissionProfile});snapshot(threadId,{updatedAt:seconds(now())})}
      else if(method==="trebell/turn/plan")notes.keep(threadId,turnId,{plan:params.plan});
      // The turn's record had this usage before Codex's word came here, so what the thread came to holds it (S3-79).
      else if(method==="thread/tokenUsage/updated"){follow.usage=params.tokenUsage;const came=cost(threadId);if(came)params.cost=came}
      else if(method==="item/completed"&&params.item.type==="notice")notes.keep(threadId,turnId,{notices:[...(notes.get(threadId,turnId)?.notices||[]).filter(notice=>notice.id!==params.item.id),{...params.item,after:follow.timeline.before(params.item.id)}].slice(-20)});
      // A message Codex never read is nowhere in its own thread.
      else if(method==="item/notSent")notes.keep(threadId,turnId,{unread:[...(notes.get(threadId,turnId)?.unread||[]).filter(item=>item.id!==params.itemId),{...follow.timeline.itemOf(params.itemId),after:follow.timeline.before(params.itemId)}]});
      else if(method==="item/completed"&&params.item.type==="userMessage"&&params.item.clientId)keepTaken(params.item.clientId,threadId,turnId);
      else if(method==="turn/completed"){notes.keep(threadId,turnId,{model:params.turn.model,modelLabel:params.turn.modelLabel??null,...(params.turn.retries?{retries:params.turn.retries}:{}),...(params.turn.wentOn?{wentOn:true}:{}),...(params.turn.status==="cancelled"?{cancelled:true}:{}),...(params.turn.error?.limit?{limit:params.turn.error.limit}:{}),...(params.turn.status==="cancelled"&&params.turn.error?{stoppedBy:params.turn.error}:{}),...(follow.usage?{usage:follow.usage}:{})});snapshot(threadId,{updatedAt:seconds(now())})}
      send(method,params);
      if(method==="turn/started"||method==="turn/completed"||method==="trebell/turn/phase")touch(threadId);
      if(method==="turn/completed"){follow.usedAt=now();if(params.turn.status==="completed"&&!params.turn.wentOn)follow.tries=0;if(!params.turn.wentOn)turnEnded(threadId,params.turn)}
    }
  }
  // ---- A model with no room
  // The turn waits and then goes on, as Continue would have it, a few times in a row. One that got some work done starts the count afresh.
  function waitToGoOn(follow,turn){
    const {timeline}=follow;if(timeline.worked())follow.tries=0;
    const waitMs=busyWaitsMs[follow.tries];if(waitMs===undefined||closing){follow.tries=0;return false}
    const retryAtMs=now()+waitMs,why=codexErrorNotice({error:turn.error}).message.replace(/[.\s]+$/,"");follow.tries++;
    emit(follow,timeline.hold(turn,{message:`${why}. Codex goes on by itself, try ${follow.tries} of ${busyWaitsMs.length}.`,retryAtMs}));
    follow.wait=setTimeout(()=>void goOn(follow),waitMs);follow.wait.unref?.();return true;
  }
  const waitsNoMore=follow=>{const waited=follow.wait!==null;clearTimeout(follow.wait);follow.wait=null;return waited};
  // picked: another model the person chose meanwhile. The turn that waits ends as the next one starts (codex-timeline.mjs).
  async function goOn(follow,picked={}){
    if(!waitsNoMore(follow)||follow.closed)return;
    const {model,modelLabel,permissionProfile}=follow.timeline.held();
    try{await startTurn(follow.threadId,{input:[],turnTrigger:CARRY_ON_TRIGGER,permissionProfile,modelLabel,...(model?{model}:{}),...picked})}
    catch(error){log("A Codex turn could not go on by itself: "+plainly(error));if(!follow.closed)emit(follow,follow.timeline.letGo("failed"))}
  }

  const keepTaken=(clientId,threadId,turnId)=>{taken.delete(clientId);taken.set(clientId,{threadId,turnId});if(taken.size>500)taken.delete(taken.keys().next().value)};

  function closed(follow){
    if(follow.closed)return;
    follow.closed=true;waitsNoMore(follow);for(const {reject,timer} of follow.calls.values()){clearTimeout(timer);reject(fault("Codex stopped before it could answer. Try again."))}
    follow.calls.clear();for(const {cancel} of follow.asks.values())cancel();follow.asks.clear();
    if(follow.threadId!==null&&follows.get(follow.threadId)===follow)follows.delete(follow.threadId);
    follow.held=null;
    if(follow.timeline&&!closing&&follow.timeline.running()!==null){
      // What the app-server said of its own end can come a moment after its connection closed.
      setTimeout(()=>{
        if(closing)return;
        emit(follow,follow.timeline.cutOff(ended(follow.threadId)||"Codex stopped while this turn ran. Send a message to go on."));
        send("thread/status/changed",{threadId:follow.threadId,status:{type:"idle"}});touch(follow.threadId);
      },EXIT_WORDS_MS);
    }else if(follow.threadId!==null)touch(follow.threadId);
    for(const wake of [...follow.waiters])wake();
  }
  const begin=(follow,threadId)=>{follow.threadId=threadId;follow.timeline=createCodexTimeline({threadId,now,env,typed:()=>metaOf(threadId).goal?.objective||null});follows.set(threadId,follow)};
  const newestTurn=async(follow,limit=1)=>(await call(follow,"thread/turns/list",{threadId:follow.threadId,limit,sortDirection:"desc",itemsView:"full"}))?.data||[];

  /** The thread's follow, made when there is none: the thread loads on an app-server of its own, unless it has one already. */
  async function follow(threadId,options={}){
    // One that is being stopped goes first. Its process can take a moment longer to go than its connection, and refuses the next one.
    const ending=follows.get(threadId);if(ending?.ending)await until(ending,()=>false,GONE_MS);
    try{return await load(threadId,options)}
    catch(error){
      if(closing||error?.code!=null&&error.code!==-32000||!/ECONNREFUSED|ECONNRESET|stopped before it could answer|disconnected/i.test(error?.message||""))throw error;
      await new Promise(resolve=>{setTimeout(resolve,EXIT_WORDS_MS).unref?.()});return load(threadId,options);
    }
  }
  async function load(threadId,{onStartup=null}={}){
    if(closing)throw fault("Trebell is shutting down.");
    const held=follows.get(threadId);
    if(held&&!held.closed){
      held.usedAt=now();await held.ready;
      // Its app-server was let go as its last turn ended, for one with another key, and is about to stop: the thread loads on the next one.
      if(held.closed||held.timeline.running()!==null||loaded(threadId))return held;
      held.window.close();
    }
    onStartup?.(runs(threadId)?"resume":"launch");
    const made=open();begin(made,threadId);
    made.ready=(async()=>{
      const {cwd,runtimeInstanceId,environmentId}=metaOf(threadId),own=environmentId?null:await ownSettings(runtimeInstanceId,cwd);
      // One that Codex has already, from the classic UI, keeps to what it was loaded with.
      const given=servers?.has(threadId)?null:handOut(environmentId,own);
      const resumed=await outOfArchive(threadId,()=>call(made,"thread/resume",{threadId,...(cwd?{cwd}:{}),excludeTurns:true,...loadedWith(own,given)},{timeoutMs:START_MS})).catch(error=>{given?.close();throw error});
      handOver(threadId,given);
      settle(threadId,resumed||{});made.status=resumed?.thread?.status||null;
      if(resumed?.thread)snapshot(threadId,listed(resumed.thread,metaOf(threadId).threadSnapshot));
      if(resumed?.thread?.status?.type==="active"){
        // Codex names neither the turn that runs nor its open steps: both come from its newest page.
        const [turn]=await newestTurn(made).catch(()=>[]);
        if(turn?.status==="inProgress"){
          // A step whose start came while the page was read is told from its start.
          const begun=new Set(made.held.filter(message=>message.method==="item/started").map(message=>message.params?.item?.id));
          made.begun.add(String(turn.id));made.timeline.join({...turn,items:(turn.items||[]).filter(item=>!begun.has(item?.id))},{model:resumed.model||null,permissionProfile:metaOf(threadId).permissionProfile||null});
        }
      }
      release(made);
      if(resumed?.thread&&!resumed.thread.projectId)void filed(made).catch(()=>{});
    })();
    try{await made.ready}catch(error){made.window.close();throw error}
    touch(threadId);return made;
  }

  // ---- What the windows read
  // Trebell's own notes go back into a turn Codex gives: what it ran with, its plan, and its notices where they came.
  function shown(threadId,turn){
    const live=follows.get(threadId)?.timeline;if(live?.running()===String(turn?.id))return live.live();
    const note=notes.get(threadId,turn?.id)||{},wire=codexTurn(turn,{typed:()=>metaOf(threadId).goal?.objective||null,extra:{model:note.model??null,...(note.modelLabel?{modelLabel:note.modelLabel}:{}),permissionProfile:note.permissionProfile??null,...(note.plan?{plan:note.plan}:{}),...(note.retries?{retries:note.retries}:{})}});
    // Codex left a turn open that nothing runs any more (its app-server went, or another program ran it): it reads stopped.
    if(wire.status==="inProgress"&&!runs(threadId))wire.status="cancelled";
    // Nor does it keep what stopped a turn when the person did not: a hook, or its app-server's end.
    if(wire.status==="cancelled"&&!wire.error&&note.stoppedBy)wire.error=note.stoppedBy;
    // A restart of Trebell cut this one off, and it was not carried on: the record says why.
    const cut=metaOf(threadId).restartRecovery;if(wire.status==="cancelled"&&!wire.error&&cut?.turnId===wire.id&&cut.message)wire.error={message:text(cut.message)};
    // The failure of a turn that went on by itself was a wait, also when the person stopped that wait. A used-up allowance keeps what was
    // known of it.
    if(note.wentOn)Object.assign(wire,{status:"completed",error:null,wentOn:true});
    else if(note.cancelled&&wire.status==="failed")Object.assign(wire,{status:"cancelled",error:null});
    else if(wire.error?.usageLimit&&note.limit)wire.error={...wire.error,limit:note.limit};
    // A question that no card asks any more was not answered: its app-server went, or Trebell started again.
    const kept=(note.notices||[]).map(item=>item.type==="question"&&item.state==="waiting"&&!questions.has(item.id)?{...item,state:"unanswered"}:item);
    return {...wire,items:withNotices(wire.items,[...kept,...(note.unread||[])])};
  }
  const via=(threadId,method,params)=>{const live=follows.get(threadId);return live&&!live.closed?live.ready.then(()=>call(live,method,params)):read(threadId,method,params)};
  async function turns(threadId,{limit=TURNS_READ,cursor=null,sortDirection="desc",itemsView="full"}={}){
    if(String(cursor??"").startsWith("whole:")||!cursor&&wholeOnly.has(threadId))return wholeTurns(threadId,{limit,cursor,sortDirection});
    let page;
    try{page=await via(threadId,"thread/turns/list",{threadId,limit,sortDirection,itemsView,...(cursor?{cursor}:{})})}
    catch(error){if(cursor||!noMethod(error))throw error;wholeOnly.add(threadId);return wholeTurns(threadId,{limit,cursor:null,sortDirection})}
    return {data:(page?.data||[]).map(turn=>shown(threadId,turn)),nextCursor:page?.nextCursor||null,...(page?.backwardsCursor?{backwardsCursor:page.backwardsCursor}:{})};
  }
  // A Codex from before pages gives a thread whole. Its turns are paged here.
  const wholeOnly=new Set();
  async function wholeTurns(threadId,{limit,cursor,sortDirection}){
    const {thread}=await via(threadId,"thread/read",{threadId,includeTurns:true}),all=[...(thread?.turns||[])];if(sortDirection!=="asc")all.reverse();
    const from=cursor?Number(String(cursor).slice(6))||0:0,data=all.slice(from,from+limit);
    return {data:data.map(turn=>shown(threadId,turn)),nextCursor:from+data.length<all.length?`whole:${from+data.length}`:null};
  }
  /** trebell/thread/view: the thread as a window opens it. Reading one that does not run starts nothing. */
  async function view(threadId){
    if(runs(threadId)&&!follows.has(threadId))await follow(threadId).catch(error=>log("A running Codex thread could not be followed: "+plainly(error)));
    else await follows.get(threadId)?.ready?.catch(()=>{});
    // The person works with Codex: what its other apps did shows in the list too.
    refreshSoon(metaOf(threadId).runtimeInstanceId||profile());
    const live=follows.get(threadId)?.timeline?.live(),came=cost(threadId);return {thread:{...record(threadId),historyMode:"paginated",...(came?{cost:came}:{})},...(live?{liveTurn:live}:{})};
  }
  async function item(threadId,turnId,itemId){
    const live=follows.get(threadId)?.timeline?.read(turnId,itemId);if(live)return live;
    const missing=fault(`This thread has no item ${itemId}.`,-32602,{reason:"no-item"});
    const page=await via(threadId,"thread/items/read",{threadId,turnId,itemIds:[itemId]}).catch(()=>{throw missing}),found=page?.data?.find(entry=>entry?.item?.id===itemId)?.item;
    if(!found)throw missing;
    return {item:codexItem(found,{phase:"final"}),open:false,turnStatus:"completed"};
  }

  // ---- Codex's requests of the person
  // The questions whose cards wait, by the item that keeps each.
  const questions=new Map();
  // What Codex asks stays in its turn with the person's answer (REQUEST-KEPT-01). Codex keeps neither, so Trebell's notes of the turn do.
  function keepAsked(follow,{turnId,itemId},asks){
    const {threadId,timeline}=follow,id=`question-${text(itemId)||randomUUID()}`;if(questions.has(id))return null;
    const put=answers=>{
      const item={type:"question",id,...askedQuestions(asks,answers)},live=timeline.running()===text(turnId),frames=live?timeline.keep(item):[{method:"item/completed",params:{threadId,turnId,item,completedAtMs:now()}}];
      const held=notes.get(threadId,turnId)?.notices||[],old=held.find(notice=>notice.id===id),entry={...item,after:old?old.after:live?timeline.before(id):null};
      notes.keep(threadId,turnId,{notices:old?held.map(notice=>notice===old?entry:notice):[...held,entry].slice(-20)});
      emit(follow,frames);
    };
    questions.set(id,threadId);put();
    return {id,settle:answers=>{if(questions.delete(id))put(answers??null)}};
  }
  // A question Codex goes on working beside (REQUEST-OPEN-01): of a message it sent on its way, or a request it says does not hold the turn.
  // Its card waits beside the turn and outlives it. The answer goes back on the request for as long as Codex waits for it there (reply),
  // else as the person's words: into the turn that runs, or as the thread's next message.
  const openCards=new Map();
  async function askOpen(follow,{turnId,itemId,questions:asks,reply=()=>false}){
    const {threadId}=follow,kept=keepAsked(follow,{turnId,itemId},asks);if(!kept)return;
    const asked=ask({threadId,turnId:turnId??null,method:"item/tool/requestUserInput",params:{threadId,itemId:kept.id,trebellOptional:true,questions:asks},permissionMode:metaOf(threadId).permissionProfile||"supervised"});
    openCards.set(kept.id,{threadId,asked});
    const given=await asked.answer.catch(()=>null);openCards.delete(kept.id);kept.settle(given?.answers);
    const words=answerMessage(asks,given?.answers);
    if(!reply(given?.answers?given:{answers:{}})&&words)await asked.say(words);
  }
  const leaveOpen=threadId=>{for(const card of openCards.values())if(card.threadId===threadId)card.asked.cancel()};
  // asker: the line that names the sub-agent a request comes from. Its turn and its steps are its own thread's, not this one's.
  async function answer(follow,message,asker=""){
    const {id,method,params}=message,key=JSON.stringify(id),reply=result=>{if(!follow.closed)follow.window.send({id,...result})};
    // The relay looks at a request before it passes it on, so its withdrawal can come first.
    if(follow.resolved.delete(key))return;
    const request=codexWindowRequest({method,params}),turnId=asker?follow.timeline?.running()??null:params?.turnId??null;
    // A refusal's words would go to this thread's agent, not to the sub-agent that asked, and a Stop would end more than its step.
    if(request&&asker)request.params={...request.params,trebellRefusal:undefined,turnId,...(request.method==="item/tool/requestApproval"?{reason:[asker,request.params.reason].filter(Boolean).join("\n")}:{trebellAsker:asker})};
    if(!request&&method!=="item/tool/call")return reply({error:{code:-32601,message:`Unsupported Trebell client request: ${method}`}});
    const asks=request?.method==="item/tool/requestUserInput"?request.params.questions:null;
    // A secret is only ever an answer to its request, never a message, so that question goes when Codex stops waiting for it.
    if(asks&&request.params.trebellOptional&&!asks.some(question=>question.secret))return askOpen(follow,{turnId,itemId:params.itemId,questions:asks,reply:given=>{
      if(follow.closed||follow.resolved.delete(key))return false;
      reply({result:request.answer(given)});return true;
    }});
    const kept=asks&&turnId?keepAsked(follow,{turnId,itemId:params.itemId},asks):null;
    const asked=ask({threadId:follow.threadId,turnId,method:request?.method??method,params:{...(request?.params??params),...(kept?{itemId:kept.id}:{})},permissionMode:metaOf(follow.threadId).permissionProfile||"supervised"});
    follow.asks.set(key,asked);
    // The step a card is about says that it waits, as every harness's does (CONV-LIVE-02).
    const step={itemId:params?.itemId??params?.callId??null,server:params?.serverName??null},waits=on=>{if(request?.method==="item/tool/requestApproval"&&!asker)emit(follow,follow.timeline.awaits(step,on))};
    asked.over=()=>{waits(false);kept?.settle(null)};waits(true);
    let result;
    try{
      const given=await asked.answer;if(!follow.asks.has(key))return kept?.settle(null);
      kept?.settle(given?.answers);
      if(!request)result=given;
      else result=request.answer(given,request.verify&&given?.decision==="accept"?await call(follow,"userVerification/verify",request.verify,{timeoutMs:5*60_000}).then(verified=>verified?.proof):undefined);
    }catch(error){
      kept?.settle(null);if(!follow.asks.has(key))return;
      result=request?codexUnanswered({method,params}):{contentItems:[{type:"inputText",text:plainly(error)||"The window could not run this tool."}],success:false};
    }
    follow.asks.delete(key);waits(false);reply({result});
  }
  // A step Codex's own reviewer refused can be allowed until the next turn begins. Codex waits for no answer, so none keeps its app-server.
  const REFUSED="refused ";
  async function refused(follow,review){
    const key=REFUSED+text(review.reviewId);if(follow.asks.has(key))return;
    const asked=ask({threadId:follow.threadId,turnId:review.turnId??null,method:"item/tool/requestApproval",params:codexDenial(review),permissionMode:metaOf(follow.threadId).permissionProfile||"supervised"});
    follow.asks.set(key,asked);const given=await asked.answer.catch(()=>null);
    if(!follow.asks.delete(key)||given?.decision!=="accept")return;
    await using(follow,()=>call(follow,"thread/approveGuardianDeniedAction",{threadId:follow.threadId,event:guardianDeniedEvent(review)}));
  }
  const leaveRefused=follow=>{for(const [key,asked] of [...follow.asks])if(key.startsWith(REFUSED)){follow.asks.delete(key);asked.cancel()}};
  function withdraw(follow,requestId){
    const key=JSON.stringify(requestId),asked=follow.asks.get(key);
    if(!asked){follow.resolved.add(key);if(follow.resolved.size>200)follow.resolved.delete(follow.resolved.values().next().value);return}
    follow.asks.delete(key);asked.over?.();asked.cancel();
  }

  // ---- What the windows send
  // Resolves once test() holds, or false after ms.
  const until=(follow,test,ms)=>new Promise(resolve=>{
    let timer=null;const check=()=>{if(!test()&&!follow.closed)return;follow.waiters.delete(check);clearTimeout(timer);resolve(!follow.closed)};
    timer=setTimeout(()=>{follow.waiters.delete(check);resolve(false)},ms);timer.unref?.();follow.waiters.add(check);check();
  });
  /** thread/start: a new thread on an app-server of its own, in the profile asked for. */
  async function startThread({runtimeInstanceId=null,environmentId=null,permissionProfile="supervised",projectless=false,...params},{onStartup=null}={}){
    if(closing)throw fault("Trebell is shutting down.");
    onStartup?.("launch");
    const [place,own]=await Promise.all([projectless||environmentId?null:projectOf(runtimeInstanceId,params.cwd),environmentId?null:ownSettings(runtimeInstanceId,params.cwd)]);
    const made=open(),given=handOut(environmentId,own);made.ready=Promise.resolve();
    try{
      const started=await using(made,()=>call(made,"thread/start",{...params,...loadedWith(own,given),...(place?.id?{projectId:place.id}:{}),_trebellInstanceId:runtimeInstanceId,_trebellEnvironmentId:environmentId,_trebellPermissionMode:permissionProfile},{timeoutMs:START_MS})),thread=started?.thread;
      if(!thread?.id)throw fault("Codex started no thread.");
      const threadId=String(thread.id);begin(made,threadId);handOver(threadId,given);
      state.updateThreadMeta(threadId,{projectless:projectless===true,permissionProfile,threadSnapshot:compactThreadSnapshot({...listed(thread),id:threadId,runtime:"codex",createdAt:thread.createdAt||seconds(now()),updatedAt:thread.updatedAt||seconds(now())})});
      settle(threadId,started);release(made);if(place?.fault)unfiled(made,place.fault);touch(threadId);
      return {thread:record(threadId)};
    }catch(error){given?.close();made.window.close();throw error}
  }
  /** turn/start. Codex answers with the turn's id, at times before it begins it. modelLabel: the model's name, for the turn's line. */
  async function startTurn(threadId,{permissionProfile=null,modelLabel=null,...params},{clientId=null,onStartup=null,onSend=null,checkSelection=null}={}){
    if(starting.has(threadId))throw fault("Codex already has a message of this thread on its way.");
    // A Stop does not wait for Codex to start. Once the message has gone, the turn it starts is stopped instead (interrupt).
    const sending={stopped:false},stopped=new Promise((_,reject)=>{sending.interrupt=()=>{sending.stopped=true;reject(fault("Stop was pressed before the turn started."))}});stopped.catch(()=>{});
    starting.set(threadId,sending);onSend?.(sending);touch(threadId);
    try{
      await Promise.race([withServersOfNow(threadId),stopped]);
      let made=await Promise.race([follow(threadId,{onStartup}),stopped]);checkSelection?.();
      // Codex takes a turn/start in a running turn as a message into it. A resume can start what waits in Codex's own queue.
      if(made.timeline.running()!==null&&!made.timeline.held())throw fault("Codex is already at work in this thread. Queue the message, or send it into the running turn.");
      const level=permissionProfile||metaOf(threadId).permissionProfile||"supervised",typed=(params.input||[]).find(part=>part?.type==="text")?.text;
      if(params.input?.length)made.tries=0;
      // Some models show no thinking unless they are asked for a summary of it. A person who set that in Codex keeps it.
      const {cwd,runtimeInstanceId,environmentId,codexSettings}=metaOf(threadId),own=await ownSettings(runtimeInstanceId,cwd,{environmentId,ask:()=>call(made,"config/read",{includeLayers:false,...(cwd?{cwd}:{})})});
      if(own&&own.model_reasoning_summary==null)params.summary??="auto";
      if(params.input)params.input=await forEars(threadId,params.input,params.model||codexSettings?.model);
      // The servers the message goes without stand first in the turn it begins, each once for its reason.
      const gone=handedTo.has(threadId)?servers.goesWithout(threadId,handedTo.get(threadId).without):[];
      const go=target=>{for(const {title,without} of gone)emit(target,target.timeline.notice(`without-${now()}-${without.id}`,title,"warning",without));target.timeline.expect({model:params.model||metaOf(threadId).codexSettings?.model||null,modelLabel:text(modelLabel)||null,permissionProfile:level,message:Boolean(params.input?.length)});
        // A turn Codex starts by itself later takes nothing of one it refused.
        return call(target,"turn/start",{threadId,...params,...(clientId?{clientUserMessageId:clientId}:{}),_trebellPermissionMode:level},{timeoutMs:START_MS}).catch(error=>{target.timeline.expect({});throw error})};
      const kept=metaOf(threadId).threadSnapshot||{};if(!kept.name&&!kept.preview&&typed)snapshot(threadId,{preview:codexItem({type:"userMessage",id:"draft",content:[{type:"text",text:typed}]}).content[0]?.text||null});
      const answered=await using(made,()=>go(made)).catch(async error=>{
        // Another window let the thread go in between, and its app-server with it.
        if(!notLoaded(error))throw error;
        made.window.close();made=await follow(threadId,{onStartup});return using(made,()=>go(made));
      });
      const turnId=text(answered?.turn?.id);if(!turnId)throw fault("Codex started no turn.");
      if(clientId)keepTaken(clientId,threadId,turnId);
      return {turn:{id:turnId,status:"inProgress"}};
    }finally{starting.delete(threadId);touch(threadId)}
  }
  /** trebell/turn/continue: Codex goes on in a turn of its own, which no message starts (WIRE-CONTINUE-01). */
  async function carryOn(threadId,turnId){
    const made=await follow(threadId),[last]=await using(made,()=>newestTurn(made));
    if(text(last?.id)!==turnId)throw unreadable("This is not the thread's last turn, so it cannot go on.");
    if(!["interrupted","failed"].includes(last.status)&&!(last.status==="inProgress"&&made.timeline.running()===null))throw unreadable("Only a turn that was stopped or failed can go on.");
    return startTurn(threadId,{input:[],turnTrigger:CARRY_ON_TRIGGER});
  }
  /** A turn that a restart of Trebell cut off goes on, in a turn of Codex's own, unless it had ended after all (ended). */
  async function afterRestart(threadId,turnId){
    const made=await follow(threadId),turn=(await using(made,()=>newestTurn(made,TURNS_READ))).find(entry=>text(entry?.id)===turnId);
    if(!turn)throw fault("Codex no longer has the turn that the restart cut off.");
    if(turn.status!=="inProgress")return {ended:true};
    await startTurn(threadId,{input:[],turnTrigger:RESTART_TRIGGER});return {ended:false};
  }
  // A message from the queue comes as the queue keeps every harness's: its files apart from its text. Codex opens a file its text names.
  async function queuedInput(input){
    const parts=Array.isArray(input)?input:[],files=parts.filter(part=>part?.path),words=parts.filter(part=>part?.type==="text").map(part=>String(part.text??"")).join("\n");
    if(!files.length||files.every(part=>words.includes(String(part.path))))return parts;
    // A document's line names the file its text was put in, as it does in a message that starts a turn.
    const names=new Map(files.map(part=>[String(part.path),part.name])),texts=new Map(((await documentTexts?.(files.map(part=>String(part.path))).catch(()=>null))||[]).filter(file=>file?.textPath).map(file=>[String(file.path),String(file.textPath)]));
    return turnInput("codex",words,files.map(part=>part.path),{displayName:path=>attachmentName(names.get(path)||path),textPath:path=>texts.get(String(path))??null});
  }
  async function steer(threadId,{input,expectedTurnId,permissionProfile=null},{clientId=null}={}){
    const made=await follow(threadId),turnId=text(expectedTurnId)||made.timeline.running();
    // A message into a turn that waits for a model ends the wait: it goes on with that message (src/turn-submit.mjs goesNext).
    if(made.timeline.held()?.id===turnId&&waitsNoMore(made))emit(made,made.timeline.letGo("wentOn"));
    if(!turnId||made.timeline.running()!==turnId)throw fault("Codex has no such turn running.",-32602);
    // The level the message goes with holds at once for who answers what the turn still asks. How much Codex asks by itself changes only
    // with its next turn.
    if(permissionProfile&&permissionProfile!==metaOf(threadId).permissionProfile){
      state.updateThreadMeta(threadId,{permissionProfile});
      await using(made,()=>call(made,"turn/settings/update",{threadId,turnId,approvalsReviewer:codexReviewerFor(permissionProfile)})).catch(error=>log("Codex kept the reviewer of its running turn: "+plainly(error)));
    }
    const given=await forEars(threadId,await queuedInput(input),metaOf(threadId).codexSettings?.model),steered=await using(made,()=>call(made,"turn/steer",{threadId,expectedTurnId:turnId,input:given,...(clientId?{clientUserMessageId:clientId}:{})}));
    if(clientId){keepTaken(clientId,threadId,turnId);emit(made,made.timeline.sentIn({clientId,input:given}))}
    return {turnId:text(steered?.turnId)||turnId};
  }
  /** turn/interrupt: answered once Codex has stopped the turn, or as unanswered when it does not say so in time. */
  async function interrupt(threadId,turnId,{waitMs=15_000}={}){
    const made=await follow(threadId);
    if(made.timeline.held()?.id===turnId){
      // Nothing of a turn that waits runs in Codex. One that is about to go on is stopped as the turn it goes on in.
      if(waitsNoMore(made)){made.tries=0;emit(made,made.timeline.letGo("stopped"));return {ok:true}}
      await until(made,()=>made.timeline.running()!==turnId,waitMs);
      const next=made.timeline.running();return next!==null&&next!==turnId?interrupt(threadId,next,{waitMs}):{ok:true};
    }
    return using(made,async()=>{
      // Codex can stop a turn only once it has begun it.
      if(!made.begun.has(turnId))await until(made,()=>made.begun.has(turnId),waitMs);
      if(made.timeline.running()!==turnId)return {ok:true};
      emit(made,made.timeline.stop("stopping"));
      // A goal starts its next turn as this one ends.
      const {goal}=metaOf(threadId);if(goal?.native&&goal.status==="active")await call(made,"thread/goal/set",{threadId,status:"paused"}).catch(error=>log("A Codex goal could not be paused for a Stop: "+plainly(error)));
      const answered=await call(made,"turn/interrupt",{threadId,turnId},{timeoutMs:10*60_000});
      if(answered?.unanswered!==true||made.timeline.running()!==turnId)return {ok:true};
      emit(made,made.timeline.stop("stop-unanswered"));return {ok:true,unanswered:true};
    });
  }
  async function forceStop(threadId,turnId){
    const made=follows.get(threadId);if(!made||made.timeline.running()!==turnId)return {ok:true,ended:false};
    // The relay ends the turn for every window, this one too, before the app-server goes. The next message must not reach the one that goes.
    const stopped=await using(made,()=>call(made,"turn/forceStop",{threadId,turnId}));
    if(stopped?.ended)made.ending=true;return stopped;
  }
  /** thread/compact/start: Codex compacts in a turn of its own, which the answer names. */
  async function compact(threadId){
    const made=await follow(threadId);if(made.timeline.running()!==null)throw fault("Codex is at work in this thread. Compact it once the turn has ended.");
    return using(made,async()=>{
      // A short one can be over before Codex's answer is read.
      const known=new Set(made.begun),fresh=()=>[...made.begun].find(id=>!known.has(id))??null;
      await call(made,"thread/compact/start",{threadId});await until(made,()=>fresh()!==null,20_000);
      const turnId=fresh();return {ok:true,...(turnId?{turn:{id:turnId,status:"inProgress"}}:{})};
    });
  }

  /**
   * thread/settings/update: what the thread goes on with. One that rests keeps it here, and its next turn names it. model: a model picked
   * while a turn runs. That turn takes all three for the steps still to come, where Codex can change it on the way (WIRE-CODEX-03).
   */
  async function keepSettings(threadId,{effort,serviceTier,model,modelLabel}){
    const kept={...metaOf(threadId).codexSettings};
    if(effort!==undefined)kept.effort=text(effort)||null;
    if(serviceTier!==undefined)kept.serviceTier=text(serviceTier)||null;
    if(effort!==undefined||serviceTier!==undefined){
      state.updateThreadMeta(threadId,{codexSettings:kept});send("thread/settings/updated",{threadId,model:record(threadId).model,settings:record(threadId).settings});
    }
    const made=follows.get(threadId),turnId=running(threadId);let changed=false;
    // Another model picked while the turn waits for one: it goes on with that one now.
    if(made&&text(model)&&made.timeline.held()&&made.wait!==null){void goOn(made,{model:text(model),modelLabel:text(modelLabel)||null,...(text(effort)?{effort:text(effort)}:{}),...(text(serviceTier)?{serviceTier:text(serviceTier)}:{})});return {thread:record(threadId),changed:true}}
    if(made&&!made.closed){
      const told={...(text(effort)?{effort:text(effort)}:{}),...(text(serviceTier)?{serviceTier:text(serviceTier)}:{})};
      if(Object.keys(told).length)await using(made,()=>call(made,"thread/settings/update",{threadId,...told})).catch(error=>log("Codex did not take a thread's settings: "+plainly(error)));
      const steps={...(text(model)?{model:text(model)}:{}),...told};
      // An older Codex, or one without the feature, goes on as it is: the next message names what was picked.
      if(turnId&&Object.keys(steps).length)changed=await using(made,()=>call(made,"turn/settings/update",{threadId,turnId,...steps})).then(answer=>answer?.status==="applied",()=>false);
      if(changed&&steps.model&&made.timeline.running()===turnId)emit(made,made.timeline.goOnWith(steps.model,text(modelLabel)||null));
    }
    return {thread:record(threadId),changed};
  }

  /** thread/runtimeInstance/set: the server checks that the profile shares the thread's Codex home and runs, before anything of the thread stops. */
  async function setProfile(threadId,instanceId){
    if(running(threadId)!==null||starting.has(threadId))throw fault("Stop the running turn before switching Codex profiles.");
    await switchProfile(threadId,instanceId);
    // The app-server the thread ran on is another account's: the next message loads the thread on the new one.
    follows.get(threadId)?.window.close();
    const next=record(threadId);send("thread/runtimeInstance/updated",{threadId,runtimeInstanceId:next.runtimeInstanceId,thread:next});touch(threadId);
    return {thread:next};
  }

  /** trebell/thread/feedback: Codex sends OpenAI the thread and its own logs, with the person's words. */
  async function feedback(threadId,reason){
    await through(threadId,"feedback/upload",{classification:"bug",reason:text(reason)||null,threadId,includeLogs:true});return {ok:true};
  }

  /** thread/delegate: a task Codex gives to a thread of its own, which the relay starts beside this one. */
  const delegate=async(threadId,params)=>{const made=await follow(threadId);return using(made,()=>call(made,"thread/delegate",{...params,threadId},{timeoutMs:5*60_000}))};

  // ---- Codex's project of a folder
  // Codex's own apps list a thread under its project. One Codex cannot give, or gives late, never holds a thread up: the thread says so once.
  const projects=new Map(),told=new Set();
  function projectOf(instanceId,cwd){
    if(!text(cwd))return Promise.resolve(null);
    const key=JSON.stringify([instanceId||null,normalizedPath(cwd)]);let asked=projects.get(key);
    if(!asked){
      const late=new Promise((_,reject)=>{setTimeout(()=>reject(new Error("Codex did not answer in time.")),PROJECT_MS).unref?.()});
      const client={request:(method,params)=>read(null,method,params,{instanceId})};
      asked=Promise.race([ensureRuntimeProject(client,{trebellProject:project(cwd),cwd}),late]).then(found=>({id:found?.id||null}),error=>{projects.delete(key);return {id:null,fault:noMethod(error)?null:plainly(error)}});
      projects.set(key,asked);
    }
    return asked;
  }
  function unfiled(follow,why){
    const cwd=metaOf(follow.threadId).cwd,key=normalizedPath(cwd);log("Codex has no project for a thread's folder: "+why);if(told.has(key))return;told.add(key);
    emit(follow,follow.timeline.notice("codex-project",`Codex could not list this thread under its project: ${why}`,"warning"));
  }
  // A thread from before its folder was a project gets it once the thread is followed.
  async function filed(follow){
    const {threadId}=follow,meta=metaOf(threadId);if(meta.projectless||meta.environmentId||!meta.cwd)return;
    const place=await projectOf(meta.runtimeInstanceId||null,meta.cwd);if(follow.closed)return;
    if(place?.fault)return unfiled(follow,place.fault);
    if(place?.id)await call(follow,"thread/metadata/update",{threadId,projectId:place.id}).then(()=>snapshot(threadId,{projectId:place.id}),error=>{if(!noMethod(error)&&!neverStored(error))unfiled(follow,plainly(error))});
  }

  // ---- The thread's own actions, without starting an app-server for one that rests
  // One app-server at a time changes a thread's files: its own, while it has one.
  async function through(threadId,method,params){
    if(!follows.has(threadId)&&loaded(threadId))await follow(threadId);
    return via(threadId,method,params);
  }
  // What runs is stopped first, and a message on its way with it.
  async function atRest(threadId){
    starting.get(threadId)?.interrupt?.();
    const turnId=running(threadId);if(turnId)await interrupt(threadId,turnId,{waitMs:GONE_MS}).catch(()=>{});
  }
  /** thread/archive and thread/unarchive. */
  async function archive(threadId,archived){
    if(archived)await atRest(threadId);
    const held=follows.get(threadId);
    // Codex lets an archived thread go, at times before its answer is read.
    try{await through(threadId,archived?"thread/archive":"thread/unarchive",{threadId})}catch(error){if(!neverStored(error)&&!(archived&&held?.archived))throw error}
    state.updateThreadMeta(threadId,{archived});if(archived)follows.get(threadId)?.window.close();
    send(archived?"thread/archived":"thread/unarchived",{threadId});touch(threadId);
    return {thread:record(threadId)};
  }
  /** thread/delete. The records Trebell keeps of the thread go with it. */
  async function remove(threadId){
    await atRest(threadId);
    // Trebell's records go as Codex says it is gone, which can come before its answer.
    try{await through(threadId,"thread/delete",{threadId})}catch(error){if(owns(threadId)&&!neverStored(error))throw error}
    if(owns(threadId))deleted(threadId);
    send("thread/deleted",{threadId});touch(threadId);
    return {ok:true};
  }
  // Codex keeps its sections by ids of its own, and Trebell's by their names: Pinned, Snoozed and Settled.
  async function codexSection(threadId,test,name=null){
    const listed=await read(threadId,"threadSection/list",{limit:50}),found=(listed?.data||[]).find(test);
    return found||(name?(await read(threadId,"threadSection/create",{name}))?.section||null:null);
  }
  async function sectioned(threadId,sectionId){
    const section=text(sectionId)?await codexSection(threadId,item=>item?.id===sectionId):null;
    snapshot(threadId,{section:section?{id:text(section.id),name:text(section.name)||null}:null});state.updateThreadMeta(threadId,{sectionName:text(section?.name)||"Active"});touch(threadId);
  }
  /** thread/section/move, to the section of that name, or out of any with null. */
  async function move(threadId,name){
    const wanted=text(name);let section=null;
    try{
      if(wanted){section=await codexSection(threadId,item=>item?.name===wanted,wanted);if(!section?.id)throw fault(`Codex could not make its section ${wanted}.`)}
      await through(threadId,"thread/section/move",{threadId,sectionId:section?.id??null});
    }catch(error){
      // A Codex without sections, or a thread it has not stored yet: the section is Trebell's alone.
      if(!noMethod(error)&&!neverStored(error))throw error;section=wanted?{id:wanted,name:wanted}:null;
    }
    snapshot(threadId,{section:section?{id:text(section.id),name:wanted}:null});state.updateThreadMeta(threadId,{sectionName:wanted||"Active"});touch(threadId);
    return {thread:record(threadId)};
  }
  /** thread/fork: a copy of a thread at rest, made where such threads are read, so neither gets an app-server until a message goes to it. */
  async function fork(threadId){
    if(running(threadId)!==null||runs(threadId)||starting.has(threadId))throw fault("Stop the running Codex turn before forking this thread.");
    const {cwd,runtimeInstanceId=null,environmentId=null,projectless=false,permissionProfile="supervised"}=metaOf(threadId);
    const made=await outOfArchive(threadId,()=>read(threadId,"thread/fork",{threadId,...(cwd?{cwd}:{}),threadSource:"trebell-code",excludeTurns:true})),id=text(made?.thread?.id);
    if(!id)throw fault("Codex made no copy of this thread.");
    state.updateThreadMeta(id,{runtime:"codex",cwd:cwd||text(made.thread.cwd)||null,runtimeInstanceId,environmentId,projectless,permissionProfile,deletedAt:null,
      threadSnapshot:compactThreadSnapshot({...listed(made.thread),section:null,preview:made.thread.preview||metaOf(threadId).threadSnapshot?.preview||null,id,runtime:"codex",createdAt:made.thread.createdAt||seconds(now()),updatedAt:seconds(now())})});
    settle(id,made);read(threadId,"thread/unsubscribe",{threadId:id}).catch(()=>{});
    send("thread/started",{thread:record(id)});touch(id);
    return {thread:record(id)};
  }
  async function rename(threadId,name){
    const given=text(name);if(!given)throw unreadable("A name is needed.");
    await via(threadId,"thread/name/set",{threadId,name:given});snapshot(threadId,{name:given});send("thread/name/updated",{threadId,name:given});touch(threadId);
    return {thread:record(threadId)};
  }

  /** Reads a profile's newest threads into the catalog the lists read, so those started or renamed outside Trebell show. */
  async function refresh(instanceId=profile()){
    let cursor=null;
    for(let page=0;page<LIST_PAGES&&!closing;page++){
      const answer=await read(null,"thread/list",{limit:100,sortKey:"updated_at",sortDirection:"desc",...(cursor?{cursor}:{})},{instanceId});
      for(const thread of answer?.data||[]){
        if(!thread?.id||thread.ephemeral)continue;const threadId=String(thread.id),meta=metaOf(threadId);if(meta.deletedAt||running(threadId)!==null)continue;
        if(text(meta.runtime)&&meta.runtime!=="codex")continue;
        if(!meta.runtime)state.updateThreadMeta(threadId,{runtime:"codex",runtimeInstanceId:instanceId,cwd:thread.cwd||null,...(thread.parentThreadId?{parentThreadId:String(thread.parentThreadId)}:{})});
        snapshot(threadId,listed(thread,meta.threadSnapshot));
      }
      cursor=answer?.nextCursor||null;if(!cursor)return;
    }
  }
  // The same in the background, for a window that shows the list: one read at a time for a profile, and none again within a minute.
  const refreshes=new Map();
  function refreshSoon(instanceId=profile()){
    const last=refreshes.get(instanceId);if(closing||last&&(last.reading||now()-last.at<REFRESH_MS))return;
    const entry={reading:true,at:now()};refreshes.set(instanceId,entry);
    refresh(instanceId).catch(error=>log("Codex's threads could not be listed: "+plainly(error))).finally(()=>{entry.reading=false;entry.at=now()});
  }

  // Codex's own working modes, by profile: the level its Plan mode runs at is Codex's to say.
  const modesOf=new Map();
  async function modes(profile){
    if(!modesOf.has(profile))modesOf.set(profile,read(null,"collaborationMode/list",{},{instanceId:profile}).then(answer=>(answer?.data||[]).filter(item=>item?.mode==="default"||item?.mode==="plan"),()=>{modesOf.delete(profile);return []}));
    const given=await modesOf.get(profile);return given.length?given:null;
  }

  const sweep=setInterval(()=>{
    for(const follow of [...follows.values()])if(!follow.busy&&![...follow.asks.keys()].some(key=>!key.startsWith(REFUSED))&&!starting.has(follow.threadId)&&follow.held===null&&follow.timeline.running()===null&&now()-follow.usedAt>=idleMs)follow.window.close();
  },sweepMs);sweep.unref?.();

  return {
    owns,record,view,turns,item,startThread,startTurn,carryOn,afterRestart,steer,interrupt,forceStop,compact,rename,archive,remove,move,fork,refresh,refreshSoon,follow,modes,keepSettings,setProfile,feedback,delegate,
    starting:threadId=>starting.has(threadId),
    /** Follows a thread whose turn the server saw start, so its state is known before a message goes to it. */
    async prepare(threadId){if(runs(threadId)||follows.has(threadId)||!metaOf(threadId).codexSettings)await follow(threadId)},
    /** {id, status} of the thread's last turn, as far as the server followed it. */
    lastTurn(threadId){
      const last=follows.get(threadId)?.timeline?.lastTurn()??null;
      return last?.status==="inProgress"||!runs(threadId)?last:{id:null,status:"inProgress"};
    },
    /** What the feed says of a thread beyond a turn running or not: a message on its way, a Stop under way. */
    phase(threadId){const live=follows.get(threadId)?.timeline?.live();return live?.phase?.kind.startsWith("stop")?"stopping":live?"working":starting.has(threadId)?"starting":null},
    activeTurn:running,
    /** The turns that took a message with a client id, as a stored thread gives them: the newest of each thread. */
    takes:threadId=>[...taken].filter(([,take])=>take.threadId===threadId).map(([clientId,{turnId}])=>({id:turnId,items:[{type:"userMessage",clientId}]})),
    /** A turn of a thread began in another window: the windows of the new UI hear it from here on. */
    /** A window shows the list. Codex's threads are read into it where Codex runs already, else once the person opens one of them. */
    windowOpened(){if(atHand())refreshSoon()},
    noticed(threadId){if(!closing&&!follows.has(threadId)&&owns(threadId))follow(threadId).catch(error=>log("A Codex thread could not be followed: "+plainly(error)))},
    forget(threadId){leaveOpen(threadId);follows.get(threadId)?.window.close();notes.forget(threadId)},
    following:()=>[...follows.keys()],
    close(){closing=true;clearInterval(sweep);for(const follow of [...follows.values()])follow.window.close()},
  };
}
