// A window on the agent relay's socket, for the tests of the server's submit (docs/ui-spec/15-wire.md WIRE-SUBMIT-01 to WIRE-SUBMIT-05):
// it sends initialize, its hello (none for a classic window) and initialized as a window does, keeps every notification it gets in
// order, and answers the server's requests it is given with answer (by default it records them and answers nothing).
import { WebSocket } from "ws";
import { HELLO_FEATURES, PROTOCOL_VERSION } from "../../src/ui-protocol/index.mjs";

// The hello of the new UI's window: every feature of version 1, and the requests it answers (none unless a test names them).
export const nextHello=(answers=[])=>({protocol:PROTOCOL_VERSION,accepts:[...HELLO_FEATURES],answers});

export async function openWindow(url,hello=null,{answer=null}={}){
  const ws=new WebSocket(url);await new Promise((resolve,reject)=>{ws.once("open",resolve);ws.once("error",reject)});
  // order: every message the window got, answers and notifications, in the order they came.
  const frames=[],asked=[],order=[],answers=new Map(),waiters=[];let nextId=0;
  const check=()=>{for(const waiter of [...waiters]){const found=frames.find(waiter.match);if(found){waiters.splice(waiters.indexOf(waiter),1);clearTimeout(waiter.timer);waiter.resolve(found)}}};
  ws.on("message",raw=>{
    const message=JSON.parse(String(raw));order.push(message);
    if(message.id!=null&&!message.method&&answers.has(message.id)){
      const pending=answers.get(message.id);answers.delete(message.id);
      if(message.error)pending.reject(Object.assign(new Error(message.error.message),{code:message.error.code,data:message.error.data}));else pending.resolve(message.result);
      return;
    }
    if(!message.method)return;
    // A request of the server's: kept, and answered when the test says how.
    if(message.id!=null){asked.push(message);const result=answer?.(message);if(result!==undefined)ws.send(JSON.stringify({id:message.id,result}));return}
    frames.push(message);check();
  });
  // A request's id is kept on the promise (requestId), so a test can find its answer in order.
  const request=(method,params)=>{const id=++nextId;const answered=new Promise((resolve,reject)=>{answers.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))});answered.requestId=id;return answered};
  await request("initialize",{clientInfo:{name:hello?"trebell-code-next":"trebell-code",title:"Trebell Code",version:"submit-test"},capabilities:{experimentalApi:true}});
  const helloAnswer=hello?await request("trebell/hello",hello):null;
  ws.send(JSON.stringify({method:"initialized",params:{}}));
  return {
    frames,asked,order,request,hello:helloAnswer,
    // Answers a request of the server's that answer left waiting (its id from asked), as the person's later answer.
    reply(id,result){ws.send(JSON.stringify({id,result}))},
    close(){return new Promise(resolve=>{if(ws.readyState===ws.CLOSED)return resolve();ws.once("close",()=>resolve());try{ws.close()}catch{resolve()}})},
    // The first frame that matches, now or once it comes.
    waitFor(match,timeoutMs=20_000){
      const found=frames.find(match);if(found)return Promise.resolve(found);
      return new Promise((resolve,reject)=>{const waiter={match,resolve,timer:setTimeout(()=>{waiters.splice(waiters.indexOf(waiter),1);reject(new Error("No such frame came: "+frames.map(frame=>frame.method).join(", ")))},timeoutMs)};waiters.push(waiter)});
    },
  };
}

// A submission's events as its window got them.
export const submissionFrames=(window,submissionId)=>window.frames.filter(frame=>String(frame.method).startsWith("trebell/submission/")&&frame.params?.submissionId===submissionId);
// The submission's end: its turn, queue or steer step done, or its failure.
export const submissionEnd=(window,submissionId,timeoutMs=20_000)=>window.waitFor(frame=>frame.params?.submissionId===submissionId&&(frame.method==="trebell/submission/failed"||frame.method==="trebell/submission/phase"&&["turn","queue","steer"].includes(frame.params.step)&&frame.params.state==="done"),timeoutMs);

// The params of a submit as the new UI's composer sends them, with what a test changes.
export function submitOf({clientMessageId,target,text="Summarize what this folder holds.",attachments=[],contextChips=[],model="gpt-5.6",provider="agentrouter",permissionMode="auto",followUp=null,desktopTools={browser:false,computer:false},...rest}){
  return {clientMessageId,target,draft:{text,attachments,contextChips},harness:"native",model,provider,thinking:null,speed:null,modelOptions:{},permissionMode,workspaceMode:"current",collaborationMode:null,providerAgent:null,goal:null,desktopTools,followUp,...rest};
}
