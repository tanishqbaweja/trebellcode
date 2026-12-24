// The server's send, one step at a time, with the relay and GUI services answering from this test (WIRE-SUBMIT-02 to WIRE-SUBMIT-05).
import test from "node:test";
import assert from "node:assert/strict";
import { setImmediate as nextTick } from "node:timers/promises";
import { createTurnSubmissions } from "../src/turn-submit.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { submitOf } from "./fixtures/next-window.mjs";

const project={path:"/work/parser",environmentId:"workspace"},threadId="parser",text="Check the offsets";
const attachment=name=>({path:`/uploads/${name}`,name,mime:"text/plain",size:12});
const usage=used=>({last:{inputTokens:used},modelContextWindow:1000});
function gate(){let open;const waiting=new Promise(resolve=>{open=resolve});return {waiting,open}}

// The next tick is after all the steps whose services have answered. A gate holds one of them until the test lets it answer.
async function send(t,{params={},services={},settings={},tokenUsage=null,running=false,steer=()=>({turnId:"previous"}),compact=async()=>({ok:true}),startThread=thread=>({thread}),runtime=()=>"native"}={}){
  const thread={id:threadId,runtime:"native",cwd:project.path,providerMeta:{environmentId:project.environmentId},tokenUsage};
  const window={},events=[],requests=[],writes=[];
  const submissions=createTurnSubmissions({
    activeRuntime:runtime,settings:()=>({activeEnvironmentId:"another",autoCompactContext:true,...settings}),
    threadOf:id=>id===threadId?thread:null,lastTurnOf:()=>typeof running==="function"?running():running?{id:"previous",status:"inProgress"}:null,
    updateThreadMeta:(id,patch)=>writes.push({id,patch}),services,
    request:async(context,method,body,internal)=>{
      requests.push({context,method,body,internal});
      if(method==="thread/start")return startThread(thread);
      if(method==="thread/compact/start")return compact(body);
      if(method==="thread/queue/add")return {queuedSubmission:{id:"queued"}};
      if(method==="turn/steer")return steer();
      if(method==="turn/start")return {turn:{id:"next",status:"inProgress"}};
      throw new Error("Unexpected request: "+method);
    },
    notify:(context,method,params)=>events.push({context,method,params}),
  });
  t.after(()=>submissions.close());
  const asked=submitOf({clientMessageId:"message",target:{threadId},text,...params});
  const accepted=submissions.submit(window,asked);
  assert.deepEqual(events,[],"the answer comes first");
  await nextTick();
  const read=()=>submissions.read(window,accepted);
  const steps=()=>events.map(({params})=>params.step?`${params.step} ${params.state}`:`failed ${params.reason}`);
  t.after(()=>{
    for(const {context,method,params} of events){assert.equal(context,window);assert.deepEqual(frameIssues({method,params},{from:"server"}),[],JSON.stringify(params))}
    for(const request of requests)assert.equal(request.context,window);
  });
  return {read,steps,requests,writes,asked,cancel:()=>submissions.cancel(window,accepted)};
}

test("a project waits for its own clone before checking the files, starting the thread or sending the turn",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const seen=[],checks=[],file=attachment("offsets.txt");
  const sendNow=await send(t,{params:{target:{project},attachments:[file]},services:{
    cloneJob:where=>{seen.push(where);return {id:"copy",status:seen.length===1?"running":"completed"}},
    validateAttachments:body=>checks.push(body),
  }});
  assert.deepEqual(sendNow.steps(),["clone running"]);assert.deepEqual(sendNow.requests,[]);assert.deepEqual(checks,[]);
  t.mock.timers.tick(399);await nextTick();assert.equal(seen.length,1);
  t.mock.timers.tick(1);await nextTick();
  assert.deepEqual(seen,[project,{...project,id:"copy"}]);
  assert.deepEqual(checks,[{environmentId:project.environmentId,paths:[file.path]}]);
  assert.deepEqual(sendNow.steps(),["clone running","clone done","files running","files done","thread running","thread done","turn running","turn done"]);
  assert.deepEqual(sendNow.requests.map(call=>call.method),["thread/start","turn/start"]);
  assert.equal(sendNow.requests[1].internal.submitted,true);
});

