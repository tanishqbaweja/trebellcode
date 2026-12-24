// A compaction of a thread's context, as its divider says it (docs/ui-spec/03-conversation.md CONV-COMPACT-01, docs/ui-spec/15-wire.md
// WIRE-COMPACT-01): where it happened, how full the context was before it, and how full it was after. Both are what the context meter
// reads, the tokens of a request's prompt beside the model's window. A harness that counts them itself is taken at its word; for any
// other they are the readings around its compaction, so the second comes with the next request.

const count=value=>{const number=Math.trunc(Number(value));return Number.isFinite(number)&&number>0?number:null};
/** What a usage frame says the context holds ({tokens, window}), or null for one that says nothing of it. */
export function contextReading(usage){
  // Codex's reading after a compaction is an estimate that names no kind of token.
  const tokens=count(usage?.last?.inputTokens)??count(usage?.last?.totalTokens);
  return tokens===null?null:{tokens,window:count(usage.modelContextWindow)};
}

/** What one thread's context holds around its compactions. usage: the latest usage the thread has. */
export function createContextRoom(usage=null){
  let latest=contextReading(usage),open=null,due=null;
  const begun=place=>({...place,before:latest?.tokens??null,window:latest?.window??null,least:null});
  const told=(held,after)=>held.before===null?null:{before:held.before,...(after!==null&&after<held.before?{after}:{}),...(held.window===null?{}:{window:held.window})};
  return {
    /** One begins. place: what names it to the caller, given back once its second reading comes. */
    begin(place={}){due=null;open=begun(place)},
    /** It ended ({before, after}: the harness's own counts). Gives {before, after, window}, without what is not known yet, or null. */
    end({before=null,after=null}={},place={}){
      const held={...(open??begun({})),...place};held.before=count(before)??held.before;open=null;
      const context=told(held,count(after)??held.least);
      due=context&&context.after===undefined?held:null;return context;
    },
    /** It ended otherwise. */
    drop(){open=null},
    /** A usage frame came. Gives {place, context} when it says how full the context is after the last compaction, else null. */
    read(usage){
      const next=contextReading(usage);if(!next)return null;
      latest={tokens:next.tokens,window:next.window??latest?.window??null};
      // What comes while it runs is the summary's own request, as long as all before it, or the first word on what is left.
      if(open){open.window??=latest.window;if(open.before!==null&&next.tokens<open.before)open.least=next.tokens;return null}
      if(!due||next.tokens>=due.before)return null;
      const {before,window,least:_,...place}=due;due=null;return {place,context:told({before,window:latest.window??window},next.tokens)};
    },
  };
}

/** What a thread keeps of a compaction between its turns (providerMeta) once it went back to its earlier ones: nothing of one after a turn that is gone. */
export function compactionsOfTurns(meta,turns){
  if(!meta?.lastCompaction||turns.some(turn=>turn.id===meta.lastCompaction.throughTurnId))return meta;
  const {lastCompaction:_,...kept}=meta;return kept;
}

const ENDS=new Map([["completed","completed"],["failed","failed"],["cancelled","stopped"]]);
/**
 * The compactions of the relay's threads. One in a turn is an item of that turn, and the thread keeps the latest one between two turns
 * (providerMeta.lastCompaction, Trebell Native's nativeCompaction). emit and emitSegment: the relay's frames to every window and to those
 * that read segments, which alone get what this module adds to them. peek: a stored thread, read and never changed.
 */
