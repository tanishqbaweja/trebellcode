import test from "node:test";
import assert from "node:assert/strict";
import { OpenCode2AgentSession } from "../src/opencode2-agent-session.mjs";
import { eventually, fakeOpenCode2Client, flush } from "./fixtures/fake-opencode2-client.mjs";

// An OpenCode 2 event stream that is lost (it sends nothing, not even OpenCode's heartbeat, for 45 seconds while the session waits on it,
// or it fails) is a lost stream, not a lost turn. The session subscribes again (four tries, three seconds apart) and asks OpenCode which
// sessions it still runs: a turn whose run goes on goes on, one whose run ended meanwhile ends as its messages say, and a request asked
// meanwhile is asked again; only a turn it cannot follow again fails. Trebell ended the turn and interrupted its run after the first 45
// seconds of silence, even with OpenCode answering at once. On mocked timers.
const LOST="Trebell lost its connection to OpenCode's event stream and could not reconnect, so it stopped following the turn. Send the message again to retry.";
async function along(t,promise,stepMs=250){
  let done=false;promise.then(()=>{done=true},()=>{done=true});
  for(let step=0;step<400&&!done;step++){t.mock.timers.tick(stepMs);await flush()}
  return promise;
}
async function startedSession(t,fake,options={}){
  const updates=[],session=new OpenCode2AgentSession({cwd:"/repo",serverUrl:"http://127.0.0.1:9",loadClient:fake.loadClient,onUpdate:params=>updates.push(params.update),...options});
  await along(t,session.start({}));
  return {session,updates};
}
// A turn, and how it ended once it has ("running" while it has not).
function running(session,text="Fix the parser"){
  const turn=session.prompt([{type:"text",text}]),state={value:"running"};
  turn.then(result=>{state.value=result.stopReason},error=>{state.value=error.message});
  return state;
}
const settle=async()=>{for(let index=0;index<40;index++)await flush()};
const RUNNING={ses_main:{type:"running"}};

test("an OpenCode 2 turn whose stream goes silent while OpenCode still runs it goes on once Trebell subscribes again, and ends as OpenCode ends it",{timeout:30_000},async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const fake=fakeOpenCode2Client({overrides:{"session.active":async()=>RUNNING}}),{session,updates}=await startedSession(t,fake);
  try{
    const turn=running(session);
    await eventually(()=>fake.called("session.prompt").length===1);
    t.mock.timers.tick(45_000);
    await eventually(()=>fake.called("session.active").length===1);await settle();
    assert.equal(turn.value,"running","the turn goes on");
    assert.equal(fake.subscriptions(),2);assert.equal(fake.listening(),1);
    assert.equal(fake.called("session.interrupt").length,0,"OpenCode's run is not stopped");
    fake.emit({type:"session.text.delta",data:{sessionID:"ses_main",assistantMessageID:"msg_a1",delta:"Fixed."}});
    fake.emit({type:"session.execution.succeeded",data:{sessionID:"ses_main"}});
    await eventually(()=>turn.value!=="running");
    assert.equal(turn.value,"end_turn");
    assert.deepEqual(updates.filter(update=>update.sessionUpdate==="runtime_error"),[]);
  }finally{await session.close()}
});

test("an OpenCode 2 turn whose run ended while its stream was lost ends as its messages say, without an interrupt",{timeout:30_000},async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  // OpenCode keeps the run's end as an idle item with its outcome (OpenCode 2.0.24, live).
  const fake=fakeOpenCode2Client({overrides:{
    "session.active":async()=>({}),
    "message.list":async()=>({data:[{id:"msg_idle",type:"idle",outcome:"succeeded"},{id:"msg_a1",type:"assistant",content:[{type:"text",text:"Done while the stream was gone."}]},{id:"msg_user",type:"user"}]}),
  }});
  const {session,updates}=await startedSession(t,fake);
  try{
    const turn=running(session);
    await eventually(()=>fake.called("session.prompt").length===1);
    t.mock.timers.tick(45_000);
    await eventually(()=>turn.value!=="running");
    assert.equal(turn.value,"end_turn");
    assert.ok(updates.some(update=>update.sessionUpdate==="agent_message_chunk"&&update.content?.text==="Done while the stream was gone."),"the reply it missed is shown");
    assert.equal(fake.called("session.interrupt").length,0);
  }finally{await session.close()}
});