for(const status of ["failed","cancelled"])test(`a ${status} clone refuses the send without starting the thread`,async t=>{
  const attempt=await send(t,{params:{target:{project}},services:{cloneJob:()=>({id:"copy",status,error:"internal detail\n    at source"})}});
  assert.deepEqual(attempt.steps(),["clone running","clone failed","failed refused"]);
  assert.equal(attempt.read().error.code,"clone-failed");assert.match(attempt.read().error.message,/retry/i);
  assert.doesNotMatch(attempt.read().error.message,/\n|internal detail/);assert.deepEqual(attempt.read().draft,attempt.asked.draft);
  assert.deepEqual(attempt.requests,[]);
});

test("Stop during a clone wait leaves the project alone and never checks the files",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});let polls=0,checks=0;
  const attempt=await send(t,{params:{attachments:[attachment("notes.txt")]},services:{cloneJob:()=>{polls++;return {id:"copy",status:"cancelling"}},validateAttachments:()=>checks++}});
  assert.equal(attempt.read().step,"clone");assert.deepEqual(await attempt.cancel(),{cancelled:true});
  t.mock.timers.tick(800);await nextTick();
  assert.equal(polls,1);assert.equal(checks,0);assert.deepEqual(attempt.requests,[]);assert.deepEqual(attempt.steps(),["clone running","failed cancelled"]);
});

for(const followUp of [null,"queue","steer"])test(`only missing files are named, and the draft comes back before ${followUp||"a new turn"}`,async t=>{
  const attachments=["one.txt","two.txt","three.txt"].map(attachment),checks=[];
  const attempt=await send(t,{params:{attachments,followUp},running:!!followUp,services:{
    validateAttachments:body=>{checks.push(body);throw Object.assign(new Error("not there"),{missingPaths:[attachments[0].path,attachments[2].path]})},
  }});
  assert.deepEqual(checks,[{environmentId:project.environmentId,paths:attachments.map(file=>file.path)}]);
  assert.deepEqual(attempt.steps(),["files running","files failed","failed refused"]);
  const failed=attempt.read();assert.equal(failed.threadId,threadId);assert.equal(failed.error.code,"files-missing");
  assert.deepEqual(failed.error.files,["one.txt","three.txt"]);assert.match(failed.error.message,/one.txt.*three.txt/);
  assert.deepEqual(failed.draft,attempt.asked.draft);assert.deepEqual(attempt.requests,[]);
});

test("COMPOSER-FOLLOW-01 c: the turn can end while a follow-up checks its files: it starts the next turn once, waits in the queue of another turn that runs by then, and comes back when the person or a failure ended the turn",async t=>{
  for(const followUp of ["queue","steer"])for(const [then,methods,last] of [
    [{id:"previous",status:"completed"},["turn/start"],"turn done"],[{id:"another",status:"inProgress"},["thread/queue/add"],"queue done"],
    ...followUp==="steer"?[[{id:"previous",status:"cancelled"},[],"failed refused"],[{id:"previous",status:"failed"},[],"failed refused"]]:[],
  ]){
    const hold=gate();let current={id:"previous",status:"inProgress"},checks=0;
    const attempt=await send(t,{params:{followUp,attachments:[attachment("notes.txt")]},running:()=>current,services:{validateAttachments:()=>{checks++;return hold.waiting}}});
    assert.deepEqual(attempt.steps(),["files running"]);assert.deepEqual(attempt.requests,[]);
    current=then;hold.open();await nextTick();
    assert.equal(checks,1);assert.deepEqual(attempt.requests.map(call=>call.method),methods);assert.equal(attempt.steps().at(-1),last);
    // The window takes one that missed its turn for an ordinary send from then on.
    assert.equal(attempt.steps().includes("steer skipped"),followUp==="steer"&&methods.length>0);
    if(!methods.length){assert.equal(attempt.read().error.code,"steer-refused");assert.deepEqual(attempt.read().draft,attempt.asked.draft)}
  }
});

