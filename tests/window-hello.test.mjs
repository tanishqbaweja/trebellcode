import test from "node:test";
import assert from "node:assert/strict";
import { HELLO_FEATURES, PROTOCOL_VERSION, frameIssues } from "../src/ui-protocol/index.mjs";
import { AGENT_SOCKET_FEATURES, CODEX_SOCKET_FEATURES, SERVER_PROTOCOLS, answerHello, takesRequest, timelineRead, windowFrame } from "../src/window-hello.mjs";

// What a window gets by its hello (src/window-hello.mjs, docs/ui-spec/15-wire.md WIRE-HELLO-01, WIRE-HELLO-02, WIRE-SHAPE-01,
// WIRE-REQUEST-01, WIRE-COEXIST-05): the hello's answer and the flag kept with the socket, the requests the window is given, the frames
// it gets and the shape of its reads. A window that never says hello is classic and gets everything as before.

const options={features:AGENT_SOCKET_FEATURES,version:"2.1.6",now:()=>1_765_350_000_123};

test("the server speaks the contract's version and has only features of it, and the Codex socket never the thread feed",()=>{
  assert.deepEqual(SERVER_PROTOCOLS,[PROTOCOL_VERSION]);
  for(const feature of [...AGENT_SOCKET_FEATURES,...CODEX_SOCKET_FEATURES])assert.ok(HELLO_FEATURES.includes(feature),feature);
  assert.deepEqual(AGENT_SOCKET_FEATURES,["timeline","streamIdentity","segments","phases","submit","threadFeed","itemRead","toolAccess","harnesses","jobs","connections","usage"]);
  assert.deepEqual(CODEX_SOCKET_FEATURES,[]);
});

test("a hello switches on the features the window accepts and the socket has, keeps the requests it names, and its answer matches the contract",()=>{
  const window={};
  const answer=answerHello(window,{protocol:1,accepts:["toolAccess","timeline","telepathy"],answers:["item/tool/requestUserInput"]},options);
  assert.deepEqual(answer,{result:{protocol:1,features:["timeline","toolAccess"],server:{version:"2.1.6"},serverNowMs:1_765_350_000_123}});
  assert.deepEqual(frameIssues({id:2,...answer},{from:"server",method:"trebell/hello"}),[]);
  assert.deepEqual({protocol:window.hello.protocol,features:[...window.hello.features],answers:[...window.hello.answers]},{protocol:1,features:["timeline","toolAccess"],answers:["item/tool/requestUserInput"]});
  // A later version's window gets the highest version the server speaks up to its own.
  assert.equal(answerHello({},{protocol:4,accepts:[]},options).result.protocol,1);
  // The Codex socket switches on nothing, whatever the window accepts.
  assert.deepEqual(answerHello({},{protocol:1,accepts:[...HELLO_FEATURES]},{...options,features:CODEX_SOCKET_FEATURES}).result.features,[]);
});

test("a second hello on the socket gets the first one's answer and changes nothing",()=>{
  const window={},first=answerHello(window,{protocol:1,accepts:[]},options),flag=window.hello;
  const second=answerHello(window,{protocol:1,accepts:["timeline"],answers:["item/tool/call"]},{...options,now:()=>9});
  assert.equal(second,first);
  assert.equal(window.hello,flag);
  assert.deepEqual([...window.hello.features],[]);
  assert.equal(takesRequest(window.hello,"item/tool/call"),false);
  // A refused first hello stays the answer too.
  const refused={},error=answerHello(refused,{protocol:0,accepts:[]},options);
  assert.equal(answerHello(refused,{protocol:1,accepts:["timeline"]},options),error);
});

test("a hello the server cannot serve is answered -32602 with the versions it speaks, switches nothing on, and the window is given only the requests it names",()=>{
  for(const params of [{protocol:0,accepts:["timeline"],answers:["item/tool/requestApproval"]},{accepts:["timeline"],answers:["item/tool/requestApproval"]},null]){
    const window={},answer=answerHello(window,params,options);
    assert.equal(answer.error.code,-32602);
    assert.deepEqual(answer.error.data,{protocols:[1]});
    assert.deepEqual(frameIssues({id:2,...answer},{from:"server",method:"trebell/hello"}),[]);
    assert.deepEqual([...window.hello.features],[]);
    assert.equal(takesRequest(window.hello,"item/tool/requestUserInput"),false,JSON.stringify(params));
    assert.equal(takesRequest(window.hello,"item/tool/requestApproval"),params!==null,JSON.stringify(params));
  }
});

test("a classic window takes every request, and a window that said hello only those its hello names",()=>{
  for(const method of ["item/tool/requestApproval","item/tool/requestUserInput","mcpServer/elicitation/request","item/tool/call"])assert.equal(takesRequest(null,method),true);
  const named={};answerHello(named,{protocol:1,accepts:["timeline"],answers:["item/tool/requestApproval"]},options);
  assert.deepEqual(["item/tool/requestApproval","item/tool/call"].map(method=>takesRequest(named.hello,method)),[true,false]);
  const none={};answerHello(none,{protocol:1,accepts:["timeline"]},options);
  assert.equal(takesRequest(none.hello,"item/tool/requestApproval"),false,"a hello that leaves answers out names none");
});