test("an OpenCode 2 stream that fails is followed again, and a question and an approval asked while it was gone are asked then",{timeout:30_000},async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const asked=[];
  const fake=fakeOpenCode2Client({overrides:{
    "session.active":async()=>RUNNING,
    "session.form.list":async({sessionID})=>sessionID==="ses_main"?[{id:"frm_gap",sessionID,title:"Questions",fields:[{key:"q0",type:"string",title:"Color",options:[{value:"Red",label:"Red"}],custom:true}]}]:[],
    "permission.list":async({sessionID})=>sessionID==="ses_main"?[{id:"per_gap",sessionID,action:"shell",resources:["npm test"],save:[],metadata:{command:"npm test"}}]:[],
  }});
  const {session,updates}=await startedSession(t,fake,{permissionMode:"supervised",onQuestion:async request=>{asked.push(request.toolName);return {q0:["Red"]}},onPermission:async request=>{asked.push(request.method);return "accept"}});
  try{
    const turn=running(session);
    await eventually(()=>fake.called("session.prompt").length===1);
    // OpenCode's server restarts: the stream fails at once.
    fake.breakStreams();
    await eventually(()=>fake.called("permission.reply").length===1&&fake.called("session.form.reply").length===1);
    assert.deepEqual(asked.sort(),["permission","question"]);
    assert.deepEqual(fake.called("permission.reply"),[{sessionID:"ses_main",requestID:"per_gap",decision:"once"}]);
    assert.equal(turn.value,"running");
    assert.deepEqual(fake.called("session.form.reply"),[{sessionID:"ses_main",formID:"frm_gap",answer:{q0:"Red"}}]);
    assert.deepEqual(updates.filter(update=>update.sessionUpdate==="runtime_error"),[],"a lost stream is no error of the turn's");
    fake.emit({type:"session.execution.succeeded",data:{sessionID:"ses_main"}});
    await eventually(()=>turn.value!=="running");assert.equal(turn.value,"end_turn");
  }finally{await session.close()}
});

test("an OpenCode 2 turn whose stream cannot be opened again ends saying so after four tries, its run is stopped, and the next turn listens again",{timeout:30_000},async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  let refusing=true,runs=RUNNING;
  const failing={async*[Symbol.asyncIterator](){throw Object.assign(new Error("Transport: fetch failed"),{name:"ClientError",reason:"Transport"})}};
  const fake=fakeOpenCode2Client({overrides:{"event.subscribe":(_options,count)=>count>0&&refusing?failing:null,"session.active":async()=>runs,"session.interrupt":async()=>{runs={};return {interrupted:true}}}});
  const {session,updates}=await startedSession(t,fake);
  try{
    const turn=running(session);
    await eventually(()=>fake.called("session.prompt").length===1);
    t.mock.timers.tick(45_000);
    for(let step=0;step<60&&turn.value==="running";step++){t.mock.timers.tick(500);await settle()}
    assert.equal(turn.value,LOST);
    assert.equal(fake.subscriptions(),5,"the lost stream and four tries");
    // Trebell no longer follows the run, so it stops it where OpenCode still takes requests.
    assert.equal(fake.called("session.interrupt").length,1);
    assert.deepEqual(updates.filter(update=>update.sessionUpdate==="runtime_error"),[]);
    // The server answers again: the next turn subscribes first.
    refusing=false;
    const next=running(session,"Again");
    await eventually(()=>fake.called("session.prompt").length===2);
    await eventually(()=>fake.listening()===1);
    fake.emit({type:"session.execution.succeeded",data:{sessionID:"ses_main"}});
    await eventually(()=>next.value!=="running");assert.equal(next.value,"end_turn");
  }finally{await session.close()}
});

test("a lost OpenCode 2 stream is subscribed to again at once and then three seconds apart, four times in all",{timeout:30_000},async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const failing={async*[Symbol.asyncIterator](){throw Object.assign(new Error("Transport: fetch failed"),{name:"ClientError",reason:"Transport"})}};
  const fake=fakeOpenCode2Client({overrides:{"event.subscribe":(_options,count)=>count>0?failing:null}}),{session}=await startedSession(t,fake);
  try{
    assert.equal(fake.subscriptions(),1);
    fake.breakStreams();
    await eventually(()=>fake.subscriptions()===2);await settle();
    assert.equal(fake.subscriptions(),2,"the first try comes at once");
    for(const count of [3,4,5]){
      t.mock.timers.tick(2_999);await settle();
      assert.equal(fake.subscriptions(),count-1,"no try before three seconds have passed");
      t.mock.timers.tick(1);await settle();
      assert.equal(fake.subscriptions(),count);
    }
    t.mock.timers.tick(60_000);await settle();
    assert.equal(fake.subscriptions(),5,"the lost stream and four tries, and no more");
  }finally{
    // Real timers again first, so a session whose tries are still waiting closes at once instead of the test running out of time.
    t.mock.timers.reset();await session.close();
  }
});