test("COMPOSER-FOLLOW-01 c: a harness that says its turn is over as the message goes in has it start the next turn, also when that turn's end comes a moment later, and any other refusal comes back with its reason",async t=>{
  for(const [words,ends,methods] of [["Codex has no such turn running.",true,["turn/steer","turn/start"]],["The active Codex turn changed before steering could be applied.",true,["turn/steer","turn/start"]],["The picture is too large.",false,["turn/steer"]],["Trebell Native has no active turn to steer.",false,["turn/steer"]]]){
    t.mock.timers.enable({apis:["setTimeout"]});let current={id:"previous",status:"inProgress"};
    const attempt=await send(t,{params:{followUp:"steer"},running:()=>current,steer(){throw new Error(words)}});
    assert.deepEqual(attempt.requests.map(call=>call.method),["turn/steer"]);
    if(ends)current={id:"previous",status:"completed"};
    for(let turn=0;turn<80;turn++){t.mock.timers.tick(25);await nextTick()}
    assert.deepEqual(attempt.requests.map(call=>call.method),methods,words);
    if(ends)assert.deepEqual(attempt.steps().filter(step=>/^(?:steer|turn) /.test(step)),["steer running","steer skipped","turn running","turn done"]);
    else{assert.equal(attempt.read().error.code,"not-steered");assert.equal(attempt.read().error.message,words)}
    t.mock.timers.reset();
  }
});

test("Stop during file validation keeps the draft and sends nothing after a late answer",async t=>{
  const hold=gate(),attempt=await send(t,{params:{attachments:[attachment("notes.txt")]},services:{validateAttachments:()=>hold.waiting}});
  assert.equal(attempt.read().step,"files");assert.deepEqual(await attempt.cancel(),{cancelled:true});
  hold.open();await nextTick();assert.deepEqual(attempt.read().draft,attempt.asked.draft);
  assert.deepEqual(attempt.requests,[]);assert.deepEqual(attempt.steps(),["files running","failed cancelled"]);
});

for(const step of ["models","generalWorkspace","gitInfo","thread/start failure","thread/start success"])test(`Stop during ${step} keeps only the draft and any thread that started`,async t=>{
  const hold=gate(),calls=[];
  const wait=async()=>{calls.push(step);await hold.waiting;throw new Error("Late failure")};
  const services={
    models:async({fresh=false}={})=>{
      if(step!=="models")return {models:["gpt-5.6"]};
      calls.push(fresh?"refresh":"models");await hold.waiting;return {models:[]};
    },
    generalWorkspace:wait,
    gitInfo:step==="gitInfo"?wait:()=>calls.push("unexpected Git read"),
  };
  const startThread=async thread=>{
    if(step==="thread/start failure")return wait();
    if(step==="thread/start success"){calls.push(step);await hold.waiting}
    return {thread};
  };
  const target=step==="generalWorkspace"?{general:true}:{project};
  const attempt=await send(t,{params:{target},services,startThread});
  assert.deepEqual(calls,[step]);
  const stopping=attempt.cancel();await nextTick();const during=attempt.read();
  hold.open();const answer=await stopping;await nextTick();
  assert.deepEqual(answer,{cancelled:true});
  const outcome=attempt.read();assert.equal(outcome.reason,"cancelled");assert.deepEqual(outcome.draft,attempt.asked.draft);
  assert.equal(outcome.threadId,step==="gitInfo"||step==="thread/start success"?threadId:null);
  assert.deepEqual(calls,[step]);assert.deepEqual(attempt.writes,[]);
  assert.deepEqual(attempt.steps(),[...(step.startsWith("thread/start")||step==="gitInfo"?["thread running"]:[]),"failed cancelled"]);
  if(!step.startsWith("thread/start"))assert.equal(during.reason,"cancelled","Stop does not wait for a read");
});

