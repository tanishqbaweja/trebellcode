// The model's text as items of its turn (docs/ui-spec/15-wire.md WIRE-SEGMENT-01 to WIRE-SEGMENT-03): each stretch of it, the commentary
// it writes between tool calls and the text that answers, is a textSegment item stored in its place among the turn's tool items, so the
// new UI can show the model's work in the order it happened. The turn's reply stays the one agentMessage item it always was
// (assistant-<turnId>), and every reader of a stored thread that came before segments reads the turn as if it had none: Native's history
// for the model, the handoff text, search, the summary view and every read a classic window makes. This module is the kind's stored
// shape, the classic view of what the relay sends, the view a window whose hello switched segments on reads, and the bound that keeps
// a turn's own items when the store cuts its items short. Trebell Native's reasoning items go with its segments: only a window that
// reads segments gets them, and the classic view leaves them out too.

import { timelineItem, timelineItems } from "./timeline-items.mjs";
import { withTurnChanges } from "./turn-changes.mjs";

export const TEXT_SEGMENT="textSegment";
// phase: commentary for text the model wrote on its way, final for the text that answers. A segment is stored once it closes, so a
// stored one always has its phase (an open one lives in the turn's live record).
export const SEGMENT_PHASES=Object.freeze(["commentary","final"]);
// Why text the person saw was replaced: the model call was sent again (restart), the person steered the turn (steer), the loop did not
// take a text-only answer (rejected), or the loop ended with another answer or none (replaced).
export const SUPERSEDED_REASONS=Object.freeze(["restart","steer","rejected","replaced"]);

export const isTextSegment=item=>item?.type===TEXT_SEGMENT;
// A segment's id: its turn's id and its number in that turn, counted from 1.
export function textSegmentId(turnId,number){return `segment-${turnId}-${number}`}
// The highest number an item of the turn stored under its turn's name (prefix-<turnId>-<n>): a turn a restart continued numbers its
// next one after it.
function lastNumber(turn,prefix,kind){
  const named=`${prefix}-${turn?.id}-`;let last=0;
  for(const item of Array.isArray(turn?.items)?turn.items:[]){
    if(!kind(item)||!String(item.id||"").startsWith(named))continue;
    const number=Number(String(item.id).slice(named.length));if(Number.isInteger(number)&&number>last)last=number;
  }
  return last;
}
export function lastTextSegmentNumber(turn){return lastNumber(turn,"segment",isTextSegment)}

// Trebell Native's reasoning (03-conversation CONV-REASON-01, WIRE-STREAM-02): each run of a model call's thinking its provider gives
// (Anthropic's) is a reasoning item of its turn, named after the turn and numbered from 1 in it, as a segment is. A harness's reasoning
// item names no turn (reasoning-<uuid>, the relay's appendReasoning) and is read as it always was.
export function nativeReasoningId(turnId,number){return `reasoning-${turnId}-${number}`}
export function isNativeReasoning(item,turnId){
  return item?.type==="reasoning"&&typeof turnId==="string"&&turnId!==""&&String(item.id||"").startsWith(`reasoning-${turnId}-`);
}
export function lastNativeReasoningNumber(turn){return lastNumber(turn,"reasoning",item=>item?.type==="reasoning")}
// What only a window that reads segments is given of a turn: its segments and Native's reasoning items.
const segmentsWindowOnly=(item,turnId)=>isTextSegment(item)||isNativeReasoning(item,turnId);
const turnIdOf=turn=>turn?.id==null?"":String(turn.id);
// The turn's answer as a segment: its final segment that was not replaced (WIRE-SEGMENT-03 allows one).
export const isFinalTextSegment=item=>isTextSegment(item)&&item.phase==="final"&&!item.superseded;
// A segment that holds text of a reply item, which it names: Trebell Native's final segment, the reply being its text, and each stretch
// the relay cuts a harness's reply into, commentary or final (S1-9). A replaced segment holds none, as its text is no part of the reply.
const holdsReply=item=>isTextSegment(item)&&!item.superseded&&typeof item.reply?.itemId==="string";
// The reply items the turn's segments hold: a window that reads segments gets the reply's text from them.
function heldReplyIds(items){
  const held=new Set();
  for(const item of items)if(holdsReply(item))held.add(item.reply.itemId);
  return held;
}
/**
 * Whether the turn holds its reply item (replyId) in its segments, so a window that reads segments is not sent the reply item: also a
 * harness turn a Stop cut off, whose stretches are all commentary and whose reply classic windows keep.
 */
export function replyHeldBySegment(turn,replyId){
  const items=Array.isArray(turn?.items)?turn.items:[];
  return items.some(item=>holdsReply(item)&&item.reply.itemId===replyId);
}