// The server Trebell started is a process of its own: as long as it runs, its connection comes back.
const refuse=()=>({async*[Symbol.asyncIterator](){throw Object.assign(new Error("Transport: fetch failed"),{name:"ClientError",reason:"Transport"})}});
const pass=async(t,seconds,until=()=>false)=>{for(let step=0;step<seconds&&!until();step++){t.mock.timers.tick(1_000);await settle()}};
test("WIRE-OPENCODE-01 f, CONV-RETRY-01 f: while the server Trebell started runs and cannot be reached, the turn waits with what it has and says so once, and goes on when it is back",{timeout:30_000},async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  let away=true;const kept=[{id:"msg_a1",type:"assistant",content:[{type:"text",text:"The parser is fixed"}]},{id:"msg_user",type:"user"}];
  const fake=fakeOpenCode2Client({overrides:{"event.subscribe":(_options,count)=>count>0&&away?refuse():null,"session.active":async()=>RUNNING,"message.list":async()=>({data:kept})}}),{session,updates}=await startedSession(t,fake);
  const shown=()=>updates.filter(update=>update.sessionUpdate==="agent_message_chunk").map(update=>update.content.text).join(""),waits=()=>updates.filter(update=>update.sessionUpdate==="runtime_error").map(update=>[update.willRetry,update.connection,update.message]);
  try{
    session.server.child={};const turn=running(session);await eventually(()=>fake.called("session.prompt").length===1);
    fake.emit({type:"session.text.delta",data:{sessionID:"ses_main",assistantMessageID:"msg_a1",ordinal:0,delta:"The parser "}});await eventually(()=>shown()==="The parser ");
    fake.breakStreams();await pass(t,9);assert.deepEqual(waits(),[],"a moment's break is not worth a word");await pass(t,60);
    assert.deepEqual([turn.value,shown(),waits()],["running","The parser ",[[true,true,"Trebell lost its connection to OpenCode and keeps trying. OpenCode still runs, and what it did meanwhile comes once it is back."]]]);
    away=false;await pass(t,6);assert.equal(shown(),"The parser is fixed");
    fake.emit({type:"session.text.ended",data:{sessionID:"ses_main",assistantMessageID:"msg_a1",ordinal:0,text:"The parser is fixed."}});kept[0].content[0].text="The parser is fixed.";fake.emit({type:"session.execution.succeeded",data:{sessionID:"ses_main"}});
    await eventually(()=>turn.value!=="running");assert.deepEqual([turn.value,shown(),fake.called("session.interrupt").length],["end_turn","The parser is fixed.",0]);
  }finally{t.mock.timers.reset();await session.close()}
});

test("WIRE-OPENCODE-01 f: Stop ends the turn at once while the connection is away, and OpenCode is told again when it is back; a server that ended ends the turn with why",{timeout:30_000},async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  let away=true;const fake=fakeOpenCode2Client({overrides:{"event.subscribe":(_options,count)=>count>0&&away?refuse():null,"session.active":async()=>RUNNING,"session.interrupt":()=>away?new Promise(()=>{}):{interrupted:true}}}),{session}=await startedSession(t,fake);
  try{
    session.server.child={};const turn=running(session);await eventually(()=>fake.called("session.prompt").length===1);fake.breakStreams();await pass(t,20);
    await session.cancel();await settle();assert.deepEqual([turn.value,fake.called("session.interrupt").length],["cancelled",1]);
    away=false;await pass(t,6);assert.equal(fake.called("session.interrupt").length,2);
    away=true;session.unsettled=false;const next=running(session,"Again");await eventually(()=>fake.called("session.prompt").length===2);fake.breakStreams();await pass(t,20);assert.equal(next.value,"running");
    session.serverExit={code:1};await pass(t,20,()=>next.value!=="running");assert.equal(next.value,LOST);
  }finally{t.mock.timers.reset();away=false;await session.close()}
});

for(const over of [true,false])test(`WIRE-OPENCODE-01 a: what OpenCode did by itself while its connection was away is a turn of its own once it is back, ${over?"ended as it ended there":"and goes on with it"}`,{timeout:30_000},async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  let runs={},kept=[{id:"msg_a1",type:"assistant",content:[{type:"text",text:"A reviewer is on it."}]},{id:"msg_user",type:"user"}];const own=[];
  const fake=fakeOpenCode2Client({overrides:{"session.active":async()=>runs,"message.list":async()=>({data:kept})}}),{session,updates}=await startedSession(t,fake,{onWakeTurn:promise=>own.push(promise)});
  try{
    const turn=running(session);await eventually(()=>fake.called("session.prompt").length===1);fake.emit({type:"session.execution.succeeded",data:{sessionID:"ses_main"}});await eventually(()=>turn.value==="end_turn");updates.length=0;
    const report=[{id:"msg_a2",type:"assistant",content:[{type:"text",text:"Two problems."}]},{id:"msg_report",type:"synthetic",text:"<subagent>Two problems.</subagent>"}];
    kept=[...(over?[{id:"msg_idle",type:"idle",outcome:"succeeded"}]:[]),...report,...kept];if(!over)runs=RUNNING;
    fake.breakStreams();await eventually(()=>own.length===1);
    if(!over){fake.emit({type:"session.text.ended",data:{sessionID:"ses_main",assistantMessageID:"msg_a2",ordinal:0,text:"Two problems. Both fixed."}});fake.emit({type:"session.execution.succeeded",data:{sessionID:"ses_main"}})}
    assert.equal((await own[0]).stopReason,"end_turn");assert.equal(updates.filter(update=>update.sessionUpdate==="agent_message_chunk").map(update=>update.content.text).join(""),over?"Two problems.":"Two problems. Both fixed.");
    // It is told once: another break brings nothing.
    runs={};fake.breakStreams();await settle();assert.equal(own.length,1);
  }finally{t.mock.timers.reset();await session.close()}
});
