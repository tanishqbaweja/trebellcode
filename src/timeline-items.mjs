import { questionItem } from "./asked-questions.mjs";
import { stepChanges } from "./step-changes.mjs";
import { stepCommand } from "./step-command.mjs";
import { stepCall } from "./step-meaning.mjs";

// The items of a turn as the new UI reads them (docs/ui-spec/15-wire.md WIRE-SHAPE-02), where the stored item says less than what it is.
// The stored thread and every classic window keep each item as the relay stored it: these are the timeline's own forms of it, made from
// the stored one as it is sent or read, so a thread recorded by an earlier build reads the same as one recorded today.

// What a harness itself says to the person in a turn: a hook's reason for dropping their message, a switch to another model, a usage
// limit the turn waits for. The relay files it as a call that has finished, which is how the classic card shows a row, under an id that
// starts so (ClaudeAgentSession's notices, AcpAgentSession's). It is no work of the turn's: the new UI shows it as a notice, which stays in view.
const NOTICE_IDS=["claude-notice:","harness-notice:","usage-limit:"];
export const isNoticeItem=item=>item.type==="dynamicToolCall"&&item.namespace==="agent"&&NOTICE_IDS.some(prefix=>String(item.id).startsWith(prefix));
// It is a warning when it holds the person's message or the turn up, as the harness marks its own (level) and as a usage limit does.
const noticeTone=item=>String(item.id).startsWith("usage-limit:")||["warning","error"].includes(item.rawOutput?.level)?"warning":"info";

// Claude Code's to-do list as the relay stored it before a list was its turn's plan (WIRE-PLAN-01): a file change that names no file,
// with the list as its input. A list is no step of its turn, unless the call failed, which then reads as the call it is.
export const isStoredList=item=>item.type==="fileChange"&&Array.isArray(item.rawInput?.todos)&&!item.changes?.length&&!item.rawInput.file_path&&!item.rawInput.notebook_path;

// A step that changed files says which, with what happened to each and its lines (step-changes.mjs). One that went through needs nothing
// else of its call: the texts it was made from stay with the stored item.
function withChanges(item){
  const changes=stepChanges(item);if(!changes)return item;
  if(item.type!=="fileChange"||item.status!=="completed")return {...item,changes};
  const {rawInput:_input,rawOutput:_output,...rest}=item;
  return {...rest,changes};
}

// A command says which part of its line matters and what the agent ran it for (step-command.mjs).
function withCommand(item){
  const said=stepCommand(item);return said&&Object.keys(said).length?{...item,...said}:item;
}

/** A stored item as the timeline has it: the same object when it needs no other form, or null for one that is no item of the turn. */
export function timelineItem(item){
  if(!item||typeof item!=="object")return item;
  // A question an agent asked the person, stored with their answer on the harness's own call for it or as an item of its own.
  if(item.asked)return questionItem(item);
  // A server the turn went without says which and why, from which the window writes its own words (CONNECT-REACH-01).
  if(isNoticeItem(item)){const without=item.rawOutput?.without;return {type:"notice",id:item.id,title:String(item.tool||""),tone:noticeTone(item),...(without?{without}:{})}}
  if(!isStoredList(item))return stepCall(withChanges(withCommand(item)));
  if(item.status!=="failed")return null;
  return stepCall({type:"dynamicToolCall",id:item.id,namespace:"agent",tool:"TodoWrite",arguments:item.rawInput,status:"failed",contentItems:null,success:false,rawOutput:item.rawOutput});
}

/** A list of items as the timeline has it: the same list when every item stays as it is. */
export function timelineItems(items){
  if(!Array.isArray(items))return items;
  const read=items.map(timelineItem);
  return read.every((item,index)=>item===items[index])?items:read.filter(item=>item!==null);
}

// Work a harness follows past its turn (runsPastTurn) goes on only while the harness's session does. A read says which of it still runs
// (stillRunning, the relay's withLiveWork). Once Trebell or the harness has started again nothing follows it, so its step settles with
// its turn as any other does: the read leaves the mark out.
const OPEN=new Set(["inProgress","pending"]);
const left=item=>item?.runsPastTurn===true&&item.stillRunning!==true&&OPEN.has(item.status);
/** An ended turn's items as a read gives them: a step of work nothing follows any more no longer says it runs on. */
export function settledTurnItems(items){
  if(!Array.isArray(items)||!items.some(left))return items;
  return items.map(item=>{if(!left(item))return item;const {runsPastTurn:_past,...rest}=item;return rest});
}
