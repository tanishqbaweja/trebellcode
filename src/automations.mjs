// What goes on with a thread while nobody presses anything (docs/ui-spec/15-wire.md WIRE-COEXIST-04): a snoozed thread wakes at its time, one whose
// pull requests are all merged or closed settles where Settings says so, and a Codex turn that a restart of Trebell cut off goes on. A classic window
// does all of it by itself while it is open, so the server does it only while none is.

const LOOK_MS=30_000,AGAIN_MS=60_000,SOON_MS=20;

/**
 * classicOpen(): whether a classic window is open. snoozes(): the threads asleep, {threadId, untilMs} each. settlements(): the threads to settle,
 * {threadId, signature} each, signature naming the state of their pull requests; none while Settings has it off. restarts(): the Codex turns to go on
 * with, {threadId, turnId} each. running(threadId): whether a turn of the thread runs. move(threadId, name): the thread goes into the section of that
 * name, or out of any with null. keep(threadId, patch): writes the thread's record. goOn(threadId, turnId): carries that turn on.
 */
export function createAutomations({classicOpen,snoozes,settlements=()=>[],restarts=()=>[],running=()=>false,move,keep,goOn=async()=>{},now=()=>Date.now(),lookMs=LOOK_MS,log=()=>{}}){
  // One that failed is tried again later, so it holds up no other and says why once in a while.
  const later=new Map(),carried=new Set();let timer=null,closed=false,looking=null;
  async function each(kind,threadId,what,work){
    const key=kind+" "+threadId;if((later.get(key)??0)>now())return;
    try{await work();later.delete(key)}catch(error){later.set(key,now()+AGAIN_MS);log(`${what}: ${error?.message||error}`)}
  }
  async function look(){
    if(closed||classicOpen())return;
    for(const {threadId,untilMs} of snoozes())if(untilMs<=now())await each("wake",threadId,"A snoozed thread did not wake",async()=>{await move(threadId,null);keep(threadId,{snoozedUntil:null})});
    for(const {threadId,signature} of settlements())if(!closed&&!running(threadId))await each("settle",threadId,"A thread was not settled",async()=>{
      await move(threadId,"Settled");keep(threadId,{autoSettlePending:null,autoSettleAppliedSignature:signature,autoSettledAt:now()});
    });
    for(const {threadId,turnId} of restarts()){
      // Each turn is carried on once. What stops it is for the person to see, in the thread.
      if(closed||carried.has(turnId))continue;
      carried.add(turnId);void Promise.resolve().then(()=>goOn(threadId,turnId)).catch(error=>log(`A turn cut off by a restart did not go on: ${error?.message||error}`));
    }
  }
  function plan(){
    clearTimeout(timer);if(closed)return;
    const wakes=classicOpen()?[]:snoozes().filter(({threadId})=>!((later.get("wake "+threadId)??0)>now())).map(({untilMs})=>untilMs-now());
    timer=setTimeout(run,Math.max(SOON_MS,Math.min(lookMs,...wakes)));timer.unref?.();
  }
  // One look at a time: one asked for meanwhile is the next.
  function run(){return looking??=look().catch(error=>log(error?.message||String(error))).finally(()=>{looking=null;plan()})}
  plan();
  return {
    /** Looks now: a window came or went, or a thread was put to sleep. */
    look:run,
    close(){closed=true;clearTimeout(timer)},
  };
}