function refuse(message){throw new TypeError("A stored text segment "+message)}
/**
 * A segment as the thread store keeps it: {type, id, phase, text, reply, superseded}, the shape a timeline read gives it. reply names
 * the turn's reply item that holds this text and where the text starts in it ({itemId, offset}, offset counted in the reply as stored),
 * or null; superseded marks text that was shown and then replaced ({reason}), whose reply is then null, as it is no part of the reply.
 */
// plan: the text is a plan the harness proposes.
export function storedTextSegment({turnId,number,phase,text,reply=null,superseded=null,plan=false}={}){
  if(typeof turnId!=="string"||!turnId)refuse("belongs to a turn: turnId is its id.");
  if(!Number.isInteger(number)||number<1)refuse("is numbered from 1 in its turn.");
  if(!SEGMENT_PHASES.includes(phase))refuse(`is stored once it closes, so its phase is one of ${SEGMENT_PHASES.join(", ")}.`);
  if(typeof text!=="string")refuse("holds the model's text as a string.");
  if(reply!==null&&(typeof reply?.itemId!=="string"||!reply.itemId||!Number.isInteger(reply.offset)||reply.offset<0))refuse("names its reply as {itemId, offset}, offset a whole number from 0, or as null.");
  if(superseded!==null&&!SUPERSEDED_REASONS.includes(superseded?.reason))refuse(`marks replaced text with a reason, one of ${SUPERSEDED_REASONS.join(", ")}.`);
  if(superseded&&reply)refuse("that was replaced is no part of the reply, so its reply is null.");
  return {type:TEXT_SEGMENT,id:textSegmentId(turnId,number),phase,text,reply:reply&&{itemId:reply.itemId,offset:reply.offset},superseded:superseded&&{reason:superseded.reason},...(plan?{plan:true}:{})};
}

// A turn's items without its segments: the same list when it has none, so a reader of a thread stored before segments, or of one that
// has none, gets back what it gave.
export function withoutTextSegments(items){
  return Array.isArray(items)&&items.some(isTextSegment)?items.filter(item=>!isTextSegment(item)):items;
}
// A turn as every reader before segments reads it: without its segments and without Native's reasoning items. The same turn when it
// has neither.
export function turnWithoutTextSegments(turn){
  // Nor does it hold the plan, the retries and the changes the turn keeps beside its items (WIRE-PLAN-01, WIRE-RETRY-01, WIRE-CHANGES-01),
  // which such a reader gets as its frames alone, the Thinking level it ran with (WIRE-SHAPE-01), or how many of its steps the rule of Storage
  // deleted (SETTINGS-STORAGE-01).
  if(turn&&typeof turn==="object"&&["plan","retries","changes","effort","stepsRemoved"].some(key=>Object.hasOwn(turn,key))){const {plan:_plan,retries:_retries,changes:_changes,effort:_effort,stepsRemoved:_steps,...rest}=turn;turn=rest}
  // The time a used-up allowance resets is for a window that reads segments (WIRE-LIMIT-01).
  if(turn?.error?.limit){const {limit:_limit,...error}=turn.error;turn={...turn,error}}
  const items=turn?.items,id=turnIdOf(turn);
  if(!Array.isArray(items)||!items.some(item=>segmentsWindowOnly(item,id)))return turn;
  return {...turn,items:items.filter(item=>!segmentsWindowOnly(item,id))};
}
export function turnsWithoutTextSegments(turns){
  if(!Array.isArray(turns))return turns;
  const read=turns.map(turnWithoutTextSegments);return read.some((turn,index)=>turn!==turns[index])?read:turns;
}
export function threadWithoutTextSegments(thread){
  if(!thread||typeof thread!=="object")return thread;
  const turns=turnsWithoutTextSegments(thread.turns);return turns===thread.turns?thread:{...thread,turns};
}

// A turn as a window whose hello switched segments on reads it (WIRE-SEGMENT-01 to WIRE-SEGMENT-03): its segments in their places, and
// not the reply item its segments hold, whose text they give. A turn whose segments hold no reply keeps its reply item (a turn stored
// before segments, an imported one, a relay harness's whose text the relay did not cut into stretches). A reply a restart cut off
// stays unless the interrupted stretches name that numbered reply. An item whose stored form says less than what it is comes in the
// timeline's own (timelineItems), and a turn that changed files says what it did to them (withTurnChanges). The same turn when nothing changes.
export function turnWithSegments(turn){
  const items=turn?.items;if(!Array.isArray(items))return turn;
  const held=items.some(holdsReply)?heldReplyIds(items):null;
  const kept=timelineItems(held?items.filter(item=>!(item?.type==="agentMessage"&&held.has(item.id))):items);
  return withTurnChanges(kept.length===items.length&&kept.every((item,index)=>item===items[index])?turn:{...turn,items:kept});
}
export function turnsWithSegments(turns){
  if(!Array.isArray(turns))return turns;
  const read=turns.map(turnWithSegments);return read.some((turn,index)=>turn!==turns[index])?read:turns;
}
export function threadWithSegments(thread){
  if(!thread||typeof thread!=="object")return thread;
  const turns=turnsWithSegments(thread.turns);return turns===thread.turns?thread:{...thread,turns};
}
function withSegmentsIn(value){
  if(!value||typeof value!=="object")return value;
  let next=value;
  const thread=threadWithSegments(value.thread);if(thread!==value.thread)next={...next,thread};
  const turn=value.turn&&typeof value.turn==="object"?turnWithSegments(value.turn):value.turn;if(turn!==value.turn)next={...next,turn};
  return next;
}
/**
 * An answer of the relay as a window that reads segments gets it: every thread and turn it carries in the segments view (turnWithSegments),
 * and a page of turns too. A page of items is paged over that view already (the relay pages threadWithSegments of the thread), so its
 * entries, its count and its cursors agree with it. The answer itself when nothing in it changes.
 */