export function createThreadCompactions({threadStore,peek,emit,emitSegment,now,newId}){
  const rooms=new Map();
  const roomOf=threadId=>{let room=rooms.get(threadId);if(!room){room=createContextRoom(peek(threadId)?.tokenUsage);rooms.set(threadId,room);if(rooms.size>500)rooms.delete(rooms.keys().next().value)}return room};
  const turnOf=(threadId,turnId)=>peek(threadId)?.turns?.find(turn=>turn.id===turnId)??null;
  const keep=(threadId,turnId,item)=>{threadStore.addItem(threadId,turnId,item);return item};
  // The compaction between two turns, as the windows that read segments get it; the others learn that there was one, as ever.
  const segments=hello=>hello?.features.has("segments");
  function between(threadId,compaction,ordinary){
    emit("thread/compacted",{threadId,...ordinary},hello=>segments(hello)?{method:"thread/compacted",params:{threadId,compaction}}:undefined);
  }
  return {
    /** A usage frame of the thread's, which may say how full the context is after its last compaction. */
    read(threadId,usage){
      const freed=roomOf(threadId).read(usage);if(!freed)return;
      const {place:{id,turnId,native},context}=freed;
      if(turnId){
        const item=turnOf(threadId,turnId)?.items.find(entry=>entry.id===id);if(!item)return;
        return emitSegment("item/completed",{threadId,turnId,item:keep(threadId,turnId,{...item,context}),completedAtMs:now()});
      }
      const meta=peek(threadId)?.providerMeta||{},name=native?"nativeCompaction":"lastCompaction";if(meta[name]?.id!==id)return;
      threadStore.update(threadId,{providerMeta:{...meta,[name]:{...meta[name],context}}},{touch:false});
      emitSegment("thread/compacted",{threadId,compaction:{id,context}});
    },
    /**
     * What a harness says of a compaction it makes in the turn that runs, in the form the Agent Client Protocol has for it
     * (compaction_update), with the counts of the harness that has them. In no turn, only one that went through is told.
     */
    step(threadId,turnId,{compactionId=null,status="",error=null,before=null,after=null}={}){
      const turn=turnOf(threadId,turnId),room=roomOf(threadId),ended=ENDS.get(status);
      if(turn?.status!=="inProgress"){
        if(status==="in_progress")room.begin();else if(ended==="completed")this.done(threadId,{before,after});else if(ended)room.drop();
        return;
      }
      // A turn of the harness's own /compact holds its divider already: its word is on that one.
      const open=turn.items.findLast(item=>item.type==="contextCompaction"&&item.status==="inProgress"),id=open?.id??`compaction-${compactionId||newId()}`;
      if(!ended){
        if(status!=="in_progress"||open)return;
        room.begin({id,turnId});
        return emit("item/started",{threadId,turnId,item:keep(threadId,turnId,{type:"contextCompaction",id,status:"inProgress"}),startedAtMs:now()});
      }
      if(turn.items.some(item=>item.id===id&&item!==open))return;
      const context=ended==="completed"?room.end({before,after},{id,turnId}):null;if(ended!=="completed")room.drop();
      emit("item/completed",{threadId,turnId,item:keep(threadId,turnId,{type:"contextCompaction",id,status:ended,...(context?{context}:{}),...(ended==="failed"&&error?{reason:String(error)}:{})}),completedAtMs:now()});
    },
    /** The person's Compact begins, between two turns. */
    begin(threadId){roomOf(threadId).begin()},
    failed(threadId){roomOf(threadId).drop()},
    /** It went through. counts: the harness's own. */
    done(threadId,counts={}){
      const id=`compaction-${newId()}`,context=roomOf(threadId).end(counts??{},{id}),thread=peek(threadId);
      const compaction={id,...(context?{context}:{})};
      if(thread)threadStore.update(threadId,{providerMeta:{...(thread.providerMeta||{}),lastCompaction:{...compaction,throughTurnId:thread.turns?.at(-1)?.id??null,createdAt:now()}}});
      between(threadId,compaction,{});return compaction;
    },
    /** Trebell Native compacted: what its stored compaction and the windows get of the room it freed. */
    native(threadId,compaction){
      const context=roomOf(threadId).end({},{id:compaction.id,native:true});
      return context?{...compaction,context}:compaction;
    },
    tellNative(threadId,{id,throughTurnId,createdAt,context=null}){between(threadId,{id,throughTurnId,createdAt,...(context?{context}:{})},{compaction:{id,throughTurnId,createdAt}})},
    forget(threadId){rooms.delete(threadId)},
  };
}