test("a General chat checks files in the active environment and names unreadable files before making a folder",async t=>{
  const checks=[],folders=[];
  const attempt=await send(t,{params:{target:{general:true},attachments:[attachment("notes.txt")]},services:{
    validateAttachments:body=>{checks.push(body);throw new Error("unreadable\n    at source")},generalWorkspace:id=>{folders.push(id);return {path:"/general"}},
  }});
  assert.deepEqual(checks,[{environmentId:"another",paths:["/uploads/notes.txt"]}]);assert.deepEqual(folders,[]);
  assert.equal(attempt.read().error.code,"files-unreadable");assert.deepEqual(attempt.read().error.files,["notes.txt"]);
  assert.doesNotMatch(attempt.read().error.message,/\n|source/);assert.deepEqual(attempt.requests,[]);
});

test("a harness switch during attachment validation cannot start a thread on the other harness",async t=>{
  let current="native";
  const attempt=await send(t,{params:{target:{project},attachments:[attachment("notes.txt")]},runtime:()=>current,services:{validateAttachments:()=>{current="codex"}}});
  assert.equal(attempt.read().error?.code,"harness-switching");assert.deepEqual(attempt.requests,[]);
});

test("at the threshold the server compacts once after the file check, and the context ignores the old use",async t=>{
  const hold=gate(),packets=[],links=[],file=attachment("one.txt");
  const attempt=await send(t,{params:{attachments:[file],contextChips:[{type:"mention",path:"src/parser.js"}]},tokenUsage:usage(850),compact:()=>hold.waiting,services:{
    validateAttachments:async()=>{},checkpoint:async()=>({id:"capture"}),linkCheckpoint:(id,patch)=>links.push({id,patch}),
    contextPacket:async body=>{packets.push(body);return {id:"seed",items:[]}},
  }});
  assert.deepEqual(attempt.steps(),["files running","files done","compaction running"]);assert.deepEqual(packets,[]);
  assert.deepEqual(attempt.requests.map(({method,body})=>[method,body]),[["thread/compact/start",{threadId}]]);
  hold.open({ok:true});await nextTick();
  assert.deepEqual(attempt.steps(),["files running","files done","compaction running","compaction done","checkpoint running","context running","checkpoint done","context done","turn running","turn done"]);
  assert.deepEqual(packets.map(({signal,...body})=>body),[{path:project.path,task:text,focusPaths:[file.path,"src/parser.js"],environmentId:project.environmentId,tokensUsed:null,contextWindow:null,deliveryProjection:"seed",userTask:text}]);
  assert.deepEqual(links,[{id:"capture",patch:{turnId:"next"}}]);assert.equal(attempt.read().state,"done");
});

test("WIRE-SUBMIT-01, LEDGER-COMP-148: the repository context is asked for with the message's files and the files it mentions, by their own paths, each once",async t=>{
  const packets=[],source={path:"/work/parser/src/parser.js",name:"parser.js",mime:"text/javascript",size:80};
  await send(t,{params:{attachments:[attachment("copied-package.json"),source],contextChips:[{type:"mention",path:"package.json"},{type:"mention",path:source.path},{type:"mention",path:"package.json"}]},services:{
    validateAttachments:async()=>{},contextPacket:async body=>{packets.push(body.focusPaths);return null},
  }});
  assert.deepEqual(packets,[["/uploads/copied-package.json",source.path,"package.json"]]);
});

test("automatic compaction uses the classic bounds, disabled switch and last input reading",async t=>{
  for(const [threshold,used,enabled,expected] of [[50,699,true,false],[50,700,true,true],[99,950,true,true],[85,849,true,false],[85,970,false,false],[85,NaN,true,false]]){
    const attempt=await send(t,{tokenUsage:usage(used),settings:{autoCompactThresholdPercent:threshold,autoCompactContext:enabled}});
    assert.equal(attempt.steps().includes("compaction running"),expected,`threshold ${threshold}, use ${used}, enabled ${enabled}`);
    assert.equal(attempt.read().turnId,"next");
  }
});