export function segmentsAnswer(method,result){
  const next=withSegmentsIn(result);if(!next||typeof next!=="object"||method!=="thread/turns/list"||!Array.isArray(next.data))return next;
  const data=turnsWithSegments(next.data);return data===next.data?next:{...next,data};
}
/** A frame's params as a window that reads segments gets them: the thread, turn or item it carries in the segments view. */
export function segmentsFrame(_method,params){
  const next=withSegmentsIn(params),item=params?.item?timelineItem(params.item):params?.item;
  return item===params?.item||item===null?next:{...next,item};
}

// The thread store bounds every array it writes (AgentThreadStore's redaction bound, 10,000 entries) by cutting its end. A turn whose
// items pass the bound loses Native's reasoning items and its segments first, so the cut never takes one of the turn's own items, its
// reply among them: the reasoning items (turnId names them), then the replaced segments, then commentary, each oldest first, then its
// final segment. A turn whose own items alone pass the bound is cut as it was before segments. The same items when nothing goes.
export function itemsWithinBound(items,bound,turnId=""){
  if(!Array.isArray(items)||items.length<=bound||!items.some(item=>segmentsWindowOnly(item,turnId)))return items;
  let excess=items.length-bound;const dropped=new Set();
  const drop=test=>{for(const item of items){if(excess<=0)return;if(!dropped.has(item)&&test(item)){dropped.add(item);excess--}}};
  drop(item=>isNativeReasoning(item,turnId));
  drop(item=>isTextSegment(item)&&Boolean(item.superseded));drop(item=>isTextSegment(item)&&!isFinalTextSegment(item));drop(isTextSegment);
  return items.filter(item=>!dropped.has(item));
}
export function turnWithinBound(turn,bound){
  const items=itemsWithinBound(turn?.items,bound,turnIdOf(turn));return items===turn?.items?turn:{...turn,items};
}

// The thread or turn an answer or a frame carries, as a classic window reads it: without segments. The same object when it has none.
function withoutSegmentsIn(value){
  if(!value||typeof value!=="object")return value;
  let next=value;
  const thread=threadWithoutTextSegments(value.thread);if(thread!==value.thread)next={...next,thread};
  const turn=value.turn&&typeof value.turn==="object"?turnWithoutTextSegments(value.turn):value.turn;if(turn!==value.turn)next={...next,turn};
  return next;
}

/**
 * An answer of the relay as a classic window reads it (WIRE-COEXIST-05): no textSegment item and no reasoning item of Native's in any
 * turn it carries, so the window gets what it got before they were stored. A thread (thread/read, thread/resume, a fork, a rename and
 * every other answer with the stored thread), a turn, a page of turns (thread/turns/list) and a page of items (thread/items/list). A
 * paged read must also count its page and its cursors over the items without them (the relay pages threadWithoutTextSegments of the
 * thread), which no view of the page can do afterwards. The answer itself when nothing in it changes; the stored thread it was read from
 * is never changed.
 */
export function classicAnswer(method,result){
  const next=withoutSegmentsIn(result);if(!next||typeof next!=="object"||!Array.isArray(next.data))return next;
  const classicEntry=entry=>!segmentsWindowOnly(entry?.item,String(entry?.turnId??""));
  const data=method==="thread/turns/list"?turnsWithoutTextSegments(next.data)
    :method==="thread/items/list"&&!next.data.every(classicEntry)?next.data.filter(classicEntry)
    :next.data;
  return data===next.data?next:{...next,data};
}

/**
 * A frame of the relay ({method, params}'s params) as a classic window gets it: the thread or turn it carries without segments and
 * Native's reasoning items (a turn's end carries its stored items, a fork the stored thread), and no frame at all (null) for the start,
 * a delta or the end of one of them. The params themselves when nothing in them changes.
 */
export function classicFrame(method,params){
  const turnId=String(params?.turnId??"");
  if((method==="item/started"||method==="item/completed")&&segmentsWindowOnly(params?.item,turnId))return null;
  if(method==="item/reasoning/textDelta"&&isNativeReasoning({type:"reasoning",id:params?.itemId},turnId))return null;
  return withoutSegmentsIn(params);
}