test("a classic window gets every frame as it is and never one of the new UI's own, and a window that said hello gets the frame its flag shapes",()=>{
  const frame={method:"item/agentMessage/delta",params:{threadId:"th-41",turnId:"tu-8",itemId:"assistant-tu-8",delta:"I'll"}};
  const own={method:"trebell/turn/phase",params:{threadId:"th-41",turnId:"tu-8",phase:{kind:"working",startedAtMs:1}}};
  const timeline={};answerHello(timeline,{protocol:1,accepts:["timeline"]},options);
  const phases=hello=>hello.features.has("phases")?undefined:null;
  assert.equal(windowFrame(null,frame),frame);
  assert.equal(windowFrame(null,frame,()=>null),frame,"a shape is for the windows that said hello");
  assert.equal(windowFrame(null,own),null);
  assert.equal(windowFrame(null,own,()=>own),null);
  assert.equal(windowFrame(timeline.hello,frame),frame);
  assert.equal(windowFrame(timeline.hello,own,phases),null,"a feature the hello did not switch on sends nothing");
  const shaped={...frame,params:{...frame.params,offset:0}};
  assert.equal(windowFrame(timeline.hello,frame,()=>shaped),shaped);
  assert.equal(windowFrame(timeline.hello,frame,()=>undefined),frame);
});

// WIRE-HELLO-01 c: a frame of the new UI's protocol needs its feature, whatever shape it is sent with, so a window that takes the
// timeline alone gets none of the turn's phases; version 1 has no progress note, which no window gets.
test("a frame of the new UI's own reaches a window only once its hello switched that frame's feature on, shaped or not, and one of no feature reaches none",()=>{
  const own={method:"trebell/turn/phase",params:{threadId:"th-41",turnId:"tu-8",phase:{kind:"working",startedAtMs:1}}};
  const timeline={};answerHello(timeline,{protocol:1,accepts:["timeline"]},options);
  const next={};answerHello(next,{protocol:1,accepts:[...HELLO_FEATURES]},options);
  assert.ok(next.hello.features.has("phases"),"the agent socket has phases");
  assert.equal(windowFrame(timeline.hello,own),null,"a window whose hello did not switch phases on gets no phase");
  assert.equal(windowFrame(timeline.hello,own,()=>undefined),null,"not even through a shape that passes it on");
  assert.equal(windowFrame(next.hello,own),own);
  assert.equal(windowFrame(next.hello,own,()=>undefined),own);
  const note={method:"trebell/turn/progress",params:{threadId:"th-41",turnId:"tu-8",note:"Reading the parser"}};
  for(const hello of [null,timeline.hello,next.hello])assert.equal(windowFrame(hello,note),null);
  // The thread feed's changes need threadFeed (WIRE-FEED-02 c): neither a classic window nor one that takes the timeline alone gets them.
  const changed={method:"trebell/threads/changed",params:{seq:3,threads:[],removed:["th-41"]}};
  assert.ok(next.hello.features.has("threadFeed"),"the agent socket has the thread feed");
  for(const hello of [null,timeline.hello])assert.equal(windowFrame(hello,changed),null);
  assert.equal(windowFrame(next.hello,changed),changed);
});

test("a timeline read gives a turn a restart cut off as cancelled, in each read that carries turns, and every other answer as it is",()=>{
  const cut={id:"tu-2",status:"interrupted",error:{message:"Trebell restarted while this turn was running. Recovery is queued."},items:[]};
  const done={id:"tu-1",status:"completed",error:null,items:[]};
  const thread={id:"th-41",runtime:"native",status:{type:"idle"},turns:[done,cut]};
  const frozen=JSON.stringify(thread);
  for(const method of ["thread/read","thread/resume"]){
    const result={thread,turnsBackwardsCursor:"agent-turn-v1:dHUtMg"},shaped=timelineRead(method,result);
    assert.deepEqual(shaped,{...result,thread:{...thread,turns:[done,{...cut,status:"cancelled"}]}},method);
    assert.equal(shaped.thread.turns[0],done,"an unchanged turn is passed on as it is");
  }
  const page={data:[cut,done],nextCursor:null,backwardsCursor:"agent-turn-v1:dHUtMg"};
  assert.deepEqual(timelineRead("thread/turns/list",page),{...page,data:[{...cut,status:"cancelled"},done]});
  assert.equal(JSON.stringify(thread),frozen,"the stored thread is never changed");
  // An answer with nothing to change is the answer itself.
  const plain={thread:{...thread,turns:[done]}},items={data:[{turnId:"tu-2",item:{type:"userMessage",id:"user-tu-2",content:[]}}],nextCursor:null};
  assert.equal(timelineRead("thread/read",plain),plain);
  assert.equal(timelineRead("thread/read",{thread:{...thread,turns:[]}}).thread.turns.length,0);
  assert.equal(timelineRead("thread/items/list",items),items);
  assert.equal(timelineRead("thread/list",{data:[thread]}).data[0],thread,"only the timeline's reads are shaped");
  assert.equal(timelineRead("thread/read",null),null);
});

test("a timeline window's rename answers with its thread in the timeline shape too, since the contract reads that thread as a timeline thread",()=>{
  const cut={id:"tu-2",status:"interrupted",error:{message:"Trebell restarted while this turn was running. Recovery is queued."},items:[]};
  const done={id:"tu-1",status:"completed",error:null,items:[]};
  const result={thread:{id:"th-41",runtime:"native",name:"Fix offsets",status:{type:"idle"},turns:[done,cut]}};
  // A rename answers with the stored thread, turns and all (WIRE-FEED-02), which the wire contract reads as a timeline thread.
  assert.ok(frameIssues({id:61,result},{from:"server",method:"thread/name/set"}).some(line=>/status/.test(line)));
  const shaped=timelineRead("thread/name/set",result);
  assert.deepEqual(shaped,{thread:{...result.thread,turns:[done,{...cut,status:"cancelled"}]}});
  assert.deepEqual(frameIssues({id:61,result:shaped},{from:"server",method:"thread/name/set"}),[]);
  assert.equal(result.thread.turns[1].status,"interrupted","the stored thread is never changed");
});
