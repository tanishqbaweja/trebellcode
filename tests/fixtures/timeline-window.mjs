// A window of the new UI on the agent relay, for the tests of how a timeline window follows a running turn and catches up with it
// (docs/ui-spec/15-wire.md WIRE-RESYNC-01, WIRE-RESYNC-02, WIRE-RESUME-01, WIRE-READ-01): it keeps every message it gets in the order
// they came, with a mark where it sent each request, and catchUp plays its catching up after a resume as the new UI does it.
import assert from "node:assert/strict";
import { WebSocket } from "ws";
import { HELLO_FEATURES, PROTOCOL_VERSION } from "../../src/ui-protocol/index.mjs";

// The new UI's hello: every feature of version 1, and no request it answers.
export const EVERY_FEATURE=Object.freeze({protocol:PROTOCOL_VERSION,accepts:[...HELLO_FEATURES],answers:[]});
export const TIMELINE_ALONE=Object.freeze({protocol:PROTOCOL_VERSION,accepts:["timeline"],answers:[]});

/**
 * Opens a window on the relay's agent socket (url) with its handshake: initialize, the hello when there is one (a window without one is
 * classic), then initialized. messages holds every message it got, frames and the answers to its own requests, and {sent, id} where it
 * sent each request. send gives a request's id and its answer's promise; request the answer alone, refused with the error's code and
 * data when the relay answers an error.
 */
export async function openWindow(url,hello=null){
  const ws=new WebSocket(url);await new Promise((resolve,reject)=>{ws.once("open",resolve);ws.once("error",reject)});
  const messages=[],answers=new Map(),waiters=[];let nextId=0;
  ws.on("message",raw=>{
    const message=JSON.parse(String(raw));messages.push(message);
    if(message.id!=null&&!message.method&&answers.has(message.id)){
      const answer=answers.get(message.id);answers.delete(message.id);
      if(message.error)answer.reject(Object.assign(new Error(message.error.message),{code:message.error.code,data:message.error.data}));else answer.resolve(message.result);
    }
    for(const waiter of [...waiters])if(message.method&&waiter.match(message)){waiters.splice(waiters.indexOf(waiter),1);clearTimeout(waiter.timer);waiter.resolve(message)}
  });
  const send=(method,params)=>{
    const id=++nextId;messages.push({sent:method,id});
    const answer=new Promise((resolve,reject)=>answers.set(id,{resolve,reject}));ws.send(JSON.stringify({id,method,params}));return {id,answer};
  };
  const request=(method,params)=>send(method,params).answer;
  await request("initialize",{clientInfo:{name:hello?"trebell-code-next":"trebell-code",title:"Trebell Code",version:"timeline-window-test"},capabilities:{experimentalApi:true}});
  const helloAnswer=hello?await request("trebell/hello",hello):null;
  ws.send(JSON.stringify({method:"initialized",params:{}}));
  return {
    messages,send,request,hello:helloAnswer,
    frames:()=>messages.filter(message=>typeof message.method==="string"),
    close(){try{ws.close()}catch{}},
    // The first frame that matches, whether it came already or comes later.
    waitFor(match,timeoutMs=20_000){
      const found=messages.find(message=>message.method&&match(message));if(found)return Promise.resolve(found);
      return new Promise((resolve,reject)=>{
        const waiter={match,resolve,timer:setTimeout(()=>{waiters.splice(waiters.indexOf(waiter),1);reject(new Error("No such frame came: "+messages.map(message=>message.method||message.sent||"answer").join(", ")))},timeoutMs)};
        waiters.push(waiter);
      });
    },
  };
}

// The text a window holds of an item, by its kind: a segment's or a reply's text, a run of reasoning's one part, a command's output;
// null for an item with no text of its own.
export const textOf=item=>item?.type==="reasoning"?String(item.content?.[0]??""):item?.type==="commandExecution"||(item?.namespace==="trebell_terminal"&&item.tool==="run")?String(item.aggregatedOutput??""):typeof item?.text==="string"?item.text:null;
export const DELTAS=new Set(["item/agentMessage/delta","item/reasoning/textDelta","item/commandExecution/outputDelta"]);
// What a delta does to the text a window holds of its item, by the offset rule (WIRE-RESYNC-01): appended when it starts where the text
// ends, dropped when the window has it already, and anything else makes the window read the item again.
export const place=(held,offset,delta)=>offset===held?"append":Number.isInteger(offset)&&offset+delta.length<=held?"drop":"read";

/**
 * Plays a window that resumed a thread as the new UI does (WIRE-RESYNC-02): every frame of the turn that came before the resume's answer
 * waits for it; the answer's running turn (liveTurn) gives the window its copy of each item so far; then the frames, the waiting ones
 * first, are applied in the order they came: a start adds an item the window lacks, a delta goes by the offset rule, and a completion
 * is checked against the text the window built before it replaces it. A delta that names no item (a relay harness's reply, whose text
 * no harness gives as segments yet) is one the new UI does not read. Gives the items in the order the window holds them, the text it
 * holds of each, every delta's outcome, and each completion with the text the window held as it came.
 */
export function catchUp(window,resumeId,turnId){
  const at=window.messages.findIndex(message=>message.id===resumeId&&!message.method&&!message.sent);
  assert.ok(at>=0,"the resume was answered");
  const live=window.messages[at].result.liveTurn,held=new Map(),order=[],outcomes=[],completions=[];
  const hold=item=>{if(!held.has(item.id)){held.set(item.id,textOf(item));order.push(item.id)}};
  for(const item of live.items)hold(item);
  const frames=[...window.messages.slice(0,at),...window.messages.slice(at+1)].filter(message=>message.method&&message.params?.turnId===turnId);
  for(const {method,params} of frames){
    if(method==="item/started")hold(params.item);
    else if(method==="item/completed"){
      const text=textOf(params.item);if(text!==null&&typeof held.get(params.item.id)==="string")completions.push({id:params.item.id,held:held.get(params.item.id),text});
      hold(params.item);held.set(params.item.id,text);
    }else if(DELTAS.has(method)&&params.itemId!==undefined){
      if(typeof held.get(params.itemId)!=="string"){outcomes.push({id:params.itemId,outcome:"unknown"});continue}
      const outcome=place(held.get(params.itemId).length,params.offset,params.delta);outcomes.push({id:params.itemId,outcome});
      if(outcome==="append")held.set(params.itemId,held.get(params.itemId)+params.delta);
    }
  }
  return {live,order,held,outcomes,completions};
}

/**
 * An item's text as a window that read it alone builds it (WIRE-READ-01 a): the read's answer, then the item's deltas that came after
 * the read went out, by the offset rule. None of them may need another read.
 */
export function afterRead(window,readId,itemId){
  const sent=window.messages.findIndex(message=>message.sent&&message.id===readId),answer=window.messages.find(message=>message.id===readId&&!message.method&&!message.sent);
  let text=textOf(answer.result.item);
  for(const {method,params} of window.messages.slice(sent+1))if(DELTAS.has(method)&&params?.itemId===itemId){
    const outcome=place(text.length,params.offset,params.delta);assert.notEqual(outcome,"read",`a delta of ${itemId} after the read fits it`);
    if(outcome==="append")text+=params.delta;
  }
  return text;
}

// A request the relay refuses: its error's code, and its data's reason when one is named.
export async function refused(promise,code,reason=null){
  const error=await promise.then(()=>null,failure=>failure);assert.ok(error,"the request is refused");
  assert.equal(error.code,code,error.message);if(reason)assert.deepEqual(error.data,{reason});
  return error;
}
