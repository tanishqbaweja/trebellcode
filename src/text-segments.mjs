// The model's text as items of its turn (docs/ui-spec/15-wire.md WIRE-SEGMENT-01 to WIRE-SEGMENT-03): each stretch of it, the commentary
// it writes between tool calls and the text that answers, is a textSegment item stored in its place among the turn's tool items, so the
// new UI can show the model's work in the order it happened. The turn's reply stays the one agentMessage item it always was
// (assistant-<turnId>), and every reader of a stored thread that came before segments reads the turn as if it had none: Native's history
// for the model, the handoff text, search, the summary view and every read a classic window makes. This module is the kind's stored
// shape and the classic view of what the relay sends.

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

function refuse(message){throw new TypeError("A stored text segment "+message)}
/**
 * A segment as the thread store keeps it: {type, id, phase, text, reply, superseded}, the shape a timeline read gives it. reply names
 * the turn's reply item that holds this text and where the text starts in it ({itemId, offset}, offset counted in the reply as stored),
 * or null; superseded marks text that was shown and then replaced ({reason}), whose reply is then null, as it is no part of the reply.
 */
export function storedTextSegment({turnId,number,phase,text,reply=null,superseded=null}={}){
  if(typeof turnId!=="string"||!turnId)refuse("belongs to a turn: turnId is its id.");
  if(!Number.isInteger(number)||number<1)refuse("is numbered from 1 in its turn.");
  if(!SEGMENT_PHASES.includes(phase))refuse(`is stored once it closes, so its phase is one of ${SEGMENT_PHASES.join(", ")}.`);
  if(typeof text!=="string")refuse("holds the model's text as a string.");
  if(reply!==null&&(typeof reply?.itemId!=="string"||!reply.itemId||!Number.isInteger(reply.offset)||reply.offset<0))refuse("names its reply as {itemId, offset}, offset a whole number from 0, or as null.");
  if(superseded!==null&&!SUPERSEDED_REASONS.includes(superseded?.reason))refuse(`marks replaced text with a reason, one of ${SUPERSEDED_REASONS.join(", ")}.`);
  if(superseded&&reply)refuse("that was replaced is no part of the reply, so its reply is null.");
  return {type:TEXT_SEGMENT,id:textSegmentId(turnId,number),phase,text,reply:reply&&{itemId:reply.itemId,offset:reply.offset},superseded:superseded&&{reason:superseded.reason}};
}

// A turn's items without its segments: the same list when it has none, so a reader of a thread stored before segments, or of one that
// has none, gets back what it gave.
export function withoutTextSegments(items){
  return Array.isArray(items)&&items.some(isTextSegment)?items.filter(item=>!isTextSegment(item)):items;
}
export function turnWithoutTextSegments(turn){
  const items=withoutTextSegments(turn?.items);return items===turn?.items?turn:{...turn,items};
}
export function turnsWithoutTextSegments(turns){
  if(!Array.isArray(turns))return turns;
  const read=turns.map(turnWithoutTextSegments);return read.some((turn,index)=>turn!==turns[index])?read:turns;
}
export function threadWithoutTextSegments(thread){
  if(!thread||typeof thread!=="object")return thread;
  const turns=turnsWithoutTextSegments(thread.turns);return turns===thread.turns?thread:{...thread,turns};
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
 * An answer of the relay as a classic window reads it (WIRE-COEXIST-05): no textSegment item in any turn it carries, so the window gets
 * what it got before segments were stored. A thread (thread/read, thread/resume, a fork, a rename and every other answer with the stored
 * thread), a turn, a page of turns (thread/turns/list) and a page of items (thread/items/list). A paged read must also count its page and
 * its cursors over the items without segments (the relay pages threadWithoutTextSegments of the thread), which no view of the page can
 * do afterwards. The answer itself when nothing in it changes; the stored thread it was read from is never changed.
 */
export function classicAnswer(method,result){
  const next=withoutSegmentsIn(result);if(!next||typeof next!=="object"||!Array.isArray(next.data))return next;
  const data=method==="thread/turns/list"?turnsWithoutTextSegments(next.data)
    :method==="thread/items/list"&&next.data.some(entry=>isTextSegment(entry?.item))?next.data.filter(entry=>!isTextSegment(entry?.item))
    :next.data;
  return data===next.data?next:{...next,data};
}

/**
 * A frame of the relay ({method, params}'s params) as a classic window gets it: the thread or turn it carries without segments (a turn's
 * end carries its stored items, a fork the stored thread), and no frame at all (null) for a segment's own start or end. The params
 * themselves when nothing in them changes.
 */
export function classicFrame(method,params){
  if((method==="item/started"||method==="item/completed")&&isTextSegment(params?.item))return null;
  return withoutSegmentsIn(params);
}