for(const waited of [false,true])test(`a compaction that ${waited?"has not answered in 45 seconds":"fails"} gives notice and sends with the last known use`,async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});const hold=gate(),packets=[];
  const attempt=await send(t,{tokenUsage:usage(900),compact:async()=>{if(waited)return hold.waiting;throw new Error("Could not compact")},services:{contextPacket:body=>{packets.push(body);return {skipped:true}}}});
  if(waited){t.mock.timers.tick(44_999);await nextTick();assert.equal(attempt.read().step,"compaction");t.mock.timers.tick(1);await nextTick()}
  const read=attempt.read();assert.equal(read.state,"done");assert.equal(read.steps[0].step,"compaction");
  assert.equal(read.steps[0].state,"failed");assert.match(read.steps[0].detail.notice,waited?/45 seconds/i:/compact/i);
  assert.deepEqual(packets.map(packet=>[packet.tokensUsed,packet.contextWindow]),[[900,1000]]);
  hold.open({ok:true});await nextTick();assert.deepEqual(attempt.read(),read,"a late answer cannot start a second turn");
});

test("Stop during an automatic compaction returns the draft and sends nothing when compaction ends",async t=>{
  const hold=gate(),attempt=await send(t,{tokenUsage:usage(850),compact:()=>hold.waiting});
  assert.equal(attempt.read().step,"compaction");assert.deepEqual(await attempt.cancel(),{cancelled:true});
  hold.open({ok:true});await nextTick();assert.deepEqual(attempt.read().draft,attempt.asked.draft);
  assert.deepEqual(attempt.requests.map(call=>call.method),["thread/compact/start"]);
  assert.deepEqual(attempt.steps(),["compaction running","failed cancelled"]);
});

test("a fast context is requested alongside a held checkpoint but not kept if Stop comes before it is used",async t=>{
  const hold=gate();let contexts=0;
  const attempt=await send(t,{services:{checkpoint:()=>hold.waiting,contextPacket:()=>{contexts++;return {id:"seed",items:[]}}}});
  assert.equal(contexts,1);assert.equal(attempt.read().step,"checkpoint");assert.deepEqual(attempt.writes,[]);
  assert.deepEqual(await attempt.cancel(),{cancelled:true});hold.open({id:"capture"});await nextTick();
  assert.deepEqual(attempt.writes,[]);assert.deepEqual(attempt.requests,[]);assert.equal(attempt.read().reason,"cancelled");
});

test("Stop after the turn starts need not wait for its checkpoint link to return the turn id",async t=>{
  const hold=gate(),attempt=await send(t,{services:{checkpoint:()=>({id:"capture"}),linkCheckpoint:()=>hold.waiting}});
  assert.equal(attempt.read().turnId,"next");
  let answer;const stopping=attempt.cancel().then(value=>{answer=value});await nextTick();
  const during=answer;hold.open(null);await stopping;await nextTick();
  assert.deepEqual(during,{cancelled:false,turnId:"next"});
  assert.deepEqual(attempt.steps(),["checkpoint running","checkpoint done","turn running","turn done"]);
  assert.match(attempt.read().steps.at(-1).detail.notice,/checkpoint/i);
});

test("a link that fails gives notice with the started turn, not a second checkpoint end or a failed submission",async t=>{
  const attempt=await send(t,{services:{checkpoint:()=>({id:"capture"}),linkCheckpoint:()=>{throw new Error("No longer saved")}}});
  assert.deepEqual(attempt.steps(),["checkpoint running","checkpoint done","turn running","turn done"]);
  const read=attempt.read();assert.equal(read.turnId,"next");assert.match(read.steps.at(-1).detail?.notice||"",/checkpoint/i);
});

test("M1 refuses a goal and a new worktree before taking any steps",async t=>{
  for(const params of [{goal:{objective:"Run checks"}},{workspaceMode:"worktree"}]){
    const attempt=await send(t,{params});assert.deepEqual(attempt.steps(),["failed refused"]);
    assert.equal(attempt.read().error.code,"not-yet");assert.deepEqual(attempt.requests,[]);
  }
});
